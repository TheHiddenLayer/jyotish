/** IPC request validation (src/main/validate/*: core, engine, places, settings, storage). */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ChartInput, DashaPeriod } from '@shared/types'
import { OFFSET_SOURCES } from '@shared/types'
import { computeChart, initEphemeris } from '@engine/index'
import { expandDasha } from '@engine/dasha'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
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
  // SCOPE C49: one height floor, the engine's −500 m (astro-core §6.2 "Observer range"), so an elevation the validators
  // pass never makes a rise or set search throw; the ceiling stays 9000 m.
  it('C49: a place, a chart input and an observer take an elevation from −500 m to 9000 m, both included', () => {
    for (const e of [-500, 0, 9000]) {
      expect(V.place({ ...INPUT.place, elevation: e }).elevation).toBe(e)
      expect(V.chartInput({ ...INPUT, place: { ...INPUT.place, elevation: e } }).place.elevation).toBe(e)
      expect(V.geoPosition({ lat: 0, lon: 0, elevation: e }).elevation).toBe(e)
    }
    for (const e of [-500.5, -1000, 9000.5]) {
      expect(() => V.place({ ...INPUT.place, elevation: e })).toThrow(`place.elevation: ${e} outside [-500, 9000]`)
      expect(() => V.chartInput({ ...INPUT, place: { ...INPUT.place, elevation: e } })).toThrow(`input.place.elevation: ${e} outside [-500, 9000]`)
      expect(() => V.geoPosition({ lat: 0, lon: 0, elevation: e })).toThrow(`geo.elevation: ${e} outside [-500, 9000]`)
      expect(code(() => V.place({ ...INPUT.place, elevation: e }))).toBe('INVALID_INPUT')
    }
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
  // Added (U5 request, Wave 2A close): the request for the record that holds now (panchanga §15.14) carries `instant`.
  it('dayPanchanga instant: a finite JD UT inside the bundled range, or refused', () => {
    const base = { date: '2026-12-07', place: INPUT.place, settings: DEFAULT_CALC_SETTINGS }
    expect(V.dayPanchangaRequest({ ...base, instant: 2461381.9 }).instant).toBe(2461381.9)
    expect(V.dayPanchangaRequest(base)).not.toHaveProperty('instant')
    // the range's own ends (astro-core §1.3.1: 1800-02-01 .. 2399-11-30 with the bundled files)
    expect(V.dayPanchangaRequest({ ...base, instant: 2378496.548 }).instant).toBe(2378496.548)
    expect(V.dayPanchangaRequest({ ...base, instant: 2597641.493 }).instant).toBe(2597641.493)
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, -1, 2378496.5, 2597641.6, 1e8, '2461381.9', null, true, [2461381.9]]) {
      expect(code(() => V.dayPanchangaRequest({ ...base, instant: bad })), String(bad)).toBe('INVALID_INPUT')
    }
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
  it('dasha expansion: a calendar-year tree\'s calendarZone is validated and passed through (dashas §1.2.2, §2.4)', () => {
    const parent = { system: 'vimshottari', level: 1, key: 'Ra', path: ['Ra'], startJdUt: 2445231.4, endJdUt: 2451806.0, beforeBirth: false, startYearsFromBirth: -17, endYearsFromBirth: 0.7 }
    const base = { parent, depth: 1, jdBirthUt: 2451545, settings: DEFAULT_CALC_SETTINGS }
    expect(V.expandDashaRequest(base).calendarZone).toBeUndefined()
    for (const z of [
      { kind: 'iana', zone: 'Asia/Kolkata' },
      { kind: 'iana', zone: 'America/Argentina/Buenos_Aires', birthUtcMs: 321_000_000_000 },
      { kind: 'fixed', offsetMinutes: 321 + 10 / 60 },
      { kind: 'fixed', offsetMinutes: -1439, birthUtcMs: -86_400_000 },
      // a birthplace clock (SCOPE rulings 9 and 11): Belfast's, Dublin Mean Time from 1880 then Europe/London
      {
        kind: 'clock',
        segments: [
          { fromUtcMs: null, kind: 'fixed', offsetMinutes: -23.70164 },
          { fromUtcMs: -2821649777901, kind: 'fixed', offsetMinutes: -25.35 },
          { fromUtcMs: -1680471279000, kind: 'zone', zone: 'Europe/London' },
        ],
        birthUtcMs: -2195897679000, // 1900-06-01T12:25:21Z, 12:00 Dublin Mean Time
      },
      { kind: 'clock', segments: [{ fromUtcMs: null, kind: 'zone', zone: 'Asia/Kolkata' }] },
    ]) {
      expect(V.expandDashaRequest({ ...base, calendarZone: z }).calendarZone).toEqual(z)
    }
    // Unknown keys are dropped like everywhere else.
    expect(V.expandDashaRequest({ ...base, calendarZone: { kind: 'iana', zone: 'UTC', extra: 1 } }).calendarZone).toEqual({ kind: 'iana', zone: 'UTC' })
    expect(
      V.expandDashaRequest({ ...base, calendarZone: { kind: 'clock', zone: 'UTC', segments: [{ fromUtcMs: null, kind: 'fixed', offsetMinutes: 0, zone: 'UTC' }] } }).calendarZone,
    ).toEqual({ kind: 'clock', segments: [{ fromUtcMs: null, kind: 'fixed', offsetMinutes: 0 }] })
    // The clock's segment order and zones are the engine's to check (calendarYear.ts checkCalendarZone): through the
    // validator, a misordered clock reaches it and fails there.
    const misordered = { kind: 'clock', segments: [{ fromUtcMs: 0, kind: 'fixed', offsetMinutes: 0 }] }
    expect(V.expandDashaRequest({ ...base, calendarZone: misordered }).calendarZone).toEqual(misordered)
    for (const bad of [
      null,
      'Asia/Kolkata',
      { kind: 'local', zone: 'Asia/Kolkata' },
      { kind: 'iana' },
      { kind: 'iana', zone: '' },
      { kind: 'iana', zone: '../../etc/passwd x' },
      { kind: 'iana', zone: 'Asia/Kolkata', birthUtcMs: 1.5 },
      { kind: 'fixed' },
      { kind: 'fixed', offsetMinutes: 1440 },
      { kind: 'fixed', offsetMinutes: -1440 },
      { kind: 'fixed', offsetMinutes: Number.NaN },
      { kind: 'fixed', offsetMinutes: '330' },
      { kind: 'clock' },
      { kind: 'clock', segments: [] },
      { kind: 'clock', segments: 'Europe/London' },
      { kind: 'clock', segments: Array.from({ length: 257 }, (_, i) => ({ fromUtcMs: i === 0 ? null : i, kind: 'fixed', offsetMinutes: 0 })) },
      { kind: 'clock', segments: [null] },
      { kind: 'clock', segments: [{ kind: 'fixed', offsetMinutes: 0 }] },
      { kind: 'clock', segments: [{ fromUtcMs: 0.5, kind: 'fixed', offsetMinutes: 0 }] },
      { kind: 'clock', segments: [{ fromUtcMs: '0', kind: 'fixed', offsetMinutes: 0 }] },
      { kind: 'clock', segments: [{ fromUtcMs: 2 ** 53, kind: 'fixed', offsetMinutes: 0 }] },
      { kind: 'clock', segments: [{ fromUtcMs: null, kind: 'iana', zone: 'Europe/London' }] },
      { kind: 'clock', segments: [{ fromUtcMs: null, kind: 'zone' }] },
      { kind: 'clock', segments: [{ fromUtcMs: null, kind: 'zone', zone: '../../etc/passwd x' }] },
      { kind: 'clock', segments: [{ fromUtcMs: null, kind: 'fixed', offsetMinutes: 1440 }] },
      { kind: 'clock', segments: [{ fromUtcMs: null, kind: 'fixed', offsetMinutes: Number.NaN }] },
      { kind: 'clock', segments: [{ fromUtcMs: null, kind: 'fixed', offsetMinutes: 0 }], birthUtcMs: 1.5 },
    ]) {
      expect(code(() => V.expandDashaRequest({ ...base, calendarZone: bad })), JSON.stringify(bad)).toBe('INVALID_INPUT')
    }
  })
  it('dasha expansion through the validator: a calendar-year chart\'s lazy children equal its eager ones', () => {
    initEphemeris(resolve('resources/ephe'))
    const settings = mergeCalcSettings({ dasha: { dasha: { yearLength: 'calendarYear' } } })
    const chart = computeChart(INPUT, settings)
    for (const system of ['vimshottari', 'yogini', 'ashtottari'] as const) {
      const tree = chart.dashas[system]
      expect(tree?.calendarZone, system).toBeDefined()
      const md = tree?.periods.find((p) => (p.children?.length ?? 0) > 0) as DashaPeriod
      // What the renderer sends: the tree's period and zone, across the structured clone of the bridge.
      const sent = JSON.parse(JSON.stringify({ parent: { ...md, children: undefined }, depth: 1, jdBirthUt: chart.time.jdUt, settings, calendarZone: tree?.calendarZone }))
      const req = V.expandDashaRequest(sent)
      expect(req.calendarZone, system).toEqual(tree?.calendarZone)
      const strip = (ps: readonly DashaPeriod[]): unknown => JSON.parse(JSON.stringify(ps.map((p) => ({ ...p, children: undefined }))))
      expect(strip(expandDasha(req)), system).toEqual(strip(md.children ?? []))
    }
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

describe('chart input: fields of the W1 packages (types/chart.ts, types/time.ts)', () => {
  const IK = { vedicDayDate: { year: 1990, month: 5, day: 14 }, ghati: 12, vighati: 30.5 }
  it('accepts and keeps every optional field', () => {
    const full = {
      ...INPUT,
      timeMode: 'ishtakala',
      ishtakala: IK,
      timeKnown: false,
      timeAccuracyMin: 15,
      timeSource: 'family',
      pinnedResolution: { offsetMinutes: 330, offsetSource: 'iana', tzdataVersion: '2025b' },
      tags: ['family', 'client'],
      notes: '',
    }
    expect(V.chartInput(full)).toEqual(full)
  })
  it('accepts every shared offset source in a pinned and in a saved resolution (owner ruling 3 added territoryLegal)', () => {
    for (const offsetSource of OFFSET_SOURCES) {
      const pinned = { offsetMinutes: -25.35, offsetSource, tzdataVersion: '2025b' }
      expect(V.chartInput({ ...INPUT, pinnedResolution: pinned }).pinnedResolution).toEqual(pinned)
    }
    expect(OFFSET_SOURCES).toContain('territoryLegal')
    const saved = {
      zone: 'Europe/London',
      offsetMinutes: -25.35,
      offsetSource: 'territoryLegal',
      tzdataVersion: '2025b',
      jdUt: 2415172.0176,
      jdTt: 2415172.0177,
      deltaTSeconds: -2.7,
      jdConversion: 'utcToJd',
    }
    expect(V.savedResolution(saved)).toEqual(saved)
  })
  it.each([
    ['ishtakala mode without ishtakala', { ...INPUT, timeMode: 'ishtakala' }],
    ['vighati 60', { ...INPUT, ishtakala: { ...IK, vighati: 60 } }],
    ['fractional ghati', { ...INPUT, ishtakala: { ...IK, ghati: 1.5 } }],
    ['ghati 100', { ...INPUT, ishtakala: { ...IK, ghati: 100 } }],
    ['bad vedic day', { ...INPUT, ishtakala: { ...IK, vedicDayDate: { year: 1990, month: 13, day: 1 } } }],
    ['timeKnown not boolean', { ...INPUT, timeKnown: 'no' }],
    ['timeAccuracyMin 10', { ...INPUT, timeAccuracyMin: 10 }],
    ['unknown timeSource', { ...INPUT, timeSource: 'astrologer' }],
    ['pinned source unknown', { ...INPUT, pinnedResolution: { offsetMinutes: 330, offsetSource: 'guess', tzdataVersion: '2025b' } }],
    ['pinned offset beyond ±24 h', { ...INPUT, pinnedResolution: { offsetMinutes: 1441, offsetSource: 'iana', tzdataVersion: '2025b' } }],
    ['tags not an array', { ...INPUT, tags: 'a' }],
    ['tag too long', { ...INPUT, tags: ['x'.repeat(65)] }],
    ['empty tag', { ...INPUT, tags: [''] }],
    ['51 tags', { ...INPUT, tags: Array.from({ length: 51 }, (_, i) => `t${i}`) }],
  ])('rejects %s', (_label, v) => {
    expect(code(() => V.chartInput(v))).toBe('INVALID_INPUT')
  })
})

describe('plan C2 requests', () => {
  const S = DEFAULT_CALC_SETTINGS
  it('computeChart opts (D36): only sensitivity, a boolean', () => {
    expect(V.computeChartRequest({ input: INPUT, settings: S }).opts).toBeUndefined()
    expect(V.computeChartRequest({ input: INPUT, settings: S, opts: {} }).opts).toEqual({})
    expect(V.computeChartRequest({ input: INPUT, settings: S, opts: { sensitivity: false, extra: 1 } }).opts).toEqual({ sensitivity: false })
    expect(code(() => V.computeChartRequest({ input: INPUT, settings: S, opts: { sensitivity: 1 } }))).toBe('INVALID_INPUT')
    expect(code(() => V.computeChartRequest({ input: INPUT, settings: S, opts: 'x' }))).toBe('INVALID_INPUT')
  })
  it('coalesceKey (D35): kept on resolveTime, computeChart, dayPanchanga and transitLedger; 1..64 characters', () => {
    const place = INPUT.place
    const reqs: [string, (v: unknown) => { coalesceKey?: string }, Record<string, unknown>][] = [
      ['resolveTime', V.resolveTimeRequest, { input: INPUT, settings: S }],
      ['computeChart', V.computeChartRequest, { input: INPUT, settings: S, opts: { sensitivity: false } }],
      ['dayPanchanga', V.dayPanchangaRequest, { date: '2024-01-05', place, settings: S }],
      ['transitLedger', V.transitLedgerRequest, { input: INPUT, settings: S, startJdUt: 2460000.5, endJdUt: 2460365.5 }],
    ]
    for (const [name, f, base] of reqs) {
      expect(f(base), name).not.toHaveProperty('coalesceKey')
      expect(f({ ...base, coalesceKey: 'intake-offset' }).coalesceKey, name).toBe('intake-offset')
      expect(f({ ...base, coalesceKey: 'k'.repeat(64) }).coalesceKey, name).toHaveLength(64)
      for (const bad of ['', '   ', 'k'.repeat(65), 7, null, ['a'], { k: 1 }]) {
        expect(code(() => f({ ...base, coalesceKey: bad })), `${name} ${JSON.stringify(bad)}`).toBe('INVALID_INPUT')
      }
    }
    // the rest of the request is unchanged by the key
    expect(V.computeChartRequest({ input: INPUT, settings: S, opts: { sensitivity: false }, coalesceKey: 'k' })).toEqual({
      input: INPUT,
      settings: S,
      opts: { sensitivity: false },
      coalesceKey: 'k',
    })
  })
  it('vault requests (plan E1)', () => {
    expect(V.vaultActionRequest({ action: 'retry' })).toEqual({ action: 'retry' })
    expect(V.vaultActionRequest({ action: 'newLibrary' })).toEqual({ action: 'newLibrary' })
    expect(code(() => V.vaultActionRequest({ action: 'wipe' }))).toBe('INVALID_INPUT')
    expect(V.exportLibraryRequest({})).toEqual({})
    expect(V.exportLibraryRequest({ passphrase: 'pw', x: 1 })).toEqual({ passphrase: 'pw' })
    expect(code(() => V.exportLibraryRequest({ passphrase: '' }))).toBe('INVALID_INPUT')
    expect(code(() => V.exportLibraryRequest(undefined))).toBe('INVALID_INPUT')
    expect(V.importLibraryRequest({ passphrase: 'x'.repeat(1024) }).passphrase).toHaveLength(1024)
    expect(code(() => V.importLibraryRequest({ passphrase: 'x'.repeat(1025) }))).toBe('INVALID_INPUT')
  })
  it('nearestPlaces (plan E16): coordinates in range, k 1..20', () => {
    expect(V.nearestPlacesRequest({ lat: -33.9, lon: 151.2, k: 20 })).toEqual({ lat: -33.9, lon: 151.2, k: 20 })
    for (const bad of [{ lat: 91, lon: 0, k: 1 }, { lat: 0, lon: 181, k: 1 }, { lat: 0, lon: 0, k: 0 }, { lat: 0, lon: 0, k: 1.5 }, { lat: 0, lon: 0 }]) {
      expect(code(() => V.nearestPlacesRequest(bad))).toBe('INVALID_INPUT')
    }
  })
  it('computeMatch (plan E11): two chart inputs and full settings', () => {
    const req = V.computeMatchRequest({ bride: INPUT, groom: { ...INPUT, name: 'g' }, settings: S })
    expect(req.groom.name).toBe('g')
    expect(code(() => V.computeMatchRequest({ bride: INPUT, settings: S }))).toBe('INVALID_INPUT')
    expect(code(() => V.computeMatchRequest({ bride: INPUT, groom: INPUT }))).toBe('INVALID_SETTINGS')
  })
  it('transitLedger (plan E13a): a forward window of at most 120 years, distinct bodies', () => {
    const base = { input: INPUT, settings: S, startJdUt: 2460000.5, endJdUt: 2460000.5 + 365 }
    expect(V.transitLedgerRequest(base).bodies).toBeUndefined()
    expect(V.transitLedgerRequest({ ...base, bodies: ['Sa', 'Ju'] }).bodies).toEqual(['Sa', 'Ju'])
    expect(V.transitLedgerRequest({ ...base, endJdUt: base.startJdUt + V.TRANSIT_LEDGER_MAX_DAYS }).endJdUt).toBe(base.startJdUt + V.TRANSIT_LEDGER_MAX_DAYS)
    for (const bad of [
      { ...base, endJdUt: base.startJdUt },
      { ...base, endJdUt: base.startJdUt - 1 },
      { ...base, endJdUt: base.startJdUt + V.TRANSIT_LEDGER_MAX_DAYS + 1 },
      { ...base, bodies: ['Sa', 'Sa'] },
      { ...base, bodies: ['Pl'] },
      { ...base, bodies: Array.from({ length: 10 }, () => 'Su') },
    ]) {
      expect(code(() => V.transitLedgerRequest(bad))).toBe('INVALID_INPUT')
    }
  })
  it('acceptDefaultChanges (D21): an array of id strings, possibly empty', () => {
    expect(V.acceptDefaultChangesRequest({ ids: [] })).toEqual({ ids: [] })
    expect(V.acceptDefaultChangesRequest({ ids: ['calc.panchanga.calendarAyanamsa'], x: 1 })).toEqual({ ids: ['calc.panchanga.calendarAyanamsa'] })
    for (const bad of [{}, { ids: 'a' }, { ids: [1] }, { ids: [''] }, { ids: ['x'.repeat(201)] }, { ids: Array.from({ length: 501 }, () => 'a') }]) {
      expect(code(() => V.acceptDefaultChangesRequest(bad))).toBe('INVALID_INPUT')
    }
  })
})
