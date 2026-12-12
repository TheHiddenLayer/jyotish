/**
 * The Sandhi Ladder card (T1-06; docs/spec/redesign/IN-sandhi.md): the Overview's Sandhi state's instrument. It reads
 * `chart.sensitivity` (or, with the time unknown, `chart.unknownTime`) and the tab's bus (the trial offset is the
 * probe; the window, the sixteen and the selected row are the instrument's view, R-Q), lays out with the pure
 * functions of ./layout and draws through the kit's MeasuredMount. The row list and the Varga Lagnas bar are HTML
 * overlays over the drawing's key column and bar (each one Tab stop, roving), so the drawing's one Tab stop is the
 * probe. Only keyboard focus scrolls a scrolling body; a pointer grab never does (S12-A2).
 */
import { useCallback, useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import type { ChartResult, PlanetId, VargaKey, YoginiName } from '@shared/types'
import { toNumerals } from '@shared/format'
import { Icon } from '../../components/Icon'
import { signOfHouse } from '../../model/geometry'
import { VARGA_IAST } from '../../model/labels'
import { labelModeOf, nakshatraName, pointName, signAbbr, signName, varaLabel, yoginiLabel } from '../../model/names'
import { chartZone, formatOffset, zoneAbbr } from '../../model/time'
import { padaText, wallClockText } from '../../model/intakeView'
import { candidateId, useDashaSeed } from '../../model/dashaCandidates'
import { ayanamsaName } from '../../model/format'
import { LAGNA_VARIES_TITLE } from '../../shell/identity'
import { useApp, useSelection } from '../../state'
import { setOpen, setTrialOffset, setView, tabBus, useInstrumentView, useTabBus } from '../kit/bus'
import { checksText, firstFailure, type CheckResult } from '../kit/checks'
import { noonScan } from '../kit/format'
import { timeCaption } from '../kit/frames'
import { handleInstrumentKey, rovingTabIndex, type InstrumentKey } from '../kit/keys'
import { fitLadder, kitMeasure } from '../kit/measure'
import { lerp, tokenMs, tween, type MotionFrame, type MotionLayer, type Tween } from '../kit/motion'
import { InstrumentCard } from '../ui/InstrumentCard'
import { MeasuredMount } from '../ui/MeasuredMount'
import { Withheld } from '../ui/Withheld'
import { grow, type Box, type HitTarget, type Scene } from '../kit/scene'
import { sandhiData } from './data'
import { BAR_H, barCells, bodyMinH, dayScene, foldOf, FOOTER_H, msAt, naturalH, optionTop, OPTION_H, sandhiBase, sandhiGeometry, sandhiState, windowShiftMarks, xOf, type SandhiGeometry } from './layout'
import {
  allFlips,
  captionRungs,
  clockCheck,
  dashaChip,
  dayClock,
  dayRows,
  dayRowSpoken,
  defaultWindowMin,
  flipStep,
  MS_PER_MIN,
  offsetSec,
  otherClocks,
  otherClocksSpoken,
  polarNote,
  probeText,
  rowSpoken,
  slotCheck,
  stepWindow,
  tilingCheck,
  uncertaintyCheck,
  uRuleTag,
  uWithin,
  valueAt,
  varaBasisOf,
  varaShort,
  windowOf,
  windowWords,
  WINDOW_PRESETS_MIN,
  bracketText,
  type SandhiNames,
  type SandhiRow,
  type WindowMin,
} from './model'
import { SANDHI_OPEN, useFocusRequest } from './open'

export const SANDHI_ID = 'sandhi'
/** At most this many pins (T1-06 `P`). */
const MAX_PINS = 3
/** The knock-out of the probe's focus cap round every text (the stem's halo, IN-sandhi §4). */
const KNOCK = 1.5

export interface SandhiLadderProps {
  chart: ChartResult
  tabId: string
  /** Slot 3's varga and the edge it sits at (null: the Candra lagna). */
  slot3: { varga: VargaKey; atMs: number } | null
  /** The slot charts' ids by varga, for the companion link. */
  slotIds: Readonly<Partial<Record<VargaKey, string>>>
  /**
   * The card's height when its body holds the whole stack at the base pitch (the title row, the rule line and the
   * body's natural height), or null while it is collapsed: the host's slots yield it that height (IN-sandhi §2).
   */
  onNeed?: (px: number | null) => void
}

/**
 * The card's need for its host (IN-sandhi §2): while its body is mounted (not collapsed), the card's chrome (its
 * height less its body's) plus `natural`, the body's whole stack; null while collapsed. Reported after layout.
 */
function useNeed(body: HTMLElement | null, natural: number, onNeed: SandhiLadderProps['onNeed']): void {
  useLayoutEffect(() => {
    if (!onNeed) return
    const card = body?.closest<HTMLElement>('.inst-card')
    if (!body || !card) {
      onNeed(null)
      return
    }
    onNeed(Math.ceil(card.getBoundingClientRect().height - body.getBoundingClientRect().height + natural))
  })
  useEffect(() => () => onNeed?.(null), [onNeed])
}

/**
 * The width the scroll box's own scrollbar takes from the body (a classic scrollbar; 0 for an overlay one and while the
 * body does not scroll): the drawing is that much narrower, so nothing at its right edge sits under the scrollbar
 * (IN-sandhi §4). The scroll box's content box narrows as the scrollbar appears, which its observer reports; whether
 * the body scrolls hangs on its height alone, so the narrower drawing still scrolls. `mounted`: the scroll box is in
 * the DOM (the body has a box).
 */
function useGutter(scroller: React.RefObject<HTMLDivElement | null>, mounted: boolean): number {
  const [gutter, setGutter] = useState(0)
  useLayoutEffect(() => {
    const sc = scroller.current
    if (!sc) return
    const ro = new ResizeObserver(() => setGutter(sc.offsetWidth - sc.clientWidth))
    ro.observe(sc)
    return () => ro.disconnect()
  }, [scroller, mounted])
  return gutter
}

/** Closes the Sandhi state: the trial back to the recorded time, the selection cleared, the card closed. */
export function closeSandhi(tabId: string): void {
  setTrialOffset(tabId, 0)
  setView(tabId, SANDHI_ID, { segment: undefined })
  setOpen(tabId, SANDHI_OPEN, false)
}

/**
 * The body's box, observed (fractional CSS px). A callback ref: the card unmounts its body while collapsed, and the
 * body it mounts again on expanding is a new element, observed in its turn.
 */
function useBox(): [(el: HTMLDivElement | null) => (() => void) | undefined, { w: number; h: number } | null, HTMLDivElement | null] {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const ref = useCallback((el: HTMLDivElement | null) => {
    if (!el) return undefined
    setNode(el)
    const ro = new ResizeObserver((es) => {
      const r = es[es.length - 1]?.contentRect
      if (r) setBox((b) => (b && b.w === r.width && b.h === r.height ? b : { w: r.width, h: r.height }))
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      setNode(null)
    }
  }, [])
  return [ref, box, node]
}

/** A note that takes the title row's free room and shows the longest rung that fits (never an ellipsis, never cut). */
function FitNote({ rungs, cls }: { rungs: readonly string[]; cls?: string }): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  const [room, setRoom] = useState<{ w: number; size: number } | null>(null)
  useLayoutEffect(() => {
    const host = ref.current?.parentElement
    if (!host) return
    const ro = new ResizeObserver(() => setRoom({ w: host.clientWidth, size: parseFloat(getComputedStyle(host).fontSize) || 12 }))
    ro.observe(host)
    return () => ro.disconnect()
  }, [])
  const i = room === null ? rungs.length - 1 : fitLadder(rungs, room.w, (t) => kitMeasure(t, room.size, 400))
  return (
    <span ref={ref} className={cls} title={i === 0 ? undefined : rungs[0]}>
      {i >= 0 ? rungs[i] : ''}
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
      clock: { clock: display.format.clock, numerals },
      num: (s) => toNumerals(s, numerals),
    }
  }, [display])
}

/** The checks with their words in the display's numerals (their withheld words keep the engine's figures). */
function numChecks(cs: readonly CheckResult[], num: (s: string) => string): CheckResult[] {
  return cs.map((c) => ({ ...c, label: num(c.label), text: num(c.text) }))
}

/** `Trial +4:12 · not the recorded time`: the offset truncated toward t₀ to the second, as the card writes offsets. */
export function trialNote(ms: number, num: (s: string) => string): string {
  return `Trial ${num(offsetSec(ms))} · not the recorded time`
}

/** The trial note's rungs (IN-sandhi §5): `Trial +4:12 · not the recorded time`, `Trial +4:12 · not recorded`, `Trial +4:12`. */
export function trialRungs(ms: number, num: (s: string) => string): string[] {
  const head = `Trial ${num(offsetSec(ms))}`
  return [trialNote(ms, num), `${head} · not recorded`, head]
}

/** `Times IST UTC+05:30` and its zone's name (`IST`, or null): the birthplace clock's zone at the birth. */
function useAxisCaption(chart: ChartResult): { caption: string; zone: string | null } {
  return useMemo(() => {
    const off = chart.time.offsetMinutes
    const zone = zoneAbbr(chart.time.jdUt, chartZone(chart.input, chart.time), chart.input.place.countryCode, off)
    return { caption: off === null ? 'Times on the birthplace clock' : timeCaption(zone, formatOffset(off)), zone }
  }, [chart])
}

function TimeLadder({ chart, tabId, slot3, slotIds, onNeed }: SandhiLadderProps): React.JSX.Element {
  const s = chart.sensitivity!
  const { display } = useApp()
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
  const [pins, setPins] = useState<number[]>([])
  const [focused, setFocused] = useState(false)
  // the engine's polar words, the sunrise the vāra turns at, and the other clocks the birth may have been read from
  const polar = useMemo(() => polarNote(chart.warnings), [chart.warnings])
  const varaBasis = useMemo(() => varaBasisOf(chart), [chart])
  const clocks = useMemo(() => otherClocks(chart.time), [chart.time])
  const data = useMemo(() => sandhiData({ s, jdUt: chart.time.jdUt, names, windowMin, expanded, axisCaption, polar, varaBasis, clocks }), [s, chart.time.jdUt, names, windowMin, expanded, axisCaption, polar, varaBasis, clocks])
  const rows = data.rows
  const flips = useMemo(() => allFlips(rows), [rows])
  const checks = useMemo(() => numChecks([tilingCheck(s, rows, windowMin), clockCheck(s), uncertaintyCheck(s, chart), slotCheck(s, slot3)], names.num), [s, rows, windowMin, chart, slot3, names])
  const failed = firstFailure(checks)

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
  useNeed(bodyEl, natural, onNeed)
  const scrollRef = useRef<HTMLDivElement>(null)
  const gutter = useGutter(scrollRef, !!box && box.w > 0 && box.h > 0)
  const geo = useMemo(() => (box && box.w > 0 && box.h > 0 ? sandhiGeometry(box.w - gutter, box.h, rows, data.bar !== null, withClocks) : null), [box, gutter, rows, data.bar, withClocks])
  const hostRef = useRef<HTMLDivElement>(null)
  const plotRef = useRef<HTMLDivElement>(null)
  const pointerFocus = useRef(false)
  const [scrollTop, setScrollTop] = useState(0)
  // an opener's focus request (⌘K, the intake's Expand): the pressed Window button, else the card's Expand
  useFocusRequest(tabId, () => focusFirst(hostRef.current, ['.sl-seg [aria-pressed="true"]', '.inst-col']))

  const setProbe = useCallback((ms: number) => setTrialOffset(tabId, Math.round(Math.max(-wMs, Math.min(wMs, ms)))), [tabId, wMs])
  const setWindow = (w: WindowMin): void => {
    setView(tabId, SANDHI_ID, { zoom: w })
    const m = w * MS_PER_MIN
    if (Math.abs(bus.trialOffsetMs) > m) setTrialOffset(tabId, Math.sign(bus.trialOffsetMs) * m)
  }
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
  const pin = (): void => setPins((ps) => (ps.includes(probe) ? ps : [...ps, probe].slice(-MAX_PINS)))
  const toggleAll = (): void => setView(tabId, SANDHI_ID, { mode: expanded ? undefined : 'all16' })
  const step = (d: -1 | 1): void => {
    const f = flipStep(flips, probe, d)
    if (f !== null) setProbe(f)
  }
  const escape = (): void => {
    if (bus.trialOffsetMs !== 0) setTrialOffset(tabId, 0)
    else if (selected !== null) {
      setView(tabId, SANDHI_ID, { segment: undefined })
      select(null)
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
    if (!layer || !geo || failed || tokenMs('shift', el) <= 0) return
    const wu = Math.max(from, windowMin) as WindowMin
    const st = { probeMs: probe, pins, selected, linked, focus: focused }
    const ud = sandhiData({ s, jdUt: chart.time.jdUt, names, windowMin: wu, expanded, axisCaption, polar, varaBasis, clocks })
    const union = sandhiState(sandhiBase(ud, geo, kitMeasure), ud, geo, st, kitMeasure).scene
    const now = sandhiState(sandhiBase(data, geo, kitMeasure), data, geo, st, kitMeasure).scene
    const hideTexts = now.text.filter((t) => t.box.x1 > geo.x0).map((t) => t.id)
    const frame = (p: number): MotionFrame => ({ marks: windowShiftMarks(union, geo, wu, from, windowMin, p), replaces: ['static', 'dynamic'], hideTexts })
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
      commit: () => layer.settle(() => undefined),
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
    if (e.currentTarget.querySelector('.inst-card.inst-collapsed')) return
    const shift: InstrumentKey[] = [
      { keys: ['ArrowLeft'], run: () => setProbe(probe - 10_000) },
      { keys: ['ArrowRight'], run: () => setProbe(probe + 10_000) },
    ]
    const plain: InstrumentKey[] = [
      { keys: ['ArrowLeft'], run: () => setProbe(probe - MS_PER_MIN) },
      { keys: ['ArrowRight'], run: () => setProbe(probe + MS_PER_MIN) },
      { keys: ['['], run: () => step(-1) },
      { keys: [']'], run: () => step(1) },
      { keys: ['Home'], run: () => setProbe(0) },
      { keys: ['p', 'P'], run: pin },
      { keys: ['+', '='], run: () => setWindow(stepWindow(windowMin, 1)) },
      { keys: ['-', '−'], run: () => setWindow(stepWindow(windowMin, -1)) },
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
  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (!geo || e.button !== 0 || !(e.target instanceof SVGElement)) return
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
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    if (drag.current !== e.pointerId || !geo) return
    const pt = pointAt(e)
    if (pt) setProbe(secondAt(pt.x))
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>): void => {
    if (drag.current !== e.pointerId) return
    drag.current = null
    e.currentTarget.releasePointerCapture(e.pointerId)
  }
  // after a pointer grab the probe is re-rendered under the pointer: focus stays on it, never scrolled into view
  useEffect(() => {
    if (!pointerFocus.current) return
    const hit = plotRef.current?.querySelector<SVGElement>('[data-hit="probe"]')
    if (hit && document.activeElement !== hit && plotRef.current?.contains(document.activeElement)) hit.focus({ preventScroll: true })
  })

  // keyboard focus keeps the focused row whole in a scrolling body (above the footer), resting at a snap point (or the
  // end of the scroll); pointer focus never scrolls
  const keepInView = (range: [number, number]): void => {
    const sc = scrollRef.current
    if (!sc || !geo?.scrolls || pointerFocus.current) return
    const top = sc.scrollTop
    const view = sc.clientHeight
    const end = sc.scrollHeight - view
    const stops = [...geo.snaps.filter((y) => y < end), end]
    if (range[0] < top) sc.scrollTop = Math.max(0, ...stops.filter((y) => y <= range[0]))
    else if (range[1] > top + view) sc.scrollTop = Math.min(end, ...stops.filter((y) => y >= range[1] - view))
  }

  // the probe's ARIA (one Tab stop in the drawing: the slider); under keyboard focus the probe is its own focus mark
  // (IN-sandhi §4), and the target's ring shows only as a cap over the head (the mask below)
  const maskId = `sl-pm${useId().replace(/[^A-Za-z0-9_-]/g, '')}`
  const valueText = probeText(s, rows, probe, names.clock, names.num)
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
          // whole: the probe's head and target (from 5 px above the axis row, its snap point) to the first row's foot
          onFocus: (e) => {
            setFocused(e.currentTarget.matches(':focus-visible'))
            if (geo) keepInView([geo.axisY - 5, geo.rows.length ? geo.rows[0]!.y + geo.rows[0]!.h : geo.tickY1])
          },
          onBlur: () => setFocused(false),
        }
      : {}
  const overlay = (scene: Scene): ReactNode => (geo ? <ProbeRingMask id={maskId} scene={scene} axisY={geo.axisY} /> : null)

  // words: the note, the chip, the spoken list (Copy as text copies it)
  const birthClock = s.birthWallMs !== null ? wallClockText(s.birthWallMs, { ...names.clock, seconds: s.birthWallMs % MS_PER_MIN !== 0 }) : null
  const rungs = captionRungs(s, birthClock, zone, numerals)
  const trial = bus.trialOffsetMs !== 0 ? trialRungs(bus.trialOffsetMs, names.num) : null
  const chip = dashaChip(chart.dashas.vimshottari?.seedSensitivity, s, names.clock)
  const spoken = useMemo(() => {
    const out = [`Sandhi Ladder: ${rungs[0]!}`]
    if (trial) out.push(trial[0]!)
    out.push(`Probe: ${valueText}`)
    if (data.keyLine) out.push(data.keyLine)
    for (const r of rows) out.push(rowSpoken(r, s, windowMin, names.clock))
    if (data.bracket) out.push(bracketText(data.bracket, names.num))
    const other = otherClocksSpoken(clocks, names.num)
    if (other) out.push(other)
    if (chip) out.push(chip.title)
    pins.forEach((ms, i) => out.push(`${names.num(`Pin P${i + 1} ${offsetSec(ms)}`)}: ${probeText(s, rows, ms, names.clock, names.num)}`))
    out.push(checksText(checks))
    return out
  }, [rungs, trial, valueText, data, rows, s, windowMin, names, chip, pins, checks, clocks])

  // the chip's full form while the note keeps room for its shortest form beside it, else the chip's short form (R15)
  const noteRungs = trial ?? rungs
  const chipFull = useChipFull(hostRef, chip?.rungs ?? null, noteRungs[noteRungs.length - 1]!)

  const rule = {
    what: 'Values hold on [start, end) · a clock time names the second a change falls in, an offset truncates toward t₀',
    whatShort: 'Values hold on [start, end)',
    source: 'astro-core section 1.4',
    tags: [
      { text: uRuleTag(s, numerals), kind: 'variant' as const },
      { text: ayanamsaName(chart.settings.core.ayanamsa.mode), kind: 'variant' as const },
      { text: varaBasis, kind: 'variant' as const },
    ],
    checks,
  }
  const controls = (
    <span className="sl-ctl">
      {chip && (
        <span className="sl-chip" title={chip.title}>
          {chipFull ? chip.rungs[0] : chip.rungs[chip.rungs.length - 1]}
        </span>
      )}
      <span className="sl-seg" role="group" aria-label="Window">
        {WINDOW_PRESETS_MIN.map((w) => (
          <button key={w} type="button" className="sl-segb" aria-pressed={w === windowMin} onClick={() => setWindow(w)} title={`Window ${windowWords(w, numerals)}`}>
            {windowWords(w, numerals)}
          </button>
        ))}
      </span>
      <button type="button" className="inst-btn sl-fl" aria-label="Previous flip" title="Previous flip ([)" aria-disabled={flipStep(flips, probe, -1) === null} onClick={() => step(-1)}>
        [
      </button>
      <button type="button" className="inst-btn sl-fl" aria-label="Next flip" title="Next flip (])" aria-disabled={flipStep(flips, probe, 1) === null} onClick={() => step(1)}>
        ]
      </button>
      {s.lagnaComputed && (
        <button type="button" className="sl-segb sl-all" aria-pressed={expanded} onClick={toggleAll} title={`All ${names.num('16')} Lagnas (E)`}>
          All {names.num('16')}
        </button>
      )}
      <button type="button" className="inst-btn" aria-label="Close Sandhi Ladder" title="Close (Esc)" onClick={() => closeSandhi(tabId)}>
        <Icon name="x" size={12} />
      </button>
    </span>
  )

  const viewportH = geo ? (geo.scrolls ? (box?.h ?? 0) - FOOTER_H : geo.h) : 0

  return (
    <div ref={hostRef} className="sl-host" style={{ '--sl-body-min': `${bodyMinH(data.bar !== null)}px` } as CSSProperties} onKeyDown={onCardKey}>
      <InstrumentCard
        id={SANDHI_ID}
        surface="overview"
        title="Sandhi Ladder"
        deva="सन्धि"
        note={<FitNote rungs={noteRungs} cls={trial ? 'sl-trial' : undefined} />}
        controls={controls}
        spoken={spoken}
        rule={rule}
        minW={KEY_MIN_W}
        className="sl-card"
      >
        {failed ? (
          <Withheld check={failed} companionWhere="above (the three charts)" />
        ) : (
          <div ref={bodyRef} className="sl-body">
            <div ref={scrollRef} className={`sl-scroll${geo?.scrolls ? ' scrolls' : ''}`} style={{ height: viewportH || undefined }} onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}>
              {geo && (
                <div ref={plotRef} className="sl-plot" style={{ height: geo.h }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
                  {geo.scrolls && geo.snaps.map((y) => <div key={y} className="sl-snap" style={{ top: y }} aria-hidden="true" />)}
                  {data.bar && <BarOverlay geo={geo} cells={data.bar} uText={data.uText} within={uWithin(s, numerals)} num={names.num} onPick={(v) => pickVarga(v)} keep={keepInView} />}
                  <RowsOverlay geo={geo} rows={rows} spokenOf={(r) => rowSpoken(r, s, windowMin, names.clock)} selected={selected} probe={probe} onSelect={selectRow} onProbe={setProbe} onHover={(r) => hoverRow(r)} keep={keepInView} />
                  <MeasuredMount id={SANDHI_ID} label={`Sandhi Ladder, ${windowWords(windowMin, numerals)} around the recorded time`} width={geo.w} height={geo.h} layout={layout} state={state} hitProps={hitProps} overlay={overlay} onKeyDown={onProbeKey} motion={motion} />
                </div>
              )}
            </div>
            {geo?.scrolls && box && <Fold geo={geo} scrollTop={scrollTop} viewH={viewportH} bodyH={box.h} num={names.num} nameOf={(id) => rows.find((r) => r.id === id)?.name ?? id} />}
          </div>
        )}
      </InstrumentCard>
    </div>
  )

  function pickVarga(v: VargaKey): void {
    if (!expanded && !rows.some((r) => r.varga === v)) setView(tabId, SANDHI_ID, { mode: 'all16' })
    selectRow(`lagna-${v}`)
  }
  function hoverRow(r: SandhiRow | null): void {
    const chartId = r?.varga ? slotIds[r.varga] : undefined
    const v = r ? valueAt(r, probe) : null
    setHover(chartId && v !== null ? { kind: 'sign', s: v + 1, chartId } : null)
  }
}

/**
 * The probe target's ring, masked to a cap over the probe's head (IN-sandhi §4): the band above the axis row, the
 * target's ring's width, less every text grown by the knock-out. The rest of the ring, which ran through the lane
 * labels either side, is not drawn; the probe itself is the focus mark there.
 */
function ProbeRingMask({ id, scene, axisY }: { id: string; scene: Scene; axisY: number }): React.JSX.Element | null {
  const hit = scene.hit.find((h) => h.key === 'probe')
  if (!hit) return null
  const cap: Box = { x0: hit.box.x0 - 2, y0: hit.box.y0 - 2, x1: hit.box.x1 + 2, y1: axisY }
  const cut = scene.text.map((t) => grow(t.box, KNOCK)).filter((b) => b.x0 < cap.x1 && cap.x0 < b.x1 && b.y0 < cap.y1 && cap.y0 < b.y1)
  return (
    <defs>
      <mask id={id} maskUnits="userSpaceOnUse" x={cap.x0} y={cap.y0} width={cap.x1 - cap.x0} height={cap.y1 - cap.y0}>
        <rect x={cap.x0} y={cap.y0} width={cap.x1 - cap.x0} height={cap.y1 - cap.y0} fill="white" />
        {cut.map((b, i) => (
          <rect key={i} x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} fill="black" />
        ))}
      </mask>
    </defs>
  )
}

/**
 * Whether the Daśā chip shows its full form (IN-sandhi §5): while the header's note, beside it, keeps room for the
 * note's shortest form. The note's width with the full chip is read, or worked out from the short chip's, so either
 * form gives the same answer and the choice never flips back.
 */
function useChipFull(hostRef: React.RefObject<HTMLDivElement | null>, chipRungs: readonly string[] | null, noteShortest: string): boolean {
  const [full, setFull] = useState(true)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    const ro = new ResizeObserver(() => setTick((n) => n + 1))
    ro.observe(host)
    return () => ro.disconnect()
  }, [hostRef])
  useLayoutEffect(() => {
    const note = hostRef.current?.querySelector<HTMLElement>('.inst-h > .inst-note')
    if (!note || !chipRungs || chipRungs.length < 2) return
    const size = parseFloat(getComputedStyle(note).fontSize) || 12
    const least = kitMeasure(noteShortest, size, 400)
    const delta = kitMeasure(chipRungs[0]!, CHIP_PX, 400) - kitMeasure(chipRungs[chipRungs.length - 1]!, CHIP_PX, 400)
    setFull((note.clientWidth - (full ? 0 : delta)) >= least)
  }, [hostRef, chipRungs, noteShortest, full, tick])
  return full
}

/** The chip's type size (overview.css `.sl-chip`). */
const CHIP_PX = 11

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

const GROUP_WORD: Readonly<Record<string, string>> = { lagna: 'Lagna', moon: 'Moon', day: 'Day', dasha: 'Daśā' }
const groupWord = (g: string): string => GROUP_WORD[g] ?? g

/**
 * The footer of a scrolling body (IN-sandhi §6): pinned under the last row (or the axis row) the view shows whole, its
 * backing down to the body's foot, so a row the view would cut is hidden; the cue names the rows under it by group, its
 * title by name, and says nothing at the end of the scroll. Its width stops 1 px past the plot's end, over the lanes'
 * edge strokes centred on it: the scrollbar stands.
 */
function Fold(p: { geo: SandhiGeometry; scrollTop: number; viewH: number; bodyH: number; num: (s: string) => string; nameOf: (id: string) => string }): React.JSX.Element {
  const { cut, below } = foldOf(p.geo, p.scrollTop, p.viewH)
  const top = cut - p.scrollTop
  const cue = below.length ? `↓ ${p.num(String(below.length))} more ${below.length === 1 ? 'row' : 'rows'}: ${[...new Set(below.map((b) => groupWord(b.group)))].join(', ')}` : ''
  return (
    <div className="sl-fold" aria-hidden={cue ? undefined : true} title={cue ? below.map((b) => p.nameOf(b.id)).join(', ') : undefined} style={{ top, height: p.bodyH - top, width: p.geo.x1 + 1 }}>
      {cue}
    </div>
  )
}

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
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'Home' ? -cur : e.key === 'End' ? p.cells.length - 1 - cur : 0
    if (!d) return
    e.preventDefault()
    e.stopPropagation()
    const j = Math.max(0, Math.min(p.cells.length - 1, cur + d))
    setCur(j)
    refs.current[j]?.focus()
  }
  return (
    <div role="group" aria-label={`Varga Lagnas, ${p.uText}`} className="sl-bar" onKeyDown={onKey}>
      {p.cells.map((c, i) => {
        const b = boxes[i]!
        const words = c.count === null ? p.num('more than 16 flips') : c.count === 0 ? 'holds' : `${p.num(String(c.count))} ${c.count === 1 ? 'flip' : 'flips'}${c.status === 'belowResolution' ? p.num(', one lasts under 2U') : ''}`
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
            aria-label={`${c.varga} ${VARGA_IAST[c.varga as VargaKey].iast} Lagna: ${words} within ${p.within}`}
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
function RowsOverlay(p: {
  geo: SandhiGeometry
  rows: readonly SandhiRow[]
  spokenOf: (r: SandhiRow) => string
  selected: string | null
  probe: number
  onSelect: (id: string | null) => void
  onProbe: (ms: number) => void
  onHover: (r: SandhiRow | null) => void
  keep: (r: [number, number]) => void
}): React.JSX.Element {
  const id = useId()
  const [cur, setCur] = useState(0)
  const refs = useRef<(HTMLDivElement | null)[]>([])
  const onKey = (e: KeyboardEvent<HTMLDivElement>, i: number): void => {
    const r = p.rows[i]!
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      const j = e.key === 'ArrowDown' ? Math.min(p.rows.length - 1, i + 1) : e.key === 'ArrowUp' ? Math.max(0, i - 1) : e.key === 'Home' ? 0 : p.rows.length - 1
      e.preventDefault()
      e.stopPropagation()
      setCur(j)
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
            id={`${id}-${r.id}`}
            ref={(el) => {
              refs.current[i] = el
            }}
            role="option"
            aria-selected={p.selected === r.id}
            aria-label={p.spokenOf(r)}
            data-key={r.id}
            data-row={r.id}
            className={`sl-row${p.selected === r.id ? ' sel' : ''}`}
            tabIndex={rovingTabIndex(i, cur)}
            style={{ top: optionTop(b), height: OPTION_H }}
            onFocus={() => {
              setCur(i)
              p.keep([b.y, b.y + b.h])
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
  const rows = useMemo(() => {
    const picks = [vim, yog, ash].filter((r) => r !== null)
    return dayRows(u, {
      sign: (v) => signName(v, mode),
      nakshatra: (v) => nakshatraName(v, display),
      seedLord: (sys, lord) => (sys === 'yogini' ? yoginiLabel(lord as YoginiName, mode) : pointName(lord as PlanetId, mode)),
      num: (s) => toNumerals(s, fmt.numerals),
      pickedAt: (c) => {
        const row = picks.find((r) => r.id === candidateId(c))
        return row ? clock.instant(row.at) : null
      },
    })
  }, [u, mode, display, fmt.numerals, clock, vim, yog, ash])
  const ticks = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ jd: u.window.start + ((u.window.end - u.window.start) * i) / 8, label: clock.tick(i) })), [u.window, clock])
  const [bodyRef, box, bodyEl] = useBox()
  const natural = naturalH(rows, false)
  useNeed(bodyEl, natural, onNeed)
  const scrollRef = useRef<HTMLDivElement>(null)
  const gutter = useGutter(scrollRef, !!box && box.w > 0 && box.h > 0)
  const geo = useMemo(() => (box && box.w > 0 && box.h > 0 ? sandhiGeometry(box.w - gutter, box.h, rows, false) : null), [box, gutter, rows])
  const layout = useCallback(
    () => (geo ? dayScene({ window: u.window, rows, ticks, axisCaption: toNumerals(axisCaption, fmt.numerals), clockOf: (jd) => clock.at(jd, true), variesTitle: LAGNA_VARIES_TITLE }, geo, kitMeasure) : emptyScene()),
    [geo, u.window, rows, ticks, axisCaption, clock, fmt.numerals],
  )
  const [scrollTop, setScrollTop] = useState(0)
  const [cur, setCur] = useState(0)
  const hostRef = useRef<HTMLDivElement>(null)
  const svgHost = useRef<HTMLDivElement>(null)
  // an opener's focus request: the first row, else the card's Expand
  useFocusRequest(tabId, () => focusFirst(hostRef.current, ['[data-hit^="row-"]', '.inst-col']))
  const noon = useMemo(() => noonScan(chart, undefined, display.labels.script === 'hi' ? 'hi' : 'en', mode), [chart, display.labels.script, mode])
  const hitProps = (h: HitTarget): React.SVGProps<SVGRectElement> => {
    const i = rows.findIndex((r) => `row-${r.id}` === h.key)
    return { tabIndex: rovingTabIndex(i, cur), 'data-key': h.key, onFocus: () => setCur(i) } as React.SVGProps<SVGRectElement>
  }
  const onKey = (e: KeyboardEvent<SVGSVGElement>): void => {
    const j = e.key === 'ArrowDown' ? cur + 1 : e.key === 'ArrowUp' ? cur - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : null
    if (j === null || e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault()
    e.stopPropagation()
    const k = Math.max(0, Math.min(rows.length - 1, j))
    setCur(k)
    requestAnimationFrame(() => svgHost.current?.querySelector<SVGElement>(`[data-hit="row-${rows[k]!.id}"]`)?.focus())
  }
  const spoken = useMemo(() => ['Sandhi Ladder: the facts over the civil day of birth (the birth time is unknown)', ...rows.map((r) => dayRowSpoken(r, (jd) => clock.at(jd, true)))], [rows, clock])
  const viewportH = geo ? (geo.scrolls ? (box?.h ?? 0) - FOOTER_H : geo.h) : 0
  const body: ReactNode = geo && (
    <div ref={svgHost} className="sl-plot" style={{ height: geo.h }}>
      <MeasuredMount id={SANDHI_ID} label="Sandhi Ladder over the day of birth" width={geo.w} height={geo.h} layout={layout} hitProps={hitProps} onKeyDown={onKey} noon={noon} />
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
        surface="overview"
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
        rule={{ what: 'Values hold on [start, end) over the civil day of birth', whatShort: 'Values hold on [start, end)', source: "the engine's day ranges for an unknown birth time", checks: [] }}
        minW={KEY_MIN_W}
        className="sl-card"
      >
        <div ref={bodyRef} className="sl-body">
          <div ref={scrollRef} className={`sl-scroll${geo?.scrolls ? ' scrolls' : ''}`} style={{ height: viewportH || undefined }} onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}>
            {body}
          </div>
          {geo?.scrolls && box && <Fold geo={geo} scrollTop={scrollTop} viewH={viewportH} bodyH={box.h} num={(x) => toNumerals(x, fmt.numerals)} nameOf={(id) => rows.find((r) => r.id === id)?.name ?? id} />}
        </div>
      </InstrumentCard>
    </div>
  )
}
