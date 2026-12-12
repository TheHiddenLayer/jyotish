/**
 * The instrument frames (INSTRUMENTS §1.2; docs/spec/redesign/IK.md §2): the only coordinate systems an instrument may
 * use. F1–F3 are written once in model/wheel.ts and re-exported here; F4–F6 and the radial time frame are here. Every
 * mapping has an exact inverse, which the audits use to read a drawn mark back (T-ANG, T-TIME). The frames place
 * engine values; they compute none (D24).
 */
import type { ChartStyle } from '../../model/geometry'
import { countTheta, sunTheta, wheelTheta, type WheelDirection, type WheelOrientation } from '../../model/wheel'
import type { FramePoint } from './scene'

export { countTheta, sunTheta, wheelTheta }
export type { WheelDirection, WheelOrientation }

/** An angle wrapped into [−180°, 180°): the nearest-difference form F2 and F5 read. */
export function wrap180(x: number): number {
  return ((((x + 180) % 360) + 360) % 360) - 180
}

/** An angle wrapped into [0°, 360°). */
export function wrap360(x: number): number {
  return ((x % 360) + 360) % 360
}

/**
 * Full precision for time-mapped geometry: 10 decimals. A 120-year span over 1100 px makes a pixel 39.85 days, so the 8
 * decimals INSTRUMENTS-PORT §4.2 names would leave up to 17 ms between a drawn time and the engine's; 10 leave under
 * 0.2 ms, inside the kit's 1 ms (T-TIME holds 1 s).
 */
export function rFull(v: number): number {
  return Math.round(v * 1e10) / 1e10
}

/**
 * The direction a circular frame turns (I2): an explicit setting wins; `auto` follows the chart style, South Indian
 * clockwise and North and East Indian anticlockwise, so an instrument turns the way the chart beside it reads.
 */
export function resolveDirection(style: ChartStyle, setting: WheelDirection | 'auto'): WheelDirection {
  if (setting !== 'auto') return setting
  return style === 'south' ? 'clockwise' : 'anticlockwise'
}

/** A point at SVG angle `theta` (degrees, clockwise-positive on screen) and radius r about (cx, cy). */
export function polar(cx: number, cy: number, r: number, theta: number): readonly [number, number] {
  const t = (theta * Math.PI) / 180
  return [cx + r * Math.cos(t), cy + r * Math.sin(t)]
}

/** The SVG angle of the point (x, y) about (cx, cy), in (−180°, 180°]. */
export function angleAt(cx: number, cy: number, x: number, y: number): number {
  return (Math.atan2(y - cy, x - cx) * 180) / Math.PI
}

// ---------------------------------------------------------------------------------------------- circular frames

/** A circular frame: F1 Sky (value = sidereal λ), F2 Sun-locked (value = λ, placed by its elongation) or F3 (value = k). */
export type CircleFrame =
  | { kind: 'sky'; cx: number; cy: number; orientation: WheelOrientation; direction: WheelDirection; asc: number }
  | { kind: 'sun'; cx: number; cy: number; direction: WheelDirection; sun: number }
  | { kind: 'count'; cx: number; cy: number; direction: WheelDirection; reference: 'Lagna' | 'Candra' }

/** The SVG angle at which a circular frame places a value (F1: λ; F2: λ, by e = wrap180(λ − λ☉); F3: the count k). */
export function circleTheta(f: CircleFrame, v: number): number {
  if (f.kind === 'sky') return wheelTheta(v, f.orientation, f.direction, f.asc)
  if (f.kind === 'sun') return sunTheta(wrap180(v - f.sun), f.direction)
  return countTheta(v, f.direction)
}

/**
 * The SVG angles of an arc of values from lo to hi (a longitude arc: lo ≤ hi < lo + 360, hi may pass 360), swept the
 * way the frame turns. F2 places a value by its elongation, which wraps at the anti-Sun point; the sweep is taken from
 * the arc's length, so a Moon's day arc that passes opposition is one band, not the rest of the circle.
 */
export function circleArc(f: CircleFrame, lo: number, hi: number): [number, number] {
  const a0 = circleTheta(f, lo)
  if (f.kind === 'count') return [a0, circleTheta(f, hi)]
  return [a0, a0 + (f.direction === 'anticlockwise' ? -1 : 1) * (hi - lo)]
}

/** A point of a circular frame: the value v at radius r. */
export function circlePoint(f: CircleFrame, v: number, r: number): readonly [number, number] {
  return polar(f.cx, f.cy, r, circleTheta(f, v))
}

/**
 * The value a drawn angle stands for, under a circular frame (the audits' reading): F1 and F2 give a longitude in
 * [0°, 360°); F3 gives the count k in 1..12 (real-valued: a mark between two centres reads between them).
 */
export function circleValueAt(f: CircleFrame, theta: number): number {
  const s = f.direction === 'anticlockwise' ? -1 : 1
  if (f.kind === 'sky') {
    const base = f.orientation === 'aries-top' ? -90 : 180
    const off = f.orientation === 'aries-top' ? 0 : f.asc
    return wrap360(s * wrap180(theta - base) + off)
  }
  if (f.kind === 'sun') return wrap360(f.sun + s * wrap180(theta + 90))
  return 1 + wrap360(s * wrap180(theta + 90)) / 30
}

/** The error in degrees between a drawn angle and the angle the frame gives the value (T-ANG). */
export function angleError(f: CircleFrame, v: number, drawnTheta: number): number {
  return Math.abs(wrap180(drawnTheta - circleTheta(f, v)))
}

// ---------------------------------------------------------------------------------------------- F4 time

/** F4: x = x0 + W·(t − t0)/(t1 − t0), t in JD UT. */
export interface TimeFrame {
  x0: number
  W: number
  t0: number
  t1: number
}

export function timeX(f: TimeFrame, t: number): number {
  return f.x0 + (f.W * (t - f.t0)) / (f.t1 - f.t0)
}

export function timeXInv(f: TimeFrame, x: number): number {
  return f.t0 + ((x - f.x0) * (f.t1 - f.t0)) / f.W
}

/** Seconds per pixel of a time frame (the printed scale and the T-TIME tolerance in pixels). */
export function secondsPerPx(f: TimeFrame): number {
  return ((f.t1 - f.t0) * 86400) / f.W
}

// ---------------------------------------------------------------------------------------------- F5 time × longitude

/** F5: y = yRef − k·wrap180(λ − λref), longitude increasing upward; k in px per degree. */
export interface LonFrame {
  yRef: number
  k: number
  lonRef: number
}

export function lonY(f: LonFrame, lon: number): number {
  return f.yRef - f.k * wrap180(lon - f.lonRef)
}

/** The longitude a y stands for, in [0°, 360°). */
export function lonYInv(f: LonFrame, y: number): number {
  return wrap360(f.lonRef + (f.yRef - y) / f.k)
}

/** A sample of a strand: an instant and the engine's longitude at it. */
export interface StrandSample {
  t: number
  lon: number
}

/** A vertex of a strand as drawn (x, y at full precision) and the instant and longitude it stands for. */
interface StrandVertex {
  x: number
  y: number
  t: number
  lon: number
}

/**
 * A strand in F5: its samples as polyline pieces, split at the wrap seam (λref ± 180°). A step that crosses the seam
 * (its nearest difference carries it past ±180° from λref) ends one piece on the seam and starts the next on the other
 * edge at the same instant, so no vertical jump segment is drawn. The step's own direction is the nearest difference
 * of its two longitudes (the series' unwrap rule, |rate|·step < 180°). Pieces are written at full precision. A piece
 * never repeats a point (a sample that lies on the seam is its piece's end, or the next piece's start, once), and a
 * piece of one point is dropped (IK.md §2).
 */
function strandVertices(lf: LonFrame, tf: TimeFrame, samples: readonly StrandSample[]): StrandVertex[][] {
  const out: StrandVertex[][] = []
  let cur: StrandVertex[] = []
  const pt = (t: number, w: number): StrandVertex => ({ x: rFull(timeX(tf, t)), y: rFull(lf.yRef - lf.k * w), t, lon: wrap360(lf.lonRef + w) })
  const add = (q: StrandVertex): void => {
    const last = cur[cur.length - 1]
    if (!last || last.x !== q.x || last.y !== q.y) cur.push(q)
  }
  const close = (): void => {
    if (cur.length >= 2) out.push(cur)
    cur = []
  }
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]!
    const w = wrap180(s.lon - lf.lonRef)
    if (i === 0) {
      add(pt(s.t, w))
      continue
    }
    const p = samples[i - 1]!
    const w0 = wrap180(p.lon - lf.lonRef)
    const d = wrap180(s.lon - p.lon)
    const end = w0 + d
    if (end >= 180 || end < -180) {
      const edge = end >= 180 ? 180 : -180
      const u = (edge - w0) / d
      const tc = p.t + (s.t - p.t) * u
      add(pt(tc, edge))
      close()
      add(pt(tc, -edge))
    }
    add(pt(s.t, w))
  }
  close()
  return out
}

/**
 * A strand as drawn and as read: its pieces (`strandVertices`) and, piece for piece, the instant and longitude each vertex
 * stands for (`FrameTag.path`), so the audits read every vertex on both axes (IK.md §2, §4). A sample's vertex stands
 * for the engine's sample; a seam point for the instant the drawn step meets the seam, at the seam's longitude.
 */
export function lonStrandPath(lf: LonFrame, tf: TimeFrame, samples: readonly StrandSample[]): { pieces: [number, number][][]; path: FramePoint[][] } {
  const pieces = strandVertices(lf, tf, samples)
  return { pieces: pieces.map((piece) => piece.map((v): [number, number] => [v.x, v.y])), path: pieces.map((piece) => piece.map((v) => ({ v: v.lon, t: v.t }))) }
}

// ---------------------------------------------------------------------------------------------- F6 in-sign ruler

/** F6: x = x0 + P·d/30, d in [0°, 30°). */
export interface RulerFrame {
  x0: number
  P: number
}

export function rulerX(f: RulerFrame, d: number): number {
  return f.x0 + (f.P * d) / 30
}

export function rulerXInv(f: RulerFrame, x: number): number {
  return ((x - f.x0) * 30) / f.P
}

// ---------------------------------------------------------------------------------------------- radial time

/** Radial time (the Orrery's Year spiral): r = r0 + (r1 − r0)·(t − t0)/(t1 − t0); the angle is F1's. */
export interface RadialTimeFrame {
  r0: number
  r1: number
  t0: number
  t1: number
}

export function radialR(f: RadialTimeFrame, t: number): number {
  return f.r0 + ((f.r1 - f.r0) * (t - f.t0)) / (f.t1 - f.t0)
}

export function radialRInv(f: RadialTimeFrame, r: number): number {
  return f.t0 + ((r - f.r0) * (f.t1 - f.t0)) / (f.r1 - f.r0)
}

// ---------------------------------------------------------------------------------------------- captions

/** The caption each frame names itself by (INSTRUMENTS §1.2). */
export const FRAME_CAPTION = {
  skyAriesTop: 'Sky · Meṣa top',
  skyLagnaEast: 'Sky · Lagna east',
  sun: 'Sun at top',
  fromLagna: 'from Lagna',
  fromCandra: 'from Candra',
  ruler: '0–30° in sign',
} as const

/** A circular frame's caption. */
export function circleCaption(f: CircleFrame): string {
  if (f.kind === 'sky') return f.orientation === 'aries-top' ? FRAME_CAPTION.skyAriesTop : FRAME_CAPTION.skyLagnaEast
  if (f.kind === 'sun') return FRAME_CAPTION.sun
  return f.reference === 'Lagna' ? FRAME_CAPTION.fromLagna : FRAME_CAPTION.fromCandra
}

/** F4's caption: `Times IST UTC+05:30` (the zone's short name where it has one, then its offset, DESIGN fact chip). */
export function timeCaption(zoneName: string | null, offset: string): string {
  return `Times ${zoneName ? `${zoneName} ` : ''}${offset}`
}

/** F5's caption: `Longitude ↑ · centred on natal Candra`. */
export function lonCaption(reference: string): string {
  return `Longitude ↑ · centred on ${reference}`
}

/**
 * A non-unit scale, printed on its axis (INSTRUMENTS §1.2 "Exaggeration is printed"): `1 px = 0.71°`. The figure is
 * truncated to two decimals, never rounded up, so the printed scale never claims more than the drawing shows.
 */
export function scaleText(degPerPx: number): string {
  const v = Math.trunc(degPerPx * 100 + 1e-9) / 100
  return `1 px = ${v.toFixed(2)}°`
}
