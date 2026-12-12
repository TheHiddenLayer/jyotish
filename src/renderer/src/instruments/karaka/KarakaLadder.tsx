/**
 * The Kāraka Ladder card (T1-07; docs/spec/redesign/IN-karaka.md): the Jaimini view's instrument over the engine's
 * `karakas`, under the Cara kāraka table (its companion, linked both ways through the shared hover and selection). It
 * lays out with the pure functions of ./layout and draws through the kit's MeasuredMount at its measured width and the
 * height its rows fix. Show how (Derive) is the instrument's per-tab mode (`derive-<n>`, R-Q); each step and each
 * scheme change moves the drawn poses through the motion layer, and the committed scene is always the cold layout.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type SVGProps } from 'react'
import type { ChartResult, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { Txt } from '../../components/ui'
import { angleFmt } from '../../components/planetFacts'
import { useApp, useSelection } from '../../state'
import { setView, useInstrumentView } from '../kit/bus'
import { firstFailure } from '../kit/checks'
import { noonScan } from '../kit/format'
import { handleInstrumentKey, markFocus, restoreFocus, roveKey, rovingTabIndex, type FocusMark, type InstrumentKey } from '../kit/keys'
import { kitMeasure } from '../kit/measure'
import { lerp, tokenEase, tokenMs, tween, type MotionLayer, type Tween } from '../kit/motion'
import type { HitTarget, Scene } from '../kit/scene'
import { InstrumentCard } from '../ui/InstrumentCard'
import { MeasuredMount } from '../ui/MeasuredMount'
import { Withheld } from '../ui/Withheld'
import { bodyHeight, DERIVE_STEPS, deriveCaption, followKey, hitKeys, karakaModel, klLabels, KL_MIN_W, layoutKaraka, motionPlan, motionWindow, RULE_SOURCE, ruleTags, ruleWhat, spokenLines, stateKaraka, stepOfMode, type KlModel } from './layout'

export const KARAKA_ID = 'karaka'
/**
 * The card's title, its words joined by a no-break space: the kit's title is an inline flex box, where the IAST word's
 * span and the plain word after it are two items and an ordinary space between them is dropped ("KārakaLadder").
 */
const TITLE = 'Kāraka\u00a0Ladder'

const isPlanet = (c: string): c is PlanetId => (PLANET_IDS as readonly string[]).includes(c)

/**
 * The body's width, observed (fractional CSS px). The ref follows the element: collapsing the card removes the body and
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
    if (el) ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

/** What a pose tween runs between: the model and step a scene was laid out from. */
interface Pose {
  m: KlModel
  step: number
}

export function KarakaLadder({ chart, tabId }: { chart: ChartResult; tabId: string | null }): React.JSX.Element {
  const { display, mode } = useApp()
  const { selection, select, hover, setHover } = useSelection()
  const m = useMemo(() => karakaModel(chart, klLabels(display, mode)), [chart, display, mode])
  const view = useInstrumentView(tabId, KARAKA_ID)
  const step = m.derivable ? stepOfMode(view.mode) : 0
  const failed = firstFailure(m.checks)
  const [bodyRef, width] = useWidth()
  const h = bodyHeight(m.rows.length)
  const box = useMemo(() => (width !== null && width > 0 ? { w: width, h } : null), [width, h])

  const selected = selection?.kind === 'graha' && isPlanet(selection.code) ? selection.code : null
  // the hover link (display §9.1's shared hover): a graha hovered anywhere marks the rows of the kāraka it holds, never
  // a role whose holder the card leaves undetermined (the noon holder is named nowhere in it, IN-karaka §5)
  const hovered = hover?.kind === 'graha' && isPlanet(hover.code) ? hover.code : null
  const linked = hovered ? (m.rows.find((r) => r.planet === hovered && !r.holderUndetermined)?.karaka ?? null) : null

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
  // set before the redraw, so a focus the redraw drops is restored to the same graha
  const focusMark = useRef<FocusMark | null>(null)
  const goStep = (n: number): void => {
    focusMark.current = markFocus(root.current)
    const key = keys[at]
    const to = key === undefined ? null : followKey(m, key, n)
    const j = to === null ? -1 : hitKeys(m, n).indexOf(to)
    if (j >= 0) setCur(j)
    if (tabId) setView(tabId, KARAKA_ID, { mode: n > 0 && n <= DERIVE_STEPS ? `derive-${n}` : undefined })
  }
  const next = (): void => {
    if (m.derivable) goStep(step >= DERIVE_STEPS ? 0 : step + 1)
  }
  const back = (): void => {
    if (m.derivable && step > 0) goStep(step - 1)
  }
  useLayoutEffect(() => {
    const mark = focusMark.current
    focusMark.current = null
    if (mark) restoreFocus(root.current, mark)
  }, [step])

  // motion: a step or a scheme change moves the poses from the last committed scene to the new one
  const motion = useRef<MotionLayer>(null)
  const last = useRef<Pose | null>(null)
  const running = useRef<{ t: Tween<number> | null; handoff: boolean } | null>(null)
  useLayoutEffect(() => {
    const prev = last.current
    last.current = { m, step }
    const layer = motion.current
    if (!prev || !layer || !box || failed) return
    const stepped = prev.m === m && prev.step !== step
    const resorted = prev.m !== m && prev.m.scheme !== m.scheme && step === 0 && prev.step === 0
    if (!stepped && !resorted) return
    // DERIVE for a step (but back to rest from the last step is instant), SHIFT for a scheme's re-sort
    if (stepped && prev.step === DERIVE_STEPS && step === 0) return
    const verb = stepped ? 'explain' : 'shift'
    const el = root.current ?? undefined
    const dur = tokenMs(verb, el)
    if (dur <= 0) return
    // the frames planned once: changed labels cross-fade in --dur-fast at the tween's two ends (IN-karaka §4)
    const frame = motionPlan(layoutKaraka(prev.m, box, prev.step, kitMeasure), layoutKaraka(m, box, step, kitMeasure), motionWindow(dur, tokenMs('fast', el), tokenEase('standard', el)))
    // a tween still running hands the layer over: cancelled without a settle, the new one draws its first frame now
    if (running.current) {
      running.current.handoff = true
      running.current.t?.cancel()
    }
    const run: { t: Tween<number> | null; handoff: boolean } = { t: null, handoff: false }
    layer.draw(frame(0))
    run.t = tween({
      verb,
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
    running.current = run
  }, [m, step, box, failed])
  useEffect(
    () => () => {
      running.current?.t?.cancel()
    },
    [],
  )

  // keys: the rows' roving and Enter in the drawing; D, ⇧D and esc on the card (D29: D is a single key)
  const onDrawingKey = (e: KeyboardEvent<SVGSVGElement>): void => {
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
    if (root.current?.querySelector('.inst-card.inst-collapsed')) return
    const bindings: InstrumentKey[] = [
      { keys: ['d'], run: next },
      { keys: ['D'], run: back },
      ...(step > 0 ? [{ keys: ['Escape'], gated: false, run: () => goStep(0) }] : []),
    ]
    handleInstrumentKey(e, bindings, display.ui.singleKeyShortcuts)
  }

  const hitProps = (h: HitTarget): SVGProps<SVGRectElement> => {
    const i = keys.indexOf(h.key)
    const code = String(h.data?.p ?? '')
    const p = isPlanet(code) ? code : null
    const on = linked !== null && h.data?.k === linked
    return {
      tabIndex: rovingTabIndex(i, at),
      role: p ? 'button' : 'img',
      'aria-pressed': p ? selected === p : undefined,
      className: on ? 'inst-hit kl-on' : 'inst-hit',
      onFocus: () => setCur(i),
      onMouseEnter: () => setHover(p ? { kind: 'graha', code: p } : null),
      onMouseLeave: () => setHover(null),
      onClick: () => {
        setCur(i)
        toggle(code)
      },
    }
  }

  const noon = useMemo(() => noonScan(chart, angleFmt(display), display.labels.script === 'hi' ? 'hi' : 'en', mode), [chart, display, mode])
  const spoken = useMemo(() => spokenLines(m, step), [m, step])
  const rule = ruleWhat(m)
  const caption = step > 0 ? `Show how · ${m.labels.num(`${step} of ${DERIVE_STEPS}`)} · ${deriveCaption(step, m, true)}` : m.unknown ? 'Birth time unknown: no advancement is drawn' : ''
  const controls = (
    <button
      type="button"
      className="kl-how"
      aria-disabled={!m.derivable}
      aria-label={m.derivable ? (step > 0 ? `Show how, step ${m.labels.num(`${step} of ${DERIVE_STEPS}`)}: next` : 'Show how') : 'Show how needs a birth time'}
      title={m.derivable ? 'Show how (D) · back (⇧D) · rest (esc)' : 'Show how needs a birth time'}
      onClick={next}
    >
      {step > 0 ? 'Next step' : 'Show how'}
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
          <span aria-live="polite">
            <Txt>{caption}</Txt>
          </span>
        }
        controls={controls}
        spoken={spoken}
        rule={{ what: rule.what, whatShort: rule.whatShort, source: RULE_SOURCE, tags: ruleTags(m), checks: m.checks }}
        minW={KL_MIN_W}
        className="jm-kl"
      >
        {failed ? (
          <Withheld check={failed} companionWhere="above" />
        ) : (
          <div ref={bodyRef} className="kl-body">
            {box && <MeasuredMount id={KARAKA_ID} label="Ladder of the roles, ranked by degrees advanced in the sign" width={box.w} height={box.h} layout={layout} state={state} hitProps={hitProps} onKeyDown={onDrawingKey} motion={motion} noon={noon} />}
          </div>
        )}
      </InstrumentCard>
    </div>
  )
}
