/**
 * The zodiac bezel and ring labels (INSTRUMENTS §1.3, §1.10; docs/spec/redesign/IK.md §6). Every F1 circle wears the
 * same bezel, in ratios of its outer radius R_b taken from the shipped nakṣatra wheel (`WHEEL_R`: sign 165–190,
 * nakṣatra 135–165, pāda ticks 135–141 in a 400 box). Labels keep their true angle where they can; crowded ones spread
 * along their ring (`spreadRingLabels`, `ringMinSep`) and an elbow leader joins each moved label to its true point,
 * ending 2 px short of the label's box. Text sizes are CSS px and do not scale with R_b; geometry does.
 */
import { spreadRingLabels, strokePieces } from '../../model/wheel'
import { circleArc, circlePoint, circleTheta, circleValueAt, polar, wrap180, type CircleFrame } from './frames'
import { ASCENT, DESCENT, grow, textBox, type Box, type Data, type Layer, type Pt, type SceneBuilder } from './scene'

/** Band radii as fractions of R_b (INSTRUMENTS §1.3). */
export const BEZEL = { signIn: 0.868, nakIn: 0.711, padaOut: 0.742 } as const
/** One nakṣatra: 13°20′. One pāda: 3°20′. */
const NAK_DEG = 40 / 3
const PADA_DEG = 10 / 3
/** Ring text (I4): 10 px. */
export const RING_TEXT_PX = 10
/** Leaders and ticks stop this far from a label's box (INSTRUMENTS §1.10). */
export const LEADER_CLEAR_PX = 2

/** The least angular separation of two ring labels px wide at radius r: 2·asin((px + 4)/(2r)), in degrees. */
export function ringMinSep(px: number, r: number): number {
  return (2 * Math.asin(Math.min(1, (px + 4) / (2 * r))) * 180) / Math.PI
}

export interface BezelOptions {
  /** An F1 frame (the bezel turns with it). */
  f: Extract<CircleFrame, { kind: 'sky' }>
  Rb: number
  /** The twelve sign abbreviations in the label script, Meṣa first. */
  signs: readonly string[]
  /** The Lagna's sign (0..11), drawn 600 `--lagna`; null when the birth time leaves it undetermined. */
  lagnaSign: number | null
  /** The 27 nakṣatra short names in the label script (`nakRingLabel`). */
  naks: readonly string[]
  /** Language tag of the labels (`sa-Latn`, `sa-Deva`). */
  lang: string
}

/** The chord of an angular span at radius r. */
function chord(r: number, deg: number): number {
  return 2 * r * Math.sin((Math.min(deg, 180) * Math.PI) / 360)
}

/** The least and greatest distance from a point to the points of a box (0 least when the point is inside it). */
function radialExtent(cx: number, cy: number, b: Box): [number, number] {
  const dx = Math.max(b.x0 - cx, 0, cx - b.x1)
  const dy = Math.max(b.y0 - cy, 0, cy - b.y1)
  const fx = Math.max(Math.abs(b.x0 - cx), Math.abs(b.x1 - cx))
  const fy = Math.max(Math.abs(b.y0 - cy), Math.abs(b.y1 - cy))
  return [Math.hypot(dx, dy), Math.hypot(fx, fy)]
}

/** A ring label clears the circles of its band by this much (the audits' text gap). */
export const BAND_CLEAR_PX = 1

/**
 * Draws the zodiac bezel into the static layer: 12 sign sectors (fills alternating `--chart-fill` and `--seg-b`) with
 * their abbreviations, 27 nakṣatra sectors with their short names, the 81 pāda ticks between nakṣatra spokes (108 pāda
 * divisions), the outer and inner circles and the spokes. Each spoke and tick names the F1 frame `frameName` with its
 * longitude (T-ANG). A band's labels are drawn only when every one of them fits: its advance and 2 px within its
 * sector's chord at mid-band, and its box (upright, so it reaches furthest across the band at the diagonals) inside the
 * band 1 px clear of both circles. Otherwise the band is drawn without labels, never with a partial set, and the
 * labels are counted (`ringLabelsDropped`); the instrument names a band left without its labels in its card's note,
 * title, spoken list and Copy as text (SCOPE C21). Each sign label names its sign (`data-sign`, 0 for Meṣa) and the frame
 * (`data-circle`): the e2e's T-DIR reads the way the frame turns from where they are drawn.
 */
export function bezel(sb: SceneBuilder, frameName: string, o: BezelOptions): void {
  const { f, Rb } = o
  const rS0 = BEZEL.signIn * Rb
  const rN0 = BEZEL.nakIn * Rb
  const rP1 = BEZEL.padaOut * Rb
  const th = (lon: number): number => circleTheta(f, lon)
  for (let s = 0; s < 12; s++) sb.sector('static', f.cx, f.cy, rS0, Rb, th(s * 30), th((s + 1) * 30), s % 2 ? 'inst-bf-b' : 'inst-bf-a')
  for (let n = 0; n < 27; n++) sb.sector('static', f.cx, f.cy, rN0, rS0, th(n * NAK_DEG), th((n + 1) * NAK_DEG), n % 2 ? 'inst-bf-a' : 'inst-bf-b')
  sb.circle('static', f.cx, f.cy, Rb, 'inst-fr', { stroked: true })
  sb.circle('static', f.cx, f.cy, rS0, 'inst-fr', { stroked: true })
  sb.circle('static', f.cx, f.cy, rN0, 'inst-fr', { stroked: true })
  sb.count('signs', 12)
  sb.count('naks', 27)
  sb.count('padas', 108)
  // labels first (their boxes break the spokes that would cross them)
  type Label = { id: string; text: string; lon: number; weight: 400 | 500 | 600; cls: string; data?: Data }
  const labels: Box[] = []
  const band = (items: readonly Label[], r0: number, r1: number, span: number): void => {
    const r = (r0 + r1) / 2
    const laid = items.map((it) => {
      const w = sb.measure(it.text, RING_TEXT_PX, it.weight)
      const [x, y] = circlePoint(f, it.lon, r)
      // centred on its point: the baseline sits 0.3635 em under the centre (half of the em box's 0.969 − 0.242)
      const base = y + ((ASCENT - DESCENT) / 2) * RING_TEXT_PX
      const [near, far] = radialExtent(f.cx, f.cy, textBox(x, base, w, RING_TEXT_PX, 'middle'))
      return { it, x, base, fits: w + 2 <= chord(r, span) && near >= r0 + BAND_CLEAR_PX && far <= r1 - BAND_CLEAR_PX }
    })
    if (!laid.every((l) => l.fits)) {
      sb.count('ringLabelsDropped', items.length)
      return
    }
    for (const { it, x, base } of laid) labels.push(sb.text({ id: it.id, x, y: base, text: it.text, size: RING_TEXT_PX, weight: it.weight, cls: it.cls, anchor: 'middle', lang: o.lang, ...(it.data ? { data: it.data } : {}) }).box)
  }
  band(
    Array.from({ length: 12 }, (_, s) => {
      const lg = o.lagnaSign === s
      return { id: `sign-${s}`, text: o.signs[s] ?? '', lon: s * 30 + 15, weight: lg ? 600 : 500, cls: lg ? 'inst-sgn inst-sgn-lg' : 'inst-sgn', data: { sign: s, circle: frameName } }
    }),
    rS0,
    Rb,
    30,
  )
  band(
    Array.from({ length: 27 }, (_, n) => ({ id: `nak-${n}`, text: o.naks[n] ?? '', lon: (n + 0.5) * NAK_DEG, weight: 400 as const, cls: 'inst-nak' })),
    rN0,
    rS0,
    NAK_DEG,
  )
  const clear = labels.map((b) => grow(b, LEADER_CLEAR_PX))
  const spoke = (lon: number, r0: number, r1: number, cls: string): void => {
    for (const piece of radialPieces(f, lon, r0, r1, clear)) sb.line('static', piece[0], piece[1], cls, { frame: { name: frameName, v: lon } })
  }
  for (let s = 0; s < 12; s++) spoke(s * 30, rS0, Rb, 'inst-fr')
  for (let n = 0; n < 27; n++) spoke(n * NAK_DEG, rN0, rS0, 'inst-fu')
  for (let p = 0; p < 108; p++) if (p % 4) spoke(p * PADA_DEG, rN0, rP1, 'inst-fu')
}

/** A radial from r0 to r1 at a value of a circular frame, broken round boxes (`strokePieces`: pieces under 1.5 px go). */
export function radialPieces(f: CircleFrame, v: number, r0: number, r1: number, boxes: readonly Box[]): [Pt, Pt][] {
  return strokePieces(circlePoint(f, v, r0), circlePoint(f, v, r1), boxes)
}

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

// ---------------------------------------------------------------------------------------------- ring labels

export interface RingLabelItem<T> {
  item: T
  /** The value the label belongs to in its frame: a longitude (F1, F2) or a count (F3). */
  v: number
  text: string
  weight: 400 | 500 | 600
}

export interface PlacedRingLabel<T> {
  item: T
  v: number
  /** The value the label is drawn at after spreading. */
  shown: number
  /** Centre and box of the label. */
  x: number
  y: number
  w: number
  box: Box
  /** The elbow leader from the true point to 2 px short of the box (null when the label stands on its true angle). */
  leader: Pt[] | null
}

/** The height of a ring label's box (its em box at 10 px): what an upright box spans across the ring. */
const RING_EM_PX = (ASCENT + DESCENT) * RING_TEXT_PX

/**
 * Places labels on a ring of radius `r` about a circular frame, spread by `spreadRingLabels`. The boxes stand upright,
 * so two neighbours clear each other in every direction round the ring only when their centres are a box's diagonal
 * apart: the spread is `ringMinSep` of the widest label's diagonal. The spread is taken in the frame's own angles
 * (`circleTheta`), so an F3 count is placed as well as an F1 or F2 longitude, and `shown` is the frame's value at the
 * angle the label is drawn at. A label moved off its true angle gets an elbow leader (`elbowLeader`).
 */
export function placeRingLabels<T>(f: CircleFrame, items: readonly RingLabelItem<T>[], r: number, rTick: number, measure: (text: string, size: number, weight: 400 | 500 | 600) => number): PlacedRingLabel<T>[] {
  if (!items.length) return []
  const widths = items.map((it) => measure(it.text, RING_TEXT_PX, it.weight))
  const sep = ringMinSep(Math.hypot(Math.max(...widths), RING_EM_PX), r)
  const theta = items.map((it) => circleTheta(f, it.v))
  // spreadRingLabels spreads degrees round a circle: given SVG angles, it spreads them as the frame draws them
  const spread = spreadRingLabels(
    items.map((_, i) => ({ item: i, lon: theta[i]! })),
    sep,
  )
  return spread.map((s) => {
    const it = items[s.item]!
    const w = widths[s.item]!
    const [x, y] = polar(f.cx, f.cy, r, s.shownLon)
    const box = textBox(x, y + ((ASCENT - DESCENT) / 2) * RING_TEXT_PX, w, RING_TEXT_PX, 'middle')
    const shown = circleValueAt(f, s.shownLon)
    const moved = Math.abs(wrap180(s.shownLon - theta[s.item]!)) > 1e-9
    return { item: it.item, v: it.v, shown, x, y, w, box, leader: moved ? elbowLeader(f, it.v, shown, rTick, r, box) : null }
  })
}

/** The Euclidean distance from a point to a box (0 inside it). */
function distToBox([x, y]: Pt, b: Box): number {
  return Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1))
}

/**
 * The first parameter t in [0, 1] at which the segment p0 → p1 comes within `c` of the box, or null when it never does.
 * The distance along a segment to a convex box is convex in t: its least value is found by ternary search, and the
 * crossing of `c` before it by bisection.
 */
function firstWithin(p0: Pt, p1: Pt, b: Box, c: number): number | null {
  const at = (t: number): number => distToBox(lerp(p0, p1, t), b)
  if (at(0) <= c) return 0
  let lo = 0
  let hi = 1
  for (let i = 0; i < 100; i++) {
    const m1 = lo + (hi - lo) / 3
    const m2 = hi - (hi - lo) / 3
    if (at(m1) <= at(m2)) hi = m2
    else lo = m1
  }
  const tMin = (lo + hi) / 2
  if (at(tMin) > c) return null
  lo = 0
  hi = tMin
  for (let i = 0; i < 100; i++) {
    const m = (lo + hi) / 2
    if (at(m) > c) lo = m
    else hi = m
  }
  return hi
}

/**
 * An elbow leader: from the true point on the tick circle (radius rTick) along that circle to the label's shown angle,
 * outside the ring of labels (so it passes no other label), then in towards the label's centre (radius rLabel). It
 * ends where it first comes within 2 px of the label's box, so its last point is exactly 2 px from the box.
 */
export function elbowLeader(f: CircleFrame, v: number, shown: number, rTick: number, rLabel: number, box: Box): Pt[] {
  const a0 = circleTheta(f, v)
  const a1 = circleTheta(f, shown)
  const d = ((((a1 - a0) % 360) + 540) % 360) - 180
  const n = Math.max(1, Math.ceil((Math.abs(d) * Math.PI * rTick) / 180))
  const route: Pt[] = []
  for (let i = 0; i <= n; i++) route.push(polar(f.cx, f.cy, rTick, a0 + (d * i) / n))
  route.push(polar(f.cx, f.cy, rLabel, a1))
  const out: Pt[] = [route[0]!]
  for (let i = 1; i < route.length; i++) {
    const t = firstWithin(route[i - 1]!, route[i]!, box, LEADER_CLEAR_PX)
    if (t !== null) {
      if (t > 0) out.push(lerp(route[i - 1]!, route[i]!, t))
      return out
    }
    out.push(route[i]!)
  }
  return out
}

// ---------------------------------------------------------------------------------------------- a graha on a ring

/** One arc-minute: a graha that moves this much or more over the day of an unknown birth time is drawn as a range. */
export const RANGE_MIN_DEG = 1 / 60

/** The day's arc of a graha (unknown-time UT-8, the engine's `unknownTime.arcs`): its least and greatest longitude. */
export interface DayArc {
  lo: number
  hi: number
}

/** Whether a graha's day arc must be drawn as a range (it moves 1′ or more over the day; R-K). */
export function isRange(arc: DayArc | null | undefined): arc is DayArc {
  return !!arc && arc.hi - arc.lo >= RANGE_MIN_DEG
}

/**
 * A graha on a ring: at a known time (or one that moves under 1′ over the day) one tick at its longitude from rIn to
 * rOut; under an unknown birth time a range, the band between its day arc's two edges (an annular sector in the
 * caution wash) and an edge tick at each end, never one tick at the working moment's value (R-K). Ticks name the frame
 * with the longitude they stand at (T-ANG). Drawn into `layer` (`dynamic` for a graha that moves with the
 * instrument's state, over a base; IK.md §6).
 */
export function grahaTick(sb: SceneBuilder, frameName: string, f: CircleFrame, lon: number, arc: DayArc | null, rIn: number, rOut: number, id: string, layer: Layer = 'static'): void {
  if (isRange(arc)) {
    const [a0, a1] = circleArc(f, arc.lo, arc.hi)
    sb.sector(layer, f.cx, f.cy, rIn, rOut, a0, a1, 'inst-cau', { data: { id, lo: arc.lo, hi: arc.hi } })
    for (const edge of [arc.lo, arc.hi]) sb.line(layer, circlePoint(f, edge, rIn), circlePoint(f, edge, rOut), 'inst-tk inst-tk-edge', { frame: { name: frameName, v: edge }, data: { id } })
    sb.count('grahaRanges')
    return
  }
  sb.line(layer, circlePoint(f, lon, rIn), circlePoint(f, lon, rOut), 'inst-tk', { frame: { name: frameName, v: lon }, data: { id } })
  sb.count('grahaTicks')
}
