/**
 * UT-7.2 keys of the Wave 2A close (ruling W8: a fact that varies over the birth day is marked wherever it is stated, a
 * fact that cannot vary never is). Each vector is hand-worked from pyswisseph positions (Lahiri) and named in the spec
 * row; each is also checked against known-time charts of the same day, so a key is flagged only where the fact moves.
 */
import { describe, expect, it } from 'vitest'
import type { ChartInput, ChartResult } from '@shared/types'
import { computeChart } from '@engine/index'
import { knownChartAt, S } from './helpers'

const CHENNAI = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata' }
const unknown = (y: number, m: number, d: number, place: ChartInput['place'] = CHENNAI): ChartInput => ({
  name: 'w8 keys',
  dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 },
  place,
  timeMode: 'zone',
  timeKnown: false,
})
/** Known-time charts at U0 + j(U1 − U0)/n, j = 0..n−1, and at U1 − 1e-9 d, under settings `s`. */
function overDay(input: ChartInput, n = 48, s = S()): ChartResult[] {
  const w = computeChart(input, s, { sensitivity: false }).unknownTime?.window
  if (w === undefined) throw new Error('no window')
  const ts = Array.from({ length: n }, (_, j) => w.start + (j * (w.end - w.start)) / n)
  ts.push(w.end - 1e-9)
  return ts.map((t) => knownChartAt(input, s, t))
}

describe('vargas.<K>.<P>.sign (UT-7.2, K ≠ D1)', () => {
  it('Chennai 1980-03-15: Saturn moves Vi → Le and keeps Cancer in D2 and D24; the sign-and-part keys are flagged, the sign keys not', () => {
    const c = computeChart(unknown(1980, 3, 15), S(), { sensitivity: false })
    const k = new Set(c.indeterminate ?? [])
    expect(['vargas.D2.Sa', 'vargas.D24.Sa'].map((x) => k.has(x))).toEqual([true, true])
    expect(['vargas.D2.Sa.sign', 'vargas.D24.Sa.sign'].map((x) => k.has(x))).toEqual([false, false])
    const day = overDay(unknown(1980, 3, 15))
    expect([...new Set(day.map((x) => x.bodies.Sa.sign))].sort()).toEqual([4, 5])
    for (const K of ['D2', 'D24'] as const) expect(new Set(day.map((x) => x.vargas.charts[K]?.positions.Sa?.sign))).toEqual(new Set([3]))
    // every sign key of a graha is flagged exactly where the day moves that varga sign (the sweep's precision aside: a
    // flagged key must move at some sample of 49, an unflagged one never)
    const flagged = [...k].filter((x) => /^vargas\.D\d+\.(Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)\.sign$/.test(x)).sort()
    const moved: string[] = []
    for (const [K, chart] of Object.entries(c.vargas.charts)) {
      if (K === 'D1' || chart === undefined) continue
      for (const P of Object.keys(chart.positions)) {
        if (!/^(Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)$/.test(P)) continue
        if (new Set(day.map((x) => (x.vargas.charts as Record<string, typeof chart>)[K]?.positions[P as 'Su']?.sign)).size > 1) moved.push(`vargas.${K}.${P}.sign`)
      }
    }
    expect(flagged).toEqual(moved.sort())
    expect(flagged.some((x) => x.endsWith('.Mo.sign'))).toBe(true)
  })
})

describe('natures.Me (UT-7.2 test (i): Mercury’s co-tenants)', () => {
  it('Chennai 1980-03-03: the Moon changes sign but never enters Aquarius, Mercury’s sign (with the Sun and Ketu); Mercury stays malefic all day', () => {
    const c = computeChart(unknown(1980, 3, 3), S(), { sensitivity: false })
    const k = new Set(c.indeterminate ?? [])
    expect([k.has('bodies.Mo.sign'), k.has('natures.Me')]).toEqual([true, false])
    const day = overDay(unknown(1980, 3, 3))
    expect(new Set(day.map((x) => x.bodies.Me.sign))).toEqual(new Set([10]))
    expect(day.every((x) => x.bodies.Mo.sign !== 10)).toBe(true)
    expect(c.natures?.byPlanet.Me.basis.coTenants).toEqual(['Su', 'Ke'])
    expect([c.natures?.byPlanet.Me.nature, c.natures?.byPlanet.Me.ruleId]).toEqual(['malefic', 'mercury-majority'])
    expect(new Set(day.map((x) => x.natures?.byPlanet.Me.nature))).toEqual(new Set(['malefic']))
  })
})

describe('dignity.yuddha.<P> (UT-7.2 test (d), the per-pair decision)', () => {
  it('Chennai 1987-08-23: Mars and Venus inside the 1° orb all day, Venus the northern one by more than the guard at every sample; no yuddha key', () => {
    const c = computeChart(unknown(1987, 8, 23), S(), { sensitivity: false })
    const k = [...(c.indeterminate ?? [])]
    expect(k.filter((x) => x.startsWith('dignity.yuddha.'))).toEqual([])
    expect(k.includes('dignity')).toBe(true)
    const day = overDay(unknown(1987, 8, 23), 96)
    const wars = day.map((x) => x.dignity.yuddha.filter((w) => w.a === 'Ma' && w.b === 'Ve').map((w) => [w.winner, w.rule]))
    expect(new Set(wars.map((w) => JSON.stringify(w)))).toEqual(new Set([JSON.stringify([['Ve', 'northernLatitude']])]))
    const gap = Math.min(...day.map((x) => x.bodies.Ve.lat - x.bodies.Ma.lat))
    expect(gap).toBeGreaterThan((0.17 + 0.53) / 24)
  })
})

describe('avasthas.deeptadi.<P> and avasthas.jagradadi.<P> (UT-7.2; jaimini-misc §11.2, §11.3)', () => {
  it('Chennai 1980-03-03, bphs45: only Saturn’s Dīptādi moves (Dīna, then Vikala when the waning Moon joins it in Virgo)', () => {
    const input = unknown(1980, 3, 3)
    const c = computeChart(input, S(), { sensitivity: false })
    const k = (c.indeterminate ?? []).filter((x) => x.startsWith('avasthas.') && !x.startsWith('avasthas.baladi'))
    expect(k).toEqual(['avasthas.deeptadi', 'avasthas.deeptadi.Sa'])
    const day = overDay(input, 96)
    const states = (p: 'Su' | 'Mo' | 'Ma' | 'Me' | 'Ju' | 'Ve' | 'Sa'): string[] => [...new Set(day.map((x) => x.avasthas.deeptadi?.byPlanet[p]?.key ?? 'null'))]
    expect(states('Sa')).toEqual(['dina', 'vikala'])
    expect(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve'].map((p) => states(p as 'Su'))).toEqual([['khala'], ['vikala'], ['vikala'], ['kopa'], ['vikala'], ['duhkhita']])
    expect(day.every((x) => JSON.stringify(x.avasthas.jagradadi) === JSON.stringify(c.avasthas.jagradadi))).toBe(true)
  })
  it('Chennai 1980-03-03, phaladeepika3: no Dīptādi key; every state holds all day', () => {
    const input = unknown(1980, 3, 3)
    const s = S({ jaimini: { avastha: { deeptadiScheme: 'phaladeepika3' } } })
    const c = computeChart(input, s, { sensitivity: false })
    expect((c.indeterminate ?? []).filter((x) => x.startsWith('avasthas.deeptadi'))).toEqual([])
    const w = c.unknownTime?.window
    if (w === undefined) throw new Error('no window')
    for (let j = 0; j <= 48; j++) {
      const t = j === 48 ? w.end - 1e-9 : w.start + (j * (w.end - w.start)) / 48
      expect(knownChartAt(input, s, t).avasthas.deeptadi).toEqual(c.avasthas.deeptadi)
    }
  })
  it('Chennai 1980-03-25: the Moon moves Ge → Cn, Svapna in Mercury’s sign (compound neutral), Jāgrat in her own; Dīna, then Svastha', () => {
    const input = unknown(1980, 3, 25)
    const c = computeChart(input, S(), { sensitivity: false })
    const k = (c.indeterminate ?? []).filter((x) => x.startsWith('avasthas.jagradadi'))
    expect(k).toEqual(['avasthas.jagradadi', 'avasthas.jagradadi.Mo'])
    const day = overDay(input, 96)
    expect([...new Set(day.map((x) => `${x.bodies.Mo.sign}:${x.avasthas.jagradadi.Mo}`))]).toEqual(['2:SWAPNA', '3:JAGRAT'])
    // bphs45: Dīna in Mercury's sign (compound neutral), Svastha in her own
    expect((c.indeterminate ?? []).filter((x) => x.startsWith('avasthas.deeptadi'))).toEqual(['avasthas.deeptadi', 'avasthas.deeptadi.Mo'])
    expect([...new Set(day.map((x) => x.avasthas.deeptadi?.byPlanet.Mo?.key))]).toEqual(['dina', 'svastha'])
  })
  it('Chennai 1980-03-03: a graha with no avasthā key keeps the working chart’s state all day (both schemes, both relationship modes)', () => {
    for (const deeptadiScheme of ['bphs45', 'phaladeepika3'] as const) {
      for (const relationshipMode of ['panchadha', 'naisargika'] as const) {
        const s = S({ jaimini: { avastha: { deeptadiScheme }, dignity: { relationshipMode } } })
        const input = unknown(1980, 3, 3)
        const c = computeChart(input, s, { sensitivity: false })
        const flagged = new Set(c.indeterminate ?? [])
        for (const x of overDay(input, 24, s)) {
          for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) {
            if (!flagged.has(`avasthas.deeptadi.${p}`)) expect(x.avasthas.deeptadi?.byPlanet[p]).toEqual(c.avasthas.deeptadi?.byPlanet[p])
          }
          for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) {
            if (!flagged.has(`avasthas.jagradadi.${p}`)) expect(x.avasthas.jagradadi[p]).toEqual(c.avasthas.jagradadi[p])
          }
        }
      }
    }
  })
})
