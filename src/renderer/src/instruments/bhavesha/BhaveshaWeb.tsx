/**
 * The Bhāveśa Web card (T1-08; docs/spec/redesign/IN-bhavesha.md): Overview's third slot when its picker is on
 * `Bhāveśa`. A chart card (DESIGN §5 Chart card): r1 the slot's picker and Copy as text, r2 the readout (where the
 * chains end, OV2), the drawing at the slot's chart edge, then the rule line; its height is the chart cards', so the
 * slot row never grows. The drawing is laid out by the pure functions of ./layout and drawn through the kit's
 * MeasuredMount.
 *
 * Node focus is bhāva focus (T-LINK both ways): Enter or a click selects the bhāva in the chart the web counts from
 * (the D1, or the Candra lagna chart), whose card fills it and whose inspector opens it; a bhāva selected in any chart
 * focuses the node the D1 card would fill for it (`display.sync`: the same mapping and visibility the charts use).
 * Hovering a thread (or a node) hovers its lord, which the Grahas table marks and the web REVEALs (its threads). A focus
 * or hover change REVEALs the state's marks (opacity: `--dur-fast` in, `--dur-quick` out; instant under reduced
 * motion). Follow (`F`, or the palette's `Follow the lords’ chain`, which reaches it with single-key shortcuts off and
 * by pointer) moves a dot along the chain one hop per press (DERIVE, `--dur-explain`, `--ease-standard`; one discrete
 * step under reduced motion), each frame the state at the hop's progress, kept per tab in the bus (R-Q). The occupants
 * are listed in the companion chart's order; under an unknown time in graha order (SCOPE C80). Every figure the card
 * writes is in the display's numerals (the shared `citedNumerals`; a citation as printed, SCOPE C23). Formatting and
 * lookups only (D24).
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type SVGProps } from 'react'
import { citedNumerals } from '@shared/format'
import type { ChartResult, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { birthDayOf, birthTimeShown } from '../../components/PanchangaBlock'
import { angleFmt } from '../../components/planetFacts'
import { Icon } from '../../components/Icon'
import { Txt } from '../../components/ui'
import type { Command } from '../../shell/commands'
import { LAGNA_VARIES_TITLE } from '../../shell/identity'
import { messageNumerals } from '../../shell/warningText'
import { cellTokens, chartTokenSet } from '../../model/labels'
import { pointAbbr, pointEnglish, sanskritMode, signAbbr, signName } from '../../model/names'
import { displayZone } from '../../model/time'
import { ordinalText } from '../../model/yogas'
import { resolveDirection } from '../kit/frames'
import { useApp, useSelection, useViewCommands } from '../../state'
import { setView, useInstrumentView } from '../kit/bus'
import { firstFailure, type CheckResult } from '../kit/checks'
import { noonScan } from '../kit/format'
import { handleInstrumentKey, roveKey, rovingTabIndex } from '../kit/keys'
import { DEVA_EM, kitMeasure, wordGap } from '../kit/measure'
import { lerp, tokenMs, tween, type MotionLayer, type MotionMark, type Tween } from '../kit/motion'
import type { HitTarget, Mark, Scene, SceneText } from '../kit/scene'
import { CopyAsText } from '../ui/CopyAsText'
import { markEl, MeasuredMount, SpokenListId } from '../ui/MeasuredMount'
import { RuleLine } from '../ui/RuleLine'
import { ScriptTxt } from '../ui/ScriptTxt'
import { Withheld } from '../ui/Withheld'
import { bodyHeight, BW_MIN_W, chartEdge, layoutOf, layoutWeb, RV, stateWeb, type BwInput } from './layout'
import {
  ariaLabel,
  BHAVESHA_ID,
  BW_DEVA,
  BW_IAST,
  BW_TITLE,
  bwState,
  cardFrame,
  endsWords,
  followFromNote,
  followMode,
  followOf,
  followPath,
  followSaid,
  focusNode,
  followReadout,
  grahaBhava,
  GRAHA_ORDER_TITLE,
  followStart,
  focusLines,
  focusRoom,
  focusRung,
  followRoom,
  followPieces,
  FRAME_VARIES,
  MINI_H,
  MINI_LOOP_R,
  miniRim,
  miniWidth,
  notePlaced,
  noWebReason,
  occupantOrder,
  piecesText,
  piecesWidth,
  readoutParts,
  readoutPieces,
  readoutRung,
  restRoom,
  RO_PX,
  roWord,
  ruleWhat,
  RULE_WHAT_SHORT,
  spokenLines,
  withheldCompanion,
  type BwModel,
  type BwWords,
  type RoMeasure,
  type RoPiece,
} from './model'

const isPlanet = (c: string): c is PlanetId => (PLANET_IDS as readonly string[]).includes(c)
/** Nothing left out (one array, so a card with nothing to list keeps its spoken list). */
const NOTHING_LEFT: readonly string[] = []

/** The body's width (fractional CSS px), read in the commit so the first paint has the drawing (R-R), then observed. */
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

/**
 * The window's device pixel ratio, followed as it changes (the View menu's zoom, a display of another scale), as
 * ChartView follows it: the frame is snapped at it as the chart cards' frames are (IN-bhavesha §1). Without a window (a
 * card rendered to markup in a unit test), 1.
 */
function useDpr(): number {
  const [dpr, setDpr] = useState(() => (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1))
  useEffect(() => {
    const mq = window.matchMedia(`(resolution: ${dpr}dppx)`)
    const on = (): void => setDpr(window.devicePixelRatio || 1)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [dpr])
  return dpr
}

/**
 * The readout measured as it is set: kit/measure (the UI face, re-measured when a face loads; a Devanagari run in the
 * Devanagari face at base.css's `DEVA_EM`) and its word space at 11 px.
 */
const roMeasure = (): RoMeasure => ({ text: (t, size, weight, lang) => (lang === 'sa-Deva' ? kitMeasure(t, size * DEVA_EM, weight, 'deva') : kitMeasure(t, size, weight)), gap: wordGap(RO_PX) })

/**
 * A bhāva as the readout draws it: its numeral in a 1.5 px inked rim, as the web draws a terminal (a loop for a lord at
 * home), and its numeral for a screen reader (the drawing is hidden from it), so the readout is said with every bhāva.
 * A loop is said `lord at home` unless the visible words beside it say so (`home`: the follow's end at rung 0). The
 * bhāva a follow stands on (`cur`) has the accent rim, as the drawing rings it.
 */
function MiniNode({ label, loop, home, cur }: { label: string; loop?: boolean | undefined; home?: boolean | undefined; cur?: boolean | undefined }): React.JSX.Element {
  const mx = roMeasure()
  const w = miniRim(label, mx)
  const R = MINI_H / 2
  const rl = MINI_LOOP_R
  const cx = w - R
  const dd = R + rl - 2.5
  const W = miniWidth(label, mx, loop)
  let lp: ReactNode = null
  if (loop) {
    const lc = [cx + dd, R] as const
    const a = (dd * dd + R * R - rl * rl) / (2 * dd)
    const hh = Math.sqrt(R * R - a * a)
    const P1 = [cx + a, R - hh] as const
    const P2 = [cx + a, R + hh] as const
    const ang = Math.atan2(P2[1] - lc[1], P2[0] - lc[0]) - 2 * Math.asin(3.2 / (2 * rl))
    const Bp = [lc[0] + rl * Math.cos(ang), lc[1] + rl * Math.sin(ang)] as const
    const ax = [P2[0] - Bp[0], P2[1] - Bp[1]]
    const l = Math.hypot(ax[0]!, ax[1]!) || 1
    const nn = [-ax[1]! / l, ax[0]! / l]
    const f = (v: number): string => (Math.round(v * 100) / 100).toString()
    lp = (
      <>
        <path className="bw-mn-l" d={`M${f(P1[0])} ${f(P1[1])}A${rl} ${rl} 0 1 1 ${f(Bp[0])} ${f(Bp[1])}`} />
        <path className="bw-mn-h" d={`M${f(P2[0])} ${f(P2[1])}L${f(Bp[0] + (nn[0]! * 2.6) / 2)} ${f(Bp[1] + (nn[1]! * 2.6) / 2)}L${f(Bp[0] - (nn[0]! * 2.6) / 2)} ${f(Bp[1] - (nn[1]! * 2.6) / 2)}Z`} />
      </>
    )
  }
  return (
    <>
      <svg className="bw-mn" width={W} height={MINI_H} viewBox={`0 0 ${W} ${MINI_H}`} aria-hidden="true">
        <rect className={cur ? 'bw-mn-r bw-mn-cur' : 'bw-mn-r'} x={0.75} y={0.75} width={w - 1.5} height={MINI_H - 1.5} rx={(MINI_H - 1.5) / 2} />
        <text className="bw-mn-t" x={w / 2} y={11.1} textAnchor="middle">
          {label}
        </text>
        {lp}
      </svg>
      <span className="visually-hidden">{loop && !home ? `${label}, lord at home` : label}</span>
    </>
  )
}

/** The arrow and the exchange mark, drawn (Inter has no → or ⇄), with their words for a screen reader. */
const Arrow = (): React.JSX.Element => (
  <>
    <svg className="bw-i" width={10} height={10} viewBox="0 0 10 10" aria-hidden="true">
      <path d="M1 5h7.2M5.6 2.4 8.2 5 5.6 7.6" />
    </svg>
    <span className="visually-hidden"> to </span>
  </>
)
const ExMark = (): React.JSX.Element => (
  <>
    <svg className="bw-i" width={11} height={10} viewBox="0 0 11 10" aria-hidden="true">
      <path d="M1 3h8M7.2 1.2 9 3 7.2 4.8M10 7H2M3.8 5.2 2 7l1.8 1.8" />
    </svg>
    <span className="visually-hidden"> and </span>
  </>
)
const Sep = (): React.JSX.Element => <span className="bw-sep">·</span>

/** The readout's pieces as drawn: words (a Sanskrit word in its run's `lang`), mini nodes, the drawn marks, the separator. */
function Pieces({ ps, num }: { ps: readonly RoPiece[]; num: (n: number | string) => string }): React.JSX.Element {
  return (
    <>
      {ps.map((p, i) =>
        p.k === 'w' ? (
          <span key={i} lang={p.lang}>
            {p.t}
          </span>
        ) : p.k === 'n' ? (
          <MiniNode key={i} label={num(p.h)} loop={p.loop} home={p.home} cur={p.cur} />
        ) : p.k === 'arrow' ? (
          <Arrow key={i} />
        ) : p.k === 'ex' ? (
          <ExMark key={i} />
        ) : (
          <Sep key={i} />
        ),
      )}
    </>
  )
}

/**
 * The readout (r2): where the chains end, drawn as the web draws them, at the first rung that fits (never an
 * ellipsis); during a follow, the chain so far and, at its end, its terminal (IN-bhavesha §4; T1-08 Motion: "at a
 * terminal cycle the readout announces it"); with a bhāva focused whose focus line the key has no corner for, that
 * line. After it, the note of what the drawing left out (`left`), at the first of the kit's rungs that fits beside
 * it, else `+N`: the readout sets its rung in the room less the separator and `+N`, so it gives way first (SCOPE C21,
 * C64: a label that cannot be placed is listed in words, never dropped), or in the room less `N not drawn` where it
 * would end in a figure there (C86: no drawn `+N` after a figure, `noteRoom`) or, at rest, where a rung that fits there
 * states as much (`restRoom`). A note short of its words has them beside it for a screen reader, so `+1` is never heard
 * as an addend to the readout's count.
 */
function Readout({ m, w, room, follow, focusLine, left }: { m: BwModel; w: BwWords; room: number; follow: { start: number; hops: number } | null; focusLine: FocusLine | null; left: readonly string[] }): React.JSX.Element {
  const mx = roMeasure()
  const focused = focusLine && !follow ? focusLine : null
  const inner = focused ? focusRoom(focused.lines, left, room, w.num, mx) : follow ? followRoom(followReadout(m, follow.start, follow.hops), left, room, w.num, mx) : restRoom(m, left, room, w.num, mx)
  const used = focused ? focusWidth(focused.lines, inner, mx) : chainWidth(m, w, inner, follow, mx)
  const note = notePlaced(left, room, used, w.num, mx)
  return (
    <>
      {focused ? <FocusReadout {...focused} room={inner} /> : <ChainReadout m={m} w={w} room={inner} follow={follow} />}
      {note && (
        <>
          {used > 0 && <Sep />}
          <span className="bw-left" title={note.title} data-rung={note.rung} data-left={left.length} {...(note.rung > 0 ? { 'aria-hidden': true } : {})}>
            {note.text}
          </span>
          {note.rung > 0 && <span className="visually-hidden">{note.title}</span>}
        </>
      )}
    </>
  )
}

/**
 * Says, before the paint, which focused bhāva the scene just drawn left its focus line unplaced for (null: none), and
 * what it left out for want of room, so the readout and its note say them in the same frame.
 */
function SceneReport({ at, left, report }: { at: number | null; left: readonly string[]; report: (h: number | null, left: readonly string[]) => void }): null {
  useLayoutEffect(() => report(at, left), [at, left, report])
  return null
}

/** The focus line's drawn width in a room (0 where no wording fits). */
function focusWidth(lines: readonly string[], room: number, mx: RoMeasure): number {
  const rung = focusRung(lines, room, mx)
  return rung < 0 ? 0 : roWord(lines[rung] ?? '', mx)
}

/**
 * A focus line the key has no corner for (`lines`: its wordings, the key's, with the graha's abbreviation), and the same
 * wordings with the graha named in full (`said`), which a screen reader is given: it says `Sa` as a syllable, as the
 * spoken list's line knows (model `spokenLines`).
 */
interface FocusLine {
  h: number
  lines: readonly string[]
  said: readonly string[]
}

/**
 * The focus line in the readout's place, at its longest wording that fits (the key's wordings), drawn with the graha's
 * abbreviation and said with its name (IN-bhavesha §4); where none fits (a room under the card's least width) the line
 * is left empty, never cut, its words in its title and the spoken list.
 */
function FocusReadout({ h, lines, said, room }: FocusLine & { room: number }): React.JSX.Element {
  const mx = roMeasure()
  const rung = focusRung(lines, room, mx)
  const text = rung < 0 ? '' : (lines[rung] ?? '')
  return (
    <span className="bw-ro" title={lines[0]} data-rung={rung} data-text={text} data-w={(Math.round(roWord(text, mx) * 10) / 10).toString()} data-focus={h}>
      {text && (
        <>
          <span aria-hidden="true">{text}</span>
          <span className="visually-hidden">{said[rung]}</span>
        </>
      )}
    </span>
  )
}

/** The chain readout's pieces at a rung: at rest, or the follow's. */
function chainPieces(m: BwModel, w: BwWords, follow: { start: number; hops: number } | null): (r: number) => readonly RoPiece[] {
  const parts = readoutParts(m)
  const fr = follow ? followReadout(m, follow.start, follow.hops) : null
  return (r) => (fr ? followPieces(fr, r, w.num) : readoutPieces(parts, r, w.num))
}

/** The chain readout's drawn width in a room (0 where no rung fits). */
function chainWidth(m: BwModel, w: BwWords, room: number, follow: { start: number; hops: number } | null, mx: RoMeasure): number {
  const piecesAt = chainPieces(m, w, follow)
  const rung = readoutRung(piecesAt, room, w.num, mx)
  return rung < 0 ? 0 : piecesWidth(piecesAt(rung), w.num, mx)
}

/**
 * Where the chains end, or the follow's chain (the readout's two ladders), at the first rung that fits; where none fits
 * the line is left empty, never cut and never clamped to a rung wider than its room, its words kept in its title, the
 * spoken list and Copy as text.
 */
function ChainReadout({ m, w, room, follow }: { m: BwModel; w: BwWords; room: number; follow: { start: number; hops: number } | null }): React.JSX.Element {
  const piecesAt = useMemo(() => chainPieces(m, w, follow), [m, w, follow])
  const mx = roMeasure()
  const rung = readoutRung(piecesAt, room, w.num, mx)
  const ps = rung < 0 ? [] : piecesAt(rung)
  // the width the ladder counted for the rung it drew (the e2e holds the drawn line to it)
  const counted = (Math.round(piecesWidth(ps, w.num, mx) * 10) / 10).toString()
  const title = follow ? followSaid(m, follow.start, follow.hops, w) : endsWords(m, w)
  return (
    <span className="bw-ro" title={title} data-rung={rung} data-text={piecesText(ps, w.num)} data-w={counted} {...(follow ? { 'data-follow': follow.start } : {})}>
      <Pieces ps={ps} num={w.num} />
    </span>
  )
}

/** The follow in progress: the chain, the hops taken. */
interface Follow {
  path: readonly number[]
  hops: number
}

/** A state's REVEALed marks and texts, each keyed by what it draws (a mark two states share is not REVEALed again). */
interface Revealed {
  marks: Map<string, Mark>
  texts: Map<string, SceneText>
}
const markKey = (m: Mark): string => JSON.stringify(markEl(m))
const textKey = (t: SceneText): string => `${t.id} ${t.text} ${t.x} ${t.y}`
function revealedOf(scene: Scene): Revealed {
  return {
    marks: new Map(scene.dynamic.filter((m) => m.cls.split(' ').includes(RV)).map((m) => [markKey(m), m])),
    texts: new Map(scene.text.filter((t) => t.data?.rv !== undefined).map((t) => [textKey(t), t])),
  }
}
const SVG_NS = 'http://www.w3.org/2000/svg'
/** A REVEALed mark or text of the last state as a node, to fade out where it stood (REVEAL out). */
function ghostOf(x: { m: Mark } | { t: SceneText }): Element {
  if ('m' in x) {
    const e = markEl(x.m)
    const node = document.createElementNS(SVG_NS, e.tag)
    for (const [k, v] of Object.entries(e.attrs)) node.setAttribute(k, v)
    return node
  }
  const node = document.createElementNS(SVG_NS, 'text')
  node.setAttribute('x', String(x.t.x))
  node.setAttribute('y', String(x.t.y))
  node.setAttribute('class', x.t.cls)
  node.setAttribute('text-anchor', x.t.anchor)
  node.setAttribute('style', `font-size:${x.t.size}px;font-weight:${x.t.weight}`)
  node.textContent = x.t.text
  return node
}

/**
 * REVEAL (INSTRUMENTS §1.6) between two states drawn over one base: the marks and texts new to `now` fade in
 * (`--dur-fast`, `--ease-enter`), and those `last` drew that `now` does not fade out where they stood (`--dur-quick`,
 * `--ease-exit`, in the drawing's motion layer, under the words, removed when done). Opacity only; nothing under
 * reduced motion, whose durations are 0.
 */
function reveal(svg: SVGSVGElement, last: Revealed, now: Scene, el: HTMLElement): void {
  const inMs = tokenMs('fast', el)
  const outMs = tokenMs('quick', el)
  const css = getComputedStyle(el)
  const ease = (n: 'enter' | 'exit'): string => css.getPropertyValue(`--ease-${n}`).trim() || 'linear'
  const fresh = revealedOf(now)
  const dyn = svg.querySelector('[data-layer="dynamic"]')?.children
  const txt = svg.querySelector('[data-layer="text"]')?.children
  const motion = svg.querySelector('[data-layer="motion"]')
  if (inMs > 0) {
    now.dynamic.forEach((m, i) => {
      if (fresh.marks.has(markKey(m)) && !last.marks.has(markKey(m))) dyn?.[i]?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: inMs, easing: ease('enter') })
    })
    now.text.forEach((t, i) => {
      if (fresh.texts.has(textKey(t)) && !last.texts.has(textKey(t))) txt?.[i]?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: inMs, easing: ease('enter') })
    })
  }
  if (outMs <= 0 || !motion) return
  const gone = [...[...last.marks].filter(([k]) => !fresh.marks.has(k)).map(([, m]) => ({ m })), ...[...last.texts].filter(([k]) => !fresh.texts.has(k)).map(([, t]) => ({ t }))]
  for (const g of gone) {
    const node = ghostOf(g)
    motion.appendChild(node)
    const done = (): void => node.remove()
    node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: outMs, easing: ease('exit'), fill: 'forwards' }).finished.then(done, done)
  }
}

/** A date, in either numerals (`1980-03-16`): never parted at its hyphens. */
const DATE = /[0-9\u0966-\u096F]{4}-[0-9\u0966-\u096F]{2}-[0-9\u0966-\u096F]{2}/g
/** The reason line's kept runs: a date, and each clause of a parenthesis (`Aq until 20:04`, `Pi after`, `Ge to Cn`). */
const KEPT_REASON = /[0-9\u0966-\u096F]{4}-[0-9\u0966-\u096F]{2}-[0-9\u0966-\u096F]{2}|\([^()]*\)/g

/**
 * A text that wraps only between its kept runs (IN-bhavesha §9: never a figure parted from its word): each match of
 * `keep` is one unbreakable run (`.bw-nw`); a parenthesis is kept clause by clause, each with its bracket or comma, and
 * may break between its clauses. Its IAST words tagged as `Txt` tags them.
 */
function Kept({ text, keep }: { text: string; keep: RegExp }): React.JSX.Element {
  const runs: { t: string; keep: boolean }[] = []
  let at = 0
  for (const g of text.matchAll(keep)) {
    if (g.index > at) runs.push({ t: text.slice(at, g.index), keep: false })
    if (g[0].startsWith('(')) {
      const cl = g[0].slice(1, -1).split(', ')
      cl.forEach((c, i) => {
        runs.push({ t: `${i === 0 ? '(' : ''}${c}${i === cl.length - 1 ? ')' : ','}`, keep: true })
        if (i < cl.length - 1) runs.push({ t: ' ', keep: false })
      })
    } else runs.push({ t: g[0], keep: true })
    at = g.index + g[0].length
  }
  if (at < text.length) runs.push({ t: text.slice(at), keep: false })
  return (
    <>
      {runs.map((r, i) =>
        r.keep ? (
          <span key={i} className="bw-nw">
            <Txt>{r.t}</Txt>
          </span>
        ) : (
          <Txt key={i}>{r.t}</Txt>
        ),
      )}
    </>
  )
}

export function BhaveshaWeb({ chart, tabId, picker, shed = 0 }: { chart: ChartResult; tabId: string | null; picker: ReactNode; shed?: number }): React.JSX.Element {
  const { display, mode } = useApp()
  const { selection, select, hover, setHover } = useSelection()
  // the class words in the label mode's Sanskrit script (SCOPE W1: the Yogas list's names)
  const st = useMemo(() => bwState(chart, sanskritMode(mode)), [chart, mode])
  const numerals = display.format.numerals
  // the companion chart's tokens (the D1, or the Candra lagna chart under the Moon's reference), whose cells the web's
  // occupants are listed in the order of with the time known (T-EQ); under an unknown time, graha order (SCOPE C80)
  const moonRef = st.kind === 'web' && st.m.reference === 'moon'
  const timeUnknown = !!chart.unknownTime
  const companion = useMemo(() => chartTokenSet(chart, 'D1', moonRef ? 'moon' : 'lagna', display), [chart, moonRef, display])
  const words = useMemo<BwWords>(
    () => ({
      name: (p) => pointEnglish(p),
      abbr: (p) => pointAbbr(p, display),
      num: (n) => citedNumerals(String(n), numerals),
      ord: (n) => ordinalText(n, numerals),
      sign: (s) => signName(s, mode),
      order: occupantOrder(timeUnknown, (sign) => (companion ? cellTokens(companion, sign + 1, display.labels.order).map((t) => t.point) : [])),
      orderTitle: timeUnknown ? GRAHA_ORDER_TITLE : null,
    }),
    [display, numerals, companion, timeUnknown, mode],
  )
  const dir = resolveDirection(display.chartStyle, display.wheel.direction)
  // the card's ids are its tab's (one web to a tab), so a new mount draws the DOM the last one drew (T-MOTION's cold
  // render is a real mount, IN-bhavesha §5); React's own id where there is no tab
  const ownId = useId()
  const idBase = tabId === null ? ownId : `bw-${tabId}`
  const hid = `${idBase}-h`
  const spokenId = `${idBase}-spoken`
  // the drawing is the chart cards' stage (IN-bhavesha §1): s + 2 wide, centred in the slot, under a heading as wide,
  // so its frame stands on the D1 and Candra frames' device pixels; the body is measured at the slot's width
  const [bodyRef, width] = useWidth()
  const dpr = useDpr()
  const s = width === null ? null : chartEdge(width)
  const box = useMemo(() => (s !== null ? { w: s + 2, h: bodyHeight(s) } : null), [s])
  const m = st.kind === 'web' ? st.m : null
  // the checks in the display's numerals (`12 threads`, their words and a failure's figures), as the rule line and
  // Withheld show them
  const checks = useMemo(() => (m ? m.checks.map((c): CheckResult => ({ ...c, label: words.num(c.label), text: words.num(c.text), withheldText: words.num(c.withheldText) })) : []), [m, words])
  const failed = m ? firstFailure(checks) : null
  const inp = useMemo<BwInput | null>(() => (m ? { m, w: words, dir } : null), [m, words, dir])

  // the chart the web counts from (the D1, or the Candra lagna chart); a house selection focuses the node of the sign that
  // chart fills for it, by the charts' own rules (display.sync: the house mapping, and whether a selection made in
  // another chart is shown here)
  const chartId = m?.reference === 'moon' ? 'ov-moon' : 'ov-D1'
  const refSign = m?.rows[0]?.sign ?? 0
  const sync = display.sync
  const focus = useMemo(() => (m ? focusNode(selection, refSign, chartId, sync) : null), [m, selection, chartId, refSign, sync])
  const graha = selection?.kind === 'graha' ? selection.code : null
  const hovered = hover?.kind === 'graha' && isPlanet(hover.code) ? hover.code : null

  const view = useInstrumentView(tabId, BHAVESHA_ID)
  const fo = useMemo(() => (m ? followOf(m, view.mode) : null), [m, view.mode])
  const follow = useMemo<Follow | null>(() => (m && fo ? { path: followPath(m, fo.start), hops: fo.hops } : null), [m, fo])

  const layout = useCallback((b: { w: number; h: number }) => layoutWeb(inp!, { ...b, dpr }, kitMeasure), [inp, dpr])
  const state = useCallback((base: Scene) => stateWeb(base, inp!, { focus, hover: hovered, follow }, kitMeasure), [inp, focus, hovered, follow])

  // roving focus over the twelve nodes (one Tab stop), kept on the focused bhāva, else a selected graha's (IN-bhavesha §6):
  // a selection made elsewhere (the table, a chart, the inspector) moves the stop, so Tab returns to it
  const [cur, setCur] = useState(0)
  const anchor = m ? (focus ?? (graha !== null ? grahaBhava(m, graha) : null)) : null
  const [anchored, setAnchored] = useState<number | null>(null)
  if (anchor !== anchored) {
    setAnchored(anchor)
    if (anchor !== null) setCur(anchor - 1)
  }
  const root = useRef<HTMLElement>(null)
  const focusHit = (i: number): void => root.current?.querySelector<SVGElement>(`svg.inst-svg [data-hit="h${i + 1}"]`)?.focus()
  const pick = (h: number): void => {
    if (!m) return
    select(focus === h ? null : { kind: 'house', h, chartId, lagnaSign: refSign + 1 })
  }

  // Follow: one hop per press; past the chain's end it starts again (from the focused bhāva, a selected graha's, or 1)
  const motion = useRef<MotionLayer>(null)
  const running = useRef<{ t: Tween<number> | null; handoff: boolean } | null>(null)
  /** The scene last drawn (its layout's threads are what the dot runs along). */
  const drawn = useRef<Scene | null>(null)
  /**
   * A hop pressed in this card, to be moved (a follow restored from the tab, as on a view switch, is drawn at rest);
   * `again`: a press past the chain's end that starts the same follow over.
   */
  const pressed = useRef<{ again: boolean; note: string | null } | null>(null)
  // a press that starts over the follow already on the bus (a chain of one hop: a lord at home, or the bhāva its lord
  // occupies): the mode does not change, so this count moves the hop
  const [restarts, setRestarts] = useState(0)
  const [said, setSaid] = useState('')
  const saidNow = useRef('')
  /** The live region says a hop; words it already holds are cleared first, so they are said again. */
  const announce = useCallback((t: string): void => {
    if (saidNow.current === t) {
      saidNow.current = ''
      setSaid('')
      requestAnimationFrame(() => {
        saidNow.current = t
        setSaid(t)
      })
      return
    }
    saidNow.current = t
    setSaid(t)
  }, [])
  // a hop whose dot is still running: the readout and the live region say the follow it left until the dot arrives
  // (the prototype announces a hop at its end); null at rest, or under reduced motion, where a hop is one step
  const [hopping, setHopping] = useState<{ start: number; hops: number; from: { start: number; hops: number } | null } | null>(null)
  // the follow the readout shows: the one on the bus, or while its hop runs the one it left
  const shownFo = hopping && fo && hopping.start === fo.start && hopping.hops === fo.hops ? hopping.from : fo
  const step = (): void => {
    if (!m || !tabId || failed) return
    const going = fo !== null && fo.hops < followPath(m, fo.start).length - 1
    const next = fo && going ? { start: fo.start, hops: fo.hops + 1 } : { start: followStart(m, focus, graha), hops: 1 }
    // past the chain's end, the same follow again (its words say so); where the mode stays as it is, the count moves it
    const again = fo !== null && !going && fo.start === next.start
    // why it starts at 1 though a graha is selected (the Lagna, undetermined under an unknown time), said with its start
    const note = next.start === followStart(m, focus, graha) ? followFromNote(m, focus, graha) : null
    pressed.current = { again, note }
    if (fo && next.start === fo.start && next.hops === fo.hops) setRestarts((n) => n + 1)
    setView(tabId, BHAVESHA_ID, { mode: followMode(next.start, next.hops) })
    // (a press while a hop runs hands it over: the next hop starts from that one's end, which the readout then shows)
    if (tokenMs('explain', root.current ?? undefined) > 0) setHopping({ ...next, from: fo })
    else announce(followSaid(m, next.start, next.hops, words, again, note))
  }
  const rest = (): void => {
    if (tabId && view.mode !== undefined) setView(tabId, BHAVESHA_ID, { mode: undefined })
    else if (focus !== null) select(null)
    setHopping(null)
    saidNow.current = ''
    setSaid('')
  }
  // a selection made during a follow (a node clicked here, a bhāva or graha in a companion) ends it, so the web draws
  // that focus and the next F starts from it (T1-08 Interaction); a follow restored from the tab is kept (R-Q)
  const lastSel = useRef(selection)
  useLayoutEffect(() => {
    if (lastSel.current === selection) return
    lastSel.current = selection
    if (tabId && view.mode !== undefined) {
      running.current?.t?.cancel()
      setView(tabId, BHAVESHA_ID, { mode: undefined })
    }
  }, [selection, tabId, view.mode])
  // the hop's motion (DERIVE): each frame is the state at the hop's progress (the dot running the thread, the thread
  // drawn in behind it), from the state the hop left (drawn before the first paint) to the committed state at the new
  // hop. A press past the chain's end starts again: the old chain's marks (its travelled threads, their words'
  // knock-outs, its ring) fade out over the first hop, as the prototype's ghost, so the hop starts from what is on
  // screen. Under reduced motion the hop is one discrete step. A hop pressed while one runs hands the layer over.
  const lastFollow = useRef<Follow | null>(null)
  useLayoutEffect(() => {
    const prev = lastFollow.current
    lastFollow.current = follow
    const press = pressed.current
    if (!press) return
    pressed.current = null
    const layer = motion.current
    const L = drawn.current ? layoutOf(drawn.current) : undefined
    const el = root.current ?? undefined
    if (!follow || !inp || tokenMs('explain', el) <= 0) return
    if (!layer || !L) {
      // nothing drawn to move along: the hop is said at once, as under reduced motion
      setHopping(null)
      announce(followSaid(inp.m, follow.path[0]!, follow.hops, inp.w, press.again, press.note))
      return
    }
    const ghost = prev && follow.hops === 1 ? stateWeb(L.base, inp, { focus: null, follow: { ...prev, p: 1 } }, kitMeasure).dynamic : []
    const frameAt = (p: number): { marks: MotionMark[] } => ({
      marks: [...(p < 1 ? ghost.map((x) => ({ ...x, opacity: 1 - p })) : []), ...stateWeb(L.base, inp, { focus: null, follow: { ...follow, p } }, kitMeasure).dynamic],
    })
    if (running.current) {
      running.current.handoff = true
      running.current.t?.cancel()
    }
    const run: { t: Tween<number> | null; handoff: boolean } = { t: null, handoff: false }
    layer.draw(frameAt(0))
    run.t = tween({
      verb: 'explain',
      from: 0,
      to: 1,
      interp: lerp,
      draw: (p) => layer.draw(frameAt(p)),
      commit: () => {
        layer.settle(() => undefined)
        // the dot has arrived: the readout and the live region say the hop
        setHopping(null)
        announce(followSaid(inp.m, follow.path[0]!, follow.hops, inp.w, press.again, press.note))
      },
      onFrame: (ms) => layer.frame(ms),
      onCancel: () => {
        if (!run.handoff) {
          layer.settle(() => undefined)
          setHopping(null)
        }
      },
      ...(el ? { el } : {}),
    })
    running.current = run
    // `restarts`: a press that starts over the follow on the bus moves the hop though the follow is the same
  }, [follow, inp, restarts, announce])
  useEffect(() => () => running.current?.t?.cancel(), [])

  // Follow from the palette (IN-bhavesha §6): with single-key shortcuts off (D29) and by pointer (the toolbar's palette)
  const stepRef = useRef(step)
  useLayoutEffect(() => {
    stepRef.current = step
  })
  const followTitle = !fo ? 'Follow the lords’ chain' : fo.hops < (follow?.path.length ?? 0) - 1 ? 'Follow the lords’ chain: the next hop' : 'Follow the lords’ chain again'
  const followCmds = useMemo<Command[]>(
    () =>
      m && tabId && !failed
        ? [
            {
              id: 'bhavesha.follow',
              group: 'Commands',
              title: followTitle,
              detail: fo ? `from bhāva ${words.num(fo.start)}` : BW_TITLE,
              keywords: ['bhavesha', 'bhāveśa', 'follow', 'chain', 'lords', 'hop', 'restart'],
              icon: 'target',
              run: () => stepRef.current(),
            },
          ]
        : [],
    [m, tabId, failed, followTitle, fo, words],
  )
  useViewCommands('bhavesha', followCmds)

  // REVEAL: a focus or hover change over the same base fades the state's marks in and the last ones out; a follow (its
  // own motion), a new base (a resize, a new chart) or the first drawing is shown as it is
  const shown = useRef<{ scene: Scene; rv: Revealed; follow: boolean } | null>(null)
  useLayoutEffect(() => {
    const now = drawn.current
    const last = shown.current
    if (!now || last?.scene === now) return
    shown.current = { scene: now, rv: revealedOf(now), follow: follow !== null }
    const svg = root.current?.querySelector<SVGSVGElement>('svg.inst-svg')
    if (!last || !svg || !root.current || last.follow || follow !== null || layoutOf(last.scene)?.base !== layoutOf(now)?.base) return
    reveal(svg, last.rv, now, root.current)
  })

  const onDrawingKey = (e: KeyboardEvent<SVGSVGElement>): void => {
    const j = roveKey(e, cur, 12)
    if (j !== null) {
      setCur(j)
      focusHit(j)
      return
    }
    if ((e.key === 'Enter' || e.key === ' ') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault()
      e.stopPropagation()
      pick(cur + 1)
    }
  }
  const onCardKey = (e: KeyboardEvent<HTMLElement>): void => {
    // the card's heading holds other widgets (the slot's picker with its ⌄ menu, Copy as text): a key typed there is
    // theirs, so F and Esc act only from the drawing and the card (IN-bhavesha §6)
    if (e.target instanceof Element && e.target.closest('.chart-h')) return
    handleInstrumentKey(
      e,
      [
        { keys: ['f', 'F'], run: step },
        ...(view.mode !== undefined || focus !== null ? [{ keys: ['Escape'], gated: false, run: rest }] : []),
      ],
      display.ui.singleKeyShortcuts,
    )
  }

  const hitProps = (h: HitTarget): SVGProps<SVGRectElement> => {
    const i = Number(h.data?.h ?? 1) - 1
    const lord = String(h.data?.lord ?? '')
    return {
      tabIndex: rovingTabIndex(i, cur),
      role: 'button',
      'aria-pressed': focus === i + 1,
      onFocus: () => setCur(i),
      onMouseEnter: () => setHover(isPlanet(lord) ? { kind: 'graha', code: lord } : null),
      onMouseLeave: () => setHover(null),
      onClick: () => {
        setCur(i)
        pick(i + 1)
      },
    }
  }
  // what the drawn scene reports (SCOPE C21): the focused bhāva whose focus line it found no corner for (the readout then
  // says it), and what it left out for want of room (the readout's note lists it), for the model it drew
  const [unplacedAt, setUnplacedAt] = useState<number | null>(null)
  const [leftOf, setLeftOf] = useState<{ m: BwModel; left: readonly string[] } | null>(null)
  const report = useCallback(
    (at: number | null, left: readonly string[]) => {
      setUnplacedAt(at)
      if (m) setLeftOf((x) => (x && x.m === m && x.left.join('\n') === left.join('\n') ? x : { m, left }))
    },
    [m],
  )
  const left = leftOf && leftOf.m === m && !failed ? leftOf.left : NOTHING_LEFT
  const focusLine = useMemo<FocusLine | null>(() => (m && focus !== null && unplacedAt === focus && !fo ? { h: focus, lines: focusLines(m, focus, words), said: focusLines(m, focus, { ...words, abbr: words.name }) } : null), [m, focus, unplacedAt, fo, words])
  // the threads' pointer bands (pointer only, never a Tab stop): hovering one hovers its lord
  const overlay = (scene: Scene): ReactNode => {
    drawn.current = scene
    const L = layoutOf(scene)
    if (!L) return null
    const unplaced = focus !== null && !follow && (scene.counts.focusLineUnplaced ?? 0) > 0 ? focus : null
    return (
      <g className="bw-bands" aria-hidden="true">
        <SceneReport at={unplaced} left={L.left} report={report} />
        {[...L.threads.values()].map((t) => {
          const k = Math.max(2, Math.round(t.pts.length * 0.2))
          const mid = t.pts.slice(k, t.pts.length - k)
          return (
            <path
              key={t.x}
              className="bw-band"
              data-x={t.x}
              d={`M${mid.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('L')}`}
              onMouseEnter={() => setHover({ kind: 'graha', code: t.lord })}
              onMouseLeave={() => setHover(null)}
            />
          )
        })}
      </g>
    )
  }

  // the kit's noon scan (a mean node's daily motion holds all day and is printed as known: the kit leaves it out, C15)
  const noon = useMemo(() => noonScan(chart, angleFmt(display), display.labels.script === 'hi' ? 'hi' : 'en', mode), [chart, display, mode])
  // with no table under an unknown time: why (each graha whose sign the day does not hold; the Moon's signs on the
  // birth day's clock; formatting only)
  const reason = useMemo(() => {
    if (st.kind !== 'banner') return null
    const zone = displayZone(chart.input, chart.time, display)
    const at = { zone, day: birthDayOf(chart, zone), countryCode: chart.input.place.countryCode, time: chart.time }
    return noWebReason(
      chart,
      (s) => signAbbr(s, display.labels.script),
      (jd) => {
        const t = birthTimeShown(jd, at, display)
        return t.plus ? `${t.time} ${t.plus}` : t.time
      },
      pointEnglish,
    )
  }, [st, chart, display])
  // the banner's words with their figures in the display's numerals, as the S1 banner writes the engine's message
  const banner = st.kind === 'banner' ? messageNumerals(st.text, numerals) : null
  // the spoken list (and Copy as text); a focus line the key has no corner for, and what the drawing left out, are in
  // it too (SCOPE C21)
  const spoken = useMemo(() => (m ? spokenLines(m, words, focusLine ? focusLine.h : null, left) : banner !== null ? [`${BW_TITLE}: ${banner}`, ...(reason ? [reason] : [])] : []), [m, banner, words, reason, focusLine, left])
  const frame = cardFrame(st, !!chart.unknownTime)
  const style = box ? { height: `${box.h}px` } : undefined
  // the heading as wide as the stage, as a chart card's (chart.css `.chart-h`)
  const cardStyle = box ? ({ '--chart-w': `${box.w}px` } as CSSProperties) : undefined
  return (
    <section ref={root} className="panel slot ov-bw" data-inst={BHAVESHA_ID} data-min-w={BW_MIN_W} aria-labelledby={hid} onKeyDown={onCardKey} style={cardStyle}>
      <h2 className="visually-hidden" id={hid}>
        {BW_TITLE}
      </h2>
      <div className="chart-h">
        <div className="r1 inst-h">
          {/* the chips-mode slot's r1 (Overview `switcher`): the picker, then the name in IAST with its Devanagari gloss,
              which the compact tier drops; where the row is short of room the gloss, then the name, go before a chip
              folds (`shed`: the name repeats the checked chip; IN-bhavesha §1) */}
          <span className="vname" data-shed={shed}>
            {picker}
            <span className="vn-grow" />
            {shed < 2 && (
              <span className="vn bw-vn" title={`${BW_IAST} ${BW_DEVA} · ${frame}`}>
                <span lang="sa-Latn">{BW_IAST}</span>
                {shed < 1 && (
                  <span className="deva" lang="sa-Deva">
                    {BW_DEVA}
                  </span>
                )}
              </span>
            )}
          </span>
          <CopyAsText name={BW_TITLE} lines={spoken} />
        </div>
        <div className="r2">
          {m && box && <Readout m={m} w={words} room={box.w} follow={failed ? null : shownFo} focusLine={failed ? null : focusLine} left={left} />}
          {/* no table: the frame the card holds in r2's place, as the prototype's caption (IN-bhavesha §9) */}
          {st.kind === 'banner' && (
            <p className="bw-cap">
              {frame.endsWith(FRAME_VARIES) ? (
                <>
                  {frame.slice(0, -FRAME_VARIES.length)}
                  <span className="vy" title={LAGNA_VARIES_TITLE}>
                    {FRAME_VARIES}
                  </span>
                </>
              ) : (
                frame
              )}
            </p>
          )}
        </div>
      </div>
      <div ref={bodyRef} className={st.kind === 'banner' ? 'bw-body bw-none inst-b' : 'bw-body inst-b'} style={style}>
        {st.kind === 'banner' ? (
          <div className="empty-well bw-well" role="status">
            <Icon name="clock" size={14} />
            <div>
              <p className="bw-banner">
                <Kept text={banner ?? ''} keep={DATE} />
              </p>
              {reason && (
                <p className="bw-banner bw-why">
                  <Kept text={reason} keep={KEPT_REASON} />
                </p>
              )}
            </div>
          </div>
        ) : failed ? (
          <Withheld check={failed} companionWhere={withheldCompanion(m!)} />
        ) : (
          box &&
          inp && (
            // the spoken list is the drawing's details (`aria-details`), a list a screen reader reaches line by line;
            // never its description, which the browser flattens and cuts after about a hundred nodes (IK.md §11)
            <div className="bw-stage" style={{ width: `${box.w}px`, height: `${box.h}px` }}>
              <SpokenListId value={spokenId}>
                <MeasuredMount
                  id={BHAVESHA_ID}
                  label={ariaLabel(m!, words)}
                  roleDescription="lords' web"
                  width={box.w}
                  height={box.h}
                  layout={layout}
                  state={state}
                  hitProps={hitProps}
                  overlay={overlay}
                  onKeyDown={onDrawingKey}
                  motion={motion}
                  noon={noon}
                />
              </SpokenListId>
            </div>
          )
        )}
      </div>
      {/* the hop said while the follow lasts (once Esc or a selection ends it, nothing) */}
      <span className="visually-hidden" aria-live="polite">
        {fo ? said : ''}
      </span>
      {/* the spoken list, in the accessibility tree a line at a time (its Devanagari runs and IAST words tagged, as the
          kit's card writes it); Copy as text copies the same array */}
      <ul id={spokenId} className="visually-hidden inst-spoken">
        {spoken.map((line, i) => (
          <li key={i}>
            <ScriptTxt>{line}</ScriptTxt>
          </li>
        ))}
      </ul>
      {m && <RuleLine what={ruleWhat(m)} whatShort={RULE_WHAT_SHORT} source={citedNumerals(m.b.source, numerals)} checks={checks} />}
    </section>
  )
}
