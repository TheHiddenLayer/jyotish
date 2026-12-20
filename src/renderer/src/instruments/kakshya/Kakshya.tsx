/**
 * The Kakṣyā Field card (INSTRUMENTS T1-05; INSTRUMENTS-PORT §6.2; docs/spec/redesign/IN-kakshya.md): the kit's card
 * and measured mount around the pure layout (./layout.ts), with the modes (Graha ⇄ Field, in place by MORPH or as the
 * opened card), the Śodhana counts, the keys, the hover and selection shared with the host's tables, the per-tab state
 * (R-Q) and fail-closed checks. It computes nothing about the sky (D24): every value is the engine's `ashtakavarga`.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type SVGProps } from 'react'
import type { ChartResult, NextKakshyaBindu, Place, SevenPlanetId, TransitSeries } from '@shared/types'
import { loadApi } from '../../bridge'
import { angleFmt } from '../../components/planetFacts'
import { Segmented, SrText, Txt } from '../../components/ui'
import { displayZone, msToJd } from '../../model/time'
import { useApp, useNow } from '../../state'
import { setView, useInstrumentView, useTabBus, type InstrumentView } from '../kit/bus'
import { ENGINE_CACHE, registerPrefetch, useEngineRequests, type EngineRequest, type PrefetchContext } from '../kit/cache'
import { firstFailure, type CheckResult } from '../kit/checks'
import { circleValueAt } from '../kit/frames'
import { noonScan } from '../kit/format'
import { handleInstrumentKey, type InstrumentKey } from '../kit/keys'
import { leftOutAt, leftOutRungs } from '../kit/leftOut'
import { kitMeasure, useKitFonts } from '../kit/measure'
import { layerTween, lerp, tokenMs, tween, type MotionFrame, type MotionLayer, type Tween } from '../kit/motion'
import type { RuleTag } from '../kit/rule'
import type { HitTarget, Scene } from '../kit/scene'
import { covers } from '../kit/series'
import { InstrumentCard } from '../ui/InstrumentCard'
import { MeasuredMount } from '../ui/MeasuredMount'
import { Withheld } from '../ui/Withheld'
import { RINGS, SLOT } from './geometry'
import { FIT_PROBE_H, HUB_F, fitHeight, focusFade, kxBase, kxGeomMemo, kxState, visibleBands, type KxGeom, type KxInput, type KxSky, type KxState } from './layout'
import { GLOSS_LEFT, KX_DEVA, RULE_SAID, STAMP_STEPS, capFirst, frameWords, glossLine, kxData, kxInput, modeTitle, nextRow, ruleTags, ruleWhat, shodCountWords, shodRuleTags, shodSr, shodTitle, skyWords, spokenLines, stampAt, stampTitle, stampWords, stepShod, stepStamp, stepWords, theWords, traceSummary, type ShodStep } from './model'
import { bucketWindow, minuteJd, nextInstant, nextRequest, pinsAt, seriesRequest, transitChartRequest, transitPlace, type ApiRef } from './requests'

/** The registry key and the bus key. */
export const KAKSHYA_ID = 'kakshya'

/**
 * The focus graha the tab last drew, kept per tab (R-Q) as the head of the view's `reference` (`<focus>` or
 * `<focus>><ring>`, IN-kakshya §1), or null where it names none of the seven: the host seeds its prastāra graha from it
 * when the view mounts again (Strength's segment switch unmounts it), and the prefetch asks AV1 for it.
 */
export function tabFocus(v: InstrumentView | undefined): SevenPlanetId | null {
  const g = (v?.reference ?? '').split('>')[0] ?? ''
  return RINGS.includes(g as SevenPlanetId) ? (g as SevenPlanetId) : null
}
/** The card's chrome (title row, rule line, padding: the card less its body) before the card is measured (IN-kakshya §1). */
const CHROME_H = 76
/**
 * The card's least width (`data-min-w`, IN-kakshya §1): at 1280 beside the grid's 516 px panel, 8 px apart, in a view
 * that a classic 11 px scroll bar narrows (940 − 11 − 8 − 516); with overlay scroll bars it is 416.
 */
export const KX_MIN_W = 405

/**
 * The rule line's short statement (IN-kakshya §7, §8; the statement and its heard form are model `ruleWhat`, `RULE_SAID`);
 * its source is the engine's (AV4 `kakshyaSource`). The kit's ladder alone fits the line (SCOPE C72).
 */
const RULE_SHORT = 'Kakṣyā 8 × 3°45′ · stroke = a point'
/**
 * The source where the engine gives none (the preview's mock; IN-kakshya §12), in Latin letters (§8: the rule's title
 * and spoken words cannot tag an IAST run). The engine's citation is passed as printed: a citation stays in Latin digits
 * under Devanagari numerals, since it names an edition's verse and is copied and searched as printed (SCOPE C23).
 */
const SOURCE_NONE = 'the order’s source was not given'
/** The rule line groups Śodhana's three rules as one tag under this width (T1-05 Rule line). */
const RULES_WIDE = 656
/**
 * The title row's full form from this body width (1440, the opened card): under it (the 1280 card) the Devanagari gloss
 * gives way, listed in the card's note and the spoken list (SCOPE C57, C21), and the steppers and the row close up
 * (`kx-tight`: 4 px gaps, the controls' padding cut to a 7 px inset), so the second stepper fits (§16).
 */
const TITLE_W = 470

/**
 * The kit's prefetch for a chart's tab (R-R; registered at module load), with every key the view asks at rest
 * (IN-kakshya §14), so with the prefetcher on nothing is pending: GO4's bucket at the tab's instant (its key holds a
 * scrub) and the chart at that instant's minute (the pins'), each at the place the Transits view reads (the tab's
 * picked place, else the home place, `transitPlace`), and AV1 for the graha the field draws first, the tab's focus
 * graha (`tabFocus`: the one the tab last drew, else the Sun, the host's default), at that minute and observed from that
 * place where the birth time is known. Exported so the unit test holds its keys to the view's.
 */
export function prefetchAsks(api: ApiRef, { tabId, chart, bus, home }: PrefetchContext): EngineRequest[] {
  const t = minuteJd(bus.instant === 'now' ? msToJd(Date.now()) : bus.instant)
  const w = bucketWindow(t)
  const place = transitPlace(chart, bus.place ?? home)
  const pins = [...(w ? [seriesRequest(api, tabId, chart, w, place)] : []), transitChartRequest(api, tabId, chart, t, place)]
  const g = tabFocus(bus.views[KAKSHYA_ID]) ?? 'Su'
  return chart.input.timeKnown === false ? pins : [...pins, nextRequest(api, tabId, chart, g, nextInstant(tabId, chart, g, place, t), place)]
}
const lazyApi: ApiRef = () => loadApi().then((h) => h.api)
registerPrefetch(KAKSHYA_ID, (c) => prefetchAsks(lazyApi, c))
/**
 * AV1 is asked for a graha a hover or a preview draws once it has stood this long (IN-kakshya §14), so a pass over the
 * grid's row heads sends no search per row; the focus graha's at once, and one already answered at once.
 */
const ASK_MS = 300
/** A hover or a link: a sign, a ring, a cell or a slot. */
export interface KxLink {
  g?: SevenPlanetId
  s?: number
  k?: number
}

export interface KakshyaProps {
  chart: ChartResult
  /** The chart tab this view is in (R-Q: the mode, cursor and Śodhana step are kept per tab), or null before it is known. */
  tabId: string | null
  /** The graha whose ring Graha mode draws: the prastāra's graha. */
  focus: SevenPlanetId
  /** The tab's selected graha, if one of the seven. */
  selected: SevenPlanetId | null
  /** Select a graha; never clears the selection (the host's select-only `selectGraha`; IN-kakshya §8). */
  onSelect: (g: SevenPlanetId) => void
  /** A hover in the tables (the companion), marked in the field. */
  link: KxLink | null
  /** The field's own hover, marked in the tables. */
  onHover: (h: KxLink | null) => void
  /** The Śodhana step, shared with the grid's Śodhana (the host keeps it, per tab: R-Q), and its change. */
  step: ShodStep
  onStep: (s: ShodStep) => void
}

/** What has landed of a request (R-R: a series paints only once every request it reads is done). */
const landed = <T,>(r: EngineRequest<T> | null): T | null => {
  const e = r ? ENGINE_CACHE.entry<T>(r.key) : undefined
  return e?.status === 'done' ? e.value : null
}

/**
 * The sky at the view instant (IN-kakshya §14), read at its UTC minute t and at the Transits view's place (the tab's
 * picked place, else the home place), as the gocara table reads it: GO4's bucket (or a neighbour's already landed that
 * covers t, so a scrub stays drawn) and the chart at t, then AV1 for the drawn graha observed from the same place (the
 * instant of an answer already landed that holds t), asked once `ask` (the graha has stood, `ASK_MS`) or where that
 * answer has landed already.
 */
function useSky(api: ApiRef, tabId: string, chart: ChartResult, inp: KxInput, g: SevenPlanetId, ask: boolean, t: number, picked: Place | null): { sky: KxSky; pins: EngineRequest[]; next: EngineRequest | null } {
  const { display } = useApp()
  const home = display.home.place
  const place = useMemo(() => transitPlace(chart, picked ?? home), [chart, picked, home])
  const series = useMemo(() => {
    const own = bucketWindow(t)
    if (!own) return null
    const mine = seriesRequest(api, tabId, chart, own, place)
    if (ENGINE_CACHE.entry(mine.key)?.status === 'done') return mine
    for (const off of [-1, 1]) {
      const w = bucketWindow(t, off)
      const r = w && seriesRequest(api, tabId, chart, w, place)
      if (w && r && covers(w, { start: t, end: t }) && ENGINE_CACHE.entry(r.key)?.status === 'done') return r
    }
    return mine
  }, [api, tabId, chart, place, t])
  const tchart = useMemo(() => transitChartRequest(api, tabId, chart, t, place), [api, tabId, chart, place, t])
  const next = useMemo(() => {
    if (!inp.timeKnown) return null
    const r = nextRequest(api, tabId, chart, g, nextInstant(tabId, chart, g, place, t), place)
    return ask || ENGINE_CACHE.entry(r.key)?.status === 'done' ? r : null
  }, [api, tabId, chart, inp.timeKnown, g, ask, t, place])
  const pins = useMemo<EngineRequest[]>(() => (series ? [series, tchart] : [tchart]), [series, tchart])
  const jointPins = useEngineRequests(pins)
  const jointNext = useEngineRequests(useMemo<EngineRequest[]>(() => (next ? [next] : []), [next]))
  const ts = landed<TransitSeries>(series)
  const tc = landed<ChartResult>(tchart)
  const nx = landed<NextKakshyaBindu>(next)
  const sky = useMemo<KxSky>(() => {
    const zone = displayZone(chart.input, chart.time, display)
    const pins = ts && tc ? pinsAt(ts, tc, chart.ashtakavarga, t, inp.open) : null
    const status: KxSky['status'] = pins ? 'done' : jointPins.status === 'failed' || (ts && tc) ? 'failed' : 'pending'
    const next = nextRow({ timeKnown: inp.timeKnown, nx, nxFailed: jointNext.status === 'failed', pins, pinsFailed: status === 'failed', g, t, zone, display })
    return { status, pins: pins ?? {}, next }
  }, [ts, tc, nx, jointPins.status, jointNext.status, chart, display, inp, g, t])
  // while the chart at a new instant computes (the app's minute clock, a scrub), the last whole sky of this chart and
  // graha stays drawn: its pins and slots of one instant (R-R: never a mix), the loupe's default with them (state from
  // the previous render, as the Strands card keeps its ledger)
  const [kept, setKept] = useState<{ chart: ChartResult; g: SevenPlanetId; sky: KxSky } | null>(null)
  if (sky.status === 'done' && sky !== kept?.sky) setKept({ chart, g, sky })
  const shown = sky.status === 'pending' && kept?.chart === chart && kept.g === g ? kept.sky : sky
  return { sky: shown, pins, next }
}

export function Kakshya(p: KakshyaProps): React.JSX.Element {
  const { chart, tabId, focus, selected } = p
  const { api, display, mode, announce } = useApp()
  const fonts = useKitFonts()
  const av = chart.ashtakavarga
  const variant = chart.settings.strength.ashtakavarga.bavVariant
  const data = useMemo(() => kxData(av, variant), [av, variant])
  const failed = firstFailure(data.checks)

  // -- the input: labels, frame, unknown-time state (R-K)
  const inp = useMemo<KxInput>(() => kxInput(chart, data, display, mode), [chart, data, display, mode])
  const n = inp.n
  // A geometry per box and fonts generation: the layout, the state and the pointer read the same one.
  const memo = useMemo(() => kxGeomMemo(inp, kitMeasure), [inp])
  const geomOf = (w: number, h: number): KxGeom => memo(w, h, fonts)

  // -- the per-tab state (the bus; a local record until the tab is known)
  const busView = useInstrumentView(tabId, KAKSHYA_ID)
  const [local, setLocal] = useState<InstrumentView>({})
  const view = tabId ? busView : local
  const put = (patch: InstrumentView): void => (tabId ? setView(tabId, KAKSHYA_ID, patch) : setLocal((v) => ({ ...v, ...patch })))
  const fieldMode = view.mode === 'field'
  const cursorSign = view.x ?? null

  // -- Field in place or opened, and the card's height (IN-kakshya §1): the body in place is the grid's first track,
  // opened the whole row, each less the kit card's padding and border (16 px a side; its 1 px line is a shadow, outside
  // the layout); the body is as tall as its field needs (`fitHeight`), the card that and its chrome (read from the card)
  const cardRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ track: number; row: number; chrome: number } | null>(null)
  useLayoutEffect(() => {
    const grid = cardRef.current?.closest<HTMLElement>('.av-cols')
    const card = cardRef.current?.querySelector<HTMLElement>('.inst-card')
    if (!grid || !card) return
    const read = (): void => {
      const gs = getComputedStyle(grid)
      const tracks = gs.gridTemplateColumns.split(' ').map(parseFloat)
      const cs = getComputedStyle(card)
      const sides = [cs.paddingLeft, cs.paddingRight, cs.borderLeftWidth, cs.borderRightWidth].reduce((a, v) => a + parseFloat(v), 0)
      const body = card.querySelector<HTMLElement>('.inst-b')
      const chrome = body && !body.hidden ? card.getBoundingClientRect().height - body.getBoundingClientRect().height : CHROME_H
      const row = tracks.reduce((a, t) => a + t, 0) + parseFloat(gs.columnGap) * (tracks.length - 1)
      const next = { track: (tracks[0] ?? Number.NaN) - sides, row: row - sides, chrome }
      if (Object.values(next).every(Number.isFinite)) setBox((b) => (b && b.track === next.track && b.row === next.row && Math.abs(b.chrome - next.chrome) < 0.01 ? b : next))
    }
    // read now too: the first paint already has the card's height
    read()
    const ro = new ResizeObserver(read)
    ro.observe(grid)
    ro.observe(card)
    return () => ro.disconnect()
  }, [])
  const fitH = (w: number): number => fitHeight(geomOf(w, FIT_PROBE_H))
  const inPlace = box === null ? null : geomOf(box.track, fitH(box.track))
  const holds = inPlace?.holds ?? true
  const opened = fieldMode && !holds
  const bodyW = box === null ? null : opened ? box.row : box.track
  // on whole pixels, so the Chart form under the card stands on them too (the chrome may read fractional)
  const cardStyle = bodyW === null || box === null ? undefined : ({ '--kx-h': `${Math.ceil(fitH(bodyW) + box.chrome)}px` } as CSSProperties)

  // -- local interaction state: hover, Field's cursor ring, Graha's preview graha
  const [hover, setHover] = useState<KxLink | null>(null)
  // the cell that holds the keyboard (`g:s`): its ring alone is broken around the ink near it (IN-kakshya §8)
  const [kbd, setKbd] = useState<string | null>(null)
  // Field's keyboard ring, kept per tab (R-Q) as the view's `reference`, `<focus>><ring>`: it holds while the focus graha
  // it was set under is the focus, and a new focus graha moves it to that graha's ring (IN-kakshya §1)
  const [refFocus, refRing] = (view.reference ?? '').split('>')
  const ringIdx = refFocus === focus && RINGS.includes(refRing as SevenPlanetId) ? RINGS.indexOf(refRing as SevenPlanetId) : RINGS.indexOf(focus)
  const setRingIdx = (i: number): void => {
    if (i !== ringIdx) put({ reference: `${focus}>${RINGS[i]}` })
  }
  // a new focus graha forgets the ring set under the last (here, or while the view was away), so a return to that graha
  // starts from its own ring, as the card's own ring did before it was kept per tab; the tab keeps the focus graha itself
  // (`<focus>` with no ring), so a remount (Strength's segment switch) draws it again (`tabFocus`, the host's seed)
  const staleRing = refFocus !== focus
  useEffect(() => {
    if (tabId && staleRing) setView(tabId, KAKSHYA_ID, { reference: focus })
  }, [tabId, staleRing, focus])
  // ↑/↓ in Graha preview another graha's ring; the preview goes when the focus changes (below), when the keyboard leaves
  // the field, on G and on Esc, so the field never draws a ring its companions have left (IN-kakshya §8). A table's row
  // hover previews over it.
  const [preview, setPreview] = useState<SevenPlanetId | null>(null)
  // a new focus graha ends Graha's preview and the Stamp (remembered during render, React's "storing information from
  // previous renders"), so the ring drawn never names a graha the selection has left (Field's ring follows the focus
  // by its `reference`, above)
  const [ringOf, setRingOf] = useState<SevenPlanetId>(focus)
  // the Stamp's step while it runs (Graha only; §16), or null; a new focus graha ends it
  const [stampI, setStampI] = useState<number | null>(null)
  if (ringOf !== focus) {
    setRingOf(focus)
    setPreview(null)
    setStampI(null)
    if (!tabId) setLocal((v) => ({ ...v, reference: undefined }))
  }
  const linkG = p.link?.g !== undefined && p.link.s === undefined ? p.link.g : null
  const drawn: SevenPlanetId = (!fieldMode && (linkG ?? preview)) || focus
  const hl = hover ?? p.link
  // -- the sky at the view instant (the time bar's; §14): the pins and the drawn graha's next point
  const bus = useTabBus(tabId)
  const now = useNow()
  // the view instant at its UTC minute, as the Transits view reads it (§14)
  const t = minuteJd(bus.instant === 'now' ? now : bus.instant)
  // AV1 for a graha a hover or a preview draws is asked once that graha has stood ASK_MS (§14), counted afresh each time
  // it is drawn (one that stood before and is passed over again waits again; green-up review 2); the focus graha's at once
  const [stood, setStood] = useState<SevenPlanetId | null>(null)
  useEffect(() => {
    if (drawn === focus) return
    const id = setTimeout(() => setStood(drawn), ASK_MS)
    return () => {
      clearTimeout(id)
      setStood(null)
    }
  }, [drawn, focus])
  const { sky } = useSky(api, tabId ?? 'none', chart, inp, drawn, drawn === focus || drawn === stood, t, bus.place)
  // the loupe's default sign is the transiting graha's; while the pins compute it is pending (null), and where they could
  // not be computed it is the Lagna's (Meṣa under an unknown birth time)
  const skySign = sky.status === 'done' ? (sky.pins[drawn]?.sign ?? null) : sky.status === 'pending' ? null : (inp.lagna?.sign ?? 0)
  const loupeSign = hover?.s ?? p.link?.s ?? cursorSign ?? skySign
  const keySign = cursorSign ?? loupeSign ?? inp.lagna?.sign ?? 0
  const ringCur = fieldMode ? (RINGS[ringIdx] ?? focus) : drawn
  // Field's readout names the hovered ring (the field's or a table's), else the keyboard's (IN-kakshya §4)
  const ringRead = hl?.g ?? ringCur
  // offered where the drawn field is at least HUB_F (the opened card is F = 600); below it the field draws rest
  const shodOffered = opened || (inPlace?.shod ?? true)
  const step: ShodStep = shodOffered ? p.step : 'rest'
  // the Stamp: where Śodhana is offered and the engine states that its offsets turned to each contributor's sign are its
  // prastāra (`bavOffsetsHold`, IR-AV §4.1, ruling C92; absent reads as false, fail closed)
  const stampOffered = shodOffered && av.bavOffsetsHold === true
  const stamp = stampOffered && !fieldMode && stampI !== null ? stampI : null
  const st = useMemo<KxState>(
    () => ({ p: fieldMode ? 1 : 0, focus: drawn, selected, sign: loupeSign, ring: fieldMode ? ringRead : null, step, hl, sky, stamp: stamp === null ? null : { i: stamp, q: 1 }, kbd }),
    [fieldMode, drawn, selected, loupeSign, ringRead, step, hl, sky, stamp, kbd],
  )

  const layout = useMemo(() => (box: { w: number; h: number }, gen: number) => kxBase(inp, memo(box.w, box.h, gen), kitMeasure), [inp, memo])
  const state = useMemo(() => (base: Scene) => kxState(base, inp, memo(base.w, base.h, fonts), st, kitMeasure), [inp, memo, fonts, st])

  // -- the MORPH (in place): every frame is the state at its progress; the last commits the mode. While it runs, the
  // mode it is heading to is the one the mode control shows and the next G or click turns from: a second G inside the
  // MORPH turns it back from the frame on screen (T1-05: `G` never does nothing; IN-kakshya §3)
  const motion = useRef<MotionLayer>(null)
  const tweenRef = useRef<Tween<number> | null>(null)
  // the focus cross-fade (below); a MORPH cancels it. `fadeAt`: the scene it fades from, the frames to the scene now
  // committed, and the progress on screen (a render during the fade retargets the frames, below)
  const fade = useRef<Tween<number> | null>(null)
  const fadeAt = useRef<{ a: Scene; frame: (q: number) => MotionFrame; q: number } | null>(null)
  const handoff = useRef(false)
  const [heading, setHeading] = useState<'graha' | 'field' | null>(null)
  const modeShown: 'graha' | 'field' = heading ?? (fieldMode ? 'field' : 'graha')
  const svgOf = (): SVGSVGElement | null => cardRef.current?.querySelector<SVGSVGElement>('svg.inst-svg') ?? null
  /** Turns the mode from the one shown; returns the mode it now heads to. */
  const toggle = (): 'graha' | 'field' => {
    setPreview(null)
    endStamp()
    const next = modeShown === 'field' ? 'graha' : 'field'
    fade.current?.cancel()
    const svg = svgOf()
    const layer = motion.current
    if (!holds || !svg || !layer) {
      put({ mode: next })
      return next
    }
    const target = next === 'field' ? 1 : 0
    if (tweenRef.current && !tweenRef.current.done) {
      tweenRef.current.retarget(target)
      setHeading(next)
      return next
    }
    const w = Number(svg.getAttribute('width'))
    const h = Number(svg.getAttribute('height'))
    const g = geomOf(w, h)
    const base = kxBase(inp, g, kitMeasure)
    // each frame is the state at its progress, marks and texts: a frame's texts (captions, readout, the loupe's lords)
    // are the mode its progress is nearer, so they change at p = 0.5 with the fan, and the last frame is the landing
    const at = (q: number): KxState => ({ ...st, p: q, ring: q >= 0.5 ? ringRead : null })
    const own = new Set(base.text.map((t) => t.id))
    const shown = kxState(base, inp, g, st, kitMeasure)
      .text.filter((t) => !own.has(t.id))
      .map((t) => t.id)
    setHeading(next)
    tweenRef.current = layerTween({
      verb: 'morph',
      from: fieldMode ? 1 : 0,
      to: target,
      interp: lerp,
      frame: (q) => {
        const sc = kxState(base, inp, g, at(q), kitMeasure)
        return { marks: sc.dynamic, texts: sc.text.filter((t) => !own.has(t.id)), replaces: ['dynamic'], hideTexts: shown }
      },
      commit: (q) => {
        setHeading(null)
        put({ mode: q >= 0.5 ? 'field' : 'graha' })
      },
      layer,
      el: svg,
    })
    return next
  }

  // -- a focus change in Graha (a new focus graha, a preview, a table's row hover): the ring's marks, and the texts that
  // change with them, cross-fade over --dur-fast (T1-05 Motion; IN-kakshya §3), the new scene committed at once and the
  // old marks fading out over it as the new fade in; one discrete change under reduced motion. A change that comes
  // during a fade hands the layer to the next fade (no settle between them, so no frame shows the new ring unfaded).
  // Any other change during a fade (the row head's hover leaving, a selection, AV1 or the pins landing) retargets it:
  // its frames go to the scene now committed, redrawn at the progress on screen before this commit paints, so every
  // frame's texts and marks are the committed scene's and its frame at p = 1 is that scene (green-up review 1 found the
  // fade drawing the scene of its start over a newer one, and the jump at its end).
  const lastGraha = useRef<KxState | null>(null)
  useLayoutEffect(() => {
    const was = lastGraha.current
    const morphing = tweenRef.current !== null && !tweenRef.current.done
    lastGraha.current = fieldMode || morphing ? null : st
    const svg = svgOf()
    const layer = motion.current
    if (!was || was === st || fieldMode || morphing || !svg || !layer || tokenMs('fast', svg) <= 0) return
    const running = fade.current !== null && !fade.current.done ? fadeAt.current : null
    // the same focus with no fade running (a scrub step, a hover): nothing to fade, so no scene is built here, and the
    // frame the mount records is the step's whole work (green-up review 2 found both scenes built and thrown away)
    if (was.focus === st.focus && !running) return
    const g = geomOf(Number(svg.getAttribute('width')), Number(svg.getAttribute('height')))
    const base = kxBase(inp, g, kitMeasure)
    const b = kxState(base, inp, g, st, kitMeasure)
    if (was.focus === st.focus && running) {
      const frame = focusFade(running.a, b)
      if (!frame) {
        fade.current?.cancel()
        return
      }
      fadeAt.current = { ...running, frame }
      layer.draw(frame(running.q))
      return
    }
    const a = kxState(base, inp, g, was, kitMeasure)
    const frame = focusFade(a, b)
    if (!frame) return
    if (running) {
      handoff.current = true
      fade.current?.cancel()
      handoff.current = false
    }
    fadeAt.current = { a, frame, q: 0 }
    layer.draw(frame(0))
    fade.current = tween({
      verb: 'fast',
      from: 0,
      to: 1,
      interp: lerp,
      draw: (q) => {
        const at = fadeAt.current
        if (!at) return
        at.q = q
        layer.draw(at.frame(q))
      },
      commit: () => layer.settle(() => undefined),
      onCancel: () => {
        if (!handoff.current) layer.settle(() => undefined)
      },
      onFrame: (ms) => layer.frame(ms),
      el: svg,
    })
  })
  useEffect(() => () => fade.current?.cancel(), [])

  // -- keys (one Tab stop; arrows rove the cells; G, D, ⇧D under D29; Esc closes the opened card). A key that moves the
  // cursor or changes the mode keeps the keyboard in the drawing: once the mode it asked for is committed (a MORPH commits
  // at its end), the cursor's cell takes the focus, since the cell that had it may be gone (Field's ring in Graha).
  // A cell that a render takes away while it holds the keyboard (in Graha a table's row hover, a preview or a new focus
  // graha redraws the ring's cells under other keys) gives the keyboard to the cursor's cell on the ring now drawn, so
  // it never falls to <body> (IN-kakshya §8). `focusedCell` is the cell that last took the focus and has not let it go
  // while still drawn; a keyboard that has left the field is never taken back.
  const wantFocus = useRef<'graha' | 'field' | null>(null)
  const focusedCell = useRef<Element | null>(null)
  const cursorKey = `${fieldMode ? ringCur : drawn}:${keySign}`
  useLayoutEffect(() => {
    const lost = focusedCell.current !== null && !focusedCell.current.isConnected
    const active = document.activeElement
    if (lost) focusedCell.current = null
    if (wantFocus.current === (fieldMode ? 'field' : 'graha')) wantFocus.current = null
    else if (!lost || (active !== null && active !== document.body)) return
    const el = cardRef.current?.querySelector<SVGElement>(`[data-key="${cursorKey}"]`)
    if (el && document.activeElement !== el) el.focus()
  })
  const here = (): 'graha' | 'field' => (fieldMode ? 'field' : 'graha')
  const moveSign = (by: number): void => {
    wantFocus.current = here()
    put({ x: (keySign + by + 12) % 12 })
  }
  // ↑/↓ go through the rings outer to inner (Field's rings, Graha's previews); at either end nothing moves, and the
  // announcement says why (IN-kakshya §8)
  const moveRing = (by: number): void => {
    wantFocus.current = here()
    const i = fieldMode ? ringIdx : RINGS.indexOf(drawn)
    const j = Math.max(0, Math.min(RINGS.length - 1, i + by))
    if (j === i) {
      announce(`${capFirst(theWords(RINGS[i] ?? focus))}’s ring is the ${by < 0 ? 'outermost' : 'innermost'}`)
      return
    }
    if (fieldMode) setRingIdx(j)
    else setPreview(RINGS[j] ?? null)
  }
  // a step of the numerals, said (the stepper's name carries it too; the field's own words, IN-kakshya §5); it ends the Stamp
  const stepTo = (s: ShodStep): void => {
    endStamp()
    p.onStep(s)
    const count = shodCountWords(s)
    const t = traceSummary(av, s, drawn)
    announce(`Numerals: ${stepWords(s, drawn)}${count ? `, ${count}` : ''}${t ? `. ${t.words}` : ''}`)
  }
  // -- the Stamp (§16): each step one DERIVE (appear, drop) or MORPH (rotate) of --dur-explain / --dur-morph, user-advanced;
  // a step asked while one runs lands that one first. Back steps and reduced motion are discrete.
  const stampTw = useRef<{ tw: Tween<number>; i: number } | null>(null)
  const endStamp = (): void => {
    stampTw.current?.tw.cancel()
    stampTw.current = null
    setStampI(null)
  }
  const stampTo = (i: number | null, forward: boolean): void => {
    const run = stampTw.current
    if (run && !run.tw.done) {
      run.tw.cancel()
      setStampI(run.i)
    }
    stampTw.current = null
    if (i === null) {
      setStampI(null)
      announce('Stamp ended: the ring is whole')
      return
    }
    if (step !== 'rest') p.onStep('rest')
    announce(stampWords(av, drawn, i, inp.natal, inp.moves, inp.movingSigns))
    const svg = svgOf()
    const layer = motion.current
    if (!forward || !svg || !layer || tokenMs('explain', svg) <= 0) {
      setStampI(i)
      return
    }
    const g = geomOf(Number(svg.getAttribute('width')), Number(svg.getAttribute('height')))
    const base = kxBase(inp, g, kitMeasure)
    const own = new Set(base.text.map((x) => x.id))
    const shown = kxState(base, inp, g, st, kitMeasure)
      .text.filter((x) => !own.has(x.id))
      .map((x) => x.id)
    const appear = stampAt(i).ph === 'appear'
    const tw = layerTween({
      verb: stampAt(i).ph === 'rotate' ? 'morph' : 'explain',
      from: 0,
      to: 1,
      interp: lerp,
      frame: (q) => {
        const sc = kxState(base, inp, g, { ...st, step: 'rest', stamp: { i, q } }, kitMeasure)
        // as it appears, the contributor's ring fades in (REVEAL within the step); the rest of the frame stands
        return {
          marks: sc.dynamic.map((m) => (appear && m.data?.pat !== undefined ? { ...m, opacity: q } : m)),
          texts: sc.text.filter((x) => !own.has(x.id)).map((x) => (appear && x.id.startsWith('pat-') ? { ...x, opacity: q } : x)),
          replaces: ['dynamic'],
          hideTexts: shown,
        }
      },
      commit: () => {
        stampTw.current = null
        setStampI(i)
      },
      layer,
      el: svg,
    })
    stampTw.current = { tw, i }
  }
  useEffect(() => () => stampTw.current?.tw.cancel(), [])
  // D steps the active stepper (the Stamp while it runs, else Śodhana), ⇧D back, Esc ends the Stamp: from the drawing,
  // and from the card's own controls, whose titles name these keys (§8, §16). From a control the keyboard stays on it.
  const stepKeys: InstrumentKey[] =
    stamp !== null
      ? [
          { keys: ['d'], run: () => stampTo(stepStamp(stamp, 1), true) },
          { keys: ['D'], run: () => stampTo(stepStamp(stamp, -1), false) },
          {
            keys: ['Escape'],
            gated: false,
            run: () => {
              if (svgOf()?.contains(document.activeElement)) wantFocus.current = here()
              endStamp()
              announce('Stamp ended: the ring is whole')
            },
          },
        ]
      : shodOffered
        ? [
            { keys: ['d'], run: () => stepTo(stepShod(step, 1)) },
            { keys: ['D'], run: () => stepTo(stepShod(step, -1)) },
          ]
        : []
  // G switches Graha | Field, from the drawing and from the mode switch (onHostKeyDown), each switch said
  const modeSaid = (to: 'graha' | 'field'): string => (to === 'graha' ? `Graha: ${theWords(focus)}’s ring` : holds ? 'Field: seven rings' : 'Field: seven rings, opened across the row')
  const bindings: InstrumentKey[] = [
    { keys: ['ArrowLeft'], run: () => moveSign(-1) },
    { keys: ['ArrowRight'], run: () => moveSign(1) },
    { keys: ['ArrowUp'], run: () => moveRing(-1) },
    { keys: ['ArrowDown'], run: () => moveRing(1) },
    {
      keys: ['Enter', ' '],
      gated: false,
      run: () => {
        setPreview(null)
        p.onSelect(fieldMode ? ringCur : drawn)
      },
    },
    {
      keys: ['g', 'G'],
      run: () => {
        const to = toggle()
        wantFocus.current = to
        announce(modeSaid(to))
      },
    },
    ...stepKeys,
    // Esc ends Graha's preview; in Field no preview is drawn, so Esc goes on to the opened card's close (onHostKeyDown)
    ...(preview !== null && !fieldMode
      ? [
          {
            keys: ['Escape'],
            gated: false,
            run: () => {
              wantFocus.current = here()
              setPreview(null)
            },
          },
        ]
      : []),
  ]
  // D29: with single-key shortcuts off the kit gates the plain keys, and the controls' titles and the spoken keys line
  // name none (§8)
  const single = display.ui.singleKeyShortcuts
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>): void => {
    handleInstrumentKey(e, bindings, single)
  }
  // From the card's controls (the mode switch and the steppers; the drawing handles its own keys and stops them): D, ⇧D
  // and the Stamp's Esc as in the drawing, and G from the mode switch. Esc closes the opened card from anywhere in it (the mode control, the stepper, the drawing), before the
  // shell's layer.close would clear the selection with the card still open; from the drawing the keyboard stays in it.
  // The Stamp runs in Graha only, so its Esc and the opened card's never meet.
  const onHostKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const close: InstrumentKey[] = opened
      ? [
          {
            keys: ['Escape'],
            gated: false,
            run: () => {
              if (svgOf()?.contains(e.target as Node)) wantFocus.current = 'graha'
              put({ mode: 'graha' })
              announce(`Graha: ${theWords(focus)}’s ring, the opened rings closed`)
            },
          },
        ]
      : []
    const control = e.target instanceof Element ? e.target.closest('.kx-shod, .kx-stamp, [role="radiogroup"]') : null
    const own = control && cardRef.current?.contains(control) ? control : null
    // G from the mode switch, whose options' titles name it, the keyboard staying on it, on the option now checked, as
    // an arrow there leaves it (§8; wave-3 review 2: the switch did not hear it)
    const onSwitch: InstrumentKey[] = own?.matches('[role="radiogroup"]')
      ? [
          {
            keys: ['g', 'G'],
            run: () => {
              const to = toggle()
              own.querySelectorAll<HTMLInputElement>('input[type="radio"]')[to === 'graha' ? 0 : 1]?.focus()
              announce(modeSaid(to))
            },
          },
        ]
      : []
    handleInstrumentKey(e, [...(own ? stepKeys : []), ...onSwitch, ...close], single)
  }

  // -- the pointer: the cell under it, from its angle and radius (the hit rects' boxes overlap)
  const cellAt = (e: { clientX: number; clientY: number }): KxLink | null => {
    const svg = svgOf()
    if (!svg) return null
    const r = svg.getBoundingClientRect()
    const g = geomOf(Number(svg.getAttribute('width')), Number(svg.getAttribute('height')))
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    const rad = Math.hypot(x - g.cx, y - g.cy)
    const lon = circleValueAt(g.f, (Math.atan2(y - g.cy, x - g.cx) * 180) / Math.PI)
    const s = Math.min(11, Math.floor(lon / 30))
    const k = Math.min(7, Math.floor((lon - 30 * s) / SLOT))
    if (rad > g.R.signOut) return null
    if (rad >= g.R.savIn) return { s }
    const band = visibleBands(st, g.k).find((b) => rad >= b.rIn && rad <= b.rOut)
    return band ? { g: band.g, s, k } : null
  }
  const same = (a: KxLink | null, b: KxLink | null): boolean => a?.g === b?.g && a?.s === b?.s && a?.k === b?.k
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    const c = cellAt(e)
    if (same(c, hover)) return
    setHover(c)
    p.onHover(c)
  }
  const onPointerLeave = (): void => {
    setHover(null)
    p.onHover(null)
  }
  // the keyboard leaves the field: the preview goes. Read once the event is done, since a cell that a key re-renders away
  // may blur on its way out while the next cell takes the focus in the same commit.
  const onBlur = (e: React.FocusEvent<HTMLDivElement>): void => {
    if (preview === null) return
    const body = e.currentTarget
    queueMicrotask(() => {
      if (!body.contains(document.activeElement)) setPreview(null)
    })
  }
  const onClick = (e: React.MouseEvent<HTMLDivElement>): void => {
    const c = cellAt(e)
    if (!c || c.g === undefined) return
    if (fieldMode) setRingIdx(RINGS.indexOf(c.g))
    if (c.s !== undefined) put({ x: c.s })
    p.onSelect(c.g)
  }

  // -- the cells' roles and roving focus; a linked cell is marked for the companion link (T-LINK). Each cell's rectangle
  // is its sector's oriented box (layout `cellBox`): a target at least 24 px each way whose centre is in its cell; its
  // keyboard ring is the sector's own outline (layout `cellRing`, the kit's `.inst-hit-ring`), so in Field it shows the
  // one ring focused (IN-kakshya §8); the pointer reads the cell from its angle and radius (`cellAt`)
  const hitProps = (h: HitTarget): SVGProps<SVGRectElement> => {
    const g = String(h.data?.g ?? '')
    const s = Number(h.data?.s)
    const lk = p.link !== null && (p.link.g === undefined || p.link.g === g) && (p.link.s === undefined || p.link.s === s)
    const [mx = 0, my = 0, depth = 0, across = 0, deg = 0] = String(h.data?.cell ?? '')
      .split(' ')
      .map(Number)
    return {
      x: mx - depth / 2,
      y: my - across / 2,
      width: depth,
      height: across,
      transform: `rotate(${deg} ${mx} ${my})`,
      tabIndex: h.key === cursorKey ? 0 : -1,
      ...{ 'data-key': h.key },
      ...(lk ? { 'data-linked': '' } : {}),
      onFocus: (e) => {
        focusedCell.current = e.currentTarget
        setKbd(h.key)
        if (fieldMode) setRingIdx(RINGS.indexOf(g as SevenPlanetId))
        if (s !== cursorSign) put({ x: s })
      },
      // a cell still drawn after the event let the keyboard go (to another cell, or out of the field); one taken away
      // by a render keeps its mark, and the layout effect above gives the keyboard to the cursor's cell. The broken ring
      // goes with the keyboard: to the cell that takes it (its onFocus), else back to whole.
      onBlur: (e) => {
        const el = e.currentTarget
        queueMicrotask(() => {
          if (el.isConnected && focusedCell.current === el) focusedCell.current = null
          const now = document.activeElement
          setKbd((k) => (k === h.key && !(now instanceof Element && now.getAttribute('data-key') === h.key) ? null : k))
        })
      },
    }
  }

  // -- words: the transits, the next point, Śodhana's account and the Stamp's step said as the drawing shows them (§14–§16);
  // last, the Devanagari gloss where the title row leaves it out (§16; SCOPE C57, C21)
  const glossLeft = (bodyW ?? 0) < TITLE_W
  const spoken = [
    ...spokenLines(av, data, {
      frame: frameWords(inp.orientation, inp.direction),
      field: fieldMode,
      focus: drawn,
      step,
      savVaries: inp.savVaries,
      cellVaries: inp.cellVaries,
      open: inp.open,
      glyph: display.av.pointGlyph,
      keys: { holds, shod: shodOffered, stamp: stampOffered, single },
      extra: skyWords({ av, sky, stamp, drawn, field: fieldMode, step, natal: inp.natal, moves: inp.moves, movingSigns: inp.movingSigns, timeKnown: inp.timeKnown, nodesCount: inp.nodesCount }),
    }),
    ...(glossLeft ? [glossLine()] : []),
  ].map(n)
  const checks: CheckResult[] = data.checks.map((c) => ({ ...c, label: n(c.label), text: n(c.text), withheldText: n(c.withheldText) }))

  // -- the rule line (IN-kakshya §7): every tag and check given, the kit's ladder fitting the line alone (SCOPE C72): a tag
  // without room goes to the line's title. The line carries no Unverified Badge: Śodhana's `nodes count` is a setting tag,
  // and its Badge stands beside the same words, the words it qualifies, in the hub or the top-left rows (SCOPE C102). A tag's
  // words and title take the display's numerals (`The digit 1` as the prastāra draws it, `rules (3)`), as the checks do:
  // a tag moved to the title is read and heard as the rule's words. The step's rules stand before the display's
  // `empty = …`, so the ladder moves the convention to the title before the rule the drawn numerals follow
  const glyph = display.av.pointGlyph
  const shodTags = stamp === null && (step === 'trikona' || step === 'ekadhipatya') ? shodRuleTags(chart.settings, step, (bodyW ?? 0) >= RULES_WIDE) : []
  const given: RuleTag[] = ruleTags(variant, glyph, shodTags)
  const tags = given.map((t) => ({ ...t, text: n(t.text), ...(t.short === undefined ? {} : { short: n(t.short) }), ...(t.title === undefined ? {} : { title: n(t.title) }) }))
  const noon = useMemo(() => noonScan(chart, angleFmt(display), display.labels.script, mode), [chart, display, mode])

  // the stepper keeps one width in every step (the title row at 1280 has about 10 px to spare): its label is the word, its
  // step in its accessible name (screen-reader words, Latin letters), `data-step`, the title and the field's corner
  // caption (IN-kakshya §5). It steps through four states (rest, raw BAV, then the two reductions), so it is a button,
  // never a two-state toggle. The steppers' names are their screen-reader words whole, the visible word hidden from the
  // tree: a hidden run after it is positioned, and Chromium joins the two with a space (`Śodhana , off`; §8).
  const controls = (
    <>
      <Segmented
        label="Slot field mode"
        small
        value={modeShown}
        onChange={(v) => {
          if (v !== modeShown) toggle()
        }}
        options={[
          { value: 'graha', label: 'Graha', title: modeTitle('graha', holds, single) },
          { value: 'field', label: 'Field', title: modeTitle('field', holds, single) },
        ]}
      />
      {shodOffered ? (
        <button
          type="button"
          className={`btn small kx-shod${step === 'rest' ? '' : ' on'}`}
          data-step={step}
          title={n(shodTitle(step, single, stamp !== null))}
          onClick={(e) => stepTo(stepShod(step, e.shiftKey ? -1 : 1))}
        >
          <span aria-hidden="true">
            <Txt>Śodhana</Txt>
          </span>
          <SrText>{`Śodhana${n(shodSr(step))}`}</SrText>
        </button>
      ) : null}
      {stampOffered ? (
        <button
          type="button"
          className={`btn small kx-stamp${stamp === null ? '' : ' on'}`}
          data-step={stamp === null ? 'rest' : String(stamp + 1)}
          disabled={fieldMode}
          title={n(stampTitle(fieldMode, stamp === null ? null : stampWords(av, drawn, stamp, inp.natal, inp.moves, inp.movingSigns), single))}
          onClick={(e) => stampTo(stepStamp(stamp, e.shiftKey ? -1 : 1), !e.shiftKey)}
        >
          <span aria-hidden="true">Stamp</span>
          <SrText>{stamp === null ? 'Stamp, off' : `Stamp, step ${stamp + 1} of ${STAMP_STEPS}`}</SrText>
        </button>
      ) : null}
    </>
  )
  // under HUB_F both steppers are withdrawn (§5): the note names them, T1-05 States' `no Stamp, Śodhana`; where the gloss
  // gives way, the note lists it (§16; SCOPE C57, C21, C64)
  const hubNote = shodOffered ? null : (
    <span title={`The field is under the ${HUB_F} px the Stamp and the reductions need.`}>
      <Txt>no Stamp, Śodhana</Txt>
    </span>
  )
  const glossNote = glossLeft ? <GlossNote rungs={leftOutRungs([GLOSS_LEFT], n)} /> : null
  const note = hubNote && glossNote ? (
    <>
      {hubNote}
      {' · '}
      {glossNote}
    </>
  ) : (hubNote ?? glossNote ?? undefined)
  return (
    <div ref={cardRef} className={`kx-host${opened ? ' kx-open' : ''}`} style={cardStyle} onKeyDown={onHostKeyDown}>
      <InstrumentCard
        id={KAKSHYA_ID}
        surface="ashtakavarga"
        title="Kakṣyā Field"
        {...(glossLeft ? {} : { deva: KX_DEVA })}
        note={note}
        controls={controls}
        spoken={spoken}
        rule={{ what: n(ruleWhat(inp.labels.lord)), whatShort: n(RULE_SHORT), whatSaid: n(RULE_SAID), source: av.kakshyaSource ?? SOURCE_NONE, tags, checks }}
        minW={KX_MIN_W}
        className={`kx-card${stampOffered && (bodyW ?? 0) < TITLE_W ? ' kx-tight' : ''}`}
      >
        {failed ? (
          <Withheld check={{ ...failed, withheldText: n(failed.withheldText) }} companionWhere="beside" />
        ) : (
          <div className="kx-body" onPointerMove={onPointerMove} onPointerLeave={onPointerLeave} onClick={onClick} onBlur={onBlur}>
            {/* the hit layer's name in Latin letters (§8): `slot` is the gloss of kakṣyā, the graha its English name */}
            <MeasuredMount id={KAKSHYA_ID} grid label={`Slot field, ${fieldMode ? 'seven rings' : `${theWords(drawn)}’s ring`}`} layout={layout} state={state} hitProps={hitProps} onKeyDown={onKeyDown} motion={motion} noon={noon} />
          </div>
        )}
      </InstrumentCard>
    </div>
  )
}

/**
 * The card's note where the title row leaves the Devanagari gloss out for want of room (IN-kakshya §16; SCOPE C57,
 * listed per C21): the kit's left-out ladder (`leftOutRungs`) over the room the row leaves it (from the note's own left
 * edge to its right, and the spacer after it, as strata's note reads it), whose last rung, `+1`, stands also where none
 * fits (C64). The words are its title wherever a shorter form stands; the spoken list and Copy as text say them with
 * the gloss (`glossLine`).
 */
function GlossNote({ rungs }: { rungs: readonly string[] }): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  // a face that arrives re-renders the note, and the widths are measured again in the new generation
  useKitFonts()
  const [room, setRoom] = useState<{ w: number; size: number } | null>(null)
  useLayoutEffect(() => {
    const own = ref.current
    const note = own?.closest<HTMLElement>('.inst-note')
    const spacer = note?.nextElementSibling
    if (!own || !note) return
    const read = (): void => {
      const w = note.getBoundingClientRect().right - own.getBoundingClientRect().left + (spacer?.classList.contains('inst-grow') ? spacer.getBoundingClientRect().width : 0)
      const size = parseFloat(getComputedStyle(note).fontSize) || 12
      setRoom((r) => (r !== null && r.w === w && r.size === size ? r : { w, size }))
    }
    const ro = new ResizeObserver(read)
    ro.observe(note)
    if (spacer) ro.observe(spacer)
    read()
    return () => ro.disconnect()
  }, [])
  // before the room is read, the last rung (the words in its title)
  const at = room === null ? rungs.length - 1 : leftOutAt(rungs, room.w, (t) => kitMeasure(t, room.size, 400))
  return (
    <span ref={ref} className="kx-gloss-left" title={at === 0 ? undefined : rungs[0]}>
      <Txt>{rungs[at]!}</Txt>
    </span>
  )
}
