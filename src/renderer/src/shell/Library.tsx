/**
 * Home (U7b; DESIGN §5 Home, reference 01-home; port of prototype screens.js `homeScreen`, `libraryRow`, `sbItem`):
 * the library sidebar, the library (title, Import, New chart, search and filter, the chart table), the prep brief of
 * the selected chart, the Daśā activity lanes and Coming up, and the Today · Pañcāṅga panel (U5's `TodayPanel`).
 *
 * - Frozen e2e contract: `ul.chart-list > li[.active] > .chart-item > .ci-name + .ci-meta`. `.chart-item` (the name
 *   and place) opens the chart; `li.active` is the chart of the most recently shown tab. The rest of a row selects it
 *   for the prep brief; a double click or Return opens it; ↑ ↓ Home End move the selection (one Tab stop, the selected
 *   row's `.chart-item`); the context menu (right click, ⇧F10) opens, pins or deletes.
 * - Sidebar views: All charts (by name), Recent (saved or edited in the last 30 days, newest first), Pinned (pins kept
 *   on this device), With notes (the vault's `hasNotes`), and one view per tag when any chart has tags; the Home place
 *   card when one is set. At 1280–1439 and below the sidebar is a 56 px icon rail (labels visually hidden, counts in
 *   the title).
 * - The column's budget (DESIGN §5 Home: the columns end on the Today panel's line): the library rows and the activity
 *   lanes share the height left after the fixed blocks, at least two of each, the rows first; the rest of the list
 *   scrolls inside the table, by whole rows (it never rests on a cut row), and the lanes not drawn are counted in the
 *   panel's head (the lanes go to the charts whose next change comes soonest, and the selected one). While the list
 *   scrolls, a fade at an edge with rows beyond it says the list goes on. Of the lower row's layouts (Daśā activity
 *   over Coming up; the same with Coming up trimmed to two; the two side by side, the lanes taking the wider share,
 *   1.75 : 1) the one that shows the most library rows wins, the first of them on a tie, so a short window (1280 × 800)
 *   or a long library (ten charts at 1440 × 900) keeps more rows in view before the column would scroll. Scrollbars take their gutter from the padding (`--sbw`), so no width
 *   changes when a list starts to scroll; while the list scrolls, the selected row's wash is painted under the
 *   scrollbar's gutter too (`.sel-band`), so it reaches the table's edge.
 * - Nothing in the list (a search or a view that matches no chart): the table says why, once, with the way back, and
 *   fills the column; the brief, the lanes and Coming up (which follow the charts in view) have nothing to show and are
 *   not drawn, so nothing tells the user to select a chart when none can be. No saved chart at all: one centred block
 *   with New chart and Import a backup….
 * - Below 1280 CSS px (a zoomed window) the Today panel moves under the library and the two scroll as one pane, the only
 *   scroller (the list shows every row); the table's cells and the brief stack by the library's width (container
 *   queries in library.css).
 * - Each saved chart is computed once per calculation settings (the same saved-time policy as opening it,
 *   model/openChart, with the sensitivity analysis off) and cached for the session; an open tab's chart is reused.
 *   Rows show the summary at once and fill their engine columns as charts arrive, without moving.
 * - No astrology here (D24): running periods are looked up by start ≤ now < end in the engine's trees, PD children
 *   come from `expandDasha` (components/Dasha `useDashaChildren`), every fact is an engine field. For a chart whose
 *   birth time is unknown, no fact the engine lists in `indeterminate` is stated: the birth clock is absent, the lagna,
 *   the Moon's nakṣatras and pāda are said in the chart header's words and mark (`Lagna varies`, `Moon Puṣya or
 *   Āśleṣā`, `pāda varies`: shell/identity.ts), the daśā's Viṃśottarī seeds are counted instead, and the chart has no
 *   lane, no Coming-up entry and no md:, ad: or lagna: match; its Moon porthole is a dashed ring when the engine marks
 *   the phase indeterminate (the Moon passes full or new over the birth date), and otherwise names the phase's
 *   direction over the date, not the working moment's lit fraction.
 *
 * Omitted by scope: Trash, Sky now, the Recent activity panel and the ⌘L / ⌘⇧N keycaps (not in KEYMAP).
 */
import { Fragment, memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { ComputeChartRequest, JyotishApi } from '@shared/api'
import { formatClock, formatDate, toNumerals } from '@shared/format'
import type { CalcSettings, ChartResult, ChartSummary, DashaKey, DashaPeriod, DisplaySettings, Place } from '@shared/types'
import { EngineCallError, errorText } from '../api'
import { ActivityLanes, ComingUp, UP_ROWS, type LaneChart, type UpItem } from '../components/ActivityLanes'
import { dashaDate, dashaZone, rulerKey, useDashaChildren } from '../components/Dasha'
import { Icon } from '../components/Icon'
import { LibraryNotice, libraryEmpty, useLibraryImport, useLibraryState } from '../components/LibraryStatus'
import { MoonDisc } from '../components/MoonDisc'
import { BriefPlaceholder, KeyRun, LagnaWord, PrepBrief, Refusal } from '../components/PrepBrief'
import { TodayPanel } from '../components/TodayPanel'
import { Dialog, Keys, Nm, Spoken, Txt } from '../components/ui'
import { measureText, useFontsReady } from '../measure'
import { BORN_W, bornKeepsWeekday } from './bornLine'
import { accuracyText, degMin, elapsedFraction, elevationText, plural, spokenDeg, weekdayShort } from '../model/format'
import {
  ACT,
  actHeight,
  chainPending,
  comingUp,
  comingUpNote,
  elapsedPercent,
  facetsFor,
  isIndeterminate,
  lagnaWord,
  lanesWindowNote,
  liveView,
  matchesQuery,
  moonFacts,
  moonPhaseOf,
  moreLanesNote,
  nakshatraForms,
  padaClause,
  parseQuery,
  parseWallTime,
  pickLanes,
  placeLine,
  planetForms,
  queryIsEmpty,
  RECENT_DAYS,
  sameView,
  signForms,
  tagCounts,
  unknownTimeDashaNote,
  viewCounts,
  viewItems,
  vimshottariState,
  type LibView,
  type SearchFacts,
  type VimState,
  type WallTime,
} from '../model/library'
import { nakshatraName, nakshatraNameMode, signAbbr, signName, signNameFull, weekdayEnglish, type LabelMode } from '../model/names'
import { openSavedChart } from '../model/openChart'
import { DATE_RANGE_MESSAGE, weekdayOf } from '../model/parseInput'
import { chartZone, formatOffset, jdToMs } from '../model/time'
import { useApp, useNow, useViewCommands } from '../state'
import type { Command } from './commands'
import { LAGNA_VARIES_TITLE, lagnaFact, moonFact, moonOverDayTitle, PADA_VARIES_TITLE, phaseOverDayText, timeUnknown } from './identity'
import { changesBetween, LVLS, type DashaChange } from './timeline'
import { useWorkspace, type ChartTab } from './workspace'
import { recentChartPlace } from './workspaceModel'

// ---------------------------------------------------------------------------------------------------
// Icons the shared set does not have yet (prototype icons.js; Requests: move them into components/Icon.tsx)
// ---------------------------------------------------------------------------------------------------

const LIB_ICONS = {
  books: 'M3 3.25h3v9.5H3zM7 3.25h3v9.5H7zM10.9 3.9l2.4.65-2.4 8.75-2.4-.65',
  pin: 'M10 2.75 13.25 6l-1.5.75L9.5 9l.25 2.25-.75.75L4 7l.75-.75L7 6.5l2.25-2.25Z M5.75 10.25 2.75 13.25',
  tag: 'M2.75 8.5V3.25a.5.5 0 0 1 .5-.5H8.5l4.75 4.75-5.5 5.5Z M5.75 6.25v.01',
  import: 'M8 2.75v7.5M5 7.25l3 3 3-3M3 12.75h10',
} as const

/** 14 and 12 px in lines and buttons; 28 px for the empty library's mark (a 1.75 px stroke there). */
function LibIcon({ name, size = 14 }: { name: keyof typeof LIB_ICONS; size?: 14 | 12 | 28 }): React.JSX.Element {
  return (
    <svg className="ico" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d={LIB_ICONS[name]} fill="none" stroke="currentColor" strokeWidth={size === 14 ? 1.45 : size === 12 ? 1.3 : 1} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// ---------------------------------------------------------------------------------------------------
// Memory across visits to Home (the view, the query and the selection survive opening a chart and coming back)
// ---------------------------------------------------------------------------------------------------

const memory: { view: LibView; query: string; sel: string | null } = { view: { kind: 'all' }, query: '', sel: null }

/**
 * Pins are kept on this device (renderer storage), not in the vault: DESIGN lists "pinned" as vault data, and the
 * vault has no field for it yet (Requests: E1/E17). They do not travel with a backup.
 */
const PINS_KEY = 'jyotish.library.pinned.v1'

function readPins(): Set<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(PINS_KEY) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

function writePins(pins: ReadonlySet<string>): void {
  try {
    localStorage.setItem(PINS_KEY, JSON.stringify([...pins].sort()))
  } catch {
    // storage full or unavailable: the pins last for this session
  }
}

// ---------------------------------------------------------------------------------------------------
// Library charts: computed once per calculation settings, reused from open tabs
// ---------------------------------------------------------------------------------------------------

/**
 * A computed chart, or the engine's refusal with what the saved input says (read again from the file; undefined when it
 * could not be read): whether the birth time is known (`timeKnown`: the row's clock is the user's entry, not a
 * computation, so a refused chart still shows it), and the place as entered (`place`: the row and the Delete dialog
 * write it as a computed chart's, `Varanasi, Uttar Pradesh`, never the summary's bare `Varanasi` beside it; QA U7b f2).
 */
type Entry = { chart: ChartResult; error?: undefined } | { chart?: undefined; error: string; timeKnown?: boolean; place?: Place }

const computed = new WeakMap<CalcSettings, Map<string, Entry>>()
const inFlight = new WeakMap<CalcSettings, Map<string, Promise<void>>>()
const entryKey = (s: Pick<ChartSummary, 'id' | 'modifiedAtIso'>): string => `${s.id}|${s.modifiedAtIso}`

/** Why the engine refused a date outside the ephemeris, in the user's words. */
const OUT_OF_RANGE = 'The birth date is outside the ephemeris.'
/** The supported dates, each kept on one line (`1 February 1800` never breaks after its day). */
const SUPPORTED = DATE_RANGE_MESSAGE.replace(/(\d{1,2}) (\p{L}+) (\d{4})/gu, '$1\u00a0$2\u00a0$3')

/**
 * Why the engine refused a chart, in the user's words (DESIGN I2: no codes): a date outside the ephemeris says which
 * dates are supported (`Dates from 1 February 1800 to 30 November 2399 are supported.`, the intake's own sentence),
 * any other refusal the engine's message without its code.
 */
const errorMessage = (e: unknown): string => (e instanceof EngineCallError ? (e.code === 'DATE_OUT_OF_RANGE' ? `${OUT_OF_RANGE} ${SUPPORTED}` : e.message) : errorText(e))
/** The row's lines: the reason alone (the supported dates are in its title and the brief). */
const rowReason = (error: string): string => (error.startsWith(OUT_OF_RANGE) ? OUT_OF_RANGE : error)
/** The first and last supported years (`1800`, `2399`), from the intake's own sentence. */
const RANGE_YEARS = (DATE_RANGE_MESSAGE.match(/\d{4}/g) ?? []).map(Number)
/**
 * What to do about a chart the engine refused for its date: delete it, or enter a date the ephemeris covers (from the
 * first supported year for a date before it, up to the last for one after). Nothing for any other refusal.
 */
function refusalAction(error: string, wall: WallTime | null): string | undefined {
  if (!error.startsWith(OUT_OF_RANGE)) return undefined
  const [lo, hi] = RANGE_YEARS
  if (lo === undefined || hi === undefined) return 'Delete it, or re-enter a supported date.'
  return wall && wall.year > hi ? `Delete it, or re-enter a date up to ${hi}.` : `Delete it, or re-enter a date from ${lo}.`
}

/**
 * A chart's place line (`Varanasi, Uttar Pradesh`, `placeLine`), the row's and the Delete dialog's: from the summary,
 * which carries the saved place's admin area (`ChartSummary.admin1`, E1), so the line is whole from the first paint and
 * never widens when the chart computes (QA U7b f2: the bare `Varanasi` until then). A summary without one (a place saved
 * with none, or a listing that does not carry it) falls back to the computed chart's input, or a refused chart's saved
 * input, so one place reads alike on every row.
 */
function entryPlace(s: Pick<ChartSummary, 'placeName' | 'admin1'>, entry: Entry | null): string {
  if (s.admin1 !== undefined) return placeLine({ name: s.placeName, admin1: s.admin1 })
  const p = entry?.chart ? entry.chart.input.place : entry?.error !== undefined ? entry.place : undefined
  return p ? placeLine(p) : s.placeName
}

function cacheOf<T>(m: WeakMap<CalcSettings, Map<string, T>>, calc: CalcSettings): Map<string, T> {
  let c = m.get(calc)
  if (!c) {
    c = new Map()
    m.set(calc, c)
  }
  return c
}

/**
 * The api with the sensitivity analysis off (D36): Home reads no sensitivity, and a library of charts computes faster.
 * An object inheriting from the bridge, its own computeChart defined (not assigned: the bridge's properties are
 * read-only and non-configurable, so neither a Proxy nor an assignment can stand in for one of them).
 */
function lightApi(api: JyotishApi): JyotishApi {
  const computeChart: JyotishApi['computeChart'] = (req: ComputeChartRequest) => api.computeChart({ ...req, opts: { ...req.opts, sensitivity: false } })
  return Object.create(api, { computeChart: { value: computeChart } }) as JyotishApi
}

function useLibraryCharts(list: readonly ChartSummary[], tabs: readonly ChartTab[], calc: CalcSettings, first: string | null): (s: ChartSummary) => Entry | null {
  const { api } = useApp()
  const light = useMemo(() => lightApi(api), [api])
  const [version, bump] = useReducer((n: number) => n + 1, 0)
  const cache = cacheOf(computed, calc)
  const tabChart = useMemo(() => {
    const m = new Map<string, ChartResult>()
    for (const t of tabs) if (t.savedId && t.calc === calc) m.set(t.savedId, t.chart)
    return m
  }, [tabs, calc])
  useEffect(() => {
    let alive = true
    const live = new Set(list.map(entryKey))
    for (const k of [...cache.keys()]) if (!live.has(k)) cache.delete(k)
    const pending = cacheOf(inFlight, calc)
    const order = [...list].sort((a, b) => (a.id === first ? -1 : b.id === first ? 1 : 0))
    void (async () => {
      for (const s of order) {
        if (!alive) return
        const k = entryKey(s)
        if (cache.has(k) || tabChart.has(s.id)) continue
        let job = pending.get(k)
        if (!job) {
          job = openSavedChart(light, s.id, calc).then(
            (o) => void cache.set(k, { chart: o.chart }),
            async (e: unknown) => {
              const file = await light.loadChart(s.id).catch(() => null)
              cache.set(k, file?.ok ? { error: errorMessage(e), timeKnown: file.value.input.timeKnown !== false, place: file.value.input.place } : { error: errorMessage(e) })
            },
          )
          pending.set(k, job)
          void job.finally(() => pending.delete(k))
        }
        await job
        if (alive) bump()
      }
    })()
    return () => {
      alive = false
    }
  }, [list, calc, light, cache, tabChart, first])
  return useCallback(
    (s: ChartSummary): Entry | null => {
      void version
      const t = tabChart.get(s.id)
      if (t) return { chart: t }
      return cache.get(entryKey(s)) ?? null
    },
    [cache, tabChart, version],
  )
}

/** Daśā children for one chart (U4's shared cache): loads the PDs of every AD overlapping the lanes' window. */
type ChildrenOf = (p: DashaPeriod) => readonly DashaPeriod[] | undefined

const DashaFeed = memo(function DashaFeed({ id, chart, now, report }: { id: string; chart: ChartResult; now: number; report: (id: string, f: ChildrenOf | null) => void }): null {
  const { childrenOf, load } = useDashaChildren(chart)
  useEffect(() => report(id, childrenOf), [id, childrenOf, report])
  useEffect(() => () => report(id, null), [id, report])
  const day = Math.floor(now)
  useEffect(() => {
    // An unknown birth time has no daśā tree until a candidate is chosen (UT-6): nothing to load for the noon anchor's.
    if (isIndeterminate(chart, 'dashas.vimshottari')) return
    // Only the levels the tree has (`vimshottari.levels` 1 … 6): with 1 there are no ADs to ask for, with 2 no PDs.
    const levels = chart.dashas.vimshottari.maxLevels
    if (levels < 2) return
    const a = day - ACT.back
    const b = day + 1 + ACT.ahead
    for (const md of chart.dashas.vimshottari.periods) {
      if (md.endJdUt <= a || md.startJdUt > b) continue
      const ads = childrenOf(md)
      if (!ads) {
        void load(md, Math.min(2, levels - 1))
        continue
      }
      if (levels < 3) continue
      for (const ad of ads) if (ad.endJdUt > a && ad.startJdUt <= b && !childrenOf(ad)) void load(ad)
    }
  }, [chart, day, childrenOf, load])
  return null
})

// ---------------------------------------------------------------------------------------------------
// Context menu (role="menu" at the pointer, or under the row from the keyboard)
// ---------------------------------------------------------------------------------------------------

interface MenuItem {
  label: string
  run: () => void
  danger?: boolean
  /** The item puts focus where it belongs after its own commit (Unpin can take the row away): the menu does not refocus. */
  focuses?: boolean
}

function PopMenu({ x, y, label, items, onClose }: { x: number; y: number; label: string; items: readonly MenuItem[]; onClose: (refocus: boolean) => void }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x, y })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // Keep the menu inside the window (it opens up or left of the pointer near an edge).
    const r = el.getBoundingClientRect()
    setPos({ x: Math.max(4, Math.min(x, window.innerWidth - r.width - 4)), y: y + r.height > window.innerHeight - 4 ? Math.max(4, y - r.height) : y })
    el.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
  }, [x, y])
  useEffect(() => {
    const down = (e: MouseEvent): void => {
      if (!ref.current?.contains(e.target as Node)) onClose(false)
    }
    const blur = (): void => onClose(false)
    document.addEventListener('mousedown', down, true)
    window.addEventListener('blur', blur)
    window.addEventListener('resize', blur)
    return () => {
      document.removeEventListener('mousedown', down, true)
      window.removeEventListener('blur', blur)
      window.removeEventListener('resize', blur)
    }
  }, [onClose])
  return createPortal(
    <div
      ref={ref}
      className="popover menu lib-menu"
      role="menu"
      aria-label={label}
      style={{ position: 'fixed', left: pos.x, top: pos.y, right: 'auto' }}
      onKeyDown={(e) => {
        const list = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
        const i = list.indexOf(document.activeElement as HTMLElement)
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          e.nativeEvent.stopImmediatePropagation()
          onClose(true)
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus()
        } else if (e.key === 'Home' || e.key === 'End') {
          e.preventDefault()
          list[e.key === 'Home' ? 0 : list.length - 1]?.focus()
        } else if (e.key === 'Tab') {
          e.preventDefault()
          onClose(true)
        }
      }}
    >
      {items.map((it) => (
        <button
          key={it.label}
          type="button"
          role="menuitem"
          tabIndex={-1}
          className={`menu-i${it.danger ? ' danger' : ''}`}
          onClick={() => {
            onClose(!it.focuses)
            it.run()
          }}
        >
          <span>{it.label}</span>
        </button>
      ))}
    </div>,
    document.body,
  )
}

// ---------------------------------------------------------------------------------------------------
// Per-chart facts the rows, the search and the lanes read
// ---------------------------------------------------------------------------------------------------

interface Facts {
  vim: VimState
  /** The running chain still waits for its children (a level the tree has): the Daśā cell stays empty until they come. */
  pending: boolean
  /** Changes in the lanes' window; empty unless a Viṃśottarī tree is running (no lane, no Coming up otherwise). */
  lanes: DashaChange[]
  /** The end of the computed timeline (the last MD's end): a lane draws its cap there when it falls in the window. */
  end: number | null
  search: SearchFacts
}

function factsOf(chart: ChartResult, now: number, childrenOf: ChildrenOf, display: DisplaySettings): Facts {
  const mds = chart.dashas.vimshottari.periods
  const vim = vimshottariState(chart, now, childrenOf)
  const chain = vim.kind === 'running' ? vim.chain : []
  const moon = moonFacts(chart)
  return {
    vim,
    pending: chainPending(vim, childrenOf),
    lanes: vim.kind === 'running' ? changesBetween(mds, now - ACT.back, now + ACT.ahead, childrenOf) : [],
    end: mds[mds.length - 1]?.endJdUt ?? null,
    search: {
      md: chain[0] ? planetForms(chain[0].key, display.labels) : [],
      ad: chain[1] ? planetForms(chain[1].key, display.labels) : [],
      lagna: isIndeterminate(chart, 'lagna') ? [] : signForms(chart.lagna.sign),
      moon: [...moon.nakshatras.flatMap((n) => nakshatraForms(n, display.labels)), ...moon.signs.flatMap(signForms)],
      place: placeLine(chart.input.place),
    },
  }
}

const eagerChildren: ChildrenOf = (p) => p.children

// ---------------------------------------------------------------------------------------------------
// A library row
// ---------------------------------------------------------------------------------------------------

/** Parts joined by the one dot separator every Home line uses (`.sep`: the muted middot, 6 px each side). */
function joinDots(parts: readonly (React.JSX.Element | null)[]): ReactNode[] {
  return parts
    .filter((p): p is React.JSX.Element => p !== null)
    .flatMap((p, i) =>
      i
        ? [
            <span key={`s${i}`} className="sep">
              ·
            </span>,
            p,
          ]
        : [p],
    )
}

/** The `.two` line's font (DESIGN §5 Home: the second line is 11 px). */
const META_FS = 11

/**
 * A line's width at `fs` (CSS px) as drawn: its Devanagari names are set 1.1em in their own face (base.css `.deva`, as
 * `Nm` tags a name in the `hi` mode), the rest at `fs`. `deva` lists the line's runs in Devanagari.
 */
function drawnWidth(text: string, deva: readonly string[], fs: number, weight: 400 | 600 = 400): number {
  return deva.reduce((w, n) => w + measureText(n, 1.1 * fs, weight) - measureText(n, fs, weight), measureText(text, fs, weight))
}

/**
 * The Moon line of the Lagna · Moon cell, in the chart header's words and treatment (shell/identity.ts, ChartHeader's
 * sub line): `Moon Āśleṣā 1`; for an unknown birth time the birth date's nakṣatras joined by ` or ` (`Moon Puṣya or
 * Āśleṣā`: a stated day-range, plain and titled `over the birth date`, identity.ts), or the one nakṣatra and `, pāda
 * varies`, the word greyed, dotted and titled (`.vy`; the row wrote `Puṣya/Āśleṣā` and titled the line `pāda unknown`,
 * cohesion review). A line too long for the cell drops the word
 * first (`Uttarabhādrapadā 2`: the column's heading says Moon), and takes the short forms (`UBha 2`, `PBha or UBha`)
 * only when even the names alone do not fit, rather than lose the pāda to an ellipsis; the titles hold the whole names
 * (`Moon in Āśleṣā, pāda 1`, model/library `padaClause`). Each name is tagged and set in its own script, as the header
 * sets it (`nakshatraNameMode`: a Devanagari name style beside Latin labels is `sa-Deva`, 1.1em, and measured so).
 * Exported for test/ui/library-row.test.ts.
 */
export function MoonLine({ chart, width }: { chart: ChartResult; width: number }): React.JSX.Element {
  const { display } = useApp()
  const numerals = display.format.numerals
  const m = moonFact(chart)
  const multi = m.nakshatras.length > 1
  const style = (short: boolean): Pick<DisplaySettings, 'nakshatra' | 'labels'> => (short ? { nakshatra: { nameStyle: 'short' }, labels: display.labels } : display)
  const names = (short: boolean): string[] => m.nakshatras.map((i) => nakshatraName(i, style(short)))
  const nmMode = (short: boolean): LabelMode => nakshatraNameMode(style(short))
  // The pāda in the display's numerals (`Moon Dhaniṣṭhā ४`), as the chart header writes it; measured as it is drawn.
  const padaText = m.pada !== null ? toNumerals(String(m.pada), numerals) : null
  // What follows the names: the pāda, or `, pāda varies`; nothing after the birth date's nakṣatras (the header's form).
  const tail = padaText !== null ? ` ${padaText}` : multi ? '' : ', pāda varies'
  const fits = (word: boolean, short: boolean): boolean => {
    const n = names(short)
    return drawnWidth(`${word ? 'Moon ' : ''}${n.join(' or ')}${tail}`, nmMode(short) === 'hi' ? n : [], META_FS) <= width + 0.5
  }
  const word = fits(true, false)
  const short = !word && !fits(false, false)
  const shown = names(short)
  const mode = nmMode(short)
  const full = names(false)
  return (
    <span className="t3" title={multi ? undefined : `Moon in ${full[0]}${m.pada !== null ? padaClause(m.pada, numerals) : ''}`}>
      {word && 'Moon '}
      {multi ? (
        // the nakṣatras the Moon passes over the birth date (the engine's list, in time order), one of which is the
        // native's: a stated day-range, plain and titled, as the chart header writes it (identity.ts)
        <span title={moonOverDayTitle(full)}>
          {shown.map((n, i) => (
            <Fragment key={i}>
              {i > 0 && ' or '}
              <Nm mode={mode}>{n}</Nm>
            </Fragment>
          ))}
        </span>
      ) : (
        <Nm mode={mode}>{shown[0]}</Nm>
      )}
      {padaText !== null ? (
        <>
          {' '}
          <span className="num">{padaText}</span>
        </>
      ) : (
        !multi && (
          <>
            ,{' '}
            <span className="vy" title={PADA_VARIES_TITLE}>
              pāda varies
            </span>
          </>
        )
      )}
    </span>
  )
}

/** The lagna line's font (`.two`: 12 px; its key 600). */
const LG_FS = 12

/**
 * The lagna line of the Lagna · Moon cell: `Cn Karka Lagna` (the key, the name and the term, `lagnaWord`: with its
 * capital, as every surface writes it in prose, cohesion #23; in Devanagari the key and the name are one word, `कर्क`,
 * `वृष` of `वृषभ`, said once, as the name, then `लग्न`). Where an unknown birth time decides the sign (identity
 * `lagnaFact`) it is the chart header's `Lagna varies`, the word dotted and titled (`.vy`; the row wrote `Lagna unknown`
 * in plain grey); where the sign holds all day it is named, as the header names it. Exported for
 * test/ui/library-row.test.ts.
 */
export function LagnaLine({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  if (lagnaFact(chart).kind === 'varies') {
    return (
      <span className="t2">
        <LagnaWord mode={mode} />{' '}
        <span className="vy" title={LAGNA_VARIES_TITLE}>
          varies
        </span>
      </span>
    )
  }
  const key = signAbbr(chart.lagna.sign, display.labels.script === 'hi' ? 'hi' : 'en')
  const name = signName(chart.lagna.sign, mode)
  return (
    <span title={`${signNameFull(chart.lagna.sign, mode)} ${lagnaWord(mode)}`}>
      {mode === 'hi' && name.startsWith(key) ? (
        <b className="lg">
          <Nm>{name}</Nm>
        </b>
      ) : (
        <>
          {/* the key in Devanagari tagged sa-Deva in its face, as the name after it and the palette's positions */}
          <b className="lg">
            <KeyRun text={key} />
          </b>{' '}
          <Nm>{name}</Nm>
        </>
      )}{' '}
      <LagnaWord mode={mode} />
    </span>
  )
}
/** The Lagna · Moon column's widest: what the Name column can give up at the 1280 tier (`lmColumn`). */
const LM_MAX = 168

/**
 * The Lagna · Moon column's width (CSS px): its longest line in the names shown, `Moon <nakṣatra> 4` over the 27
 * nakṣatras and `<key> <sign> Lagna` over the 12 signs, so no row drops the word `Moon` (`Moon Uttarabhādrapadā 4`,
 * 137 px) while the Name column has room; never under the reference's 128 px, never over `LM_MAX` (a longer name
 * style then drops the word, as `MoonLine` says).
 */
function lmColumn(display: Pick<DisplaySettings, 'nakshatra' | 'labels' | 'format'>, mode: LabelMode): number {
  let w = 0
  const four = toNumerals('4', display.format.numerals)
  const deva = nakshatraNameMode(display) === 'hi'
  for (let i = 0; i < 27; i++) {
    const n = nakshatraName(i, display)
    w = Math.max(w, drawnWidth(`Moon ${n} ${four}`, deva ? [n] : [], META_FS))
  }
  for (let s = 0; s < 12; s++) {
    const key = signAbbr(s, display.labels.script === 'hi' ? 'hi' : 'en')
    const name = signName(s, mode)
    const one = mode === 'hi' && name.startsWith(key)
    // A Devanagari key, name and word are set 1.1em (base.css `.deva`; `LagnaLine` tags the key too).
    const dv = mode === 'hi' ? 1.1 * LG_FS : LG_FS
    w = Math.max(w, (one ? measureText(name, dv, 600) : measureText(key, dv, 600) + measureText(` ${name}`, dv, 400)) + measureText(` ${lagnaWord(mode)}`, dv, 400))
  }
  return Math.min(LM_MAX, Math.max(LM_W, Math.ceil(w + 0.5)))
}

/**
 * The Daśā now cell when no MD › AD › PD runs: why not, in two lines (the cell is 204 px at the 1280 and 1440 tiers,
 * more in narrower libraries; the longest first line, `Daśā depends on the birth time`, is about 185 px at 12 px 500).
 */
function DashaNote({ vim, chart }: { vim: VimState; chart: ChartResult }): React.JSX.Element | null {
  const { display } = useApp()
  const num = (x: string | number): string => toNumerals(String(x), display.format.numerals)
  const lines = ((): [ReactNode, ReactNode, string | undefined] | null => {
    switch (vim.kind) {
      case 'unknownTime': {
        // The time bar's two lines (`Daśā depends on the birth time` over `1 Viṃśottarī seed`): one vocabulary, and no
        // line that reads as "the seed depends on the birth time" over a brief that says it is the same all day.
        const lagnaSeed = (chart.unknownTime?.unavailable ?? []).some((u) => u.system === 'vimshottari' && u.reason === 'lagnaSeed')
        const note = unknownTimeDashaNote(vim.candidates.length, lagnaSeed, num)
        return [<Txt key="a">{note.head}</Txt>, <Txt key="b">{note.sub}</Txt>, note.title]
      }
      case 'pastTimeline': {
        // The computed timeline ended (dashas §1.5: periods until age `dasha.maxAgeYears`), not "a 120-year cycle".
        const when = dashaDate(vim.jd, dashaZone(chart), display)
        return [
          <Txt key="a">Viṃśottarī timeline ended</Txt>,
          <span className="num">{when}</span>,
          `The Viṃśottarī periods are computed through age ${num(vim.toAge)} (Settings › Daśā systems › Generate up to age); the last one ended on ${when}`,
        ]
      }
      case 'notBegun':
        return [<Txt key="a">Viṃśottarī begins</Txt>, <span className="num">{dashaDate(vim.jd, dashaZone(chart), display)}</span>, 'The chart is cast for a moment still to come']
      default:
        return null
    }
  })()
  if (!lines) return null
  return (
    <div className="two dnote" title={lines[2]}>
      <span className="t2">{lines[0]}</span>
      <span className="t3">{lines[1]}</span>
    </div>
  )
}

/**
 * A row's Moon porthole: the engine's phase (MoonDisc, named `Moon at birth: waxing, 41.2 percent lit`), unless the
 * engine marks the phase indeterminate (an unknown birth time over which the Moon passes full or new): then a dashed
 * ring that says so, as absent as the lagna. On an unknown birth time whose phase holds its direction all day the disc
 * draws the working moment's phase, so it is no fact of the birth: the porthole is named by the direction over the
 * birth date (identity `phaseOverDayText`, the chart tab's words) and the disc is decorative, never the lit fraction,
 * which changes by up to about 13 points over the day. Exported for test/ui/library-row.test.ts.
 */
export function RowPorthole({ chart, refused }: { chart: ChartResult | null; refused: boolean }): React.JSX.Element {
  const phase = chart ? moonPhaseOf(chart) : null
  const overDay = chart && phase && timeUnknown(chart) ? phaseOverDayText(phase) : null
  return (
    <span className="orb-c" {...(overDay ? { role: 'img', 'aria-label': overDay } : {})}>
      {phase ? (
        <MoonDisc phase={phase} size={28} decorative={overDay !== null} />
      ) : refused ? (
        // No Moon at all (the engine refused the chart): a short rule, never a disc, which would read as a phase.
        <span className="orb-none" role="img" aria-label="Moon not computed" title="Moon not computed" />
      ) : chart && isIndeterminate(chart, 'bodies.Mo.phase') ? (
        <span className="orb-ph varies" role="img" aria-label="Moon phase depends on the birth time" title="Moon phase depends on the birth time" />
      ) : (
        // Still computing: a faint dashed ring, the porthole's place without a phase.
        <span className="orb-ph" aria-hidden="true" />
      )}
    </span>
  )
}

interface RowProps {
  s: ChartSummary
  entry: Entry | null
  facts: Facts | null
  now: number
  selected: boolean
  active: boolean
  open: boolean
  pinned: boolean
  /** The Lagna · Moon cell's width (one for every row), and the fonts' generation: the Moon line is measured. */
  lmW: number
  /** The Born cell's width (CSS px): its date line drops the weekday rather than be cut (`bornKeepsWeekday`). */
  bornW: number
  fontsGen: number
  onSelect: (id: string) => void
  onOpen: (s: ChartSummary) => void
  onKey: (e: React.KeyboardEvent<HTMLButtonElement>, s: ChartSummary) => void
  onMenu: (s: ChartSummary, at: { x: number; y: number }) => void
}

const LibRow = memo(function LibRow({ s, entry, facts, now, selected, active, open, pinned, lmW, bornW, onSelect, onOpen, onKey, onMenu }: RowProps): React.JSX.Element {
  const { display } = useApp()
  const chart = entry?.chart ?? null
  const fmt = display.format
  const wall = parseWallTime(s.wallTime)
  const place = entryPlace(s, entry)
  const tags = s.tags ?? []
  const meta = [place, tags.join(', '), s.notesSnippet ?? ''].filter(Boolean).join(' · ')
  const zone = chart ? chartZone(chart.input, chart.time) : null
  // Every figure in the display's numerals (`UTC+०५:३०`, `±६० min`), as the chart header writes the same offset and chip.
  const num = (x: string): string => toNumerals(x, fmt.numerals)
  // Whether the clock is a birth time: the computed chart's input says, or for a chart the engine refused the saved
  // input (the clock is the user's entry, not a computation); null only while the chart is still on its way (the summary
  // does not say; Requests: E1), or when a refused chart's file could not be read again.
  const known = chart ? chart.input.timeKnown !== false : entry?.error !== undefined ? (entry.timeKnown ?? null) : null
  // Under an unknown birth time the chart's offset is the working moment's, not the date's (a date the clocks change on
  // holds two, New York 2021-11-07: SCOPE C175), and the row has no clock for it to belong to, so it states none; the
  // title keeps the zone id.
  const offset = chart && zone && known !== false ? num(zone.kind === 'iana' ? (chart.time.offsetMinutes !== null ? formatOffset(chart.time.offsetMinutes) : zone.label) : zone.label) : null
  const waiting = entry === null
  const accRaw = chart && known ? accuracyText(chart.input) : null
  const acc = accRaw !== null ? num(accRaw) : null
  const date = wall ? formatDate(wall, fmt.date, fmt.numerals) : s.wallTime
  const clock = wall ? formatClock(wall, { clock: fmt.clock, numerals: fmt.numerals }) : ''
  // The civil weekday of the date as entered (a calendar lookup; the engine's vāra needs a sunrise, polar births have none).
  const wd = wall ? weekdayOf({ year: wall.year, month: wall.month, day: wall.day }) : null
  const wdShown = wd !== null && bornKeepsWeekday(weekdayShort(wd), offset, acc, measureText, bornW)
  const vim = facts?.vim ?? null
  const [md, ad, pd] = vim?.kind === 'running' ? vim.chain : []
  const dz = chart ? dashaZone(chart) : null
  const key = (k: DashaKey): string => rulerKey('vimshottari', k, display)
  // The period the meter and the end date are for: the AD, or the MD alone when the tree has no AD level
  // (`vimshottari.levels` 1); while the ADs are still loading, neither.
  const prog = ad ?? (md && !facts?.pending ? md : undefined)
  const frac = prog ? elapsedFraction(prog.startJdUt, prog.endJdUt, now) : 0
  const bornTitle = [
    wall ? `${date}${known === false ? ', birth time unknown' : known ? ` ${clock}` : ''}` : s.wallTime,
    [
      wd !== null ? weekdayEnglish(wd) : null,
      offset ? `${offset}${zone?.kind === 'iana' ? ` (${zone.zone})` : ''}` : known === false && zone?.kind === 'iana' ? zone.zone : null,
      acc ? `${acc} birth-time uncertainty` : null,
    ]
      .filter(Boolean)
      .join(' · '),
  ]
  return (
    <li
      className={`lrow${selected ? ' selected' : ''}${active ? ' active' : ''}`}
      data-id={s.id}
      onClick={() => onSelect(s.id)}
      onDoubleClick={(e) => {
        if (!(e.target as Element).closest('.chart-item')) onOpen(s)
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        onSelect(s.id)
        onMenu(s, { x: e.clientX, y: e.clientY })
      }}
    >
      <RowPorthole chart={chart} refused={entry?.error !== undefined} />
      <button
        type="button"
        className="chart-item"
        tabIndex={selected ? 0 : -1}
        aria-current={active ? 'true' : undefined}
        aria-describedby={`lr-${s.id}`}
        title={`Open ${s.name}${open ? ' (open in a tab)' : ''}`}
        onClick={(e) => {
          e.stopPropagation()
          onSelect(s.id)
          onOpen(s)
        }}
        onKeyDown={(e) => onKey(e, s)}
      >
        <span className="ci-name">
          {s.name}
          {pinned && (
            <span className="pin-mark" title="Pinned">
              <LibIcon name="pin" size={12} />
            </span>
          )}
        </span>
        <span className="ci-meta" title={meta}>
          {place}
          {tags.length > 0 && (
            <>
              <span className="sep">·</span>
              {tags.join(', ')}
            </>
          )}
          {s.notesSnippet && (
            <>
              <span className="sep">·</span>
              <span className="note">{s.notesSnippet}</span>
            </>
          )}
        </span>
      </button>
      <div className="two born" id={`lr-${s.id}`}>
        <span className="num" title={bornTitle[0]}>
          {date}
          {wall && (
            <>
              {' '}
              {known === false ? (
                <span className="conf-c" title="Birth time unknown">
                  time?
                </span>
              ) : known ? (
                <span>{clock}</span>
              ) : waiting ? (
                // Until the chart says the clock is a birth time, it holds its place unseen (no shift when it comes).
                <span className="pend" aria-hidden="true">
                  {clock}
                </span>
              ) : null}
            </>
          )}
        </span>
        <span className="t3" title={bornTitle[1] || undefined}>
          {/* a weekday the line has no room for (`bornKeepsWeekday`) is still read out with the row */}
          {wd !== null && !wdShown && <span className="visually-hidden">{`${weekdayEnglish(wd)}, `}</span>}
          {joinDots([
            wd !== null && wdShown ? <span key="w">{weekdayShort(wd)}</span> : null,
            offset ? (
              <span key="o" className="num" title={zone?.kind === 'iana' ? zone.zone : undefined}>
                {offset}
              </span>
            ) : null,
            acc ? (
              <span key="a" className="conf-c num" title="Birth-time uncertainty">
                {acc}
              </span>
            ) : null,
          ])}
        </span>
      </div>
      {entry?.error ? (
        <Refusal className="lerr" reason={rowReason(entry.error)} action={refusalAction(entry.error, wall)} title={`Couldn’t compute this chart: ${entry.error}`} />
      ) : (
        <>
          <div className="two lm">
            {chart && (
              <>
                <LagnaLine chart={chart} />
                <MoonLine chart={chart} width={lmW} />
              </>
            )}
          </div>
          <div className="das">
            {chart && md && prog && dz ? (
              <>
                <div className="dline">
                  <span className="dpath">
                    <b>
                      <KeyRun text={key(md.key)} />
                    </b>
                    {ad && (
                      <>
                        <span className="pth">›</span>
                        <b>
                          <KeyRun text={key(ad.key)} />
                        </b>
                      </>
                    )}
                    {pd && (
                      <>
                        <span className="pth">›</span>
                        <span className="t3">
                          <KeyRun text={key(pd.key)} />
                        </span>
                      </>
                    )}
                  </span>
                  <span className="t3">
                    {ad ? 'AD' : 'MD'} until <span className="num">{dashaDate(prog.endJdUt, dz, display)}</span>
                  </span>
                </div>
                <div className="mbar" role="meter" aria-label={ad ? 'Antardaśā elapsed' : 'Mahādaśā elapsed'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={elapsedPercent(frac)}>
                  <i style={{ width: `${(frac * 100).toFixed(1)}%` }} />
                </div>
              </>
            ) : chart && vim ? (
              <DashaNote vim={vim} chart={chart} />
            ) : null}
          </div>
        </>
      )}
    </li>
  )
})

// ---------------------------------------------------------------------------------------------------
// Sidebar
// ---------------------------------------------------------------------------------------------------

function SbItem({
  ref,
  icon,
  label,
  count,
  current,
  rail,
  title,
  onClick,
  menu,
}: {
  icon: ReactNode
  label: string
  count?: number
  current?: boolean
  rail?: boolean
  title?: string
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void
  menu?: boolean
  ref?: React.Ref<HTMLButtonElement>
}): React.JSX.Element {
  const { display } = useApp()
  // The count in the display's numerals; the label (a tag is the user's own word) as written.
  const n = count !== undefined ? toNumerals(String(count), display.format.numerals) : undefined
  return (
    <button
      ref={ref}
      type="button"
      className={`sb-item${rail ? ' sb-rail' : ''}`}
      aria-current={current ? 'true' : undefined}
      aria-haspopup={menu ? 'menu' : undefined}
      title={title ?? `${label}${n !== undefined ? ` · ${n}` : ''}`}
      onClick={onClick}
    >
      {icon}
      <span className="sb-t">{label}</span>
      <span className="grow" />
      {n !== undefined && <span className="count num">{n}</span>}
    </button>
  )
}

function HomePlaceCard(): React.JSX.Element | null {
  const { display } = useApp()
  const p = display.home.place
  if (!p) return null
  const num = (x: string): string => toNumerals(x, display.format.numerals)
  const lat = `${num(degMin(Math.abs(p.lat)))}${p.lat >= 0 ? 'N' : 'S'}`
  const lon = `${num(degMin(Math.abs(p.lon)))}${p.lon >= 0 ? 'E' : 'W'}`
  // `Chennai, Tamil Nadu` (the prototype's `<b>name</b>, admin1`) once the stored place keeps its admin area (Requests: C1).
  const admin1 = 'admin1' in p && typeof p.admin1 === 'string' && p.admin1 !== '' && !p.name.split(/,\s*/).includes(p.admin1) ? p.admin1 : null
  return (
    <div className="sb-foot">
      <div className="eyebrow">Home place</div>
      <div className="sb-place">
        <b>{p.name}</b>
        {admin1 && `, ${admin1}`}
      </div>
      <div className="t3">
        <Spoken text={`${lat} ${lon}`} spoken={`${spokenDeg(Math.abs(p.lat))} ${p.lat >= 0 ? 'north' : 'south'}, ${spokenDeg(Math.abs(p.lon))} ${p.lon >= 0 ? 'east' : 'west'}`} className="num" />
        <span className="sep">·</span>
        {/* An elevation the place's source does not give is said so, never "0 m" (Place.elevation null). */}
        {p.elevation === null ? <span>elevation unknown</span> : <span className="num">{num(elevationText(p.elevation))}</span>}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------------------------------

/** The column's budget: at least this many library rows and lanes; lanes at most `LANES_MAX`. */
const ROWS_MIN = 2
const LANES_MIN = 2
const LANES_MAX = 6
/** The reference's row height and Lagna · Moon width, until the first row is measured. */
const ROW_H = 52
const LM_W = 128
/** The narrowest library (CSS px, padding included) that sets Daśā activity and Coming up side by side: the 1280 tier's. */
const SPLIT_MIN_W = 760

/**
 * The list's scrollTop that shows `li` whole with every row in view whole: unchanged when it is already in view, else
 * the row at the top edge (scrolling up) or at the bottom edge (scrolling down), on a row boundary either way.
 */
function rowsInView(ul: HTMLElement, li: HTMLElement): number {
  const rowH = li.offsetHeight || ROW_H
  const top = li.getBoundingClientRect().top - ul.getBoundingClientRect().top - ul.clientTop + ul.scrollTop
  const view = Math.max(rowH, Math.floor(ul.clientHeight / rowH) * rowH)
  const at = Math.round(ul.scrollTop / rowH) * rowH
  if (top < at) return Math.round(top / rowH) * rowH
  if (top + rowH > at + view) return Math.round((top + rowH - view) / rowH) * rowH
  return at
}

export function Library(props: {
  list: readonly ChartSummary[]
  activeSavedId: string | null
  openIds: ReadonlySet<string>
  onOpen: (s: ChartSummary) => void
  onDelete: (s: ChartSummary) => void
}): React.JSX.Element {
  const { list, activeSavedId, openIds } = props
  const { calc, display, mode } = useApp()
  const { state, dispatch } = useWorkspace()
  const now = useNow()
  const nowMs = jdToMs(now)
  const fontsGen = useFontsReady()
  // The Lagna · Moon column's width for the names shown (`lmColumn`), measured again once the fonts are in (a new
  // `fontsGen` is a new measure).
  const lmCol = useMemo(() => (fontsGen >= 0 ? lmColumn(display, mode) : LM_W), [display, mode, fontsGen])
  const lib = useLibraryState(state.libraryVersion)
  const refresh = useCallback(() => dispatch({ t: 'libraryStale' }), [dispatch])
  const imp = useLibraryImport(refresh)
  const newChart = useCallback(() => dispatch({ t: 'overlay', overlay: { kind: 'intake', edit: false } }), [dispatch])

  // ----- view, query, pins, selection
  const [view, setViewRaw] = useState<LibView>(memory.view)
  const [query, setQueryRaw] = useState(memory.query)
  const dq = useDeferredValue(query)
  const [pins, setPins] = useState<ReadonlySet<string>>(readPins)
  const [selId, setSelId] = useState<string | null>(memory.sel ?? activeSavedId)
  const setView = useCallback((v: LibView) => {
    memory.view = v
    setViewRaw(v)
  }, [])
  const setQuery = useCallback((q: string) => {
    memory.query = q
    setQueryRaw(q)
  }, [])
  const select = useCallback((id: string) => {
    memory.sel = id
    setSelId(id)
  }, [])
  const togglePin = useCallback((id: string) => {
    setPins((p) => {
      const n = new Set(p)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      writePins(n)
      return n
    })
  }, [])
  // Pins of charts that are gone are forgotten (in storage too, once the library has loaded).
  const livePins = useMemo(() => {
    const ids = new Set(list.map((s) => s.id))
    return new Set([...pins].filter((id) => ids.has(id)))
  }, [pins, list])
  useEffect(() => {
    if (lib.settled && livePins.size !== pins.size) writePins(livePins)
  }, [lib.settled, livePins, pins])

  // ----- charts and daśā children
  const entryOf = useLibraryCharts(list, state.tabs, calc, selId)
  const [kids, setKids] = useState<ReadonlyMap<string, ChildrenOf>>(() => new Map())
  const report = useCallback((id: string, f: ChildrenOf | null) => {
    setKids((m) => {
      if ((m.get(id) ?? null) === f) return m
      const n = new Map(m)
      if (f) n.set(id, f)
      else n.delete(id)
      return n
    })
  }, [])
  const entries = useMemo(() => list.map((s) => ({ s, entry: entryOf(s) })), [list, entryOf])
  const facts = useMemo(() => {
    const m = new Map<string, Facts>()
    for (const { s, entry } of entries) if (entry?.chart) m.set(s.id, factsOf(entry.chart, now, kids.get(s.id) ?? eagerChildren, display))
    return m
  }, [entries, now, kids, display])

  // ----- the list
  const v = liveView(view, list)
  const items = useMemo(() => viewItems(list, v, livePins, nowMs), [list, v, livePins, nowMs])
  const q = useMemo(() => parseQuery(dq), [dq])
  const shown = useMemo(() => items.filter((s) => matchesQuery(s, facts.get(s.id)?.search ?? null, q)), [items, facts, q])
  const sel = shown.find((s) => s.id === selId) ?? shown.find((s) => s.id === activeSavedId) ?? shown[0] ?? null
  const counts = viewCounts(list, livePins, nowMs)
  const tags = useMemo(() => tagCounts(list), [list])
  const pendingFilter = !queryIsEmpty(q) && q.filters.some((f) => f.key !== 'tag') && items.some((s) => !entryOf(s))

  // ----- opening: one request per chart at a time (a double click must not open two tabs)
  // `open` is stable (the shell passes a new `openIds` and handler identity on every render; the rows are memoised).
  const opening = useRef(new Map<string, number>())
  const latest = useRef({ onOpen: props.onOpen, openIds })
  useLayoutEffect(() => {
    latest.current = { onOpen: props.onOpen, openIds }
  })
  const open = useCallback((s: ChartSummary) => {
    const { onOpen, openIds: ids } = latest.current
    const t = opening.current.get(s.id)
    if (t !== undefined && performance.now() - t < 1500 && !ids.has(s.id)) return
    opening.current.set(s.id, performance.now())
    onOpen(s)
  }, [])

  // ----- keyboard on the rows: one Tab stop; ↑ ↓ Home End move the selection, ⇧F10 / ContextMenu opens the menu
  const rootRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLDivElement>(null)
  const libRef = useRef<HTMLDivElement>(null)
  const lowerRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const newRef = useRef<HTMLButtonElement>(null)
  const tagsRef = useRef<HTMLButtonElement>(null)
  /**
   * A request to focus the selected row after the commit it causes (keys, Show all charts, a deleted or unpinned row's
   * neighbour); with no row left in the list, the no-match state's button (Show all charts, Clear the search), else the
   * search. A counter, not a flag: a request is consumed by the commit it causes and by no other (a minute tick, a
   * keystroke in the search, a menu opening never move focus).
   */
  const [focusReq, setFocusReq] = useState(0)
  const focusSelected = useCallback(() => setFocusReq((n) => n + 1), [])
  const [menu, setMenu] = useState<{ s: ChartSummary; x: number; y: number } | null>(null)
  const [tagMenu, setTagMenu] = useState<{ x: number; y: number } | null>(null)
  const [confirm, setConfirm] = useState<ChartSummary | null>(null)
  const rowButton = (id: string): HTMLButtonElement | null =>
    [...(listRef.current?.querySelectorAll<HTMLLIElement>('li') ?? [])].find((li) => li.dataset.id === id)?.querySelector<HTMLButtonElement>('.chart-item') ?? null
  const onKey = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, s: ChartSummary) => {
      if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
        e.preventDefault()
        const r = e.currentTarget.getBoundingClientRect()
        setMenu({ s, x: r.left + 12, y: r.bottom + 2 })
        return
      }
      const i = shown.findIndex((x) => x.id === s.id)
      const to = e.key === 'ArrowDown' ? Math.min(shown.length - 1, i + 1) : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? shown.length - 1 : null
      if (to === null) return
      e.preventDefault()
      if (to < 0) {
        searchRef.current?.focus()
        return
      }
      const next = shown[to]
      // Home on the first row, End or ↓ on the last: the selection stays, and so does focus (it is on that row).
      if (!next || next.id === s.id) return
      select(next.id)
      focusSelected()
    },
    [shown, select, focusSelected],
  )
  useLayoutEffect(() => {
    if (!focusReq) return
    const ul = listRef.current
    const li = ul?.querySelector<HTMLLIElement>('li.selected') ?? null
    const to = li?.querySelector<HTMLButtonElement>('.chart-item') ?? rootRef.current?.querySelector<HTMLButtonElement>('.lib-none button') ?? searchRef.current ?? newRef.current
    to?.focus({ preventScroll: true })
    if (!ul || !li) return
    // The list scrolls by whole rows: the selected row comes in at the top or the bottom edge, never cut, and no row
    // around it is cut either. Then any outer pane brings the row into view (a zoomed window's one pane).
    ul.scrollTop = rowsInView(ul, li)
    li.scrollIntoView({ block: 'nearest' })
  }, [focusReq])
  const onMenu = useCallback((s: ChartSummary, at: { x: number; y: number }) => setMenu({ s, ...at }), [])
  const closeMenu = useCallback(
    (refocus: boolean) => {
      const m = menu
      setMenu(null)
      if (refocus && m) rowButton(m.s.id)?.focus()
    },
    [menu],
  )
  const viewKind = v.kind
  const selectedId = sel?.id ?? null
  /**
   * Pin or unpin. Unpinned in the Pinned view, the row leaves the list: as after Delete, the selection and focus move to
   * the next row, else the previous one, else the no-match state's Show all charts. `refocus` (the row menu) puts focus
   * back on the selected row otherwise.
   */
  const pinToggle = useCallback(
    (s: ChartSummary, refocus: boolean): void => {
      const leaves = viewKind === 'pinned' && livePins.has(s.id)
      togglePin(s.id)
      if (leaves && s.id === selectedId) {
        const i = shown.findIndex((x) => x.id === s.id)
        const next = i < 0 ? null : (shown[i + 1] ?? shown[i - 1] ?? null)
        if (next) select(next.id)
      }
      if (leaves || refocus) focusSelected()
    },
    [viewKind, livePins, togglePin, selectedId, shown, select, focusSelected],
  )
  const menuItems = (s: ChartSummary): MenuItem[] => [
    { label: openIds.has(s.id) ? 'Show chart' : 'Open chart', run: () => open(s) },
    { label: livePins.has(s.id) ? 'Unpin' : 'Pin', run: () => pinToggle(s, true), focuses: true },
    { label: 'Delete…', run: () => setConfirm(s), danger: true },
  ]
  /** The search changed from a control that is about to go (a chip, Clear, the no-match state's button): focus stays in the field. */
  const searchFor = (text: string): void => {
    setQuery(text)
    searchRef.current?.focus()
  }
  /** Delete confirmed: the selection and focus move to the next row (else the previous one, else the search or New chart). */
  const deleteConfirmed = (s: ChartSummary): void => {
    const i = shown.findIndex((x) => x.id === s.id)
    const next = i < 0 ? null : (shown[i + 1] ?? shown[i - 1] ?? null)
    setConfirm(null)
    props.onDelete(s)
    if (next) {
      select(next.id)
      focusSelected()
    } else if (list.length > 1) searchRef.current?.focus()
    else newRef.current?.focus()
  }

  // ----- palette commands while Home shows
  const focusSearch = useCallback(() => searchRef.current?.focus(), [])
  const cmds = useMemo((): Command[] => {
    const base: Command[] = [
      { id: 'library.search', group: 'Commands', title: 'Library: search and filter', icon: 'grid', keywords: ['find', 'filter'], run: focusSearch },
      { id: 'library.all', group: 'Commands', title: 'Library: all charts', icon: 'grid', run: () => setView({ kind: 'all' }) },
      { id: 'library.recent', group: 'Commands', title: 'Library: recent charts', icon: 'clock', run: () => setView({ kind: 'recent' }) },
      { id: 'library.pinned', group: 'Commands', title: 'Library: pinned charts', icon: 'target', run: () => setView({ kind: 'pinned' }) },
      { id: 'library.notes', group: 'Commands', title: 'Library: charts with notes', icon: 'note', run: () => setView({ kind: 'notes' }) },
      { id: 'library.import', group: 'Commands', title: 'Library: import a backup…', icon: 'layers', run: imp.start },
    ]
    if (!sel) return base
    return [
      ...base,
      { id: 'library.pin', group: 'Commands', title: livePins.has(sel.id) ? `Unpin ${sel.name}` : `Pin ${sel.name}`, detail: 'Library', icon: 'target', run: () => pinToggle(sel, false) },
      { id: 'library.delete', group: 'Commands', title: `Delete ${sel.name}…`, detail: 'Library', icon: 'x', run: () => setConfirm(sel) },
    ]
  }, [sel, livePins, imp.start, setView, pinToggle, focusSearch])
  useViewCommands('library', cmds)

  // ----- feeds, lanes, Coming up
  const feeds = entries.flatMap(({ s, entry }) => (entry?.chart ? [<DashaFeed key={s.id} id={s.id} chart={entry.chart} now={now} report={report} />] : []))
  /**
   * Charts with a running Viṃśottarī, in the list's order: each may have a lane. A lane with no change in the window
   * says its deepest running period instead (`through`).
   */
  const laneable = useMemo(
    () =>
      shown.flatMap((s): LaneChart[] => {
        const c = entryOf(s)?.chart
        const f = facts.get(s.id)
        if (!c || !f || f.vim.kind !== 'running') return []
        const deep = f.vim.chain[f.vim.chain.length - 1]
        const lvl = LVLS[f.vim.chain.length - 1]
        const through = !f.lanes.length && deep && lvl ? { key: deep.key, lvl, end: deep.endJdUt } : null
        return [{ id: s.id, name: s.name, chart: c, changes: f.lanes, end: f.end, through }]
      }),
    [shown, entryOf, facts],
  )
  const [laneCap, setLaneCap] = useState(LANES_MIN)
  /**
   * `laneCap` of them: the charts whose next change comes soonest (so the change Coming up names first has its lane) and
   * the selected chart always, drawn in the list's order (model/library `pickLanes`).
   */
  const selLaneId = sel?.id ?? null
  const laneCharts: LaneChart[] = useMemo(() => pickLanes(laneable, laneCap, selLaneId, now), [laneable, laneCap, selLaneId, now])
  const moreLanes = laneable.length - laneCharts.length
  /**
   * Coming up follows the list: the next changes of the charts in view (as the lanes do), and how many the window holds
   * in all (`upTotal`: the head says so when the list shows fewer).
   */
  const { upAll, upTotal } = useMemo(() => {
    const per = shown.flatMap((s) => {
      const c = entryOf(s)?.chart
      const f = facts.get(s.id)
      return c && f ? [f.lanes.filter((e) => e.jd > now).map((e): UpItem & { jd: number } => ({ id: s.id, name: s.name, chart: c, e, jd: e.jd }))] : []
    })
    return { upAll: comingUp(per, UP_ROWS), upTotal: per.reduce((n, l) => n + l.length, 0) }
  }, [shown, entryOf, facts, now])
  /** Coming up trimmed to two (`fit`): a short column keeps a library row rather than a third change. */
  const [upTrim, setUpTrim] = useState(false)
  const upItems = useMemo(() => (upTrim && upAll.length > 2 ? upAll.slice(0, 2) : upAll), [upTrim, upAll])
  /** The changes Coming up shows (`<chart id>|<instant>`): the lanes label their PDs first. */
  const upSoon = useMemo(() => new Set(upItems.map((u) => `${u.id}|${u.e.jd}`)), [upItems])
  const upNote = comingUpNote(upItems.length, upTotal, shown.length === list.length, display.format.numerals)
  const allLoaded = list.every((s) => entryOf(s) !== null) && list.every((s) => !entryOf(s)?.chart || kids.has(s.id))

  // ----- the column's budget (DESIGN §5 Home: the columns end on the Today panel's line)
  const [lmW, setLmW] = useState(LM_W)
  const [bornW, setBornW] = useState(BORN_W)
  /** The charts that could have a lane, the lanes drawn, and the changes Coming up could list: read by `fit`. */
  const budget = useRef({ L: 0, K: 0, U: 0 })
  const bandRef = useRef<HTMLSpanElement>(null)
  const fadeTopRef = useRef<HTMLSpanElement>(null)
  /**
   * The selected row's wash while the list scrolls: the row's own background stops at the scrollbar's gutter (nothing
   * inside a scroller paints there), so a band under the list paints it from the table's left edge to its right edge,
   * clipped to the list's box, and follows the row as the list scrolls.
   */
  const placeBand = useCallback(() => {
    const band = bandRef.current
    const ul = listRef.current
    const box = band?.parentElement
    if (!band || !box) return
    // Rows beyond the list's top or bottom edge: a fade there says the list goes on (macOS hides its scrollbar at rest).
    const scrolls = !!ul && box.hasAttribute('data-scrolls')
    box.toggleAttribute('data-above', scrolls && ul.scrollTop > 0.5)
    box.toggleAttribute('data-below', scrolls && ul.scrollTop + ul.clientHeight < ul.scrollHeight - 0.5)
    if (fadeTopRef.current && ul) fadeTopRef.current.style.top = `${ul.offsetTop}px`
    const li = ul?.querySelector<HTMLElement>('li.selected') ?? null
    if (!ul || !li || !box.hasAttribute('data-scrolls')) {
      band.style.display = 'none'
      return
    }
    const b = box.getBoundingClientRect()
    const u = ul.getBoundingClientRect()
    const r = li.getBoundingClientRect()
    const top = Math.max(r.top, u.top + ul.clientTop)
    const bottom = Math.min(r.bottom, u.top + ul.clientTop + ul.clientHeight)
    if (bottom <= top) {
      band.style.display = 'none'
      return
    }
    band.style.display = 'block'
    band.style.top = `${top - b.top - box.clientTop}px`
    band.style.height = `${bottom - top}px`
  }, [])
  const fit = useCallback(() => {
    const root = rootRef.current
    const col = libRef.current
    const main = mainRef.current
    if (!root || !col || !main) return
    // Below 1280 CSS px the library and Today scroll as one pane (`.home-main`); else the library column scrolls itself.
    const column = getComputedStyle(col).overflowY !== 'visible'
    const scroller = column ? col : main
    // The scrollbar's gutter (stable): its width comes out of the column's right padding, so nothing moves when it shows.
    root.style.setProperty('--sbw', `${Math.max(0, scroller.offsetWidth - scroller.clientWidth)}px`)
    const ul = listRef.current
    const n = ul?.children.length ?? 0
    const { L, K: drawn, U } = budget.current
    // Measuring lets the list and the column grow, which clamps their scroll positions: both are put back after.
    const listTop = ul?.scrollTop ?? 0
    const colTop = col.scrollTop
    if (ul) ul.style.maxHeight = ''
    const rowH = (ul?.firstElementChild as HTMLElement | null)?.offsetHeight || ROW_H
    let rows = n
    let lanes = Math.min(L, LANES_MAX)
    let split = false
    let trim = false
    if (column) {
      // Lay the column out with every row and the lower panels at their own height; what is left over (or missing) is
      // shared out: rows first, then lanes, never fewer than two of each. Each layout of the lower row is measured (the
      // panels stacked, or side by side when the library is wide enough; Coming up with all its changes, or two) and the
      // one that shows the most rows wins, the first on a tie; when none holds two rows and two lanes, the shortest
      // (the column then scrolls).
      const lower = lowerRef.current
      type Need = (r: number, l: number, u: number) => number
      const measure = (side: boolean): Need => {
        col.toggleAttribute('data-split', side)
        col.dataset.measure = ''
        const box = lower?.querySelector<HTMLElement>('.act-lanes')
        // The lanes' drawing waits for its width: count it at the height it will have.
        const undrawn = box && box.dataset.lanes !== '0' && !box.querySelector('svg') ? actHeight(drawn) : 0
        const act = (lower?.querySelector<HTMLElement>('.act-sec')?.offsetHeight ?? 0) + undrawn
        const upSec = lower?.querySelector<HTMLElement>('.up-sec')
        const up = upSec?.offsetHeight ?? 0
        // Every change Coming up has, each at its own height (a trimmed one is drawn while measuring, and a long entry
        // side by side takes a third line): the height with u of them is measured, never guessed from another row, so
        // the layout chosen does not depend on the one shown (a guess could flip it back and forth).
        const hs = [...(upSec?.querySelectorAll<HTMLElement>('.act-list > li') ?? [])].map((li) => li.offsetHeight)
        const top = (lower?.offsetTop ?? 0) - n * rowH
        delete col.dataset.measure
        // The column's height for r rows, l lanes and u changes (the lower panels stacked, or side by side).
        return (r, l, u) => {
          const a = act + (l - drawn) * ACT.LH
          const b = up - hs.slice(u).reduce((s, h) => s + h, 0)
          return top + r * rowH + (side ? Math.max(a, b) : a + b)
        }
      }
      const avail = col.clientHeight - parseFloat(getComputedStyle(col).paddingBottom)
      const r0 = Math.min(n, ROWS_MIN)
      const l0 = Math.min(L, LANES_MIN)
      const lMax = Math.min(L, LANES_MAX)
      const stacked = measure(false)
      // Side by side only when the library is wide enough for both (the 1280 tier and wider).
      const sideBySide = col.clientWidth >= SPLIT_MIN_W ? measure(true) : null
      const layouts: { side: boolean; u: number; need: Need }[] = [{ side: false, u: U, need: stacked }]
      if (U > 2) layouts.push({ side: false, u: 2, need: stacked })
      if (sideBySide) {
        layouts.push({ side: true, u: U, need: sideBySide })
        if (U > 2) layouts.push({ side: true, u: 2, need: sideBySide })
      }
      let best: { side: boolean; u: number; rows: number; lanes: number; fits: boolean; min: number } | null = null
      for (const lay of layouts) {
        const min = lay.need(r0, l0, lay.u)
        const fits = min <= avail
        let r = r0
        let l = l0
        if (fits) {
          while (r < n && lay.need(r + 1, l, lay.u) <= avail) r += 1
          while (l < lMax && lay.need(r, l + 1, lay.u) <= avail) l += 1
        }
        const better = !best || (fits && !best.fits) || (fits && best.fits && r > best.rows) || (!fits && !best.fits && min < best.min)
        if (better) best = { side: lay.side, u: lay.u, rows: r, lanes: l, fits, min }
      }
      if (best) {
        split = best.side
        trim = best.u < U
        rows = best.rows
        lanes = best.lanes
      }
      col.toggleAttribute('data-split', split)
    } else col.removeAttribute('data-split')
    // One pane (below 1280 CSS px): the list shows every row and the pane is the only scroller (no list scrolling
    // inside a scrolling pane).
    col.scrollTop = colTop
    if (ul) {
      ul.style.maxHeight = rows < n ? `${rows * rowH}px` : ''
      // Whole rows: a restored or clamped position rests on a row's top edge.
      ul.scrollTop = Math.round(listTop / rowH) * rowH
      ul.parentElement?.toggleAttribute('data-scrolls', rows < n)
      const lm = ul.querySelector<HTMLElement>('.lm')
      if (lm) setLmW((w) => (w === lm.clientWidth ? w : lm.clientWidth))
      // The Born cell's width (BORN_W in the table, which holds every IANA zone's line whole; the narrow tiers' two-line
      // rows and a zoomed window set their own): what its date line fits in.
      const born = ul.querySelector<HTMLElement>('.born')
      if (born) setBornW((w) => (w === born.clientWidth ? w : born.clientWidth))
    }
    placeBand()
    setLaneCap((c) => (c === Math.max(LANES_MIN, lanes) ? c : Math.max(LANES_MIN, lanes)))
    setUpTrim(trim)
  }, [placeBand])
  // Fitted after every commit, and again when a box it reads changes size: the window (the column and the pane), the
  // lanes' drawing (its first width), the brief.
  const watch = useRef<{ ro: ResizeObserver; els: Set<Element> } | null>(null)
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => fit())
    watch.current = { ro, els: new Set() }
    return () => ro.disconnect()
  }, [fit])
  useLayoutEffect(() => {
    budget.current = { L: laneable.length, K: laneCharts.length, U: upAll.length }
    fit()
    const w = watch.current
    if (!w) return
    const els = new Set([libRef.current, mainRef.current, lowerRef.current?.querySelector('.act-lanes'), libRef.current?.querySelector('.brief')].filter((e): e is Element => !!e))
    for (const el of w.els) if (!els.has(el)) w.ro.unobserve(el)
    for (const el of els) if (!w.els.has(el)) w.ro.observe(el)
    w.els = els
  })
  // The list rests on whole rows whatever moved it (a wheel, a trackpad, a scroll into view from outside): CSS snaps
  // it (`scroll-snap-type`), and a scroll that ends between rows is put on the nearest row's edge.
  useEffect(() => {
    const ul = listRef.current
    if (!ul) return
    const snap = (): void => {
      const rowH = (ul.firstElementChild as HTMLElement | null)?.offsetHeight || ROW_H
      const to = Math.round(ul.scrollTop / rowH) * rowH
      if (Math.abs(ul.scrollTop - to) > 0.5) ul.scrollTop = to
    }
    ul.addEventListener('scrollend', snap)
    ul.addEventListener('scroll', placeBand, { passive: true })
    return () => {
      ul.removeEventListener('scrollend', snap)
      ul.removeEventListener('scroll', placeBand)
    }
  })

  // ----- the Today panel's place when no home place is set: the last shown chart's (the status bar's ayanāṃśa today
  // reads the same place, workspaceModel `recentChartPlace`)
  const fallbackPlace: Place | null = recentChartPlace(state)

  const selEntry = sel ? entryOf(sel) : null
  const selFacts = sel ? (facts.get(sel.id) ?? null) : null
  const facets = query === '' ? facetsFor(selFacts?.search ?? null) : []
  const empty = libraryEmpty(list.length, lib)
  const hint = 'Filter with md:, ad:, lagna:, moon: or tag:, for example md:ve lagna:cn'
  const fmt = display.format
  /** A figure in the display's numerals (Settings › Numerals), as the chart shell writes every figure. */
  const num = (x: string): string => toNumerals(x, fmt.numerals)
  const confirmText = ((): string => {
    if (!confirm) return ''
    const e = entryOf(confirm)
    const c = e?.chart
    // The clock when the saved input says it is a birth time (a refused chart's too: it is the user's entry).
    const timed = c ? c.input.timeKnown !== false : e?.error !== undefined && e.timeKnown === true
    const w = parseWallTime(confirm.wallTime)
    const when = w ? `${formatDate(w, fmt.date, fmt.numerals)}${timed ? ` ${formatClock(w, { clock: fmt.clock, numerals: fmt.numerals })}` : ''}` : confirm.wallTime
    return `${when}, ${entryPlace(confirm, e)}`
  })()

  return (
    <div ref={rootRef} className="view-library homegrid">
      <nav className="sidebar" aria-label="Library views">
        <div className="sb-group">
          <SbItem icon={<LibIcon name="books" />} label="All charts" count={counts.all} current={sameView(v, { kind: 'all' })} onClick={() => setView({ kind: 'all' })} />
          <SbItem
            icon={<Icon name="clock" size={14} />}
            label="Recent"
            count={counts.recent}
            current={sameView(v, { kind: 'recent' })}
            title={num(`Recent · ${counts.recent}: saved or edited in the last ${RECENT_DAYS} days`)}
            onClick={() => setView({ kind: 'recent' })}
          />
          <SbItem icon={<LibIcon name="pin" />} label="Pinned" count={counts.pinned} current={sameView(v, { kind: 'pinned' })} onClick={() => setView({ kind: 'pinned' })} />
          <SbItem icon={<Icon name="note" size={14} />} label="With notes" count={counts.notes} current={sameView(v, { kind: 'notes' })} onClick={() => setView({ kind: 'notes' })} />
        </div>
        {tags.length > 0 && (
          <div className="sb-group sb-tags">
            <div className="eyebrow">Tags</div>
            {tags.map((t) => (
              <SbItem key={t.tag} icon={<LibIcon name="tag" />} label={t.tag} count={t.n} current={sameView(v, { kind: 'tag', tag: t.tag })} onClick={() => setView({ kind: 'tag', tag: t.tag })} />
            ))}
            <SbItem
              ref={tagsRef}
              rail
              menu
              icon={<LibIcon name="tag" />}
              label="Tags"
              current={v.kind === 'tag'}
              title={`Tags: ${tags.map((t) => `${t.tag} ${num(String(t.n))}`).join(' · ')}`}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                setTagMenu({ x: r.right + 4, y: r.top })
              }}
            />
          </div>
        )}
        <span className="grow" />
        <HomePlaceCard />
      </nav>

      <div ref={mainRef} className="home-main">
        {/* `data-none`: no chart in view (a search or a view with nothing in it): the table alone, saying why, fills the column. */}
        <div ref={libRef} className="library" role="region" aria-labelledby="lib-h" data-none={!empty && list.length > 0 && shown.length === 0 ? '' : undefined}>
          <div className="lib-top">
            <div className="ttl">
              <h1 id="lib-h" className="route-title">Library</h1>
              <span className="count num" aria-live="polite" aria-atomic="true">
                {num(shown.length !== list.length ? `${shown.length} of ${plural(list.length, 'chart')}` : plural(list.length, 'chart'))}
              </span>
            </div>
            <span className="grow" />
            {/* The empty library has its own New chart and Import, centred: the head's would say the same twice. */}
            {!empty && (
              <div className="lib-acts">
                <button type="button" className="lbtn ghost" onClick={imp.start}>
                  <LibIcon name="import" />
                  Import
                </button>
                <button ref={newRef} type="button" className="lbtn primary" onClick={newChart} aria-keyshortcuts="Meta+N">
                  <Icon name="plus" size={14} />
                  New chart
                  <Keys chord="mod+n" />
                </button>
              </div>
            )}
          </div>

          {lib.status && <LibraryNotice status={lib.status} onImport={imp.start} onChanged={refresh} />}

          {empty ? (
            <div className="lib-empty">
              <span className="le-mark">
                <LibIcon name="books" size={28} />
              </span>
              <p className="le-t">
                <b>No saved charts yet</b>
                <span>Charts you create are computed and saved here, encrypted on this Mac.</span>
              </p>
              <div className="le-acts">
                <button ref={newRef} type="button" className="lbtn primary" onClick={newChart} aria-keyshortcuts="Meta+N">
                  <Icon name="plus" size={14} />
                  New chart
                  <Keys chord="mod+n" />
                </button>
                <button type="button" className="lbtn ghost" onClick={imp.start}>
                  <LibIcon name="import" />
                  Import a backup…
                </button>
              </div>
            </div>
          ) : list.length > 0 ? (
            <>
              <div className="search" role="search">
                <Icon name="search" size={14} />
                <input
                  ref={searchRef}
                  type="search"
                  aria-label="Search the library"
                  aria-describedby="lib-search-hint"
                  placeholder="Search names, places, tags — or filter"
                  value={query}
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' && sel) {
                      e.preventDefault()
                      rowButton(sel.id)?.focus()
                    } else if (e.key === 'Enter' && sel) {
                      e.preventDefault()
                      open(sel)
                    } else if (e.key === 'Escape' && query !== '') {
                      e.preventDefault()
                      e.stopPropagation()
                      setQuery('')
                    }
                  }}
                />
                <span id="lib-search-hint" className="visually-hidden">
                  {hint}
                </span>
                {facets.map((f) => (
                  <button key={f} type="button" className="facet" title={`Filter: ${f}`} onClick={() => searchFor(f)}>
                    <span>{f}</span>
                  </button>
                ))}
                {query !== '' && (
                  <button type="button" className="clear" aria-label="Clear the search" title="Clear the search" onClick={() => searchFor('')}>
                    <Icon name="x" size={12} />
                  </button>
                )}
              </div>

              <div className="lib-list" style={{ '--lm-w': `${lmCol}px` } as React.CSSProperties}>
                {/* While the list scrolls: the selected row's wash across the scrollbar's gutter (`placeBand`). */}
                <span ref={bandRef} className="sel-band" aria-hidden="true" />
                {/* While the list scrolls: a fade where rows lie beyond its edge, so a list in part is never read as whole. */}
                <span ref={fadeTopRef} className="lfade top" aria-hidden="true" />
                <span className="lfade bot" aria-hidden="true" />
                {/* The column headings head rows; with none they go. */}
                {shown.length > 0 && (
                  <div className="lhead" aria-hidden="true">
                    <span />
                    <span>Name</span>
                    <span>Born · local</span>
                    <span>Lagna · Moon</span>
                    <span>
                      {/* With `vimshottari.levels` 1 the tree has no ADs: the cells show the MD's progress. */}
                      <Txt>{calc.dasha.vimshottari.levels < 2 ? 'Daśā now · MD progress' : 'Daśā now · AD progress'}</Txt>
                    </span>
                  </div>
                )}
                {shown.length ? (
                  <ul ref={listRef} className="chart-list" aria-label={`Charts: ${plural(shown.length, 'chart')}`}>
                    {shown.map((s) => (
                      <LibRow
                        key={s.id}
                        s={s}
                        entry={entryOf(s)}
                        facts={facts.get(s.id) ?? null}
                        now={now}
                        selected={s.id === sel?.id}
                        active={s.id === activeSavedId}
                        open={openIds.has(s.id)}
                        pinned={livePins.has(s.id)}
                        lmW={lmW}
                        bornW={bornW}
                        fontsGen={fontsGen}
                        onSelect={select}
                        onOpen={open}
                        onKey={onKey}
                        onMenu={onMenu}
                      />
                    ))}
                  </ul>
                ) : (
                  <div className="lib-none">
                    <p>
                      {pendingFilter
                        ? 'Computing the charts to filter…'
                        : v.kind === 'pinned' && queryIsEmpty(q)
                          ? 'No pinned charts. Pin one from its context menu (right click).'
                          : v.kind === 'recent' && queryIsEmpty(q)
                            ? num(`No chart was saved or edited in the last ${RECENT_DAYS} days.`)
                            : v.kind === 'notes' && queryIsEmpty(q)
                              ? 'No chart has notes. Notes are part of a chart’s birth data (Edit birth data).'
                              : `No chart matches “${query.trim()}”.`}
                    </p>
                    {!queryIsEmpty(q) && (
                      <button type="button" className="lbtn outline sm" onClick={() => searchFor('')}>
                        Clear the search
                      </button>
                    )}
                    {queryIsEmpty(q) && v.kind !== 'all' && (
                      <button
                        type="button"
                        className="lbtn outline sm"
                        onClick={() => {
                          setView({ kind: 'all' })
                          focusSelected()
                        }}
                      >
                        Show all charts
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* No chart in view: the list says why, once; the brief, the lanes and Coming up have nothing to show. */}
              {sel &&
                (selEntry?.chart ? (
                  <PrepBrief
                    chart={selEntry.chart}
                    now={now}
                    childrenOf={kids.get(sel.id) ?? eagerChildren}
                    onOpen={() => open(sel)}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      setMenu({ s: sel, x: e.clientX, y: e.clientY })
                    }}
                  />
                ) : (
                  <BriefPlaceholder
                    name={sel.name}
                    error={selEntry?.error}
                    action={selEntry?.error !== undefined ? refusalAction(selEntry.error, parseWallTime(sel.wallTime)) : undefined}
                    onOpen={() => open(sel)}
                    onDelete={() => setConfirm(sel)}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      setMenu({ s: sel, x: e.clientX, y: e.clientY })
                    }}
                  />
                ))}

              {shown.length > 0 && (
                <div ref={lowerRef} className="home-lower">
                  <section className="act-sec" aria-labelledby="act-h">
                    <div className="act-h">
                      <Icon name="timeline" size={14} />
                      <h2 id="act-h">
                        <Txt>Daśā activity</Txt>
                      </h2>
                      <span className="grow" />
                      {moreLanes > 0 && (
                        <span className="h-note h-more" title="The lanes show the charts whose next change comes soonest, and the selected chart: filter the library to choose them">
                          {moreLanesNote(moreLanes, fmt.numerals)}
                        </span>
                      )}
                      <span className="h-note">{lanesWindowNote(fmt.numerals)}</span>
                    </div>
                    <ActivityLanes lanes={laneCharts} now={now} pending={!allLoaded} soon={upSoon} />
                  </section>
                  <section className="up-sec" aria-labelledby="up-h">
                    <div className="act-h sub">
                      <Icon name="layers" size={14} />
                      <h2 id="up-h">Coming up</h2>
                      <span className="grow" />
                      <span className="h-note" title={upNote.title}>
                        {upNote.text}
                      </span>
                    </div>
                    <ComingUp items={upAll} shown={upItems.length} now={now} pending={!allLoaded} fill={upItems.length >= 2 && upItems.length >= (upTrim ? 2 : UP_ROWS)} />
                  </section>
                </div>
              )}
            </>
          ) : null}
        </div>

        <TodayPanel fallbackPlace={fallbackPlace} />
      </div>

      {feeds}
      {imp.dialog}
      {menu && <PopMenu x={menu.x} y={menu.y} label={`Actions for ${menu.s.name}`} items={menuItems(menu.s)} onClose={closeMenu} />}
      {tagMenu && (
        <PopMenu
          x={tagMenu.x}
          y={tagMenu.y}
          label="Tags"
          items={tags.map((t) => ({ label: `${t.tag} · ${num(String(t.n))}`, run: () => setView({ kind: 'tag', tag: t.tag }) }))}
          onClose={(refocus) => {
            setTagMenu(null)
            if (refocus) tagsRef.current?.focus()
          }}
        />
      )}
      {confirm &&
        createPortal(
          <Dialog
            title="Delete saved chart?"
            onClose={() => setConfirm(null)}
            footer={
              <>
                <button type="button" className="btn" onClick={() => setConfirm(null)} autoFocus>
                  Cancel
                </button>
                <button type="button" className="btn danger" onClick={() => deleteConfirmed(confirm)}>
                  Delete
                </button>
              </>
            }
          >
            <p>
              &ldquo;{confirm.name}&rdquo; ({confirmText}) will be removed from the chart library. This cannot be undone.
            </p>
          </Dialog>,
          document.body,
        )}
    </div>
  )
}
