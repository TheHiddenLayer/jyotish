/**
 * `scanTransits` (IR-GO §10 R1): the ledger's own scan, exported for the instrument spans and contacts. It is
 * behaviour-neutral: over the ledger's window it gives the ledger's initial states, its sign changes and its stations,
 * bit for bit; a lookback before the window leaves every instant inside the window unchanged; arc(0) is the sign
 * classifier; and it refuses a lookback outside [jdUtMin, t0].
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, PlanetId, TransitEvent } from '@shared/types'
import { computeChart } from '@engine/chart'
import { ephemerisRange } from '@engine/ephemeris'
import { scanTransits, TransitError, transitLedgerForChart, type TransitScan } from '@engine/transits'
import { ALL, ANY_CHART, initEphe, settingsOf } from './helpers'

beforeAll(initEphe)

const T0 = 2461000.5 // 2025-08-27 12:00 UT
const T1 = T0 + 500

const CASES: { name: string; s: CalcSettings }[] = [
  { name: 'defaults', s: settingsOf({}) },
  { name: 'true nodes that turn, topocentric', s: settingsOf({ 'core.nodes.type': 'true', 'core.nodes.alwaysRetrograde': false, 'core.positions.topocentric': true }) },
]

const isNode = (b: PlanetId): boolean => b === 'Ra' || b === 'Ke'

/** The ledger's events of one body and kind, as the scan writes them. */
function ledgerSigns(events: readonly TransitEvent[], body: PlanetId): TransitScan['crossings'][number] {
  return events.flatMap((e) => (e.kind === 'sign' && e.body === body ? [{ jdUt: e.jdUt, from: e.from, to: e.to, motion: e.motion }] : []))
}
function ledgerStations(events: readonly TransitEvent[], body: PlanetId): TransitScan['stations'] {
  return events.flatMap((e) => (e.kind === 'station' && e.body === body ? [{ jdUt: e.jdUt, retrograde: e.station === 'retrograde' }] : []))
}
const inside = <T extends { jdUt: number }>(list: readonly T[]): T[] => list.filter((x) => T0 < x.jdUt && x.jdUt < T1)

describe.each(CASES)('scanTransits, $name', ({ s }) => {
  const chart = (): ReturnType<typeof computeChart> => computeChart(ANY_CHART, s, { sensitivity: false })

  it('equals the ledger over its window: initial states, sign changes and stations, bit for bit, Ketu from Rāhu', () => {
    const c = chart()
    const ledger = transitLedgerForChart(c, T0, T1)
    const scans = scanTransits(c.settings, c.input.place, ALL, T0, T0, T1, { kind: 'sign' })
    expect(scans.map((x) => x.body)).toEqual([...ALL])
    expect(scans.map((x) => x.initial)).toEqual(ledger.initial)
    for (const x of scans) {
      expect(x.crossings).toHaveLength(1)
      expect(inside(x.crossings[0] ?? []), `${x.body} signs`).toEqual(ledgerSigns(ledger.events, x.body))
      const emitted = !(isNode(x.body) && c.settings.core.nodes.alwaysRetrograde)
      expect(emitted ? inside(x.stations) : [], `${x.body} stations`).toEqual(ledgerStations(ledger.events, x.body))
      for (const list of [x.stations, ...x.crossings]) {
        for (let i = 1; i < list.length; i++) expect((list[i] as { jdUt: number }).jdUt).toBeGreaterThan((list[i - 1] as { jdUt: number }).jdUt)
        for (const e of list) expect(e.jdUt > T0 && e.jdUt <= T1, `${x.body} ${e.jdUt} in (lo, t1]`).toBe(true)
      }
    }
  })

  it('a lookback of 400 days adds earlier instants and changes none inside the window', () => {
    const c = chart()
    const plain = scanTransits(c.settings, c.input.place, ALL, T0, T0, T1, { kind: 'sign' })
    const back = scanTransits(c.settings, c.input.place, ALL, T0 - 400, T0, T1, { kind: 'sign' })
    back.forEach((x, i) => {
      const p = plain[i] as TransitScan
      expect(x.initial).toEqual(p.initial)
      expect(inside(x.crossings[0] ?? []), x.body).toEqual(inside(p.crossings[0] ?? []))
      expect(inside(x.stations), x.body).toEqual(inside(p.stations))
      // the Sun and the Moon change sign within any 400 days: the lookback is really scanned
      if (x.body === 'Su' || x.body === 'Mo') expect((x.crossings[0] ?? []).filter((e) => e.jdUt <= T0).length, x.body).toBeGreaterThan(0)
    })
  })

  it('arc(0) is the sign classifier, and one list is returned per b0, in order', () => {
    const c = chart()
    const signs = scanTransits(c.settings, c.input.place, ['Mo', 'Ju'], T0, T0, T1, { kind: 'sign' })
    const arcs = scanTransits(c.settings, c.input.place, ['Mo', 'Ju'], T0, T0, T1, { kind: 'arc', b0: [0, 15] })
    arcs.forEach((x, i) => {
      expect(x.crossings).toHaveLength(2)
      expect(x.crossings[0]).toEqual((signs[i] as TransitScan).crossings[0])
    })
  })
})

describe('scanTransits refusals', () => {
  const s = settingsOf({})
  it('a lookback after t0 or before the ephemeris is INTERNAL; an unknown body is INVALID_INPUT; the window is checked as the ledger checks it', () => {
    const code = (f: () => unknown): string | null => {
      try {
        f()
        return null
      } catch (e) {
        return e instanceof TransitError ? e.code : 'other'
      }
    }
    expect(code(() => scanTransits(s, ANY_CHART.place, ['Su'], T0 + 1, T0, T1, { kind: 'sign' }))).toBe('INTERNAL')
    expect(code(() => scanTransits(s, ANY_CHART.place, ['Su'], ephemerisRange().jdUtMin - 1, T0, T1, { kind: 'sign' }))).toBe('INTERNAL')
    expect(code(() => scanTransits(s, ANY_CHART.place, ['Xx' as PlanetId], T0, T0, T1, { kind: 'sign' }))).toBe('INVALID_INPUT')
    expect(code(() => scanTransits(s, ANY_CHART.place, ['Su'], T0, T1, T0, { kind: 'sign' }))).toBe('INVALID_INPUT')
  })
})
