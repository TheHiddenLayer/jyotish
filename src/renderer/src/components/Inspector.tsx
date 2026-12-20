/**
 * Inspector (DESIGN §5 Inspector 320; plan-redesign §3.11): the focus header `Focus Graha | Bhāva | Rāśi | Period ·
 * Clear esc` and a body for the focus object, every number from the engine (D24: formatting and lookups only).
 *
 * - Graha: hero (the Moon porthole for the Moon, a combustion dial for a graha the Sun can combust; the IAST name in
 *   the UI face, as the prototype's `.sa`), kv (Bhāva with the calita (bhāva chalit) house where it differs, Nakṣatra, Dignity,
 *   Kāraka, Motion, Latitude, From Sun, Yuddha, Avasthā led by `display.avastha.kind`, D9, D60 Ṣaṣṭyaṃśa), Related
 *   chips (Bhāva, full-dṛṣṭi signs, Star lord, Dispositor, Owns, MD span) and "Why <nakṣatra> <pāda>?" (tropical −
 *   ayanāṃśa = sidereal; the nakṣatra and pāda with a pāda ruler; for the Moon, the Viṃśottarī seed; `≈` wherever the
 *   figures as shown do not close exactly, drawn as strokes since the bundled Inter has no ≈ glyph).
 * - Bhāva: numeral hero, kv (Lord, Occupants, Full dṛṣṭi, Partial, Sarvāṣṭaka, Span, Calita) and Related.
 * - Rāśi: the sign, its bhāva and the chart it was chosen in (named once, under the name), lord and occupants.
 * - Period: U4's period inspector (components/DashaInspector `PeriodInspector`, DESIGN §5 Inspector · Period: the path
 *   with NOW, the level line, Starts / Ends with the time and the countdown, Duration with % elapsed, Remaining and its
 *   bar, the Derivation with its sources, Between the lords, Next changes, Lords in the natal chart), in whatever view
 *   the period was focused from (the Daśā tree, the time bar's arrows); its sheet is views/dashas.css (`view-dashas`).
 * - One list grammar (PanchangaBlock `Units` / `Facts` / `Aside`, U3.md §3): every fact an unbroken unit with its `·`
 *   glued after it, asides in text-3, each after its own word space so a copy keeps the words apart; the one empty
 *   value is `—` (`None`), said "none". The hero's English is left out where it only repeats the IAST without its marks
 *   (`Rāhu`, `Ketu`).
 * - Nothing focused: how to focus something in the view that shows (planetFacts `noFocusHint`, by the active tab's
 *   section: the Daśā view's tree and keys, never Overview's charts; the time bar's arrows only while they step, the
 *   bar's own `barDashaState` test, never with the birth time unknown; while the Daśā view shows its unknown-time
 *   chooser, which draws no tree, lanes or keys, the chooser's own hint, model/dashaCandidates `useDashaViewHint`),
 *   the birth facts and the birth pañcāṅga. It never points at a control that is disabled or absent (W9).
 * - A nakṣatra is named in the display's name style with that style's script tag (planetFacts `nakshatraMode`) wherever
 *   the inspector writes one: the kv row, "Why <nakṣatra> <pāda>?", the Viṃśottarī seed and the birth facts. The
 *   quarter is `pāda`, as the Pañcāṅga writes it (the ārūḍha pada is another word), and where the derivation states it
 *   as a value (the result, the ruler's labels) it is the Pañcāṅga's word in the label mode's script (panchangaDay
 *   `connectivesOf`: `पाद` in Devanagari); the question lines are IAST prose in every mode, as the kv keys.
 *
 * Below 1280 CSS px it is a drawer: a non-modal dialog named "Inspector" (the shell makes the content it covers inert),
 * with a Close button that takes focus when the drawer was opened to be read (`autoFocus`); Esc inside it closes it.
 * The body's own sheet is scoped by a `view-overview` wrapper (styles/views/overview.css). Section headings are h2
 * (the chart name is the page's h1); abbreviations in Devanagari are tagged `lang="sa-Deva"`; every figure follows
 * `display.format.numerals`, and every angle the display's angle rule (`angleFmt`), as the Grahas table's do.
 */
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { houseFrom } from '@shared/astro/houseFrom'
import { NAKSHATRA_NAMES, POINT_NAMES, SIGN_NAMES } from '@shared/constants'
import { formatDashaDuration, formatPercent, toNumerals, type Numerals } from '@shared/format'
import type { ChartResult, DashaPeriod, GrahaArc, PlanetId, PointId, SevenPlanetId, TaraName, TransitSeries, VargaKey, YogaFlag } from '@shared/types'
import { ayanamsaName, moonPhaseText } from '../model/format'
import { CANDRA_NAME, markerText, VARGA_IAST } from '../model/labels'
import { deeptadiUnverifiedReason } from '../model/jaiminiView'
import type { Selection } from '../model/interaction'
import { dignityLabel, karakaLabel, langOf, nakshatraName, pointAbbr, pointEnglish, sanskritMode, signAbbr, signName, type LabelMode } from '../model/names'
import { connectivesOf } from '../model/panchangaDay'
import { measureText, useFontsReady } from '../measure'
import { CONFLICT_TEXT, derivation, instanceLabel, recordNotes } from '../model/yogas'
import { referenceName, ruleCopy, UNDETERMINED_TITLE } from '../model/compare'
import { UNDETERMINED, UNDETERMINED_TITLE as UNDETERMINED_VALUE_TITLE } from '../model/vargaView'
import { chartZone, displayZone } from '../model/time'
import { seedLordName, useDashaSeed, useDashaViewHint, type DashaCandidateRow } from '../model/dashaCandidates'
import { grahaName, namesOnly } from '../model/nameForms'
import { dayOffsetText, fromRecordedTimeText, spanText, uncertaintyText, wallClockText, wallDayOffset } from '../model/intakeView'
import { barDashaState } from '../shell/timeline'
import { useWorkspace } from '../shell/workspace'
import { useApp } from '../state'
import { inspectorSections, type InspectorSectionProps } from '../instruments/kit/inspector'
import { subscribe as subscribeBus, useInstrumentView } from '../instruments/kit/bus'
import { useCollapsed } from '../instruments/ui/InstrumentCard'
import { YOGA_ID, YOGA_SURFACE } from '../instruments/yoga/model'
import { useEngineRequests, type EngineRequest } from '../instruments/kit/cache'
import { pendingText } from '../instruments/kit/pending'
import { wrap180 } from '../instruments/kit/frames'
import { absRange, type DegRange } from '../instruments/kit/series'
import { dayEnds, dayRange, elongPatches, isDialled } from '../instruments/suryantara/model'
import { seriesRequest } from '../instruments/suryantara/requests'
import { dashaDate, dashaWall, dashaZone } from './Dasha'
import { PeriodInspector } from './DashaInspector'
import { Icon } from './Icon'
import { GrahaShort } from './NameForms'
import { moonDiscRadius, moonLitPath } from './moonPath'
import { Aside, BirthTime, birthDayOf, Dd, Facts, PanchangaBlock, Part, Units, workingMomentJd } from './PanchangaBlock'
import { SignCell } from './PlanetTable'
import {
  angleFmt,
  angleSpoken,
  angleText,
  arcShown,
  ASPECT_MAY_TITLE,
  aspectsMayText,
  aspectsOnVary,
  avasthaFacts,
  avasthaVaryKey,
  avasthaWord,
  avPointsWord,
  bhavaOf,
  bhavaSystemLabel,
  cellVaries,
  cellVaryKeys,
  chalitSystemLabel,
  chartIdVarga,
  equationHolds,
  factVaries,
  flagYogas,
  yogasUndetermined,
  fractionHolds,
  functionalChips,
  functionalRoles,
  gradeText,
  grahaRelated,
  houseFacts,
  houseFocusKind,
  isNode,
  KUJA_STATE_WORDS,
  kujaRows,
  kujaVaries,
  LATITUDE_SIDE_WORDS,
  latitudeShown,
  latitudeVaries,
  linkedCell,
  linkedD1Cell,
  mahadashaOf,
  motionText,
  NAK_SPAN,
  nakshatraMode,
  noFocusHint,
  OCCUPANT_MAY_TITLE,
  occupantsMayCome,
  orbVaryKey,
  ownedHouses,
  ownedSigns,
  padaBoundaryText,
  pointPos,
  PUSHKARA_MAY_TITLE,
  pushkaraKeyed,
  pushkaraVaries,
  roleWord,
  SAV_POINTS_TITLE,
  seedEquationHolds,
  shashtiamsaName,
  shownDignity,
  shownElapsed,
  shownSign,
  shortName,
  showsRetro,
  signAbBeforeName,
  signLord,
  stripFacts,
  stripHead,
  stripStatus,
  stateTagVaries,
  stateTagVaryKeys,
  stationWord,
  VARIES_SR,
  VARIES_TITLE,
  VERDICT_WORDS,
  yogaFlagsTitle,
  yogaPerInstance,
  type AngleFmt,
  type AngleKind,
  type AvasthaFact,
  type HintRun,
  vargaLagna,
  vargaOccupants,
  vimshottariSeed,
  yuddhaOf,
  yuddhaOther,
} from './planetFacts'
import { Badge, Keys, Nm, None, Spoken, SrText, Txt } from './ui'

export type FocusKind = 'Graha' | 'Bhāva' | 'Rāśi' | 'Period'

/**
 * The focus header's kind: a house names `Bhāva` only where the body shows the D1 bhāva, and `Rāśi` where it shows the
 * sign (a house in a varga or in the Candra lagna chart; `houseFocusKind`, the body's own test).
 */
export function focusKind(selection: Selection, period: DashaPeriod | null, chart: ChartResult): FocusKind | null {
  if (period) return 'Period'
  if (!selection) return null
  if (selection.kind === 'graha') return 'Graha'
  if (selection.kind === 'house') return houseFocusKind(chart, selection.h, selection.lagnaSign, selection.chartId).kind === 'bhava' ? 'Bhāva' : 'Rāśi'
  return 'Rāśi'
}

/**
 * Call before the focus object is cleared: when focus is inside the inspector (its Clear button, or a control in the
 * body that is about to unmount), it moves to the inspector's header row (`Focus None` once cleared), which stays, so
 * focus never drops to the page body (WCAG 2.4.3).
 */
export function keepInspectorFocus(): void {
  const ins = document.querySelector('.inspector')
  if (ins?.contains(document.activeElement)) ins.querySelector<HTMLElement>('.ins-h')?.focus({ preventScroll: true })
}

export function Inspector(props: {
  chart: ChartResult
  selection: Selection
  period: DashaPeriod | null
  onClear: () => void
  drawer?: boolean
  onClose?: () => void
  /** Drawer only: move focus to its Close button when it opens. */
  autoFocus?: boolean
}): React.JSX.Element {
  const { chart, selection, period, onClear, onClose } = props
  const kind = focusKind(selection, period, chart)
  // The view that shows (the shell renders the inspector for the active tab, whose chart this is): the empty state
  // says how to focus something there.
  const tab = useWorkspace().activeTab
  const section = tab?.section ?? 'overview'
  // Over the Daśā view's unknown-time chooser (no tree, lanes, Now or keys drawn) the empty state is the chooser's own
  // (`Pick a seed to draw its periods…`); null once a seed's tree is drawn. A hook, so it is called whatever the section.
  const dashaHint = useDashaViewHint(chart, tab?.sub.dashas)
  // The Yogas view's column 2 (IN-yoga §1): the Yoga Figures card when its segment is on the figure and the card is
  // expanded, so the hint names the figure's chart, not a Grahas row that is not on the screen (W9). Both are hooks, so
  // they are called whatever the section, and the hint follows a collapse or expand at once: `useCollapsed` subscribes
  // to the kit's collapse store (one value for every tab, a state storage refused included).
  const yogaSeg = useInstrumentView(tab?.id ?? null, YOGA_ID).segment
  const yogaFigCollapsed = useCollapsed(YOGA_SURFACE, YOGA_ID)
  const yogaFigure = section === 'yogas' && yogaSeg === 'figure' && !yogaFigCollapsed
  // the instruments' sections for this tab, below the focus body (in its sheet, so the body's last rule parts them);
  // null where none applies, so a period's inspector is never followed by an empty sheet. Which apply is read again on
  // every change of the instruments' bus, as a section's `applies` may read it (the Sandhi state's `open.sandhi`): the
  // snapshot is their ids, so a bus change that adds or drops none (a scrub of the instant) re-renders nothing here.
  const secProps = tab ? { chart, tabId: tab.id, section, selection, period } : null
  const appliesNow = (): string => (secProps ? inspectorSections(secProps).map((s) => s.id).join(' ') : '')
  const secIds = useSyncExternalStore(subscribeBus, appliesNow, appliesNow)
  const sections = secProps && secIds !== '' ? <InstrumentSections {...secProps} /> : null
  const closeRef = useRef<HTMLButtonElement>(null)
  const focusOnOpen = !!props.drawer && !!props.autoFocus
  useEffect(() => {
    if (focusOnOpen) closeRef.current?.focus()
  }, [focusOnOpen])
  return (
    <aside
      className={`inspector${props.drawer ? ' drawer' : ''}`}
      aria-label="Inspector"
      role={props.drawer ? 'dialog' : undefined}
      onKeyDown={
        props.drawer && onClose
          ? (e) => {
              if (e.key !== 'Escape') return
              // One Esc does one thing: close the drawer (the shell returns focus to its opener).
              e.preventDefault()
              e.stopPropagation()
              e.nativeEvent.stopImmediatePropagation()
              onClose()
            }
          : undefined
      }
    >
      <div className="ins-h" tabIndex={-1}>
        <span className="k">Focus</span>
        <span className="v">
          <Txt>{kind ?? 'None'}</Txt>
        </span>
        <span className="sp" />
        {kind && (
          <button type="button" className="ins-clear" onClick={onClear} aria-keyshortcuts="Escape" title="Clear the focus (esc)">
            Clear <Keys chord="escape" />
          </button>
        )}
        {props.drawer && onClose && (
          <button ref={closeRef} type="button" className="icon-btn" aria-label="Close the inspector" title="Close the inspector (esc)" onClick={onClose}>
            <Icon name="x" size={14} />
          </button>
        )}
      </div>
      <div className="ins-body">
        {period ? (
          <PeriodInspector chart={chart} p={period} />
        ) : (
          <div className="view-overview ins-view">
            {selection?.kind === 'graha' ? (
              <GrahaFocus key={selection.code} chart={chart} code={selection.code} tabId={tab?.id ?? null} />
            ) : selection?.kind === 'house' ? (
              <HouseFocus chart={chart} h={selection.h} lagnaSign={selection.lagnaSign} chartId={selection.chartId} />
            ) : selection?.kind === 'sign' ? (
              <RasiFocus chart={chart} sign={selection.s - 1} varga={chartIdVarga(chart, selection.chartId) ?? 'D1'} />
            ) : (
              <NoFocus chart={chart} hint={section === 'dashas' && dashaHint ? dashaHint : noFocusHint(section, barDashaState(chart).kind === 'known', yogaFigure)} />
            )}
            {sections}
          </div>
        )}
        {/* a period's inspector is its own sheet; the instrument sections that apply follow it in the focus's */}
        {period && sections && <div className="view-overview ins-view">{sections}</div>}
      </div>
    </aside>
  )
}

/**
 * The sections the instruments contribute (instruments/kit/inspector.ts; INSTRUMENTS-PORT §8, IK.md §11): below the
 * focus body, those that apply to the tab, its section, the focus and the period, in their `order`; each an `ins-sec`
 * headed by its title (an h2, its IAST words tagged), its body the instrument's own, reading engine output only (D24).
 * The Inspector sets them in the body's own sheet (`view-overview`: the list grammar's `kv`, the rule between sections),
 * after the focus's last section. Nothing is drawn where none applies.
 */
export function InstrumentSections(p: InspectorSectionProps): React.JSX.Element | null {
  const list = inspectorSections(p)
  if (!list.length) return null
  return (
    <>
      {list.map(({ id, title, Body }) => (
        <section key={id} className="ins-sec" data-sec={id}>
          <SecHead>
            <Txt>{title}</Txt>
          </SecHead>
          <Body {...p} />
        </section>
      ))}
    </>
  )
}

// ---------------------------------------------------------------------------------------------------
// Small parts
// ---------------------------------------------------------------------------------------------------

/**
 * A quantity an unknown birth time leaves open and the engine gives no day range of (R-K, R-U): the Lagna, its lord, a
 * special point's position, a graha's daily motion. `undetermined` in the shared Varies mark (W16), titled as every
 * open value is (model/vargaView: it changes within the birth day, so no value is shown; the Kāraka and Viṃśopaka
 * tables' title), never the working moment's figure. The word says it, so no ", varies with birth time" is added.
 */
function Undetermined(): React.JSX.Element {
  return (
    <span className="vy" title={UNDETERMINED_VALUE_TITLE}>
      {UNDETERMINED}
    </span>
  )
}

/**
 * A graha's distance from the Sun over the birth day of an unknown time (U3 §3.1 "One distance from the Sun"; IR-SKY
 * §3.9; SCOPE C162): `range` the day's e (signed, east positive, unwrapped: the dial's capsule) and |e| (the words),
 * values e takes (suryantara/model `dayRange`: e at the window's ends from the engine's positions there, a turn inside
 * the day unwidened; then kit/series `absRange`) on the SU2 elongation series of the window, asked with the key the
 * Sūryāntara Dial's prefetch asks when the chart opens (suryantara/requests `seriesRequest`), so it is usually landed;
 * `computing` while it is in flight (or before a tab asks it); `undetermined` under the kālāṃśa measure (no series
 * gives it), for a graha the series does not dial (the nodes) and where the series is refused or fails. Null on a
 * known time.
 */
type SunDay = { kind: 'range'; e: DegRange; abs: DegRange } | { kind: 'computing' } | { kind: 'undetermined' }

function useSunDay(chart: ChartResult, code: PointId, tabId: string | null): SunDay | null {
  const { api } = useApp()
  const w = chart.unknownTime?.window
  const cb = code === 'As' ? undefined : chart.dignity.combustion[code]
  // by the setting, as the dial reads it (suryantara/view `kalamshaOf`): under kālāṃśa the day's verdict is kālāṃśa's
  // wherever it is defined, so a working moment where it fell back to longitude (`cb.measure`) dials no longitude series
  const dialled = isDialled(code) && chart.settings.core.combustion.measure === 'longitude'
  const reqs = useMemo((): EngineRequest<TransitSeries>[] => (w && dialled && tabId !== null ? [seriesRequest(api, tabId, chart, { start: w.start, end: w.end }, 'From Sun')] : []), [api, tabId, chart, w, dialled])
  const joint = useEngineRequests<TransitSeries[]>(reqs)
  if (!w || !cb) return null
  if (!dialled || joint.status === 'failed') return { kind: 'undetermined' }
  if (reqs.length === 0 || joint.status === 'pending') return { kind: 'computing' }
  const el = elongPatches(joint.values[0]!, code as PlanetId)
  const e = el ? dayRange(el, w.start, w.end, dayEnds(chart.unknownTime!.arcs, code)) : null
  return e ? { kind: 'range', e, abs: absRange(e) } : { kind: 'undetermined' }
}

/** `2°10′–3°58′`: a day range of the distance from the Sun, low to high with an en dash (a span, as ArcRange writes one). */
function sunRangeText(r: DegRange, f: AngleFmt): string {
  return `${angleText(r.lo, f, { unit: 'dm' })}–${angleText(r.hi, f, { unit: 'dm' })}`
}
function SunRange({ r }: { r: DegRange }): React.JSX.Element {
  const { f } = useFig()
  return <span className="num nw">{sunRangeText(r, f)}</span>
}

/**
 * Whether the hero's From Sun line reads `from Sun` (U3 §3.1, one line): where the line drawn whole is wider than the
 * hero's text column, the room from the column's left edge to the hero's right. Both are the layout's own figures, read
 * before paint whenever the words, the fonts or the hero's size change: the line's width read unwrapped (its `.num`
 * range keeps its -0.005em spacing, which a text probe does not; Port-C green: a probe's 0.8 px over it shortened
 * Jupiter's line at 1440, where it fits), and while it is shortened, the whole width last drawn for the same words, or
 * else the short line's plus the measured difference of `the `.
 */
function useSunShort(heroRef: React.RefObject<HTMLDivElement | null>, lineRef: React.RefObject<HTMLDivElement | null>, words: string, fonts: number): boolean {
  const [short, setShort] = useState(false)
  const [size, setSize] = useState(0)
  const whole = useRef<{ words: string; w: number } | null>(null)
  useLayoutEffect(() => {
    const hero = heroRef.current
    if (!hero) return
    const ro = new ResizeObserver(() => setSize((n) => n + 1))
    ro.observe(hero)
    return () => ro.disconnect()
  }, [heroRef])
  useLayoutEffect(() => {
    const hero = heroRef.current
    const line = lineRef.current
    const col = line?.parentElement
    if (!hero || !line || !col) return
    const room = hero.getBoundingClientRect().right - col.getBoundingClientRect().left
    // not laid out (a hidden panel): the whole words
    if (!(room > 0)) {
      setShort(false)
      return
    }
    line.style.whiteSpace = 'nowrap'
    const r = document.createRange()
    r.selectNodeContents(line)
    const w = r.getBoundingClientRect().width
    line.style.whiteSpace = ''
    if (!short) whole.current = { words, w }
    const fs = parseFloat(getComputedStyle(line).fontSize)
    const full = whole.current?.words === words ? whole.current.w : w + measureText('from the Sun', fs) - measureText('from Sun', fs)
    setShort(full > room)
  }, [heroRef, lineRef, words, fonts, size, short])
  return short
}

/** A Devanagari gloss after an IAST name (`Candra चन्द्र`). */
function Gloss({ children }: { children: string }): React.JSX.Element {
  return (
    <span className="deva-gloss" lang="sa-Deva">
      {children}
    </span>
  )
}

/**
 * A nakṣatra by its index (0..26) in the display's name style (`Dhaniṣṭhā`, `Dhanishtha`, `धनिष्ठा`), tagged with that
 * style's script (planetFacts `nakshatraMode`): every nakṣatra the inspector names, so one panel never spells one
 * nakṣatra two ways.
 */
function NakName({ index }: { index: number }): React.JSX.Element {
  const { display } = useApp()
  return <Nm mode={nakshatraMode(display)}>{nakshatraName(index, display)}</Nm>
}

/**
 * The inspector's empty value: the one shared token (ui.tsx `None`, W15: an em dash in text-3, heard as "none", left out
 * of a selection so a copy reads `—`) in a `.none` box that sets it flush with the value column (overview.css `.kv dd
 * .none`: the token's `.t3` is no aside and takes none of the asides' 1.78 px lead). The box only places the token; its
 * glyph, ink and spoken word are the shared one's.
 */
function Empty(): React.JSX.Element {
  return (
    <span className="none">
      <None />
    </span>
  )
}

/**
 * The partial-aspect note's words after the grades, one wording on the Graha and the Bhāva focus (W17): `Partial: Ju ¾ ·
 * Sa ¾ (listed, not drawn)`. The charts draw only the full dṛṣṭis.
 */
const PARTIAL_NOTE = '(listed, not drawn)'

/** The working moment of an unknown birth time by its anchor (unknown-time UT-4), as the Birth block names it. */
const ANCHOR_WORDS:Readonly<Record<NonNullable<ChartResult['unknownTime']>['anchorUsed'], string>> = {
  localNoon: 'local noon',
  sunrise: 'sunrise',
}

/**
 * A figure of the hero's subline the unknown birth time decides (cohesion U3-q1 item 1): greyed with the dotted underline
 * and titled (overview.css `.hero .pos-sub .vy`); the subline's ink is already the grey, so the rule and the title are
 * what say it, and the caller says it in words after the figure's phrase (`0.4% lit at local noon, varies with birth
 * time`), never inside it.
 */
function HeroVaries({ on, children }: { on: boolean; children: React.ReactNode }): React.JSX.Element {
  if (!on) return <>{children}</>
  return (
    <span className="vy" title={VARIES_TITLE}>
      {children}
    </span>
  )
}

/**
 * A sign's Sarvāṣṭaka count as the Aṣṭakavarga view names it: `28 points` (rekhā; planetFacts `avPointsWord`), one
 * unbroken unit; `—` where the engine has none.
 */
function SavPoints({ count }: { count: number | undefined }): React.JSX.Element {
  const { n } = useFig()
  if (count === undefined) return <Empty />
  return (
    <span className="nw" title={SAV_POINTS_TITLE}>
      <span className="num">{n(count)}</span> {avPointsWord(count)}
    </span>
  )
}

/** IAST without its diacritics (`Rāhu` → `Rahu`), to tell a real English gloss from a bare transliteration. */
const plainLatin = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()

/**
 * The display's numerals, label script and angle rule (`angleFmt`: truncated or rounded to the second, seconds
 * decimals), for the body's figures, abbreviations and angles: the same rule as the table's Longitude and Motion
 * columns, so one value never reads two ways on one screen.
 */
function useFig(): { n: (x: number | string) => string; numerals: Numerals; script: 'en' | 'hi'; f: AngleFmt } {
  const { display } = useApp()
  const numerals = display.format.numerals
  return { n: (x) => toNumerals(String(x), numerals), numerals, script: display.labels.script, f: angleFmt(display) }
}

/**
 * An angle under the display's rule (`16°20′`, `23°51′11″`, `6°28′07.77″`) in its numerals, read as `16 degrees 20
 * minutes`. `kind` says how it splits (planetFacts `AngleKind`): a longitude within its sign (`inSign`, from the
 * longitude itself, as the table's cell), a whole longitude (`lon`), or a plain arc.
 */
function Deg(props: { value: number; unit?: 'dm' | 'dms'; kind?: AngleKind; signed?: boolean; className?: string; bold?: boolean }): React.JSX.Element {
  const { value, unit = 'dm', kind = 'arc', signed, className = 'num', bold } = props
  const { f } = useFig()
  const o = { unit, kind, signed }
  return <Spoken text={angleText(value, f, o)} spoken={angleSpoken(value, f, o)} className={className} bold={bold} />
}

/** A graha or Lagna abbreviation as the charts write it; Devanagari ones (`चं`) tagged `lang="sa-Deva"`. */
function Ab({ p }: { p: PointId }): React.JSX.Element {
  const { display } = useApp()
  return <Nm mode={display.labels.script === 'hi' ? 'hi' : 'en'}>{pointAbbr(p, display)}</Nm>
}

/**
 * A list of abbreviations, `Ma, Ju, Sa`. `varies`: on an unknown birth time, each member marked on its own where it can
 * read otherwise over the day (`Part`: its rule stops at the separator, so `Ma, Ju, Sa` dots `Ju` and `Sa` alone where
 * Mars's dṛṣṭi holds all day, W14).
 */
function AbList({ list, sep = ', ', varies }: { list: readonly PointId[]; sep?: string; varies?: (p: PointId) => boolean }): React.JSX.Element {
  return (
    <>
      {list.map((p, i) => (
        <span key={p}>
          {i > 0 && sep}
          {varies ? (
            <Part on={varies(p)}>
              <Ab p={p} />
            </Part>
          ) : (
            <Ab p={p} />
          )}
        </span>
      ))}
    </>
  )
}

/** A sign abbreviation in the label script (`Cn`, `कर्क`), tagged like Ab. */
function SignAb({ s }: { s: number }): React.JSX.Element {
  const { display } = useApp()
  return <Nm mode={display.labels.script === 'hi' ? 'hi' : 'en'}>{signAbbr(s, display.labels.script)}</Nm>
}

/** `Cn 18°52′`: a longitude as its sign's abbreviation and its in-sign position, under the display's angle rule. */
function SignPos({ lon, unit = 'dm' }: { lon: number; unit?: 'dm' | 'dms' }): React.JSX.Element {
  const { f } = useFig()
  return (
    <span className="nw">
      <SignAb s={shownSign(lon, f)} /> <Deg value={lon} unit={unit} kind="inSign" />
    </span>
  )
}

/**
 * A sign's lord where it stands, `Ju in 3 Le 9°12′` (and `· combust` with `combust`): the Bhāva focus's Lord row and
 * the Birth block's Lagna lord, one form and one marking (W14). On an unknown birth time each part is marked by what
 * decides it: the lord by the sign it rules, which follows the Lagna (`signV`); its bhāva by the cusps (`houses`); its
 * position and its combust flag by the Lagna too (another hour gives another lord, standing elsewhere: Lagna Ta gives
 * `Ve in 12 Ar 16°…`) or else by their own keys (`cellVaries`, `stateTagVaries`). The word `in` never varies. A position
 * whose sign and degrees both vary is one mark, so its rule runs under `Aq 14°23′` whole. On an unknown time the
 * position is the lord's range over the birth day (`ArcRange`, the Moon's line's form), never its noon degree (R-K):
 * plain where the lord is certain (W8, the same at every birth time), marked with the lord where the Lagna decides it.
 */
function LordIn({ chart, lord, signV, combust = false }: { chart: ChartResult; lord: SevenPlanetId; signV: boolean; combust?: boolean }): React.JSX.Element {
  const { n, f } = useFig()
  const lon = chart.bodies[lord].lon
  const arc = chart.unknownTime?.arcs[lord]
  const sgOn = signV || cellVaries(chart, lord, 'rasi')
  const degOn = signV || cellVaries(chart, lord, 'lon')
  const sg = <SignAb s={shownSign(lon, f)} />
  const deg = <Deg value={lon} kind="inSign" />
  return (
    <>
      <Part on={signV}>
        <b>
          <Ab p={lord} />
        </b>
      </Part>{' '}
      in{' '}
      <Part on={factVaries(chart, 'houses')}>
        <span className="num">{n(chart.houses.houseOf[lord])}</span>
      </Part>
      <Facts
        items={[
          arc ? (
            <Part key="p" on={signV}>
              <ArcRange arc={arc} chart={chart} />
            </Part>
          ) : sgOn && degOn ? (
            <Part key="p" on>
              <span className="nw">
                {sg} {deg}
              </span>
            </Part>
          ) : (
            <span key="p" className="nw">
              <Part on={sgOn}>{sg}</Part> <Part on={degOn}>{deg}</Part>
            </span>
          ),
          combust && chart.dignity.combustion[lord]?.combust && (
            <Part key="c" on={signV || stateTagVaries(chart, lord, 'C')}>
              combust
            </Part>
          ),
        ]}
      />
    </>
  )
}

/** A section heading (h2: the chart name is the page's h1) with an optional note on the right, outside the heading. */
function SecHead({ children, note }: { children: React.ReactNode; note?: string }): React.JSX.Element {
  return (
    <div className="sec-h">
      <h2>{children}</h2>
      {note && <span className="h-note">{note}</span>}
    </div>
  )
}

/** Navatārā names (jaimini-misc §10.2): IAST, and Devanagari for the hi label mode. */
const TARA_NAME: Readonly<Record<TaraName, { iast: string; hi: string }>> = {
  Janma: { iast: 'Janma', hi: 'जन्म' },
  Sampat: { iast: 'Sampat', hi: 'सम्पत्' },
  Vipat: { iast: 'Vipat', hi: 'विपत्' },
  Kshema: { iast: 'Kṣema', hi: 'क्षेम' },
  Pratyari: { iast: 'Pratyari', hi: 'प्रत्यरि' },
  Sadhana: { iast: 'Sādhana', hi: 'साधन' },
  Naidhana: { iast: 'Naidhana', hi: 'नैधन' },
  Mitra: { iast: 'Mitra', hi: 'मित्र' },
  ParamaMitra: { iast: 'Parama-mitra', hi: 'परम-मित्र' },
}

/**
 * The D9 row's two Sanskrit terms: IAST (lang sa-Latn, English mode too: model/names sanskritMode), and Devanagari for
 * the hi label mode, as the D60 row's षष्ट्यंश and the Grahas table's वर्गो (U3-f3: the Devanagari row read
 * `कर्क · अधिमित्र · puṣkara navāṃśa`, two scripts in one value).
 */
const D9_TERM: Readonly<Record<'vargottama' | 'pushkara', { iast: string; hi: string; title: string }>> = {
  vargottama: { iast: 'vargottama', hi: 'वर्गोत्तम', title: 'Vargottama (same sign in D1 and D9)' },
  pushkara: { iast: 'puṣkara navāṃśa', hi: 'पुष्कर नवांश', title: 'One of the two puṣkara (auspicious) navāṃśas of its sign’s element' },
}

/** A D9 row term in the label mode's script (`D9_TERM`), titled with its IAST name and gloss. */
function D9Term({ term, mode }: { term: keyof typeof D9_TERM; mode: LabelMode }): React.JSX.Element {
  const sm = sanskritMode(mode)
  const t = D9_TERM[term]
  return (
    <span data-d9-term={term} title={t.title}>
      <Nm mode={sm}>{t[sm]}</Nm>
    </span>
  )
}

/** The twelve bhāvas' names (BPHS 11), shown beside the number. */
const BHAVA_NAME = ['Tanu', 'Dhana', 'Sahaja', 'Sukha', 'Putra', 'Ari', 'Kalatra', 'Āyu', 'Dharma', 'Karma', 'Lābha', 'Vyaya'] as const

const ordinal = (n: number): string => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

/** Name in the label mode, then (outside English) the English as a muted aside (`Śatru enemy`). */
function NameWithEnglish({ text, english, mode }: { text: string; english: string; mode: LabelMode }): React.JSX.Element {
  return (
    <>
      <Nm>{text}</Nm>
      {mode !== 'en' && text !== english && <Aside>{english.toLowerCase()}</Aside>}
    </>
  )
}

// ---------------------------------------------------------------------------------------------------
// Graha
// ---------------------------------------------------------------------------------------------------

function GrahaFocus({ chart, code, tabId }: { chart: ChartResult; code: PointId; tabId: string | null }): React.JSX.Element {
  const { display, mode } = useApp()
  const { n, f } = useFig()
  const pos = pointPos(chart, code)
  const isAs = code === 'As'
  const body = isAs ? null : chart.bodies[code]
  const nak = pos.nakshatra
  const N = NAKSHATRA_NAMES[nak.index]!
  const names = POINT_NAMES[code]
  const bh = bhavaOf(chart, code)
  const cb = isAs ? null : chart.dignity.combustion[code]
  const dig = shownDignity(chart, code, display)
  const digLabel = dig ? dignityLabel(dig, mode) : null
  const digEn = dig ? dignityLabel(dig, 'en') : null
  const kar = isAs ? undefined : chart.karakas.byPlanet[code]
  const y = yuddhaOf(chart, code)
  const rel = grahaRelated(chart, code)
  const owns = ownedSigns(chart, code)
  const ownH = ownedHouses(chart, code)
  const md = mahadashaOf(chart, code)
  const d9 = chart.vargas.charts.D9?.positions[code]?.sign
  const d60 = chart.vargas.shashtiamsa[code]
  const dispositor = signLord(pos.sign)
  const retro = showsRetro(chart, code, display)
  // Unknown birth time (UT-7, UT-8): each row whose fact the engine marks indeterminate is greyed (`Dd`); a longitude
  // and the other continuous figures are the working moment's, the day's range beside the hero's.
  const ut = chart.unknownTime
  const unknown = !!ut
  const vk = (...keys: readonly string[]): boolean => keys.some((k) => factVaries(chart, k))
  // W8: a row's parts each by the key of the fact they state, as the Grahas table's cells (planetFacts `cellVaryKeys`):
  // the bhāva and the calita by the houses (the Lagna's bhāva is 1 at every birth time), the sign and its lord by the
  // point's sign (`bodies.<P>.sign`; the Lagna's by `lagna`), so the Sun's certain Mīna keeps its ink beside its 10
  const houseVaries = vk(...cellVaryKeys(code, 'bhava'))
  const signVaries = vk(...cellVaryKeys(code, 'rasi'))
  // the combust verdict and measure by the graha's own combustion key (`dignity.combustion.<P>`, as the State cell's C),
  // the orb by its orb key (`orbVaryKey`): the orb is the rule's constant at every hour unless a Mercury or Venus station
  // turns it under the retrograde orbs, so Jupiter's 11° and the Moon's 12° are stated plain
  const combustVaries = vk(...stateTagVaryKeys(code, 'C'))
  const orbVaries = vk(orbVaryKey(code))
  // the Related note's dṛṣṭis, each graha by whether its own can read otherwise over the day, and the aside for those
  // another hour may bring (W14)
  const aspV = aspectsOnVary(chart, pos.sign, code, signVaries)
  const mayText = aspectsMayText(aspV, { full: rel.aspectedBy.length > 0, partial: rel.partialBy.length > 0 })
  const arc = isAs ? undefined : ut?.arcs[code as PlanetId]
  // Motion under an unknown time (ruling C15): undetermined but for the mean nodes, and the day's stations
  const motionVaries = cellVaries(chart, code, 'mot')
  const stations = arc?.stations ?? []
  const arcOneValue = (a: GrahaArc): boolean => {
    const x = arcShown(a, f, display.labels.script)
    return x.kind === 'path' ? x.from === x.to : x.lo === x.hi
  }
  const fnr = chart.functional
  const fn = isAs ? undefined : fnr?.byPlanet[code as PlanetId]
  const fnNotes = fn ? recordNotes(fn) : null
  // the dispute's words, as the Yogas view's derivation card writes them under the record (model/yogas `derivation`)
  const fnDispute =
    fnr && fn && fnNotes?.disputed
      ? ['Disputed:', ...derivation(fn, fnr.lagnaSign, code as PlanetId, display.format.numerals).notes.filter((x) => x.kind === 'disputed').map((x) => x.text)].join(' ')
      : undefined
  const roles = functionalRoles(chart, code)
  const pushkara = chart.points?.pushkara[code] === true
  // The varga dignity (vargas §1.5.2, `VargaPosition.dignity.display`): the D9's, and the Overview's switchable slot's
  // when it shows another varga (`display.ui.overviewSlot2`, as the Overview resolves it)
  const slot = display.ui.overviewSlot2
  const slotVarga: VargaKey | null = slot !== 'moon' && slot !== 'D1' && slot !== 'D9' && slot !== 'bhavesha' && chart.vargas.charts[slot] ? slot : null
  // A node's varga dignity follows `markers.nodesDignity` as its D1 dignity does (planetFacts `shownDignity`; the Vargas
  // view and the charts' arrows likewise): with the marker off no row states it (round 1 wrote Ra's D9 `Ucca` here
  // beside the table's `—` and a D9 chart drawing no ↑).
  const vargaDig = (v: VargaKey): { label: { abbr: string; full: string } | null; en: { abbr: string; full: string } | null } | null => {
    if (isNode(code) && !display.markers.nodesDignity) return null
    const d = chart.vargas.charts[v]?.positions[code]?.dignity
    if (!d) return null
    return { label: dignityLabel(d.display, mode), en: dignityLabel(d.display, 'en') }
  }
  const d9Dig = vargaDig('D9')

  // The hero's subline (cohesion U3-q1 item 1; U3 §3.1 "One distance from the Sun"): on an unknown time it states no
  // figure of one moment (R-K, R-U). The Moon's waxing word by its own key (`bodies.Mo.phase`), its lit fraction
  // `undetermined` (the engine gives no day range of it) and no porthole (a disc lit at one moment is the noon figure);
  // a graha's distance from the Sun the day's range of |e| (`useSunDay`, the From Sun row's own), its dial the day's e as
  // a capsule. The orb by the engine's per-graha orb key (planetFacts `orbVaryKey`, W8): the orb is a rule constant, so
  // it is marked only where the engine says it can change over the day (a Mercury or Venus station under the retrograde
  // orbs), never by the whole combustion record (`dignity`), which dotted Jupiter's 11° at every hour.
  const sunDay = useSunDay(chart, code, tabId)
  const heroRef = useRef<HTMLDivElement>(null)
  const sunLineRef = useRef<HTMLDivElement>(null)
  // the measures follow the bundled faces once they are in (measure.ts keys its cache by their generation)
  const fonts = useFontsReady()
  // One line (U3 One distance from the Sun): `from Sun` where the whole line, as drawn, is wider than the hero's text
  // column (Jupiter's `156°20′–157°27′ from the Sun · orb 11°` at 1280 under an unknown time), never cut
  const sunFig = !cb ? '' : !sunDay ? angleText(cb.distanceDeg, f, { unit: 'dm' }) : sunDay.kind === 'range' ? sunRangeText(sunDay.abs, f) : UNDETERMINED
  const orbTail = cb && cb.orbDeg !== null ? ` · orb ${n(cb.orbDeg)}°` : ''
  const fromSun = useSunShort(heroRef, sunLineRef, `${sunDay?.kind ?? 'moment'} ${sunFig}${orbTail}`, fonts) ? 'from Sun' : 'from the Sun'
  let hero: React.JSX.Element | null = null
  let heroSub: { kind: 'phase' | 'sun'; text: React.ReactNode } | null = null
  if (code === 'Mo' && chart.bodies.Mo.phase) {
    const ph = chart.bodies.Mo.phase
    if (!unknown) hero = <MoonHero phase={ph} />
    const pct = (Math.floor(ph.illuminatedFraction * 1000 + 1e-9) / 10).toFixed(1)
    const waxVaries = vk('bodies.Mo.phase')
    heroSub = {
      kind: 'phase',
      text: (
        <>
          <HeroVaries on={waxVaries}>{ph.waxing ? 'Waxing' : 'Waning'}</HeroVaries>
          {waxVaries && <SrText>{VARIES_SR}</SrText>} ·{' '}
          {unknown ? (
            <>
              illumination <Undetermined />
            </>
          ) : (
            `${n(pct)}% lit at birth`
          )}
        </>
      ),
    }
  } else if (cb && code !== 'Su' && body) {
    if (cb.orbDeg !== null) hero = <SunDial code={code} distance={cb.distanceDeg} orb={cb.orbDeg} east={((body.lon - chart.bodies.Su.lon + 360) % 360) < 180} day={sunDay} />
    heroSub = {
      kind: 'sun',
      text: (
        <>
          {sunDay?.kind === 'computing' ? (
            <span data-day="computing">{pendingText('From Sun')}</span>
          ) : (
            <>
              {!sunDay ? sunFig : sunDay.kind === 'range' ? <SunRange r={sunDay.abs} /> : <Undetermined />} {fromSun}
            </>
          )}
          {cb.orbDeg !== null && (
            <>
              {/* the figure never opens a line alone: a no-break space after `orb` */}
              {' · orb\u00a0'}
              <HeroVaries on={orbVaries}>{`${n(cb.orbDeg)}°`}</HeroVaries>
              {orbVaries && <SrText>{VARIES_SR}</SrText>}
            </>
          )}
        </>
      ),
    }
  }

  const av = avasthaFacts(chart, code, display.avastha.kind)
  const tara = isAs ? null : chart.tara[code]

  return (
    <>
      <section className="ins-sec">
        <div className="hero" ref={heroRef}>
          {hero}
          <div className="hero-t">
            <div className="nm">
              <span className="sa" lang="sa-Latn" title={names.iast !== shortName(names.iast) ? names.iast : undefined}>
                {shortName(names.iast)}
              </span>
              <Gloss>{names.devanagari}</Gloss>
              {/* the English gloss only where it says something the IAST does not (`Moon`, `Ascendant`; never `Rahu`) */}
              {plainLatin(names.english) !== plainLatin(names.iast) && <span className="en">{names.english}</span>}
            </div>
            {/* W8: the sign by the point's sign key (`signVaries`), so Jupiter's Le (Le 9°12′–9°05′ all day on 16 March
                1980) and the Sun's Pi keep their ink, titled and said on its own (`Part`); its mark is a child of the
                line itself, so it draws its rule at the line's depth (W18, base.css `.vy`: 0.42em under a Devanagari
                sign, `कुं`). The degrees only under a known birth time: under an unknown one the longitude is the
                birth day's range beside it (`pos-sub`), never the working moment's figure (R-K). */}
            <div className="pos">
              <Part on={signVaries}>
                <span className="sg">
                  <SignAb s={pos.sign} />
                </span>
              </Part>
              {!unknown && <Deg value={pos.lon} unit="dms" kind="inSign" />}
            </div>
            {unknown && (
              <div className="pos-sub" data-unknown="arc">
                {arc ? (
                  <>
                    {/* `over the birth day` before a span or a path; one whose ends print the same says `all day` itself */}
                    {!arcOneValue(arc) && 'over the birth day '}
                    <ArcRange arc={arc} chart={chart} />
                  </>
                ) : (
                  'the working moment’s; every sign rises over the birth day'
                )}
              </div>
            )}
            {heroSub && (
              <div className="pos-sub" data-sub={heroSub.kind} ref={heroSub.kind === 'sun' ? sunLineRef : undefined}>
                {heroSub.text}
              </div>
            )}
          </div>
        </div>
      </section>
      <section className="ins-sec">
        <dl className="kv">
          <dt>
            <Txt>Bhāva</Txt>
          </dt>
          {/* each part by its own key (`houseVaries`, `signVaries`): on 16 March 1980, time unknown, the Sun's `10` is
              dotted and its `Mīna · lord Ju`, Pi 1°45′–2°45′ all day, keeps its ink, as the table's Rāśi cell. The
              calita's `calita 10` varies with the cusps; its house system's name never does, so `(Śrīpati)` follows the
              mark in the aside's own ink, as the Bhāva focus's `madhya Ge 4°11′ · Śrīpati` writes it (W14) */}
          <dd>
            <Part on={houseVaries}>
              <span className="num">{n(bh.rasi)}</span>
            </Part>
            <Facts
              items={[
                <Part key="s" on={signVaries}>
                  <Nm>{signName(pos.sign, mode)}</Nm>
                </Part>,
                <Part key="l" on={signVaries}>
                  lord <Ab p={dispositor} />
                </Part>,
                bh.chalit !== null && (
                  <Fragment key="c">
                    <Part on={houseVaries}>
                      <span lang="sa-Latn">calita</span> <span className="num">{n(bh.chalit)}</span>
                    </Part>{' '}
                    <Txt>{`(${chalitSystemLabel(chart)})`}</Txt>
                  </Fragment>
                ),
              ]}
            />
          </dd>
          <dt>
            <Txt>Nakṣatra</Txt>
          </dt>
          <Dd v={isAs ? vk('lagna') : vk(`bodies.${code}.nakshatra`, `bodies.${code}.pada`)}>
            <NakName index={nak.index} /> <span className="num">{n(nak.pada)}</span>
            {/* the Devanagari gloss only after a Latin name (never a Devanagari name glossed by itself), after a no-break
                word space in the row's Inter (its margin tops it up to the gloss's 0.38em, overview.css) */}
            {nakshatraMode(display) !== 'hi' && (
              <>
                {'\u00a0'}
                <Gloss>{N.devanagari}</Gloss>
              </>
            )}
            <Facts
              lead
              items={[
                <>
                  lord <Ab p={nak.lord} />
                </>,
              ]}
            />
          </Dd>
          {!isAs && (
            <>
              <dt>Dignity</dt>
              {/* the D1 dignity's own key, as the Grahas table's Dignity cell (planetFacts `cellVaries`) */}
              <Dd v={cellVaries(chart, code, 'dig', display)}>{digLabel && digEn ? <NameWithEnglish text={digLabel.full} english={digEn.full} mode={mode} /> : <Empty />}</Dd>
              <dt>
                <Txt>Kāraka</Txt>
              </dt>
              <Dd v={vk('karakas')}>
                {!kar ? (
                  <Empty />
                ) : mode === 'hi' ? (
                  // Devanagari mode: the kāraka's Devanagari name (its Latin code in the title), not a Latin code
                  // beside Devanagari names.
                  <Nm mode="hi" title={`${karakaLabel(kar, 'iast')} (${kar})`}>
                    {karakaLabel(kar, 'hi')}
                  </Nm>
                ) : (
                  <>
                    {kar}
                    <Aside>
                      <Nm mode="iast">{karakaLabel(kar, 'iast')}</Nm>
                    </Aside>
                  </>
                )}
              </Dd>
              {fn && (
                <>
                  <dt>Functional</dt>
                  {/* functional §2.9 words: the verdict, then the role flags this graha carries for this Lagna. A record
                      whose table and derivation differ, or that rests on a disputed reading, says so after the verdict
                      as the Yogas view's Functional natures do (model/yogas `recordNotes`: its `differs` tag, the shared
                      Disputed badge, W6's one grammar per status), the dispute's text in the title: a disputed reading is
                      never shown as a plain fact. */}
                  <Dd v={vk('functional')}>
                    <span title={fn.ref}>{VERDICT_WORDS[fn.verdict]}</span>
                    {fnNotes?.differs && (
                      <span className="mk" title={CONFLICT_TEXT} data-note="differs">
                        {' '}
                        <span className="tag">
                          <span aria-hidden="true">differs</span>
                          <span className="visually-hidden">{CONFLICT_TEXT}</span>
                        </span>
                      </span>
                    )}
                    {fnNotes?.disputed && (
                      <span className="mk" title={fnDispute} data-note="disputed">
                        {' '}
                        <Badge kind="disputed">Disputed</Badge>
                      </span>
                    )}
                    {/* after a note the roles may open the next line at an ordinary word space (`wrap`), so a wrapped
                        line starts flush (`Auspicious Disputed` / `Rājayoga-kāraka`), never with the aside's no-break
                        space after the note's atomic box */}
                    <Facts
                      wrap={!!(fnNotes?.differs || fnNotes?.disputed)}
                      items={roles.map((r) => (
                        <Nm key={r.key} mode={sanskritMode(mode)} title={r.title}>
                          {roleWord(r, mode)}
                        </Nm>
                      ))}
                    />
                  </Dd>
                </>
              )}
            </>
          )}
          {body && (
            <>
              <dt>Motion</dt>
              {/* The speed is continuous and the engine gives no day range for it: `undetermined` under an unknown birth
                  time (R-U), as the Gati table's Motion / day, by the one rule of the Grahas table and the Gati table
                  (planetFacts `cellVaries`, ruling C15: the mean nodes' motion holds all day and prints as known). Then
                  (S17-A5, U3 Unknown time) a graha with no station that day its direction all day, `direct` or
                  `retrograde`, and `stationary`, by its motion key as the table's R and St (planetFacts
                  `stateTagVaryKeys`: Jupiter is retrograde all day on 16 March); one that stations, the station times
                  on the birth day's clock and no direction word (Jupiter on 20 August 1987, `station at 02:10`) */}
              <dd>
                {motionVaries ? <Undetermined /> : <span className="num">{motionText(body.speedLon, f)}</span>}
                <Facts
                  lead={motionVaries}
                  items={
                    motionVaries && stations.length > 0
                      ? [<StationsAt key="at" stations={stations} chart={chart} />]
                      : [
                          !motionVaries && 'per day',
                          (retro || motionVaries) && (
                            <Part key="r" on={vk(...stateTagVaryKeys(code, 'R'))}>
                              {retro ? 'retrograde' : 'direct'}
                            </Part>
                          ),
                          body.stationary && (
                            <Part key="st" on={vk(...stateTagVaryKeys(code, 'St'))}>
                              stationary
                            </Part>
                          ),
                        ]
                  }
                />
              </dd>
              <dt>Latitude</dt>
              {/* A node's latitude is the literal 0 at every instant (a node is a point of the ecliptic), said so in
                  every state (INSTRUMENTS T1-08 States). Under an unknown time (S17-A5) the engine's least and greatest
                  latitude over the window (`arcs.<P>.latLo`, `latHi`), each written at the display's angle rule
                  (planetFacts `latitudeShown`, presentation only), never the working moment's `body.lat` (R-K) */}
              <dd>{isNode(code) ? 'a node: on the ecliptic' : unknown ? <LatitudeDay arc={arc} /> : <Latitude lat={body.lat} />}</dd>
            </>
          )}
          {cb && code !== 'Su' && (
            <>
              <dt>From Sun</dt>
              {/* each part by its own key, as the hero's subline (W8): under an unknown birth time the distance is the
                  day's range of |e| (`useSunDay`, U3 §3.1 "One distance from the Sun"; IR-SKY §3.9), the same at every
                  birth time and so plain, `computing` while the series is in flight, `undetermined` under kālāṃśa and
                  for a node (R-U); the verdict and the measure by the graha's combustion key (`combustVaries`), the
                  orb by its orb key (`orbVaries`). On 16 March 1980 the Moon's `combust` is dotted (it enters
                  combustion that day) and its `orb 12°` is not; Jupiter's `clear of 11° orb` is plain; on 3 March
                  Mercury's `combust · orb 12°` is plain (combust all day) */}
              <dd>
                {!sunDay ? (
                  <span className="num">{angleText(cb.distanceDeg, f)}</span>
                ) : sunDay.kind === 'range' ? (
                  <SunRange r={sunDay.abs} />
                ) : sunDay.kind === 'computing' ? (
                  <span className="t3" data-day="computing">
                    computing
                  </span>
                ) : (
                  <Undetermined />
                )}
                <Facts
                  lead={unknown}
                  items={[
                    cb.combust ? (
                      <Part key="v" on={combustVaries}>
                        combust
                      </Part>
                    ) : cb.orbDeg !== null ? (
                      <>
                        <Part on={combustVaries}>clear of</Part> <Part on={orbVaries}>{`${n(cb.orbDeg)}°`}</Part> orb
                      </>
                    ) : (
                      <Part key="v" on={combustVaries}>
                        never combust
                      </Part>
                    ),
                    cb.combust && (
                      <>
                        orb <Part on={orbVaries}>{`${n(cb.orbDeg ?? 0)}°`}</Part>
                      </>
                    ),
                    cb.measure === 'kalamsha' && (
                      <Part key="m" on={combustVaries}>
                        <Txt>by kālāṃśa</Txt>
                      </Part>
                    ),
                  ]}
                />
              </dd>
            </>
          )}
          {y && (
            <>
              <dt>Yuddha</dt>
              {/* the outcome with the other graha as one value (`lost to Sa`; `with Sa won` read as if Sa had won, E7a's
                  winner), then the separation and the rule that decided it; on an unknown time greyed by the graha's
                  own yuddha key (W8, planetFacts `stateTagVaryKeys`), never the whole dignity record, and the
                  separation `undetermined` (U3 §3.1 "No noon value", R-K, R-U): it moves with the two longitudes over
                  the day and the engine gives no day range of it (Ma and Ve on 23 August 1987 run 0°58′ to 0°22′) */}
              <Dd v={vk(...stateTagVaryKeys(code, 'Yd'))}>
                <span className="nw">
                  {y.winner === code ? 'won against' : 'lost to'} <Ab p={yuddhaOther(y, code)} />
                </span>
                <Facts
                  items={[
                    unknown ? (
                      <Fragment key="sep">
                        <Undetermined /> apart
                      </Fragment>
                    ) : (
                      `${angleText(y.separationDeg, f, { unit: 'dm' })} apart`
                    ),
                    YUDDHA_RULE[y.rule],
                  ]}
                />
              </Dd>
            </>
          )}
          {av.length > 0 && (
            <>
              <dt>
                <Txt>Avasthā</Txt>
              </dt>
              {/* each state by its graha's own key of its scheme (planetFacts `avasthaVaryKey`, W8), the Tārā by
                  `tara.<P>`: on 16 March 1980 the Sun's Bālādi Mṛta and Jāgradādi Svapna, certain all day, keep their
                  ink beside its varying Dīptādi and Tārā (the row was dotted whole by the Dīptādi record); an Unverified
                  tag keeps its own ink (AvasthaName) */}
              <dd>
                <AvasthaName a={av[0]!} mode={mode} on={vk(avasthaVaryKey(code, av[0]!.kind))} />
                <Facts
                  items={[
                    ...av.slice(1).map((a) => <AvasthaName key={a.kind} a={a} mode={mode} on={vk(avasthaVaryKey(code, a.kind))} />),
                    tara && (
                      <Part key="tara" on={vk(`tara.${code}`)}>
                        {mode === 'hi' ? <Nm mode="hi">{`तारा ${TARA_NAME[tara.name].hi}`}</Nm> : <Txt>{`Tārā ${TARA_NAME[tara.name].iast}`}</Txt>}
                      </Part>
                    ),
                  ]}
                />
              </dd>
            </>
          )}
          {d9 !== undefined && (
            <>
              <dt>D9</dt>
              {/* the Grahas table's sign cell: `मी मीन`, and `कर्क` once where the abbreviation is the whole name; then
                  the graha's dignity in the D9 sign (vargas §1.5.2), vargottama and the puṣkara navāṃśa (points §6,
                  rule `points.pushkara.navamsa`, the same navāṃśa as this D9 sign). On an unknown birth time each part
                  is greyed by its own key (`Part`): Me's certain Aq beside its D9 dignity that changes as Sa does. */}
              <dd>
                <Part on={vk(`vargas.D9.${code}`)}>
                  <SignCell sign={d9} mode={mode} script={display.labels.script} />
                </Part>
                <Facts
                  lead
                  items={[
                    d9Dig?.label && (
                      <Part key="dg" on={vk(`vargas.D9.${code}.dignity`)}>
                        <span data-varga-dignity="D9" title={mode === 'en' ? undefined : d9Dig.en?.full}>
                          <Nm>{d9Dig.label.full}</Nm>
                        </span>
                      </Part>
                    ),
                    chart.vargas.vargottama.D9?.[code] === true && (
                      <Part key="vg" on={vk(`vargas.vargottama.D9.${code}`)}>
                        <D9Term term="vargottama" mode={mode} />
                      </Part>
                    ),
                    pushkara && (
                      // by this graha's own membership (W8, planetFacts `pushkaraVaries`: its per-point key, else its
                      // D9 key): the Sun's puṣkara navāṃśa, certain all day beside its certain D9 sign, was dotted by
                      // the whole special-points record's `points`
                      <Part key="pu" on={pushkaraVaries(chart, code)}>
                        <D9Term term="pushkara" mode={mode} />
                      </Part>
                    ),
                  ]}
                />
              </dd>
            </>
          )}
          {slotVarga && chart.vargas.charts[slotVarga]?.positions[code] && (
            <>
              {/* the Overview's switchable slot's varga, when it is not the D9: its sign and the dignity there, each part
                  greyed by its own key */}
              <dt>{slotVarga}</dt>
              <dd>
                <Part on={vk(`vargas.${slotVarga}.${code}`)}>
                  <SignCell sign={chart.vargas.charts[slotVarga]!.positions[code]!.sign} mode={mode} script={display.labels.script} />
                </Part>
                <Facts
                  lead
                  items={[
                    vargaDig(slotVarga)?.label && (
                      <Part key="dg" on={vk(`vargas.${slotVarga}.${code}.dignity`)}>
                        <span data-varga-dignity={slotVarga} title={mode === 'en' ? undefined : vargaDig(slotVarga)?.en?.full}>
                          <Nm>{vargaDig(slotVarga)!.label!.full}</Nm>
                        </span>
                      </Part>
                    ),
                  ]}
                />
              </dd>
            </>
          )}
          {d60 && (
            <>
              <dt>D60</dt>
              <Dd v={vk(`vargas.shashtiamsa.${code}`)}>
                {/* a Sanskrit name: IAST in English mode too (model/names sanskritMode), as `Ṣaṣṭyaṃśa` beside it */}
                <Nm mode={sanskritMode(mode)}>{shashtiamsaName(d60, sanskritMode(mode))}</Nm>
                <Facts items={[mode === 'hi' ? <Nm mode="hi">{`षष्ट्यंश ${n(d60.number)}`}</Nm> : <Txt>{`Ṣaṣṭyaṃśa ${n(d60.number)}`}</Txt>, d60.nature]} />
              </Dd>
            </>
          )}
        </dl>
      </section>
      <section className="ins-sec">
        <SecHead>Related</SecHead>
        {/* Every part of a chip (swatch or muted key, label, figure, aside) is its own flex item, so the chip's 6 px
            gap is the one space between parts: a label sharing a text run with its figure (`Aspects 6`) sat on a word
            space, 3 CSS px tighter than `Bhāva 12` or `Owns 5` (U3.md §3 Graha, "One space inside a chip").
            W8/W14: on an unknown birth time each part is marked by the key of the row it repeats (`Part`, a flex item of
            its own), never the chip whole and never its label: the Bhāva and Owns numbers by the cusps (`houses`, the
            Bhāva and Owns cells' key; the Lagna's bhāva is 1 at every time), an Aspects number (the aspected sign
            counted from the Lagna) by the Lagna or the graha's own sign, an aspected sign and the Dispositor (and its
            `self`) by the graha's sign (`bodies.<P>.sign`, the Lagna's by `lagna`), the Star lord by its nakṣatra
            (`bodies.<P>.nakshatra`), the MD's years by the Viṃśottarī key. An owned sign never varies. On 16 March 1980
            the Moon's every part but its owned Cn is dotted; Jupiter's aspected signs, Star lord and Dispositor are not.
            W18: a chip is one line of marks in two parents (an Aspects or Owns number a child of the chip, its sign
            inside the muted `.k`), so each chip is a `.vy-line` (base.css): where any mark in it holds Devanagari the
            chip takes the 0.42em depth at its own 12 px and every mark in it draws its rule there, never `9` at the
            Latin 3 px beside `बु` at 5.04 px (2.5 CSS px apart in one chip). */}
        <div className="related">
          <span className="rchip vy-line">
            <span className="sw wash" aria-hidden="true" />
            <span lang="sa-Latn">Bhāva</span>
            <Part on={houseVaries}>{n(bh.rasi)}</Part>
          </span>
          {rel.aspectsSigns.map((sg) => (
            <span key={`a${sg}`} className="rchip vy-line">
              <span className="sw hatch" aria-hidden="true" />
              <span>Aspects</span>
              <Part on={vk('lagna') || signVaries}>{n(houseFrom(sg, chart.lagna.sign))}</Part>
              <span className="k">
                <Part on={signVaries}>
                  <SignAb s={sg} />
                </Part>
              </span>
            </span>
          ))}
          <span className="rchip vy-line">
            <span className="k">Star lord</span>
            <Part on={vk(...cellVaryKeys(code, 'lord'))}>
              <Ab p={nak.lord} />
            </Part>
          </span>
          <span className="rchip vy-line">
            <span className="k">Dispositor</span>
            <Part on={signVaries}>
              <Ab p={dispositor} />
            </Part>
            {dispositor === code && (
              <span className="k">
                <Part on={signVaries}>self</Part>
              </span>
            )}
          </span>
          {owns.map((sg, i) => (
            <span key={`o${sg}`} className="rchip vy-line">
              <span className="k">Owns</span>
              <Part on={vk(...cellVaryKeys(code, 'owns'))}>{n(ownH[i] ?? '')}</Part>
              <span className="k">
                <SignAb s={sg} />
              </span>
            </span>
          ))}
          {md && (
            <span className="rchip vy-line">
              <span className="k">MD</span>
              {/* its years as the Daśā tree dates this MD (the daśā display zone) */}
              <Part on={vk('dashas.vimshottari')}>{n(`${dashaWall(md.startJdUt, dashaZone(chart)).year}–${dashaWall(md.endJdUt, dashaZone(chart)).year}`)}</Part>
            </span>
          )}
        </div>
        {!isAs && (
          <p className="rel-note vy-line">
            {/* W14: each graha of each clause marked on its own where its dṛṣṭi can read otherwise over the day
                (planetFacts `aspectsOnVary`: its grade read from the engine's records at every pairing of its day's
                signs with the focus's), never the list whole; the words, the separators and the parenthesis never
                vary. On 16 March 1980 Jupiter's `Mo, Me, Ke` dots `Mo` alone (the Moon's 7th from Aq, none from Pi; Me
                and Ke cast the 7th from Aq all day) and its `Ve ½` is plain; the Moon's `Ma, Ju, Sa, Ra` dots Ju, Sa
                and Ra (Mars casts the 7th on Aq, then the 8th on Pi). A clause the working moment does not hold that
                another hour may give (the Moon's partial dṛṣṭis from Ju and Sa on Pi) is one marked aside after the
                note (`aspectsMayText`), as the Grahas table's State cell says of a tag it does not show; the sentence
                that no full dṛṣṭi falls is marked itself where one may, and its sign by the focus's sign. The note is
                one `.vy-line` (W18): its marks sit in different parents (a graha's in the list's span, the aside the
                note's own child), so the note takes the Devanagari depth once and every rule in it draws there */}
            {rel.aspectedBy.length ? (
              <>
                Full <span lang="sa-Latn">dṛṣṭi</span> from{' '}
                <b>
                  <AbList list={rel.aspectedBy} varies={(q) => aspV.full.includes(q as PlanetId)} />
                </b>
                .{' '}
              </>
            ) : (
              <>
                <Part on={aspV.fullMayCome}>
                  No full <span lang="sa-Latn">dṛṣṭi</span> falls
                </Part>{' '}
                on{' '}
                <Part on={signVaries}>
                  <SignAb s={pos.sign} />
                </Part>
                .{' '}
              </>
            )}
            {rel.partialBy.length > 0 && (
              <>
                {/* one note on both focuses (W17): `Partial: Ju ¾ · Sa ¾ (listed, not drawn)`, the Bhāva focus's Partial
                    row in a sentence. The grades are the list grammar's units (`Units`), each graha in the sentence's
                    bold as the full dṛṣṭi's, each marked on its own where its grade varies; the parenthesis keeps its
                    ink and follows the last grade after a no-break space, one unbroken unit, so it stays on one line
                    with the last grade and never opens a line; `Partial:` holds its first grade by a no-break space
                    likewise, so it never ends a line alone */}
                Partial:{'\u00a0'}
                <Units
                  items={rel.partialBy.map((pa) => (
                    <Part key={pa.from} on={aspV.partial.includes(pa.from)}>
                      <b>
                        <Ab p={pa.from} /> {gradeText(pa.grade)}
                      </b>
                    </Part>
                  ))}
                />
                {'\u00a0'}
                <span className="nw">{`${PARTIAL_NOTE}.`}</span>
              </>
            )}
            {mayText && (
              <>
                {rel.partialBy.length > 0 && ' '}
                <span className="vy" title={ASPECT_MAY_TITLE} data-aspect-may="">
                  <Txt>{mayText}</Txt>
                </span>
                .
              </>
            )}
          </p>
        )}
      </section>
      <WhySection chart={chart} code={code} />
    </>
  )
}

/**
 * The latitude as written (`+0°12′34″ north of ecliptic`, the prototype's words, planetFacts `LATITUDE_SIDE_WORDS`): its
 * sign and side follow the figure as shown under the angle rule, so one that shows as `0°00′00″` (the Sun's, whose few
 * ten-thousandths of a second truncate away; the mean nodes') is unsigned and "on the ecliptic", never `+0°00′00″
 * north`. Figure and side share one line under every angle rule (two decimals: at most 173.6 px of the 190 px value
 * column, 162.8 in Devanagari figures). The side is one unbroken phrase after a word space, the row's one break
 * opportunity there (a copy reads `−0°04′48″ south of ecliptic`); its 5 px lead is that space and the figure's
 * trailing margin (overview.css `.pre-aside`), so a narrower column would drop the whole phrase to the next line, flush
 * with the value column (never `south of` / `ecliptic`). On an unknown birth time the day's range is `LatitudeDay`'s.
 */
function Latitude({ lat }: { lat: number }): React.JSX.Element {
  const { f } = useFig()
  const l = latitudeShown(lat, f)
  return (
    <>
      <span className="num pre-aside">{l.text}</span>{' '}
      <span className="t3 solo nw">{LATITUDE_SIDE_WORDS[l.side]}</span>
    </>
  )
}

/**
 * A graha's latitude over the birth day of an unknown time (S17-A5, U3 Unknown time): the engine's least and greatest
 * (`arcs.<P>.latLo`, `latHi`), each in the Latitude format, `+3°22′49″ to +4°07′09″` in the Varies mark, then the side
 * words, plain, where both ends share a side (none where they do not: the signs say it); one value, plain, where both
 * ends print alike at the angle rule (the Sun's few hundredths of a second, `0°00′00″ on the ecliptic`); `undetermined`
 * where the arc has no range (the renderer mock's).
 */
function LatitudeDay({ arc }: { arc: GrahaArc | undefined }): React.JSX.Element {
  const { f } = useFig()
  if (arc?.latLo === undefined || arc.latHi === undefined) return <Undetermined />
  // W14's comparison of the two ends as written (planetFacts `latitudeVaries`): the figure, then the side
  const v = latitudeVaries(arc, f)
  if (!v.figure) return <Latitude lat={arc.latLo} />
  const lo = latitudeShown(arc.latLo, f)
  const hi = latitudeShown(arc.latHi, f)
  // the mark inside the figures' box, so their trailing margin (`.pre-aside`) stays outside its rule
  return (
    <>
      <span className="num pre-aside">
        <Part on>
          {lo.text} to {hi.text}
        </Part>
      </span>
      {!v.side && (
        <>
          {' '}
          <span className="t3 solo nw">{LATITUDE_SIDE_WORDS[lo.side]}</span>
        </>
      )}
    </>
  )
}

/**
 * One avasthā as a Sanskrit term in the names module's Sanskrit mode, every scheme alike (planetFacts `avasthaWord`:
 * the engine's Dīptādi states have no English names), the scheme and the English word in `title`. A Dīptādi state whose
 * deciding clause is this app's construction, which the engine holds UNVERIFIED (Phaladīpikā's varga test: Śānta,
 * Khala; jaimini-misc §11.3.9 Q6), carries the shared Unverified tag after its name, the reason in the tag's title
 * (W6: never a plain fact, the inspector included), as the Strength view's Avasthā card tags its rows. A state the
 * engine marks `restsOnVargaTest` (jaimini-misc §11.3.1: decided by another clause, e.g. a Śakta in a neutral's sign,
 * where the test's other verdict would give another state) is tagged too, its reason the scheme's. One helper decides
 * the tag and its reason on both surfaces (model/jaiminiView `deeptadiUnverifiedReason`). Name and tag are
 * one unbroken unit (`nw`), so the tag never opens a line alone. `on`: the unknown birth time decides the state (its own
 * key, planetFacts `avasthaVaryKey`): the name alone is greyed and dotted (`Part`, its scheme kept in the title before
 * the "varies" words); the tag after it is no fact the birth time decides and keeps its ink, with no rule under the
 * space before it.
 */
function AvasthaName({ a, mode, on }: { a: AvasthaFact; mode: LabelMode; on: boolean }): React.JSX.Element {
  const w = avasthaWord(a, mode)
  const uv = a.kind === 'deeptadi' ? deeptadiUnverifiedReason(a.state, a.scheme) : undefined
  const name = (
    <Part on={on} title={w.title}>
      <Nm mode={w.mode}>{w.text}</Nm>
    </Part>
  )
  if (!uv) return name
  return (
    <span className="nw">
      {name}
      <span className="uv" title={uv}>
        {' '}
        <Badge kind="unverified">Unverified</Badge>
      </span>
    </span>
  )
}

const YUDDHA_RULE: Record<NonNullable<ReturnType<typeof yuddhaOf>>['rule'], string> = {
  northernLatitude: 'northern latitude',
  lesserLongitude: 'lesser longitude',
  higherLongitude: 'higher longitude',
  brightness: 'brightness',
  venusAlwaysWins: 'Venus always wins',
}

/**
 * The Moon porthole at 56 px (MoonDisc's geometry), with the dark theme's glow (DESIGN §5: the hero's glow is U3's): a
 * known birth time's only (on an unknown time a disc lit at one moment is the noon figure, U3 §3.1).
 */
function MoonHero({ phase }: { phase: NonNullable<ChartResult['bodies']['Mo']['phase']> }): React.JSX.Element {
  const size = 56
  const c = size / 2
  // The glow needs room: the disc is drawn at size − 8 inside the 56 px box.
  const inner = size - 8
  const off = (size - inner) / 2
  const d = moonLitPath(phase, inner)
  return (
    <svg className="orb moon-hero" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Moon at birth: ${moonPhaseText(phase)}`}>
      <defs>
        <radialGradient id="ins-moon-glow">
          <stop offset=".62" className="glow-a" />
          <stop offset="1" className="glow-b" />
        </radialGradient>
        <filter id="ins-moon-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>
      <circle className="moon-glow" cx={c} cy={c} r={c} fill="url(#ins-moon-glow)" />
      <g transform={`translate(${off} ${off})`}>
        <circle className="mdisc" cx={inner / 2} cy={inner / 2} r={moonDiscRadius(inner)} />
        <path className="lit moon-glow" d={d} filter="url(#ins-moon-blur)" opacity=".7" />
        <path className="lit" d={d} />
      </g>
    </svg>
  )
}

/**
 * The combustion dial (the prototype's `sunDial`): the Sun at the centre, the orb as a dotted ring, the graha at its
 * distance from the Sun on the side it lies (east or west), clamped just outside the ring. On an unknown time (`day`,
 * U3 §3.1) no working-moment dot: the day's e as a capsule from its least to its greatest value (T1-10's form, IR-SKY
 * §3.9), each end placed and clamped as the dot is, two where the day passes opposition (e ±180°, the clamped ends of
 * both sides); no graha mark while the range is computing or undetermined. Its accessible name says which.
 */
function SunDial({ code, distance, orb, east, day }: { code: PointId; distance: number; orb: number; east: boolean; day: SunDay | null }): React.JSX.Element {
  const { f, n } = useFig()
  const size = 56
  const c = size / 2
  const R = size / 2 - 6
  const K = 1.35
  // the x of a signed elongation (east positive), clamped just outside the orb ring
  const xOf = (k: number): number => c + Math.max(-K, Math.min(K, k)) * R * 0.78
  const r1 = (v: number): number => Math.round(v * 10) / 10
  const name = pointEnglish(code)
  const orbWords = `combustion orb ${n(orb)} degrees`
  let mark: React.ReactNode = null
  let label: string
  if (!day) {
    mark = <circle className="dial-graha" cx={r1(xOf((distance / orb) * (east ? 1 : -1)))} cy={c} r="3" />
    label = `${name} ${angleSpoken(distance, f, { unit: 'dm' })} from the Sun; ${orbWords}`
  } else if (day.kind === 'range') {
    const lo = wrap180(day.e.lo) / orb
    const hi = wrap180(day.e.hi) / orb
    const spans: [number, number][] = day.abs.hi === 180 ? [[lo, K], [-K, hi]] : [[lo, hi]]
    mark = spans.map(([a, b], i) => {
      const x1 = r1(Math.min(xOf(a), xOf(b)))
      const x2 = r1(Math.max(xOf(a), xOf(b)))
      return <rect key={i} className="dial-graha" x={r1(x1 - 3)} y={c - 3} width={r1(x2 - x1 + 6)} height="6" rx="3" />
    })
    label = `${name} ${angleSpoken(day.abs.lo, f, { unit: 'dm' })} to ${angleSpoken(day.abs.hi, f, { unit: 'dm' })} from the Sun over the birth day; ${orbWords}`
  } else label = `${name}: the distance from the Sun ${day.kind === 'computing' ? 'is computing' : 'is undetermined'}; ${orbWords}`
  return (
    <svg className="orb" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      <circle className="disc" cx={c} cy={c} r={R} />
      <circle className="dial-orb" cx={c} cy={c} r={r1(R * 0.78)} />
      <line className="dial-axis" x1={c - R + 3} x2={c + R - 3} y1={c + 0.5} y2={c + 0.5} />
      <circle className="dial-sun" cx={c} cy={c} r="4.5" />
      {mark}
    </svg>
  )
}

// ---------------------------------------------------------------------------------------------------
// "Why <nakṣatra> <pāda>?"
// ---------------------------------------------------------------------------------------------------

function Op({ children }: { children: string }): React.JSX.Element {
  return <span className="op">{children}</span>
}

/**
 * The equation's sign: `=` when the shown figures close exactly, else "approximately equals". The ≈ (U+2248) is drawn
 * as two strokes, since the bundled Inter subset has no glyph for it (as with the arrow below); its words are
 * visually hidden for screen readers.
 */
function Eq({ holds }: { holds: boolean }): React.JSX.Element {
  if (holds) return <Op>=</Op>
  return (
    <span className="op">
      <svg className="why-approx" width="8" height="7" viewBox="0 0 8 7" aria-hidden="true" focusable="false">
        <path d="M.75 2.4C1.85 1.25 2.9 1.25 4 2.1s2.15.85 3.25-.3M.75 5.4C1.85 4.25 2.9 4.25 4 5.1s2.15.85 3.25-.3" />
      </svg>
      <span className="visually-hidden"> approximately equals </span>
    </span>
  )
}

/**
 * An equation as its terms (`.tm`, unbroken): an operand with the operator before it, the result with its = or ≈. The
 * line may break only between terms (a `<wbr>` each), so it never ends on an operator or leaves a result alone.
 */
function EqTerms({ terms }: { terms: readonly React.ReactNode[] }): React.JSX.Element {
  return (
    <>
      {terms.map((t, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          <span className="tm">{t}</span>
        </Fragment>
      ))}
    </>
  )
}

function Arrow(): React.JSX.Element {
  return (
    <span className="op">
      <Icon name="arrowr" size={10} className="why-arw" />
      <span className="visually-hidden"> gives </span>
    </span>
  )
}

/**
 * A picked Viṃśottarī seed's lord as the Why step names it: the graha as the inspector writes one (`GrahaShort`: `Ke`,
 * in Devanagari `केतु`), then its name as the Daśā view's note and the time bar's title name the seed (model/
 * dashaCandidates `seedLordName`: `Ketu`) where it is not the same word (`Ke (Ketu)`; in Devanagari `केतु` alone).
 */
function SeedLord({ row }: { row: DashaCandidateRow }): React.JSX.Element {
  const { display, mode } = useApp()
  const p = row.c.seedLord as PlanetId
  const name = seedLordName(row, mode)
  const short = namesOnly(mode, display) ? grahaName(p, mode) : pointAbbr(p, display)
  return (
    <b className="nw">
      <GrahaShort p={p} />
      {name !== short && (
        <>
          {' '}
          (<Nm>{name}</Nm>)
        </>
      )}
    </b>
  )
}

function WhySection({ chart, code }: { chart: ChartResult; code: PointId }): React.JSX.Element | null {
  const { display, mode } = useApp()
  const { n, numerals, f } = useFig()
  // The quarter's word where the derivation states a value (the result and the ruler's labels): the Pañcāṅga's, in the
  // label mode's script (`pāda`, `पाद`); the question lines are the UI's IAST prose in every mode (U3.md §3 Why).
  const w = connectivesOf(mode)
  const pos = pointPos(chart, code)
  const nak = pos.nakshatra
  // The arc into the nakṣatra (its start is the fixed 13°20′ grid), shown under the display's angle rule; the
  // percentage is the engine's fraction cut to 0.01 % (`formatPercent`, the Daśā view's seed line: one quantity, one
  // precision), and `=` only when the shown arc gives it (`fractionHolds`).
  const elapsed = pos.lon - nak.index * NAK_SPAN
  const pct = formatPercent(nak.fraction, 2, numerals)
  const body = code === 'As' ? null : chart.bodies[code]
  const ay = chart.ayanamsa
  // An unknown birth time (UT-6): the Viṃśottarī seed is the Moon's nakṣatra at a birth time not known, so no seed is
  // derived here (the Daśā view offers the day's candidates); the derivation is the working moment's.
  const seedVaries = factVaries(chart, 'dashas.vimshottari')
  const seed = code === 'Mo' && !seedVaries ? vimshottariSeed(chart) : null
  // The seed the Daśā view draws once one is picked (W10: every surface names the picked seed; the one store the view,
  // the time bar's chain and the period inspector read, model/dashaCandidates `useDashaSeed`)
  const picked = useDashaSeed(chart, 'vimshottari')
  // An unknown birth time (R-K): every step of the derivation states one moment's figure (the working moment's
  // longitude, its arc into the nakṣatra, the seed's balance), so none is shown; the Moon keeps the one line that states
  // no value, the Viṃśottarī seed and where the day's candidates are, named once one is picked.
  if (chart.unknownTime)
    return code === 'Mo' && seedVaries ? (
      <section className="ins-sec">
        <SecHead note="time unknown">
          <span lang="sa-Latn">Viṃśottarī</span> seed
        </SecHead>
        <ol className="why">
          <li className="why-step" data-unknown="seed" data-seed={picked.row ? picked.row.c.seedLord : undefined}>
            <span className="n">{n(1)}</span>
            <div>
              <div className="q t3">
                {picked.row === null || picked.state.kind !== 'choose' ? (
                  <>
                    The <span lang="sa-Latn">Viṃśottarī</span> seed varies with the birth time: the <span lang="sa-Latn">Daśā</span> view lists the day’s candidates.
                  </>
                ) : (
                  // a seed is picked: the line names it as the time bar's chain does (model/dashaCandidates
                  // `pickedSeedChain`: the seed lord, `one of 2` Viṃśottarī seeds of the day), the lord as every
                  // graha in the inspector (`GrahaShort`), its name after it where that adds one (`Ke (Ketu)`; in
                  // Devanagari the name alone)
                  <>
                    The <span lang="sa-Latn">Viṃśottarī</span> seed varies with the birth time; the <span lang="sa-Latn">Daśā</span> view draws seed{' '}
                    <SeedLord row={picked.row} />, {picked.state.rows.length > 1 ? <>one of <span className="num">{n(picked.state.rows.length)}</span> for the day</> : 'the one seed of the day'}.
                  </>
                )}
              </div>
            </div>
          </li>
        </ol>
      </section>
    ) : null
  // Step numbers: the ayanāṃśa step exists only for a body (the Lagna has no tropical longitude in the table).
  const stepNak = body ? 2 : 1
  return (
    <section className="ins-sec">
      <SecHead note="derivation">
        Why <NakName index={nak.index} /> <span className="num">{n(nak.pada)}</span>?
      </SecHead>
      <ol className="why">
        {body && (
          <li className="why-step">
            <span className="n">{n(1)}</span>
            <div>
              <div className="q">
                <Txt>{`Sidereal = tropical − ${ayanamsaName(ay.mode)} ayanāṃśa (true)`}</Txt>
              </div>
              <div className="eq">
                <EqTerms
                  terms={[
                    <Deg key="t" value={body.tropicalLon} unit="dms" kind="lon" />,
                    <Fragment key="a">
                      <Op>−</Op>
                      <Deg value={ay.trueDeg} unit="dms" />
                    </Fragment>,
                    <Fragment key="r">
                      <Eq holds={equationHolds(body.tropicalLon, ay.trueDeg, body.lon, f)} />
                      <Deg value={body.lon} unit="dms" kind="lon" bold className="num res" />
                    </Fragment>,
                  ]}
                />
              </div>
            </div>
          </li>
        )}
        <li className="why-step">
          <span className="n">{n(stepNak)}</span>
          <div>
            <div className="q">
              <Txt>{`Nakṣatra ${n(nak.index + 1)} spans ${padaBoundaryText(nak.index * 4, numerals)}–${padaBoundaryText(nak.index * 4 + 4, numerals)}; each pāda is ${n('3°20′')}`}</Txt>
            </div>
            <div className="eq">
              <EqTerms
                terms={[
                  <Deg key="e" value={elapsed} unit="dms" />,
                  <Fragment key="d">
                    <Op>÷</Op>
                    <span className="num">{n('13°20′')}</span>
                  </Fragment>,
                  <Fragment key="r">
                    <Eq holds={fractionHolds(elapsed, nak.fraction, f)} />
                    <b className="num res">{pct}</b>
                  </Fragment>,
                  <Fragment key="p">
                    <Arrow />
                    {/* a value: its term in the label mode's script, the Pañcāṅga's word (`pāda`, `पाद`) */}
                    <b className="res">
                      <span lang={w.termLang}>{w.pada}</span> <span className="num">{n(nak.pada)}</span>
                    </b>
                  </Fragment>,
                ]}
              />
            </div>
            <PadaRuler chart={chart} code={code} />
          </div>
        </li>
        {seed && (
          <li className="why-step">
            <span className="n">{n(stepNak + 1)}</span>
            <div>
              <div className="q">
                Seeds <span lang="sa-Latn">Viṃśottarī</span>: <NakName index={nak.index} />
                <Arrow />
                <b>
                  <Ab p={seed.lord} />
                </b>
                , <span className="num">{n(seed.years)}</span> years
              </div>
              <div className="eq">
                <EqTerms
                  terms={[
                    <Fragment key="f">
                      (<span className="num">{n(1)}</span>
                      <Op>−</Op>
                      <span className="num">{n(shownElapsed(seed).toFixed(4))}</span>)
                    </Fragment>,
                    <Fragment key="y">
                      <Op>×</Op>
                      <span className="num">{n(seed.years)}</span> y
                    </Fragment>,
                    <Fragment key="r">
                      <Eq holds={seedEquationHolds(seed)} />
                      <b className="num res">{n(formatDashaDuration(seed.balanceYears, seed.yearDays))}</b>
                    </Fragment>,
                  ]}
                />
              </div>
              <div className="eq">
                <span className="t3">
                  balance; <Ab p={seed.lord} /> <abbr title="Mahādaśā">MD</abbr> ends
                </span>{' '}
                {/* as the Daśā tree and the period inspector print this MD's end: the daśā display zone and date format */}
                <span className="num">{dashaDate(seed.firstMd.endJdUt, dashaZone(chart), display)}</span>
              </div>
            </div>
          </li>
        )}
      </ol>
    </section>
  )
}

/**
 * The pāda ruler (the prototype's): a 256 px band of the four pādas, the focus pāda lit, the graha's marker (and the
 * Lagna's, when it shares the nakṣatra) running unbroken through it; a pāda label a marker would pierce moves to the
 * half of its band the marker leaves free (centre, then left, then right), at least 3 px clear.
 */
/** The pāda ruler's designed width; narrower where its column is (drawn at the column's width, never scaled down). */
const RULER_W = 256
/** The ruler's pāda labels (`.pr-t`): 10 px, the data floor (SCOPE I4). */
const PR_T = 10

function PadaRuler({ chart, code }: { chart: ChartResult; code: PointId }): React.JSX.Element {
  const { display, mode } = useApp()
  const { n, numerals, script } = useFig()
  const lang = script === 'hi' ? langOf('hi') : undefined
  // The labels' term as the result writes it (`pāda 1`, `पाद 1`), measured as drawn (the UI face's Devanagari fallback).
  const w = connectivesOf(mode)
  const pos = pointPos(chart, code)
  const nak = pos.nakshatra
  // Drawn 1:1 at its column's width (at most RULER_W): a viewBox scaled down by `max-width` would draw the 10 px labels
  // under the floor (8.79 px at 1280, the inspector's 250 px column).
  const ref = useRef<SVGSVGElement>(null)
  const [RW, setRW] = useState(RULER_W)
  useLayoutEffect(() => {
    const box = ref.current?.parentElement
    if (!box) return
    const read = (): void => {
      const cw = Math.floor(box.clientWidth)
      if (cw > 0) setRW(Math.min(RULER_W, cw))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(box)
    return () => ro.disconnect()
  }, [])
  const rx0 = 0.5
  const rx1 = RW - 0.5
  const RX = (f: number): number => rx0 + f * (rx1 - rx0)
  const r1 = (v: number): number => Math.round(v * 10) / 10
  const pi = nak.pada - 1
  const fx = RX(nak.fraction)
  const lag = code !== 'As' && chart.lagna.nakshatra.index === nak.index ? RX(chart.lagna.nakshatra.fraction) : null
  const marks = lag === null ? [fx] : [fx, lag]
  const labels = [0, 1, 2, 3].map((p) => {
    const lab = `${w.pada} ${n(p + 1)}`
    const lw = measureText(lab, PR_T, 500)
    const a = RX(p / 4) + 1
    const b = RX((p + 1) / 4) - 1
    const cx = [(a + b) / 2, a + 3 + lw / 2, b - 3 - lw / 2].find((x) => marks.every((m) => Math.abs(m - x) >= lw / 2 + 3)) ?? (a + b) / 2
    return { lab, cx, on: p === pi }
  })
  const ab = pointAbbr(code, display)
  return (
    <svg ref={ref} className="pada-ruler" width={RW} height="45" viewBox={`0 0 ${RW} 45`} role="img" aria-label={`${NAKSHATRA_NAMES[nak.index]!.iast}: four pādas; ${pointEnglish(code)} in pāda ${nak.pada}`}>
      <rect className="pr-band" x={rx0} y="14.5" width={rx1 - rx0} height="12" rx="2" />
      {[1, 2, 3].map((p) => {
        const x = Math.round(RX(p / 4)) + 0.5
        return <line key={p} className="pr-div" x1={x} x2={x} y1="15" y2="26" />
      })}
      <rect className="pr-on" x={r1(RX(pi / 4) + 1)} y="15.5" width={r1(RX(0.25) - rx0 - 2)} height="10" rx="1.5" />
      {labels.map((l) => (
        <text key={l.lab} className={`pr-t${l.on ? ' on' : ''}`} x={r1(l.cx)} y="23.5" textAnchor="middle" lang={w.termLang}>
          {l.lab}
        </text>
      ))}
      <line className="pr-m" x1={r1(fx)} x2={r1(fx)} y1="8" y2="31" />
      <circle className="pr-dot" cx={r1(fx)} cy="7" r="2.4" />
      <text className="pr-g" x={r1(fx - 5)} y="10" textAnchor="end" lang={lang}>
        {ab}
      </text>
      {lag !== null && (
        <>
          <line className="pr-m as" x1={r1(lag)} x2={r1(lag)} y1="11" y2="31" />
          <text className="pr-g as" x={r1(lag + 5)} y="10" lang={lang}>
            {pointAbbr('As', display)}
          </text>
        </>
      )}
      <text className="pr-ax" x="0" y="42">
        {padaBoundaryText(nak.index * 4, numerals)}
      </text>
      <text className="pr-ax" x={RW} y="42" textAnchor="end">
        {padaBoundaryText(nak.index * 4 + 4, numerals)}
      </text>
    </svg>
  )
}

// ---------------------------------------------------------------------------------------------------
// Bhāva
// ---------------------------------------------------------------------------------------------------

/**
 * The D1 bhāva. On an unknown birth time (W8, W14) each fact is marked by the engine's key of what it states, never the
 * focus whole: the house's sign follows the Lagna (`lagna`): the hero's sign and name, the lord, its sign, degrees and
 * combust flag (another lord stands elsewhere; `LordIn`, the Birth block's Lagna lord's form), the full and partial
 * dṛṣṭis on it, the Bhāva chip's and the note's sign; the cusps (`houses`): the madhya or sandhi, the Span, the lord's
 * bhāva, the occupants and the calita, and their chips; the sign's Sarvāṣṭaka (`ashtakavarga`). The house's number and
 * name, the system, the word `in`, the partial dṛṣṭis' `(listed, not drawn)` and the Sarvāṣṭaka mean (337/12 at every
 * birth time) never vary and keep their ink.
 */
function BhavaFocus({ chart, h }: { chart: ChartResult; h: number }): React.JSX.Element {
  const { display, mode } = useApp()
  const { n, script } = useFig()
  const vk = (...keys: readonly string[]): boolean => keys.some((k) => factVaries(chart, k))
  const signV = vk('lagna')
  const housesV = vk('houses')
  // The retrograde marker as the charts and the table write it (व in Devanagari), its word for a screen reader only
  // (`SrText`: left out of a selection, so a copy reads `SaR`, what is seen).
  const retroMark = (
    <sup className="mk-r">
      <span aria-hidden="true" lang={script === 'hi' ? langOf('hi') : undefined}>
        {markerText('retro', script) ?? 'R'}
      </span>
      <SrText> retrograde</SrText>
    </sup>
  )
  const f = houseFacts(chart, h)
  // whether a full dṛṣṭi may fall on the house at another hour where none falls at the working moment: the engine's
  // dṛṣṭi records read at the day's signs (`aspectsOnVary`; the house is no graha, so no caster is left out, and an open
  // house sign reads as any sign)
  const fullMayCome = f.full.length === 0 && aspectsOnVary(chart, f.sign, 'As', signV).fullMayCome
  const S = SIGN_NAMES[f.sign]!
  const bh = chart.houses.bhava
  /** `Cn 4°12′`: a cusp as its sign and in-sign degrees, under the display's angle rule. */
  const zd = (lon: number): React.JSX.Element => <SignPos lon={lon} />
  const sav = chart.ashtakavarga.sav[f.sign]
  const savMean = chart.ashtakavarga.sav.reduce((a, x) => a + x, 0) / 12
  const madhya = bh.madhyas?.[h - 1]
  const sandhiStart = bh.sandhis[h - 1] ?? 0
  const sandhiEnd = bh.sandhis[h % 12] ?? 0
  const sysName = bhavaSystemLabel(bh.system, bh.fallbackToPorphyry)
  const sameChalit = f.chalit.join() === f.occupants.join()
  // with no calita occupant, where the rāśi occupants go under the calita (`houses.chalit.bhavaOf`, a lookup)
  const movedOut = f.chalit.length
    ? []
    : f.occupants.flatMap((p) => {
        const to = chart.houses.chalit.bhavaOf[p]
        return to !== undefined && to !== h ? [{ p, to }] : []
      })
  return (
    <>
      <section className="ins-sec">
        <div className="hero">
          <div className="hnum" aria-hidden="true">
            {n(h)}
          </div>
          <div className="hero-t">
            <div className="nm">
              <span lang="sa-Latn">{BHAVA_NAME[h - 1]} bhāva</span>
              <span className="en">house {n(h)}</span>
            </div>
            <div className="pos">
              {/* the abbreviation, then the name; where the abbreviation is the whole name (`कर्क`), the name alone in its
                  own weight, as the Grahas table writes it (planetFacts signAbBeforeName). On an unknown time the sign
                  follows the Lagna: each flex item dotted and titled on its own (a rule stops at a flex item), the
                  sign said to vary once, after the last. Each mark is a child of the line (the abbreviation's around
                  its `.sg`), so the marks are siblings and draw one depth (W18, base.css `.vy`: the gloss `मिथुन` sets
                  0.42em for the line's three) */}
              {signAbBeforeName(f.sign, mode, display.labels.script) !== null && (
                <HeroVaries on={signV}>
                  <span className="sg">
                    <SignAb s={f.sign} />
                  </span>
                </HeroVaries>
              )}
              <HeroVaries on={signV}>
                <Nm>{signName(f.sign, mode)}</Nm>
              </HeroVaries>
              {mode !== 'hi' && (
                <HeroVaries on={signV}>
                  <Gloss>{S.devanagari}</Gloss>
                </HeroVaries>
              )}
              {signV && <SrText>{VARIES_SR}</SrText>}
            </div>
            <div className="pos-sub">
              {/* the madhya (the Lagna's own degree in bhāva 1) and the sandhis follow the Lagna, which the engine gives
                  no day range of: `undetermined` where the cusps vary (R-U), never the working moment's degree */}
              {madhya !== undefined ? 'madhya' : 'sandhi'} {housesV ? <Undetermined /> : zd(madhya ?? sandhiStart)} · <Txt>{sysName}</Txt>
            </div>
          </div>
        </div>
      </section>
      <section className="ins-sec">
        <dl className="kv">
          <dt>Lord</dt>
          {/* the lord follows the sign (`lagna`), its bhāva the cusps (`houses`), and so do its position and combust
              flag (another lord stands elsewhere), as the Birth block's Lagna lord (`LordIn`, one form for both) */}
          <dd>
            <LordIn chart={chart} lord={f.lord} signV={signV} combust />
          </dd>
          <dt>Occupants</dt>
          {/* the rāśi occupants of the house's sign, by the cusps' key, each with its degrees; on an unknown time without
              them (the working moment's, R-K: each graha's range over the day is its own focus's) */}
          <Dd v={housesV}>
            {f.occupants.length ? (
              <Units
                sep=","
                items={f.occupants.map((p) => (
                  <span key={p}>
                    <b>
                      <Ab p={p} />
                    </b>
                    {showsRetro(chart, p, display) && retroMark}
                    {!chart.unknownTime && (
                      <>
                        {' '}
                        <Deg value={chart.bodies[p].lon} kind="inSign" className="num t3 solo" />
                      </>
                    )}
                  </span>
                ))}
              />
            ) : (
              <Empty />
            )}
          </Dd>
          <dt>
            Full <Txt>dṛṣṭi</Txt>
          </dt>
          {/* the dṛṣṭis that fall on the house's sign, which follows the Lagna */}
          <Dd v={signV}>{f.full.length ? <AbList list={f.full} /> : <Empty />}</Dd>
          <dt>Partial</dt>
          {/* the grades follow the Lagna (the house's sign) and are marked as one list; the note after them never varies
              and keeps its ink, as the Sarvāṣṭaka's `mean 28.0` (W14: the row was dotted whole, the note included) */}
          <dd>
            {f.partial.length ? (
              <>
                {/* the Graha focus's note in a row (W17): `Ju ¾ · Sa ¾ (listed, not drawn)` under `Partial` */}
                <Part on={signV}>
                  <Units
                    items={f.partial.map((pa) => (
                      <span key={pa.from}>
                        <Ab p={pa.from} /> {gradeText(pa.grade)}
                      </span>
                    ))}
                  />
                </Part>
                <Aside nw>{PARTIAL_NOTE}</Aside>
              </>
            ) : (
              <Part on={signV}>
                <Empty />
              </Part>
            )}
          </dd>
          <dt>
            <Txt>Sarvāṣṭaka</Txt>
          </dt>
          <dd>
            {/* the sign's count by the Aṣṭakavarga's key; the mean (337/12) is the same at every birth time */}
            <Part on={vk('ashtakavarga')}>
              <SavPoints count={sav} />
            </Part>
            <Aside>{`mean ${n((Math.floor(savMean * 10) / 10).toFixed(1))}`}</Aside>
          </dd>
          <dt>Span</dt>
          <dd>
            {/* the dash travels with the start, so no line opens with it; `undetermined` as the madhya above */}
            {housesV ? (
              <Undetermined />
            ) : (
              <>
                {zd(sandhiStart)}
                {' – '}
                {zd(sandhiEnd)}
              </>
            )}
          </dd>
          <dt>
            <span lang="sa-Latn">Calita</span>
          </dt>
          {/* the calita occupants and their comparison with the rāśi's, by the cusps' key. W15: a value never opens with
              `—` and goes on in words (it read `— same as rāśi` on every empty house): with no calita occupant and no
              rāśi one there is nothing to compare, so the value is the one empty token alone; with rāśi occupants and no
              calita one, each graha is named with the bhāva it moves to (`Me moves to 10`) */}
          <Dd v={housesV}>
            {f.chalit.length ? (
              <>
                <AbList list={f.chalit} />
                <Aside>{sameChalit ? 'same as rāśi' : 'differs from rāśi'}</Aside>
              </>
            ) : movedOut.length ? (
              <Units
                sep=","
                items={movedOut.map((m) => (
                  <span key={m.p}>
                    <Ab p={m.p} /> moves to <span className="num">{n(m.to)}</span>
                  </span>
                ))}
              />
            ) : (
              <Empty />
            )}
          </Dd>
        </dl>
      </section>
      <section className="ins-sec">
        <SecHead>Related</SecHead>
        <div className="related">
          {/* one flex item per part, as the Graha focus's chips; on an unknown time each part that varies is marked by
              the key of the row it repeats (the sign: `lagna`; the lord's bhāva and the occupants: `houses`). Each chip a
              `.vy-line` (W18), so `Lord बु in 9` draws the lord's rule and the bhāva's on one row */}
          <span className="rchip vy-line">
            <span className="sw wash" aria-hidden="true" />
            <span lang="sa-Latn">Bhāva</span>
            {n(h)}
            <span className="k">
              <Part on={signV}>
                <SignAb s={f.sign} />
              </Part>
            </span>
          </span>
          <span className="rchip vy-line">
            <span className="k">Lord</span>
            <Part on={signV}>
              <Ab p={f.lord} />
            </Part>
            <span className="k">
              in <Part on={housesV}>{n(chart.houses.houseOf[f.lord])}</Part>
            </span>
          </span>
          {f.occupants.map((p) => (
            <span key={p} className="rchip vy-line">
              <span className="k">In</span>
              <Part on={housesV}>
                <Ab p={p} />
              </Part>
            </span>
          ))}
        </div>
        <p className="rel-note vy-line">
          {/* how the other charts show this bhāva follows the sync settings (display §9.3) */}
          {!display.sync.selection ? (
            <>Lit only in the chart it was chosen in.</>
          ) : display.sync.houseMapping === 'same-sign' ? (
            <>
              Every chart lights{' '}
              <Part on={signV}>
                <SignAb s={f.sign} />
              </Part>
              , the sign of the {ordinal(h)}.
            </>
          ) : (
            <>
              In the <span lang="sa-Latn">{CANDRA_NAME.iast}</span> and the vargas the {ordinal(h)} is counted from each chart’s own Lagna.
            </>
          )}
          {f.full.length === 0 && (
            <>
              {' '}
              {/* the Graha focus's sentence (W17: one wording for one fact; it read `No graha casts a full dṛṣṭi on Ge;
                  partial aspects are listed, not drawn.`, and `Partial aspects are listed, not drawn.` beside a full
                  list, where the Partial row above already says `(listed, not drawn)`). The sign follows the Lagna; the
                  sentence is marked where a full dṛṣṭi may fall at another hour (planetFacts `aspectsOnVary`: the
                  house's sign open with the Lagna, or a caster's sign open over the day), as the Graha focus marks it */}
              <Part on={fullMayCome}>
                No full <span lang="sa-Latn">dṛṣṭi</span> falls
              </Part>{' '}
              on{' '}
              <Part on={signV}>
                <SignAb s={f.sign} />
              </Part>
              .
            </>
          )}
        </p>
      </section>
    </>
  )
}

// ---------------------------------------------------------------------------------------------------
// Rāśi
// ---------------------------------------------------------------------------------------------------

/**
 * A house clicked in a chart: the D1 bhāva (full facts) when the chart is the rāśi chart with the natal lagna; in a varga,
 * or in the Candra lagna chart (houses counted from the Moon), the sign it falls in, with that chart's occupants.
 */
function HouseFocus({ chart, h, lagnaSign, chartId }: { chart: ChartResult; h: number; lagnaSign: number; chartId: string }): React.JSX.Element {
  const f = houseFocusKind(chart, h, lagnaSign, chartId)
  if (f.kind === 'bhava') return <BhavaFocus chart={chart} h={h} />
  return <RasiFocus chart={chart} sign={f.sign} varga={f.varga} house={h} fromMoon={f.fromMoon} chartId={chartId} />
}

/**
 * A sign: its name, its house counted from the lagna of the chart it was chosen in (the Moon's sign for the Candra
 * lagna chart), its lord and its occupants there (D1: also the full dṛṣṭis on it). `varga` null: a chart the inspector
 * cannot name (its house is then not counted).
 *
 * On an unknown birth time each part is marked by the key of the fact it states (U3 §3.1 "The Rāśi focus", R-K, W8):
 * the chart's lagna (`lagKey`: `lagna`, `vargas.<v>.As`, or the Moon's sign for the Candra lagna) decides a clicked
 * sign's house number and a clicked house's sign, lord and every row of it; the lord's house also follows the lord's
 * own sign key (`posKey`); each occupant its own, the grahas the day may bring in named in one marked aside
 * (`occupantsMayCome`, OCCUPANT_MAY_TITLE); each full dṛṣṭi by whether its grade can differ (`aspectsOnVary`); the
 * Sarvāṣṭaka by `ashtakavarga`, as the Bhāva focus.
 */
function RasiFocus(props: { chart: ChartResult; sign: number; varga: VargaKey | null; house?: number; fromMoon?: boolean; chartId?: string }): React.JSX.Element {
  const { chart, sign, varga, house, fromMoon = false, chartId } = props
  const { mode, display } = useApp()
  const { n } = useFig()
  const S = SIGN_NAMES[sign]!
  const v = varga ?? 'D1'
  const lag = fromMoon ? chart.bodies.Mo.sign : vargaLagna(chart, v)
  const h = house ?? (varga && lag !== null ? houseFrom(sign, lag) : null)
  const lord = signLord(sign)
  const occ = vargaOccupants(chart, v, sign)
  const lordSign = v === 'D1' ? chart.bodies[lord].sign : chart.vargas.charts[v]?.positions[lord]?.sign
  const lordH = lag !== null && lordSign !== undefined ? houseFrom(lordSign, lag) : null
  const f = v === 'D1' ? houseFacts(chart, houseFrom(sign, chart.lagna.sign)) : null
  const where = fromMoon ? 'from the Moon' : v === 'D1' ? 'from the Lagna' : `in ${v}`
  const lagV = factVaries(chart, fromMoon ? 'bodies.Mo.sign' : v === 'D1' ? 'lagna' : `vargas.${v}.As`)
  // a clicked house is that house at every birth time and its sign follows the lagna; a clicked sign the reverse
  const signV = house !== undefined && lagV
  const hV = house === undefined && lagV
  const posV = (p: PlanetId): boolean => factVaries(chart, v === 'D1' ? `bodies.${p}.sign` : `vargas.${v}.${p}`)
  const mayCome = signV ? [] : occupantsMayCome(chart, v, sign)
  const aspV = f ? aspectsOnVary(chart, sign, 'As', signV) : null
  // A house chosen in another chart lights a cell of every Overview chart (display §9.3, synchronised): under
  // `own-lagna` the same house number from each chart's own lagna (another sign than this one, as a rule), under
  // `same-sign` this sign. Each is named here (the D1, the Candra lagna, the Overview's varga slot; the chart it was
  // chosen in left out), so no wash lights a cell the inspector is silent on (U3-f item 11; QA: a D9 focus washed the
  // Candra lagna's 1st, Aq, unnamed); each greyed where the birth time decides that chart's lagna. A house chosen in
  // another view (the Vargas grid, `vg-…`) names the D1 cell only: the Candra lagna and the slot are the Overview's.
  // A slot drawing the Bhāveśa Web has no varga chart, so no slot cell (as Overview.tsx resolves the slot).
  const slotStored = display.ui.overviewSlot2
  const slotV: VargaKey | null = slotStored === 'bhavesha' ? null : slotStored !== 'moon' && slotStored !== 'D1' && chart.vargas.charts[slotStored] ? slotStored : 'D9'
  const slotLagna = slotV === null ? null : vargaLagna(chart, slotV)
  const mapping = display.sync.houseMapping
  const onOverview = chartId === undefined || chartId.startsWith('ov-')
  const linked =
    display.sync.selection && house !== undefined && (fromMoon || v !== 'D1')
      ? [
          { id: 'D1', name: 'D1', cell: linkedD1Cell(chart, sign, house, mapping), varies: factVaries(chart, 'lagna') },
          ...(fromMoon || !onOverview ? [] : [{ id: 'moon', name: CANDRA_NAME.iast, cell: linkedCell(chart.bodies.Mo.sign, sign, house, mapping), varies: factVaries(chart, 'bodies.Mo.sign') }]),
          ...(slotV === null || (!fromMoon && v === slotV) || slotLagna === null || !onOverview ? [] : [{ id: slotV, name: slotV, cell: linkedCell(slotLagna, sign, house, mapping), varies: factVaries(chart, `vargas.${slotV}.As`) }]),
        ]
      : null
  return (
    <>
      <section className="ins-sec">
        <div className="hero">
          {h !== null && (
            <div className="hnum" aria-hidden="true">
              <HeroVaries on={hV}>{n(h)}</HeroVaries>
            </div>
          )}
          <div className="hero-t">
            {/* a clicked house's sign follows the chart's lagna: each flex item marked on its own, said once after the
                last, as the Bhāva focus's sign line */}
            <div className="nm">
              <HeroVaries on={signV}>
                <Nm>{signName(sign, mode)}</Nm>
              </HeroVaries>
              {mode !== 'hi' && (
                <HeroVaries on={signV}>
                  <Gloss>{S.devanagari}</Gloss>
                </HeroVaries>
              )}
              {mode !== 'en' && <span className="en">{S.english}</span>}
              {signV && <SrText>{VARIES_SR}</SrText>}
            </div>
            {/* the chart this sign was chosen in is named once, here (the rows below carry no varga aside) */}
            {(h !== null || v !== 'D1') && (
              <div className="pos-sub">
                {h !== null ? (
                  <>
                    <Txt>Bhāva</Txt> <HeroVaries on={hV}>{n(h)}</HeroVaries> <Txt>{where}</Txt>
                    {hV && <SrText>{VARIES_SR}</SrText>}
                  </>
                ) : (
                  <Txt>{`${v} ${VARGA_IAST[v].iast}`}</Txt>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
      <section className="ins-sec">
        <dl className="kv">
          <dt>Lord</dt>
          <dd>
            <Part on={signV}>
              <b>
                <Ab p={lord} />
              </b>
            </Part>
            {lordH !== null && (
              <>
                {' '}
                in{' '}
                <Part on={lagV || posV(lord)}>
                  <span className="num">{n(lordH)}</span>
                </Part>
              </>
            )}
          </dd>
          <dt>Occupants</dt>
          <dd>
            {occ.length ? (
              <AbList list={occ} varies={(p) => signV || posV(p as PlanetId)} />
            ) : (
              <Part on={signV || mayCome.length > 0}>
                <Empty />
              </Part>
            )}
            {occ.length > 0 && mayCome.length > 0 && (
              <Facts
                lead
                items={[
                  <span key="j" className="nw" data-occupant-may="">
                    <span className="vy" title={OCCUPANT_MAY_TITLE}>
                      <AbList list={mayCome} /> at other birth times
                    </span>
                  </span>,
                ]}
              />
            )}
          </dd>
          {linked && (
            <>
              <dt>Also lit</dt>
              {/* one line per chart (`Units lines`), then the mapping's words on a line of their own */}
              <dd>
                <Units
                  lines
                  items={linked.map((l) => (
                    <span key={l.id} data-linked={l.id} data-sign={l.cell.sign} data-bhava={l.cell.bhava}>
                      <Part on={l.varies}>
                        <span className="nw">
                          <Txt>{l.name}</Txt> <Txt>bhāva</Txt> <span className="num">{n(l.cell.bhava)}</span> <SignAb s={l.cell.sign} />
                        </span>
                      </Part>
                    </span>
                  ))}
                />{' '}
                {/* `own Lagna` kept together (a no-break space): at the 190 px column the term fell alone onto a line */}
                <span className="t3 solo kv-line">
                  <Txt>{mapping === 'own-lagna' ? 'counted from each chart’s own\u00a0Lagna' : 'the same sign in each chart'}</Txt>
                </span>
              </dd>
            </>
          )}
          {f && (
            <>
              <dt>
                Full <Txt>dṛṣṭi</Txt>
              </dt>
              <dd>
                {f.full.length ? (
                  <AbList list={f.full} varies={(p) => signV || !!aspV?.full.includes(p as PlanetId)} />
                ) : (
                  <Part on={signV || !!aspV?.fullMayCome}>
                    <Empty />
                  </Part>
                )}
              </dd>
              <dt>
                <Txt>Sarvāṣṭaka</Txt>
              </dt>
              <dd>
                <Part on={factVaries(chart, 'ashtakavarga')}>
                  <SavPoints count={chart.ashtakavarga.sav[sign]} />
                </Part>
              </dd>
            </>
          )}
        </dl>
      </section>
    </>
  )
}

// ---------------------------------------------------------------------------------------------------
// Nothing focused
// ---------------------------------------------------------------------------------------------------

function NoFocus({ chart, hint }: { chart: ChartResult; hint: readonly HintRun[] }): React.JSX.Element {
  const { display } = useApp()
  const { n } = useFig()
  const zone = displayZone(chart.input, chart.time, display)
  const L = chart.lagna
  const lord = signLord(L.sign)
  const Mo = chart.bodies.Mo
  const ut = chart.unknownTime
  const vk = (...keys: string[]): boolean => keys.some((k) => factVaries(chart, k))
  const lagnaOpen = vk('lagna')
  // the times a birth time is answered by (the working moment, and the Moon's signs and nakṣatras: "born before …") on
  // the chart's birth clock, the clock the birth time is entered on and the header names, whatever
  // `display.format.timeZone` (SCOPE C130, as the Strands lane names each change); the birth pañcāṅga below keeps the
  // display zone. Each is read on its birth day (`until 07:04`, `05:52 +1d`)
  const birth = chartZone(chart.input, chart.time)
  const at = { zone: birth, day: birthDayOf(chart, birth), countryCode: chart.input.place.countryCode, time: chart.time }
  return (
    <>
      <section className="ins-sec">
        <div className="empty-well">
          <Icon name="target" size={14} />
          <p>
            {hint.map((r, i) =>
              typeof r === 'string' ? (
                <Fragment key={i}>{r}</Fragment>
              ) : (
                <span key={i} lang="sa-Latn">
                  {r.sa}
                </span>
              ),
            )}
          </p>
        </div>
      </section>
      <section className="ins-sec" data-sec="birth">
        <SecHead note={ut ? 'time unknown' : undefined}>Birth</SecHead>
        <dl className="kv">
          {ut && (
            <>
              {/* unknown-time UT-4: the chart is the working moment's (local noon, or sunrise where noon fails) */}
              <dt>Time</dt>
              {/* the working moment drops to the next line whole where the column is narrow, flush (`.pre-aside`) */}
              <dd data-unknown="time">
                <span className="pre-aside">unknown</span>{' '}
                <span className="t3 solo nw">
                  {/* the working moment on the header's and the banner's clock (its UTC echo), never the UT1 jdUt read as UTC */}
                  computed for {ANCHOR_WORDS[ut.anchorUsed]} <BirthTime jd={workingMomentJd(chart) ?? ut.workingJdUt} what="Working moment" {...at} />
                </span>
              </dd>
            </>
          )}
          <dt>
            <span lang="sa-Latn">Lagna</span>
          </dt>
          {/* R-K: on an unknown time the Lagna is its sign alone, never the working moment's `Ge 3°16′ Mṛgaśirā 3` (its
              degrees move through every sign over the day; the engine gives no range), marked by `lagna` where the
              engine leaves it open: one treatment with the Lagna focus's hero, its lord below (`LordIn`), the Bhāva 1
              hero and the special points' Lagna parts (U3 §3.1 "The Lagna's sign, one treatment") */}
          {ut ? (
            <dd data-unknown="lagna">
              <Part on={lagnaOpen}>
                <SignAb s={L.sign} />
              </Part>
            </dd>
          ) : (
            <dd>
              <SignPos lon={L.lon} />
              <Aside nw>
                <NakName index={L.nakshatra.index} /> <span className="num">{n(L.nakshatra.pada)}</span>
              </Aside>
            </dd>
          )}
          <dt>
            <span lang="sa-Latn">Lagna</span> lord
          </dt>
          {/* each part by what decides it, as the Bhāva focus's Lord row (`LordIn`, one form for both, W14): the lord and
              its position by the Lagna, its bhāva by the cusps; `in` keeps its ink (it was dotted with the row whole) */}
          <dd>
            <LordIn chart={chart} lord={lord} signV={lagnaOpen} />
          </dd>
          <dt>Moon</dt>
          {ut ? (
            // UT-8: the Moon's range over the birth day (the intake sheet's `Cn 16°28′ → Cn 28°23′`), never one degree.
            // W8: plain, as the graha hero's identical `over the birth day …` line: the range is the whole day's, the same
            // at every birth time, so it is never greyed or titled as the working chart's value (it was dotted and said
            // to change with the birth time). Its phrase follows it as the Time row's does (`.pre-aside`: it drops to
            // the next line whole, flush); the rows beneath state what the birth time decides, each with its time.
            <dd data-unknown="moon-arc">
              <span className="pre-aside">
                <ArcRange arc={ut.arcs.Mo} chart={chart} />
              </span>{' '}
              <span className="t3 solo nw">over the birth day</span>
            </dd>
          ) : (
            <dd>
              <SignPos lon={Mo.lon} />
              <Aside nw>
                <NakName index={Mo.nakshatra.index} /> <span className="num">{n(Mo.nakshatra.pada)}</span>
              </Aside>
            </dd>
          )}
          {ut && (
            <>
              {/* UT-5: the Moon's signs and nakṣatras over the day, in time order, each with the time it ends or begins */}
              <dt>Moon sign</dt>
              <dd data-unknown="moon-signs">
                <Alternatives list={ut.moonSigns} at={at} name={(s) => <SignAb s={s} />} />
              </dd>
              <dt>
                <Txt>Nakṣatra</Txt>
              </dt>
              <dd data-unknown="moon-nakshatras">
                <Alternatives list={ut.moonNakshatras} at={at} name={(k) => <NakName index={k} />} />
              </dd>
            </>
          )}
        </dl>
      </section>
      <SensitivitySection chart={chart} />
      <FlagsSection chart={chart} />
      <PointsSection chart={chart} />
      <section className="ins-sec" data-sec="panchanga">
        <SecHead>
          Birth <Txt>pañcāṅga</Txt>
        </SecHead>
        <PanchangaBlock chart={chart} zone={zone} />
      </section>
    </>
  )
}

/**
 * `station at 14:20`: a graha's station times over the birth day of an unknown time. Each answers "if born before …",
 * as a Moon-sign change does, so it is read on the chart's birth clock and the birth day on it, whatever
 * `display.format.timeZone` (SCOPE C137, as C130 reads the Birth block's times; the Grahas table's title reads it so).
 */
function StationsAt({ stations, chart }: { stations: readonly number[]; chart: ChartResult }): React.JSX.Element {
  const zone = chartZone(chart.input, chart.time)
  const at = { zone, day: birthDayOf(chart, zone), countryCode: chart.input.place.countryCode, time: chart.time }
  return (
    <>
      {stationWord(stations.length)} at{' '}
      {stations.map((jd, i) => (
        <Fragment key={jd}>
          {i > 0 && ', '}
          <BirthTime jd={jd} what="Station" {...at} />
        </Fragment>
      ))}
    </>
  )
}

/**
 * A graha's longitude over the day of an unknown birth time (UT-8, `Aq 17°16′ → Pi 2°29′`, the intake's form), as
 * planetFacts `arcShown` gives it: a graha that moves one way all day as its two ends in the order the day runs (a
 * retrograde graha and the mean nodes backwards, `Le 9°12′ → Le 9°05′`), with the shared SVG arrow between them (Icon
 * `arrowr`, as the intake's Live preview, the Grahas table's calita and the derivations draw it), never the text `→`,
 * which no bundled face has: it fell back to a system face of another weight and baseline (cohesion review); read
 * aloud, and copied, as "to". A graha that stations on the day as the span it covers, low to high with an en dash (no
 * one direction is true), then the station's time on the birth day's clock as an aside (`station at 14:20`).
 */
function ArcRange({ arc, chart, ...data }: { arc: GrahaArc; chart: ChartResult } & { [k: `data-${string}`]: string }): React.JSX.Element {
  const { display } = useApp()
  const { f } = useFig()
  const a = arcShown(arc, f, display.labels.script)
  if (a.kind === 'range' && a.lo === a.hi)
    // a station day whose span prints as one value (Jupiter, Chennai 28 May 1981: `Vi 6°51′ all day · station at
    // 00:06`, never `Vi 6°51′–Vi 6°51′`), as the Grahas table's title (planetFacts `arcText`)
    return (
      <>
        <span className="num nw" {...data}>
          {a.lo}
        </span>
        <Facts items={['all day', <StationsAt key="st" stations={a.stations} chart={chart} />]} />
      </>
    )
  if (a.kind === 'range')
    return (
      <>
        <span className="num nw" {...data}>
          {a.lo}–{a.hi}
        </span>
        {/* a further fact, set off by `·` (the one aside grammar): `Ge 10°02′–Ge 10°05′ · station at 14:20` */}
        <Facts lead items={[<StationsAt key="st" stations={a.stations} chart={chart} />]} />
      </>
    )
  // A path whose ends print the same (it moves under the display's least unit over the day) is its one value, `all day`
  // (U3 §3.1; `Ar 6°01′ to Ar 6°01′` said nothing a reader could use)
  if (a.from === a.to)
    return (
      <>
        <span className="num nw" {...data}>
          {a.from}
        </span>
        <Aside>all day</Aside>
      </>
    )
  // The word spaces on either side of the arrow are the arrow's own (overview.css `.rng-arw`: an atomic inline, kept as
  // drawn), so a greyed row's dotted rule, which never reaches into an atomic inline, ends at the ends' glyphs: as the
  // row's text they drew a stub of rule each side of the plain arrow (cohesion U3-q1 item 4). A copy reads ` to `.
  return (
    <span className="num nw" {...data}>
      {a.from}
      <span className="rng-arw">
        {' '}
        <Icon name="arrowr" size={10} />
        <span className="visually-hidden">to</span>{' '}
      </span>
      {a.to}
    </span>
  )
}

/**
 * A fact's values over the day of an unknown birth time (UT-5, in time order, tiling the day): each but the last with
 * the time it ends (`Cn until 13:40`), the last with the time it begins (`Le from 13:40`); one value is the whole day.
 */
function Alternatives<T>(props: {
  list: readonly { value: T; start: number; end: number }[]
  at: { zone: ReturnType<typeof displayZone>; day: string; countryCode: string | undefined; time: ChartResult['time'] }
  name: (v: T) => React.ReactNode
}): React.JSX.Element {
  const { list, at, name } = props
  if (list.length === 1) {
    return (
      <>
        {name(list[0]!.value)}
        <Aside>all day</Aside>
      </>
    )
  }
  return (
    <Units
      items={list.map((x, i) => (
        <span key={i} className="nw">
          {name(x.value)}{' '}
          <span className="t3 solo">
            {i < list.length - 1 ? 'until' : 'from'} <BirthTime jd={i < list.length - 1 ? x.end : x.start} {...at} />
          </span>
        </span>
      ))}
    />
  )
}

/**
 * The birth-time sensitivity strip (S1, astro-core §1.4): how far the recorded time is from the D1, D9 and D10 Lagna's
 * changes, before and after (`−28 min 25 s · +1 h 11 min 13 s`: the engine's edges, truncated to the second as the
 * chart's banner writes them, two units of the one list grammar), each edge's clock reading in its title, and whether
 * a change falls inside the birth-time window (the engine's status, in words: planetFacts `stripStatus`). The head
 * names the window as the chart's banner does (planetFacts `stripHead`: `assumed ±5 min` when it is the Settings
 * default, `recorded ±15 min` when the chart records it, W9). Absent on an unknown-time chart (no sensitivity: the
 * Birth block says what varies) and at a polar latitude (no Lagna fact).
 */
function SensitivitySection({ chart }: { chart: ChartResult }): React.JSX.Element | null {
  const { display } = useApp()
  const { numerals } = useFig()
  const s = chart.sensitivity
  const rows = stripFacts(chart)
  if (!s || rows.length === 0) return null
  const u = uncertaintyText(s.uncertaintySec, numerals)
  const clock = { clock: display.format.clock, numerals }
  // each edge is one unbroken unit, the first glued to the sign, the two set apart by the list grammar's ` · ` (`Units`:
  // the separator glued to the first, so no line opens with it); the line breaks between the two edges only where both
  // do not fit. The status is one unit on a line of its own (`.kv-line`), so every row reads in one shape, edges then
  // status, whichever line the edges end on (round 1 ended the D10 row's first line with `lasts` and orphaned `±5 min`
  // on a third line in Devanagari).
  const edge = (ms: number | null, wall: number | null, horizon: number | null, side: -1 | 1): React.JSX.Element => {
    const cls = 'num nw'
    if (ms === null) {
      return <span className={cls}>{horizon === null ? '—' : `${side < 0 ? 'over −' : 'over +'}${spanText(horizon, numerals)}`}</span>
    }
    const t = wall !== null ? `${side < 0 ? 'Began' : 'Changes'} at ${wallClockText(wall, clock)}${dayOffsetText(wallDayOffset(s, wall))}` : fromRecordedTimeText(ms, numerals)
    return (
      <span className={cls} title={t}>
        {side < 0 ? '−' : '+'}
        {spanText(ms, numerals)}
      </span>
    )
  }
  return (
    <section className="ins-sec" data-sec="sensitivity">
      <SecHead note={stripHead(s, u)}>Birth time</SecHead>
      <dl className="kv sens">
        {rows.map((r) => {
          const status = stripStatus(r.status, s, u)
          return (
            <Fragment key={r.varga}>
              <dt>
                {r.varga} <span lang="sa-Latn">Lagna</span>
              </dt>
              <dd data-varga={r.varga} data-status={r.status}>
                <Units
                  items={[
                    <Fragment key="prev">
                      <b>
                        <SignAb s={r.value} />
                      </b>{' '}
                      {edge(r.prevMs, r.prevWallMs, r.horizonMs, -1)}
                    </Fragment>,
                    edge(r.nextMs, r.nextWallMs, r.horizonMs, 1),
                  ]}
                />
                {status !== null && (
                  <>
                    {' '}
                    <span className="t3 solo kv-line" data-status-words="">
                      <Txt>{status}</Txt>
                    </span>
                  </>
                )}
              </dd>
            </Fragment>
          )
        })}
      </dl>
    </section>
  )
}

/**
 * A cancelled Kuja reading's title: each cancellation the engine lists for it in S3's copy (model/compare `ruleCopy`:
 * the rule's label and its source, `Mars in Leo or Aquarius (B. V. Raman, Muhurtha (1948), p. 100)`), never the engine's
 * rule ID. A rule S3 has no copy for falls back to the engine's own source string for it.
 */
function kujaCancelTitle(ids: readonly string[], k: ChartResult['kuja']): string {
  const parts = ids.map((id) => {
    try {
      const c = ruleCopy(id)
      return `${c.label} (${c.source})`
    } catch {
      return k?.cancellations.find((c) => c.ruleId === id)?.source ?? 'a cancellation turned on in Settings'
    }
  })
  return `Cancelled: ${parts.join('; ')}`
}

/**
 * The shared Unverified tag after a yoga or one of its instances (W6: an item the engine flags unverified is never shown
 * as a plain fact; the Yogas list tags its row the same way), the reason in its title (model/yogas `FLAG_SENTENCES`).
 * The word space before it is its own (overview.css `.uv`), as the special points' tag.
 */
function YogaUnverified({ flags }: { flags: readonly YogaFlag[] }): React.JSX.Element {
  return (
    <span className="uv" title={yogaFlagsTitle(flags)}>
      {' '}
      <Badge kind="unverified">Unverified</Badge>
    </span>
  )
}

/**
 * The Flags line's title on an unknown birth time on which the engine decides every yoga over the birth day, so the line
 * is complete: what the list is (W17: no dotted item is listed, so no word for one). The line states no count on any
 * chart, so it adds none here either: a bare `not counted` after the last yoga read as if that yoga were not counted
 * (lead review, w2c 551).
 */
const DECIDED_DAY_TITLE = 'The birth time is unknown: these yogas are present at every birth time of the day, and no other is.'

/**
 * The flags (S1): the yogas present by name in the Yogas list's order (each family once, with its instances' grahas; a
 * minor one marked so), the Kuja reading from each reference point in words, and the functional role chips with the
 * grahas that carry them. No score anywhere (core@1 grades nothing). On an unknown-time chart the yogas line names the
 * yogas present at every birth time of the day and ends in one `undetermined` for those the birth time decides (W17),
 * and each Kuja reading and the role chips the birth time decides are greyed.
 */
function FlagsSection({ chart }: { chart: ChartResult }): React.JSX.Element | null {
  const { mode } = useApp()
  const { n } = useFig()
  const vk = (...keys: string[]): boolean => keys.some((k) => factVaries(chart, k))
  const yogas = flagYogas(chart)
  const undetermined = yogasUndetermined(chart)
  const kuja = kujaRows(chart.kuja)
  const chips = functionalChips(chart)
  if (!chart.yogas && !chart.kuja && !chart.functional) return null
  const sm = mode === 'hi' ? 'hi' : 'iast'
  return (
    <section className="ins-sec" data-sec="flags">
      <SecHead>Flags</SecHead>
      <dl className="kv flags">
        {chart.yogas && (
          <>
            <dt>
              <Txt>Yogas</Txt>
            </dt>
            {yogas.length === 0 && !undetermined ? (
              // nothing present, and the engine decides every item over the day: the empty list holds at every birth time
              <dd>
                <Empty />
              </dd>
            ) : (
              <dd data-flags="yogas" title={chart.yogas.presentCount === null && !undetermined ? DECIDED_DAY_TITLE : undefined}>
                <Units
                  lines
                  items={[
                    ...yogas.map((y) => {
                      // One formatter for an instance on both surfaces (W1, model/yogas `instanceLabel`): the family's name
                      // in the label mode's Sanskrit script (S2's names, S2.md §6.1), each instance's grahas from the
                      // engine's key, written by `GrahaShort` as the Yogas list writes them (the abbreviation in the Latin
                      // label modes, the name in Devanagari: `राज चन्द्र–बुध`, never `राज चं–बु`) and joined by its `sep`.
                      const labels = y.items.map((it) => instanceLabel(it, mode))
                      const name = labels[0]!.name
                      return (
                        // the item may break after an instance's comma (each instance one unit): `Dhana Mo–Ma, Mo–Sa, …`
                        // as one unbroken unit ran past the inspector's edge. Every item listed is a fact of every birth
                        // time (planetFacts `flagYogas`, W17), so none is marked; an Unverified tag and the `minor` word
                        // keep their own inks.
                        <span key={y.id} data-yoga={y.id}>
                          {y.familyFlags.length > 0 ? (
                            // a tag that qualifies every instance follows the family's name, never the last instance
                            <span className="nw">
                              <Nm mode={name.script}>{name.text}</Nm>
                              <YogaUnverified flags={y.familyFlags} />
                            </span>
                          ) : (
                            <Nm mode={name.script}>{name.text}</Nm>
                          )}
                          {yogaPerInstance(y.id) && (
                            <>
                              {' '}
                              <span className="t2">
                                {labels.map((l, i) => (
                                  <Fragment key={y.items[i]!.key}>
                                    {i > 0 && ', '}
                                    <span className="nw" data-instance={y.items[i]!.key}>
                                      {l.grahas.map((p, j) => (
                                        <Fragment key={p}>
                                          {j > 0 && l.sep}
                                          <GrahaShort p={p} />
                                        </Fragment>
                                      ))}
                                      {y.instanceFlags[i]!.length > 0 && <YogaUnverified flags={y.instanceFlags[i]!} />}
                                    </span>
                                  </Fragment>
                                ))}
                              </span>
                            </>
                          )}
                          {y.minor && (
                            <>
                              {' '}
                              <span className="t3 solo">minor</span>
                            </>
                          )}
                        </span>
                      )
                    }),
                    // W17: the items whose presence the birth time decides (model/yogas `presenceVaries`) are not listed;
                    // they are one `undetermined`, last, in the shared varies mark (W16: the dotted rule and the
                    // unknown-time title). The title is the one every `undetermined` takes, Compare's and the Kuja
                    // readings' below (model/compare `UNDETERMINED_TITLE`: what the moments of the day do), never
                    // VARIES_TITLE, which calls it the working chart's value: it is none (cohesion U3-q2 item 2). The
                    // reason is a further fact, set off by `·` (the one aside grammar, U3.md §3), in its plain aside ink:
                    // it explains the mark and does not vary with the birth time (cohesion U3-q1 item 3). The reason
                    // says in words what the rule says, so no ", varies with birth time" is added for a screen reader.
                    undetermined ? (
                      <span key="undetermined" data-yogas-undetermined="">
                        <span className="vy" title={UNDETERMINED_TITLE}>
                          undetermined
                        </span>
                        <Facts lead items={['the birth time is unknown']} />
                      </span>
                    ) : null,
                  ]}
                />
              </dd>
            )}
          </>
        )}
        {kuja.length > 0 && (
          <>
            <dt>
              <Txt>Kuja</Txt>
            </dt>
            {/* Each reading is the engine's own over the day (compatibility §4.3, three-valued): on an unknown time the
                Lagna's is undetermined and the Moon's and Venus's hold all day unless the engine says otherwise, so the
                readings the time decides are greyed one by one (the `kuja` key stands for the Lagna's, unknown-time
                UT-7), never the Moon's certain reading with them. */}
            <dd>
              <Units
                lines
                items={kuja.map((k) => {
                  // the reference as S3's Kuja table names it (model/compare `referenceName`): the Lagna by its Sanskrit
                  // name, the Moon and Venus as grahas, each in the label mode (`Candra`, `चन्द्र`; `Moon` in English)
                  const ref = referenceName(k.ref, mode)
                  return (
                    // a reading may break between its parts (`from Moon:` · the state · `(Ma in 7)`), never inside one.
                    // Only the state the birth time decides is greyed, dotted, titled and said (`Part`), as the Yogas row
                    // above greys its value alone: the reference (`from Lagna:`) never varies and keeps its inks, as in
                    // a certain reading (the whole reading was dotted from `from` on). Its title is the one Compare's Kuja
                    // table gives the same reading (`UNDETERMINED_TITLE`, W16): `undetermined` and `present; cancelled at
                    // some birth times` are what the moments of the day disagree on, no value of the working chart
                    <span key={k.ref} data-kuja={k.ref} data-state={k.state} title={!kujaVaries(k.state) && k.cancelledBy.length ? kujaCancelTitle(k.cancelledBy, chart.kuja) : undefined}>
                      <span className="nw">
                        <span className="t3 solo">from</span>{' '}
                        <span lang={ref.lang} className={ref.lang === 'sa-Deva' ? 'kref deva' : 'kref'} title={ref.other}>
                          {ref.text}
                        </span>
                        :
                      </span>{' '}
                      <span className="nw" data-kuja-state="">
                        <Part on={kujaVaries(k.state)} vyTitle={UNDETERMINED_TITLE}>
                          {KUJA_STATE_WORDS[k.state]}
                        </Part>
                      </span>
                      {k.state !== 'undetermined' && k.houses.length === 1 && (
                        <>
                          {' '}
                          {/* Mars as the yoga instances above it write a graha (`GrahaShort`, W1: one form per label
                              mode in the whole block): `(Ma in 7)`, in Devanagari `(मङ्गल in 7)`, never `(मं in 7)` */}
                          <span className="t3 solo nw">
                            (<GrahaShort p="Ma" /> in <span className="num">{n(k.houses[0]!)}</span>)
                          </span>
                        </>
                      )}
                    </span>
                  )
                })}
              />
            </dd>
          </>
        )}
        {chart.functional && (
          <>
            <dt>Roles</dt>
            <Dd v={vk('functional')}>
              {chips.length === 0 ? (
                <Empty />
              ) : (
                // inline chips, not flex items: a flex item copies as its own line (`Rājayoga-kāraka⏎Ma⏎, Ju`) and the
                // chip's gap fell before the list's comma (`Ma , Ju`); the parts and the chips are one word space apart
                <span className="roles">
                  {chips.map((c, i) => (
                    <Fragment key={c.flag.key}>
                      {i > 0 && ' '}
                      <span className="rchip" data-role={c.flag.key} title={c.flag.title}>
                        {/* the term in the label mode's Sanskrit script, as the yoga names above it (planetFacts `roleWord`) */}
                        <Nm className="k" mode={sm}>
                          {roleWord(c.flag, mode)}
                        </Nm>{' '}
                        {/* the grahas as the yoga instances above them and the Yogas view's Functional natures write
                            them (`GrahaShort`, W1): `Ma, Ju`, in Devanagari `मङ्गल, गुरु`, never `मं, गु` */}
                        {c.grahas.map((p, j) => (
                          <Fragment key={p}>
                            {j > 0 && ', '}
                            <GrahaShort p={p} />
                          </Fragment>
                        ))}
                      </span>
                    </Fragment>
                  ))}
                </span>
              )}
            </Dd>
          </>
        )}
      </dl>
    </section>
  )
}

/** points §12: the rules whose sources are unverified, said in each row's title and marked in the row (rule info). */
const POINT_UNVERIFIED = {
  indu: 'Unverified: the Uttara Kālāmṛta verse number for the kalā rule; remainder 0 counted as 12 in a primary text; the degree is the Moon’s (JHora convention).',
  bhrigu: 'Unverified: its primary source (the Bhṛgu-nāḍī tradition).',
  yogi: 'Unverified: Yogī, Avayogī and Duplicate Yogī in a primary text (these rules rest on JHora, PyJHora and secondary pages).',
  sphuta: 'Unverified: the verse (Phaladīpikā ch. 12 per secondary sources).',
} as const

/**
 * The special points (S1, points §1–§6): Indu Lagna, Bhṛgu Bindu, Yogī with its graha and Duplicate Yogī, Avayogī, Bīja
 * and Kṣetra sphuṭa, the 64th navāṃśa and 22nd drekkāṇa from the Lagna and from the Moon, and the points in a puṣkara
 * navāṃśa: each the engine's, as a sign and degrees; an unverified rule marked so (points §12). Greyed on an unknown
 * birth time (they rest on the Lagna and the Moon).
 */
function PointsSection({ chart }: { chart: ChartResult }): React.JSX.Element | null {
  const pts = chart.points
  if (!pts) return null
  // An unknown birth time (R-K, R-U): each point's position moves with the Moon or the Lagna within the birth day and
  // the engine gives no day range of it, so it reads `undetermined`, never the working moment's figure; the discrete
  // facts beside it (a nakṣatra, a graha, a sign and its lord) carry the Varies mark each (W8).
  const v = factVaries(chart, 'points')
  // the shared Unverified tag, as the Yogas, Compare and Pañcāṅga views mark an unverified rule (cohesion review: a plain
  // muted `unverified` here was a second grammar for one status, told by its ink alone); the reason in the title
  // The word space before the tag is the tag's own (overview.css `.uv`: an atomic inline, kept as drawn), so on a greyed
  // row the value's dotted rule ends at its last glyph: as the row's text it ran 3 px past the glyph into the gap before
  // the plain tag (cohesion U3-q1 item 4). A copy reads `Aq 24°52′ Unverified`.
  const uv = (key: keyof typeof POINT_UNVERIFIED): React.JSX.Element => (
    <span className="uv" title={POINT_UNVERIFIED[key]}>
      {' '}
      <Badge kind="unverified">Unverified</Badge>
    </span>
  )
  const sl = (x: { sign: number; lord: PlanetId }): React.JSX.Element => (
    <>
      <SignAb s={x.sign} /> <span className="t3 solo">lord</span> <Ab p={x.lord} />
    </>
  )
  const inPushkara = (Object.keys(pts.pushkara) as PointId[]).filter((p) => pts.pushkara[p])
  const keyed = pushkaraKeyed(chart)
  // the points outside a puṣkara navāṃśa now whose membership the birth time may decide: by the engine's per-point keys
  // each is in one at other birth times; without them a navāṃśa change can keep a graha outside (`pushkaraVaries`)
  const mayJoin = (Object.keys(pts.pushkara) as PointId[]).filter((p) => !pts.pushkara[p] && pushkaraVaries(chart, p))
  const ut = chart.unknownTime
  return (
    <section className="ins-sec" data-sec="points">
      <SecHead>Special points</SecHead>
      <dl className="kv points">
        <dt title={POINT_UNVERIFIED.indu}>
          <Txt>Indu Lagna</Txt>
        </dt>
        <dd>
          {v ? <Undetermined /> : <SignPos lon={pts.indu.lon} />}
          {uv('indu')}
        </dd>
        <dt title={POINT_UNVERIFIED.bhrigu}>
          <Txt>Bhṛgu Bindu</Txt>
        </dt>
        <dd>
          {v ? <Undetermined /> : <SignPos lon={pts.bhriguBindu.lon} />}
          {uv('bhrigu')}
        </dd>
        <dt title={POINT_UNVERIFIED.yogi}>
          <Txt>Yogī</Txt>
        </dt>
        <dd>
          {v ? <Undetermined /> : <SignPos lon={pts.yogi.lon} />}
          <Facts
            lead={v}
            items={[
              <Part key="n" on={v}>
                <NakName index={pts.yogi.nakshatra} />
              </Part>,
              <Part key="g" on={v}>
                graha <Ab p={pts.yogi.yogiPlanet} />
              </Part>,
              <Part key="d" on={v}>
                duplicate <Ab p={pts.yogi.duplicateYogi} />
              </Part>,
            ]}
          />
          {uv('yogi')}
        </dd>
        <dt title={POINT_UNVERIFIED.yogi}>
          <Txt>Avayogī</Txt>
        </dt>
        <dd>
          {pts.avayogi.lon === null ? (
            <Part on={v}>
              <NakName index={pts.avayogi.nakshatra} />
            </Part>
          ) : v ? (
            <Undetermined />
          ) : (
            <SignPos lon={pts.avayogi.lon} />
          )}
          <Facts
            lead={v && pts.avayogi.lon !== null}
            items={[
              <Part key="g" on={v}>
                graha <Ab p={pts.avayogi.avayogiPlanet} />
              </Part>,
            ]}
          />
          {uv('yogi')}
        </dd>
        <dt title={POINT_UNVERIFIED.sphuta}>
          <Txt>Bīja sphuṭa</Txt>
        </dt>
        <dd>
          {v ? <Undetermined /> : <SignPos lon={pts.beeja.lon} />}
          {uv('sphuta')}
        </dd>
        <dt title={POINT_UNVERIFIED.sphuta}>
          <Txt>Kṣetra sphuṭa</Txt>
        </dt>
        <dd>
          {v ? <Undetermined /> : <SignPos lon={pts.kshetra.lon} />}
          {uv('sphuta')}
        </dd>
        <dt>
          <Txt>64th navāṃśa</Txt>
        </dt>
        <Dd v={v}>
          <Units
            items={[
              <span key="a" className="nw">
                <span lang="sa-Latn">Lagna</span> {sl(pts.khara.As.navamsa64)}
              </span>,
              <span key="m" className="nw">
                Moon {sl(pts.khara.Mo.navamsa64)}
              </span>,
            ]}
          />
        </Dd>
        <dt>
          <Txt>22nd drekkāṇa</Txt>
        </dt>
        <Dd v={v}>
          <Units
            items={[
              <span key="a" className="nw">
                <span lang="sa-Latn">Lagna</span> {sl(pts.khara.As.drekkana22)}
              </span>,
              <span key="m" className="nw">
                Moon {sl(pts.khara.Mo.drekkana22)}
              </span>,
            ]}
          />
        </Dd>
        <dt>
          <Txt>Puṣkara</Txt>
        </dt>
        {/* Each point by its own membership (W8, `pushkaraVaries`): `Su, Mo, Sa` with only the Moon's dotted where the
            Sun and Saturn keep their navāṃśas all day (the whole row was dotted by the special-points record's `points`).
            The points the birth day brings into a puṣkara navāṃśa at other hours are named after them by the engine's
            per-point keys (`· As at other birth times`), in the varies mark (titled PUSHKARA_MAY_TITLE): one rule for
            every "may come at another hour" aside, the Related note's `Partial dṛṣṭi at other birth times` and the State
            cell's "a state not shown varies" (U3.md §3.1; cohesion U3-q2 item 3: this aside was plain while the Related
            one was marked, and the Lagna's membership is exactly what the birth time decides). Its words say it, so no
            ", varies with birth time" is added, as the Related aside. Without those keys a graha outside one whose
            navāṃśa changes may stay outside (Venus that day), so none is named and the list is said to be the working
            moment's (`· at local noon`): certain (it says when the list holds), so it keeps its plain aside ink, as the
            Yogas row's reason does. */}
        <dd data-pushkara="">
          {inPushkara.length ? (
            inPushkara.map((p, i) => (
              <span key={p}>
                {i > 0 && ', '}
                <Part on={pushkaraVaries(chart, p)}>
                  <Ab p={p} />
                </Part>
              </span>
            ))
          ) : (
            <Empty />
          )}
          {mayJoin.length > 0 && ut && (
            <Facts
              lead
              items={[
                keyed ? (
                  <span key="j" className="nw" data-pushkara-may="">
                    <span className="vy" title={PUSHKARA_MAY_TITLE}>
                      <AbList list={mayJoin} /> at other birth times
                    </span>
                  </span>
                ) : (
                  <span key="j" className="nw" data-pushkara-at="">
                    at {ANCHOR_WORDS[ut.anchorUsed]}
                  </span>
                ),
              ]}
            />
          )}
        </dd>
      </dl>
    </section>
  )
}
