/**
 * Display pipeline on display §13.3 Chart A (the mock fixture carries the spec's published longitudes): cell contents
 * and order (§6.3), markers (§6.1), D9 placement, Aṣṭakavarga invariants and bands (§8.4), running daśā (§8.2).
 */
import { describe, expect, it } from 'vitest'
import { DEFAULT_DISPLAY_SETTINGS } from '../../src/shared/constants'
import type { DashaPeriod, DisplaySettings } from '../../src/shared/types'
import { fixtureChart } from '../../src/renderer/src/mock/fixture'
import { bodiesBySign, buildChartBodies, labelPlainText, vargaLagnaSign } from '../../src/renderer/src/model/labels'
import { houseOfSign } from '../../src/renderer/src/model/geometry'
import { avInvariantViolations, savBand, sum } from '../../src/renderer/src/model/ashtakavarga'
import { currentPath, findCurrent, isCurrentPeriod } from '../../src/renderer/src/model/dasha'

const chart = fixtureChart()
const D: DisplaySettings = DEFAULT_DISPLAY_SETTINGS

function cells(varga: 'D1' | 'D9', d: DisplaySettings = D): Map<number, string[]> {
  const by = bodiesBySign(buildChartBodies(chart, varga, d), d.labels.order)
  const out = new Map<number, string[]>()
  for (const [s, list] of by) out.set(s, list.map((b) => b.key))
  return out
}

describe('Chart A D1 (display §13.3)', () => {
  it('lagna Gemini', () => {
    expect(vargaLagnaSign(chart, 'D1')).toBe(3)
  })
  it('North houses: h1 As, h2 Ra, h5 Mo, h6 Ve, h7 Me Su, h8 Ke, h9 Ma, h11 Ju Sa', () => {
    const c = cells('D1')
    const byHouse = new Map<number, string[]>()
    for (const [s, list] of c) byHouse.set(houseOfSign(s, 3), list)
    expect(byHouse.get(1)).toEqual(['As'])
    expect(byHouse.get(2)).toEqual(['Ra'])
    expect(byHouse.get(5)).toEqual(['Mo'])
    expect(byHouse.get(6)).toEqual(['Ve'])
    expect(byHouse.get(7)).toEqual(['Me', 'Su'])
    expect(byHouse.get(8)).toEqual(['Ke'])
    expect(byHouse.get(9)).toEqual(['Ma'])
    expect(byHouse.get(11)).toEqual(['Ju', 'Sa'])
    expect([3, 4, 10, 12].every((h) => (byHouse.get(h) ?? []).length === 0)).toBe(true)
  })
  it('canonical order puts Su before Me', () => {
    const c = cells('D1', { ...D, labels: { ...D.labels, order: 'canonical' } })
    expect(c.get(9)).toEqual(['Su', 'Me'])
  })
  it('markers: Ju vargottama; Sa retrograde + debilitated; nodes without R (mean nodes, default)', () => {
    const bodies = buildChartBodies(chart, 'D1', D)
    const m = (k: string): string[] => bodies.find((b) => b.key === k)?.markers ?? []
    expect(m('Ju')).toEqual(['vargottama'])
    expect(m('Sa')).toContain('retro')
    expect(m('Sa')).toContain('debil')
    expect(m('Ra')).not.toContain('retro')
    expect(m('Ke')).not.toContain('retro')
  })
  it('nodesRetro shows the mean-node R', () => {
    const bodies = buildChartBodies(chart, 'D1', { ...D, markers: { ...D.markers, nodesRetro: true } })
    expect(bodies.find((b) => b.key === 'Ra')?.markers).toContain('retro')
  })
  it('Devanagari retro marker is व', () => {
    const d = { ...D, labels: { ...D.labels, script: 'hi' as const } }
    const sa = buildChartBodies(chart, 'D1', d).find((b) => b.key === 'Sa')
    expect(sa && labelPlainText(sa, 'hi')).toContain('व')
  })
  it('accessible names spell markers out', () => {
    const sa = buildChartBodies(chart, 'D1', D).find((b) => b.key === 'Sa')
    expect(sa?.accessibleName).toMatch(/retrograde/)
    expect(sa?.accessibleName).toMatch(/debilitated/)
  })
})

describe('Chart A D9', () => {
  it('lagna Aquarius', () => {
    expect(vargaLagnaSign(chart, 'D9')).toBe(11)
  })
  it('Aries holds Ke and Ju; Leo holds Su and Sa', () => {
    const c = cells('D9')
    expect([...(c.get(1) ?? [])].sort()).toEqual(['Ju', 'Ke'])
    expect([...(c.get(5) ?? [])].sort()).toEqual(['Sa', 'Su'])
  })
  it('dignity and combustion markers are D1-only; vargottama shows in D9', () => {
    const bodies = buildChartBodies(chart, 'D9', D)
    expect(bodies.find((b) => b.key === 'Sa')?.markers).not.toContain('debil')
    expect(bodies.find((b) => b.key === 'Ju')?.markers).toContain('vargottama')
  })
  it('no vargottama marker outside D1/D9', () => {
    const bodies = buildChartBodies(chart, 'D10', D)
    expect(bodies.every((b) => !b.markers.includes('vargottama'))).toBe(true)
  })
})

describe('Aṣṭakavarga (display §8.4)', () => {
  it('fixture satisfies the BAV / SAV invariants', () => {
    // the totals come with the result (D24); under the default table they are strength §A1's BAV totals and SAV 337
    const t = chart.ashtakavarga.expectedTotals
    expect(t).toEqual({ bav: { Su: 48, Mo: 49, Ma: 39, Me: 54, Ju: 56, Ve: 52, Sa: 39 }, sav: 337 })
    expect(avInvariantViolations(chart.ashtakavarga)).toEqual([])
    expect(sum(chart.ashtakavarga.sav)).toBe(t.sav)
    for (const [p, n] of Object.entries(t.bav)) expect(sum(chart.ashtakavarga.bav[p as keyof typeof t.bav])).toBe(n)
  })
  it('violations are reported, never hidden', () => {
    const bad = structuredClone(chart.ashtakavarga)
    bad.bav.Su[0] = (bad.bav.Su[0] ?? 0) + 1
    const v = avInvariantViolations(bad)
    expect(v.some((x) => x.startsWith('BAV Su total'))).toBe(true)
    expect(v.some((x) => x.startsWith('SAV column 1'))).toBe(true)
  })
  it.each([
    [31, 'A'],
    [30, 'B'],
    [25, 'B'],
    [24, 'C'],
    [56, 'A'],
    [0, 'C'],
  ])('SAV %i → band %s', (n, b) => {
    expect(savBand(n)).toBe(b)
  })
})

describe('running daśā (display §8.2: start ≤ now < end)', () => {
  const p = (s: number, e: number): Pick<DashaPeriod, 'startJdUt' | 'endJdUt'> => ({ startJdUt: s, endJdUt: e })
  it('half-open boundaries', () => {
    expect(isCurrentPeriod(p(100, 200), 100)).toBe(true)
    expect(isCurrentPeriod(p(100, 200), 199.999)).toBe(true)
    expect(isCurrentPeriod(p(100, 200), 200)).toBe(false)
  })
  it('the instant an MD ends belongs to the next one', () => {
    const list = [p(100, 200), p(200, 300)]
    expect(findCurrent(list, 200)).toBe(list[1])
    expect(findCurrent(list, 300)).toBeNull()
  })
  it('fixture: the MD running at birth is the first period and contains birth', () => {
    const tree = chart.dashas.vimshottari
    const path = currentPath(tree.periods, chart.time.jdUt)
    expect(path[0]).toBe(tree.periods[0])
    expect(path.length).toBeGreaterThanOrEqual(2)
    expect(path[1]?.path.slice(0, 1)).toEqual(path[0]?.path)
  })
})
