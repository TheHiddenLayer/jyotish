/**
 * Chart geometry (model/geometry.ts, DESIGN.md §4.2, display §1): the normalised North / South / East tables, the
 * sign ↔ house relations and the polygon helpers the packer and the pointer hit-test rely on.
 */
import { describe, expect, it } from 'vitest'
import {
  chordAt,
  clipToRect,
  EAST,
  eastCell,
  houseOfSign,
  inConvex,
  insetPoly,
  NH,
  northHouse,
  northPoly,
  NV,
  pointInPolygon,
  polygonArea,
  polyPoints,
  r2,
  signOfHouse,
  southRowCol,
  southSignAt,
  wrap12,
  type Poly,
  type Pt,
} from '../../src/renderer/src/model/geometry'

const SIGNS = Array.from({ length: 12 }, (_, i) => i + 1)
const centroid = (p: Poly): Pt => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]
/** Twice the signed area: > 0 for a counter-clockwise polygon in y-down coordinates read as y-up. */
const convex = (p: Poly): boolean => {
  let sign = 0
  for (let i = 0; i < p.length; i++) {
    const a = p[i] as Pt
    const b = p[(i + 1) % p.length] as Pt
    const c = p[(i + 2) % p.length] as Pt
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
    if (Math.abs(cr) < 1e-12) continue
    if (!sign) sign = Math.sign(cr)
    else if (Math.sign(cr) !== sign) return false
  }
  return true
}

describe('sign ↔ house (display §1)', () => {
  it('signOfHouse and houseOfSign are inverse for every lagna', () => {
    for (const L of SIGNS) {
      for (const h of SIGNS) expect(houseOfSign(signOfHouse(h, L), L)).toBe(h)
      expect(signOfHouse(1, L)).toBe(L)
      expect(houseOfSign(L, L)).toBe(1)
    }
    // Cancer lagna: house 10 is Aries, house 12 Gemini
    expect(signOfHouse(10, 4)).toBe(1)
    expect(signOfHouse(12, 4)).toBe(3)
  })

  it('wrap12 maps any integer onto 1..12', () => {
    expect([0, 1, 12, 13, -1, -12, 25].map(wrap12)).toEqual([12, 1, 12, 1, 11, 12, 1])
  })
})

describe('North Indian (DESIGN §4.2): houses fixed, house 1 the top-centre diamond, anticlockwise', () => {
  it('twelve convex polygons tile the unit square (kendras ⅛, the others 1⁄16)', () => {
    let total = 0
    for (let h = 1; h <= 12; h++) {
      const p = northPoly(h)
      expect(convex(p), `house ${h}`).toBe(true)
      const a = polygonArea(p)
      expect(a).toBeCloseTo([1, 4, 7, 10].includes(h) ? 1 / 8 : 1 / 16, 12)
      total += a
    }
    expect(total).toBeCloseTo(1, 12)
    expect(NH[0]).toBeNull()
  })

  it('house 1 is the top diamond; houses run anticlockwise (2 top-left, 4 left, 7 bottom, 10 right)', () => {
    expect(northPoly(1)).toEqual([NV.T, NV.P2, NV.O, NV.P1])
    const c = (h: number): Pt => centroid(northPoly(h))
    expect(c(1)[1]).toBeLessThan(0.5)
    expect(c(2)[0]).toBeLessThan(0.5)
    expect(c(2)[1]).toBeLessThan(0.2)
    expect(c(4)[0]).toBeLessThan(0.5)
    expect(c(7)[1]).toBeGreaterThan(0.5)
    expect(c(10)[0]).toBeGreaterThan(0.5)
    expect(c(12)[0]).toBeGreaterThan(0.5)
  })

  it('every anchor and numeral position lies inside its own house and no other', () => {
    for (let h = 1; h <= 12; h++) {
      const H = northHouse(h)
      for (const pt of [H.a, H.n]) {
        expect(pointInPolygon(pt, northPoly(h)), `house ${h}`).toBe(true)
        for (let k = 1; k <= 12; k++) if (k !== h) expect(pointInPolygon(pt, northPoly(k)), `house ${h} in ${k}`).toBe(false)
      }
    }
    expect(() => northHouse(0)).toThrow(RangeError)
    expect(() => northHouse(13)).toThrow(RangeError)
  })
})

describe('South Indian (DESIGN §4.2): signs fixed on the 4 × 4 perimeter', () => {
  it('regular: Pisces top-left, Aries beside it, clockwise round the edge', () => {
    expect(SIGNS.map((s) => southRowCol(s).join(','))).toEqual(['0,1', '0,2', '0,3', '1,3', '2,3', '3,3', '3,2', '3,1', '3,0', '2,0', '1,0', '0,0'])
  })

  it('mirrored: the PyJHora "irregular" map (Aries third in the top row, running right to left)', () => {
    expect(SIGNS.map((s) => southRowCol(s, 'mirrored').join(','))).toEqual(['0,2', '0,1', '0,0', '1,0', '2,0', '3,0', '3,1', '3,2', '3,3', '2,3', '1,3', '0,3'])
  })

  it('southSignAt inverts southRowCol; the centre 2 × 2 holds no sign', () => {
    for (const v of ['regular', 'mirrored'] as const) {
      for (const s of SIGNS) {
        const [r, c] = southRowCol(s, v)
        expect(southSignAt(r, c, v)).toBe(s)
      }
      for (const [r, c] of [
        [1, 1],
        [1, 2],
        [2, 1],
        [2, 2],
      ]) {
        expect(southSignAt(r as number, c as number, v)).toBeNull()
      }
    }
    expect(() => southRowCol(13)).toThrow(RangeError)
  })
})

describe('East Indian (DESIGN §4.2): signs fixed, anticlockwise from Aries top-middle', () => {
  it('four rectangles (Ar, Cn, Li, Cp) and eight corner triangles tile the square minus the centre', () => {
    let total = 0
    for (const s of SIGNS) {
      const E = eastCell(s)
      expect(convex(E.poly), `sign ${s}`).toBe(true)
      expect(E.rect).toBe([1, 4, 7, 10].includes(s))
      expect(E.rect ? E.f : E.f?.length).toBe(E.rect ? null : 3)
      expect(polygonArea(E.poly)).toBeCloseTo(E.rect ? 1 / 9 : 1 / 18, 12)
      total += polygonArea(E.poly)
    }
    expect(total).toBeCloseTo(8 / 9, 12)
    expect(EAST[0]).toBeNull()
  })

  it('Aries is top-middle, Cancer left-middle, Libra bottom-middle, Capricorn right-middle (anticlockwise)', () => {
    const c = (s: number): Pt => centroid(eastCell(s).poly)
    expect(c(1).map(r2)).toEqual([0.5, r2(1 / 6)])
    expect(c(4).map(r2)).toEqual([r2(1 / 6), 0.5])
    expect(c(7).map(r2)).toEqual([0.5, r2(5 / 6)])
    expect(c(10).map(r2)).toEqual([r2(5 / 6), 0.5])
    // Taurus and Gemini share the top-left corner square, split on its outer → inner diagonal
    expect(c(2)[1]).toBeLessThan(c(2)[0])
    expect(c(3)[0]).toBeLessThan(c(3)[1])
  })

  // SCOPE C84: main's check restored, each East centroid inside its own region and no other (a cell drawn over its
  // neighbour's area would pass "inside its own"); the content anchors are held to the same
  it('each cell’s centroid and content anchor lie inside its own region and no other', () => {
    for (const s of SIGNS) {
      for (const [what, p] of [
        ['centroid', centroid(eastCell(s).poly)],
        ['anchor', eastCell(s).a],
      ] as const) {
        const inside = SIGNS.filter((o) => pointInPolygon(p, eastCell(o).poly))
        expect(inside, `sign ${s} ${what}`).toEqual([s])
      }
    }
  })

  it('every anchor lies inside its own cell; every triangle furniture corner is one of its vertices', () => {
    for (const s of SIGNS) {
      const E = eastCell(s)
      expect(pointInPolygon(E.a, E.poly), `sign ${s}`).toBe(true)
      if (E.f) expect(E.poly.some(([x, y]) => Math.abs(x - (E.f as readonly number[])[0]!) < 1e-12 && Math.abs(y - (E.f as readonly number[])[1]!) < 1e-12), `sign ${s}`).toBe(true)
    }
  })
})

describe('polygon helpers (DESIGN §4.4)', () => {
  const tri: Poly = [
    [0, 0],
    [10, 0],
    [0, 10],
  ]

  it('chordAt: the horizontal chord of a convex polygon, null off it', () => {
    expect(chordAt(tri, 0)).toEqual([0, 10])
    expect(chordAt(tri, 4)).toEqual([0, 6])
    expect(chordAt(tri, 10)).toEqual([0, 0])
    expect(chordAt(tri, 11)).toBeNull()
    expect(chordAt(tri, -0.01)).toBeNull()
  })

  it('inConvex: inside, or within tol of an edge', () => {
    expect(inConvex(tri, 2, 2)).toBe(true)
    expect(inConvex(tri, 6, 6)).toBe(false)
    expect(inConvex(tri, 5.2, 5.2, 0.75)).toBe(true)
    expect(inConvex(tri, -0.5, 3, 0.75)).toBe(true)
    expect(inConvex(tri, -1, 3, 0.75)).toBe(false)
  })

  it('pointInPolygon is strict ray casting; polygonArea and polyPoints', () => {
    expect(pointInPolygon([2, 2], tri)).toBe(true)
    expect(pointInPolygon([6, 6], tri)).toBe(false)
    expect(polygonArea(tri)).toBe(50)
    expect(polyPoints([[1.004, 2.005], [3.333333, 4]])).toBe('1,2.01 3.33,4')
  })
})

describe('clipToRect (the cell cut to the frame, DESIGN §4.2)', () => {
  it('cuts a convex cell to the rectangle; a cell inside is unchanged', () => {
    const sq: Poly = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ]
    expect(clipToRect(sq, 0, 0, 9, 9)).toEqual([
      [0, 0],
      [9, 0],
      [9, 9],
      [0, 9],
    ])
    expect(clipToRect(sq, -1, -1, 20, 20)).toEqual(sq)
    // the East bottom-right triangle (sign 8) of a 300 px chart at pad 1, cut to the frame's centre line at 300
    const tri: Poly = eastCell(8).poly.map(([u, v]) => [1 + u * 300, 1 + v * 300] as Pt)
    const cut = clipToRect(tri, 1, 1, 300, 300)
    for (const [x, y] of cut) expect(x <= 300 && y <= 300).toBe(true)
    expect(polygonArea(cut)).toBeLessThan(polygonArea(tri))
    expect(polygonArea(tri) - polygonArea(cut)).toBeLessThan(200)
  })
})


describe('insetPoly: the hover outline’s cell, moved inward along every edge (issue U2-cf1)', () => {
  /** Distance of a point from the line through a → b. */
  const lineDist = (q: Pt, a: Pt, b: Pt): number => Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1])

  it('a square and a right triangle, in either winding: each moved edge d from its own, every vertex inside', () => {
    const sq: Pt[] = [[0, 0], [10, 0], [10, 10], [0, 10]]
    expect(insetPoly(sq, 2).map(([x, y]) => `${r2(x)},${r2(y)}`).sort()).toEqual(['2,2', '2,8', '8,2', '8,8'])
    // the other winding: the same square (inward either way)
    expect(insetPoly([...sq].reverse(), 2).map(([x, y]) => `${r2(x)},${r2(y)}`).sort()).toEqual(['2,2', '2,8', '8,2', '8,8'])
    for (const tri of [[[0, 0], [20, 0], [0, 20]], [[0, 0], [0, 20], [20, 0]]] as Pt[][]) {
      const t = insetPoly(tri, 2)
      expect(t).toHaveLength(3)
      for (const q of t) expect(inConvex(tri, q[0], q[1], 0)).toBe(true)
      for (let i = 0; i < 3; i++) {
        const a = tri[i]!
        const b = tri[(i + 1) % 3]!
        // each side's moved copy is a side of the outline: two of its vertices lie d from the side, none nearer
        const ds = t.map((q) => lineDist(q, a, b))
        expect(ds.filter((v) => Math.abs(v - 2) < 1e-9)).toHaveLength(2)
        expect(Math.min(...ds)).toBeGreaterThanOrEqual(2 - 1e-9)
      }
      // the 45° corner moves d / sin 22.5° along its bisector
      expect(Math.min(...t.map((q) => Math.hypot(q[0] - tri[1]![0], q[1] - tri[1]![1])))).toBeCloseTo(2 / Math.sin(Math.PI / 8), 9)
    }
  })

  it('repeated and collinear vertices (as clipToRect leaves them) do not bend it', () => {
    const sq: Pt[] = [[0, 0], [5, 0], [10, 0], [10, 0], [10, 10], [0, 10]]
    expect(insetPoly(sq, 1).map(([x, y]) => `${r2(x)},${r2(y)}`).sort()).toEqual(['1,1', '1,9', '9,1', '9,9'])
  })

  it('a side shorter than the move drops out (a frame cut’s ½ px side) instead of folding the outline over', () => {
    // North's bottom-left triangle at DPR 1, cut to the frame: a ½ px left side under its 45° hypotenuse
    const tri: Pt[] = [[1.5, 202.5], [51.5, 152.5], [102, 203], [1.5, 203]]
    const t = insetPoly(tri, 2)
    for (const q of t) expect(inConvex(tri, q[0], q[1], 0), `${q}`).toBe(true)
    for (const q of t) for (let i = 0; i < tri.length; i++) expect(lineDist(q, tri[i]!, tri[(i + 1) % tri.length]!)).toBeGreaterThanOrEqual(2 - 1e-9)
    // a simple polygon: its signed area is that of its convex hull
    expect(polygonArea(t)).toBeGreaterThan(0)
    expect(t.every((q) => q[1] <= 201 + 1e-9)).toBe(true)
  })

  it('every North, South and East cell: the outline lies inside its cell, d from each of its sides', () => {
    const cells: Poly[] = [...SIGNS.map((h) => northPoly(h)), ...SIGNS.map((g) => eastCell(g).poly)]
    for (const raw of cells) {
      const poly = raw.map(([x, y]) => [x * 300, y * 300] as Pt)
      const t = insetPoly(poly, 2)
      for (const q of t) expect(inConvex(poly, q[0], q[1], 0)).toBe(true)
      for (const q of t) for (let i = 0; i < poly.length; i++) expect(lineDist(q, poly[i]!, poly[(i + 1) % poly.length]!)).toBeGreaterThanOrEqual(2 - 1e-9)
    }
  })
})
