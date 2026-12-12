/**
 * Place search over the offline gazetteer (`searchPlaces`, plan E16). APG combobox pattern: the input owns focus, ↑ ↓
 * move the active option, ↵ picks it, Esc closes the list.
 *
 * Results belong to the query they were fetched for (`usePlaceSearch`): ↵ picks the active option only while the list
 * shows the current query's results. Typed fast ("Chen" then ↵ at once), the list may still show the results of
 * "Che", or none: ↵ then waits for the current query's results and picks their first, so a stale row is never taken
 * (plan-redesign §3.10, intake probe P1). A waiting ↵ is forgotten when the list closes (the field left, Esc), so it
 * never picks later, unasked; a search the closing cut short is no longer counted as outstanding.
 *
 * Two forms share the search, and both take coordinates pasted in any form: `PlaceSearch`, the plain field of Today,
 * Transit, Pañcāṅga and Settings, whose place then takes the zone of the nearest gazetteer place (`coordinatesPlace`),
 * drawn with the shared `.combo-list` of controls.css (a view sheet may style only its own view); and `PlaceCombobox`,
 * the intake sheet's gazetteer (DESIGN §5: the matched letters underlined, the alias, admin area, country, zone and
 * population, the coordinates and elevation, a footer with the keys), whose coordinates fill the sheet's own latitude,
 * longitude and zone. Both name a picked place in the field as the chart header does (`Chennai, Tamil Nadu, IN`, the
 * one formatter `placeText`); the gazetteer's rows spell the country out (`Tamil Nadu, India`). The match is
 * underlined and the coordinates truncated (`13°05′N`).
 *
 * The pointer moves the active option only when it moves: a list that opens under a resting pointer (Chromium sends
 * the row under it a mouseenter, and a mousemove at the same spot) leaves the first result active, so ↵ picks the
 * same place wherever the mouse happens to rest (`usePointerMoved`).
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { NearestPlace, Place } from '@shared/types'
import { toNumerals } from '@shared/format'
import { unwrap, errorText, EngineCallError } from '../api'
import { latLonText, placeText } from '../model/format'
import { coordShortText, matchesText, matchRun, placeSubText } from '../model/intakeView'
import { coordinatesPlace, elevationLabel, kmText, ZONE_NEIGHBOUR_KM } from '../model/intakeChecks'
import { parseCoordinatePair, type CoordinatePair } from '../model/parseInput'
import { useApp } from '../state'
import { Icon } from './Icon'
import { Keys } from './ui'

/**
 * `Chennai, Tamil Nadu, IN`: a place as the plain field and its users name it. The one place formatter, `placeText`
 * (city, region, ISO country), so a field names a place as the chart header does.
 */
export function placeLabel(p: Place): string {
  return placeText(p)
}

/** Text that never breaks: its spaces made no-break. */
const unbroken = (t: string): string => t.replace(/ /g, '\u00a0')
/** ` · ` bound to both neighbours: a run of parts joined by it never leaves the dot at either end of a line. */
const SEP = '\u00a0·\u00a0'

/**
 * Chrome prose (an in-field aside) sets proportional figures; the figures in it stay tabular (DESIGN §2.2, I1): each run
 * of digits, with a date's or a time's inner separators and a trailing `+` (`20+ offline matches`), in a `.num`.
 */
export function Figures({ text }: { text: string }): React.JSX.Element {
  const runs = text.split(/([0-9०-९]+(?:[-:.][0-9०-९]+)*\+?)/)
  return <>{runs.map((r, i) => (i % 2 === 1 ? <span key={i} className="num">{r}</span> : r))}</>
}

/** Queries shorter than this are not searched. */
const MIN_QUERY = 2
/** Typing pause before a search (ms). */
const DEBOUNCE_MS = 150

export interface PlaceResults {
  /** The query (trimmed) the results were fetched for. */
  forQuery: string
  results: Place[]
  error: string | null
}

/**
 * The gazetteer results for `query` (trimmed), fetched `DEBOUNCE_MS` after the last change while `enabled`. `current`
 * is true only when `results` belong to the query as it is now and no search for it is outstanding.
 */
export function usePlaceSearch(query: string, enabled: boolean, limit: number): PlaceResults & { current: boolean; pending: boolean } {
  const { api } = useApp()
  const q = query.trim()
  const [state, setState] = useState<PlaceResults>({ forQuery: '', results: [], error: null })
  const [inflight, setInflight] = useState<string | null>(null)
  useEffect(() => {
    if (!enabled || q.length < MIN_QUERY) return
    let alive = true
    const t = window.setTimeout(() => {
      setInflight(q)
      api
        .searchPlaces({ query: q, limit })
        .then((r) => {
          if (alive) setState({ forQuery: q, results: unwrap(r), error: null })
        })
        .catch((e: unknown) => {
          if (alive) setState({ forQuery: q, results: [], error: e instanceof EngineCallError ? e.message : errorText(e) })
        })
        .finally(() => {
          if (alive) setInflight(null)
        })
    }, DEBOUNCE_MS)
    return () => {
      alive = false
      window.clearTimeout(t)
      // A search cut short (the field left, the query changed) is not outstanding any more.
      setInflight(null)
    }
  }, [api, q, enabled, limit])
  const short = q.length < MIN_QUERY
  const current = !short && state.forQuery === q && inflight === null
  return { ...state, results: short ? [] : state.results, current, pending: enabled && !short && !current }
}

/**
 * ↵ on a list that is not yet the current query's: remembered as the query it was pressed for, and honoured (the first
 * result picked) when that query's results arrive. Typing anything else, or the list closing (`open` false: the field
 * left, Esc), forgets it.
 */
function useDeferredEnter(q: string, open: boolean, current: boolean, results: readonly Place[], pick: (p: Place) => void): () => void {
  const wanted = useRef<string | null>(null)
  useEffect(() => {
    const w = wanted.current
    if (w === null) return
    if (w !== q || !open) {
      wanted.current = null
      return
    }
    if (!current) return
    wanted.current = null
    const first = results[0]
    if (first) pick(first)
  }, [q, open, current, results, pick])
  return () => {
    wanted.current = q
  }
}

/**
 * The active option of a result list: it starts at the first row whenever the list changes (`key`), and again whenever
 * the field's text changes or the field is focused (the callers reset it), so a row made active in an earlier search
 * for the same text is never the one ↵ takes; it moves with ↑ ↓ and the pointer.
 */
function useActive(key: string): [number, (fn: (a: number) => number) => void] {
  const [at, setAt] = useState<{ key: string; i: number }>({ key, i: 0 })
  const i = at.key === key ? at.i : 0
  const set = (fn: (a: number) => number): void => setAt((x) => ({ key, i: fn(x.key === key ? x.i : 0) }))
  return [i, set]
}

/**
 * Whether a mousemove over an option is the pointer moving. Chromium sends a mousemove (and mouseenter) at the resting
 * pointer's spot when the content under it changes, as when a result list opens there; such a move has the position of
 * the move before it, and does not move the active option. The positions are read in the capture phase on the document,
 * so any move counts, wherever it is. Until the pointer has moved twice in the window there is nothing to compare, and
 * the move is not taken.
 */
function usePointerMoved(): (e: { clientX: number; clientY: number }) => boolean {
  const at = useRef<{ prev: { x: number; y: number } | null; now: { x: number; y: number } | null }>({ prev: null, now: null })
  useEffect(() => {
    const on = (e: MouseEvent): void => {
      const p = at.current
      p.prev = p.now
      p.now = { x: e.clientX, y: e.clientY }
    }
    document.addEventListener('mousemove', on, { capture: true, passive: true })
    return () => document.removeEventListener('mousemove', on, { capture: true })
  }, [])
  return useCallback((e) => {
    const { prev } = at.current
    return prev !== null && (prev.x !== e.clientX || prev.y !== e.clientY)
  }, [])
}

/** The plain place field (Today's home place, Transit's observer, Pañcāṅga's place, the home place in Settings). */
export function PlaceSearch(props: { label: string; value: Place | null; onPick: (p: Place) => void; id?: string }): React.JSX.Element {
  const { display } = useApp()
  const n = (t: string): string => toNumerals(t, display.format.numerals)
  const auto = useId()
  const id = props.id ?? auto
  const [query, setQuery] = useState(props.value ? placeLabel(props.value) : '')
  const [open, setOpen] = useState(false)
  const q = query.trim()
  const pairReading = parseCoordinatePair(q)
  const pair = pairReading.kind === 'ok' ? pairReading.value : null
  const pairError = pairReading.kind === 'error' ? pairReading.message : null
  const isPair = pairReading.kind !== 'empty'
  const s = usePlaceSearch(query, open && !isPair, 12)
  const near = useNearest(open ? pair : null)
  const pairPlace = pair && near ? coordinatesPlace(pair.lat.degrees, pair.lon.degrees, near.near) : null
  const [active, setActive] = useActive(pair ? `pair|${pair.lat.degrees},${pair.lon.degrees}` : `${s.forQuery}|${s.results.length}`)
  const moved = usePointerMoved()
  const listRef = useRef<HTMLUListElement>(null)

  const { onPick } = props
  const pick = useCallback(
    (p: Place): void => {
      onPick(p)
      setQuery(placeLabel(p))
      setOpen(false)
    },
    [onPick],
  )
  const deferEnter = useDeferredEnter(q, open && !isPair, s.current, s.results, pick)

  const rows = open && !isPair && q.length >= MIN_QUERY ? s.results : []
  const optionCount = pair ? 1 : rows.length
  const listed = open && q.length >= MIN_QUERY && optionCount > 0
  const live = open && (pair ? near !== null : s.current) && optionCount > 0
  const listId = `${id}-list`

  // The active row stays in view as ↑ ↓ move it through a list taller than its box.
  useEffect(() => {
    if (!live) return
    listRef.current?.querySelector<HTMLElement>(`#${CSS.escape(`${id}-opt-${active}`)}`)?.scrollIntoView({ block: 'nearest' })
  }, [active, live, id])

  const onKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((a) => Math.min(Math.max(0, optionCount - 1), a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter' && open && q.length >= MIN_QUERY) {
      e.preventDefault()
      if (pair) {
        if (pairPlace) pick(pairPlace)
        return
      }
      const p = rows[active]
      if (live && p) pick(p)
      else if (!s.current) deferEnter()
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
    }
  }

  return (
    <div className="combo">
      <label htmlFor={`${id}-input`}>{props.label}</label>
      <input
        id={`${id}-input`}
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        aria-expanded={listed}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={live ? `${id}-opt-${active}` : undefined}
        value={query}
        placeholder="Type a city, or paste coordinates…"
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
          setActive(() => 0)
        }}
        onFocus={() => {
          setActive(() => 0)
          // The field's own place is not searched again on focus; typing (or ↓) does.
          if (!props.value || query !== placeLabel(props.value)) setOpen(true)
        }}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKey}
      />
      {s.pending && open && !isPair && <span className="muted small combo-status">searching…</span>}
      {listed && (
        // Not a Tab stop: Chromium makes a scrolling box focusable, and Tab would land on a list that closes on blur.
        <ul ref={listRef} id={listId} role="listbox" tabIndex={-1} className="combo-list" aria-label={`${props.label} results`} aria-busy={!live}>
          {pair && (
            <li
              id={`${id}-opt-0`}
              role="option"
              aria-selected={live && active === 0}
              aria-disabled={near !== null && !pairPlace ? true : undefined}
              className={live && active === 0 ? 'active' : undefined}
              onMouseDown={(e) => {
                e.preventDefault()
                if (pairPlace) pick(pairPlace)
              }}
              onMouseMove={(e) => {
                if (moved(e)) setActive(() => 0)
              }}
            >
              {/* Two lines, as the intake's coordinate row: what is used, then what the gazetteer says of it (its parts
                  joined by no-break spaces, so a separator never ends or starts a line). */}
              <div>
                Use <span className="num">{n(latLonText(pair.lat.degrees, pair.lon.degrees))}</span>
              </div>
              <div className="muted small">
                {near === null
                  ? 'Looking up the nearest place…'
                  : near.near && pairPlace
                    ? `Nearest place ${[near.near.place.name, n(kmText(near.near.distanceKm)), near.near.tz].map(unbroken).join(SEP)}`
                    : `No gazetteer place within ${n(String(ZONE_NEIGHBOUR_KM))}\u00a0km gives the time zone: search for a place instead`}
              </div>
            </li>
          )}
          {rows.map((p, i) => (
            <li
              key={`${p.geonameId ?? p.name}-${i}`}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={live && i === active}
              className={live && i === active ? 'active' : undefined}
              onMouseDown={(e) => {
                e.preventDefault()
                pick(p)
              }}
              onMouseMove={(e) => {
                if (moved(e)) setActive(() => i)
              }}
            >
              <span>
                <Matched text={placeLabel(p)} query={q} />
              </span>
              <span className="muted small num">
                {' '}
                {[n(coordShortText(p.lat, p.lon)), p.tz].map(unbroken).join(SEP)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {open && !isPair && q.length >= MIN_QUERY && s.current && rows.length === 0 && (
        <span className={s.error ? 'error small' : 'muted small'} role="status">
          {s.error ? `The gazetteer could not be searched: ${s.error}` : `No place in the offline gazetteer matches ‘${q}’. Coordinates can be pasted instead, e.g. 13.08, 80.27.`}
        </span>
      )}
      {open && pairError && (
        <span className="error small" role="status">
          {pairError}
        </span>
      )}
    </div>
  )
}

/**
 * A gazetteer row's content (DESIGN §5): the name with the query's letters underlined and its alias, the admin area,
 * country, zone and population, the coordinates and elevation. Four cells of the row's grid, a line of two each, so the
 * name and the coordinates share one baseline, and the region and the elevation another (birthform.css `.pres`).
 */
function PlaceRow({ p, query }: { p: Place; query: string }): React.JSX.Element {
  const { display } = useApp()
  const n = (t: string): string => toNumerals(t, display.format.numerals)
  return (
    <>
      <div className="nm">
        <Matched text={p.name} query={query} />
        {(p.matchedAlias ?? p.altName) && (
          <span className="alt">
            {' · '}
            <Matched text={(p.matchedAlias ?? p.altName) as string} query={p.matchedAlias ? query : ''} />
          </span>
        )}
      </div>
      <div className="co num">{n(coordShortText(p.lat, p.lon))}</div>
      <div className="sub">{placeSubText(p, display.format.numerals)}</div>
      {/* `elevation unknown` where GeoNames gives none (Tromsø, Maracaibo), never a measured-looking `0 m`. */}
      <div className={p.elevation === null ? 'co elev' : 'co elev num'}>{n(elevationLabel(p.elevation))}</div>
    </>
  )
}

// ---------------------------------------------------------------------------------------------------
// The intake sheet's gazetteer (DESIGN §5 Intake sheet)
// ---------------------------------------------------------------------------------------------------

/** Rows asked of the gazetteer; one more is fetched to know whether there are more (`20+ offline matches`). */
const SHEET_LIMIT = 20
/** The results' scroll thumb: kept this far from the list's top and bottom, and at least this tall. */
const THUMB_INSET = 2
const THUMB_MIN = 16

/** A coordinate pair pasted into the place field, with the nearest gazetteer place (plan E16) when there is one. */
export interface PastedCoordinates {
  lat: number
  lon: number
  near: NearestPlace | null
}

/** The prototype's map pin (screens.js `mappin`): DESIGN §7 draws icons as strokes, never font glyphs. */
function MapPin(): React.JSX.Element {
  return (
    <svg className="ico" width={12} height={12} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path
        d="M8 13.75s4.25-3.9 4.25-7.25a4.25 4.25 0 0 0-8.5 0c0 3.35 4.25 7.25 4.25 7.25ZM8 8a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** A name with the query's letters underlined (DESIGN §5 gazetteer rows). */
function Matched({ text, query }: { text: string; query: string }): React.JSX.Element {
  const m = matchRun(text, query)
  if (!m) return <>{text}</>
  return (
    <>
      {m.before}
      <u>{m.match}</u>
      {m.after}
    </>
  )
}

/**
 * The nearest gazetteer place to pasted coordinates (debounced `nearestPlaces`), for the option that offers them. Null
 * while there is no pair, until it arrives, and when the gazetteer has no place.
 */
function useNearest(pair: CoordinatePair | null): { key: string; near: NearestPlace | null } | null {
  const { api } = useApp()
  const lat = pair ? pair.lat.degrees : null
  const lon = pair ? pair.lon.degrees : null
  const key = lat !== null && lon !== null ? `${lat},${lon}` : ''
  const [got, setGot] = useState<{ key: string; near: NearestPlace | null } | null>(null)
  useEffect(() => {
    if (lat === null || lon === null) return
    let alive = true
    const at = `${lat},${lon}`
    const t = window.setTimeout(() => {
      api
        .nearestPlaces({ lat, lon, k: 1 })
        .then((r) => {
          if (alive) setGot({ key: at, near: unwrap(r)[0] ?? null })
        })
        .catch(() => {
          if (alive) setGot({ key: at, near: null })
        })
    }, DEBOUNCE_MS)
    return () => {
      alive = false
      window.clearTimeout(t)
    }
  }, [api, lat, lon])
  return got && got.key === key ? got : null
}

export function PlaceCombobox(props: {
  /** `bf-place`: the input is `bf-place-input`, the list `bf-place-list`, the options `bf-place-opt-<i>`. */
  id: string
  /** The field's text (the query, or the picked place's name). */
  text: string
  onText: (text: string) => void
  onPick: (p: Place) => void
  onCoordinates: (c: PastedCoordinates) => void
  invalid?: boolean
  describedBy?: string
  labelledBy?: string
  /** ↵ in the field with no list showing (move on to the next field). */
  onEnterIdle?: () => void
  /** Esc with no list showing: true when it was taken (the sheet keeps the picked place), so it goes no further. */
  onEscape?: () => boolean
  /** The text is the picked place's own (focus alone does not search it again). */
  settled?: boolean
  autoFocus?: boolean
}): React.JSX.Element {
  const { id, text, onText, onPick, onCoordinates } = props
  const { display } = useApp()
  /** Figures in the display's numerals. */
  const n = (t: string): string => toNumerals(t, display.format.numerals)
  const [open, setOpen] = useState(false)
  const [focused, setFocused] = useState(false)
  const q = text.trim()
  const pairReading = parseCoordinatePair(q)
  const pair = pairReading.kind === 'ok' ? pairReading.value : null
  const pairError = pairReading.kind === 'error' ? pairReading.message : null
  const isPair = pairReading.kind !== 'empty'
  const s = usePlaceSearch(q, open && !isPair, SHEET_LIMIT + 1)
  const near = useNearest(pair)
  const listRef = useRef<HTMLDivElement>(null)

  const pick = useCallback(
    (p: Place): void => {
      onPick(p)
      setOpen(false)
    },
    [onPick],
  )
  const deferEnter = useDeferredEnter(q, open && !isPair, s.current, s.results, pick)
  const [active, setActive] = useActive(pair ? `pair|${pair.lat.degrees},${pair.lon.degrees}` : `${s.forQuery}|${s.results.length}`)
  const moved = usePointerMoved()

  const rows = isPair ? [] : s.results.slice(0, SHEET_LIMIT)
  const more = !isPair && s.results.length > SHEET_LIMIT
  const showing = open && q.length >= MIN_QUERY && (isPair || rows.length > 0 || s.current || !!s.error)
  const optionCount = pair ? 1 : rows.length
  const live = open && (pair ? near !== null : s.current) && optionCount > 0

  // The active row stays in view as ↑ ↓ move it through a list taller than its box.
  useEffect(() => {
    if (!live) return
    listRef.current?.querySelector<HTMLElement>(`#${CSS.escape(`${id}-opt-${active}`)}`)?.scrollIntoView({ block: 'nearest' })
  }, [active, live, id])

  const takePair = (): void => {
    if (!pair) return
    onCoordinates({ lat: pair.lat.degrees, lon: pair.lon.degrees, near: near?.near ?? null })
    setOpen(false)
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((a) => Math.min(Math.max(0, optionCount - 1), a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
      if (!open || q.length < MIN_QUERY) {
        e.preventDefault()
        props.onEnterIdle?.()
        return
      }
      e.preventDefault()
      if (pair) {
        if (near !== null) takePair()
        return
      }
      const p = rows[active]
      if (live && p) pick(p)
      else if (!s.current) deferEnter()
    } else if (e.key === 'Escape') {
      if (showing) {
        e.preventDefault()
        e.stopPropagation()
        setOpen(false)
      } else if (props.onEscape?.()) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
  }

  // The list's scroll bar is drawn over its rows (a 3 px thumb in their 12 px right padding), not beside them, so the
  // rows and their wash keep the card's full width on a classic-scroll-bar Mac too (the reference's overlay bar).
  const [thumb, setThumb] = useState<{ top: number; height: number } | null>(null)
  const drag = useRef<{ y: number; scroll: number } | null>(null)
  const measureThumb = useCallback((): void => {
    const el = listRef.current
    const next = ((): { top: number; height: number } | null => {
      if (!el || el.scrollHeight <= el.clientHeight + 0.5) return null
      const track = el.clientHeight - 2 * THUMB_INSET
      const height = Math.max(THUMB_MIN, (el.clientHeight / el.scrollHeight) * track)
      const top = THUMB_INSET + (el.scrollTop / (el.scrollHeight - el.clientHeight)) * (track - height)
      return { top: Math.round(top * 2) / 2, height: Math.round(height * 2) / 2 }
    })()
    setThumb((t) => (t === next || (t && next && t.top === next.top && t.height === next.height) ? t : next))
  }, [])
  useLayoutEffect(() => measureThumb(), [measureThumb, showing, rows.length, pair])
  // Like an overlay scroll bar, the thumb shows while the list scrolls (and while it is pointed at, birthform.css): the
  // card says `data-scrolling` until the list has been still for a moment.
  const resultsRef = useRef<HTMLDivElement>(null)
  const scrollIdle = useRef<number | undefined>(undefined)
  const onListScroll = (): void => {
    measureThumb()
    const el = resultsRef.current
    if (!el) return
    el.dataset.scrolling = ''
    window.clearTimeout(scrollIdle.current)
    scrollIdle.current = window.setTimeout(() => {
      delete el.dataset.scrolling
    }, 800)
  }
  useEffect(() => () => window.clearTimeout(scrollIdle.current), [])

  // What the open list holds, or that its search is running; nothing once a place is picked (the list closed) or while
  // the field's own place shows (settled: not searched).
  const aside = !focused || !open || q.length < MIN_QUERY ? null : isPair ? (pair ? 'coordinates' : null) : s.current ? `${matchesText(rows.length, more)} · gazetteer` : s.pending ? 'searching…' : null
  const listId = `${id}-list`

  return (
    <>
      <div className={`bf-input bf-place${focused ? ' focus' : ''}${props.invalid ? ' invalid' : ''}`}>
        <Icon name="search" size={14} />
        <input
          id={`${id}-input`}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-labelledby={props.labelledBy}
          aria-describedby={props.describedBy}
          aria-invalid={props.invalid || undefined}
          aria-expanded={showing}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={live ? `${id}-opt-${active}` : undefined}
          value={text}
          placeholder="Search the gazetteer"
          autoFocus={props.autoFocus}
          onChange={(e) => {
            onText(e.target.value)
            setOpen(true)
            setActive(() => 0)
          }}
          onFocus={() => {
            setFocused(true)
            setActive(() => 0)
            if (!props.settled) setOpen(true)
          }}
          onBlur={() => {
            setFocused(false)
            setOpen(false)
          }}
          onKeyDown={onKey}
        />
        {aside && (
          <span className="aside">
            <Figures text={aside} />
          </span>
        )}
      </div>
      {showing && (
        <div className="bf-results" ref={resultsRef}>
          {/* Not a Tab stop: Chromium makes a scrolling box focusable, and Tab would land on a list that closes on blur. */}
          <div ref={listRef} id={listId} role="listbox" tabIndex={-1} aria-label="Places" aria-busy={!live} className="bf-res-list" onScroll={onListScroll}>
            {pair && (
              <div
                id={`${id}-opt-0`}
                role="option"
                aria-selected={live && active === 0}
                className="pres"
                onMouseDown={(e) => {
                  e.preventDefault()
                  if (near !== null) takePair()
                }}
                onMouseMove={(e) => {
                  if (moved(e)) setActive(() => 0)
                }}
              >
                {/* The coordinates are the option's own name: the right column does not say them again. */}
                <div className="nm">
                  Use <span className="num">{n(latLonText(pair.lat.degrees, pair.lon.degrees))}</span>
                </div>
                <div className="sub">
                  {near === null
                    ? 'Looking up the nearest place…'
                    : near.near
                      ? `Nearest place ${[near.near.place.name, n(kmText(near.near.distanceKm)), near.near.tz].map(unbroken).join(SEP)}`
                      : 'No gazetteer place nearby: enter the zone below'}
                </div>
              </div>
            )}
            {rows.map((p, i) => (
              <div
                key={`${p.geonameId ?? p.name}-${i}`}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={live && i === active}
                className="pres"
                onMouseDown={(e) => {
                  e.preventDefault()
                  pick(p)
                }}
                onMouseMove={(e) => {
                  if (moved(e)) setActive(() => i)
                }}
              >
                <PlaceRow p={p} query={q} />
              </div>
            ))}
          </div>
          {thumb && (
            <div
              className="res-thumb"
              aria-hidden="true"
              style={{ top: `${thumb.top}px`, height: `${thumb.height}px` }}
              onMouseDown={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                const el = listRef.current
                if (!el) return
                e.currentTarget.setPointerCapture(e.pointerId)
                e.currentTarget.dataset.drag = ''
                drag.current = { y: e.clientY, scroll: el.scrollTop }
              }}
              onPointerMove={(e) => {
                const d = drag.current
                const el = listRef.current
                if (!d || !el) return
                const track = el.clientHeight - 2 * THUMB_INSET - thumb.height
                if (track > 0) el.scrollTop = d.scroll + ((e.clientY - d.y) / track) * (el.scrollHeight - el.clientHeight)
              }}
              onPointerUp={(e) => {
                delete e.currentTarget.dataset.drag
                drag.current = null
              }}
              onPointerCancel={(e) => {
                delete e.currentTarget.dataset.drag
                drag.current = null
              }}
            />
          )}
          {!pair && s.current && rows.length === 0 && (
            <div className="res-empty" role="status">
              {s.error ? `The gazetteer could not be searched: ${s.error}` : `No place in the offline gazetteer matches ‘${q}’.`}
            </div>
          )}
          {pairError && (
            <div className="res-empty" role="status">
              {pairError}
            </div>
          )}
          <div className="res-foot">
            <MapPin />
            <span>Not listed? Paste coordinates in any format</span>
            <span className="grow" />
            {/* The keys move through and pick options: with none (no match, unreadable coordinates) there is nothing to say. */}
            {optionCount > 0 && (
              <>
                <Keys chord="arrowup" />
                <Keys chord="arrowdown" />
                <Keys chord="enter" />
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
