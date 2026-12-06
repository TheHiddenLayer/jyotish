/**
 * display §7.5 / §13.4 crowded-cell layout vectors (computed by the spec's layout2.py / east.py with the injected
 * measure 0.6·f·codepoints) plus the §7.5 invariants.
 */
import { describe, expect, it } from 'vitest'
import { eastPoly, northHouse, southLabelRegion, type Poly } from '../../src/renderer/src/model/geometry'
import { chord, layoutLabels, lineHeight, testMeasure, type LayoutResult } from '../../src/renderer/src/model/layout'

const CODES = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
const abbr10 = CODES
const abbr1 = ['Su']
const abbr3 = ['As', 'Su', 'Mo']
const deg10 = CODES.map((c) => `${c} 12°`)
const dms10 = CODES.map((c) => `${c} 12°34′`)

function north(h: number): Poly {
  return northHouse(h).labelRegionInner
}

function summary(r: LayoutResult): string {
  return `${r.font},${r.rows.length},${r.overflow}`
}

function flat(r: LayoutResult): { text: string; x: number; y: number }[] {
  return r.rows.flatMap((row) => row.items.map((it) => ({ text: it.text, x: it.x, y: it.y })))
}

describe('layout summary table (display §7.5)', () => {
  const table: Record<string, string[]> = {
    abbr1: Array(12).fill('13,1,0') as string[],
    abbr10: Array(12).fill('13,4,0') as string[],
    deg10: ['13,5,0', '10,5,0', '9,8,0', '13,6,0', '9,8,0', '10,5,0', '13,5,0', '10,5,0', '9,8,0', '13,6,0', '9,8,0', '10,5,0'],
    dms10: ['12,7,0', '9,5,1', '9,8,3', '12,7,0', '9,8,3', '9,5,2', '12,7,0', '9,5,2', '9,8,3', '12,7,0', '9,8,3', '9,5,1'],
  }
  const sets: Record<string, string[]> = { abbr1, abbr10, deg10, dms10 }
  for (const [name, expected] of Object.entries(table)) {
    it(name, () => {
      const got = Array.from({ length: 12 }, (_, i) => summary(layoutLabels(north(i + 1), sets[name] as string[], testMeasure)))
      expect(got).toEqual(expected)
    })
  }
})

function expectPlacements(r: LayoutResult, rows: [number, [string, number][]][]): void {
  const got = flat(r)
  const want = rows.flatMap(([y, items]) => items.map(([text, x]) => ({ text, x, y })))
  expect(got.length).toBe(want.length)
  want.forEach((w, i) => {
    const g = got[i]
    expect(g).toBeDefined()
    if (!g) return
    expect(g.text.split(' ')[0]).toBe(w.text)
    expect(g.y).toBe(w.y)
    expect(Math.abs(g.x - w.x)).toBeLessThanOrEqual(0.0100001)
  })
}

describe('numbered placement vectors (display §7.5)', () => {
  it('1. North h1 abbr10', () => {
    const r = layoutLabels(north(1), abbr10, testMeasure)
    expect(r.font).toBe(13)
    expectPlacements(r, [
      [71, [['As', 171.4], ['Su', 192.2], ['Mo', 213.0]]],
      [87, [['Ma', 171.4], ['Me', 192.2], ['Ju', 213.0]]],
      [103, [['Ve', 171.4], ['Sa', 192.2], ['Ra', 213.0]]],
      [119, [['Ke', 192.2]]],
    ])
  })
  it('2. North h2 abbr10', () => {
    const r = layoutLabels(north(2), abbr10, testMeasure)
    expectPlacements(r, [
      [13, [['As', 76.4], ['Su', 97.2], ['Mo', 118.0]]],
      [29, [['Ma', 76.4], ['Me', 97.2], ['Ju', 118.0]]],
      [45, [['Ve', 76.4], ['Sa', 97.2], ['Ra', 118.0]]],
      [61, [['Ke', 97.2]]],
    ])
  })
  it('3. North h3 abbr10', () => {
    const r = layoutLabels(north(3), abbr10, testMeasure)
    expectPlacements(r, [
      [73, [['As', 23.3], ['Su', 44.1]]],
      [89, [['Mo', 19.4], ['Ma', 40.2], ['Me', 61.0]]],
      [105, [['Ju', 19.4], ['Ve', 40.2], ['Sa', 61.0]]],
      [121, [['Ra', 23.3], ['Ke', 44.1]]],
    ])
  })
  it('4. North h1 abbr1', () => {
    expectPlacements(layoutLabels(north(1), abbr1, testMeasure), [[95, [['Su', 192.2]]]])
  })
  it('5. North h2 dms10 overflows by 1', () => {
    const r = layoutLabels(north(2), dms10, testMeasure)
    expect(r.font).toBe(9)
    expect(r.overflow).toBe(1)
    expectPlacements(r, [
      [13, [['As', 28.5], ['Su', 80.7], ['Mo', 132.9]]],
      [24, [['Ma', 54.6], ['Me', 106.8]]],
      [35, [['Ju', 54.6], ['Ve', 106.8]]],
      [46, [['Sa', 80.7]]],
      [57, [['Ra', 73.5], ['+1', 125.7]]],
    ])
    const badge = r.rows.flatMap((x) => x.items).find((i) => i.overflowBadge)
    expect(badge?.index).toBe(-1)
  })
  const southStrip = southLabelRegion(12, 'regular', true)
  it('6. South Pisces with sign strip abbr10', () => {
    expect(southStrip).toEqual([[10, 22], [105, 22], [105, 105], [10, 105]])
    const r = layoutLabels(southStrip, abbr10, testMeasure)
    expect(r.font).toBe(13)
    expectPlacements(r, [
      [31, [['As', 28.9], ['Su', 49.7], ['Mo', 70.5]]],
      [47, [['Ma', 28.9], ['Me', 49.7], ['Ju', 70.5]]],
      [63, [['Ve', 28.9], ['Sa', 49.7], ['Ra', 70.5]]],
      [79, [['Ke', 49.7]]],
    ])
  })
  it('7. same region abbr1', () => {
    expectPlacements(layoutLabels(southStrip, abbr1, testMeasure), [[55, [['Su', 49.7]]]])
  })
  it('8. same region deg10', () => {
    const r = layoutLabels(southStrip, deg10, testMeasure)
    expect(r.font).toBe(11)
    const pairs = [['As', 'Su'], ['Mo', 'Ma'], ['Me', 'Ju'], ['Ve', 'Sa'], ['Ra', 'Ke']]
    expectPlacements(r, pairs.map((p, i) => [28 + 14 * i, [[p[0] as string, 15.7], [p[1] as string, 59.7]]]))
  })
  it('9. same region dms10 overflows by 3', () => {
    const r = layoutLabels(southStrip, dms10, testMeasure)
    expect(r.font).toBe(9)
    expect(r.overflow).toBe(3)
    expectPlacements(r, [
      [25, [['As', 33.2]]],
      [36, [['Su', 33.2]]],
      [47, [['Mo', 33.2]]],
      [58, [['Ma', 33.2]]],
      [69, [['Me', 33.2]]],
      [80, [['Ju', 33.2]]],
      [91, [['Ve', 26.0], ['+3', 78.2]]],
    ])
  })
  const aries = southLabelRegion(1, 'regular', false)
  it('10. South Aries without strip abbr10', () => {
    const r = layoutLabels(aries, abbr10, testMeasure)
    expect(r.font).toBe(13)
    expect(r.rows.map((x) => x.y)).toEqual([25, 41, 57, 73])
    expectPlacements(r, [
      [25, [['As', 123.9], ['Su', 144.7], ['Mo', 165.5]]],
      [41, [['Ma', 123.9], ['Me', 144.7], ['Ju', 165.5]]],
      [57, [['Ve', 123.9], ['Sa', 144.7], ['Ra', 165.5]]],
      [73, [['Ke', 144.7]]],
    ])
  })
  it('11. same cell abbr3', () => {
    expectPlacements(layoutLabels(aries, abbr3, testMeasure), [[49, [['As', 123.9], ['Su', 144.7], ['Mo', 165.5]]]])
  })
  it('12. same cell deg10', () => {
    const r = layoutLabels(aries, deg10, testMeasure)
    expect(r.font).toBe(11)
    const pairs = [['As', 'Su'], ['Mo', 'Ma'], ['Me', 'Ju'], ['Ve', 'Sa'], ['Ra', 'Ke']]
    expectPlacements(r, pairs.map((p, i) => [22 + 14 * i, [[p[0] as string, 110.7], [p[1] as string, 154.7]]]))
  })
  it('13. East Taurus triangle abbr3', () => {
    expectPlacements(layoutLabels(eastPoly(2), abbr3, testMeasure), [[44, [['As', 69.73], ['Su', 90.53], ['Mo', 111.33]]]])
  })
  it('14. East s = 1, 2, 3', () => {
    for (const s of [1, 2, 3]) expect(summary(layoutLabels(eastPoly(s), abbr10, testMeasure))).toBe('13,4,0')
    expect(summary(layoutLabels(eastPoly(1), deg10, testMeasure))).toBe('13,5,0')
    expect(summary(layoutLabels(eastPoly(2), deg10, testMeasure))).toBe('9,6,0')
    expect(summary(layoutLabels(eastPoly(3), deg10, testMeasure))).toBe('9,7,0')
  })
})

describe('layout invariants (display §7.5)', () => {
  const regions: Poly[] = [
    ...Array.from({ length: 12 }, (_, i) => north(i + 1)),
    ...Array.from({ length: 12 }, (_, i) => eastPoly(i + 1)),
    ...Array.from({ length: 12 }, (_, i) => southLabelRegion(i + 1, 'regular', i % 2 === 0)),
  ]
  const sets = [abbr1, abbr3, abbr10, deg10, dms10]
  it('boxes stay inside R with chord clearance, do not overlap, keep order', () => {
    for (const R of regions) {
      const ys = R.map((p) => p[1])
      const ymin = Math.min(...ys)
      const ymax = Math.max(...ys)
      for (const labels of sets) {
        const r = layoutLabels(R, labels, testMeasure)
        const items = r.rows.flatMap((row) => row.items)
        if (r.overflow === 0) expect(items.length).toBe(labels.length)
        const idx = items.filter((i) => !i.overflowBadge).map((i) => i.index)
        expect(idx).toEqual([...idx].sort((a, b) => a - b))
        for (const it of items) {
          const top = it.y
          const bottom = it.y + lineHeight(r.font ?? 9)
          expect(top).toBeGreaterThanOrEqual(ymin + 3 - 1e-9)
          expect(bottom).toBeLessThanOrEqual(ymax - 3 + 1e-9)
          for (const yy of [top, bottom]) {
            const c = chord(R, yy)
            expect(c).not.toBeNull()
            if (!c) continue
            expect(it.x).toBeGreaterThanOrEqual(c[0] + 3 - 1e-6)
            expect(it.x + it.w).toBeLessThanOrEqual(c[1] - 3 + 1e-6)
          }
        }
        for (let a = 0; a < items.length; a++) {
          for (let b = a + 1; b < items.length; b++) {
            const p = items[a]
            const q = items[b]
            if (!p || !q) continue
            const overlap = p.x < q.x + q.w - 1e-9 && q.x < p.x + p.w - 1e-9 && p.y < q.y + q.h - 1e-9 && q.y < p.y + p.h - 1e-9
            expect(overlap).toBe(false)
          }
        }
      }
    }
  })
})
