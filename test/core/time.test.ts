import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { BirthplaceClockSegment, CalcSettings, ChartInput, ChartWarning, OffsetSource, PlanetId, SignIndex, TimeMode, TimeResolution } from '@shared/types'
import { clockSegmentAt, OFFSET_SOURCES, PLANET_IDS } from '@shared/types'
import { chartWallZone, instantMs, keptClockSegments, zoneOffsetMs } from '@shared/format'
import { computeChart, resolveChartTime } from '@engine/chart'
import { ashtottari, MAX_PRE_BIRTH_PERIOD_DAYS, seDashaEphemeris, vimshottari } from '@engine/dasha'
import { initEphemeris, sweDeltaTSeconds, sweJulday, sweUtcToJd } from '@engine/ephemeris'
import { dateLineShift } from '@engine/math'
import { dayPanchanga } from '@engine/panchanga'
import { mergeCalcSettings, DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { civilNoonOffset, effectiveOffsetFn, ianaZone, isLmtEra, requireResolved, resolveOffsets, resolveTime, TimeError, utcMsToJd, wallMs } from '@engine/time'
import {
  birthplaceMeanTime,
  clockReadingsAt,
  clockSourceAt,
  legalFromAt,
  legalTerritoryAt,
  lmtLineEnd,
  lmtLineOffset,
  rowFromAt,
  segmentAt,
  territoryAt,
  territoryLegalOffset,
  territoryReadingsAt,
  zoneReadingFn,
} from '@engine/time/lmt'
import { resolveDerivedClockTime } from '@engine/time/resolve'
import {
  ALIASES,
  aliasTarget,
  BACKZONE,
  BACKZONE_LEGAL,
  BACKZONE_STANDARD,
  backzoneLegalAtWall,
  backzoneOf,
  backzoneStandardOf,
  backzoneStandardOffset,
  LEGACY_IDS,
  LEGAL,
  NO_LOCAL_TIME,
  rowStartTerritory,
  runtimeZoneOf,
  SEGMENTS,
  segmentsOf,
  TERRITORIES,
} from '@engine/time/zoneTables'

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
  it('America/New_York 2021-11-07 01:30 → AMBIGUOUS 05:30Z (−04:00), 06:30Z (−05:00)', () => {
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
  it('Asia/Kolkata 1942-05-14 23:30 → AMBIGUOUS 17:00Z (+06:30), 18:00Z (+05:30)', () => {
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
  it('Asia/Kolkata 1945-10-14 23:30 → AMBIGUOUS 17:00Z (+06:30), 18:00Z (+05:30)', () => {
    const r = resolveTime(input('Asia/Kolkata', 1945, 10, 14, 23, 30), S)
    expect(r.status).toBe('ambiguous')
    expect(r.candidates.map((c) => c.utcIso)).toEqual(['1945-10-14T17:00:00.000Z', '1945-10-14T18:00:00.000Z'])
  })
  it('Asia/Kolkata 1900-01-01 12:00 → single MMT +05:21:10 (321.1667 min), 06:38:50Z, not LMT era', () => {
    const r = resolveTime(input('Asia/Kolkata', 1900, 1, 1, 12, 0, 0, { lon: 88.3639 }), S)
    expect(r.status).toBe('ok')
    expect(r.offsetMinutes).toBeCloseTo(321 + 10 / 60, 9)
    expect(r.utcIso).toBe('1900-01-01T06:38:50.000Z')
    expect(r.lmtEra).toBe(false)
    expect(r.offsetSource).toBe('iana')
  })
  it('Asia/Kolkata 1850-01-01 12:00 → LMT era +05:53:28; 06:06:32Z with zoneLmt', () => {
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
  it('Europe/London 1996-10-27 01:30 → AMBIGUOUS 00:30Z (+01:00), 01:30Z (0:00)', () => {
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
    expect(isLmtEra(k, Date.UTC(1850, 0, 1), null)).toBe(true)
    expect(isLmtEra(k, Date.UTC(1880, 0, 1), null)).toBe(false)
    expect(isLmtEra(k, Date.UTC(1950, 0, 1), null)).toBe(false)
    expect(isLmtEra(ianaZone('Asia/Kathmandu'), Date.UTC(1900, 0, 1), null)).toBe(true)
  })
  it('resolveOffsets sorts descending', () => {
    expect(resolveOffsets(ianaZone('Asia/Kolkata'), wallMs({ year: 1942, month: 5, day: 14, hour: 23, minute: 30, second: 0 }))).toEqual([390, 330])
  })
  it('India historical warning before 1956 for the listed zones', () => {
    const r = resolveTime(input('Asia/Kolkata', 1943, 6, 1, 10, 0, 0, { lat: 22.56263, lon: 88.36304 }), S)
    expect(r.warnings.some((w) => w.code === 'TIME_INDIA_HISTORICAL')).toBe(true)
    expect(r.historicalAlternatives.map((a) => a.label)).toEqual(['Calcutta', 'IST', 'WarTime', 'LMT'])
    expect(r.historicalAlternatives[0]?.offsetMinutes).toBeCloseTo(353 + 20 / 60, 12)
    expect(r.historicalAlternatives[1]?.offsetMinutes).toBe(330)
    expect(r.historicalAlternatives[2]?.offsetMinutes).toBe(390)
    expect(r.historicalAlternatives[3]?.offsetMinutes).toBeCloseTo(88.36304 * 4, 12)
    expect(resolveTime(input('Asia/Kolkata', 1950, 6, 1, 10, 0, 0, { lat: 19.07283, lon: 72.88261 }), S).historicalAlternatives.find((a) => a.label === 'Bombay')?.offsetMinutes).toBe(291)
    for (const z of ['Asia/Karachi', 'Asia/Dhaka', 'Asia/Colombo']) {
      expect(resolveTime(input(z, 1950, 6, 1, 10, 0), S).historicalAlternatives.map((a) => a.label)).toEqual(['IST', 'LMT'])
    }
    expect(resolveTime(input('Asia/Kolkata', 1956, 1, 1, 10, 0), S).historicalAlternatives).toEqual([])
    const off = mergeCalcSettings({ core: { time: { indiaHistoricalWarning: false } } })
    expect(resolveTime(input('Asia/Kolkata', 1950, 6, 1, 10, 0), off).historicalAlternatives).toEqual([])
  })
  // astro-core §4.5 "Vectors" (Port-C rulings C87 and C123): each clock at its period's ends and its city's radius.
  // Places are the gazetteer's GeoNames rows (resources/geo/places.json) or the spec's points due north of a city's
  // point. Under C123 Madras time is offered only for readings from 1870 to 1905, so the rows dated after 1905 drop it
  it.each([
    ['C87-01', 'Asia/Kolkata', [1950, 3, 10, 10, 0], [19.07283, 72.88261], ['Bombay', 'IST', 'LMT']],
    ['C87-02', 'Asia/Kolkata', [1948, 12, 31, 23, 59], [22.56263, 88.36304], ['Calcutta', 'IST', 'LMT']],
    ['C87-03', 'Asia/Kolkata', [1949, 1, 1, 0, 0], [22.56263, 88.36304], ['IST', 'LMT']],
    ['C87-04', 'Asia/Kolkata', [1883, 12, 31, 23, 59], [22.56263, 88.36304], ['Madras', 'IST', 'LMT']],
    ['C87-05', 'Asia/Kolkata', [1884, 1, 1, 0, 0], [22.56263, 88.36304], ['Calcutta', 'Madras', 'IST', 'LMT']],
    ['C87-06', 'Asia/Kolkata', [1955, 12, 31, 23, 59], [19.07283, 72.88261], ['Bombay', 'IST', 'LMT']],
    ['C87-07', 'Asia/Kolkata', [1956, 1, 1, 0, 0], [19.07283, 72.88261], []],
    ['C87-08', 'Asia/Kolkata', [1941, 9, 30, 23, 59], [28.65195, 77.23149], ['IST', 'LMT']],
    ['C87-09', 'Asia/Kolkata', [1941, 10, 1, 0, 0], [28.65195, 77.23149], ['IST', 'WarTime', 'LMT']],
    ['C87-10', 'Asia/Kolkata', [1942, 5, 14, 23, 59], [28.65195, 77.23149], ['IST', 'WarTime', 'LMT']],
    ['C87-11', 'Asia/Kolkata', [1942, 5, 15, 0, 0], [28.65195, 77.23149], ['IST', 'LMT']],
    ['C87-12', 'Asia/Kolkata', [1942, 8, 31, 23, 59], [28.65195, 77.23149], ['IST', 'LMT']],
    ['C87-13', 'Asia/Kolkata', [1942, 9, 1, 0, 0], [28.65195, 77.23149], ['IST', 'WarTime', 'LMT']],
    ['C87-14', 'Asia/Kolkata', [1945, 10, 14, 23, 59], [28.65195, 77.23149], ['IST', 'WarTime', 'LMT']],
    ['C87-15', 'Asia/Kolkata', [1945, 10, 15, 0, 0], [28.65195, 77.23149], ['IST', 'LMT']],
    ['C87-16', 'Asia/Kolkata', [1900, 6, 1, 12, 0], [22.74431, 88.78655], ['Calcutta', 'Madras', 'IST', 'LMT']],
    ['C87-17', 'Asia/Kolkata', [1900, 6, 1, 12, 0], [22.88605, 88.01363], ['Madras', 'IST', 'LMT']],
    ['C87-18', 'Asia/Kolkata', [1900, 6, 1, 12, 0], [18.9107, 73.32354], ['Bombay', 'Madras', 'IST', 'LMT']],
    ['C87-19', 'Asia/Kolkata', [1900, 6, 1, 12, 0], [19.40844, 73.26285], ['Madras', 'IST', 'LMT']],
    ['C87-20', 'Asia/Kolkata', [1900, 6, 1, 12, 0], [23.011391, 88.36304], ['Calcutta', 'Madras', 'IST', 'LMT']],
    ['C87-21', 'Asia/Kolkata', [1900, 6, 1, 12, 0], [23.01319, 88.36304], ['Madras', 'IST', 'LMT']],
    ['C87-22', 'Asia/Kolkata', [1900, 6, 1, 12, 0], [19.521591, 72.88261], ['Bombay', 'Madras', 'IST', 'LMT']],
    ['C87-23', 'Asia/Kolkata', [1900, 6, 1, 12, 0], [19.52339, 72.88261], ['Madras', 'IST', 'LMT']],
    ['C87-24', 'Asia/Karachi', [1943, 6, 1, 12, 0], [24.8608, 67.0104], ['IST', 'WarTime', 'LMT']],
    ['C87-25', 'Asia/Dhaka', [1946, 6, 1, 12, 0], [23.7104, 90.40744], ['IST', 'LMT']],
    ['C87-26', 'Asia/Kolkata', [1943, 6, 1, 12, 0], [22.56263, 88.36304], ['Calcutta', 'IST', 'WarTime', 'LMT']],
  ] as const)('%s: %s %j at %j offers %j (astro-core §4.5, C87)', (_id, tz, [y, mo, d, h, mi], [lat, lon], labels) => {
    const r = resolveTime(input(tz, y, mo, d, h, mi, 0, { lat, lon }), S)
    expect(r.historicalAlternatives.map((a) => a.label)).toEqual(labels)
    expect(r.warnings.some((w) => w.code === 'TIME_INDIA_HISTORICAL')).toBe(labels.length > 0)
    expect(r.historicalAlternatives.at(-1)?.offsetMinutes).toBe(labels.length > 0 ? lon * 4 : undefined)
  })
  // astro-core §4.5 "Madras time's period" (Port-C ruling C123): readings in [1870-01-01 00:00, 1906-01-01 00:00), at
  // any place, in all four zones. 1869-12-31 23:59:59 occurs twice in Asia/Kolkata (HMT, then MMT) and 1906-01-01 00:00
  // does not exist (MMT to IST); both lie outside the period. Delhi is GeoNames 1273294, as in C87-08
  it.each([
    ['C123-01', 'Asia/Kolkata', [1869, 12, 31, 23, 59, 59], [28.65195, 77.23149], ['IST', 'LMT']],
    ['C123-02', 'Asia/Kolkata', [1870, 1, 1, 0, 0, 0], [28.65195, 77.23149], ['Madras', 'IST', 'LMT']],
    ['C123-03', 'Asia/Kolkata', [1905, 12, 31, 23, 59, 59], [28.65195, 77.23149], ['Madras', 'IST', 'LMT']],
    ['C123-04', 'Asia/Kolkata', [1906, 1, 1, 0, 0, 0], [28.65195, 77.23149], ['IST', 'LMT']],
    ['C123-05', 'Asia/Kolkata', [1900, 1, 1, 12, 0, 0], [13.08784, 80.27847], ['Madras', 'IST', 'LMT']],
    ['C123-06', 'Asia/Karachi', [1900, 6, 1, 12, 0, 0], [24.8608, 67.0104], ['Madras', 'IST', 'LMT']],
    ['C123-07', 'Asia/Dhaka', [1890, 6, 1, 12, 0, 0], [23.7104, 90.40744], ['Madras', 'IST', 'LMT']],
    ['C123-08', 'Asia/Colombo', [1890, 6, 1, 12, 0, 0], [6.93548, 79.84868], ['Madras', 'IST', 'LMT']],
  ] as const)('%s: %s %j at %j offers %j (astro-core §4.5, C123)', (_id, tz, [y, mo, d, h, mi, sec], [lat, lon], labels) => {
    const r = resolveTime(input(tz, y, mo, d, h, mi, sec, { lat, lon }), S)
    expect(r.historicalAlternatives.map((a) => a.label)).toEqual(labels)
    expect(r.warnings.some((w) => w.code === 'TIME_INDIA_HISTORICAL')).toBe(true)
    expect(r.historicalAlternatives.find((a) => a.label === 'Madras')?.offsetMinutes).toBe(labels[0] === 'Madras' ? 321 + 10 / 60 : undefined)
    expect(r.historicalAlternatives.at(-1)?.offsetMinutes).toBe(lon * 4)
  })
  // astro-core §4.5 "Madras time's period" (C123): a chart entered on another clock carries the same list, since the
  // test reads the zone, the reading and the place, not the time mode. Kolkata (GeoNames 1275004, as in C87-02)
  // 1900-06-01 12:00 on the zone's own clock (MMT +5:21:10), on Calcutta time (+5:53:20) and on LMT
  it('C123: Kolkata 1900 on the zone, Calcutta time or LMT offers the same clocks, Madras time among them (astro-core §4.5)', () => {
    const [lat, lon] = [22.56263, 88.36304]
    const modes = [
      [{ timeMode: 'zone' }, 'iana', 321 + 10 / 60],
      [{ timeMode: 'fixedOffset', fixedOffsetMinutes: 353 + 20 / 60 }, 'fixedOffset', 353 + 20 / 60],
      [{ timeMode: 'lmt' }, 'lmt', lon * 4],
    ] as const
    for (const [mode, source, offset] of modes) {
      const r = resolveTime(input('Asia/Kolkata', 1900, 6, 1, 12, 0, 0, { lat, lon, ...mode }), S)
      expect([r.offsetSource, r.offsetMinutes], mode.timeMode).toEqual([source, offset])
      expect(r.historicalAlternatives.map((a) => [a.label, a.offsetMinutes]), mode.timeMode).toEqual([
        ['Calcutta', 353 + 20 / 60],
        ['Madras', 321 + 10 / 60],
        ['IST', 330],
        ['LMT', lon * 4],
      ])
    }
  })
  it('fixed offset mode (e.g. Calcutta time +05:53:20)', () => {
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

// ---------------------------------------------------------------------------------------------------
// Plan E4b: astro-core §4.4 LM-1 … LM-8 and §4.7 ZR-1 … ZR-5 (unit level; the external vectors are in
// test/core/time-external-e4b.test.ts). Expected instants are zdump -v of tzdata 2026f (TZ-MAIN), never this code.
// ---------------------------------------------------------------------------------------------------

describe('astro-core §4.4 LM-2: the frozen tables agree with the runtime zone data', () => {
  it('table sizes: 114 SEGMENTS rows, 39 ALIASES, 25 legacy ids, 14 -00 zones, 135 backzone names, 2 LEGAL entries, 2 territories', () => {
    expect(SEGMENTS.length).toBe(114)
    expect(SEGMENTS.map((r) => r.id)).toEqual(Array.from({ length: 114 }, (_, n) => n + 1))
    expect(ALIASES.length).toBe(39)
    expect(LEGACY_IDS.length).toBe(25)
    expect(NO_LOCAL_TIME.length).toBe(14)
    expect(TERRITORIES.map((t) => [t.id, t.zone, t.excludes, t.preLegalLmt])).toEqual([
      ['ALSACE-MOSELLE', 'Europe/Paris', 'FR-1891', null],
      ['IRELAND', 'Europe/London', null, { abbr: 'GMT', offsetSec: 0 }],
    ])
    expect(BACKZONE_LEGAL.map((b) => [b.zone, b.abbr, b.offsetSec])).toEqual([['Europe/Stockholm', 'SET', 3614]])
    expect(BACKZONE.length).toBe(135)
    expect(new Set(BACKZONE.map((b) => b.name.toLowerCase())).size).toBe(135)
    expect(LEGAL.map((l) => [l.id, l.rows])).toEqual([
      ['FR-1891', [86, 1]],
      ['IE-1880', [79]],
    ])
  })
  it('every row: the runtime offset at from, at the midpoint and at until − 1 s is the row offset (LM-2 consistency)', () => {
    const bad: string[] = []
    for (const r of SEGMENTS) {
      const z = ianaZone(r.zone)
      for (const t of [r.fromMs, Math.floor((r.fromMs + r.untilMs) / 2), r.untilMs - 1000]) {
        if (Math.round(z.offset(t) * 60) !== r.offsetSec) bad.push(`#${r.id} ${r.zone} ${new Date(t).toISOString()}`)
      }
      // "= LMT-line offset" is the row offset against the zone's first line
      if ((Math.round(lmtLineOffset(z) * 60) === r.offsetSec) !== r.eqLmtLine) bad.push(`#${r.id} eqLmtLine`)
    }
    expect(bad).toEqual([])
  })
  it('row bounds of named lines (zdump -v, TZ-MAIN 2026f)', () => {
    const row = (id: number): (typeof SEGMENTS)[number] => SEGMENTS[id - 1] as (typeof SEGMENTS)[number]
    // Europe/Paris: "Sun Mar 15 23:50:39 1891 UT = Mon Mar 16 00:00:00 1891 PMT"; "Fri Mar 10 23:50:39 1911 UT = … WET"
    expect([row(86).zone, row(86).abbr, row(86).offsetSec]).toEqual(['Europe/Paris', 'PMT', 561])
    expect([new Date(row(86).fromMs).toISOString(), new Date(row(86).untilMs).toISOString()]).toEqual(['1891-03-15T23:50:39.000Z', '1911-03-10T23:50:39.000Z'])
    // Europe/Dublin: "Mon Aug 2 00:25:21 1880 UT = … DMT gmtoff=-1521"; "Sun May 21 02:25:21 1916 UT = … IST"
    expect([row(79).zone, row(79).abbr, row(79).offsetSec]).toEqual(['Europe/Dublin', 'DMT', -1521])
    expect([new Date(row(79).fromMs).toISOString(), new Date(row(79).untilMs).toISOString()]).toEqual(['1880-08-02T00:25:21.000Z', '1916-05-21T02:25:21.000Z'])
    // Asia/Manila second LMT line: "Tue Dec 31 15:56:08 1844 UT = Wed Jan 1 00:00:00 1845 LMT gmtoff=29032"
    expect([row(64).zone, row(64).abbr, row(64).offsetSec, new Date(row(64).fromMs).toISOString()]).toEqual(['Asia/Manila', 'LMT', 29032, '1844-12-31T15:56:08.000Z'])
    // rows #5 and #83: FORMAT LMT with the comment "# Lisbon MT" (LM-2)
    expect([row(5).abbr, row(83).abbr]).toEqual(['Lisbon MT', 'Lisbon MT'])
    // LM-2 (b), rows #110–#114 (zdump -v; a rule-name line ends at the zone's first isdst=1 line)
    const b = (id: number): [string, string, number, string, string] => {
      const r = row(id)
      return [r.zone, r.abbr, r.offsetSec, new Date(r.fromMs).toISOString(), new Date(r.untilMs).toISOString()]
    }
    // "Wed Jan  1 04:19:18 1890 UT = Wed Jan  1 00:00:00 1890 BMT"; "Fri Apr  6 04:19:18 1917 UT = … BST isdst=1"
    expect(b(110)).toEqual(['Atlantic/Bermuda', 'BMT', -15558, '1890-01-01T04:19:18.000Z', '1917-04-06T04:19:18.000Z'])
    // "Tue Jan  1 03:30:52 1884 UT = … NST"; "Sun Apr  8 05:30:52 1917 UT = … NDT isdst=1"
    expect(b(111)).toEqual(['America/St_Johns', 'NST', -12652, '1884-01-01T03:30:52.000Z', '1917-04-08T05:30:52.000Z'])
    // Goose Bay: LMT −4:01:40 until 1884; NST until the first NDT (1918-04-14); NST again 1919 to 1935-03-30
    expect(b(112)).toEqual(['America/Goose_Bay', 'NST', -12652, '1884-01-01T04:01:40.000Z', '1918-04-14T05:30:52.000Z'])
    expect(b(113)).toEqual(['America/Goose_Bay', 'NST', -12652, '1919-01-01T03:30:52.000Z', '1935-03-30T03:30:52.000Z'])
    // Moscow: "Sun Jul  2 21:29:43 1916 UT = … MMT gmtoff=9079" until the first MST (isdst=1) of 1917-07-01
    expect(b(114)).toEqual(['Europe/Moscow', 'MMT', 9079, '1916-07-02T21:29:43.000Z', '1917-07-01T20:28:41.000Z'])
  })
  it('every alias is a valid zone whose history is its target zone\'s', () => {
    for (const [alias, target] of ALIASES) {
      expect(segmentsOf(target).length + TERRITORIES.filter((t) => t.zone === target).length, target).toBeGreaterThan(0)
      const a = ianaZone(alias)
      const t = ianaZone(target)
      for (let y = 1850; y <= 1960; y += 2) expect(a.offset(Date.UTC(y, 5, 1)), `${alias} ${y}`).toBe(t.offset(Date.UTC(y, 5, 1)))
    }
  })
  it('ZR-T1: every backzone name is a valid runtime zone with its main-data zone\'s offsets (monthly 1800–2030)', () => {
    const bad: string[] = []
    for (const b of BACKZONE) {
      const z = ianaZone(b.name)
      const m = ianaZone(b.mainDataZone)
      for (let y = 1800; y <= 2030 && bad.length < 10; y++) {
        for (let mo = 0; mo < 12; mo++) {
          const t = Date.UTC(y, mo, 1)
          if (z.offset(t) !== m.offset(t)) {
            bad.push(`${b.name} ${y}-${mo + 1}`)
            break
          }
        }
      }
    }
    expect(bad).toEqual([])
    // Asia/Hanoi is in the backzone file but not in the main data: the runtime rejects it, so ZR-T1 leaves it out.
    expect(() => ianaZone('Asia/Hanoi')).toThrow(TimeError)
    expect(backzoneOf('Asia/Hanoi')).toBeNull()
  })
  it('lookups are ASCII case-insensitive (LM-1)', () => {
    expect(backzoneOf('europe/AMSTERDAM')?.mainDataZone).toBe('Europe/Brussels')
    expect(aliasTarget('asia/calcutta')).toBe('Asia/Kolkata')
    expect(segmentsOf('EUROPE/PARIS').map((r) => r.id)).toEqual([86])
    expect([aliasTarget('ist'), aliasTarget('ECT'), runtimeZoneOf('Europe/Belfast'), runtimeZoneOf('gb')]).toEqual([
      'Asia/Kolkata',
      'Europe/Paris',
      'Europe/London',
      'Europe/London',
    ])
  })
  it('LM-1 legacy ids: each is a valid runtime id with its target\'s offset at every hasLmtLine sample (1600–2400)', () => {
    const bad: string[] = []
    for (const [id, target] of LEGACY_IDS) {
      expect(aliasTarget(target) === target && backzoneOf(target) === null, target).toBe(true) // a main-data zone
      const a = ianaZone(id)
      const t = ianaZone(target)
      for (let y = 1600; y <= 2400 && bad.length < 10; y++) {
        for (const t0 of [Date.UTC(y, 0, 1), Date.UTC(y, 6, 1)]) if (a.offset(t0) !== t.offset(t0)) bad.push(`${id} ${new Date(t0).toISOString()}`)
      }
    }
    expect(bad).toEqual([])
  })
  it('NO_LOCAL_TIME: each zone\'s first line has offset 0 up to its end (zdump -v: FORMAT -00)', () => {
    for (const [zone, until] of NO_LOCAL_TIME) {
      const z = ianaZone(zone)
      expect(lmtLineOffset(z), zone).toBe(0)
      expect(z.offset(Date.parse(until) - 1000), zone).toBe(0)
      // the -00 line ends at the zone's first offset change, except Troll (+00 from 2005-02-12, CEST from 03-27)
      if (zone !== 'Antarctica/Troll') expect(new Date(lmtLineEnd(z) as number).toISOString(), zone).toBe(new Date(Date.parse(until)).toISOString())
    }
  })
})

describe('astro-core §4.4 LM-3: lmtLineEnd is the first offset change (zdump -v, TZ-MAIN 2026f)', () => {
  const rows: [string, string][] = [
    ['Europe/Paris', '1911-03-10T23:50:39.000Z'], // PMT has the LMT offset; WET from 1911
    ['Europe/Dublin', '1916-05-21T02:25:21.000Z'],
    ['Europe/Moscow', '1916-07-02T21:29:43.000Z'],
    ['Europe/Berlin', '1893-03-31T23:06:32.000Z'],
    ['Asia/Kolkata', '1854-06-27T18:06:32.000Z'],
    ['Asia/Manila', '1844-12-31T15:56:08.000Z'],
    ['America/Anchorage', '1867-10-19T00:31:13.000Z'],
    ['America/St_Johns', '1917-04-08T05:30:52.000Z'],
    ['Atlantic/Bermuda', '1917-04-06T04:19:18.000Z'],
    ['Antarctica/Troll', '2005-03-27T01:00:00.000Z'],
    ['Antarctica/Davis', '1957-01-13T00:00:00.000Z'],
  ]
  it.each(rows)('%s → %s', (tz, iso) => {
    const end = lmtLineEnd(ianaZone(tz))
    expect(end === null ? null : new Date(end).toISOString()).toBe(iso)
  })
  it('fixed-offset zones have none', () => {
    for (const tz of ['UTC', 'Etc/GMT+5', 'Etc/GMT-14']) expect(lmtLineEnd(ianaZone(tz))).toBeNull()
  })
})

describe('astro-core §4.4 LM-3 segmentAt and LM-5 isLmtEra', () => {
  const at = (tz: string, y: number, m = 6, d = 1): ReturnType<typeof segmentAt> => {
    const z = ianaZone(tz)
    const u = Date.UTC(y, m - 1, d, 12)
    return segmentAt(z, u, z.offset(u), null)
  }
  const kind = (tz: string, y: number, m = 6, d = 1): [string, string | null, number | null] => {
    const s = at(tz, y, m, d)
    return [s.kind, s.abbr, s.row?.id ?? null]
  }
  it('city mean-time rows (step 3)', () => {
    expect(kind('Europe/Paris', 1900)).toEqual(['meanTime', 'PMT', 86])
    expect(kind('Europe/Moscow', 1900)).toEqual(['meanTime', 'MMT', 85])
    expect(kind('Asia/Kolkata', 1900)).toEqual(['meanTime', 'MMT', 62])
    expect(kind('Europe/Lisbon', 1900)).toEqual(['meanTime', 'Lisbon MT', 83])
    expect(kind('Africa/Sao_Tome', 1900)).toEqual(['meanTime', 'Lisbon MT', 5])
  })
  it('aliases (step 2) and letter case (LM-1) classify like their targets', () => {
    expect(kind('Asia/Calcutta', 1900)).toEqual(['meanTime', 'MMT', 62])
    expect(kind('W-SU', 1900)).toEqual(['meanTime', 'MMT', 85])
    expect(kind('Eire', 1900)).toEqual(['meanTime', 'DMT', 79])
    expect(kind('europe/paris', 1900)).toEqual(['meanTime', 'PMT', 86])
  })
  it('second LMT lines are LMT with their row (step 3)', () => {
    expect(kind('America/Anchorage', 1890)).toEqual(['lmt', 'LMT', 8])
    expect(kind('Asia/Manila', 1880)).toEqual(['lmt', 'LMT', 64])
  })
  it('named mean times not spelled xMT, and rule-name lines before the first summer time (LM-2 (b), step 3)', () => {
    expect(kind('America/St_Johns', 1910, 1, 15)).toEqual(['meanTime', 'NST', 111])
    expect(kind('CNT', 1910, 1, 15)).toEqual(['meanTime', 'NST', 111])
    expect(kind('Canada/Newfoundland', 1910, 1, 15)).toEqual(['meanTime', 'NST', 111])
    expect(kind('America/St_Johns', 1917, 1, 15)).toEqual(['meanTime', 'NST', 111])
    expect(kind('America/St_Johns', 1920, 1, 15)).toEqual(['other', null, null]) // NST under the St_Johns rules: after the first NDT
    expect(kind('America/Goose_Bay', 1900)).toEqual(['meanTime', 'NST', 112])
    expect(kind('America/Goose_Bay', 1918, 12, 1)).toEqual(['other', null, null]) // NST after the 1918 NDT, same line
    expect(kind('America/Goose_Bay', 1925)).toEqual(['meanTime', 'NST', 113])
    expect(kind('Atlantic/Bermuda', 1900)).toEqual(['meanTime', 'BMT', 110])
    expect(kind('Europe/Moscow', 1917, 1, 15)).toEqual(['meanTime', 'MMT', 114])
    expect(kind('Europe/Moscow', 1917, 8, 1)).toEqual(['other', null, null]) // MST, summer time
  })
  it('-00 first lines (step 1 and step 4): "-00", never "LMT"; ended at the -00 line\'s end', () => {
    expect(kind('America/Iqaluit', 1930)).toEqual(['lmt', '-00', null])
    expect(kind('America/Pangnirtung', 1930)).toEqual(['lmt', '-00', null]) // backzone name, main zone Iqaluit
    expect(kind('Pacific/Enderbury', 1930)).toEqual(['lmt', '-00', null]) // backzone name, main zone Kanton
    expect(kind('Antarctica/Troll', 2005, 1, 15)).toEqual(['lmt', '-00', null])
    expect(kind('Antarctica/Troll', 2005, 3, 1)).toEqual(['other', null, null]) // +00 from 2005-02-12; lmtLineEnd is 03-27
    expect(kind('America/Iqaluit', 1950)).toEqual(['other', null, null])
  })
  it('the first LMT line ends at lmtLineEnd (step 4)', () => {
    expect(kind('Europe/Paris', 1890)).toEqual(['lmt', 'LMT', null])
    expect(kind('Asia/Manila', 1840)).toEqual(['lmt', 'LMT', null])
    expect(kind('America/St_Johns', 1880, 1, 15)).toEqual(['lmt', 'LMT', null])
    expect(kind('America/St_Johns', 1925, 1, 15)).toEqual(['other', null, null])
    expect(kind('Atlantic/Bermuda', 1925, 1, 15)).toEqual(['other', null, null])
    expect(kind('Antarctica/Troll', 2020, 1, 15)).toEqual(['other', null, null])
    expect(kind('Antarctica/Davis', 1966, 1, 15)).toEqual(['other', null, null]) // `-00` again from 1964-10-31
    expect(kind('Europe/Paris', 1950)).toEqual(['other', null, null])
  })
  it('backzone names (step 1): their main zone\'s LMT rows and Review log 8\'s offset test; never its city mean times', () => {
    expect(kind('Pacific/Saipan', 1880)).toEqual(['lmt', 'LMT', 104])
    expect(kind('Africa/Kinshasa', 1910)).toEqual(['lmt', 'LMT', 2])
    expect(kind('Europe/Monaco', 1900)).toEqual(['lmt', 'LMT', null]) // Paris PMT has Paris's LMT offset
    expect(kind('Europe/Stockholm', 1890)).toEqual(['lmt', 'LMT', null]) // Berlin's LMT era
    expect(kind('Indian/Cocos', 1900)).toEqual(['lmt', 'LMT', null]) // Rangoon RMT has Rangoon's LMT offset
    expect(kind('EST', 1900)).toEqual(['other', null, null]) // Panama CMT: another offset than Panama's LMT
    expect(kind('Europe/Amsterdam', 1937, 1, 15)).toEqual(['other', null, null])
  })
  it('isLmtEra: LMT lines and unlisted same-offset city mean times; not LEGAL rows, not other-offset city times', () => {
    const era = (tz: string, y: number, m = 6): boolean => isLmtEra(ianaZone(tz), Date.UTC(y, m - 1, 1, 12), null)
    expect(era('Asia/Kolkata', 1850)).toBe(true)
    expect(era('Asia/Kolkata', 1880)).toBe(false) // MMT, another offset
    expect(era('Europe/Moscow', 1900)).toBe(true) // MMT, same offset, unlisted
    expect(era('Europe/Paris', 1890)).toBe(true)
    expect(era('Europe/Paris', 1900)).toBe(false) // FR-1891
    expect(era('Europe/Dublin', 1900)).toBe(false) // IE-1880
    expect(era('Africa/Algiers', 1900)).toBe(false) // FR-1891 (row #1 is not the LMT-line offset anyway)
    expect(era('America/St_Johns', 1925, 1)).toBe(false)
    expect(era('UTC', 1850)).toBe(false)
  })
})

describe('astro-core §4.4 LM-10 territories', () => {
  // GeoNames cities15000 (resources/geo): fields 4 lat, 5 lon, 8 country, 10 admin1, 11 admin2 (French department)
  const places = readFileSync(resolve('resources/geo/cities15000.txt'), 'utf8')
    .split('\n')
    .filter((l) => l !== '')
    .map((l) => l.split('\t'))
  const T1900 = Date.UTC(1900, 5, 1)
  const strasbourg = { lat: 48.58392, lon: 7.74553 } // GeoNames 2973783
  const belfast = { lat: 54.59682, lon: -5.92541 } // GeoNames 2655984
  it('Alsace-Moselle: every French place is inside iff its department is 57, 67 or 68, and none lies in the 3 km band', () => {
    const bad: string[] = []
    let n = 0
    for (const f of places) {
      if (f[8] !== 'FR') continue
      n++
      const hit = territoryAt('Europe/Paris', T1900, { lat: Number(f[4]), lon: Number(f[5]) })
      const want = ['57', '67', '68'].includes(f[11] as string) ? 'inside' : null
      if ((hit?.position ?? null) !== want) bad.push(`${f[2]} (${f[11]}): ${hit?.position ?? 'none'}`)
    }
    expect(n).toBeGreaterThan(600)
    expect(bad).toEqual([])
  })
  it('Ireland: every place of Ireland and Northern Ireland (GB admin1 NIR) is inside under Europe/London, before and after the 1880 Act; Great Britain and Man are not', () => {
    const bad: string[] = []
    let n = 0
    let nir = 0
    for (const f of places) {
      if (!['GB', 'IE', 'IM'].includes(f[8] as string)) continue
      n++
      const northernIrish = f[8] === 'GB' && f[10] === 'NIR'
      if (northernIrish) {
        nir++
        if (f[17] !== 'Europe/London') bad.push(`${f[2]}: zone ${f[17]}`) // GN gives every Northern Irish place Europe/London
      }
      const want = f[8] === 'IE' || northernIrish ? 'inside' : null
      for (const t of [Date.UTC(1870, 5, 1), T1900]) {
        const hit = territoryAt('Europe/London', t, { lat: Number(f[4]), lon: Number(f[5]) })
        if ((hit?.position ?? null) !== want) bad.push(`${f[2]} (${f[8]} ${f[10]}) ${new Date(t).getUTCFullYear()}: ${hit?.position ?? 'none'}`)
      }
    }
    expect(n).toBeGreaterThan(800)
    expect(nir).toBeGreaterThan(15)
    expect(bad).toEqual([])
  })
  it('the territory follows the runtime zone (aliases, legacy ids, backzone names) and its period; the band is either side', () => {
    expect(territoryAt('ECT', T1900, strasbourg)?.territory.id).toBe('ALSACE-MOSELLE')
    expect(territoryAt('europe/paris', T1900, strasbourg)?.position).toBe('inside')
    expect(territoryAt('Europe/Berlin', T1900, strasbourg)).toBeNull()
    expect(territoryAt('Europe/Paris', Date.UTC(1871, 4, 9), strasbourg)).toBeNull()
    expect(territoryAt('Europe/Paris', Date.parse('1918-11-11T11:00:00Z'), strasbourg)).toBeNull()
    expect(territoryAt('Europe/Paris', T1900, { lat: 48.75, lon: 6.47 })?.position).toBe('border') // 1.8 km west of the line
    expect(territoryAt('Europe/Belfast', T1900, belfast)?.territory.id).toBe('IRELAND')
    expect(territoryAt('GB', T1900, belfast)?.position).toBe('inside')
    expect(territoryAt('Europe/Dublin', T1900, belfast)).toBeNull() // Dublin keeps DMT itself (IE-1880)
    expect(territoryAt('Europe/London', Date.parse('1916-10-01T02:25:21Z'), belfast)).toBeNull()
    // fix round 2: from Europe/London's LMT-line end (TZ-MAIN zdump: 1847-12-01 00:01:15 UT), not from the 1880 Act
    expect(territoryAt('Europe/London', Date.parse('1847-12-01T00:01:14.999Z'), belfast)).toBeNull()
    expect(territoryAt('Europe/London', Date.parse('1847-12-01T00:01:15Z'), belfast)?.position).toBe('inside')
  })
  it('the Ireland bounds: the period starts at lmtLineEnd(Europe/London), its legal time with Dublin\'s DMT row (#79)', () => {
    const ireland = TERRITORIES.find((t) => t.id === 'IRELAND')
    expect(ireland?.fromMs).toBe(lmtLineEnd(ianaZone('Europe/London')))
    expect(ireland?.fromMs).toBe(Date.parse('1847-12-01T00:01:15Z')) // zdump -v Europe/London (TZ-MAIN 2026f)
    // orchestrator ruling R8 (2026-12-08): IE-1880's date, begun at 00:00 of each birthplace's own mean time, as TZ-BZ
    // reads the Act for its cities (`Zone Europe/Dublin -0:25:21 - LMT 1880 Aug 2`, `Zone Europe/Belfast -0:23:40 - LMT
    // 1880 Aug 2`)
    if (ireland === undefined) throw new Error('no IRELAND territory')
    expect(ireland.legalFromMs).toBe(Date.parse('1880-08-02T00:00:00Z'))
    // at the meridian of Dublin's own mean time (DMT −0:25:21 = 4 × −6.3375°, Dunsink) the start is TZ-MAIN's: zdump -v
    // Europe/Dublin's first DMT line, 1880-08-02 00:25:21 UT, the bound of the DMT row (#79)
    expect(legalFromAt(ireland, -6.3375) - Date.parse('1880-08-02T00:25:21Z')).toBeCloseTo(0, 6)
    expect(SEGMENTS.find((r) => r.id === 79)?.fromMs).toBe(Date.parse('1880-08-02T00:25:21Z'))
    // the pre-legal line is GMT (offset 0) for the whole pre-legal period: London's first change after 1847 is 1916
    // (the latest start is at the ring's west edge, 11° W: 00:44Z)
    const london = ianaZone('Europe/London')
    expect([Date.parse('1847-12-01T00:01:15Z'), Date.UTC(1860, 0, 1), Date.parse('1880-08-02T00:44:00Z')].map((t) => london.offset(t))).toEqual([0, 0, 0])
  })
  it('Ireland before the 1880 Act: London\'s GMT line is read as the LMT era at Irish birthplaces (LM-3 step 6)', () => {
    const london = ianaZone('Europe/London')
    const u1870 = Date.UTC(1870, 5, 1, 12)
    const s = segmentAt(london, u1870, 0, belfast)
    expect([s.kind, s.abbr, s.row, s.legal, s.territoryLmt, s.territory?.territory.id, s.territory?.position]).toEqual(['lmt', 'GMT', null, null, true, 'IRELAND', 'inside'])
    expect(segmentAt(ianaZone('Europe/Belfast'), u1870, 0, belfast)).toMatchObject({ kind: 'lmt', abbr: 'GMT', territoryLmt: true }) // step 1 reaches step 6
    expect(segmentAt(ianaZone('GB-Eire'), u1870, 0, belfast)).toMatchObject({ kind: 'lmt', abbr: 'GMT', territoryLmt: true })
    expect(segmentAt(london, u1870, 0, null)).toMatchObject({ kind: 'other', territoryLmt: false }) // no birthplace: no territory
    expect(segmentAt(london, u1870, 0, { lat: 51.50853, lon: -0.12574 })).toMatchObject({ kind: 'other', territory: null }) // London
    expect(segmentAt(london, u1870, 0, { lat: 54.15, lon: -4.48333 })).toMatchObject({ kind: 'other', territory: null }) // Douglas, Man
    // read only where the runtime gives the line's offset (like the rows of step 3)
    expect(segmentAt(london, u1870, 60, belfast)).toMatchObject({ kind: 'other', territoryLmt: false })
    // from the Act the zone's line is GMT again, and inside Ireland Dublin Mean Time is the clock (owner ruling 3, LM-10
    // "Applied legal time": territoryLegal) until the end of the period; Europe/Dublin keeps its own lines. The Act
    // begins at 00:00 of Belfast's mean time (R8): 1880-08-02T00:00Z + 23.70164 min (λ −5.92541°) = 00:23:42.0984Z
    expect(segmentAt(london, Date.parse('1880-08-02T00:23:42.099Z'), 0, belfast)).toMatchObject({ kind: 'other', territoryLmt: false, territoryLegal: true })
    expect(segmentAt(london, Date.parse('1880-08-02T00:23:42.098Z'), 0, belfast)).toMatchObject({ kind: 'lmt', territoryLmt: true, territoryLegal: false })
    expect(segmentAt(london, Date.parse('1916-10-01T02:25:20.999Z'), 0, belfast).territoryLegal).toBe(true)
    expect(segmentAt(london, Date.parse('1916-10-01T02:25:21Z'), 0, belfast).territoryLegal).toBe(false)
    expect(segmentAt(london, T1900, 0, null).territoryLegal).toBe(false) // no birthplace: no territory
    expect(segmentAt(ianaZone('Europe/Dublin'), u1870, -1521 / 60, belfast)).toMatchObject({ kind: 'lmt', abbr: 'LMT', territoryLmt: false })
  })
  it('Ireland: the birthplace clock is continuous across London\'s 1847-12-01 change, and goes to Dublin Mean Time at the 1880 Act (owner ruling 3)', () => {
    const london = ianaZone('Europe/London')
    const f = effectiveOffsetFn(london, belfast.lon, 'birthplaceLongitude', belfast.lat)
    const b = 4 * belfast.lon
    const t1847 = Date.parse('1847-12-01T00:01:15Z')
    expect([f(t1847 - 1), f(t1847), f(Date.UTC(1870, 5, 1))].map((x) => Math.abs(x - b) < 1e-12)).toEqual([true, true, true])
    const tAct = Date.parse('1880-08-02T00:23:42.099Z') // the first ms of 00:00 Belfast mean time (R8)
    expect(f(tAct - 1)).toBeCloseTo(b, 12)
    // TZ-MAIN zdump -v Europe/Dublin: DMT gmtoff=-1521 (from 1880-08-02 00:25:21 UT there); IST gmtoff=2079 from 1916-05-21
    // 02:25:21 UT; GMT from 1916-10-01 02:25:21 UT, the end of the period, where London's GMT (zdump) takes over
    expect(f(tAct)).toBeCloseTo(-1521 / 60, 12)
    expect(f(T1900)).toBeCloseTo(-1521 / 60, 12)
    expect(f(Date.parse('1916-10-01T02:25:20Z'))).toBeCloseTo(2079 / 60, 12)
    expect(f(Date.parse('1916-10-01T02:25:21Z'))).toBe(0)
    // under zoneLmt too (the legal time is not a local mean time): GMT before the Act, Dublin Mean Time from it
    const z = effectiveOffsetFn(london, belfast.lon, 'zoneLmt', belfast.lat)
    expect([z(tAct - 1), z(tAct), z(Date.parse('1916-10-01T02:25:21Z'))].map((x) => Math.round(x * 60))).toEqual([0, -1521, 0])
    // outside the ring (Holyhead, Anglesey: about 53.31 N, 4.63 W) nothing changes
    expect(effectiveOffsetFn(london, -4.63, 'birthplaceLongitude', 53.31)(T1900)).toBe(0)
    expect(isLmtEra(london, Date.UTC(1870, 5, 1), belfast)).toBe(true)
    expect(isLmtEra(london, T1900, belfast)).toBe(false) // the legal time is never the LMT era (LM-5)
    expect(isLmtEra(london, Date.UTC(1870, 5, 1), null)).toBe(false) // no birthplace: no territory
    expect(clockSourceAt(london, T1900, belfast, 'birthplaceLongitude')).toEqual({ source: 'territoryLegal', lmtEra: false })
    expect(clockSourceAt(london, Date.UTC(1870, 5, 1), belfast, 'zoneLmt')).toEqual({ source: 'iana-zoneLmt', lmtEra: true })
    expect(legalTerritoryAt('GB-Eire', T1900, belfast)?.id).toBe('IRELAND')
    expect(legalTerritoryAt('Europe/London', Date.UTC(1870, 5, 1), belfast)).toBeNull() // before the Act
  })
  it('Europe/Dublin inside Ireland: the DMT row (#79) from 00:00 of the birthplace\'s mean time on 1880-08-02 (R8 at every Irish birthplace)', () => {
    // GeoNames cities15000: Tralee 2961123 (52.27042, −9.70264), Dublin 2964574 (53.33306, −6.24889); zdump -v
    // Europe/Dublin (TZ-MAIN 2026f): `Mon Aug  2 00:25:20 1880 UT = Sun Aug  1 23:59:59 1880 LMT isdst=0 gmtoff=-1521`,
    // `Mon Aug  2 00:25:21 1880 UT = Mon Aug  2 00:00:00 1880 DMT isdst=0 gmtoff=-1521`. R8: IE-1880's date from 00:00
    // of each birthplace's mean time, 1880-08-02T00:00Z − 4λ min: Tralee + 38.81056 min = 00:38:48.6336Z (first ms .634),
    // Dublin + 24.99556 min = 00:24:59.7336Z (.734), against the tabulated 00:25:21Z at Dunsink's meridian
    const dublinZone = ianaZone('Europe/Dublin')
    const row = SEGMENTS.find((r) => r.id === 79)
    if (row === undefined) throw new Error('no row 79')
    expect([row.zone, row.abbr, row.offsetSec, row.fromMs]).toEqual(['Europe/Dublin', 'DMT', -1521, Date.parse('1880-08-02T00:25:21Z')])
    expect(rowStartTerritory(79)?.id).toBe('IRELAND')
    expect(rowStartTerritory(78)).toBeNull()
    const tralee = { lat: 52.27042, lon: -9.70264 }
    const dublin = { lat: 53.33306, lon: -6.24889 }
    expect(rowFromAt(row, tralee) - Date.UTC(1880, 7, 2, 0, 38, 48)).toBeCloseTo(633.6, 3) // to 1e-3 ms: doubles at 2.8e12 ms carry 2^-10 ms
    expect(rowFromAt(row, dublin) - Date.UTC(1880, 7, 2, 0, 24, 59)).toBeCloseTo(733.6, 3)
    expect(rowFromAt(row, null)).toBe(row.fromMs) // no birthplace: the tabulated start
    expect(rowFromAt(row, { lat: 53.31, lon: -4.63 })).toBe(row.fromMs) // Holyhead, outside the ring
    // the LMT era (LM-3 step 5) goes on to the birthplace's start, then row #79 with IE-1880's legal mean time (LM-6)
    const at = (iso: string, g: { lat: number; lon: number } | null) => segmentAt(dublinZone, Date.parse(iso), -1521 / 60, g)
    expect([at('1880-08-02T00:38:48.633Z', tralee).kind, at('1880-08-02T00:38:48.633Z', tralee).abbr]).toEqual(['lmt', 'LMT'])
    expect(at('1880-08-02T00:38:48.634Z', tralee)).toMatchObject({ kind: 'meanTime', abbr: 'DMT', row: { id: 79 }, legal: { id: 'IE-1880' }, territory: null, territoryLegal: false })
    // east of Dunsink the row starts before zdump's DMT line, while the runtime still gives the LMT line's −0:25:21
    expect(at('1880-08-02T00:24:59.733Z', dublin).kind).toBe('lmt')
    expect(at('1880-08-02T00:24:59.734Z', dublin)).toMatchObject({ kind: 'meanTime', abbr: 'DMT' })
    expect(at('1880-08-02T00:24:59.734Z', null).kind).toBe('lmt') // no birthplace: zdump's 00:25:21Z
    // the birthplace clock (LM-5, birthplaceLongitude): 4λ to the start, DMT gmtoff=-1521 from it; Europe/Dublin is not
    // a territory's zone, so the source stays iana (the zone's own DMT line), not territoryLegal
    const f = effectiveOffsetFn(dublinZone, tralee.lon, 'birthplaceLongitude', tralee.lat)
    expect([f(Date.parse('1880-08-02T00:38:48.633Z')), f(Date.parse('1880-08-02T00:38:48.634Z'))]).toEqual([4 * -9.70264, -1521 / 60])
    expect(clockSourceAt(dublinZone, Date.parse('1880-08-02T00:38:48.634Z'), tralee, 'birthplaceLongitude')).toEqual({ source: 'iana', lmtEra: false })
    expect(clockSourceAt(dublinZone, Date.parse('1880-08-02T00:38:48.633Z'), tralee, 'birthplaceLongitude')).toEqual({ source: 'birthplaceLmt', lmtEra: true })
    // its gap at Tralee: 1880-08-02 00:00:00 to 00:38:48.6336 − 25:21 = 00:13:27.6336, the last wall time without a
    // reading 00:13:27.633; at Dublin GN (4λ = −24.99556 > −25.35) an overlap, 00:24:59.7336Z − 25:21 = 23:59:38.7336
    // to 23:59:59.999 on 1880-08-01
    const wall = (s: string) => Date.parse(`${s}Z`)
    expect(clockReadingsAt(f, wall('1880-08-02T00:13:27.633'))).toMatchObject({ kind: 'none', before: 4 * -9.70264, after: -1521 / 60 })
    expect(clockReadingsAt(f, wall('1880-08-02T00:13:27.634'))).toEqual({ kind: 'one', offset: -1521 / 60 })
    const fd = effectiveOffsetFn(dublinZone, dublin.lon, 'birthplaceLongitude', dublin.lat)
    expect(clockReadingsAt(fd, wall('1880-08-01T23:59:38.733'))).toEqual({ kind: 'one', offset: 4 * -6.24889 })
    expect(clockReadingsAt(fd, wall('1880-08-01T23:59:38.734'))).toEqual({ kind: 'twice', first: 4 * -6.24889, second: -1521 / 60 })
    expect(clockReadingsAt(fd, wall('1880-08-01T23:59:59.999'))).toEqual({ kind: 'twice', first: 4 * -6.24889, second: -1521 / 60 })
    expect(clockReadingsAt(fd, wall('1880-08-02T00:00:00'))).toEqual({ kind: 'one', offset: -1521 / 60 })
  })
  it('a gap at the birthplace\'s mean midnight: its first wall time, 00:00:00.000, has no reading (clockReadingsAt, fix of 2026-12-08)', () => {
    // GeoNames cities15000: Derry 2643736 (54.9981, −7.30934), Belfast 2655984 (54.59682, −5.92541). R8: the legal time
    // starts at 1880-08-02T00:00Z − 4λ min, Derry 00:29:14.2416Z and Belfast 00:23:42.0984Z, fractional instants whose
    // first integer ms are .242 and .099; the wall time just before the start on the birthplace's mean time is
    // 1880-08-01 23:59:59.999, so the gap's first wall time is 1880-08-02 00:00:00.000 exactly
    const london = ianaZone('Europe/London')
    const wall = (s: string) => Date.parse(`${s}Z`)
    // Derry's clock (LM-5): 4λ = −29.23736 to DMT −0:25:21 (zdump Europe/Dublin gmtoff=-1521), a gap of 3 min 53.2416 s
    const fd = effectiveOffsetFn(london, -7.30934, 'birthplaceLongitude', 54.9981)
    const derryGap = { kind: 'none', before: 4 * -7.30934, after: -1521 / 60, transitionMs: Date.parse('1880-08-02T00:29:14.242Z') }
    expect(clockReadingsAt(fd, wall('1880-08-01T23:59:59.999'))).toEqual({ kind: 'one', offset: 4 * -7.30934 })
    expect(clockReadingsAt(fd, wall('1880-08-02T00:00:00'))).toEqual(derryGap)
    expect(clockReadingsAt(fd, wall('1880-08-02T00:03:53.241'))).toEqual(derryGap)
    expect(clockReadingsAt(fd, wall('1880-08-02T00:03:53.242'))).toEqual({ kind: 'one', offset: -1521 / 60 })
    // Belfast's zone reading f₀ (the zone's own clock: Belfast mean time, LM-3 step 6, then GMT, zdump Europe/London
    // gmtoff=0): a gap from 00:00:00 to 00:23:42.0984
    const h = zoneReadingFn(london, -5.92541, 'birthplaceLongitude', 54.59682).f
    const belfastGap = { kind: 'none', before: 4 * -5.92541, after: 0, transitionMs: Date.parse('1880-08-02T00:23:42.099Z') }
    expect(clockReadingsAt(h, wall('1880-08-01T23:59:59.999'))).toEqual({ kind: 'one', offset: 4 * -5.92541 })
    expect(clockReadingsAt(h, wall('1880-08-02T00:00:00'))).toEqual(belfastGap)
    expect(clockReadingsAt(h, wall('1880-08-02T00:23:42.098'))).toEqual(belfastGap)
    expect(clockReadingsAt(h, wall('1880-08-02T00:23:42.099'))).toEqual({ kind: 'one', offset: 0 })
  })
  it('legal time: CET from 1893-04-01 00:00 at the birthplace\'s mean time, with German summer time (Europe/Berlin); Dublin time (Europe/Dublin)', () => {
    const [alsace, ireland] = TERRITORIES as [(typeof TERRITORIES)[number], (typeof TERRITORIES)[number]]
    // LM-9 item 9 (2026-12-08): RG-1893 is in force "with 1 April 1893"; tzdb reads it as 00:00 of the clock it replaced
    // (zdump -v Europe/Berlin: 23:06:31 UT = 23:59:59 LMT, then 23:06:32 UT = 00:06:32 CET), which inside Alsace-Moselle
    // was the birthplace's mean time: 1893-04-01T00:00Z − 4λ, the first ms at or after it (exact arithmetic, GN
    // longitudes): Strasbourg 23:29:01.073Z (λ 7.74553°), Metz 23:35:18.555Z (λ 6.17269°)
    expect(territoryLegalOffset(alsace, Date.parse('1893-03-31T23:29:01.072Z'), strasbourg.lon)).toBeNull()
    expect(territoryLegalOffset(alsace, Date.parse('1893-03-31T23:29:01.073Z'), strasbourg.lon)).toBe(60) // Berlin still LMT +00:53:28 here
    expect(territoryLegalOffset(alsace, Date.parse('1893-03-31T23:35:18.554Z'), 6.17269)).toBeNull()
    expect(territoryLegalOffset(alsace, Date.parse('1893-03-31T23:35:18.555Z'), 6.17269)).toBe(60)
    // before, 00:00 CET (23:00Z) at every birthplace, a convention with no source
    expect(territoryLegalOffset(alsace, Date.parse('1893-03-31T23:00:00Z'), strasbourg.lon)).toBeNull()
    expect(territoryLegalOffset(alsace, Date.UTC(1916, 6, 1), strasbourg.lon)).toBe(120)
    expect(territoryLegalOffset(alsace, Date.UTC(1918, 10, 1), strasbourg.lon)).toBe(60)
    // orchestrator ruling R8 (2026-12-08): Ireland's starts at 00:00 of 1880-08-02 at the birthplace's mean time too,
    // 00:00Z − 4λ (GN longitudes, exact arithmetic): Belfast 00:23:42.0984Z (λ −5.92541°), Tralee 00:38:48.6336Z
    // (λ −9.70264°); before, one instant for the island, 00:25:21Z (Dublin's mean midnight)
    expect(territoryLegalOffset(ireland, Date.parse('1880-08-02T00:23:42.098Z'), belfast.lon)).toBeNull()
    expect(territoryLegalOffset(ireland, Date.parse('1880-08-02T00:23:42.099Z'), belfast.lon)).toBeCloseTo(-1521 / 60, 12)
    expect(territoryLegalOffset(ireland, Date.parse('1880-08-02T00:25:21Z'), -9.70264)).toBeNull() // Tralee
    expect(territoryLegalOffset(ireland, Date.parse('1880-08-02T00:38:48.633Z'), -9.70264)).toBeNull()
    expect(territoryLegalOffset(ireland, Date.parse('1880-08-02T00:38:48.634Z'), -9.70264)).toBeCloseTo(-1521 / 60, 12)
    expect(territoryLegalOffset(ireland, T1900, belfast.lon)).toBeCloseTo(-1521 / 60, 12)
    expect(territoryLegalOffset(ireland, Date.UTC(1916, 6, 1), belfast.lon)).toBeCloseTo(2079 / 60, 12) // IST, DMT + 1 h
    // fix round 6: Ireland's legal clock reads on past Until (TZ-MAIN Europe/Dublin: GMT from 1916-10-01T02:25:21Z,
    // BST +1:00 from 1917-04-08T02:00Z); Alsace-Moselle's stops at its Until, the Armistice (1918-11-11T11:00Z)
    expect(territoryLegalOffset(ireland, Date.parse('1916-10-01T02:25:20Z'), belfast.lon)).toBeCloseTo(2079 / 60, 12)
    expect(territoryLegalOffset(ireland, Date.parse('1916-10-01T02:25:21Z'), belfast.lon)).toBe(0)
    expect(territoryLegalOffset(ireland, Date.UTC(1917, 6, 1), belfast.lon)).toBe(60)
    expect(territoryLegalOffset(alsace, Date.UTC(1918, 11, 1), strasbourg.lon)).toBeNull()
  })
  it('PMT is not a legal time inside Alsace-Moselle: LMT era there until German legal time (1893-04-01), which is then the clock', () => {
    const paris = ianaZone('Europe/Paris')
    const T1892 = Date.UTC(1892, 5, 1)
    expect(isLmtEra(paris, T1892, strasbourg)).toBe(true)
    expect(isLmtEra(paris, T1892, null)).toBe(false) // no birthplace: France's rule
    expect(isLmtEra(paris, T1892, { lat: 48.39029, lon: -4.48628 })).toBe(false) // Brest
    expect(segmentAt(paris, T1892, 561 / 60, strasbourg).legal).toBeNull()
    expect(effectiveOffsetFn(paris, strasbourg.lon, 'birthplaceLongitude', strasbourg.lat)(T1892)).toBeCloseTo(4 * strasbourg.lon, 12)
    // owner ruling 3: from RG-1893's start at Strasbourg, 1893-04-01 00:00 of its mean time (23:29:01.073Z, LM-9 item 9),
    // German time is the clock, not the LMT era
    expect(isLmtEra(paris, T1900, strasbourg)).toBe(false)
    expect(segmentAt(paris, T1900, 561 / 60, strasbourg)).toMatchObject({ kind: 'meanTime', abbr: 'PMT', legal: null, territoryLegal: true })
    const f = effectiveOffsetFn(paris, strasbourg.lon, 'birthplaceLongitude', strasbourg.lat)
    const at = (iso: string): number => f(Date.parse(iso))
    expect([at('1893-03-31T23:00:00Z'), at('1893-03-31T23:29:01.072Z'), at('1893-03-31T23:29:01.073Z'), f(T1900)].map((x) => Math.round(x * 1e5) / 1e5)).toEqual([30.98212, 30.98212, 60, 60])
    // the birthplace clock reads 1893-03-31 23:59:59.999 there (floored: before 1970 the Date constructor truncates
    // upward) and then 00:29:01.073 (the first ms of German time)
    expect(new Date(Math.floor(Date.parse('1893-03-31T23:29:01.072Z') + at('1893-03-31T23:29:01.072Z') * 60_000)).toISOString()).toBe('1893-03-31T23:59:59.999Z')
    // German summer time (zdump Europe/Berlin: CEST 1917-04-16T01:00Z … 1917-09-17T01:00Z); the Armistice ends the period
    expect(f(Date.UTC(1917, 6, 1))).toBe(120)
    expect([f(Date.parse('1918-11-11T10:59:59.999Z')), f(Date.parse('1918-11-11T11:00:00Z'))]).toEqual([60, 0])
    // in the 3 km band the zone's reading stays (the note is conditional): PMT, a legal time there (LM-6)
    expect(effectiveOffsetFn(paris, 6.47, 'birthplaceLongitude', 48.75)(T1900)).toBeCloseTo(561 / 60, 12)
  })
  it('zoneLmt: German time applied there too; the zone\'s PMT is offered, with no meanTime and no LMT note', () => {
    const r = resolveTime(input('Europe/Paris', 1900, 6, 1, 12, 0, 0, strasbourg), zoneLmt)
    expect(r.offsetMinutes).toBe(60)
    expect(r.offsetSource).toBe('territoryLegal')
    expect(r.lmtEra).toBe(false)
    expect(r.warnings.map((w) => [w.code, w.severity])).toEqual([['TIME_TERRITORY_LEGAL_TIME', 'info']])
    expect(r.meanTime).toBeUndefined()
    expect(r.warnings[0]?.message).toContain("+01:00 was used, German time. If the birth record used France's time, enter +00:09:21 as a fixed offset.")
    // before 1893-04-01 (Metz 1892) the zone's PMT stays the zoneLmt reading, and the note says what was legal
    const m = resolveTime(input('Europe/Paris', 1892, 6, 1, 12, 0, 0, { lat: 49.11911, lon: 6.17269 }), zoneLmt)
    expect([m.offsetSource, m.warnings.map((w) => w.code)]).toEqual(['iana-zoneLmt', ['TIME_LMT_ZONE', 'TIME_TERRITORY_LEGAL_TIME']])
    expect(m.meanTime).toMatchObject({ abbr: 'PMT', applied: 'zone', legalId: null })
  })
  it('pinned: the territory note goes with the other line notes', () => {
    const i = { ...input('Europe/Paris', 1900, 6, 1, 12, 0, 0, strasbourg), pinnedResolution: { offsetMinutes: 60, offsetSource: 'iana' as const, tzdataVersion: '2026a' } }
    expect(resolveTime(i, S).warnings).toEqual([])
  })
})

describe('astro-core §4.4 LM-10 unresolved results and junctions (fix round 3)', () => {
  // GeoNames cities15000 coordinates; the border point lies 1.79 km west of the border line, in the band (E4b-LM10-05).
  const PLACES: readonly (readonly [name: string, tz: string, lat: number, lon: number, from: string, until: string])[] = [
    ['Strasbourg', 'Europe/Paris', 48.58392, 7.74553, '1871-05-10T00:00:00Z', '1918-11-11T11:00:00Z'],
    ['Colmar', 'Europe/Paris', 48.08078, 7.35584, '1871-05-10T00:00:00Z', '1918-11-11T11:00:00Z'],
    ['Mulhouse', 'Europe/Paris', 47.75205, 7.32866, '1871-05-10T00:00:00Z', '1918-11-11T11:00:00Z'],
    ['Metz', 'Europe/Paris', 49.11911, 6.17269, '1871-05-10T00:00:00Z', '1918-11-11T11:00:00Z'],
    ['Border point', 'Europe/Paris', 48.75, 6.47, '1871-05-10T00:00:00Z', '1918-11-11T11:00:00Z'],
    ['Belfast', 'Europe/London', 54.59682, -5.92541, '1847-12-01T00:01:15Z', '1916-10-01T02:25:21Z'],
    ['Tralee', 'Europe/London', 52.27042, -9.70264, '1847-12-01T00:01:15Z', '1916-10-01T02:25:21Z'],
    ['Galway', 'Europe/London', 53.27245, -9.05095, '1847-12-01T00:01:15Z', '1916-10-01T02:25:21Z'],
  ]
  const DAY = 86_400_000
  /** Every offset change of the birthplace clock (effectiveOffsetFn, default policy) in [from − 2 d, until + 2 d): daily steps, then bisection to 1 ms. */
  function clockChanges(tz: string, lat: number, lon: number, from: number, until: number): number[] {
    const f = effectiveOffsetFn(ianaZone(tz), lon, 'birthplaceLongitude', lat)
    const out: number[] = []
    for (let a = from - 2 * DAY; a < until + 2 * DAY; a += DAY) {
      let lo = a
      let hi = a + DAY
      if (f(lo) === f(hi)) continue
      while (hi - lo > 1) {
        const m = Math.floor((lo + hi) / 2)
        if (f(m) === f(lo)) lo = m
        else hi = m
      }
      out.push(hi)
    }
    return out
  }
  // TZ-MAIN zdump -v: Europe/Paris 1891-03-15T23:50:39Z (PMT), 1911-03-10T23:50:39Z (WET), then the summer times of 1916–1918
  // (the border point keeps France's clock). Owner ruling 3 (LM-10 "Applied legal time"): inside Alsace-Moselle the
  // clock is the birthplace's mean time until RG-1893's start, 1893-04-01 00:00 of that mean time (LM-9 item 9: 00:00Z − 4λ,
  // the first ms at or after it in exact arithmetic), then German time (zdump -v
  // Europe/Berlin: summer time 1916-04-30T22:00Z … 1916-09-30T23:00Z, 1917-04-16T01:00Z … 1917-09-17T01:00Z,
  // 1918-04-15T01:00Z … 1918-09-16T01:00Z) until the Armistice (11:00Z; TZ-EU's Brussels instant), then France's WET.
  // Inside Ireland the birthplace's mean time until IE-1880's start, 1880-08-02 00:00 of that mean time (R8: 00:00Z − 4λ,
  // the first ms at or after it), then Europe/Dublin's DMT, IST from 1916-05-21T02:25:21Z, and GMT from
  // 1916-10-01T02:25:21Z (zdump -v Europe/Dublin), the end of the period.
  const FR_SUMMER = ['1916-06-14T23:00:00.000Z', '1916-10-01T23:00:00.000Z', '1917-03-24T23:00:00.000Z', '1917-10-07T23:00:00.000Z', '1918-03-09T23:00:00.000Z', '1918-10-06T23:00:00.000Z']
  const DE_SUMMER = ['1916-04-30T22:00:00.000Z', '1916-09-30T23:00:00.000Z', '1917-04-16T01:00:00.000Z', '1917-09-17T01:00:00.000Z', '1918-04-15T01:00:00.000Z', '1918-09-16T01:00:00.000Z']
  const ALSACE = (from: string): string[] => [from, ...DE_SUMMER, '1918-11-11T11:00:00.000Z']
  const IRELAND = (from: string): string[] => [from, '1916-05-21T02:25:21.000Z', '1916-10-01T02:25:21.000Z']
  const EXPECTED: Record<string, string[]> = {
    Strasbourg: ALSACE('1893-03-31T23:29:01.073Z'), // λ 7.74553°: 30.98212 min before 00:00Z
    Colmar: ALSACE('1893-03-31T23:30:34.599Z'), // λ 7.35584°: 29.42336 min
    Mulhouse: ALSACE('1893-03-31T23:30:41.122Z'), // λ 7.32866°: 29.31464 min
    Metz: ALSACE('1893-03-31T23:35:18.555Z'), // λ 6.17269°: 24.69076 min
    'Border point': ['1891-03-15T23:50:39.000Z', '1911-03-10T23:50:39.000Z', ...FR_SUMMER],
    Belfast: IRELAND('1880-08-02T00:23:42.099Z'), // λ −5.92541°: 23.70164 min after 00:00Z
    Tralee: IRELAND('1880-08-02T00:38:48.634Z'), // λ −9.70264°: 38.81056 min
    Galway: IRELAND('1880-08-02T00:36:12.228Z'), // λ −9.05095°: 36.2038 min
  }
  it(
    'every unresolved wall time of the birthplace clocks carries the territory note; its readings G are self-consistent on the legal clock; junction messages exactly at the junctions',
    () => {
      let checked = 0
      const kinds = { one: 0, twice: 0, none: 0, outside: 0 }
      for (const [name, tz, lat, lon, from, until] of PLACES) {
        const changes = clockChanges(tz, lat, lon, Date.parse(from), Date.parse(until))
        expect(changes.map((t) => new Date(t).toISOString()), name).toEqual(EXPECTED[name])
        const f = effectiveOffsetFn(ianaZone(tz), lon, 'birthplaceLongitude', lat)
        for (const t of changes) {
          const [ob, oa] = [f(t - 1), f(t)]
          // a wall time inside the gap or overlap: its middle, to the second
          const w = Math.floor((t + ((ob + oa) / 2) * 60_000) / 1000) * 1000
          const d = new Date(w)
          const r = resolveTime(input(tz, d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), { lat, lon }), S)
          const at = `${name} ${new Date(t).toISOString()}`
          expect(r.status, at).toBe(oa > ob ? 'nonexistent' : 'ambiguous')
          // LM-7 records on each candidate's own side: the territory of the note
          const sides = oa > ob ? [t - 1, t] : [w - ob * 60_000, w - oa * 60_000]
          const territory = sides.map((u) => territoryAt(tz, u, { lat, lon })).find((h) => h !== null)?.territory
          if (territory === undefined) throw new Error(`${at}: no territory`)
          const note = r.warnings.find((x) => x.code === 'TIME_TERRITORY_LEGAL_TIME')
          expect(note, at).toBeDefined()
          expect(note?.data?.['offsetMinutes'], at).toBeNull()
          // fix round 4: G is read at the wall time and self-consistent on the legal clock g: g(w − x) = x for each
          // reading; for a gap, for neither side, which are g's values just before and after a forward change
          const g = (u: number): number | null => territoryLegalOffset(territory, u, lon)
          const consistent = (x: number): boolean => g(w - x * 60_000) === x
          const nd = note?.data ?? {}
          const reading = nd['legalReading']
          if (reading === undefined && nd['legalOffsetMinutes'] !== null) {
            kinds.one++
            expect(consistent(nd['legalOffsetMinutes'] as number), at).toBe(true)
            expect(note?.message, at).toContain(' at this local time.')
          } else if (reading === 'twice') {
            kinds.twice++
            const [x1, x2] = [nd['legalBeforeMinutes'] as number, nd['legalAfterMinutes'] as number]
            expect([consistent(x1), consistent(x2), x1 > x2], at).toEqual([true, true, true])
            expect(note?.message, at).toContain('this local time occurred twice in')
          } else if (reading === 'none') {
            kinds.none++
            const [xb, xa] = [nd['legalBeforeMinutes'] as number, nd['legalAfterMinutes'] as number]
            expect([consistent(xb), consistent(xa), xa > xb], at).toEqual([false, false, true])
            expect(note?.message, at).toContain('this local time did not occur in')
          } else {
            // outside: no offset of the legal clock within a day of the wall time is a reading
            kinds.outside++
            const xs = new Set<number>()
            for (let k = -24; k <= 24; k++) {
              const x = g(w + k * 3_600_000)
              if (x !== null) xs.add(x)
            }
            expect([...xs].filter(consistent), at).toEqual([])
            expect(nd['legalOffsetMinutes'], at).toBeNull()
          }
          expect(r.warnings.map((x) => x.code).slice(-2), at).toEqual([oa > ob ? 'TIME_NONEXISTENT' : 'TIME_AMBIGUOUS', 'TIME_TERRITORY_LEGAL_TIME'])
          // every change inside is the territory's own (Paris's and London's clocks did not change with it), so a
          // junction (LM-10 "Junctions"); the border point's are France's own changes
          const junction = name !== 'Border point'
          expect(r.warnings.find((x) => x.code.startsWith('TIME_NONEX') || x.code === 'TIME_AMBIGUOUS')?.message.includes('under the readings applied here'), at).toBe(junction)
          checked++
        }
      }
      expect(checked).toBe(49)
      // Inside Alsace-Moselle (4 places): the 1893 change is outside (the birthplace clock jumps from 1893-04-01 00:00:00
      // to 00:29–00:31, and German legal time first reads the jump's end there), the German summer-time gaps none and overlaps twice (3 each), the Armistice one (+1:00, the
      // legal clock ends at Until). Border point: the 1891 change outside, the 7 others one (French changes in steady
      // stretches of the German clock). Ireland: the 1880 change is an overlap at Belfast (DMT −0:25:21 below its mean
      // time −0:23:42), one; a gap at Tralee and Galway (mean time below DMT), outside (Dublin's clocks read 00:00 DMT
      // first); Dublin's own 1916 gap none and its overlap at the end of the period twice (fix round 6), at all three.
      expect(kinds).toEqual({ one: 4 + 7 + 1, twice: 12 + 3, none: 12 + 3, outside: 4 + 1 + 2 })
    },
    120_000,
  )
  it('a chosen candidate keeps the resolved note for its offset, not the unresolved one', () => {
    // Belfast 1916-10-01 02:40 (vector E4b-LM10-30): Dublin's IST +0:34:39 (applied, inside the period) or GMT +0:00
    const belfast = { lat: 54.59682, lon: -5.92541 }
    const legal = resolveTime(input('Europe/London', 1916, 10, 1, 2, 40, 0, { ...belfast, offsetChoice: 2079 / 60 }), S)
    expect([legal.offsetSource, legal.warnings.map((w) => [w.code, w.severity])]).toEqual([
      'territoryLegal',
      [
        ['TIME_AMBIGUOUS', 'warning'],
        ['TIME_TERRITORY_LEGAL_TIME', 'info'],
      ],
    ])
    expect(legal.warnings[0]?.message).toContain('under the readings applied here') // the junction message stays with the choice
    expect(legal.warnings[1]?.data).toMatchObject({ offsetMinutes: 2079 / 60, legalApplied: true, zoneReading: 'twice', zoneBeforeMinutes: 60, zoneAfterMinutes: 0 })
    // F6-2: the zone's +0:00 is the other candidate, so it is offered by choice, +1:00 as a fixed offset
    expect(legal.warnings[1]?.message.endsWith('enter +01:00 as a fixed offset or choose +00:00.')).toBe(true)
    const gmt = resolveTime(input('Europe/London', 1916, 10, 1, 2, 40, 0, { ...belfast, offsetChoice: 0 }), S)
    expect([gmt.offsetSource, gmt.warnings[1]?.severity, gmt.warnings[1]?.data?.['legalApplied']]).toEqual(['iana-choice', 'warning', false])
    expect(gmt.warnings[1]?.message.endsWith('If the birth record used Dublin time and meant the first, choose +00:34:39.')).toBe(true)
  })
  it('outside a territory nothing changes: Brest at the end of PMT keeps the §4.3 message and no territory note', () => {
    const r = resolveTime(input('Europe/Paris', 1911, 3, 10, 23, 55, 0, { lat: 48.39029, lon: -4.48628 }), S)
    expect(r.status).toBe('ambiguous')
    expect(r.warnings.map((w) => w.code)).toEqual(['TIME_AMBIGUOUS'])
    expect(r.warnings[0]?.message.startsWith('This local time occurred twice in Europe/Paris on 1911-03-10: ')).toBe(true)
  })
  it('the end of PMT is no longer a junction inside Alsace-Moselle: German time throughout, under either policy', () => {
    for (const settings of [S, zoneLmt]) {
      const r = resolveTime(input('Europe/Paris', 1911, 3, 11, 0, 10, 0, { lat: 48.58392, lon: 7.74553 }), settings)
      expect([r.status, r.offsetMinutes, r.offsetSource]).toEqual(['ok', 60, 'territoryLegal'])
      expect(r.warnings.map((w) => w.code)).toEqual(['TIME_TERRITORY_LEGAL_TIME'])
    }
  })
})

describe('astro-core §4.4 LM-10 and §4.7 ZR-2: readings of the wall time (fix round 4)', () => {
  const [alsace, ireland] = TERRITORIES as [(typeof TERRITORIES)[number], (typeof TERRITORIES)[number]]
  const wall = (iso: string): number => Date.parse(`${iso}Z`)
  // GeoNames cities15000 longitudes (Strasbourg 2973783, Metz 2994160, Belfast 2655984): Alsace-Moselle's legal clock
  // starts at the birthplace's mean midnight (LM-10 `From`)
  const lon = { strasbourg: 7.74553, metz: 6.17269, belfast: -5.92541 }
  it('the legal clock: one, twice, none (with the change instant), or outside', () => {
    // TZ-MAIN Europe/Dublin zdump: Sun May 21 02:25:20 1916 UT = 01:59:59 DMT, 02:25:21 UT = 03:00:00 IST
    expect(territoryReadingsAt(ireland, wall('1916-05-21T02:30:00'), lon.belfast)).toEqual({ kind: 'none', before: -1521 / 60, after: 2079 / 60, transitionMs: Date.parse('1916-05-21T02:25:21Z') })
    expect(territoryReadingsAt(ireland, wall('1916-05-21T01:59:00'), lon.belfast)).toEqual({ kind: 'one', offset: -1521 / 60 })
    expect(territoryReadingsAt(ireland, wall('1916-05-21T03:00:00'), lon.belfast)).toEqual({ kind: 'one', offset: 2079 / 60 })
    // Europe/Berlin zdump: Sat Sep 30 22:59:59 1916 UT = Sun Oct 1 00:59:59 CEST, 23:00:00 UT = 00:00:00 CET
    expect(territoryReadingsAt(alsace, wall('1916-10-01T00:30:00'), lon.strasbourg)).toEqual({ kind: 'twice', first: 120, second: 60 })
    // Sun Apr 30 21:59:59 1916 UT = 22:59:59 CET, 22:00:00 UT = Mon May 1 00:00:00 CEST
    expect(territoryReadingsAt(alsace, wall('1916-04-30T23:30:00'), lon.strasbourg)).toEqual({ kind: 'none', before: 60, after: 120, transitionMs: Date.parse('1916-04-30T22:00:00Z') })
    // RG-1893: German legal time from 1893-04-01 00:00 of the birthplace's mean time (Strasbourg 23:29:01.073Z, when
    // German clocks there read 00:29:01.073; LM-9 item 9); IE-1880: Dublin time from 1880-08-02 00:00 of the
    // birthplace's mean time (R8: Belfast 00:23:42.0984Z, first ms .099, when its Dublin time reads 1880-08-01
    // 23:58:21.099)
    expect(territoryReadingsAt(alsace, wall('1893-03-31T23:50:00'), lon.strasbourg)).toBeNull()
    expect(territoryReadingsAt(alsace, wall('1893-04-01T00:15:00'), lon.strasbourg)).toBeNull()
    expect(territoryReadingsAt(alsace, wall('1893-04-01T00:29:01'), lon.strasbourg)).toBeNull()
    expect(territoryReadingsAt(alsace, wall('1893-04-01T00:29:02'), lon.strasbourg)).toEqual({ kind: 'one', offset: 60 })
    expect(territoryReadingsAt(alsace, wall('1893-04-01T00:29:02'), lon.metz)).toBeNull() // Metz: from 00:35:18.555
    expect(territoryReadingsAt(ireland, wall('1880-08-01T23:58:21'), lon.belfast)).toBeNull()
    expect(territoryReadingsAt(ireland, wall('1880-08-01T23:58:22'), lon.belfast)).toEqual({ kind: 'one', offset: -1521 / 60 })
    expect(territoryReadingsAt(ireland, wall('1880-08-02T00:00:00'), lon.belfast)).toEqual({ kind: 'one', offset: -1521 / 60 })
    // the period ends 1916-10-01T02:25:21Z at a change of Irish clocks, and Ireland's legal clock reads on (fix round 6).
    // TZ-MAIN Europe/Dublin zdump: Sun Oct  1 02:25:20 1916 UT = 02:59:59 IST gmtoff=2079, 02:25:21 UT = 02:25:21 GMT
    // gmtoff=0; so 02:30 was read at 01:55:21Z (+0:34:39) and again at 02:30Z (+0:00), and 03:00 only at 03:00Z (+0:00)
    expect(territoryReadingsAt(ireland, wall('1916-10-01T02:30:00'), lon.belfast)).toEqual({ kind: 'twice', first: 2079 / 60, second: 0 })
    expect(territoryReadingsAt(ireland, wall('1916-10-01T03:00:00'), lon.belfast)).toEqual({ kind: 'one', offset: 0 })
    // Alsace-Moselle's period ends at the Armistice, not at a change of its clocks: no legal clock from Until
    expect(territoryReadingsAt(alsace, wall('1918-11-11T13:00:00'), lon.strasbourg)).toBeNull()
  })
  it("a zone's own readings: Paris showed 1911-03-10 23:55 twice (PMT until 23:50:39Z, then WET)", () => {
    const paris = ianaZone('Europe/Paris')
    expect(clockReadingsAt((u) => paris.offset(u), wall('1911-03-10T23:55:00'))).toEqual({ kind: 'twice', first: 561 / 60, second: 0 })
    expect(clockReadingsAt((u) => paris.offset(u), wall('1911-03-11T00:10:00'))).toEqual({ kind: 'one', offset: 0 })
  })
  it('a resolved note: G replaces g at the instant (1916-04-30 23:30: a wall time German clocks skipped; the 3 km band)', () => {
    // in the band France's clock stays applied (Paris WET until 1916-06-14, zdump) and German time is offered
    const r = resolveTime(input('Europe/Paris', 1916, 4, 30, 23, 30, 0, { lat: 48.75, lon: 6.47 }), S)
    expect(r.offsetMinutes).toBe(0)
    const w = r.warnings.find((x) => x.code === 'TIME_TERRITORY_LEGAL_TIME')
    expect(w?.message).toContain(': this local time did not occur in German time (its clocks jumped from 1916-04-30 23:00:00 to 1916-05-01 00:00:00). +00:00 was used')
    expect(w?.message.endsWith('If the birthplace was in Alsace-Moselle and the birth record used German time, enter +01:00 or +02:00 as a fixed offset.')).toBe(true)
    // inside (Strasbourg) German time is the clock, so the same wall time did not occur (owner ruling 3)
    expect(resolveTime(input('Europe/Paris', 1916, 4, 30, 23, 30, 0, { lat: 48.58392, lon: 7.74553 }), S).status).toBe('nonexistent')
    expect(w?.data).toMatchObject({ legalOffsetMinutes: null, legalReading: 'none', legalBeforeMinutes: 60, legalAfterMinutes: 120 })
    // overlap (fix round 5, vector E4b-LM10-28): Paris's +1:00 (WEST until 1916-10-01T23:00Z, zdump) is German time's
    // second reading (zdump Europe/Berlin: "Sat Sep 30 22:59:59 1916 UT = Sun Oct  1 00:59:59 1916 CEST", then
    // "23:00:00 UT = Sun Oct  1 00:00:00 1916 CET"), so the first, +2:00 (22:30Z), is offered. Before, no note.
    const o = resolveTime(input('Europe/Paris', 1916, 10, 1, 0, 30, 0, { lat: 48.75, lon: 6.47 }), S)
    expect([o.offsetMinutes, o.utcIso]).toEqual([60, '1916-09-30T23:30:00.000Z'])
    expect(o.warnings.map((x) => [x.code, x.severity])).toEqual([['TIME_TERRITORY_LEGAL_TIME', 'warning']])
    expect(o.warnings[0]?.message).toContain(
      ': this local time occurred twice in German time, at +02:00 and then at +01:00. +01:00 was used, the offset Europe/Paris gives (France\'s time): the second of the two. If the birthplace was in Alsace-Moselle and the birth record used German time and meant the first, enter +02:00 as a fixed offset.',
    )
    expect(o.warnings[0]?.data).toMatchObject({ legalOffsetMinutes: null, legalReading: 'twice', legalBeforeMinutes: 120, legalAfterMinutes: 60 })
  })
  it('BACKZONE_LEGAL holds a wall time when wall − g lies in its bounds (1878-12-31 23:48:02 … 1899-12-31 23:59:59 SET)', () => {
    const se = (iso: string): string | null => backzoneLegalAtWall('europe/stockholm', wall(iso))?.abbr ?? null
    expect([se('1878-12-31T23:48:01'), se('1878-12-31T23:48:02'), se('1899-12-31T23:59:59'), se('1900-01-01T00:00:00')]).toEqual([null, 'SET', 'SET', null])
    expect(backzoneLegalAtWall('Europe/Berlin', wall('1890-06-01T12:00:00'))).toBeNull()
    expect(BACKZONE_LEGAL.map((b) => [b.zone, b.abbr])).toEqual([['Europe/Stockholm', 'SET']])
  })
})

describe('astro-core §4.4 LM-4 birthplace mean time', () => {
  it('4λ when the zone is within 12 h of it', () => {
    expect(birthplaceMeanTime(9.35, -4.48628)).toBe(-17.94512)
    expect(birthplaceMeanTime(483 + 52 / 60, 120.9822)).toBeCloseTo(483.9288, 12)
  })
  it('± 1440 min where the zone counts the date from the other side of the date line (PH-1844: Manila before 1845)', () => {
    expect(birthplaceMeanTime(-(956 + 8 / 60), 120.9822)).toBeCloseTo(483.9288 - 1440, 12)
    expect(dateLineShift(birthplaceMeanTime(-(956 + 8 / 60), 120.9822), 120.9822)).toBe(-1)
  })
  it('the effective offset function (LM-5): birthplace mean time in the LMT era, the zone otherwise; zoneLmt never substitutes', () => {
    const manila = ianaZone('Asia/Manila')
    const f = effectiveOffsetFn(manila, 120.9822, 'birthplaceLongitude', 14.6042)
    expect(f(Date.UTC(1840, 5, 1))).toBeCloseTo(483.9288 - 1440, 9)
    expect(f(Date.UTC(1880, 5, 1))).toBeCloseTo(483.9288, 9)
    expect(f(Date.UTC(1950, 5, 1))).toBe(480)
    const g = effectiveOffsetFn(manila, 120.9822, 'zoneLmt', 14.6042)
    expect(g(Date.UTC(1840, 5, 1))).toBe(manila.offset(Date.UTC(1840, 5, 1)))
    expect(effectiveOffsetFn(ianaZone('Europe/Paris'), -4.48628, 'birthplaceLongitude', 48.39029)(Date.UTC(1900, 0, 1))).toBe(9.35) // Brest
  })
  it('civilNoonOffset follows it (Review log 10 date-line shift of a day panchanga)', () => {
    const manila = { name: 'Manila', lat: 14.6042, lon: 120.9822, elevation: 0, tz: 'Asia/Manila' }
    const n = civilNoonOffset(manila, { year: 1840, month: 6, day: 1 }, S)
    expect(n.minutes).toBeCloseTo(483.9288 - 1440, 9)
    expect(n.birthplaceLmt).toBe(true)
    expect(dateLineShift(n.minutes, manila.lon)).toBe(-1)
    const brest = { name: 'Brest', lat: 48.39029, lon: -4.48628, elevation: 0, tz: 'Europe/Paris' }
    expect(civilNoonOffset(brest, { year: 1900, month: 3, day: 10 }, S)).toEqual({ minutes: 9.35, birthplaceLmt: false })
  })
  it('a noon read twice takes the first reading, a noon jumped over the offset after the jump (LM-5 civilNoonOffset, E4b fix round 5)', () => {
    // zdump 2026f Pacific/Apia: "Mon Jul  4 11:26:55 1892 UT = Mon Jul  4 23:59:59 1892 LMT isdst=0 gmtoff=45184", then
    // "Mon Jul  4 11:26:56 1892 UT = Mon Jul  4 00:00:00 1892 LMT isdst=0 gmtoff=-41216": 1892-07-04 12:00 was read
    // twice, first at +45184 s. Coordinates of unknown-time E15-V27.
    const apia = { name: 'Apia', lat: -13.83333, lon: -171.76667, elevation: 0, tz: 'Pacific/Apia' }
    const d = { year: 1892, month: 7, day: 4 }
    expect(civilNoonOffset(apia, d, zoneLmt)).toEqual({ minutes: 45184 / 60, birthplaceLmt: false })
    const b = civilNoonOffset(apia, d, S) // LM-4: 4λ + 1440
    expect(b.minutes).toBeCloseTo(4 * -171.76667 + 1440, 9)
    expect(b.birthplaceLmt).toBe(true)
    expect(dateLineShift(b.minutes, apia.lon)).toBe(1)
    // so the day Pañcāṅga shows the first occurrence's sunrise: E15-V27 (JPL Horizons) 1892-07-03T17:55:02.9Z, within
    // the vector's 60 s; the second occurrence's is 1892-07-04T17:55:07.1Z
    const sr = dayPanchanga('1892-07-04', apia, S).sun.sunrise
    expect(sr).not.toBeNull()
    expect(Math.abs(((sr as number) - utcMsToJd(Date.parse('1892-07-03T17:55:02.9Z'), 'utcToJd').jdUt) * 86400)).toBeLessThan(60)
    // zdump 2026f Pacific/Apia: "Fri Dec 30 09:59:59 2011 UT = Thu Dec 29 23:59:59 2011 -10 isdst=1 gmtoff=-36000", then
    // "Fri Dec 30 10:00:00 2011 UT = Sat Dec 31 00:00:00 2011 +14 isdst=1 gmtoff=50400": 2011-12-30 12:00 was jumped
    // over; the offset after the jump is +14:00 (k 1). Before the fix it was −10:00 (k 0).
    expect(civilNoonOffset(apia, { year: 2011, month: 12, day: 30 }, S)).toEqual({ minutes: 50400 / 60, birthplaceLmt: false })
    expect(civilNoonOffset(apia, { year: 2011, month: 12, day: 30 }, zoneLmt)).toEqual({ minutes: 50400 / 60, birthplaceLmt: false })
  })
})

describe('astro-core §4.4 LM-7, LM-8 under lmtPolicy = zoneLmt', () => {
  it('Vologda 1900 (MMT, unlisted): the zone\'s MMT applied, TIME_LMT_ZONE names it, the alternative offers the birthplace', () => {
    const r = resolveTime(input('Europe/Moscow', 1900, 6, 1, 12, 0, 0, { lat: 59.2239, lon: 39.88398 }), zoneLmt)
    expect(r.offsetSource).toBe('iana-zoneLmt')
    expect(r.offsetMinutes).toBeCloseTo(150 + 17 / 60, 12)
    expect(r.lmtEra).toBe(true)
    expect(r.warnings.map((w) => w.code)).toEqual(['TIME_LMT_ZONE', 'TIME_ZONE_MEAN_TIME_ALTERNATIVE'])
    expect(r.warnings[0]?.message).toBe('Zone MMT +02:30:17 used (a city\'s mean time kept by Europe/Moscow, not the birthplace\'s)')
    expect(r.warnings[0]?.data).toEqual({ offsetMinutes: r.offsetMinutes, zoneAbbr: 'MMT' })
    expect(r.warnings[1]?.message).toBe(
      'MMT (+02:30:17) used, the city mean time that Europe/Moscow then kept; it is not verified as the legal time. If the birth record used local mean time, enter the birthplace\'s +02:39:32 as a fixed offset.',
    )
    expect(r.meanTime).toMatchObject({ abbr: 'MMT', applied: 'zone', legalId: null })
  })
  it('a true LMT line keeps the pre-E4b TIME_LMT_ZONE message', () => {
    const r = resolveTime(input('Asia/Kolkata', 1850, 1, 1, 12, 0, 0, { lon: 88.3639 }), zoneLmt)
    expect(r.warnings.map((w) => [w.code, w.message])).toEqual([
      ['TIME_INDIA_HISTORICAL', expect.any(String)],
      ['TIME_LMT_ZONE', 'Zone Local Mean Time +05:53:28 used (reference city of Asia/Kolkata, not the birthplace)'],
    ])
    expect(r.meanTime).toBeUndefined()
  })
  it('a LEGAL row is the zone\'s offset under either policy, with the same notice', () => {
    const a = resolveTime(input('Europe/Paris', 1900, 3, 10, 8, 0, 0, { lat: 48.39029, lon: -4.48628 }), zoneLmt)
    const b = resolveTime(input('Europe/Paris', 1900, 3, 10, 8, 0, 0, { lat: 48.39029, lon: -4.48628 }), S)
    expect([a.offsetMinutes, a.offsetSource, a.lmtEra]).toEqual([9.35, 'iana', false])
    expect(a.warnings).toEqual(b.warnings)
    expect(a.meanTime).toEqual(b.meanTime)
  })
  it('an overlap at a city-time transition reads each candidate on its own line', () => {
    // Asia/Kolkata 1869-12-31: HMT +5:53:20 → MMT +5:21:10 at 18:06:40Z, the clocks went back 32m10s (zdump -v).
    const r = resolveTime(input('Asia/Kolkata', 1869, 12, 31, 23, 45, 0, { lon: 80.27847 }), mergeCalcSettings({ core: { time: { ambiguityResolution: 'later', indiaHistoricalWarning: false } } }))
    expect(r.status).toBe('ok')
    expect(r.offsetSource).toBe('iana-choice')
    expect(r.offsetMinutes).toBeCloseTo(321 + 10 / 60, 12)
    expect(r.meanTime).toMatchObject({ abbr: 'MMT', applied: 'zone', legalId: null })
    expect(r.warnings.map((w) => w.code)).toEqual(['TIME_AMBIGUOUS'])
    const e = resolveTime(input('Asia/Kolkata', 1869, 12, 31, 23, 45, 0, { lon: 80.27847 }), mergeCalcSettings({ core: { time: { ambiguityResolution: 'earlier', indiaHistoricalWarning: false } } }))
    expect(e.offsetMinutes).toBeCloseTo(353 + 20 / 60, 12)
    expect(e.meanTime).toMatchObject({ abbr: 'HMT', applied: 'zone' })
    expect(e.warnings.map((w) => w.code)).toEqual(['TIME_AMBIGUOUS', 'TIME_ZONE_MEAN_TIME_ALTERNATIVE'])
  })
  it('an unresolved result outside a territory has no LM-8 or LM-10 notes and no meanTime', () => {
    const r = resolveTime(input('Europe/Paris', 1891, 3, 15, 23, 45, 0, { lat: 48.39029, lon: -4.48628 }), S)
    expect(r.status).toBe('nonexistent')
    expect(r.warnings.map((w) => w.code)).toEqual(['TIME_NONEXISTENT'])
    expect(r.meanTime).toBeUndefined()
    expect(r.lmtEra).toBe(false)
  })
})

describe('astro-core §4.7 ZR-1 provenance', () => {
  it('present in zone mode (resolved or not), absent for fixedOffset and lmt', () => {
    const want = { source: 'runtime-icu', version: process.versions.tz }
    expect(resolveTime(input('Asia/Kolkata', 2000, 1, 1, 0, 0), S).zoneRules).toEqual(want)
    expect(resolveTime(input('Europe/London', 1996, 3, 31, 1, 30), S).zoneRules).toEqual(want)
    expect(resolveTime(input('Asia/Kolkata', 2000, 1, 1, 0, 0, 0, { timeMode: 'fixedOffset', fixedOffsetMinutes: 330 }), S).zoneRules).toBeUndefined()
    expect(resolveTime(input('Asia/Kolkata', 2000, 1, 1, 0, 0, 0, { lon: 77, timeMode: 'lmt' }), S).zoneRules).toBeUndefined()
  })
})

describe('astro-core §4.7 ZR-2 TIME_HISTORICAL_ZONE', () => {
  it('message and data name the zone as entered and its runtime zone', () => {
    const r = resolveTime(input('europe/amsterdam', 1937, 1, 15, 12, 0, 0, { lon: 4.88969 }), S)
    const w = r.warnings.find((x) => x.code === 'TIME_HISTORICAL_ZONE')
    expect(w?.severity).toBe('info')
    expect(w?.message).toBe(
      `Before 1970 the runtime's tz data (tzdata ${process.versions.tz}, ICU) gives europe/amsterdam the history of Europe/Brussels. IANA's backzone file keeps a separate, less reliable history for europe/amsterdam; check the time standard on the birth record.`,
    )
    expect(w?.data).toEqual({ zone: 'europe/amsterdam', mainDataZone: 'Europe/Brussels', tzdataVersion: process.versions.tz, source: 'runtime-icu' })
  })
  it('an unresolved result is judged at its earlier candidate, and the notice precedes the gap notice', () => {
    // Europe/Brussels (Amsterdam's runtime history) 1946-05-19 02:00 → 03:00 (zdump -v Europe/Brussels)
    const r = resolveTime(input('Europe/Amsterdam', 1946, 5, 19, 2, 30, 0, { lon: 4.88969 }), S)
    expect(r.status).toBe('nonexistent')
    expect(r.warnings.map((w) => w.code)).toEqual(['TIME_HISTORICAL_ZONE', 'TIME_NONEXISTENT'])
  })
  it('not in fixedOffset or lmt mode', () => {
    expect(resolveTime(input('Europe/Amsterdam', 1937, 1, 15, 12, 0, 0, { timeMode: 'fixedOffset', fixedOffsetMinutes: 19 + 32 / 60 }), S).warnings.map((w) => w.code)).toEqual(['TIME_FIXED_OFFSET'])
    expect(resolveTime(input('Europe/Amsterdam', 1937, 1, 15, 12, 0, 0, { lon: 4.88969, timeMode: 'lmt' }), S).warnings.map((w) => w.code)).toEqual(['TIME_LMT_BIRTHPLACE'])
  })
})

describe('astro-core §4.7 ZR-2 BACKZONE_STANDARD (fix rounds 3–4)', () => {
  const hz = (tz: string, y: number, mo: number, d: number, lon: number): ChartWarning | undefined =>
    resolveTime(input(tz, y, mo, d, 12, 0, 0, { lon }), S).warnings.find((w) => w.code === 'TIME_HISTORICAL_ZONE')
  it('the six names, their TZ-BZ standard offsets, and HST left out', () => {
    // TZ-BZ 2026f: Zone EST -5:00, MST -7:00, WET 0:00 EU, EET 2:00 EU, CET 1:00 C-Eur, MET 1:00 C-Eur; HST -10:00 left out
    // E (fix round 4): the end of the last stretch of 1970–2030 where zdump -v of TZ-BZ's name (zic) and the runtime's Intl
    // offsets of the same name differ by 30 s or more (Node 25.8.1 tz 2026a, Electron 45.6.1 tz 2026e): none for EST, MST,
    // CET and MET; WET 1996-03-31T01:00Z (Lisbon on CET until then), EET 1980-09-28T01:00Z (Athens's changes of 1977–1980).
    // The EU intervals of 1977–1996 are each name's zdump summer lines before E (20; TZ-BZ: Zone WET 0:00 EU WE%sT).
    const iso = (ms: number): string => new Date(ms).toISOString()
    expect(BACKZONE_STANDARD.map((b) => [b.name, b.stdSec / 60, b.summer.length, iso(b.untilMs), b.summerText?.[0] ?? null])).toEqual([
      ['EST', -300, 0, '1970-01-01T00:00:00.000Z', null],
      ['MST', -420, 0, '1970-01-01T00:00:00.000Z', null],
      ['WET', 0, 20, '1996-03-31T01:00:00.000Z', 'European summer time'],
      ['EET', 120, 20, '1980-09-28T01:00:00.000Z', 'European summer time'],
      ['CET', 60, 7, '1970-01-01T00:00:00.000Z', 'Central European summer time'],
      ['MET', 60, 7, '1970-01-01T00:00:00.000Z', 'Central European summer time'],
    ])
    expect(backzoneStandardOf('hst')).toBeNull()
    expect(backzoneStandardOf('cet')?.name).toBe('CET')
    for (const b of BACKZONE_STANDARD) expect(backzoneOf(b.name), b.name).not.toBeNull() // each is a ZR-T1 name
  })
  it('C-Eur summer time: the zdump -v instants of TZ-BZ CET, half-open', () => {
    const cet = backzoneStandardOf('CET')
    if (cet === null) throw new Error('CET')
    const at = (iso: string): number => backzoneStandardOffset(cet, Date.parse(iso))
    expect([at('1916-04-30T21:59:59.999Z'), at('1916-04-30T22:00:00Z'), at('1916-09-30T22:59:59.999Z'), at('1916-09-30T23:00:00Z')]).toEqual([60, 120, 120, 60])
    expect([at('1917-04-16T00:59:59.999Z'), at('1917-04-16T01:00:00Z'), at('1917-09-17T00:59:59.999Z'), at('1917-09-17T01:00:00Z')]).toEqual([60, 120, 120, 60])
    expect([at('1940-04-01T01:00:00Z'), at('1941-12-31T12:00:00Z'), at('1942-11-02T00:59:59.999Z'), at('1942-11-02T01:00:00Z')]).toEqual([120, 120, 120, 60])
    expect([at('1945-09-16T00:59:59.999Z'), at('1945-09-16T01:00:00Z'), at('1950-07-01T00:00:00Z')]).toEqual([120, 60, 60])
  })
  it('EU summer time (fix round 4): the zdump -v instants of TZ-BZ WET and EET, half-open, each at 01:00Z', () => {
    for (const name of ['WET', 'EET']) {
      const b = backzoneStandardOf(name)
      if (b === null) throw new Error(name)
      const std = b.stdSec / 60
      const at = (iso: string): number => backzoneStandardOffset(b, Date.parse(iso)) - std
      // zdump: Sun Apr  3 01:00:00 1977 UT = … WEST/EEST; Sun Sep 25 01:00:00 1977 UT = … WET/EET; Sun Mar 31 01:00:00 1996 UT = … WEST
      expect([at('1976-07-01T00:00:00Z'), at('1977-04-03T00:59:59.999Z'), at('1977-04-03T01:00:00Z'), at('1977-09-25T00:59:59.999Z'), at('1977-09-25T01:00:00Z')], name).toEqual([0, 0, 60, 60, 0])
      expect([at('1980-04-06T00:59:59.999Z'), at('1980-04-06T01:00:00Z'), at('1980-09-28T00:59:59.999Z'), at('1980-09-28T01:00:00Z')], name).toEqual([0, 60, 60, 0])
      expect([at('1995-09-24T00:59:59.999Z'), at('1995-09-24T01:00:00Z'), at('1996-03-31T00:59:59.999Z'), at('1996-03-31T01:00:00Z')], name).toEqual([60, 0, 0, 60])
    }
  })
  it('a warning only where the applied offset is not a reading of the standard clock; never at or after E', () => {
    expect(hz('CET', 1900, 6, 1, 13.41053)?.severity).toBe('warning') // Brussels WET +00:00 vs +01:00
    expect(hz('CET', 1917, 6, 1, 13.41053)?.severity).toBe('info') // Brussels under German time, CEST +02:00 = s
    expect(hz('EST', 1950, 6, 1, -74.00597)?.severity).toBe('info') // Panama EST −05:00 = s
    expect(hz('HST', 1930, 6, 1, -157.85833)?.severity).toBe('info') // −10:30 kept; no offer
    expect(hz('HST', 1930, 6, 1, -157.85833)?.data).not.toHaveProperty('standardOffsetMinutes')
    expect(hz('EST', 1970, 6, 1, -74.00597)).toBeUndefined()
    expect(hz('CET', 1975, 6, 1, 13.41053)).toBeUndefined()
    // fix round 4, WET and EET after 1970 (TZ-MAIN zdump): Lisbon CET +1:00 from 1966-10-02 to 1976-09-26 and from
    // 1992-09-27 to 1996-03-31; Athens EEST +3:00 from 1975-04-11T22:00Z to 1975-11-25T22:00Z; TZ-BZ WET +0:00, EET +2:00
    const wet75 = hz('WET', 1975, 1, 1, -9.1498)
    expect([wet75?.severity, wet75?.data?.['standardOffsetMinutes']]).toEqual(['warning', 0])
    expect(wet75?.message.startsWith("Before 1996-03-31 the runtime's tz data")).toBe(true)
    expect(wet75?.message).toContain('UTC+00:00 (with European summer time, UTC+01:00, from 1977)')
    expect(wet75?.message.endsWith('At this local time that standard time was +00:00: if the birth record used WET, enter +00:00 as a fixed offset.')).toBe(true)
    expect([hz('WET', 1993, 1, 15, -9.1498)?.severity, hz('WET', 1990, 1, 15, -9.1498)?.severity]).toEqual(['warning', 'info']) // 1990: Lisbon WET = s
    const eet75 = hz('EET', 1975, 7, 1, 23.72784)
    expect([eet75?.severity, eet75?.data?.['standardOffsetMinutes']]).toEqual(['warning', 120])
    expect(eet75?.message.startsWith("Before 1980-09-28 the runtime's tz data")).toBe(true)
    expect(hz('WET', 1996, 6, 1, -9.1498)).toBeUndefined() // at or after E
    expect(hz('EET', 1981, 1, 15, 23.72784)).toBeUndefined()
  })
  it('read at the wall time (fix round 4): in a gap of the standard clock the side other than the applied offset is offered (fix of 2026-12-08); in an overlap both readings', () => {
    // TZ-BZ CET zdump: Sun Apr 30 21:59:59 1916 UT = 22:59:59 CET, 22:00:00 UT = Mon May 1 00:00:00 CEST;
    // Mon Apr 1 00:59:59 1940 UT = 01:59:59 CET, 01:00:00 UT = 03:00:00 CEST; Sat Sep 30 23:00:00 1916 UT = Sun Oct 1 00:00:00 CET.
    // The runtime's Brussels: +1:00 at 1916-04-30 23:30 (CEST from 23:00Z) and at 1940-04-01 02:30 (WEST).
    const at = (y: number, mo: number, d: number, h: number, mi: number): TimeResolution => resolveTime(input('CET', y, mo, d, h, mi, 0, { lon: 13.41053 }), S)
    for (const [r, jump] of [
      [at(1916, 4, 30, 23, 30), '1916-04-30 23:00:00 to 1916-05-01 00:00:00'],
      [at(1940, 4, 1, 2, 30), '02:00:00 to 03:00:00'],
    ] as const) {
      expect(r.offsetMinutes).toBe(60)
      const w = r.warnings.find((x) => x.code === 'TIME_HISTORICAL_ZONE')
      expect(w?.severity).toBe('warning')
      expect(w?.message.endsWith(`This local time did not occur in CET (its clocks jumped from ${jump}): if the birth record used CET, enter +02:00 as a fixed offset.`)).toBe(true)
      expect(w?.data).toMatchObject({ standardOffsetMinutes: null, standardReading: 'none', standardBeforeMinutes: 60, standardAfterMinutes: 120 })
    }
    // Brussels changed back at the same instant (zdump: Sat Sep 30 23:00:00 1916 UT = Sun Oct 1 00:00:00 CET): both overlap
    const twice = at(1916, 10, 1, 0, 30)
    expect(twice.status).toBe('ambiguous')
    const w = twice.warnings.find((x) => x.code === 'TIME_HISTORICAL_ZONE')
    expect(w?.message.endsWith('This local time occurred twice in CET, at +02:00 and then at +01:00: if the birth record used CET, choose +02:00 or +01:00.')).toBe(true)
    expect(w?.data).toMatchObject({ standardOffsetMinutes: null, standardReading: 'twice', standardBeforeMinutes: 120, standardAfterMinutes: 60 })
  })
  it('unresolved results carry the offer (fix round 4); a pin is compared at its own offset', () => {
    // Europe/Brussels (CET's runtime history) 1946-05-19 02:00 → 03:00 (zdump -v Europe/Brussels): +1:00 is a candidate
    const gap = resolveTime(input('CET', 1946, 5, 19, 2, 30, 0, { lon: 4.35 }), S)
    expect(gap.status).toBe('nonexistent')
    const gw = gap.warnings.find((w) => w.code === 'TIME_HISTORICAL_ZONE')
    expect(gw?.severity).toBe('warning')
    expect(gw?.message.endsWith('At this local time that standard time was +01:00: if the birth record used CET, choose +01:00.')).toBe(true)
    // Brussels's BMT (+0:17:30, its LMT line's offset) to WET at 1892-05-01T00:00Z: at Berlin the birthplace's mean time
    // (+0:53:38.527) and +0:00 are the candidates; neither is CET
    const amb = resolveTime(input('CET', 1892, 5, 1, 0, 30, 0, { lon: 13.41053 }), S)
    expect(amb.candidates.map((c) => c.offsetMinutes)).toEqual([4 * 13.41053, 0])
    expect(amb.warnings.find((w) => w.code === 'TIME_HISTORICAL_ZONE')?.message.endsWith('if the birth record used CET, enter +01:00 as a fixed offset.')).toBe(true)
    const pin = (o: number): ChartInput => ({ ...input('CET', 1900, 6, 1, 12, 0, 0, { lon: 13.41053 }), pinnedResolution: { offsetMinutes: o, offsetSource: 'iana', tzdataVersion: '2026a' } })
    expect(resolveTime(pin(60), S).warnings.map((w) => [w.code, w.severity])).toEqual([['TIME_HISTORICAL_ZONE', 'info']])
    expect(resolveTime(pin(0), S).warnings.map((w) => [w.code, w.severity])).toEqual([['TIME_HISTORICAL_ZONE', 'warning']])
  })
})

describe('astro-core §4.7 ZR-6 TIME_LEGACY_ZONE_ID (fix round 3)', () => {
  const legacy = (tz: string, timeMode: TimeMode = 'zone'): ChartWarning | undefined =>
    resolveTime(input(tz, 2000, 1, 1, 12, 0, 0, { timeMode, fixedOffsetMinutes: 0 }), S).warnings.find((w) => w.code === 'TIME_LEGACY_ZONE_ID')
  it('every LEGACY_IDS id, in any letter case: a warning naming the id as entered and the zone ICU reads', () => {
    expect(LEGACY_IDS.length).toBe(25)
    for (const [id, zone] of LEGACY_IDS) {
      for (const tz of [id, id.toLowerCase()]) {
        const w = legacy(tz)
        expect(w?.severity, tz).toBe('warning')
        expect(w?.data, tz).toEqual({ id: tz, zone })
        expect(w?.message, tz).toBe(
          `${tz} is a legacy three-letter id, not an IANA zone name: the runtime's ICU data reads it as ${zone}. The same letters can name another zone's time; if ${zone} is not the birthplace's zone, enter the birthplace's IANA zone name.`,
        )
      }
    }
  })
  it('none for tzdb names (EST, MST, HST, CET, UTC, GMT, Asia/Kolkata, Etc/GMT+5), nor in fixedOffset or lmt mode', () => {
    for (const tz of ['EST', 'MST', 'HST', 'CET', 'UTC', 'GMT', 'Asia/Kolkata', 'Etc/GMT+5', 'PRC', 'ROK']) expect(legacy(tz), tz).toBeUndefined()
    expect(legacy('IST', 'fixedOffset')).toBeUndefined()
    expect(legacy('IST', 'lmt')).toBeUndefined()
  })
  it('ZR-5 position 2 (after JULDAY, before INDIA), and kept under a pin (ZR-4)', () => {
    const julday = mergeCalcSettings({ core: { time: { jdConversion: 'julday' } } })
    const delhi = input('IST', 1943, 6, 1, 12, 0, 0, { lat: 28.65195, lon: 77.23149 })
    expect(resolveTime(delhi, julday).warnings.map((w) => w.code)).toEqual(['TIME_JULDAY_LEGACY', 'TIME_LEGACY_ZONE_ID', 'TIME_INDIA_HISTORICAL'])
    const pinned = resolveTime({ ...delhi, pinnedResolution: { offsetMinutes: 330, offsetSource: 'iana', tzdataVersion: '2026a' } }, S)
    expect(pinned.warnings.map((w) => w.code)).toEqual(['TIME_LEGACY_ZONE_ID', 'TIME_INDIA_HISTORICAL'])
    expect(pinned.unpinned?.drift).toBe(true) // ORC-T4: 1943 war time +06:30
  })
})

describe('astro-core §4.7 ZR-3 TIME_ETC_GMT_SIGN', () => {
  const etc = (tz: string): ChartWarning | undefined => resolveTime(input(tz, 2000, 1, 1, 0, 0), S).warnings.find((w) => w.code === 'TIME_ETC_GMT_SIGN')
  it('every Etc/GMT±N (TZ-ETC: +1 … +12, −1 … −14): the POSIX-sign offset, and the other sign only where it exists', () => {
    for (let n = 1; n <= 12; n++) {
      const w = etc(`Etc/GMT+${n}`)
      expect(w?.data).toEqual({ offsetMinutes: -60 * n })
      const h = String(n).padStart(2, '0') // astro-core LM-8 F(m): two-digit hours, no space after UTC (2026-12-09)
      expect(w?.message).toBe(`Etc/GMT+${n} means UTC−${h}:00: IANA Etc/GMT names use the POSIX sign, so "+" is west of Greenwich. For UTC+${h}:00 use Etc/GMT-${n} or a fixed offset.`)
      expect(resolveTime(input(`Etc/GMT+${n}`, 2000, 1, 1, 0, 0), S).offsetMinutes).toBe(-60 * n) // ORC-T3: Etc/GMT+5 → −18 000 s
    }
    for (let n = 1; n <= 14; n++) {
      const w = etc(`Etc/GMT-${n}`)
      expect(w?.data).toEqual({ offsetMinutes: 60 * n })
      const tail = n <= 12 ? `use Etc/GMT+${n} or a fixed offset.` : 'use a fixed offset.'
      const h = String(n).padStart(2, '0')
      expect(w?.message).toBe(`Etc/GMT-${n} means UTC+${h}:00: IANA Etc/GMT names use the POSIX sign, so "+" is west of Greenwich. For UTC−${h}:00 ${tail}`)
    }
  })
  it('nothing for Etc/GMT, Etc/GMT±0, Etc/UTC or other zones; the id is printed in canonical case', () => {
    for (const tz of ['Etc/GMT', 'Etc/GMT+0', 'Etc/GMT-0', 'Etc/GMT0', 'Etc/UTC', 'UTC', 'GMT']) expect(etc(tz), tz).toBeUndefined()
    expect(etc('ETC/GMT-3')?.message.startsWith('Etc/GMT-3 means UTC+03:00')).toBe(true)
  })
})

describe('astro-core §4.7 ZR-5 warning order', () => {
  const julday = mergeCalcSettings({ core: { time: { jdConversion: 'julday' } } })
  it('JULDAY, ETC_GMT, INDIA, HISTORICAL_ZONE, gap/overlap, LMT note, LEGAL, TERRITORY, ALTERNATIVE', () => {
    expect(resolveTime(input('Etc/GMT+5', 2000, 1, 1, 0, 0), julday).warnings.map((w) => w.code)).toEqual(['TIME_JULDAY_LEGACY', 'TIME_ETC_GMT_SIGN'])
    expect(resolveTime(input('Asia/Kolkata', 1850, 1, 1, 12, 0, 0, { lon: 88.3639 }), julday).warnings.map((w) => w.code)).toEqual([
      'TIME_JULDAY_LEGACY',
      'TIME_INDIA_HISTORICAL',
      'TIME_LMT_BIRTHPLACE',
    ])
    expect(resolveTime(input('Europe/Stockholm', 1890, 6, 1, 12, 0, 0, { lon: 18.06871 }), julday).warnings.map((w) => w.code)).toEqual([
      'TIME_JULDAY_LEGACY',
      'TIME_HISTORICAL_ZONE',
      'TIME_LMT_BIRTHPLACE',
    ])
    const brestGap = resolveTime(input('Europe/Paris', 1891, 3, 15, 23, 45, 0, { lat: 48.39029, lon: -4.48628, offsetChoice: 9.35 }), julday)
    expect(brestGap.warnings.map((w) => w.code)).toEqual(['TIME_JULDAY_LEGACY', 'TIME_NONEXISTENT', 'TIME_LEGAL_MEAN_TIME'])
    const vologda = resolveTime(input('Europe/Moscow', 1900, 6, 1, 12, 0, 0, { lon: 39.88398 }), julday)
    expect(vologda.warnings.map((w) => w.code)).toEqual(['TIME_JULDAY_LEGACY', 'TIME_LMT_BIRTHPLACE', 'TIME_ZONE_MEAN_TIME_ALTERNATIVE'])
    const band = resolveTime(input('Europe/Paris', 1900, 6, 1, 12, 0, 0, { lat: 48.75, lon: 6.47 }), julday)
    expect(band.warnings.map((w) => w.code)).toEqual(['TIME_JULDAY_LEGACY', 'TIME_LEGAL_MEAN_TIME', 'TIME_TERRITORY_LEGAL_TIME'])
    const strasbourg = resolveTime(input('Europe/Paris', 1892, 6, 1, 12, 0, 0, { lat: 48.58392, lon: 7.74553 }), julday)
    expect(strasbourg.warnings.map((w) => w.code)).toEqual(['TIME_JULDAY_LEGACY', 'TIME_LMT_BIRTHPLACE', 'TIME_TERRITORY_LEGAL_TIME'])
    // owner ruling 3: the applied legal time has no LMT note
    const applied = resolveTime(input('Europe/Paris', 1900, 6, 1, 12, 0, 0, { lat: 48.58392, lon: 7.74553 }), julday)
    expect(applied.warnings.map((w) => w.code)).toEqual(['TIME_JULDAY_LEGACY', 'TIME_TERRITORY_LEGAL_TIME'])
  })
})

describe('astro-core §4.7 ZR-4 pinnedResolution', () => {
  const pinned = (i: ChartInput, offsetMinutes: number, offsetSource: OffsetSource = 'iana', tzdataVersion = '2019c'): ChartInput => ({
    ...i,
    pinnedResolution: { offsetMinutes, offsetSource, tzdataVersion },
  })
  it('owner ruling 3 never re-resolves a saved chart: a Belfast 1900 chart saved on GMT keeps +00:00, and unpinned says Dublin Mean Time', () => {
    const belfast = input('Europe/London', 1900, 6, 1, 12, 0, 0, { lat: 54.59682, lon: -5.92541 })
    const r = resolveTime(pinned(belfast, 0, 'iana', '2026a'), S)
    expect([r.status, r.offsetMinutes, r.offsetSource, r.utcIso, r.lmtEra]).toEqual(['ok', 0, 'iana', '1900-06-01T12:00:00.000Z', false])
    expect(r.unpinned).toEqual({ offsetMinutes: -1521 / 60, offsetSource: 'territoryLegal', jdUt: resolveTime(belfast, S).jdUt, drift: true })
    expect(r.warnings).toEqual([]) // the line notes (the territory note among them) are not kept under a pin
    // a chart saved under the ruling pins territoryLegal, which validatePin accepts; it is not the LMT era
    const t = resolveTime(pinned(belfast, -1521 / 60, 'territoryLegal', '2026f'), S)
    expect([t.offsetSource, t.lmtEra, t.unpinned?.drift]).toEqual(['territoryLegal', false, false])
  })
  it('ZR-4: the one shared OFFSET_SOURCES list holds the seven sources of astro-core §4.1 step 5 and LM-7, and validatePin accepts each', () => {
    // astro-core §4.7 ZR-4 "one of the seven OffsetSource values (territoryLegal added with owner ruling 3, LM-7)"; the
    // IPC validator missed territoryLegal while it kept its own copy (fix of 2026-12-08)
    expect([...OFFSET_SOURCES].sort()).toEqual(['birthplaceLmt', 'fixedOffset', 'iana', 'iana-choice', 'iana-zoneLmt', 'lmt', 'territoryLegal'])
    const belfast = input('Europe/London', 1900, 6, 1, 12, 0, 0, { lat: 54.59682, lon: -5.92541 })
    for (const src of OFFSET_SOURCES) expect(resolveTime(pinned(belfast, -1521 / 60, src, '2026f'), S).status).toBe('ok')
    let code: string | null = null
    try {
      resolveTime(pinned(belfast, 0, 'territory' as OffsetSource, '2026f'), S)
    } catch (e) {
      code = (e as TimeError).code
    }
    expect(code).toBe('INVALID_INPUT')
  })
  it('the pin equal to today\'s resolution: no drift; the LMT notes are gone, the instant-free notices stay', () => {
    const lyon = input('Europe/Paris', 1890, 6, 1, 12, 0, 0, { lat: 45.74906, lon: 4.84789 })
    const r0 = resolveTime(lyon, S)
    const r = resolveTime(pinned(lyon, r0.offsetMinutes as number, 'birthplaceLmt', process.versions.tz), S)
    expect(r.status).toBe('ok')
    expect(r.jdUt).toBe(r0.jdUt)
    expect(r.lmtEra).toBe(true)
    expect(r.offsetSource).toBe('birthplaceLmt')
    expect(r.unpinned).toEqual({ offsetMinutes: r0.offsetMinutes, offsetSource: 'birthplaceLmt', jdUt: r0.jdUt, drift: false })
    expect(r.warnings).toEqual([])
    expect(r.meanTime).toBeUndefined()
  })
  it('TIME_HISTORICAL_ZONE is judged at the pinned instant', () => {
    // Oslo 1970-01-01 00:30: today +1:00 (1969-12-31T23:30Z, notice); pinned +0:00 (1970-01-01T00:30Z, none)
    const oslo = input('Europe/Oslo', 1970, 1, 1, 0, 30, 0, { lon: 10.74609 })
    expect(resolveTime(oslo, S).warnings.map((w) => w.code)).toEqual(['TIME_HISTORICAL_ZONE'])
    const r = resolveTime(pinned(oslo, 0), S)
    expect(r.warnings).toEqual([])
    expect(r.utcIso).toBe('1970-01-01T00:30:00.000Z')
    expect(r.unpinned?.drift).toBe(true)
    const back = resolveTime(pinned(input('Europe/Oslo', 1970, 1, 1, 1, 0, 0, { lon: 10.74609 }), 120), S)
    expect(back.utcIso).toBe('1969-12-31T23:00:00.000Z')
    expect(back.warnings.map((w) => w.code)).toEqual(['TIME_HISTORICAL_ZONE'])
  })
  it('a stale offsetChoice is dropped from R0; R0 unresolved → unpinned all null, drift', () => {
    const i = pinned(input('Asia/Kolkata', 1942, 5, 14, 23, 30, 0, { lon: 77.23149, offsetChoice: 300 }), 330, 'iana-choice')
    const r = resolveTime(i, S)
    expect(r.offsetMinutes).toBe(330)
    expect(r.utcIso).toBe('1942-05-14T18:00:00.000Z')
    expect(r.unpinned).toEqual({ offsetMinutes: null, offsetSource: null, jdUt: null, drift: true })
    expect(r.warnings.map((w) => w.code)).toEqual(['TIME_INDIA_HISTORICAL'])
    // 1942-05-14 23:30 lies in war time's first span, after Madras time's period, and the place near neither city
    // (astro-core §4.5, C87 and C123)
    expect(r.historicalAlternatives.map((a) => a.label)).toEqual(['IST', 'WarTime', 'LMT'])
    expect(r.candidates.map((c) => [c.offsetMinutes, c.utcIso])).toEqual([[330, '1942-05-14T18:00:00.000Z']])
  })
  it('R0\'s other errors are thrown; an invalid pin is INVALID_INPUT', () => {
    const code = (f: () => unknown): string | null => {
      try {
        f()
        return null
      } catch (e) {
        return e instanceof TimeError ? e.code : 'not a TimeError'
      }
    }
    const delhi = input('Asia/Kolkata', 1943, 6, 1, 12, 0, 0, { lon: 77.23149 })
    expect(code(() => resolveTime(pinned(input('Mars/Olympus', 2000, 1, 1, 0, 0), 0), S))).toBe('INVALID_INPUT')
    expect(code(() => resolveTime(pinned(input('UTC', 1800, 1, 31, 12, 0), 0), S))).toBe('DATE_OUT_OF_RANGE')
    for (const bad of [
      { offsetMinutes: Number.NaN, offsetSource: 'iana', tzdataVersion: 'x' },
      { offsetMinutes: -1440.5, offsetSource: 'iana', tzdataVersion: 'x' },
      { offsetMinutes: 330, offsetSource: 'zone', tzdataVersion: 'x' },
      { offsetMinutes: 330, offsetSource: 'iana', tzdataVersion: 2019 },
    ]) {
      expect(code(() => resolveTime({ ...delhi, pinnedResolution: bad as unknown as ChartInput['pinnedResolution'] }, S)), JSON.stringify(bad)).toBe('INVALID_INPUT')
    }
    expect(code(() => resolveTime(pinned(delhi, 1440), S))).toBeNull()
    expect(code(() => resolveTime(pinned(delhi, -1440), S))).toBeNull()
  })
  it('ignored in lmt mode (as in fixedOffset mode)', () => {
    const r = resolveTime(pinned(input('Asia/Kolkata', 1943, 6, 1, 12, 0, 0, { lon: 77.23149, timeMode: 'lmt' }), 390), S)
    expect(r.offsetSource).toBe('lmt')
    expect(r.unpinned).toBeUndefined()
    expect(r.zoneRules).toBeUndefined()
  })
  it('julday conversion: the pinned instant uses the current conversion and keeps its notice first', () => {
    const julday = mergeCalcSettings({ core: { time: { jdConversion: 'julday' } } })
    const r = resolveTime(pinned(input('Etc/GMT+5', 2000, 1, 1, 0, 0), -300), julday)
    expect(r.jdConversion).toBe('julday')
    expect(r.jdUt).toBe(2451544.5 + 5 / 24)
    expect(r.warnings.map((w) => w.code)).toEqual(['TIME_JULDAY_LEGACY', 'TIME_ETC_GMT_SIGN'])
    expect(r.unpinned?.drift).toBe(false)
  })
})

describe('resolveDerivedClockTime (unknown-time §16 request): no civil-date range check, everything else as resolveTime', () => {
  it('CIVIL_DATE_MAX + 1 00:00:00 resolves; resolveTime refuses it', () => {
    const i = input('Asia/Kolkata', 2399, 12, 1, 0, 0)
    expect(() => resolveTime(i, S)).toThrow(/outside the supported range/)
    const r = resolveDerivedClockTime(i, S)
    expect(r.status).toBe('ok')
    expect(r.utcIso).toBe('2399-11-30T18:30:00.000Z')
    const inRange = input('Asia/Kolkata', 1990, 5, 10, 6, 0)
    expect(resolveDerivedClockTime(inRange, S)).toEqual(resolveTime(inRange, S))
    expect(() => resolveDerivedClockTime(input('UTC', 2001, 2, 29, 0, 0), S)).toThrow(TimeError)
  })
})

describe('astro-core §4.4 LM-10 "Display of other dates" (orchestrator rulings 9, 11 and 13): the birthplace clock of a zone chart', () => {
  // GeoNames cities15000: Belfast 2655984 (54.59682, −5.92541), Strasbourg 2973783 (48.58392, 7.74553), Cork 2965140
  // (51.89797, −8.47061), London 2643743 (51.50853, −0.12574), Kolkata 1275004 (22.56263, 88.36304), Derry 2643736
  // (54.9981, −7.30934), Colmar 3024297 (48.08078, 7.35584); Holyhead about (53.31, −4.63), outside Ireland's ring.
  // 4λ (LM-4): Belfast −23.70164 min (−0:23:42.0984), Strasbourg 30.98212 (0:30:58.9272), Cork −33.88244
  // (−0:33:52.9464), London −0.50296 (−0:00:30.1776), Kolkata 353.45216 (5:53:27.1296), Derry −29.23736 (−0:29:14.2416).
  const belfast = { lat: 54.59682, lon: -5.92541 }
  const strasbourg = { lat: 48.58392, lon: 7.74553 }
  const cork = { lat: 51.89797, lon: -8.47061 }
  const london = { lat: 51.50853, lon: -0.12574 }
  const kolkata = { lat: 22.56263, lon: 88.36304 }
  const derry = { lat: 54.9981, lon: -7.30934 }
  const belfast1900 = input('Europe/London', 1900, 6, 1, 12, 0, 0, belfast)
  const strasbourg1900 = input('Europe/Paris', 1900, 6, 1, 12, 0, 0, strasbourg)
  /** The wall clock time (hh:mm:ss) of `iso` on the descriptor: a fixed segment's offset, or the zone's (runtime ICU). */
  const wallOn = (segments: readonly BirthplaceClockSegment[], iso: string): string => {
    const u = Date.parse(iso)
    const s = clockSegmentAt(segments, u)
    if (s === null) throw new Error('no segment')
    const off = s.kind === 'fixed' ? s.offsetMinutes : ianaZone(s.zone).offset(u)
    return new Date(u + off * 60_000).toISOString().slice(11, 19)
  }
  const fixed = (iso: string | null, offsetMinutes: number): BirthplaceClockSegment => ({
    fromUtcMs: iso === null ? null : Date.parse(iso),
    kind: 'fixed',
    offsetMinutes,
  })
  const zoneFrom = (iso: string | null, zone: string): BirthplaceClockSegment => ({ fromUtcMs: iso === null ? null : Date.parse(iso), kind: 'zone', zone })
  // R8: Belfast's From 1880-08-02T00:00Z + 23.70164 min = 00:23:42.0984Z, the first ms .099; zdump -v Europe/Dublin: DMT
  // gmtoff=-1521, `Sun May 21 02:25:21 1916 UT = Sun May 21 03:00:00 1916 IST isdst=1 gmtoff=2079`, `Sun Oct  1 02:25:21
  // 1916 UT = Sun Oct  1 02:25:21 1916 GMT`, the end of the period (LM-10 table)
  const ireland = (head: BirthplaceClockSegment, from: string, zone = 'Europe/London'): BirthplaceClockSegment[] => [
    head,
    fixed(from, -1521 / 60),
    fixed('1916-05-21T02:25:21Z', 2079 / 60),
    zoneFrom('1916-10-01T02:25:21Z', zone),
  ]
  const belfastClock = ireland(fixed(null, -23.70164), '1880-08-02T00:23:42.099Z')
  // LM-9 item 9: Strasbourg's From 1893-04-01T00:00Z − 30.98212 min = 1893-03-31T23:29:01.0728Z, the first ms .073;
  // zdump -v Europe/Berlin CEST (gmtoff=7200) 1916-04-30T22:00Z … 1916-09-30T23:00Z, 1917-04-16T01:00Z …
  // 1917-09-17T01:00Z, 1918-04-15T01:00Z … 1918-09-16T01:00Z; the Armistice 1918-11-11T11:00Z (LM-9 item 9)
  const german: BirthplaceClockSegment[] = [
    fixed('1893-03-31T23:29:01.073Z', 60),
    fixed('1916-04-30T22:00:00Z', 120),
    fixed('1916-09-30T23:00:00Z', 60),
    fixed('1917-04-16T01:00:00Z', 120),
    fixed('1917-09-17T01:00:00Z', 60),
    fixed('1918-04-15T01:00:00Z', 120),
    fixed('1918-09-16T01:00:00Z', 60),
    zoneFrom('1918-11-11T11:00:00Z', 'Europe/Paris'),
  ]
  const strasbourgClock = [fixed(null, 30.98212), ...german]

  it('Belfast 1900: Belfast mean time, then Dublin time from 00:00 of Belfast mean time on 1880-08-02 to 1916-10-01T02:25:21Z, then Europe/London', () => {
    const r = resolveChartTime(belfast1900, S)
    expect(r.offsetSource).toBe('territoryLegal')
    expect(r.birthplaceClock).toEqual(belfastClock)
    const clock = r.birthplaceClock ?? []
    // 1910-06-01T12:00Z on DMT (gmtoff=-1521): 11:34:39; 1930-07-01T12:00Z in BST (zdump -v Europe/London: `Sun Apr 13
    // 02:00:00 1930 UT = Sun Apr 13 03:00:00 1930 BST isdst=1 gmtoff=3600` … `Sun Oct  5 02:00:00 1930 UT`): 13:00:00
    expect(wallOn(clock, '1910-06-01T12:00:00Z')).toBe('11:34:39')
    expect(wallOn(clock, '1930-07-01T12:00:00Z')).toBe('13:00:00')
    expect(wallOn(clock, '1916-07-01T12:00:00Z')).toBe('12:34:39') // IST
    // ruling 11: before From the chart's own clock model (LM-5 under birthplaceLongitude), Belfast's mean time 4λ =
    // −0:23:42.0984, not the zone's GMT: 1870-06-01T12:00Z is 11:36:17.9016
    expect(wallOn(clock, '1870-06-01T12:00:00Z')).toBe('11:36:17')
    expect(wallOn(clock, '1880-08-02T00:23:42Z')).toBe('23:59:59') // just before From: 23:59:59.9016 Belfast mean time
    expect(wallOn(clock, '1880-08-02T00:23:42.099Z')).toBe('23:58:21') // From's first ms on DMT
  })
  it('Strasbourg 1900: Strasbourg mean time, German time from 00:00 of Strasbourg mean time on 1893-04-01 to the Armistice, then Europe/Paris', () => {
    const r = resolveChartTime(strasbourg1900, S)
    expect(r.offsetSource).toBe('territoryLegal')
    expect(r.birthplaceClock).toEqual(strasbourgClock)
    const clock = r.birthplaceClock ?? []
    // 1917-07-01T12:00Z in German summer time (zdump -v Europe/Berlin: `Mon Apr 16 01:00:00 1917 UT = Mon Apr 16 03:00:00
    // 1917 CEST isdst=1 gmtoff=7200` … `Mon Sep 17 01:00:00 1917 UT`): 14:00:00; 1925-07-01T12:00Z in Paris summer time
    // (zdump -v Europe/Paris: `Sat Apr  4 23:00:00 1925 UT = Sun Apr  5 00:00:00 1925 WEST isdst=1 gmtoff=3600` … `Sat
    // Oct  3 23:00:00 1925 UT`): 13:00:00
    expect(wallOn(clock, '1917-07-01T12:00:00Z')).toBe('14:00:00')
    expect(wallOn(clock, '1925-07-01T12:00:00Z')).toBe('13:00:00')
    // ruling 11: 1880-06-01T12:00Z on Strasbourg mean time, not Paris's LMT (+0:09:21): 12:30:58.9272
    expect(wallOn(clock, '1880-06-01T12:00:00Z')).toBe('12:30:58')
  })
  it('the chart result carries the same descriptor; unknown time and iṣṭakāla on the legal clock carry it too', () => {
    const r = resolveChartTime(belfast1900, S)
    expect(computeChart(belfast1900, S).time.birthplaceClock).toEqual(r.birthplaceClock)
    const unknown = resolveChartTime({ ...belfast1900, timeKnown: false }, S)
    expect(unknown.offsetSource).toBe('territoryLegal')
    expect(unknown.birthplaceClock).toEqual(r.birthplaceClock)
    const ishtakala = resolveChartTime({ ...belfast1900, timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: 1900, month: 6, day: 1 }, ghati: 15, vighati: 0 } }, S)
    expect(ishtakala.offsetSource).toBe('territoryLegal')
    expect(ishtakala.birthplaceClock).toEqual(r.birthplaceClock)
    // the zone id does not decide (LM-10: `runtimeZoneOf`): GB, the chart's zone, is what the descriptor names
    expect(resolveChartTime({ ...belfast1900, place: { ...belfast1900.place, tz: 'GB' } }, S).birthplaceClock?.at(-1)).toEqual(
      zoneFrom('1916-10-01T02:25:21Z', 'GB'),
    )
  })
  it('ruling 11: an LMT-era birth carries the clock too: mean time until the zone\'s first standard time, then the zone (zdump -v)', () => {
    // London 1840-01-12 12:00 (birthplaceLmt): zdump -v Europe/London `Wed Dec  1 00:01:14 1847 UT = Tue Nov 30
    // 23:59:59 1847 LMT … gmtoff=-75`, so GMT from 1847-12-01T00:01:15Z; 1900-06-01T12:00Z on GMT is 12:00:00
    const lon1840 = resolveChartTime(input('Europe/London', 1840, 1, 12, 12, 0, 0, london), S)
    expect([lon1840.offsetSource, lon1840.utcIso]).toEqual(['birthplaceLmt', '1840-01-12T12:00:30.178Z'])
    expect(lon1840.birthplaceClock).toEqual([fixed(null, -0.50296), zoneFrom('1847-12-01T00:01:15Z', 'Europe/London')])
    expect(wallOn(lon1840.birthplaceClock ?? [], '1840-01-12T12:00:30.178Z')).toBe('12:00:00') // the birth
    expect(wallOn(lon1840.birthplaceClock ?? [], '1900-06-01T12:00:00Z')).toBe('12:00:00')
    // Kolkata 1850-01-12 12:00 (birthplaceLmt): zdump -v Asia/Kolkata `Tue Jun 27 18:06:32 1854 UT = Tue Jun 27 23:59:52
    // 1854 HMT … gmtoff=21200`, `Fri Dec 31 18:06:40 1869 UT = … MMT … gmtoff=19270`, `Sun Dec 31 18:38:50 1905 UT = Mon
    // Jan  1 00:08:50 1906 IST isdst=0 gmtoff=19800`: 1890-06-01T12:00Z on MMT (+5:21:10) is 17:21:10, 1950-06-01T12:00Z
    // on IST (+5:30) 17:30:00
    const kol1850 = resolveChartTime(input('Asia/Kolkata', 1850, 1, 12, 12, 0, 0, kolkata), S)
    expect(kol1850.offsetSource).toBe('birthplaceLmt')
    expect(kol1850.birthplaceClock).toEqual([fixed(null, 353.45216), zoneFrom('1854-06-27T18:06:32Z', 'Asia/Kolkata')])
    expect(wallOn(kol1850.birthplaceClock ?? [], '1890-06-01T12:00:00Z')).toBe('17:21:10')
    expect(wallOn(kol1850.birthplaceClock ?? [], '1950-06-01T12:00:00Z')).toBe('17:30:00')
    // Kolkata 1863-01-12 12:00 is on HMT (+5:53:20, a city mean time that is not the LMT line's offset, LM-T1 #61): not an
    // LMT-era birth and no territory. Ruling 13: a daśā can have begun up to L = 8400 d before it (06:06:40Z − 8400 d =
    // 1840-01-13T06:06:40Z, before the LMT end 1854-06-27T18:06:32Z), so it carries Kolkata 1850's clock; 1890 and 1950
    // read as on the zone (MMT, IST). Until ruling 13 it had none, and a daśā period begun before 1854-06-27 showed on
    // Kolkata's LMT line (+5:53:28)
    const kol1863 = resolveChartTime(input('Asia/Kolkata', 1863, 1, 12, 12, 0, 0, kolkata), S)
    expect([kol1863.offsetSource, kol1863.offsetMinutes, kol1863.lmtEra]).toEqual(['iana', 21200 / 60, false])
    expect(kol1863.birthplaceClock).toEqual(kol1850.birthplaceClock)
    expect(wallOn(kol1863.birthplaceClock ?? [], '1890-06-01T12:00:00Z')).toBe('17:21:10')
    expect(wallOn(kol1863.birthplaceClock ?? [], '1950-06-01T12:00:00Z')).toBe('17:30:00')
    // Kolkata 1880-01-12 12:00 (MMT, `iana`): 06:38:50Z − 8400 d = 1857-01-12T06:38:50Z (Python datetime), after the LMT
    // era: no descriptor, its dates on the zone
    const kol1880 = resolveChartTime(input('Asia/Kolkata', 1880, 1, 12, 12, 0, 0, kolkata), S)
    expect([kol1880.offsetSource, kol1880.offsetMinutes, 'birthplaceClock' in kol1880]).toEqual(['iana', 19270 / 60, false])
    expect(ianaZone('Asia/Kolkata').offset(Date.parse('1890-06-01T12:00:00Z'))).toBe(19270 / 60)
    expect(ianaZone('Asia/Kolkata').offset(Date.parse('1950-06-01T12:00:00Z'))).toBe(19800 / 60)
    // Belfast 1870-06-01 12:00 (birthplaceLmt, before the Act): the same clock as Belfast 1900; 1900 on DMT, 1930 on BST
    const bel1870 = resolveChartTime(input('Europe/London', 1870, 6, 1, 12, 0, 0, belfast), S)
    expect([bel1870.offsetSource, bel1870.utcIso]).toEqual(['birthplaceLmt', '1870-06-01T12:23:42.099Z'])
    expect(bel1870.birthplaceClock).toEqual(belfastClock)
    expect(wallOn(bel1870.birthplaceClock ?? [], '1870-06-01T12:23:42.099Z')).toBe('12:00:00') // the birth
    expect(wallOn(bel1870.birthplaceClock ?? [], '1900-06-01T12:00:00Z')).toBe('11:34:39')
    expect(wallOn(bel1870.birthplaceClock ?? [], '1930-07-01T12:00:00Z')).toBe('13:00:00')
    // Strasbourg 1892 (birthplaceLmt): the same clock as Strasbourg 1900
    expect(resolveChartTime(input('Europe/Paris', 1892, 6, 1, 12, 0, 0, strasbourg), S).birthplaceClock).toEqual(strasbourgClock)
  })
  it('ruling 11: a birth at a territory birthplace off the legal clock carries the territory\'s clock too, whatever its zone id', () => {
    // Belfast 1920 (iana), Belfast 1916-10-01 02:40 on +0:00 (iana-choice, 02:40Z, after Until): the Belfast clock
    for (const r of [
      resolveChartTime(input('Europe/London', 1920, 6, 1, 12, 0, 0, belfast), S),
      resolveChartTime(input('Europe/London', 1916, 10, 1, 2, 40, 0, { ...belfast, offsetChoice: 0 }), S),
    ]) {
      expect(['iana', 'iana-choice']).toContain(r.offsetSource)
      expect(r.birthplaceClock).toEqual(belfastClock)
    }
    // an iṣṭakāla counted from a sunrise on German time with the birth after the Armistice (Strasbourg 1918-11-11, 12
    // ghaṭī: the sunrise about 06:35Z, the birth about 11:23Z, after 11:00Z): the Strasbourg clock
    const ik = resolveChartTime(
      { ...input('Europe/Paris', 1918, 11, 11, 12, 0, 0, strasbourg), timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: 1918, month: 11, day: 11 }, ghati: 12, vighati: 0 } },
      S,
    )
    expect([ik.offsetSource, ik.birthplaceClock]).toEqual(['iana', strasbourgClock])
    expect(ik.warnings.find((w) => w.code === 'TIME_TERRITORY_LEGAL_TIME')?.message).toMatch(
      /: the iṣṭakāla gives the sunrise on German time \(UTC\+01:00\) and the birth on France's time \(UTC\+00:00\)\.$/,
    )
    // ruling 11 (ruling 8 "everywhere in Ireland"): Cork under Europe/Dublin and its link Eire keeps Cork mean time until
    // Cork's From, 1880-08-02T00:00Z + 33.88244 min = 00:33:52.9464Z (first ms .947), then the zone, whose DMT row starts
    // there (R8); under GB-Eire (a link to Europe/London) the Irish territory's clock
    for (const tz of ['Europe/Dublin', 'Eire']) {
      const r = resolveChartTime(input(tz, 1900, 6, 1, 12, 0, 0, cork), S)
      expect([r.offsetSource, r.offsetMinutes]).toEqual(['iana', -1521 / 60])
      expect(r.birthplaceClock).toEqual([fixed(null, -33.88244), zoneFrom('1880-08-02T00:33:52.947Z', tz)])
      expect(wallOn(r.birthplaceClock ?? [], '1870-06-01T12:00:00Z')).toBe('11:26:07') // 12:00 − 0:33:52.9464
      expect(wallOn(r.birthplaceClock ?? [], '1910-06-01T12:00:00Z')).toBe('11:34:39') // DMT
    }
    const gbEire = resolveChartTime(input('GB-Eire', 1870, 6, 1, 12, 0, 0, cork), S)
    expect(gbEire.birthplaceClock).toEqual(ireland(fixed(null, -33.88244), '1880-08-02T00:33:52.947Z', 'GB-Eire'))
  })
  it('ruling 11 under zoneLmt: before From the zone\'s LMT line and standard time (the zone), never the birthplace\'s mean time', () => {
    // Belfast 1870 (iana-zoneLmt: GMT): Europe/London until From, Dublin time, Europe/London
    const bel = resolveChartTime(input('Europe/London', 1870, 6, 1, 12, 0, 0, belfast), zoneLmt)
    expect([bel.offsetSource, bel.offsetMinutes]).toEqual(['iana-zoneLmt', 0])
    expect(bel.birthplaceClock).toEqual(ireland(zoneFrom(null, 'Europe/London'), '1880-08-02T00:23:42.099Z'))
    expect(wallOn(bel.birthplaceClock ?? [], '1870-06-01T12:00:00Z')).toBe('12:00:00')
    // Strasbourg 1892 (iana-zoneLmt: PMT +0:09:21): Europe/Paris until From, German time, Europe/Paris
    const sbg = resolveChartTime(input('Europe/Paris', 1892, 6, 1, 12, 0, 0, strasbourg), zoneLmt)
    expect([sbg.offsetSource, sbg.offsetMinutes]).toEqual(['iana-zoneLmt', 561 / 60])
    expect(sbg.birthplaceClock).toEqual([zoneFrom(null, 'Europe/Paris'), ...german])
    // London 1840 (iana-zoneLmt): the zone at every instant, so no descriptor
    const lon = resolveChartTime(input('Europe/London', 1840, 1, 12, 12, 0, 0, london), zoneLmt)
    expect([lon.offsetSource, 'birthplaceClock' in lon]).toEqual(['iana-zoneLmt', false])
  })
  it("ruling 11: a birth after the LMT era whose resolution reports an instant in it carries the clock (an unknown time's window, an iṣṭakāla's sunrise)", () => {
    // Buffalo (GN 5110629: 42.88645, −78.87837), 4λ = −315.51348 min (−5:15:30.8088). zdump -v America/New_York: `Sun Nov
    // 18 16:59:59 1883 UT = Sun Nov 18 12:03:57 1883 LMT isdst=0 gmtoff=-17762`, `Sun Nov 18 17:00:00 1883 UT = Sun Nov
    // 18 12:00:00 1883 EST isdst=0 gmtoff=-18000`: the chart's clock model is Buffalo's mean time until 17:00:00Z, then EST
    const buffalo = { lat: 42.88645, lon: -78.87837 }
    const buffaloClock = [fixed(null, -315.51348), zoneFrom('1883-11-18T17:00:00Z', 'America/New_York')]
    const nyLmt = -17762 / 60
    // unknown time on 1883-11-18: the noon is EST's 12:00:00 (17:00:00Z: `iana`, not the LMT era), but the window starts
    // at 00:00:00 of Buffalo's mean time, 00:00 + 5:15:30.8088 = 05:15:30.8088Z (UT-2), which the views show as
    // 00:00:00, not as New York's LMT (−4:56:02) reads it, 00:19:28; it ends at 00:00 EST of the 19th (05:00:00Z)
    const unknown = { ...input('America/New_York', 1883, 11, 18, 12, 0, 0, buffalo), timeKnown: false }
    const ut = resolveChartTime(unknown, S)
    expect([ut.offsetSource, ut.utcIso, ut.lmtEra]).toEqual(['iana', '1883-11-18T17:00:00.000Z', false])
    expect(ut.birthplaceClock).toEqual(buffaloClock)
    expect(computeChart(unknown, S).time.birthplaceClock).toEqual(buffaloClock)
    const data = ut.warnings[0]?.data ?? {}
    const start = new Date(instantMs(Number(data['windowStartJdUt']))).toISOString()
    const end = new Date(instantMs(Number(data['windowEndJdUt']))).toISOString()
    expect([start, end]).toEqual(['1883-11-18T05:15:30.809Z', '1883-11-19T05:00:00.000Z'])
    expect([wallOn(buffaloClock, start), wallOn(buffaloClock, end), wallOn(buffaloClock, '1883-11-18T17:00:00Z')]).toEqual(['00:00:00', '00:00:00', '12:00:00'])
    expect(ianaZone('America/New_York').offset(Date.parse(start))).toBe(nyLmt) // the zone's own reading there: 00:19:28
    // the next day's window is on EST from end to end (1883-11-19T05:00:00Z to 11-20T05:00:00Z): no instant it reports is
    // in the LMT era, which gave no descriptor until ruling 13; now a daśā can have begun up to 8400 d before its noon, in
    // the LMT era, so it carries the same clock
    const next = resolveChartTime({ ...input('America/New_York', 1883, 11, 19, 12, 0, 0, buffalo), timeKnown: false }, S)
    expect([next.offsetSource, next.birthplaceClock]).toEqual(['iana', buffaloClock])
    // under zoneLmt the model is the zone at every instant (New York's LMT, then EST): no descriptor. The zone read 12:00:00
    // twice, at 16:56:02Z (LMT, 12:00:00 + 4:56:02) and at 17:00:00Z (EST); the noon is the first (`iana-zoneLmt`)
    const utZone = resolveChartTime(unknown, zoneLmt)
    expect([utZone.offsetSource, utZone.utcIso, 'birthplaceClock' in utZone]).toEqual(['iana-zoneLmt', '1883-11-18T16:56:02.000Z', false])
    // iṣṭakāla 20 ghaṭī after the sunrise of 1883-11-18 (mean ghaṭī of 24 min): the sunrise 12:16:24.196Z is in the LMT
    // era, the birth 8 h later (20:16:24.196Z) on EST. The oracle's independent resolver (oracle/py/timeinput.py
    // `resolve`, pyswisseph, offset −300 at the birth and 4λ at the sunrise) gives that sunrise, the next one
    // 1883-11-19T12:17:39.864Z, and "after the sunrise of 1883-11-18 at 07:00:53 (UTC−05:15:31)". Every view now shows the
    // sunrise at 07:00:53, as the message does (New York's LMT would read 07:20:22), and the birth at 15:16:24 EST.
    const ikInput: ChartInput = {
      ...input('America/New_York', 1883, 11, 18, 12, 0, 0, buffalo),
      timeMode: 'ishtakala',
      ishtakala: { vedicDayDate: { year: 1883, month: 11, day: 18 }, ghati: 20, vighati: 0 },
    }
    const ik = resolveChartTime(ikInput, S)
    expect([ik.offsetSource, ik.offsetMinutes, ik.lmtEra]).toEqual(['iana', -300, false])
    expect(ik.birthplaceClock).toEqual(buffaloClock)
    expect(computeChart(ikInput, S).time.birthplaceClock).toEqual(buffaloClock)
    const sunrise = instantMs(ik.ishtakala?.sunriseJdUt ?? NaN)
    expect(Math.abs(sunrise - Date.parse('1883-11-18T12:16:24.196Z'))).toBeLessThanOrEqual(1)
    expect(wallOn(buffaloClock, new Date(sunrise).toISOString())).toBe('07:00:53')
    expect(new Date(sunrise + nyLmt * 60_000).toISOString().slice(11, 19)).toBe('07:20:22')
    expect(ik.warnings.find((w) => w.code === 'TIME_ISHTAKALA_RESOLVED')?.message).toContain('after the sunrise of 1883-11-18 at 07:00:53 (UTC−05:15:31)')
    expect(wallOn(buffaloClock, ik.utcIso ?? '')).toBe('15:16:24')
    // an iṣṭakāla counted from the sunrise of the 19th (on EST from sunrise to sunrise): no descriptor until ruling 13; now
    // the same clock (its daśās can have begun in the LMT era)
    const ik19 = resolveChartTime({ ...ikInput, ishtakala: { vedicDayDate: { year: 1883, month: 11, day: 19 }, ghati: 20, vighati: 0 } }, S)
    expect([ik19.offsetSource, ik19.birthplaceClock]).toEqual(['iana', buffaloClock])
  })
  it('ruling 13: the look-back bound L (dashas §1.4 MAX_PRE_BIRTH_PERIOD_DAYS, which resolveChartTime uses) is 21 years of 400 days', () => {
    // dashas §2.2, §3, §4.2: a first mahādaśā begins elapsed × years daśā years before the birth (elapsed < 1); Cara's at
    // the birth (§5.2). Largest table entries: Aṣṭottarī Venus 21 (BPHS 46.17–20, "6, 15, 8, 17, 10, 19, 12 and 21"),
    // Viṃśottarī Venus 20 (BPHS 46.15), Yoginī Saṅkaṭā 8 (BPHS 46.195–199). The longest daśā year: `custom` at the
    // schema's maximum, 400 d (dashas §0.3, "number 300 … 400"). 21 × 400 = 8400 d.
    expect(MAX_PRE_BIRTH_PERIOD_DAYS).toBe(8400)
    // Executed: a Moon just inside the end of the Venus arc (Aṣṭottarī: Kṛttikā, Rohiṇī, Mṛgaśiras = 26°40′ … 66°40′,
    // dashas §4.2 arc27; Viṃśottarī: Bharaṇī 13°20′ … 26°40′, §2.1), elapsed ≈ 1, under each year model. Every first
    // period begins at most L before the birth, and under `custom` 400 d within a day of it (the bound is tight).
    const jd = 2451545 // 2000-01-01T12:00Z
    const signs = Object.fromEntries(PLANET_IDS.map((p) => [p, 0])) as unknown as Record<PlanetId, SignIndex>
    const calendarZone = { kind: 'fixed' as const, offsetMinutes: 0 }
    for (const yearLength of ['custom', 'calendarYear', 'trueSolarSidereal', 'sidereal', 'savana'] as const) {
      const st = mergeCalcSettings({ dasha: { dasha: { yearLength, customYearDays: 400 } } })
      const eph = seDashaEphemeris(st)
      const ash = ashtottari({ jdBirthUt: jd, moonLon: 66.6666, lagnaSign: 0, signs, calendarZone }, st, eph, 1)
      const vim = vimshottari({ jdBirthUt: jd, moonLon: 26.6666, lagnaLon: 0, calendarZone }, st, eph, 1)
      const [a, v] = [ash.periods[0], vim.periods[0]]
      expect([a?.key, v?.key]).toEqual(['Ve', 'Ve'])
      for (const p of [a, v]) expect(jd - (p?.startJdUt ?? NaN), yearLength).toBeLessThanOrEqual(MAX_PRE_BIRTH_PERIOD_DAYS)
      if (yearLength === 'custom') expect(jd - (a?.startJdUt ?? NaN)).toBeGreaterThan(MAX_PRE_BIRTH_PERIOD_DAYS - 1)
    }
  })
  it('ruling 13: a clock-time birth after the LMT era carries the clock when a daśā can have begun in it (zdump -v, GN 4λ)', () => {
    const at = (r: TimeResolution, iso: string): string => wallOn(r.birthplaceClock ?? [], iso)
    const onZone = (zone: string, iso: string): string => {
      const ms = Date.parse(iso)
      return new Date(ms + ianaZone(zone).offset(ms) * 60_000).toISOString().slice(11, 19)
    }
    /** The reading of `ms` on a fixed offset typed here (a birthplace's 4λ from GN): the views' arithmetic, display §9.6.0. */
    const onOffset = (ms: number, offsetMinutes: number): string => new Date(ms + offsetMinutes * 60_000).toISOString().slice(11, 19)
    const iso = (ms: number): string => new Date(ms).toISOString()
    // The daśā and pañcāṅga instants are the engine's; none is pinned (an expected value never comes from the code under
    // test). Each is checked against the oracle's within the ΔT distance (astro-core Review log "Ruling 13", ΔT note), to
    // lie before the zone's LMT end (zdump), and to read on the birthplace's mean time, its UTC + the 4λ typed here. The
    // readings worked by hand are asserted at literal instants: they test the clock.
    // Ottawa (GN 6094817: 45.41117, −75.69812), 4λ = −302.79248 min (−5:02:47.5488). zdump -v America/Toronto: `Tue Jan  1
    // 05:17:31 1895 UT = Mon Dec 31 23:59:59 1894 LMT isdst=0 gmtoff=-19052`, `Tue Jan  1 05:17:32 1895 UT = Tue Jan  1
    // 00:17:32 1895 EST isdst=0 gmtoff=-18000`. The birth 1895-01-01 12:00 EST = 17:00:00Z
    const ottawa = input('America/Toronto', 1895, 1, 1, 12, 0, 0, { lat: 45.41117, lon: -75.69812 })
    const ott = resolveChartTime(ottawa, S)
    expect([ott.offsetSource, ott.utcIso, ott.lmtEra]).toEqual(['iana', '1895-01-01T17:00:00.000Z', false])
    expect(ott.birthplaceClock).toEqual([fixed(null, -302.79248), zoneFrom('1895-01-01T05:17:32Z', 'America/Toronto')])
    const ottChart = computeChart(ottawa, S)
    expect(ottChart.time.birthplaceClock).toEqual(ott.birthplaceClock) // the resolveTime channel and the chart agree
    // Its Viṃśottarī MD 1 (Rāhu): the oracle (oracle/py/dashas.py `vimshottari_mds`, pyswisseph 2.10.03) gives
    // 1877-06-01T21:49:34.098Z, and the engine's start lies within 120 s of it (21:48:32.707Z at the time of writing, 61 s
    // earlier: ΔT at the birth is 0.0105 s from SE 2.10.04's, the Moon 1.44e-6° from the engine's, which Rāhu's 18-year
    // balance turns into 61 s). At 21:48:32.707Z the chart's clock (Ottawa mean time) reads 21:48:32.707 − 5:02:47.549 =
    // 16:45:45; Toronto's LMT line, where the views read it before ruling 13, 21:48:32.707 − 5:17:32 = 16:31:00
    const md1 = instantMs(ottChart.dashas.vimshottari.periods[0]?.startJdUt ?? NaN)
    expect(Math.abs(md1 - Date.parse('1877-06-01T21:49:34.098Z'))).toBeLessThan(120_000)
    expect(md1).toBeLessThan(Date.parse('1895-01-01T05:17:32Z'))
    expect(at(ott, iso(md1))).toBe(onOffset(md1, -302.79248))
    expect([at(ott, '1877-06-01T21:48:32.707Z'), onZone('America/Toronto', '1877-06-01T21:48:32.707Z')]).toEqual(['16:45:45', '16:31:00'])
    // the birth's nakṣatra (Śatabhiṣā): the oracle (panchanga.py `transition_before`) gives 1894-12-31T14:32:21.665Z, the
    // engine 14:32:21.655Z: 14:32:21.665 − 5:02:47.5488 = 09:29:34 on Ottawa mean time, not 14:32:21.665 − 5:17:32 =
    // 09:14:49 (Toronto's LMT)
    const nak = instantMs(ottChart.panchanga.nakshatra.start)
    expect(Math.abs(nak - Date.parse('1894-12-31T14:32:21.665Z'))).toBeLessThan(900)
    expect(at(ott, iso(nak))).toBe(onOffset(nak, -302.79248))
    expect([at(ott, '1894-12-31T14:32:21.665Z'), onZone('America/Toronto', '1894-12-31T14:32:21.665Z')]).toEqual(['09:29:34', '09:14:49'])
    // under zoneLmt the model is the zone at every instant (Toronto's LMT, then EST): no descriptor
    expect('birthplaceClock' in resolveChartTime(ottawa, zoneLmt)).toBe(false)

    // Tokyo (GN 1850147: 35.6895, 139.69171), 4λ = 558.76684 min (+9:18:46.0104). zdump -v Asia/Tokyo: `Sat Dec 31
    // 14:59:59 1887 UT = Sun Jan  1 00:18:58 1888 LMT isdst=0 gmtoff=33539`, `Sat Dec 31 15:00:00 1887 UT = Sun Jan  1
    // 00:00:00 1888 JST isdst=0 gmtoff=32400`. 1888-01-02 12:00 JST = 03:00:00Z. MD 1 (Mercury): the oracle 02:31:54.476Z,
    // the engine within 120 s (1880-01-21T02:30:30.424Z at the time of writing, 84 s earlier: ΔT 0.0134 s apart at the
    // birth, a Moon of 13.5°/day, Mercury's 17 years). At 02:30:30.424Z: 02:30:30.424 + 9:18:46.0104 = 11:49:16 on Tokyo
    // mean time, not 02:30:30.424 + 9:18:59 = 11:49:29 (Tokyo's LMT)
    const tokyo = input('Asia/Tokyo', 1888, 1, 2, 12, 0, 0, { lat: 35.6895, lon: 139.69171 })
    const tok = resolveChartTime(tokyo, S)
    expect([tok.offsetSource, tok.utcIso]).toEqual(['iana', '1888-01-02T03:00:00.000Z'])
    expect(tok.birthplaceClock).toEqual([fixed(null, 558.76684), zoneFrom('1887-12-31T15:00:00Z', 'Asia/Tokyo')])
    const tokChart = computeChart(tokyo, S)
    expect(tokChart.time.birthplaceClock).toEqual(tok.birthplaceClock)
    const tmd1 = instantMs(tokChart.dashas.vimshottari.periods[0]?.startJdUt ?? NaN)
    expect(Math.abs(tmd1 - Date.parse('1880-01-21T02:31:54.476Z'))).toBeLessThan(120_000)
    expect(tmd1).toBeLessThan(Date.parse('1887-12-31T15:00:00Z'))
    expect(at(tok, iso(tmd1))).toBe(onOffset(tmd1, 558.76684))
    expect([at(tok, '1880-01-21T02:30:30.424Z'), onZone('Asia/Tokyo', '1880-01-21T02:30:30.424Z')]).toEqual(['11:49:16', '11:49:29'])

    // Buffalo 1883-11-18 15:00 EST (20:00:00Z, `iana`): a clock time after New York's LMT end (17:00:00Z), whose own
    // resolution reports only the birth. Its Vedic day's sunrise (oracle panchanga.py `sunrise_before`:
    // 12:16:24.196Z) reads 07:00:53 on Buffalo mean time (12:16:24.196 − 5:15:30.8088), not 07:20:22 (New York's LMT
    // −4:56:02); its tithi (Kṛṣṇa 5) began at the oracle's 1883-11-18T04:08:17.818Z (the engine within 900 ms), on the 17th
    // at 22:52:47 Buffalo mean time (04:08:17.818 − 5:15:30.8088), not 23:12:15 (New York's LMT)
    const buffalo = input('America/New_York', 1883, 11, 18, 15, 0, 0, { lat: 42.88645, lon: -78.87837 })
    const buf = resolveChartTime(buffalo, S)
    expect([buf.offsetSource, buf.utcIso]).toEqual(['iana', '1883-11-18T20:00:00.000Z'])
    expect(buf.birthplaceClock).toEqual([fixed(null, -315.51348), zoneFrom('1883-11-18T17:00:00Z', 'America/New_York')])
    const bufChart = computeChart(buffalo, S)
    expect(bufChart.time.birthplaceClock).toEqual(buf.birthplaceClock)
    const rise = instantMs(bufChart.panchanga.sun.sunrise ?? NaN)
    expect(Math.abs(rise - Date.parse('1883-11-18T12:16:24.196Z'))).toBeLessThanOrEqual(1)
    expect(rise).toBeLessThan(Date.parse('1883-11-18T17:00:00Z'))
    expect(at(buf, iso(rise))).toBe(onOffset(rise, -315.51348))
    expect([at(buf, '1883-11-18T12:16:24.196Z'), onZone('America/New_York', '1883-11-18T12:16:24.196Z')]).toEqual(['07:00:53', '07:20:22'])
    const tithi = instantMs(bufChart.panchanga.tithi.start)
    expect(Math.abs(tithi - Date.parse('1883-11-18T04:08:17.818Z'))).toBeLessThan(900)
    expect(clockSegmentAt(buf.birthplaceClock ?? [], tithi)).toEqual(fixed(null, -315.51348))
    expect(at(buf, iso(tithi))).toBe(onOffset(tithi, -315.51348))
    expect([at(buf, '1883-11-18T04:08:17.818Z'), onZone('America/New_York', '1883-11-18T04:08:17.818Z')]).toEqual(['22:52:47', '23:12:15'])

    // Mumbai (GN 1275339: 19.07283, 72.88261), 4λ = 291.53044 min (+4:51:31.8264), 1860-06-01 12:00 HMT (+5:53:20, `iana`).
    // zdump -v Asia/Kolkata: `Tue Jun 27 18:06:32 1854 UT = Tue Jun 27 23:59:52 1854 HMT … gmtoff=21200`. Its Viṃśottarī
    // MD 1 (Rāhu): the oracle 1845-10-02T03:09:53.204Z, the engine within 300 s (03:06:33.067Z at the time of writing, 200 s
    // earlier). The larger distance is the larger ΔT difference at 1860 (0.0288 s against 0.0105 s at Ottawa's 1895) and a
    // faster Moon (14.09°/day against 11.86°/day): 4.70e-6°, which Rāhu's 18-year balance, the same as Ottawa's, turns into
    // 200 s. In the LMT era: at 03:06:33.067Z, 03:06:33.067 + 4:51:31.8264 = 07:58:04 on Mumbai mean time, not
    // 03:06:33.067 + 5:53:28 = 09:00:01 (Kolkata's LMT)
    const mumbai = input('Asia/Kolkata', 1860, 6, 1, 12, 0, 0, { lat: 19.07283, lon: 72.88261 })
    const mum = resolveChartTime(mumbai, S)
    expect([mum.offsetSource, mum.offsetMinutes]).toEqual(['iana', 21200 / 60])
    expect(mum.birthplaceClock).toEqual([fixed(null, 291.53044), zoneFrom('1854-06-27T18:06:32Z', 'Asia/Kolkata')])
    const mumChart = computeChart(mumbai, S)
    expect(mumChart.time.birthplaceClock).toEqual(mum.birthplaceClock)
    const mmd1 = instantMs(mumChart.dashas.vimshottari.periods[0]?.startJdUt ?? NaN)
    expect(Math.abs(mmd1 - Date.parse('1845-10-02T03:09:53.204Z'))).toBeLessThan(300_000)
    expect(mmd1).toBeLessThan(Date.parse('1854-06-27T18:06:32Z'))
    expect(at(mum, iso(mmd1))).toBe(onOffset(mmd1, 291.53044))
    expect([at(mum, '1845-10-02T03:06:33.067Z'), onZone('Asia/Kolkata', '1845-10-02T03:06:33.067Z')]).toEqual(['07:58:04', '09:00:01'])
  })
  it('ruling 13: the test covers [birth − L, the end of the forward range]; a pinned birth\'s own second never passes it', () => {
    // New York's LMT ends at 1883-11-18T17:00:00Z (zdump -v), and that instant + 8400 d is 1906-11-18T17:00:00Z (23 years
    // with the leap days of 1884, 1888, 1892, 1896 and 1904: 23 × 365 + 5 = 8400). zdump -v America/New_York lists no
    // change from 1883-11-18 to 1918, so a Buffalo birth on 1906-11-18 is on EST: at 11:59:59 (16:59:59Z) the span reaches
    // the LMT era's last second, at 12:00:00 (17:00:00Z) it starts at EST's first
    const buffalo = { lat: 42.88645, lon: -78.87837 }
    const inside = resolveChartTime(input('America/New_York', 1906, 11, 18, 11, 59, 59, buffalo), S)
    expect([inside.utcIso, inside.birthplaceClock]).toEqual([
      '1906-11-18T16:59:59.000Z',
      [fixed(null, -315.51348), zoneFrom('1883-11-18T17:00:00Z', 'America/New_York')],
    ])
    const outside = resolveChartTime(input('America/New_York', 1906, 11, 18, 12, 0, 0, buffalo), S)
    expect([outside.utcIso, 'birthplaceClock' in outside]).toEqual(['1906-11-18T17:00:00.000Z', false])
    // the forward end: the span runs to 2400-01-01, where the clock model ends, and the model's last segment holds after it
    // (a daśā date past 2400 reads on it); a Belfast birth of 2000 still carries its territory's clock (DMT 1880–1916)
    expect(resolveChartTime(input('Europe/London', 2000, 6, 1, 12, 0, 0, { lat: 54.59682, lon: -5.92541 }), S).birthplaceClock).toEqual(belfastClock)
    // ruling 13, third bullet: a pinned saved birth keeps its pinned offset through a ±1 s segment, which is not a clock the
    // birthplace kept. Holyhead 1900 (GMT, no territory, 1877-06-01 is after London's LMT end 1847-12-01T00:01:15Z) pinned at
    // −0:25:21 has none, and the views read its drifted pin at every instant (astro-core §4.7 ZR-4, `chartWallZone`)
    const holyhead = input('Europe/London', 1900, 6, 1, 12, 0, 0, { lat: 53.31, lon: -4.63 })
    const holyheadPinned: ChartInput = { ...holyhead, pinnedResolution: { offsetMinutes: -1521 / 60, offsetSource: 'iana', tzdataVersion: '2026f' } }
    const pinned = resolveChartTime(holyheadPinned, S)
    expect([pinned.offsetMinutes, pinned.unpinned?.drift, 'birthplaceClock' in pinned]).toEqual([-1521 / 60, true, false])
    expect(chartWallZone(holyheadPinned, pinned)).toEqual({ kind: 'fixed', offsetMinutes: -1521 / 60 })
    // A chart the cases include keeps its birth segment even where the rest of its list is the zone (astro-core LM-10
    // "Which charts", the birth-segment bullet; the fifth time follow-up's choice (b)). London (GN 2643743, −0.12574°)
    // 1840-01-12 12:00 saved under birthplaceLongitude, pinned on its mean time 4λ = −0.50296 min (`birthplaceLmt`), and
    // reopened under zoneLmt: an LMT-era birth whose model is Europe/London at every instant (zdump -v Europe/London: `Wed
    // Dec  1 00:01:14 1847 UT = Tue Nov 30 23:59:59 1847 LMT isdst=0 gmtoff=-75`, then GMT). Today's rules give the
    // zone's −0:01:15, so `drift`. ms(b) = 12:00:00 + 0:00:30.1776 = 12:00:30.1776Z, written .178 (truncated toward zero
    // before 1970, §4.3); the pin covers [12:00:29.178Z, 12:00:31.178Z). The birth reads 12:00:00 on the pin; 12:00:32Z
    // reads 12:00:32 − 0:01:15 = 11:59:17 on the zone's LMT and 1900-06-01T12:00Z 12:00:00 on GMT, not on the pin as
    // Holyhead's do.
    const londonPinned: ChartInput = {
      ...input('Europe/London', 1840, 1, 12, 12, 0, 0, { lat: 51.50853, lon: -0.12574 }),
      pinnedResolution: { offsetMinutes: -0.50296, offsetSource: 'birthplaceLmt', tzdataVersion: '2026f' },
    }
    const lp = resolveChartTime(londonPinned, zoneLmt)
    expect([lp.offsetSource, lp.offsetMinutes, lp.utcIso, lp.lmtEra, lp.unpinned?.drift]).toEqual(['birthplaceLmt', -0.50296, '1840-01-12T12:00:30.178Z', true, true])
    expect(lp.unpinned?.offsetMinutes).toBe(-75 / 60)
    const londonClock = [zoneFrom(null, 'Europe/London'), fixed('1840-01-12T12:00:29.178Z', -0.50296), zoneFrom('1840-01-12T12:00:31.178Z', 'Europe/London')]
    expect(lp.birthplaceClock).toEqual(londonClock)
    expect(computeChart(londonPinned, zoneLmt).time.birthplaceClock).toEqual(londonClock) // the channel and the chart agree
    expect(['1840-01-12T12:00:30.178Z', '1840-01-12T12:00:32Z', '1900-06-01T12:00:00Z'].map((t) => wallOn(londonClock, t))).toEqual(['12:00:00', '11:59:17', '12:00:00'])
    expect(chartWallZone(londonPinned, lp)?.kind).toBe('clock')
    // no view names the pin's second as a clock the birthplace kept (ruling 13, last bullet; display §9.6.0)
    expect(keptClockSegments(londonClock, Date.parse(lp.utcIso ?? ''))).toEqual([zoneFrom(null, 'Europe/London')])
    // without the pin the same chart under zoneLmt carries none (the zone at every instant); under birthplaceLongitude the
    // pin is the model's own offset at the birth, so there is no birth segment
    expect('birthplaceClock' in resolveChartTime(input('Europe/London', 1840, 1, 12, 12, 0, 0, { lat: 51.50853, lon: -0.12574 }), zoneLmt)).toBe(false)
    expect(resolveChartTime(londonPinned, S).birthplaceClock).toEqual([fixed(null, -0.50296), zoneFrom('1847-12-01T00:01:15Z', 'Europe/London')])
  })
  it('ruling 13: an iṣṭakāla whose offset comes from the zone is a zone chart: its sunrise reads as IK-8 gives it, and later dates on the birthplace clock', () => {
    // The sunrise S of each case from the oracle's own resolver (oracle/py/timeinput.py `resolve`, pyswisseph, with the
    // birth's and the sunrise's offsets from zdump -v and GN 4λ), and its IK-8 text worked by hand:
    // - Niort (GN 2990355: 46.32313, −0.45877; 4λ = −1.83508 min), Europe/Paris, 1911-03-10 + 59 ghaṭī. zdump -v: `Sun Mar
    //   15 23:50:39 1891 UT = Mon Mar 16 00:00:00 1891 PMT isdst=0 gmtoff=561`, `Fri Mar 10 23:50:39 1911 UT = … WET
    //   isdst=0 gmtoff=0`. S = 06:31:33.440Z on PMT (a legal time, LM-6, under both policies): 06:40:54; the birth the next
    //   morning on WET. Paris's LMT era (before 1891-03-15T23:50:39Z) is within 8400 d of the birth (1888-03-10), so under
    //   birthplaceLongitude the chart carries a clock whose segment at S is the zone.
    // - Omaha (GN 5074472: 41.25626, −95.94043; 4λ = −383.76172 min), America/Chicago, 1883-11-18 + 20 ghaṭī. zdump -v:
    //   `Sun Nov 18 17:59:59 1883 UT = … LMT isdst=0 gmtoff=-21036`, `Sun Nov 18 18:00:00 1883 UT = … CST isdst=0
    //   gmtoff=-21600`. S = 13:20:21.282Z: 06:56:35 on Omaha mean time (13:20:21.282 − 6:23:45.703), 07:29:45 on Chicago's
    //   LMT (zoneLmt); the birth 21:20:21.282Z on CST.
    // - Mumbai (GN 1275339; 4λ = 291.53044 min), Asia/Kolkata, 1854-06-27 + 59 ghaṭī. S = 00:36:37.974Z: 05:28:09 on Mumbai
    //   mean time, 06:30:05 on Kolkata's LMT (+5:53:28, zoneLmt); the birth 1854-06-28T00:12:37.974Z on HMT (+5:53:20).
    // Under zoneLmt the model is the zone at every instant, so none of them carries a descriptor, and the chart's zone is the
    // IANA zone (`chartWallZone`), not the birth's one offset (07:20:21 for Omaha, 06:31:33 for Niort, 06:29:57 for Mumbai
    // before ruling 13). Later dates (zdump -v): Paris WEST (+1:00) 1925-04-04T23:00Z … 10-03T23:00Z; Chicago CDT (−5:00)
    // 1918-03-31T08:00Z … 10-27T07:00Z; Kolkata IST (+5:30) in 1950.
    const niort = { name: 'Niort', lat: 46.32313, lon: -0.45877, elevation: 0, tz: 'Europe/Paris' }
    const omaha = { name: 'Omaha', lat: 41.25626, lon: -95.94043, elevation: 0, tz: 'America/Chicago' }
    const mumbai = { name: 'Mumbai', lat: 19.07283, lon: 72.88261, elevation: 0, tz: 'Asia/Kolkata' }
    const cases = [
      [niort, [1911, 3, 10], 59, S, '1911-03-10T06:31:33.440Z', '06:40:54 (UTC+00:09:21)', [fixed(null, -1.83508), zoneFrom('1891-03-15T23:50:39Z', 'Europe/Paris')], ['1925-07-01T12:00:00Z', '13:00:00']],
      [niort, [1911, 3, 10], 59, zoneLmt, '1911-03-10T06:31:33.440Z', '06:40:54 (UTC+00:09:21)', null, ['1925-07-01T12:00:00Z', '13:00:00']],
      [omaha, [1883, 11, 18], 20, S, '1883-11-18T13:20:21.282Z', '06:56:35 (UTC−06:23:46)', [fixed(null, -383.76172), zoneFrom('1883-11-18T18:00:00Z', 'America/Chicago')], ['1918-06-01T12:00:00Z', '07:00:00']],
      [omaha, [1883, 11, 18], 20, zoneLmt, '1883-11-18T13:20:21.282Z', '07:29:45 (UTC−05:50:36)', null, ['1918-06-01T12:00:00Z', '07:00:00']],
      [mumbai, [1854, 6, 27], 59, S, '1854-06-27T00:36:37.974Z', '05:28:09 (UTC+04:51:32)', [fixed(null, 291.53044), zoneFrom('1854-06-27T18:06:32Z', 'Asia/Kolkata')], ['1950-06-01T12:00:00Z', '17:30:00']],
      [mumbai, [1854, 6, 27], 59, zoneLmt, '1854-06-27T00:36:37.974Z', '06:30:05 (UTC+05:53:28)', null, ['1950-06-01T12:00:00Z', '17:30:00']],
    ] as const
    for (const [place, [year, month, day], ghati, settings, sunriseIso, note, clock, [laterIso, laterText]] of cases) {
      const vedicDayDate = { year, month, day }
      const i: ChartInput = { name: 'x', dateTime: { ...vedicDayDate, hour: 12, minute: 0, second: 0 }, place, timeMode: 'ishtakala', ishtakala: { vedicDayDate, ghati, vighati: 0 } }
      const r = resolveChartTime(i, settings)
      const label = `${place.name} ${settings.core.time.lmtPolicy}`
      expect(r.offsetSource, label).toBe('iana')
      expect(r.birthplaceClock ?? null, label).toEqual(clock)
      const c = computeChart(i, settings)
      expect(c.time.birthplaceClock ?? null, label).toEqual(clock)
      const sunrise = instantMs(r.ishtakala?.sunriseJdUt ?? NaN)
      expect(Math.abs(sunrise - Date.parse(sunriseIso)), label).toBeLessThanOrEqual(1)
      expect(r.warnings.find((w) => w.code === 'TIME_ISHTAKALA_RESOLVED')?.message, label).toContain(`at ${note}`)
      // as the views read it: the chart's zone (the descriptor, or the IANA zone; never the birth's fixed offset)
      const z = chartWallZone(c.input, c.time)
      if (z === null) throw new Error('resolved chart without a zone')
      expect(z.kind, label).toBe(clock === null ? 'iana' : 'clock')
      const view = (ms: number): string => new Date(ms + zoneOffsetMs(z, ms)).toISOString().slice(11, 19)
      expect(view(sunrise), label).toBe(note.slice(0, 8))
      expect(view(Date.parse(laterIso)), label).toBe(laterText)
    }
  })
  it('absent for a chart whose clock is its IANA zone, and for a fixed-offset or LMT-mode chart (the user chose the clock)', () => {
    for (const i of [
      input('Europe/London', 1900, 6, 1, 12, 0, 0, { lat: 53.31, lon: -4.63 }), // Holyhead: iana, no territory
      input('Asia/Kolkata', 1990, 6, 1, 12, 0, 0, { lat: 23.18239, lon: 75.77643 }), // Ujjain: iana
      input('Europe/London', 1900, 6, 1, 12, 0, 0, { ...belfast, timeMode: 'fixedOffset', fixedOffsetMinutes: -25 }),
      input('Europe/London', 1900, 6, 1, 12, 0, 0, { ...belfast, timeMode: 'lmt' }),
      input('Europe/London', 1870, 6, 1, 12, 0, 0, { ...belfast, timeMode: 'lmt' }),
    ]) {
      const r = resolveChartTime(i, S)
      expect(r.status).toBe('ok')
      expect('birthplaceClock' in r).toBe(false)
    }
    // unresolved (the gap at Derry's From, no choice): no birth, no descriptor
    const gap = resolveChartTime(input('Europe/London', 1880, 8, 2, 0, 2, 0, derry), S)
    expect([gap.status, 'birthplaceClock' in gap]).toEqual(['nonexistent', false])
  })
  it('the birth keeps the offset its record used (a reading chosen in a gap, a pin): its own second either side of ms(b), then the model', () => {
    // Derry's From (R8) is 1880-08-02T00:00Z + 29.23736 min = 00:29:14.2416Z, and its clocks jumped from 00:00:00 (Derry
    // mean time) to 00:03:53.2416 (DMT, zdump -v Europe/Dublin `gmtoff=-1521`). 00:02 on DMT is 00:02:00 + 0:25:21 =
    // 00:27:21Z, before From, where the chart's clock model is Derry's mean time
    const derryClock = ireland(fixed(null, -29.23736), '1880-08-02T00:29:14.242Z')
    const withBirth = (clock: BirthplaceClockSegment[], at: string, offset: number, model: number): BirthplaceClockSegment[] => {
      const u = Date.parse(at)
      return [clock[0] as BirthplaceClockSegment, fixed(new Date(u - 1000).toISOString(), offset), fixed(new Date(u + 1000).toISOString(), model), ...clock.slice(1)]
    }
    const r = resolveChartTime(input('Europe/London', 1880, 8, 2, 0, 2, 0, { ...derry, offsetChoice: -1521 / 60 }), S)
    expect([r.status, r.offsetSource, r.utcIso]).toEqual(['ok', 'territoryLegal', '1880-08-02T00:27:21.000Z'])
    expect(r.birthplaceClock).toEqual(withBirth(derryClock, '1880-08-02T00:27:21Z', -1521 / 60, -29.23736))
    const clock = r.birthplaceClock ?? []
    expect(wallOn(clock, '1880-08-02T00:27:21Z')).toBe('00:02:00') // the birth, on the offset chosen
    expect(wallOn(clock, '1880-08-02T00:27:20Z')).toBe('00:01:59') // its second before
    expect(wallOn(clock, '1880-08-02T00:27:22Z')).toBe('23:58:07') // after it Derry mean time: 00:27:22 − 0:29:14.2416
    expect(wallOn(clock, '1880-08-02T00:29:14.243Z')).toBe('00:03:53') // From's first ms, on DMT
    // a pin on the same reading (a chart saved so) gives the same descriptor
    const derryWall = input('Europe/London', 1880, 8, 2, 0, 2, 0, derry)
    const pin = resolveChartTime({ ...derryWall, pinnedResolution: { offsetMinutes: -1521 / 60, offsetSource: 'territoryLegal', tzdataVersion: '2026f' } }, S)
    expect([pin.offsetSource, pin.utcIso]).toEqual(['territoryLegal', '1880-08-02T00:27:21.000Z'])
    expect(pin.birthplaceClock).toEqual(r.birthplaceClock)
    // a pinned birth off today's clock (Belfast 1900 12:00 pinned on GMT, +0:00): the pin for the birth, the model elsewhere
    const pinned = resolveChartTime({ ...belfast1900, pinnedResolution: { offsetMinutes: 0, offsetSource: 'iana', tzdataVersion: '2026f' } }, S)
    expect([pinned.offsetSource, pinned.utcIso]).toEqual(['iana', '1900-06-01T12:00:00.000Z'])
    expect(pinned.birthplaceClock).toEqual([
      belfastClock[0],
      belfastClock[1],
      fixed('1900-06-01T11:59:59Z', 0),
      fixed('1900-06-01T12:00:01Z', -1521 / 60),
      ...belfastClock.slice(2),
    ])
    expect(wallOn(pinned.birthplaceClock ?? [], '1900-06-01T12:00:00Z')).toBe('12:00:00')
    // a birth after From has no birth segment (Belfast 1880-08-02 00:00 on DMT is 00:25:21Z, after 00:23:42.0984Z)
    const after = resolveChartTime(input('Europe/London', 1880, 8, 2, 0, 0, 0, belfast), S)
    expect([after.offsetSource, after.utcIso]).toEqual(['territoryLegal', '1880-08-02T00:25:21.000Z'])
    expect(after.birthplaceClock).toEqual(belfastClock)
    // Strasbourg's From (LM-9 item 9) 1893-03-31T23:29:01.0728Z is a jump from 00:00:00 (mean time) to 00:29:01.07 (CET,
    // zdump -v Europe/Berlin `gmtoff=3600`); 00:10 on +1:00 is 1893-03-31T23:10:00Z, before it, on Strasbourg mean time
    const sbg = resolveChartTime(input('Europe/Paris', 1893, 4, 1, 0, 10, 0, { ...strasbourg, offsetChoice: 60 }), S)
    expect([sbg.status, sbg.offsetSource, sbg.utcIso]).toEqual(['ok', 'territoryLegal', '1893-03-31T23:10:00.000Z'])
    expect(sbg.birthplaceClock).toEqual(withBirth(strasbourgClock, '1893-03-31T23:10:00Z', 60, 30.98212))
    expect(wallOn(sbg.birthplaceClock ?? [], '1893-03-31T23:10:00Z')).toBe('00:10:00')
    expect(wallOn(sbg.birthplaceClock ?? [], '1893-03-31T23:20:00Z')).toBe('23:50:58') // 23:20 + 0:30:58.9272
    // Colmar (From 23:30:34.599Z, 4λ 29.42336 min): the same birth segment at 00:10
    const colmar = resolveChartTime(input('Europe/Paris', 1893, 4, 1, 0, 10, 0, { lat: 48.08078, lon: 7.35584, offsetChoice: 60 }), S)
    expect(colmar.birthplaceClock?.slice(0, 4)).toEqual([fixed(null, 29.42336), fixed('1893-03-31T23:09:59Z', 60), fixed('1893-03-31T23:10:01Z', 29.42336), fixed('1893-03-31T23:30:34.599Z', 60)])
  })
  it('one clock model per chart: away from the birth\'s own second the descriptor reads effectiveOffsetFn at every instant', () => {
    const cases: [ChartInput, CalcSettings][] = [
      [belfast1900, S],
      [belfast1900, zoneLmt],
      [strasbourg1900, S],
      [input('Europe/Paris', 1892, 6, 1, 12, 0, 0, strasbourg), zoneLmt],
      [input('Europe/Dublin', 1900, 6, 1, 12, 0, 0, cork), S],
      [input('Asia/Kolkata', 1850, 1, 12, 12, 0, 0, kolkata), S],
      [input('Europe/London', 1840, 1, 12, 12, 0, 0, london), S],
      [input('Europe/London', 1880, 8, 2, 0, 2, 0, { ...derry, offsetChoice: -1521 / 60 }), S],
      [{ ...input('America/New_York', 1883, 11, 18, 12, 0, 0, { lat: 42.88645, lon: -78.87837 }), timeKnown: false }, S], // Buffalo
      // ruling 13: clock times and an iṣṭakāla whose span reaches the LMT era (Ottawa, Tokyo, Buffalo 15:00, Mumbai, Omaha)
      [input('America/Toronto', 1895, 1, 1, 12, 0, 0, { lat: 45.41117, lon: -75.69812 }), S],
      [input('Asia/Tokyo', 1888, 1, 2, 12, 0, 0, { lat: 35.6895, lon: 139.69171 }), S],
      [input('America/New_York', 1883, 11, 18, 15, 0, 0, { lat: 42.88645, lon: -78.87837 }), S],
      [input('Asia/Kolkata', 1860, 6, 1, 12, 0, 0, { lat: 19.07283, lon: 72.88261 }), S],
      [
        {
          ...input('America/Chicago', 1883, 11, 18, 12, 0, 0, { lat: 41.25626, lon: -95.94043 }),
          timeMode: 'ishtakala',
          ishtakala: { vedicDayDate: { year: 1883, month: 11, day: 18 }, ghati: 20, vighati: 0 },
        },
        S,
      ],
    ]
    for (const [i, settings] of cases) {
      const r = resolveChartTime(i, settings)
      const clock = r.birthplaceClock ?? []
      expect(clock.length).toBeGreaterThan(1)
      const f = effectiveOffsetFn(ianaZone(i.place.tz), i.place.lon, settings.core.time.lmtPolicy, i.place.lat)
      const birth = Date.parse(r.utcIso ?? '')
      const at: number[] = []
      for (let u = Date.UTC(1700, 0, 1); u < Date.UTC(2100, 0, 1); u += 7 * 86_400_000 + 3_600_000) at.push(u)
      for (const s of clock) if (s.fromUtcMs !== null) at.push(s.fromUtcMs - 1, s.fromUtcMs, s.fromUtcMs + 1)
      for (const u of at) {
        if (Math.abs(u - birth) <= 1000 && r.offsetMinutes !== f(birth)) continue
        const s = clockSegmentAt(clock, u)
        const off = s === null ? NaN : s.kind === 'fixed' ? s.offsetMinutes : ianaZone(s.zone).offset(u)
        if (off !== f(u)) throw new Error(`${i.place.tz} ${new Date(u).toISOString()}: descriptor ${off}, clock ${f(u)}`)
      }
    }
  })
  it('clockSegmentAt: the last segment from null or at or before the instant', () => {
    const segs: BirthplaceClockSegment[] = [
      { fromUtcMs: null, kind: 'zone', zone: 'Europe/London' },
      { fromUtcMs: 1000, kind: 'fixed', offsetMinutes: -25.35 },
      { fromUtcMs: 2000, kind: 'zone', zone: 'Europe/London' },
    ]
    expect([-1e15, 999, 1000, 1999, 2000, 1e15].map((u) => clockSegmentAt(segs, u)?.kind)).toEqual(['zone', 'zone', 'fixed', 'fixed', 'zone', 'zone'])
    expect(clockSegmentAt([], 0)).toBeNull()
  })
})
