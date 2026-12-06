import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, TimeMode } from '@shared/types'
import { initEphemeris, sweDeltaTSeconds, sweJulday, sweUtcToJd } from '@engine/ephemeris'
import { mergeCalcSettings, DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { ianaZone, isLmtEra, requireResolved, resolveOffsets, resolveTime, TimeError, utcMsToJd, wallMs } from '@engine/time'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

function input(
  tz: string,
  y: number,
  mo: number,
  d: number,
  h: number,
  mi: number,
  s = 0,
  opts: { lat?: number; lon?: number; timeMode?: TimeMode; fixedOffsetMinutes?: number; offsetChoice?: number } = {},
): ChartInput {
  return {
    name: 'test',
    dateTime: { year: y, month: mo, day: d, hour: h, minute: mi, second: s },
    place: { name: 'p', lat: opts.lat ?? 0, lon: opts.lon ?? 0, elevation: 0, tz },
    timeMode: opts.timeMode ?? 'zone',
    ...(opts.fixedOffsetMinutes !== undefined ? { fixedOffsetMinutes: opts.fixedOffsetMinutes } : {}),
    ...(opts.offsetChoice !== undefined ? { offsetChoice: { offsetMinutes: opts.offsetChoice } } : {}),
  }
}

const S = DEFAULT_CALC_SETTINGS
const zoneLmt: CalcSettings = mergeCalcSettings({ core: { time: { lmtPolicy: 'zoneLmt' } } })

describe('astro-core §4.6 time-zone vectors', () => {
  it('America/New_York 2021-03-14 02:30 → NONEXISTENT', () => {
    const r = resolveTime(input('America/New_York', 2021, 3, 14, 2, 30), S)
    expect(r.status).toBe('nonexistent')
    expect(r.jdUt).toBeNull()
    expect(r.gap).toMatchObject({ offsetBefore: -300, offsetAfter: -240, wallBefore: '2021-03-14T02:00:00', wallAfter: '2021-03-14T03:00:00' })
    expect(r.candidates.map((c) => c.utcIso)).toEqual(['2021-03-14T06:30:00.000Z', '2021-03-14T07:30:00.000Z'])
    expect(r.warnings.find((w) => w.code === 'TIME_NONEXISTENT')?.message).toBe(
      'This local time did not occur in America/New_York on 2021-03-14 (clocks jumped from 02:00:00 to 03:00:00)',
    )
    expect(() => requireResolved(r)).toThrow(TimeError)
  })
  it('America/New_York 2021-11-07 01:30 → AMBIGUOUS 05:30Z (−4:00), 06:30Z (−5:00)', () => {
    const r = resolveTime(input('America/New_York', 2021, 11, 7, 1, 30), S)
    expect(r.status).toBe('ambiguous')
    expect(r.candidates.map((c) => [c.utcIso, c.offsetMinutes])).toEqual([
      ['2021-11-07T05:30:00.000Z', -240],
      ['2021-11-07T06:30:00.000Z', -300],
    ])
  })
  it('Asia/Kolkata 1941-10-01 00:30 → NONEXISTENT', () => {
    expect(resolveTime(input('Asia/Kolkata', 1941, 10, 1, 0, 30), S).status).toBe('nonexistent')
  })
  it('Asia/Kolkata 1942-05-14 23:30 → AMBIGUOUS 17:00Z (+6:30), 18:00Z (+5:30)', () => {
    const r = resolveTime(input('Asia/Kolkata', 1942, 5, 14, 23, 30), S)
    expect(r.status).toBe('ambiguous')
    expect(r.candidates.map((c) => [c.utcIso, c.offsetMinutes])).toEqual([
      ['1942-05-14T17:00:00.000Z', 390],
      ['1942-05-14T18:00:00.000Z', 330],
    ])
  })
  it('Asia/Kolkata 1942-09-01 00:15 → NONEXISTENT', () => {
    expect(resolveTime(input('Asia/Kolkata', 1942, 9, 1, 0, 15), S).status).toBe('nonexistent')
  })
  it('Asia/Kolkata 1945-10-14 23:30 → AMBIGUOUS 17:00Z (+6:30), 18:00Z (+5:30)', () => {
    const r = resolveTime(input('Asia/Kolkata', 1945, 10, 14, 23, 30), S)
    expect(r.status).toBe('ambiguous')
    expect(r.candidates.map((c) => c.utcIso)).toEqual(['1945-10-14T17:00:00.000Z', '1945-10-14T18:00:00.000Z'])
  })
  it('Asia/Kolkata 1900-01-01 12:00 → single MMT +5:21:10 (321.1667 min), 06:38:50Z, not LMT era', () => {
    const r = resolveTime(input('Asia/Kolkata', 1900, 1, 1, 12, 0, 0, { lon: 88.3639 }), S)
    expect(r.status).toBe('ok')
    expect(r.offsetMinutes).toBeCloseTo(321 + 10 / 60, 9)
    expect(r.utcIso).toBe('1900-01-01T06:38:50.000Z')
    expect(r.lmtEra).toBe(false)
    expect(r.offsetSource).toBe('iana')
  })
  it('Asia/Kolkata 1850-01-01 12:00 → LMT era +5:53:28; 06:06:32Z with zoneLmt', () => {
    const r = resolveTime(input('Asia/Kolkata', 1850, 1, 1, 12, 0, 0, { lon: 88.3639 }), zoneLmt)
    expect(r.lmtEra).toBe(true)
    expect(r.offsetMinutes).toBeCloseTo(353 + 28 / 60, 9)
    expect(r.utcIso).toBe('1850-01-01T06:06:32.000Z')
    expect(r.offsetSource).toBe('iana-zoneLmt')
  })
  it('Asia/Kolkata 1850-01-01 12:00 with default birthplaceLongitude uses lon × 4 min', () => {
    const r = resolveTime(input('Asia/Kolkata', 1850, 1, 1, 12, 0, 0, { lon: 73.8567 }), S)
    expect(r.offsetSource).toBe('birthplaceLmt')
    expect(r.offsetMinutes).toBeCloseTo(295.4268, 9)
    expect(r.warnings.some((w) => w.code === 'TIME_LMT_BIRTHPLACE')).toBe(true)
  })
  it('Asia/Kolkata 1947-08-15 00:00 → 1947-08-14T18:30Z', () => {
    expect(resolveTime(input('Asia/Kolkata', 1947, 8, 15, 0, 0), S).utcIso).toBe('1947-08-14T18:30:00.000Z')
  })
  it('Asia/Kolkata 2000-01-01 00:00 → 1999-12-31T18:30Z', () => {
    const r = resolveTime(input('Asia/Kolkata', 2000, 1, 1, 0, 0), S)
    expect(r.utcIso).toBe('1999-12-31T18:30:00.000Z')
    expect(r.offsetMinutes).toBe(330)
    expect(r.historicalAlternatives).toEqual([])
  })
  it('Europe/London 1996-03-31 01:30 → NONEXISTENT', () => {
    expect(resolveTime(input('Europe/London', 1996, 3, 31, 1, 30), S).status).toBe('nonexistent')
  })
  it('Europe/London 1996-10-27 01:30 → AMBIGUOUS 00:30Z (+1:00), 01:30Z (0:00)', () => {
    const r = resolveTime(input('Europe/London', 1996, 10, 27, 1, 30), S)
    expect(r.candidates.map((c) => [c.utcIso, c.offsetMinutes])).toEqual([
      ['1996-10-27T00:30:00.000Z', 60],
      ['1996-10-27T01:30:00.000Z', 0],
    ])
  })
  it('LMT example: Pune lon 73.8567 E, 1850-01-01 12:00 LMT → offset 295.4268 min, 07:04:34.4Z', () => {
    const r = resolveTime(input('Asia/Kolkata', 1850, 1, 1, 12, 0, 0, { lon: 73.8567, timeMode: 'lmt' }), S)
    expect(r.offsetMinutes).toBeCloseTo(295.4268, 9)
    expect(r.offsetSource).toBe('lmt')
    const utcMs = Date.parse(r.utcIso ?? '')
    expect(Math.abs(utcMs - Date.UTC(1850, 0, 1, 7, 4, 34, 400))).toBeLessThan(50)
  })
})

describe('astro-core §4.3 explicit resolution of gaps/overlaps', () => {
  it('offsetChoice selects a candidate and is verified', () => {
    const r = resolveTime(input('Asia/Kolkata', 1942, 5, 14, 23, 30, 0, { offsetChoice: 330 }), S)
    expect(r.status).toBe('ok')
    expect(r.utcIso).toBe('1942-05-14T18:00:00.000Z')
    expect(r.offsetSource).toBe('iana-choice')
    expect(() => resolveTime(input('Asia/Kolkata', 1942, 5, 14, 23, 30, 0, { offsetChoice: 300 }), S)).toThrow(TimeError)
  })
  it('gap interpretation chosen explicitly (utc = wall − offsetAfter)', () => {
    const r = resolveTime(input('America/New_York', 2021, 3, 14, 2, 30, 0, { offsetChoice: -240 }), S)
    expect(r.utcIso).toBe('2021-03-14T06:30:00.000Z')
  })
  it('batch earlier/later', () => {
    const earlier = mergeCalcSettings({ core: { time: { ambiguityResolution: 'earlier' } } })
    const later = mergeCalcSettings({ core: { time: { ambiguityResolution: 'later' } } })
    expect(resolveTime(input('Europe/London', 1996, 10, 27, 1, 30), earlier).utcIso).toBe('1996-10-27T00:30:00.000Z')
    expect(resolveTime(input('Europe/London', 1996, 10, 27, 1, 30), later).utcIso).toBe('1996-10-27T01:30:00.000Z')
  })
  it('never silently resolves with the default "ask"', () => {
    for (const i of [input('Europe/London', 1996, 10, 27, 1, 30), input('Europe/London', 1996, 3, 31, 1, 30)]) {
      expect(resolveTime(i, S).jdUt).toBeNull()
    }
  })
})

describe('astro-core §4.4–4.5', () => {
  it('isLmtEra', () => {
    const k = ianaZone('Asia/Kolkata')
    expect(isLmtEra(k, Date.UTC(1850, 0, 1))).toBe(true)
    expect(isLmtEra(k, Date.UTC(1880, 0, 1))).toBe(false)
    expect(isLmtEra(k, Date.UTC(1950, 0, 1))).toBe(false)
    expect(isLmtEra(ianaZone('Asia/Kathmandu'), Date.UTC(1900, 0, 1))).toBe(true)
  })
  it('resolveOffsets sorts descending', () => {
    expect(resolveOffsets(ianaZone('Asia/Kolkata'), wallMs({ year: 1942, month: 5, day: 14, hour: 23, minute: 30, second: 0 }))).toEqual([390, 330])
  })
  it('India historical warning before 1956 for the listed zones', () => {
    const r = resolveTime(input('Asia/Kolkata', 1950, 6, 1, 10, 0, 0, { lon: 72.8777 }), S)
    expect(r.warnings.some((w) => w.code === 'TIME_INDIA_HISTORICAL')).toBe(true)
    expect(r.historicalAlternatives.map((a) => a.label)).toEqual(['Calcutta', 'Bombay', 'Madras', 'IST', 'WarTime', 'LMT'])
    expect(r.historicalAlternatives[0]?.offsetMinutes).toBeCloseTo(353 + 20 / 60, 12)
    expect(r.historicalAlternatives[1]?.offsetMinutes).toBe(291)
    expect(r.historicalAlternatives[2]?.offsetMinutes).toBeCloseTo(321 + 10 / 60, 12)
    expect(r.historicalAlternatives[5]?.offsetMinutes).toBeCloseTo(72.8777 * 4, 12)
    for (const z of ['Asia/Karachi', 'Asia/Dhaka', 'Asia/Colombo']) {
      expect(resolveTime(input(z, 1950, 6, 1, 10, 0), S).historicalAlternatives.length).toBe(6)
    }
    expect(resolveTime(input('Asia/Kolkata', 1956, 1, 1, 10, 0), S).historicalAlternatives).toEqual([])
    const off = mergeCalcSettings({ core: { time: { indiaHistoricalWarning: false } } })
    expect(resolveTime(input('Asia/Kolkata', 1950, 6, 1, 10, 0), off).historicalAlternatives).toEqual([])
  })
  it('fixed offset mode (e.g. Calcutta time +5:53:20)', () => {
    const r = resolveTime(input('Asia/Kolkata', 1950, 6, 1, 10, 0, 0, { timeMode: 'fixedOffset', fixedOffsetMinutes: 353 + 20 / 60 }), S)
    expect(r.offsetSource).toBe('fixedOffset')
    expect(r.utcIso).toBe('1950-06-01T04:06:40.000Z')
    expect(() => resolveTime(input('Asia/Kolkata', 1950, 6, 1, 10, 0, 0, { timeMode: 'fixedOffset' }), S)).toThrow(TimeError)
  })
})

describe('input validation and date range (astro-core §1.3, §4.1)', () => {
  it('accepted civil range 1800-02-01 .. 2399-11-30', () => {
    expect(resolveTime(input('UTC', 1800, 2, 1, 12, 0), S).status).toBe('ok')
    expect(resolveTime(input('UTC', 2399, 11, 30, 12, 0), S).status).toBe('ok')
    expect(() => resolveTime(input('UTC', 1800, 1, 31, 12, 0), S)).toThrow(/outside the supported range/)
    expect(() => resolveTime(input('UTC', 2399, 12, 1, 0, 0), S)).toThrow(/outside the supported range/)
  })
  it('rejects malformed fields and unknown zones', () => {
    expect(() => resolveTime(input('UTC', 2001, 2, 29, 0, 0), S)).toThrow(TimeError)
    expect(() => resolveTime(input('UTC', 2000, 1, 1, 24, 0), S)).toThrow(TimeError)
    expect(() => resolveTime(input('UTC', 2000, 1, 1, 0, 0, 1.5), S)).toThrow(TimeError)
    expect(() => resolveTime(input('Mars/Olympus', 2000, 1, 1, 0, 0), S)).toThrow(/Unknown IANA time zone/)
    expect(resolveTime(input('Asia/Calcutta', 2000, 1, 1, 0, 0), S).offsetMinutes).toBe(330)
  })
})

describe('astro-core §4.6 utc_to_jd vectors', () => {
  // UTC input, jdTt, jdUt1, UT1 − julday (s), ΔT (s)
  const rows: [number[], number, number, number, number][] = [
    [[1950, 1, 1, 0, 0, 0], 2433282.500334865, 2433282.5, 0.0, 28.932],
    [[1971, 12, 31, 23, 59, 59], 2441317.500477199, 2441317.499988426, 0.0, 42.23],
    [[1972, 1, 1, 0, 0, 0], 2441317.5004882407, 2441317.4999994677, -0.046, 42.23],
    [[2000, 1, 1, 0, 0, 0], 2451544.5007428704, 2451544.5000041146, 0.355, 63.829],
    [[2016, 12, 31, 23, 59, 60], 2457754.500789167, 2457754.4999952596, -0.41, 68.594],
    [[2017, 1, 1, 0, 0, 0], 2457754.500800741, 2457754.5000068336, 0.59, 68.594],
    [[2025, 1, 1, 0, 0, 0], 2460676.500800741, 2460676.5000005383, 0.047, 69.138],
  ]
  it.each(rows)('%j', (u, jdTt, jdUt, ut1MinusJulday, dT) => {
    const [y, mo, d, h, mi, s] = u as [number, number, number, number, number, number]
    const r = sweUtcToJd(y, mo, d, h, mi, s)
    expect(Math.abs(r.jdTt - jdTt)).toBeLessThan(2e-9)
    expect(Math.abs(r.jdUt - jdUt)).toBeLessThan(2e-9)
    expect((r.jdTt - r.jdUt) * 86400).toBeCloseTo(dT, 2)
    expect((r.jdUt - sweJulday(y, mo, d, h + mi / 60 + s / 3600)) * 86400).toBeCloseTo(ut1MinusJulday, 2)
  })
  it('utcMsToJd (utcToJd) equals swe_utc_to_jd; julday mode = legacy', () => {
    const a = utcMsToJd(Date.UTC(2000, 0, 1), 'utcToJd')
    expect(a.jdUt).toBe(2451544.5000041146)
    const b = utcMsToJd(Date.UTC(2000, 0, 1), 'julday')
    expect(b.jdUt).toBe(2451544.5)
    expect((b.jdTt - b.jdUt) * 86400).toBeCloseTo(63.8285, 3)
  })
  it('resolveTime stores ΔT, tzdata version and conversion', () => {
    const r = resolveTime(input('UTC', 2025, 1, 1, 0, 0), S)
    expect(r.jdUt).toBe(2460676.5000005383)
    expect(r.deltaTSeconds).toBeCloseTo(69.138, 3)
    expect(r.tzdataVersion).toBe(process.versions.tz)
    expect(r.jdConversion).toBe('utcToJd')
  })
})

describe('astro-core §4.6 ΔT model table (sweph 2.10.04)', () => {
  const rows: [number, number][] = [
    [1850, 9.456],
    [1900, -1.944],
    [1950, 28.932],
    [2000, 63.828],
    [2020, 69.361],
    [2025, 69.137],
    [2050, 75.381],
    [2100, 93.477],
  ]
  it.each(rows)('%i', (y, dt) => {
    expect(Math.abs(sweDeltaTSeconds(sweJulday(y, 1, 1, 0)) - dt)).toBeLessThan(6e-4)
  })
})
