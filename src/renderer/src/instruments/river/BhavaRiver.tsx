/**
 * The Bhāva River card (T1-02; INSTRUMENTS-PORT §6.10; docs/spec/redesign/IN-river.md): the Daśā view's lanes panel
 * on its second segment (`Periods · Bhāva`, R11), over the shipped treegrid (its companion: a segment selects the
 * tree's row and the period inspector, and the reverse). It lays out with the pure functions of ./layout and draws
 * through the kit's MeasuredMount. Each series paints only when every engine request it reads has landed (R-R): the
 * MD and AD rows, the relation strip (DA4), the card's top (OV1) and the opt-in rows at once; the link bodies with DA1;
 * the PD row with one DA3 call; the all-three row with DA1 and the ADs' children; each gocara lane with GO1 and its GO2;
 * the bracket with GO3; the caution bands with DA2, issued last (IN-river §11). The segment, X, the reference, the
 * window and the opt-in rows shown are the tab's (R-Q).
 */
import { createElement, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type SVGProps } from 'react'
import { citedNumerals } from '@shared/format'
import type { BhavaLinks, BhavaLinkX, ChartResult, DashaBoundaryEnvelope, DashaPeriod, DashaSystem, DashaTree, DoubleTransitSpans, GocaraAspectSpans, PlanetId, TransitSignSpans } from '@shared/types'
import { Segmented, SrText, Txt } from '../../components/ui'
import { VARIES_SR } from '../../components/planetFacts'
import { balanceText, candidateSpan, dashaDate, dashaDateTime, dashaWall, rulerKey, seedRangeTitle, seedRate, seedRateTitle, shortKey } from '../../components/Dasha'
import { ageAtStart, ashtottariApplicabilityNote, dayStartJd, laneTicks, periodId, periodTitleName, seedShift, type BirthAnchor } from '../../model/dasha'
import { candidateInput, seedBalanceOpen, seedLordName } from '../../model/dashaCandidates'
import { settingPointer } from '../../model/gochara'
import { uncertaintyText } from '../../model/intakeView'
import { pointAbbr, pointName, signAbbr, signName } from '../../model/names'
import { CALC_SETTING_CATALOGUE } from '../../model/settingsMeta'
import { msToJd, type ZoneSpec } from '../../model/time'
import { useApp, useSelection } from '../../state'
import { setInstant, setOpen, setView, useInstrumentView, useTabBus, type TimeWindow } from '../kit/bus'
import { useEngineRequests, type EngineRequest } from '../kit/cache'
import { firstFailure } from '../kit/checks'
import { handleInstrumentKey, rovingTabIndex, type InstrumentKey } from '../kit/keys'
import { leftOutAt } from '../kit/leftOut'
import { noonInstants, noonScan, noonScanAt } from '../kit/format'
import { kitMeasure, useKitFonts } from '../kit/measure'
import { tween, type MotionLayer, type Tween } from '../kit/motion'
import type { HitTarget, Scene } from '../kit/scene'
import { CapButton } from '../ui/CapButton'
import { InstrumentCard } from '../ui/InstrumentCard'
import { MeasuredMount, markEl, TextNode } from '../ui/MeasuredMount'
import { PendingSeries } from '../ui/PendingSeries'
import { Withheld } from '../ui/Withheld'
import { settingWords } from '../kakshya/model'
import { standInText } from '../orrery/model'
import { polarNote, uTag } from '../sandhi/model'
import { aspectSpansRequest, cached, doubleTransitRequest, envelopeRequest, LABEL, linksAtRequest, linksRequest, noteRiverTab, openWithin as withinWords, pdRequest, setRiverBridge, signSpansRequest, useAshtottariSpread, windowRequest } from './data'
import { AXIS_BAND_H, axisBand, BODY_MAX_H, CTL_H, fadeMarks, FOLD_H, FOLD_W, foldCue, G, isLinkBody, OPT_ROW_Y, optRowKey, optTop, pendingBoxes, RIVER_H, RIVER_MIN_W, riverBase, riverH, riverState, ROW_KEY, rowTitleAt, sameBodies, type CardData, type CardRow, type OptBlock, type PendingKey, type RiverFmt, type RiverInput, type RiverSel } from './layout'
import {
  allThreeSpans,
  ashtottariVariesWhy,
  atTime,
  bandDates,
  bandNeed,
  bandsOf,
  bandWindow,
  BHAVA_GLOSS,
  boundaryInstants,
  boundarySaid,
  BHAVA_GLOSS_SOURCE,
  BHAVA_NAME,
  boundaryMove,
  noteRungs,
  boundaryStep,
  boundaryStepSay,
  bracketSpans,
  cardOpen,
  charaSay,
  charaVaries,
  chunks,
  clampWindow,
  contiguityCheck,
  defaultWindow,
  fitWindow,
  forcedRef,
  GLYPH_WORDS,
  gocaraCaption,
  holdsAds,
  holdsOrder,
  holdsWords,
  holdsView,
  inWindow,
  isNarrowest,
  isWholeLife,
  laneSpans,
  LEG,
  legendFit,
  legendLadder,
  LEVEL_IAST,
  LEVELS,
  lifeSpan,
  linkFor,
  linkOpen,
  linkSay,
  matterVargaOpen,
  matterVargaOpenWhat,
  matterVargaTitle,
  mdCheck,
  medianDays,
  openWhy,
  OPT_NAME,
  optLevels,
  optLink,
  optOffer,
  optOpen,
  optOpenKey,
  ownReach,
  polarWords,
  ord,
  pdLevel,
  pdEstimatePx,
  pdFetchWindow,
  pointerRuns,
  railSay,
  refFrom,
  refName,
  relationOf,
  relationOpen,
  relationWords,
  RIVER_ID,
  RIVER_KEYS,
  lagnaOff,
  lagnaSeeded,
  polarSeeded,
  laneLabel,
  leftOutNames,
  qualKeyTitle,
  qualReading,
  qualsAt,
  qualWords,
  rateFigure,
  rateWords,
  riverAsk,
  riverOpen,
  riverRef,
  riverX,
  rowBands,
  rowArrowMiss,
  rowNoPeriod,
  rowFocusTo,
  rowRung,
  ruleChecks,
  RULE_SOURCE,
  RULE_WHAT,
  RULE_WHAT_SHORT,
  ruleTags,
  ruleTagsIn,
  sameWindow,
  savOpen as savVaries,
  pieceSpread,
  pointerPiece,
  pointerWindow,
  seedSpread,
  spanSaid,
  spreadSay,
  stackAds,
  stackHint,
  stackMissSay,
  stackNear,
  stackStep,
  transitWindow,
  coversWindow,
  expectedShift,
  transitsEnd,
  treeLevels,
  vimRowOf,
  windowKids,
  withReading,
  xFocus,
  ZOOM_FACTOR,
  zoomAbout,
  zoomAnchor,
  zoomStepSay,
  type Band,
  type Link,
  type OPeriod,
  type OptSystem,
  type RiverKeyAct,
  type RiverRef,
  type RowBands,
  type RowRung,
  type RPeriod,
  type Spread,
} from './model'
import { cardLines, FAIL_ORDER, failedNote, rowName, spokenLines, summaryLine, type SpokenInput, type SpokenOpt } from './spoken'

const TITLE = 'Bhāva\u00a0River'
/**
 * Why every Viṃśottarī period varies where the Lagna seeds it beyond the polar rule (the card's note's title and the
 * spoken list; W8): the engine's polar words after it.
 */
const vimVariesWords = (polar: string): string => `Every Viṃśottarī period, its lord and its dates, can change with the birth time: the periods run from the Lagna (Settings › ${settingPointer('dasha.vimshottari.seed')}). ${polar}`

/** How far the scrolling drawing's focus ring box stands out past its left, right and bottom edges (dashas.css `.br-ring`). */
const RING_OUT = 2
/** The scrolling drawing's accessible name: its keys as the keymap binds them (river.scroll; IN-river §6). */
const SCROLLER_LABEL = 'The drawing, scrolled: Page Up, Page Down, Space, Home and End scroll it'

/** The body's width, observed (as the Kāraka Ladder's). */
function useWidth(): [(el: HTMLDivElement | null) => () => void, number | null] {
  const [w, setW] = useState<number | null>(null)
  const ref = useCallback((el: HTMLDivElement | null) => {
    const ro = new ResizeObserver((es) => {
      const r = es[es.length - 1]?.contentRect
      if (r && r.width > 0) setW(r.width)
    })
    if (el) ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

export interface BhavaRiverProps {
  /** The chart whose tree is drawn (the tab's chart, or an unknown time's picked candidate). */
  chart: ChartResult
  /** The tab's own chart: under an unknown birth time its noon scan is registered (a candidate's chart has none). */
  natal: ChartResult
  tabId: string | null
  tree: DashaTree
  childrenOf: (p: DashaPeriod) => DashaPeriod[] | undefined
  load: (p: DashaPeriod) => Promise<DashaPeriod[] | undefined>
  /**
   * The tab's focused period in this chart's trees, or null: a Viṃśottarī period (the tree's selected row), or an
   * opt-in system's whose row the river shows (ruling C45); any other system's draws no selection here.
   */
  selected: DashaPeriod | null
  /** Select a period; `say`: a key chose it, so the host says the period reached in its live region (WCAG 4.1.3). */
  onSelect: (p: DashaPeriod, say: boolean) => void
  now: number
  zone: ZoneSpec
  birth: BirthAnchor
  /** The height the card body may take so the view stays within its region (model/dasha `riverBodyRoom`), or null. */
  bodyRoom: number | null
}

const lerpWin = (a: TimeWindow, b: TimeWindow, p: number): TimeWindow => ({ start: a.start + (b.start - a.start) * p, end: a.end + (b.end - a.end) * p })

/** Words wrapped to the card column (10 px). */
/**
 * The card's note (`noteRungs`): the widest rung the title row's room holds (from the note's left edge to its right,
 * and the spacer after it), never cut; where none fits, the last (`+N` and the rate, C64). The first rung is its title
 * wherever a shorter one stands. Before the room is read, the last rung. Kakṣyā's `GlossNote` reads its room the same way.
 * `vary`: the rate's figure, which ends every rung, in the shared Varies mark with its title (C145), or null.
 */
function RiverNote({ rungs, vary }: { rungs: readonly string[]; vary: { fig: string; title: string } | null }): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  // a face that arrives re-renders the note, and the widths are measured again in the new generation
  useKitFonts()
  const [room, setRoom] = useState<{ w: number; size: number } | null>(null)
  useLayoutEffect(() => {
    const own = ref.current
    const box = own?.closest<HTMLElement>('.inst-note')
    const spacer = box?.nextElementSibling
    if (!own || !box) return
    const read = (): void => {
      const w = box.getBoundingClientRect().right - own.getBoundingClientRect().left + (spacer?.classList.contains('inst-grow') ? spacer.getBoundingClientRect().width : 0)
      const size = parseFloat(getComputedStyle(box).fontSize) || 12
      setRoom((r) => (r !== null && r.w === w && r.size === size ? r : { w, size }))
    }
    const ro = new ResizeObserver(read)
    ro.observe(box)
    if (spacer) ro.observe(spacer)
    read()
    return () => ro.disconnect()
  }, [])
  const at = room === null ? rungs.length - 1 : leftOutAt(rungs, room.w, (t) => kitMeasure(t, room.size, 400))
  const rung = rungs[at]!
  const cut = vary === null ? -1 : rung.lastIndexOf(vary.fig)
  return (
    <span ref={ref} title={at === 0 ? undefined : rungs[0]}>
      {vary === null || cut < 0 ? (
        <Txt>{rung}</Txt>
      ) : (
        <>
          <Txt>{rung.slice(0, cut)}</Txt>
          <span className="vy" title={vary.title}>
            {vary.fig}
            <SrText>{VARIES_SR}</SrText>
          </span>
          <Txt>{rung.slice(cut + vary.fig.length)}</Txt>
        </>
      )}
    </span>
  )
}

function wrapCard(text: string): string[] {
  const out: string[] = []
  let cur = ''
  for (const wd of text.split(' ')) {
    const t = cur ? `${cur} ${wd}` : wd
    if (cur && kitMeasure(t, 10, 400) > G.cardR) {
      out.push(cur)
      cur = wd
    } else cur = t
  }
  if (cur) out.push(cur)
  return out
}

/** No DA2 request: a system without a call (not asked, or none shown). */
const NO_ENV: readonly EngineRequest<DashaBoundaryEnvelope>[] = []
/** A later series not yet asked (`late`): no request. */
const NO_REQ: readonly EngineRequest[] = []

/**
 * The top axis kept in view while the drawing scrolls (IN-river §11.3 Height, "sticky keys"): the scene's own axis marks
 * and texts (layout.ts `axisBand`) in a sticky band over the drawing's top, from the keys' column to its end; hidden from
 * assistive technology (the drawing says them) and from the pointer (a click reaches the row beneath).
 */
function AxisBand({ scene }: { scene: Scene }): React.JSX.Element {
  const band = axisBand(scene)
  const w = scene.w - G.keyX
  return (
    <div className="br-axis-sticky" aria-hidden="true" style={{ height: AXIS_BAND_H, marginBottom: -AXIS_BAND_H, marginLeft: G.keyX, width: w }}>
      <svg className="br-axis-svg" width={w} height={AXIS_BAND_H} viewBox={`${G.keyX} 0 ${w} ${AXIS_BAND_H}`}>
        {band.marks.map((m, i) => {
          const e = markEl(m)
          const { class: cls, ...attrs } = e.attrs
          return createElement(e.tag, { key: i, className: cls, ...attrs })
        })}
        {band.text.map((t) => (
          <TextNode key={t.id} t={t} />
        ))}
      </svg>
    </div>
  )
}

export function BhavaRiver(props: BhavaRiverProps): React.JSX.Element {
  const { chart, tabId, tree, childrenOf, load, selected, onSelect, now, zone, birth } = props
  const { api, display, mode, announce } = useApp()
  const { select } = useSelection()
  useEffect(() => setRiverBridge(api, mode), [api, mode])
  // the period inspector finds this tab's river through the tab's chart (data.ts `useRiverTab`)
  useEffect(() => {
    if (tabId) noteRiverTab(props.natal, tabId)
  }, [props.natal, tabId])
  const numerals = display.format.numerals
  const singleKeys = display.ui.singleKeyShortcuts
  // every figure in the numerals setting, a citation in Latin digits (C23)
  const num = useCallback((s: string) => citedNumerals(s, numerals), [numerals])
  const tab = tabId ?? 'none'
  const view = useInstrumentView(tabId, RIVER_ID)
  const bus = useTabBus(tabId)
  const instant = bus.instant === 'now' ? now : bus.instant
  // Ref forced to Candra: an unknown birth time (no Lagna) or a polar one (the Lagna's stability not computed)
  const off = lagnaOff(chart, props.natal)
  const ref = riverRef(off === null, view)
  const forced = off ? forcedRef(off, polarNote(chart.warnings)) : null
  const x = riverX(view)
  const fonts = useKitFonts()

  // ----- the tree's levels and the window
  const [md, ad] = useMemo(() => treeLevels(tree, periodId), [tree])
  const life = useMemo(() => lifeSpan(md), [md])
  const busWin = useMemo(() => (view.window ? clampWindow(view.window, life) : defaultWindow(md, now)), [view.window, life, md, now])
  // the window a SHIFT draws frame by frame, held here, so a frame re-renders the River alone; the tab bus is written
  // once, at the commit (S18 port-C review 1 item 17: each frame's bus write re-rendered every subscriber of the tab's
  // bus, the time bar's too, inside the frame's time)
  const [shiftWin, setShiftWin] = useState<TimeWindow | null>(null)
  const win = shiftWin ?? busWin
  const setWin = useCallback((w: TimeWindow) => tabId && setView(tabId, RIVER_ID, { window: clampWindow(w, life) }), [tabId, life])
  const [bodyRef, width] = useWidth()
  const W = Math.max(1, (width ?? RIVER_MIN_W) - G.x0)
  const span = win.end - win.start

  // ----- rungs (A1, with their hysteresis: the last committed rungs)
  const [prevRungs, setPrevRungs] = useState<readonly RowRung[]>([])
  const mdRung = rowRung((medianDays(md, win) * W) / span, prevRungs[0])
  const adRung = rowRung((medianDays(ad, win) * W) / span, prevRungs[1])
  // the PD row's rung while its periods are on their way: estimated from the ADs in view (no request below resolution)
  const pdEst = rowRung(pdEstimatePx(ad, win, W), prevRungs[2])
  const pdWanted = pdEst !== 'mid'

  // What the birth time leaves open (R-K, W8; model.ts `riverOpen`): an unknown time's picked seed's span (its birth is
  // the span's middle) holds the Moon's sign and each graha's, or leaves one open (UT-6.4 keys; the day's where the seed
  // has none, which hold them); a known time's ±U the Lagna's and the Moon's (the engine's sensitivity facts). X itself
  // is open with the reference's sign; a lord's link with the signs it reads (`linkOpen`), and only those are dotted.
  const ro = useMemo(() => riverOpen(chart, props.natal, ref), [chart, props.natal, ref])
  const seedRow = ro.row
  const o = ro.open
  // what every request with an input asks with: under an unknown time the seed's birth with its time known (C165), but
  // the working seed's PD row, which reads the tree's own loader (below; C172(a))
  const ask = useMemo(() => riverAsk(chart, props.natal, seedRow), [chart, props.natal, seedRow])

  // ----- DA1
  const linkReqs = useMemo(() => [linksRequest(api, tab, ask, ref)] as const, [api, tab, ask, ref])
  const linksJ = useEngineRequests<[BhavaLinks]>(linkReqs)
  const house = linksJ.status === 'done' ? (linksJ.values[0].houses[x - 1] ?? null) : null
  // the card's top from the chart (OV1) while DA1 is on its way, for the Lagna reference
  const ov = chart.bhavesha && chart.bhavesha.reference === 'lagna' && ref === 'lagna' ? (chart.bhavesha.houses[x - 1] ?? null) : null
  const xSign = house?.sign ?? ov?.sign ?? null

  // ----- the PD row: one DA3 call for the ADs in view, its window kept while it holds them (IN-river §11.1). The working
  // seed's tree is the tab's own chart's, at the working moment, which no birth in whole seconds gives again: DA3 at the
  // seed's asked birth answers periods up to a second away, never the tree's (their ids differ), so there the row reads
  // the tree's own loader, one call per AD in view without its PDs (`pdRequest`, as the all-three row does; C172(a))
  const pdByLoad = ask !== chart
  const adsInView = useMemo(() => inWindow(ad, win), [ad, win])
  const pdAds = useMemo(() => (pdWanted ? adsInView : []), [pdWanted, adsInView])
  const [pw, setPw] = useState<TimeWindow | null>(null)
  // the PDs DA3 has given for this tree, kept across windows (each AD's whole, as the tree's), so a pan back or a step
  // to a period the tree has open draws the row at once while a new window's call is on its way; merged once per
  // request set (the joint state is a new object at each render, the memoised request array is not)
  const [pdSeen, setPdSeen] = useState<{ tree: DashaTree; from: readonly EngineRequest<DashaPeriod[]>[] | null; kids: ReadonlyMap<string, DashaPeriod[]> }>(() => ({ tree, from: null, kids: new Map() }))
  // an AD's PDs: DA3's where it has given them, else the tree's (the all-three row's loads, a row the tree opened)
  const kidsOf = useCallback((a: DashaPeriod): DashaPeriod[] | undefined => pdSeen.kids.get(periodId(a)) ?? childrenOf(a), [pdSeen, childrenOf])
  const loadReqs = useMemo(() => (pdByLoad && pdWanted ? pdAds.filter((a) => !kidsOf(a.p)).map((a) => pdRequest(tab, chart, a.p, a.id, load)) : null), [pdByLoad, pdWanted, pdAds, kidsOf, tab, chart, load])
  const winReqs = useMemo(() => (!pdByLoad && pdWanted && pw ? chunks(pw).map((w) => windowRequest(api, tab, ask, w)) : []), [pdByLoad, pdWanted, pw, api, tab, ask])
  const pdReqs = loadReqs ?? winReqs
  const pdJ = useEngineRequests<DashaPeriod[][]>(pdReqs)
  if (pdSeen.tree !== tree) setPdSeen({ tree, from: null, kids: new Map() })
  else if (!pdByLoad && pdJ.status === 'done' && pdReqs.length && pdSeen.from !== pdReqs) setPdSeen({ tree, from: pdReqs, kids: new Map([...pdSeen.kids, ...windowKids(pdJ.values, periodId)]) })
  // a new DA3 window only where an AD in view has no PDs yet and the window held does not hold the ADs in view
  const pwWant = pdWanted && !pdByLoad && pdAds.some((a) => !kidsOf(a.p)) ? pdFetchWindow(ad, adsInView) : null
  if (pwWant && (!pw || !holdsAds(pw, adsInView))) setPw(pwWant)
  const pdReady = pdWanted && pdAds.every((a) => !!kidsOf(a.p))
  const pdRows = useMemo(() => (pdReady ? pdLevel(pdAds, (a) => kidsOf(a.p), periodId) : null), [pdReady, pdAds, kidsOf])
  const pdRung: RowRung = !pdWanted ? 'mid' : pdRows ? rowRung((medianDays(pdRows, win) * W) / span, prevRungs[2]) : pdEst
  const rungs = useMemo(() => [mdRung, adRung, pdRung] as const, [mdRung, adRung, pdRung])
  // kept during render (rowRung is idempotent under its own result, so this settles in one pass)
  if (prevRungs[0] !== rungs[0] || prevRungs[1] !== rungs[1] || prevRungs[2] !== rungs[2]) setPrevRungs(rungs)

  // ----- all three: the PDs of the ADs whose MD and AD lords are both solid (whole life)
  const sAds = useMemo(() => (house ? stackAds(ad, house, tree.jdBirthUt) : []), [house, ad, tree.jdBirthUt])
  const stackReqs = useMemo(() => sAds.filter((a) => !childrenOf(a.p)).map((a) => pdRequest(tab, chart, a.p, a.id, load)), [sAds, childrenOf, tab, chart, load])
  const stackJ = useEngineRequests<DashaPeriod[][]>(stackReqs as readonly EngineRequest<DashaPeriod[]>[])
  const stackReady = !!house && sAds.every((a) => childrenOf(a.p) !== undefined)
  const stackPds = useMemo(() => (stackReady ? pdLevel(sAds, (a) => childrenOf(a.p), periodId) : []), [stackReady, sAds, childrenOf])
  const spans = useMemo(() => (stackReady && house ? allThreeSpans(stackPds, house, tree.jdBirthUt) : null), [stackReady, house, stackPds, tree.jdBirthUt])

  // ----- the later series: the gocara lanes and the caution bands ask once the all-three row has settled (or cannot).
  // Host A answers in turn, so the row, its PDs and its pointer's spread are asked first (IN-river §4). The bands' DA2
  // reads neither X nor the reference: asked once the row has settled for this chart, at any X and reference, and kept
  // for the chart (`lateChart`), so a new X or reference never blanks the bands it holds. A lane reads GO1 and GO2 to
  // X's sign, the bracket GO3: asked once the row has settled for this X and reference (`late`), or at once where the
  // cache holds them (`cached`: asking sends nothing), so a reference that leaves X's sign as it was, or an X seen
  // before, keeps its lanes. Held across pans: a pointer's new spread never holds a lane back.
  const lateKey = `${x}|${ref}`
  const [lateFor, setLateFor] = useState<{ chart: ChartResult | null; k: string }>({ chart: null, k: '' })
  const lateChart = lateFor.chart === chart
  const late = lateChart && lateFor.k === lateKey

  // ----- gocara: the window from birth, snapped out (a pan inside it asks nothing new)
  const [tw, setTw] = useState<TimeWindow | null>(() => transitWindow(win, tree.jdBirthUt, life))
  const twWant = transitWindow(win, tree.jdBirthUt, life)
  if (twWant && (!tw || !coversWindow(tw, win, tree.jdBirthUt, life))) setTw(twWant)
  const go1 = useMemo(() => (tw ? signSpansRequest(api, tab, ask, tw) : null), [api, tab, ask, tw])
  const juAll = useMemo(() => (go1 && tw && xSign !== null ? [go1, aspectSpansRequest(api, tab, ask, 'Ju', xSign, tw, mode)] : []), [api, tab, ask, tw, xSign, go1, mode])
  const saAll = useMemo(() => (go1 && tw && xSign !== null ? [go1, aspectSpansRequest(api, tab, ask, 'Sa', xSign, tw, mode)] : []), [api, tab, ask, tw, xSign, go1, mode])
  const go3All = useMemo(() => (tw ? [doubleTransitRequest(api, tab, ask, x, ref, tw)] : []), [api, tab, ask, tw, x, ref])
  const juReqs = late || cached(juAll) ? juAll : NO_REQ
  const saReqs = late || cached(saAll) ? saAll : NO_REQ
  const go3Reqs = late || cached(go3All) ? go3All : NO_REQ
  const juJ = useEngineRequests<[TransitSignSpans, GocaraAspectSpans]>(juReqs as unknown as readonly [EngineRequest<TransitSignSpans>, EngineRequest<GocaraAspectSpans>])
  const saJ = useEngineRequests<[TransitSignSpans, GocaraAspectSpans]>(saReqs as unknown as readonly [EngineRequest<TransitSignSpans>, EngineRequest<GocaraAspectSpans>])
  const go3J = useEngineRequests<[DoubleTransitSpans]>(go3Reqs as unknown as readonly [EngineRequest<DoubleTransitSpans>])
  // no lane to wait for: the view ends before birth or starts after the transits' reach
  const preBirthOnly = win.end <= tree.jdBirthUt || win.start >= Math.min(life.end, transitsEnd(tree.jdBirthUt))
  const juSpans = useMemo(() => (preBirthOnly ? [] : juJ.status === 'done' && juReqs.length ? laneSpans(juJ.values[0], juJ.values[1]) : null), [preBirthOnly, juJ, juReqs.length])
  const saSpans = useMemo(() => (preBirthOnly ? [] : saJ.status === 'done' && saReqs.length ? laneSpans(saJ.values[0], saJ.values[1]) : null), [preBirthOnly, saJ, saReqs.length])
  const bracket = useMemo(() => (preBirthOnly ? [] : go3J.status === 'done' && go3Reqs.length ? bracketSpans(go3J.values[0]) : null), [preBirthOnly, go3J, go3Reqs.length])

  // ----- words
  const sens = chart.sensitivity
  const uSec = sens?.uncertaintySec ?? 0
  // ±U as the chip says it, `assumed` where it is the Settings default the chart does not record (W9, W11)
  const uText = sens && uSec > 0 ? `${sens.uncertaintySource === 'settings' ? 'assumed ' : ''}${uncertaintyText(uSec, numerals)}` : null
  // the card's dṛṣṭi and SAV rows read DA1 at the span's other instants, where a D1 sign changes within it and X does
  // not (model.ts `riverOpen` reads, IN-river §4)
  const ends = ro.reads.length ? ro.reads : null
  const endReqs = useMemo(() => {
    if (!ends) return []
    const at = off === 'unknown' ? props.natal : chart
    return ends.map((t) => linksAtRequest(api, tab, chart, candidateInput(at, t), t, ref))
  }, [ends, off, props.natal, chart, api, tab, ref])
  const endsJ = useEngineRequests<BhavaLinks[]>(endReqs)
  const endHouses = useMemo((): readonly BhavaLinkX[] | null | undefined => (!ends ? null : endsJ.status === 'done' ? endsJ.values.map((v) => v.houses[x - 1]!) : undefined), [ends, endsJ, x])
  // DA1 at those instants (null: none read); while X itself is open each link and the lord and holds rows read them too
  // (`linkOpen`, `cardOpen`, IN-river §8), so the links and those rows wait for them (R-R: never late and unannounced)
  const at = endHouses ?? null
  const linksHeld = o.ref && endHouses === undefined
  const linkOf = useMemo(() => (house && !linksHeld ? (g: PlanetId): Link => linkFor(house, g) : null), [house, linksHeld])
  // where the birth can fall, in the words every surface uses (data.ts `openWithin`; W9, W10, W17)
  const openWithin = useMemo(() => withinWords(chart, props.natal, seedRow, display), [chart, props.natal, seedRow, display])
  const unsureWhy = openWhy(o, ref, openWithin, mode)
  // the rate is dropped where it is the Lagna's beyond the polar rule (the engine does not compute the Lagna's stability
  // there, SENSITIVITY_LAGNA_POLAR: `rateWords`); an unknown time's spread is over the picked seed's span (the engine's
  // earliest and latest first mahādaśā end, each side kept, C44)
  const polarSeed = polarSeeded(off, chart.settings.dasha.vimshottari.seed)
  const seedSp = useMemo(() => (off === 'unknown' && seedRow && md[0] ? seedSpread(md[0].e, seedRow.c.md1EndEarliest, seedRow.c.md1EndLatest) : null), [off, seedRow, md])
  // every boundary moves with the birth over the seed's span as the first end does (`seedShift`): each date of one the
  // river prints is said as the months it can fall between, a label's in the Varies mark (R-K, W8; IN-river §8)
  const shift = useMemo(() => (off === 'unknown' && seedRow && md[0] ? seedShift(md[0].e, seedRow.c.md1EndEarliest, seedRow.c.md1EndLatest) : null), [off, seedRow, md])
  const forcedNote = forced?.title ?? null
  // the birth an unknown time's periods assume, the seed named (W10) as the Daśā view's fact line names it (`seedRangeTitle`)
  const seedName = seedRow ? seedLordName(seedRow, mode) : null
  const unknownBirth =
    off !== 'unknown' ? null : seedRow ? `${dashaDateTime(seedRow.at, zone, display)}, ${seedRow.working ? 'the working moment, in the span' : 'the middle of the span'} of seed ${seedName} (${candidateSpan(seedRow, props.natal, display)})` : `${dashaDateTime(tree.jdBirthUt, zone, display)}`
  const key = useCallback((g: PlanetId) => pointAbbr(g, display), [display])
  const date = useCallback((jd: number) => dashaDate(jd, zone, display, birth), [zone, display, birth])
  const dateTime = useCallback((jd: number) => dashaDateTime(jd, zone, display, false, birth), [zone, display, birth])
  const ym = useCallback((jd: number) => {
    const w = dashaWall(jd, zone, birth)
    return num(`${String(w.year).padStart(4, '0')}-${String(w.month).padStart(2, '0')}`)
  }, [zone, birth, num])
  const spanWords = useCallback((s: number, e: number) => spanSaid(s, e, date, shift, ym), [date, shift, ym])
  const path = useCallback((p: RPeriod) => p.p.path.map((k) => pointAbbr(k as PlanetId, display)).join(' › '), [display])
  const nodes = chart.settings.jaimini.drishti.nodes
  const script = display.labels.script === 'hi' ? 'hi' : 'en'

  // ----- the opt-in rows (IN-river §11.3): the chart's own trees, kept per tab; none under an unknown time (`optOffer`:
  // the picked Viṃśottarī seed's birth is no other system's seed, and a seed does not fix the Lagna Cara runs from; R-K)
  const offer = useMemo(() => optOffer(off), [off])
  const optOn = useMemo((): readonly OptSystem[] => offer.filter((q) => q.why === null && bus.open[optOpenKey(q.sy)] === true).map((q) => q.sy), [offer, bus.open])
  const optLv = useMemo(() => new Map(optOn.map((sy) => [sy, optLevels(chart.dashas[sy], periodId)] as const)), [optOn, chart])
  const [prevOpt, setPrevOpt] = useState<Readonly<Record<string, RowRung>>>({})
  const optRungs = useMemo(() => {
    const out: Record<string, RowRung> = {}
    for (const [sy, lv] of optLv) lv.forEach((level, i) => (out[`${sy}${i}`] = rowRung((medianDays(level, win) * W) / span, prevOpt[`${sy}${i}`])))
    return out
  }, [optLv, win, W, span, prevOpt])
  if (Object.keys(optRungs).some((k) => optRungs[k] !== prevOpt[k])) setPrevOpt(optRungs)

  // ----- the caution bands (DA2, IN-river §11.2): the view's window widened by what a boundary can reach, snapped out
  // and kept while it holds the view so widened; per system drawn, at its deepest drawn level, each system's calls joined
  // on their own, issued last (after the gocara lanes', `late`). None under an unknown time (DA2 refuses it) or for a time recorded as exact (U = 0), nor
  // beyond the polar rule for a system the Lagna seeds (DA2 refuses it there; `lagnaSeeded`)
  const seed = chart.settings.dasha.vimshottari.seed
  const bandsAsk = off !== 'unknown' && uSec > 0
  const polarNoBands = useCallback((sy: DashaSystem): boolean => bandsAsk && off === 'polar' && lagnaSeeded(sy, seed), [bandsAsk, off, seed])
  const bandSys = useMemo((): readonly DashaSystem[] => (bandsAsk ? (['vimshottari', ...optOn] as const).filter((sy) => !polarNoBands(sy)) : []), [bandsAsk, optOn, polarNoBands])
  // the widest own piece DA2 has returned for this chart (a boundary further out than the window reached can wash the view)
  const [reach, setReach] = useState<{ chart: ChartResult; d: number }>({ chart, d: 0 })
  const reachD = reach.chart === chart ? reach.d : 0
  const need = bandNeed(Math.max(0, ...bandSys.map((sy) => expectedShift(chart.dashas[sy], uSec))), reachD)
  const [bw, setBw] = useState<{ w: TimeWindow; need: number } | null>(null)
  if (bandSys.length && (!bw || bw.need < need || !holdsView(bw.w, win, life, need))) setBw({ w: bandWindow(win, life, need), need })
  const depths = bandSys.map((sy) => `${sy}:${sy === 'vimshottari' ? (rungs[2] !== 'mid' ? 3 : rungs[1] !== 'mid' ? 2 : 1) : optRungs[`${sy}1`] !== 'mid' ? 2 : 1}`).join(',')
  const envPlan = useMemo(() => {
    const by: Partial<Record<DashaSystem, readonly EngineRequest<DashaBoundaryEnvelope>[]>> = {}
    if (!bw || !depths || !lateChart) return by
    for (const q of depths.split(',')) {
      const [sy, d] = q.split(':') as [DashaSystem, string]
      by[sy] = chunks(bw.w).map((w) => envelopeRequest(api, tab, ask, sy, Number(d) as 1 | 2 | 3, uSec, w))
    }
    return by
  }, [bw, depths, api, tab, ask, uSec, lateChart])
  const envV = useEngineRequests<DashaBoundaryEnvelope[]>(envPlan.vimshottari ?? NO_ENV)
  const envY = useEngineRequests<DashaBoundaryEnvelope[]>(envPlan.yogini ?? NO_ENV)
  const envA = useEngineRequests<DashaBoundaryEnvelope[]>(envPlan.ashtottari ?? NO_ENV)
  const envC = useEngineRequests<DashaBoundaryEnvelope[]>(envPlan.chara ?? NO_ENV)
  // each system drawn: its boundaries by level once its calls have landed within the window's reach, else pending
  // (its own box only) or failed (its rows draw no band; the card names the failure)
  const bandsBy = useMemo(() => {
    const joints = { vimshottari: envV, yogini: envY, ashtottari: envA, chara: envC }
    const out = new Map<DashaSystem, ((level: number) => Band[]) | 'pending' | 'failed'>()
    let wider = 0
    for (const sy of bandSys) {
      const j = joints[sy]
      if (!bw || !envPlan[sy]) out.set(sy, 'pending')
      else if (j.status === 'failed') out.set(sy, 'failed')
      else if (j.status !== 'done') out.set(sy, 'pending')
      else {
        const r = ownReach(j.values)
        // a boundary's own piece reaches further than the window was asked for: ask again, wider
        if (bandNeed(0, r) > bw.need + 1e-9) {
          wider = Math.max(wider, r)
          out.set(sy, 'pending')
        } else {
          const envs = j.values
          out.set(sy, (level: number) => bandsOf(envs, level))
        }
      }
    }
    return { out, wider }
  }, [envV, envY, envA, envC, bandSys, bw, envPlan])
  if (bandsBy.wider > reachD) setReach({ chart, d: bandsBy.wider })
  const bandIx = useCallback((sy: DashaSystem, level: number): Band[] | null => {
    const b = bandsBy.out.get(sy)
    return typeof b === 'function' ? b(level) : null
  }, [bandsBy])
  const kpx = W / span
  /** A row's bands (null: not asked, pending, or the row on its midline), titled with each boundary's dates. */
  const bandRow = useCallback(
    <P extends { s: number }>(bands: readonly Band[] | null, level: readonly P[] | null, rung: RowRung, what: string, pathOf: (p: P) => string, sequence = false): RowBands | null => {
      if (!bands || !level || rung === 'mid') return null
      const byStart = new Map(level.map((p) => [p.s, p]))
      return rowBands(bands, win, tree.jdBirthUt, kpx, {
        within: openWithin,
        what,
        date,
        dateTime,
        pathAt: (jd) => {
          const p = byStart.get(jd)
          return p ? pathOf(p) : null
        },
        num,
        sequence,
      })
    },
    [win, tree.jdBirthUt, kpx, date, dateTime, openWithin, num],
  )
  const vimLevels = useMemo(() => [md, ad, pdRows] as const, [md, ad, pdRows])
  const vimBands = useMemo(() => ([0, 1, 2] as const).map((lvl) => bandRow(bandIx('vimshottari', lvl + 1), vimLevels[lvl], rungs[lvl], LEVEL_IAST[lvl].toLowerCase(), path)), [bandRow, bandIx, vimLevels, rungs, path])
  /** A period's band in words for the spoken list: its start a drawn boundary after birth in view (IN-river §11.2). */
  const bandSayOf = useCallback(
    (sy: DashaSystem, p: { s: number; lvl: number }, rung: RowRung): string | null => {
      if (rung === 'mid' || p.s < tree.jdBirthUt || p.s < win.start || p.s >= win.end) return null
      const b = bandIx(sy, p.lvl + 1)?.find((q) => q.jd === p.s)
      return b ? `within ${openWithin} its start can fall ${bandDates(b, date, dateTime)}` : null
    },
    [bandIx, tree.jdBirthUt, win, openWithin, date, dateTime],
  )
  // the engine's polar words where a system the Lagna seeds draws no band (IN-river §11.2)
  const polar = polarWords(polarNote(chart.warnings))
  const cara = useMemo(() => charaVaries(chart, off), [chart, off])

  // Aṣṭottarī's applicability over ±U while its row is on: the engine's flag read at the stretches' instants (IN-river §11.3)
  const ashSpread = useAshtottariSpread(api, tabId, optOn.includes('ashtottari') ? chart : null, off)

  // the opt-in blocks: their rows, links (DA1 on the period's graha; Cara by its sign's lord and occupants), words and bands
  const allLinks = linksJ.status === 'done' ? linksJ.values[0] : null
  const optBlocks = useMemo(
    () =>
      optOn.map((sy) => {
        const [om, oa] = optLv.get(sy)!
        const rungsO: [RowRung, RowRung] = [optRungs[`${sy}0`] ?? 'label', optRungs[`${sy}1`] ?? 'label']
        const name = OPT_NAME[sy]
        const say = (p: OPeriod): string | null => {
          if (!house || !allLinks) return null
          if (p.sign !== null) return charaSay(house, allLinks, p.sign, x, (g) => pointName(g, mode))
          return p.g ? `${sy === 'yogini' ? 'her graha ' : ''}${pointName(p.g, mode)} ${linkSay(linkFor(house, p.g), x)}` : null
        }
        // a period's path in its keys, a yoginī by the key of the graha born of her (`shortKey`, as the lanes and the
        // inspector's path write her): her own name already heads the line (`Yoginī mahādaśā Dhanyā (Guru) (Ju)`)
        const opath = (p: OPeriod): string => [p.parent, p].flatMap((q) => (q ? [shortKey(q.p, display) ?? rulerKey(sy, q.key, display)] : [])).join(' › ')
        // Aṣṭottarī's applicability for a known time under a rule other than `always` (the engine's flag, the Daśā view's note)
        const appl = sy === 'ashtottari' && off !== 'unknown' ? ashtottariApplicabilityNote(chart.dashas.ashtottari, chart.settings.dasha.ashtottari.applicability, { point: (id) => pointName(id, mode) }, null) : null
        const am = chart.dashas.ashtottari.applicable
        const reading = sy === 'yogini' ? ['by her graha'] : sy === 'ashtottari' ? ['by its lord', ...(appl ? [am === true ? 'applies' : am === false ? 'does not apply' : 'undecided'] : [])] : ['by lord and occupants', 'a convention']
        // the word the birth time can change (`useAshtottariSpread`, W8): another value read within ±U, or a polar Lagna;
        // its rule held while a read is on its way
        const applWhy = appl && !appl.undecided ? ashtottariVariesWhy(ashSpread, openWithin, polar) : null
        const applHeld = appl !== null && !appl.undecided && ashSpread.state === 'pending'
        const applFailed = appl !== null && !appl.undecided && ashSpread.state === 'failed'
        const readingTitle = num(
          sy === 'yogini'
            ? `Each yoginī's period reads the link to ${x} of the graha born of her (BPHS 46.195–199), by the Viṃśottarī rows' rule`
            : sy === 'ashtottari'
              ? `Each period reads its lord's link to ${x}, by the Viṃśottarī rows' rule.${appl ? ` ${appl.text}${applWhy ? ` ${applWhy}` : ''}` : ''}`
              : `A Cara period reads its sign's lord and the grahas in it, as the engine gives them: solid where one of them rules or occupies ${x}, else tint where one has a tint link; no rail. A convention, not a classical rule.`,
        )
        // in --caution under the reading: no band where DA2 refuses the system (polar), and Cara's every period varying
        // where the Lagna's sign is not stable within ±U (`charaVaries`)
        const varies = sy === 'chara' && cara
        const notes = [
          ...(polarNoBands(sy) ? [{ text: 'no caution bands', title: num(`No caution bands: the ${name} periods run from the Lagna. ${polar}`) }] : []),
          ...(varies ? [{ text: 'varies with birth time', title: num(off === 'polar' ? `Every Cara period, its sign, its direction and its years, can change with the birth time: the Cara periods run from the Lagna's sign. ${polar}` : `Every Cara period, its sign, its direction and its years, depends on the birth time: the Lagna changes sign within ${openWithin}`) }] : []),
        ]
        const block: OptBlock = {
          sys: sy,
          name,
          reading,
          readingTitle,
          notes,
          varies,
          vary: applWhy ? { line: 1, state: 'open' } : applHeld ? { line: 1, state: 'pending' } : null,
          rows: [om, oa],
          rungs: rungsO,
          link: house && allLinks && !linksHeld ? (p) => optLink(house, allLinks, p) : null,
          open: (p) => varies || (house && allLinks ? optOpen(house, allLinks, p, o, ro.occ, at) : o.ref),
          label: (p) => (p.g ? pointAbbr(p.g, display) : p.sign !== null ? signAbbr(p.sign, script) : String(p.key)),
          title: (p) => {
            const w = say(p)
            // a disputed rail's reading after its words (C31; Cara draws no rail)
            const r = w && house && p.g && p.sign === null ? qualReading(linkFor(house, p.g)) : null
            return num(`${name} ${LEVEL_IAST[p.lvl].toLowerCase()} ${periodTitleName(p.p, mode)} · ${opath(p)} · ${date(p.s)} to ${date(p.e)}${p.e <= tree.jdBirthUt ? ' · before birth' : w ? ` · ${w}${r ? `. ${r}` : ''}` : ''}`)
          },
          // Cara's sequence runs from the Lagna's sign: a jump piece is that whole sequence changing (IN-river §11.2)
          bands: [bandRow(bandIx(sy, 1), om, rungsO[0], `${name} ${LEVEL_IAST[0].toLowerCase()}`, opath, sy === 'chara'), bandRow(bandIx(sy, 2), oa, rungsO[1], `${name} ${LEVEL_IAST[1].toLowerCase()}`, opath, sy === 'chara')],
        }
        // the reading the block's head sets as hidden text, said in words before its notes and periods (IK.md §11)
        const readingSay = `${name} rows, ${sy === 'chara' ? reading.join(', ') : reading[0]}: ${readingTitle.charAt(0).toLowerCase()}${readingTitle.slice(1)}${readingTitle.endsWith('.') ? '' : '.'}`
        const spoken: SpokenOpt = { name, reading: readingSay, notes: [...(applHeld || applFailed ? [standInText(LABEL.appl, applFailed)] : []), ...notes.map((n) => n.title)], rows: [om, oa], rungs: rungsO, title: (p) => periodTitleName(p.p, mode), path: opath, say, band: (p) => bandSayOf(sy, p, rungsO[p.lvl]) }
        return { block, spoken }
      }),
    [optOn, optLv, optRungs, house, allLinks, linksHeld, at, x, mode, display, off, chart, num, o, ro.occ, script, date, tree.jdBirthUt, bandRow, bandIx, bandSayOf, cara, polarNoBands, polar, openWithin, ashSpread],
  )

  // the AD lord's place from the MD lord's (DA4) in Between the lords' words (W17); a count either lord's open sign can
  // change is marked so, in its title and its spoken line (R-K, W8)
  const relation = useCallback(
    (a: RPeriod) => {
      const m = a.parent!.key
      const r = relationOf(m, a.key, (g) => chart.bodies[g].sign)
      const open = relationOpen(m, a.key, o)
      const back = r.n === 1 ? '' : `; ${key(m)} the ${ord(r.m)} from ${key(a.key)}`
      const why = open ? ` · varies with the birth time: ${unsureWhy ?? ''}` : ''
      return { ...r, open, title: num(`${key(a.key)} AD in ${key(m)} MD: ${key(a.key)} is ${relationWords(r.n, key(m))}${back} · ${r.glyph ? GLYPH_WORDS[r.glyph] : ''} (BPHS ch. 52–60; one condition among several)${why}`) }
    },
    [chart, key, o, unsureWhy, num],
  )
  const chainAt = useCallback((t: number): RPeriod[] => {
    const a = atTime(md, t)
    const b = a ? atTime(ad, t) : null
    const kids = b ? kidsOf(b.p) : undefined
    const c = b && kids ? atTime(pdLevel([b], () => kids, periodId), t) : null
    return [a, b, c].filter((p): p is RPeriod => p !== null)
  }, [md, ad, kidsOf])
  const stackChain = useCallback((s: number, e: number): string => {
    const a = chainAt(s + 1e-7).map((p) => key(p.key)).join(' › ')
    const b = chainAt(e - 1e-7).map((p) => key(p.key)).join(' › ')
    return a === b ? a : `${a} to ${b}`
  }, [chainAt, key])
  const near = useMemo(() => (spans ? stackNear(spans, win) : null), [spans, win])
  // the pointer's spread (ruling C44): DA2's own piece of the boundary its span starts at, from one call at depth 3 over
  // that instant joined to the all-three row (R-R), `−N d / +M d` where its sides differ; under an unknown time the
  // seed's span's. None at U = 0, for a Lagna seed beyond the polar rule (DA2 refuses it), or for a span that starts at
  // birth (no boundary there)
  const ptrAt = near?.sp && near.dir !== 0 && near.sp[0] > tree.jdBirthUt ? near.sp[0] : null
  const ptrAsk = ptrAt !== null && bandsAsk && !polarNoBands('vimshottari')
  const ptrReqs = useMemo(() => (ptrAsk && ptrAt !== null ? [envelopeRequest(api, tab, ask, 'vimshottari', 3, uSec, pointerWindow(ptrAt), LABEL.stack)] : []), [ptrAsk, ptrAt, api, tab, ask, uSec])
  const ptrJ = useEngineRequests<DashaBoundaryEnvelope[]>(ptrReqs)
  const ptrEnv = ptrAsk && ptrJ.status === 'done' ? ptrJ.values[0]! : null
  const ptrSpread = useMemo((): Spread | null | undefined => {
    if (ptrAt === null) return null
    if (off === 'unknown') return seedSp
    if (!ptrAsk) return null
    if (!ptrEnv) return undefined
    const pc = pointerPiece(ptrEnv, ptrAt)
    return pc ? pieceSpread(pc) : null
  }, [ptrAt, off, seedSp, ptrAsk, ptrEnv])
  // the all-three row paints once its spans and the pointer's spread have landed (one series, R-R)
  const stackOn = spans !== null && ptrSpread !== undefined
  // the later series may ask now (`late`, kept during render: it settles in one pass)
  if (!late && (stackOn || linksJ.status === 'failed' || stackJ.status === 'failed' || ptrJ.status === 'failed')) setLateFor({ chart, k: lateKey })
  const pointer = useMemo(() => {
    if (!near) return null
    // its date a boundary a picked seed's span moves: in the Varies mark, said as the months it can fall between
    const varies = shift !== null && near.sp !== null && near.dir !== 0
    const runs = pointerRuns(near.dir, near.sp ? ym(near.sp[0]) : null, ptrSpread ?? null).map(num) as [string, string, string]
    return {
      dir: near.dir,
      runs,
      varies,
      // the keyboard's way there: `A` while single keys are on, else the control row's cap (D29; `stackHint`)
      title: num(near.sp ? `The ${near.dir > 0 ? 'next' : 'last'} period linked to ${x} at every level: ${stackChain(near.sp[0], near.sp[1])}, ${spanWords(near.sp[0], near.sp[1])}${ptrSpread ? `; within ${openWithin} its start can fall ${spreadSay(ptrSpread)}` : ''}${varies ? '; its date varies with birth time' : ''} (${stackHint(near.dir > 0 ? 1 : -1, singleKeys, '⇧')})` : `No period of this life links to ${x} at every level`),
      // as the summary names it when the drawing has no room for it (C21): under a seed, its months
      said: varies && near.sp ? num(`${near.dir > 0 ? 'next' : 'last'}, starting ${boundarySaid(near.sp[0], shift, ym)}`) : runs.join('').replace(/[‹›]/g, '').trim(),
    }
  }, [near, num, ym, ptrSpread, openWithin, x, stackChain, spanWords, singleKeys, shift])

  // ----- failed requests (C165): a series whose request failed, or that waits on one that did, is never drawn or said
  // as running: it says `<label>: could not be computed` (the Orrery's words), its pending box is dropped, and the
  // card's note names it. The links wait on DA1 and, while X itself is open, on DA1 at the reads; the card's DA1 rows on
  // both; the all-three row on DA1, its PD loads and the pointer's DA2; a lane on DA1 while X's sign is DA1's alone
  const isFailed = (j: { status: string }): boolean => j.status === 'failed'
  const failedNow = new Set<PendingKey>()
  if (isFailed(linksJ) || (o.ref && isFailed(endsJ))) failedNow.add('links')
  if (isFailed(linksJ) || isFailed(endsJ)) failedNow.add('card')
  if (isFailed(pdJ)) failedNow.add('pd')
  if (isFailed(linksJ) || isFailed(stackJ) || isFailed(ptrJ)) failedNow.add('stack')
  if (isFailed(juJ) || (xSign === null && isFailed(linksJ))) failedNow.add('Ju')
  if (isFailed(saJ) || (xSign === null && isFailed(linksJ))) failedNow.add('Sa')
  if (isFailed(go3J)) failedNow.add('both')
  if (bandSys.some((sy) => bandsBy.out.get(sy) === 'failed')) failedNow.add('bands')
  if (ashSpread.state === 'failed') failedNow.add('appl')
  // one set while the same series fail, so what reads it keeps
  const failedSaid = [...failedNow].join(' ')
  const failedKeys = useMemo(() => new Set(failedSaid.split(' ').filter(Boolean) as PendingKey[]) as ReadonlySet<PendingKey>, [failedSaid])

  // ----- the card
  const card = useMemo((): CardData => {
    const name = BHAVA_NAME[x - 1]!
    const sign = xSign
    const notes: CardData['notes'] = []
    if (forced) for (const t of wrapCard(forced.note)) notes.push({ text: t, cau: false, title: forced.title })
    // the Viṃśottarī periods seeded by the Lagna beyond the polar rule: no band (IN-river §11.2)
    // and every one of them varies with the birth time there, its labels marked (as Cara's; W8)
    if (polarNoBands('vimshottari')) {
      for (const t of wrapCard('no caution bands: Lagna seed')) notes.push({ text: t, cau: true, title: num(`No caution bands: the Viṃśottarī periods run from the Lagna (Settings › ${settingPointer('dasha.vimshottari.seed')}). ${polar}`) })
      notes.push({ text: 'varies with birth time', cau: true, title: num(vimVariesWords(polar)) })
    }
    // what the birth time leaves open, in --caution: X itself, else the grahas whose sign is open (their links dotted);
    // within the seed's span (the seed named, W10) or ±U as the chip says it (W9)
    const within = off === 'unknown' ? `seed ${seedName ?? ''}'s span` : openWithin
    const caution = o.ref ? `${x} depends on birth time within ${within}` : o.signs.length ? `${o.signs.map(key).join(' ')} ${o.signs.length > 1 ? 'change' : 'changes'} sign within ${within}` : null
    if (caution) for (const t of wrapCard(num(caution))) notes.push({ text: t, cau: true, title: num(unsureWhy ?? '') })
    const lord = house?.lord ?? ov?.lord ?? null
    const lordHouse = house?.lordHouse ?? (ov ? ov.lordHouse : null)
    // DA1's occupants by longitude; under an unknown time in graha order, the basis in the row's title (`holdsOrder`, C80)
    const byLon = house?.occupants ?? ov?.occupants ?? null
    const held = byLon ? holdsOrder(byLon, off === 'unknown') : null
    const occupants = held?.gs ?? null
    const orderNote = held?.basis ? `; ${held.basis}` : ''
    const rail = (g: PlanetId): boolean => !!house && linkFor(house, g).rail !== null
    // a swatch's rail qualified (C5) where every graha it stands for has the same qualifier on its rail; the ring's
    // title its words and reading (C31, C54), each graha's where they differ
    const qual = (gs: readonly PlanetId[]): CardRow['qual'] => {
      const ls = house ? gs.filter(rail).map((g) => ({ g, l: linkFor(house, g) })) : []
      const q = ls[0]?.l.qual
      if (!q || !ls.every(({ l }) => l.qual === q)) return null
      const words = (l: Link): string => withReading(qualWords(q, l.occupies, l.rules), l)
      const one = ls.every(({ l }) => words(l) === words(ls[0]!.l))
      return { q, title: one ? words(ls[0]!.l) : ls.map(({ g, l }) => `${pointName(g, mode)}: ${words(l)}`).join(' ') }
    }
    // a swatch stands for its grahas' links: dotted where the birth time can change one (as their bodies)
    const lopen = (g: PlanetId): boolean => (house ? linkOpen(house, g, o, at) : o.ref || o.signs.includes(g))
    // a value the birth time can change (`cardOpen`: the engine's facts, never the grahas listed; W8): the Varies rule
    const co = house && endHouses !== undefined ? cardOpen(house, ro, endHouses) : { lord: o.ref || (lord !== null && o.signs.includes(lord)), holds: o.ref || (sign !== null && ro.occ.includes(sign)), drishti: o.ref }
    const why = (open: boolean): string => (open ? ` · varies with the birth time: ${unsureWhy ?? openWithin}` : '')
    const railWords = (gs: readonly PlanetId[]): string => {
      const rs = house ? gs.filter(rail) : []
      return rs.length ? ` · ${rs.map((g) => `${pointName(g, mode)} ${railSay(linkFor(house!, g).rail!, x, linkFor(house!, g))}`).join('; ')}` : ''
    }
    const rows: CardRow[] = []
    if (lord && lordHouse !== null && !linksHeld) rows.push({ k: 'lord', v: `${key(lord)} in ${num(String(lordHouse))}`, runs: ['', key(lord), ` in ${num(String(lordHouse))}`], sw: 'solid', rail: rail(lord), qual: qual([lord]), open: lopen(lord), vy: co.lord, title: num(`${pointName(lord, mode)}, lord of ${x}, stands in the ${ord(lordHouse)} from ${refFrom(ref)}: its periods are drawn solid (it rules ${x})${railWords([lord])}${why(co.lord)}`), data: { pc: 'lord', g: lord } })
    // W15: an empty value is `—`, `none` in its title
    if (occupants && !linksHeld) rows.push({ k: 'holds', v: occupants.length ? occupants.map(key).join(' ') : '—', sw: occupants.length ? 'solid' : null, rail: occupants.some(rail), qual: qual(occupants), open: occupants.some(lopen), vy: co.holds, title: num(`${occupants.length ? `In ${sign !== null ? signName(sign, mode) : 'X'}: ${occupants.map((g) => pointName(g, mode)).join(', ')}; ${holdsWords(occupants.length, x)}${orderNote}` : `none: no graha occupies ${x}`}${railWords(occupants)}${why(co.holds)}`), data: { pc: 'holds' } })
    let linkRows: CardRow[] | null = null
    // the DA1 rows wait for DA1 and, where the dṛṣṭi row reads them, DA1 at the span's ends (R-R)
    if (house && endHouses !== undefined) {
      const full = house.fullDrishti
      const sav = chart.ashtakavarga.sav
      const sum = sav.reduce((a, b) => a + b, 0)
      // the SAV mean truncated to one place, as the Inspector prints it (R-I)
      const mean = Math.floor((sum / 12) * 10) / 10
      const bav = settingWords(CALC_SETTING_CATALOGUE, 'strength.ashtakavarga.bavVariant', chart.settings.strength.ashtakavarga.bavVariant)?.value ?? chart.settings.strength.ashtakavarga.bavVariant
      const partial = house.partialDrishti.length ? `Partial: ${house.partialDrishti.map((g) => pointName(g, mode)).join(', ')} (not drawn)` : 'No partial dṛṣṭi'
      // X's SAV (the Lagna one of its contributors) as the seed's span or ±U leaves it (`savOpen`: the seed's key, or DA1
      // at ±U's other instants; beyond the polar rule open, the Lagna's stability not computed); the matter varga's signs
      // as the span or ±U leaves them (`matterVargaOpen`)
      const savOpen = savVaries(house, ro, endHouses ?? null, off === 'polar')
      const mv = house.matterVarga
      const mvOpen = !!mv && matterVargaOpen(mv, ref, ro)
      const openTitle = (what: string): string => num(`${what} changes with the birth time within ${openWithin}: not drawn as one value`)
      linkRows = [
        { k: 'dṛṣṭi', v: full.length ? full.map(key).join(' ') : '—', sw: full.length ? 'tint' : null, rail: full.some(rail), qual: qual(full), open: full.some(lopen), vy: co.drishti, title: num(`${full.length ? `Full graha dṛṣṭi on ${x} (BPHS 26.2–5): ${full.map((g) => pointName(g, mode)).join(', ')}` : `none: no full graha dṛṣṭi on ${x} (BPHS 26.2–5)`}. ${partial}${railWords(full)}${why(co.drishti)}`), ...(house.partialDrishti.length ? { note: 'partial not drawn' } : {}), data: { pc: 'drishti' } },
        savOpen
          ? { k: 'SAV', v: 'varies', sw: null, rail: false, vy: true, title: off === 'polar' && !ro.open.ref ? num(`Sarvāṣṭakavarga of ${x} can change with the birth time: the Lagna is one of its contributors. ${polar}`) : openTitle(`Sarvāṣṭakavarga of ${x} (the Lagna is one of its contributors)`), note: 'with birth time', data: { pc: 'sav' } }
          : { k: 'SAV', v: num(String(house.sav)), sw: null, rail: false, sav: { v: house.sav, mean: sum / 12 }, title: num(`Sarvāṣṭakavarga: ${house.sav} bindus of 56; the tick is the mean, ${sum} / 12 (${bav} tables)`), note: num(`mean ${mean.toFixed(1)}`), data: { pc: 'sav' } },
      ]
      if (mv && mvOpen) linkRows.push({ k: mv.varga, v: 'varies', sw: null, rail: false, vy: true, title: openTitle(matterVargaOpenWhat(mv.varga, x, ref)), note: 'with birth time', data: { pc: 'varga' } })
      else if (mv) linkRows.push({ k: mv.varga, v: num(`L${x} ${key(mv.lord)} in ${mv.house}`), runs: [num(`L${x} `), key(mv.lord), num(` in ${mv.house}`)], sw: null, rail: false, title: num(matterVargaTitle(mv, x, ref, pointName(mv.lord, mode))), data: { pc: 'varga' } })
    }
    return {
      title: num(`${x} ${name}`),
      titleTitle: num(`Bhāva ${x}, ${name}, the ${ord(x)} from ${refFrom(ref)}: ${BHAVA_GLOSS[x - 1]} (${BHAVA_GLOSS_SOURCE}) · click to select this bhāva`),
      sign: sign !== null ? `${signAbbr(sign, display.labels.script === 'hi' ? 'hi' : 'en')} ${signName(sign, mode)}` : '',
      signIndex: sign,
      signTitle: sign !== null ? num(`${signName(sign, mode)}, the ${ord(x)} from ${refFrom(ref)}`) : '',
      from: `from ${refName(ref)}`,
      notes,
      rows,
      linkRows,
    }
  }, [x, xSign, off, o, ro, endHouses, at, linksHeld, forced, openWithin, unsureWhy, seedName, house, ov, key, num, ref, chart, display.labels.script, mode, polarNoBands, polar])

  // the card in words (the card's rows are hidden text in the drawing): its head, then each row's facts (`cardLines`)
  const cardSay = useMemo(
    () => cardLines(num(`Promise card: bhāva ${x}, ${BHAVA_NAME[x - 1]!}${xSign !== null ? `, ${signName(xSign, mode)}` : ''}, the ${ord(x)} from ${refFrom(ref)}: ${BHAVA_GLOSS[x - 1]!} (${BHAVA_GLOSS_SOURCE}).`), card.rows, card.linkRows, LABEL.card, failedKeys.has('card')),
    [x, xSign, mode, ref, card, num, failedKeys],
  )

  // ----- the drawing
  const segTitle = useCallback(
    (p: RPeriod) => {
      const before = p.e <= tree.jdBirthUt
      const l = linkOf ? linkOf(p.key) : null
      // a disputed rail's reading after its words (C31)
      return num(`${path(p)} ${LEVELS[p.lvl]} · ${spanWords(p.s, p.e)}${before ? ' · before birth' : l ? ` · ${withReading(`${key(p.key)} ${linkSay(l, x)}`, l)}` : ''}`)
    },
    [tree.jdBirthUt, linkOf, path, spanWords, key, x, num],
  )
  // the balance chip at birth; under a picked seed whose span moves the first mahādaśā's end, Varies with its range
  // (`seedBalanceOpen`, `seedRangeTitle`, as the Daśā view's fact line reads them; R-K, W8)
  const balance = useMemo((): RiverFmt['balance'] => {
    const p0 = tree.periods[0]
    if (!p0 || typeof p0.key !== 'string') return null
    const text = `${key(p0.key as PlanetId)} ${balanceText(tree, numerals)}`
    const open = off === 'unknown' && seedBalanceOpen(seedRow, 'vimshottari', (jd) => dashaDate(jd, zone, display))
    return { text, open, title: `Birth: balance of the first mahādaśā ${text}${open && seedRow ? `. ${seedRangeTitle(seedRow, props.natal, display, mode)}` : ''}` }
  }, [tree, key, numerals, off, seedRow, zone, props.natal, display, mode])
  const fmt = useMemo((): RiverFmt => {
    const d = 1 / (W / span)
    return {
      key: (g) => key(g),
      ym,
      // a start whose month differs at the span's two ends: its range in the kit's words, as the noon scan registers it
      startVaries: (jd) => {
        if (!shift || seedName === null || ym(jd + shift[0]) === ym(jd + shift[1])) return null
        return `Starts ${boundarySaid(jd, shift, ym)} over the span of seed ${seedName}: varies with birth time`
      },
      segTitle,
      signAbbr: (s) => signAbbr(s, display.labels.script === 'hi' ? 'hi' : 'en'),
      laneTitle: (q) => num(`${pointName(q.body, mode)}${q.sign !== null ? ` in ${signName(q.sign, mode)}` : ''} · ${q.kind === 'occupy' ? `transits ${x}` : `aspects ${x}, the ${ord(q.nth ?? 0)} sign from ${pointName(q.body, mode)}`} (${x} counted from ${refFrom(ref)}) · ${date(q.start)} to ${date(q.end)}`),
      graha: (g) => pointName(g, mode),
      ticks: (t0, t1, px) => laneTicks(t0, t1, px, zone).map((t) => ({ jd: t.jd, label: num(t.label) })),
      birthdays: (t0, t1) => {
        const b = birth.wall
        const yrs = (t1 - t0) / 365.2425
        const step = [1, 2, 5, 10, 20].find((n) => (n * W) / yrs >= 28) ?? 20
        const out: { jd: number; k: number }[] = []
        for (let k = 0; k <= 130; k += step) {
          const jd = dayStartJd(b.year + k, b.month, b.day, zone)
          if (jd > t1) break
          if (jd >= t0 && jd >= birth.jdUt) out.push({ jd, k })
        }
        return out
      },
      ageAt: (jd) => {
        const a = ageAtStart({ startJdUt: jd }, zone, birth)
        return a ? num(`${a.years}y ${a.months}m`) : null
      },
      balance,
      scale: num(d >= 1 ? `1 px = ${(Math.trunc(d * 10) / 10).toFixed(1)} d` : `1 px = ${(Math.trunc(d * 240) / 10).toFixed(1)} h`),
      num,
    }
  }, [W, span, key, ym, shift, seedName, segTitle, display.labels.script, x, ref, date, zone, num, birth, balance, mode])

  const instantLabel = `${bus.instant === 'now' ? 'now ' : ''}${dashaDateTime(instant, zone, display, false, birth)}`
  // per lord: whether the birth time can change its link (`linkOpen`); per all-three span: whether any of its lords' can
  const lordOpen = useCallback((g: PlanetId): boolean => (house ? linkOpen(house, g, o, at) : o.ref), [house, o, at])
  const spanOpen = useCallback((s: number, e: number): boolean => stackPds.some((p) => p.s < e && p.e > s && [p.key, p.parent!.key, p.parent!.parent!.key].some(lordOpen)), [stackPds, lordOpen])
  const anyOpen = !!linkOf && !!house && Object.keys(house.lords).some((g) => linkOpen(house, g as PlanetId, o, at))
  const rows = useMemo(() => [md, ad, pdRows] as const, [md, ad, pdRows])
  // the caption band's ±U key wherever the ±U chip gives a figure (C73; no day figure, C44)
  const uKey = useMemo(
    () => (uText && off !== 'unknown' ? { text: `${uText}: where a boundary can fall`, short: uText, title: `The wash over a row's label band: within ${openWithin} of the birth time a boundary can fall anywhere under it; each band's title gives its dates` } : null),
    [uText, off, openWithin],
  )
  const input = useMemo(
    (): RiverInput => ({
      w: W + G.x0,
      win,
      birth: tree.jdBirthUt,
      instant,
      instantLabel,
      x,
      ref,
      rows,
      rungs,
      linkOf,
      xOpen: o.ref,
      vimVaries: polarNoBands('vimshottari'),
      open: lordOpen,
      relation,
      stack: spans && stackOn ? { spans, open: spanOpen, pointer, title: (s, e) => num(`All three levels: ${stackChain(s, e)}, ${spanWords(s, e)}${spanOpen(s, e) ? `; varies with the birth time: ${unsureWhy ?? ''}` : ''}`) } : null,
      lanes: { Ju: juSpans, Sa: saSpans },
      bracket,
      transitsFrom: tree.jdBirthUt,
      transitsTo: transitsEnd(tree.jdBirthUt),
      caption: gocaraCaption(x, ref),
      uKey,
      card,
      fmt,
      bands: vimBands,
      opt: optBlocks.map((b) => b.block),
    }),
    [W, win, tree.jdBirthUt, instant, instantLabel, x, ref, rows, rungs, linkOf, o.ref, polarNoBands, lordOpen, relation, spans, stackOn, spanOpen, unsureWhy, pointer, stackChain, spanWords, juSpans, saSpans, bracket, uKey, card, fmt, num, vimBands, optBlocks],
  )
  const baseScene = useMemo(() => {
    // the kit's fonts generation: a font that lands re-measures every text
    void fonts
    return riverBase(input, kitMeasure)
  }, [input, fonts])
  const layout = useCallback(() => baseScene, [baseScene])
  const selLvl = selected && selected.system === 'vimshottari' && selected.level <= 3 ? ((selected.level - 1) as 0 | 1 | 2) : null
  // a period of an opt-in row shown (ruling C45): its block's index and level
  const selOpt = useMemo(() => {
    const k = selected ? optOn.indexOf(selected.system as OptSystem) : -1
    return selected && k >= 0 && selected.level <= 2 ? { k, sys: optOn[k]!, lvl: (selected.level - 1) as 0 | 1 } : null
  }, [selected, optOn])
  const sel = useMemo((): RiverSel | null => {
    if (!selected) return null
    const at = { id: periodId(selected), s: selected.startJdUt, e: selected.endJdUt }
    if (selLvl !== null) return { ...at, y: G.rows[selLvl], rung: rungs[selLvl] }
    if (selOpt) return { ...at, y: optTop(selOpt.k) + OPT_ROW_Y[selOpt.lvl], rung: optRungs[`${selOpt.sys}${selOpt.lvl}`] ?? 'label' }
    return null
  }, [selected, selLvl, selOpt, rungs, optRungs])
  const state = useCallback((b: Scene) => riverState(b, sel, W + G.x0, win, kitMeasure), [sel, W, win])

  // ----- checks (T-FAIL): Σ MD 120 y, boundaries contiguous
  const checks = useMemo(() => [mdCheck(md), contiguityCheck(pdRows ? [md, ad, pdRows] : [md, ad], [...optLv].map(([sy, lv]) => ({ name: OPT_NAME[sy], levels: lv })))], [md, ad, pdRows, optLv])
  const failed = firstFailure(checks)

  // ----- pending series (R-R): held empty at their final size
  const pending: PendingKey[] = []
  if (!linkOf) pending.push('links')
  if (!card.linkRows) pending.push('card')
  if (pdWanted && !pdRows) pending.push('pd')
  if (!stackOn) pending.push('stack')
  if (!preBirthOnly && !juSpans) pending.push('Ju')
  if (!preBirthOnly && !saSpans) pending.push('Sa')
  if (!preBirthOnly && !bracket) pending.push('both')
  // the caution bands, issued last: each system's box held while its own calls are on their way (Viṃśottarī's rows the
  // first box, then each block's)
  const bandsHeld = (['vimshottari', ...optOn] as const).map((sy) => bandsBy.out.get(sy) === 'pending')
  const bandsPending = bandsHeld.some(Boolean)
  if (bandsPending) pending.push('bands')
  if (baseScene.regions.applPending) pending.push('appl')
  // the card's rows are their own series only where they ask DA1 at the reads (`linksAtRequest`); without the reads they
  // wait on DA1 alone, the link bodies' request, and are held as that series (IN-river §4)
  const pendingLabel: Record<PendingKey, string> = { links: LABEL.links, card: ends ? LABEL.card : LABEL.links, pd: LABEL.pd, stack: LABEL.stack, Ju: laneLabel(pointName('Ju', mode)), Sa: laneLabel(pointName('Sa', mode)), both: LABEL.both, bands: LABEL.bands, appl: LABEL.appl }
  // the card's rows' box is placed by the card's lines above it (the scene's `cardPending` region), Aṣṭottarī's
  // applicability word's by that word (`applPending`)
  const allBoxes = pendingBoxes(W + G.x0, optBlocks.length)
  const boxes = { ...allBoxes, bands: allBoxes.bands.filter((_, i) => bandsHeld[i]), ...(baseScene.regions.cardPending ? { card: [baseScene.regions.cardPending] } : {}), ...(baseScene.regions.applPending ? { appl: [baseScene.regions.applPending] } : {}) }
  const overlay = (): ReactNode => pending.filter((k) => !failedKeys.has(k)).flatMap((k) => boxes[k].map((b, i) => <PendingSeries key={`${k}-${i}`} label={pendingLabel[k]} box={b} />))
  // the card names every series that failed or waits on one that did (the tree below is the engine's output), each by
  // the name the spoken list and Copy as text give it: the card's DA1 rows `Promise card`, also where, pending, they
  // are held as `Link bodies` (C172(b))
  const failedNames = FAIL_ORDER.filter((k) => failedKeys.has(k)).map((k) => (k === 'card' ? LABEL.card : pendingLabel[k]))
  const failedSay = failedNames.length > 0 ? failedNote(failedNames) : null

  // ----- spoken list
  const drawnGlyphs = useMemo(() => new Set(baseScene.static.filter((m) => m.cls === 'br-rel-f' || m.cls === 'br-rel-o').map((m) => String(m.data?.id ?? ''))), [baseScene])
  const chainNow = useMemo(() => chainAt(instant), [chainAt, instant])
  const spokenFmt = useMemo((): SpokenInput['fmt'] => ({ name: (g) => pointName(g, mode), path, date, span: spanWords, sign: (s) => signName(s, mode), graha: (g) => pointName(g, mode) }), [path, date, spanWords, mode])
  // the Viṃśottarī rate, its system named while an opt-in row shows another's (`rateWords`)
  const rate = rateWords(tree, optOn.length > 0, polarSeed)
  const note = rate ? num(rate) : ''
  // C145 (R-K, W8; IN-river §8): under a picked seed the rate is the birth's the periods assume, and it moves with the
  // birth over the seed's span. Its figure is in the shared Varies mark where the engine's least and greatest over the
  // span (unknown-time UT-6.5) print otherwise at one place (`seedRate`; the working seed Ketu on New Delhi 2025-10-08,
  // −2.0 and −1.9), titled with that birth and the range, and the summary says so; plain where they print alike.
  const rateVary = useMemo(() => {
    const d = tree.seedSensitivity?.daysPerMinute
    const v = rate !== null && off === 'unknown' ? seedRate(seedRow, 'vimshottari', rateFigure) : null
    if (!v?.open || seedRow === null || d === undefined || d === null) return null
    const over = v.ends === null ? '' : `, between ${v.ends[0]} and ${v.ends[1]} d per +1 min`
    // the mark takes the unit too, so the words say `−2.0 d per +1 min, varies with birth time`
    return { fig: num(`${rateFigure(d)} d per +1 min`), title: num(seedRateTitle(seedRow, v, 'd per +1 min', tree.yearLength, props.natal, display, mode)), said: num(`varying with the birth time over the seed's span${over}`) }
  }, [tree, rate, off, seedRow, num, props.natal, display, mode])
  // a label the drawing had no room for is named, never dropped silently (ruling C21): the all-three pointer, the ±U
  // key, the caption band's Unverified Badge, the scale and the balance at birth, in the card's note and the summary
  // (the drawing's name, the spoken list's first line and Copy as text)
  const leftOut = useMemo(
    () => leftOutNames(baseScene.counts, { pointer: pointer?.said ?? null, uKey: uKey?.text ?? null, scale: fmt.scale, balance: fmt.balance }),
    [baseScene, pointer, uKey, fmt.scale, fmt.balance],
  )
  // the words left out first, on the kit's ladder (`noteRungs`): the widest rung the title row's room holds
  const noteAt = useMemo(() => noteRungs(leftOut, note, num), [leftOut, note, num])
  const spokenIn = useMemo((): SpokenInput => ({
    x,
    ref,
    forced: forcedNote,
    unsure: unsureWhy,
    xOpen: o.ref,
    unknownBirth,
    chain: chainNow,
    linkOf,
    rows,
    rungs,
    win,
    birth: tree.jdBirthUt,
    transitsTo: transitsEnd(tree.jdBirthUt),
    relation,
    drawnGlyphs,
    stack: spans && stackOn ? { spans, near, chain: stackChain, spread: ptrSpread ?? null, within: openWithin, singleKeys } : null,
    lanes: { Ju: juSpans, Sa: saSpans },
    bracket,
    uWithin: sens && uSec > 0 ? openWithin : null,
    seedSpread: seedSp,
    rate: note || null,
    rateVaries: rateVary?.said ?? null,
    balance,
    band: (p) => bandSayOf('vimshottari', p, rungs[p.lvl as 0 | 1 | 2]),
    bandsPending,
    failed: failedKeys,
    bandsNote: polarNoBands('vimshottari') ? num(`No caution bands. ${vimVariesWords(polar)}`) : null,
    opt: optBlocks.map((b) => b.spoken),
    card: cardSay,
    leftOut,
    fmt: spokenFmt,
  }), [x, ref, forcedNote, unsureWhy, o.ref, unknownBirth, chainNow, linkOf, rows, rungs, win, tree.jdBirthUt, relation, drawnGlyphs, spans, stackOn, near, stackChain, ptrSpread, juSpans, saSpans, bracket, sens, uSec, openWithin, seedSp, note, rateVary, balance, bandSayOf, bandsPending, failedKeys, polarNoBands, polar, num, optBlocks, cardSay, leftOut, spokenFmt, singleKeys])
  // every figure in the numerals setting, as the tree's cells and the inspector's rows write them
  const spoken = useMemo(() => spokenLines(spokenIn).map(num), [spokenIn, num])
  const summary = num(summaryLine(spokenIn))

  // ----- motion: window SHIFTs (zoom, boundary, all three), SCRUB on drag and wheel
  const winTween = useRef<Tween<TimeWindow> | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const motion = useRef<MotionLayer>(null)
  const animateWin = useCallback(
    (to: TimeWindow) => {
      const target = clampWindow(to, life)
      // a SHIFT under way turns to the new target from the frame on screen
      const on = winTween.current
      if (on && !on.done) {
        on.retarget(target)
        return
      }
      // the window committed to the bus, and the River's own state let go, at the end; and where the SHIFT stops short
      // (a drag or a wheel takes the window, the River unmounts), the frame on screen
      const commit = (w: TimeWindow): void => {
        setWin(w)
        setShiftWin(null)
      }
      const t: Tween<TimeWindow> = tween({ verb: 'shift', from: win, to: target, interp: lerpWin, draw: setShiftWin, commit, onCancel: () => commit(t.current()), onFrame: (ms) => motion.current?.frame(ms), ...(root.current ? { el: root.current } : {}) })
      winTween.current = t
    },
    [win, life, setWin],
  )
  useEffect(() => () => winTween.current?.cancel(), [])

  // An X or Ref change SHIFTs the link bodies (INSTRUMENTS T1-02 Motion): the new scene is committed at once and the
  // bodies cross-fade over --dur-fast, the old ones the new scene does not draw fading out as the new ones fading in, a
  // body drawn alike in both standing throughout (`fadeMarks`); a change that moves no body draws no fade (one discrete
  // change under reduced motion). Where the change's bodies are on their way (DA1 for a new reference), the bodies on
  // screen are held, standing, until they land, and the fade (or none, the bodies alike) is decided then: deciding at
  // the change faded out bodies the new reference drew alike, and brought them back. Every frame is drawn from the
  // latest scene (R-R): a series that lands mid-fade (GO2, GO3 for the new X) is in the next frame, redrawn at once, so
  // the fade never shows the lanes empty; its first frame is drawn before the paint (the committed scene never shows
  // alone first). A frame stands in for the static layer and
  // the state layer both, the selection's wash and bar after the static marks as the committed scene draws them: over
  // the state layer, the frame's static marks covered the selection's bar (motion strips ref-candra, ref-lagna at p = 1).
  const fade = useRef<Tween<number> | null>(null)
  const lastBase = useRef<{ key: string; scene: Scene } | null>(null)
  const fadeFrom = useRef<{ marks: readonly Scene['static'][number][]; at: number }>({ marks: [], at: 0 })
  /** The bodies on screen held while the change's own are on their way (`fadeFrom`, standing at p = 0). */
  const held = useRef(false)
  const linksPending = linksJ.status === 'pending'
  const latest = useRef(baseScene)
  const latestState = useRef(state)
  useLayoutEffect(() => {
    latestState.current = state
  }, [state])
  useLayoutEffect(() => {
    latest.current = baseScene
    const key = `${x}|${ref}`
    const was = lastBase.current
    lastBase.current = { key, scene: baseScene }
    const layer = motion.current
    if (!layer) return
    const body = isLinkBody
    // the latest scene's marks in their order, the old bodies under the new where the bodies stand (`fadeMarks`); at
    // p = 1 the scene itself (C24)
    const frame = (p: number): void =>
      layer.draw({ marks: [...fadeMarks(latest.current.static, fadeFrom.current.marks, fadeFrom.current.at, p), ...latestState.current(latest.current).dynamic], replaces: ['static', 'dynamic'] })
    const running = fade.current && !fade.current.done
    const start = (): void => {
      frame(0)
      fade.current = tween({
        verb: 'fast',
        from: 0,
        to: 1,
        interp: (s, e, p) => s + (e - s) * p,
        draw: frame,
        commit: () => layer.settle(() => undefined),
        onCancel: () => layer.settle(() => undefined),
        onFrame: (ms) => layer.frame(ms),
        ...(root.current ? { el: root.current } : {}),
      })
    }
    const now = baseScene.static.filter(body)
    if (was && was.key === key) {
      // the same X and Ref: a series landed mid-fade, redrawn now in the frame on screen; or the held change's bodies
      // landed: a fade where they differ from the held ones, else the held frame let go (it is the scene itself)
      if (running) frame(fade.current!.current())
      else if (held.current && !linksPending) {
        held.current = false
        if (sameBodies(fadeFrom.current.marks, now)) layer.settle(() => undefined)
        else start()
      } else if (held.current) frame(0)
      return
    }
    if (!was) return
    // the bodies on screen: the held ones while an earlier change waits for its own, else the last scene's
    const from = held.current ? fadeFrom.current : { marks: was.scene.static.filter(body), at: Math.max(0, was.scene.static.findIndex(body)) }
    const wasHeld = held.current
    held.current = linksPending
    if (linksPending) {
      fade.current?.cancel()
      fadeFrom.current = from
      frame(0)
      return
    }
    // no body moved: a fade under way runs on to the latest scene, a held frame is let go
    if (sameBodies(from.marks, now)) {
      if (wasHeld) layer.settle(() => undefined)
      return
    }
    fade.current?.cancel()
    fadeFrom.current = from
    start()
  }, [baseScene, x, ref, linksPending])
  useEffect(() => () => fade.current?.cancel(), [])

  // a period focused elsewhere (the tree, the time bar, ← → ↑ ↓) that the window does not show is brought into view
  const seen = useRef<string | null>(null)
  useEffect(() => {
    const id = selected ? periodId(selected) : null
    if (!selected || id === seen.current) return
    seen.current = id
    if (selLvl === null && !selOpt) return
    const s = selected.startJdUt
    const e = selected.endJdUt
    if (s >= win.start && e <= win.end) return
    animateWin(e - s <= win.end - win.start ? { start: (s + e) / 2 - (win.end - win.start) / 2, end: (s + e) / 2 + (win.end - win.start) / 2 } : fitWindow(s, e, life))
  }, [selected, selLvl, selOpt, win, life, animateWin])

  // a zoom key or cap moves the window and says where to, or says why it did not move (IN-river §6)
  const zoom = (factor: number): void => {
    const dir = factor > 1 ? 1 : -1
    const target = clampWindow(zoomAbout(win, factor, zoomAnchor(win, selected?.system === 'vimshottari' ? { s: selected.startJdUt, e: selected.endJdUt } : null, instant)), life)
    const moved = !sameWindow(target, win)
    if (moved) animateWin(target)
    announce(zoomStepSay(dir, moved ? target : null, life, ym, num))
  }
  // a boundary key or cap sets the tab's instant to the last or next boundary of the deepest drawn level, the window
  // following where the boundary is not inside it, and says where (C74; IN-river §6)
  const levels = rungs[2] !== 'mid' && pdRows ? [pdRows, ad, md] : rungs[1] !== 'mid' ? [ad, md] : [md]
  const boundary = (dir: -1 | 1): void => {
    if (!tabId) return
    // refused (C90: past [1800-02-01, 2399-12-01) UT): the instant and the window stay, the kit's status says
    // DATE_RANGE_MESSAGE and the River nothing
    // under a picked seed the boundary there is the seed's birth's, said with the months its span moves it between (R-K)
    const mv = boundaryMove(boundaryStep(levels, instant, dir), (at) => setInstant(tabId, at), win, life, (step) => boundaryStepSay(dir, step, dateTime, path, (jd) => boundarySaid(jd, shift, ym)))
    if (mv.to) animateWin(mv.to)
    if (mv.say !== null) announce(mv.say)
  }
  const goStack = (dir: -1 | 1, say = true): void => {
    const sp = spans ? stackStep(spans, win, dir, selected?.system === 'vimshottari' && selected.level === 3 ? selected.startJdUt : null) : null
    if (!sp) {
      // why it did not move (IN-river §6): the spans on their way, or none in this life
      if (say) announce(num(stackMissSay(spans, x)))
      return
    }
    // the span's first PD, from the PDs the spans were read from (the PD row in view may not hold it, or be on its midline)
    const pd = atTime(stackPds, sp[0] + 1e-7)
    const adp = atTime(ad, sp[0] + 1e-7)
    const fitTo = adp ? fitWindow(Math.min(sp[0], adp.s), Math.max(sp[1], adp.e), life) : fitWindow(sp[0], sp[1], life)
    animateWin(fitTo)
    if (pd) {
      // the window already goes to it: the selection's own bring-into-view would re-centre it at the old span
      seen.current = pd.id
      onSelect(pd.p, say)
    }
  }

  // the period under a pointer on a row
  /** The periods of a row by its hit key: a Viṃśottarī row's (`row-1`), an opt-in row's (`row-yogini-0`, ruling C45). */
  const rowPeriods = (k: string): readonly (RPeriod | OPeriod)[] | null => {
    const m = ROW_KEY.exec(k)
    if (!m) return null
    const lvl = Number(m[2])
    if (m[1]) return optLv.get(m[1] as OptSystem)?.[lvl as 0 | 1] ?? null
    return lvl === 0 ? md : lvl === 1 ? ad : pdRows
  }
  const timeAt = (clientX: number, svg: SVGSVGElement): number => win.start + ((clientX - svg.getBoundingClientRect().left - G.x0) / W) * span
  const drag = useRef<{ x0: number; win: TimeWindow; moved: boolean } | null>(null)
  const onPointerDown = (e: ReactPointerEvent<SVGRectElement>): void => {
    winTween.current?.cancel()
    drag.current = { x0: e.clientX, win, moved: false }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  // a pointer over a row, not dragging, shows the period under it in the plot's title (`rowTitleAt`; no segment draws a
  // `<title>`, and the row's hit lay over every one: C43, as the Sandhi Ladder's, C36)
  const [rowTitle, setRowTitle] = useState<string | null>(null)
  const onPointerMove = (e: ReactPointerEvent<SVGRectElement>): void => {
    const d = drag.current
    if (!d) {
      const svg = e.currentTarget.ownerSVGElement
      const k = e.currentTarget.getAttribute('data-hit')
      const t = svg && k ? rowTitleAt(input, k, timeAt(e.clientX, svg)) : null
      if (t !== rowTitle) setRowTitle(t)
      return
    }
    const dx = e.clientX - d.x0
    if (!d.moved && Math.abs(dx) < 3) return
    d.moved = true
    const dt = (-dx / W) * (d.win.end - d.win.start)
    setWin({ start: d.win.start + dt, end: d.win.end + dt })
  }
  // the wheel over the drawing (IN-river §6): with ⌘ or Ctrl it zooms about the pointer and never scrolls the drawing or
  // the page; a horizontal wheel pans (SCRUB). React's own wheel listener is passive, where preventDefault does nothing,
  // so the ⌘-wheel also scrolled the drawing under the pointer: a native listener, not passive
  useEffect(() => {
    const el = root.current
    if (!el) return
    const onWheel = (e: globalThis.WheelEvent): void => {
      if (!(e.target instanceof Element) || !e.target.closest('.br-river')) return
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) winTween.current?.cancel()
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        const f = Math.exp(-e.deltaY / 200)
        const r = el.querySelector<SVGSVGElement>('svg.inst-svg')?.getBoundingClientRect()
        const at = r ? win.start + ((e.clientX - r.left - G.x0) / W) * span : (win.start + win.end) / 2
        setWin(zoomAbout(win, f, at))
      } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        const dt = (e.deltaX / W) * span
        setWin({ start: win.start + dt, end: win.end + dt })
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [win, W, span, setWin])

  // ----- roving focus: one stop over the rows (the pointer and the card's X are pointer targets)
  const hitKeys = baseScene.hit.map((h) => h.key)
  // the selection's row: a Viṃśottarī period's own level's, the PD row's for a deeper one (`vimRowOf`), an opt-in row's
  const selRow = vimRowOf(selected)
  const selKey = selRow !== null ? `row-${selRow}` : selOpt ? optRowKey(selOpt.sys, selOpt.lvl) : null
  const curKey = selKey !== null && hitKeys.includes(selKey) ? selKey : (hitKeys.find((k) => k.startsWith('row-')) ?? hitKeys[0] ?? '')
  const cur = hitKeys.indexOf(curKey)
  const hitSet = hitKeys.join('|')
  // the row field that held the focus at the last commit, or when a key last reached the river; and the roving row and
  // the rows drawn then
  const heldRow = useRef<Element | null>(null)
  const lastRows = useRef('')
  /** A row's field, or null. */
  const rowField = (el: Element | null): Element | null => (el && ROW_KEY.test(el.getAttribute('data-hit') ?? '') && root.current?.querySelector('svg.inst-svg')?.contains(el) ? el : null)
  // ↑ ↓ move the focus object's level: the focus follows it to its row when the river has the keyboard; a focused
  // row's field the drawing took away gives the focus to the roving row, never to the page (`rowFocusTo`, read from the
  // page at each commit: a window without the system focus fires no focus or blur event)
  useLayoutEffect(() => {
    const svg = root.current?.querySelector('svg.inst-svg')
    if (!svg) return
    const a = document.activeElement
    const on = rowField(a)
    const rows = `${curKey}|${hitSet}`
    const held = heldRow.current
    const to = rowFocusTo({ onKey: on?.getAttribute('data-hit') ?? null, cur: curKey, moved: rows !== lastRows.current, held: held !== null, heldGone: held !== null && !held.isConnected, onPage: !a || a === document.body })
    lastRows.current = rows
    if (to !== null) svg.querySelector<SVGElement>(`[data-hit="${to}"]`)?.focus()
    heldRow.current = rowField(document.activeElement)
  })
  // the bhāva focus of X (`xFocus`): from the Lagna the D1 bhāva, from Candra the Candra lagna chart's house
  const selectX = (v: number): void => select(xFocus(ref, v, { lagna: chart.lagna.sign, moon: chart.bodies.Mo.sign }))
  const selectHouse = (): void => selectX(x)
  // the rows in the drawing's order (the roving targets): the Viṃśottarī rows', then the opt-in rows' (ruling C45)
  const rowKeys = hitKeys.filter((k) => ROW_KEY.test(k))
  const firstOpt = rowKeys.findIndex((k) => ROW_KEY.exec(k)![1] !== undefined)
  const hitProps = (h: HitTarget): SVGProps<SVGRectElement> => {
    const i = hitKeys.indexOf(h.key)
    const common = { tabIndex: rovingTabIndex(i, cur), 'data-key': h.key } as SVGProps<SVGRectElement>
    const row = ROW_KEY.exec(h.key)
    if (row) {
      const lvl = Number(row[2]) as 0 | 1 | 2
      const sys = (row[1] ?? null) as OptSystem | null
      const level = rowPeriods(h.key)
      const s = selected && (sys ? selOpt?.sys === sys && selOpt.lvl === lvl : selLvl === lvl) ? selected : null
      // the selected period in words: a Viṃśottarī row's path, dates and link; an opt-in row's as its block says it
      const blk = sys ? optBlocks.find((b) => b.block.sys === sys) : undefined
      const op = s && blk ? (level?.find((q) => q.id === periodId(s)) as OPeriod | undefined) : undefined
      const said = !s
        ? null
        : blk
          ? op
            ? `${blk.spoken.title(op)} (${blk.spoken.path(op)}), ${date(s.startJdUt)} to ${date(s.endJdUt)}${s.endJdUt > tree.jdBirthUt && blk.spoken.say(op) ? `, ${blk.spoken.say(op)}` : ''}`
            : null
          : `${path({ p: s } as RPeriod)}, ${spanWords(s.startJdUt, s.endJdUt)}${linkOf && !(s.endJdUt <= tree.jdBirthUt) ? `, ${key(s.key as PlanetId)} ${linkSay(linkOf(s.key as PlanetId), x)}` : ''}`
      // the keys as the keymap binds them (river.select: Enter or Space); a PD row whose periods are on their way (DA3)
      // or could not be computed says so, since Enter there has no period to select
      const label = rowName(sys ? `${OPT_NAME[sys]} ${LEVELS[lvl]}` : LEVELS[lvl]!, said ? num(said) : null, !sys && lvl === 2 && !pdRows ? standInText(LABEL.pd, failedKeys.has('pd')) : null)
      // the view instant held inside the window (IN-river §6)
      const at = Math.min(Math.max(instant, win.start), win.end - 1e-9)
      /** A row's name by its hit key (`MD`, `Aṣṭottarī AD`), as its accessible name starts. */
      const nameOf = (k: string): string => {
        const m = ROW_KEY.exec(k)!
        return m[1] ? `${OPT_NAME[m[1] as OptSystem]} ${LEVELS[Number(m[2])]}` : LEVELS[Number(m[2])]!
      }
      /**
       * Another row's period, selected and said: the one under this row's selected period's anchor, else at the instant;
       * where there is no row there, or it has no period at that instant, the key says so (`rowArrowMiss`).
       */
      const toRow = (dir: 'ArrowUp' | 'ArrowDown', k: string | undefined): void => {
        const lv = k ? rowPeriods(k) : null
        const t = s ? (instant >= s.startJdUt && instant < s.endJdUt ? instant : s.startJdUt + 1e-7) : at
        const p = lv ? atTime(lv, t) : null
        if (p) onSelect(p.p, true)
        else announce(rowArrowMiss(dir, k ? nameOf(k) : null))
      }
      return {
        ...common,
        role: 'button',
        'aria-label': label,
        onPointerDown,
        onPointerMove,
        onPointerLeave: () => setRowTitle(null),
        onPointerUp: (e) => {
          const d = drag.current
          drag.current = null
          if (d?.moved) return
          const svg = e.currentTarget.ownerSVGElement
          const p = svg && level ? atTime(level, timeAt(e.clientX, svg)) : null
          if (p) onSelect(p.p, false)
        },
        onKeyDown: (e) => {
          const ri = rowKeys.indexOf(h.key)
          // an opt-in row's arrows are its own (the explorer's step the Viṃśottarī tree): ↑ ↓ the row above or below,
          // ← → the period before or after; from the deepest Viṃśottarī row drawn, ↓ goes on to the first opt-in row
          const arrows = sys !== null || (e.key === 'ArrowDown' && firstOpt > 0 && ri === firstOpt - 1)
          const key = e.key
          const arrow = key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight' ? key : null
          if (arrow && arrows && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
            e.preventDefault()
            e.stopPropagation()
            if (arrow === 'ArrowUp' || arrow === 'ArrowDown') toRow(arrow, rowKeys[ri + (arrow === 'ArrowUp' ? -1 : 1)])
            else if (level) {
              const j = s ? level.findIndex((q) => q.id === periodId(s)) : -1
              const p = j >= 0 ? level[j + (arrow === 'ArrowLeft' ? -1 : 1)] : atTime(level, at)
              // past the row's first or last period, or no period at the view instant: said, never silence
              if (p) onSelect(p.p, true)
              else announce(rowArrowMiss(arrow, j >= 0 ? null : nameOf(h.key)))
            }
            return
          }
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          e.stopPropagation()
          // the row's period at the view instant, or at the window's nearer end (IN-river §6), selected or not; a row
          // with none there says so, as its arrows do
          const p = level ? atTime(level, at) : null
          if (p) onSelect(p.p, true)
          else announce(rowNoPeriod(nameOf(h.key)))
        },
      }
    }
    // the pointer and the card's title are pointer targets (the roving stop is a row's): their keys are the control
    // row's All three caps and Enter on the X picker (IN-river §6)
    if (h.key === 'stk-ptr') return { ...common, role: 'button', onClick: () => goStack(near && near.dir < 0 ? -1 : 1, false) }
    return { ...common, role: 'button', onClick: selectHouse }
  }

  const onCardKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const t = e.target as Element
    // a key on a row's field: the field the key's change may take away (`rowFocusTo`)
    heldRow.current = rowField(t) ?? heldRow.current
    if (t.closest('input, select, textarea, [role="combobox"], [role="radiogroup"]')) return
    // the card's keys from the one table the keymap is checked against (model.ts `RIVER_KEYS`)
    const act: Record<RiverKeyAct, () => void> = {
      boundaryPrev: () => boundary(-1),
      boundaryNext: () => boundary(1),
      zoomIn: () => zoom(ZOOM_FACTOR),
      zoomOut: () => zoom(1 / ZOOM_FACTOR),
      stackNext: () => goStack(1),
      stackLast: () => goStack(-1),
    }
    const bindings: InstrumentKey[] = RIVER_KEYS.map((k) => ({ keys: k.keys, run: act[k.act] }))
    handleInstrumentKey(e, bindings, singleKeys)
  }

  // ----- the title row's controls: Ref and X; the control row: the legend, Boundary and Zoom
  const setX = (v: number): void => {
    if (tabId) setView(tabId, RIVER_ID, { x: v })
    selectX(v)
  }
  const setRef = (r: RiverRef): void => {
    if (tabId && !off) setView(tabId, RIVER_ID, { reference: r })
  }
  // the ±U chip (INSTRUMENTS T1-02 Interaction; W9, W11): the chart's tolerance, its figure in --caution as the
  // pointer's ±N d; none under an unknown time (the seed's span is the window, and the card says so)
  const uChip = !sens || off === 'unknown' ? null : { text: uText ?? 'exact', title: uSec > 0 ? `Birth-time uncertainty ${uTag(sens, numerals)}${sens.uncertaintySource === 'settings' ? ', from Settings' : ', as recorded'}: what is drawn dotted or marked Varies can change within it, and the all-three pointer's figure is its boundary's spread over it (−N d / +M d where the two sides differ)` : 'The birth time is recorded as exact (U = 0): no spread is drawn' }
  const legend = legendLadder(house, x).map((t) => t.map(num))
  // a ring for each rail qualifier X's lords hold (C5): `excepted` open, `disputed` filled
  const quals = qualsAt(house)
  // the legend's room: the control row less its key groups and the gap before them (each read as laid out, again when
  // the row or the groups resize)
  const [legRoom, setLegRoom] = useState(0)
  const ctlRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const keys = el.querySelector<HTMLElement>('.br-keys')
    const read = (): void => {
      const room = el.getBoundingClientRect().width - (keys ? keys.getBoundingClientRect().width + 16 : 0)
      setLegRoom((r) => (r === room ? r : room))
    }
    const ro = new ResizeObserver(read)
    ro.observe(el)
    if (keys) ro.observe(keys)
    read()
    return () => ro.disconnect()
  }, [])
  const legFit = legendFit(legend, quals, legRoom, (w) => kitMeasure(w, LEG.font, 400))
  // the failure note's height with its margins, in whole px, read as laid out (again when its words wrap anew)
  const [noteH, setNoteH] = useState(0)
  const noteRef = useCallback((el: HTMLParagraphElement | null) => {
    if (!el) return
    const read = (): void => {
      const cs = getComputedStyle(el)
      const h = Math.ceil(el.getBoundingClientRect().height + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0))
      setNoteH((v) => (v === h ? v : h))
    }
    const ro = new ResizeObserver(read)
    ro.observe(el)
    read()
    return () => ro.disconnect()
  }, [])
  const leg = legFit.keys
  const controls = (
    <>
      {off ? (
        <span className="ctl br-ref" title={forced?.title}>
          <span className="lbl">Ref</span>
          <span lang="sa-Latn">Candra</span>
        </span>
      ) : (
        <span className="ctl br-ref">
          <span className="lbl" aria-hidden="true">
            Ref
          </span>
          <Segmented<RiverRef>
            label="Reference"
            small
            value={ref}
            onChange={setRef}
            options={(['lagna', 'moon'] as const).map((r) => ({ value: r, label: <span lang="sa-Latn">{refName(r)}</span>, title: `Count X from ${refFrom(r)}` }))}
          />
        </span>
      )}
      <label className="ctl br-x">
        <span className="lbl">X</span>
        <select
          aria-label="Bhāva X"
          aria-keyshortcuts="Enter"
          title="Bhāva X: a choice or Enter selects that bhāva"
          value={x}
          onChange={(e) => setX(Number(e.target.value))}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            selectHouse()
          }}
        >
          {BHAVA_NAME.map((n, i) => (
            <option key={n} value={i + 1} title={BHAVA_GLOSS[i]}>
              {num(`${i + 1} ${n}`)}
            </option>
          ))}
        </select>
      </label>
      {uChip && (
        <span className="ctl br-u" title={uChip.title}>
          <span className="lbl">U</span>
          <span className="br-u-v num">{uChip.text}</span>
        </span>
      )}
    </>
  )
  const av = chart.settings.strength.ashtakavarga
  const bavWords = settingWords(CALC_SETTING_CATALOGUE, 'strength.ashtakavarga.bavVariant', av.bavVariant)
  const rule = {
    what: RULE_WHAT,
    whatShort: RULE_WHAT_SHORT,
    source: RULE_SOURCE,
    // the tags' and the checks' figures in the numerals setting (`ruleTagsIn`, `ruleChecks`; the Withheld panel reads the
    // engine's checks)
    tags: ruleTagsIn(ruleTags(ref, nodes, { variant: av.bavVariant, bav: bavWords?.value ?? av.bavVariant, bavItem: bavWords?.item ?? 'Bhinnāṣṭakavarga tables' }, optOn.includes('chara')), num),
    checks: ruleChecks(checks, num),
  }
  // the drawing's height: 82 px more for each opt-in row shown; the body stops at BODY_MAX_H, past which it scrolls
  // (and at most what the view leaves above the tree's least height, never below the drawing without a block: Dashas.tsx)
  // The failure note counts in the body's height: the drawing is shown in what the control row and the note leave, so
  // past it the drawing scrolls, never cut (C172(c); IN-river §4)
  const drawH = riverH(optBlocks.length)
  const bodyMax = props.bodyRoom === null ? BODY_MAX_H : Math.max(CTL_H + RIVER_H, Math.min(BODY_MAX_H, props.bodyRoom))
  const failH = failedSay === null ? 0 : noteH
  const shownH = Math.min(drawH, bodyMax - CTL_H - failH)
  const box = width !== null && width > 0 ? { w: width, h: drawH } : null
  // the fold cue (IN-river §11.3 Height): while the drawing scrolls, the opt-in rows below the body's foot, named in the
  // key column there and following the scroll; gone at the end
  const [scrollTop, setScrollTop] = useState(0)
  useLayoutEffect(() => setScrollTop(root.current?.querySelector('.br-river')?.scrollTop ?? 0), [drawH, shownH])
  const blockNames = optBlocks.map((b) => b.block.name)
  const cue = drawH > shownH ? foldCue(blockNames, scrollTop + shownH - FOLD_H, num, kitMeasure) : null
  // the river writes no longitude: the scan (an unknown time's) holds the page to that (IK.md §9); under a picked seed
  // it writes no boundary's date as known either: each start and end of a period in view, of an all-three span in view
  // and of the pointer's span is registered (`boundaryInstants`, printed in the labels' month form), and set aside as
  // dates no birth time moves (`noonScanAt`): the instant's label, the transits' dates (Guru's and Śani's spans, the
  // double transit's, the transits' reach) and the birth's own date, which an unknown time leaves known (IN-river §8)
  const noonBase = useMemo(() => noonScan(props.natal), [props.natal])
  const noon = useMemo(() => {
    if (!noonBase || !shift) return noonBase
    const pts: { jd: number; what: string }[] = []
    rows.forEach((level, lvl) => {
      for (const p of level ? inWindow(level, win) : []) pts.push({ jd: p.s, what: `${key(p.key)} ${LEVEL_IAST[lvl as 0 | 1 | 2].toLowerCase()} start` }, { jd: p.e, what: `${key(p.key)} ${LEVEL_IAST[lvl as 0 | 1 | 2].toLowerCase()} end` })
    })
    for (const [a, b] of spans ?? []) if (b > win.start && a < win.end) pts.push({ jd: a, what: 'all-three span start' }, { jd: b, what: 'all-three span end' })
    if (near?.sp) pts.push({ jd: near.sp[0], what: 'the all-three pointer’s span start' }, { jd: near.sp[1], what: 'the all-three pointer’s span end' })
    const known = [...(juSpans ?? []), ...(saSpans ?? [])].flatMap((q) => [date(q.start), date(q.end)])
    for (const [a, b] of bracket ?? []) known.push(date(a), date(b))
    return noonScanAt({ ...noonBase, instants: noonInstants(boundaryInstants(pts, shift), (ms) => ym(msToJd(ms))) }, [instantLabel, ...known, date(transitsEnd(tree.jdBirthUt)), date(tree.jdBirthUt)])
  }, [noonBase, shift, rows, win, key, spans, near, juSpans, saSpans, bracket, date, ym, instantLabel, tree.jdBirthUt])
  return (
    <div ref={root} className="br-host" onKeyDown={onCardKey}>
      <InstrumentCard id={RIVER_ID} surface="dashas" title={TITLE} deva="भाव" note={<RiverNote rungs={noteAt} vary={rateVary} />} controls={controls} spoken={spoken} rule={rule} minW={RIVER_MIN_W} className="br-card">
        {failed ? (
          <Withheld check={failed} companionWhere="below" />
        ) : (
          <div className="br-body" style={{ height: CTL_H + failH + shownH }}>
            <div className="br-ctl" ref={ctlRef} style={{ height: CTL_H }}>
              {/* the legend is the link bodies' (its keys, its qualifier rings and so its lines read DA1): it is drawn with
                  them, never before (R-R: drawn from no links, one line, it moved to two when DA1 landed; IN-river §4) */}
              {linkOf && (
                <ul className={`br-leg${anyOpen ? ' cond' : ''}${legFit.two ? ` two${quals.length === 2 ? ' q2' : ''}` : ''}`} aria-label="Link legend" title={num(`The link body under each period: solid, the lord rules or occupies ${x}; tint with a rule, it casts full dṛṣṭi on ${x}, is with the lord of ${x} or aspects it; the bar under it, it also rules the 6th, 8th or 12th from ${x}`)}>
                  <li data-leg="solid">
                    <span className="sw sw-solid" aria-hidden="true" />
                    {leg[0]}
                  </li>
                  <li data-leg="tint">
                    <span className="sw sw-tint" aria-hidden="true" />
                    {leg[1]}
                  </li>
                  <li data-leg="rail">
                    <span className="sw sw-rail" aria-hidden="true" />
                    {leg[2]}
                  </li>
                  {quals.map((q) => (
                    <li key={q} data-leg={`q-${q}`} title={num(qualKeyTitle(q))}>
                      <span className="sw sw-qr" aria-hidden="true">
                        <span className={`sw-q sw-q-${q === 'excepted' ? 'x' : 'd'}`} />
                      </span>
                      {q}
                    </li>
                  ))}
                </ul>
              )}
              <span className="grow" />
              <span className="br-keys">
                <span className="ctl br-rows" role="group" aria-label="Rows">
                  <span className="lbl">Rows</span>
                  {offer.map(({ sy, why }) => {
                    const on = optOn.includes(sy)
                    return (
                      <button key={sy} type="button" className={`btn small${on ? ' on' : ''}`} aria-pressed={on} aria-disabled={why !== null || undefined} lang="sa-Latn" title={why ?? `${on ? 'Hide' : 'Show'} the ${OPT_NAME[sy]} mahādaśā and antardaśā rows`} onClick={why !== null ? undefined : () => tabId && setOpen(tabId, optOpenKey(sy), !on)}>
                        {OPT_NAME[sy]}
                      </button>
                    )
                  })}
                </span>
                <span className="ctl ctl-keys" role="group" aria-label="Boundary">
                  <span className="lbl">Boundary</span>
                  <CapButton side="l" cap="[" label="Previous boundary at the deepest drawn level" keys={singleKeys ? '[' : undefined} onClick={() => boundary(-1)} />
                  <CapButton side="r" cap="]" label="Next boundary at the deepest drawn level" keys={singleKeys ? ']' : undefined} onClick={() => boundary(1)} />
                </span>
                <span className="ctl ctl-keys" role="group" aria-label="Zoom">
                  <span className="lbl">Zoom</span>
                  <CapButton side="l" cap="−" label="Zoom out" keys={singleKeys ? '-' : undefined} disabled={isWholeLife(win, life)} onClick={() => zoom(1 / ZOOM_FACTOR)} />
                  <CapButton side="r" cap="+" label="Zoom in" keys={singleKeys ? '+' : undefined} disabled={isNarrowest(win)} onClick={() => zoom(ZOOM_FACTOR)} />
                </span>
                <span className="ctl ctl-keys" role="group" aria-label="All three">
                  <span className="lbl">All three</span>
                  <CapButton side="l" cap="⇧A" label={num(`Last span where all three levels link to ${x}`)} keys={singleKeys ? 'Shift+A' : undefined} disabled={!spans?.length} onClick={() => goStack(-1)} />
                  <CapButton side="r" cap="A" label={num(`Next span where all three levels link to ${x}`)} keys={singleKeys ? 'A' : undefined} disabled={!spans?.length} onClick={() => goStack(1)} />
                </span>
              </span>
            </div>
            {failedSay !== null && (
              <p ref={noteRef} className="br-failed t3" role="status">
                <Txt>{failedSay}</Txt>
              </p>
            )}
            {/* a scrolling drawing is a Tab stop of its own, so the rows past the body's room are reached by keyboard
                (Page Up / Page Down, Space, Home / End; the arrows stay the explorer's; IN-river §6) */}
            <div
              ref={bodyRef}
              className={`br-river${drawH > shownH ? ' scroll' : ''}`}
              style={{ height: shownH }}
              title={rowTitle ?? undefined}
              onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
              {...(drawH > shownH ? { tabIndex: 0, role: 'group', 'aria-label': SCROLLER_LABEL } : {})}
            >
              {box && drawH > shownH && <AxisBand scene={baseScene} />}
              {box && (
                <MeasuredMount
                  id={RIVER_ID}
                  label={summary}
                  roleDescription="bhāva river"
                  width={box.w}
                  height={box.h}
                  layout={layout}
                  state={state}
                  hitProps={hitProps}
                  overlay={overlay}
                  motion={motion}
                  noon={noon}
                />
              )}
            </div>
            {/* over the scroller's foot, outside it (the scroll box holds the drawing alone): the fold cue; then the
                scroller's focus ring, an overlay on its box (dashas.css `.br-ring`) */}
            {box && cue && (
              <div className="br-fold" aria-hidden="true" title={cue.title} data-below={cue.below.join(', ')} style={{ height: FOLD_H, marginTop: -FOLD_H, width: FOLD_W }}>
                <Txt>{cue.text}</Txt>
              </div>
            )}
            {drawH > shownH && <div className="br-ring" aria-hidden="true" style={{ height: shownH + RING_OUT, marginTop: -shownH, marginBottom: -RING_OUT }} />}
          </div>
        )}
      </InstrumentCard>
    </div>
  )
}

