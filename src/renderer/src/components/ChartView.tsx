/**
 * ChartView: the North / South / East chart (DESIGN.md §4, §5 Chart card, §6), drawn from the pure scene in
 * model/chartScene.ts and self-checked after every render (`verifyScene`, DESIGN §4.6).
 *
 * - The edge is measured, never CSS-scaled: s = min(ref, ⌊width − 2·pad⌋) from the figure's own box (ref 324 for a
 *   workspace chart, 202 for a `compact` varga tile, 266 for the palette's `reference` picture), re-measured when the
 *   box changes width and re-snapped when the device pixel ratio changes (§4.1).
 * - Hover never re-renders the chart (plan-redesign §4 P2): a delegated pointer listener hit-tests token boxes, then
 *   the house polygons, writes `data-hover-sign` / `data-hover-point` on the <svg> (chart.css paints the hovered house,
 *   token and dṛṣṭi hatch from them) and publishes the hover to the shared store. Only the null-rendering HoverLayer
 *   subscribes to the store; it carries external hover (a table row, the other slots) onto the same attributes.
 * - One Tab stop per chart: roving tabindex over the twelve house shapes (`aria-label` "House 10, Meṣa (Aries), lord
 *   Mars in house 2; …"). ← / → move the 4 px ring between houses in bhāva order; ↑ / ↓ step through the house's
 *   grahas (a 1.5 px accent ring on the token, its spoken name announced; plan-redesign §4 U2); Enter / Space select the
 *   graha under the token ring (or open a chip's list), else the house (`aria-pressed`); Esc returns from a graha to
 *   its house, then (the shell's Escape) clears the focus. A visually hidden <ol> reads every house; "Show as table"
 *   swaps the drawing for a table of the same houses.
 * - The hatch never runs into ink: the hatch layer is masked by a clean window round every row of tokens, numeral and
 *   piece of furniture (`Scene.ko`; the band C dots by the same windows on the dot grid, `Scene.koDots`), so no text
 *   carries a stroke on any ground (hover, wash, pill, band) and no hatch line or dot is cut in a ragged outline. Fills, hatches and lines are
 *   clipped to the frame's centre-line square (`Scene.clip`). A varga tile (`compact`) shows the focus as the wash and
 *   the dimming only: no pill, halo or hatch.
 * - Formatting and lookups only (D24): every sign, degree, dignity and dṛṣṭi comes from the engine's ChartResult.
 */
import { Fragment, memo, useCallback, useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode, type RefObject } from 'react'
import type { ChartResult, PlanetId, PointId, VargaKey } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { toNumerals } from '@shared/format'
import { savBand } from '../model/ashtakavarga'
import { BADGE_RX, buildScene, DOT_PITCH, DOT_R, drawsWhole, edged, fallbackInk, figShown, figureDrawn, figureEdgeSides, markParts, PILL_RX, isFitSquare, RING_HALF, RING_OUT, ringDash, sidesPath, snapStroke, stageEdges, stepShown, TILE_EDGE, verifyScene, type CentreCaption, type FaceWidth, type FigureDrawn, type FigureMarks, type Ink, type InkOf, type KoShape, type Scene, type SceneOptions, type SceneText, type SceneToken } from '../model/chartScene'
import { hasIastMark, iastRuns } from '../model/format'
import { houseOfSign, pointInPolygon, signOfHouse } from '../model/geometry'
import { aspectAnnouncement, mappedSign, navigate, selectionVisibleIn, stepToken, type Selection } from '../model/interaction'
import {
  arrowWords,
  aspectTargets,
  CANDRA_LAGNA_PRE,
  CANDRA_NAME,
  cellOrder,
  cellTokens,
  centreLagna,
  chartCaption,
  chartKey,
  chartNote,
  chartText,
  chartTokenSet,
  degreeText,
  devaLang,
  EXALT_OPEN_WORDS,
  focusFlags,
  grahaOrderSpoken,
  GRAHA_ORDER_TITLE,
  houseLabel,
  inGrahaOrder,
  NO_OPTIONAL_GROUPS,
  VARGA_IAST,
  VARIES,
  type ChartFrom,
  type ChartToken,
  type ChartTokenSet,
  type FocusObject,
} from '../model/labels'
import type { TextWidth } from '../model/layout'
import { pointEnglish, signAbbr, signEnglish, signName } from '../model/names'
import { methodInfo } from '../model/vargaNames'
import { measureText, useFontsReady } from '../measure'
import { useApp, useSelection, useSelectionOnly } from '../state'
import { ChartTableToggle } from './chartSymbols'
import { VARIES_SR, VARIES_TITLE } from './planetFacts'
import { SrText, Txt } from './ui'

export interface ChartViewProps {
  chart: ChartResult
  varga: VargaKey
  /** Unique id of this chart instance (selection origin, `data-chart-id`). */
  chartId: string
  /** Accessible name of the chart (`svg > title`, the group's label), e.g. "D1 Rāśi". */
  title: string
  /** Appended to the accessible name. */
  subtitle?: string
  transit?: ChartResult | null
  /** Draw transits regardless of `display.transit.overlay`. */
  forceOverlay?: boolean
  /** Aṣṭakavarga chart form: one number per sign index 0..11, no tokens. */
  numbers?: readonly number[] | null
  /**
   * Unknown birth time (W14): whether the engine leaves the number of sign index `s` (0..11, as `numbers`) open, by its
   * own key (model/ashtakavarga `avMarks(chart).sav`, or `(s) => avMarks(chart).cell('bav', P, s)` for a BAV form). That
   * figure carries the shared varies mark: greyed over a dotted rule in the drawing, the unknown-time title and
   * "varies with birth time" on its house, its table cell marked. Read once per render into twelve flags, so a new
   * function with the same answers changes nothing drawn.
   */
  numbersVaries?: (s: number) => boolean
  /** Tint the AV form by SAV band (display §8.4c). */
  bands?: boolean
  /** Varga tile thumbnail: ref edge 202 (size class XS), no degrees, no table toggle. */
  compact?: boolean
  /**
   * A compact chart (a varga tile, the Home brief, the intake preview) is told whether its chart draws every body at
   * `fitEdge` at its class's own type, without a "+n" chip (`drawsWhole`, the one rule every host reads). False where a
   * cell holds more than that edge has room for (U2.md §6). The host then draws it at an edge where it is whole, never
   * with a chip: the Vargas grid at its one edge, the least from the tile floor at which every tile is whole (U8.md §3,
   * each tile judged at the edges the grid's search asks through `fitEdge`); the Home brief and the intake preview at a
   * grown edge. Judged at `fitEdge` whatever edge the chart is drawn at, so the answer does not change when it grows;
   * called again when it changes, and when the host passes a new `onFit` (a new edge to judge).
   */
  onFit?: (fits: boolean) => void
  /**
   * The edge `onFit` is judged at: the host's single cell (REF_TILE, 202, the default; the intake preview's 204; the
   * Vargas grid's probe edge while its search runs, its one edge after).
   */
  fitEdge?: number
  /** Extra hatched signs 1..12 (e.g. the rāśi-dṛṣṭi targets of a Jaimini table row). */
  extraHighlight?: readonly number[]
  className?: string
  footer?: ReactNode
  /**
   * `true`: a static picture (the palette preview, s = 266, frame flush with its box, no interaction). `'moon'`: the
   * Candra lagna chart (the Moon's sign is house 1, D1 positions). `'lagna'`: the ordinary chart.
   */
  reference?: boolean | 'lagna' | 'moon'
  /** The heading's r2 caption (`Lagna Cn 19°24′ · lord Mo in 1 · Moon in 1`); default `display.chartAids.caption`. */
  caption?: boolean | ReactNode
  /**
   * Draw the chart card heading (DESIGN §5 Chart card r1 / r2): `true` names the varga (`D9 Navāṃśa नवांश` · method),
   * a node replaces the name. Off by default: the Overview slot draws its own header.
   */
  heading?: boolean | ReactNode
  /** Signs 1..12 lit like the focus bhāva (inspector Related chips, kārakāṃśa). */
  highlightSigns?: readonly number[]
  /** The dṛṣṭi system the hatch follows (graha dṛṣṭi on Overview, rāśi dṛṣṭi on Jaimini); default `display.aspects.kind`. */
  aspects?: 'graha' | 'rasi'
  /**
   * The edge the chart is designed around (DESIGN §4.1 `ref`); the drawn edge never exceeds it. Drawn as given where the
   * stage holds it, so a double varga tile's width edge may be a whole number of device pixels rather than CSS px
   * (`doubleTileSpanAt`: 411.5 at DPR 2), its side lines then on its partners' (QA coh-q2); floored where the stage is
   * narrower.
   */
  size?: number
  /**
   * A drawing height other than `size` (issue U2-q2-3): the height edge of a double varga tile's span
   * (`doubleTileSpanAt(…).sh`), where `size` is its width edge, so a tile spanning two tracks and two rows fills them
   * exactly, its frame on the lines of the tiles beside it. Scaled with the width where the stage is narrower than
   * `size`. Absent: square, as every host draws today (the Vargas grid draws every tile one track wide at its one edge,
   * U8.md §3).
   */
  height?: number
  /** Controlled "Show as table" (a caller that draws the toggle in its own header with ChartTableToggle). */
  table?: boolean
  onTable?: (on: boolean) => void
  /**
   * An instrument's figure drawn on this chart (docs/spec/redesign/IN-yoga.md §2): its grahas ringed with the focused
   * graha's pill, every other natal graha dimmed while one is; no dṛṣṭi hatch and no mark of the focus (no pill, no
   * dimming, no bhāva wash). Absent: the chart as always, its markup unchanged.
   */
  figure?: FigureOverlay
}

/** The figure overlay (IN-yoga §2): what it rings, its words, and what the scene drew of it. */
export interface FigureOverlay {
  /** The grahas to ring (a yoga's participants, the engine's list). */
  ring: readonly PlanetId[]
  /** The birth time decides the grahas (an unknown time): the rings are dotted (IN-yoga §2, §6). */
  varies?: boolean
  /** The figure in words, Latin letters only (A11Y-008): the last item of the chart's spoken list. */
  spoken: string
  /**
   * The figure's marks (IN-yoga §13): lit, dashed and dotted bhāvas, the veto hatch and the badges. They never move a
   * token (the packing does not read them).
   */
  marks?: FigureMarks
  /**
   * Show how's step (IN-yoga §13.4): the marks of later steps are drawn at no opacity, and a cancellation's hatch at its
   * own step only; null or absent: every mark but the hatch.
   */
  upTo?: number | null
  /**
   * A clause isolated from the card's legend (IN-yoga §13.10): with `upTo` its step, the marks of that step's clause
   * alone are shown (every other held off as a later step's are).
   */
  only?: boolean
  /**
   * The id of the card's spoken list, the figure drawing's details (`aria-details`, never `aria-describedby`: a list as
   * a description is cut short by the browser; IN-yoga §5, IK.md §11).
   */
  details?: string
  /** Called after each draw with verify()'s problems and the natal tokens the scene ringed and dimmed. */
  onVerify?: (r: FigureVerify) => void
}

export interface FigureVerify {
  problems: string[]
  /** The natal tokens drawn with a ring pill. */
  ringed: string[]
  /** The natal tokens drawn dimmed. */
  dimmed: string[]
  /** The figure's marks as drawn: the badges placed and not, each marked bhāva (IN-yoga §13.2, §13.3, §13.7). */
  marks: FigureDrawn
  s: number
}

/** A run of a badge's words and its language tag (`badgeRuns`). */
type BadgeRun = { text: string; lang: 'sa-Deva' | 'sa-Latn' | null }

/**
 * A badge's words in runs (IN-yoga §13.2): a Devanagari abbreviation (the label script's, `2 from चं`) tagged
 * `sa-Deva`, a word with an IAST mark `sa-Latn`, the rest plain. Devanagari digits (the numerals setting, `१० from चं`)
 * are numbers, not Sanskrit: they stay in the plain run, drawn by the digits' own face as the chart's numerals are.
 */
function badgeRuns(text: string): BadgeRun[] {
  return text
    .split(/([\u0900-\u0965\u0970-\u097F]+)/u)
    .flatMap((t, i): BadgeRun[] => (t === '' ? [] : i % 2 === 1 ? [{ text: t, lang: 'sa-Deva' }] : iastRuns(t).map((r) => ({ text: r.text, lang: r.sa ? 'sa-Latn' : null }))))
}

/** The drawing's pad around the chart edge (DESIGN §4.2 `pad`, default 1). */
const PAD = 1
/** The edge a workspace slot is designed around (DESIGN §4.1). */
const REF_SLOT = 324
/** A varga tile's edge (chartScene TILE_EDGE, 202) where the host gives none; the Vargas grid gives its one edge (`size`). */
const REF_TILE = TILE_EDGE
/**
 * The palette's chart picture (DESIGN §5 Palette: s = 266, its frame on pad … pad + s − 1, so 266 px from the frame's
 * outer edge to outer edge). The frame now sits on the cells' own square (issue U2-qa2-3), so the same 266 px picture
 * is an edge of 265: frame centre lines 265 apart, the stroke's outer halves flush with the 266 px box.
 */
const REF_PICTURE = 265
/** Below this the size classes stop being a design (XS covers s < 216 and is tested down to 196). */
const MIN_EDGE = 120
/** The revealed toggle's box (24 px button, 2 px padding each side; chart.css `.chart-tt-float`) and its gap. */
const TT_FLOAT = 28
const TT_GAP = 6
/** A tile's fit is judged with no focus (a focus dims and washes; it never moves a token) and no dṛṣṭi hover hatch. */
const NO_FOCUS: SceneOptions['focus'] = { focusSign: null, hatchSigns: [], sel: null, dim: new Set() }
const NO_HATCH: SceneOptions['hoverHatch'] = new Map()
/** The figure overlay's empty dimming (nothing ringed). */
const NO_DIM: ReadonlySet<string> = new Set()

// ---------------------------------------------------------------------------------------------------
// Run-time registry the e2e reads (DESIGN §8): verify() problems and the chart's render count per instance.
// ---------------------------------------------------------------------------------------------------

export interface ChartVerifyEntry {
  chartId: string
  varga: string
  style: string
  s: number
  sc: string
  dpr: number
  problems: string[]
  /** ChartView renders since mount: hover must not add any (plan-redesign §4 P2). */
  renders: number
  /** A compact chart's fit (`onFit`): whether it draws every body at its `fitEdge` (null for any other chart, or unasked). */
  fit: boolean | null
  /**
   * Whether the drawing on screen draws every body at its class's own type (`drawsWhole` of the drawn scene: no chip, no
   * protected token without room, no crowded type), whatever its fit at `fitEdge`: a host that grows a chart that is not
   * whole at its fit edge must grow it to an edge where it is (the e2e checks every compact chart by this).
   */
  whole: boolean
}

declare global {
  interface Window {
    __chartVerify?: { charts: Record<string, ChartVerifyEntry> }
  }
}

function registry(): Record<string, ChartVerifyEntry> {
  window.__chartVerify ??= { charts: {} }
  return window.__chartVerify.charts
}

// ---------------------------------------------------------------------------------------------------
// Ink metrics of the drawn face (the pill, the rule's clearance and verify() measure from the ink, not the advance)
// ---------------------------------------------------------------------------------------------------

let inkCtx: OffscreenCanvasRenderingContext2D | null | undefined
const inkCache = new Map<string, Ink>()

/**
 * Chromium's text metrics of a run in the UI family (`--font-ui`: Inter, then its Devanagari fallback), cached per fonts
 * generation. Without a 2D canvas (unit tests) the scene falls back to `fallbackInk`. Canvas cannot set tabular figures:
 * the right sidebearing is taken from the canvas advance, so a degree's ink is never narrower than drawn.
 */
function canvasInk(gen: number): InkOf | undefined {
  if (inkCtx === undefined) inkCtx = typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(1, 1).getContext('2d')
  const ctx = inkCtx
  if (!ctx) return undefined
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-ui').trim() || 'Inter, sans-serif'
  return (text, size, weight) => {
    const key = `${gen}|${weight}|${size}|${text}`
    const hit = inkCache.get(key)
    if (hit) return hit
    ctx.font = `${weight} ${size}px ${family}`
    const m = ctx.measureText(text)
    const ink = Number.isFinite(m.actualBoundingBoxAscent)
      ? { lsb: -m.actualBoundingBoxLeft, rsb: m.width - m.actualBoundingBoxRight, top: m.actualBoundingBoxAscent, foot: m.actualBoundingBoxDescent }
      : fallbackInk(text, size)
    inkCache.set(key, ink)
    return ink
  }
}

// ---------------------------------------------------------------------------------------------------
// Hit testing (token boxes first, then house polygons)
// ---------------------------------------------------------------------------------------------------

type Hit = { kind: 'token'; t: SceneToken } | { kind: 'cell'; sign: number } | null

function hitTest(scene: Scene, x: number, y: number): Hit {
  for (const t of scene.tokens) {
    const b = t.box
    if (x >= b.x0 - 1 && x <= b.x1 + 1 && y >= b.y0 - 1 && y <= b.y1 + 1) return { kind: 'token', t }
  }
  for (const c of scene.cells) if (pointInPolygon([x, y], c.poly)) return { kind: 'cell', sign: c.sign }
  return null
}

/** What a hit means for hover: the house to light, the token to light, and the shared-store value. */
interface HoverTarget {
  sign: number | null
  point: string | null
  sel: Selection
}

function setHoverAttrs(svg: SVGSVGElement, sign: number | null, point: string | null): void {
  if (sign === null) svg.removeAttribute('data-hover-sign')
  else svg.setAttribute('data-hover-sign', String(sign))
  if (point === null) svg.removeAttribute('data-hover-point')
  else svg.setAttribute('data-hover-point', point)
}

/**
 * The only hover subscriber of a chart: a leaf that renders nothing. It owns the delegated pointer listener (DOM only)
 * and carries the shared hover onto the <svg>'s data attributes, so the chart itself never re-renders on hover.
 */
function HoverLayer(props: {
  svgRef: RefObject<SVGSVGElement | null>
  scene: Scene
  target: (hit: Hit) => HoverTarget
  resolve: (h: Selection) => { sign: number | null; point: string | null }
}): null {
  const { svgRef, scene, target, resolve } = props
  const { hover, setHover } = useSelection()
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    let last = ''
    const move = (e: PointerEvent): void => {
      const r = svg.getBoundingClientRect()
      const t = target(hitTest(scene, e.clientX - r.left, e.clientY - r.top))
      const key = `${t.sign}|${t.point}`
      if (key === last) return
      last = key
      setHoverAttrs(svg, t.sign, t.point)
      setHover(t.sel)
    }
    const leave = (): void => {
      last = ''
      setHoverAttrs(svg, null, null)
      setHover(null)
    }
    svg.addEventListener('pointermove', move)
    svg.addEventListener('pointerleave', leave)
    return () => {
      svg.removeEventListener('pointermove', move)
      svg.removeEventListener('pointerleave', leave)
    }
  }, [svgRef, scene, target, setHover])
  useLayoutEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const r = resolve(hover)
    setHoverAttrs(svg, r.sign, r.point)
  }, [svgRef, hover, resolve])
  return null
}

// ---------------------------------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------------------------------

const faceCache = new Map<string, number>()

/**
 * The advance of a centre-name run in its own face (chart.css `.ctr-name`: `--font-display` at 500; `.ctr-deva`:
 * `--font-deva` at 400), cached per fonts generation; without a 2D canvas (unit tests) the scene's `faceWidthFallback`.
 */
function canvasFaceWidth(gen: number): FaceWidth | undefined {
  if (inkCtx === undefined) inkCtx = typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(1, 1).getContext('2d')
  const ctx = inkCtx
  if (!ctx) return undefined
  const css = getComputedStyle(document.documentElement)
  const fam = {
    display: { family: css.getPropertyValue('--font-display').trim() || 'serif', weight: 500 },
    deva: { family: css.getPropertyValue('--font-deva').trim() || 'sans-serif', weight: 400 },
  }
  return (text, size, face) => {
    const key = `${gen}|${face}|${size}|${text}`
    const hit = faceCache.get(key)
    if (hit !== undefined) return hit
    ctx.font = `${fam[face].weight} ${size}px ${fam[face].family}`
    const w = ctx.measureText(text).width
    faceCache.set(key, w)
    return w
  }
}

function anchorOf(t: SceneText): 'start' | 'middle' | 'end' | undefined {
  return t.anchor === 'start' ? undefined : t.anchor
}

function SText({ t, extra }: { t: SceneText; extra?: string }): React.JSX.Element {
  return (
    <text
      x={t.x}
      y={t.y}
      className={extra ? `${t.cls} ${extra}` : t.cls}
      textAnchor={anchorOf(t)}
      style={{ fontSize: `${t.size}px` }}
      data-w={t.w === undefined ? undefined : Math.round(t.w * 100) / 100}
      data-sign={t.sign}
      lang={t.lang ?? devaLang(t.text)}
    >
      {t.text}
      {t.tail && (
        <tspan className={t.tail.cls} dx={t.tail.dx} lang={t.tail.lang ?? devaLang(t.tail.text)} style={t.tail.size ? { fontSize: `${t.tail.size}px` } : undefined}>
          {t.tail.text}
        </tspan>
      )}
    </text>
  )
}

/** A natal graha's token (not the As, a secondary point, a transit or a chip): what the order basis titles (SCOPE C80). */
const isNatalGraha = (t: Pick<SceneToken, 'kind' | 'as' | 'point'>): boolean => t.kind === 'natal' && !t.as && t.point !== null

/**
 * A token's group. `fsel`: the graha selected app-wide in a figure (IN-yoga §2), drawn in reverse: its ring's place
 * filled with the ink (`rect.fsel`, inset by the ring's half stroke, so a shown ring keeps its whole stroke round it)
 * and its marks in the chart's ground colour (chart.css `.lbl.fsel`), the accent left to the yoga's rings. `basis`: the
 * order basis a natal graha states in its title where its cell lists the grahas in graha order (SCOPE C80).
 */
function TokenG({ t, fsel = false, basis = null }: { t: SceneToken; fsel?: boolean; basis?: string | null }): React.JSX.Element {
  const r2 = (v: number): number => Math.round(v * 100) / 100
  if (t.chip) {
    return (
      <g className="badge-btn" data-sign={t.sign || undefined} data-hidden={t.chip.hidden.join(' ')}>
        <rect className="more" x={r2(t.chip.x)} y={r2(t.chip.y)} width={r2(t.chip.w)} height={r2(t.chip.h)} rx={r2(t.chip.rx)} />
        <text className="more-t" x={r2(t.abbr.x)} y={t.base - 0.5} textAnchor="middle" style={{ fontSize: `${t.abbr.size}px`, fontWeight: 600 }} data-w={r2(t.abbr.w)} lang={devaLang(t.abbr.text)}>
          {t.abbr.text}
        </text>
      </g>
    )
  }
  const k = t.kind === 'transit' ? ' transit' : t.kind === 'secondary' ? ' sec' : ''
  const st = t.dim ? ' dim' : ''
  // unknown birth time (UT-7): an open sign greys the whole token over a dotted underline; an open arrow, R or C greys
  // that mark alone over a dotted rule of its own (`mu`)
  const vy = t.varies ? ' vy' : ''
  return (
    <g className={`lbl${t.sel ? ' sel' : ''}${t.varies ? ' varies' : ''}${fsel ? ' fsel' : ''}`} data-kind={t.kind} data-point={t.point ?? t.id} data-id={t.id} data-sign={t.sign}>
      {basis !== null && isNatalGraha(t) && <title>{basis}</title>}
      {t.pill && <rect className={t.ring ? 'pill-sel ring' : 'pill-sel'} x={r2(t.pill.x)} y={r2(t.pill.y)} width={r2(t.pill.w)} height={r2(t.pill.h)} rx={PILL_RX} />}
      {fsel && t.pill && <rect className="fsel" aria-hidden="true" x={r2(t.pill.x + RING_HALF)} y={r2(t.pill.y + RING_HALF)} width={r2(t.pill.w - 2 * RING_HALF)} height={r2(t.pill.h - 2 * RING_HALF)} rx={r2(PILL_RX - RING_HALF)} />}
      <rect className="hit" x={r2(t.box.x0 - 2)} y={r2(t.box.y0)} width={r2(t.box.x1 - t.box.x0 + 4)} height={r2(t.box.y1 - t.box.y0)} />
      <text
        className={`lbl-text tk${t.as ? ' as' : ''}${k}${st}${vy}`}
        x={r2(t.abbr.x)}
        y={t.base}
        style={{ fontSize: `${t.abbr.size}px`, fontWeight: t.abbr.weight }}
        data-w={r2(t.abbr.w)}
        lang={devaLang(t.abbr.text)}
      >
        {t.abbr.text}
      </text>
      {t.ll && <line className={`ll${t.ll.varies ? ' vy' : ''}`} x1={r2(t.ll.x1)} x2={r2(t.ll.x2)} y1={t.ll.y} y2={t.ll.y} />}
      {t.vu && <line className="vu" x1={r2(t.vu.x1)} x2={r2(t.vu.x2)} y1={t.vu.y} y2={t.vu.y} />}
      {t.mk && (
        <text className={`mk${st}${t.varies || t.mkVaries ? ' vy' : ''}`} x={r2(t.mk.x)} y={t.mk.y} style={{ fontSize: `${t.mk.size}px`, letterSpacing: `${t.mk.ls}px` }} data-w={r2(t.mk.w)} lang={devaLang(t.mk.text)}>
          {/* a run of which only some letters are open greys those alone (one text run: its advance and tracking hold) */}
          {!t.varies && !t.mkVaries && t.mk.parts.some((q) => q.vy)
            ? t.mk.parts.map((q, i) => (
                <tspan key={i} className={q.vy ? 'vy' : undefined}>
                  {q.text}
                </tspan>
              ))
            : t.mk.text}
        </text>
      )}
      {t.arrow && <path className={`arw${st}${t.varies || t.arrowVaries ? ' vy' : ''}`} d={t.arrow} />}
      {/* an open mark (or degree) of a token whose sign is fixed: a dotted rule under it, with its grey (never colour alone) */}
      {t.mu.map((u, i) => (
        <line key={`mu${i}`} className={u.deg ? 'mu dgu' : 'mu'} x1={r2(u.x1)} x2={r2(u.x2)} y1={u.y} y2={u.y} />
      ))}
      {t.deg && (
        <text className={`dg${st}${t.varies || t.degVaries ? ' vy' : ''}`} x={r2(t.deg.x)} y={t.base} style={{ fontSize: `${t.deg.size}px` }} data-w={r2(t.deg.w)} lang={devaLang(t.deg.text)}>
          {t.deg.text}
        </text>
      )}
    </g>
  )
}

/** One window of a knock-out mask (black on the mask's white: the hatch or the dots are cut there, on a straight edge). */
/** A Lagna line's stroke half (chart.css `.lagna-mark`, 1 px) and the ground a knock-out window keeps round a line. */
const LAGNA_LINE_HALF = 0.5
const KO_LINE_CLEAR = 2

/** A knock-out window round a line: the rectangle `half` either side of it and past each end. */
function lineWindow(l: { x1: number; y1: number; x2: number; y2: number }, half: number): string {
  const len = Math.hypot(l.x2 - l.x1, l.y2 - l.y1) || 1
  const ux = (l.x2 - l.x1) / len
  const uy = (l.y2 - l.y1) / len
  const r2 = (v: number): number => Math.round(v * 100) / 100
  const pt = (x: number, y: number, a: number, n: number): string => `${r2(x + a * ux - n * uy)},${r2(y + a * uy + n * ux)}`
  return [pt(l.x1, l.y1, -half, -half), pt(l.x2, l.y2, half, -half), pt(l.x2, l.y2, half, half), pt(l.x1, l.y1, -half, half)].join(' ')
}

function KoEl({ k }: { k: KoShape }): React.JSX.Element {
  const r2 = (v: number): number => Math.round(v * 100) / 100
  if (k.k === 'disc') return <circle cx={r2(k.cx)} cy={r2(k.cy)} r={r2(k.r)} style={{ fill: '#000' }} />
  return <rect x={r2(k.x)} y={r2(k.y)} width={r2(k.w)} height={r2(k.h)} style={{ fill: '#000' }} />
}

/** A token's degrees as the table and the chip's list write them (`12°56′`); none for a secondary point. */
function tokenDeg(t: ChartToken, numerals: 'latin' | 'devanagari'): string {
  return t.kind === 'secondary' ? '' : degreeText(t.deg, 'dm', numerals)
}

/**
 * Unknown birth time: the token's degree as the table and the chip's list write it (`dm`) is open while its sign is fixed
 * (`ChartToken.degVaries`, W8 / W14): it carries the shared varies mark of its own. A degree of an open sign greys with
 * its token, whose underline and title say the sign is open (as the drawing greys it).
 */
function tokenDegOpen(t: ChartToken): boolean {
  return t.degVaries.dm && !t.varies
}

/**
 * The title of an open fact of a token (W16: the shared varies mark is the dotted rule and the unknown-time title), the
 * fact named first as the Grahas table names its State tags (`Retrograde. The birth time is unknown: …`).
 */
const variesTitle = (fact: string): string => `${fact}. ${VARIES_TITLE}`

/**
 * The title of the open exaltation arrow drawn where the working moment has none (`ChartToken.exaltOpen`; SCOPE C127):
 * the working chart's value is "not exalted", so the shared title, which calls the drawn value the working chart's,
 * would misstate it.
 */
const EXALT_OPEN_TITLE = `Exalted for part of the birth day, not at the working moment: ${EXALT_OPEN_WORDS}.`

/**
 * A token in text (`Ju R ↑ 6°01′`): abbreviation, markers, dignity arrow (the R / C letters and the arrow as the chart
 * draws them) and, unless `noDeg` (the chip's list sets them in their own column), degrees. Under an unknown birth time a
 * token whose sign is open greys whole, its abbreviation over the dotted rule and titled, as the drawing greys it; on a
 * fixed sign an open R, C, arrow or degree carries the mark alone, each titled and said. `basis`: the order basis a
 * natal graha states in its title where the chart lists its grahas in graha order (SCOPE C80); an open mark's own title
 * is the nearer one over that mark.
 */
function TokenCell({ t, numerals, letters, noDeg, basis = null }: { t: ChartToken; numerals: 'latin' | 'devanagari'; letters: { R: string; C: string }; noDeg?: boolean; basis?: string | null }): React.JSX.Element {
  const marks = markParts(`${t.retro ? letters.R : ''}${t.combust ? letters.C : ''}`, t, letters)
  const run = marks.map((q) => q.text).join('')
  const deg = noDeg ? '' : tokenDeg(t, numerals)
  const degOpen = tokenDegOpen(t)
  return (
    <span className={`ct-tok${t.as ? ' as' : ''}${t.kind === 'transit' ? ' transit' : ''}${t.varies ? ' vy' : ''}`} title={basis !== null && isNatalGraha(t) ? basis : undefined}>
      <b lang={devaLang(t.abbr)} title={t.varies ? variesTitle('Sign') : undefined}>
        {t.abbr}
      </b>
      {run && (
        // Each letter carries its own `lang`, never the <sup>: an open letter is the marked `.vy` itself, so base.css sees
        // the Devanagari in the mark and gives its rule W18's depth (on the <sup>, the mark's व kept 3 px). One `lang` per
        // run, never two nested, so the Devanagari 1.1em never compounds (chart.css holds the letters at the sup's 10 px).
        <sup>
          {marks.map((q, i) => {
            // an open letter on a fixed sign is marked alone; on an open sign it greys with its token (no rule of its own)
            const open = q.vy && !t.varies
            const isR = i === 0 && t.retro && q.text === letters.R
            return (
              <span key={i} className={open ? 'vy' : undefined} lang={devaLang(q.text)} title={open ? variesTitle(isR ? 'Retrograde' : 'Combust') : undefined}>
                {q.text}
              </span>
            )
          })}
        </sup>
      )}
      {t.arrow && (
        // an open arrow on a fixed sign greys over a dotted rule, as an open letter does (chart.css `.ct-arw.vy`); an
        // inline <svg> takes its tooltip from its <title>
        <svg className={`ct-arw${t.arrowVaries && !t.varies ? ' vy' : ''}`} width="8" height="10" viewBox="0 0 8 10" aria-hidden="true">
          {t.arrowVaries && !t.varies && <title>{t.exaltOpen ? EXALT_OPEN_TITLE : variesTitle(t.arrow === 'up' ? 'Exalted' : 'Debilitated')}</title>}
          <path d={t.arrow === 'up' ? 'M4 9V1.5M1.5 4 4 1.5 6.5 4' : 'M4 1v7.5M1.5 6 4 8.5 6.5 6'} />
        </svg>
      )}
      {/* the drawn arrow's words, as the token's spoken line says them, after the arrow (SCOPE C140; the svg is hidden) */}
      {t.arrow && <span className="visually-hidden"> {arrowWords(t.arrow, { exaltOpen: t.exaltOpen, arrow: t.arrowVaries, sign: t.varies })}</span>}
      {deg && (
        <>
          {' '}
          <span className={degOpen ? 'num vy' : 'num'} lang={devaLang(deg)} title={degOpen ? variesTitle('Degree') : undefined}>
            {deg}
          </span>
        </>
      )}
      {t.retroVaries && <span className="visually-hidden"> (retrograde {VARIES})</span>}
      {t.combustVaries && <span className="visually-hidden"> (combust {VARIES})</span>}
      {deg && degOpen && <span className="visually-hidden"> (degree {VARIES})</span>}
      {t.varies && <span className="visually-hidden"> (sign {VARIES})</span>}
    </span>
  )
}

/** A token's box in the drawing's own coordinates (svg-local px). */
interface Anchor {
  x0: number
  y0: number
  x1: number
  y1: number
}

/** The popover's room: the viewport cut by every ancestor that clips its overflow (a scrolling view, a card). */
function clipRect(el: Element): { left: number; top: number; right: number; bottom: number } {
  const de = document.documentElement
  const r = { left: 0, top: 0, right: de.clientWidth, bottom: de.clientHeight }
  for (let a = el.parentElement; a && a !== document.body && a !== de; a = a.parentElement) {
    const cs = getComputedStyle(a)
    if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue
    const b = a.getBoundingClientRect()
    const left = b.left + a.clientLeft
    const top = b.top + a.clientTop
    r.left = Math.max(r.left, left)
    r.top = Math.max(r.top, top)
    r.right = Math.min(r.right, left + a.clientWidth)
    r.bottom = Math.min(r.bottom, top + a.clientHeight)
  }
  return r
}

/** The popover's inset from the edge of its room. */
const POP_INSET = 8
/** The popover's offset from the chip it lists. */
const POP_GAP = 4

/**
 * The chip's list (DESIGN §6): a non-modal dialog named by its visible heading. The focus lands on Close. Leaving the
 * dialog (Tab, Shift+Tab, a click elsewhere) closes it where the focus went, so it never hides the next tab stop
 * (WCAG 2.4.11); Close and Escape close it and hand the focus to the chip's house. A new scene (the style key, a varga or
 * slot change, a resize, a new focus) unmounts it: if it held the focus then, the house takes it, never <body>.
 *
 * It opens under the chip, or over it where the room below is short, and is kept POP_INSET inside the viewport and every
 * clipping ancestor on all four sides (issue U2-qa1-15): the chip's box is the drawing's, placed through the <svg>'s own
 * client rect, so a centred stage wider than the drawing moves it with the drawing.
 * Exported for its static render in test/ui/chartScene.test.ts (the varies marks' `lang` and line).
 */
export function ChipPopover(props: {
  popRef: RefObject<HTMLDivElement | null>
  svgRef: RefObject<SVGSVGElement | null>
  headId: string
  anchor: Anchor
  house: string
  signIast: string
  /** Unknown birth time with house 1 open (`ChartTokenSet.lagnaVaries`): the heading's sign is that house's for the working moment only. */
  lagnaVaries: boolean
  /** The house's bodies in its cell's order (`cellTokens` under ChartView's `cellOrder`). */
  bodies: readonly ChartToken[]
  /** The order basis each graha states in its title where the chart lists them in graha order (SCOPE C80), else none. */
  basis?: string | null
  numerals: 'latin' | 'devanagari'
  letters: { R: string; C: string }
  onClose: (refocus: boolean) => void
  /** Called as the dialog unmounts while it holds the focus (a new scene). */
  onFocusLost: () => void
}): React.JSX.Element {
  const { popRef, svgRef, onClose, onFocusLost } = props
  const { x0, y0, x1, y1 } = props.anchor
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: x0, top: y1 + POP_GAP })
  useLayoutEffect(() => {
    const place = (): void => {
      const el = popRef.current
      const svg = svgRef.current
      const parent = el?.offsetParent
      if (!el || !svg || !(parent instanceof HTMLElement)) return
      const sr = svg.getBoundingClientRect()
      const pr = parent.getBoundingClientRect()
      const w = el.offsetWidth
      const h = el.offsetHeight
      const room = clipRect(el)
      let vx = sr.left + x0
      let vy = sr.top + y1 + POP_GAP
      // over the chip when the room below is short and the room above is not
      const above = sr.top + y0 - POP_GAP - h
      if (vy + h > room.bottom - POP_INSET && above >= room.top + POP_INSET) vy = above
      vx = Math.max(room.left + POP_INSET, Math.min(vx, room.right - POP_INSET - w))
      vy = Math.max(room.top + POP_INSET, Math.min(vy, room.bottom - POP_INSET - h))
      const left = Math.round(vx - pr.left - parent.clientLeft)
      const top = Math.round(vy - pr.top - parent.clientTop)
      setPos((p) => (p.left === left && p.top === top ? p : { left, top }))
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [popRef, svgRef, x0, y0, x1, y1])
  const lost = useRef(onFocusLost)
  useLayoutEffect(() => {
    lost.current = onFocusLost
  })
  // a layout cleanup runs before React removes the dialog's nodes, so the focus can still be seen inside it. The house
  // takes the focus only after the commit: a new style reorders the house polygons, and moving a focused node blurs it
  useLayoutEffect(() => {
    const el = popRef.current
    return () => {
      if (!el || !el.contains(document.activeElement)) return
      const handOff = lost.current
      queueMicrotask(() => {
        const a = document.activeElement
        if (!a || a === document.body) handOff()
      })
    }
  }, [popRef])
  return (
    <div
      ref={popRef}
      className="chart-popover"
      role="dialog"
      aria-labelledby={props.headId}
      style={{ left: pos.left, top: pos.top }}
      onBlur={(e) => {
        const to = e.relatedTarget as Node | null
        if (to && !e.currentTarget.contains(to)) onClose(false)
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        // the innermost layer takes Escape: the shell's (clear the focus object) does not run
        e.preventDefault()
        onClose(true)
      }}
    >
      <div className="pop-h" id={props.headId}>
        House <span lang={devaLang(props.house)}>{props.house}</span>
        {/* a flex row draws the gap; the space keeps the dialog's name `House 2 Siṃha`, not `House 2Siṃha` */}{' '}
        {/* an open lagna: the house's sign is the shared varies mark, as the table's Rāśi and the drawing's house label
            (W8, W16); the dialog's name then ends `(varies with birth time)` */}
        <span className={props.lagnaVaries ? 'pop-sign vy' : 'pop-sign'} lang="sa-Latn" title={props.lagnaVaries ? variesTitle('Rāśi of this bhāva') : undefined}>
          {props.signIast}
        </span>
        {props.lagnaVaries && <span className="visually-hidden"> ({VARIES})</span>}
      </div>
      {/* one grid of three columns (token, degrees, name) that every row shares through its subgrid, so the names start
          at one x and the degrees end at one x; the popover takes its own width, never the narrow tile's (chart.css).
          The list is one varies line (base.css `.vy-line`, W18), as the table is: its marks sit in different parents
          and at three sizes (an open sign's abbreviation, a 10 px superscript letter, a Devanagari-numeral degree at
          1.1em), so per mark one list drew its rules at 3, 4.2, 5.04 and 5.54 px down one column. The list takes the
          depth once at its 12 px: 5.04 px where any mark in it holds Devanagari, else 3 px. */}
      <ul className="vy-line">
        {props.bodies.map((t) => {
          const deg = tokenDeg(t, props.numerals)
          // its degree column: the varies mark where the degree alone is open (`tokenDegOpen`), grey with an open sign.
          // The cell is the grid's column; the degree's run inside it carries its `lang` and, when open, the mark, one
          // element for both (as the table's `.num`), so base.css sees a Devanagari-numeral degree in the mark (W18; with
          // the `lang` on the cell, `४°१९′`'s rule kept 3 px). One `lang`, never on both: the 1.1em would compound
          const open = deg !== '' && tokenDegOpen(t)
          return (
            <li key={t.id} aria-label={t.spoken}>
              <TokenCell t={t} numerals={props.numerals} letters={props.letters} noDeg basis={props.basis ?? null} />
              <span className={`pop-deg num${t.kind === 'transit' ? ' transit' : ''}${t.varies ? ' sv' : ''}`}>
                {deg && (
                  <span className={open ? 'vy' : undefined} lang={devaLang(deg)} title={open ? variesTitle('Degree') : undefined}>
                    {deg}
                  </span>
                )}
              </span>
              <span className="pop-nm" lang="sa-Latn">
                {t.name}
              </span>
            </li>
          )
        })}
      </ul>
      <button type="button" className="btn small" autoFocus onClick={() => onClose(true)}>
        Close
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------
// ChartView
// ---------------------------------------------------------------------------------------------------

/**
 * Memoised: a parent that re-renders on hover (a hover-subscribed view) must not re-render the chart (P2). Pass stable
 * props (the chart object, strings, memoised arrays) to keep it that way.
 */
export const ChartView = memo(ChartViewImpl)

function ChartViewImpl(props: ChartViewProps): React.JSX.Element {
  const { chart, varga, chartId, title, subtitle, transit, forceOverlay, numbers, bands, compact, extraHighlight, highlightSigns, figure } = props
  const picture = props.reference === true
  const from: ChartFrom = props.reference === 'moon' ? 'moon' : 'lagna'
  const { display, groups, announce } = useApp()
  const { selection, select } = useSelectionOnly()
  const fontsGen = useFontsReady()
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const verifyKey = `${chartId}#${uid}`
  const style = display.chartStyle
  const script = display.labels.script
  const numerals = display.format.numerals
  const ref = picture ? REF_PICTURE : (props.size ?? (compact ? REF_TILE : REF_SLOT))

  // ------------------------------------------------------------------ measured edge and device pixel ratio
  const stageRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el || picture) return
    // the stage's width before the first paint (a layout effect's update renders again before the browser paints), so a
    // slot narrower than `ref` paints its first frame at its own edge; only the observer's first callback set it, a
    // frame after a paint at `ref`, which moved the cards beside it and raised a ResizeObserver loop on every narrow
    // mount (S17: about 620 of the 680 loop lines of an Overview run at 1280 × 900)
    const w0 = el.getBoundingClientRect().width
    if (w0 > 0) setWidth(w0)
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.target.getBoundingClientRect().width ?? 0
      setWidth(w > 0 ? w : null)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [picture])
  // the width edge follows the stage; a double tile's height edge is its span's, its rectangle drawn smaller as a whole
  // where the stage is narrower, so the drawn height never exceeds the host's (`stageEdges`); every other chart is square
  const { s, sh } = picture ? { s: REF_PICTURE, sh: undefined } : stageEdges(ref, width, PAD, MIN_EDGE, props.height)
  // without a window (a view rendered to markup in a unit test), the 1x ground
  const [dpr, setDpr] = useState(() => (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1))
  useEffect(() => {
    const mq = window.matchMedia(`(resolution: ${dpr}dppx)`)
    const on = (): void => setDpr(window.devicePixelRatio || 1)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [dpr])

  // ------------------------------------------------------------------ tokens, focus, dṛṣṭi
  // the aṣṭakavarga form's numbers: twelve finite values, else "not computed" (never a 0 in their place)
  const avNums = useMemo(() => (numbers && numbers.length === 12 && numbers.every((n) => typeof n === 'number' && Number.isFinite(n)) ? numbers : null), [numbers])
  // which of them the unknown birth time leaves open (W14), as twelve flags keyed by their answers, so the drawing is
  // rebuilt only when an answer changes, never for a new function with the same answers
  const vyFn = props.numbersVaries
  const avOpenKey = avNums && vyFn ? Array.from({ length: 12 }, (_, i) => (vyFn(i) ? '1' : '0')).join('') : ''
  const avOpen = useMemo(() => (avOpenKey.includes('1') ? [...avOpenKey].map((c) => c === '1') : null), [avOpenKey])
  const avOpenAt = (sign: number): boolean => avOpen?.[sign - 1] === true
  const overlayOn = !numbers && !!transit && varga === 'D1' && from === 'lagna' && (forceOverlay || display.transit.overlay)
  const set = useMemo(
    () => chartTokenSet(chart, varga, from, display, numbers || picture ? NO_OPTIONAL_GROUPS : groups, overlayOn ? (transit ?? null) : null),
    [chart, varga, from, display, numbers, picture, groups, overlayOn, transit],
  )
  // the cells' natal order (SCOPE C80, C100, labels `cellOrder`): the setting's, or graha order in every chart of an
  // unknown birth time, each graha then titled with that basis; the drawing, the keyboard's steps, the spoken houses,
  // "Show as table" and the chip's list all read it. A transit band keeps the setting's (`set.transitOrder`, U2 §2).
  const order = cellOrder(chart, display.labels.order)
  const basis = inGrahaOrder(chart) ? GRAHA_ORDER_TITLE : null
  const aspectKind = props.aspects ?? display.aspects.kind
  const grades = display.aspects.grades
  const aspectsOn = display.aspects.mode !== 'off'
  const sync = display.sync.selection
  const houseMapping = display.sync.houseMapping

  // the aṣṭakavarga form draws no graha: it takes a house (sign) focus only, as its wash and aria-pressed
  const focus: FocusObject = useMemo(() => {
    if (picture || !set || !selection || !selectionVisibleIn(selection, chartId, sync)) return null
    if (selection.kind === 'graha') return numbers ? null : { kind: 'graha', code: selection.code }
    const sign = mappedSign(selection, set.lagnaSign, houseMapping)
    return sign === null ? null : { kind: 'sign', sign, dimD1: true }
  }, [picture, numbers, set, selection, chartId, sync, houseMapping])
  // the figure's ring set and its dimming (IN-yoga §2): every other natal graha while one is ringed; As never
  const figureRing = figure?.ring
  const figureMarks = figure?.marks
  const ringSet = useMemo(() => (figureRing ? new Set<string>(figureRing) : undefined), [figureRing])
  const ringDim = useMemo(
    () =>
      ringSet && ringSet.size && set
        ? new Set(set.tokens.filter((t) => t.kind === 'natal' && !t.as && t.point !== null && !ringSet.has(t.id)).map((t) => t.id))
        : NO_DIM,
    [ringSet, set],
  )
  const flags = useMemo(() => {
    if (!set) return null
    const f = focusFlags(chart, set, focus, { kind: aspectKind, grades, on: aspectsOn })
    // the figure draws no mark of the focus: the accent is its rings', the dimming its own, and the bhāva wash is the
    // lit bhāvas' (2A-3), so a focused house is said in its hit's words only (IN-yoga §2)
    if (ringSet) return { focusSign: null, hatchSigns: [], sel: null, dim: ringDim }
    // a varga tile shows the focus as the wash and the dimming only: a pill (and its halo) would widen the focused
    // token by its padding in a 202 px tile, and the hatch is the workspace chart's (issue U2-1)
    return compact ? { ...f, sel: null, hatchSigns: [] } : f
  }, [chart, set, focus, aspectKind, grades, aspectsOn, compact, ringSet, ringDim])
  const hoverHatch = useMemo(() => {
    const m = new Map<number, string[]>()
    // the figure draws no dṛṣṭi hatch, the hover's included (IN-yoga §2)
    if (!set || picture || numbers || !aspectsOn || set.varga !== 'D1' || ringSet) return m
    for (const p of PLANET_IDS) {
      for (const sign of aspectTargets(chart, p, aspectKind, grades)) {
        const list = m.get(sign) ?? []
        list.push(p)
        m.set(sign, list)
      }
    }
    return m
  }, [chart, set, picture, numbers, aspectsOn, aspectKind, grades, ringSet])

  const centre: CentreCaption | null = useMemo(() => {
    if (!set || style === 'north') return null
    if (numbers) return { key: title, iast: '', deva: null, lagna: '' }
    const nm = from === 'moon' ? CANDRA_NAME : VARGA_IAST[varga]
    // the name pair and `Lagna Cn 19°24′` (`Lagna = Moon Aq` for Candra lagna, issue U2-qa2-18) in both styles; the
    // scene fits the pair and the line to East's narrower centre square (review item 4: East drew `Rāśi` alone and `ल मी`)
    // under an unknown birth time the Lagna's degree has no engine day range: the centre names its sign alone (R-U; IN-yoga
    // §6; labels `lagnaDegShown`, as the r2 caption), in the varies mark where the sign itself is open (`lagnaVaries`)
    return { key: chartKey(varga, from, display), iast: nm.iast, deva: nm.deva, ...centreLagna(set, style, from, script, numerals) }
  }, [set, style, numbers, title, from, varga, display, script, numerals])

  const tw: TextWidth = useMemo(() => {
    void fontsGen
    return (text, size, weight, ls = 0) => measureText(text, size, weight) + ls * [...text].length
  }, [fontsGen])
  const ink = useMemo(() => canvasInk(fontsGen), [fontsGen])
  const faceW = useMemo(() => canvasFaceWidth(fontsGen), [fontsGen])
  const letters = useMemo(() => (script === 'hi' ? { R: 'व', C: 'अ' } : { R: 'R', C: 'C' }), [script])

  // what the packing reads: everything but the edge, the focus and the highlights (a focus never moves a token)
  // the figure draws no degrees (IN-yoga §2): its rings are round the abbreviations, and under an unknown time a degree
  // is a working value the card's chrome never prints
  const figured = figure !== undefined
  const sceneBase = useMemo((): Omit<SceneOptions, 's' | 'focus' | 'extraHatch' | 'lit' | 'hoverHatch'> | null => {
    if (!set) return null
    return {
      style,
      pad: PAD,
      dpr,
      // the dark-theme halo is always built; chart.css shows it only under data-theme="dark"
      dark: true,
      set,
      kbdSign: null,
      southVariant: display.south.variant,
      southLagnaMarker: display.south.lagnaMarker,
      signLabels: display.fixedSign.showSignLabels,
      frame: style !== 'east' || display.east.frame,
      lagnaLordUnderline: display.chartAids.lagnaLordUnderline && !numbers,
      moonRing: display.chartAids.moonRing,
      centre,
      detailCap: compact || figured ? 'none' : display.labels.chartDegrees,
      order,
      markerLetters: letters,
      degText: (deg, d) => degreeText(deg, d, numerals),
      signAbbr: (sign) => signAbbr(sign - 1, script),
      numeral: (n) => toNumerals(String(n), numerals),
      numbers: numbers ?? null,
      numbersVaries: avOpen,
      bands: numbers && bands ? savBand : null,
      tw,
      ink,
      ...(faceW ? { faceW } : {}),
      // a varga tile under its floor is reported by name (U2.md §6), not left to surface as a "+n" chip
      ...(compact ? { floor: REF_TILE } : {}),
    }
  }, [set, style, dpr, display, order, numbers, avOpen, centre, compact, figured, letters, numerals, script, bands, tw, ink, faceW])
  const scene = useMemo(
    () => (sceneBase && flags ? buildScene({ ...sceneBase, s, ...(sh !== undefined ? { sh } : {}), focus: flags, extraHatch: extraHighlight ?? [], lit: highlightSigns ?? [], hoverHatch, ...(ringSet ? { ring: ringSet } : {}), ...(ringSet && figureMarks ? { marks: figureMarks } : {}) }) : null),
    [sceneBase, s, sh, flags, extraHighlight, highlightSigns, hoverHatch, ringSet, figureMarks],
  )
  // a compact chart's fit at `fitEdge` (`onFit`): the drawn scene where it is drawn at that edge, else (for a caller
  // that asks) one built there without a focus or highlights, so the answer is the same whatever edge it is drawn at
  const onFit = props.onFit
  const fitEdge = props.fitEdge ?? REF_TILE
  const tile = compact === true && !picture && !numbers
  // the drawn scene answers only where it is the fit edge's square (`isFitSquare`, round U2-f4)
  const atTile = isFitSquare(s, sh, fitEdge)
  const judge = tile && onFit !== undefined && !atTile
  const fitScene = useMemo(() => (judge && sceneBase ? buildScene({ ...sceneBase, s: fitEdge, focus: NO_FOCUS, extraHatch: [], lit: [], hoverHatch: NO_HATCH }) : null), [judge, sceneBase, fitEdge])
  const fitAudit = !tile ? null : atTile ? (scene?.audit ?? null) : (fitScene?.audit ?? null)
  const fit = fitAudit ? drawsWhole(fitAudit) : null
  // before paint, so a grid that draws the tile double never shows its chip for a frame
  useLayoutEffect(() => {
    if (fit !== null) onFit?.(fit)
  }, [fit, onFit])

  // ------------------------------------------------------------------ verify() after every render, render count
  // the figure's report (IN-yoga §3) after each draw: an effect event, so a new callback alone never re-runs the verify
  const reportFigure = useEffectEvent((r: FigureVerify): void => figure?.onVerify?.(r))
  useLayoutEffect(() => {
    if (!scene) return
    const reg = registry()
    const prev = reg[verifyKey]
    const problems = verifyScene(scene.audit)
    reg[verifyKey] = { chartId, varga: from === 'moon' ? 'Candra' : varga, style, s: scene.s, sc: scene.z.k, dpr: scene.dpr, problems, renders: prev?.renders ?? 0, fit, whole: drawsWhole(scene.audit) }
    const natal = scene.tokens.filter((t) => t.kind === 'natal')
    reportFigure({
      problems,
      ringed: natal.filter((t) => t.sel && t.pill).map((t) => t.id),
      dimmed: natal.filter((t) => t.dim).map((t) => t.id),
      marks: figureDrawn(scene),
      s: scene.s,
    })
  }, [scene, verifyKey, chartId, varga, from, style, fit])
  useLayoutEffect(() => {
    const reg = registry()
    const e = reg[verifyKey]
    if (e) e.renders += 1
  })
  useEffect(
    () => () => {
      delete registry()[verifyKey]
    },
    [verifyKey],
  )

  // ------------------------------------------------------------------ selection
  // every selection change by a graha is spoken (the token is a virtual item: nothing else exposes its state), with the
  // dṛṣṭi sentence where the chart hatches it (D1 and Candra)
  const selectGraha = (code: PointId): void => {
    const same = focus?.kind === 'graha' && focus.code === code
    select(same ? null : { kind: 'graha', code, chartId })
    if (same) {
      announce('Selection cleared')
      return
    }
    const drishti = aspectsOn && code !== 'As' && set && set.varga === 'D1' ? `. ${aspectAnnouncement(code, aspectTargets(chart, code, aspectKind, grades), set.lagnaSign)}` : ''
    announce(`${pointEnglish(code)} selected${drishti}`)
  }
  /** The natal token of the focused graha in this chart, if it is drawn here. */
  const selTok = focus?.kind === 'graha' && set ? set.tokens.find((t) => t.kind === 'natal' && t.point === focus.code) : undefined
  const selectHouse = (sign: number): void => {
    if (!set) return
    const same = focus?.kind === 'sign' && focus.sign === sign
    select(same ? null : { kind: 'house', h: houseOfSign(sign, set.lagnaSign), chartId, lagnaSign: set.lagnaSign })
  }

  // ------------------------------------------------------------------ hover (DOM only; HoverLayer)
  const svgRef = useRef<SVGSVGElement>(null)
  const hoverTarget = useCallback(
    (hit: Hit): HoverTarget => {
      if (!set || !hit) return { sign: null, point: null, sel: null }
      if (hit.kind === 'token' && hit.t.kind === 'natal' && hit.t.point) return { sign: hit.t.sign, point: hit.t.point, sel: { kind: 'graha', code: hit.t.point as PointId, chartId } }
      const sign = hit.kind === 'token' ? hit.t.sign || null : hit.sign
      if (sign === null) return { sign: null, point: null, sel: null }
      return { sign, point: null, sel: { kind: 'house', h: houseOfSign(sign, set.lagnaSign), chartId, lagnaSign: set.lagnaSign } }
    },
    [set, chartId],
  )
  const resolveHover = useCallback(
    (h: Selection): { sign: number | null; point: string | null } => {
      if (!set || !h || !selectionVisibleIn(h, chartId, sync)) return { sign: null, point: null }
      if (h.kind === 'graha') {
        const t = set.tokens.find((x) => x.point === h.code && x.kind === 'natal')
        return { sign: t?.sign ?? null, point: h.code }
      }
      return { sign: mappedSign(h, set.lagnaSign, houseMapping), point: null }
    },
    [set, chartId, sync, houseMapping],
  )

  // ------------------------------------------------------------------ keyboard (roving tabindex over the houses)
  const [kbd, setKbd] = useState<number | null>(null)
  // the graha under the token ring (↑ / ↓), within the keyboard house; null: the house itself
  const [kTok, setKTok] = useState<string | null>(null)
  const [ring, setRing] = useState(false)
  const rovingSign = kbd ?? set?.lagnaSign ?? 1
  const focusHit = (sign: number): void => {
    svgRef.current?.querySelector<SVGElement>(`[data-hit="${sign}"]`)?.focus()
  }
  // South `spatial` arrows move on the grid in all four directions: there ↑ / ↓ cannot step through the grahas
  const tokenSteps = !numbers && !(display.a11y.chartArrowMode === 'spatial' && style === 'south')
  const tokensIn = (sign: number): SceneToken[] => (scene ? scene.tokens.filter((t) => t.sign === sign) : [])
  // in a figure, a graha's ring state after its facts (IN-yoga §5): ringed, or dimmed while another is; where the birth
  // time decides the ringed grahas (dotted rings), with the varies words, as the figure's caption and spoken lines say
  const ringVaries = figure?.varies ? ` (${VARIES})` : ''
  const ringWord = (t: SceneToken): string => (!ringSet || t.kind !== 'natal' ? '' : ringSet.has(t.id) ? `, ringed${ringVaries}` : ringDim.has(t.id) ? `, dimmed${ringVaries}` : '')
  const tokenSpoken = (t: SceneToken): string =>
    t.chip ? `${t.chip.hidden.length} more in this house; Enter lists every body` : `${t.spoken}${selTok && t.kind === 'natal' && t.point === selTok.point ? ', selected' : ''}${ringWord(t)}`
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>): void => {
    if (!set || !scene) return
    const sign = Number((e.target as Element).getAttribute('data-hit'))
    if (!sign) return
    const list = tokensIn(sign)
    const cur = kTok === null ? null : (list.find((t) => t.id === kTok) ?? null)
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (cur?.chip) openPop(sign, cur)
      else if (cur && cur.kind === 'natal' && cur.point) selectGraha(cur.point as PointId)
      else selectHouse(sign)
      return
    }
    if (e.key === 'Escape' && cur) {
      // back from the graha to its house; the next Escape is the shell's (clear the focus)
      e.preventDefault()
      setKTok(null)
      announce(`House ${houseOfSign(sign, set.lagnaSign)}`)
      return
    }
    if (tokenSteps && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      const next = stepToken(
        list.map((t) => t.id),
        cur?.id ?? null,
        e.key === 'ArrowDown' ? 1 : -1,
      )
      setKTok(next)
      setRing(true)
      const t = list.find((x) => x.id === next)
      announce(t ? tokenSpoken(t) : list.length ? `House ${houseOfSign(sign, set.lagnaSign)}` : `House ${houseOfSign(sign, set.lagnaSign)} is empty`)
      return
    }
    // digits stay the view-section shortcuts (DESIGN §6): the chart takes arrows, Home and End only
    if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return
    const next = navigate(sign, e.key, { style, mode: display.a11y.chartArrowMode, southVariant: display.south.variant, lagnaSign: set.lagnaSign })
    if (next === null) return
    e.preventDefault()
    setKbd(next)
    setKTok(null)
    focusHit(next)
  }

  // ------------------------------------------------------------------ chip popover, table
  // the popover belongs to the scene it opened on: a new chart, varga, style, edge or focus closes it
  const [pop, setPop] = useState<{ sign: number; anchor: Anchor; scene: Scene } | null>(null)
  const popOn = pop && scene && pop.scene === scene ? pop : null
  const popRef = useRef<HTMLDivElement>(null)
  function openPop(sign: number, t: SceneToken): void {
    if (!scene) return
    setPop({ sign, anchor: { x0: t.box.x0, y0: t.box.y0, x1: t.box.x1, y1: t.box.y1 }, scene })
  }
  const popSign = popOn?.sign ?? null
  // Close and Escape hand the focus back to the chip's house; focus leaving the dialog or an outside pointer leave it
  // where it went
  const closePop = (refocus: boolean): void => {
    setPop(null)
    if (refocus && popSign !== null) focusHit(popSign)
  }
  useEffect(() => {
    if (popSign === null) return
    // dismissed by a pointer outside it; an Escape pressed while the focus is elsewhere closes it too, without taking
    // the key (the dialog's own Escape, with the focus inside, is its onKeyDown)
    const down = (e: PointerEvent): void => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) setPop(null)
    }
    const key = (e: globalThis.KeyboardEvent): void => {
      if (e.key === 'Escape' && !e.defaultPrevented) setPop(null)
    }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('keydown', key)
    }
  }, [popSign])
  const onClick = (e: MouseEvent<SVGSVGElement>): void => {
    if (!scene || picture) return
    const r = e.currentTarget.getBoundingClientRect()
    const hit = hitTest(scene, e.clientX - r.left, e.clientY - r.top)
    if (!hit) return
    if (hit.kind === 'token' && hit.t.chip) {
      openPop(hit.t.sign, hit.t)
      return
    }
    if (hit.kind === 'token' && hit.t.kind === 'natal' && hit.t.point) selectGraha(hit.t.point as PointId)
    else selectHouse(hit.kind === 'token' ? hit.t.sign : hit.sign)
  }
  const [ownTable, setOwnTable] = useState(false)
  const controlled = props.table !== undefined
  const tableOn = controlled ? !!props.table : ownTable
  const toggleTable = (): void => {
    if (controlled) props.onTable?.(!props.table)
    else setOwnTable(!ownTable)
  }
  const [ttFocus, setTtFocus] = useState(false)

  // ------------------------------------------------------------------ the not-computed varga
  if (!set || !scene || !flags) {
    // user copy, never the engine's (issue U2-qa1-7): `Navāṃśa (D9) is not available for this chart`
    const nm = from === 'moon' ? CANDRA_NAME : VARGA_IAST[varga]
    // the empty chart's ground and frame where a drawn chart has them (chartScene: the fill on pad … pad + s, the frame's
    // centre lines snapped as `snapStroke` snaps them, a 1 px --chart-frame stroke), so a missing varga beside a drawn
    // one lines up to the device pixel (issue U2-cq2: an inset box-shadow in --line sat ½ px outside the frame). A
    // double tile's is its span's rectangle, s × sh, as its drawing would be
    const h0 = sh ?? s
    const W0 = s + 2 * PAD
    const H0 = h0 + 2 * PAD
    const fr = snapStroke(PAD, 1, dpr)
    const fw = Math.round((snapStroke(PAD + s, 1, dpr) - fr) * 100) / 100
    const fh = Math.round((snapStroke(PAD + h0, 1, dpr) - fr) * 100) / 100
    return (
      <figure className={`chart chart-${style} chart-missing ${props.className ?? ''}`} data-varga={varga} data-chart-id={chartId}>
        <div className="chart-missing-box" style={{ width: W0, height: H0 }}>
          <svg className="chart-missing-svg" width={W0} height={H0} viewBox={`0 0 ${W0} ${H0}`} aria-hidden="true">
            <rect className="chart-bg" x={PAD} y={PAD} width={s} height={h0} />
            {(style !== 'east' || display.east.frame) && <rect className="frame" x={fr} y={fr} width={fw} height={fh} />}
          </svg>
          <p>
            <span lang="sa-Latn">{nm.iast}</span> ({varga}) is not available for this chart
          </p>
        </div>
        {props.footer}
      </figure>
    )
  }

  // ------------------------------------------------------------------ drawing
  const r2 = (v: number): number => Math.round(v * 100) / 100
  const W = scene.W
  // the drawing's height: W but for a double varga tile drawn to its span (`height`)
  const H = scene.H
  const hatchId = `${uid}-hatch`
  const hasOpenVeto = scene.cells.some((c) => (c.fig?.vetoOpen.length ?? 0) > 0)
  const dotsId = `${uid}-dots`
  const haloId = `${uid}-halo`
  const clipId = `${uid}-clip`
  const koId = `${uid}-ko`
  const koDotsId = `${uid}-kod`
  // South's full diagonal runs through its cell's centre, across the text there: it takes the knock-out windows as its
  // mask (U2 §5 deviation 24). The corner slash keeps to its corner and is drawn whole.
  const lagnaCutId = scene.style === 'south' && display.south.lagnaMarker === 'full-diagonal' && scene.lagnaLines.length > 0 ? `${uid}-lgk` : null
  const offset = picture && scene.frame ? scene.frame.x - 0.5 : 0
  const styleName = style === 'north' ? 'North' : style === 'south' ? 'South' : 'East'
  // the Candra chart's house 1 is the Moon's sign, not the lagna; under an unknown birth time each says when it is open,
  // and the Candra chart, which then has no As token (labels `chartTokenSet`), names no Lagna (U2 §4)
  const open = (v: boolean): string => (v ? ` (${VARIES})` : '')
  const asTok = set.tokens.find((t) => t.as)
  const where =
    from === 'moon'
      ? `house 1 the Moon’s sign ${signEnglish(set.lagnaSign - 1)}${open(set.lagnaVaries)}${asTok ? `, Lagna ${signEnglish(set.ascSign - 1)}${open(asTok.varies)}` : ''}`
      : `Lagna ${signEnglish(set.lagnaSign - 1)}${open(set.lagnaVaries)}`
  const label = `${title}${subtitle ? `, ${subtitle}` : ''}, ${styleName} Indian chart, ${where}`
  const cellOf = (sign: number): Scene['cells'][number] | undefined => scene.cells.find((c) => c.sign === sign)
  const kringCell = ring && kbd !== null ? cellOf(kbd) : undefined
  const tringTok = ring && kbd !== null && kTok !== null ? scene.tokens.find((t) => t.id === kTok && t.sign === kbd) : undefined
  const figSel = ringSet && selTok ? scene.tokens.find((t) => t.kind === 'natal' && t.id === selTok.id) : undefined
  // Show how (IN-yoga §13.4): a mark shows from its step on (`stepShown`); at rest every mark but the veto hatch shows;
  // a clause isolated from the legend (`only`, §13.10) shows its own marks alone
  const upTo = figure?.upTo ?? null
  const only = upTo !== null && figure?.only === true
  // East's Lagna cell: its 1.5 px Lagna edge covers the 1 px the edge reaches into the cell, so its figure edge is drawn
  // on that edge's band, over the cell's ground (IN-yoga §13.1)
  const lagnaCell = scene.lagnaEdge === null ? undefined : scene.cells.find((c) => c.vis === scene.lagnaEdge)
  // a bhāva's figure edge (IN-yoga §13.1): its dotted outline where a clause the birth time decides falls there (a shown
  // clause's, or at its step a cancellation's), else its dashed one (`figShown`). Every side at one weight: a side
  // another cell edges at this step (or East's Lagna cell, whose edge stands on its band) drawn by each clipped inside
  // itself (`clip`), the two halves making the stroke, every other side drawn whole by its one cell (`figureEdgeSides`);
  // East's Lagna cell's edge on its band, clipped to it
  const edgeSidesOf = figureEdgeSides(scene.cells, lagnaCell?.sign ?? null, upTo, only)
  // the figure's knock-outs, drawn only where they have work: round the rings where a bhāva is edged, round the Lagna's
  // lines where a cancellation hatches (IN-yoga §13.1)
  const edgedAny = scene.cells.some((c) => edged(c.fig))
  const vetoed = scene.cells.some((c) => (c.fig?.veto.length ?? 0) > 0)
  const figEdge = (c: Scene['cells'][number], clip: string, ground = false): ReactNode => {
    const f = c.fig
    if (!edged(f)) return null
    const on = figShown(f, upTo, only)
    // East's Lagna cell (`ground`): the edge's band laid with the cell's own ground first (the chart's fill, and the lit
    // wash where it is lit), shown while the edge is, so the gaps between its dashes or dots show ground, not the
    // Lagna's ink (IN-yoga §13.1)
    const edgeOn = on.dot || on.dash
    const sides = ground ? { whole: '', halves: sidesPath(c.hover) } : (edgeSidesOf.get(c.sign) ?? { whole: '', halves: '' })
    const kinds = [...(f.dot.length > 0 || f.vetoDot.length > 0 ? [{ k: 'dot', on: on.dot }] : []), ...(f.dash.length > 0 ? [{ k: 'dash', on: on.dash }] : [])]
    return (
      <>
        {ground && <polygon points={c.hover} className={`fig-edge gnd fig-m${edgeOn ? '' : ' off'}`} clipPath={`url(#${clip})`} />}
        {ground && f.lit.length > 0 && <polygon points={c.hover} className={`fig-edge gnd lit fig-m${edgeOn && on.lit ? '' : ' off'}`} clipPath={`url(#${clip})`} />}
        {kinds.map(({ k, on: shown }) => (
          <Fragment key={k}>
            {sides.whole && <path d={sides.whole} className={`fig-edge ${k} fig-m${shown ? '' : ' off'}`} />}
            {sides.halves && <path d={sides.halves} className={`fig-edge ${k} fig-m${shown ? '' : ' off'}`} clipPath={`url(#${clip})`} />}
          </Fragment>
        ))}
      </>
    )
  }
  const lines = chartText(set, order)
  const nf = (v: number): string => toNumerals(String(v), numerals)
  // the aṣṭakavarga form's house as spoken (the hit's name, the house list): the house in `houseLabel`'s words (W17),
  // its number said open when house 1 is (W8: the sign in each house is the working chart's), then its points and
  // whether the birth time leaves them open (W14). Each fact is marked by its own key: an open lagna with a fixed
  // number says the house varies and the points do not.
  const avHouseText = (h: number, sign: number): string =>
    `House ${h}${open(set.lagnaVaries)}, ${signName(sign - 1, 'iast')} (${signEnglish(sign - 1)}): ${avNums ? `${avNums[sign - 1]} points${avOpenAt(sign) ? VARIES_SR : ''}` : 'points not computed'}`

  const svg = (
    <svg
      ref={svgRef}
      className={`chart-svg chart-${style}${avNums ? ' chart-av' : ''}`}
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: W, height: H, ...(picture ? { margin: `${-offset}px 0 0 ${-offset}px` } : {}) }}
      role={picture ? 'img' : 'group'}
      aria-roledescription={picture ? undefined : 'chart'}
      aria-label={label}
      aria-details={figure?.details}
      onClick={picture ? undefined : onClick}
      onKeyDown={picture ? undefined : onKeyDown}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setRing(false)
      }}
    >
      <title lang={figure && hasIastMark(title) ? 'sa-Latn' : undefined}>{title}</title>
      <defs>
        <pattern id={hatchId} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5" className="hatch-l" />
        </pattern>
        {/* the figure's broken hatch: a cancellation that does not apply or hold (IN-yoga §13.1) */}
        {hasOpenVeto && (
          <pattern id={`${hatchId}-o`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" className="hatch-l open" />
          </pattern>
        )}
        {numbers && bands && (
          <pattern id={dotsId} width={DOT_PITCH} height={DOT_PITCH} patternUnits="userSpaceOnUse">
            <circle cx={DOT_PITCH / 2} cy={DOT_PITCH / 2} r={DOT_R} className="pat-dot" />
          </pattern>
        )}
        <radialGradient id={haloId}>
          <stop offset="0" className="halo-s0" />
          <stop offset="0.55" className="halo-s1" />
          <stop offset="1" className="halo-s2" />
        </radialGradient>
        <clipPath id={clipId}>
          <rect x={scene.clip.x} y={scene.clip.y} width={r2(scene.clip.w)} height={r2(scene.clip.h)} />
        </clipPath>
        <mask id={koId} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
          <rect x="0" y="0" width={W} height={H} style={{ fill: '#fff' }} />
          {scene.ko.map((k, i) => (
            <KoEl key={i} k={k} />
          ))}
          {/* in the figure, a window round each Lagna line too: South's corner lines run at the veto hatch's 45°, and
              would read as two more of its lines (IN-yoga §13.1) */}
          {vetoed &&
            scene.lagnaLines.map((l, i) => (
              <polygon key={`lg${i}`} points={lineWindow(l, LAGNA_LINE_HALF + KO_LINE_CLEAR)} style={{ fill: '#000' }} />
            ))}
        </mask>
        {/* the full diagonal's mask: the same windows round the text, none round the Lagna lines themselves */}
        {lagnaCutId !== null && (
          <mask id={lagnaCutId} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
            <rect x="0" y="0" width={W} height={H} style={{ fill: '#fff' }} />
            {scene.ko.map((k, i) => (
              <KoEl key={i} k={k} />
            ))}
          </mask>
        )}
        {/* the figure's edges keep RING_OUT from every ring shown: a window round each, so the dashes or dots, which reach
            1 px into the cell, never run beside a ring's stroke 0.5 px off (IN-yoga §13.1) */}
        {edgedAny && (
          <mask id={`${uid}-fek`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
            <rect x="0" y="0" width={W} height={H} style={{ fill: '#fff' }} />
            {scene.tokens
              .filter((t) => t.kind === 'natal' && t.sel && t.pill)
              .map((t) => {
                const g = RING_HALF + RING_OUT
                const p = t.pill!
                return <rect key={t.id} x={r2(p.x - g)} y={r2(p.y - g)} width={r2(p.w + 2 * g)} height={r2(p.h + 2 * g)} rx={r2(PILL_RX + g)} style={{ fill: '#000' }} />
              })}
          </mask>
        )}
        {/* one mask per band C cell: a clearing that reaches past its cell's line takes only that cell's dots */}
        {scene.cells
          .filter((c) => c.band === 'C')
          .map((c) => (
            <mask key={c.sign} id={`${koDotsId}-${c.sign}`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
              <rect x="0" y="0" width={W} height={H} style={{ fill: '#fff' }} />
              {scene.koDots
                .filter((k) => k.sign === c.sign)
                .map((k, i) => (
                  <KoEl key={i} k={k} />
                ))}
            </mask>
          ))}
      </defs>
      <rect className="chart-bg" x={scene.ground.x} y={scene.ground.y} width={scene.ground.w} height={scene.ground.h} />

      {/* fills: AV bands, the focus bhāva, lit signs. `.hv` draws nothing: it marks each cell's group for the AV view's
          e2e lookup of its band (test/e2e/steps/ashtakavarga.mjs), until that reads `.fill-band[data-sign]` (U2 request) */}
      <g className="fills" aria-hidden="true" clipPath={`url(#${clipId})`}>
        {scene.cells.map((c) => (
          <g key={c.sign}>
            {c.band && <polygon points={c.points} className={`fill-band fill-band-${c.band}`} data-sign={c.sign} />}
            {c.focus && <polygon points={c.points} className="h-rel" />}
            {c.lit && !c.focus && <polygon points={c.points} className="h-lit" />}
            {c.fig && c.fig.lit.length > 0 && <polygon points={c.points} className={`fig-lit fig-m${figShown(c.fig, upTo, only).lit ? '' : ' off'}`} data-house={c.house} />}
            {!picture && <polygon points={c.hover} className="hv" data-sign={c.sign} />}
          </g>
        ))}
      </g>

      {/* the focused graha's dark-theme halo, clipped to the visible part of its own house */}
      <g className="halos" aria-hidden="true">
        {scene.tokens
          .filter((t) => t.halo)
          .map((t) => {
            const c = cellOf(t.sign)
            const clip = `${uid}-hc-${t.id.replace(/[^a-zA-Z0-9]/g, '')}`
            return c && t.halo ? (
              <g key={t.id}>
                <clipPath id={clip}>
                  <polygon points={c.vis} />
                </clipPath>
                <circle className={t.ring ? `halo ring${t.sel ? ' on' : ''}` : 'halo'} cx={r2(t.halo.cx)} cy={r2(t.halo.cy)} r={r2(t.halo.r)} fill={`url(#${haloId})`} clipPath={`url(#${clip})`} />
              </g>
            ) : null
          })}
      </g>

      {/* the full-dṛṣṭi hatch (focus or extra highlight), the hover hatch (shown by chart.css), the AV band B hatch; the
          knock-out mask cuts every one of them in a clean window round the ink. The band C dots have their own mask, the
          same windows on the dot grid, so no dot is cut (issue U2-w2r-2) */}
      <g className="hatches" aria-hidden="true" clipPath={`url(#${clipId})`} mask={`url(#${koId})`}>
        {scene.cells.map((c) => (
          <g key={c.sign}>
            {c.hatch && <polygon points={c.points} fill={`url(#${hatchId})`} className="hatch" />}
            {/* a cancellation's veto (IN-yoga §13.1): drawn at every step, shown at its own, so it comes in as a mark does;
                broken where the cancellation does not apply or hold */}
            {c.fig?.veto.map((step) => {
              const open = c.fig?.vetoOpen.includes(step) === true
              return <polygon key={`v${step}`} points={c.points} fill={`url(#${hatchId}${open ? '-o' : ''})`} className={`hatch${open ? ' open' : ''} fig-m${upTo === step ? '' : ' off'}`} data-house={c.house} data-step={step} />
            })}
            {!c.hatch && c.from && <polygon points={c.points} fill={`url(#${hatchId})`} className="hh" data-from={c.from} />}
            {c.band === 'B' && <polygon points={c.points} fill={`url(#${hatchId})`} className="band-pat" />}
          </g>
        ))}
      </g>
      {numbers && bands && (
        <g className="band-dots" aria-hidden="true" clipPath={`url(#${clipId})`}>
          {scene.cells
            .filter((c) => c.band === 'C')
            .map((c) => (
              <polygon key={c.sign} points={c.points} fill={`url(#${dotsId})`} className="band-pat" data-sign={c.sign} mask={`url(#${koDotsId}-${c.sign})`} />
            ))}
        </g>
      )}

      <g className="chart-lines" aria-hidden="true">
        <g clipPath={`url(#${clipId})`}>
          {scene.ortho && <path className="ln ortho" d={scene.ortho} />}
          {scene.diag && <path className="ln diag" d={scene.diag} />}
        </g>
        {scene.frame && <rect className="frame" x={scene.frame.x} y={scene.frame.y} width={r2(scene.frame.w)} height={r2(scene.frame.h)} />}
      </g>

      {/* the figure's edges (IN-yoga §13.1): a failing clause's bhāva dashed, a clause the birth time decides dotted, each
          the cell's own outline 2 px wide centred on its line (1 px into each cell, inside every token's LINE_CLEAR): a
          side another cell edges at the step as two halves, each clipped inside its cell, every other side whole; the
          dotted edge stands for the dashed one where both fall on a bhāva; East's Lagna cell's after its Lagna edge */}
      {scene.cells.some((c) => c !== lagnaCell && edged(c.fig)) && (
        <g className="fig-edges" aria-hidden="true" mask={`url(#${uid}-fek)`}>
          {scene.cells.map((c) =>
            c === lagnaCell || !edged(c.fig) ? null : (
              <g key={c.sign} data-house={c.house}>
                <clipPath id={`${uid}-fe${c.sign}`}>
                  <polygon points={c.vis} />
                </clipPath>
                {figEdge(c, `${uid}-fe${c.sign}`)}
              </g>
            ),
          )}
        </g>
      )}

      {/* hover (painted by chart.css from data-hover-sign): the house's own lines, HOVER_W (2 px) of --chart-frame over
          them, inside the frame's clip; every token box and numeral keeps 1 px of ground from it (verify(): LINE_CLEAR,
          NUM_CLEAR), so no mask. Under the marks: East's 1.5 px lagna edge stays whole, the hover showing outside it */}
      {!picture && (
        <g className="hovers" aria-hidden="true" clipPath={`url(#${clipId})`}>
          {scene.cells.map((c) => (
            <polygon key={c.sign} points={c.hover} className="hvl" data-sign={c.sign} />
          ))}
        </g>
      )}

      <g className="marks" aria-hidden="true">
        {scene.lagnaLines.map((l, i) => (
          <line
            key={i}
            className={`lagna-mark${scene.lagnaVaries ? ' vy' : ''}`}
            x1={r2(l.x1)}
            y1={r2(l.y1)}
            x2={r2(l.x2)}
            y2={r2(l.y2)}
            mask={lagnaCutId === null ? undefined : `url(#${lagnaCutId})`}
          />
        ))}
        {scene.lagnaEdge && (
          <>
            <clipPath id={`${uid}-lc`}>
              <polygon points={scene.lagnaEdge} />
            </clipPath>
            <polygon className={`lagna-edge${scene.lagnaVaries ? ' vy' : ''}`} points={scene.lagnaEdge} clipPath={`url(#${uid}-lc)`} />
            {lagnaCell && edged(lagnaCell.fig) && (
              <g className="fig-edges lg" data-house={lagnaCell.house} mask={`url(#${uid}-fek)`}>
                {figEdge(lagnaCell, `${uid}-lc`, true)}
              </g>
            )}
          </>
        )}
        {/* the Moon's sign: dashed and grey where the engine leaves it open, its dash closing the circle in whole periods */}
        {scene.ring && (
          <circle
            className={`cring${scene.ring.varies ? ' vy' : ''}`}
            cx={r2(scene.ring.cx)}
            cy={r2(scene.ring.cy)}
            r={r2(scene.ring.r)}
            style={scene.ring.varies ? ({ '--ring-dash': `${ringDash(r2(scene.ring.r)).toFixed(4)}px` } as CSSProperties) : undefined}
          />
        )}
      </g>

      <g className="sign-text" aria-hidden="true">
        {scene.numerals.map((t) => (
          <SText key={`n${t.sign}`} t={t} />
        ))}
        {scene.furniture.map((t, i) => (
          <SText key={`f${i}`} t={t} />
        ))}
        {scene.centre
          .filter((t) => t.text)
          .map((t, i) => (
            <SText key={`c${i}`} t={t} />
          ))}
        {/* a number counted from an open lagna (C17, U2 §5 deviation 8): the shared varies mark's dotted rule under it */}
        {[...scene.numerals, ...scene.furniture].map((t, i) => (t.vu ? <line key={`nv${i}`} className="num-vu" x1={r2(t.vu.x1)} x2={r2(t.vu.x2)} y1={t.vu.y} y2={t.vu.y} /> : null))}
        {/* the centre's open Lagna (unknown time): the shared varies mark's dotted rule under its value (W14) */}
        {scene.centre.map((t, i) => (t.vu ? <line key={`cv${i}`} className="ctr-vu" x1={r2(t.vu.x1)} x2={r2(t.vu.x2)} y1={t.vu.y} y2={t.vu.y} /> : null))}
        {scene.separators.map((l, i) => (
          <line key={`s${i}`} className="tsep" x1={r2(l.x1)} x2={r2(l.x2)} y1={l.y} y2={l.y} />
        ))}
      </g>

      {numbers ? (
        <g className="av-numbers" aria-hidden="true">
          {scene.av.map((t) => (
            <SText key={t.sign} t={t} />
          ))}
          {/* an open number's dotted rule (W14, the shared varies mark; chartScene `SceneAvNumber.vu`) */}
          {scene.av.map((t) => (t.vu ? <line key={`vu${t.sign}`} className="av-vu" x1={r2(t.vu.x1)} x2={r2(t.vu.x2)} y1={t.vu.y} y2={t.vu.y} data-sign={t.sign} /> : null))}
        </g>
      ) : (
        <g className={`labels${script === 'hi' ? ' deva' : ''}`} aria-hidden="true">
          {scene.tokens.map((t) => (
            <TokenG key={t.id} t={t} fsel={figSel !== undefined && figSel.id === t.id} basis={basis} />
          ))}
        </g>
      )}

      {/* the figure's badges (IN-yoga §13.2): one per shown clause with a count or a role, in the room its cell leaves */}
      {scene.badges.length > 0 && (
        <g className="fig-badges" aria-hidden="true">
          {scene.badges.map((b) => (
            <g key={b.key} className={`fbdg fig-m ${b.pass ? 'pass' : 'fail'}${b.varies ? ' vy' : ''}${b.title !== undefined ? ' ttl' : ''}${stepShown(b.step, upTo, only) ? '' : ' off'}`} data-key={b.key} data-house={b.house} data-subject={b.subject ?? undefined}>
              {b.title !== undefined && <title>{b.title}</title>}
              {b.leader && <line className="fbdg-ld" x1={r2(b.leader.x1)} y1={r2(b.leader.y1)} x2={r2(b.leader.x2)} y2={r2(b.leader.y2)} />}
              <rect x={r2(b.box.x0 + 0.5)} y={r2(b.box.y0 + 0.5)} width={r2(b.box.x1 - b.box.x0 - 1)} height={r2(b.box.y1 - b.box.y0 - 1)} rx={BADGE_RX} />
              <text x={r2(b.tx)} y={r2(b.ty)}>
                {badgeRuns(b.text).map((r, i) =>
                  r.lang ? (
                    <tspan key={i} lang={r.lang}>
                      {r.text}
                    </tspan>
                  ) : (
                    r.text
                  ),
                )}
              </text>
            </g>
          ))}
        </g>
      )}

      {kringCell && (
        <g aria-hidden="true">
          <clipPath id={`${uid}-kc`}>
            <polygon points={kringCell.vis} />
          </clipPath>
          <polygon className="kring" points={kringCell.vis} clipPath={`url(#${uid}-kc)`} />
        </g>
      )}
      {/* the keyboard's token ring; in the figure on the token's own ring (its row's shared top and bottom, IN-yoga §2) */}
      {tringTok &&
        (figure && tringTok.pill ? (
          <rect className="tring" aria-hidden="true" x={r2(tringTok.pill.x)} y={r2(tringTok.pill.y)} width={r2(tringTok.pill.w)} height={r2(tringTok.pill.h)} rx={PILL_RX} data-id={tringTok.id} />
        ) : (
          <rect className="tring" aria-hidden="true" x={r2(tringTok.box.x0 - 2.5)} y={r2(tringTok.box.y0 - 2)} width={r2(tringTok.box.x1 - tringTok.box.x0 + 5)} height={r2(tringTok.box.y1 - tringTok.box.y0 + 4)} rx={3} data-id={tringTok.id} />
        ))}

      {!picture && (
        <g className="hits">
          {scene.cells.map((c) => {
            const h = houseOfSign(c.sign, set.lagnaSign)
            // the focused graha's house says so: the token is a virtual item with no element of its own
            // a house holding the figure's ringed grahas says so (IN-yoga §5)
            const ringedHere = ringSet
              ? set.tokens.filter((t) => t.kind === 'natal' && t.sign === c.sign && ringSet.has(t.id)).map((t) => pointEnglish(t.point as PointId))
              : []
            const aria = numbers
              ? avHouseText(h, c.sign)
              : `${houseLabel(set, h, order)}${selTok && selTok.sign === c.sign ? `; ${pointEnglish(selTok.point as PointId)} selected` : ''}${ringedHere.length ? `; ringed: ${ringedHere.join(', ')}${ringVaries}` : ''}`
            return (
              <polygon
                key={c.sign}
                className="cell-hit"
                points={c.points}
                data-hit={c.sign}
                role="button"
                tabIndex={c.sign === rovingSign ? 0 : -1}
                aria-label={aria}
                aria-pressed={focus?.kind === 'sign' && focus.sign === c.sign}
                onFocus={(e) => {
                  if (c.sign !== kbd) setKTok(null)
                  setKbd(c.sign)
                  setRing(e.currentTarget.matches(':focus-visible'))
                }}
              >
                {/* the open number's unknown-time title (W16), on its house: the hit lies over the drawing */}
                {numbers && avOpenAt(c.sign) && <title>{variesTitle('Points')}</title>}
                {/* the order basis of a house that holds a graha, as its tokens' titles state it (SCOPE C80) */}
                {!numbers && basis !== null && set.tokens.some((t) => t.sign === c.sign && isNatalGraha(t)) && <title>{basis}</title>}
              </polygon>
            )
          })}
        </g>
      )}
    </svg>
  )

  // ------------------------------------------------------------------ card heading (opt-in)
  const toggle = <ChartTableToggle pressed={tableOn} onToggle={toggleTable} />
  const showToggle = !picture && !compact && !controlled
  let heading: ReactNode = null
  if (props.heading) {
    const nm = from === 'moon' ? CANDRA_NAME : VARGA_IAST[varga]
    // `D1`, or the Moon's code in the label script for the Candra lagna (`चं` over the chart's own चं token)
    const key = chartKey(varga, from, display)
    // the Vargas tiles' own words for the method (vargaNames), so a varga reads the same in every heading
    const note = numbers ? null : chartNote(chart, varga, from, methodInfo)
    const captionOn = !numbers && (props.caption === undefined ? display.chartAids.caption : !!props.caption)
    const cap = captionOn && typeof props.caption !== 'boolean' && props.caption !== undefined ? props.caption : captionOn ? <CaptionLine chart={chart} set={set} /> : null
    heading = (
      <div className="chart-h">
        <HeadRow note={note && props.heading === true ? note : null} toggle={showToggle ? toggle : null}>
          {props.heading === true ? (
            <span className="vname">
              <b lang={devaLang(key)}>{key}</b>
              {/* a no-break space: `.vname` is a flex box, where a plain space between items is not rendered */}
              {'\u00a0'}
              <span lang="sa-Latn">{nm.iast}</span>
              <span className="deva" lang="sa-Deva">
                {nm.deva}
              </span>
            </span>
          ) : (
            <span className="vname">{props.heading}</span>
          )}
        </HeadRow>
        {cap && <div className="r2">{cap}</div>}
      </div>
    )
  }
  const floatingToggle = showToggle && !props.heading
  // the revealed toggle sits outside the drawing, never over its line work (issue U2-qa2-7): beside the frame's top
  // right where the stage leaves the room, else just above that corner
  const ttSide = width !== null && (width - W) / 2 >= TT_FLOAT + 2 * TT_GAP ? 'right' : 'above'
  const deg = scene.drewDegrees
  const popH = popOn ? houseOfSign(popOn.sign, set.lagnaSign) : 0
  // the house's bodies in its cell's order (natal, then transit), as the table and the spoken house list them
  const popBodies = popOn ? cellTokens(set, popOn.sign, order) : []

  return (
    <figure
      className={`chart chart-${style}${compact && !picture ? ' compact' : ''}${props.className ? ` ${props.className}` : ''}`}
      data-varga={varga}
      data-chart-id={chartId}
      data-from={from}
      data-s={scene.s}
      data-sh={scene.sh !== scene.s ? scene.sh : undefined}
      data-sc={scene.z.k}
      data-deg={deg ? '1' : '0'}
      data-pad={PAD}
      data-dpr={scene.dpr}
      data-verify={verifyKey}
      data-figure={figure ? figure.ring.join(' ') : undefined}
      data-figure-varies={figure?.varies ? '' : undefined}
      style={{ '--chart-w': `${W}px` } as CSSProperties}
    >
      {heading}
      <div className={picture ? 'chart-stage is-picture' : 'chart-stage'} ref={stageRef}>
        {tableOn ? <ChartTable set={set} order={order} basis={basis} numbers={avNums} numbersVaries={avOpen} notComputed={!!numbers && !avNums} W={W} numerals={numerals} letters={letters} title={title} /> : svg}
        {popOn && !tableOn && (
          <ChipPopover
            popRef={popRef}
            svgRef={svgRef}
            headId={`${uid}-poph`}
            anchor={popOn.anchor}
            house={nf(popH)}
            signIast={signName(popOn.sign - 1, 'iast')}
            lagnaVaries={set.lagnaVaries}
            bodies={popBodies}
            basis={basis}
            numerals={numerals}
            letters={letters}
            onClose={closePop}
            onFocusLost={() => focusHit(popOn.sign)}
          />
        )}
      </div>
      {/* after the drawing in the tab order: a dialog's first focus lands on the chart, never on this hidden toggle */}
      {floatingToggle && (
        <div className={ttFocus || tableOn ? 'chart-tt-float' : 'visually-hidden'} data-side={ttSide} onFocus={() => setTtFocus(true)} onBlur={() => setTtFocus(false)}>
          {toggle}
        </div>
      )}
      {!picture && (
        <ol className="visually-hidden" aria-label={`${title}, every house`}>
          {numbers
            ? Array.from({ length: 12 }, (_, i) => <li key={i}>{avHouseText(i + 1, signOfHouse(i + 1, set.lagnaSign))}</li>)
            : lines.map((t, i) => (
                // the figure's house lines carry their IAST runs' lang and the numerals in force (IN-yoga §5)
                <li key={i}>{figure ? <Txt>{toNumerals(t, numerals)}</Txt> : t}</li>
              ))}
          {!numbers && basis !== null && <li>{grahaOrderSpoken(set)}</li>}
          {figure && <li>{figure.spoken}</li>}
        </ol>
      )}
      {/* mounted with the drawing: after a "Show as table" round trip its listener binds the new <svg> */}
      {!picture && !tableOn && <HoverLayer svgRef={svgRef} scene={scene} target={hoverTarget} resolve={resolveHover} />}
      {props.footer}
    </figure>
  )
}

/**
 * The heading's r1 (DESIGN §5 Chart card): the name, a spacer, the scheme note, the table toggle. The note is fitted by
 * whole segments from the row's measured room, never cut inside (issue U2-qa1-3): the method prefix and the note, else the
 * note alone, else neither (its `title` still names it).
 */
function HeadRow(props: { children: ReactNode; note: { pre: string; text: string; full: string } | null; toggle: ReactNode }): React.JSX.Element {
  const { note } = props
  const rowRef = useRef<HTMLDivElement>(null)
  const noteRef = useRef<HTMLSpanElement>(null)
  const fontsGen = useFontsReady()
  const [level, setLevel] = useState<0 | 1 | 2>(0)
  const full = note?.full ?? ''
  const text = note?.text ?? ''
  const pre = note?.pre ?? ''
  useLayoutEffect(() => {
    const row = rowRef.current
    const el = noteRef.current
    if (!row || !el || !full) return
    void fontsGen
    const fit = (): void => {
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0
      let used = 0
      for (const c of Array.from(row.children)) if (c !== el && !c.classList.contains('grow')) used += c.getBoundingClientRect().width
      // every child but the note and the spacer, and the gaps between all of them
      const room = row.clientWidth - used - gap * (row.children.length - 1)
      const cs = getComputedStyle(el)
      const size = parseFloat(cs.fontSize)
      const wt = Number(cs.fontWeight)
      const weight: 400 | 500 | 600 = wt >= 600 ? 600 : wt >= 500 ? 500 : 400
      const fits = (t: string): boolean => measureText(t, size, weight) <= room - 0.5
      setLevel(fits(full) ? 0 : pre && fits(text) ? 1 : 2)
    }
    fit()
    // The room changes with the row and with any item beside the note (a face that arrives after the bundled ones, a
    // gloss or key drawn in a later commit), which may not resize the row: each is observed, and an item added later
    // too. The note and the spacer are not: their widths follow the fit.
    const ro = new ResizeObserver(fit)
    const observeItems = (): void => {
      for (const c of Array.from(row.children)) if (c !== el && !c.classList.contains('grow')) ro.observe(c)
    }
    ro.observe(row)
    observeItems()
    const mo = new MutationObserver(() => {
      observeItems()
      fit()
    })
    mo.observe(row, { childList: true })
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [full, text, pre, fontsGen])
  return (
    <div className="r1" ref={rowRef}>
      {props.children}
      <span className="grow" />
      {note && (
        <span className="h-note" ref={noteRef} title={note.full} data-fit={level}>
          {level === 0 ? note.full : level === 1 ? note.text : ''}
        </span>
      )}
      {props.toggle}
    </div>
  )
}

/** The r2 caption's fit rungs (U2 §1 `caption`): the whole line, then the Lagna's degree out of sight, then tight separators. */
type CaptionFit = 0 | 1 | 2

/**
 * r2 caption (DESIGN §5 Chart card): `Lagna Cn 19°24′ · lord Mo in 1 · Moon in 1`, one non-flex span. It is fitted to
 * its measured room by rungs that shorten and never cut (U2 §1 `caption`; S12's Sandhi slots at their 216 px floor
 * cut `… · Moo…`): first the Lagna's degree leaves the line (`Lagna Cn · …`, as East's centre has `lagnaShort`; it stays
 * in the spoken text, visually hidden in place, and in the line's title), then the separators tighten (`.cap.tight`).
 * Each rung is measured in the page before paint; a new caption, room or font starts again from the whole line.
 */
function CaptionLine({ chart, set }: { chart: ChartResult; set: ChartTokenSet }): React.JSX.Element {
  const { display } = useApp()
  const c = chartCaption(chart, set, display)
  const n = (v: number): string => toNumerals(String(v), display.format.numerals)
  const moon = set.from === 'moon'
  const capRef = useRef<HTMLSpanElement>(null)
  const lastRef = useRef<HTMLSpanElement>(null)
  const fontsGen = useFontsReady()
  const [room, setRoom] = useState(0)
  // the rung reached for one caption, room and font load; anything else starts from the whole line
  const full = `Lagna ${c.lagna} · lord ${c.lord} in ${n(c.lordHouse)} · ${c.other} in ${n(c.otherHouse)}`
  const fitKey = `${full}|${room}|${fontsGen}`
  const [reached, setReached] = useState<{ key: string; fit: CaptionFit }>({ key: fitKey, fit: 0 })
  const fit: CaptionFit = reached.key === fitKey ? reached.fit : 0
  useLayoutEffect(() => {
    const row = capRef.current?.parentElement
    if (!row) return
    const measure = (): void => setRoom(row.getBoundingClientRect().width)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(row)
    return () => ro.disconnect()
  }, [])
  useLayoutEffect(() => {
    const el = capRef.current
    const last = lastRef.current
    // nothing to fit before the room is measured, or on the last rung
    if (!el || !last || room === 0 || fit === 2) return
    // The drawn line, from its first letter to its last fact (the visually hidden words after it left out), against its
    // box: an overflow-hidden flex item, the line's own width where the line fits and the room where it does not, so
    // the line passes the box only when cut, and an ellipsis shows once it passes by any fraction, which scrollWidth
    // (whole pixels) can miss. (Review 1 rerun: the advance measured against the box less 0.5 px read every fitting
    // line, its box its own width, as cut, and put every caption on the last rung at 1440.)
    const r = document.createRange()
    r.setStart(el, 0)
    r.setEndAfter(last)
    const over = r.getBoundingClientRect().right > el.getBoundingClientRect().right + 0.01
    if (!over) return
    // a rung that changes nothing on this line (no degree drawn) is passed over
    const next: CaptionFit = fit === 0 && c.deg !== null ? 1 : 2
    setReached({ key: fitKey, fit: next })
  }, [fit, fitKey, room, c.deg])
  // unknown birth time: the lagna, its lord and every house count the caption names follow the working chart; a graha
  // whose own sign is open moves its count too
  const lagnaOpen = set.lagnaVaries
  const lordOpen = lagnaOpen || set.tokens.some((t) => t.point === set.lagnaLord && t.varies)
  const otherOpen = lagnaOpen || set.tokens.some((t) => t.point === (set.from === 'moon' ? 'Su' : 'Mo') && t.varies)
  const vy = (on: boolean, cls = ''): string | undefined => (on ? `${cls} vy`.trim() : cls || undefined)
  // the shared varies mark (W16): the dotted rule and the unknown-time title, the fact named first
  const tip = (on: boolean, fact: string): string | undefined => (on ? variesTitle(fact) : undefined)
  // One line of marks of two sizes (a Devanagari mark is 1.1em, a Latin house count the caption's 11 px), so the caption
  // is the line (base.css `.vy-line`, W18): its 0.42em (4.62 px) is every mark's depth. Per mark, `मि 4°11′` and `बु`
  // took 5.08 px at 12.1 px and the `9`s 4.62 at 11, one device pixel apart at 2x (w2r U2-q2 157, 4.57 against 4.07).
  return (
    <span className={`cap vy-line${fit === 2 ? ' tight' : ''}`} ref={capRef} title={fit > 0 ? full : undefined} data-fit={fit}>
      Lagna{' '}
      {/* `Lagna = Moon Aq`: one fact, the item separator only between facts (issue U2-qa2-5) */}
      {moon && <>{CANDRA_LAGNA_PRE} </>}
      <span className={vy(lagnaOpen, 'lg num')} title={tip(lagnaOpen, 'Lagna')} lang={devaLang(moon ? c.sign : c.lagna)}>
        {c.sign}
        {c.deg !== null && (fit === 0 ? ` ${c.deg}` : <span className="visually-hidden"> {c.deg}</span>)}
      </span>
      <span className="sep">·</span>lord{' '}
      <b className={vy(lagnaOpen)} title={tip(lagnaOpen, 'Lagna lord')} lang={devaLang(c.lord)}>
        {c.lord}
      </b>{' '}
      in{' '}
      <span className={vy(lordOpen, 'num')} title={tip(lordOpen, 'The lagna lord’s house')} lang={devaLang(n(c.lordHouse))}>
        {n(c.lordHouse)}
      </span>
      <span className="sep">·</span>
      {c.other} in{' '}
      <span className={vy(otherOpen, 'num')} title={tip(otherOpen, `The ${c.other}’s house`)} lang={devaLang(n(c.otherHouse))} ref={lastRef}>
        {n(c.otherHouse)}
      </span>
      {(lagnaOpen || lordOpen || otherOpen) && <span className="visually-hidden">; each underlined value {VARIES}</span>}
    </span>
  )
}

/**
 * A house with no bodies in "Show as table" (W15): the one empty value, an em dash in text-3 that a screen reader hears
 * as "none" (`SrText`: left out of a selection, so a copy reads the "—" that is seen), as every view writes it.
 */
function NoBodies(): React.JSX.Element {
  return (
    <span className="ct-none">
      <span aria-hidden="true">—</span>
      <SrText>none</SrText>
    </span>
  )
}

/**
 * "Show as table": the twelve houses in a table of the chart's own width, at least its height. The rows share the square
 * (the table stretches to it); a house whose bodies wrap makes the box taller, never a scrollbar (issue U2-qa1-4).
 * Exported for its static render in test/ui/chartScene.test.ts (the varies marks' `lang` and line).
 */
export function ChartTable(props: {
  set: ChartTokenSet
  /** The cells' natal order (ChartView's `cellOrder`): each row lists its house's bodies as the cell draws them (`cellTokens`). */
  order: 'longitude' | 'canonical'
  /** The order basis each graha states in its title, and the caption once (`grahaOrderSpoken`), where that order is graha order (SCOPE C80). */
  basis?: string | null
  numbers: readonly number[] | null
  /** Unknown birth time (W14): per sign index 0..11, the engine leaves that number open; its cell carries the varies mark. */
  numbersVaries?: readonly boolean[] | null
  /** The aṣṭakavarga form without twelve numbers: its cells say so. */
  notComputed: boolean
  W: number
  numerals: 'latin' | 'devanagari'
  letters: { R: string; C: string }
  title: string
}): React.JSX.Element {
  const { set, numbers, W } = props
  const n = (v: number): string => toNumerals(String(v), props.numerals)
  return (
    <div className="chart-table" style={{ width: W, minHeight: W }}>
      <table className="data-table compact">
        <caption className="visually-hidden">{props.basis ? `${props.title}. ${grahaOrderSpoken(props.set)}` : props.title}</caption>
        <thead>
          <tr>
            {/* the house and sign columns in the drawing's own words, Sanskrit in IAST (issue U2-w2r-8) */}
            <th scope="col">
              <span lang="sa-Latn">Bhāva</span>
            </th>
            <th scope="col">
              <span lang="sa-Latn">Rāśi</span>
            </th>
            <th scope="col">{numbers || props.notComputed ? 'Points' : 'In the house'}</th>
          </tr>
        </thead>
        {/* One table of marks that are not siblings (an open sign's abbreviation in one token, an open degree in the next,
            an open letter in a superscript), so the body is the line (base.css `.vy-line`, W18): where any mark in the
            table holds Devanagari, the body's 0.42em (5.04 px at its 12 px) is every mark's depth, in every row, and
            each row draws its rules on one device row. Per row (the bodies cell the line), one table drew a row of
            Latin marks at 3 px under a row holding `चं` at 5.04, 2 CSS px apart down one column (QA w2r U2-q3 159, rows
            3 and 9); per mark, `चं`'s rule 2 px under a Latin degree's beside it (U2-q2 159 row 9, 227 row 5). A table
            with no Devanagari mark keeps 3 px. */}
        <tbody className="vy-line">
          {Array.from({ length: 12 }, (_, i) => {
            const h = i + 1
            const sign = signOfHouse(h, set.lagnaSign)
            const toks = cellTokens(set, sign, props.order)
            return (
              <tr key={h}>
                <th scope="row" className="num" lang={devaLang(n(h))}>
                  {n(h)}
                </th>
                <td>
                  {set.lagnaVaries ? (
                    // Unknown birth time with house 1 open: every row's house-and-sign pairing (and so the house of each
                    // body it lists) changes with the birth time, so each Rāśi is the shared varies mark (W8, W16), as
                    // the drawing says `House N (varies with birth time)` and the Grahas table dots its Bhāva. The
                    // spoken words stand outside the IAST run, in the table's own language.
                    <>
                      <span className="ct-rasi vy" lang="sa-Latn" title={variesTitle('Rāśi of this bhāva')}>
                        {signName(sign - 1, 'iast')}
                      </span>
                      <span className="visually-hidden"> ({VARIES})</span>
                    </>
                  ) : (
                    <span lang="sa-Latn">{signName(sign - 1, 'iast')}</span>
                  )}
                </td>
                <td>
                  {props.notComputed
                    ? 'not computed'
                    : numbers
                    ? props.numbersVaries?.[sign - 1] === true
                      ? (
                          // the engine leaves this sign's points open (W14): the shared varies mark, as the grid's cell
                          <>
                            <span className="ct-pts vy" lang={devaLang(n(numbers[sign - 1] as number))} title={variesTitle('Points')}>
                              {n(numbers[sign - 1] as number)}
                            </span>
                            <span className="visually-hidden"> ({VARIES})</span>
                          </>
                        )
                      : <span lang={devaLang(n(numbers[sign - 1] as number))}>{n(numbers[sign - 1] as number)}</span>
                    : toks.length
                      ? toks.map((t, j) => (
                          <span key={t.id}>
                            {j > 0 && ' '}
                            <TokenCell t={t} numerals={props.numerals} letters={props.letters} basis={props.basis ?? null} />
                          </span>
                        ))
                      : <NoBodies />}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
