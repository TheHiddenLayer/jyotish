/**
 * The Kakṣyā Field card (INSTRUMENTS T1-05; INSTRUMENTS-PORT §6.2; docs/spec/redesign/IN-kakshya.md): the kit's card
 * and measured mount around the pure layout (./layout.ts), with the modes (Graha ⇄ Field, in place by MORPH or as the
 * opened card), the Śodhana counts, the keys, the hover and selection shared with the host's tables, the per-tab state
 * (R-Q) and fail-closed checks. It computes nothing about the sky (D24): every value is the engine's `ashtakavarga`.
 */
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type SVGProps } from 'react'
import type { ChartResult, SevenPlanetId } from '@shared/types'
import { Segmented, Txt } from '../../components/ui'
import { useApp } from '../../state'
import { setView, useInstrumentView, type InstrumentView } from '../kit/bus'
import { firstFailure, type CheckResult } from '../kit/checks'
import { circleValueAt } from '../kit/frames'
import { noonScan } from '../kit/format'
import { handleInstrumentKey, type InstrumentKey } from '../kit/keys'
import { kitMeasure, useKitFonts } from '../kit/measure'
import { layerTween, lerp, type MotionLayer, type Tween } from '../kit/motion'
import type { HitTarget, Scene } from '../kit/scene'
import { InstrumentCard } from '../ui/InstrumentCard'
import { MeasuredMount } from '../ui/MeasuredMount'
import { ruleWidth } from '../ui/RuleLine'
import { Withheld } from '../ui/Withheld'
import { RINGS, SLOT } from './geometry'
import { FIT_PROBE_H, HUB_F, fitHeight, kxBase, kxGeomMemo, kxState, visibleBands, type KxGeom, type KxInput, type KxState } from './layout'
import { SHOD_NAME, checksSummary, frameWords, kxData, kxInput, lordWords, ruleTags, shodStepNo, spokenLines, stepShod, type ShodStep } from './model'

/** The registry key and the bus key. */
export const KAKSHYA_ID = 'kakshya'
/** The card's chrome (title row, rule line, padding: the card less its body) before the card is measured (IN-kakshya §1). */
const CHROME_H = 76
/**
 * The card's least width (`data-min-w`, IN-kakshya §1): at 1280 beside the grid's 516 px panel, 8 px apart, in a view
 * that a classic 11 px scroll bar narrows (940 − 11 − 8 − 516); with overlay scroll bars it is 416.
 */
export const KX_MIN_W = 405

/** The rule line's statement, its short form and its source (IN-kakshya §7, §8). */
const RULE_WHAT = 'Kakṣyā 8 × 3°45′ in the order Sa Ju Ma Su Ve Me Mo As · ring = whose BAV · stroke = a point from the slot’s lord'
const RULE_SHORT = 'Kakṣyā 8 × 3°45′ · stroke = a point'
// the classical sources of the kakṣyā order (docs/spec/transits.md §6.1)
const RULE_SOURCE = 'Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31'
/**
 * The rule line's forms, longest first (IN-kakshya §7): 0 every check listed and both tags; 1 the checks as one
 * `3 checks` item; 2 that, without the point-glyph tag (the corner key and the prastāra's head say what a stroke is).
 */
type RuleForm = 0 | 1 | 2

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
  /** Select a graha (or clear the selection: a second press, as the grid's row heads). */
  onSelect: (g: SevenPlanetId) => void
  /** A hover in the tables (the companion), marked in the field. */
  link: KxLink | null
  /** The field's own hover, marked in the tables. */
  onHover: (h: KxLink | null) => void
  /** The Śodhana step, shared with the grid's Śodhana (the host keeps it, per tab: R-Q), and its change. */
  step: ShodStep
  onStep: (s: ShodStep) => void
}

export function Kakshya(p: KakshyaProps): React.JSX.Element {
  const { chart, tabId, focus, selected } = p
  const { display, mode } = useApp()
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
  // `rule`: whether the card shows its rule line (not while collapsed), so the rule line's form is fitted again on expand
  const [box, setBox] = useState<{ track: number; row: number; chrome: number; rule: boolean } | null>(null)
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
      const rule = card.querySelector('.inst-rule') !== null
      if (Object.values(next).every(Number.isFinite)) setBox((b) => (b && b.track === next.track && b.row === next.row && Math.abs(b.chrome - next.chrome) < 0.01 && b.rule === rule ? b : { ...next, rule }))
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
  const [ringIdx, setRingIdx] = useState<number>(() => RINGS.indexOf(focus))
  // ↑/↓ in Graha preview another graha's ring; the preview goes when the focus changes (below), when the keyboard leaves
  // the field, on G and on Esc, so the field never draws a ring its companions have left (IN-kakshya §8). A table's row
  // hover previews over it.
  const [preview, setPreview] = useState<SevenPlanetId | null>(null)
  // a new focus graha moves Field's cursor ring to it and ends Graha's preview (remembered during render, React's
  // "storing information from previous renders"), so neither the readout nor the ring names a graha the selection has left
  const [ringOf, setRingOf] = useState<SevenPlanetId>(focus)
  if (ringOf !== focus) {
    setRingOf(focus)
    setRingIdx(RINGS.indexOf(focus))
    setPreview(null)
  }
  const linkG = p.link?.g !== undefined && p.link.s === undefined ? p.link.g : null
  const drawn: SevenPlanetId = (!fieldMode && (linkG ?? preview)) || focus
  const hl = hover ?? p.link
  const loupeSign = hover?.s ?? p.link?.s ?? cursorSign ?? inp.lagna?.sign ?? 0
  const ringCur = fieldMode ? (RINGS[ringIdx] ?? focus) : drawn
  // Field's readout names the hovered ring (the field's or a table's), else the keyboard's (IN-kakshya §4)
  const ringRead = hl?.g ?? ringCur
  // offered where the drawn field is at least HUB_F (the opened card is F = 600); below it the field draws rest
  const shodOffered = opened || (inPlace?.shod ?? true)
  const step: ShodStep = shodOffered ? p.step : 'rest'
  const st = useMemo<KxState>(
    () => ({ p: fieldMode ? 1 : 0, focus: drawn, selected, sign: loupeSign, ring: fieldMode ? ringRead : null, step, hl }),
    [fieldMode, drawn, selected, loupeSign, ringRead, step, hl],
  )

  const layout = useMemo(() => (box: { w: number; h: number }, gen: number) => kxBase(inp, memo(box.w, box.h, gen), kitMeasure), [inp, memo])
  const state = useMemo(() => (base: Scene) => kxState(base, inp, memo(base.w, base.h, fonts), st, kitMeasure), [inp, memo, fonts, st])

  // -- the MORPH (in place): every frame is the state at its progress; the last commits the mode
  const motion = useRef<MotionLayer>(null)
  const tweenRef = useRef<Tween<number> | null>(null)
  const svgOf = (): SVGSVGElement | null => cardRef.current?.querySelector<SVGSVGElement>('svg.inst-svg') ?? null
  const toggle = (): void => {
    setPreview(null)
    const next = !fieldMode
    const svg = svgOf()
    const layer = motion.current
    if (!holds || !svg || !layer) {
      put({ mode: next ? 'field' : 'graha' })
      return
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
    const target = next ? 1 : 0
    if (tweenRef.current && !tweenRef.current.done) {
      tweenRef.current.retarget(target)
      return
    }
    tweenRef.current = layerTween({
      verb: 'morph',
      from: fieldMode ? 1 : 0,
      to: target,
      interp: lerp,
      frame: (q) => {
        const sc = kxState(base, inp, g, at(q), kitMeasure)
        return { marks: sc.dynamic, texts: sc.text.filter((t) => !own.has(t.id)), replaces: ['dynamic'], hideTexts: shown }
      },
      commit: (q) => put({ mode: q >= 0.5 ? 'field' : 'graha' }),
      layer,
      el: svg,
    })
  }

  // -- keys (one Tab stop; arrows rove the cells; G, D, ⇧D under D29; Esc closes the opened card)
  const wantFocus = useRef(false)
  const cursorKey = `${fieldMode ? ringCur : drawn}:${cursorSign ?? loupeSign}`
  useLayoutEffect(() => {
    if (!wantFocus.current) return
    wantFocus.current = false
    cardRef.current?.querySelector<SVGElement>(`[data-key="${cursorKey}"]`)?.focus()
  })
  const moveSign = (by: number): void => {
    wantFocus.current = true
    put({ x: ((cursorSign ?? loupeSign) + by + 12) % 12 })
  }
  const moveRing = (by: number): void => {
    wantFocus.current = true
    if (fieldMode) setRingIdx((i) => Math.max(0, Math.min(RINGS.length - 1, i + by)))
    else {
      const i = RINGS.indexOf(drawn)
      setPreview(RINGS[Math.max(0, Math.min(RINGS.length - 1, i + by))] ?? null)
    }
  }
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
    { keys: ['g', 'G'], run: toggle },
    ...(shodOffered
      ? [
          { keys: ['d'], run: () => p.onStep(stepShod(step, 1)) },
          { keys: ['D'], run: () => p.onStep(stepShod(step, -1)) },
        ]
      : []),
    ...(opened ? [{ keys: ['Escape'], gated: false, run: () => put({ mode: 'graha' }) }] : []),
    ...(preview !== null
      ? [
          {
            keys: ['Escape'],
            gated: false,
            run: () => {
              wantFocus.current = true
              setPreview(null)
            },
          },
        ]
      : []),
  ]
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>): void => {
    handleInstrumentKey(e, bindings, display.ui.singleKeyShortcuts)
  }

  // -- the pointer: the cell under it, from its angle and radius (the hit rects' boxes overlap)
  const cellAt = (e: PointerEvent): KxLink | null => {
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
    const c = cellAt(e as unknown as PointerEvent)
    if (!c || c.g === undefined) return
    if (fieldMode) setRingIdx(RINGS.indexOf(c.g))
    if (c.s !== undefined) put({ x: c.s })
    p.onSelect(c.g)
  }

  // -- the cells' roles and roving focus; a linked cell is marked for the companion link (T-LINK). Each cell's rectangle
  // is its sector's oriented box (layout `cellBox`), so its keyboard ring encloses that cell, not the axis-aligned box
  // around it, which takes in the neighbouring rings and signs (IN-kakshya §8); the pointer reads the cell from its
  // angle and radius (`cellAt`)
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
      role: 'button',
      tabIndex: h.key === cursorKey ? 0 : -1,
      'aria-pressed': g === selected,
      ...{ 'data-key': h.key },
      ...(lk ? { 'data-linked': '' } : {}),
      onFocus: () => {
        if (fieldMode) setRingIdx(RINGS.indexOf(g as SevenPlanetId))
        if (s !== cursorSign) put({ x: s })
      },
    }
  }

  // -- words
  const spoken = spokenLines(av, data, { frame: frameWords(inp.orientation, inp.direction), field: fieldMode, focus: drawn, step, savVaries: inp.savVaries, cellVaries: inp.cellVaries, open: inp.open, glyph: display.av.pointGlyph }).map(n)
  const checks: CheckResult[] = data.checks.map((c) => ({ ...c, label: n(c.label), text: n(c.text), withheldText: n(c.withheldText) }))

  // -- the rule line's form (IN-kakshya §7): the first that leaves the kit's RuleLine room for the short statement, so the
  // statement never gives way to the checks or the glyph tag. Each form is tried once per width, rule line shown, fonts
  // and content (the ladder starts again at 0 when any changes); form 2 is the last.
  const glyph = display.av.pointGlyph
  const ruleKey = box?.rule ? `${bodyW}|${fonts}|${variant}|${glyph}|${checks.map((c) => `${c.label}${c.ok}`).join(',')}` : null
  const [ruleAt, setRuleAt] = useState<{ key: string; form: RuleForm }>({ key: '', form: 0 })
  const ruleForm: RuleForm = ruleAt.key === ruleKey ? ruleAt.form : 0
  const ruleNeed = ruleWidth(n(RULE_SHORT))
  useLayoutEffect(() => {
    const el = cardRef.current?.querySelector<HTMLElement>('.inst-rl-what')
    if (ruleKey === null || ruleForm === 2 || !el) return
    if (el.getBoundingClientRect().width < ruleNeed) setRuleAt({ key: ruleKey, form: ruleForm === 0 ? 1 : 2 })
  }, [ruleKey, ruleForm, ruleNeed])
  const summary = checksSummary(checks)
  const ruleChecks = ruleForm === 0 ? checks : [{ ...summary, label: n(summary.label), text: n(summary.text) }]
  const noon = useMemo(() => noonScan(chart), [chart])

  // the stepper keeps one width in every step (the title row at 1280 has about 10 px to spare): its label is the word, its
  // step in `aria-pressed`, `data-step`, the title and the field's corner caption (IN-kakshya §5)
  const shodTitle =
    step === 'rest' ? 'Śodhana: step the numerals through the focus graha’s reductions (D; ⇧D back)' : n(`Śodhana, step ${shodStepNo(step)} of 3: ${SHOD_NAME[step]} (D next; ⇧D back)`)
  const controls = (
    <>
      <Segmented
        label="Kakṣyā Field mode"
        small
        value={fieldMode ? 'field' : 'graha'}
        onChange={(v) => {
          if ((v === 'field') !== fieldMode) toggle()
        }}
        options={[
          { value: 'graha', label: 'Graha', title: 'One ring: the focus graha’s (G)' },
          { value: 'field', label: 'Field', title: holds ? 'Seven rings in place (G)' : 'Seven rings: opens the field across the row (G; Esc closes)' },
        ]}
      />
      {shodOffered ? (
        <button
          type="button"
          className={`btn small kx-shod${step === 'rest' ? '' : ' on'}`}
          aria-pressed={step !== 'rest'}
          data-step={step}
          title={shodTitle}
          onClick={(e) => p.onStep(stepShod(step, e.shiftKey ? -1 : 1))}
        >
          <Txt>Śodhana</Txt>
        </button>
      ) : null}
    </>
  )
  const note = shodOffered ? undefined : (
    <span title={`The field is under the ${HUB_F} px Śodhana needs.`}>
      <Txt>no Śodhana</Txt>
    </span>
  )
  return (
    <div ref={cardRef} className={`kx-host${opened ? ' kx-open' : ''}`} style={cardStyle}>
      <InstrumentCard
        id={KAKSHYA_ID}
        surface="ashtakavarga"
        // one string with a no-break space: the kit sets the title's runs as flex items, which drop a space at a run's
        // start (`KakṣyāField`; a request to IK, IN-kakshya §12)
        title={'Kakṣyā\u00a0Field'}
        deva="कक्ष्या"
        note={note}
        controls={controls}
        spoken={spoken}
        rule={{ what: n(RULE_WHAT), whatShort: n(RULE_SHORT), source: n(RULE_SOURCE), tags: ruleTags(variant, glyph, ruleForm < 2), checks: ruleChecks }}
        minW={KX_MIN_W}
        className="kx-card"
      >
        {failed ? (
          <Withheld check={{ ...failed, withheldText: n(failed.withheldText) }} companionWhere="beside" />
        ) : (
          <div className="kx-body" onPointerMove={onPointerMove} onPointerLeave={onPointerLeave} onClick={onClick} onBlur={onBlur}>
            {/* the hit layer's name in Latin letters (§8): `slot` is the gloss of kakṣyā, the graha its English name */}
            <MeasuredMount id={KAKSHYA_ID} label={`Slot field, ${fieldMode ? 'seven rings' : `the ${lordWords(drawn)}’s ring`}`} layout={layout} state={state} hitProps={hitProps} onKeyDown={onKeyDown} motion={motion} noon={noon} />
          </div>
        )}
      </InstrumentCard>
    </div>
  )
}
