/**
 * The Kāraka Ladder card (T1-07; docs/spec/redesign/IN-karaka.md): the Jaimini view's instrument over the engine's
 * `karakas`, under the Cara kāraka table (its companion, linked both ways through the shared hover and selection). It
 * lays out with the pure functions of ./layout and draws through the kit's MeasuredMount at its measured width and the
 * height its rows fix. Show how (Derive) is the instrument's per-tab mode (`derive-<n>`, R-Q); each step and each
 * scheme change moves the drawn poses through the motion layer, and the committed scene is always the cold layout.
 * The JA layers (IN-karaka §13) read the engine's requests (./requests) through the kit's cache, prefetched for the
 * active tab; a series not landed is held at its final size (`PendingSeries`) and named in the card's note.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type SVGProps } from 'react'
import type { AdvancementRange, ChartResult, KarakaDay, KarakaOrderStability, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { loadApi } from '../../bridge'
import { displayZone, fmtTime } from '../../model/time'
import { onUtcScale } from '../../model/intakeView'
import { SrText, Txt } from '../../components/ui'
import { angleFmt } from '../../components/planetFacts'
import { useApp, useSelection } from '../../state'
import { setView, useInstrumentView } from '../kit/bus'
import { registerPrefetch, useEngineRequests, type EngineRequest } from '../kit/cache'
import { firstFailure } from '../kit/checks'
import { noonScan } from '../kit/format'
import { handleInstrumentKey, markFocus, restoreFocus, roveKey, rovingTabIndex, type FocusMark, type InstrumentKey } from '../kit/keys'
import { DEVA_EM, fitLadder, kitMeasure, useKitFonts, wordGap } from '../kit/measure'
import { lerp, tokenEase, tokenMs, tween, type MotionFrame, type MotionLayer, type Tween } from '../kit/motion'
import type { HitTarget, Mark, Scene } from '../kit/scene'
import { InstrumentCard } from '../ui/InstrumentCard'
import { MeasuredMount } from '../ui/MeasuredMount'
import { PendingSeries } from '../ui/PendingSeries'
import { Withheld } from '../ui/Withheld'
import { bodyHeight, cardNote, DERIVE_STEPS, followKey, geometry, hitKeys, karakaModel, klLabels, KL_BLEED, KL_MIN_W, layoutKaraka, leftOut, leftOutSpoken, MARKED, motionPlan, motionWindow, noteSpoken, pendingAreas, poseChange, RULE_SOURCE, ruleTags, ruleWhat, spokenLines, stateKaraka, stepOfMode, type KlModel, type KlSeries, type MotionWindow, type NotePart } from './layout'
import { karakaRequests, uncertaintySecOf, type ApiRef } from './requests'

export const KARAKA_ID = 'karaka'
const TITLE = 'Kāraka Ladder'

/** The kit's prefetch for a chart's tab (R-R; at module load): JA4 under an unknown time, else JA1 and JA2. */
const lazyApi: ApiRef = () => loadApi().then((h) => h.api)
registerPrefetch(KARAKA_ID, ({ tabId, chart }) => {
  const r = karakaRequests(lazyApi, tabId, chart)
  return [r.ja4, r.ja1, r.ja2].filter((x): x is NonNullable<typeof x> => x !== null) as EngineRequest[]
})

const OFF = { s: 'off' } as const

/** One request's series state, stable while its status and value are (so the model is laid out again only then). */
function useSeries<T>(req: EngineRequest<T> | null): KlSeries<T> {
  const list = useMemo(() => (req ? [req] : []), [req])
  const j = useEngineRequests<T[]>(list)
  const v = j.status === 'done' ? j.values[0] : undefined
  return useMemo((): KlSeries<T> => (!req ? OFF : j.status === 'done' ? { s: 'done', v: v as T } : j.status === 'failed' ? { s: 'failed' } : { s: 'pending' }), [req, j.status, v])
}

/**
 * The JA requests' states for a chart (IN-karaka §13.1): the ladder, the Cara kāraka table and the Kārakāṃśa card ask
 * the same keys, which the kit's cache answers with one request.
 */
export function useKarakaLayers(chart: ChartResult, tabId: string | null): { ja1: KlSeries<KarakaOrderStability>; ja2: KlSeries<AdvancementRange>; ja4: KlSeries<KarakaDay> } {
  const { api } = useApp()
  const reqs = useMemo(() => karakaRequests(api, tabId ?? 'none', chart), [api, tabId, chart])
  return { ja1: useSeries(reqs.ja1), ja2: useSeries(reqs.ja2), ja4: useSeries(reqs.ja4) }
}

/** JA4's state alone (the Cara kāraka table and the Kārakāṃśa card under an unknown time read the ladder's key). */
export function useKarakaDay(chart: ChartResult, tabId: string | null): KlSeries<KarakaDay> {
  const { api } = useApp()
  const req = useMemo(() => karakaRequests(api, tabId ?? 'none', chart).ja4, [api, tabId, chart])
  return useSeries(req)
}

const isPlanet = (c: string): c is PlanetId => (PLANET_IDS as readonly string[]).includes(c)

/**
 * The kāraka a hovered graha holds in a model, whose rows the hover link marks (display §9.1's shared hover), never a
 * role whose holder the card leaves undetermined (the noon holder is named nowhere in it, IN-karaka §5).
 */
const linkedIn = (m: KlModel, hovered: PlanetId | null): string | null => (hovered ? (m.rows.find((r) => r.planet === hovered && !r.holderUndetermined)?.karaka ?? null) : null)

/**
 * The body's width (fractional CSS px): read once when the body mounts, in the commit, so the first paint already has
 * the drawing (R-R: a cold mount never paints the card with an empty body; a state set in a ref callback is rendered
 * before the browser paints), then observed. The ref follows the element: collapsing the card removes the body and
 * expanding it makes a new one (an observer left on the removed one reads 0 and never again). A width of 0 (the body
 * out of the layout) keeps the last one.
 */
function useWidth(): [(el: HTMLDivElement | null) => () => void, number | null] {
  const [w, setW] = useState<number | null>(null)
  const ref = useCallback((el: HTMLDivElement | null) => {
    const ro = new ResizeObserver((es) => {
      const r = es[es.length - 1]?.contentRect
      if (r && r.width > 0) setW(r.width)
    })
    if (el) {
      const now = el.getBoundingClientRect().width
      if (now > 0) setW(now)
      ro.observe(el)
    }
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

/** Show how's button at a step (`of`: `n of 5` in the display's numerals): its words, its name and its title. */
function howButton(step: number, of: string, derivable: boolean, failed: boolean): { text: string; name: string; title: string } {
  if (!derivable) return { text: 'Show how', name: 'Show how needs a birth time', title: 'Show how needs a birth time' }
  if (failed) return { text: 'Show how', name: 'Show how, withheld: a check failed', title: 'Show how is withheld while a check fails' }
  const title = 'Show how (D) · back (⇧D) · rest (esc)'
  if (step >= DERIVE_STEPS) return { text: 'Done', name: `Done, Show how ${of}: back to rest`, title }
  if (step > 0) return { text: 'Next step', name: `Next step, Show how ${of}`, title }
  return { text: 'Show how', name: 'Show how', title }
}

/** What a pose tween runs between: the model and step a scene was laid out from. */
interface Pose {
  m: KlModel
  step: number
}

/** A tween of the poses: its source scene, window and washes as planned, and the frames it draws (re-planned on a retarget). */
interface Run {
  t: Tween<number> | null
  handoff: boolean
  from: Scene
  win: MotionWindow
  washA: readonly Mark[]
  frame: (p: number) => MotionFrame
}

/** A note run's width as it is set: the UI family, a run under `sa-Deva` in the Devanagari family at DEVA_EM (base.css). */
function partWidth(x: NotePart, size: number): number {
  const deva = x.lang === 'sa-Deva'
  const px = deva ? size * DEVA_EM : size
  const family = deva ? 'deva' : 'ui'
  // the probe drops a space at either end of a text: each is a word space's advance
  const ends = (/^\s*/.exec(x.text)?.[0].length ?? 0) + (x.text.trim() ? (/\s*$/.exec(x.text)?.[0].length ?? 0) : 0)
  return kitMeasure(x.text.trim(), px, 400, family) + ends * wordGap(px, 400, family)
}

/**
 * The card's note as a fit ladder (IN-karaka §13.3; review 3 of the JA layers: at 1280 the 1980 chart's note was cut):
 * the first rung that fits the title row's free room (the note's own width and the spacer's after it), the full words
 * its title where a shorter one stands, none where nothing fits (never cut, never an ellipsis), but where the ladder
 * ends in the kit's `+N` (`keep`: something is left out, SCOPE C64) its last rung, which is never dropped. A graha named
 * in a tagged form carries its lang; the rest is set through Txt, which tags an IAST run. Hidden from the screen
 * reader, which hears the note's spoken form in the live region beside it (IN-karaka §4).
 */
function FitNote({ rungs, full, keep }: { rungs: readonly (readonly NotePart[])[]; full: string; keep: boolean }): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  // a face that arrives re-renders the note, and the widths below are measured again in the new generation
  useKitFonts()
  const [room, setRoom] = useState<{ w: number; size: number } | null>(null)
  useLayoutEffect(() => {
    const note = ref.current?.closest<HTMLElement>('.inst-note')
    const spacer = note?.nextElementSibling
    if (!note) return
    const read = (): void => setRoom({ w: note.getBoundingClientRect().width + (spacer?.classList.contains('inst-grow') ? spacer.getBoundingClientRect().width : 0), size: parseFloat(getComputedStyle(note).fontSize) || 12 })
    const ro = new ResizeObserver(read)
    ro.observe(note)
    if (spacer) ro.observe(spacer)
    read()
    return () => ro.disconnect()
  }, [])
  const byText = new Map(rungs.map((r) => [r.map((x) => x.text).join(''), r]))
  const fit = room === null ? byText.size - 1 : fitLadder([...byText.keys()], room.w, (t) => (byText.get(t) ?? []).reduce((s, x) => s + partWidth(x, room.size), 0))
  const i = fit < 0 && keep ? byText.size - 1 : fit
  const parts = i >= 0 ? [...byText.values()][i]! : []
  return (
    <span ref={ref} className="kl-fit" aria-hidden="true" title={i === 0 ? undefined : full}>
      {parts.map((x, k) =>
        x.lang ? (
          <span key={k} lang={x.lang}>
            {x.text}
          </span>
        ) : (
          <Txt key={k}>{x.text}</Txt>
        ),
      )}
    </span>
  )
}

export function KarakaLadder({ chart, tabId }: { chart: ChartResult; tabId: string | null }): React.JSX.Element {
  const { display, mode } = useApp()
  const { selection, select, hover, setHover } = useSelection()
  const { ja1, ja2, ja4 } = useKarakaLayers(chart, tabId)
  const m = useMemo(() => {
    const zone = displayZone(chart.input, chart.time, display)
    // JA4's instants are UT1; a time printed to the second is the UTC instant's (display §9.6.0; review 3 of the JA
    // layers: a change JA1 places at 06:16:50.154 civil read 06:16:49)
    const clock = (jd: number, seconds = false): string => fmtTime(onUtcScale(jd, chart.time.jdUt, chart.time.utcIso), zone, display, seconds)
    return karakaModel(chart, klLabels(display, mode), { ja1, ja2, ja3: true, ja4, uSec: uncertaintySecOf(chart), uSource: chart.sensitivity?.uncertaintySource ?? null, clock })
  }, [chart, display, mode, ja1, ja2, ja4])
  const view = useInstrumentView(tabId, KARAKA_ID)
  const failed = firstFailure(m.checks)
  const step = m.derivable && !failed ? stepOfMode(view.mode) : 0
  const [bodyRef, width] = useWidth()
  const h = bodyHeight(m.rows.length)
  const box = useMemo(() => (width !== null && width > 0 ? { w: width, h } : null), [width, h])

  const selected = selection?.kind === 'graha' && isPlanet(selection.code) ? selection.code : null
  // the hover link: a graha hovered anywhere marks the rows of the kāraka it holds
  const hovered = hover?.kind === 'graha' && isPlanet(hover.code) ? hover.code : null
  const linked = linkedIn(m, hovered)

  const layout = useCallback((b: { w: number; h: number }) => layoutKaraka(m, b, step, kitMeasure), [m, step])
  const state = useCallback((base: Scene) => stateKaraka(base, m, step, selected, linked, kitMeasure), [m, step, selected, linked])

  // roving focus over the step's rows (one Tab stop)
  const keys = useMemo(() => hitKeys(m, step), [m, step])
  const [cur, setCur] = useState(0)
  const at = Math.min(cur, Math.max(0, keys.length - 1))
  const root = useRef<HTMLDivElement>(null)
  const focusHit = (key: string): void => root.current?.querySelector<SVGElement>(`svg.inst-svg [data-hit="${key}"]`)?.focus()
  /** A row's graha: the focus object shared with the tab (ChartTab.selection) on Enter or a click, cleared by a second. */
  const toggle = (p: string): void => {
    if (isPlanet(p)) select(selected === p ? null : { kind: 'graha', code: p })
  }

  // Show how: the step is the tab's (R-Q); the roving cursor follows its graha to the new step's target (IN-karaka §4),
  // set before the redraw, so a focus the redraw drops is restored to the same graha; marked on the drawing alone, as
  // only its rows are redrawn: a focus on the button, or let go before the redraw, is never taken (IN-karaka §5)
  const focusMark = useRef<FocusMark | null>(null)
  const goStep = (n: number): void => {
    focusMark.current = markFocus(root.current?.querySelector<SVGSVGElement>('svg.inst-svg') ?? null)
    const key = keys[at]
    const to = key === undefined ? null : followKey(m, key, n)
    const j = to === null ? -1 : hitKeys(m, n).indexOf(to)
    if (j >= 0) setCur(j)
    if (tabId) setView(tabId, KARAKA_ID, { mode: n > 0 && n <= DERIVE_STEPS ? `derive-${n}` : undefined })
  }
  const can = m.derivable && !failed
  const next = (): void => {
    if (can) goStep(step >= DERIVE_STEPS ? 0 : step + 1)
  }
  const back = (): void => {
    if (can && step > 0) goStep(step - 1)
  }
  useLayoutEffect(() => {
    const mark = focusMark.current
    focusMark.current = null
    if (!mark) return
    restoreFocus(root.current, mark)
    // the focused target REVEALs its graha at the new step whatever the path to it (IN-karaka §5; review S11-lane r1:
    // past the fold, whose runs name no graha, the restored row held its focus ring unlit): its graha, or none
    const a = document.activeElement
    if (a instanceof SVGElement && a.hasAttribute('data-hit') && root.current?.contains(a)) {
      const code = a.getAttribute('data-p') ?? ''
      setHover(isPlanet(code) ? { kind: 'graha', code } : null)
    }
  }, [step, setHover])

  // motion: a step or a scheme change moves the poses from the last committed scene to the new one
  const motion = useRef<MotionLayer>(null)
  const last = useRef<Pose | null>(null)
  const running = useRef<Run | null>(null)
  useLayoutEffect(() => {
    const prev = last.current
    last.current = { m, step }
    const layer = motion.current
    if (!prev || !layer || !box || failed) return
    // DERIVE for a step (but back to rest from the last step is instant), SHIFT for a scheme's re-sort; a layer that
    // lands, or a new selection or shared hover, while a tween runs re-plans it from the same source to the scene and
    // washes now committed (IN-karaka §4)
    const now = running.current
    const change = poseChange(prev, m, step, !!now?.t && !now.t.done)
    if (change === null) return
    if (change === 'retarget') {
      // the frame on screen is drawn again from the new plan at the tween's progress (its frame at p = 1 too)
      const to = layoutKaraka(m, box, step, kitMeasure)
      now!.frame = motionPlan(now!.from, to, now!.win, { a: now!.washA, b: stateKaraka(to, m, step, selected, linked, kitMeasure).dynamic })
      layer.draw(now!.frame(now!.t!.current()))
      return
    }
    const verb = change
    const el = root.current ?? undefined
    const dur = tokenMs(verb, el)
    if (dur <= 0) return
    // the frames planned once: changed labels cross-fade in --dur-fast at the tween's two ends, and the selected and
    // linked rows' washes move with their rows (IN-karaka §4)
    const from = layoutKaraka(prev.m, box, prev.step, kitMeasure)
    const to = layoutKaraka(m, box, step, kitMeasure)
    const washA = stateKaraka(from, prev.m, prev.step, selected, linkedIn(prev.m, hovered), kitMeasure).dynamic
    const win = motionWindow(dur, tokenMs('fast', el), tokenEase('standard', el))
    // a tween still running hands the layer over: cancelled without a settle, the new one draws its first frame now
    if (now) {
      now.handoff = true
      now.t?.cancel()
    }
    const run: Run = { t: null, handoff: false, from, win, washA, frame: motionPlan(from, to, win, { a: washA, b: stateKaraka(to, m, step, selected, linked, kitMeasure).dynamic }) }
    layer.draw(run.frame(0))
    run.t = tween({
      verb,
      from: 0,
      to: 1,
      interp: lerp,
      draw: (p) => layer.draw(run.frame(p)),
      commit: () => layer.settle(() => undefined),
      onFrame: (ms) => layer.frame(ms),
      onCancel: () => {
        if (!run.handoff) layer.settle(() => undefined)
      },
      ...(el ? { el } : {}),
    })
    running.current = run
  }, [m, step, box, failed, selected, hovered, linked])
  useEffect(
    () => () => {
      running.current?.t?.cancel()
    },
    [],
  )

  // keys: the rows' roving and Enter in the drawing; D, ⇧D and esc on the card (D29: D is a single key). The rows are
  // one column: ← and → move nothing (the shortcuts sheet lists ↑ and ↓; IN-karaka §5), and a change target, focused
  // by a click before its row takes the focus, takes no key (§13.3)
  const onDrawingKey = (e: KeyboardEvent<SVGSVGElement>): void => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') return
    if (e.target instanceof Element && e.target.getAttribute('data-hit')?.startsWith('ev:')) return
    const j = roveKey(e, at, keys.length)
    if (j !== null) {
      setCur(j)
      focusHit(keys[j]!)
      return
    }
    if ((e.key === 'Enter' || e.key === ' ') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const key = keys[at]
      const h = key === undefined ? null : root.current?.querySelector<SVGElement>(`svg.inst-svg [data-hit="${key}"]`)
      if (!h) return
      e.preventDefault()
      e.stopPropagation()
      toggle(h.getAttribute('data-p') ?? '')
    }
  }
  const onCardKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    // collapsed, or Withheld (a failed check: no drawing to step), Show how's keys do nothing
    if (failed || root.current?.querySelector('.inst-card.inst-collapsed')) return
    const bindings: InstrumentKey[] = [
      { keys: ['d'], run: next },
      { keys: ['D'], run: back },
      ...(step > 0 ? [{ keys: ['Escape'], gated: false, run: () => goStep(0) }] : []),
    ]
    handleInstrumentKey(e, bindings, display.ui.singleKeyShortcuts)
  }

  /**
   * The row target under a point of a change target, beneath the change targets that stand over the rows (IN-karaka
   * §13.3). A Changes mark stands on the rule between two rows, in the 2-unit gap no row's target covers: there the
   * nearest row of the same drawing whose span holds x answers, the upper one at an even distance.
   */
  const rowAt = (target: Element, x: number, y: number): SVGElement | null => {
    const isRow = (el: Element): el is SVGElement => el instanceof SVGElement && /^r\d+$/.test(el.getAttribute('data-hit') ?? '')
    const under = document.elementsFromPoint(x, y).find(isRow)
    if (under) return under
    let best: { el: SVGElement; d: number } | null = null
    for (const el of target.closest('svg')?.querySelectorAll('[data-hit]') ?? []) {
      if (!isRow(el)) continue
      const r = el.getBoundingClientRect()
      if (x < r.left || x > r.right) continue
      const d = Math.max(r.top - y, y - r.bottom, 0)
      if (best === null || d < best.d) best = { el, d }
    }
    return best?.el ?? null
  }
  const hitProps = (h: HitTarget): SVGProps<SVGRectElement> => {
    // a change mark's target (IN-karaka §13.3): no stop of the rows' roving, it names its events on hover (its <title>,
    // the layout's `titleHit`), and passes the pointer to the row under it: a hover REVEALs that row's graha, a click
    // focuses and selects it
    if (h.data?.ev !== undefined) {
      const reveal = (e: React.MouseEvent): void => {
        const code = rowAt(e.currentTarget, e.clientX, e.clientY)?.getAttribute('data-p') ?? ''
        const p = isPlanet(code) ? code : null
        if (p !== hovered) setHover(p ? { kind: 'graha', code: p } : null)
      }
      return {
        tabIndex: -1,
        role: 'img',
        onMouseEnter: reveal,
        onMouseMove: reveal,
        onMouseLeave: () => setHover(null),
        onClick: (e) => {
          const row = rowAt(e.currentTarget, e.clientX, e.clientY)
          const key = row?.getAttribute('data-hit')
          if (!row || !key) return
          const i = keys.indexOf(key)
          if (i >= 0) setCur(i)
          focusHit(key)
          toggle(row.getAttribute('data-p') ?? '')
        },
      }
    }
    const i = keys.indexOf(h.key)
    const code = String(h.data?.p ?? '')
    const p = isPlanet(code) ? code : null
    const on = linked !== null && h.data?.k === linked
    return {
      tabIndex: rovingTabIndex(i, at),
      role: p ? 'button' : 'img',
      'aria-pressed': p ? selected === p : undefined,
      // an outlined target (Show how 2's runs: the ring is the run's own box, IN-karaka §4) keeps the kit's class for it
      className: ['inst-hit', ...(h.outline === undefined ? [] : ['inst-hit-o']), ...(on ? ['kl-on'] : [])].join(' '),
      // focus REVEALs as hover does (INSTRUMENTS §1.7): ↑ ↓ Home End light the row's graha here and in the companion
      onFocus: () => {
        setCur(i)
        setHover(p ? { kind: 'graha', code: p } : null)
      },
      onBlur: () => setHover(null),
      onMouseEnter: () => setHover(p ? { kind: 'graha', code: p } : null),
      onMouseLeave: () => setHover(null),
      onClick: () => {
        setCur(i)
        toggle(code)
      },
    }
  }

  const noon = useMemo(() => noonScan(chart, angleFmt(display), display.labels.script === 'hi' ? 'hi' : 'en', mode), [chart, display, mode])
  // what the drawing at this size and step leaves out for want of room, laid out as the drawing is (SCOPE C21; IN-karaka
  // §2, §13.4): written in the note (the grahas by their codes, and in the note's form) and spoken in the spoken list and
  // Copy as text
  const fonts = useKitFonts()
  const left = useMemo(() => {
    // the kit's fonts generation: a face that lands measures the labels again, and so places them again
    void fonts
    if (!box || failed) return { codes: [], marked: [], spoken: [] }
    const g = geometry(m, box)
    return { codes: leftOut(m, g, step, kitMeasure), marked: leftOut(m, g, step, kitMeasure, MARKED), spoken: leftOutSpoken(m, g, step, kitMeasure) }
  }, [m, step, box, failed, fonts])
  const spoken = useMemo(() => spokenLines(m, step, left.spoken), [m, step, left])
  const rule = ruleWhat(m)
  // at rest the layers' words (IN-karaka §13.1: a series computing or failed, the changes within ±U, the day's holders);
  // under an unknown time before JA4 the drawing's own note says why nothing is drawn (layout `UNKNOWN_NOTE`); at a Show
  // how step its caption; each with what the drawing left out (C21, C64)
  const caption = useMemo(() => cardNote(m, step, left), [m, step, left])
  // the note as the spoken list says it, for its polite live region (IN-karaka §4; review 1 of the S11 wave 4: the
  // region announced the written note, `30° − d`)
  const said = useMemo(() => noteSpoken(m, step, left.spoken), [m, step, left])
  // each series not landed, held at its final size (R-R)
  const overlay = (scene: Scene): React.JSX.Element => (
    <>
      {pendingAreas(m, geometry(m, scene)).map((p) => (
        <PendingSeries key={p.label} label={p.label} box={p.box} />
      ))}
    </>
  )
  // the visible words start the name (WCAG 2.5.3): `Next step`, and `Done` at the last step, which returns to rest
  const of = m.labels.num(`${step} of ${DERIVE_STEPS}`)
  const how = howButton(step, of, m.derivable, !!failed)
  const controls = (
    <button type="button" className="btn small kl-how" aria-disabled={!can} aria-label={how.name} title={how.title} onClick={next}>
      {how.text}
    </button>
  )
  const style = { '--kl-body': `${h}px` } as CSSProperties
  return (
    <div ref={root} className="kl-host" style={style} onKeyDown={onCardKey}>
      <InstrumentCard
        id={KARAKA_ID}
        surface="jaimini"
        title={TITLE}
        deva="कारक"
        note={
          <>
            <FitNote rungs={caption.rungs} full={caption.full} keep={left.codes.length > 0} />
            <span aria-live="polite">
              <SrText>{said}</SrText>
            </span>
          </>
        }
        controls={controls}
        spoken={spoken}
        rule={{ what: rule.what, whatShort: rule.whatShort, whatSaid: rule.whatSaid, source: RULE_SOURCE, tags: ruleTags(m), checks: step > 0 && step < DERIVE_STEPS ? [] : m.checks }}
        minW={KL_MIN_W + 2 * KL_BLEED}
        className="jm-kl"
      >
        {failed ? (
          <Withheld check={failed} companionWhere="above" />
        ) : (
          <div ref={bodyRef} className="kl-body">
            {box && <MeasuredMount id={KARAKA_ID} label="Ladder of the roles, ranked by degrees advanced in the sign" width={box.w} height={box.h} layout={layout} state={state} hitProps={hitProps} overlay={overlay} onKeyDown={onDrawingKey} motion={motion} noon={noon} />}
          </div>
        )}
      </InstrumentCard>
    </div>
  )
}
