/**
 * The intake sheet (DESIGN §5 Intake sheet, ⌘N; port of prototype screens.js `intakeSheet`; plan I2, plan-fixes E3,
 * plan-redesign §3.10): a 1140 px sheet over a scrim, the fields on the left and, on the right, what the engine makes
 * of them as they are typed.
 *
 * Fields (model/birthInput, I1): each reads any common form and echoes its reading (`Sunday, 23 August 1987 ·
 * Gregorian`, `04:52:00 IST · window 04:37–05:07`); the place searches the offline gazetteer or takes pasted
 * coordinates; latitude, longitude, elevation, zone and the clock (zone time, local mean time, a fixed offset, an
 * iṣṭakāla) sit behind a disclosure under the place. A field's error shows once it is left, or on Create. The place
 * field never shows one place while another is used: text typed over a picked place blocks Create until a place is
 * picked or the picked one kept (Esc, or the echo's Keep); over hand-entered coordinates it is the place's own name.
 *
 * Side panel, all from the engine (D24; D35: every offset shown comes from `resolveTime` with a `coalesceKey`):
 * - Resolved: coordinates, zone and offset (both clocks, marked, on a date they change under an unknown time: SCOPE
 *   C164), the UTC instant ("previous day"; the saved choice's instant when an edit reuses it), local mean time
 *   "reference only", the checks (model/intakeChecks), and where the zone rules came from (`tzdata <version> (ICU)`,
 *   SCOPE port delta);
 * - Live preview: the D1 picture and the main facts (`computeChart` with `opts.sensitivity`);
 * - Sensitivity: the birth-time stability strip, its sentence and a caution (plan E12).
 * While a newer reading is on its way the last one stays, dimmed, so nothing under the pointer moves as you type; when
 * the fields stop reading, each section says what it waits for. Times follow the display's clock and numerals.
 * Plausibility (plan E3 item 2): coordinates far from the picked place, a zone no gazetteer place nearby keeps
 * (`nearestPlaces`), an `Etc/GMT±N` zone. Each says what it found and offers a fix; nothing typed is ever cleared.
 *
 * Creating (plan E3): the time is resolved afresh with no offset choice. A wall time with two readings asks
 * (`ResolutionDialog`: the saved choice labelled and focused) unless the edited chart's own choice still applies
 * (`reusableOffsetChoice`); a choice that no longer applies is never sent. Indian times before 1956 ask which clock was
 * read. An edit of a saved chart whose identity changed asks Update ‘X’ / Save as new chart (E3 item 1); Clear while
 * editing opens a new chart (asking first when there are changes), so the edited one is never overwritten (H1). Every
 * dialog is asked from the resolution, before anything is computed (SCOPE C106). The chart is then computed and saved
 * (encrypted), and opened; the Sensitivity strip's Expand opens a new chart's tab at once instead, on its Overview in
 * the Sandhi state, while the chart is computed and saved (SCOPE C129, `onOpen`).
 *
 * The new-chart draft is kept in memory when the sheet closes (never on disk: the vault is the one store of birth data)
 * and comes back with the next ⌘N; Create and a new chart's Clear end it (an edit's Clear leaves it alone). An edit with
 * changes asks before it is discarded (`useDirtyGuard`, and its own Esc). While open, the sheet owns Esc, ⌘↵ and ⌘N
 * (the shell stands back for an `aria-modal` dialog) and keeps focus inside itself; it can always be closed (Cancel,
 * Esc), back to the shell's own view when the shell gives no `onCancel` (Requests: INT).
 */
import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { SaveChartRequest } from '@shared/api'
import { citedNumerals, formatClock, formatDashaDuration, formatDate, toNumerals, type Numerals } from '@shared/format'
import type {
  ChartFingerprint,
  ChartInput,
  ChartResult,
  ChartSummary,
  DisplaySettings,
  HistoricalOffsetAlternative,
  NearestPlace,
  OffsetChoice,
  Place,
  PlanetId,
  TimeMode,
  TimeResolution,
  TimeSource,
} from '@shared/types'
import { EngineCallError, unwrap } from '../api'
import { ChartView } from '../components/ChartView'
import { Icon, type IconName } from '../components/Icon'
import { Figures, PlaceCombobox, type PastedCoordinates } from '../components/PlaceSearch'
import { SensitivityStrip } from '../components/Sensitivity'
import { VARIES_SR } from '../components/planetFacts'
import { openSandhiState } from '../instruments/sandhi/open'
import { Dialog, Keys, Nm, Segmented, SrText, Txt, focusDropped, restoreFocus } from '../components/ui'
import {
  addTags,
  applyPlace,
  buildInput,
  elevationFieldText,
  fieldsDiffer,
  fieldsFromInput,
  freezeOffsetChoice,
  identityChangeText,
  identityChanges,
  isBlankDraft,
  newFields,
  numberText,
  reusableOffsetChoice,
  savedChoiceIndex,
  TIME_SOURCE_LABELS,
  uncertaintyChoices,
  uncertaintyOf,
  uncertaintyWindow,
  windowText,
  withUncertainty,
  type BirthField,
  type BirthFields,
  type FieldErrors,
  type FieldReadings,
  type IdentityFacet,
  type UncertaintyValue,
} from '../model/birthInput'
// placeText as formatPlace: the one place formatter (`Chennai, Tamil Nadu, IN`, as the chart header names it); the
// sheet's own state is called placeText
import { degMin, degMinSec, elevationText, latLonText, placeText as formatPlace } from '../model/format'
import {
  civilDateOf,
  dayClockChange,
  dayClockTexts,
  dayClockTitle,
  dayEnd,
  dayShiftText,
  duplicateText,
  elevationLabel,
  etcZoneNote,
  findDuplicates,
  kmText,
  offPlaceKm,
  offsetGapText,
  offsetLabel,
  placeDrift,
  placeDriftText,
  PLACE_DRIFT_KM,
  readsZoneClock,
  resolutionChecks,
  territoryClock,
  territoryClockChange,
  utcDayShift,
  ZONE_NEIGHBOUR_KM,
  ZONE_NEIGHBOURS,
  zoneCheckBadge,
  zoneCheckOf,
  zoneCheckText,
  zoneRulesText,
  type DayEnd,
  type ResolvedCheck,
  type ZoneCheck,
} from '../model/intakeChecks'
import {
  arcEnds,
  beforeSunrise,
  cautionRuns,
  coordShortText,
  hoursMinutesText,
  nextPreviewRung,
  onUtcScale,
  padaText,
  placeFullText,
  PREVIEW_EDGES,
  previewOpen,
  sensitivityCaution,
  sensitivitySentence,
  shortDateText,
  uncertaintyText,
  windowEdgeClock,
  type SayRun,
} from '../model/intakeView'
import { nakshatraName, pointAbbr, signAbbr, signName, tithiLabel, varaLabel, weekdayEnglish } from '../model/names'
import { angleText, longDateText, orderText, parseCoordinatePair, type ClockTime } from '../model/parseInput'
import { chartFingerprint, resolvedOf, unpinnedInput } from '../model/saved'
import { chartZone, fmtTime, zoneAbbr } from '../model/time'
import { useFontsReady } from '../measure'
import { LAGNA_VARIES_TITLE } from '../shell/identity'
import { useAppInfo } from '../shell/StatusBar'
import { useWorkspace } from '../shell/workspace'
import { useApp, useDirtyGuard } from '../state'

export interface ComputedChart {
  chart: ChartResult
  id: string | null
  /**
   * True when an edit was saved as a NEW chart ("Save as new chart"): the edited chart is unchanged in the library, so
   * the shell should open this one beside it rather than in the edited chart's place (Requests: INT, AppShell).
   */
  asNew: boolean
}

/**
 * A chart whose tab opens before it exists (BirthForm `onOpen`; SCOPE C106, C129): `input` the input as it is saved
 * (its name and birth-time uncertainty name the tab meanwhile), `run` computes and saves it (rejecting with the
 * sheet's words for what failed), and `then`, where the sheet goes on past the tab (the Sensitivity strip's Expand),
 * is called with the tab's id once it is open. `preview`: the sheet's live preview chart where it is current for the
 * very input submitted (its key that input's, no offset chosen at the press), under `input`, else null; the tab draws
 * the facts the landed chart will state from it (workspace `OpeningTab`).
 */
export interface ChartJob {
  input: ChartInput
  preview: ChartResult | null
  run: () => Promise<ComputedChart>
  then?: (tabId: string) => void
}

// ---------------------------------------------------------------------------------------------------
// The new-chart draft: in memory only, for the life of the window.
// ---------------------------------------------------------------------------------------------------

interface Draft {
  fields: BirthFields
  placeText: string
  settled: boolean
}
let draft: Draft | null = null

/** A new chart's form as Clear found it (for its Undo), and the empty fields Clear left (`empty`). */
interface Cleared extends Draft {
  details: boolean
  touched: ReadonlySet<BirthField>
  kept: ReadonlySet<string>
  tagText: string
  empty: BirthFields
}

function keepDraft(d: Draft | null): void {
  draft = d
}

// ---------------------------------------------------------------------------------------------------
// Words and small parts
// ---------------------------------------------------------------------------------------------------

const HIST_LABEL: Record<HistoricalOffsetAlternative['label'], string> = {
  Calcutta: 'Calcutta time',
  Bombay: 'Bombay time',
  Madras: 'Madras time',
  IST: 'Indian Standard Time',
  WarTime: 'War time (IST + 1 h)',
  LMT: 'Local Mean Time of birthplace',
}

/**
 * A historical clock's title, said on hover and to a screen reader as the choice's accessible description (astro-core
 * §4.5 "War time's title" and "Madras time's title", SCOPE C87, C123): tzdb's own doubt about the war-time dates, and
 * Madras time's use and source. No other clock carries one.
 */
const HIST_TITLE: Partial<Record<HistoricalOffsetAlternative['label'], string>> = {
  Madras: 'The railway and telegraph clock across India, 1870–1905; dates from tzdb',
  WarTime: 'Dates from tzdb, which calls its only source for 1941–1945 dubious',
}

const CLOCK_OPTIONS: readonly { value: TimeMode; label: string; title: string }[] = [
  { value: 'zone', label: 'Zone time', title: 'The time zone’s own history of offsets and daylight saving' },
  { value: 'lmt', label: 'Local mean time', title: 'The mean solar time of the birthplace’s longitude' },
  { value: 'fixedOffset', label: 'Fixed offset', title: 'A UTC offset you enter' },
  { value: 'ishtakala', label: 'Iṣṭakāla', title: 'Ghaṭīs and vighaṭīs elapsed since sunrise' },
]

const SOURCES: readonly TimeSource[] = ['certificate', 'hospital', 'family', 'rectified', 'other']

/** The uncertainty segment of each preset `core.birthTimeUncertaintySec` (seconds). */
const UNCERTAINTY_DEFAULT: Readonly<Partial<Record<number, UncertaintyValue>>> = { 0: 'exact', 300: '5', 900: '15', 1800: '30', 3600: '60' }

const FIELD_ORDER: readonly BirthField[] = ['name', 'date', 'time', 'ghati', 'vighati', 'placeName', 'lat', 'lon', 'elevation', 'tz', 'fixedOffset', 'tags', 'notes']
const FIELD_ID: Record<BirthField, string> = {
  name: 'bf-name',
  date: 'bf-date',
  time: 'bf-time',
  ghati: 'bf-ghati',
  vighati: 'bf-vighati',
  placeName: 'bf-place-input',
  lat: 'bf-lat',
  lon: 'bf-lon',
  elevation: 'bf-elev',
  tz: 'bf-tz',
  fixedOffset: 'bf-off',
  tags: 'bf-tags',
  notes: 'bf-notes',
}
const DETAIL_FIELDS: ReadonlySet<BirthField> = new Set(['lat', 'lon', 'elevation', 'tz', 'fixedOffset'])
/** What the side panel names while a field does not read (the name, tags and note are not waited for by name). */
const FIELD_WORD: Record<BirthField, string | null> = {
  name: null,
  date: 'date',
  time: 'time',
  ghati: 'time',
  vighati: 'time',
  placeName: 'place',
  lat: 'place',
  lon: 'place',
  elevation: 'elevation',
  tz: 'zone',
  fixedOffset: 'UTC offset',
  tags: null,
  notes: null,
}

/** The place row's disclosure of the coordinates, zone and clock fields: its button, and its name in the place's error. */
const DETAILS_NAME = 'Coordinates, zone and clock'

/**
 * The place field's error for text typed into it with nothing picked and no coordinates entered: a search not yet
 * picked from, or a coordinate pair not yet taken (its own reading error when it is not a valid pair).
 */
function unpickedText(typed: string, numerals: Numerals): string {
  const pair = parseCoordinatePair(typed)
  if (pair.kind === 'error') return pair.message
  if (pair.kind === 'ok') return `Pick ‘Use ${toNumerals(latLonText(pair.value.lat.degrees, pair.value.lon.degrees), numerals)}’ from the list to take these coordinates.`
  return `Choose a place from the list for ‘${typed}’, or enter its coordinates under ${DETAILS_NAME}.`
}

/** A message with a name in it that is never broken across lines (`Coordinates,` / `zone and clock.`). */
function Unbroken({ text, name }: { text: string; name: string }): React.JSX.Element {
  const at = text.indexOf(name)
  if (at < 0) return <>{text}</>
  // The name keeps its full stop: a line never starts with it.
  const end = at + name.length + (text.charAt(at + name.length) === '.' ? 1 : 0)
  return (
    <>
      {text.slice(0, at)}
      <span className="nowrap">{text.slice(at, end)}</span>
      {text.slice(end)}
    </>
  )
}

/** The message of an engine or bridge error, never its code (a code is a developer string). */
function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

const isCancelled = (e: unknown): boolean => e instanceof EngineCallError && e.code === 'CANCELLED'

/** `1987-08-22 23:22:00` from an engine reading (`1987-08-22T23:22:00`, a UTC ISO instant or a wall reading), in the display's clock and numerals. */
function readingText(iso: string, clock: '24h' | '12h', numerals: Numerals): string {
  const m = /^(-?\d{4,})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/.exec(iso)
  if (!m) return toNumerals(iso.replace('T', ' '), numerals)
  const day = formatDate({ year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) }, 'iso', numerals)
  return `${day} ${formatClock({ hour: Number(m[4]), minute: Number(m[5]), second: Number(m[6]) }, { clock, showSeconds: true, numerals })}`
}

/** `1987-08-22 23:22:00 UTC` from the engine's UTC instant, in the display's clock and numerals. */
function utcText(iso: string, clock: '24h' | '12h', numerals: Numerals): string {
  return `${readingText(iso, clock, numerals)} UTC`
}

/** A sentence's runs: times in bold figures, IAST words tagged. */
function Say({ runs }: { runs: readonly SayRun[] }): React.JSX.Element {
  return (
    <>
      {runs.map((r, i) =>
        r.kind === 'time' ? (
          <b key={i} className="num">
            {r.text}
          </b>
        ) : r.kind === 'iast' ? (
          <Nm key={i}>{r.text}</Nm>
        ) : (
          <Txt key={i}>{r.text}</Txt>
        ),
      )}
    </>
  )
}

/**
 * The arrow of a range or a sequence in the Live preview (`Cn 16°28′ → Cn 28°23′`, `Puṣya → Āśleṣā`): the shared SVG
 * arrow (Icon `arrowr`, as the Grahas table's calita and the Inspector's derivations draw it), never the text `→`,
 * which no bundled face has (a system fallback would set it beside the Inter text). Read aloud, and copied, as "to".
 */
function RangeArrow(): React.JSX.Element {
  return (
    <span className="arw t3">
      <Icon name="arrowr" size={10} />
      <span className="visually-hidden">to</span>
    </span>
  )
}

function ToneIcon({ tone, size = 12 }: { tone: ResolvedCheck['tone'] | 'error'; size?: 12 | 14 }): React.JSX.Element {
  return <Icon name={tone === 'ok' ? 'check' : tone === 'info' ? 'info' : 'warn'} size={size} className={tone} />
}

/**
 * While a column scrolls, and for a moment after, it says `data-scrolling`: its scroll bar is drawn only then, as an
 * overlay bar is (birthform.css), never resting beside the column rule.
 */
const scrollIdle = new WeakMap<HTMLElement, number>()
function flashScroll(e: React.UIEvent<HTMLElement>): void {
  const el = e.currentTarget
  el.dataset.scrolling = ''
  window.clearTimeout(scrollIdle.get(el))
  scrollIdle.set(
    el,
    window.setTimeout(() => {
      delete el.dataset.scrolling
    }, 800),
  )
}

/** One field row: the 112 px label column (label and hints) and the control column (DESIGN §5). */
function Row(props: { label: ReactNode; htmlFor?: string; labelId?: string; hints?: readonly string[]; hintId?: string; children: ReactNode; className?: string }): React.JSX.Element {
  return (
    <div className={`bf-row${props.className ? ` ${props.className}` : ''}`}>
      <div className="bf-lab">
        <label htmlFor={props.htmlFor} id={props.labelId}>
          {props.label}
        </label>
        {props.hints && props.hints.length > 0 && (
          <span className="hints" id={props.hintId}>
            {props.hints.map((h) => (
              <span className="hint" key={h}>
                <Txt>{h}</Txt>
              </span>
            ))}
          </span>
        )}
      </div>
      <div className="bf-ctl">{props.children}</div>
    </div>
  )
}

/**
 * A line of parts set apart by ` · ` (an echo, the LMT row): each part holds together, and a separator is never left at
 * either end of a line. The dot is drawn in the gap before its part (the first part has none), and the gap of a part
 * that starts a line lies outside the line's left edge, where it is clipped (birthform.css `.parts`). The dot keeps its
 * spaces in the text (` · `, collapsed where it is drawn), so the line reads as one in its text and in the field's
 * description. A `prose` part may wrap inside itself.
 */
interface Part {
  key: string
  node: ReactNode
  /** The part may break inside itself (a sentence, a long place name); otherwise it never breaks. */
  prose?: boolean
}

function Parts({ items }: { items: readonly (Part | null | false | undefined)[] }): React.JSX.Element {
  return (
    <span className="pw">
      <span className="parts">
        {items
          .filter((x): x is Part => !!x)
          .map((x, i) => (
            <span key={x.key} className={x.prose ? 'p prose' : 'p'}>
              {i > 0 && <span className="dot">{' · '}</span>}
              {x.node}
            </span>
          ))}
      </span>
    </span>
  )
}

/** An echo line under a field: a reading (✓), a caution, or an error; `stale` while the field is typed in (dimmed). */
function Echo({ tone, id, stale, children }: { tone: 'ok' | 'caution' | 'error' | 'info'; id?: string; stale?: boolean; children: ReactNode }): React.JSX.Element {
  return (
    <div className={`bf-echo ${tone}${stale ? ' stale' : ''}`} id={id}>
      <ToneIcon tone={tone === 'error' ? 'error' : tone} />
      <span className="txt">{children}</span>
    </div>
  )
}

/** A callout (DESIGN §5 Small parts): caution wash, 35 % caution ring, an icon and one or two sentences. */
function Callout({ icon, children, actions, stale }: { icon: 'info' | 'warn'; children: ReactNode; actions?: ReactNode; stale?: boolean }): React.JSX.Element {
  return (
    <div className={`bf-callout${stale ? ' stale' : ''}`}>
      <Icon name={icon} size={14} />
      <div className="txt">
        <span>{children}</span>
        {actions && <span className="acts">{actions}</span>}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------
// The live resolution, preview and checks
// ---------------------------------------------------------------------------------------------------

interface Live {
  /** The preview key the resolution, the LMT row and the zone check answer. */
  key: string
  /** What the clock's name and the zone check depend on (mode, zone, fixed offset, coordinates): `basisOf`. */
  basis: string
  res: TimeResolution | null
  resError: string | null
  /**
   * `res` is the edited chart's own offset choice for a wall time with two readings, which still applies
   * (`reusableOffsetChoice`): Update keeps it without asking, so the panel shows the instant it gives.
   */
  savedChoice: boolean
  /** Local mean time's offset at the place, from resolveTime in LMT mode (D35). */
  lmt: number | null
  /**
   * An unknown birth time in zone mode: the clock's offset at the date's first and last instants (`dayEnd`, from
   * resolveTime of its 00:00:00 and 23:59:59, D35), which tell a date on one offset from a date the clocks change
   * (SCOPE C164); else null.
   */
  day: { first: DayEnd | null; last: DayEnd | null } | null
  zone: ZoneCheck | null
  nearest: NearestPlace | null
  /** The preview key the chart answers: an older chart stays, dimmed, until the newer one arrives (no flicker). */
  chartKey: string | null
  chart: ChartResult | null
  chartError: string | null
  /** No preview until the wall time's two readings are chosen between. */
  needsChoice: boolean
  /** The sheet's generation when it was asked (Clear starts a new one: an older person's reading is never shown). */
  gen: number
}

/** The Resolved panel's two clocks of a date the clocks change, under an unknown birth time (SCOPE C164). */
interface DayClocks {
  /** The Varies mark's title: the change, then the engine's sentence on the day. */
  title: string
  /** The Zone row's clocks and the LMT row's gaps; null where the engine gave no reading of an end (the zone alone). */
  texts: ReturnType<typeof dayClockTexts>
}

const PREVIEW_DEBOUNCE_MS = 220

/**
 * How long a field may stay unreadable while it is typed in before it counts as left so: its error shows and the side
 * says what it waits for. Until then the last reading stays, dimmed, as for any recompute. Longer than the preview's
 * debounce: a correction (Backspace, a look, the new digit) commonly takes 300–600 ms between keys, and the sheet must
 * not blank and come back under it (DESIGN §5: the preview "updates as you type").
 */
const TYPING_PAUSE_MS = 1000

/** The fields typed as text, by input id (the place field searches instead; tags are chips). */
const TYPED_FIELD: Readonly<Record<string, BirthField>> = {
  'bf-name': 'name',
  'bf-date': 'date',
  'bf-time': 'time',
  'bf-ghati': 'ghati',
  'bf-vighati': 'vighati',
  'bf-lat': 'lat',
  'bf-lon': 'lon',
  'bf-elev': 'elevation',
  'bf-tz': 'tz',
  'bf-off': 'fixedOffset',
  'bf-notes': 'notes',
}

/** A field's text as typed. */
function fieldText(f: BirthFields, k: BirthField): string {
  return k === 'tags' ? f.tags.join(', ') : f[k]
}

type AnyReading = FieldReadings[keyof FieldReadings]
/** The fields read into a value (`readFields`); the name and the note are only checked. */
const READ_FIELDS: Readonly<Record<keyof FieldReadings, true>> = { date: true, time: true, lat: true, lon: true, elevation: true, tz: true, fixedOffset: true, ghati: true, vighati: true }
const hasReading = (k: BirthField): k is keyof FieldReadings => k in READ_FIELDS

/** The text field being typed in (focused), as `useTyping` follows it. */
interface Typing {
  k: BirthField
  /** The focus's number: each focus starts afresh. */
  n: number
  /** The text when it was focused. */
  start: string
  /** The field's latest reading that read during this focus: its echo shows it, dimmed, while the text does not read. */
  ok: AnyReading | null
  /** The field read at some moment of this focus (so the side's last reading is of this person's data). */
  read: boolean
  /** `TYPING_PAUSE_MS` passed with the text unreadable: its error and the side's waiting state show until it reads. */
  lapsed: boolean
}

/**
 * The field being typed in, while its text does not read and the user has not paused on it (`TYPING_PAUSE_MS`) or
 * left it: that is typing in progress, not a mistake. Its error waits; the side keeps the last reading, dimmed; its echo
 * keeps the field's last reading, dimmed. Each keystroke restarts the pause; once it ran out, the field shows its error
 * until it reads again. Create ends the pause at once (`lapse`).
 */
function useTyping(f: BirthFields, errors: FieldErrors, readings: FieldReadings) {
  const [t, setT] = useState<Typing | null>(null)
  const seq = useRef(0)
  const reads = t !== null && !errors[t.k]
  const r = t !== null && hasReading(t.k) ? readings[t.k] : null
  // Derived from the fields as they change (React's "adjusting state when a prop changes"): the field's latest reading,
  // and a pause that ran out is forgotten once the field reads again.
  if (t !== null && reads && (!t.read || t.lapsed || (r !== null && r.kind === 'ok' && t.ok !== r))) {
    setT({ ...t, read: true, lapsed: false, ok: r !== null && r.kind === 'ok' ? r : t.ok })
  }
  const text = t !== null ? fieldText(f, t.k) : ''
  const pausing = t !== null && !reads && !t.lapsed && text !== t.start
  const key = pausing && t ? `${t.n}\u0000${text}` : null
  const n = t?.n ?? 0
  useEffect(() => {
    if (key === null) return
    const id = window.setTimeout(() => setT((x) => (x && x.n === n ? { ...x, lapsed: true } : x)), TYPING_PAUSE_MS)
    return () => window.clearTimeout(id)
  }, [key, n])
  return {
    /** The field typed in, while its unreadable text counts as in progress; else null. */
    field: pausing && t ? t.k : null,
    /** The field read at some moment of this focus. */
    read: t?.read ?? false,
    /** The field's last reading of this focus, while it is typed in and does not read. */
    held: <K extends keyof FieldReadings>(k: K): FieldReadings[K] | null => (pausing && t && t.k === k && t.ok ? (t.ok as FieldReadings[K]) : null),
    focus: (id: string): void => {
      const k = TYPED_FIELD[id]
      if (!k) return
      seq.current += 1
      setT({ k, n: seq.current, start: fieldText(f, k), ok: null, read: !errors[k], lapsed: false })
    },
    blur: (id: string): void => {
      if (TYPED_FIELD[id]) setT(null)
    },
    lapse: (): void => setT((x) => x && { ...x, lapsed: true }),
  }
}

type Verb = 'Create' | 'Update' | 'Save'
/** The main button's label while it works. */
const BUSY_WORD: Record<Verb, string> = { Create: 'Creating', Update: 'Updating', Save: 'Saving' }

/**
 * The input as the preview resolves it: what decides the instant and the chart, without name, notes, tags or the
 * place's name (renaming the place recomputes nothing; the engine still requires a name, so the preview's is fixed).
 */
function previewKeyOf(input: ChartInput | null): string | null {
  if (!input) return null
  const { name: _n, notes: _no, tags: _t, timeSource: _s, place, ...rest } = input
  const { name: _pn, ...where } = place
  return JSON.stringify({ ...rest, place: { name: 'Preview', ...where } })
}

/** What the clock's name, the LMT row and the zone check depend on: while it holds, an older reading of them stays. */
function basisOf(input: ChartInput): string {
  return JSON.stringify([input.timeMode, input.place.tz, input.fixedOffsetMinutes ?? null, input.place.lat, input.place.lon])
}

/**
 * The engine's reading of the fields, refreshed `PREVIEW_DEBOUNCE_MS` after they settle: `resolveTime` (again with the
 * edited chart's offset choice when it still applies; in LMT mode for the reference row; under an unknown time, at the
 * date's first and last instants), the gazetteer's nearest places with their zones' offsets for the zone check, then
 * `computeChart` with the stability windows. Each request carries a `coalesceKey`, so a newer one supersedes it in the
 * engine (its CANCELLED answer is ignored); answers to an older key are dropped here. The resolution, the LMT row, the
 * date's ends and the zone check arrive together; the chart after them.
 */
function useLive(previewKey: string | null, carried: BirthFields['carried'], gen: number): Live | null {
  const { api, calc } = useApp()
  const [live, setLive] = useState<Live | null>(null)
  const seq = useRef(0)
  useEffect(() => {
    if (previewKey === null) return
    const input = previewInput(previewKey)
    const lmtPolicy = calc.core.time.lmtPolicy
    const basis = basisOf(input)
    const my = ++seq.current
    const current = (): boolean => seq.current === my

    const lmtOf = async (): Promise<number | null> => {
      if (input.timeMode === 'lmt') return null
      // Local mean time's offset depends only on the longitude: the reference row for zone time, a fixed offset and an
      // iṣṭakāla (whose wall time is zone time), asked as an LMT clock reading of the same date.
      const { fixedOffsetMinutes: _fo, pinnedResolution: _pin, ishtakala: _ik, ...rest } = input
      try {
        const r = await api.resolveTime({ input: { ...rest, timeMode: 'lmt', offsetChoice: null }, settings: calc, coalesceKey: 'intake-lmt' })
        return r.ok ? r.value.offsetMinutes : null
      } catch {
        return null
      }
    }
    // An unknown birth time in zone mode (SCOPE C164): the clock's offset at the date's first and last instants, from
    // its 00:00:00 and 23:59:59 asked as clock times. A fixed offset and local mean time keep one offset all day.
    const dayOf = async (): Promise<Live['day']> => {
      if (input.timeKnown !== false || input.timeMode !== 'zone') return null
      const { timeKnown: _tk, ...known } = input
      const at = async (hour: number, minute: number, second: number, coalesceKey: string): Promise<TimeResolution | null> => {
        const r = await api.resolveTime({ input: { ...known, dateTime: { ...input.dateTime, hour, minute, second }, offsetChoice: null }, settings: calc, coalesceKey })
        return r.ok ? r.value : null
      }
      try {
        const [a, b] = await Promise.all([at(0, 0, 0, 'intake-day-first'), at(23, 59, 59, 'intake-day-last')])
        return { first: a && dayEnd(a, 'first'), last: b && dayEnd(b, 'last') }
      } catch {
        return { first: null, last: null }
      }
    }
    // Zone plausibility (plan E3 item 2): the gazetteer places nearest the coordinates, and their zones' offsets, for
    // every mode whose wall time is read on the zone's clock (zone time and an iṣṭakāla: `readsZoneClock`).
    const zoneOf = async (res: TimeResolution): Promise<{ zone: ZoneCheck | null; nearest: NearestPlace | null }> => {
      try {
        const near = unwrap(await api.nearestPlaces({ lat: input.place.lat, lon: input.place.lon, k: ZONE_NEIGHBOURS }))
        const nearest = [...near].sort((a, b) => a.distanceKm - b.distanceKm)[0] ?? null
        const zone = await zoneCheckOf(input, res.offsetMinutes, near, async (z, i) => {
          const r = await api.resolveTime({ input: { ...input, place: { ...input.place, tz: z }, offsetChoice: null, pinnedResolution: undefined }, settings: calc, coalesceKey: `intake-zone-${i}` })
          return r.ok ? r.value.offsetMinutes : null
        })
        return { zone, nearest }
      } catch {
        return { zone: null, nearest: null }
      }
    }

    const t = window.setTimeout(() => {
      void (async () => {
        // The instant: resolved afresh, then with the edited chart's own offset choice when it still applies.
        let res: TimeResolution
        let choice: OffsetChoice | null
        try {
          res = unwrap(await api.resolveTime({ input: { ...input, offsetChoice: null }, settings: calc, coalesceKey: 'intake-resolve' }))
          choice = res.status === 'ok' ? null : reusableOffsetChoice({ ...newFields('zone'), carried }, input, lmtPolicy, res)
          if (choice) res = unwrap(await api.resolveTime({ input: { ...input, offsetChoice: choice }, settings: calc, coalesceKey: 'intake-resolve-choice' }))
        } catch (e) {
          if (!isCancelled(e) && current()) {
            const resError = messageOf(e)
            setLive({ key: previewKey, basis, res: null, resError, savedChoice: false, lmt: null, day: null, zone: null, nearest: null, chartKey: previewKey, chart: null, chartError: resError, needsChoice: false, gen })
          }
          return
        }
        if (!current()) return
        const use = choice ? { ...input, offsetChoice: choice } : input
        const chartJob =
          res.status === 'ok'
            ? api.computeChart({ input: use, settings: calc, opts: { sensitivity: true }, coalesceKey: 'intake-preview' }).then(
                (r) => (r.ok ? { chart: r.value, error: null } : r.error.code === 'CANCELLED' ? null : { chart: null, error: r.error.message }),
                (e: unknown) => (isCancelled(e) ? null : { chart: null, error: messageOf(e) }),
              )
            : null
        const [lmt, zc, day] = await Promise.all([lmtOf(), zoneOf(res), dayOf()])
        if (!current()) return
        const r = res
        const savedChoice = choice !== null
        setLive((l) => {
          // The older chart stays, dimmed, until this one's arrives; never one from before a Clear.
          const keep = l && l.gen === gen ? l : null
          return {
            key: previewKey,
            basis,
            res: r,
            resError: null,
            savedChoice,
            lmt,
            day,
            zone: zc.zone,
            nearest: zc.nearest,
            chartKey: keep?.chartKey ?? null,
            chart: keep?.chart ?? null,
            chartError: keep?.chartError ?? null,
            needsChoice: keep?.needsChoice ?? false,
            gen,
          }
        })
        // The preview: none until a wall time with two readings is chosen between.
        const got = chartJob ? await chartJob : { chart: null, error: null }
        if (!current() || got === null) return
        setLive((l) => l && { ...l, chartKey: previewKey, chart: got.chart, chartError: got.error, needsChoice: chartJob === null })
      })()
    }, PREVIEW_DEBOUNCE_MS)
    return () => window.clearTimeout(t)
  }, [previewKey, carried, api, calc, gen])
  return live && live.gen === gen ? live : null
}

/** The input a preview key stands for (`previewKeyOf`), as the preview resolves and computes it. */
function previewInput(key: string): ChartInput {
  return { name: 'Preview', ...(JSON.parse(key) as Omit<ChartInput, 'name'>) } as ChartInput
}

// ---------------------------------------------------------------------------------------------------
// The sheet
// ---------------------------------------------------------------------------------------------------

type Pending =
  | { kind: 'choose'; input: ChartInput; res: TimeResolution; saved: number }
  | { kind: 'historical'; input: ChartInput; res: TimeResolution }
  | { kind: 'replace'; input: ChartInput; frozen: ChartInput; facets: IdentityFacet[] }
  | { kind: 'discard'; go: () => void }
  | null

/** Focusable controls of the sheet itself (not of a dialog over it), in order. */
function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
    (el) => !el.hasAttribute('disabled') && !el.closest('.dialog-backdrop') && el.getClientRects().length > 0,
  )
}

/**
 * Scroll a focused control's whole field (its box and 3 px ring, or its segmented control or select) into the form
 * column, clear of the edge fades (the column's scroll-padding). Chromium's own focus scrolling leaves a control alone
 * while 32 px of it show, which can leave the bottom of the Note and its ring under the footer.
 */
function revealField(t: EventTarget): void {
  if (!(t instanceof HTMLElement)) return
  const box = t.closest<HTMLElement>('.bf-input, .segmented, .bf-select') ?? t
  box.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

export function BirthForm(props: {
  initial?: ChartInput | null
  editingId?: string | null
  /**
   * The chart is computed and saved. `then`, where the sheet goes on past the chart's tab (the Sensitivity strip's
   * Expand): the shell calls it with the id of the tab the chart shows in, once it shows there.
   */
  onDone: (c: ComputedChart, then?: (tabId: string) => void) => void
  /**
   * Expand's new chart, or its edit saved as a new chart: the tab opens at once, while `job.run` computes and saves the
   * chart (SCOPE C106, C129), and the sheet closes.
   */
  onOpen: (job: ChartJob) => void
  /** Close the sheet. Without it (the shell with no chart tab open), the sheet still closes, back to the shell's view. */
  onCancel?: () => void
  /**
   * Clear while editing: the parent switches to a NEW chart sheet (no `editingId`), so the next Create saves a new file
   * instead of overwriting the chart being edited (data-loss fix H1). Without it, Clear empties this sheet.
   */
  onClear?: () => void
}): React.JSX.Element {
  const { api, calc, display, mode, notify } = useApp()
  const { activeTab, dispatch } = useWorkspace()
  const initial = props.initial ?? null
  const edit = initial !== null
  const editingId = props.editingId ?? null
  const { onClear, onDone, onOpen } = props
  // The sheet is modal: it can always be closed (the draft is kept), back to whatever the shell shows under it.
  const onCancel = props.onCancel ?? (() => dispatch({ t: 'overlay', overlay: null }))
  const lmtPolicy = calc.core.time.lmtPolicy
  const dateOrder = display.format.dateOrder
  const script = display.labels.script === 'hi' ? 'hi' : 'en'
  const numerals = display.format.numerals
  const clockFmt = { clock: display.format.clock, showSeconds: true, numerals } as const
  /** Figures in the display's numerals (offsets, coordinates, elevations; times go through formatClock). */
  const n = (t: string): string => toNumerals(t, numerals)
  /** The footer's verb: what the sheet's main button does. */
  const verb: Verb = edit ? (editingId ? 'Update' : 'Save') : 'Create'

  // The edited chart's fields; its offset choice is reusable only under the policy its tab was computed with.
  const [opened] = useState<BirthFields>(() => (initial ? fieldsFromInput(initial, activeTab?.chart.settings.core.time.lmtPolicy) : newFields(calc.core.time.mode)))
  const [restored] = useState<Draft | null>(() => (edit ? null : draft))
  const [f, setF] = useState<BirthFields>(() => restored?.fields ?? opened)
  const [placeText, setPlaceText] = useState<string>(() => restored?.placeText ?? (initial ? formatPlace(initial.place) : ''))
  const [settled, setSettled] = useState<boolean>(() => restored?.settled ?? edit)
  const [touched, setTouched] = useState<ReadonlySet<BirthField>>(() => new Set())
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [footError, setFootError] = useState<string | null>(null)
  const [pending, setPending] = useState<Pending>(null)
  const [details, setDetails] = useState(() => (restored?.fields ?? opened).timeMode !== 'zone')
  const [kept, setKept] = useState<ReadonlySet<string>>(() => new Set())
  const [tagText, setTagText] = useState('')
  const [library, setLibrary] = useState<readonly ChartSummary[]>([])
  const [placeFocused, setPlaceFocused] = useState(false)
  /** What Clear emptied in a new chart, for the footer's Undo; gone once the emptied form is edited (`empty` is it). */
  const [cleared, setCleared] = useState<Cleared | null>(null)

  const sheetRef = useRef<HTMLElement>(null)
  const scrimPress = useRef(false)
  const [opener] = useState<HTMLElement | null>(() => (typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null))
  const ids = useId()
  const titleId = `${ids}-title`

  // ----- the draft (new chart only) -----
  useEffect(() => {
    if (!edit) keepDraft(isBlankDraft(f) && placeText.trim() === '' ? null : { fields: f, placeText, settled })
  }, [edit, f, placeText, settled])

  const dirty = edit && (fieldsDiffer(f, opened) || placeText !== formatPlace(initial.place))
  const chartName = initial?.name ?? ''
  useDirtyGuard(dirty, chartName)

  useEffect(() => {
    let alive = true
    api.listCharts().then(
      (r) => {
        if (alive && r.ok) setLibrary(r.value)
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [api])

  // Focus returns to the opener when the sheet closes (the chart name when it is gone).
  useEffect(() => {
    const node = sheetRef.current
    return () => {
      requestAnimationFrame(() => {
        if (focusDropped(node)) restoreFocus(opener)
      })
    }
  }, [opener])

  // Focus never rests outside the sheet while it is open (aria-modal; the shell under the scrim is out of reach).
  useEffect(() => {
    const onFocusIn = (e: FocusEvent): void => {
      const node = sheetRef.current
      const t = e.target
      if (!node || !(t instanceof Node) || node.contains(t)) return
      if (t instanceof Element && t.closest('.dialog-backdrop')) return
      focusables(node)[0]?.focus()
    }
    document.addEventListener('focusin', onFocusIn)
    return () => document.removeEventListener('focusin', onFocusIn)
  }, [])

  const update = (fn: (s: BirthFields) => BirthFields): void => {
    setF(fn)
    setFootError(null)
  }
  const set = <K extends keyof BirthFields>(k: K, v: BirthFields[K]): void => update((s) => ({ ...s, [k]: v }))
  const touch = (k: BirthField): void =>
    setTouched((t) => {
      if (t.has(k)) return t
      const n = new Set(t)
      n.add(k)
      return n
    })

  // ----- reading the fields -----
  const base = useMemo(() => buildInput(f, { dateOrder, lmtPolicy }), [f, dateOrder, lmtPolicy])
  const readings = base.readings
  const typing = useTyping(f, base.errors, readings)
  /** A field's reading; while it is typed in and does not read, its last reading (shown dimmed: `heldOf`). */
  const shownOf = <K extends keyof FieldReadings>(k: K): FieldReadings[K] => (readings[k].kind === 'ok' ? readings[k] : (typing.held(k) ?? readings[k]))
  const heldOf = (k: keyof FieldReadings): boolean => readings[k].kind !== 'ok' && typing.held(k) !== null
  const latR = shownOf('lat')
  const lonR = shownOf('lon')
  const latV = latR.kind === 'ok' ? latR.value.degrees : null
  const lonV = lonR.kind === 'ok' ? lonR.value.degrees : null
  const drift = placeDrift(f.picked, latV, lonV)
  // The place field's text when no place was picked from it (settled): over a picked place whose coordinates are kept,
  // it is a search not yet picked from, and blocks Create (the sheet never saves one place while it shows another).
  // With nothing picked and no coordinates typed by hand it is a search not yet picked from too (`unpicked`): it blocks
  // Create as one field, the place, and is never taken for the name of a place that has no coordinates. Only over
  // coordinates typed by hand (or moved away from the picked place) is it the place's own name.
  const typed = placeText.trim()
  const pickedText = f.picked ? formatPlace(f.picked) : null
  const placeIssue = !settled && f.picked && !drift && typed !== pickedText ? f.picked : null
  const handCoords = f.lat.trim() !== '' || f.lon.trim() !== ''
  const unpicked = !settled && !f.picked && !handCoords && typed !== '' ? typed : null
  const customName = !settled && !placeIssue && !unpicked && typed !== '' && typed !== f.placeName.trim() ? typed : null
  const built = useMemo(() => (customName === null ? base : buildInput({ ...f, placeName: customName }, { dateOrder, lmtPolicy })), [base, customName, f, dateOrder, lmtPolicy])
  const input = built.input
  /** The empty coordinates and zone an unpicked search stands for: their errors are the place's one error. */
  const subsumed = (k: BirthField): boolean => unpicked !== null && (k === 'lat' || k === 'lon' || k === 'tz') && fieldText(f, k).trim() === ''
  // A field's error shows once it is left (or on Create), and never while it is typed in (`useTyping`).
  const errorOf = (k: BirthField): string | null => ((touched.has(k) || submitted) && typing.field !== k && !subsumed(k) && built.errors[k]) || null
  const previewKey = previewKeyOf(input)
  const [gen, setGen] = useState(0)
  const own = useLive(previewKey, f.carried, gen)
  // A field typed in that does not read yet, with every other field reading, keeps the last reading on the side,
  // dimmed, as a recompute does; otherwise, while the fields do not read, each section says what it waits for.
  const held = input === null && typing.field !== null && typing.read && own !== null && Object.keys(built.errors).every((k) => k === typing.field)
  const live = previewKey !== null || held ? own : null
  const shownInput = useMemo(() => input ?? (held && own ? previewInput(own.key) : null), [input, held, own])
  const fresh = live !== null && !held && live.key === previewKey
  const chartFresh = live !== null && !held && live.chartKey === previewKey
  // The clock's name, the LMT row and the zone check stay while what decides them holds (no flicker as the time is typed).
  const sameBasis = live !== null && shownInput !== null && live.basis === basisOf(shownInput)
  const res = live?.res ?? null
  const chart = live?.chart ?? null
  const ik = f.timeMode === 'ishtakala'
  const waiting = shownInput ? null : waitingWords(built.errors)

  // ----- closing, clearing, creating -----
  const close = (): void => {
    if (busy) return
    if (dirty) setPending({ kind: 'discard', go: onCancel })
    else onCancel()
  }

  const reset = (): BirthFields => {
    const empty = newFields(calc.core.time.mode)
    setF(empty)
    setPlaceText('')
    setSettled(false)
    setTouched(new Set())
    setSubmitted(false)
    setFootError(null)
    setTagText('')
    setKept(new Set())
    setDetails(calc.core.time.mode !== 'zone')
    setGen((g) => g + 1)
    document.getElementById('bf-name')?.focus()
    return empty
  }

  /**
   * Clear. In a new chart: empty the form and end the draft, with an Undo in the footer that puts the draft back (Clear
   * asks nothing, so nothing typed is lost to one click). In an edit: a new chart sheet instead (`onClear`; H1), asking
   * first when there are changes, as ⌘N, Cancel and Esc do; the kept new-chart draft is not this sheet's.
   */
  const clear = (): void => {
    if (edit) {
      const go = (): void => {
        if (onClear) onClear()
        else reset()
      }
      if (dirty) setPending({ kind: 'discard', go })
      else go()
      return
    }
    const before = { fields: f, placeText, settled, details, touched, kept, tagText }
    keepDraft(null)
    setCleared({ ...before, empty: reset() })
  }

  // The Undo lasts until the emptied form is edited (a field, the place search): then the draft is the new one.
  const undoable = cleared !== null && f === cleared.empty && placeText === '' ? cleared : null
  /** The footer's Undo after Clear: the draft as it was (its fields, place text, folds and kept notes); the name focused. */
  const undoClear = (): void => {
    if (!undoable) return
    setF(undoable.fields)
    setPlaceText(undoable.placeText)
    setSettled(undoable.settled)
    setDetails(undoable.details)
    setTouched(undoable.touched)
    setKept(undoable.kept)
    setTagText(undoable.tagText)
    setFootError(null)
    setCleared(null)
    document.getElementById('bf-name')?.focus()
  }

  /** ⌘N: a new chart. In an edit that is a new sheet (asking first when there are changes); in a new sheet, the name. */
  const newChart = (): void => {
    if (!edit) {
      document.getElementById('bf-name')?.focus()
      return
    }
    const go = (): void => onClear?.()
    if (dirty) setPending({ kind: 'discard', go })
    else go()
  }

  /** Whether the submit under way came from the Sensitivity strip's Expand (`create`). */
  const expand = useRef(false)
  /** Expand's step past the chart's tab: its Overview, with the Sandhi Ladder open and focused (instruments/sandhi/open). */
  const toSandhi = (tabId: string): void => {
    dispatch({ t: 'section', id: tabId, section: 'overview' })
    openSandhiState(tabId)
  }

  const fail = (msg: string): void => {
    setFootError(msg)
    setBusy(false)
  }

  /**
   * The chart computed from `use` and saved (encrypted) as `frozen`, with the engine's resolution and the chart's key
   * results (E17 item 6), to file `id` (null: a new file). Throws with the sheet's words for what failed.
   */
  const computeAndSave = async (use: ChartInput, frozen: ChartInput, id: string | null, asNew: boolean): Promise<ComputedChart> => {
    let c: ChartResult
    try {
      c = unwrap(await api.computeChart({ input: use, settings: calc }))
    } catch (e) {
      throw new Error(`The chart could not be computed: ${messageOf(e)}`, { cause: e })
    }
    try {
      const fingerprint = chartFingerprint(c)
      const base: SaveChartRequest = { ...(id ? { id } : {}), input: unpinnedInput(frozen), resolved: resolvedOf(c), settings: c.settings }
      const req: SaveChartRequest & { fingerprint?: ChartFingerprint } = fingerprint ? { ...base, fingerprint } : base
      const file = unwrap(await api.saveChart(req))
      notify({ pre: id ? 'Updated ' : 'Saved ', obj: frozen.name, post: id ? '.' : ' to the library.' }, 'success')
      return { chart: { ...c, input: frozen }, id: file.id, asNew }
    } catch (e) {
      throw new Error(`The chart was not saved: ${messageOf(e)}`, { cause: e })
    }
  }

  /**
   * The press's last step, every dialog answered: the chart is computed and saved, and the kept draft goes once it is
   * saved (unless the sheet was opened again and edited meanwhile). Expand's new chart, or its edit saved as a new
   * chart, opens its tab at once (`onOpen`; SCOPE C106, C129) and the sheet closes: the tab shows while the chart is
   * computed and saved, and a failure is the shell's to say. Otherwise the sheet stays, busy, until the chart shows in
   * its tab (`onDone`).
   */
  const make = async (use: ChartInput, frozen: ChartInput, id: string | null, asNew = false): Promise<void> => {
    const then = expand.current ? toSandhi : undefined
    const submitted = draft
    const run = async (): Promise<ComputedChart> => {
      const done = await computeAndSave(use, frozen, id, asNew)
      if (!edit && draft === submitted) keepDraft(null)
      return done
    }
    if (then && (!edit || asNew)) {
      // the sheet is closed by then, so its failure says that a new chart's birth data waits in the next New chart
      const said = edit ? run : () => run().catch((e: unknown) => Promise.reject(new Error(`${messageOf(e)} Its birth data is kept: New chart opens it again.`, { cause: e })))
      const preview = chartFresh && chart !== null && previewKeyOf(use) === previewKey ? { ...chart, input: frozen } : null
      onOpen({ input: frozen, preview, run: said, then })
      return
    }
    setBusy(true)
    let done: ComputedChart
    try {
      done = await run()
    } catch (e) {
      fail(messageOf(e))
      return
    }
    onDone(done, then)
  }

  /**
   * An edit whose identity changed asks Update or Save as new (plan E3 item 1), before anything is computed. The input
   * is frozen as the chart will state it: its offset choice (`freezeOffsetChoice`) and, for an iṣṭakāla, the civil date
   * and time of the instant (`TimeResolution.ishtakala.wall`, astro-core §4.1.1 IK-8), which `computeChart` puts in
   * `ChartResult.input.dateTime` in place of the sheet's placeholder.
   */
  const identity = (use: ChartInput, r: TimeResolution): void => {
    const frozen = freezeOffsetChoice(r.ishtakala ? { ...use, dateTime: { ...r.ishtakala.wall } } : use, r)
    if (initial && editingId) {
      const facets = identityChanges(initial, frozen)
      if (facets.length > 0) {
        setBusy(false)
        setPending({ kind: 'replace', input: use, frozen, facets })
        return
      }
    }
    void make(use, frozen, editingId)
  }

  /**
   * The press resolves the birth time first (SCOPE C106) and asks each dialog the resolution calls for before anything
   * is computed: a zone offset to choose (a wall time read twice or never; a choice the sheet carried is reused), the
   * India historical clock, then, in an edit, a change of identity. Each answer resolves its input again and goes on
   * from there; a cancel computes nothing.
   */
  const resolve = async (use: ChartInput): Promise<void> => {
    setBusy(true)
    let r: TimeResolution
    try {
      r = unwrap(await api.resolveTime({ input: use, settings: calc }))
    } catch (e) {
      fail(`The birth time could not be resolved: ${messageOf(e)}`)
      return
    }
    if (r.status !== 'ok') {
      const reuse = reusableOffsetChoice(f, use, lmtPolicy, r)
      if (reuse) {
        await resolve({ ...use, offsetChoice: reuse })
        return
      }
      setBusy(false)
      setPending({ kind: 'choose', input: use, res: r, saved: savedChoiceIndex(f, use, r) })
      return
    }
    if (r.historicalAlternatives.length > 0 && calc.core.time.indiaHistoricalWarning && use.timeMode === 'zone') {
      setBusy(false)
      setPending({ kind: 'historical', input: use, res: r })
      return
    }
    identity(use, r)
  }

  /** The historical dialog's or the offset dialog's fixed clock: the input read on that offset, or on the birthplace's LMT. */
  const onClock = (base: ChartInput, offsetMinutes: number, lmt: boolean): ChartInput =>
    lmt ? { ...base, timeMode: 'lmt', offsetChoice: null } : { ...base, timeMode: 'fixedOffset', fixedOffsetMinutes: offsetMinutes, offsetChoice: null }

  /**
   * Create, or the Sensitivity strip's Expand (`expand`, IN-sandhi §2): the sheet submits as Create does and, once the
   * chart's tab is open, the Overview opens on the Sandhi Ladder there. The choice lasts through the dialogs a submit
   * may ask (a zone offset, a historical offset, an identity change) and every submit sets it afresh.
   */
  const create = async (expandAfter = false): Promise<void> => {
    if (busy || pending) return
    expand.current = expandAfter
    setSubmitted(true)
    typing.lapse()
    if (!input || placeIssue || unpicked) {
      const bad = FIELD_ORDER.filter((k) => (built.errors[k] && !subsumed(k)) || (k === 'placeName' && (placeIssue || unpicked)))
      if (bad.some((k) => DETAIL_FIELDS.has(k))) setDetails(true)
      setFootError(bad.length === 1 ? '1 field needs attention.' : `${bad.length} fields need attention.`)
      const first = bad[0]
      if (first) requestAnimationFrame(() => document.getElementById(FIELD_ID[first])?.focus())
      return
    }
    setFootError(null)
    await resolve(input)
  }

  // ----- keys: Esc, ⌘↵, ⌘N, ⌘Z after Clear, and Tab kept inside -----
  const onKeyDown = (e: KeyboardEvent<HTMLElement>): void => {
    if (e.defaultPrevented || e.nativeEvent.isComposing) return
    if (e.target instanceof Element && e.target.closest('.dialog-backdrop')) return
    const mod = e.metaKey || e.ctrlKey
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    } else if (e.key === 'Enter' && mod && !e.altKey && !e.shiftKey) {
      e.preventDefault()
      e.stopPropagation()
      void create()
    } else if ((e.key === 'n' || e.key === 'N') && mod && !e.altKey && !e.shiftKey) {
      e.preventDefault()
      e.stopPropagation()
      newChart()
    } else if ((e.key === 'z' || e.key === 'Z') && mod && !e.altKey && !e.shiftKey && undoable) {
      // ⌘Z after Clear is the footer's Undo (DESIGN §6 keymap "⌘Z undo (toast action)"): the emptied fields have no
      // history of their own to undo. Once a field is edited the Undo is gone and ⌘Z is the field's own again.
      e.preventDefault()
      e.stopPropagation()
      undoClear()
    } else if (e.key === 'Tab' && sheetRef.current) {
      const items = focusables(sheetRef.current)
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) return
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
  }
  /** ↵ in a one-line field moves on to the next field (Create is ⌘↵). */
  const enterNext = (next: string) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.nativeEvent.isComposing) return
    e.preventDefault()
    document.getElementById(next)?.focus()
  }

  // Esc with the focus on no element (the body, a moment after a dialog over the sheet closed) still closes the sheet:
  // the shell under the scrim ignores it while the sheet is modal. Never while a dialog over the sheet is open.
  const escape = useRef<() => void>(() => undefined)
  useEffect(() => {
    escape.current = () => {
      if (!pending) close()
    }
  })
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return
      if (e.target !== document.body && e.target !== document.documentElement) return
      e.preventDefault()
      escape.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // ----- place -----
  const pickPlace = (p: Place): void => {
    update((s) => applyPlace(s, p))
    setPlaceText(formatPlace(p))
    setSettled(true)
    touch('placeName')
  }
  /**
   * Pasted coordinates: named by the nearest gazetteer place within PLACE_DRIFT_KM, zoned by it within ZONE_NEIGHBOUR_KM.
   * Their elevation is that place's only at the place's own point: a city's elevation is not that of a point up to 25 km
   * from it (`13.0827, 80.2707` once read `14 m above sea level`, Chennai's), nor is an elevation that came with the
   * place picked before. Otherwise it is left not given (not known: the engine reads it as 0 m); one typed in stays.
   */
  const pasteCoordinates = (c: PastedCoordinates): void => {
    const n = c.near
    update((s) => {
      const picked = s.picked !== null && s.elevation === elevationFieldText(s.picked.elevation)
      const next = { ...s, lat: numberText(c.lat), lon: numberText(c.lon), elevation: picked ? '' : s.elevation }
      if (!n) return { ...next, placeName: '', picked: null }
      const own = n.distanceKm <= PLACE_DRIFT_KM
      return {
        ...next,
        placeName: own ? n.place.name : '',
        picked: own ? n.place : null,
        elevation: own && offPlaceKm(n.place, c.lat, c.lon) === null ? elevationFieldText(n.place.elevation) : next.elevation,
        tz: n.distanceKm <= ZONE_NEIGHBOUR_KM ? n.tz : s.tz,
      }
    })
    setPlaceText(latLonText(c.lat, c.lon))
    setSettled(true)
    if (!n || n.distanceKm > ZONE_NEIGHBOUR_KM) setDetails(true)
  }
  /** Keep the picked place: its text back in the field (Esc there, or the echo's Keep). */
  const keepPicked = (): boolean => {
    if (!placeIssue) return false
    setPlaceText(formatPlace(placeIssue))
    setSettled(true)
    setFootError(null)
    return true
  }

  // ----- what the side and the echoes show -----
  const driftKey = drift ? `drift:${latV},${lonV},${drift.picked.name}` : ''
  // The zone check, its callout and the Etc note: for every mode whose wall time is read on the zone's clock (zone time,
  // and an iṣṭakāla, a zone chart: owner ruling 13), never zone time alone.
  const zoneCheck = sameBasis && live && shownInput && readsZoneClock(shownInput.timeMode) ? live.zone : null
  const zoneKey = `zone:${f.tz},${latV},${lonV}`
  const etc = readsZoneClock(f.timeMode) ? etcZoneNote(f.tz.trim()) : null
  const dupes = useMemo(() => findDuplicates(f.name, readings.date.kind === 'ok' ? readings.date.value.date : null, library, editingId), [f.name, readings.date, library, editingId])

  // The resolution as the echoes read it: the newest, or an older one while what names the clock is unchanged.
  const echoRes = fresh || sameBasis ? res : null
  // The clock the time is read in. An iṣṭakāla is counted from sunrise, and its wall time is the place's zone time: named
  // from the IANA zone (`IST`), as zone time is, never as the bare offset `chartZone` keeps for a non-zone mode.
  const zone = shownInput && echoRes ? chartZone(shownInput.timeMode === 'ishtakala' ? { ...shownInput, timeMode: 'zone' } : shownInput, echoRes) : null
  const offset = echoRes?.offsetMinutes ?? null
  // A territory's legal clock applied to the birth (owner ruling 3) is named as a zone's clock is: `DMT`, as `IST`.
  const clockName = ((): string | null => {
    if (!shownInput || !echoRes || offset === null) return null
    if (shownInput.timeMode === 'lmt') return `LMT ${n(offsetLabel(offset))}`
    if (shownInput.timeMode === 'fixedOffset') return n(offsetLabel(offset, true))
    return n(territoryClock(echoRes)?.abbr ?? (echoRes.jdUt !== null && zone ? zoneAbbr(echoRes.jdUt, zone, shownInput.place.countryCode, offset) : null) ?? offsetLabel(offset, true))
  })()
  // An unknown birth time on a date the clocks change (SCOPE C164): the offsets at the date's first and last instants,
  // each named as `clockName` names the working moment's clock, where its zone names it there. The Resolved panel's
  // Zone and LMT rows print both, and the time echo says the clocks change on the date.
  const dayChange = live?.res && live.day ? dayClockChange(live.res, live.day.first, live.day.last) : null
  const dayName = (e: DayEnd | null): string | null => (e && shownInput && echoRes && zone ? zoneAbbr(e.jdUt, zone, shownInput.place.countryCode, e.offsetMinutes) : null)
  const dayClocks: DayClocks | null = dayChange && { title: dayClockTitle(dayChange), texts: dayClockTexts(dayChange, [dayName(dayChange.first), dayName(dayChange.last)], live?.lmt ?? null) }
  /** The wall time's two readings (or none), and whether the edited chart's saved choice settles it: of this time only. */
  const fold = (fresh || held) && res && live ? (res.status !== 'ok' ? res.status : live.savedChoice ? (res.gap ? 'nonexistent' : 'ambiguous') : null) : null

  // The before-sunrise note: the last chart's, dimmed while a newer one is computed, so the rows below never jump.
  const sunriseAt = chart && shownInput?.timeKnown !== false && chart.input.timeKnown !== false ? beforeSunrise(chart.panchanga, chart.time.jdUt) : null
  const early = sunriseAt && chart ? { b: sunriseAt, c: chart, z: chartZone(chart.input, chart.time) } : null
  // The time echo's window: an edge the clock may not have shown (a clock change inside it) is not named (E12).
  const sens = chart?.sensitivity ?? null
  // The uncertainty the window is tested with: the chart's own, else the Settings default (core.birthTimeUncertaintySec),
  // which the Sensitivity section uses then, so the time echo prints the same window and says where it came from.
  const acc = { min: f.timeAccuracyMin ?? calc.core.birthTimeUncertaintySec / 60, fromSettings: f.timeAccuracyMin === null }
  const edges = sens && acc.min > 0 && sens.uncertaintySec === Math.round(acc.min * 60) ? ([windowEdgeClock(sens, -1), windowEdgeClock(sens, 1)] as const) : null

  // ----- render -----
  const nameErr = errorOf('name')
  const dateErr = errorOf('date')
  const timeErr = errorOf('time') ?? errorOf('ghati') ?? errorOf('vighati')
  // A typed search not picked from (over a picked place, or over nothing): once the field is left, or on Create.
  const placeLeft = submitted || (touched.has('placeName') && !placeFocused)
  const placeIssueShown = placeIssue && placeLeft ? placeIssue : null
  const unpickedShown = unpicked !== null && placeLeft ? unpicked : null
  // Over a picked place, the error offers the picked place back: "…, or keep Chennai." with "keep Chennai" its button.
  const keepLead = placeIssueShown && !errorOf('placeName') ? (typed ? `Choose a place from the list for ‘${typed}’, or` : 'Search for the birthplace, or') : null
  const placeErr =
    errorOf('placeName') ??
    (keepLead && placeIssueShown ? `${keepLead} keep ${placeIssueShown.name}.` : null) ??
    (unpickedShown ? unpickedText(unpickedShown, numerals) : null) ??
    (submitted && !details ? (errorOf('lat') ?? errorOf('lon') ?? errorOf('tz') ?? errorOf('elevation') ?? errorOf('fixedOffset')) : null)
  const unc = uncertaintyOf(f)
  const elevR = shownOf('elevation')
  const offR = shownOf('fixedOffset')

  const dateR = shownOf('date')
  const dateEcho = ((): React.JSX.Element | null => {
    if (dateErr) return <Echo tone="error" id="bf-date-echo">{dateErr}</Echo>
    if (dateR.kind !== 'ok') return null
    const d = dateR.value
    // An iṣṭakāla counts from the sunrise of this date, so that sunrise is given here, on the date it belongs to (beside
    // the time's civil date it read as a sunrise after the birth). To the second, as the derived time is, and on the
    // engine's own clock scale (UTC, not the UT1 of `sunriseJdUt`), so the two seconds reconcile.
    const rise = ik && fresh && res?.ishtakala && zone ? fmtTime(onUtcScale(res.ishtakala.sunriseJdUt, res.jdUt, res.utcIso), zone, display, true) : null
    return (
      <Echo tone="ok" id="bf-date-echo" stale={heldOf('date')}>
        <Parts
          items={[
            { key: 'date', node: <b>{toNumerals(longDateText(d.date), numerals)}</b> },
            { key: 'cal', node: <span className="t3">Gregorian</span> },
            d.alternative && { key: 'alt', node: <span className="t3">not {toNumerals(longDateText(d.alternative).replace(/^\w+, /, ''), numerals)}, as month first</span> },
            rise !== null && {
              key: 'rise',
              node: (
                <>
                  <span className="t3">sunrise</span> <span className="num">{rise}</span>
                </>
              ),
            },
          ]}
        />
      </Echo>
    )
  })()

  const timeEcho = ((): React.JSX.Element | null => {
    if (timeErr) return <Echo tone="error" id="bf-time-echo">{timeErr}</Echo>
    // The source: `source` and the chosen label with its chevron (the native select lies over the label, transparent,
    // as wide as it), one part that never breaks.
    const source: Part = {
      key: 'src',
      node: (
        <span className="src">
          <span className="t3">source</span>{' '}
          <span className="bf-select">
            <span className="sel-v" aria-hidden="true">
              {TIME_SOURCE_LABELS[f.timeSource ?? 'unspecified']}
              <Icon name="chevd" size={12} />
            </span>
            <select
              id="bf-source"
              aria-label="Source of the birth time"
              value={f.timeSource ?? ''}
              onChange={(e) => set('timeSource', e.target.value === '' ? null : (e.target.value as TimeSource))}
            >
              <option value="">{TIME_SOURCE_LABELS.unspecified}</option>
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {TIME_SOURCE_LABELS[s]}
                </option>
              ))}
            </select>
          </span>
        </span>
      ),
    }
    // The window the Sensitivity section tests: the chart's own uncertainty, else the Settings default (so named).
    const windowParts = (t: ClockTime): (Part | null)[] => {
      const fromSettings: Part | null = acc.fromSettings ? { key: 'dflt', node: <span className="t3">from Settings</span> } : null
      if (acc.min === 0) return acc.fromSettings ? [{ key: 'exact', node: <span className="t3">exact time</span> }, fromSettings] : []
      const clocksChange = edges !== null && (edges[0] === 'changed' || edges[1] === 'changed')
      const span =
        edges && (edges[0] !== 'same' || edges[1] !== 'same') ? (
          <b className="num">{uncertaintyText(acc.min * 60, numerals)}</b>
        ) : (
          <b className="num">{windowText(uncertaintyWindow(t, acc.min), { clock: display.format.clock, numerals })}</b>
        )
      return [
        {
          key: 'win',
          node: (
            <>
              window {span}
            </>
          ),
        },
        clocksChange ? { key: 'chg', node: <span className="t3">the clocks change inside it</span> } : null,
        fromSettings,
      ]
    }
    if (!ik && !f.timeKnown) {
      // A date the clocks change is said as a known time's window says it (SCOPE C164), from the reading of this time.
      const changes = dayChange !== null && (fresh || held)
      return (
        <Echo tone="info" id="bf-time-echo">
          <Parts
            items={[
              { key: 'unk', node: 'Birth time unknown' },
              { key: 'why', prose: true, node: <span className="t3">the chart marks every fact the time decides</span> },
              changes && { key: 'chg', node: <span className="t3">the clocks change on this date</span> },
              source,
            ]}
          />
        </Echo>
      )
    }
    if (ik) {
      const ikr = fresh ? res?.ishtakala : undefined
      const w = ikr?.wall
      if (!ikr || !w || !zone) {
        const gh = shownOf('ghati')
        const vg = shownOf('vighati')
        if (gh.kind !== 'ok') return null
        // numberText, not String: a vighaṭī of 1e-7 is echoed as the decimal typed, never with an exponent
        const g = `${numberText(gh.value)} ghaṭī ${vg.kind === 'ok' ? numberText(vg.value) : '0'} vighaṭī after sunrise`
        return (
          <Echo tone="ok" id="bf-time-echo" stale={heldOf('ghati') || heldOf('vighati')}>
            {toNumerals(g, numerals)}
          </Echo>
        )
      }
      return (
        <Echo tone="ok" id="bf-time-echo">
          <Parts
            items={[
              {
                key: 'at',
                node: (
                  <b className="num">
                    {formatClock(w, clockFmt)}
                    {clockName ? ` ${clockName}` : ''}
                  </b>
                ),
              },
              // The civil date of the birth; the sunrise the count runs from is in the Date echo, on its own date.
              { key: 'day', node: <span className="t3">{toNumerals(longDateText(w), numerals)}</span> },
              // The count the engine resolved, in full: a vighaṭī may carry more decimals than its field shows.
              {
                key: 'count',
                node: <span className="t3 num">{toNumerals(`${numberText(ikr.input.ghati)} ghaṭī ${numberText(ikr.input.vighati)} vighaṭī`, numerals)}</span>,
              },
              ...windowParts(w),
              source,
            ]}
          />
        </Echo>
      )
    }
    const timeR = shownOf('time')
    if (timeR.kind !== 'ok') return null
    const t = timeR.value
    const saved = live?.savedChoice === true
    const tone = fold && !saved ? 'caution' : 'ok'
    return (
      <Echo tone={tone} id="bf-time-echo" stale={heldOf('time')}>
        <Parts
          items={[
            {
              key: 'at',
              node: (
                <b className="num">
                  {formatClock(t, clockFmt)}
                  {clockName ? ` ${clockName}` : ''}
                </b>
              ),
            },
            fold === 'ambiguous' && {
              key: 'fold',
              prose: true,
              node: <span className="t3">{saved ? 'occurred twice here: the saved choice is kept' : `occurred twice here: you choose which on ${verb}`}</span>,
            },
            fold === 'nonexistent' && {
              key: 'fold',
              prose: true,
              node: <span className="t3">{saved ? 'skipped by the clocks here: the saved choice is kept' : `skipped by the clocks here: you choose the offset on ${verb}`}</span>,
            },
            ...windowParts(t),
            source,
          ]}
        />
      </Echo>
    )
  })()

  const placeEcho = ((): React.JSX.Element | null => {
    if (placeErr) {
      return (
        <Echo tone="error" id="bf-place-echo">
          {keepLead && placeIssueShown ? (
            <>
              {keepLead}{' '}
              <button type="button" className="bf-btn link" onClick={keepPicked}>
                keep {placeIssueShown.name}
              </button>
              .
            </>
          ) : (
            <Unbroken text={placeErr} name={DETAILS_NAME} />
          )}
        </Echo>
      )
    }
    if (latV === null || lonV === null) return null
    const p = f.picked && !drift ? f.picked : null
    // Coordinates that are not the place's own point (pasted, and named by the nearest place) say how far off they lie.
    const off = p ? offPlaceKm(p, latV, lonV) : null
    // The zone is named only when it reads; one that does not leaves the place unresolved for the clock (a caution,
    // never the ✓ of a reading), and the zone field under Coordinates, zone and clock says why.
    const usesZone = f.timeMode !== 'lmt' && f.timeMode !== 'fixedOffset'
    const tz = f.tz.trim()
    const tzRead = readings.tz.kind === 'ok'
    const tzShown = usesZone && tz !== '' && tzRead
    const tzBad = usesZone && tz !== '' && !tzRead
    return (
      <Echo tone={tzBad ? 'caution' : 'ok'} id="bf-place-echo">
        <Parts
          items={[
            p
              ? {
                  key: 'p',
                  prose: true,
                  node:
                    off === null ? (
                      <b>{placeFullText(p)}</b>
                    ) : (
                      <>
                        <span className="t3">near</span> <b>{placeFullText(p)}</b> <span className="t3 num nowrap">({n(kmText(off))})</span>
                      </>
                    ),
                }
              : { key: 'c', node: <b className="num">{n(latLonText(latV, lonV))}</b> },
            tzShown && { key: 'z', node: <span className="t3">{tz}</span> },
            p && { key: 'c', node: <span className="t3 num">{n(coordShortText(latV, lonV))}</span> },
            tzBad && { key: 'bad', node: <span className="t3">time zone not read</span> },
          ]}
        />
      </Echo>
    )
  })()

  const placeNotes: React.JSX.Element[] = []
  if (drift && !kept.has(driftKey)) {
    const n = sameBasis ? live?.nearest : null
    placeNotes.push(
      <Callout
        key="drift"
        icon="warn"
        actions={
          <>
            {n && n.distanceKm <= PLACE_DRIFT_KM && (
              <button type="button" className="bf-btn link" onClick={() => update((s) => ({ ...s, placeName: n.place.name, picked: n.place, tz: n.tz }))}>
                Use {n.place.name}’s name and zone
              </button>
            )}
            <button type="button" className="bf-btn link" onClick={() => setKept((k) => new Set(k).add(driftKey))}>
              Keep
            </button>
          </>
        }
      >
        {placeDriftText(drift, f.tz.trim())}
      </Callout>,
    )
  }
  if (zoneCheck && zoneCheck.status === 'mismatch' && !kept.has(zoneKey)) {
    const n = zoneCheck.nearest
    placeNotes.push(
      <Callout
        key="zone"
        icon="warn"
        actions={
          <>
            <button type="button" className="bf-btn link" onClick={() => set('tz', n.tz)}>
              Use {n.tz}
            </button>
            <button type="button" className="bf-btn link" onClick={() => setKept((k) => new Set(k).add(zoneKey))}>
              Keep {f.tz.trim()}
            </button>
          </>
        }
      >
        {zoneCheckText(zoneCheck, f.tz.trim())}
      </Callout>,
    )
  }
  if (etc) {
    placeNotes.push(
      <Callout key="etc" icon="warn">
        {etc.text}
      </Callout>,
    )
  }

  /** The segment of the Settings default uncertainty, when it is one of the presets. */
  const uncDefault = UNCERTAINTY_DEFAULT[calc.core.birthTimeUncertaintySec] ?? null
  // In the display's numerals, as the Sensitivity head beside it writes the same window (W11; display §4.4).
  const uncOptions = uncertaintyChoices({ ishtakala: ik, numerals, settingsDefault: unc === null ? uncDefault : null })
  const sheetTitle = edit ? 'Edit birth data' : 'New chart'
  const createLabel = `${verb} chart`

  const sheet = (
    <div className="view-birthform bf-layer">
      <div
        className="bf-scrim"
        aria-hidden="true"
        onMouseDown={(e) => {
          scrimPress.current = e.button === 0 && e.target === e.currentTarget
        }}
        onClick={(e) => {
          const go = scrimPress.current && e.target === e.currentTarget
          scrimPress.current = false
          if (go) close()
        }}
      />
      <section ref={sheetRef} className="bf-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={onKeyDown}>
        <header className="bf-head">
          <Icon name={edit ? 'pencil' : 'plus'} size={14} />
          <div className="ttl">
            <h2 id={titleId}>{sheetTitle}</h2>
            <span className="h-note">{edit ? (editingId ? `‘${chartName}’ is unchanged until you update it` : 'Nothing is saved until you save it') : 'Nothing is saved until you create it'}</span>
          </div>
          <span className="grow" />
          <span className="h-note close-note">{edit ? (dirty ? 'Closing asks before discarding changes' : 'No changes yet') : 'Draft kept if you close'}</span>
          <Keys chord="escape" />
        </header>
        <div className="bf-body" onScroll={flashScroll}>
          <div
            className="bf-form"
            onScroll={flashScroll}
            onFocus={(e) => {
              typing.focus(e.target.id)
              revealField(e.target)
            }}
            onBlur={(e) => typing.blur(e.target.id)}
          >
            <Row label="Name" htmlFor="bf-name">
              <div className={`bf-input${nameErr ? ' invalid' : ''}`}>
                <input
                  id="bf-name"
                  type="text"
                  value={f.name}
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={!!nameErr || undefined}
                  aria-describedby={nameErr ? 'bf-name-echo' : f.name.trim() ? 'bf-name-aside' : undefined}
                  onChange={(e) => set('name', e.target.value)}
                  onBlur={() => touch('name')}
                  onKeyDown={enterNext('bf-date')}
                />
                {f.name.trim() !== '' && (
                  <span className={`aside${dupes.length ? ' caution' : ''}`} id="bf-name-aside">
                    <ToneIcon tone={dupes.length ? 'caution' : 'ok'} />
                    <Figures text={duplicateText(dupes)} />
                  </span>
                )}
              </div>
              {nameErr && <Echo tone="error" id="bf-name-echo">{nameErr}</Echo>}
            </Row>

            <Row label="Date" htmlFor="bf-date" hints={[ik ? 'of the sunrise' : 'any format']}>
              <div className={`bf-input${dateErr ? ' invalid' : ''}`}>
                <input
                  id="bf-date"
                  type="text"
                  className="num"
                  value={f.date}
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={!!dateErr || undefined}
                  aria-describedby="bf-date-echo"
                  onChange={(e) => set('date', e.target.value)}
                  onBlur={() => touch('date')}
                  onKeyDown={enterNext(ik ? 'bf-ghati' : 'bf-time')}
                />
                {dateR.kind === 'ok' && <span className={`aside${heldOf('date') ? ' stale' : ''}`}>read as {orderText(dateR.value.order)}</span>}
              </div>
              {dateEcho}
            </Row>

            <Row label={ik ? <Txt>Iṣṭakāla</Txt> : 'Time'} htmlFor={ik ? 'bf-ghati' : 'bf-time'} hints={ik ? ['since sunrise', 'with uncertainty'] : ['any format', 'with uncertainty']}>
              <div className="row2">
                {ik ? (
                  <>
                    <div className={`bf-input ik gh${errorOf('ghati') ? ' invalid' : ''}`}>
                      <input
                        id="bf-ghati"
                        type="text"
                        inputMode="numeric"
                        className="num"
                        value={f.ghati}
                        aria-label="Ghaṭīs since sunrise"
                        aria-describedby="bf-time-echo"
                        onChange={(e) => set('ghati', e.target.value)}
                        onBlur={() => touch('ghati')}
                        onKeyDown={enterNext('bf-vighati')}
                      />
                      <span className="unit" lang="sa-Latn">
                        ghaṭī
                      </span>
                    </div>
                    <div className={`bf-input ik vg${errorOf('vighati') ? ' invalid' : ''}`}>
                      <input
                        id="bf-vighati"
                        type="text"
                        inputMode="decimal"
                        className="num"
                        value={f.vighati}
                        aria-label="Vighaṭīs"
                        aria-describedby="bf-time-echo"
                        onChange={(e) => set('vighati', e.target.value)}
                        onBlur={(e) => {
                          // A count longer than the field shows its head once left, with the ellipsis (birthform.css),
                          // never the tail the caret scrolled to; the time echo restates it in full.
                          e.currentTarget.scrollLeft = 0
                          touch('vighati')
                        }}
                        onKeyDown={enterNext('bf-place-input')}
                      />
                      <span className="unit" lang="sa-Latn">
                        vighaṭī
                      </span>
                    </div>
                  </>
                ) : (
                  <div className={`bf-input time${timeErr ? ' invalid' : ''}${!f.timeKnown ? ' unknown' : ''}`}>
                    <input
                      id="bf-time"
                      type="text"
                      className="num"
                      value={f.time}
                      autoComplete="off"
                      spellCheck={false}
                      aria-invalid={!!timeErr || undefined}
                      aria-describedby="bf-time-echo"
                      onChange={(e) => {
                        const v = e.target.value
                        // Typing a time says the time is known.
                        update((s) => ({ ...(s.timeKnown ? s : withUncertainty(s, null)), time: v }))
                      }}
                      onBlur={() => touch('time')}
                      onKeyDown={enterNext('bf-place-input')}
                    />
                  </div>
                )}
                {/* With none recorded, the Settings default is the uncertainty in use: its segment shows checked (the echo
                    says "from Settings"), and choosing it records it with the chart. */}
                <div
                  className="bf-seg"
                  onClick={(e) => {
                    if (unc === null && uncDefault !== null && e.target instanceof Element && e.target.closest('label.on')) update((s) => withUncertainty(s, uncDefault))
                  }}
                >
                  <Segmented<UncertaintyValue | ''>
                    label="Birth-time uncertainty"
                    value={unc ?? uncDefault ?? ''}
                    options={uncOptions}
                    onChange={(v) => update((s) => withUncertainty(s, v === '' ? null : v))}
                  />
                </div>
              </div>
              {timeEcho}
              {early && (
                <Callout icon="info" stale={!chartFresh}>
                  {/* An iṣṭakāla's own sunrise (the Date echo's) is the one its count runs from: this is the next. */}
                  Born <b className="num">{hoursMinutesText(early.b.minutes, numerals)}</b> before {early.c.input.timeMode === 'ishtakala' ? 'the next sunrise' : 'sunrise'} (<span className="num">{fmtTime(early.b.sunriseJd, early.z, display)}</span>). The civil date stays{' '}
                  <b>{shortDateText(civilDateOf(early.c.input, early.c.time), numerals)}</b>, but the <Nm mode="iast">pañcāṅga</Nm> day is still{' '}
                  <b>
                    <Nm>{varaLabel(early.b.vara, mode)}</Nm>
                  </b>
                  {mode !== 'en' && ` (${weekdayEnglish(early.b.vara)})`}. Both are recorded.
                </Callout>
              )}
            </Row>

            <Row label="Place" labelId="bf-place-label" htmlFor="bf-place-input" hints={['name, or paste coordinates']} hintId="bf-place-hint">
              <div
                onFocus={() => setPlaceFocused(true)}
                onBlur={() => {
                  setPlaceFocused(false)
                  touch('placeName')
                }}
              >
                <PlaceCombobox
                  id="bf-place"
                  text={placeText}
                  onText={(t) => {
                    setPlaceText(t)
                    setSettled(false)
                  }}
                  onPick={pickPlace}
                  onCoordinates={pasteCoordinates}
                  settled={settled}
                  invalid={!!placeErr}
                  describedBy={placeErr || placeEcho ? 'bf-place-echo' : 'bf-place-hint'}
                  onEnterIdle={() => document.getElementById('bf-tags')?.focus()}
                  onEscape={keepPicked}
                />
              </div>
              {(!(placeFocused && !settled && typed.length >= 2) || placeIssueShown || unpickedShown) && (
                <>
                  {placeEcho}
                  <div className="bf-more">
                    <button type="button" className="bf-btn link" aria-expanded={details} aria-controls="bf-details" onClick={() => setDetails((d) => !d)}>
                      {DETAILS_NAME}
                      <Icon name="chevd" size={12} className={details ? 'up' : undefined} />
                    </button>
                  </div>
                </>
              )}
              <div id="bf-details" className="bf-details" hidden={!details}>
                <div className="bf-sub">
                  <label htmlFor="bf-lat">Latitude</label>
                  <div className={`bf-input sm${errorOf('lat') ? ' invalid' : ''}`}>
                    <input id="bf-lat" type="text" className="num" value={f.lat} aria-describedby="bf-lat-echo" onChange={(e) => set('lat', e.target.value)} onBlur={() => touch('lat')} />
                  </div>
                  <span className={`sub-echo${errorOf('lat') ? ' error' : heldOf('lat') ? ' stale' : ''}`} id="bf-lat-echo">
                    {errorOf('lat') ?? (latR.kind === 'ok' ? n(angleText(latR.value.degrees, 'lat')) : '')}
                  </span>
                  <label htmlFor="bf-lon">Longitude</label>
                  <div className={`bf-input sm${errorOf('lon') ? ' invalid' : ''}`}>
                    <input id="bf-lon" type="text" className="num" value={f.lon} aria-describedby="bf-lon-echo" onChange={(e) => set('lon', e.target.value)} onBlur={() => touch('lon')} />
                  </div>
                  <span className={`sub-echo${errorOf('lon') ? ' error' : heldOf('lon') ? ' stale' : ''}`} id="bf-lon-echo">
                    {errorOf('lon') ?? (lonR.kind === 'ok' ? n(angleText(lonR.value.degrees, 'lon')) : '')}
                  </span>
                  <label htmlFor="bf-elev">Elevation</label>
                  <div className={`bf-input sm${errorOf('elevation') ? ' invalid' : ''}`}>
                    <input id="bf-elev" type="text" className="num" value={f.elevation} aria-describedby="bf-elev-echo" onChange={(e) => set('elevation', e.target.value)} onBlur={() => touch('elevation')} />
                  </div>
                  <span className={`sub-echo${errorOf('elevation') ? ' error' : heldOf('elevation') ? ' stale' : ''}`} id="bf-elev-echo">
                    {errorOf('elevation') ??
                      (elevR.kind === 'ok' ? `${n(elevationText(elevR.value))} above sea level` : f.picked?.elevation === null ? 'unknown for this place: sea level used' : 'not given: sea level used')}
                  </span>
                  <label htmlFor="bf-tz">Time zone</label>
                  <div className={`bf-input sm${errorOf('tz') ? ' invalid' : ''}`}>
                    <input id="bf-tz" type="text" value={f.tz} spellCheck={false} aria-describedby="bf-tz-echo" onChange={(e) => set('tz', e.target.value)} onBlur={() => touch('tz')} />
                  </div>
                  <span className={`sub-echo${errorOf('tz') ? ' error' : ''}`} id="bf-tz-echo">
                    {errorOf('tz') ?? (readsZoneClock(f.timeMode) ? 'IANA zone' : 'names the place’s zone')}
                  </span>
                  <span className="lab" id="bf-clock-label">
                    Clock
                  </span>
                  <div className="bf-seg clock">
                    <Segmented<TimeMode>
                      label="Clock the birth time was read in"
                      value={f.timeMode}
                      options={CLOCK_OPTIONS.map((o) => ({ value: o.value, label: <Txt>{o.label}</Txt>, title: o.title }))}
                      onChange={(v) => update((s) => ({ ...(v === 'ishtakala' && !s.timeKnown ? withUncertainty(s, null) : s), timeMode: v }))}
                    />
                  </div>
                  {f.timeMode === 'fixedOffset' && (
                    <>
                      <label htmlFor="bf-off">UTC offset</label>
                      <div className={`bf-input sm${errorOf('fixedOffset') ? ' invalid' : ''}`}>
                        <input
                          id="bf-off"
                          type="text"
                          className="num"
                          value={f.fixedOffset}
                          placeholder="+05:30"
                          aria-describedby="bf-off-echo"
                          onChange={(e) => set('fixedOffset', e.target.value)}
                          onBlur={() => touch('fixedOffset')}
                        />
                      </div>
                      <span className={`sub-echo${errorOf('fixedOffset') ? ' error' : heldOf('fixedOffset') ? ' stale' : ''}`} id="bf-off-echo">
                        {errorOf('fixedOffset') ?? (offR.kind === 'ok' ? n(offsetLabel(offR.value, true)) : 'east of UTC is +')}
                      </span>
                    </>
                  )}
                </div>
              </div>
              {placeNotes}
            </Row>

            <Row label="Tags" htmlFor="bf-tags">
              <div className={`bf-input tags${errorOf('tags') ? ' invalid' : ''}`}>
                {f.tags.map((t) => (
                  <button key={t} type="button" className="bf-tag" aria-label={`Remove tag ${t}`} title="Remove tag" onClick={() => set('tags', f.tags.filter((x) => x !== t))}>
                    <span className="tag-v">{t}</span>
                  </button>
                ))}
                <input
                  id="bf-tags"
                  type="text"
                  value={tagText}
                  placeholder="Add tag"
                  autoComplete="off"
                  aria-describedby={errorOf('tags') ? 'bf-tags-echo' : undefined}
                  onChange={(e) => {
                    const v = e.target.value
                    if (/[,;]/.test(v)) {
                      set('tags', addTags(f.tags, v))
                      setTagText('')
                    } else setTagText(v)
                  }}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return
                    if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
                      e.preventDefault()
                      if (tagText.trim()) {
                        set('tags', addTags(f.tags, tagText))
                        setTagText('')
                      } else document.getElementById('bf-notes')?.focus()
                    } else if (e.key === 'Backspace' && tagText === '' && f.tags.length > 0) {
                      e.preventDefault()
                      set('tags', f.tags.slice(0, -1))
                    }
                  }}
                  onBlur={() => {
                    if (tagText.trim()) {
                      set('tags', addTags(f.tags, tagText))
                      setTagText('')
                    }
                    touch('tags')
                  }}
                />
              </div>
              {errorOf('tags') && <Echo tone="error" id="bf-tags-echo">{errorOf('tags')}</Echo>}
            </Row>

            <Row label="Note" htmlFor="bf-notes" hints={['optional · private']}>
              <div className={`bf-input note${errorOf('notes') ? ' invalid' : ''}`}>
                <textarea
                  id="bf-notes"
                  value={f.notes}
                  placeholder="Context for this consultation — anchored to the chart"
                  aria-describedby={errorOf('notes') ? 'bf-notes-echo' : undefined}
                  onChange={(e) => set('notes', e.target.value)}
                  onBlur={() => touch('notes')}
                />
              </div>
              {errorOf('notes') && <Echo tone="error" id="bf-notes-echo">{errorOf('notes')}</Echo>}
            </Row>
          </div>

          <aside className="bf-side" aria-label="What the engine makes of the birth data" onScroll={flashScroll}>
            <ResolvedPanel input={shownInput} waiting={waiting} live={live} fresh={fresh} clockName={clockName} day={dayClocks} zoneCheck={zoneCheck} verb={verb} />
            <PreviewPanel input={shownInput} waiting={waiting} live={live} fresh={chartFresh} held={held} script={script} verb={verb} />
            <SensitivityPanel input={shownInput} waiting={waiting} live={live} stale={!chartFresh} onExpand={() => void create(true)} />
          </aside>
        </div>
        <footer className="bf-foot">
          {/* One live region for the note, so that Clear's `Form cleared` is announced with its Undo. */}
          <span className="note" role="status">
            {undoable ? (
              <>
                <Icon name="check" size={12} />
                <span className="txt">Form cleared</span>
                <button type="button" className="bf-btn link" onClick={undoClear} title="Put the cleared draft back (Command-Z)" aria-keyshortcuts="Meta+Z">
                  Undo
                  <Keys chord="mod+z" />
                </button>
              </>
            ) : (
              <>
                <Icon name="lock" size={12} />
                <span className="txt">Stored encrypted in your vault</span>
              </>
            )}
          </span>
          {footError && (
            <span className="foot-err" role="alert">
              <Icon name="warn" size={12} />
              {footError}
            </span>
          )}
          <span className="grow" />
          {(edit || !isBlankDraft(f) || placeText.trim() !== '') && (
            <button type="button" className="bf-btn ghost" disabled={busy} onClick={clear} title={edit ? 'Start a new chart instead; this one stays as it is' : 'Empty the form and drop the draft'}>
              Clear
            </button>
          )}
          <button type="button" className="bf-btn ghost" onClick={close} disabled={busy} aria-keyshortcuts="Escape">
            Cancel
            <Keys chord="escape" />
          </button>
          <button type="button" className="bf-btn primary" onClick={() => void create()} disabled={busy} aria-keyshortcuts="Meta+Enter">
            {busy ? `${BUSY_WORD[verb]}…` : createLabel}
            <Keys chord="mod+enter" />
          </button>
        </footer>

        {pending?.kind === 'choose' && (
          <ResolutionDialog
            res={pending.res}
            input={pending.input}
            saved={pending.saved}
            utc={(iso) => utcText(iso, display.format.clock, numerals)}
            onCancel={() => setPending(null)}
            onChoose={(offsetMinutes) => {
              setPending(null)
              void resolve({ ...pending.input, offsetChoice: { offsetMinutes } })
            }}
            onFixed={(offsetMinutes, lmt) => {
              setPending(null)
              void resolve(onClock(pending.input, offsetMinutes, lmt))
            }}
          />
        )}
        {pending?.kind === 'historical' && (
          <HistoricalDialog
            res={pending.res}
            onKeep={() => {
              const p = pending
              setPending(null)
              identity(p.input, p.res)
            }}
            onFixed={(offsetMinutes, lmt) => {
              setPending(null)
              void resolve(onClock(pending.input, offsetMinutes, lmt))
            }}
            onCancel={() => setPending(null)}
          />
        )}
        {pending?.kind === 'replace' && (
          <ReplaceDialog
            oldName={chartName}
            newName={pending.frozen.name}
            facets={pending.facets}
            onCancel={() => setPending(null)}
            onReplace={() => {
              const p = pending
              setPending(null)
              void make(p.input, p.frozen, editingId)
            }}
            onSaveNew={() => {
              const p = pending
              setPending(null)
              void make(p.input, p.frozen, null, true)
            }}
          />
        )}
        {pending?.kind === 'discard' && (
          <Dialog
            title={`Discard changes to ‘${chartName}’?`}
            className="bf-dialog"
            onClose={() => setPending(null)}
            footer={
              <>
                <button type="button" className="btn" onClick={() => setPending(null)} autoFocus>
                  Keep editing
                </button>
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => {
                    const go = pending.go
                    setPending(null)
                    go()
                  }}
                >
                  Discard
                </button>
              </>
            }
          >
            <p>The birth data you changed has not been saved.</p>
          </Dialog>
        )}
      </section>
    </div>
  )
  return createPortal(sheet, document.body)
}

// ---------------------------------------------------------------------------------------------------
// The side panel
// ---------------------------------------------------------------------------------------------------

/** The words the side waits for while the fields do not read (`time`, `date and place`), from the fields' errors. */
function waitingWords(errors: FieldErrors): string[] {
  const words = FIELD_ORDER.filter((k) => errors[k]).flatMap((k) => {
    const w = k === 'tz' && (errors.lat || errors.lon) ? 'place' : FIELD_WORD[k]
    return w ? [w] : []
  })
  return [...new Set(words)]
}

/** `time`, `date and place`, `date, time and place`. */
function listWords(words: readonly string[]): string {
  return words.length <= 1 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

/** What a side section says while the fields do not read: what it waits for. */
function waitingText(words: readonly string[], what: 'resolved' | 'preview' | 'sensitivity'): string {
  if (what === 'resolved' && words.join() === 'date,time,place') return 'Enter a date, time and place; they are resolved here as you type.'
  const lead = what === 'resolved' ? 'The birth data is resolved here' : what === 'preview' ? 'The chart appears here' : 'The birth time’s window is tested here'
  if (words.length === 0) return `${lead} once every field reads.`
  return `${lead} once the ${listWords(words)} ${words.length === 1 ? 'is' : 'are'} read.`
}

/**
 * A side section's empty, waiting or unknown state (DESIGN §5 Empty state): a sunken well with a faint ring, an icon and
 * one sentence, as tall as what it stands in for (the Resolved rows, the chart square, the strip), so nothing below it
 * moves when the reading arrives. An error has the same shape, its icon in --negative.
 */
function Well({ icon, size, error, children }: { icon: IconName; size: 'resolved' | 'chart' | 'square' | 'strip'; error?: boolean; children: ReactNode }): React.JSX.Element {
  return (
    <div className={`side-empty bf-well well-${size}${error ? ' error' : ''}`}>
      <Icon name={icon} size={14} />
      <p>{children}</p>
    </div>
  )
}

/** `earlier instant`, `new offset`: which reading of a wall time with two (or none) a candidate is. */
function candidateWord(res: TimeResolution, offsetMinutes: number, jdUt: number): string | null {
  if (res.gap) {
    if (offsetMinutes === res.gap.offsetBefore) return 'old offset, before the jump'
    if (offsetMinutes === res.gap.offsetAfter) return 'new offset, after the jump'
    return null
  }
  if (res.candidates.length < 2) return null
  const earliest = res.candidates.reduce((m, x) => (x.jdUt < m ? x.jdUt : m), jdUt)
  return jdUt === earliest ? 'earlier instant, before the change' : 'later instant, after the change'
}

function ResolvedPanel(props: {
  input: ChartInput | null
  waiting: readonly string[] | null
  live: Live | null
  fresh: boolean
  clockName: string | null
  /** An unknown birth time on a date the clocks change (SCOPE C164): both clocks, never the working moment's alone. */
  day: DayClocks | null
  zoneCheck: ZoneCheck | null
  verb: string
}): React.JSX.Element {
  const { display } = useApp()
  const info = useAppInfo()
  const { live, fresh, input, day } = props
  const numerals = display.format.numerals
  const utc = (iso: string): string => utcText(iso, display.format.clock, numerals)
  const n = (t: string): string => toNumerals(t, numerals)
  const res = live?.res ?? null
  // Where the zone rules come from: the resolution's own provenance, else the runtime's (the same ICU), until one exists.
  const rules = zoneRulesText(res?.zoneRules) ?? (info ? zoneRulesText({ source: 'runtime-icu', version: info.tzdataVersion }) : null)
  let body: React.JSX.Element
  if (!input) {
    body = (
      <Well icon="target" size="resolved">
        {waitingText(props.waiting ?? [], 'resolved')}
      </Well>
    )
  } else if (!live || (!res && !(fresh && live.resError))) {
    body = (
      <Well icon="hourglass" size="resolved">
        Resolving…
      </Well>
    )
  } else if (!res) {
    body = (
      <Well icon="warn" size="resolved" error>
        {live.resError}
      </Well>
    )
  } else {
    const off = res.offsetMinutes
    const unknown = input.timeKnown === false
    // With no birth time there is no instant to be ambiguous: the check says the time is unknown instead.
    const checks: ResolvedCheck[] = resolutionChecks(res, live.savedChoice).map((c) => (unknown && c.tone === 'ok' && c.text === 'unambiguous' ? { tone: 'info', text: 'time unknown' } : c))
    const zb = zoneCheckBadge(props.zoneCheck)
    if (zb) checks.push(zb)
    const shift = res.utcIso && !unknown ? utcDayShift(civilDateOf(input, res), res.utcIso) : 0
    // An iṣṭakāla's Date field holds the date of its sunrise, not the civil date the shift is measured from: the word
    // names its reference (`the day before the civil date, Sun 22 Jun`) on a line of its own.
    const ik = input.timeMode === 'ishtakala'
    const dayWord = dayShiftText(shift, ik ? shortDateText(civilDateOf(input, res), numerals) : undefined)
    const lmt = live.lmt
    const chosen = live.savedChoice && off !== null && res.jdUt !== null ? (candidateWord(res, off, res.jdUt)?.replace(/,.*$/, '') ?? null) : null
    body = (
      <>
        <dl className="resolved">
          <dt>Coordinates</dt>
          <dd>
            <span className="num">{n(latLonText(input.place.lat, input.place.lon))}</span>
            {/* An elevation not known (a blank field, a gazetteer place with none) is said so, never as a measured 0 m. */}
            <span className={input.place.elevation === null ? 't3' : 't3 num'}>{n(elevationLabel(input.place.elevation))}</span>
          </dd>
          <dt>Zone</dt>
          <dd>
            {input.timeMode === 'zone' || input.timeMode === 'ishtakala' ? (
              <>
                {input.place.tz}
                {/* A date the clocks change, the time unknown (SCOPE C164): the clock at its first and at its last
                    instant, in time order, under the Varies mark; a line that breaks starts with the arrow. The title
                    carries the engine's sentence, in the display's numerals as the banner sets it (display §4.4). */}
                {day ? (
                  day.texts && (
                    <span className="t3 num vy" title={citedNumerals(day.title, numerals)}>
                      <span className="nowrap">{n(day.texts.clocks[0])}</span>{' '}
                      <span className="nowrap">
                        <RangeArrow /> {n(day.texts.clocks[1])}
                      </span>
                      <SrText>{VARIES_SR}</SrText>
                    </span>
                  )
                ) : (
                  off !== null && <span className="t3 num">{[n(offsetLabel(off, true)), props.clockName && !props.clockName.startsWith('UTC') ? props.clockName : null].filter(Boolean).join(' · ')}</span>
                )}
              </>
            ) : input.timeMode === 'lmt' ? (
              <>
                Local mean time
                {off !== null && <span className="t3 num">{n(offsetLabel(off, true))}</span>}
              </>
            ) : (
              <>
                Fixed offset
                {off !== null && <span className="t3 num">{n(offsetLabel(off, true))}</span>}
              </>
            )}
          </dd>
          <dt>UTC instant</dt>
          <dd>
            {unknown ? (
              <span className="t3 lead">not fixed: the birth time is unknown</span>
            ) : res.utcIso && (live.savedChoice || (ik && dayWord)) ? (
              <>
                <span className="ln">
                  <span className="num">{utc(res.utcIso)}</span>
                  {dayWord && !ik && <span className="t3">{dayWord}</span>}
                </span>
                {ik && dayWord && <span className="t3 ln">{dayWord}</span>}
                {live.savedChoice && <span className="t3 ln">{chosen ? `saved choice: the ${chosen}` : 'saved choice'}</span>}
              </>
            ) : res.utcIso ? (
              <>
                <span className="num nowrap">{utc(res.utcIso)}</span>
                {dayWord && <span className="t3">{dayWord}</span>}
              </>
            ) : res.candidates.length > 0 ? (
              <>
                {res.candidates.map((c) => {
                  const w = candidateWord(res, c.offsetMinutes, c.jdUt)
                  return (
                    <span key={c.offsetMinutes} className="ln">
                      <span className="num">{utc(c.utcIso)}</span>
                      {w && <span className="t3">{w.replace(/,.*$/, '')}</span>}
                    </span>
                  )
                })}
                <span className="t3 ln">{`you choose on ${props.verb}`}</span>
              </>
            ) : (
              <span className="t3 lead">not resolved</span>
            )}
          </dd>
          {lmt !== null && off !== null && input.timeMode !== 'lmt' && (
            <>
              <dt>LMT</dt>
              {/* DESIGN §5: `+05:21:07 8 min 53 s behind IST · reference only`. The gap names the clock by its abbreviation,
                  or by its bare offset (the Zone row above already says UTC). The offset with its gap, and the note, are
                  two parts: the note says the mean time is shown for comparison and not used, so it is never dropped;
                  where the gap is long (`44 min 11 s behind CEST`) it starts the next line, without its dot. On a date
                  the clocks change, the time unknown (SCOPE C164), the gap against each clock in the Zone row's order
                  (`56 min 1 s behind EDT → 3 min 59 s ahead of EST`), or none where the engine read no end. */}
              {(() => {
                const at = n(offsetLabel(lmt))
                const gaps = day ? (day.texts?.gaps ?? null) : null
                const gap = day ? null : n(offsetGapText(lmt, off, props.clockName && !props.clockName.startsWith('UTC') ? props.clockName : offsetLabel(off)))
                return (
                  <dd>
                    <Parts
                      items={[
                        {
                          key: 'at',
                          prose: true,
                          node: (
                            <>
                              <span className="num">{at}</span>
                              {gaps ? (
                                <span className="t3 gap">
                                  <span className="nowrap">{n(gaps[0])}</span>{' '}
                                  <span className="nowrap">
                                    <RangeArrow /> {n(gaps[1])}
                                  </span>
                                </span>
                              ) : (
                                gap && <span className="t3 gap">{gap}</span>
                              )}
                            </>
                          ),
                        },
                        { key: 'ref', node: <span className="t3 ref">reference only</span> },
                      ]}
                    />
                  </dd>
                )
              })()}
            </>
          )}
        </dl>
        <div className="checks">
          {checks.map((c) => (
            <span key={c.text} className={c.tone} title={c.code ? res.warnings.find((w) => w.code === c.code)?.message : undefined}>
              <ToneIcon tone={c.tone} />
              {c.text}
            </span>
          ))}
        </div>
      </>
    )
  }
  return (
    <section className={`side-sec${input && live && !fresh ? ' stale' : ''}`} aria-labelledby="bf-res-h">
      <h4 id="bf-res-h">
        Resolved
        <span className="h-note">{rules ? `offline · ${rules}` : 'offline'}</span>
      </h4>
      {body}
    </section>
  )
}

/** The device pixel ratio, followed as the window moves between screens (as ChartView follows it). */
function useDpr(): number {
  const [dpr, setDpr] = useState(() => window.devicePixelRatio || 1)
  useEffect(() => {
    const mq = window.matchMedia(`(resolution: ${dpr}dppx)`)
    const on = (): void => setDpr(window.devicePixelRatio || 1)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [dpr])
  return dpr
}

/**
 * The preview chart's edge (ChartView `onFit`, the one rule every compact host reads: U2.md §6): DESIGN §5's XS 204
 * beside the values, or, for a chart that does not draw every body there at its class's own type (a "+n" chip, a
 * protected token without room, crowded type: at DPR 1 the e2e chart's East D1 folded Ma and Sa into a chip, QA W2A
 * item 3), the next rung of `PREVIEW_EDGES` where it does, the values under it. ChartView judges the chart at the edge
 * it is drawn at (`fitEdge` = `size`) and says so before paint, so a rung it is not whole at is never painted. A new
 * chart, display, device scale or font generation starts again at 204, so a chart whole there is always drawn there.
 */
function usePreviewEdge(chart: ChartResult | null, display: DisplaySettings, dpr: number, fonts: number): { edge: number; onFit: (fits: boolean) => void } {
  const [at, setAt] = useState<{ chart: ChartResult | null; display: DisplaySettings; dpr: number; fonts: number; rung: number } | null>(null)
  const rung = at !== null && at.chart === chart && at.display === display && at.dpr === dpr && at.fonts === fonts ? at.rung : 0
  const onFit = useCallback(
    (fits: boolean): void => {
      const to = nextPreviewRung(rung, fits)
      if (to !== rung) setAt({ chart, display, dpr, fonts, rung: to })
    },
    [chart, display, dpr, fonts, rung],
  )
  return { edge: PREVIEW_EDGES[rung]!, onFit }
}

/**
 * The titles of the Live preview's open values, in the words of the chart header's (shell/identity, whose
 * `LAGNA_VARIES_TITLE` the Lagna row takes as it is): the D9 Lagna changes with the birth time as the Lagna does; a
 * value of the birth date (the tithi; a sign or a nakṣatra the engine gives no range for) changes over the date, as the
 * header's `PADA_VARIES_TITLE` says of the pāda. Never `VARIES_TITLE`'s "this is the working chart's value": the
 * preview shows no value there.
 */
const D9_VARIES_TITLE = 'The birth time is unknown: the D9 Lagna changes with the birth time.'
const overDayTitle = (what: string): string => `The birth time is unknown: ${what} changes over the birth date.`

/**
 * A preview value the unknown birth time decides, written as the word that says so with the shared varies mark (ruling
 * W16: the third ink, the dotted rule and a title; birthform.css `.kv2 .vy`). The word is the reason, so nothing more is
 * spoken (a `, varies with birth time` after it would say it twice).
 */
function Varies({ title, children = 'varies' }: { title: string; children?: string }): React.JSX.Element {
  return (
    <span className="vy" title={title}>
      {children}
    </span>
  )
}

/** A Sun's, Moon's, nakṣatra's or tithi's value that changes over the birth date: `varies over the day`, marked. */
function OverDay({ title }: { title: string }): React.JSX.Element {
  return <Varies title={title}>varies over the day</Varies>
}

/** An empty value (ruling W15): `—` in the third ink, spoken "none" (left out of a copy, which reads what is seen). */
function Empty(): React.JSX.Element {
  return (
    <span className="t3">
      <span aria-hidden="true">—</span>
      <SrText>none</SrText>
    </span>
  )
}

function PreviewPanel(props: { input: ChartInput | null; waiting: readonly string[] | null; live: Live | null; fresh: boolean; held: boolean; script: 'en' | 'hi'; verb: string }): React.JSX.Element {
  const { display, mode } = useApp()
  const { live, fresh, script } = props
  const numerals = display.format.numerals
  const chart = live?.chart ?? null
  const dpr = useDpr()
  const fontsGen = useFontsReady()
  const fit = usePreviewEdge(chart, display, dpr, fontsGen)
  const wide = fit.edge !== PREVIEW_EDGES[0]
  const unknown = chart?.input.timeKnown === false
  const varies = (k: string): boolean => !!chart?.indeterminate?.includes(k)
  const stale = !!props.input && !!live && !fresh
  let body: React.JSX.Element
  if (!props.input) {
    body = (
      <Well icon={display.chartStyle} size="chart">
        {waitingText(props.waiting ?? [], 'preview')}
      </Well>
    )
  } else if (!chart) {
    const status = live?.res?.status
    const failed = !!live?.chartError && fresh
    const choose = !failed && !!live?.needsChoice && (status === 'ambiguous' || status === 'nonexistent')
    body = (
      <Well icon={failed ? 'warn' : choose ? 'clock' : 'hourglass'} size="chart" error={failed}>
        {failed
          ? `The chart cannot be computed: ${live?.chartError}`
          : choose && status === 'ambiguous'
            ? `This clock time occurred twice here: the chart shows once you choose which on ${props.verb}.`
            : choose
              ? `This clock time was skipped by the clocks here: the chart shows once you choose its offset on ${props.verb}.`
              : 'Computing…'}
      </Well>
    )
  } else {
    const d9 = chart.vargas.charts.D9?.positions.As
    const v = chart.dashas.vimshottari
    const md = v.periods[0]
    const open = previewOpen(chart)
    // Every value holds together (a sign and its degrees, a range's two ends and its arrow): a value too long for its
    // column wraps between its parts, never inside one, and nothing is cut off.
    const pos = (p: { sign: number; degInSign: number }, lagna = false): React.JSX.Element => (
      <span className="nowrap">
        <b className={lagna ? 'lg' : undefined}>{signAbbr(p.sign, script)}</b> <span className="num">{toNumerals(degMinSec(p.degInSign), numerals)}</span>
      </span>
    )
    // An unknown birth time: the chart is computed at a stand-in moment, so a graha's degree is not the birth's. Its
    // range over the day is shown instead (unknown-time §8: "Moon Ge 18°52′ → Cn 4°04′"), from `unknownTime.arcs`;
    // without them, only a sign the day does not change (`indeterminate`), else that it varies.
    const ut = unknown ? (chart.unknownTime ?? null) : null
    const graha = (P: 'Mo' | 'Su'): React.JSX.Element => {
      if (!unknown) return pos(chart.bodies[P])
      const arc = ut?.arcs[P]
      if (arc) {
        const [a, b] = arcEnds(arc)
        // The range is one line (the unknown-time well is narrower, so it fits): a line never starts with its arrow.
        return (
          <span className="nowrap">
            <b>{signAbbr(a.sign, script)}</b> <span className="num">{toNumerals(degMin(a.deg), numerals)}</span> <RangeArrow /> <b>{signAbbr(b.sign, script)}</b>{' '}
            <span className="num">{toNumerals(degMin(b.deg), numerals)}</span>
          </span>
        )
      }
      return varies(`bodies.${P}.sign`) ? <OverDay title={overDayTitle(`the ${P === 'Mo' ? 'Moon’s' : 'Sun’s'} sign`)} /> : <b>{signAbbr(chart.bodies[P].sign, script)}</b>
    }
    const moonNak = ((): React.JSX.Element => {
      if (!unknown) {
        return (
          <span className="nowrap">
            <Nm>{nakshatraName(chart.bodies.Mo.nakshatra.index, display)}</Nm> <span className="num">{toNumerals(String(chart.bodies.Mo.nakshatra.pada), numerals)}</span>
          </span>
        )
      }
      const naks = ut?.moonNakshatras.map((x) => x.value) ?? null
      if (!naks || naks.length === 0) return varies('bodies.Mo.nakshatra') ? <OverDay title={overDayTitle('the Moon’s nakṣatra')} /> : <Nm>{nakshatraName(chart.bodies.Mo.nakshatra.index, display)}</Nm>
      return (
        <>
          {/* A line that breaks starts with the arrow that leads to the next one, never ends with it. */}
          {naks.map((k, i) => (
            <span key={i}>
              {i > 0 && ' '}
              <span className="nowrap">
                {i > 0 && (
                  <>
                    <RangeArrow />{' '}
                  </>
                )}
                <Nm>{nakshatraName(k, display)}</Nm>
              </span>
            </span>
          ))}
        </>
      )
    })()
    // What an unknown birth time opens is said in every surface's words and mark (ruling W16; `previewOpen` reads the
    // engine's keys): `Lagna varies` and `D9 varies` with the shared varies mark (`.vy`: the third ink, a dotted rule and
    // a title, as the chart header's, Home's and the palette's `Lagna varies`), the Daśā as the time bar and Home say it,
    // `depends on the birth time` (plain: the words are the reason, as there). A value the engine holds all day is its
    // sign alone, never the working moment's degree. It wrote `unknown` in plain grey for all three (final2.log:109).
    const lagnaDd = open.lagna === 'known' ? pos(chart.lagna, true) : open.lagna === 'varies' ? <Varies title={LAGNA_VARIES_TITLE} /> : <b className="lg">{signAbbr(chart.lagna.sign, script)}</b>
    const d9Dd = !d9 ? (
      <Empty />
    ) : open.d9 === 'varies' ? (
      <Varies title={D9_VARIES_TITLE} />
    ) : (
      <span className="nowrap">
        <b>{signAbbr(d9.sign, script)}</b> {open.d9 === 'known' && d9.vargaDeg !== undefined && <span className="num">{toNumerals(degMin(d9.vargaDeg), numerals)}</span>}
      </span>
    )
    /** The values, one entry a key and its value; the Moon's nakṣatra is a second line of the Moon's (no key of its own). */
    const rows: readonly { k: string; dt: ReactNode; dd: ReactNode }[] = [
      { k: 'lagna', dt: 'Lagna', dd: lagnaDd },
      { k: 'd9', dt: 'D9', dd: d9Dd },
      { k: 'moon', dt: 'Moon', dd: graha('Mo') },
      { k: 'nak', dt: null, dd: moonNak },
      { k: 'sun', dt: 'Sun', dd: graha('Su') },
      { k: 'tithi', dt: 'Tithi', dd: open.tithi === 'varies' ? <OverDay title={overDayTitle('the tithi')} /> : <Nm>{tithiLabel(chart.panchanga.tithi.index + 1, mode)}</Nm> },
      {
        k: 'dasha',
        dt: <Nm mode="iast">Daśā</Nm>,
        dd:
          open.dasha === 'depends' ? (
            <span className="t3">depends on the birth time</span>
          ) : md ? (
            // One unbroken line (the 129 px column holds the longest, `Ve 19y 11m 29d left`): a balance never parts
            // from its lord, and `left` never drops to a line of its own.
            <span className="nowrap">
              {pointAbbr(md.key as PlanetId, display)} <span className="num t3">{formatDashaDuration(v.balanceYears, v.yearDays, { numerals })}</span>{' '}
              <span className="t3">left</span>
            </span>
          ) : (
            <Empty />
          ),
      },
    ]
    const kv = (list: readonly { k: string; dt: ReactNode; dd: ReactNode }[]): React.JSX.Element => (
      <dl className="kv2">
        {list.map((r) => (
          <Fragment key={r.k}>
            {r.dt === null ? <dt aria-hidden="true" /> : <dt>{r.dt}</dt>}
            <dd>{r.dd}</dd>
          </Fragment>
        ))}
      </dl>
    )
    body = (
      <div className={unknown ? 'prev unknown' : wide ? 'prev wide' : 'prev'} style={wide && !unknown ? { ['--prev-edge' as string]: `${fit.edge + 2}px` } : undefined}>
        <div className="pic" aria-hidden="true" inert>
          {unknown ? (
            <Well icon="clock" size="square">
              {/* Bound into two phrases, so the narrow well breaks once, at the colon. */}
              {'Birth\u00a0time\u00a0unknown: no\u00a0Lagna\u00a0or\u00a0houses.'}
            </Well>
          ) : (
            <ChartView key={fit.edge} chart={chart} varga="D1" chartId="intake-preview" title="Preview, D1 Rāśi" compact size={fit.edge} fitEdge={fit.edge} onFit={fit.onFit} />
          )}
        </div>
        {wide ? (
          // Under a grown chart the values take two columns (the Lagna, D9 and Moon; the Sun, tithi and daśā), four lines
          // instead of seven, so the side column grows by the chart's extra edge and little more (QA: at 1440 × 900 the
          // strip's window row sat under the footer's fade). Each column keeps the 40 px keys and the 129 px the longest
          // daśā balance needs.
          <div className="kv-cols">
            {kv(rows.slice(0, 4))}
            {kv(rows.slice(4))}
          </div>
        ) : (
          kv(rows)
        )}
      </div>
    )
  }
  return (
    <section className={`side-sec${stale ? ' stale' : ''}`} aria-labelledby="bf-prev-h">
      <h4 id="bf-prev-h">
        Live preview
        <span className="h-note">{stale && !props.held ? 'updating…' : 'updates as you type'}</span>
      </h4>
      {body}
    </section>
  )
}

/**
 * Why Expand waits while the Sensitivity section is stale (SCOPE C134; U3 §1 The opening tab): the sheet changed since
 * the strip last drew, or a field typed in does not read yet. Expand acts only on the strip of the data as entered, so
 * the opening tab draws that preview's meta and banner and nothing moves when the chart lands.
 */
const EXPAND_WAIT = 'Expand waits for the sensitivity of the birth data as entered'

/** `onExpand`: the strip's Expand, which submits the sheet and opens the chart's Sandhi state (IN-sandhi §2). */
function SensitivityPanel({ input, waiting, live, stale, onExpand }: { input: ChartInput | null; waiting: readonly string[] | null; live: Live | null; stale: boolean; onExpand: () => void }): React.JSX.Element | null {
  const { display, mode, announce } = useApp()
  const script = display.labels.script === 'hi' ? 'hi' : 'en'
  const numerals = display.format.numerals
  const chart = live?.chart ?? null
  // The section keeps its place while the side waits or computes, as the two above do, so nothing below it moves.
  const empty = (icon: IconName, text: string, dim = false): React.JSX.Element => (
    <section className={`side-sec${dim ? ' stale' : ''}`} aria-labelledby="bf-sens-h">
      <h4 id="bf-sens-h">Sensitivity</h4>
      <Well icon={icon} size="strip">
        {text}
      </Well>
    </section>
  )
  if (!input) return empty('timeline', waitingText(waiting ?? [], 'sensitivity'))
  if (!chart) {
    if (input.timeKnown === false) return empty('clock', 'The birth time is unknown, so there is no window to test.')
    return live?.chartError || live?.needsChoice ? empty('timeline', 'The birth time’s window is tested once the chart is computed.', stale) : empty('hourglass', 'Computing…', stale)
  }
  if (chart.input.timeKnown === false) return empty('clock', 'The birth time is unknown, so there is no window to test.', stale)
  const s = chart.sensitivity ?? null
  // The engine gave no stability windows: nothing is shown for them (absent data stays absent).
  if (!s) return null
  const clock = { clock: display.format.clock, numerals }
  // A nakṣatra and its pada never part at a line end (`(Jyeṣṭhā` / `3) hold.`).
  const pada = (i: number): string => padaText(nakshatraName(Math.floor(i / 4), display), (i % 4) + 1, numerals)
  const offset = (m: number): string => toNumerals(offsetLabel(m, true), numerals)
  const birthOffsetMinutes = chart.time.offsetMinutes
  const runs = sensitivitySentence(s, { sign: (v) => signName(v, mode), pada, nakshatra: (i) => nakshatraName(i, display), clock, offset, birthOffsetMinutes })
  const caution = sensitivityCaution(s, chart.warnings, numerals)
  const note = s.uncertaintySec === 0 ? 'exact time' : `${uncertaintyText(s.uncertaintySec, numerals)} window${s.uncertaintySource === 'settings' ? ' · from Settings' : ''}`
  return (
    <section className={`side-sec sens-sec${stale ? ' stale' : ''}`} aria-labelledby="bf-sens-h">
      <h4 id="bf-sens-h">
        Sensitivity
        <span className="h-note">{note}</span>
      </h4>
      {s.uncertaintySec > 0 && <SensitivityStrip s={s} names={{ sign: (v) => signAbbr(v, script), pada, clock, offset, birthOffsetMinutes }} onExpand={stale ? () => announce(EXPAND_WAIT) : onExpand} expandWait={stale ? EXPAND_WAIT : null} />}
      <p className="sens-say">
        <Say runs={runs} />
      </p>
      {caution && (
        <Callout icon="warn">
          {/* Each boundary as the chart's banner says it: "the D9 Lagna changes 4 min 28 s after the recorded time". */}
          <Say runs={cautionRuns(caution)} />
        </Callout>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------------------------------
// Dialogs over the sheet
// ---------------------------------------------------------------------------------------------------

/**
 * astro-core §4.3: a wall time with two readings (or none) is never resolved silently. The saved choice of an edited
 * chart, when it is still a candidate, is labelled and has the focus; otherwise the dialog itself has it, so Return
 * picks nothing by accident (plan E3 item 3). The clock change is said as the clock's whose it was: a territory's legal
 * clock where the engine read the wall time on it (owner ruling 3, `territoryClockChange`: `In Alsace-Moselle (German
 * time) the clock jumped forward`, each reading with its clock: `UTC+02:00 CEST`), else the zone's (`In America/New_York …`).
 */
function ResolutionDialog(props: {
  res: TimeResolution
  input: ChartInput
  saved: number
  /** A UTC instant as the sheet writes it: `2021-11-07 05:30:00 UTC`. */
  utc: (iso: string) => string
  onChoose: (offsetMinutes: number) => void
  onFixed: (offsetMinutes: number, lmt: boolean) => void
  onCancel: () => void
}): React.JSX.Element {
  const { res, input, saved } = props
  const { display } = useApp()
  const numerals = display.format.numerals
  const savedRef = useRef<HTMLButtonElement>(null)
  const reading = (iso: string): string => readingText(iso, display.format.clock, numerals)
  const wall = `${formatDate(input.dateTime, 'iso', numerals)} ${formatClock(input.dateTime, { clock: display.format.clock, showSeconds: true, numerals })}`
  const ambiguous = res.status === 'ambiguous'
  // Whose clock changed: a territory's legal clock where the engine read the wall time on it (owner ruling 3; Strasbourg
  // 1916: German summer time began, Europe/Paris did not change), else the zone's.
  const territory = territoryClockChange(res)
  const where = territory ? (
    <>
      <strong>{territory.name}</strong>
      {territory.time && ` (${territory.time})`}
    </>
  ) : (
    <strong>{res.zone ?? input.place.tz}</strong>
  )
  return (
    <Dialog title={ambiguous ? 'This local time occurred twice' : 'This local time did not exist'} onClose={props.onCancel} initialFocus={saved >= 0 ? savedRef : 'container'} className="bf-dialog">
      <p>
        {ambiguous ? (
          <>
            In {where} the clock was set back, so <strong className="num">{wall}</strong> happened twice. Choose which one was the birth time.
          </>
        ) : (
          <>
            In {where} the clock jumped forward
            {res.gap ? (
              <>
                {' '}
                from <span className="nowrap num">{reading(res.gap.wallBefore)}</span> to <span className="nowrap num">{reading(res.gap.wallAfter)}</span>
              </>
            ) : null}
            , so <strong className="num">{wall}</strong> was never shown on a clock. Choose the offset the recorded time was read in.
          </>
        )}
      </p>
      <p className="muted small">The application never picks for you.</p>
      <ul className="choice-list">
        {res.candidates.map((c, i) => {
          const note = [candidateWord(res, c.offsetMinutes, c.jdUt), i === saved ? 'saved choice' : null].filter(Boolean).join(' · ')
          // A territory's reading names its clock as the Zone row does (`UTC+02:00 CEST`), its full name on hover.
          const clock = territory?.clocks[i] ?? null
          return (
            <li key={c.offsetMinutes}>
              {/* The saved choice is marked as chosen (accent ring and wash) whatever opened the dialog, so it is plain which
                  option Return takes; `aria-current` says it to a screen reader with its "saved choice" note. */}
              <button
                type="button"
                className={i === saved ? 'btn choice on' : 'btn choice'}
                aria-current={i === saved ? 'true' : undefined}
                ref={i === saved ? savedRef : undefined}
                onClick={() => props.onChoose(c.offsetMinutes)}
                title={clock ? `${clock.abbr}: ${clock.name}` : undefined}
              >
                <strong className="num">
                  {toNumerals(offsetLabel(c.offsetMinutes, true), numerals)}
                  {clock && ` ${clock.abbr}`}
                </strong>
                <span className="muted small num"> = {props.utc(c.utcIso)}</span>
                {note && <span className="small"> ({note})</span>}
              </button>
            </li>
          )
        })}
      </ul>
      {res.historicalAlternatives.length > 0 && <HistoricalChoices list={res.historicalAlternatives} onFixed={props.onFixed} />}
    </Dialog>
  )
}

export function HistoricalChoices({ list, onFixed }: { list: readonly HistoricalOffsetAlternative[]; onFixed: (m: number, lmt: boolean) => void }): React.JSX.Element {
  const { display } = useApp()
  return (
    <div>
      <h3 className="h-small">Indian historical time</h3>
      <ul className="choice-list">
        {list.map((a) => (
          <li key={a.label}>
            <button type="button" className="btn choice" title={HIST_TITLE[a.label]} aria-description={HIST_TITLE[a.label]} onClick={() => onFixed(a.offsetMinutes, a.label === 'LMT')}>
              <strong>{HIST_LABEL[a.label]}</strong> <span className="num">{toNumerals(offsetLabel(a.offsetMinutes, true), display.format.numerals)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function HistoricalDialog(props: { res: TimeResolution; onKeep: () => void; onFixed: (m: number, lmt: boolean) => void; onCancel: () => void }): React.JSX.Element {
  const { res } = props
  const { display } = useApp()
  const off = res.offsetMinutes
  const offText = off !== null ? toNumerals(offsetLabel(off, true), display.format.numerals) : null
  return (
    <Dialog
      title="Which clock was the birth time read from?"
      className="bf-dialog"
      onClose={props.onCancel}
      footer={
        <button type="button" className="btn primary" onClick={props.onKeep} autoFocus>
          Keep {offText ?? 'the zone offset'} ({res.zone})
        </button>
      }
    >
      <p>
        Before 1956 several civil times were in use in the Indian subcontinent. The time-zone rules give <strong className="num">{offText ?? 'no offset'}</strong> for
        this date; the recorded time may have been read from another clock.
      </p>
      {res.warnings
        .filter((w) => w.code === 'TIME_INDIA_HISTORICAL')
        .map((w, i) => (
          <p key={i} className="muted small">
            {w.message}
          </p>
        ))}
      <HistoricalChoices list={res.historicalAlternatives} onFixed={props.onFixed} />
    </Dialog>
  )
}

/**
 * plan-fixes E3 item 1: an edit that changes who or when the chart is asks before it replaces the saved chart. The
 * default is the one that loses nothing (D15: "Nothing is ever lost"; the Finder's Keep Both): Save as new chart is the
 * filled button, last in the row, and has the focus, so Return and the filled button are one and the same; Update,
 * which replaces the saved chart, is a plain button and is never taken by Return.
 */
function ReplaceDialog(props: { oldName: string; newName: string; facets: readonly IdentityFacet[]; onReplace: () => void; onSaveNew: () => void; onCancel: () => void }): React.JSX.Element {
  const saveNew = useRef<HTMLButtonElement>(null)
  return (
    <Dialog
      title={`Update ‘${props.oldName}’ or save a new chart?`}
      className="bf-dialog"
      onClose={props.onCancel}
      initialFocus={saveNew}
      footer={
        <>
          <button type="button" className="btn" onClick={props.onCancel}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={props.onReplace}>
            Update ‘{props.oldName}’
          </button>
          <button type="button" className="btn primary" ref={saveNew} onClick={props.onSaveNew}>
            Save as new chart
          </button>
        </>
      }
    >
      <p>
        {identityChangeText(props.facets)} Updating replaces the saved chart; saving a new chart keeps ‘{props.oldName}’ as it is and adds ‘{props.newName}’.
      </p>
    </Dialog>
  )
}

