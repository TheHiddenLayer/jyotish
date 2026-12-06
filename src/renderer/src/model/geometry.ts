/**
 * Chart geometry (display §5). Pure and DOM-free: imported by components and by test/ui.
 *
 * All coordinates are in the shared `viewBox="0 0 400 400"` (y axis down). Sign numbers `s` are 1..12 (Aries = 1),
 * house numbers `h` are 1..12 (display §1). Every polygon here is convex, which the label layout (display §7.2) relies on.
 */

export type Pt = readonly [number, number]
export type Poly = readonly Pt[]

export type ChartStyle = 'north' | 'south' | 'east'

export const VIEW = 400
export const FRAME_MIN = 10
export const FRAME_MAX = 390

// ---------------------------------------------------------------------------------------------------
// Sign/house relations (display §1, §5.2)
// ---------------------------------------------------------------------------------------------------

/** display §1: s = ((L − 1) + (h − 1)) mod 12 + 1. */
export function signOfHouse(h: number, lagnaSign: number): number {
  return (((lagnaSign - 1 + (h - 1)) % 12) + 12) % 12 + 1
}

/** display §1: h = ((s − L) mod 12 + 12) mod 12 + 1. */
export function houseOfSign(s: number, lagnaSign: number): number {
  return ((((s - lagnaSign) % 12) + 12) % 12) + 1
}

/** Wrap any integer onto 1..12. */
export function wrap12(n: number): number {
  return ((((n - 1) % 12) + 12) % 12) + 1
}

// ---------------------------------------------------------------------------------------------------
// Polygon helpers
// ---------------------------------------------------------------------------------------------------

export function polygonArea(p: Poly): number {
  let a = 0
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i] as Pt
    const [x2, y2] = p[(i + 1) % p.length] as Pt
    a += x1 * y2 - x2 * y1
  }
  return Math.abs(a) / 2
}

/** Area-weighted polygon centroid (display §7.3 uses it as the vertical target). */
export function polygonCentroid(p: Poly): Pt {
  let a = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i] as Pt
    const [x2, y2] = p[(i + 1) % p.length] as Pt
    const cr = x1 * y2 - x2 * y1
    a += cr
    cx += (x1 + x2) * cr
    cy += (y1 + y2) * cr
  }
  a /= 2
  return [cx / (6 * a), cy / (6 * a)]
}

/** Strict-interior test (ray casting); points on an edge may go either way. */
export function pointInPolygon(pt: Pt, p: Poly): boolean {
  const [x, y] = pt
  let inside = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i] as Pt
    const [xj, yj] = p[j] as Pt
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/**
 * Clip a convex polygon by an axis-aligned half-plane (Sutherland–Hodgman). `keep = 'ge'` keeps coord ≥ value.
 */
export function clipHalfPlane(p: Poly, axis: 'x' | 'y', value: number, keep: 'ge' | 'le'): Pt[] {
  const k = axis === 'x' ? 0 : 1
  const inside = (q: Pt): boolean => (keep === 'ge' ? q[k] >= value - 1e-12 : q[k] <= value + 1e-12)
  const out: Pt[] = []
  for (let i = 0; i < p.length; i++) {
    const cur = p[i] as Pt
    const prev = p[(i + p.length - 1) % p.length] as Pt
    const ci = inside(cur)
    const pi = inside(prev)
    if (ci !== pi) {
      const t = (value - prev[k]) / (cur[k] - prev[k])
      const ix = prev[0] + t * (cur[0] - prev[0])
      const iy = prev[1] + t * (cur[1] - prev[1])
      out.push(axis === 'x' ? [value, iy] : [ix, value])
    }
    if (ci) out.push(cur)
  }
  return out
}

export function polyBounds(p: Poly): { xmin: number; xmax: number; ymin: number; ymax: number } {
  let xmin = Infinity
  let xmax = -Infinity
  let ymin = Infinity
  let ymax = -Infinity
  for (const [x, y] of p) {
    xmin = Math.min(xmin, x)
    xmax = Math.max(xmax, x)
    ymin = Math.min(ymin, y)
    ymax = Math.max(ymax, y)
  }
  return { xmin, xmax, ymin, ymax }
}

export function polyPoints(p: Poly): string {
  return p.map(([x, y]) => `${round3(x)},${round3(y)}`).join(' ')
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000
}

function rectPoly(x: number, y: number, w: number, h: number): Pt[] {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]
}

// ---------------------------------------------------------------------------------------------------
// North Indian (display §5.1): houses fixed, house 1 top diamond, counter-clockwise
// ---------------------------------------------------------------------------------------------------

export interface NorthHouseGeom {
  h: number
  poly: Poly
  /** Sign-number anchor in the `inner` position (display §5.1). */
  signAnchorInner: Pt
  /** Label region for `inner` (house polygon ∩ half-plane, display §5.1 table). */
  labelRegionInner: Poly
  /** `outer` variant anchor (display §5.1). */
  signAnchorOuter: Pt
  /** Which side faces the frame: used for the `outer` cut. */
  outward: 'up' | 'down' | 'left' | 'right'
}

const N_POLYS: Record<number, Pt[]> = {
  1: [[200, 10], [295, 105], [200, 200], [105, 105]],
  2: [[10, 10], [200, 10], [105, 105]],
  3: [[10, 10], [105, 105], [10, 200]],
  4: [[10, 200], [105, 105], [200, 200], [105, 295]],
  5: [[10, 200], [105, 295], [10, 390]],
  6: [[10, 390], [105, 295], [200, 390]],
  7: [[200, 390], [105, 295], [200, 200], [295, 295]],
  8: [[200, 390], [295, 295], [390, 390]],
  9: [[390, 390], [295, 295], [390, 200]],
  10: [[390, 200], [295, 295], [200, 200], [295, 105]],
  11: [[390, 200], [295, 105], [390, 10]],
  12: [[390, 10], [295, 105], [200, 10]],
}

const N_LABEL_INNER: Record<number, Pt[]> = {
  1: [[295, 105], [222, 178], [178, 178], [105, 105], [200, 10]],
  2: [[200, 10], [124, 86], [86, 86], [10, 10]],
  3: [[86, 86], [86, 124], [10, 200], [10, 10]],
  4: [[105, 105], [178, 178], [178, 222], [105, 295], [10, 200]],
  5: [[86, 276], [86, 314], [10, 390], [10, 200]],
  6: [[86, 314], [124, 314], [200, 390], [10, 390]],
  7: [[105, 295], [178, 222], [222, 222], [295, 295], [200, 390]],
  8: [[276, 314], [314, 314], [390, 390], [200, 390]],
  9: [[314, 314], [314, 276], [390, 200], [390, 390]],
  10: [[295, 295], [222, 222], [222, 178], [295, 105], [390, 200]],
  11: [[314, 124], [314, 86], [390, 10], [390, 200]],
  12: [[314, 86], [276, 86], [200, 10], [390, 10]],
}

const N_SIGN_INNER: Record<number, Pt> = {
  1: [200, 185.333],
  2: [105, 92.333],
  3: [92.333, 105],
  4: [185.333, 200],
  5: [92.333, 295],
  6: [105, 307.667],
  7: [200, 214.667],
  8: [295, 307.667],
  9: [307.667, 295],
  10: [214.667, 200],
  11: [307.667, 105],
  12: [295, 92.333],
}

const N_OUTWARD: Record<number, NorthHouseGeom['outward']> = {
  1: 'up', 2: 'up', 12: 'up', 3: 'left', 4: 'left', 5: 'left', 6: 'down', 7: 'down', 8: 'down', 9: 'right', 10: 'right', 11: 'right',
}

function northOuterAnchor(h: number): Pt {
  // display §5.1 `outer`: diamonds 14 units inside the outer apex; triangles: outer-edge midpoint moved 12 inward.
  switch (h) {
    case 1: return [200, 24]
    case 4: return [24, 200]
    case 7: return [200, 376]
    case 10: return [376, 200]
    case 2: return [105, 22]
    case 12: return [295, 22]
    case 3: return [22, 105]
    case 5: return [22, 295]
    case 6: return [105, 378]
    case 8: return [295, 378]
    case 9: return [378, 295]
    case 11: return [378, 105]
    default: throw new RangeError(`house ${h}`)
  }
}

export const NORTH_HOUSES: readonly NorthHouseGeom[] = Array.from({ length: 12 }, (_, i) => {
  const h = i + 1
  return {
    h,
    poly: N_POLYS[h] as Pt[],
    signAnchorInner: N_SIGN_INNER[h] as Pt,
    labelRegionInner: N_LABEL_INNER[h] as Pt[],
    signAnchorOuter: northOuterAnchor(h),
    outward: N_OUTWARD[h] as NorthHouseGeom['outward'],
  }
})

export function northHouse(h: number): NorthHouseGeom {
  const g = NORTH_HOUSES[h - 1]
  if (!g) throw new RangeError(`house ${h}`)
  return g
}

/** `outer` label region: house polygon cut at distance 24 from the outer extreme (display §5.1). */
export function northLabelRegionOuter(h: number): Pt[] {
  const g = northHouse(h)
  switch (g.outward) {
    case 'up': return clipHalfPlane(g.poly, 'y', FRAME_MIN + 24, 'ge')
    case 'down': return clipHalfPlane(g.poly, 'y', FRAME_MAX - 24, 'le')
    case 'left': return clipHalfPlane(g.poly, 'x', FRAME_MIN + 24, 'ge')
    case 'right': return clipHalfPlane(g.poly, 'x', FRAME_MAX - 24, 'le')
  }
}

/** Lines of the North chart (display §5.1): diagonals and the inner diamond (frame drawn separately). */
export const NORTH_LINES: readonly (readonly [number, number, number, number])[] = [
  [10, 10, 390, 390],
  [10, 390, 390, 10],
  [200, 10, 390, 200],
  [390, 200, 200, 390],
  [200, 390, 10, 200],
  [10, 200, 200, 10],
]

// ---------------------------------------------------------------------------------------------------
// South Indian (display §5.3): signs fixed, 4×4 perimeter
// ---------------------------------------------------------------------------------------------------

export const SOUTH_CELL = 95

/** [row, col] per sign 1..12 for each variant. Regular: Aries 2nd cell of the top row, clockwise (PYJH map). */
const SOUTH_REGULAR: Record<number, readonly [number, number]> = {
  12: [0, 0], 1: [0, 1], 2: [0, 2], 3: [0, 3], 4: [1, 3], 5: [2, 3], 6: [3, 3], 7: [3, 2], 8: [3, 1], 9: [3, 0], 10: [2, 0], 11: [1, 0],
}
/** Mirrored ("South Indian Irregular", PYJH map [[2,1,0,11],[3,_,_,10],[4,_,_,9],[5,6,7,8]], 0 = Aries). */
const SOUTH_MIRRORED: Record<number, readonly [number, number]> = {
  3: [0, 0], 2: [0, 1], 1: [0, 2], 12: [0, 3], 4: [1, 0], 11: [1, 3], 5: [2, 0], 10: [2, 3], 6: [3, 0], 7: [3, 1], 8: [3, 2], 9: [3, 3],
}

export type SouthVariant = 'regular' | 'mirrored'

export function southRowCol(s: number, variant: SouthVariant = 'regular'): readonly [number, number] {
  const rc = (variant === 'regular' ? SOUTH_REGULAR : SOUTH_MIRRORED)[s]
  if (!rc) throw new RangeError(`sign ${s}`)
  return rc
}

export function southSignAt(row: number, col: number, variant: SouthVariant = 'regular'): number | null {
  const map = variant === 'regular' ? SOUTH_REGULAR : SOUTH_MIRRORED
  for (let s = 1; s <= 12; s++) {
    const rc = map[s] as readonly [number, number]
    if (rc[0] === row && rc[1] === col) return s
  }
  return null
}

export function southCellRect(s: number, variant: SouthVariant = 'regular'): { x: number; y: number; w: number; h: number } {
  const [row, col] = southRowCol(s, variant)
  return { x: 10 + col * SOUTH_CELL, y: 10 + row * SOUTH_CELL, w: SOUTH_CELL, h: SOUTH_CELL }
}

export function southCellCentre(s: number, variant: SouthVariant = 'regular'): Pt {
  const r = southCellRect(s, variant)
  return [r.x + r.w / 2, r.y + r.h / 2]
}

/** Label region of a South cell; with sign labels shown, a 12-unit strip is reserved on top (display §7.5 vector 6). */
export function southLabelRegion(s: number, variant: SouthVariant, showSignLabels: boolean): Pt[] {
  const r = southCellRect(s, variant)
  return showSignLabels ? rectPoly(r.x, r.y + 12, r.w, r.h - 12) : rectPoly(r.x, r.y, r.w, r.h)
}

/** South inner lines (display §5.3): every cell border except the internal lines of the centre block. */
export const SOUTH_LINES: readonly (readonly [number, number, number, number])[] = [
  [105, 10, 105, 105], [200, 10, 200, 105], [295, 10, 295, 105],
  [105, 295, 105, 390], [200, 295, 200, 390], [295, 295, 295, 390],
  [105, 105, 105, 295], [295, 105, 295, 295],
  [10, 105, 105, 105], [10, 200, 105, 200], [10, 295, 105, 295],
  [295, 105, 390, 105], [295, 200, 390, 200], [295, 295, 390, 295],
  [105, 105, 295, 105], [105, 295, 295, 295],
]

// ---------------------------------------------------------------------------------------------------
// East Indian (display §5.4): signs fixed, Aries top-centre, anticlockwise, split corners
// ---------------------------------------------------------------------------------------------------

export const EAST_A = 10 + 380 / 3
export const EAST_B = 10 + 760 / 3

const A = EAST_A
const B = EAST_B

const EAST_POLYS: Record<number, Pt[]> = {
  1: [[A, 10], [B, 10], [B, A], [A, A]],
  2: [[10, 10], [A, 10], [A, A]],
  3: [[10, 10], [A, A], [10, A]],
  4: [[10, A], [A, A], [A, B], [10, B]],
  5: [[10, B], [A, B], [10, 390]],
  6: [[A, B], [A, 390], [10, 390]],
  7: [[A, B], [B, B], [B, 390], [A, 390]],
  8: [[B, B], [B, 390], [390, 390]],
  9: [[B, B], [390, B], [390, 390]],
  10: [[B, A], [390, A], [390, B], [B, B]],
  11: [[B, A], [390, A], [390, 10]],
  12: [[B, 10], [390, 10], [B, A]],
}

export function eastPoly(s: number): Poly {
  const p = EAST_POLYS[s]
  if (!p) throw new RangeError(`sign ${s}`)
  return p
}

/** Sign-label placement for East charts when `fixedSign.showSignLabels` (app layout; display §5.4 gives none). */
const EAST_SIGN_LABEL: Record<number, { at: Pt; anchor: 'start' | 'end'; cut: { axis: 'y'; value: number; keep: 'ge' | 'le' } }> = {
  1: { at: [B - 5, 22], anchor: 'end', cut: { axis: 'y', value: 24, keep: 'ge' } },
  2: { at: [A - 5, 22], anchor: 'end', cut: { axis: 'y', value: 24, keep: 'ge' } },
  3: { at: [15, A - 6], anchor: 'start', cut: { axis: 'y', value: A - 14, keep: 'le' } },
  4: { at: [A - 5, A + 12], anchor: 'end', cut: { axis: 'y', value: A + 14, keep: 'ge' } },
  5: { at: [15, B + 12], anchor: 'start', cut: { axis: 'y', value: B + 14, keep: 'ge' } },
  6: { at: [A - 5, 384], anchor: 'end', cut: { axis: 'y', value: 376, keep: 'le' } },
  7: { at: [B - 5, B + 12], anchor: 'end', cut: { axis: 'y', value: B + 14, keep: 'ge' } },
  8: { at: [B + 5, 384], anchor: 'start', cut: { axis: 'y', value: 376, keep: 'le' } },
  9: { at: [385, B + 12], anchor: 'end', cut: { axis: 'y', value: B + 14, keep: 'ge' } },
  10: { at: [385, A + 12], anchor: 'end', cut: { axis: 'y', value: A + 14, keep: 'ge' } },
  11: { at: [385, A - 6], anchor: 'end', cut: { axis: 'y', value: A - 14, keep: 'le' } },
  12: { at: [B + 5, 22], anchor: 'start', cut: { axis: 'y', value: 24, keep: 'ge' } },
}

export function eastLabelRegion(s: number, showSignLabels: boolean): Pt[] {
  const p = eastPoly(s)
  if (!showSignLabels) return [...p]
  const l = EAST_SIGN_LABEL[s]
  if (!l) throw new RangeError(`sign ${s}`)
  return clipHalfPlane(p, l.cut.axis, l.cut.value, l.cut.keep)
}

export const EAST_LINES: readonly (readonly [number, number, number, number])[] = [
  [A, 10, A, 390],
  [B, 10, B, 390],
  [10, A, 390, A],
  [10, B, 390, B],
  [10, 10, A, A],
  [390, 10, B, A],
  [10, 390, A, B],
  [390, 390, B, B],
]

// ---------------------------------------------------------------------------------------------------
// Unified per-sign region model used by the chart components
// ---------------------------------------------------------------------------------------------------

export interface GeometryOptions {
  style: ChartStyle
  southVariant: SouthVariant
  showSignLabels: boolean
  northSignNumberPosition: 'inner' | 'outer'
}

export interface SignRegion {
  /** Sign 1..12. */
  s: number
  /** House 1..12 from this chart's lagna. */
  h: number
  /** Outline used for fills, hit-testing and focus. */
  outline: Poly
  /** Convex label region for the §7 layout. */
  labelRegion: Poly
  /** Aspect-line anchor: centroid (North/East) or cell centre (South) (display §9.2). */
  anchor: Pt
  /** Sign number (North) or sign abbreviation (South/East, optional) placement. */
  signText: { at: Pt; anchor: 'start' | 'middle' | 'end' } | null
}

/** Region for sign `s` (1..12) in a chart whose lagna sign is `lagnaSign` (1..12). */
export function signRegion(s: number, lagnaSign: number, opt: GeometryOptions): SignRegion {
  const h = houseOfSign(s, lagnaSign)
  if (opt.style === 'north') {
    const g = northHouse(h)
    const inner = opt.northSignNumberPosition === 'inner'
    return {
      s,
      h,
      outline: g.poly,
      labelRegion: inner ? g.labelRegionInner : northLabelRegionOuter(h),
      anchor: polygonCentroid(g.poly),
      signText: { at: inner ? g.signAnchorInner : g.signAnchorOuter, anchor: 'middle' },
    }
  }
  if (opt.style === 'south') {
    const r = southCellRect(s, opt.southVariant)
    return {
      s,
      h,
      outline: rectPoly(r.x, r.y, r.w, r.h),
      labelRegion: southLabelRegion(s, opt.southVariant, opt.showSignLabels),
      anchor: southCellCentre(s, opt.southVariant),
      signText: opt.showSignLabels ? { at: [r.x + 90, r.y + 12], anchor: 'end' } : null,
    }
  }
  const p = eastPoly(s)
  const l = EAST_SIGN_LABEL[s]
  return {
    s,
    h,
    outline: p,
    labelRegion: eastLabelRegion(s, opt.showSignLabels),
    anchor: polygonCentroid(p),
    signText: opt.showSignLabels && l ? { at: l.at, anchor: l.anchor } : null,
  }
}

export function allSignRegions(lagnaSign: number, opt: GeometryOptions): SignRegion[] {
  return Array.from({ length: 12 }, (_, i) => signRegion(i + 1, lagnaSign, opt))
}

/** South lagna marker line (display §5.3), or null for `text-only`. */
export function southLagnaMarker(
  lagnaSign: number,
  variant: SouthVariant,
  marker: 'corner-slash' | 'full-diagonal' | 'text-only',
): readonly [number, number, number, number] | null {
  if (marker === 'text-only') return null
  const r = southCellRect(lagnaSign, variant)
  const len = marker === 'corner-slash' ? 22 : 95
  return [r.x, r.y + len, r.x + len, r.y]
}

/** Shorten a segment by `by` units at each end (display §9.2: 18 units). Returns null if too short. */
export function shortenSegment(a: Pt, b: Pt, by: number): [Pt, Pt] | null {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const len = Math.hypot(dx, dy)
  if (len <= 2 * by) return null
  const ux = dx / len
  const uy = dy / len
  return [
    [a[0] + ux * by, a[1] + uy * by],
    [b[0] - ux * by, b[1] - uy * by],
  ]
}

/** Split a label region into an upper (natal, 55%) and lower (transit, 45%) part (display §9.4). */
export function splitRegionForTransit(region: Poly): { natal: Pt[]; transit: Pt[]; separatorY: number } {
  const b = polyBounds(region)
  const y = b.ymin + 0.55 * (b.ymax - b.ymin)
  return {
    natal: clipHalfPlane(region, 'y', y, 'le'),
    transit: clipHalfPlane(region, 'y', y, 'ge'),
    separatorY: y,
  }
}
