/**
 * The Pañcāṅga Orrery card (INSTRUMENTS T1-01; INSTRUMENTS-PORT §6.7; docs/spec/redesign/IN-orrery.md): the kit's card
 * and measured mount around the pure layout (./layout.ts), with the Sky ⇄ Sun frames (in place by MORPH), the keys, the
 * Moon hand's drag, Play, the hover link with the limb list and the day scroll, the engine requests (PA1, PA2 with PA4)
 * and fail-closed checks; and the Year scope (./year.ts, IN-orrery §13): PA3's amānta year on its spiral, its keys and
 * its link with the companion's month table. It computes nothing about the sky (D24): every value is the engine's
 * (PA1's series at the instant held inside the day record's elements, PA2's cycles and flags, PA3's months and margins).
 */
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type SVGProps } from 'react'
import { citedNumerals } from '@shared/format'
import type { CalcSettings, CalendarMonth, ChartResult, DayPanchanga, PanchangaCycle, Place, SunMoonSeries } from '@shared/types'
import { Segmented } from '../../components/ui'
import { ayanamsaName } from '../../model/format'
import { SUNRISE_FULL, SUNRISE_SHORT, dayHolds } from '../../model/panchangaDay'
import type { ZoneSpec } from '../../model/time'
import { loadApi } from '../../bridge'
import { useApp } from '../../state'
import { setView, useInstrumentView, type InstrumentView } from '../kit/bus'
import { ENGINE_CACHE, registerPrefetch, useEngineRequests } from '../kit/cache'
import { checkSeries, fail, firstFailure, pass, withheldSentence, type CheckResult } from '../kit/checks'
import { noonScan, noonScanAt } from '../kit/format'
import { resolveDirection, wrap180, wrap360 } from '../kit/frames'
import { handleInstrumentKey, type InstrumentKey } from '../kit/keys'
import { kitMeasure, useKitFonts } from '../kit/measure'
import { layerTween, lerp, tokenMs, type MotionLayer, type Tween } from '../kit/motion'
import type { HitTarget, Scene } from '../kit/scene'
import { InstrumentCard } from '../ui/InstrumentCard'
import { MeasuredMount, useSpokenListId, type MeasuredMountProps } from '../ui/MeasuredMount'
import { Withheld } from '../ui/Withheld'
import {
  LABEL,
  ORRERY_ID,
  PA3_YEARS,
  dayRequest,
  isYearScope,
  landing,
  newMoonFrom,
  pa1Request,
  pa1Window,
  pa2Askable,
  pa2At,
  pa2Pin,
  pa2Request,
  pa3OutWords,
  pa3Request,
  prefetchAsks,
  setOrreryPlace,
  useYearRecord,
  yearHolds,
} from './data'
import { dialValueAt, orrGeometry, type DialFrame } from './geometry'
import { SEL_NONE, publishOrreryCells, publishOrreryInspector, publishOrrerySelected } from './inspector'
import { orrNames, sameClockDaysOn, useNamePlace } from './names'
import { ROOM_PAD, dayLines, failedAt, isChromeText, morphSpin, orrBase, orrGeomAt, orrMorphFrame, orrState, pickLine, standIn, standInOf, type LineIn, type OrrInput, type OrrState } from './layout'
import {
  RING_ORDER,
  RING_WORD,
  cellDescription,
  cellLines,
  cellName,
  currentAt,
  cycleHolds,
  dayFlagsCheck,
  dayReadoutFlagsCheck,
  flagsAt,
  janmaText,
  line1Spoken,
  line2Texts,
  moveWords,
  nearAhead,
  nearAll,
  noSunriseWords,
  orrChecks,
  orrSeries,
  pendingAs,
  FLAGS_LABEL,
  ariaLabel,
  basisWords,
  chartMarks,
  curIndex,
  reconcile,
  skyAt,
  selectedLine,
  selectedName,
  spokenLines,
  standInText,
  udayaLines,
  pa2OutWords,
  type Current,
  type OrrNames,
  type OrrSeries,
  type Ring,
} from './model'
import {
  DAY_MONTH,
  dayMonthAt,
  dayMonthCheck,
  monthIn,
  instantOff,
  monthAt,
  monthText,
  statusWords,
  sunSignAt,
  yearBase,
  yearDrawnCheck,
  yearFlagsCheck,
  yearInspectorLines,
  yearLeftLine,
  yearLeftSpoken,
  yearLines,
  yearMonthAt,
  yearPlacement,
  yearRecLines,
  yearRec,
  yearRecordChecks,
  yearMoveWords,
  yearSpoken,
  yearSpokenRec,
  yearState,
  yearSunTexts,
  yGeom,
  type MonthRef,
  type YearInput,
  type YearState,
} from './year'

export { ORRERY_ID }

/** A cell of a ring, linked between the dial and the companion (T-LINK). */
export interface OrrLink {
  ring: Ring
  index: number
}

/** The drawing's least width: the body of the 520 px card (the Pañcāṅga view's first track) is 488, its lines 486. */
const ORR_MIN_W = 488
/** The Day's lines in the Year scope, which reads its own. */
const NO_LINES: LineIn[] = []
/** The Year's lines outside PA3's years (IN-orrery §13.1): line 1 says so, in full where it fits, the full words its title. */
const yearOutLines = (w: { full: string; short: string }): LineIn[] => [{ forms: [[{ t: w.full }], [{ t: w.short, title: w.full }]] }, null, null, null, null]

/**
 * The rule line (T1-01 Rule line), in glyphs the bundled faces draw: the plan's floor brackets, `λ`, `☉` and `☾` have
 * no bundled face, so the line said them in a fallback face (IN-orrery §10). Its digits are the display's numerals; its
 * short form is the prototype's.
 */
const RULE_WHAT = 'Tithi E/12° · Karaṇa E/6° · Yoga (Sun + Moon)/13°20′ · whole parts · udaya rule'
const RULE_SHORT = 'udaya rule'
/** The source in words: no `§` in user-facing text (plan-final W0-U1a). */
const RULE_SOURCE = 'panchanga section 9.3'
/**
 * The Year scope's rule line (IN-orrery §13): the saṃkrāntis a month holds, the noun once before both statuses (review 1
 * of wave 3: `adhika: no saṃkrānti · kṣaya: two` left the second's noun to be guessed; review 2: `adhika: 0 saṃkrāntis
 * · kṣaya: 2` still did, and could be read as two kṣaya months); its digits the display's numerals.
 */
const YEAR_RULE_WHAT = 'Amānta month: new moon to new moon · saṃkrāntis: adhika 0, kṣaya 2'
const YEAR_RULE_SHORT = 'amānta rule'
const YEAR_RULE_SOURCE = 'panchanga section 12.2'
/** The fixed-karaṇa order as Settings names it. */
const FIXED_ORDER_WORDS: Readonly<Record<PanchangaCycle['karana']['fixedOrder'], string>> = {
  shakuniChatushpadaNaga: 'Śakuni, Catuṣpada, Nāga',
  suryaSiddhanta: 'Sūrya Siddhānta',
}
/**
 * The sunrise definition's value on the rule line (the setting's words, shortened; the full in its title). A tag's short
 * form is its value alone, its key in its title (`Lahiri`, `Hindu geometric`, `Śakuni, Catuṣpada, Nāga`): the kit's
 * ladder draws the short forms before it moves the tags to the title, and keeps the rule's words over both (SCOPE C72;
 * review 2: the keyed short forms left too little room, and the line set `Rule` alone at rest).
 */
const SUNRISE_TAG_SHORT: Readonly<Record<CalcSettings['core']['sunrise']['definition'], string>> = {
  hinduGeometric: 'Hindu geometric',
  discCentreRefracted: 'disc, refracted',
  upperLimbRefracted: 'limb, refracted',
}

/** The Moon's mean rate against the instant (°/day), the drag's Newton step (the series is the answer; this only steers). */
const MOON_RATE = 13.2
/** Play: one day a second; under reduced motion whole days once a second (R18). */
const PLAY_DAYS_PER_S = 1
const HOUR = 1 / 24

// the prefetcher's asks through a lazy bridge, so a tab whose view never mounted is prefetched too (R-R)
registerPrefetch(ORRERY_ID, (c) => prefetchAsks(() => loadApi().then((h) => h.api), c))

export interface OrreryProps {
  chart: ChartResult | null
  tabId: string | null
  place: Place
  /**
   * The place's day record the companion shows (it holds the instant once it has landed), or null while the first
   * computes; never another place's (the host holds none across a change of place: R-R).
   */
  p: DayPanchanga | null
  /**
   * The view's day record could not be computed (the companion shows its error): the checks that wait on it are not
   * run, so none stands pending for good (SCOPE C76), and the readout, the dial's name, the spoken list and the
   * inspector say it could not be computed where its values stand, never `computing` (IK.md §11).
   */
  dayFailed: boolean
  /** The place's clock (its zone, or a day record's birthplace mean time), one object while it holds. */
  zone: ZoneSpec
  /** The view instant (JD UT) and whether it is now. */
  t: number
  isNow: boolean
  /** A companion row hovered (REVEAL on the dial), and the dial's own hover (REVEAL in the companion). */
  link: OrrLink | null
  onLink: (l: OrrLink | null) => void
  /** The focused ring (↑ / ↓), its limb-list row highlighted by the host. */
  onFocusRing: (r: Ring | null) => void
  /**
   * The selected cell (a click or Enter on the dial or a limb row's key; IN-orrery §5, ruling C70), the host's, so the
   * limb list marks its row; none in the Year scope.
   */
  selected: OrrLink | null
  onSelect: (l: OrrLink | null) => void
  /** Moves the tab instant; false where the bus refuses it (outside its range, SCOPE C90: the kit's status says so). */
  onInstant: (jd: number) => boolean
  onNow: () => void
  /**
   * The Year scope: a month table row hovered (REVEAL on the spiral), the spiral's own hover, and the ↑ / ↓ month focus,
   * each a month of its record (none in another record's table or spiral).
   */
  yearLink: MonthRef | null
  onYearLink: (m: MonthRef | null) => void
  onYearFocus: (m: MonthRef | null) => void
}

export function Orrery(props: OrreryProps): React.JSX.Element {
  const { chart, tabId, place, p, dayFailed, zone, t, isNow } = props
  const { api, calc, display, mode, announce } = useApp()
  // a render when the faces come in: the readout's fit (below) is measured with them, and the Year's placement read
  // with them (its words' widths)
  const fonts = useKitFonts()
  const settings: CalcSettings = calc
  const reqTab = tabId ?? ORRERY_ID
  useEffect(() => {
    setOrreryPlace(tabId, place, settings)
  }, [tabId, place, settings])

  // -- the scope (R-Q): Day or Year, the tab's (the bus view's `segment`), with the frame and the rest of its view
  const busView = useInstrumentView(tabId, ORRERY_ID)
  const [local, setLocal] = useState<InstrumentView>({})
  const view = tabId ? busView : local
  const put = (patch: InstrumentView): void => (tabId ? setView(tabId, ORRERY_ID, patch) : setLocal((v) => ({ ...v, ...patch })))
  const yearScope = isYearScope(view)

  // -- the requests (R-R): in Day, PA1 on the 30-day grid round the instant; in Year, PA3 for the amānta year holding the
  // instant (IN-orrery §13.1); in both, PA2 at the instant (reused while its cycles hold it)
  const w = pa1Window(t)
  const req1 = useMemo(
    () =>
      yearScope
        ? []
        : [
            pa1Request(api, reqTab, place, settings, {
              start: w.start,
              end: w.end,
            }),
          ],
    [yearScope, api, reqTab, place, settings, w.start, w.end],
  )
  const j1 = useEngineRequests<SunMoonSeries[]>(req1)
  const ya = useYearRecord(api, reqTab, place, settings, t, yearScope)
  const askable = pa2Askable(t)
  const jd2 = askable ? pa2At(reqTab, place, settings, t) : null
  const req2 = useMemo(() => (jd2 === null ? [] : [pa2Request(api, reqTab, place, settings, jd2)]), [api, reqTab, place, settings, jd2])
  const j2 = useEngineRequests<PanchangaCycle[]>(req2)

  // the last answers held while the next computes, as long as they hold the instant (no hand jumps back to pending);
  // remembered during render (React's "storing information from previous renders")
  const sm1 = j1.status === 'done' ? (j1.values[0] ?? null) : null
  const parsed = useMemo(() => (sm1 ? { sm: sm1, r: orrSeries(sm1) } : null), [sm1])
  const [heldSeries, setHeldSeries] = useState<{
    s: OrrSeries
    sm: SunMoonSeries
  } | null>(null)
  if (parsed?.r.ok && heldSeries?.sm !== parsed.sm) setHeldSeries({ s: parsed.r.s, sm: parsed.sm })
  const refusal = parsed && !parsed.r.ok ? parsed.r.refusal : null
  const series = parsed?.r.ok ? parsed.r.s : heldSeries && heldSeries.s.start <= t && t <= heldSeries.s.end ? heldSeries.s : null
  const smMeta = parsed?.sm ?? heldSeries?.sm ?? null
  // PA2's answer is read only where its three cycles hold the instant; an instant asked exactly (a new-moon key's
  // landing, an instant whose whole minute PA2 is not asked at, or one whose minute's answer did not hold it) waits for
  // its own answer, as two answers can put a new moon a few ms apart
  const answer = j2.status === 'done' ? (j2.values[0] ?? null) : null
  const fresh = answer && cycleHolds(answer, t) ? answer : null
  const [heldCycle, setHeldCycle] = useState<PanchangaCycle | null>(null)
  if (fresh && heldCycle !== fresh) setHeldCycle(fresh)
  const exact = jd2 === t && jd2 !== Math.round(t * 1440) / 1440
  const cycle = fresh ?? (!exact && heldCycle && cycleHolds(heldCycle, t) ? heldCycle : null)

  // -- the values at the instant: the day record's elements (only while it is the day holding the instant, `dayHolds`:
  // its window, ended at the date's own sunrise on panchanga §15.14's second-branch record; R-R, never a stale value
  // beside a fresh one), PA1's series held inside them. Near either end of the host's record (within 2 h; half a day
  // while playing, half a second at Play's pace) the neighbouring day's record is asked too, and read once the instant
  // leaves the host's record, until the host's own for the new day lands (review 1: Play and the keys blanked lines 1,
  // 2 and 5, the current cells and the elapsed wash at every sunrise they crossed)
  const [playing, setPlaying] = useState(false)
  const edge = playing ? 0.5 : 2 / 24
  const nbAt = yearScope || !p ? null : t >= p.window.end - edge ? p.window.end : t < p.window.start + edge ? p.window.start - 1 / 86400 : null
  const reqNb = useMemo(() => (nbAt === null ? [] : [dayRequest(api, reqTab, place, settings, nbAt)]), [api, reqTab, place, settings, nbAt])
  const jNb = useEngineRequests<DayPanchanga[]>(reqNb)
  const nb = jNb.status === 'done' ? (jNb.values[0] ?? null) : null
  const pt = p && dayHolds(p, t) ? p : nb && dayHolds(nb, t) ? nb : null
  const cur: Current | null = useMemo(() => (pt ? currentAt(pt, t) : null), [pt, t])
  const sky = useMemo(() => {
    const raw = series ? skyAt(series, t) : null
    return raw && cur ? reconcile(raw, cur) : raw
  }, [series, t, cur])
  const fl = useMemo(() => (cycle ? flagsAt(cycle, t) : null), [cycle, t])
  const near = useMemo(() => (cycle ? nearAhead(cycle, t, pt?.date ?? null) : []), [cycle, t, pt])
  // (every near sunrise of the cycles, ended ones included: the spoken list and the inspector name them all)
  const nearSaid = useMemo(() => (cycle ? nearAll(cycle, t) : []), [cycle, t])

  // -- the Year's record: PA3's answer with its Sun as the kit reads it; the Sun's sign at the instant from its
  // saṃkrāntis; the day record's Śaka year where its sunrise lies inside the year (IN-orrery §13.2)
  const yRaw = ya.status === 'done' ? ya.y : null
  const yParsed = useMemo(() => (yRaw ? yearRec(yRaw) : null), [yRaw])
  const yrec = yParsed?.ok ? yParsed.r : null
  const ySun = yrec ? sunSignAt(yrec.y, t) : null
  const shaka = yrec && pt?.year && pt.sun.sunrise !== null && yearHolds(yrec.y, pt.sun.sunrise) ? pt.year.shaka : null
  const yin = useMemo<YearInput>(() => ({ rec: yrec, shaka }), [yrec, shaka])

  // -- the input: frame, labels, janma, Lagna, the fixed karaṇas (the Year: the Sky frame, its Sun's sign, no karaṇas)
  const sunView = !yearScope && view.mode === 'sun'
  const namePlace = useNamePlace(place)
  const n = useMemo(() => orrNames(display, mode, zone, namePlace), [display, mode, zone, namePlace])
  const calBasis = (yearScope ? yRaw?.calendarAyanamsa : smMeta?.calendarAyanamsa) ?? p?.calendarAyanamsa ?? p?.ayanamsaMode ?? null
  const chartBasis = chart?.settings.core.ayanamsa.mode ?? null
  const otherBasis = chartBasis !== null && calBasis !== null && chartBasis !== calBasis
  // the Lagna and the janma marks, none of the Lagna under an unknown time (S15-A6)
  const marks = useMemo(() => chartMarks(chart, display.wheel.orientation), [chart, display.wheel.orientation])
  const { janma, janmaVaries } = marks
  // the spoken list, Copy as text and the dial's name are English lines: their Sanskrit names are in IAST under
  // Devanagari labels (the kit tags a line's IAST runs; a Devanagari run in it would be read in the line's English voice)
  const spokenN = useMemo(
    () =>
      n.hi
        ? orrNames(
            {
              ...display,
              labels: { ...display.labels, script: 'en' },
              nakshatra: { ...display.nakshatra, nameStyle: 'iast' },
            },
            'iast',
            zone,
            namePlace,
          )
        : n,
    [n, display, zone, namePlace],
  )
  // the noon scan (IK.md §9; S15-A6): the chart's day-path values the dial must never state as one value; line 2, the
  // view instant's sky as drawn and as said (the Year's: its Sun), is set aside whole (`noonScanAt`, IN-orrery §7)
  const scan = useMemo(() => (chart ? noonScan(chart, n.fmt, display.labels.script, mode) : null), [chart, n.fmt, display.labels.script, mode])
  const noon = useMemo(() => {
    if (!scan) return null
    const at = yearScope ? (yrec ? yearSunTexts(yrec, t, n, spokenN) : []) : sky && cur ? line2Texts(sky, cur, n, spokenN) : []
    return at.length ? noonScanAt(scan, at) : scan
  }, [scan, yearScope, yrec, t, sky, cur, n, spokenN])
  const bases = useMemo(() => (otherBasis ? { chart: ayanamsaName(chartBasis), calendar: ayanamsaName(calBasis) } : null), [otherBasis, chartBasis, calBasis])
  const bw = useMemo(() => basisWords(bases), [bases])
  const janmaWords = (w: OrrNames): string => (chart ? janmaText(janma, janmaVaries, bases, w) : '')
  const janmaTitle = janmaWords(n)
  const sunSign = yearScope ? ySun : (cur?.sunSign ?? null)
  const fixed = yearScope ? null : (cycle?.karana.fixed ?? null)
  // `?bare=1` (the T-COMP read), read at each render: the e2e sets the page's query in the running app (S15-A3)
  const bare = new URLSearchParams(window.location.search).get('bare') === '1'
  const direction = resolveDirection(display.chartStyle, display.wheel.direction)
  const inp = useMemo<OrrInput>(
    () => ({
      view: sunView ? 'sun' : 'sky',
      orientation: marks.orientation,
      direction,
      lagna: marks.lagna,
      lagnaTitle: bw.lagnaTitle,
      sunSign,
      janma,
      janmaVaries,
      janmaTitle,
      fixed,
      n,
      bare,
      legendWords: {
        janma: bw.janma,
        lagna: bw.lagna,
        gandanta: 'gaṇḍānta',
        instant: 'instant',
        elapsed: 'elapsed',
        paksha: 'Śukla · Kṛṣṇa',
        fixed: 'fixed karaṇa',
      },
    }),
    [sunView, marks, direction, sunSign, janma, janmaVaries, janmaTitle, fixed, n, bare, bw],
  )

  // the Day's frames in words (the spoken list's frame line, and what S announces)
  const frameWordsOf = (f: 'sky' | 'sun'): string =>
    f === 'sun' ? 'Sun frame: the whole dial turned so the Sun stands at the top' : `Sky frame: ${inp.orientation === 'aries-top' ? `${spokenN.sign(0)} at the top` : 'the Lagna at the left'}, ${inp.direction}`

  // -- the readout's five lines (line 4 reserved): pending words until their request lands
  const sunriseDef = calc.core.sunrise.definition
  const sunriseTitle = `Sunrise: ${SUNRISE_FULL[sunriseDef]}`
  const nearSecs = calc.panchanga.nearBoundarySeconds
  // (the Year draws its own lines, `yLines`, and formats none of these at its steps); a request that failed says so
  // where its values stand (IK.md §11)
  const pa1Failed = j1.status === 'failed'
  const pa2Failed = j2.status === 'failed'
  const lines = useMemo<LineIn[]>(
    () =>
      yearScope
        ? NO_LINES
        : dayLines({ t, isNow, pt, sky, cur, series: series !== null, fl, near, askable, failed: { pa1: pa1Failed, pa2: pa2Failed, day: dayFailed }, n, sunriseTitle, nearSecs, fixed }),
    [yearScope, pt, t, isNow, n, sunriseTitle, sky, cur, series, fl, askable, near, nearSecs, fixed, pa1Failed, pa2Failed, dayFailed],
  )
  // where PA2 is not asked, its limit in full words (IN-orrery §3; SCOPE C163), which line 3 sets in short where they do
  // not fit: the spoken list says them in line 3's place and the inspector states them (they name no graha or limb, so
  // the page's words are the spoken list's); a string, so the inspector's effect runs again only when they change
  const pa2Out = askable ? null : pa2OutWords(t, n).full
  // the Year's lines (IN-orrery §13.4): line 1 waits on PA3; line 2 reads PA3 and the day record holding the instant
  // (its month clause reads that record's sunrise, §13.1), and names the day record while it computes, then PA3 while
  // that does, so the Year's first paint names each of its two series where it is pending (review 1 of wave 4: with PA3
  // landed first, line 2's day record stood pending unnamed); a failed day record is said on line 2 after the instant
  // (§3; a failed PA3 withholds the card, §13.1); outside its years line 1 says so
  const outOfYears = ya.status === 'out'
  const yearFailed = ya.status === 'failed'
  // (lines 1, 3 and 4 kept per record and names, as the same objects: a step of the instant builds line 2 only)
  const yRecLines = useMemo(() => (yearScope && yrec ? yearRecLines(yrec.y, n) : null), [yearScope, yrec, n])
  // the day's month by sunrise (the calendar lines'), which line 2 names where it is not the instant's (§13.4)
  const yDay = yrec && pt ? dayMonthAt(yrec.y, pt) : -1
  // the box the drawing is laid out in (the mount's, as its own observer reads it): the Year's check probe and its note
  // read the placement the drawing makes there, so a new record is placed once and a text it leaves out is named in
  // words (ruling C21; review 3: the probe placed each record a second time at 488 × 640, and a label left out at the
  // drawn size was only counted)
  const [mountBox, setMountBox] = useState<{ w: number; h: number } | null>(null)
  const yDrawG = useMemo(() => (yearScope && mountBox ? orrGeomAt(inp, mountBox.w, mountBox.h, 0) : null), [yearScope, inp, mountBox])
  const yLeft = useMemo(() => {
    // the kit's fonts generation: a face that lands measures the words again, and so places again
    void fonts
    return yrec && yDrawG ? yearPlacement(yrec, yGeom(yDrawG, yrec.y), n, kitMeasure) : null
  }, [yrec, yDrawG, n, fonts])
  const yNote = useMemo(() => (yrec && yLeft ? yearLeftLine(yrec.y, yLeft, n) : null), [yrec, yLeft, n])
  const yNoteSpoken = useMemo(() => (yrec && yLeft ? yearLeftSpoken(yrec.y, yLeft, spokenN) : null), [yrec, yLeft, spokenN])
  const yLines = useMemo<LineIn[]>(
    () =>
      yrec && yRecLines
        ? pt
          ? yearLines(yrec, t, isNow, n, yRecLines, yDay, yNote)
          : [yRecLines.l1, dayFailed ? failedAt(t, isNow, n, LABEL.day) : { waits: LABEL.day }, yRecLines.l3, yRecLines.l4, yNote]
        : outOfYears
          ? yearOutLines(pa3OutWords(n))
          : [standIn(LABEL.pa3, yearFailed), pt ? standIn(LABEL.pa3, yearFailed) : dayFailed ? failedAt(t, isNow, n, LABEL.day) : { waits: LABEL.day }, null, null, null],
    [yrec, yRecLines, pt, t, isNow, n, outOfYears, yDay, yNote, dayFailed, yearFailed],
  )
  const shownLines = yearScope ? yLines : lines

  // -- local state: the focused ring, the dial's hover; the selection is the host's
  const [focus, setFocus] = useState<Ring | null>(null)
  const [hover, setHover] = useState<OrrLink | null>(null)
  const link = hover ?? props.link
  const pick = props.selected
  const st = useMemo<OrrState>(() => ({ sky, cur, lines, focus, link, pick }), [sky, cur, lines, focus, link, pick])
  // the Year's month focus and hover, each kept with the record it indexes (a month index of another year is none)
  const [yFocus, setYFocus] = useState<MonthRef | null>(null)
  const [yHover, setYHover] = useState<MonthRef | null>(null)
  const ofRec = (x: MonthRef | null): number | null => (yrec ? monthIn(x, yrec.y) : null)
  const yFocusI = ofRec(yFocus)
  const yLinkI = ofRec(yHover) ?? ofRec(props.yearLink)
  const yst = useMemo<YearState>(() => ({ t, lines: yLines, link: yLinkI, focus: yFocusI }), [t, yLines, yLinkI, yFocusI])

  // -- the checks (fail closed): the rings' counts, PA4's karaṇas, the udaya rule, the series; line 3 names exactly the
  // cycle's flags in every form, and the cycle's flags agree with the day record's own; every line has a form that fits
  // the body
  // (the Year's at the drawn box once it is known; the Day's, and the Year's before its first layout, at 488 × 640)
  const probeG = useMemo(() => yDrawG ?? orrGeomAt(yearScope ? inp : { ...inp, view: 'sky' }, ORR_MIN_W, 640, 0), [yDrawG, yearScope, inp])
  const probe = useMemo(() => (yearScope ? yearBase(inp, yin, probeG, kitMeasure) : orrBase({ ...inp, view: 'sky' }, probeG, kitMeasure)), [yearScope, inp, yin, probeG])
  // (the spiral's own check at the instant, its dot and its month's run to it: a number, so a step that keeps it
  // keeps the Year's checks)
  const yInstantOff = useMemo(() => (yearScope && yrec ? instantOff(yrec, yGeom(probeG, yrec.y), t) : 0), [yearScope, yrec, probeG, t])
  // (the Year record's own checks, kept per record and drawing: an hour's step runs none of them again)
  const yearChecks = useMemo(
    () => (yearScope && yrec ? [...yearRecordChecks(yrec), yearDrawnCheck(yrec.y, probe.counts, yInstantOff), yearFlagsCheck(yrec.y, n)] : null),
    [yearScope, yrec, probe, yInstantOff, n],
  )
  // (the day's month against the record's, kept per record and day record)
  const yDayCheck = useMemo(() => (yearScope && yrec && pt ? dayMonthCheck(yrec.y, pt, n) : null), [yearScope, yrec, pt, n])
  // what the checks read of PA2 and PA1 (SCOPE C76): the answer, `'pending'` while it computes (its checks stand pending,
  // so the rule line names them from the first paint and keeps its rung as they land), null where it is not asked or
  // failed (none of its checks runs); the series drawn from the last answer while the next window computes is that
  // answer's, whose check held
  const cycleIn: PanchangaCycle | 'pending' | null = cycle ?? (askable && j2.status !== 'failed' ? 'pending' : null)
  const seriesIn = useMemo(
    () => (parsed ? { refusal, maxErrorDeg: parsed.sm.maxErrorDeg } : series && heldSeries ? { refusal: null, maxErrorDeg: heldSeries.sm.maxErrorDeg } : j1.status === 'failed' ? null : ('pending' as const)),
    [parsed, refusal, series, heldSeries, j1.status],
  )
  const checks: CheckResult[] = useMemo(() => {
    // the Year (IN-orrery §13.6): PA3's record on its own data, the drawing's counts, lines 3 and 4 against its flags;
    // the record's month against the day record's; PA2's flags against the day record's for the inspector's day lines.
    // The day record's and PA2's checks join PA3's once it has answered, pending until they land, so the line is laid
    // out with all six at PA3's landing (C76); outside PA3's years, PA2's alone. A day record that failed runs neither.
    if (yearScope) {
      const out: CheckResult[] = []
      if (yearFailed) out.push(fail('year', LABEL.pa3, standInText(LABEL.pa3, true)))
      if (yRaw && yParsed && !yParsed.ok) out.push(checkSeries('Sun series', yParsed.refusal, yRaw.sun.maxErrorDeg))
      if (yearChecks) {
        out.push(...yearChecks)
        if (yDayCheck) out.push(yDayCheck)
        else if (!dayFailed) out.push(pendingAs(pass('daymonth', DAY_MONTH)))
      }
      if (ya.status !== 'pending') {
        if (fl && cycle && pt) out.push(dayFlagsCheck(cycle, pt))
        else if (cycleIn !== null && !dayFailed) out.push(pendingAs(pass('flags', FLAGS_LABEL)))
      }
      return out
    }
    const out = orrChecks({
      cells: {
        nakshatra: probe.counts.nakshatraCells ?? 0,
        padas: probe.counts.padas ?? 0,
      },
      cycle: cycleIn,
      series: seriesIn,
    })
    const flags = dayReadoutFlagsCheck({ cycle: cycleIn, fl, pt, dayFailed, n })
    if (flags) out.push(flags)
    return out
  }, [yearScope, ya.status, yearFailed, yRaw, yParsed, yearChecks, yDayCheck, dayFailed, probe, cycle, cycleIn, seriesIn, fl, n, pt])
  const cardRef = useRef<HTMLDivElement>(null)
  // the drawing's width in the body (the scroller's client width: less its scroll bar's gutters), and whether the body
  // is shorter than the drawing's column, so it scrolls: kept as these two only, so a change of the body's height that
  // changes neither renders nothing (the card's height lands after its first layout)
  const [bodyFit, setBodyFit] = useState<{
    w: number
    scrolls: boolean
  } | null>(null)
  useLayoutEffect(() => {
    const body = cardRef.current?.querySelector<HTMLElement>('.inst-b')
    if (!body) return
    const read = (): void => {
      const w = body.querySelector<HTMLElement>('.orr-body')?.clientWidth ?? body.clientWidth
      const scrolls = orrGeometry(ORR_MIN_W, body.clientHeight).scroll
      if (w > 0) setBodyFit((b) => (b?.w === w && b.scrolls === scrolls ? b : { w, scrolls }))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(body)
    const scroller = body.querySelector<HTMLElement>('.orr-body')
    if (scroller) ro.observe(scroller)
    return () => ro.disconnect()
  }, [])
  const bodyW = bodyFit?.w ?? null
  // a body shorter than the drawing's column scrolls it; its scroll bar's gutter is then kept on both edges, so the
  // dial's axis stays the card's (a classic scroll bar took about 11 px of one side, and the dial stood 5.5 px left of
  // the unscrolled render: review 3)
  const scrolls = bodyFit?.scrolls ?? false
  const overflow = bodyW === null || bare ? [] : shownLines.flatMap((l, i) => (pickLine(l, inp, bodyW - ROOM_PAD, kitMeasure) === null ? [i + 1] : []))
  const fitCheck = overflow.length ? fail('readout', 'readout fits', `readout line ${n.num(String(overflow[0]))} fits no form in ${n.num(String(Math.floor((bodyW ?? 0) - ROOM_PAD)))} px`) : null
  const failed = firstFailure(checks) ?? fitCheck
  const drawn = !failed
  useLayoutEffect(() => {
    const mount = cardRef.current?.querySelector<HTMLElement>('.orr-body > .inst-mount')
    if (!mount) return
    const put = (w: number, h: number): void => {
      if (w > 0 && h > 0) setMountBox((b) => (b && b.w === w && b.h === h ? b : { w, h }))
    }
    // read before the first paint too (the mount has no padding or border, so its box is the observer's content box):
    // a Year record already cached at a cold mount is placed, its checks and its note, at the mount's box from its first
    // frame, never at the probe's (IN-orrery §13.10; review 2 of wave 3)
    const at = mount.getBoundingClientRect()
    put(at.width, at.height)
    const ro = new ResizeObserver((es) => {
      const r = es[es.length - 1]?.contentRect
      if (r) put(r.width, r.height)
    })
    ro.observe(mount)
    return () => ro.disconnect()
  }, [drawn])

  // -- the layout and the state at the mount's size
  // (the mount asks again at each fonts generation; kitMeasure reads the faces in at the time)
  // (the Year's base is kept for the pointer's month under it: its labels' boxes and its geometry)
  const yBase = useRef<Scene | null>(null)
  const layout = useMemo(
    () =>
      yearScope
        ? (box: { w: number; h: number }) => {
            const b = yearBase(inp, yin, orrGeomAt(inp, box.w, box.h, 0), kitMeasure)
            yBase.current = b
            return b
          }
        : (box: { w: number; h: number }) => orrBase(inp, orrGeomAt(inp, box.w, box.h, 0), kitMeasure),
    [yearScope, inp, yin],
  )
  const state = useMemo(
    () =>
      yearScope
        ? (base: Scene) => yearState(base, inp, yin, orrGeomAt(inp, base.w, base.h, 0), yst, kitMeasure).scene
        : (base: Scene) => orrState(base, inp, orrGeomAt(inp, base.w, base.h, st.sky?.sun ?? 0), st, kitMeasure).scene,
    [yearScope, inp, yin, yst, st],
  )

  // -- Sky ⇄ Sun in place (MORPH): every mark turns by −λ☉ along its arc. Its end frames are the two frames' cold
  // scenes themselves (the base laid out at λ☉ = 0 and the state at the instant, as the mount draws them), so the
  // frame at p = 1 rasters as the commit one frame later does (ruling C24); the frame control shows the frame the MORPH
  // goes to from its first frame, so the control above the body is the same at p = 1 and after the commit. Each frame
  // reads the inputs as they stand at that frame (kept after each commit), so an instant that moves while the MORPH
  // runs (now's minute, a key) is drawn from the frame it lands in, and the frame at p = 1 is the commit's scene
  // (review 2: the ends were laid out at the press, and a minute that turned inside the MORPH drew its frame at p = 1 a
  // minute before the commit's)
  const motion = useRef<MotionLayer>(null)
  const tweenRef = useRef<Tween<number> | null>(null)
  const morphLive = useRef({ inp, st, sun: sky?.sun ?? null })
  useLayoutEffect(() => {
    morphLive.current = { inp, st, sun: sky?.sun ?? null }
  })
  const [morphTo, setMorphTo] = useState<'sky' | 'sun' | null>(null)
  const frameShown: 'sky' | 'sun' = morphTo ?? (sunView ? 'sun' : 'sky')
  const svgOf = (): SVGSVGElement | null => cardRef.current?.querySelector<SVGSVGElement>('svg.inst-svg') ?? null
  const toggle = (): void => {
    const next = frameShown === 'sun' ? 'sky' : 'sun'
    announce(frameWordsOf(next))
    const svg = svgOf()
    const layer = motion.current
    if (!svg || !layer || !sky) {
      put({ mode: next })
      return
    }
    setMorphTo(next)
    const target = next === 'sun' ? 1 : 0
    if (tweenRef.current && !tweenRef.current.done) {
      tweenRef.current.retarget(target)
      return
    }
    const W = Number(svg.getAttribute('width'))
    const H = Number(svg.getAttribute('height'))
    // (λ☉ at the press, should the series stop holding the instant while the MORPH runs)
    const sun0 = sky.sun
    const end = (q: 0 | 1) => {
      const at = morphLive.current
      const iv = { ...at.inp, view: q === 1 ? ('sun' as const) : ('sky' as const) }
      const c = orrState(orrBase(iv, orrGeomAt(iv, W, H, 0), kitMeasure), iv, orrGeomAt(iv, W, H, at.sun ?? sun0), at.st, kitMeasure).scene
      return { marks: [...c.static, ...c.dynamic], texts: c.text.filter((x) => !isChromeText(x)) }
    }
    const shown = end(sunView ? 1 : 0).texts.map((x) => x.id)
    tweenRef.current = layerTween({
      verb: 'morph',
      from: sunView ? 1 : 0,
      to: target,
      interp: lerp,
      frame: (q) => {
        const at = morphLive.current
        const g = orrGeomAt({ ...at.inp, view: 'sky' }, W, H, 0)
        const f = q === 0 || q === 1 ? end(q) : orrMorphFrame(at.inp, g, g.frame.sky, morphSpin(g.frame.sky, at.sun ?? sun0, q), at.st, kitMeasure)
        return {
          marks: f.marks,
          texts: f.texts,
          replaces: ['static', 'dynamic'],
          hideTexts: shown,
        }
      },
      commit: (q) => {
        setMorphTo(null)
        put({ mode: q >= 0.5 ? 'sun' : 'sky' })
      },
      layer,
      el: svg,
    })
  }

  // -- instants: ±1 h, ±1 day, the new moons (PA2), now; Play. A move by a key or a drag announces the instant it
  // reaches and the limbs that changed (`moveWords`), once the day record holding it reads them (a screen reader does
  // not re-read the focused dial's new name; T-A11Y); a new-moon key names its landing
  // (in Year, the month the move leaves, and the month it reaches once the record holding the instant has answered: a move
  // across the year's end asks PA3 again; review 2: the Year said the instant alone)
  const said = useRef<{ jd: number; before: Current | null; month: CalendarMonth | null; head: string } | null>(null)
  // (a move the bus refuses, outside its range, is said by the kit's status alone: SCOPE C90)
  const move = (jd: number, head = ''): void => {
    const y = yearScope && yrec ? yrec.y : null
    said.current = { jd, before: yearScope ? null : cur, month: y ? (y.months[monthAt(y, t)] ?? null) : null, head }
    if (!props.onInstant(jd)) said.current = null
  }
  useEffect(() => {
    const s = said.current
    if (!s || s.jd !== t || (s.before && !cur)) return
    const y = yrec && yearHolds(yrec.y, t) ? yrec.y : null
    if (s.month && !y && ya.status === 'pending') return
    said.current = null
    announce(`${s.head}${yearScope ? yearMoveWords(t, s.month, y ? (y.months[monthAt(y, t)] ?? null) : null, spokenN) : moveWords(t, s.before, cur, spokenN)}`)
  }, [t, cur, yrec, ya.status, yearScope, spokenN, announce])
  const togglePlay = (): void => {
    setPlaying((x) => !x)
    announce(playing ? 'Paused' : reducedMotion() ? 'Playing: a day a second, in whole days' : 'Playing: a day a second')
  }
  // Play reads the instant and the host's callback as they are at each step (kept after each commit), so the sweep's
  // clock runs on from one frame to the next and restarts only when Play is pressed
  const live = useRef({ t, onInstant: props.onInstant })
  useLayoutEffect(() => {
    live.current = { t, onInstant: props.onInstant }
  })
  // (Play stops at the range's end: a step the bus refuses, SCOPE C90, is said once by the kit's status)
  useEffect(() => {
    if (!playing) return
    if (reducedMotion()) {
      const id = window.setInterval(() => {
        if (!live.current.onInstant(live.current.t + 1)) setPlaying(false)
      }, 1000)
      return () => window.clearInterval(id)
    }
    let last = performance.now()
    let raf = 0
    const tick = (now: number): void => {
      // never back: the first frame's time can precede the press (IN-orrery §8)
      const dt = Math.max(0, now - last) / 1000
      last = now
      if (!live.current.onInstant(live.current.t + dt * PLAY_DAYS_PER_S)) {
        setPlaying(false)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing])
  // `[` / `]`: the new moon before or after the instant (`newMoonFrom`), landed where PA2 and the day record both read
  // the new lunation (`landing`); the landing is asked exactly, so line 3 is PA2's at it
  const toNewMoon = (c: PanchangaCycle, dir: -1 | 1): void => {
    const ask = (at: number): Promise<PanchangaCycle> => ENGINE_CACHE.request(pa2Request(api, reqTab, place, settings, at))
    const go = async (): Promise<void> => {
      const nm = await newMoonFrom(c, t, dir, ask)
      if (nm === null) return
      const jd = await landing(nm, ask, (at) => ENGINE_CACHE.request(dayRequest(api, reqTab, place, settings, at)))
      if (jd === null) {
        announce(`The ${dir < 0 ? 'previous' : 'next'} new moon: the ${LABEL.pa2.toLowerCase()} and the day record do not agree on its instant`)
        return
      }
      pa2Pin(reqTab, place, settings, jd)
      move(jd, dir < 0 ? 'Previous new moon, ' : 'Next new moon, ')
    }
    go().catch(() => announce(standInText(LABEL.pa2, true)))
  }
  // the ring of the cell's target that holds the focus (null: the dial, or nothing of the card, holds it)
  const heldRing = (): Ring | null => {
    const a = document.activeElement
    const r = a instanceof SVGElement && svgOf()?.contains(a) ? a.dataset['ring'] : undefined
    return r !== undefined && RING_ORDER.includes(r as Ring) ? (r as Ring) : null
  }
  // ↑ / ↓: the ring out or in, from the ring of the target that holds the focus, else the ring focus; where a target
  // holds the focus it moves to the new ring's (the dial's where that ring has none), so the cell said is the one that
  // holds the focus and the one Enter selects (IN-orrery §5; review 2 of wave 3: after a click ↓ went on from outside
  // the rings while the clicked target kept the focus)
  const moveRing = (by: number): void => {
    const held = heldRing()
    const from = held ?? focus
    const i = from === null ? (by > 0 ? -1 : RING_ORDER.length) : RING_ORDER.indexOf(from)
    const j = Math.max(0, Math.min(RING_ORDER.length - 1, i + by))
    const r = RING_ORDER[j]!
    setFocus(r)
    props.onFocusRing(r)
    if (held !== null) {
      const svg = svgOf()
      ;(svg?.querySelector<SVGElement>(`[data-hit="${r}"]`) ?? svg?.querySelector<SVGElement>('[data-hit="dial"]'))?.focus()
    }
    const idx = curIndex(cur, r)
    announce(idx === null ? `${RING_WORD[r]} ring` : `${RING_WORD[r]} ring: ${ringCellName(r, idx, spokenN, cur)}`)
  }
  // Escape, or the focus leaving the dial, clears the ring focus and its limb row's mark
  const clearRing = (): void => {
    setFocus(null)
    props.onFocusRing(null)
  }
  // the selection (IN-orrery §5, ruling C70): a cell of a ring, said as it is selected or cleared
  const karanaNames = cycle?.karana.names ?? null
  const selWords = (c: OrrLink | null): string => (c ? `Selected: ${selectedName(c.ring, c.index, karanaNames, spokenN)}` : 'Selection cleared')
  // the host's selection as the card last said it, and the scope it was said in
  const saidSel = useRef<{ sel: OrrLink | null; year: boolean }>({ sel: props.selected, year: yearScope })
  const select = (c: OrrLink | null): void => {
    saidSel.current = { sel: c, year: yearScope }
    props.onSelect(c)
    announce(selWords(c))
  }
  // a change of the host's selection the card did not make (a limb row's key: a click, Enter or Escape there) is said in
  // the same words, through the one live region; a change of scope says its own words, so the selection it clears is
  // not said (IN-orrery §5; review 2 of wave 3: the companion's route was silent)
  const sayHostSelection = useEffectEvent((c: OrrLink | null): void => {
    const was = saidSel.current
    saidSel.current = { sel: c, year: yearScope }
    if (was.year !== yearScope || (was.sel?.ring === c?.ring && was.sel?.index === c?.index)) return
    announce(selWords(c))
  })
  useEffect(() => sayHostSelection(props.selected), [props.selected, yearScope])
  // Enter: the cell whose target has the focus, else the focused ring's current cell
  const selectFocused = (): void => {
    const a = document.activeElement
    const r = a instanceof SVGElement ? a.dataset['ring'] : undefined
    const at = a instanceof SVGElement ? a.dataset['index'] : undefined
    if (r !== undefined && at !== undefined && RING_ORDER.includes(r as Ring)) {
      select({ ring: r as Ring, index: Number(at) })
      return
    }
    if (focus === null) {
      announce('No ring focused: ↑ or ↓ picks a ring, Enter selects its cell')
      return
    }
    const i = curIndex(cur, focus)
    if (i === null) announce(`${RING_WORD[focus]} ring: ${standInText(LABEL.day, dayFailed)}`)
    else select({ ring: focus, index: i })
  }
  // Escape: the ring focus and the selection; a cell's target that holds the focus gives it back to the dial
  const clearAll = (): void => {
    if (heldRing() !== null) svgOf()?.querySelector<SVGElement>('[data-hit="dial"]')?.focus()
    if (focus !== null) clearRing()
    if (props.selected) select(null)
  }
  // and in Year the month focus and its row's mark (review 1: only a change of scope or record cleared it)
  const clearMonth = (): void => {
    setYFocus(null)
    props.onYearFocus(null)
  }
  // the Year (IN-orrery §13.5): `[` / `]` to the record's own new moons; at the year's first, the year before's last
  // month start once PA3 answers for it (the instant unmoved meanwhile)
  const toYearMoon = (dir: -1 | 1): void => {
    if (!yrec || ya.status !== 'done') return
    const y = yrec.y
    const starts = [...y.months.map((m) => m.start), y.end]
    const to = dir > 0 ? starts.find((x) => x > t) : starts.filter((x) => x < t).pop()
    if (to !== undefined) {
      move(to, dir < 0 ? 'Previous new moon, ' : 'Next new moon, ')
      return
    }
    const before = ya.year - 1
    if (before < PA3_YEARS.min) {
      announce(pa3OutWords(spokenN).short)
      return
    }
    const at = t
    ENGINE_CACHE.request(pa3Request(api, reqTab, place, settings, before))
      .then((prev) => {
        const last = prev.months[prev.months.length - 1]
        if (last && live.current.t === at) move(last.start, 'Previous new moon, ')
      })
      .catch(() => announce(standInText(LABEL.pa3, true)))
  }
  // ↑ / ↓ in Year: the month focus, from the instant's month; its row marked in the table
  const moveMonth = (by: number): void => {
    if (!yrec) return
    const y = yrec.y
    const from = yFocusI ?? monthAt(y, t)
    const i = yFocusI === null && from >= 0 ? from : Math.max(0, Math.min(y.months.length - 1, from + by))
    const m = y.months[i]!
    const ref = { start: y.start, i }
    setYFocus(ref)
    props.onYearFocus(ref)
    const sw = statusWords(m, spokenN)
    announce(`${monthText(m, spokenN)}: ${spokenN.dateTime(m.start)} to ${spokenN.dateTime(m.end)}${sw ? `; ${sw}` : ''}`)
  }
  const setScope = (year: boolean): void => {
    put({ segment: year ? 'year' : 'day' })
    // (the Year selects nothing: its companion is the month table)
    if (year) props.onSelect(null)
    setYFocus(null)
    setYHover(null)
    props.onYearLink(null)
    props.onYearFocus(null)
    announce(year ? 'Year scope: the amānta year on the Sun’s path' : 'Day scope: the five limbs at the instant')
  }
  const bindings: InstrumentKey[] = [
    { keys: ['ArrowLeft'], run: () => move(t - HOUR) },
    { keys: ['ArrowRight'], run: () => move(t + HOUR) },
    {
      keys: ['ArrowUp'],
      run: () => (yearScope ? moveMonth(-1) : moveRing(-1)),
    },
    {
      keys: ['ArrowDown'],
      run: () => (yearScope ? moveMonth(1) : moveRing(1)),
    },
    ...(yearScope ? (yrec ? [{ keys: ['['], run: () => toYearMoon(-1) }] : []) : cycle ? [{ keys: ['['], run: () => toNewMoon(cycle, -1) }] : []),
    ...(yearScope ? (yrec ? [{ keys: [']'], run: () => toYearMoon(1) }] : []) : cycle ? [{ keys: [']'], run: () => toNewMoon(cycle, 1) }] : []),
    {
      keys: [' '],
      gated: false,
      run: togglePlay,
    },
    { keys: ['n', 'N'], run: () => props.onNow() },
    {
      keys: ['s', 'S'],
      run: () => (yearScope ? announce(YEAR_FRAME_WORDS) : toggle()),
    },
    { keys: ['y', 'Y'], run: () => setScope(!yearScope) },
    ...(yearScope ? [] : [{ keys: ['Enter'], run: selectFocused }]),
    ...(yearScope ? (yFocusI !== null ? [{ keys: ['Escape'], run: clearMonth }] : []) : focus !== null || props.selected ? [{ keys: ['Escape'], run: clearAll }] : []),
  ]
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>): void => {
    // (⌘, Ctrl and ⌥ chords pass through to the shell, as every instrument key does: kit/keys)
    if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault()
      e.stopPropagation()
      // the same clock time on the civil day before or after, in the place's zone (23 or 25 h across a clock change)
      move(sameClockDaysOn(t, e.key === 'ArrowLeft' ? -1 : 1, zone))
      return
    }
    handleInstrumentKey(e, bindings, display.ui.singleKeyShortcuts)
  }

  // -- the pointer: the cell under it (by angle and radius), and the Moon hand's drag
  const frameOf = (): {
    f: DialFrame
    R: ReturnType<typeof orrGeomAt>['R']
    cx: number
    cy: number
  } | null => {
    const svg = svgOf()
    if (!svg) return null
    const g = orrGeomAt(inp, Number(svg.getAttribute('width')), Number(svg.getAttribute('height')), sky?.sun ?? 0)
    return { f: g.frame, R: g.R, cx: g.cx, cy: g.cy }
  }
  const polarAt = (e: { clientX: number; clientY: number }): { v: number; r: number } | null => {
    const svg = svgOf()
    const g = frameOf()
    if (!svg || !g) return null
    const b = svg.getBoundingClientRect()
    const x = e.clientX - b.left - g.cx
    const y = e.clientY - b.top - g.cy
    return {
      v: dialValueAt(g.f, (Math.atan2(y, x) * 180) / Math.PI),
      r: Math.hypot(x, y),
    }
  }
  const cellAt = (e: { clientX: number; clientY: number }): OrrLink | null => {
    const at = polarAt(e)
    const g = frameOf()
    if (!at || !g) return null
    const { R } = g
    const v = at.v
    if (at.r >= R.s && at.r <= R.b) return { ring: 'sign', index: Math.floor(v / 30) % 12 }
    if (at.r >= R.n && at.r < R.s) return { ring: 'nakshatra', index: Math.floor((v * 27) / 360) % 27 }
    if (at.r >= R.yi && at.r <= R.yo) return { ring: 'yoga', index: Math.floor((v * 54) / 360) % 27 }
    if (!sky) return null
    const E = wrap360(v - sky.sun)
    if (at.r >= R.ti && at.r <= R.to) return { ring: 'tithi', index: Math.floor(E / 12) % 30 }
    if (at.r >= R.ki && at.r < R.ko) return { ring: 'karana', index: Math.floor(E / 6) % 60 }
    return null
  }
  const dragging = useRef(false)
  // the drag's start reading and its last instant: the end announces the instant reached and the limbs that changed
  const dragFrom = useRef<{ before: Current | null; to: number | null }>({ before: null, to: null })
  // a press that dragged the Moon hand is no click (the selection's)
  const dragged = useRef(false)
  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    dragged.current = false
    svgOf()?.querySelector<SVGElement>('[data-hit="dial"]')?.focus()
    if (yearScope) return
    const at = polarAt(e)
    const g = frameOf()
    if (!at || !g || !sky || !series) return
    if (at.r >= g.R.h0 && at.r <= g.R.h1 && Math.abs(wrap180(at.v - sky.moon)) <= 6) {
      dragging.current = true
      dragFrom.current = { before: cur, to: null }
      e.currentTarget.setPointerCapture(e.pointerId)
    }
  }
  // the Year: the month under the pointer (a label's or a callout's box, else the run within 8 px), linked to its row
  const yearHover = (e: PointerEvent): void => {
    const svg = svgOf()
    const b = yBase.current
    const at = svg && b && yrec ? svg.getBoundingClientRect() : null
    const i = at && b && yrec ? yearMonthAt(b, yrec, orrGeomAt(inp, b.w, b.h, 0), e.clientX - at.left, e.clientY - at.top) : null
    if (i === ofRec(yHover)) return
    const ref = i === null || !yrec ? null : { start: yrec.y.start, i }
    setYHover(ref)
    props.onYearLink(ref)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    if (yearScope) {
      yearHover(e)
      return
    }
    if (dragging.current && series) {
      const at = polarAt(e)
      if (!at) return
      // the instant whose Moon is at the pointer's longitude, nearest the current instant (Newton on PA1's series)
      let x = t
      for (let k = 0; k < 4; k++) {
        const m = series.moon.at(x)
        if (m === null) break
        x += wrap180(at.v - m) / MOON_RATE
      }
      if (series.moon.at(x) === null) return
      if (props.onInstant(x)) dragFrom.current.to = x
      else {
        // refused by the bus (outside its range, SCOPE C90; said by the kit's status): the drag ends where the instant
        // stands, its end saying nothing more, and the click after it selects nothing
        dragging.current = false
        dragged.current = true
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
      return
    }
    const c = cellAt(e)
    if (c?.ring === hover?.ring && c?.index === hover?.index) return
    setHover(c)
    props.onLink(c)
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>): void => {
    if (!dragging.current) return
    dragging.current = false
    e.currentTarget.releasePointerCapture(e.pointerId)
    const { before, to } = dragFrom.current
    if (to === null) return
    dragged.current = true
    if (to === t && cur) announce(moveWords(t, before, cur, spokenN))
    else said.current = { jd: to, before, month: null, head: '' }
  }
  // a click selects the cell under it and focuses its target where it is a current cell (the dial otherwise); inside the
  // dial outside the five rings (the hub) it clears the selection; the Year selects nothing (IN-orrery §5, ruling C70)
  const onClick = (e: MouseEvent<HTMLDivElement>): void => {
    if (yearScope || dragged.current) return
    const c = cellAt(e)
    const at = polarAt(e)
    const g = frameOf()
    if (c) {
      select(c)
      const svg = svgOf()
      ;(svg?.querySelector<SVGElement>(`[data-hit="${c.ring}"][data-index="${c.index}"]`) ?? svg?.querySelector<SVGElement>('[data-hit="dial"]'))?.focus()
    } else if (at && g && at.r <= g.R.b && props.selected) select(null)
  }
  const onPointerLeave = (): void => {
    if (dragging.current) return
    if (yearScope) {
      setYHover(null)
      props.onYearLink(null)
      return
    }
    setHover(null)
    props.onLink(null)
  }

  // -- the one Tab stop: the dial (its name is the reading at the instant)
  const frameWords = yearScope
    ? `Sky frame, the Year: ${inp.orientation === 'aries-top' ? `${spokenN.sign(0)} at the top` : 'the Lagna at the left'}, ${inp.direction}; the spiral from the year’s first new moon inside to its last outside`
    : frameWordsOf(sunView ? 'sun' : 'sky')
  // (the record's own spoken lines kept per record: an hour's step formats only the instant's line)
  const ySpokenRec = useMemo(() => (yearScope && yrec ? yearSpokenRec(yrec.y, spokenN) : null), [yearScope, yrec, spokenN])
  // (the instant's line waits for the day record holding the instant, as line 2; the texts left out follow it)
  const ySpoken =
    yrec && ySpokenRec
      ? pt
        ? yearSpoken(yrec, t, isNow, spokenN, frameWords, ySpokenRec, yDay, yNoteSpoken)
        : [ySpokenRec.head, `${spokenN.dateTime(t)}: ${standInText(LABEL.day, dayFailed)}`, ...(yNoteSpoken ? [yNoteSpoken] : []), ...ySpokenRec.body, frameWords]
      : null
  const yearWait = outOfYears ? pa3OutWords(spokenN).full : standInText(LABEL.pa3, yearFailed)
  const label = yearScope
    ? ySpoken
      ? `${ySpoken[0]}. ${ySpoken[1]}${yNoteSpoken ? `. ${yNoteSpoken}` : ''}`
      : `Amānta year at ${spokenN.dateTime(t)}: ${yearWait}`
    : cur
      ? ariaLabel(t, sky, cur, spokenN)
      : `Pañcāṅga at ${spokenN.dateTime(t)}: ${standInText(LABEL.day, dayFailed)}`
  // focus leaving the dial and its cells' targets clears the ring focus and the month focus (not the window losing
  // focus: the target stays the active element; nor a move between the dial and a cell's target)
  const onHitBlur = (e: React.FocusEvent<SVGRectElement>): void => {
    if (document.activeElement === e.currentTarget) return
    if (e.relatedTarget instanceof Element && e.relatedTarget.closest('svg.inst-svg') === e.currentTarget.ownerSVGElement) return
    if (focus !== null) clearRing()
    if (yFocus !== null) clearMonth()
  }
  // a cell's target that held the focus, kept until a blur that leaves it in the page: one the render removed (its ring
  // with no current cell while a record computes) gives the focus back to its ring's target or to the dial, so the
  // card's keys still work (review 1 of wave 3: the focus fell to the page)
  const focusedCell = useRef<SVGElement | null>(null)
  useLayoutEffect(() => {
    const el = focusedCell.current
    if (!el || el.isConnected) return
    focusedCell.current = null
    const a = document.activeElement
    if (a && a !== document.body) return
    const svg = svgOf()
    ;(svg?.querySelector<SVGElement>(`[data-hit="${el.dataset['ring'] ?? ''}"]`) ?? svg?.querySelector<SVGElement>('[data-hit="dial"]'))?.focus()
  })
  // (the dial's Tab stop points at the card's spoken list, `details`: its long text alternative, which stays a list a
  // screen reader reaches a line at a time; INSTRUMENTS T1-01 Accessibility, IK.md §11)
  const hitProps = (h: HitTarget, details: string | undefined): SVGProps<SVGRectElement> => {
    if (h.key === 'dial')
      return {
        tabIndex: 0,
        role: 'img',
        'aria-label': label,
        'aria-details': details,
        'aria-roledescription': 'pañcāṅga dial',
        style: { pointerEvents: 'none' },
        onBlur: onHitBlur,
      }
    // a ring's current cell (layout.ts `cellTargets`): outside the Tab order, named by its cell at the instant; marked
    // where a limb row hovered REVEALs it and where it is the selected cell (IN-orrery §5, ruling C70)
    const r = h.data?.['ring'] as Ring
    const i = Number(h.data?.['index'])
    const on = (l: OrrLink | null): boolean => l?.ring === r && l.index === i
    return {
      tabIndex: -1,
      role: 'img',
      'aria-label': `${capital(RING_WORD[r])} ring: ${ringCellName(r, i, spokenN, cur)}, at the instant${on(pick) ? '; selected' : ''}`,
      // (its description only what its pointer words add, in IAST: the label's own `<title>` would repeat the name)
      'aria-description': cellDescription(r, i, cur?.sunSign ?? null, janma, janmaWords(spokenN)),
      ...(on(props.link) ? { 'data-linked': '' } : {}),
      ...(on(pick) ? { 'data-selected': '' } : {}),
      onFocus: (e) => {
        focusedCell.current = e.currentTarget
        // the focus is one (IN-orrery §5): a ring focus on another ring follows the target that takes the focus (a click
        // with no ring focus on leaves none, so the click draws no wash beside its selection frame)
        if (focus !== null && focus !== r) {
          setFocus(r)
          props.onFocusRing(r)
        }
      },
      onBlur: (e) => {
        const el = e.currentTarget
        // (a blur of a target still in the page is the focus moving on; one removed keeps it for the effect above)
        queueMicrotask(() => {
          if (el.isConnected && focusedCell.current === el) focusedCell.current = null
        })
        onHitBlur(e)
      },
    }
  }

  // -- words
  const noSunrise = pt ? (noSunriseWords(pt, t, spokenN)?.spoken ?? null) : null
  const spoken = yearScope
    ? (ySpoken ?? [`${spokenN.dateTime(t)}: ${yearWait}`, frameWords])
    : spokenLines(
        {
          head: label,
          line1: line1Spoken(isNow, pt?.sun.sunrise ?? null, spokenN),
          sky,
          cur,
          fl,
          near: nearSaid,
          standIn: { line2: standInOf(lines[1]), line3: pa2Out ?? standInOf(lines[2]) },
          frame: frameWords,
          janma: janmaWords(spokenN) || 'No chart: no janma nakṣatra',
          noSunrise,
        },
        spokenN,
      )
  // the inspector's section (S15-A1, T1-01; IN-orrery §3): the spoken list's udaya words for the tab, the card's
  // sentence while it is withheld; published before the paint, so the section never shows the state before (equal
  // lines are not published again). The inspector is visible text: its names are the label mode's (`n`), as the limb
  // list's and the readout's beside it (ruling 14; review 1 of wave 3: they were the spoken list's IAST under
  // Devanagari labels)
  const withheldWords = failed ? withheldSentence({ ...failed, withheldText: n.num(failed.withheldText) }, 'beside') : null
  // (the Year adds its adhika and kṣaya months with their margins before the day's lines, IN-orrery §13.4)
  // (the Year's lines kept per record, so an hour's step formats none of them again)
  // (a failed request is said, never left computing: IK.md §11)
  const yearIns = useMemo(() => (!yearScope ? null : yrec ? yearInspectorLines(yrec.y, n) : outOfYears ? [pa3OutWords(n).full] : yearFailed ? [standInText(LABEL.pa3, true)] : null), [yearScope, yrec, n, outOfYears, yearFailed])
  useLayoutEffect(() => {
    if (!tabId) return
    const dayIns = fl ? udayaLines(fl, nearSaid, n) : pa2Out !== null ? [pa2Out] : pa2Failed ? [standInText(LABEL.pa2, true)] : null
    publishOrreryInspector(tabId, withheldWords ? [withheldWords] : !yearScope ? dayIns : yearIns || dayIns ? [...(yearIns ?? []), ...(dayIns ?? [])] : null)
  }, [tabId, withheldWords, fl, nearSaid, n, pa2Out, pa2Failed, yearScope, yearIns])
  // and the cells at the instant, from the day record holding it (T1-01 Tests, R-D; R-C's `avoided`; review 1: the
  // inspector printed no span and marked no avoided yoga); the view's record failed, it says so (review 1 of wave 4)
  useLayoutEffect(() => {
    if (tabId) publishOrreryCells(tabId, withheldWords ? [withheldWords] : cur ? cellLines(cur, n) : dayFailed ? [standInText(LABEL.day, true)] : null)
  }, [tabId, withheldWords, cur, n, dayFailed])
  // and the selected cell (IN-orrery §5, ruling C70): its name and span, the karaṇa by PA4's name once PA2 lands
  useLayoutEffect(() => {
    if (tabId) publishOrrerySelected(tabId, withheldWords ? [withheldWords] : yearScope ? [YEAR_SEL_NONE] : [pick ? selectedLine(pick.ring, pick.index, karanaNames, n) : SEL_NONE])
  }, [tabId, withheldWords, yearScope, pick, karanaNames, n])
  useEffect(
    () => () => {
      if (!tabId) return
      publishOrrerySelected(tabId, undefined)
      publishOrreryCells(tabId, undefined)
      publishOrreryInspector(tabId, undefined)
    },
    [tabId],
  )
  // the tags (T1-01 Tradition): each a setting in force, its value alone in the short form and its key in its title. The
  // karaṇa order is the setting PA2 is asked under, so its tag stands from the first paint, as the sunrise tag does: the
  // line's tags are the landed line's while PA2 computes, and the rung the line keeps then is the landed one (R-R; review
  // 2: the tag came with PA2, the line's fit started again, and the tags moved 57 px left as it landed)
  const fixedOrder = FIXED_ORDER_WORDS[calc.panchanga.karana.fixedOrder]
  const tags = [
    ...(calBasis
      ? [
          {
            text: `calendar: ${ayanamsaName(calBasis)}`,
            short: ayanamsaName(calBasis),
            kind: 'variant' as const,
            title: `Calendar: ${ayanamsaName(calBasis)}, the calendar basis the dial and its limbs are computed on (Settings: Calendar ayanāṃśa)${otherBasis ? '; the janma and the Lagna marks are on the chart’s basis' : ''}`,
          },
        ]
      : []),
    {
      text: `sunrise: ${SUNRISE_SHORT[sunriseDef]}`,
      short: SUNRISE_TAG_SHORT[sunriseDef],
      kind: 'variant' as const,
      title: `Sunrise: ${SUNRISE_FULL[sunriseDef]}, the sunrise definition the udaya flags use (Settings: Sunrise definition)`,
    },
    ...(!yearScope
      ? [
          {
            text: `karaṇa order: ${fixedOrder}`,
            short: fixedOrder,
            kind: 'variant' as const,
            title: `Karaṇa order: ${fixedOrder}, the fixed karaṇas’ order in cells 58 to 60 (Settings: Fixed karaṇa order)`,
          },
        ]
      : []),
  ]
  const ruleChecks = checks.map((c) => ({
    ...c,
    label: n.num(c.label),
    text: n.num(c.text),
    withheldText: n.num(c.withheldText),
  }))
  const controls = (
    <>
      <Segmented
        label="Pañcāṅga Orrery scope"
        small
        value={yearScope ? 'year' : 'day'}
        onChange={(v) => {
          if ((v === 'year') !== yearScope) setScope(v === 'year')
        }}
        options={[
          {
            value: 'day',
            label: 'Day',
            title: 'The day: the five limbs at the instant (Y)',
          },
          {
            value: 'year',
            label: 'Year',
            title: 'The amānta year: its lunations on the Sun’s path, its adhika and kṣaya months (Y)',
          },
        ]}
      />
      {/* in Year the frame control stays in place, disabled (the Year is drawn in the sky frame), so the scope control
          the pointer just used does not move (IN-orrery §13.1; review: it jumped 93 px when this control was removed);
          no option checked, so the accessibility tree marks none either (review 2: Sky read as checked). The fieldset is
          there for its `disabled`, which reaches the radios; it is no group of its own (review 1: an unnamed group
          stood before the named radiogroup) */}
      <fieldset className={`orr-frame${yearScope ? ' orr-frame-off' : ''}`} disabled={yearScope} role="none">
        <Segmented
          label="Pañcāṅga Orrery frame"
          small
          value={yearScope ? 'none' : frameShown}
          onChange={(v) => {
            if (v !== frameShown) toggle()
          }}
          options={
            yearScope
              ? [
                  { value: 'sky', label: 'Sky', title: YEAR_FRAME_WORDS },
                  { value: 'sun', label: 'Sun', title: YEAR_FRAME_WORDS },
                ]
              : [
                  {
                    value: 'sky',
                    label: 'Sky',
                    title: 'The sky frame: the zodiac still, the hands turning (S)',
                  },
                  {
                    value: 'sun',
                    label: 'Sun',
                    title: 'The Sun frame: the whole dial turned so the Sun stands at the top (S)',
                  },
                ]
          }
        />
      </fieldset>
      {/* a toggle: its name stays `Play`, its state is aria-pressed (and the pressed look); a click says what Space says */}
      <button type="button" className={`btn small orr-play${playing ? ' on' : ''}`} aria-pressed={playing} title="Play a day a second (Space)" onClick={togglePlay}>
        Play
      </button>
    </>
  )
  return (
    <div ref={cardRef} className="orr-host">
      <InstrumentCard
        id={ORRERY_ID}
        surface="panchanga"
        title={'Pañcāṅga Orrery'}
        deva="पञ्चाङ्ग"
        controls={controls}
        spoken={spoken}
        rule={
          yearScope
            ? {
                what: citedNumerals(YEAR_RULE_WHAT, display.format.numerals),
                whatShort: YEAR_RULE_SHORT,
                source: YEAR_RULE_SOURCE,
                tags,
                checks: ruleChecks,
              }
            : {
                what: citedNumerals(RULE_WHAT, display.format.numerals),
                whatShort: RULE_SHORT,
                source: RULE_SOURCE,
                tags,
                checks: ruleChecks,
              }
        }
        minW={ORR_MIN_W}
        className="orr-card"
        onCollapsedChange={(collapsed) => {
          // a collapsed card has no Play button and no dial to take Space: Play stops with it
          if (collapsed && playing) togglePlay()
        }}
      >
        {failed ? (
          <Withheld check={{ ...failed, withheldText: n.num(failed.withheldText) }} companionWhere="beside" />
        ) : (
          <div className={`orr-body${scrolls ? ' orr-scrolls' : ''}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerLeave={onPointerLeave} onClick={onClick}>
            <DialMount id={ORRERY_ID} label="Pañcāṅga Orrery" layout={layout} state={state} dialProps={hitProps} onKeyDown={onKeyDown} motion={motion} noon={noon} />
          </div>
        )}
      </InstrumentCard>
    </div>
  )
}

/** Why the frame control is disabled in Year, and what `S` says there (IN-orrery §13.1). */
const YEAR_FRAME_WORDS = 'The Year scope is drawn in the sky frame'
/** The selection section's words in the Year scope, which selects no cell (IN-orrery §5). */
const YEAR_SEL_NONE = 'None: the Year scope selects no cell'

/** A word with its first letter in capitals (a ring's name at the start of a target's name). */
const capital = (w: string): string => w.charAt(0).toUpperCase() + w.slice(1)

/** Reduced motion (the setting or the OS preference): the motion tokens read 0 ms. */
const reducedMotion = (): boolean => tokenMs('morph') === 0

/**
 * A ring's current cell named for its target and the ↑ / ↓ announcement, one pattern on every ring (`<name> (<ring> <n>
 * of <N>)`, the selection's): the rāśi the Moon's, the karaṇa by the day record's name at the instant (review 1 of
 * wave 3: the karaṇa read `Bālava, karaṇa 10 of 60` beside `Harṣaṇa (yoga 14 of 27)`).
 */
function ringCellName(r: Ring, i: number, n: OrrNames, cur: Current | null): string {
  if (r === 'sign') return `${selectedName(r, i, null, n)}, the Moon’s`
  if (r === 'karana') {
    const of = `karaṇa ${n.num(String(i + 1))} of ${n.num('60')}`
    return cur?.karana ? `${n.karana(cur.karana.name)} (${of})` : of
  }
  return cellName(r, i, n)
}

/**
 * The measured mount, its hit targets' props given the card's spoken list's id (`useSpokenListId`, which the card
 * provides inside its body), so the dial's Tab stop has it as its details.
 */
function DialMount({ dialProps, ...p }: Omit<MeasuredMountProps, 'hitProps'> & { dialProps: (h: HitTarget, details: string | undefined) => SVGProps<SVGRectElement> }): React.JSX.Element {
  const details = useSpokenListId()
  return <MeasuredMount {...p} hitProps={(h) => dialProps(h, details)} />
}
