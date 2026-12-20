/**
 * The Scene model (INSTRUMENTS-PORT §4.2; docs/spec/redesign/IK.md §4): what a pure layout function returns and React
 * draws. Four layers (`static`, `dynamic`, `hit`, `text`); every stroke registered with its geometry (lines,
 * polylines, multi-segment paths, stroked sector outlines flattened for the audits) and every text with its measured
 * advance and box, so the audits (kit/audit.ts) read exactly what is drawn. A mark that names a frame carries the
 * engine value it places, and the audits read it back from the drawn geometry (T-ANG, T-TIME).
 *
 * A drawing is laid out in two steps (IK.md §4 "Base and state"): the scene at rest for the data, theme and settings,
 * then, with `SceneBuilder.over(base)`, the scene at the instrument's state, which keeps the base's static layer, texts
 * and hit targets as they are (the same array and objects), so a state change re-renders only what it adds.
 */
import { clipToBox, strokePieces, type Box } from '../../model/wheel'
import type { CircleFrame, LonFrame, RadialTimeFrame, RulerFrame, TimeFrame } from './frames'
import { polar, rFull } from './frames'

export type { Box }
export type Pt = readonly [number, number]
export type Layer = 'static' | 'dynamic'

/** A frame a scene registers by name, so its marks can name it. */
export type SceneFrame =
  | { kind: 'circle'; f: CircleFrame }
  | { kind: 'time'; f: TimeFrame }
  | { kind: 'lon'; f: LonFrame; tf: TimeFrame }
  | { kind: 'ruler'; f: RulerFrame }
  | { kind: 'radial'; f: RadialTimeFrame; cx: number; cy: number }

/** The engine values one drawn point stands for in a frame. */
export interface FramePoint {
  /** A longitude (F1, F2, F5), a count (F3), an instant in JD UT (F4, radial time) or an in-sign degree (F6). */
  v: number
  /** F5 only, and required there: the instant (JD UT) the point stands at, read back from its x. */
  t?: number
}

/**
 * The engine value a mark places in a named frame (T-ANG / T-TIME read it back from the drawn geometry, IK.md §4): one
 * value for the whole mark, or, for a path whose vertices stand for different values (an F5 strand), each vertex's own,
 * piece for piece (`path`).
 */
export type FrameTag = { name: string } & (FramePoint | { path: readonly (readonly FramePoint[])[] })

/** Data attributes for the companion link and T-EQ (written `data-<key>`). */
export type Data = Readonly<Record<string, string | number>>

interface MarkBase {
  cls: string
  data?: Data
  frame?: FrameTag
  /** The `<title>` of a mark that has no text of its own (a fill-only lane segment, A1). */
  title?: string
  /** Drawn under the knock-out chips of the texts that have one (the now pin's stem, DESIGN §4.7 rule 3). */
  beneathChips?: boolean
  /** Whether the mark is stroked (registered for the crossing audit). */
  stroked: boolean
}

export type Mark =
  | (MarkBase & { t: 'line'; p0: Pt; p1: Pt })
  | (MarkBase & { t: 'path'; pieces: readonly (readonly Pt[])[]; closed: boolean })
  | (MarkBase & { t: 'sector'; cx: number; cy: number; r0: number; r1: number; a0: number; a1: number; outline: readonly (readonly Pt[])[] })
  | (MarkBase & { t: 'circle'; cx: number; cy: number; r: number })
  | (MarkBase & { t: 'rect'; x: number; y: number; w: number; h: number })
  /** A now pin: its path, and the stem's and the head's boxes, whose outline (`pinOutline`) the audits read. */
  | (MarkBase & { t: 'pin'; d: string; stem: Box; head: Box })

export interface SceneText {
  id: string
  x: number
  /** Baseline. */
  y: number
  text: string
  size: number
  weight: 400 | 500 | 600
  anchor: 'start' | 'middle' | 'end'
  cls: string
  /** The advance the layout measured (the DOM audit holds the rendered one to it within 0.25 px). */
  w: number
  box: Box
  /** The region the text must stay inside (default: the scene). */
  region?: string
  lang?: string
  title?: string
  data?: Data
  /** A knock-out chip under the text (the now pin's stem passes behind it). */
  chip?: Box
}

/** An invisible hit target over a thin mark (≥ 24 × 24 px, WCAG 2.5.8), the roving focus's stop. */
export interface HitTarget {
  key: string
  box: Box
  label: string
  data?: Data
  /** A closed outline (an SVG path's `d`) drawn as the target's focus ring in place of its box's edge (`hitOutlined`). */
  outline?: string
  /** The row of a grid drawing the target is a cell of (a `grid` mount groups its targets by it, IK.md §4). */
  row?: string
  /** A pointer's words for the target, drawn as its `<rect>`'s `<title>` child (`titleHit`, IK.md §4). */
  title?: string
}

/**
 * A grid drawing's hit targets by `row` (IK.md §4): the rows in the order of each one's first target, a row's targets in
 * scene order, and the targets with no row (`loose`, which no grid may have) apart.
 */
export function hitRows(hits: readonly HitTarget[]): { rows: [string, HitTarget[]][]; loose: HitTarget[] } {
  const rows = new Map<string, HitTarget[]>()
  const loose: HitTarget[] = []
  for (const h of hits) {
    if (h.row === undefined) loose.push(h)
    else if (rows.has(h.row)) rows.get(h.row)!.push(h)
    else rows.set(h.row, [h])
  }
  return { rows: [...rows], loose }
}

export interface Scene {
  w: number
  h: number
  static: readonly Mark[]
  dynamic: readonly Mark[]
  hit: readonly HitTarget[]
  text: readonly SceneText[]
  counts: Readonly<Record<string, number>>
  frames: Readonly<Record<string, SceneFrame>>
  regions: Readonly<Record<string, Box>>
}

/** Inter's em box about the baseline (what getBBox reports): ascent 0.969 em, descent 0.242 em. */
export const ASCENT = 0.969
export const DESCENT = 0.242

/** The box of a text of advance w at (x, baseline y). */
export function textBox(x: number, y: number, w: number, size: number, anchor: SceneText['anchor']): Box {
  const x0 = anchor === 'start' ? x : anchor === 'middle' ? x - w / 2 : x - w
  return { x0, y0: y - ASCENT * size, x1: x0 + w, y1: y + DESCENT * size }
}

/** A box grown by p px on every side. */
export function grow(b: Box, p: number): Box {
  return { x0: b.x0 - p, y0: b.y0 - p, x1: b.x1 + p, y1: b.y1 + p }
}

/** Arc points on a circle from SVG angle a0 to a1 (degrees, signed sweep), at most 1 px apart (the audits' outline). */
export function arcPoints(cx: number, cy: number, r: number, a0: number, a1: number): Pt[] {
  const len = (Math.abs(a1 - a0) * Math.PI * r) / 180
  const n = Math.max(1, Math.ceil(len))
  const out: Pt[] = []
  for (let i = 0; i <= n; i++) out.push(polar(cx, cy, r, a0 + ((a1 - a0) * i) / n))
  return out
}

export type MeasureFn = (text: string, size: number, weight: 400 | 500 | 600) => number

export interface MarkOpts {
  data?: Data
  frame?: FrameTag
  beneathChips?: boolean
  title?: string
}

/** Kit classes a layout names (instruments.css): a leader and a graha's label. */
export const KIT_CLASS = { leader: 'inst-leader', graha: 'inst-g', hatch: 'inst-hatch' } as const

/** The 45° hatch (INSTRUMENTS §1.5): 1 px strokes this far apart along each axis (the charts' period). */
export const HATCH_PERIOD_PX = 5
/** The hatch stops this far short of a box it lies under (a text it must not cross). */
export const HATCH_CLEAR_PX = 1.5

/** Builds a Scene. Marks are kept in drawing order per layer. */
export class SceneBuilder {
  private readonly layers: Record<Layer, Mark[]>
  private readonly texts: SceneText[]
  private readonly hits: HitTarget[]
  private readonly countMap: Record<string, number>
  private readonly frameMap: Record<string, SceneFrame>
  private readonly regionMap: Record<string, Box>
  /** The base this builder lays the state over (its static layer, texts and hit targets kept as they are). */
  private readonly base: Scene | null

  constructor(
    readonly w: number,
    readonly h: number,
    readonly measure: MeasureFn,
    base: Scene | null = null,
  ) {
    this.base = base
    this.layers = { static: [], dynamic: base ? [...base.dynamic] : [] }
    this.texts = []
    this.hits = []
    this.countMap = base ? { ...base.counts } : {}
    this.frameMap = base ? { ...base.frames } : {}
    this.regionMap = base ? { ...base.regions } : {}
  }

  /**
   * A builder for the scene at an instrument's state over its base (IK.md §4): the base's static layer, texts and hit
   * targets are kept as they are, and only dynamic marks, texts and hit targets are added (a static mark throws).
   */
  static over(base: Scene, measure: MeasureFn): SceneBuilder {
    return new SceneBuilder(base.w, base.h, measure, base)
  }

  private push(layer: Layer, m: Mark): void {
    if (layer === 'static' && this.base) throw new Error('a scene over a base adds no static mark (the base is laid out once per data, box, theme and settings)')
    this.layers[layer].push(m)
  }

  frame(name: string, f: SceneFrame): void {
    this.frameMap[name] = f
  }

  region(name: string, box: Box): void {
    this.regionMap[name] = box
  }

  count(kind: string, n = 1): void {
    this.countMap[kind] = (this.countMap[kind] ?? 0) + n
  }

  line(layer: Layer, p0: Pt, p1: Pt, cls: string, o: MarkOpts = {}): void {
    this.push(layer, { t: 'line', p0, p1, cls, stroked: true, ...o })
  }

  /** A multi-segment path: one `d` with one `M` per piece (a strand split at a seam, a broken spoke). */
  path(layer: Layer, pieces: readonly (readonly Pt[])[], cls: string, o: MarkOpts & { closed?: boolean; stroked?: boolean } = {}): void {
    const { closed = false, stroked = true, ...rest } = o
    const kept = pieces.filter((p) => p.length >= 2)
    if (kept.length) this.push(layer, { t: 'path', pieces: kept, closed, cls, stroked, ...rest })
  }

  /** A leader (a ring label's elbow, a packed label's): `.inst-leader`, registered as a stroke. */
  leader(layer: Layer, points: readonly Pt[]): void {
    this.path(layer, [points], KIT_CLASS.leader)
  }

  /**
   * The 45° hatch over a box (INSTRUMENTS §1.5: avoid, veto, doṣa, outside life; IK.md §6): 1 px strokes every
   * HATCH_PERIOD_PX along each axis, rising to the right, clipped to the box and broken HATCH_CLEAR_PX clear of each box
   * in `avoid` (the texts it lies under), as one registered path `.inst-hatch`. Counted `hatches`.
   */
  hatch(layer: Layer, box: Box, avoid: readonly Box[] = []): void {
    if (!(box.x1 > box.x0 && box.y1 > box.y0)) return
    const clear = avoid.map((b) => grow(b, HATCH_CLEAR_PX))
    const pieces: Pt[][] = []
    // the line x + y = c, for every c on the period's grid that meets the box
    const first = Math.ceil((box.x0 + box.y0) / HATCH_PERIOD_PX) * HATCH_PERIOD_PX
    for (let c = first; c <= box.x1 + box.y1; c += HATCH_PERIOD_PX) {
      const p0: Pt = [c - box.y1 - 1, box.y1 + 1]
      const p1: Pt = [c - box.y0 + 1, box.y0 - 1]
      const span = clipToBox(p0, p1, box)
      if (!span) continue
      const lerp = (t: number): Pt => [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t]
      for (const [a, b] of strokePieces(lerp(span[0]), lerp(span[1]), clear)) pieces.push([a, b])
    }
    this.path(layer, pieces, KIT_CLASS.hatch)
    this.count('hatches')
  }

  /**
   * An annular sector between SVG angles a0 and a1 (signed sweep); `stroked` registers its outline for the audits. A
   * sweep of a whole turn is a full ring (or disc): its outline is its circles, with no radial seam (IK.md §4).
   */
  sector(layer: Layer, cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, cls: string, o: MarkOpts & { stroked?: boolean } = {}): void {
    const { stroked = false, ...rest } = o
    const outer = arcPoints(cx, cy, r1, a0, a1)
    const inner = arcPoints(cx, cy, r0, a1, a0)
    const outline: Pt[][] = fullTurn(a0, a1) ? (r0 > 0 ? [outer, inner] : [outer]) : [[...outer, inner[0]!, ...inner, outer[0]!]]
    this.push(layer, { t: 'sector', cx, cy, r0, r1, a0, a1, outline, cls, stroked, ...rest })
  }

  circle(layer: Layer, cx: number, cy: number, r: number, cls: string, o: MarkOpts & { stroked?: boolean } = {}): void {
    const { stroked = false, ...rest } = o
    this.push(layer, { t: 'circle', cx, cy, r, cls, stroked, ...rest })
  }

  rect(layer: Layer, x: number, y: number, w: number, h: number, cls: string, o: MarkOpts & { stroked?: boolean } = {}): void {
    const { stroked = false, ...rest } = o
    this.push(layer, { t: 'rect', x, y, w, h, cls, stroked, ...rest })
  }

  /**
   * A now pin (DESIGN §4.7 rule 2): a filled stem and head, drawn by `d` (shell/timeline.ts `nowPin`) and registered by
   * its outline (`pinOutline`: `stem` from the head's top to the foot, `head` its width at the top tapering to the stem
   * over its height), so a text that meets the head crosses it as one that meets the stem does. It passes under
   * knock-out chips.
   */
  pin(layer: Layer, d: string, stem: Box, head: Box, cls: string, o: MarkOpts = {}): void {
    this.push(layer, { t: 'pin', d, stem, head, cls, stroked: true, beneathChips: true, ...o })
  }

  text(
    t: { id: string; x: number; y: number; text: string; size: number; weight: 400 | 500 | 600; cls: string; anchor?: SceneText['anchor'] } & Partial<
      Pick<SceneText, 'region' | 'lang' | 'title' | 'data' | 'chip'>
    >,
  ): SceneText {
    const anchor = t.anchor ?? 'start'
    const w = this.measure(t.text, t.size, t.weight)
    const out: SceneText = { ...t, anchor, w, box: textBox(t.x, t.y, w, t.size, anchor) }
    this.texts.push(out)
    return out
  }

  /** The box a text would take, measured as `text` would measure it (for fits before placing). */
  textBoxAt(text: string, size: number, weight: 400 | 500 | 600, x: number, y: number, anchor: SceneText['anchor'] = 'start'): Box {
    return textBox(x, y, this.measure(text, size, weight), size, anchor)
  }

  /**
   * An invisible hit target, grown to 24 × 24 px about its mark's box where the mark is smaller; in a grid drawing, a
   * cell of `row` (IK.md §4).
   */
  hit(key: string, box: Box, label: string, data?: Data, row?: string): void {
    const gx = Math.max(0, (24 - (box.x1 - box.x0)) / 2)
    const gy = Math.max(0, (24 - (box.y1 - box.y0)) / 2)
    this.hits.push({ key, box: { x0: box.x0 - gx, y0: box.y0 - gy, x1: box.x1 + gx, y1: box.y1 + gy }, label, ...(data ? { data } : {}), ...(row === undefined ? {} : { row }) })
  }

  /**
   * A hit target whose focus ring is its mark's own outline (a closed SVG path, e.g. a sector's `sectorD`), not the edge
   * of its box: the box is the hit area, grown to 24 × 24 px as `hit` grows it (the DOM audit's target check reads it).
   */
  hitOutlined(key: string, box: Box, outline: string, label: string, data?: Data, row?: string): void {
    this.hit(key, box, label, data, row)
    this.hits[this.hits.length - 1] = { ...this.hits[this.hits.length - 1]!, outline }
  }

  /**
   * Gives the hit target `key` (the last added of that key) a pointer's words, drawn as its `<rect>`'s `<title>` child
   * (an SVG `title` attribute shows nothing): a target laid over a text keeps the words a pointer read there (IK.md §4).
   */
  titleHit(key: string, title: string): void {
    for (let i = this.hits.length - 1; i >= 0; i--)
      if (this.hits[i]!.key === key) {
        this.hits[i] = { ...this.hits[i]!, title }
        return
      }
    throw new Error(`titleHit: no hit target ${key}`)
  }

  /** The scene. Over a base, its static layer is the base's own array, and its texts and hit targets are the base's objects followed by the ones added. */
  build(): Scene {
    const b = this.base
    return {
      w: this.w,
      h: this.h,
      static: b ? b.static : this.layers.static,
      dynamic: this.layers.dynamic,
      hit: b ? (this.hits.length ? [...b.hit, ...this.hits] : b.hit) : this.hits,
      text: b ? (this.texts.length ? [...b.text, ...this.texts] : b.text) : this.texts,
      counts: this.countMap,
      frames: this.frameMap,
      regions: this.regionMap,
    }
  }
}

/** Whether a signed sweep from a0 to a1 is a whole turn (or more). */
export function fullTurn(a0: number, a1: number): boolean {
  return Math.abs(a1 - a0) >= 360 - 1e-9
}

// ---------------------------------------------------------------------------------------------- geometry as written

/** A coordinate as the SVG writes it: full precision (frames.ts `rFull`), no `-0`. */
export function num(v: number): string {
  const r = rFull(v)
  return String(r === 0 ? 0 : r)
}

/** A multi-segment path's `d`: one `M` per piece, `Z` per closed piece. */
export function piecesD(pieces: readonly (readonly Pt[])[], closed = false): string {
  return pieces.map((p) => `M${p.map(([x, y]) => `${num(x)} ${num(y)}`).join('L')}${closed ? 'Z' : ''}`).join('')
}

/**
 * An annular sector's `d`, drawn with true arcs (the outline registered for the audits is the same shape, flattened).
 * A whole turn is drawn as two half arcs round the outer circle and two back round the inner one (an arc whose ends
 * meet draws nothing, and the opposite turn leaves the ring's hole under the nonzero rule), with no radial seam.
 */
export function sectorD(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const sweep = a1 >= a0 ? 1 : 0
  if (fullTurn(a0, a1)) {
    const half = sweep ? 180 : -180
    const ring = (r: number, s: number, dir: number): string => {
      const [x0, y0] = polar(cx, cy, r, a0)
      const [xm, ym] = polar(cx, cy, r, a0 + dir * half)
      return `M${num(x0)} ${num(y0)}A${num(r)} ${num(r)} 0 0 ${s} ${num(xm)} ${num(ym)}A${num(r)} ${num(r)} 0 0 ${s} ${num(x0)} ${num(y0)}Z`
    }
    return ring(r1, sweep, 1) + (r0 > 0 ? ring(r0, 1 - sweep, -1) : '')
  }
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0
  const [ox0, oy0] = polar(cx, cy, r1, a0)
  const [ox1, oy1] = polar(cx, cy, r1, a1)
  const [ix1, iy1] = polar(cx, cy, r0, a1)
  const [ix0, iy0] = polar(cx, cy, r0, a0)
  const inner = r0 > 0 ? `L${num(ix1)} ${num(iy1)}A${num(r0)} ${num(r0)} 0 ${large} ${1 - sweep} ${num(ix0)} ${num(iy0)}` : `L${num(cx)} ${num(cy)}`
  return `M${num(ox0)} ${num(oy0)}A${num(r1)} ${num(r1)} 0 ${large} ${sweep} ${num(ox1)} ${num(oy1)}${inner}Z`
}

/**
 * A now pin's outline as `nowPin`'s path draws it: the head's top edge, its sides tapering to the stem's width at the
 * head's foot, the stem down to its foot and back (closed).
 */
export function pinOutline(stem: Box, head: Box): Pt[] {
  return [
    [head.x0, head.y0],
    [head.x1, head.y0],
    [stem.x1, head.y1],
    [stem.x1, stem.y1],
    [stem.x0, stem.y1],
    [stem.x0, head.y1],
    [head.x0, head.y0],
  ]
}

/** Every registered stroke of a scene as point pieces (lines, paths, stroked outlines), with the mark it came from. */
export function strokesOf(scene: Scene): { mark: Mark; pts: readonly Pt[] }[] {
  const out: { mark: Mark; pts: readonly Pt[] }[] = []
  for (const m of [...scene.static, ...scene.dynamic]) {
    if (!m.stroked) continue
    if (m.t === 'line') out.push({ mark: m, pts: [m.p0, m.p1] })
    else if (m.t === 'path') for (const p of m.pieces) out.push({ mark: m, pts: m.closed ? [...p, p[0]!] : p })
    else if (m.t === 'sector') for (const p of m.outline) out.push({ mark: m, pts: p })
    else if (m.t === 'circle') out.push({ mark: m, pts: arcPoints(m.cx, m.cy, m.r, 0, 360) })
    else if (m.t === 'rect')
      out.push({
        mark: m,
        pts: [
          [m.x, m.y],
          [m.x + m.w, m.y],
          [m.x + m.w, m.y + m.h],
          [m.x, m.y + m.h],
          [m.x, m.y],
        ],
      })
    else out.push({ mark: m, pts: pinOutline(m.stem, m.head) })
  }
  return out
}
