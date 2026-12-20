/**
 * Śani's Moon-counted zones per Moon sign under an unknown birth time (docs/spec/transits.md §4.6, INV-T10): the
 * spec's vectors on the date of IN-strands §9's worked example (Chennai 1987-08-24, the Moon in Karka, then Siṃha), read
 * from the spec's tables; each entry against `saturnCycle` counted from its sign; [] at a known time and where the Moon
 * holds one sign all day; the nulls under the degree window and under Kaṇṭaka from the Lagna. The oracle twin's
 * `test_saturn_by_moon_sign` reads the same tables.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput, ChartResult, GeoPosition, SaturnZone, TransitLedger } from '@shared/types'
import { computeChart } from '@engine/chart'
import { withUserDeltaT } from '@engine/ephemeris'
import { saturnCycle, transitLedgerForChart } from '@engine/transits'
import { initEphe, settingsOf } from './helpers'

beforeAll(initEphe)

const SPEC = readFileSync(resolve('docs/spec/transits.md'), 'utf8')

/** The rows of the first markdown table after a line holding `anchor` (header and rule rows dropped). */
function tableAfter(anchor: string): string[][] {
  const lines = SPEC.slice(SPEC.indexOf(anchor)).split('\n').slice(1)
  const rows: string[][] = []
  let started = false
  for (const ln of lines) {
    if (!ln.startsWith('|')) {
      if (started) break
      continue
    }
    started = true
    const cells = ln.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
    if (cells.every((c) => /^[-: ]*$/.test(c))) continue
    rows.push(cells)
  }
  if (!SPEC.includes(anchor) || rows.length < 2) throw new Error(`no table after ${anchor}`)
  return rows.slice(1)
}

/** `YYYY-MM-DD hh:mm:ss.mmm` (UT) to a JD. */
const jdOf = (s: string): number => Date.parse(`${s.replace(' ', 'T')}Z`) / 86_400_000 + 2440587.5

/** A cell's spans: `none`, or `start → end` joined by `;`. */
function spansOf(cell: string): [number, number][] {
  if (cell === 'none') return []
  return cell.split(';').map((p) => {
    const [a, b] = p.split('→').map((x) => jdOf(x.trim()))
    if (a === undefined || b === undefined || !Number.isFinite(a) || !Number.isFinite(b)) throw new Error(`bad span ${p}`)
    return [a, b]
  })
}

/** §4.6: each end within 5 ms of the table's (the twins agree within 1 ms; the table rounds to the millisecond). */
function expectSpans(z: SaturnZone | null, cell: string, what: string): void {
  expect(z, what).not.toBeNull()
  const want = spansOf(cell)
  const got = z!.merged.map((m) => [m.start, m.end])
  expect(got.length, `${what}: ${got.length} passages`).toBe(want.length)
  want.forEach(([a, b], i) => {
    expect(Math.abs(got[i]![0]! - a) * 86400, `${what} passage ${i} start`).toBeLessThan(0.005)
    expect(Math.abs(got[i]![1]! - b) * 86400, `${what} passage ${i} end`).toBeLessThan(0.005)
  })
}

const DEFAULTS = settingsOf({})
/** §4.6 vectors: the ledger under the fixed ΔT the spec names (the dump's convention, §8). */
const DT = 8e-4
const CHENNAI = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' }
const GEO: GeoPosition = { lat: CHENNAI.lat, lon: CHENNAI.lon, elevation: CHENNAI.elevation }
const inputOn = (day: number, timeKnown: boolean): ChartInput => ({
  name: 'Chennai 1987, time unknown',
  dateTime: { year: 1987, month: 8, day, hour: 12, minute: 0, second: 0 },
  place: CHENNAI,
  timeMode: 'zone',
  offsetChoice: null,
  timeKnown,
})
const WINDOW_A: [number, number] = [2460676.5, 2462502.5]
const WINDOW_B: [number, number] = [2452275.5, 2466154.5]
const ledgerOf = (c: ChartResult, [a, b]: [number, number]): TransitLedger => withUserDeltaT(DT, () => transitLedgerForChart(c, a, b, ['Sa']))

describe('transits §4.6: Śani’s Moon-counted zones per Moon sign under an unknown birth time', () => {
  let chart: ChartResult
  beforeAll(() => {
    chart = computeChart(inputOn(24, false), DEFAULTS)
  })

  it('the worked example’s date holds Karka, then Siṃha, the change at 21:44:27.323 UT (the spec’s line)', () => {
    const ms = chart.unknownTime!.moonSigns
    expect(ms.map((a) => a.value)).toEqual([3, 4])
    expect(SPEC).toContain('Karka (3) to 1987-08-23 21:44:27.323 UT (03:14:27')
    expect(Math.abs(ms[0]!.end - jdOf('1987-08-23 21:44:27.323')) * 86400).toBeLessThan(0.001)
  })

  it('window 2025–2030: the four zones under each sign equal the spec’s table', () => {
    const rows = tableAfter('Window [2025-01-01, 2030-01-01) UT')
    const l = ledgerOf(chart, WINDOW_A)
    expect(l.saturnByMoonSign.map((e) => e.moonSign)).toEqual([3, 4])
    expect(rows.map((r) => Number(r[0]!.split(' ')[0]))).toEqual([3, 4])
    rows.forEach((r, i) => {
      const e = l.saturnByMoonSign[i]!
      expectSpans(e.sadeSati, r[1]!, `${r[0]} sadeSati`)
      expectSpans(e.ashtama, r[2]!, `${r[0]} ashtama`)
      expectSpans(e.kantaka, r[3]!, `${r[0]} kantaka`)
      expectSpans(e.dhaiya, r[4]!, `${r[0]} dhaiya`)
    })
    // no Moon sign of the date gives Sāṛhe Sātī here, while the working moment's single set is Siṃha's (R-K)
    expect(l.saturn.sadeSati.referenceSign).toBe(4)
    expect(l.saturnByMoonSign.every((e) => e.sadeSati!.merged.length === 0)).toBe(true)
  })

  it('window 2002–2040: Sāṛhe Sātī under each sign equals the spec’s table, with its phases from the sign basis', () => {
    const rows = tableAfter('Window [2002-01-01, 2040-01-01) UT')
    const l = ledgerOf(chart, WINDOW_B)
    rows.forEach((r, i) => expectSpans(l.saturnByMoonSign[i]!.sadeSati, r[1]!, `${r[0]} sadeSati`))
    for (const e of l.saturnByMoonSign) {
      const houses = new Map([[12, 1], [1, 2], [2, 3]])
      for (const raw of e.sadeSati!.raw) expect(raw.phase, `${e.moonSign} raw at ${raw.start}`).toBe(houses.get(raw.house!))
      expect(e.sadeSati!.merged.every((m) => m.phases.length > 0)).toBe(true)
    }
  })

  it('INV-T10: each entry equals saturnCycle counted from its sign (same window, settings and observer)', () => {
    for (const s of [DEFAULTS, settingsOf({ 'core.positions.topocentric': true })]) {
      const c = computeChart(inputOn(24, false), s)
      const l = ledgerOf(c, WINDOW_A)
      expect(l.saturnByMoonSign).toHaveLength(2)
      for (const e of l.saturnByMoonSign) {
        const cyc = withUserDeltaT(DT, () => saturnCycle({ moonSign: e.moonSign, moonLon: e.moonSign * 30 + 7.5, lagnaSign: 0 }, WINDOW_A[0], WINDOW_A[1], s, { geo: GEO }))
        const { basis, ...sade } = cyc.sadeSati
        expect(basis).toBe('sign')
        expect(e.sadeSati).toEqual(sade)
        expect(e.ashtama).toEqual(cyc.ashtama)
        expect(e.kantaka).toEqual(cyc.kantaka)
        expect(e.dhaiya).toEqual(cyc.dhaiya)
        for (const z of [e.sadeSati!, e.ashtama, e.kantaka!, e.dhaiya]) expect([z.reference, z.referenceSign]).toEqual(['moon', e.moonSign])
      }
    }
  })

  it('[] at a known birth time, and where the Moon holds one sign over the whole date (1987-08-23)', () => {
    const known = computeChart(inputOn(24, true), DEFAULTS)
    expect(known.unknownTime).toBeUndefined()
    expect(ledgerOf(known, WINDOW_A).saturnByMoonSign).toEqual([])
    const oneSign = computeChart(inputOn(23, false), DEFAULTS)
    expect(oneSign.unknownTime!.moonSigns.map((a) => a.value)).toEqual([3])
    expect(ledgerOf(oneSign, WINDOW_A).saturnByMoonSign).toEqual([])
  })

  it('sadeSati is null under the degree window and kantaka null when Kaṇṭaka is counted from the Lagna; the rest stand', () => {
    const base = ledgerOf(chart, WINDOW_A).saturnByMoonSign
    const dw = ledgerOf(computeChart(inputOn(24, false), settingsOf({ 'transits.sadeSati.basis': 'degreeWindow' })), WINDOW_A).saturnByMoonSign
    expect(dw.map((e) => [e.moonSign, e.sadeSati])).toEqual([[3, null], [4, null]])
    expect(dw.map((e) => [e.ashtama, e.kantaka, e.dhaiya])).toEqual(base.map((e) => [e.ashtama, e.kantaka, e.dhaiya]))
    const lagna = ledgerOf(computeChart(inputOn(24, false), settingsOf({ 'transits.kantaka.reference': 'lagna' })), WINDOW_A).saturnByMoonSign
    expect(lagna.map((e) => [e.moonSign, e.kantaka])).toEqual([[3, null], [4, null]])
    expect(lagna.map((e) => [e.sadeSati, e.ashtama, e.dhaiya])).toEqual(base.map((e) => [e.sadeSati, e.ashtama, e.dhaiya]))
  })
})
