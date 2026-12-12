/**
 * Chart geometry (DESIGN.md §4.2). Pure and DOM-free: imported by the chart scene, the components and test/ui.
 *
 * Every table is normalised to the chart edge `s` (0…1, y axis down); the scene scales it by `s` and adds `pad`. Sign
 * numbers are 1..12 (Aries = 1) and house numbers 1..12 throughout the renderer (display §1). Every polygon is convex,
 * which the packer's chord and `inConvex` tests rely on.
 */
import { houseFrom } from '@shared/astro/houseFrom'

export type Pt = readonly [number, number]
export type Poly = readonly Pt[]

export type ChartStyle = 'north' | 'south' | 'east'
export type SouthVariant = 'regular' | 'mirrored'

// ---------------------------------------------------------------------------------------------------
// Sign / house relations (display §1)
// ---------------------------------------------------------------------------------------------------

/** display §1: s = ((L − 1) + (h − 1)) mod 12 + 1. */
export function signOfHouse(h: number, lagnaSign: number): number {
  return ((((lagnaSign - 1 + (h - 1)) % 12) + 12) % 12) + 1
}

/**
 * display §1: h = ((s − L) mod 12 + 12) mod 12 + 1, the inclusive count from the lagna's sign: the shared `houseFrom`
 * (IR-SKY §5.1, D24: one implementation for the engine and the renderer) on the 0-based signs. Any integer sign is first
 * wrapped onto 1..12, as this function always took one.
 */
export function houseOfSign(s: number, lagnaSign: number): number {
  return houseFrom(wrap12(s) - 1, wrap12(lagnaSign) - 1)
}

/** Wrap any integer onto 1..12. */
export function wrap12(n: number): number {
  return ((((n - 1) % 12) + 12) % 12) + 1
}

// ---------------------------------------------------------------------------------------------------
// North Indian (DESIGN §4.2): houses fixed, house 1 the top-centre diamond, houses run anticlockwise
// ---------------------------------------------------------------------------------------------------

export type NorthVertex = 'A' | 'B' | 'C' | 'D' | 'T' | 'R' | 'Bm' | 'L' | 'O' | 'P1' | 'P2' | 'P3' | 'P4'

export const NV: Readonly<Record<NorthVertex, Pt>> = {
  A: [0, 0],
  B: [1, 0],
  C: [1, 1],
  D: [0, 1],
  T: [0.5, 0],
  R: [1, 0.5],
  Bm: [0.5, 1],
  L: [0, 0.5],
  O: [0.5, 0.5],
  P1: [0.25, 0.25],
  P2: [0.75, 0.25],
  P3: [0.75, 0.75],
  P4: [0.25, 0.75],
}

export interface NorthHouse {
  /** Polygon as vertex names, in drawing order. */
  poly: readonly NorthVertex[]
  /** Content anchor (normalised). */
  a: Pt
  /** Numeral position before clearance (normalised). */
  n: Pt
}

/** NH[h] for h = 1..12 (index 0 unused). */
export const NH: readonly (NorthHouse | null)[] = [
  null,
  { poly: ['T', 'P2', 'O', 'P1'], a: [0.5, 0.235], n: [0.5, 0.445] },
  { poly: ['A', 'T', 'P1'], a: [0.25, 0.085], n: [0.25, 0.205] },
  { poly: ['A', 'P1', 'L'], a: [0.085, 0.25], n: [0.205, 0.25] },
  { poly: ['L', 'P1', 'O', 'P4'], a: [0.235, 0.5], n: [0.445, 0.5] },
  { poly: ['L', 'P4', 'D'], a: [0.085, 0.75], n: [0.205, 0.75] },
  { poly: ['D', 'P4', 'Bm'], a: [0.25, 0.915], n: [0.25, 0.795] },
  { poly: ['Bm', 'P4', 'O', 'P3'], a: [0.5, 0.765], n: [0.5, 0.555] },
  { poly: ['Bm', 'P3', 'C'], a: [0.75, 0.915], n: [0.75, 0.795] },
  { poly: ['C', 'P3', 'R'], a: [0.915, 0.75], n: [0.795, 0.75] },
  { poly: ['R', 'P3', 'O', 'P2'], a: [0.765, 0.5], n: [0.555, 0.5] },
  { poly: ['R', 'P2', 'B'], a: [0.915, 0.25], n: [0.795, 0.25] },
  { poly: ['B', 'P2', 'T'], a: [0.75, 0.085], n: [0.75, 0.205] },
]

export function northHouse(h: number): NorthHouse {
  const g = NH[h]
  if (!g) throw new RangeError(`house ${h}`)
  return g
}

/** Normalised polygon of North house h. */
export function northPoly(h: number): Pt[] {
  return northHouse(h).poly.map((v) => NV[v])
}

// ---------------------------------------------------------------------------------------------------
// South Indian (DESIGN §4.2): signs fixed on the 4×4 perimeter, the centre 2×2 holds the caption
// ---------------------------------------------------------------------------------------------------

/** [row, col] per sign 1..12. Regular: Pisces top-left, Aries next to it, clockwise (DESIGN SOUTH_CELL). */
const SOUTH_REGULAR: Readonly<Record<number, readonly [number, number]>> = {
  12: [0, 0], 1: [0, 1], 2: [0, 2], 3: [0, 3], 4: [1, 3], 5: [2, 3], 6: [3, 3], 7: [3, 2], 8: [3, 1], 9: [3, 0], 10: [2, 0], 11: [1, 0],
}
/** Mirrored ("South Indian Irregular", PyJHora map [[2,1,0,11],[3,_,_,10],[4,_,_,9],[5,6,7,8]], 0 = Aries). */
const SOUTH_MIRRORED: Readonly<Record<number, readonly [number, number]>> = {
  3: [0, 0], 2: [0, 1], 1: [0, 2], 12: [0, 3], 4: [1, 0], 11: [1, 3], 5: [2, 0], 10: [2, 3], 6: [3, 0], 7: [3, 1], 8: [3, 2], 9: [3, 3],
}

export function southRowCol(s: number, variant: SouthVariant = 'regular'): readonly [number, number] {
  const rc = (variant === 'regular' ? SOUTH_REGULAR : SOUTH_MIRRORED)[s]
  if (!rc) throw new RangeError(`sign ${s}`)
  return rc
}

export function southSignAt(row: number, col: number, variant: SouthVariant = 'regular'): number | null {
  const map = variant === 'regular' ? SOUTH_REGULAR : SOUTH_MIRRORED
  for (let s = 1; s <= 12; s++) {
    const rc = map[s]
    if (rc && rc[0] === row && rc[1] === col) return s
  }
  return null
}

// ---------------------------------------------------------------------------------------------------
// East Indian (DESIGN §4.2): signs fixed, anticlockwise from Aries top-middle; corner cells split on the outer→inner
// diagonal. `a` is the content anchor (the incentre for triangles); `f` the furniture corner and its text anchor.
// ---------------------------------------------------------------------------------------------------

const T3 = 1 / 3
const T6 = 2 / 3

export type EastCorner = 'tl' | 'tr' | 'bl' | 'br'

export interface EastCell {
  poly: readonly Pt[]
  a: Pt
  /** Rectangle cells put their furniture on a bottom row; triangles tuck it into the right-angle corner. */
  rect: boolean
  f: readonly [number, number, EastCorner] | null
}

/** EAST[sign] for sign 1..12 (index 0 unused). */
export const EAST: readonly (EastCell | null)[] = [
  null,
  { poly: [[T3, 0], [T6, 0], [T6, T3], [T3, T3]], a: [0.5, 0.15], rect: true, f: null },
  { poly: [[0, 0], [T3, 0], [T3, T3]], a: [0.236, 0.098], rect: false, f: [T3, 0, 'tr'] },
  { poly: [[0, 0], [T3, T3], [0, T3]], a: [0.098, 0.236], rect: false, f: [0, T3, 'bl'] },
  { poly: [[0, T3], [T3, T3], [T3, T6], [0, T6]], a: [0.167, 0.483], rect: true, f: null },
  { poly: [[0, T6], [T3, T6], [0, 1]], a: [0.098, 0.764], rect: false, f: [0, T6, 'tl'] },
  { poly: [[0, 1], [T3, T6], [T3, 1]], a: [0.236, 0.902], rect: false, f: [T3, 1, 'br'] },
  { poly: [[T3, T6], [T6, T6], [T6, 1], [T3, 1]], a: [0.5, 0.817], rect: true, f: null },
  { poly: [[T6, T6], [T6, 1], [1, 1]], a: [0.764, 0.902], rect: false, f: [T6, 1, 'bl'] },
  { poly: [[T6, T6], [1, T6], [1, 1]], a: [0.902, 0.764], rect: false, f: [1, T6, 'tr'] },
  { poly: [[T6, T3], [1, T3], [1, T6], [T6, T6]], a: [0.833, 0.483], rect: true, f: null },
  { poly: [[1, 0], [1, T3], [T6, T3]], a: [0.902, 0.236], rect: false, f: [1, T3, 'br'] },
  { poly: [[T6, 0], [1, 0], [T6, T3]], a: [0.764, 0.098], rect: false, f: [T6, 0, 'tl'] },
]

export function eastCell(sign: number): EastCell {
  const g = EAST[sign]
  if (!g) throw new RangeError(`sign ${sign}`)
  return g
}

// ---------------------------------------------------------------------------------------------------
// Polygon helpers (DESIGN §4.4)
// ---------------------------------------------------------------------------------------------------

/** Horizontal chord [lo, hi] of a convex polygon at y, or null when the line misses it. */
export function chordAt(poly: Poly, y: number): [number, number] | null {
  let lo = Infinity
  let hi = -Infinity
  let hit = false
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i] as Pt
    const b = poly[(i + 1) % poly.length] as Pt
    if ((a[1] <= y && b[1] >= y) || (b[1] <= y && a[1] >= y)) {
      if (a[1] === b[1]) {
        lo = Math.min(lo, a[0], b[0])
        hi = Math.max(hi, a[0], b[0])
      } else {
        const t = (y - a[1]) / (b[1] - a[1])
        const x = a[0] + t * (b[0] - a[0])
        lo = Math.min(lo, x)
        hi = Math.max(hi, x)
      }
      hit = true
    }
  }
  return hit ? [lo, hi] : null
}

/** (x, y) inside a convex polygon, or within `tol` px of an edge. */
export function inConvex(poly: Poly, x: number, y: number, tol = 0.75): boolean {
  let sgn = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i] as Pt
    const b = poly[(i + 1) % poly.length] as Pt
    const cr = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const d = cr / len
    if (Math.abs(d) <= tol) continue
    const s = Math.sign(d)
    if (!sgn) sgn = s
    else if (s !== sgn) return false
  }
  return true
}

/** Strict-interior test (ray casting); the delegated pointer hit-test uses it. */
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

export function polygonArea(p: Poly): number {
  let a = 0
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i] as Pt
    const [x2, y2] = p[(i + 1) % p.length] as Pt
    a += x1 * y2 - x2 * y1
  }
  return Math.abs(a) / 2
}

/**
 * A convex polygon cut to the axis-aligned rectangle [x0, x1] × [y0, y1] (Sutherland–Hodgman). The scene draws the
 * keyboard ring and the East lagna edge on a cell cut to the frame, so neither runs past the frame's centre line on the
 * right and bottom, where the frame sits 1 px inside the cell edge (DESIGN §4.2, `frame = snap(pad + s − 1)`).
 */
export function clipToRect(p: Poly, x0: number, y0: number, x1: number, y1: number): Pt[] {
  let out: Pt[] = [...p]
  // signed distance inside each of the four half-planes
  const edges: ((q: Pt) => number)[] = [(q) => q[0] - x0, (q) => x1 - q[0], (q) => q[1] - y0, (q) => y1 - q[1]]
  for (const inside of edges) {
    const src = out
    out = []
    for (let i = 0; i < src.length; i++) {
      const a = src[i] as Pt
      const b = src[(i + 1) % src.length] as Pt
      const da = inside(a)
      const db = inside(b)
      if (da >= 0) out.push(a)
      if ((da >= 0) !== (db >= 0)) {
        const t = da / (da - db)
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])])
      }
    }
    if (!out.length) return out
  }
  // drop repeated vertices a cut on a vertex leaves behind
  return out.filter((q, i) => {
    const n = out[(i + 1) % out.length] as Pt
    return Math.abs(q[0] - n[0]) > 1e-9 || Math.abs(q[1] - n[1]) > 1e-9
  })
}

/**
 * A convex polygon moved `d` inward: the polygon cut by each of its sides' half-planes moved `d` inside (Sutherland–
 * Hodgman), so a side shorter than the move (a frame cut leaves ½ px ones) drops out instead of folding the outline over.
 * Repeated and collinear vertices are dropped. The scene's hover outline: a 1 px line `d` inside the cell.
 */
export function insetPoly(p: Poly, d: number): Pt[] {
  const cross = (ax: number, ay: number, bx: number, by: number): number => ax * by - ay * bx
  let A = 0
  for (let i = 0; i < p.length; i++) {
    const a = p[i] as Pt
    const b = p[(i + 1) % p.length] as Pt
    A += cross(a[0], a[1], b[0], b[1])
  }
  // the inward normal is the side's left one on a positive (counter-clockwise in y-up terms) signed area, else its right
  const k = A > 0 ? 1 : -1
  let out: Pt[] = [...p]
  for (let i = 0; i < p.length && out.length; i++) {
    const a = p[i] as Pt
    const b = p[(i + 1) % p.length] as Pt
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len < 1e-9) continue
    const nx = (k * -(b[1] - a[1])) / len
    const ny = (k * (b[0] - a[0])) / len
    const inside = (q: Pt): number => (q[0] - a[0]) * nx + (q[1] - a[1]) * ny - d
    const src = out
    out = []
    for (let j = 0; j < src.length; j++) {
      const q = src[j] as Pt
      const r = src[(j + 1) % src.length] as Pt
      const dq = inside(q)
      const dr = inside(r)
      if (dq >= 0) out.push(q)
      if ((dq >= 0) !== (dr >= 0)) {
        const t = dq / (dq - dr)
        out.push([q[0] + t * (r[0] - q[0]), q[1] + t * (r[1] - q[1])])
      }
    }
  }
  const near = (a: Pt, b: Pt): boolean => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9
  const u = out.filter((q, i) => !near(q, out[(i + 1) % out.length] as Pt))
  return u.filter((b, i) => {
    const a = u[(i + u.length - 1) % u.length] as Pt
    const c = u[(i + 1) % u.length] as Pt
    return Math.abs(cross(b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1])) > 1e-9
  })
}

/** SVG `points` attribute, two decimals (the scene's coordinates are snapped or exact to ½ device px). */
export function polyPoints(p: Poly): string {
  return p.map(([x, y]) => `${r2(x)},${r2(y)}`).join(' ')
}

/** Round to hundredths: every coordinate the scene writes. */
export function r2(v: number): number {
  return Math.round(v * 100) / 100
}
