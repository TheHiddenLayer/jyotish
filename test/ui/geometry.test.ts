/**
 * display §1, §5 chart geometry: sign/house formulas (§5.2 vectors), North polygons (areas sum to 380², centroids
 * inside their own polygon), South cell table (§5.3), East region partition (§5.4).
 */
import { describe, expect, it } from 'vitest'
import {
  NORTH_HOUSES,
  allSignRegions,
  eastPoly,
  houseOfSign,
  pointInPolygon,
  polygonArea,
  polygonCentroid,
  shortenSegment,
  signOfHouse,
  southCellCentre,
  southCellRect,
  southRowCol,
  southSignAt,
  type GeometryOptions,
} from '../../src/renderer/src/model/geometry'

const OPT: GeometryOptions = { style: 'north', southVariant: 'regular', showSignLabels: false, northSignNumberPosition: 'inner' }

describe('sign / house formulas (display §5.2)', () => {
  it.each([
    [1, '1 2 3 4 5 6 7 8 9 10 11 12'],
    [3, '3 4 5 6 7 8 9 10 11 12 1 2'],
    [5, '5 6 7 8 9 10 11 12 1 2 3 4'],
    [12, '12 1 2 3 4 5 6 7 8 9 10 11'],
  ])('L=%i → %s', (L, row) => {
    expect(Array.from({ length: 12 }, (_, i) => signOfHouse(i + 1, L)).join(' ')).toBe(row)
  })
  it.each([
    [1, 3, 11],
    [3, 3, 1],
    [2, 3, 12],
    [12, 1, 12],
    [1, 12, 2],
    [7, 7, 1],
  ])('houseOfSign(%i, %i) = %i', (s, L, h) => {
    expect(houseOfSign(s, L)).toBe(h)
  })
})

describe('North Indian polygons (display §5.1)', () => {
  it('12 areas sum to 380²', () => {
    const total = NORTH_HOUSES.reduce((a, h) => a + polygonArea(h.poly), 0)
    expect(total).toBeCloseTo(144400, 6)
  })
  it('every centroid lies inside exactly its own polygon', () => {
    for (const h of NORTH_HOUSES) {
      const c = polygonCentroid(h.poly)
      const inside = NORTH_HOUSES.filter((o) => pointInPolygon(c, o.poly)).map((o) => o.h)
      expect(inside).toEqual([h.h])
    }
  })
  it('kendra houses are the large diamonds (area 18050), others triangles (9025)', () => {
    for (const h of NORTH_HOUSES) expect(polygonArea(h.poly)).toBeCloseTo([1, 4, 7, 10].includes(h.h) ? 18050 : 9025, 6)
  })
  it('label regions are non-empty sub-regions of their house (centroid inside the house)', () => {
    for (const h of NORTH_HOUSES) {
      const a = polygonArea(h.labelRegionInner)
      expect(a).toBeGreaterThan(0)
      expect(a).toBeLessThan(polygonArea(h.poly))
      expect(pointInPolygon(polygonCentroid(h.labelRegionInner), h.poly)).toBe(true)
    }
  })
  it('house 1 is the top diamond for any lagna; sign numbers follow §1', () => {
    const r = allSignRegions(3, OPT)
    expect(r.find((x) => x.h === 1)?.s).toBe(3)
    expect(r.find((x) => x.s === 1)?.h).toBe(11)
  })
})

describe('South Indian grid (display §5.3)', () => {
  const table: [number, number, number, number, number][] = [
    [12, 0, 0, 10, 10],
    [1, 0, 1, 105, 10],
    [2, 0, 2, 200, 10],
    [3, 0, 3, 295, 10],
    [4, 1, 3, 295, 105],
    [5, 2, 3, 295, 200],
    [6, 3, 3, 295, 295],
    [7, 3, 2, 200, 295],
    [8, 3, 1, 105, 295],
    [9, 3, 0, 10, 295],
    [10, 2, 0, 10, 200],
    [11, 1, 0, 10, 105],
  ]
  it.each(table)('sign %i at row %i col %i, rect x=%i y=%i', (s, row, col, x, y) => {
    expect(southRowCol(s)).toEqual([row, col])
    expect(southSignAt(row, col)).toBe(s)
    expect(southCellRect(s)).toEqual({ x, y, w: 95, h: 95 })
    expect(southCellCentre(s)).toEqual([x + 47.5, y + 47.5])
  })
  it('centre block holds no sign', () => {
    for (const [r, c] of [
      [1, 1],
      [1, 2],
      [2, 1],
      [2, 2],
    ] as const)
      expect(southSignAt(r, c)).toBeNull()
  })
  it('mirrored variant puts Aries 3rd in the top row and Pisces top-right', () => {
    expect(southRowCol(1, 'mirrored')).toEqual([0, 2])
    expect(southRowCol(12, 'mirrored')).toEqual([0, 3])
  })
})

describe('East Indian regions (display §5.4)', () => {
  it('12 regions tile the 380×380 frame minus the centre square', () => {
    const side = 380 / 3
    const total = Array.from({ length: 12 }, (_, i) => polygonArea(eastPoly(i + 1))).reduce((a, b) => a + b, 0)
    expect(total).toBeCloseTo(380 * 380 - side * side, 6)
  })
  it('region centroids are inside their own region only', () => {
    for (let s = 1; s <= 12; s++) {
      const c = polygonCentroid(eastPoly(s))
      const inside = Array.from({ length: 12 }, (_, i) => i + 1).filter((o) => pointInPolygon(c, eastPoly(o)))
      expect(inside).toEqual([s])
    }
  })
})

describe('aspect line shortening (display §9.2)', () => {
  it('shortens each end by 18 units', () => {
    const r = shortenSegment([0, 0], [100, 0], 18)
    expect(r).toEqual([
      [18, 0],
      [82, 0],
    ])
  })
  it('returns null for segments shorter than both cuts', () => {
    expect(shortenSegment([0, 0], [30, 0], 18)).toBeNull()
  })
})
