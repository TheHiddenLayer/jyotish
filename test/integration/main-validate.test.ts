/** IPC request validation (src/main/validate.ts). */
import { describe, expect, it } from 'vitest'
import type { ChartInput } from '@shared/types'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import * as V from '../../src/main/validate'

const INPUT: ChartInput = {
  name: 'x',
  dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 },
  place: { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 494, tz: 'Asia/Kolkata', countryCode: 'IN', admin1: 'MP', geonameId: 1 },
  timeMode: 'zone',
}
const code = (f: () => unknown): string | undefined => {
  try {
    f()
  } catch (e) {
    return (e as { code?: string }).code
  }
  return undefined
}

describe('chart input', () => {
  it('accepts a valid input and strips unknown keys', () => {
    const out = V.chartInput({ ...INPUT, extra: 1, place: { ...INPUT.place, junk: true } })
    expect(out).toEqual(INPUT)
  })
  it.each([
    ['lat out of range', { ...INPUT, place: { ...INPUT.place, lat: 91 } }],
    ['lon NaN', { ...INPUT, place: { ...INPUT.place, lon: Number.NaN } }],
    ['bad tz characters', { ...INPUT, place: { ...INPUT.place, tz: '../../etc' } }],
    ['fractional minute', { ...INPUT, dateTime: { ...INPUT.dateTime, minute: 1.5 } }],
    ['month 13', { ...INPUT, dateTime: { ...INPUT.dateTime, month: 13 } }],
    ['unknown timeMode', { ...INPUT, timeMode: 'iana' }],
    ['fixedOffset without offset', { ...INPUT, timeMode: 'fixedOffset' }],
    ['offset beyond ±18 h', { ...INPUT, timeMode: 'fixedOffset', fixedOffsetMinutes: 2000 }],
    ['offsetChoice not an object', { ...INPUT, offsetChoice: 5 }],
    ['name not a string', { ...INPUT, name: 5 }],
    ['not an object', 'hello'],
  ])('rejects %s', (_label, v) => {
    expect(code(() => V.chartInput(v))).toBe('INVALID_INPUT')
  })
  it('keeps a fractional fixed offset (astro-core §4.1, e.g. +5:53:20)', () => {
    expect(V.chartInput({ ...INPUT, timeMode: 'fixedOffset', fixedOffsetMinutes: 353 + 1 / 3 }).fixedOffsetMinutes).toBeCloseTo(353.3333, 4)
  })
  it('offsetChoice null / object', () => {
    expect(V.chartInput({ ...INPUT, offsetChoice: null }).offsetChoice).toBeNull()
    expect(V.chartInput({ ...INPUT, offsetChoice: { offsetMinutes: -240 } }).offsetChoice).toEqual({ offsetMinutes: -240 })
  })
})

describe('requests', () => {
  it('computeChart needs complete valid settings', () => {
    expect(V.computeChartRequest({ input: INPUT, settings: DEFAULT_CALC_SETTINGS }).settings).toEqual(DEFAULT_CALC_SETTINGS)
    expect(code(() => V.computeChartRequest({ input: INPUT, settings: { ...DEFAULT_CALC_SETTINGS, extra: 1 } }))).toBe('INVALID_SETTINGS')
    expect(code(() => V.computeChartRequest({ input: INPUT }))).toBe('INVALID_SETTINGS')
  })
  it('searchPlaces limit 1..100, query ≤ 200 chars', () => {
    expect(V.searchPlacesRequest({ query: 'del', limit: 10 })).toEqual({ query: 'del', limit: 10 })
    expect(code(() => V.searchPlacesRequest({ query: 'del', limit: 0 }))).toBe('INVALID_INPUT')
    expect(code(() => V.searchPlacesRequest({ query: 'x'.repeat(201), limit: 5 }))).toBe('INVALID_INPUT')
  })
  it('dayPanchanga date format', () => {
    expect(code(() => V.dayPanchangaRequest({ date: '2024-1-5', place: INPUT.place, settings: DEFAULT_CALC_SETTINGS }))).toBe('INVALID_INPUT')
    expect(V.dayPanchangaRequest({ date: '2024-01-05', place: INPUT.place, settings: DEFAULT_CALC_SETTINGS }).date).toBe('2024-01-05')
  })
  it('chart ids are lower-case UUID v4 only (no path traversal)', () => {
    expect(V.chartId('3f2b8c1e-9a4d-4c2e-8f1a-0b2c3d4e5f60')).toBe('3f2b8c1e-9a4d-4c2e-8f1a-0b2c3d4e5f60')
    for (const bad of ['../settings', 'x.json', '3F2B8C1E-9A4D-4C2E-8F1A-0B2C3D4E5F60', '', 42]) expect(code(() => V.chartId(bad))).toBe('INVALID_INPUT')
  })
  it('dasha parent: keys checked per system, children dropped', () => {
    const parent = {
      system: 'vimshottari', level: 1, key: 'Ra', path: ['Ra'], startJdUt: 2445231.4, endJdUt: 2451806.0, beforeBirth: false,
      startYearsFromBirth: -17, endYearsFromBirth: 0.7, children: [{}],
    }
    const req = V.expandDashaRequest({ parent, depth: 1, jdBirthUt: 2451545, settings: DEFAULT_CALC_SETTINGS })
    expect('children' in req.parent).toBe(false)
    expect(code(() => V.dashaPeriod({ ...parent, key: 'Mangala', path: ['Mangala'] }))).toBe('INVALID_INPUT')
    expect(V.dashaPeriod({ ...parent, system: 'chara', key: 3, path: [3] }).key).toBe(3)
    expect(code(() => V.dashaPeriod({ ...parent, path: ['Ju'] }))).toBe('INVALID_INPUT')
    expect(code(() => V.dashaPeriod({ ...parent, endJdUt: 1 }))).toBe('INVALID_INPUT')
  })
  it('settings patch: only calc / display', () => {
    expect(V.settingsPatch({ calc: { core: {} } })).toEqual({ calc: { core: {} } })
    expect(code(() => V.settingsPatch({ other: {} }))).toBe('INVALID_INPUT')
  })
  it('no-arg methods reject arguments', () => {
    expect(code(() => V.noArgs({}))).toBe('INVALID_INPUT')
    expect(() => V.noArgs(undefined)).not.toThrow()
  })
})
