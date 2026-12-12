/**
 * Pañcāṅga for any date and place (plan-redesign §3.4; DESIGN §5 Today grammar; panchanga §16; docs/spec/redesign/
 * U5.md §3). The control row carries the day stepper (`,` / `.`, ⇧ ×7), the date field (`g`; `#pv-date`), Today
 * (`n`) and the place (home place, else the birth place; "Set as home"); DESIGN §5 gives the view bar no right side
 * for this section. The head names the day in display type with its vāra line and the clock; the record's warnings
 * sit under it (D22: cautions inline, notes behind "ⓘ n"). Below: the day scroll with a Horā lane, the five limbs
 * (tithi, vāra, nakṣatra, yoga, karaṇa) with the day's kṣaya and vṛddhi flags, Sun and Moon, the kālas and
 * muhūrtas, the calendar, the choghaḍiyā and the 24 horās.
 *
 * Every value is the engine's day record (D24): the view looks up the element holding now (when the day holds it)
 * and formats. Date and place survive tab switches (Activity) and the session (sessionStorage
 * `jyotish.ui.panchanga.v1`). While the next day computes, the last one stays at 60 % with "Updating…" after 150 ms;
 * a day that fails shows the error alone, never the previous day's values under the new date.
 */
import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { SUNRISE_DEFINITION_LABELS } from '@shared/constants'
import type { ChartResult, Place, YearInfo } from '@shared/types'
import { unwrap } from '../api'
import { ChoghadiyaStrip, HoraStrip, horaNoteText, horaStripShown } from '../components/Choghadiya'
import {
  At,
  AtSpan,
  ChoghadiyaNow,
  DayFlagLine,
  DayInfoNotes,
  DayKalas,
  DayLimbs,
  DayShiftNote,
  DayWarnings,
  ErrorWell,
  HalfLength,
  KshayaFollowsTag,
  Ltag,
  QualWord,
  Sep,
  ThenWord,
  TimeWord,
  VaraLine,
  dayCtx,
  dayNotes,
  fig,
  longCivilDate,
  moonSignAt,
  unverifiedAt,
  withChartInstant,
  type DayCtx,
} from '../components/DayParts'
import { DayScroll } from '../components/DayScroll'
import { Icon } from '../components/Icon'
import { PlaceSearch, placeLabel } from '../components/PlaceSearch'
import { homePlaceOf, useTodaySource } from '../components/TodayPanel'
import { Badge, LatLon } from '../components/ui'
import { ayanamsaName, placeText } from '../model/format'
import { settingPointer } from '../model/gochara'
import { langOf as nameLangOf, masaLabel, nakshatraName, nakshatraNameMode, sanskritMode, signName } from '../model/names'
import { SAMVATSARA_NORTH_RULE, SAMVATSARA_SOUTH_RULE } from '../components/PanchangaBlock'
import { eraName, samvatsaraName } from '../components/planetFacts'
import { DATE_RANGE_MESSAGE, inSupportedRange } from '../model/parseInput'
import {
  ADHIKA_TITLE,
  ADHIKA_WORD,
  ERA_WORDS,
  REGION_WORDS,
  RITU_SYSTEM_TRI,
  SANKRANTI_WORD,
  SUNRISE_FULL,
  ayanaName,
  ayanaSystemWords,
  clockSunriseOf,
  connectivesOf,
  dateSunriseOf,
  dayNoteText,
  halvesNote,
  langOf,
  pakshaName,
  qual,
  rituName,
  termLang,
} from '../model/panchangaDay'
import { useDelayed, useSwr } from '../model/swr'
import { civilDate, dayPanchangaZone, formatOffset, shiftCivilDate, type ZoneSpec } from '../model/time'
import { useApp, useNow } from '../state'

const STORE = 'jyotish.ui.panchanga.v1'

interface Stored {
  date: string
  /** A place the user picked here (absent: the home place, else the birth place). */
  place: Place | null
  /** The date is "today" and follows the clock (Today, or the view opened on today). */
  follow: boolean
}

function readStored(): Stored | null {
  try {
    const raw = sessionStorage.getItem(STORE)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<Stored>
    if (typeof v.date !== 'string' || shiftCivilDate(v.date, 0) === null) return null
    const p = v.place
    const place =
      p && typeof p.name === 'string' && typeof p.lat === 'number' && typeof p.lon === 'number' && typeof p.tz === 'string'
        ? {
            name: p.name,
            lat: p.lat,
            lon: p.lon,
            elevation: typeof p.elevation === 'number' ? p.elevation : 0,
            tz: p.tz,
            ...(typeof p.countryCode === 'string' ? { countryCode: p.countryCode } : {}),
            ...(typeof p.admin1 === 'string' ? { admin1: p.admin1 } : {}),
          }
        : null
    return { date: v.date, place, follow: v.follow === true }
  } catch {
    return null
  }
}

/** "YYYY-MM-DD" inside the supported range (astro-core §1.3: 1800-02-01 .. 2399-11-30). */
export function civilInRange(date: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  return !!m && inSupportedRange({ year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) })
}

function isTyping(el: Element | null): boolean {
  if (!el) return false
  const t = el.tagName
  if (t === 'TEXTAREA' || t === 'SELECT' || (el as HTMLElement).isContentEditable) return true
  return t === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range', 'color'].includes((el as HTMLInputElement).type)
}

/**
 * A view's single-key shortcuts (plan-redesign keyboard map; U4's rule for its non-arrow keys): no modifier but Shift,
 * single-key shortcuts on, the view showing (not hidden by Activity or under `inert`), no modal open, not typing, and
 * focus not in a widget that reads letters or punctuation (a dialog, a list box, a menu, a combo box). The view-bar tab
 * list, a radio group, the inspector and the time bar own only their arrow keys, and these views bind none, so `,` `.`
 * `n` `g` work there too: click "Pañcāṅga" in the view bar, then press `.`. `onKey` gets the physical key (`e.code`)
 * and Shift, and returns whether it acted.
 */
export function useViewKeys(rootRef: RefObject<HTMLElement | null>, onKey: (code: string, shift: boolean) => boolean): void {
  const { display } = useApp()
  const singleKeys = display.ui.singleKeyShortcuts
  const ref = useRef(onKey)
  useEffect(() => {
    ref.current = onKey
  })
  useEffect(() => {
    if (!singleKeys) return
    const h = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
      const root = rootRef.current
      if (!root || !root.getClientRects().length || root.closest('[inert]')) return
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
      const a = document.activeElement
      if (isTyping(a) || a?.closest('[role="dialog"], [role="listbox"], [role="menu"], [role="combobox"]')) return
      if (ref.current(e.code, e.shiftKey)) e.preventDefault()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [singleKeys, rootRef])
}

/** A keycap button (24 × 24 hit area, the U4 Daśā grammar). */
export function KeyCap(props: { icon: 'arrowl' | 'arrowr'; label: string; keys?: string; onClick: () => void }): React.JSX.Element {
  return (
    <button type="button" className={`kcap-btn ${props.icon === 'arrowl' ? 'l' : 'r'}`} aria-label={props.label} aria-keyshortcuts={props.keys} title={props.label} onClick={props.onClick}>
      <kbd className="kc-ico" aria-hidden="true">
        <Icon name={props.icon} size={10} />
      </kbd>
    </button>
  )
}

const spotKey = (p: Pick<Place, 'lat' | 'lon' | 'tz'> | null | undefined): string => (p ? `${p.lat},${p.lon},${p.tz}` : '')

/** The same spot on the Earth in the same zone (a home place stores no admin area or country). */
export function samePlace(a: Pick<Place, 'lat' | 'lon' | 'tz'> | null | undefined, b: Pick<Place, 'lat' | 'lon' | 'tz'> | null | undefined): boolean {
  return !!a && !!b && spotKey(a) === spotKey(b)
}

/**
 * The key of a place field (`PlaceSearch` takes its text from `value` when it mounts). It changes only when the place
 * changes from outside the field (a reset, another home place, another chart), so a pick made in the field keeps the
 * field mounted and the keyboard focus in it. Call `picking` with the place the field is about to report.
 */
export function usePlaceFieldKey(place: Place | null): { fieldKey: number; picking: (p: Place) => void } {
  const k = spotKey(place)
  const [s, setS] = useState<{ k: string; gen: number; picked: string | null }>({ k, gen: 0, picked: null })
  let cur = s
  if (s.k !== k) {
    cur = { k, gen: s.picked === k ? s.gen : s.gen + 1, picked: null }
    setS(cur)
  }
  const picking = useCallback((p: Place) => setS((x) => ({ ...x, picked: spotKey(p) })), [])
  return { fieldKey: cur.gen, picking }
}

/**
 * A panel title (DESIGN §2.2 card title, 15/20 in the display face; the IAST name in the UI face as the prototype's
 * `.sa`, its Devanagari gloss after it), with an English note and anything on the right (the choghaḍiyā now). A panel
 * with no Sanskrit name of its own takes an English one (`en`, in the same face and weight) and no gloss: the transit
 * events beside the Gocara table (U5 f2 #10: titled "Ledger Gocara", one view showed two Gocara panels).
 */
export function PanelTitle({ id, iast, deva, en, lead, note, badge, right }: { id: string; note?: ReactNode; badge?: ReactNode; right?: ReactNode; lead?: string } & ({ iast: string; deva: string; en?: undefined } | { en: string; iast?: undefined; deva?: undefined })): React.JSX.Element {
  return (
    <header className="panel-h">
      <h3 id={id}>
        {lead && (
          <>
            <b>{lead}</b>{' '}
          </>
        )}
        {en !== undefined ? (
          en
        ) : (
          <>
            <span lang="sa-Latn">{iast}</span>
            <span className="deva-gloss" lang="sa-Deva">
              {deva}
            </span>
          </>
        )}
      </h3>
      {badge}
      {note && <span className="h-note">{note}</span>}
      {right && (
        <>
          <span className="grow" />
          {right}
        </>
      )}
    </header>
  )
}

/**
 * Where a day view's place comes from, one affordance and one phrasing in Pañcāṅga and Transits (U5 QA2 #25): the note
 * "Home place" while the place is the home place, else the link "Set as home"; and, while a picked place stands in for
 * the default, the link back to it ("Use home place", or "Use birthplace" when there is no home place). A link that
 * removes itself hands the focus to the slot beside it (never to <body>).
 */
export function PlaceSource({ what, place, picked, birth, onReset }: { what: string; place: Place | null; picked: Place | null; birth: Place | null; onReset: () => void }): React.JSX.Element | null {
  const { display, setDisplay, announce } = useApp()
  const home = display.home.place
  const slot = useRef<HTMLElement | null>(null)
  const refocus = useRef(false)
  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    slot.current?.focus()
  })
  if (!place) return null
  const fallback = home ?? birth
  const showReset = picked !== null && fallback !== null && !samePlace(picked, fallback)
  const setSlot = (el: HTMLElement | null): void => {
    slot.current = el
  }
  return (
    <>
      {samePlace(place, home) ? (
        <span ref={setSlot} className="t3 place-src" tabIndex={-1}>
          Home place
        </span>
      ) : (
        <button
          ref={setSlot}
          type="button"
          className="linkbtn"
          onClick={() => {
            setDisplay({ home: { place: homePlaceOf(place) } })
            refocus.current = true
            announce(`${placeLabel(place)} is now the home place`)
          }}
          title={`Use ${placeLabel(place)} as the home place: Today on Home, and the default place of Pañcāṅga and Transits`}
        >
          Set as home
        </button>
      )}
      {showReset && fallback && (
        <button
          type="button"
          className="linkbtn"
          onClick={() => {
            onReset()
            refocus.current = true
            announce(`${what}: ${home ? 'the home place' : 'the birthplace'}, ${placeLabel(fallback)}`)
          }}
        >
          {home ? 'Use home place' : 'Use birthplace'}
        </button>
      )}
    </>
  )
}

export function PanchangaView({ chart, idPrefix = 'pv' }: { chart: ChartResult | null; sub?: string; onSub?: (s: string) => void; idPrefix?: string }): React.JSX.Element {
  const { api, calc, display, mode, announce } = useApp()
  const nowRaw = useNow()
  const stored = useMemo(() => readStored(), [])
  const [picked, setPicked] = useState<Place | null>(stored?.place ?? null)
  const home = display.home.place
  const birth = chart?.input.place ?? null
  const place: Place | null = picked ?? home ?? birth
  const tz = place?.tz ?? null
  const zone: ZoneSpec | null = useMemo(() => (tz ? { kind: 'iana', zone: tz, label: tz } : null), [tz])
  const pk = place ? `${place.lat},${place.lon},${place.elevation},${place.tz}` : ''

  // "Today" is the record the engine gives for now, as on Home (`useTodaySource`: the day request with the instant,
  // panchanga §15.14; U5 f4): before today's sunrise at the place the Vedic day of the civil date before; late on a date
  // with no sunrise of its own the next date's day (from local mean midnight); between that midnight and the first
  // sunrise after a polar night the date's record without a sunrise. While `follow` holds (Today, not stepped or typed)
  // the view shows it and moves with the clock: the Day field names its date, and the last day stands while the next is
  // asked for, so the date never flickers through a day that does not hold now. A date stepped to or typed is asked for
  // by its date (§16.1), the ordinary record of that date.
  const calcKey = useMemo(() => JSON.stringify(calc), [calc])
  const [follow, setFollow] = useState(stored ? stored.follow : true)
  const civilToday = civilDate(nowRaw, zone ?? { kind: 'fixed', offsetMinutes: 0, label: 'UTC' })
  const todaySrc = useTodaySource(place, nowRaw, `panchanga-${idPrefix}`.slice(0, 64))
  const hinduToday = todaySrc.today?.date ?? todaySrc.last?.date ?? civilToday
  const [date, setDate] = useState(() => stored?.date ?? civilToday)
  const day = follow ? hinduToday : date

  const [draft, setDraft] = useState<string | null>(null)
  const singleKeys = display.ui.singleKeyShortcuts
  const rootRef = useRef<HTMLDivElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify({ date: day, place: picked, follow } satisfies Stored))
    } catch {
      // storage full or blocked: the state still lives in the view
    }
  }, [day, picked, follow])

  const step = useCallback(
    (n: number) => {
      const next = shiftCivilDate(day, n)
      if (!next) return
      if (!civilInRange(next)) {
        announce(DATE_RANGE_MESSAGE)
        return
      }
      setFollow(false)
      setDate(next)
      setDraft(null)
      announce(longCivilDate(next, display.format.numerals))
    },
    [day, announce, display.format.numerals],
  )
  const goToday = useCallback(() => {
    setFollow(true)
    setDraft(null)
    announce(`Today, ${longCivilDate(hinduToday, display.format.numerals)}`)
  }, [hinduToday, announce, display.format.numerals])

  useViewKeys(rootRef, (code, shift) => {
    if (code === 'Comma') step(shift ? -7 : -1)
    else if (code === 'Period') step(shift ? 7 : 1)
    else if (code === 'KeyN' && !shift) goToday()
    else if (code === 'KeyG' && !shift) {
      dateRef.current?.focus()
      dateRef.current?.select()
    } else return false
    return true
  })

  // One request sequence for both (the last day stays while the next computes, whichever way it is asked for).
  const key = !place ? null : follow ? todaySrc.key : `date|${day}|${pk}|${calcKey}`
  const swr = useSwr(
    key,
    follow ? todaySrc.fetch : async () => unwrap(await api.dayPanchanga({ date: day, place: place as Place, settings: calc, coalesceKey: `panchanga-${idPrefix}`.slice(0, 64) })),
  )
  // A failed day shows its error alone: the previous day's values never stand under the new date.
  const failed = swr.error !== null && swr.valueKey !== swr.key
  const rec = failed ? null : swr.value
  // The chart's own instant reads from its UTC echo wherever the record holds it (U5 f1 item 5, `withChartInstant`):
  // on the birth day under the sunrise anchor the Sunrise row, the vāra line, the scroll and the strips name the minute
  // the inspector and the header name for it. Every other instant keeps display §9.6.0's reading.
  const chartTime = chart?.time ?? null
  const p = useMemo(() => (rec && chartTime ? withChartInstant(rec, chartTime) : rec), [rec, chartTime])
  const updating = useDelayed(swr.pending && p !== null ? swr.key : null, 150)
  const field = usePlaceFieldKey(place)

  const draftText = draft?.trim() ?? null
  const draftProblem = draftText === null ? null : shiftCivilDate(draftText, 0) === null ? 'Write the date as YYYY-MM-DD.' : civilInRange(draftText) ? null : DATE_RANGE_MESSAGE
  const commitDraft = (how: 'enter' | 'blur'): void => {
    if (draftText === null) return
    if (draftProblem) {
      if (how === 'enter') announce(draftProblem)
      else setDraft(null)
      return
    }
    if (draftText !== day) {
      setFollow(false)
      setDate(draftText)
    }
    setDraft(null)
  }
  const c = p ? dayCtx(p, nowRaw, dayPanchangaZone(p), mode, display, calc.panchanga.masa.display) : null
  const notes = p ? dayNotes(p, calc.panchanga.nearBoundarySeconds, display.format.numerals) : []
  const polar = !!p && p.sun.sunrise === null
  // Before sunrise the Day field holds the Vedic day's date, the civil date before now's (and late on a date with no
  // sunrise of its own, the next): the field is described by the note under the vāra line that says so
  // (`DayShiftNote`), and its title repeats it.
  const hdayText = c && p && p.date === day ? dayNoteText(p, c.now, c.zone, display.format.numerals) : null

  return (
    <div className="view-panchanga pv-root" ref={rootRef}>
      <div className="pv-bar">
        <div className="pv-keys">
          <div className="ctl ctl-keys" role="group" aria-label="Day">
            <span className="lbl">Day</span>
            <KeyCap icon="arrowl" label="Previous day (⇧ a week)" keys={singleKeys ? ', Shift+,' : undefined} onClick={() => step(-1)} />
            <KeyCap icon="arrowr" label="Next day (⇧ a week)" keys={singleKeys ? '. Shift+.' : undefined} onClick={() => step(1)} />
          </div>
          <label className="pv-date" htmlFor="pv-date">
            <span className="visually-hidden">Date (YYYY-MM-DD)</span>
            <input
              ref={dateRef}
              id="pv-date"
              className={`num${draftProblem ? ' bad' : ''}`}
              type="text"
              inputMode="numeric"
              spellCheck={false}
              autoComplete="off"
              aria-keyshortcuts={singleKeys ? 'G' : undefined}
              aria-invalid={draftProblem ? true : undefined}
              aria-describedby={hdayText !== null && !draftProblem ? `${uid}-hday` : undefined}
              title={draftProblem ?? hdayText ?? undefined}
              value={draft ?? day}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => commitDraft('blur')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitDraft('enter')
                else if (e.key === 'Escape' && draft !== null) {
                  e.preventDefault()
                  e.stopPropagation()
                  setDraft(null)
                }
              }}
            />
            {singleKeys && <kbd aria-hidden="true">G</kbd>}
          </label>
          <span className="vdiv" aria-hidden="true" />
          <button type="button" className={`ctl pv-today${follow ? ' on' : ''}`} aria-pressed={follow} onClick={goToday} aria-keyshortcuts={singleKeys ? 'N' : undefined} title={follow ? `Today: the day follows the clock${singleKeys ? ' (n)' : ''}` : singleKeys ? 'Today (n)' : 'Today'}>
            <Icon name="target" size={12} />
            Today
            {singleKeys && <kbd aria-hidden="true">N</kbd>}
          </button>
        </div>
        <div className="pv-place">
          <PlaceSearch
            key={field.fieldKey}
            label="Place"
            value={place}
            onPick={(x) => {
              field.picking(x)
              setPicked({ name: x.name, lat: x.lat, lon: x.lon, elevation: x.elevation, tz: x.tz, ...(x.countryCode ? { countryCode: x.countryCode } : {}), ...(x.admin1 ? { admin1: x.admin1 } : {}) })
            }}
            id={`${uid}-place`}
          />
          <PlaceSource what="Place" place={place} picked={picked} birth={birth} onReset={() => setPicked(null)} />
        </div>
      </div>

      <header className="pv-head">
        <div className="pv-day">
          <h2 className="date">{longCivilDate(day, display.format.numerals)}</h2>
          {c && p && p.date === day && (
            <>
              <VaraLine c={c} place={p.place.name} sunriseTitle={`Sunrise: ${SUNRISE_FULL[p.sunriseDefinition]}`} />
              <DayShiftNote c={c} id={`${uid}-hday`} />
            </>
          )}
        </div>
        <div className="pv-meta">
          <span className="updating" role="status">
            {updating ? 'Updating…' : ''}
          </span>
          <DayInfoNotes notes={notes} d={display} />
          {c && p && (
            <span className="t3 zone" title={c.zone.kind === 'iana' ? c.zone.zone : c.zone.label}>
              times in {c.zoneName}
              {!c.zoneName.startsWith('UTC') && (
                <>
                  <Sep />
                  {fig(formatOffset(p.civilOffset.minutes), display)}
                </>
              )}
            </span>
          )}
        </div>
      </header>

      {!place && <p className="t2">Choose a place to compute the day.</p>}
      {swr.error && (
        <ErrorWell onRetry={swr.retry}>
          The pañcāṅga for {longCivilDate(day, display.format.numerals)} could not be computed ({swr.error}). Try again, or choose another date or place.
        </ErrorWell>
      )}
      {c && p && (
        <div className={`pv-body${updating ? ' stale' : ''}`} aria-busy={swr.pending}>
          <DayWarnings notes={notes} />
          {/* The scroll runs sunrise to next sunrise: a day without either end has no scroll (U5 f1 item 2: Tromsø
              2025-11-22 has its sunrise and no next one, and drew an empty panel). */}
          {!polar && p.sun.nextSunrise !== null && (
            <section className="panel pv-scroll" aria-label="The day from sunrise to sunrise">
              <DayScroll p={p} now={c.now} zone={c.zone} mode={mode} d={display} withHora />
            </section>
          )}
          <div className="pv-grid">
            <section className="panel" aria-labelledby={`${uid}-limbs ${uid}-limbs-n`}>
              <PanelTitle id={`${uid}-limbs`} iast="Pañca aṅga" deva="पञ्च अङ्ग" note={<span id={`${uid}-limbs-n`}>the five limbs</span>} />
              <DayLimbs c={c} withHora={false} withVara />
              <DayFlagLine c={c} />
            </section>
            <section className="panel" aria-labelledby={`${uid}-sun ${uid}-sun-n`}>
              <PanelTitle id={`${uid}-sun`} iast="Sūrya · Candra" deva="सूर्य · चन्द्र" note={<span id={`${uid}-sun-n`}>Sun and Moon</span>} />
              <SunMoon c={c} />
            </section>
            {!polar && (
              <section className="panel" aria-labelledby={`${uid}-kala ${uid}-kala-n`}>
                <PanelTitle id={`${uid}-kala`} iast="Kāla · Muhūrta" deva="काल · मुहूर्त" note={<span id={`${uid}-kala-n`}>periods of the day</span>} />
                <DayKalas c={c} />
                <Periods c={c} />
              </section>
            )}
            {!polar && (
              <section className="panel" aria-labelledby={`${uid}-cal ${uid}-cal-n`}>
                <PanelTitle id={`${uid}-cal`} iast="Māsa · Saṃvat" deva="मास · संवत्" note={<span id={`${uid}-cal-n`}>calendar</span>} />
                <CalendarKv c={c} />
              </section>
            )}
          </div>
          {(p.choghadiya || horaStripShown(p)) && (
            <div className="pv-strips">
              {p.choghadiya && (
                <section className="panel chog" aria-labelledby={`${uid}-chog`}>
                  <PanelTitle id={`${uid}-chog`} iast="Choghaḍiyā" deva="चौघड़िया" note={halvesNote(p.choghadiya.day.length, p.choghadiya.night.length)} right={<ChoghadiyaNow c={c} />} />
                  <ChoghadiyaStrip p={p} now={c.now} zone={c.zone} mode={mode} d={display} withTimes />
                </section>
              )}
              {horaStripShown(p) && (
                <section className="panel chog" aria-labelledby={`${uid}-hora`}>
                  <PanelTitle
                    id={`${uid}-hora`}
                    iast="Horā"
                    deva="होरा"
                    badge={unverifiedAt(p, 'panchanga §15.4') ? <Badge kind="unverified">Unverified</Badge> : undefined}
                    note={
                      // From the record's count: `twelve of the day, twelve of the night`, or `twelve of the day` where
                      // the night's are not computed (no next sunrise), or `24 equal hours from sunrise`.
                      <>
                        {horaNoteText(p)}; the first is the <span lang="sa-Latn">vāra</span> lord’s
                      </>
                    }
                  />
                  <HoraStrip p={p} now={c.now} zone={c.zone} mode={mode} d={display} />
                </section>
              )}
            </div>
          )}
          <p className="pv-foot">
            {/* The setting's option in the Settings view's own words, then where it lives in the app's one path grammar
                (U5 f2 item 3: `Settings: <option>` was the retired form, and named an option value, not a place). */}
            <span title={`Sunrise definition: ${SUNRISE_DEFINITION_LABELS[p.sunriseDefinition]}. Settings › ${settingPointer('core.sunrise.definition')}.`}>
              Sunrise: {SUNRISE_FULL[p.sunriseDefinition]}
              <Sep />
            </span>
            <span>
              <span lang="sa-Latn">Ayanāṃśa</span>: {ayanamsaName(p.ayanamsaMode)}
              {p.calendarAyanamsa && p.calendarAyanamsa !== p.ayanamsaMode && <> (calendar: {ayanamsaName(p.calendarAyanamsa)})</>}
              <Sep />
            </span>
            <span title={placeLabel(p.place)}>
              {placeText(p.place)} <LatLon lat={p.place.lat} lon={p.place.lon} />
            </span>
          </p>
        </div>
      )}
    </div>
  )
}

function Row({ k, children, title }: { k: React.ReactNode; children: React.ReactNode; title?: string }): React.JSX.Element {
  return (
    <div className="kv-r" title={title}>
      <dt>{k}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function SunMoon({ c }: { c: DayCtx }): React.JSX.Element {
  const { p, mode } = c
  const sr = p.sun.sunrise
  const ss = p.sun.sunset
  const nsr = p.sun.nextSunrise
  const me = p.moonEvents
  const moon = moonSignAt(p, c.now ?? sr)
  const nextMoon = moon ? p.moonRashi[moon.i + 1] : undefined
  const L = langOf(mode)
  const sk = p.sunRashi.sankrantiToday
  const sunName = signName(p.sunRashi.index, mode)
  const sankranti = qual(SANKRANTI_WORD, mode)
  const w = connectivesOf(mode)
  // A date without its sunrise (SUNRISE_POLAR): one Sunrise row, not three rows of "none" (U5 QA #27), saying what the
  // record says and no more (W4): the date has no sunrise of its own. Whether the Sun stays up or down is not in the
  // record, and on a §15.0.5 date it rises during the date for another one (Vorkuta 2020-07-07 23:04 MSK starts the
  // next date's Vedic day): that instant and its reason are the engine's (`clockSunriseOf`). The record of an instant
  // before the date's own sunrise (panchanga §15.14's second branch, Today at Tromsø 2027-01-19 09:00) names that sunrise
  // as the start of the date's Vedic day (`dateSunriseOf`), never "none".
  const noSun = sr === null && ss === null && nsr === null
  const clockSr = noSun ? clockSunriseOf(p) : null
  const dateSr = noSun ? dateSunriseOf(p) : null
  return (
    <dl className="kv">
      {noSun && dateSr !== null ? (
        <Row k="Sunrise">
          <span className="it">
            <At jd={dateSr} c={c} /> <span className="t3">starts this date’s Vedic day</span>
          </span>
        </Row>
      ) : noSun ? (
        <Row k="Sunrise">
          <span className="it t3">
            none for this date
            {clockSr && <Sep />}
          </span>
          {clockSr && (
            <span className="it">
              <At jd={clockSr.at} c={c} /> <span className="t3">{clockSr.kind === 'startsNextDay' ? 'starts the next date’s Vedic day' : 'falls before local mean midnight'}</span>
            </span>
          )}
        </Row>
      ) : (
        <>
          <Row k="Sunrise">{sr !== null ? <At jd={sr} c={c} /> : <span className="t3">none</span>}</Row>
          <Row k="Sunset">{ss !== null ? <At jd={ss} c={c} /> : <span className="t3">none</span>}</Row>
          <Row k="Next sunrise">{nsr !== null ? <At jd={nsr} c={c} /> : <span className="t3">none</span>}</Row>
        </>
      )}
      {/* The day length whenever the record has a sunrise and a sunset; the night's from the record, `not computed`
          without a next sunrise (U5 f2 item 2: the whole row was dropped, and the computed day length with it). */}
      {sr !== null && ss !== null && (
        <Row k="Day · night">
          <HalfLength c={c} half="day" />
          <Sep />
          <HalfLength c={c} half="night" />
        </Row>
      )}
      {me && (
        <>
          <Row k="Moonrise">{me.moonrise !== null ? <At jd={me.moonrise} c={c} /> : <span className="t3">no moonrise this day</span>}</Row>
          <Row k="Moonset">{me.moonset !== null ? <At jd={me.moonset} c={c} /> : <span className="t3">no moonset this day</span>}</Row>
        </>
      )}
      {moon && (
        <Row k="Moon sign">
          <span className="it">
            <span lang={L}>{signName(moon.index, mode)}</span>
            {moon.since !== null && (
              <>
                {' '}
                <TimeWord c={c} jd={moon.since} word="since" w={w} />
              </>
            )}
            {nextMoon && (
              <>
                {' '}
                <TimeWord c={c} jd={p.moonRashi[moon.i]!.end} word="until" w={w} />
                <Sep />
              </>
            )}
          </span>
          {nextMoon && (
            <span className="it">
              <ThenWord w={w} /> <span lang={L}>{signName(nextMoon.index, mode)}</span>
            </span>
          )}
        </Row>
      )}
      <Row k="Sun sign">
        <span lang={L}>{sunName}</span>
        {sk !== null && (
          <>
            {' '}
            <TimeWord c={c} jd={sk} word="until" w={w} />{' '}
            <Ltag title={`The Sun leaves ${sunName} today: its saṃkrānti`} lang={sankranti.lang}>
              {sankranti.text}
            </Ltag>
          </>
        )}
      </Row>
    </dl>
  )
}

/** A window's nakṣatra, muted: `in Revatī`, `in रेवती` (the connective English in every label mode: U5 w2r #6). */
function InNakshatra({ i, c }: { i: number; c: DayCtx }): React.JSX.Element {
  const w = connectivesOf(c.mode)
  return (
    <span className="t3">
      {w.in} <span lang={nameLangOf(nakshatraNameMode(c.d))}>{nakshatraName(i, c.d)}</span>
    </span>
  )
}

/** The muhūrtas and windows of panchanga §15 the record carries (E6b `periods`), and Bhadrā from the karaṇa list. */
function Periods({ c }: { c: DayCtx }): React.JSX.Element | null {
  const { p } = c
  const pr = p.periods
  const nowIn = (s: { start: number; end: number }): boolean => c.now !== null && c.now >= s.start && c.now < s.end
  // Each span is one unbreakable item; the separator ends the item before it, so a wrapped line never starts with it.
  const span = (s: { start: number; end: number }, k: number, n: number, extra?: ReactNode): React.JSX.Element => (
    <span key={k} className="span">
      <AtSpan s={s} c={c} />
      {extra}
      {nowIn(s) && (
        <>
          {' '}
          <span className="state now">now</span>
        </>
      )}
      {k < n - 1 && <Sep />}
    </span>
  )
  const none = <span className="t3">none this day</span>
  // An item the record does not compute (panchanga §15.0.2 `flags.unavailable`: Niśītha needs the night, so a day without
  // its next sunrise has none computed) is said so, never "none this day" (U5 f1 item 2).
  const notComputed = <span className="t3">not computed</span>
  const absent = (key: string): React.JSX.Element => (p.flags.unavailable?.includes(key) ? notComputed : none)
  // Bhadrā is the Viṣṭi karaṇa: its whole span as the record lists it (it may begin before sunrise or end after the
  // next one; the clock's `−1d` / `+1d` says so).
  const bhadra = p.karana.filter((k) => k.name === 'Vishti')
  return (
    <dl className="kv periods">
      {pr && <Row k={<span lang="sa-Latn">Durmuhūrta</span>}>{pr.durmuhurta.length ? pr.durmuhurta.map((s, k, a) => span(s, k, a.length)) : absent('durmuhurta')}</Row>}
      {pr && (
        <Row k={<span lang="sa-Latn">Varjyam</span>}>
          {pr.varjyam.length
            ? pr.varjyam.map((v, k, a) =>
                span(
                  v,
                  k,
                  a.length,
                  <>
                    {' '}
                    <InNakshatra i={v.nakshatra} c={c} />
                  </>,
                ),
              )
            : none}
        </Row>
      )}
      {pr && (
        <Row k={<span lang="sa-Latn">Amṛta kāla</span>}>
          {pr.amritaKala.length
            ? pr.amritaKala.map((v, k, a) =>
                span(
                  v,
                  k,
                  a.length,
                  <>
                    {' '}
                    <InNakshatra i={v.nakshatra} c={c} />
                  </>,
                ),
              )
            : none}
        </Row>
      )}
      <Row k={<span lang="sa-Latn">Bhadrā</span>} title="The Viṣṭi karaṇa (Bhadrā), its whole span">
        {bhadra.length ? bhadra.map((s, k, a) => span(s, k, a.length)) : none}
      </Row>
      {pr && <Row k={<span lang="sa-Latn">Brāhma muhūrta</span>}>{pr.brahmaMuhurta ? span(pr.brahmaMuhurta, 0, 1) : absent('brahmaMuhurta')}</Row>}
      {pr && <Row k={<span lang="sa-Latn">Niśītha</span>}>{pr.nishita ? span(pr.nishita, 0, 1) : absent('nishita')}</Row>}
    </dl>
  )
}

function MonthFlags({ m, mode, kshayaFollows }: { m: { adhika: boolean }; mode: DayCtx['mode']; kshayaFollows: boolean }): React.JSX.Element {
  return (
    <>
      {m.adhika && (
        <>
          {' '}
          <Ltag tone="caution" title={ADHIKA_TITLE} lang={termLang(mode)}>
            {ADHIKA_WORD[mode]}
          </Ltag>
        </>
      )}
      {kshayaFollows && (
        <>
          {' '}
          <KshayaFollowsTag mode={mode} />
        </>
      )}
    </>
  )
}

/**
 * The saṃvatsara (panchanga §13.2–13.4) in the label mode, in the birth pañcāṅga's order and words (cohesion review 11:
 * one order on every screen, `PanchangaBlock`): the southern name, then the northern one, always both (a reader sees
 * that the two reckonings agree, not one name whose reckoning is unsaid), each titled with its rule as the birth block
 * titles it (`SAMVATSARA_SOUTH_RULE`, `SAMVATSARA_NORTH_RULE`); last, the Kārttikādi (Gujarati) name of the Vikrama year
 * where it differs from the northern. Each name keeps its qualifier on its line; the separator never starts a line.
 */
function SamvatsaraRow({ y, mode, unverified }: { y: YearInfo; mode: DayCtx['mode']; unverified: boolean }): React.JSX.Element {
  const { calc, display } = useApp()
  // A saṃvatsara is a Sanskrit name: IAST in English mode too (model/names `sanskritMode`), as the birth block writes it.
  const L = termLang(mode)
  const sm = sanskritMode(mode)
  const showKartikadi = y.samvatsaraKartikadi !== y.samvatsaraNorth
  return (
    <Row k={<span lang="sa-Latn">Saṃvatsara</span>} title="The year’s name in the 60-year cycle">
      <span className="it" title={SAMVATSARA_SOUTH_RULE}>
        <span lang={L}>{samvatsaraName(y.samvatsaraSouth, sm)}</span> <QualWord q={qual(REGION_WORDS.south, mode)} />
        <Sep />
      </span>
      <span className="it" title={SAMVATSARA_NORTH_RULE[calc.panchanga.samvatsara.north]}>
        <span lang={L}>{samvatsaraName(y.samvatsaraNorth, sm)}</span> <QualWord q={qual(REGION_WORDS.north, mode)} />
        {unverified && <Badge kind="unverified">Unverified</Badge>}
        {showKartikadi && <Sep />}
      </span>
      {showKartikadi && (
        <span className="it" title={`The Kārttikādi (Gujarati) Vikrama year ${fig(y.vsKartikadi, display)}, named (Vikrama + 8) in the 60-year cycle`}>
          <span lang={L}>{samvatsaraName(y.samvatsaraKartikadi, sm)}</span> <QualWord q={qual(ERA_WORDS.kartikadi, mode)} />
        </span>
      )}
    </Row>
  )
}

function CalendarKv({ c }: { c: DayCtx }): React.JSX.Element {
  const { p, mode } = c
  // Month, pakṣa, ṛtu and ayana names are Sanskrit: IAST in English mode too (model/names `sanskritMode`).
  const L = termLang(mode)
  const m = p.masa
  const y = p.year
  const north = unverifiedAt(p, 'panchanga §13.4')
  return (
    <dl className="kv">
      {m && (
        <>
          <Row k={<span lang="sa-Latn">Amānta</span>} title="The lunar month from new moon to new moon">
            <span lang={L}>{masaLabel(m.amanta.name, false, mode)}</span>
            <MonthFlags m={m.amanta} mode={mode} kshayaFollows={m.amanta.kshayaFollows === true} />
          </Row>
          <Row k={<span lang="sa-Latn">Pūrṇimānta</span>} title="The lunar month from full moon to full moon">
            <span lang={L}>{masaLabel(m.purnimanta.name, false, mode)}</span>
            <MonthFlags m={m.purnimanta} mode={mode} kshayaFollows={false} />
          </Row>
        </>
      )}
      {p.paksha && (
        <Row k={<span lang="sa-Latn">Pakṣa</span>}>
          <span lang={L}>{pakshaName(p.paksha, mode)}</span>
        </Row>
      )}
      {p.ritu && (
        <Row k={<span lang="sa-Latn">Ṛtu</span>}>
          <span lang={L}>{rituName(p.ritu, mode)}</span>
          {p.rituSystem && (
            <>
              {' '}
              <QualWord q={qual(RITU_SYSTEM_TRI[p.rituSystem], mode)} />
            </>
          )}
        </Row>
      )}
      {p.ayana && (
        <Row k={<span lang="sa-Latn">Ayana</span>}>
          <span lang={L}>{ayanaName(p.ayana, mode)}</span>
          {p.ayanaSystem && (
            <>
              {' '}
              <span className="t3">
                {ayanaSystemWords(p.ayanaSystem, p.ayana, mode).map((q, k) => (
                  <Fragment key={k}>
                    {k > 0 && ' '}
                    <span lang={q.lang}>{q.text}</span>
                  </Fragment>
                ))}
              </span>
            </>
          )}
        </Row>
      )}
      {y && (
        <>
          {/* The keys in IAST, as every key of this list (U5 f2 #4: in Devanagari mode शक, विक्रम and कलि stood among
              IAST keys, and their taller Devanagari line set the rows 1.5 px off the values' baselines). */}
          <Row k={<span lang="sa-Latn">{eraName('shaka', 'iast')}</span>}>
            <b className="num">{fig(y.shaka, c.d)}</b>
          </Row>
          <Row k={<span lang="sa-Latn">{eraName('vikrama', 'iast')}</span>} title="Vikrama saṃvat">
            <span className="it">
              <b className="num">{fig(y.vsChaitradi, c.d)}</b> <QualWord q={qual(ERA_WORDS.chaitradi, mode)} />
              {y.vsKartikadi !== y.vsChaitradi && <Sep />}
            </span>
            {y.vsKartikadi !== y.vsChaitradi && (
              <span className="it">
                <b className="num">{fig(y.vsKartikadi, c.d)}</b> <QualWord q={qual(ERA_WORDS.kartikadi, mode)} />
              </span>
            )}
          </Row>
          <Row k={<span lang="sa-Latn">{eraName('kali', 'iast')}</span>}>
            <b className="num">{fig(y.kali, c.d)}</b>
          </Row>
          <SamvatsaraRow y={y} mode={mode} unverified={north} />
        </>
      )}
    </dl>
  )
}
