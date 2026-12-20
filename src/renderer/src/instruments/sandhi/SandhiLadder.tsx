/**
 * The Sandhi Ladder card (T1-06; docs/spec/redesign/IN-sandhi.md): the Overview's Sandhi state's instrument. It reads
 * `chart.sensitivity` (or, with the time unknown, `chart.unknownTime`) and the tab's bus (the trial offset is the
 * probe; the window, the sixteen and the selected row are the instrument's view, R-Q), lays out with the pure
 * functions of ./layout and draws through the kit's MeasuredMount. The row list and the Varga Lagnas bar are HTML
 * overlays over the drawing's key column and bar (each one Tab stop, roving), so the drawing's one Tab stop is the
 * probe. Only keyboard focus scrolls a scrolling body; a pointer grab never does (S12-A2).
 */
import {
  createElement,
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { createPortal, flushSync } from 'react-dom'
import { type ChartResult, type PlanetId, type SensitivityWindow, type VargaKey, type WallAt, type YoginiName } from '@shared/types'
import { toNumerals } from '@shared/format'
import { loadApi } from '../../bridge'
import { Icon } from '../../components/Icon'
import { focusDropped, restoreFocus, Segmented } from '../../components/ui'
import { signOfHouse } from '../../model/geometry'
import { VARGA_IAST } from '../../model/labels'
import { angleFmt, polarEventText } from '../../components/planetFacts'
import { applicabilityRuleName } from '../../model/dasha'
import { labelModeOf, nakshatraName, pointName, signAbbr, signName, varaLabel, yoginiLabel } from '../../model/names'
import { chartZone, formatOffset, zoneAbbr } from '../../model/time'
import { padaText, wallClockText } from '../../model/intakeView'
import { ashtottariApplicabilityOpen, candidateId, useDashaSeed } from '../../model/dashaCandidates'
import { ayanamsaName } from '../../model/format'
import { partName } from '../../model/vargaNames'
import { LAGNA_VARIES_TITLE } from '../../shell/identity'
import { CHART_REQUEST } from '../../shell/workspaceModel'
import { useApp, useSelection } from '../../state'
import { setOpen, setTrialOffset, setView, tabBus, useInstrumentView, useTabBus } from '../kit/bus'
import { ENGINE_CACHE, registerPrefetch, useEngineRequests, type EngineRequest } from '../kit/cache'
import { checksText, firstFailure } from '../kit/checks'
import { pendingText } from '../kit/pending'
import { noonScan } from '../kit/format'
import { timeCaption } from '../kit/frames'
import { handleInstrumentKey, rovingTabIndex, type InstrumentKey } from '../kit/keys'
import { leftOutAt, leftOutText } from '../kit/leftOut'
import { kitMeasure } from '../kit/measure'
import { lerp, tokenMs, tween, type MotionFrame, type MotionLayer, type Tween } from '../kit/motion'
import { InstrumentCard, useCollapsed } from '../ui/InstrumentCard'
import { markEl, MeasuredMount, TextNode } from '../ui/MeasuredMount'
import { PendingSeries } from '../ui/PendingSeries'
import { Withheld } from '../ui/Withheld'
import { type Box, type HitTarget, type Scene, type SceneText } from '../kit/scene'
import { sandhiData } from './data'
import {
  BAR_H,
  barCells,
  bodyMinH,
  dayScene,
  foldCue,
  foldOf,
  footBand,
  labelsLeftOut,
  msAt,
  naturalH,
  optionTop,
  OPTION_H,
  pendingAreas,
  probeRing,
  PROBE_RING_TOP,
  ROW_H,
  restBodies,
  restScroll,
  sandhiBase,
  sandhiGeometry,
  sandhiState,
  stretchTitleAt,
  topCover,
  topTextCuts,
  windowShiftMarks,
  xOf,
  type RowBox,
  type SandhiGeometry,
  type SandhiNeed,
} from './layout'
import {
  allFlips,
  barCellName,
  captionRungs,
  clockCheck,
  CLOCK_LABEL,
  clockReadings,
  listingNote,
  readingAt,
  tickOffsets,
  trialRungs,
  dashaChip,
  dayClock,
  dayRows,
  dayRowSpoken,
  dayTilingCheck,
  defaultWindowMin,
  flipStep,
  flipTitle,
  leftNoteRungs,
  MS_PER_MIN,
  noteKeep,
  noteSplit,
  noVaraWords,
  numChecks,
  offsetSec,
  otherClocks,
  otherClocksSpoken,
  polarNote,
  probeParts,
  probeText,
  rowSpoken,
  ruleTags,
  slotCheck,
  stepWindow,
  tilingCheck,
  uncertaintyCheck,
  uWithin,
  valueAt,
  varaBasisOf,
  varaCivilNote,
  varaShort,
  windowOf,
  windowWords,
  WINDOW_PRESETS_MIN,
  WITHHELD_COMPANION,
  bracketText,
  type Layer,
  type ProbeClock,
  type SandhiNames,
  type SandhiRow,
  type WindowMin,
} from './model'
import { SANDHI_OPEN, sandhiOpener, useFocusRequest } from './open'
import { publishSandhiInspector, type SandhiReadout } from './inspector'
import { clearPins, pinAt, usePins } from './pins'
import { offsetsRequest, sandhiPrefetch, sandhiRequests, type ApiRef } from './requests'

export const SANDHI_ID = 'sandhi'
/** The surface the card is on, the Overview: its collapse is kept under `overview/sandhi` (InstrumentCard). */
const SURFACE = 'overview'

/**
 * The kit's prefetch for a chart's tab (R-R; at module load; IN-sandhi §3): BT1 and BT5 for the tab's window (its stored
 * preset, else the default), then for every other preset.
 */
const lazyApi: ApiRef = () => loadApi().then((h) => h.api)
registerPrefetch(SANDHI_ID, ({ tabId, chart, bus }) =>
  chart.sensitivity ? sandhiPrefetch(lazyApi, tabId, chart, windowOf(bus.views[SANDHI_ID]?.zoom) ?? defaultWindowMin(chart.sensitivity.uncertaintySec)) : [],
)

const OFF = { s: 'off' } as const
/** A layer asked and not landed (R-R): while the chart is pending, each layer the landed chart will ask. */
const IN_FLIGHT = { s: 'pending' } as const
/** The day ladder's host gives its body the slots' row (IN-sandhi §7): it asks no rests. */
const NO_RESTS: readonly number[] = []

/** The words the card says while the tab's chart is computed and saved (SCOPE C129): `the chart: computing`. */
const CHART_PENDING = pendingText(CHART_REQUEST)

/** The drawing while the chart is pending (SCOPE C129): its final size and nothing in it. */
const heldScene = (box: { w: number; h: number }): Scene => ({ ...emptyScene(), w: box.w, h: box.h })

/**
 * The scroll box of a pending body that the landed rows will scroll (IN-sandhi §2, the opening tab): it holds nothing to
 * scroll to, so it takes no scroll, and it keeps its scrollbar's gutter, so the drawing keeps the landed width (useGutter).
 */
const HELD_SCROLL: CSSProperties = { overflowY: 'hidden', scrollbarGutter: 'stable' }

/** The one area held for `the chart` over the whole drawing (R-R; IN-sandhi §2). */
const heldArea = (scene: Scene): ReactNode => <PendingSeries label={CHART_REQUEST} box={{ x0: 0, y0: 0, x1: scene.w, y1: scene.h }} />

/** One request's layer, stable while its status and value are (so the data is built again only then). */
function useLayer<T>(req: EngineRequest<T> | null): Layer<T> {
  const list = useMemo(() => (req ? [req] : []), [req])
  const j = useEngineRequests<T[]>(list)
  const v = j.status === 'done' ? j.values[0] : undefined
  return useMemo((): Layer<T> => (!req ? OFF : j.status === 'done' ? { s: 'done', v: v as T } : j.status === 'failed' ? { s: 'failed' } : { s: 'pending' }), [req, j.status, v])
}

/** A request's layer as the cache holds it now (the SHIFT's other window, read once as the motion starts). */
function layerOf<T>(req: EngineRequest<T> | null): Layer<T> {
  if (!req) return OFF
  const e = ENGINE_CACHE.entry<T>(req.key)
  return e?.status === 'done' ? { s: 'done', v: e.value } : e?.status === 'failed' ? { s: 'failed' } : { s: 'pending' }
}

export interface SandhiLadderProps {
  chart: ChartResult
  tabId: string
  /** Slot 3's varga and the edge it sits at (null: the Candra lagna). */
  slot3: { varga: VargaKey; atMs: number } | null
  /** The slot charts' ids by varga, for the companion link. */
  slotIds: Readonly<Partial<Record<VargaKey, string>>>
  /**
   * The card's height when its body holds the whole stack at the base pitch (the title row, the rule line and the
   * body's natural height), and the heights a scrolling body rests at (layout `SandhiNeed`), or null while it is
   * collapsed: the host's slots yield it that height (IN-sandhi §2).
   */
  onNeed?: (need: SandhiNeed | null) => void
  /**
   * The tab's chart is still computed and saved (SCOPE C129; IN-sandhi §2): `chart` is the intake's preview of the same
   * instant under the same settings. The card is laid out from it as the landed chart's first frame lays it out (its
   * rows, bar and other clocks, so its need and its title row are that frame's), its body one area held for
   * `the chart`; it asks the engine nothing and takes no key until the chart lands.
   */
  pending?: boolean
}

/**
 * The card's need for its host (IN-sandhi §2): while its body is mounted (not collapsed), the card's chrome (its
 * height less its body's) plus `natural`, the body's whole stack, and plus each of `rests` (layout `restBodies`); null
 * while collapsed. Reported after layout.
 */
function useNeed(body: HTMLElement | null, natural: number, rests: readonly number[], onNeed: SandhiLadderProps['onNeed']): void {
  useLayoutEffect(() => {
    if (!onNeed) return
    const card = body?.closest<HTMLElement>('.inst-card')
    if (!body || !card) {
      onNeed(null)
      return
    }
    const chrome = card.getBoundingClientRect().height - body.getBoundingClientRect().height
    onNeed({ whole: Math.ceil(chrome + natural), rests: rests.map((b) => Math.ceil(chrome + b)) })
  })
  useEffect(() => () => onNeed?.(null), [onNeed])
}

/**
 * The width the scroll box's own scrollbar takes from the body (a classic scrollbar; 0 for an overlay one and while the
 * body does not scroll): the drawing is that much narrower, so nothing at its right edge sits under the scrollbar
 * (IN-sandhi §4). The scroll box's content box narrows as the scrollbar appears, which its observer reports, committed
 * in the frame of the resize, before its paint; whether the body scrolls hangs on its height alone, so the narrower
 * drawing still scrolls. `body`: the body the scroll box stands in, so each body the card mounts again after a collapse
 * has its own scroll box read (detail-QA round 1, overview-19: the old box's observer read 0 as it went, and the
 * expanded drawing stood 11 px under the scrollbar).
 */
function useGutter(scroller: React.RefObject<HTMLDivElement | null>, body: HTMLElement | null): number {
  const [gutter, setGutter] = useState(0)
  useLayoutEffect(() => {
    const sc = scroller.current
    if (!sc) return
    const ro = new ResizeObserver(() => flushSync(() => setGutter(sc.offsetWidth - sc.clientWidth)))
    ro.observe(sc)
    return () => ro.disconnect()
  }, [scroller, body])
  return gutter
}

/**
 * Closes the Sandhi state: the trial back to the recorded time, the selection cleared, the card closed. The card goes
 * at once (`flushSync`), and a focus it took with it goes to the state's opener where it is still shown, else the chart
 * name (IN-sandhi §2; components/ui `restoreFocus`), never to the page.
 */
export function closeSandhi(tabId: string): void {
  flushSync(() => {
    setTrialOffset(tabId, 0)
    setView(tabId, SANDHI_ID, { segment: undefined })
    clearPins(tabId)
    setOpen(tabId, SANDHI_OPEN, false)
  })
  const opener = sandhiOpener(tabId)
  if (focusDropped(null)) restoreFocus(opener)
}

/**
 * The body's box, observed (fractional CSS px) and committed in the frame of the resize, before its paint: an update
 * from the observer would otherwise commit after it, and a frame showed the drawing laid out for the body's height
 * before (detail-QA round 1, overview-19: on Expand at 1366 × 768 it painted 240, 239, then 240 px tall; IN-sandhi
 * §4). A callback ref: the card unmounts its body while collapsed, and the body it mounts again on expanding is a new
 * element, observed in its turn.
 */
function useBox(): [(el: HTMLDivElement | null) => (() => void) | undefined, { w: number; h: number } | null, HTMLDivElement | null] {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const ref = useCallback((el: HTMLDivElement | null) => {
    if (!el) return undefined
    setNode(el)
    const ro = new ResizeObserver((es) => {
      const r = es[es.length - 1]?.contentRect
      if (r) flushSync(() => setBox((b) => (b && b.w === r.width && b.h === r.height ? b : { w: r.width, h: r.height })))
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      setNode(null)
    }
  }, [])
  return [ref, box, node]
}

/**
 * A note that takes the title row's free room and shows the longest rung that fits (never an ellipsis, never cut),
 * from rung `from` on (the header's fit ladder: once the header has stepped down, the note keeps no more than its kept
 * rung, so a narrower card never says more, IN-sandhi §5), and where none fits its last (the kit's `leftOutAt`, SCOPE
 * C64: the note is never invisible; the header keeps room for it). A trial note (`trial`, its own rungs) draws its own
 * words in `--caution` at 500 and any left-out words after them as the plain note at 400, each measured at its weight.
 * Its room is committed before the paint (`flushSync`), so an expanded card's first frame draws its settled rung.
 */
function FitNote({ rungs, from = 0, trial = null }: { rungs: readonly string[]; from?: number; trial?: readonly string[] | null }): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  const [room, setRoom] = useState<{ w: number; size: number } | null>(null)
  useLayoutEffect(() => {
    const host = ref.current?.parentElement
    if (!host) return
    const ro = new ResizeObserver(() => flushSync(() => setRoom({ w: host.clientWidth, size: parseFloat(getComputedStyle(host).fontSize) || 12 })))
    ro.observe(host)
    return () => ro.disconnect()
  }, [])
  const width = (t: string, size: number): number => {
    if (!trial) return kitMeasure(t, size, 400)
    const p = noteSplit(t, trial)
    return kitMeasure(p.own, size, 500) + (p.tail ? kitMeasure(p.tail, size, 400) : 0)
  }
  const i = room === null ? rungs.length - 1 : from + leftOutAt(rungs.slice(from), room.w, (t) => width(t, room.size))
  const rung = i >= 0 ? rungs[i]! : ''
  const part = trial && rung ? noteSplit(rung, trial) : null
  return (
    <span ref={ref} title={i === 0 ? undefined : rungs[0]}>
      {part ? (
        <>
          <span className="sl-trial">{part.own}</span>
          {part.tail}
        </>
      ) : (
        rung
      )}
    </span>
  )
}

export function SandhiLadder(p: SandhiLadderProps): React.JSX.Element | null {
  const { chart } = p
  if (chart.unknownTime) return <DayLadder {...p} />
  if (!chart.sensitivity) return null
  return <TimeLadder {...p} />
}

/** The names the ladder speaks in, from the display settings (lookups only). */
function useNames(): SandhiNames {
  const { display } = useApp()
  return useMemo(() => {
    const mode = labelModeOf(display)
    const script = display.labels.script === 'hi' ? 'hi' : 'en'
    const numerals = display.format.numerals
    return {
      sign: (v) => signName(v, mode),
      signShort: (v) => signAbbr(v, script),
      nakshatra: (v) => nakshatraName(v, display),
      pada: (v) => padaText(nakshatraName(Math.floor(v / 4), display), (v % 4) + 1, numerals),
      padaShort: (v) => toNumerals(String((v % 4) + 1), numerals),
      vara: (v) => varaLabel(v, mode),
      varaShort: (v) => varaShort(v, mode),
      varga: (v) => VARGA_IAST[v].iast,
      part: (v, name) => partName(v, name, mode),
      clock: { clock: display.format.clock, numerals },
      num: (s) => toNumerals(s, numerals),
    }
  }, [display])
}

/** `Times IST UTC+05:30` and its zone's name (`IST`, or null): the birthplace clock's zone at the birth. */
function useAxisCaption(chart: ChartResult): { caption: string; zone: string | null } {
  return useMemo(() => {
    const off = chart.time.offsetMinutes
    const zone = zoneAbbr(chart.time.jdUt, chartZone(chart.input, chart.time), chart.input.place.countryCode, off)
    return { caption: off === null ? 'Times on the birthplace clock' : timeCaption(zone, formatOffset(off)), zone }
  }, [chart])
}

function TimeLadder({ chart, tabId, slot3, slotIds, onNeed, pending = false }: SandhiLadderProps): React.JSX.Element {
  const s = chart.sensitivity!
  const { display, announce, api } = useApp()
  const { hover, selection, select, setHover } = useSelection()
  const names = useNames()
  const numerals = display.format.numerals
  const { caption: axisCaption, zone } = useAxisCaption(chart)
  const bus = useTabBus(tabId)
  const view = useInstrumentView(tabId, SANDHI_ID)
  const windowMin: WindowMin = windowOf(view.zoom) ?? defaultWindowMin(s.uncertaintySec)
  const expanded = view.mode === 'all16' && s.lagnaComputed
  const wMs = windowMin * MS_PER_MIN
  const probe = Math.max(-wMs, Math.min(wMs, bus.trialOffsetMs))
  const pins = usePins(tabId)
  const [focused, setFocused] = useState(false)
  // the engine's polar words, the sunrise the vāra turns at, and the other clocks the birth may have been read from
  const polar = useMemo(() => polarNote(chart.warnings), [chart.warnings])
  const varaBasis = useMemo(() => varaBasisOf(chart), [chart])
  const clocks = useMemo(() => otherClocks(chart.time), [chart.time])
  const varaCivil = useMemo(() => varaCivilNote(chart), [chart])
  // a stretch in no Vedic day in the engine's words, as the Pañcāṅga's Vāra row writes it (W4, W17)
  const noVara = useMemo(() => noVaraWords(polarEventText(chart, 'sunrise')), [chart])
  // BT1 (the window's lists, where the chart's do not cover it) and BT5 (the ticks' clock readings): IN-sandhi §3. While
  // the chart is pending (SCOPE C129) nothing is asked, and each layer the landed chart will ask is in flight, as it is
  // in that chart's first frame
  const reqs = useMemo(() => sandhiRequests(api, tabId, chart, windowMin), [api, tabId, chart, windowMin])
  const winAsked = useLayer(pending ? null : reqs.bt1)
  const wallsAsked = useLayer(pending ? null : reqs.bt5)
  const win = pending && reqs.bt1 ? IN_FLIGHT : winAsked
  const walls = pending && reqs.bt5 ? IN_FLIGHT : wallsAsked
  // a known time only: every other input the data takes, at a window and its layers (the SHIFT builds both ends)
  const dataAt = useCallback(
    (w: WindowMin, window: Layer<SensitivityWindow>, ticks: Layer<WallAt>) =>
      sandhiData({
        s,
        jdUt: chart.time.jdUt,
        names,
        windowMin: w,
        expanded,
        axisCaption,
        polar,
        varaBasis,
        varaCivil,
        noVara,
        clocks,
        window,
        walls: ticks,
        offsetMinutes: chart.time.offsetMinutes,
        birthPart: (v) => chart.vargas.charts[v]?.positions.As?.deity ?? null,
      }),
    [s, chart, names, expanded, axisCaption, polar, varaBasis, varaCivil, noVara, clocks],
  )
  const data = useMemo(() => dataAt(windowMin, win, walls), [dataAt, windowMin, win, walls])
  const rows = data.rows
  const flips = useMemo(() => allFlips(rows), [rows])
  const winV = win.s === 'done' ? win.v : null
  const tickWalls = useMemo(() => (walls.s === 'done' ? [{ ms: tickOffsets(windowMin), wallMs: walls.v.wallMs }] : []), [walls, windowMin])
  const checks = useMemo(
    () => numChecks([tilingCheck(s, rows, windowMin, names, win), clockCheck(s, winV, tickWalls), uncertaintyCheck(s, chart), slotCheck(s, slot3)], names.num),
    [s, rows, windowMin, win, winV, tickWalls, chart, slot3, names],
  )
  const failed = firstFailure(checks)

  // the probe's and the pins' clock (IN-sandhi §3, R28): the readings either side give it, else (the two ticks either
  // side of a clock change) the card asks `wallAt` at those offsets and says so until the readings land
  const unvouched = useMemo(
    () => (walls.s === 'done' ? [...new Set([probe, ...pins])].filter((ms) => readingAt(s, data.readings, ms) === null).sort((a, b) => a - b) : []),
    [walls.s, probe, pins, s, data.readings],
  )
  const ownReq = useMemo(() => (unvouched.length ? offsetsRequest(api, tabId, chart, unvouched) : null), [api, tabId, chart, unvouched])
  const own = useLayer(ownReq)
  const probeReadings = useMemo(
    () => (own.s === 'done' ? clockReadings(s, winV, [...tickWalls, { ms: unvouched, wallMs: own.v.wallMs }]) : data.readings),
    [own, s, winV, tickWalls, unvouched, data.readings],
  )
  const clockOf = useCallback(
    (ms: number): ProbeClock => ({ readings: probeReadings, pending: walls.s === 'done' && own.s !== 'failed' && readingAt(s, probeReadings, ms) === null }),
    [probeReadings, walls.s, own.s, s],
  )

  // the trial lives while the Overview shows (IN-sandhi §2): hidden (another view or tab), the card takes it off the
  // bus, so no other view's status or header reads it, and puts it back when the Overview shows again: before the
  // first paint of its return (a layout effect), so the probe and the slots never show t₀ for a frame on the way back
  const held = useRef(0)
  useLayoutEffect(() => {
    if (held.current) {
      setTrialOffset(tabId, held.current)
      held.current = 0
    }
    return () => {
      held.current = tabBus(tabId).trialOffsetMs
      if (held.current) setTrialOffset(tabId, 0)
    }
  }, [tabId])

  // the body: its box, and the drawing's geometry (a body shorter than the rows scrolls, with the fold cue's footer)
  const [bodyRef, box, bodyEl] = useBox()
  const withClocks = clocks.length > 0
  const natural = naturalH(rows, data.bar !== null, withClocks)
  const rests = useMemo(() => restBodies(rows, data.bar !== null, withClocks), [rows, data.bar, withClocks])
  useNeed(bodyEl, natural, rests, onNeed)
  const scrollRef = useRef<HTMLDivElement>(null)
  const gutter = useGutter(scrollRef, bodyEl)
  const geo = useMemo(() => (box && box.w > 0 && box.h > 0 ? sandhiGeometry(box.w - gutter, box.h, rows, data.bar !== null, withClocks) : null), [box, gutter, rows, data.bar, withClocks])
  const hostRef = useRef<HTMLDivElement>(null)
  const plotRef = useRef<HTMLDivElement>(null)
  const pointerFocus = useRef(false)
  // the probe's focus form follows `:focus-visible` (IN-sandhi §4), which a key starts and a pointer's press can end
  // while the probe keeps the focus: read again at its focus, at every key and at a press in the drawing
  const syncFocus = useCallback((): void => {
    const hit = plotRef.current?.querySelector('[data-hit="probe"]')
    setFocused(!!hit && document.activeElement === hit && hit.matches(':focus-visible'))
  }, [])
  // any key ends a pointer's focus (S12-A3): a keyboard focus that enters the body from outside the card (⇧Tab from the
  // inspector) is seen in the capture phase, before the focus moves, so keepInView keeps it whole
  useEffect(() => {
    const onKey = (): void => {
      pointerFocus.current = false
      syncFocus()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [syncFocus])
  const [scrollTop, setScrollTop] = useState(0)
  // an opener's focus request (⌘K, the intake's Expand): the Window control's checked preset, else the card's Expand;
  // taken once the chart has landed (the request stands meanwhile: the focus goes where the computed card takes it)
  useFocusRequest(tabId, () => !pending && focusFirst(hostRef.current, ['.sl-win input:checked', '.inst-col']))

  const setProbe = useCallback((ms: number) => setTrialOffset(tabId, Math.round(Math.max(-wMs, Math.min(wMs, ms)))), [tabId, wMs])
  // a key that moves the probe while the focus is elsewhere (a row, a bar cell, a control) says where the probe went
  // through the app's live region (IN-sandhi §5); on the probe, the slider's own value text is read
  const moveProbe = (ms: number): void => {
    const at = Math.round(Math.max(-wMs, Math.min(wMs, ms)))
    setProbe(at)
    if (!(document.activeElement instanceof Element && document.activeElement.matches('[data-hit="probe"]'))) announce(`Probe: ${probeText(s, rows, at, data.clock, names.num, clockOf(at))}`)
  }
  const setWindow = (w: WindowMin): void => {
    setView(tabId, SANDHI_ID, { zoom: w })
    const m = w * MS_PER_MIN
    if (Math.abs(bus.trialOffsetMs) > m) setTrialOffset(tabId, Math.sign(bus.trialOffsetMs) * m)
  }
  // a card key that changes the state while the focus is not on that state's control says what it did through the live
  // region (IN-sandhi §5); on its control, the control's own state is read
  const offControl = (sel: string): boolean => !(document.activeElement instanceof Element && document.activeElement.closest(sel))
  // `+`/`−` with the focus on a Window radio move the focus to the preset they check, as the group's arrows do, so the
  // radio focused says the new window and Space never checks the old one again (S12 review 1)
  const winFocus = useRef(false)
  const keyWindow = (d: -1 | 1): void => {
    const w = stepWindow(windowMin, d)
    if (offControl('.sl-win')) {
      setWindow(w)
      announce(`Window ${windowWords(w, numerals)}`)
    } else if (w !== windowMin) {
      winFocus.current = true
      setWindow(w)
    }
  }
  useLayoutEffect(() => {
    if (!winFocus.current) return
    winFocus.current = false
    hostRef.current?.querySelector<HTMLInputElement>('.sl-win input:checked')?.focus()
  }, [windowMin])
  // a row selected in the ladder at t₀ selects its sign in its slot chart (and so in the inspector); off t₀ it selects
  // in the ladder only, and clears a sign selected earlier in that row's slot: the inspector reads the recorded chart,
  // so a sign pushed from the trial slot would be described against the recorded Lagna (IN-sandhi §6)
  const selectRowAt = (id: string | null, at: number): void => {
    setView(tabId, SANDHI_ID, { segment: id ?? undefined })
    const r = rows.find((x) => x.id === id)
    const chartId = r?.varga ? slotIds[r.varga] : undefined
    if (!chartId) return
    if (at !== 0) {
      if (selection?.chartId === chartId) select(null)
      return
    }
    const v = r ? valueAt(r, at) : null
    if (v !== null) select({ kind: 'sign', s: v + 1, chartId })
  }
  const selectRow = (id: string | null): void => selectRowAt(id, probe)
  const pin = (): void => announce(names.num(pinAt(tabId, probe)))
  const toggleAll = (): void => {
    setView(tabId, SANDHI_ID, { mode: expanded ? undefined : 'all16' })
    if (offControl('.sl-all')) announce(`All ${names.num('16')} Lagnas ${expanded ? 'hidden' : 'shown'}`)
  }
  const step = (d: -1 | 1): void => {
    const f = flipStep(flips, probe, d)
    if (f !== null) moveProbe(f)
    else if (offControl('.sl-step')) announce(flipTitle(flips, probe, d, s, windowMin, polar, names.num, listing))
  }
  // the first Esc returns the probe to t₀ as Home does, and says so off the probe (IN-sandhi §5)
  const escape = (): void => {
    if (bus.trialOffsetMs !== 0) moveProbe(0)
    else if (selected !== null) {
      setView(tabId, SANDHI_ID, { segment: undefined })
      select(null)
      // off the row list the second Esc says what it cleared (W17's words); on a row, the option's own state is read
      if (offControl('.sl-rows')) announce('Selection cleared')
    } else closeSandhi(tabId)
  }

  // the companion's hover, else its selection (a slot chart's house or sign, signs 1..12, or its Lagna token, the sign
  // the row holds at the probe) links to the segments of its varga's row that hold that sign (IN-sandhi §6)
  const linkOf = useCallback(
    (sel: typeof hover): { row: string; value: number } | null => {
      if (!sel?.chartId) return null
      const v = (Object.keys(slotIds) as VargaKey[]).find((k) => slotIds[k] === sel.chartId)
      if (!v) return null
      if (sel.kind === 'sign') return { row: `lagna-${v}`, value: sel.s - 1 }
      if (sel.kind === 'house') return { row: `lagna-${v}`, value: signOfHouse(sel.h, sel.lagnaSign) - 1 }
      const row = rows.find((r) => r.id === `lagna-${v}`)
      const at = sel.kind === 'graha' && sel.code === 'As' && row ? valueAt(row, probe) : null
      return at === null ? null : { row: `lagna-${v}`, value: at }
    },
    [slotIds, rows, probe],
  )
  const linked = useMemo(() => linkOf(hover) ?? linkOf(selection), [linkOf, hover, selection])
  // the ladder's selected row: its own, else the row of the slot chart the companion's selection is in
  const selected = view.segment ?? linkOf(selection)?.row ?? null

  const layout = useCallback(() => (geo ? sandhiBase(data, geo, kitMeasure) : emptyScene()), [data, geo])
  const state = useCallback((base: Scene) => (geo ? sandhiState(base, data, geo, { probeMs: probe, pins, selected, linked, focus: focused }, kitMeasure).scene : base), [data, geo, probe, pins, selected, linked, focused])

  // SHIFT (T1-06 Motion): a window preset change rescales the lanes about t₀ over --dur-shift, drawn on the motion layer
  // after the new window's commit (its plot texts hidden meanwhile); reduced motion (0 ms) lands at once
  const motion = useRef<MotionLayer>(null)
  const lastWindow = useRef(windowMin)
  const shifting = useRef<{ t: Tween<number> | null; handoff: boolean } | null>(null)
  const startShift = useEffectEvent((from: WindowMin): void => {
    const layer = motion.current
    const el = scrollRef.current ?? undefined
    // a pending card draws no lanes to move
    if (pending || !layer || !geo || failed || tokenMs('shift', el) <= 0) return
    const wu = Math.max(from, windowMin) as WindowMin
    const st = { probeMs: probe, pins, selected, linked, focus: focused }
    // the lanes move only where both windows' lists are drawn (IN-sandhi §6a): BT1 in flight for either window holds
    // the lanes of both ends, so no lane moves in and vanishes at the commit
    const other = sandhiRequests(api, tabId, chart, from)
    const fromWin = layerOf(other.bt1)
    const held = win.s === 'pending' || fromWin.s === 'pending'
    const layerAt = (w: WindowMin): Layer<SensitivityWindow> => (held ? { s: 'pending' } : w === windowMin ? win : fromWin)
    const wallsAt = (w: WindowMin): Layer<WallAt> => (w === windowMin ? walls : layerOf(other.bt5))
    const ud = dataAt(wu, layerAt(wu), wallsAt(wu))
    // the frames before the last draw no knock-out: the texts it clears are hidden while the window moves (IN-sandhi §6a)
    const union = sandhiState(sandhiBase(ud, geo, kitMeasure, false), ud, geo, st, kitMeasure, false).scene
    const now = sandhiState(sandhiBase(data, geo, kitMeasure), data, geo, st, kitMeasure).scene
    // the narrower window's scene, whose ticks the wider one lacks (they fade in or out as the scale moves)
    const narrow = windowMin < from ? now : sandhiBase(dataAt(from, layerAt(from), wallsAt(from)), geo, kitMeasure)
    // the texts the rescale moves (IN-sandhi §6a): the pins' tags, and the texts of the plot from the axis row down (the
    // ticks, the lanes' words, the bracket's and the other clocks' words); the bar, the key line and the key column stand
    const hideTexts = now.text.filter((t) => t.id.startsWith('pin-') || (t.box.x0 >= geo.x0 - 0.5 && t.box.y0 >= geo.axisY - 0.5)).map((t) => t.id)
    // the frame at p = 1 is the committed scene itself, its texts back: the cold render's picture, so the commit makes
    // no jump (IN-sandhi §6a, IK §8)
    const frame = (p: number): MotionFrame =>
      p >= 1
        ? { marks: [...now.static, ...now.dynamic], replaces: ['static', 'dynamic'], hideTexts: [] }
        : { marks: windowShiftMarks(union, geo, wu, from, windowMin, p, narrow), replaces: ['static', 'dynamic'], hideTexts }
    // a tween still running hands the layer over: cancelled without a settle, the new one draws its first frame now
    if (shifting.current) {
      shifting.current.handoff = true
      shifting.current.t?.cancel()
    }
    const run: { t: Tween<number> | null; handoff: boolean } = { t: null, handoff: false }
    layer.draw(frame(0))
    run.t = tween({
      verb: 'shift',
      from: 0,
      to: 1,
      interp: lerp,
      draw: (p) => layer.draw(frame(p)),
      // the frame that reaches p = 1 is the committed scene (a cold render), not a motion frame waiting on React
      commit: () => flushSync(() => layer.settle(() => undefined)),
      onFrame: (ms) => layer.frame(ms),
      onCancel: () => {
        if (!run.handoff) layer.settle(() => undefined)
      },
      ...(el ? { el } : {}),
    })
    shifting.current = run
  })
  useLayoutEffect(() => {
    const from = lastWindow.current
    lastWindow.current = windowMin
    if (from !== windowMin) startShift(from)
  }, [windowMin])
  useEffect(
    () => () => {
      if (shifting.current) {
        shifting.current.handoff = true
        shifting.current.t?.cancel()
      }
    },
    [],
  )

  // keys (IN-sandhi §6): card keys while focus is anywhere in the card body or its controls
  const singleKeys = display.ui.singleKeyShortcuts
  const onCardKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    pointerFocus.current = false
    // a pending card (SCOPE C129) draws no probe or row for a key to move, and a collapsed one takes no keys
    if (pending || e.currentTarget.querySelector('.inst-card.inst-collapsed')) return
    const shift: InstrumentKey[] = [
      { keys: ['ArrowLeft'], run: () => moveProbe(probe - 10_000) },
      { keys: ['ArrowRight'], run: () => moveProbe(probe + 10_000) },
    ]
    const plain: InstrumentKey[] = [
      { keys: ['ArrowLeft'], run: () => moveProbe(probe - MS_PER_MIN) },
      { keys: ['ArrowRight'], run: () => moveProbe(probe + MS_PER_MIN) },
      { keys: ['['], run: () => step(-1) },
      { keys: [']'], run: () => step(1) },
      { keys: ['Home'], run: () => moveProbe(0) },
      { keys: ['p', 'P'], run: pin },
      { keys: ['+', '='], run: () => keyWindow(1) },
      { keys: ['-', '−'], run: () => keyWindow(-1) },
      ...(s.lagnaComputed ? [{ keys: ['e', 'E'], run: toggleAll }] : []),
      { keys: ['Escape'], run: escape },
    ]
    // ⇧ changes the arrows' step only: `+`, `E` and `P` are typed with ⇧ and keep their bindings
    handleInstrumentKey(e, e.shiftKey ? [...shift, ...plain] : plain, singleKeys)
  }
  const onProbeKey = (e: KeyboardEvent<SVGSVGElement>): void => {
    const d = e.key === 'ArrowUp' ? MS_PER_MIN : e.key === 'ArrowDown' ? -MS_PER_MIN : e.key === 'PageUp' ? 10 * MS_PER_MIN : e.key === 'PageDown' ? -10 * MS_PER_MIN : 0
    if (!d || e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault()
    e.stopPropagation()
    setProbe(probe + d)
  }

  // pointer: a press in the drawing moves the probe there and selects the row under it, in the ladder, its slot chart
  // and the inspector; a drag scrubs. The pointer moves the probe in whole seconds (IN-sandhi §5). S12-A2: the probe
  // takes focus without scrolling, and pointer focus never asks the body to scroll.
  const drag = useRef<number | null>(null)
  const pointAt = (e: PointerEvent<HTMLDivElement>): { x: number; y: number } | null => {
    const svg = plotRef.current?.querySelector('svg.inst-svg')
    if (!svg) return null
    const r = svg.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const secondAt = (x: number): number => (geo ? Math.trunc(msAt(geo, windowMin, x) / 1000) * 1000 : 0)
  // the footer's drawing is the mount's (a portal), so its events reach the plot: a press or a hover there is the
  // footer's, never the hidden row's under it
  const onFooter = (e: PointerEvent<HTMLDivElement>): boolean => e.target instanceof Element && e.target.closest('.sl-fold') !== null
  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (!geo || e.button !== 0 || !(e.target instanceof SVGElement) || onFooter(e)) return
    const pt = pointAt(e)
    if (!pt || pt.x < geo.x0 - 12 || pt.x > geo.x1 + 12 || pt.y < geo.axisY - 6 || pt.y > geo.lanesBottom + 4) return
    e.preventDefault()
    pointerFocus.current = true
    drag.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    const onProbe = Math.abs(pt.x - xOf(geo, windowMin, probe)) <= 12
    const at = onProbe ? probe : secondAt(pt.x)
    if (!onProbe) setProbe(at)
    const row = geo.rows.find((b) => pt.y >= b.y && pt.y < b.y + b.h)
    if (row && rows.find((r) => r.id === row.id)?.fact) selectRowAt(row.id, at)
    plotRef.current?.querySelector<SVGElement>('[data-hit="probe"]')?.focus({ preventScroll: true })
    syncFocus()
  }
  // a pointer over a lane, not dragging, shows its stretch's title wherever it is, its words included (IN-sandhi §4): no
  // stretch draws a `<title>` (SCOPE C36), so the plot carries every stretch's title, one node for the drawing
  const [laneTitle, setLaneTitle] = useState<string | null>(null)
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    const pt = pointAt(e)
    if (drag.current !== e.pointerId || !geo) {
      const t = geo && pt && !onFooter(e) ? stretchTitleAt(data, geo, pt.x, pt.y) : null
      if (t !== laneTitle) setLaneTitle(t)
      return
    }
    if (pt) setProbe(secondAt(pt.x))
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>): void => {
    if (drag.current !== e.pointerId) return
    drag.current = null
    e.currentTarget.releasePointerCapture(e.pointerId)
  }
  // while a drag scrubs, the probe is re-rendered under the pointer: focus stays on it, never scrolled into view; once
  // the drag ends a press elsewhere (a row, a bar cell) keeps the focus it takes
  useEffect(() => {
    if (!pointerFocus.current || drag.current === null) return
    const hit = plotRef.current?.querySelector<SVGElement>('[data-hit="probe"]')
    if (hit && document.activeElement !== hit && plotRef.current?.contains(document.activeElement)) hit.focus({ preventScroll: true })
  })

  // keyboard focus keeps the focused row whole in a scrolling body, above the footer (the view less the foot band),
  // resting at a snap point (or the end of the scroll; layout `restScroll`); pointer focus never scrolls
  const keepInView = (range: [number, number]): void => {
    const sc = scrollRef.current
    if (!sc || !geo?.scrolls || pointerFocus.current) return
    const to = restScroll(geo, { top: sc.scrollTop, clientH: sc.clientHeight, scrollH: sc.scrollHeight }, range)
    if (to !== null) sc.scrollTop = to
  }

  // the probe's ARIA (one Tab stop in the drawing: the slider); under keyboard focus the probe is its own focus mark
  // (IN-sandhi §4), and the target's ring shows as a cap over the head, or round the head and stem where the cap cannot
  // stand (the mask below; SCOPE C93)
  const maskId = `sl-pm${useId().replace(/[^A-Za-z0-9_-]/g, '')}`
  const valueText = probeText(s, rows, probe, data.clock, names.num, clockOf(probe))
  const hitProps = (h: HitTarget): React.SVGProps<SVGRectElement> =>
    h.key === 'probe'
      ? {
          tabIndex: 0,
          role: 'slider',
          'aria-label': 'Trial time',
          'aria-orientation': 'horizontal',
          'aria-valuemin': -wMs / 1000,
          'aria-valuemax': wMs / 1000,
          'aria-valuenow': Math.trunc(probe / 1000),
          'aria-valuetext': valueText,
          mask: `url(#${maskId})`,
          // whole: the probe's focus ring's cap (from its outer edge, 6 px above the axis row, its snap point) to the
          // first row's foot
          onFocus: () => {
            syncFocus()
            if (geo) keepInView([geo.axisY - PROBE_RING_TOP, geo.rows.length ? geo.rows[0]!.y + geo.rows[0]!.h : geo.tickY1])
          },
          onBlur: () => setFocused(false),
        }
      : {}
  // a scrolling body's footer (SCOPE C14): the foot band under the last whole row, its key column the fold cue
  const [foldEl, setFoldEl] = useState<HTMLDivElement | null>(null)
  const [topEl, setTopEl] = useState<HTMLDivElement | null>(null)
  useCoverWheel(foldEl, topEl, scrollRef)
  const fold = geo?.scrolls && box ? foldOf(geo, scrollTop, box.h) : null
  const cue = fold ? foldCue(fold.below, (id) => rows.find((r) => r.id === id)?.name ?? id, names.num, kitMeasure) : null
  // the layers in flight hold their areas (R-R): each held lane, and the tick labels' row; the footer's drawing is the
  // scene's foot band, drawn into the footer
  const overlay = (scene: Scene): ReactNode =>
    geo ? (
      <>
        <ProbeRingMask id={maskId} scene={scene} geo={geo} />
        {pendingAreas(data, geo).map((p, i) => (
          <PendingSeries key={i} label={p.label} box={p.box} />
        ))}
        {geo.scrolls && foldEl && createPortal(<FootSvg scene={footBand(scene, geo, cue, kitMeasure)} />, foldEl)}
      </>
    ) : null

  // words: the note, the chip, the spoken list (Copy as text copies it)
  const birthClock = s.birthWallMs !== null ? wallClockText(s.birthWallMs, { ...names.clock, seconds: s.birthWallMs % MS_PER_MIN !== 0 }) : null
  const rungs = captionRungs(s, birthClock, zone, numerals)
  const trial = bus.trialOffsetMs !== 0 ? trialRungs(bus.trialOffsetMs, names.num) : null
  const chip = dashaChip(chart.dashas.vimshottari?.seedSensitivity, s, data.clock)
  const listing = listingNote(win, s)
  // the labels the drawing at rest had no room for (SCOPE C21): the note, the drawing's name and the spoken list name them
  const [leftOut, setLeftOut] = useState<readonly string[]>([])
  // the boxes of the texts over the axis row as last painted (the bar's, the key line's, a pin's tag there): a scrolling
  // body's top cover hides whichever its view's top cuts (layout `topTextCuts`, IN-sandhi §6)
  const [headTexts, setHeadTexts] = useState<readonly Pick<SceneText, 'box'>[]>([])
  const pinLines = useMemo(
    () =>
      pins.map((ms, i) => {
        const p = probeParts(s, rows, ms, data.clock, names.num, clockOf(ms))
        return { ms, reading: p.reading, line: `${names.num(`Pin P${i + 1} ${offsetSec(ms)}`)}: ${probeText(s, rows, ms, data.clock, names.num, clockOf(ms))}` }
      }),
    [pins, s, rows, data.clock, names, clockOf],
  )
  const spoken = useMemo(() => {
    // a pending card (SCOPE C129) says only that the chart is being computed: its body holds nothing yet
    if (pending) return [`Sandhi Ladder: ${CHART_PENDING}`]
    const out = [`Sandhi Ladder: ${rungs[0]!}`]
    if (trial) out.push(trial[0]!)
    out.push(`Probe: ${valueText}`)
    if (data.keyLine) out.push(data.keyLine)
    // the layers' states (IN-sandhi §5): BT1's where its lists are not drawn, BT5's where the ticks' labels are not its
    if (listing) out.push(names.num(listing))
    if (walls.s === 'pending') out.push(pendingText(CLOCK_LABEL))
    else if (walls.s === 'failed' && data.ticks.some((t) => readingAt(s, data.readings, t.ms) === null)) out.push(`${CLOCK_LABEL} could not be computed: the axis reads the offsets`)
    for (const r of rows) out.push(rowSpoken(r, s, windowMin, data.clock))
    if (data.bracket) out.push(bracketText(data.bracket, names.num))
    const other = otherClocksSpoken(clocks, names.num)
    if (other) out.push(other)
    if (chip) out.push(chip.title)
    for (const p of pinLines) out.push(p.line)
    const left = leftOutText(leftOut)
    if (left) out.push(left)
    out.push(checksText(checks))
    return out
  }, [pending, rungs, trial, valueText, data, rows, s, windowMin, names, chip, pinLines, checks, clocks, listing, walls.s, leftOut])
  // the inspector's `Trial time` section says what the card says at the probe and at each pin (IN-sandhi §2a)
  const readout = useMemo((): SandhiReadout => {
    const p = probeParts(s, rows, probe, data.clock, names.num, clockOf(probe))
    return { probeMs: probe, reading: p.reading, rows: p.rows, pins: pinLines }
  }, [s, rows, probe, data.clock, names, clockOf, pinLines])
  // a pending card (SCOPE C129) gives the inspector nothing: its readings wait for the landed chart
  useLayoutEffect(() => publishSandhiInspector(tabId, pending ? undefined : readout), [tabId, readout, pending])
  useEffect(() => () => publishSandhiInspector(tabId, undefined), [tabId])

  // the header's fit ladder (IN-sandhi §5, R15): `All 16 Lagnas` goes to `All 16` first, then the chip to its short
  // form, while the note keeps room for `facts that may differ` beside them, 4 px to spare (the trial's last rung);
  // where even the last header rung leaves it none, the note's own last rung (`facts may differ`) stands
  const noteRungs = trial ?? rungs
  const noteList = leftNoteRungs(noteRungs, leftOut, names.num, trial !== null)
  const keep = noteKeep(noteRungs, trial !== null, leftOut.length, names.num)
  const allWords = [`All ${names.num('16')} Lagnas`, `All ${names.num('16')}`] as const
  const open = !useCollapsed(SURFACE, SANDHI_ID)
  const headRung = useHeadRung(hostRef, headExtras(chip?.rungs ?? null, s.lagnaComputed ? allWords : null), keep, trial ? 500 : 400, open)
  const chipFull = headRung < 2

  const rule = {
    what: 'Values hold on [start, end) · a clock time names the second a change falls in, an offset truncates toward t₀',
    whatShort: 'Values hold on [start, end)',
    source: 'astro-core section 1.4',
    tags: ruleTags(s, ayanamsaName(chart.settings.core.ayanamsa.mode), varaBasis, numerals),
    checks,
  }
  const controls = (
    <span className="sl-ctl">
      {chip && (
        <span className="sl-chip" title={chip.title}>
          {chipFull ? chip.rungs[0] : chip.rungs[chip.rungs.length - 1]}
        </span>
      )}
      {/* the Window control (IN-sandhi §5): the app's segmented radiogroup, one Tab stop; its arrows move the preset and
          stay in the group (the card's ←/→ move the probe everywhere else) */}
      <span
        className="sl-win"
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') e.stopPropagation()
        }}
      >
        <Segmented
          label="Window"
          small
          value={windowMin}
          onChange={setWindow}
          options={WINDOW_PRESETS_MIN.map((w) => ({ value: w, label: windowWords(w, numerals), title: `Window ${windowWords(w, numerals)} (+ −)` }))}
        />
      </span>
      {/* the Flip stepper (T1-06, I5): named for its event, its title says why a step is not offered (T1-06 Polar); its
          name dims with its buttons where neither steps */}
      <span className={`sl-step${flipStep(flips, probe, -1) === null && flipStep(flips, probe, 1) === null ? ' sl-step-off' : ''}`} role="group" aria-label="Flip">
        <button
          type="button"
          className="inst-btn sl-fl"
          aria-label="Previous flip"
          title={flipTitle(flips, probe, -1, s, windowMin, polar, names.num, listing)}
          aria-disabled={flipStep(flips, probe, -1) === null}
          onClick={() => step(-1)}
        >
          <Icon name="arrowl" size={12} />
        </button>
        <span className="sl-step-n" aria-hidden="true">
          Flip
        </span>
        <button
          type="button"
          className="inst-btn sl-fl"
          aria-label="Next flip"
          title={flipTitle(flips, probe, 1, s, windowMin, polar, names.num, listing)}
          aria-disabled={flipStep(flips, probe, 1) === null}
          onClick={() => step(1)}
        >
          <Icon name="arrowr" size={12} />
        </button>
      </span>
      {s.lagnaComputed && (
        <button type="button" className="sl-segb sl-all" aria-pressed={expanded} onClick={toggleAll} aria-label={allWords[0]} title={`${allWords[0]} (E)`}>
          {allWords[headRung === 0 ? 0 : 1]}
        </button>
      )}
      <button type="button" className="inst-btn" aria-label="Close Sandhi Ladder" title="Close (Esc)" onClick={() => closeSandhi(tabId)}>
        <Icon name="x" size={12} />
      </button>
    </span>
  )

  return (
    <div ref={hostRef} className="sl-host" style={{ '--sl-body-min': `${bodyMinH(data.bar !== null, withClocks)}px` } as CSSProperties} onKeyDown={onCardKey}>
      <InstrumentCard
        id={SANDHI_ID}
        surface={SURFACE}
        title="Sandhi Ladder"
        deva="सन्धि"
        note={<FitNote rungs={noteList} from={headRung > 0 ? Math.max(0, noteList.indexOf(keep)) : 0} trial={trial} />}
        controls={controls}
        spoken={spoken}
        rule={rule}
        minW={KEY_MIN_W}
        className="sl-card"
      >
        {failed && !pending ? (
          <Withheld check={failed} companionWhere={WITHHELD_COMPANION.time} />
        ) : (
          <div ref={bodyRef} className="sl-body">
            <div
              ref={scrollRef}
              className={`sl-scroll${geo?.scrolls ? ' scrolls' : ''}`}
              style={{ height: geo ? box?.h : undefined, ...(pending && geo?.scrolls ? HELD_SCROLL : null) }}
              onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
            >
              {geo && (
                // a pending card (SCOPE C129) keeps this element and its mount for the landing, drawn at the landed size
                // with one area held for `the chart` and nothing to point at, pick or move
                <div
                  ref={plotRef}
                  className="sl-plot"
                  style={{ height: geo.h }}
                  title={pending ? undefined : (laneTitle ?? undefined)}
                  onPointerDown={pending ? undefined : onPointerDown}
                  onPointerMove={pending ? undefined : onPointerMove}
                  onPointerUp={pending ? undefined : onPointerUp}
                  onPointerCancel={pending ? undefined : onPointerUp}
                  onPointerLeave={pending ? undefined : () => setLaneTitle(null)}
                >
                  {geo.scrolls && geo.snaps.map((y) => <div key={y} className="sl-snap" style={{ top: y }} aria-hidden="true" />)}
                  {!pending && data.bar && <BarOverlay geo={geo} cells={data.bar} uText={data.uText} within={uWithin(s, numerals)} num={names.num} onPick={(v) => pickVarga(v)} keep={keepInView} />}
                  {!pending && (
                    <RowsOverlay
                      geo={geo}
                      rows={rows}
                      under={fold?.below ?? NO_ROWS}
                      spokenOf={(r) => rowSpoken(r, s, windowMin, data.clock)}
                      selected={selected}
                      probe={probe}
                      onSelect={selectRow}
                      onProbe={moveProbe}
                      onHover={(r) => hoverRow(r)}
                      keep={keepInView}
                    />
                  )}
                  <MeasuredMount
                    id={SANDHI_ID}
                    label={
                      pending ? `Sandhi Ladder, ${CHART_PENDING}` : `Sandhi Ladder, ${windowWords(windowMin, numerals)} around the recorded time${leftOut.length ? `. ${leftOutText(leftOut)!}` : ''}`
                    }
                    width={geo.w}
                    height={geo.h}
                    layout={pending ? heldScene : layout}
                    state={pending ? undefined : state}
                    hitProps={pending ? undefined : hitProps}
                    overlay={pending ? heldArea : overlay}
                    onKeyDown={pending ? undefined : onProbeKey}
                    motion={motion}
                    onPaint={
                      pending
                        ? undefined
                        : (_, scene) => {
                            const l = labelsLeftOut(scene, data, pins)
                            setLeftOut((v) => (v.length === l.length && v.every((x, i) => x === l[i]) ? v : l))
                            const head = scene.text.filter((t) => t.box.y0 < geo.axisY)
                            const same = (v: readonly Pick<SceneText, 'box'>[]): boolean => v.length === head.length && v.every((t, i) => JSON.stringify(t.box) === JSON.stringify(head[i]!.box))
                            setHeadTexts((v) => (same(v) ? v : head))
                          }
                    }
                  />
                </div>
              )}
            </div>
            {!pending && geo && fold && box && <Fold width={geo.w} top={fold.cut - scrollTop} bodyH={box.h} setEl={setFoldEl} />}
            {!pending && geo?.scrolls && <TopCover width={geo.w} x0={geo.x0} h={topCover(geo, scrollTop)} cuts={topTextCuts(headTexts, scrollTop)} setEl={setTopEl} />}
          </div>
        )}
      </InstrumentCard>
    </div>
  )

  // a varga whose row is not shown turns the sixteen on, and says so as `E` off the toggle does (IN-sandhi §5)
  function pickVarga(v: VargaKey): void {
    if (!expanded && !rows.some((r) => r.varga === v)) {
      setView(tabId, SANDHI_ID, { mode: 'all16' })
      announce(`All ${names.num('16')} Lagnas shown`)
    }
    selectRow(`lagna-${v}`)
  }
  function hoverRow(r: SandhiRow | null): void {
    const chartId = r?.varga ? slotIds[r.varga] : undefined
    const v = r ? valueAt(r, probe) : null
    setHover(chartId && v !== null ? { kind: 'sign', s: v + 1, chartId } : null)
  }
}

/**
 * The probe target's ring as its mask draws it (IN-sandhi §4; SCOPE C93, layout `probeRing`): the cap over the probe's
 * head, which always stands (the rest of the ring would run through the lane labels either side, so it is not drawn).
 */
function ProbeRingMask({ id, scene, geo }: { id: string; scene: Scene; geo: SandhiGeometry }): React.JSX.Element | null {
  const cap = probeRing(scene, geo)
  if (!cap) return null
  // the cap layout keeps clear of the pins' tags (placePinTags), so no tag cuts it
  return (
    <defs>
      <mask id={id} maskUnits="userSpaceOnUse" x={cap.x0} y={cap.y0} width={cap.x1 - cap.x0} height={cap.y1 - cap.y0}>
        <rect x={cap.x0} y={cap.y0} width={cap.x1 - cap.x0} height={cap.y1 - cap.y0} fill="white" />
      </mask>
    </defs>
  )
}

/**
 * The header's fit-ladder rung (IN-sandhi §5): 0 draws `All 16 Lagnas` and the Daśā chip's full form, 1 `All 16` and
 * the full chip, 2 `All 16` and the short chip. `extras` is each rung's width over the last rung's; the first rung
 * whose controls leave the note room for `keep` and NOTE_SLACK more is taken. The rung is chosen from rung 0's own
 * layout only: on a new width (or new words) it goes back to rung 0, reads the note's room there and steps down, all
 * before the paint, so the choice depends on the width alone (a 1440 card after a 1280 one draws rung 0 again, never
 * the rung it came from). A collapsed card (`open` false) draws no note: its commits read nothing, and expanding it is
 * a new key, read afresh, as is a width it had before the collapse.
 */
function useHeadRung(hostRef: React.RefObject<HTMLDivElement | null>, extras: readonly [number, number, number], keep: string, weight: 400 | 500, open: boolean): number {
  const [rung, setRung] = useState(0)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    const ro = new ResizeObserver(() => setWidth(host.clientWidth))
    ro.observe(host)
    return () => ro.disconnect()
  }, [hostRef])
  const [e0, e1, e2] = extras
  const key = `${open}|${width}|${e0}|${e1}|${e2}|${keep}|${weight}`
  // a new width, new words or a collapse or expand take the header back to rung 0 in this render, before anything is
  // committed
  const [rungFor, setRungFor] = useState(key)
  if (rungFor !== key) {
    setRungFor(key)
    setRung(0)
  }
  // the first commit for a key is rung 0's: the note's room is read there, once; a commit with no note (the card
  // collapsed) reads nothing and forgets the key read last, so a key that comes back is read again
  const chosenFor = useRef('')
  useLayoutEffect(() => {
    if (chosenFor.current === key) return
    const note = hostRef.current?.querySelector<HTMLElement>('.inst-h > .inst-note')
    if (!note) {
      chosenFor.current = ''
      return
    }
    chosenFor.current = key
    const size = parseFloat(getComputedStyle(note).fontSize) || 12
    const least = kitMeasure(keep, size, weight) + NOTE_SLACK
    const atLast = note.clientWidth + e0
    const next = [e0, e1, e2].findIndex((e) => atLast - e >= least)
    setRung(next < 0 ? 2 : next)
  }, [hostRef, key, e0, e1, e2, keep, weight])
  return rung
}

/** Each header rung's width over the last's: the chip's full form over its short one, `All 16 Lagnas` over `All 16`. */
function headExtras(chipRungs: readonly string[] | null, allWords: readonly [string, string] | null): [number, number, number] {
  const chip = chipRungs && chipRungs.length > 1 ? kitMeasure(chipRungs[0]!, CHIP_PX, 400) - kitMeasure(chipRungs[chipRungs.length - 1]!, CHIP_PX, 400) : 0
  const all = allWords ? kitMeasure(allWords[0], CHIP_PX, 500) - kitMeasure(allWords[1], CHIP_PX, 500) : 0
  return [chip + all, chip, 0]
}

const CHIP_PX = 11
/**
 * The room the header keeps beside the note's kept rung (IN-sandhi §5): the rung fitted to 0 px was lost to a
 * scrollbar or a font's rounding, and the note fell to its last rung.
 */
const NOTE_SLACK = 4

/** Focuses the first of `selectors` found in `host`; whether one took the focus. */
function focusFirst(host: HTMLElement | null, selectors: readonly string[]): boolean {
  for (const q of selectors) {
    const el = host?.querySelector<HTMLElement | SVGElement>(q)
    if (el) {
      el.focus()
      return document.activeElement === el
    }
  }
  return false
}

/** The drawing's least width: the key column, 300 px of plot, the right margin. */
const KEY_MIN_W = 540

/**
 * The footer of a scrolling body (IN-sandhi §6, SCOPE C14): pinned under the last row (or the axis row) the view shows
 * whole (layout `foldOf`), its backing in the card's surface down to the body's foot, so a row the view would cut is
 * hidden; the mount's overlay draws the foot band into it (`FootSvg`). It spans the drawing's width: the scrollbar
 * beside it stands.
 */
function Fold({ width, top, bodyH, setEl }: { width: number; top: number; bodyH: number; setEl: (el: HTMLDivElement | null) => void }): React.JSX.Element {
  return <div ref={setEl} className="sl-fold" style={{ top, height: bodyH - top, width }} />
}

/**
 * The band at the top of a scrolling body's view, in the card's surface (layout `topCover`, IN-sandhi §6): at a row's
 * snap point it hides the foot of the lane above, which the view's edge would cut; it takes the pointer, as the footer
 * does, so a press there is never the hidden lane's. Drawn at no height elsewhere. Over the lanes (from `x0`) it runs
 * down to the lane's box (`h.lanes`), over the key column to the row (`h.key`). Its `cuts` (layout `topTextCuts`)
 * hide the part of each text the view's top cuts, each over its text alone, so the probe's focus ring's cap beside them
 * stays in view.
 */
function TopCover({
  width,
  x0,
  h,
  cuts = NO_CUTS,
  setEl,
}: {
  width: number
  x0: number
  h: { key: number; lanes: number }
  cuts?: readonly Box[]
  setEl: (el: HTMLDivElement | null) => void
}): React.JSX.Element {
  return (
    <div ref={setEl} className="sl-top" style={{ height: h.key, width }} aria-hidden="true">
      {h.lanes > h.key && <div className="sl-top-l" style={{ left: x0, width: width - x0, height: h.lanes }} />}
      {cuts.map((b) => (
        <div key={`${b.x0}|${b.x1}`} className="sl-top-t" style={{ left: b.x0, width: b.x1 - b.x0, height: b.y1 }} />
      ))}
    </div>
  )
}

const NO_CUTS: readonly Box[] = []

/**
 * A wheel over the footer or the top cover scrolls the rows they stand over, as a wheel over the rows does (IN-sandhi
 * §6): both lie over the scroll box, not in it, so the wheel would otherwise scroll the Overview's canvas. At either
 * end of the rows' scroll the wheel goes on to the canvas, as the scroll box's own overscroll does.
 */
function useCoverWheel(foot: HTMLElement | null, top: HTMLElement | null, scroller: React.RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const onWheel = (e: WheelEvent): void => {
      const sc = scroller.current
      if (!sc || e.ctrlKey) return
      const dy = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * ROW_H : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? e.deltaY * sc.clientHeight : e.deltaY
      const room = dy > 0 ? sc.scrollHeight - sc.clientHeight - sc.scrollTop : sc.scrollTop
      if (dy === 0 || room < 1) return
      e.preventDefault()
      sc.scrollTop += dy
    }
    const on = [foot, top].filter((el) => el !== null)
    for (const el of on) el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      for (const el of on) el.removeEventListener('wheel', onWheel)
    }
  }, [foot, top, scroller])
}

/**
 * The footer's drawing (layout `footBand`): the foot band's marks and texts as the mount draws them. Hidden from
 * assistive technology: the spoken list names the bracket and every row, and the row list reaches each.
 */
function FootSvg({ scene }: { scene: Scene }): React.JSX.Element {
  return (
    <svg className="sl-foot-svg" width={scene.w} height={scene.h} viewBox={`0 0 ${scene.w} ${scene.h}`} aria-hidden="true">
      {[...scene.static, ...scene.dynamic].map((m, i) => {
        const e = markEl(m)
        const props: Record<string, string | number> = { key: i }
        for (const [k, v] of Object.entries(e.attrs)) props[k === 'class' ? 'className' : k] = v
        return createElement(e.tag, props, e.title === undefined ? null : <title>{e.title}</title>)
      })}
      {scene.text.map((t) => (
        <TextNode key={t.id} t={t} />
      ))}
    </svg>
  )
}

/** No row under the footer. */
const NO_ROWS: readonly RowBox[] = []

const emptyScene = (): Scene => ({ w: 0, h: 0, static: [], dynamic: [], hit: [], text: [], counts: {}, frames: {}, regions: {} })

/** The Varga Lagnas bar's buttons over its cells (one Tab stop, roving; Enter selects the varga's row). */
function BarOverlay(p: {
  geo: SandhiGeometry
  cells: readonly { varga: string; status: string; count: number | null }[]
  /** `U ±15 min`, `U assumed ±5 min`. */
  uText: string
  /** U after `within`: `±15 min`, `the assumed ±5 min` (model `uWithin`). */
  within: string
  num: (s: string) => string
  onPick: (v: VargaKey) => void
  keep: (r: [number, number]) => void
}): React.JSX.Element {
  const [cur, setCur] = useState(0)
  const boxes = barCells(p.geo, p.cells.length)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  // ←/→ move along the bar; Home and End go to its first and last cell, and stay the bar's at either end (never the
  // card's Home, the probe to t₀: IN-sandhi §6); ⇧←/⇧→ are the card's ±10 s, as in the row list
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return
    const to = e.key === 'ArrowRight' ? cur + 1 : e.key === 'ArrowLeft' ? cur - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? p.cells.length - 1 : null
    if (to === null) return
    e.preventDefault()
    e.stopPropagation()
    const j = Math.max(0, Math.min(p.cells.length - 1, to))
    setCur(j)
    refs.current[j]?.focus()
  }
  return (
    <div role="group" aria-label={`Varga Lagnas, ${p.uText}`} className="sl-bar" onKeyDown={onKey}>
      {p.cells.map((c, i) => {
        const b = boxes[i]!
        // its name is its title too: the button lies over the cell's drawn key (IN-sandhi §4)
        const name = barCellName(c, VARGA_IAST[c.varga as VargaKey].iast, p.within, p.num)
        return (
          <button
            key={c.varga}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            className="sl-cellb"
            tabIndex={rovingTabIndex(i, cur)}
            style={{ left: b.x0, top: p.geo.barY! + BAR_H / 2 - 12, width: b.x1 - b.x0 }}
            aria-label={name}
            title={name}
            onFocus={() => {
              setCur(i)
              p.keep([0, p.geo.barY! + BAR_H + 6])
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                e.stopPropagation()
                p.onPick(c.varga as VargaKey)
              }
            }}
            onClick={() => p.onPick(c.varga as VargaKey)}
          />
        )
      })}
    </div>
  )
}

/** The row list over the key column (one Tab stop, roving): ↑/↓ move, Enter selects, ←/→ move the probe along the row. */
/** The index in `now` of the first row after `id` in `was` that `now` still holds, else the last one before it. */
function nearestRow(was: readonly string[], id: string, now: readonly string[]): number {
  const k = was.indexOf(id)
  const order = [...was.slice(k + 1), ...was.slice(0, Math.max(0, k)).reverse()]
  const j = order.map((x) => now.indexOf(x)).find((x) => x >= 0)
  return j ?? 0
}

function RowsOverlay(p: {
  geo: SandhiGeometry
  rows: readonly SandhiRow[]
  /** The rows under a scrolling body's footer: hidden with their lanes, their targets take no pointer (IN-sandhi §6). */
  under: readonly RowBox[]
  spokenOf: (r: SandhiRow) => string
  selected: string | null
  probe: number
  onSelect: (id: string | null) => void
  onProbe: (ms: number) => void
  onHover: (r: SandhiRow | null) => void
  keep: (r: [number, number]) => void
}): React.JSX.Element {
  // the roving position is a row's id (IN-sandhi §6): a change of rows (E, the companion) keeps it on its row, or, its
  // row gone, on the next row of the list it was in that still stands (the one before it where none after does); a
  // focused row that goes hands the focus to that row
  const [pos, setPos] = useState<{ id: string | null; ids: readonly string[] }>({ id: null, ids: [] })
  const ids = p.geo.rows.map((b) => b.id)
  const at = pos.id === null ? 0 : ids.indexOf(pos.id)
  const cur = at >= 0 ? at : nearestRow(pos.ids, pos.id!, ids)
  // its row gone, the position moves to that row (state adjusted while rendering, React's pattern)
  if (at < 0 && ids.length) setPos({ id: ids[cur]!, ids })
  const refs = useRef<(HTMLDivElement | null)[]>([])
  // the row that holds the focus: when it is removed the focus falls to the page, and goes to the row at its place
  const focusedRow = useRef<string | null>(null)
  useLayoutEffect(() => {
    const gone = focusedRow.current !== null && !p.geo.rows.some((b) => b.id === focusedRow.current)
    const a = document.activeElement
    if (gone && (a === null || a === document.body)) refs.current[cur]?.focus()
  }, [cur, p.geo.rows])
  const onKey = (e: KeyboardEvent<HTMLDivElement>, i: number): void => {
    const r = p.rows.find((x) => x.id === p.geo.rows[i]!.id)!
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      const j = e.key === 'ArrowDown' ? Math.min(p.rows.length - 1, i + 1) : e.key === 'ArrowUp' ? Math.max(0, i - 1) : e.key === 'Home' ? 0 : p.rows.length - 1
      e.preventDefault()
      e.stopPropagation()
      setPos({ id: p.geo.rows[j]!.id, ids })
      refs.current[j]?.focus()
    } else if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      p.onSelect(r.fact ? r.id : null)
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.shiftKey && r.fact) {
      e.preventDefault()
      e.stopPropagation()
      const listed = r.segments.filter((g) => g.listed)
      const k = listed.findIndex((g) => g.from <= p.probe && p.probe < g.to)
      const at = k < 0 ? (e.key === 'ArrowRight' ? listed.find((g) => g.from > p.probe) : [...listed].reverse().find((g) => g.to <= p.probe)) : listed[k + (e.key === 'ArrowRight' ? 1 : -1)]
      if (at) p.onProbe(Math.round((at.from + at.to) / 2))
    }
  }
  return (
    <div role="listbox" aria-label="Facts" className="sl-rows">
      {p.geo.rows.map((b, i) => {
        const r = p.rows.find((x) => x.id === b.id)!
        return (
          <div
            key={r.id}
            ref={(el) => {
              refs.current[i] = el
            }}
            role="option"
            aria-selected={p.selected === r.id}
            aria-label={p.spokenOf(r)}
            data-key={r.id}
            data-row={r.id}
            className={`sl-row${p.selected === r.id ? ' sel' : ''}${p.under.includes(b) ? ' under' : ''}`}
            tabIndex={rovingTabIndex(i, cur)}
            style={{ top: optionTop(b), height: OPTION_H }}
            onFocus={() => {
              focusedRow.current = r.id
              setPos({ id: r.id, ids })
              p.keep([b.y, b.y + b.h])
            }}
            onBlur={(e) => {
              if (e.relatedTarget !== null) focusedRow.current = null
            }}
            onKeyDown={(e) => onKey(e, i)}
            onClick={() => p.onSelect(r.fact ? r.id : null)}
            onPointerEnter={() => p.onHover(r)}
            onPointerLeave={() => p.onHover(null)}
          />
        )
      })}
    </div>
  )
}

/** The unknown-time day ladder (IN-sandhi §7): no probe and no trial; one Tab stop over its rows (roving). */
function DayLadder({ chart, tabId, onNeed }: SandhiLadderProps): React.JSX.Element {
  const u = chart.unknownTime!
  const { display } = useApp()
  const mode = labelModeOf(display)
  const { caption: axisCaption } = useAxisCaption(chart)
  const fmt = useMemo(() => ({ clock: display.format.clock, numerals: display.format.numerals }), [display.format.clock, display.format.numerals])
  const clock = useMemo(() => dayClock(u.window, fmt), [u.window, fmt])
  // the seeds picked in the Daśā view (W10), one per system: the day ladder names each on its stretch
  const vim = useDashaSeed(chart, 'vimshottari').row
  const yog = useDashaSeed(chart, 'yogini').row
  const ash = useDashaSeed(chart, 'ashtottari').row
  const ashtottariRule = chart.dashas.ashtottari.applicabilityRule ?? chart.settings.dasha.ashtottari.applicability
  const rows = useMemo(() => {
    const picks = [vim, yog, ash].filter((r) => r !== null)
    return dayRows(u, {
      sign: (v) => signName(v, mode),
      nakshatra: (v) => nakshatraName(v, display),
      pada: (v) => padaText(nakshatraName(Math.floor(v / 4), display), (v % 4) + 1, fmt.numerals),
      padaShort: (v) => toNumerals(String((v % 4) + 1), fmt.numerals),
      vara: (v) => varaLabel(v, mode),
      varaShort: (v) => varaShort(v, mode),
      varaBasis: varaBasisOf(chart),
      // a span in no Vedic day in the engine's words, as the Pañcāṅga's Vāra row writes it (W4, W17)
      noVara: noVaraWords(polarEventText(chart, 'sunrise')),
      seedLord: (sys, lord) => (sys === 'yogini' ? yoginiLabel(lord as YoginiName, mode) : pointName(lord as PlanetId, mode)),
      num: (s) => toNumerals(s, fmt.numerals),
      pickedAt: (c) => {
        const row = picks.find((r) => r.id === candidateId(c))
        return row ? clock.instant(row.at) : null
      },
      // Aṣṭottarī's applicability where the birth time leaves it open, by the rule the Daśā view names (IN-sandhi §7;
      // model/dasha `ashtottariApplicabilityNote`: none under `always`, nor for a tree without the flag)
      ashtottariOpen:
        ashtottariRule !== 'always' && chart.dashas.ashtottari.applicable !== undefined && ashtottariApplicabilityOpen(chart)
          ? applicabilityRuleName(ashtottariRule, { point: (id) => pointName(id, mode) }) || null
          : null,
    })
  }, [u, mode, display, fmt.numerals, clock, vim, yog, ash, chart, ashtottariRule])
  const ticks = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ jd: u.window.start + ((u.window.end - u.window.start) * i) / 8, label: clock.tick(i) })), [u.window, clock])
  const [bodyRef, box, bodyEl] = useBox()
  const natural = naturalH(rows, false)
  useNeed(bodyEl, natural, NO_RESTS, onNeed)
  const scrollRef = useRef<HTMLDivElement>(null)
  const gutter = useGutter(scrollRef, bodyEl)
  // the day ladder's stack stands in the middle of a body taller than its rows need (IN-sandhi §7)
  const geo = useMemo(() => (box && box.w > 0 && box.h > 0 ? sandhiGeometry(box.w - gutter, box.h, rows, false, false, true) : null), [box, gutter, rows])
  const checks = useMemo(() => numChecks([dayTilingCheck(u.window, rows)], (x) => toNumerals(x, fmt.numerals)), [u.window, rows, fmt.numerals])
  const failed = firstFailure(checks)
  const layout = useCallback(
    () => (geo ? dayScene({ window: u.window, rows, ticks, axisCaption: toNumerals(axisCaption, fmt.numerals), clockOf: (jd) => clock.at(jd, true), variesTitle: LAGNA_VARIES_TITLE }, geo, kitMeasure) : emptyScene()),
    [geo, u.window, rows, ticks, axisCaption, clock, fmt.numerals],
  )
  const [scrollTop, setScrollTop] = useState(0)
  const [cur, setCur] = useState(0)
  const hostRef = useRef<HTMLDivElement>(null)
  const svgHost = useRef<HTMLDivElement>(null)
  // an opener's focus request: the first row; the card's Expand only while the card is collapsed (an open card whose
  // rows are not drawn yet, its body unmeasured, keeps the request until they are)
  useFocusRequest(tabId, () => focusFirst(hostRef.current, hostRef.current?.querySelector('.inst-card.inst-collapsed') ? ['.inst-col'] : ['[data-hit^="row-"]']))
  // the kit's noon scan in the display's angle format (IN-sandhi §7); it leaves out what the chart prints as known all
  // day (a mean node's motion, SCOPE C15)
  const noon = useMemo(() => noonScan(chart, angleFmt(display), display.labels.script === 'hi' ? 'hi' : 'en', mode), [chart, display, mode])
  // a day row's target is named by its spoken line, as Copy as text gives it (an image of the row: an option needs a
  // listbox parent, and the drawing's group is the kit's)
  const hitProps = (h: HitTarget): React.SVGProps<SVGRectElement> => {
    const i = rows.findIndex((r) => `row-${r.id}` === h.key)
    const r = rows[i]
    return {
      tabIndex: rovingTabIndex(i, cur),
      role: 'img',
      'aria-label': r ? dayRowSpoken(r, (jd) => clock.at(jd, true)) : h.label,
      'data-key': h.key,
      onFocus: () => setCur(i),
    } as React.SVGProps<SVGRectElement>
  }
  const onKey = (e: KeyboardEvent<SVGSVGElement>): void => {
    const j = e.key === 'ArrowDown' ? cur + 1 : e.key === 'ArrowUp' ? cur - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : null
    if (j === null || e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault()
    e.stopPropagation()
    // the target takes the focus in the key's own event (its onFocus moves the roving stop), so the next key reads it
    const k = Math.max(0, Math.min(rows.length - 1, j))
    svgHost.current?.querySelector<SVGElement>(`[data-hit="row-${rows[k]!.id}"]`)?.focus()
  }
  const spoken = useMemo(() => ['Sandhi Ladder: the facts over the civil day of birth (the birth time is unknown)', ...rows.map((r) => dayRowSpoken(r, (jd) => clock.at(jd, true)))], [rows, clock])
  // a body too short for the stack scrolls under the footer, as the time ladder's (IN-sandhi §6, §7)
  const [foldEl, setFoldEl] = useState<HTMLDivElement | null>(null)
  const [topEl, setTopEl] = useState<HTMLDivElement | null>(null)
  useCoverWheel(foldEl, topEl, scrollRef)
  const fold = geo?.scrolls && box ? foldOf(geo, scrollTop, box.h) : null
  const cue = fold
    ? foldCue(
        fold.below,
        (id) => rows.find((r) => r.id === id)?.name ?? id,
        (x) => toNumerals(x, fmt.numerals),
        kitMeasure,
      )
    : null
  const overlay = (scene: Scene): ReactNode => (geo?.scrolls && foldEl ? createPortal(<FootSvg scene={footBand(scene, geo, cue, kitMeasure)} />, foldEl) : null)
  const body: ReactNode = geo && (
    <div ref={svgHost} className="sl-plot" style={{ height: geo.h }}>
      <MeasuredMount id={SANDHI_ID} label="Sandhi Ladder over the day of birth" width={geo.w} height={geo.h} layout={layout} hitProps={hitProps} onKeyDown={onKey} noon={noon} overlay={overlay} />
    </div>
  )
  return (
    <div
      ref={hostRef}
      className="sl-host"
      style={{ '--sl-body-min': `${bodyMinH(false)}px` } as CSSProperties}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.currentTarget.querySelector('.inst-card.inst-collapsed')) {
          e.preventDefault()
          closeSandhi(tabId)
        }
      }}
    >
      <InstrumentCard
        id={SANDHI_ID}
        surface={SURFACE}
        title="Sandhi Ladder"
        deva="सन्धि"
        note={<FitNote rungs={['the facts over the civil day of birth: the time is unknown', 'over the civil day of birth', 'over the day']} />}
        controls={
          <span className="sl-ctl">
            <button type="button" className="inst-btn" aria-label="Close Sandhi Ladder" title="Close (Esc)" onClick={() => closeSandhi(tabId)}>
              <Icon name="x" size={12} />
            </button>
          </span>
        }
        spoken={spoken}
        rule={{ what: 'Values hold on [start, end) over the civil day of birth', whatShort: 'Values hold on [start, end)', source: "the engine's day ranges for an unknown birth time", checks }}
        minW={KEY_MIN_W}
        className="sl-card"
      >
        {failed ? (
          <Withheld check={failed} companionWhere={WITHHELD_COMPANION.day} />
        ) : (
          <div ref={bodyRef} className="sl-body">
            <div ref={scrollRef} className={`sl-scroll${geo?.scrolls ? ' scrolls' : ''}`} style={{ height: geo ? box?.h : undefined }} onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}>
              {body}
            </div>
            {geo && fold && box && <Fold width={geo.w} top={fold.cut - scrollTop} bodyH={box.h} setEl={setFoldEl} />}
            {geo?.scrolls && <TopCover width={geo.w} x0={geo.x0} h={topCover(geo, scrollTop)} setEl={setTopEl} />}
          </div>
        )}
      </InstrumentCard>
    </div>
  )
}
