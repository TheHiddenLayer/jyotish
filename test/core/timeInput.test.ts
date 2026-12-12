/**
 * Iṣṭakāla time input (spec astro-core §4.1.1, rules IK-1 … IK-9; plan E4c, plan-fixes E4 item 6; NORTH-STAR §2.1,
 * CAN-010, ORC-T9).
 *
 * Expected values come from outside this repository: every vector of test/fixtures/external/E4c.json (P.V.R. Narasimha
 * Rao's textbook, Drik Panchang, timeanddate.com), the clock-time resolution of the same birth (`resolveTime`, the
 * independent §4.1 path) for the round trips, the spec's own message templates, and hand arithmetic on the input
 * (4 minutes of clock per degree of longitude). Nothing is taken from the resolver's own output except where a test
 * checks internal consistency (two paths of the resolver that must agree).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DateTime } from 'luxon'
import type { CalcSettings, ChartInput, DeepPartial, GeoPosition, IshtakalaGhatiUnit, LocalDateTime, Place, TimeResolution } from '@shared/types'
import { ISHTAKALA_GHATI_MAX, ISHTAKALA_UNIT_PHRASES, SUNRISE_DEFINITION_LABELS } from '@shared/constants'
import { zoneRulesFor } from '@shared/tz'
import { computeChart, computeChartForInstant, initEphemeris } from '@engine/index'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { ephemerisRange, nextSunEvent, sunriseOnCivilDate, sweDeltaTSeconds } from '@engine/ephemeris'
import { dateLineShift } from '@engine/math'
import { vedicDayAt } from '@engine/vedicDay'
import { civilNoonOffset, resolveTime, TimeError, tzdataVersion } from '@engine/time'
import { civilDateRangeText, daysInMonth, isCivilDateInRange, utcMsOfJdUt, utcMsToJd, validateCivilDate } from '@engine/time/civil'
import { clockDaySunrise, clockMidnightMs, formatCount, formatGhatiVighati, ishtakalaDay, ishtakalaInstant, plainDecimal, resolveIshtakala, resolveTimeInput } from '@engine/timeInput'
import { unknownDay } from '@engine/unknownTime'
import { timeExtDump, type DumpTimeExt } from '@engine/dumpExt/time'
import { ITEMS as SKY_SETTING_ITEMS } from '../../src/renderer/src/model/settingsMeta/sky'

initEphemeris(resolve('resources/ephe'))

// ---------------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------------

const JD_UNIX = 2440587.5
const DAY_MS = 86_400_000

/** A local clock reading "YYYY-MM-DDTHH:MM:SS[.sss]" on a uniform scale (JD, read as if it were UT). */
function localJd(iso: string): number {
  return JD_UNIX + Date.parse(`${iso}Z`) / DAY_MS
}
function msOfLocal(iso: string): number {
  return Date.parse(`${iso}Z`)
}
function wallMsOf(w: LocalDateTime): number {
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second)
}
function parseDate(s: string): { year: number; month: number; day: number } {
  const [y, m, d] = s.split('-').map(Number)
  return { year: y as number, month: m as number, day: d as number }
}

const NOON: LocalDateTime = { year: 2000, month: 1, day: 1, hour: 12, minute: 0, second: 0 }

function ikInput(place: Place, vedicDayDate: string | { year: number; month: number; day: number }, ghati: number, vighati: number): ChartInput {
  return {
    name: 'ik',
    dateTime: NOON, // not read for timeMode "ishtakala" (IK-7)
    place,
    timeMode: 'ishtakala',
    ishtakala: { vedicDayDate: typeof vedicDayDate === 'string' ? parseDate(vedicDayDate) : vedicDayDate, ghati, vighati },
  }
}

function settingsWith(patch: DeepPartial<CalcSettings>): CalcSettings {
  return mergeCalcSettings(patch, DEFAULT_CALC_SETTINGS)
}

/** The echo `TimeResolution.ishtakala.wall` (IK-8), checked present. */
function wallOf(r: TimeResolution): LocalDateTime {
  if (r.ishtakala === undefined) throw new Error('resolution has no iṣṭakāla record')
  return r.ishtakala.wall
}

function thrown(fn: () => unknown): TimeError {
  try {
    fn()
  } catch (e) {
    if (e instanceof TimeError) return e
    throw e
  }
  throw new Error('expected a TimeError')
}

const DELHI: Place = { name: 'New Delhi', lat: 28.635555555555555, lon: 77.22444444444444, elevation: 216, tz: 'Asia/Kolkata' }
const MUMBAI: Place = { name: 'Mumbai', lat: 19.076, lon: 72.8777, elevation: 0, tz: 'Asia/Kolkata' }
const TROMSO: Place = { name: 'Tromsø', lat: 69.6489, lon: 18.95508, elevation: 0, tz: 'Europe/Oslo' }
const UPPER = settingsWith({ core: { sunrise: { definition: 'upperLimbRefracted' } } })
const S0 = DEFAULT_CALC_SETTINGS

// ---------------------------------------------------------------------------------------------------
// External vectors (test/fixtures/external/E4c.json)
// ---------------------------------------------------------------------------------------------------

interface ArithInput {
  vedicDayDate?: string
  sunriseLocal?: string
  nextSunriseLocal?: string
  ghati: number
  vighati: number
  unit: IshtakalaGhatiUnit
}
interface ArithExpected {
  local?: string
  error?: string
  birthCivilDate?: string
  countedFromPreviousCivilDate?: boolean
}
interface Vector {
  id: string
  tier: 'arithmetic' | 'pipeline' | 'chart'
  title: string
  input: ArithInput & {
    place?: Omit<Place, 'name'>
    settings?: DeepPartial<CalcSettings>
    ishtakala?: { vedicDayDate: { year: number; month: number; day: number }; ghati: number; vighati: number }
    /** Chart tier: the input's time mode and dateTime (a clock reading, or the intake's iṣṭakāla placeholder). */
    timeMode?: ChartInput['timeMode']
    dateTime?: LocalDateTime
  }
  expected: ArithExpected & {
    wall?: string
    offsetMinutes?: number
    missing?: string
    sunriseCivilDate?: string
    clockSunriseKind?: string
    clockSunriseLocal?: string
    suggestedVedicDayDate?: string | null
    /** The exact error message (IK-7 step 7 vectors). */
    message?: string
    /** A regular expression for the error message, or for an accepted input the TIME_ISHTAKALA_RESOLVED message. */
    messagePattern?: string
    /** Chart tier: ChartResult.panchanga.vara and the civil date of ChartResult.input.dateTime. */
    vara?: { index: number; civilWeekday: number; differsFromCivil: boolean }
    echoDate?: string
    /** The codes of an accepted result's warnings, in order (IK-8). */
    warningCodes?: string[]
    /** IK-8's TIME_HISTORICAL_ZONE: severity, message pattern, a subset of data and keys absent from data. */
    historicalZone?: { severity: string; messagePattern: string; data: Record<string, unknown>; absentData: string[] }
    /**
     * IK-8's TIME_TERRITORY_LEGAL_TIME (fix of 2026-12-08: the sunrise and the birth on different clocks): severity,
     * message pattern, data (a subset; numbers within 1e-9) and keys absent from data; `clocks` names each instant's
     * clock for the oracle.
     */
    territoryLegal?: { severity: string; messagePattern: string; data: Record<string, unknown>; absentData?: string[] }
  }
  alsoExpected?: { unit: IshtakalaGhatiUnit; local: string; toleranceSeconds: number }
  inverse?: { elapsedGhati?: number; elapsedGhatiTolerance?: number; elapsedMinutes?: number }
  cases?: { input: ArithInput; expected: ArithExpected }[]
  common?: Partial<ArithInput>
  tolerance?: { seconds: number }
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E4c.json'), 'utf8')) as { vectors: Vector[] }
const ARITHMETIC = FIXTURE.vectors.filter((v) => v.tier === 'arithmetic')
const PIPELINE = FIXTURE.vectors.filter((v) => v.tier === 'pipeline')
const CHART = FIXTURE.vectors.filter((v) => v.tier === 'chart')

describe('external vectors: arithmetic tier (IK-1, IK-2, IK-4, IK-5 on the source’s own sunrise)', () => {
  it('the fixture holds the 10 arithmetic, 38 pipeline and 2 chart vectors', () => {
    expect(ARITHMETIC.map((v) => v.id)).toEqual(Array.from({ length: 10 }, (_, i) => `E4c-A${i + 1}`))
    expect(PIPELINE.map((v) => v.id)).toEqual(Array.from({ length: 38 }, (_, i) => `E4c-P${i + 1}`))
    expect(CHART.map((v) => v.id)).toEqual(['E4c-C1', 'E4c-C2'])
  })

  /** One arithmetic check: IK-4/IK-5 on the source's S (and N) as local clock JDs. */
  function check(id: string, inp: ArithInput, exp: ArithExpected, tolSeconds: number): ReturnType<typeof ishtakalaInstant> {
    const S = localJd(inp.sunriseLocal as string)
    // A source that gives no next sunrise (A1–A4) tests only the mean-ghaṭī formula, which does not read N.
    if (inp.nextSunriseLocal === undefined) expect(inp.unit, id).toBe('mean24min')
    const N = inp.nextSunriseLocal === undefined ? Number.POSITIVE_INFINITY : localJd(inp.nextSunriseLocal)
    const r = ishtakalaInstant(S, N, inp.ghati, inp.vighati, inp.unit)
    expect(r.elapsedVighati, id).toBe(inp.ghati * 60 + inp.vighati)
    if (exp.error !== undefined) {
      expect(exp.error, id).toBe('TIME_ISHTAKALA_RANGE')
      expect(r.inRange, id).toBe(false)
      return r
    }
    expect(r.inRange, id).toBe(true)
    const gotMs = (r.jdUt - JD_UNIX) * DAY_MS
    expect(Math.abs(gotMs - msOfLocal(exp.local as string)), `${id} ${exp.local}`).toBeLessThanOrEqual(tolSeconds * 1000)
    if (exp.birthCivilDate !== undefined) {
      const birthDate = new Date(Math.round(gotMs)).toISOString().slice(0, 10)
      expect(birthDate, id).toBe(exp.birthCivilDate)
      expect(birthDate > (inp.vedicDayDate as string), id).toBe(exp.countedFromPreviousCivilDate)
    }
    return r
  }

  for (const v of ARITHMETIC) {
    it(`${v.id}: ${v.title}`, () => {
      const tol = v.tolerance?.seconds ?? 0
      if (v.cases !== undefined) {
        for (const c of v.cases) check(`${v.id} ${JSON.stringify(c.input)}`, { ...(v.common as ArithInput), ...c.input }, c.expected, tol)
        return
      }
      const r = check(v.id, v.input, v.expected, tol)
      if (v.alsoExpected !== undefined) {
        check(`${v.id} (${v.alsoExpected.unit})`, { ...v.input, unit: v.alsoExpected.unit }, { local: v.alsoExpected.local }, v.alsoExpected.toleranceSeconds)
      }
      const S = localJd(v.input.sunriseLocal as string)
      if (v.inverse?.elapsedGhati !== undefined) {
        const tolG = v.inverse.elapsedGhatiTolerance ?? 1e-9
        // the source's own clock difference (1 ghaṭī = 1440 s), in exact millisecond arithmetic
        const elapsedMs = msOfLocal(v.expected.local as string) - msOfLocal(v.input.sunriseLocal as string)
        expect(Math.abs(elapsedMs / 1000 / 1440 - v.inverse.elapsedGhati)).toBeLessThanOrEqual(tolG)
        expect(Math.abs(r.elapsedVighati / 60 - v.inverse.elapsedGhati)).toBeLessThanOrEqual(tolG)
      }
      if (v.inverse?.elapsedMinutes !== undefined) {
        expect(Math.abs((r.jdUt - S) * 1440 - v.inverse.elapsedMinutes)).toBeLessThanOrEqual(1e-6)
      }
    })
  }

  it('E4c-A1 / A7: the counts print as the sources write them (IK-8 format)', () => {
    expect(formatGhatiVighati(52 * 60 + 11.25)).toBe('52 ghaṭī 11.25 vighaṭī')
    expect(formatGhatiVighati(52 * 60 + 337 / 12)).toBe('52 ghaṭī 28.08 vighaṭī')
    expect(formatGhatiVighati(31 * 60 + 55)).toBe('31 ghaṭī 55 vighaṭī')
    expect(formatGhatiVighati(42 * 60 + 30)).toBe('42 ghaṭī 30 vighaṭī')
    expect(formatGhatiVighati(3601.75)).toBe('60 ghaṭī 1.75 vighaṭī')
  })
})

describe('external vectors: pipeline tier (IK-3, IK-5, IK-6 with the engine’s own sunrise)', () => {
  for (const v of PIPELINE) {
    it(`${v.id}: ${v.title}`, () => {
      const place: Place = { name: v.id, ...(v.input.place as Omit<Place, 'name'>) }
      const ik = v.input.ishtakala as NonNullable<Vector['input']['ishtakala']>
      const settings = settingsWith(v.input.settings as DeepPartial<CalcSettings>)
      const input = ikInput(place, ik.vedicDayDate, ik.ghati, ik.vighati)
      const tol = v.tolerance?.seconds ?? 0
      if (v.expected.error !== undefined) {
        const e = thrown(() => resolveTimeInput(input, settings))
        expect(e.code).toBe(v.expected.error)
        if (v.expected.message !== undefined) expect(e.message).toBe(v.expected.message)
        if (v.expected.messagePattern !== undefined) expect(e.message).toMatch(new RegExp(v.expected.messagePattern))
        if (v.expected.missing !== undefined) expect(e.details?.['missing']).toBe(v.expected.missing)
        if (v.expected.clockSunriseKind !== undefined) {
          // IK-6: the Sun rises on that clock date; the record names that sunrise, its kind and what to enter
          expect(e.details?.['clockSunriseKind']).toBe(v.expected.clockSunriseKind)
          expect(e.details?.['suggestedVedicDayDate']).toBe(v.expected.suggestedVedicDayDate)
          const at = e.details?.['clockSunriseJdUt'] as number
          const utc = utcMsOfJdUt(at, settings.core.time.jdConversion)
          const local = utc + DateTime.fromMillis(Math.round(utc), { zone: place.tz }).offset * 60_000 // zone offset from luxon, not the engine
          expect(Math.abs(local - msOfLocal(v.expected.clockSunriseLocal as string)), `${v.id} clock sunrise`).toBeLessThanOrEqual(tol * 1000)
          // the message names that sunrise on its clock date, never "No sunrise at this place on <date>"
          const civil = (v.expected.clockSunriseLocal as string).slice(0, 10)
          expect(e.message).toMatch(new RegExp(`^The sunrise at this place at \\d\\d:\\d\\d:\\d\\d on ${civil} \\(sunrise: `))
        }
        return
      }
      const r = resolveTimeInput(input, settings)
      if (r === null) throw new Error('not resolved')
      // The local clock instant (UTC to the ms + the offset in force) is within the vector's tolerance ...
      const local = Date.parse(r.utcIso as string) + (r.offsetMinutes as number) * 60_000
      expect(Math.abs(local - msOfLocal(v.expected.wall as string)), `${v.id} local ${new Date(local).toISOString()}`).toBeLessThanOrEqual(tol * 1000)
      // ... and the echo is that clock reading with its seconds truncated (IK-8; 1 ms for the ms rounding of utcIso)
      const behind = local - wallMsOf(wallOf(r))
      expect(behind, `${v.id} echo ${JSON.stringify(wallOf(r))}`).toBeGreaterThanOrEqual(-1)
      expect(behind).toBeLessThan(1001)
      if (v.expected.offsetMinutes !== undefined) expect(r.offsetMinutes).toBe(v.expected.offsetMinutes)
      if (v.expected.messagePattern !== undefined) expect(r.warnings[0]?.message).toMatch(new RegExp(v.expected.messagePattern))
      const data = r.warnings[0]?.data ?? {}
      if (v.expected.birthCivilDate !== undefined) expect(data['birthCivilDate']).toBe(v.expected.birthCivilDate)
      if (v.expected.countedFromPreviousCivilDate !== undefined) expect(data['countedFromPreviousCivilDate']).toBe(v.expected.countedFromPreviousCivilDate)
      if (v.expected.sunriseCivilDate !== undefined) {
        const y = String(ik.vedicDayDate.year).padStart(4, '0')
        const vdd = `${y}-${String(ik.vedicDayDate.month).padStart(2, '0')}-${String(ik.vedicDayDate.day).padStart(2, '0')}`
        const named = v.expected.sunriseCivilDate === vdd ? '' : ` on ${v.expected.sunriseCivilDate}`
        expect(r.warnings[0]?.message).toMatch(new RegExp(`after the sunrise of ${vdd} at \\d\\d:\\d\\d:\\d\\d${named} \\(UTC`))
      }
      if (v.expected.warningCodes !== undefined) expect(r.warnings.map((w) => w.code)).toEqual(v.expected.warningCodes)
      const hz = v.expected.historicalZone
      if (hz !== undefined) {
        const w = r.warnings.find((x) => x.code === 'TIME_HISTORICAL_ZONE')
        expect(w?.severity).toBe(hz.severity)
        expect(w?.source).toBe('astro-core §4.7')
        expect(w?.message).toMatch(new RegExp(hz.messagePattern))
        expect(w?.data).toMatchObject({ ...hz.data, tzdataVersion: zoneRulesFor(place.tz).version })
        for (const k of hz.absentData) expect(w?.data, `${v.id} data.${k}`).not.toHaveProperty(k)
      }
      const tl = v.expected.territoryLegal
      if (tl !== undefined) {
        const w = r.warnings.find((x) => x.code === 'TIME_TERRITORY_LEGAL_TIME')
        expect([w?.severity, w?.source], v.id).toEqual([tl.severity, 'astro-core §4.4'])
        expect(w?.message).toMatch(new RegExp(tl.messagePattern))
        for (const [k, want] of Object.entries(tl.data)) {
          const got = w?.data?.[k]
          if (typeof want === 'number') expect(got, `${v.id} data.${k}`).toBeCloseTo(want, 9)
          else expect(got, `${v.id} data.${k}`).toBe(want)
        }
        for (const k of tl.absentData ?? []) expect(w?.data, `${v.id} data.${k}`).not.toHaveProperty(k)
      }
    })
  }
})

describe('external vectors: chart tier (the vāra is the weekday of the Vedic day’s sunrise on its own clock)', () => {
  // E4c-C1 and C2 ran as expected failures until E15's chart.ts took the vāra's date-line shift at the sunrise that
  // began the Vedic day (unknown-time UT-10.7; astro-core §4.1.1 IK-8, "Changed 2026-12-07 (E15 chart.ts)"). They are
  // ordinary tests now, and no chart vector is pending.
  it('no chart-tier vector is pending', () => {
    expect(CHART.map((v) => v.id)).toEqual(['E4c-C1', 'E4c-C2'])
    for (const v of CHART) expect(v).not.toHaveProperty('pending')
  })
  for (const v of CHART) {
    it(`${v.id}: ${v.title}`, () => {
      const place: Place = { name: v.id, ...(v.input.place as Omit<Place, 'name'>) }
      const input: ChartInput = {
        name: v.id,
        dateTime: v.input.dateTime as LocalDateTime,
        place,
        timeMode: v.input.timeMode as ChartInput['timeMode'],
        ...(v.input.ishtakala === undefined ? {} : { ishtakala: v.input.ishtakala }),
      }
      const chart = computeChart(input, settingsWith(v.input.settings as DeepPartial<CalcSettings>))
      if (v.expected.echoDate !== undefined) {
        const d = chart.input.dateTime
        expect(`${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`).toBe(v.expected.echoDate)
      }
      expect(chart.panchanga.vara).toMatchObject(v.expected.vara as object)
    })
  }

  // What E4c contributes to those vectors is in place: the iṣṭakāla names the sunrise of 2011-12-29, and the Vedic day
  // that began there, read with the k of the clock in force at that sunrise (−10:00, k = 0), is Thursday's.
  it('E4c-C1, C2: both births are in the Vedic day of the 2011-12-29 sunrise; on its own clock (k = 0) that day is Thursday', () => {
    const [c1, c2] = CHART as [Vector, Vector]
    const place: Place = { name: 'Apia', ...(c1.input.place as Omit<Place, 'name'>) }
    const clock = resolveTime({ name: 'c1', dateTime: c1.input.dateTime as LocalDateTime, place, timeMode: 'zone' }, S0)
    const ik = resolveIshtakala({ ...ikInput(place, c2.input.ishtakala?.vedicDayDate as { year: number; month: number; day: number }, 50, 0), dateTime: c2.input.dateTime as LocalDateTime }, S0)
    // zdump: +14:00 at 03:00 on 12-31 (k = round((840 + 687.07)/1440) = 1); −10:00 on 12-29 (k = round((−600 + 687.07)/1440) = 0)
    expect([clock.status, clock.offsetMinutes, ik.offsetMinutes]).toEqual(['ok', 840, 840])
    expect([dateLineShift(840, place.lon), dateLineShift(-600, place.lon)]).toEqual([1, 0])
    expect(civilNoonOffset(place, { year: 2011, month: 12, day: 29 }, S0).minutes).toBe(-600)
    expect(ik.warnings[0]?.message).toMatch(/^Birth time from iṣṭakāla 50 ghaṭī 0 vighaṭī after the sunrise of 2011-12-29 at \d\d:\d\d:\d\d \(UTC−10:00\);/)
    expect(wallOf(ik)).toMatchObject({ year: 2011, month: 12, day: 31, hour: 3 })
    const atSunriseClock: GeoPosition = { lat: place.lat, lon: place.lon, elevation: place.elevation ?? 0, dateLineShift: 0 }
    for (const t of [clock.jdUt as number, ik.jdUt as number]) {
      const day = vedicDayAt(t, atSunriseClock, S0)
      expect(day.sunrise).toBe(ik.ishtakala?.sunriseJdUt)
      expect(day.vara?.index).toBe(4) // Thursday (the Gregorian calendar: 2011-12-29 is a Thursday)
    }
    expect(new Date(Date.UTC(2011, 11, 29)).getUTCDay()).toBe(4)
  })
})

// ---------------------------------------------------------------------------------------------------
// ORC-T9 and the round trip (IK-INV1), IK-INV2
// ---------------------------------------------------------------------------------------------------

/** The fields of an E4b.json `resolveTime` vector that these tests read. */
interface E4bZoneVector {
  id: string
  input: { dateTime: string; place: { name: string; lat: number; lon: number; tz: string } }
  expected: {
    offsetMinutes: number
    utcIso: string
    data?: Record<string, Record<string, string | number>>
    message?: Record<string, string>
    severity?: Record<string, string>
  }
}

interface ClockCase {
  label: string
  place: Place
  dateTime: LocalDateTime
  settings?: DeepPartial<CalcSettings>
}

/** IK-INV1: the clock chart's instant, entered as an iṣṭakāla from the sunrise of its own Vedic day. */
function roundTrip(c: ClockCase): { clock: TimeResolution; ik: TimeResolution; ghati: number; vighati: number; vedicDayDate: string; sunrise: number } {
  const settings = settingsWith(c.settings ?? {})
  const clock = resolveTime({ name: c.label, dateTime: c.dateTime, place: c.place, timeMode: 'zone' }, settings)
  if (clock.status !== 'ok' || clock.jdUt === null || clock.offsetMinutes === null) throw new Error(`${c.label}: clock time not resolved`)
  const t0 = clock.jdUt
  const geo: GeoPosition = { lat: c.place.lat, lon: c.place.lon, elevation: c.place.elevation ?? 0, dateLineShift: dateLineShift(clock.offsetMinutes, c.place.lon) }
  const sunrise = vedicDayAt(t0, geo, settings).sunrise
  if (sunrise === null) throw new Error(`${c.label}: polar`)
  // D = the civil date of that sunrise at the place, on the birth's clock (no clock change between the two here)
  const vedicDayDate = new Date(Math.round((sunrise - JD_UNIX) * DAY_MS + clock.offsetMinutes * 60_000)).toISOString().slice(0, 10)
  const e0 = (t0 - sunrise) * 3600
  const ghati = Math.floor(e0 / 60)
  const vighati = e0 - 60 * ghati
  const ik = resolveIshtakala(ikInput(c.place, vedicDayDate, ghati, vighati), settings)
  return { clock, ik, ghati, vighati, vedicDayDate, sunrise }
}

function expectSameBirth(c: ClockCase, rt: ReturnType<typeof roundTrip>): void {
  const { clock, ik } = rt
  expect(Math.abs((ik.jdUt as number) - (clock.jdUt as number)), `${c.label} jdUt`).toBeLessThanOrEqual(1e-9)
  expect(Math.abs((ik.jdTt as number) - (clock.jdTt as number)), `${c.label} jdTt`).toBeLessThanOrEqual(1e-9)
  expect(wallOf(ik), `${c.label} echo`).toEqual(c.dateTime)
  expect(ik.offsetMinutes, `${c.label} offset`).toBe(clock.offsetMinutes)
  expect(ik.offsetSource, `${c.label} offsetSource`).toBe(clock.offsetSource)
  expect(ik.lmtEra, `${c.label} lmtEra`).toBe(clock.lmtEra)
  expect(ik.utcIso, `${c.label} utcIso`).toBe(clock.utcIso)
}

describe('ORC-T9 and the round trip (IK-INV1)', () => {
  it('ORC-T9: Mumbai 2025-06-22 04:00 IST entered on the previous civil date (ghaṭī ≈ 55) is the same birth', () => {
    const c: ClockCase = { label: 'Mumbai 04:00 IST', place: MUMBAI, dateTime: { year: 2025, month: 6, day: 22, hour: 4, minute: 0, second: 0 } }
    const rt = roundTrip(c)
    expect(rt.vedicDayDate).toBe('2025-06-21')
    // 04:00 is about 22 h after a ~06:00 sunrise: 22 × 2.5 ≈ 55 ghaṭī (NORTH-STAR ORC-T9)
    expect(Math.abs(rt.ghati + rt.vighati / 60 - 55)).toBeLessThan(1)
    expectSameBirth(c, rt)
    const data = rt.ik.warnings[0]?.data ?? {}
    expect(data['birthCivilDate']).toBe('2025-06-22')
    expect(data['countedFromPreviousCivilDate']).toBe(true)
  })

  const CASES: ClockCase[] = [
    { label: 'New Delhi pre-dawn, upper limb', place: DELHI, dateTime: { year: 2026, month: 12, day: 8, hour: 4, minute: 0, second: 0 }, settings: { core: { sunrise: { definition: 'upperLimbRefracted' } } } },
    { label: 'New York, daylight time', place: { name: 'New York', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' }, dateTime: { year: 2024, month: 7, day: 4, hour: 13, minute: 45, second: 30 } },
    { label: 'London, just before midnight', place: { name: 'London', lat: 51.5074, lon: -0.1278, elevation: 11, tz: 'Europe/London' }, dateTime: { year: 1975, month: 2, day: 10, hour: 23, minute: 59, second: 59 } },
    { label: 'Kolkata 1850 (birthplace LMT era), pre-dawn', place: { name: 'Kolkata', lat: 22.5726, lon: 88.3639, elevation: 9, tz: 'Asia/Kolkata' }, dateTime: { year: 1850, month: 3, day: 1, hour: 5, minute: 0, second: 0 } },
    { label: 'Kolkata 1850 (zone LMT policy)', place: { name: 'Kolkata', lat: 22.5726, lon: 88.3639, elevation: 9, tz: 'Asia/Kolkata' }, dateTime: { year: 1850, month: 3, day: 1, hour: 15, minute: 10, second: 7 }, settings: { core: { time: { lmtPolicy: 'zoneLmt' } } } },
    { label: 'Apia (date line, k = +1), pre-dawn', place: { name: 'Apia', lat: -13.833333333333334, lon: -171.76666666666668, elevation: 2, tz: 'Pacific/Apia' }, dateTime: { year: 2026, month: 12, day: 7, hour: 3, minute: 0, second: 0 } },
    { label: 'Sydney, summer time', place: { name: 'Sydney', lat: -33.8688, lon: 151.2093, elevation: 58, tz: 'Australia/Sydney' }, dateTime: { year: 2000, month: 1, day: 1, hour: 12, minute: 0, second: 0 } },
    { label: 'Reykjavik midsummer, disc centre refracted', place: { name: 'Reykjavik', lat: 64.1466, lon: -21.9426, elevation: 0, tz: 'Atlantic/Reykjavik' }, dateTime: { year: 1990, month: 6, day: 21, hour: 2, minute: 30, second: 0 }, settings: { core: { sunrise: { definition: 'discCentreRefracted' } } } },
    { label: 'Mumbai, legacy julday conversion', place: MUMBAI, dateTime: { year: 1999, month: 12, day: 31, hour: 23, minute: 59, second: 59 }, settings: { core: { time: { jdConversion: 'julday' } } } },
    { label: 'Ujjain 1800-02-01 (first supported date)', place: { name: 'Ujjain', lat: 23.1765, lon: 75.7885, elevation: 494, tz: 'Asia/Kolkata' }, dateTime: { year: 1800, month: 2, day: 1, hour: 18, minute: 30, second: 0 } },
    { label: 'Ujjain 2399-11-30 (last supported date)', place: { name: 'Ujjain', lat: 23.1765, lon: 75.7885, elevation: 494, tz: 'Asia/Kolkata' }, dateTime: { year: 2399, month: 11, day: 30, hour: 23, minute: 0, second: 0 } },
    // astro-core §4.4 LM-10: Ireland under Europe/London kept its own mean time until 1880-08-02, so the echo needs φ
    { label: 'Dublin 1870 under Europe/London (LM-10 territory, birthplace mean time)', place: { name: 'Dublin', lat: 53.3498, lon: -6.2603, elevation: 0, tz: 'Europe/London' }, dateTime: { year: 1870, month: 6, day: 15, hour: 10, minute: 0, second: 0 } },
  ]
  for (const c of CASES) {
    it(`${c.label}: resolves to the clock instant (1e-9 d), echo and offset`, () => {
      const rt = roundTrip(c)
      expectSameBirth(c, rt)
      // IK-INV2: the accepted instant lies in the Vedic day that S begins
      const settings = settingsWith(c.settings ?? {})
      const geo: GeoPosition = { lat: c.place.lat, lon: c.place.lon, elevation: c.place.elevation ?? 0, dateLineShift: dateLineShift(rt.clock.offsetMinutes as number, c.place.lon) }
      const day = vedicDayAt(rt.ik.jdUt as number, geo, settings)
      expect(day.sunrise).toBe(rt.ik.ishtakala?.sunriseJdUt)
      expect(day.flags.ishta).toBe(true)
    })
  }

  it('DST overlap (New York, 2026-11-01 01:30, twice): each instant echoes 01:30:00 with the offset that says which', () => {
    const ny: Place = { name: 'New York', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' }
    const wall: LocalDateTime = { year: 2026, month: 11, day: 1, hour: 1, minute: 30, second: 0 }
    for (const offsetMinutes of [-240, -300]) {
      const clock = resolveTime({ name: 'ny', dateTime: wall, place: ny, timeMode: 'zone', offsetChoice: { offsetMinutes } }, S0)
      expect(clock.status).toBe('ok')
      const t0 = clock.jdUt as number
      const sunrise = vedicDayAt(t0, { lat: ny.lat, lon: ny.lon, elevation: ny.elevation ?? 0, dateLineShift: 0 }, S0).sunrise as number
      const e0 = (t0 - sunrise) * 3600
      const ghati = Math.floor(e0 / 60)
      // pre-dawn: counted from the sunrise of 31 October (EDT, UTC−4)
      const r = resolveIshtakala(ikInput(ny, '2026-10-31', ghati, e0 - 60 * ghati), S0)
      expect(Math.abs((r.jdUt as number) - t0)).toBeLessThanOrEqual(1e-9)
      expect(wallOf(r)).toEqual(wall)
      expect(r.offsetMinutes).toBe(offsetMinutes)
      expect(r.utcIso).toBe(clock.utcIso)
      expect(r.warnings[0]?.message).toContain('(UTC−04:00)') // the sunrise clock is EDT in both cases
    }
  })

  it('LM-10: an Irish birthplace before 1880-08-02 echoes Dublin mean time, not GMT (offset 4 min per degree)', () => {
    const rt = roundTrip(CASES[CASES.length - 1] as ClockCase)
    expect(rt.ik.offsetSource).toBe('birthplaceLmt')
    expect(rt.ik.offsetMinutes).toBeCloseTo(-6.2603 * 4, 12) // −25.0412 min
    expect(rt.ik.warnings[0]?.message).toContain('(UTC−00:25:02)') // 25 min 2.47 s → 25:02
  })

  it('the birthplace-LMT round trip reports the offset 4 min per degree of longitude, with seconds in the message', () => {
    const rt = roundTrip(CASES[3] as ClockCase)
    expect(rt.ik.offsetSource).toBe('birthplaceLmt')
    expect(rt.ik.lmtEra).toBe(true)
    expect(rt.ik.offsetMinutes).toBeCloseTo(88.3639 * 4, 12)
    // 353.4556 min = +5:53:27 (rounded second)
    expect(rt.ik.warnings[0]?.message).toContain('(UTC+05:53:27)')
  })
})

// ---------------------------------------------------------------------------------------------------
// IK-INV3, IK-INV4, IK-5 edges
// ---------------------------------------------------------------------------------------------------

describe('instants and range (IK-4, IK-5, IK-INV3, IK-INV4)', () => {
  const geoDelhi: GeoPosition = { lat: DELHI.lat, lon: DELHI.lon, elevation: DELHI.elevation ?? 0, dateLineShift: 0 }
  const day = ishtakalaDay({ year: 2026, month: 12, day: 7 }, geoDelhi, UPPER)
  const S = day.sunrise as number
  const N = day.nextSunrise as number

  it('IK-INV3: E = 0 gives exactly the sunrise, through the resolver and the dump arithmetic', () => {
    expect(S).not.toBeNull()
    for (const unit of ['mean24min', 'dayFraction'] as const) {
      expect(ishtakalaInstant(S, N, 0, 0, unit).jdUt).toBe(S)
      const r = resolveIshtakala(ikInput(DELHI, '2026-12-07', 0, 0), settingsWith({ core: { sunrise: { definition: 'upperLimbRefracted' }, time: { ishtakalaGhatiUnit: unit } } }))
      expect(r.jdUt).toBe(S)
      expect(r.ishtakala?.sunriseJdUt).toBe(S)
      expect(r.ishtakala?.nextSunriseJdUt).toBe(N)
    }
  })

  it('IK-INV3: for a fixed day the instant never decreases as the count grows', () => {
    for (const unit of ['mean24min', 'dayFraction'] as const) {
      let last = -Infinity
      for (let e = 0; e < 3600; e += 0.37) {
        const g = Math.floor(e / 60)
        const r = ishtakalaInstant(S, N, g, e - 60 * g, unit)
        expect(r.inRange).toBe(true)
        expect(r.jdUt).toBeGreaterThanOrEqual(last)
        last = r.jdUt
      }
    }
  })

  it('IK-INV4: under dayFraction every E < 3600 whose instant rounds below N is accepted; 60 ghaṭī is the next Vedic day', () => {
    for (const [g, v] of [[0, 0], [0, 1e-9], [30, 0], [59, 59.99], [59, 59.995], [59, 59.999999]] as const) {
      expect(ishtakalaInstant(S, N, g, v, 'dayFraction').inRange, `${g} ${v}`).toBe(true)
    }
    const last = ishtakalaInstant(S, N, 59, 59.999999, 'dayFraction')
    expect(last.jdUt).toBeLessThan(N)
    // within about 1e-6 vighaṭī of 3600 (some 20 µs, half a JD step near 2.46e6) the instant rounds to N: E < L, refused
    for (const v of [59.9999999, 59.9999999999]) {
      const near = ishtakalaInstant(S, N, 59, v, 'dayFraction')
      expect([near.elapsedVighati < near.dayVighati, near.inRange, near.jdUt >= N], String(v)).toEqual([true, false, true])
    }
    expect((N - S) * 86400e6 * (1e-6 / 3600)).toBeLessThan(30) // 1e-6 vighaṭī of this day, in µs: about 24
    expect(ishtakalaInstant(S, N, 60, 0, 'dayFraction').inRange).toBe(false)
    expect(ishtakalaInstant(S, N, 60, 0, 'dayFraction').dayVighati).toBe(3600)
  })

  it('IK-5: mean ghaṭī — valid up to (not at) the next sunrise; the day length is (N − S)·3600 vighaṭī', () => {
    const l = (N - S) * 3600
    expect(l).toBeGreaterThan(3600) // a December day at Delhi is longer than 24 h (Drik: 24 h 00 min 42 s)
    const below = l - 1e-4
    const gb = Math.floor(below / 60)
    expect(ishtakalaInstant(S, N, gb, below - 60 * gb, 'mean24min').inRange).toBe(true)
    const ga = Math.floor(l / 60)
    const atOrAbove = ishtakalaInstant(S, N, ga, l - 60 * ga + 1e-4, 'mean24min')
    expect(atOrAbove.inRange).toBe(false)
    expect(atOrAbove.dayVighati).toBe(l)
  })

  it('IK-5: the second test (t < N) refuses a count that lands on N within a rounding step', () => {
    // Drik's New Delhi day of 86 442 s (E4c-A9): E = L exactly in real arithmetic; in doubles E < L may hold.
    const s = localJd('2026-12-07T01:30:46')
    const n = localJd('2026-12-08T01:31:28')
    const r = ishtakalaInstant(s, n, 60, 1.75, 'mean24min')
    expect(r.inRange).toBe(false)
    expect(r.jdUt).toBeGreaterThanOrEqual(n)
  })
})

// ---------------------------------------------------------------------------------------------------
// IK-7 validation
// ---------------------------------------------------------------------------------------------------

describe('input validation (IK-7)', () => {
  const ok = ikInput(DELHI, '2026-12-07', 10, 30)
  const withIk = (patch: Record<string, unknown>): ChartInput => ({ ...ok, ishtakala: { ...(ok.ishtakala as object), ...patch } as unknown as ChartInput['ishtakala'] })
  const withPlace = (patch: Partial<Record<keyof Place, unknown>>): ChartInput => ({ ...ok, place: { ...DELHI, ...patch } as Place })

  const CASES: [string, ChartInput, string, RegExp][] = [
    ['no ishtakala', { ...ok, ishtakala: undefined }, 'INVALID_INPUT', /^timeMode "ishtakala" needs input\.ishtakala$/],
    ['ishtakala null', { ...ok, ishtakala: null as unknown as ChartInput['ishtakala'] }, 'INVALID_INPUT', /needs input\.ishtakala/],
    ['no vedicDayDate', withIk({ vedicDayDate: undefined }), 'INVALID_INPUT', /ishtakala\.vedicDayDate must be a date/],
    ['fractional day', withIk({ vedicDayDate: { year: 2026, month: 12, day: 7.5 } }), 'INVALID_INPUT', /vedicDayDate\.day must be an integer/],
    ['month 13', withIk({ vedicDayDate: { year: 2026, month: 13, day: 1 } }), 'INVALID_INPUT', /month 13 out of range/],
    ['vedicDayDate as text', withIk({ vedicDayDate: '2026-12-07' }), 'INVALID_INPUT', /^ishtakala\.vedicDayDate must be a date \{year, month, day\}$/],
    ['fractional year', withIk({ vedicDayDate: { year: 2026.5, month: 12, day: 7 } }), 'INVALID_INPUT', /^ishtakala\.vedicDayDate\.year must be an integer \(got 2026\.5\)$/],
    ['2023-02-29', withIk({ vedicDayDate: { year: 2023, month: 2, day: 29 } }), 'INVALID_INPUT', /^ishtakala\.vedicDayDate\.day 29 out of range 1\.\.28$/],
    ['2026-04-31', withIk({ vedicDayDate: { year: 2026, month: 4, day: 31 } }), 'INVALID_INPUT', /^ishtakala\.vedicDayDate\.day 31 out of range 1\.\.30$/],
    ['day 0', withIk({ vedicDayDate: { year: 2026, month: 12, day: 0 } }), 'INVALID_INPUT', /^ishtakala\.vedicDayDate\.day 0 out of range 1\.\.31$/],
    ['before 1800-02-01', withIk({ vedicDayDate: { year: 1800, month: 1, day: 31 } }), 'DATE_OUT_OF_RANGE', /^Date 1800-01-31 is outside the supported range 1800-02-01 \.\. 2399-11-30$/],
    ['after 2399-11-30', withIk({ vedicDayDate: { year: 2399, month: 12, day: 1 } }), 'DATE_OUT_OF_RANGE', /outside the supported range/],
    ['fractional ghati', withIk({ ghati: 1.5 }), 'INVALID_INPUT', /^ishtakala\.ghati must be a whole number of ghaṭīs from 0 to 999 \(got 1\.5\)$/],
    ['negative ghati', withIk({ ghati: -1 }), 'INVALID_INPUT', /^ishtakala\.ghati must be a whole number of ghaṭīs from 0 to 999 \(got -1\)$/],
    ['ghati as text', withIk({ ghati: '10' }), 'INVALID_INPUT', /ishtakala\.ghati/],
    // step 3's bound (E4c fix round 3): 999 passes it and reaches IK-5, which prints the count in full
    ['ghati 999', withIk({ ghati: 999 }), 'TIME_ISHTAKALA_RANGE', /^Iṣṭakāla 999 ghaṭī 30 vighaṭī does not fall in the Vedic day that began at sunrise on 2026-12-07: /],
    ['ghati 1000', withIk({ ghati: 1000 }), 'INVALID_INPUT', /^ishtakala\.ghati must be a whole number of ghaṭīs from 0 to 999 \(got 1000\)$/],
    ['ghati 1e21', withIk({ ghati: 1e21 }), 'INVALID_INPUT', /^ishtakala\.ghati must be a whole number of ghaṭīs from 0 to 999 \(got 1e\+21\)$/],
    ['ghati 1e308', withIk({ ghati: 1e308 }), 'INVALID_INPUT', /^ishtakala\.ghati must be a whole number of ghaṭīs from 0 to 999 \(got 1e\+308\)$/],
    ['ghati Infinity', withIk({ ghati: Number.POSITIVE_INFINITY }), 'INVALID_INPUT', /^ishtakala\.ghati must be a whole number of ghaṭīs from 0 to 999 \(got Infinity\)$/],
    ['vighati 60', withIk({ vighati: 60 }), 'INVALID_INPUT', /ishtakala\.vighati must be at least 0 and below 60 \(got 60\); 60 vighaṭī make 1 ghaṭī/],
    ['negative vighati', withIk({ vighati: -0.01 }), 'INVALID_INPUT', /ishtakala\.vighati/],
    ['vighati NaN', withIk({ vighati: Number.NaN }), 'INVALID_INPUT', /ishtakala\.vighati/],
    ['vighati Infinity', withIk({ vighati: Number.POSITIVE_INFINITY }), 'INVALID_INPUT', /ishtakala\.vighati/],
    ['latitude 91', withPlace({ lat: 91 }), 'INVALID_INPUT', /^latitude 91 out of range$/],
    ['longitude −181', withPlace({ lon: -181 }), 'INVALID_INPUT', /^longitude -181 out of range$/],
    ['place null', { ...ok, place: null as unknown as Place }, 'INVALID_INPUT', /^input\.place must be an object$/],
    ['elevation NaN', withPlace({ elevation: Number.NaN }), 'INVALID_INPUT', /^elevation NaN must be a finite number \(metres\) or null$/],
    ['elevation undefined', withPlace({ elevation: undefined }), 'INVALID_INPUT', /^elevation undefined must be a finite number \(metres\) or null$/],
    ['elevation as text', withPlace({ elevation: '100' }), 'INVALID_INPUT', /^elevation 100 must be a finite number \(metres\) or null$/],
    ['tz null', withPlace({ tz: null }), 'INVALID_INPUT', /^input\.place\.tz must be an IANA zone id string$/],
    ['tz a number', withPlace({ tz: 5.5 }), 'INVALID_INPUT', /^input\.place\.tz must be an IANA zone id string$/],
    ['tz empty', withPlace({ tz: '' }), 'INVALID_INPUT', /^Unknown IANA time zone ""$/],
    ['unknown zone', withPlace({ tz: 'Mars/Olympus_Mons' }), 'INVALID_INPUT', /^Unknown IANA time zone "Mars\/Olympus_Mons"$/],
    ['timeKnown false', { ...ok, timeKnown: false }, 'INVALID_INPUT', /an iṣṭakāla is a known birth time/],
  ]
  for (const [label, input, code, msg] of CASES) {
    it(`${label} → ${code}`, () => {
      const e = thrown(() => resolveIshtakala(input, S0))
      expect(e.code).toBe(code)
      expect(e.message).toMatch(msg)
    })
  }

  it('the checks run in the spec order (first failing check wins)', () => {
    const e1 = thrown(() => resolveIshtakala({ ...withPlace({ lat: 99 }), ishtakala: { vedicDayDate: { year: 2026, month: 2, day: 30 }, ghati: -1, vighati: 99 }, timeKnown: false }, S0))
    expect(e1.message).toBe('ishtakala.vedicDayDate.day 30 out of range 1..28')
    const e2 = thrown(() => resolveIshtakala({ ...withPlace({ tz: 'Nope/Nope' }), ishtakala: { vedicDayDate: { year: 1700, month: 1, day: 1 }, ghati: 1.5, vighati: 0 } }, S0))
    expect(e2.code).toBe('DATE_OUT_OF_RANGE')
    const e3 = thrown(() => resolveIshtakala({ ...withPlace({ tz: 'Nope/Nope' }), ishtakala: { vedicDayDate: { year: 2000, month: 1, day: 1 }, ghati: 1.5, vighati: 60 } }, S0))
    expect(e3.message).toMatch(/ishtakala\.ghati/)
    const e4 = thrown(() => resolveIshtakala({ ...withPlace({ lon: 200 }), ishtakala: { vedicDayDate: { year: 2000, month: 1, day: 1 }, ghati: 1, vighati: 60 } }, S0))
    expect(e4.message).toMatch(/ishtakala\.vighati/)
    const e5 = thrown(() => resolveIshtakala({ ...withPlace({ tz: 'Nope/Nope' }), timeKnown: false }, S0))
    expect(e5.message).toMatch(/Unknown IANA time zone/)
  })

  it('step 5: a null elevation is not known and reads as 0 m, also under useElevation (astro-core §5.1, 2026-12-09)', () => {
    // Until 2026-12-09 null was rejected ("elevation null must be a finite number"), and the gazetteer wrote an unknown
    // elevation as 0, which claimed sea level. Delhi's real 216 m moves the refracted sunrise, so the check has teeth.
    for (const useElevation of [false, true]) {
      const s = settingsWith({ core: { sunrise: { useElevation, definition: 'discCentreRefracted' } } })
      const unknown = resolveIshtakala(withPlace({ elevation: null }), s)
      expect(unknown.jdUt).toBe(resolveIshtakala(withPlace({ elevation: 0 }), s).jdUt)
      expect(unknown.jdUt !== resolveIshtakala(withPlace({ elevation: 216 }), s).jdUt).toBe(useElevation)
    }
  })

  it('the vighaṭī is never rounded: 59.9999999 is accepted as entered', () => {
    const r = resolveIshtakala(withIk({ vighati: 59.9999999 }), S0)
    expect(r.ishtakala?.input.vighati).toBe(59.9999999)
  })

  it('step 3: ghati is bounded at 999; every valid count is below 120 ghaṭī, so 120 … 999 reach IK-5 and print in full', () => {
    expect(ISHTAKALA_GHATI_MAX).toBe(999)
    // N is the next canonical window's sunrise (astro-core §6.4.2), so a Vedic day is shorter than 2 d = 120 ghaṭī
    for (const ghati of [120, 500, 999]) {
      const e = thrown(() => resolveIshtakala(withIk({ ghati, vighati: 59.99 }), S0))
      expect(e.code, String(ghati)).toBe('TIME_ISHTAKALA_RANGE')
      expect(e.message, String(ghati)).toMatch(new RegExp(`^Iṣṭakāla ${ghati} ghaṭī 59\\.99 vighaṭī does not fall in the Vedic day that began at sunrise on 2026-12-07: that day is 60 ghaṭī 1\\.\\d+ vighaṭī long \\(`))
      expect(e.details?.['elapsedVighati'], String(ghati)).toBe(ghati * 60 + 59.99)
    }
    expect(thrown(() => resolveIshtakala(withIk({ ghati: 1000, vighati: 0 }), S0)).code).toBe('INVALID_INPUT')
  })

  it('step 8: a pre-dawn count on the last supported date lands on 2399-12-01 and is refused', () => {
    const e = thrown(() => resolveIshtakala(ikInput(DELHI, '2399-11-30', 55, 0), S0))
    expect(e.code).toBe('DATE_OUT_OF_RANGE')
    expect(e.message).toBe('The birth falls on 2399-12-01 at this place, outside the supported range 1800-02-01 .. 2399-11-30')
    // the same date with a count that stays on it is accepted
    expect(wallOf(resolveIshtakala(ikInput(DELHI, '2399-11-30', 40, 0), S0)).day).toBe(30)
  })

  // step 7 (E4c fix rounds 1 and 2): the exact texts are vectors E4c-P20 … P25 (tzdb's zdump listings), run with the
  // pipeline tier above; these tests check what those refusals protect.
  const APIA: Place = { name: 'Apia', lat: -13.833333333333334, lon: -171.76666666666668, elevation: 0, tz: 'Pacific/Apia' }
  const MANILA: Place = { name: 'Manila', lat: 14.6042, lon: 120.9822, elevation: 0, tz: 'Asia/Manila' }

  it('step 7: Apia 2011-12-30 (skipped) is refused as the clock path refuses it; its neighbours keep their own sunrises', () => {
    // the clock path refuses every wall time of the skipped date (astro-core §4.3), so the two modes agree
    for (const hour of [0, 7, 12, 23]) {
      const clock = resolveTime({ name: 'c', dateTime: { year: 2011, month: 12, day: 30, hour, minute: 0, second: 0 }, place: APIA, timeMode: 'zone' }, S0)
      expect(clock.status, `2011-12-30 ${hour}:00`).toBe('nonexistent')
    }
    // why (IK-7 step 7): the skipped date has no noon, so IK-3's c is a neighbour's: since E4b fix round 5 the offset
    // just after the jump (astro-core §4.4 LM-5 civilNoonOffset), 12-31's +14:00 (zdump 50400 s); before it, 12-29's
    // −10:00 (zdump −36000 s)
    expect(civilNoonOffset(APIA, { year: 2011, month: 12, day: 30 }, S0).minutes).toBe(50400 / 60)
    for (const [g, v] of [[0, 0], [10, 0], [59, 59]] as const) {
      const e = thrown(() => resolveIshtakala(ikInput(APIA, '2011-12-30', g, v), S0))
      expect(e.code).toBe('INVALID_INPUT')
      expect(e.message).toMatch(/^ishtakala\.vedicDayDate 2011-12-30 did not occur at this place: /)
    }
    // the dates either side resolve, each to a sunrise on its own clock date, on the zdump offsets (−36000 s, +50400 s)
    const before = resolveIshtakala(ikInput(APIA, '2011-12-29', 0, 0), S0)
    const after = resolveIshtakala(ikInput(APIA, '2011-12-31', 0, 0), S0)
    expect(wallOf(before)).toMatchObject({ year: 2011, month: 12, day: 29 })
    expect(wallOf(after)).toMatchObject({ year: 2011, month: 12, day: 31 })
    expect([before.offsetMinutes, after.offsetMinutes]).toEqual([-600, 840])
    // G2: no two dates share a sunrise; 2011-12-29's Vedic day runs to 2011-12-31's sunrise, with no day between
    expect(before.ishtakala?.sunriseJdUt).not.toBe(after.ishtakala?.sunriseJdUt)
    expect(before.ishtakala?.nextSunriseJdUt).toBe(after.ishtakala?.sunriseJdUt)
    // so a birth at 03:00 on 2011-12-31 (before that date's sunrise) is counted from 2011-12-29, as a clock entry finds it
    const clock = resolveTime({ name: 'c', dateTime: { year: 2011, month: 12, day: 31, hour: 3, minute: 0, second: 0 }, place: APIA, timeMode: 'zone' }, S0)
    const day = vedicDayAt(clock.jdUt as number, { lat: APIA.lat, lon: APIA.lon, elevation: 0, dateLineShift: 1 }, S0)
    expect(day.sunrise).toBe(before.ishtakala?.sunriseJdUt)
  })

  it('step 7: Manila 1844-12-31 is refused under both LMT policies; 1844-12-30 and 1845-01-01 keep distinct sunrises', () => {
    for (const lmtPolicy of ['birthplaceLongitude', 'zoneLmt'] as const) {
      const settings = settingsWith({ core: { time: { lmtPolicy } } })
      // IK-3's c for the date without its noon is 1845-01-01's (east of Greenwich: zdump +29032 s, or 4λ = 483.9288 min)
      const c = civilNoonOffset(MANILA, { year: 1844, month: 12, day: 31 }, settings).minutes
      expect(c, lmtPolicy).toBeCloseTo(lmtPolicy === 'zoneLmt' ? 29032 / 60 : 4 * MANILA.lon, 9)
      expect(thrown(() => resolveIshtakala(ikInput(MANILA, '1844-12-31', 10, 0), settings)).code, lmtPolicy).toBe('INVALID_INPUT')
      const before = resolveIshtakala(ikInput(MANILA, '1844-12-30', 0, 0), settings)
      const after = resolveIshtakala(ikInput(MANILA, '1845-01-01', 0, 0), settings)
      expect(wallOf(before), lmtPolicy).toMatchObject({ year: 1844, month: 12, day: 30 })
      expect(wallOf(after), lmtPolicy).toMatchObject({ year: 1845, month: 1, day: 1 })
      expect(before.ishtakala?.nextSunriseJdUt, lmtPolicy).toBe(after.ishtakala?.sunriseJdUt)
    }
  })

  // E4c fix round 2: the date the clock enters only after its noon. Hand arithmetic on the zdump pair of E4c.json
  // (jump at 1844-12-31T15:56:08Z): under birthplaceLongitude the clock reads 4λ − 1440 min before the jump and 4λ
  // after, so at the jump it goes from (15:56:08 + 4λ) on 1844-12-30 to the same time on 1844-12-31. That is before
  // midnight (the date is entered only near its end) west of 4λ = 8:03:52 (zdump +29032 s, λ = 120.966667°) and after it
  // (the date is left minutes after it began) east of it. Under zoneLmt the zone's own lines skip the date.
  const MERIDIAN = 29032 / 60 / 4
  const SIDES: Place[] = [
    { name: 'w116.5', lat: 14.6, lon: 116.5, elevation: 0, tz: 'Asia/Manila' },
    { name: 'Puerto Princesa', lat: 9.73917, lon: 118.73528, elevation: 0, tz: 'Asia/Manila' }, // GeoNames 1692685
    { name: 'Vigan', lat: 17.57472, lon: 120.38694, elevation: 0, tz: 'Asia/Manila' }, // GeoNames 1679980 (E4c-P25)
    { name: 'w120.96', lat: 14.6, lon: 120.96, elevation: 0, tz: 'Asia/Manila' },
    { name: 'e120.97', lat: 14.6, lon: 120.97, elevation: 0, tz: 'Asia/Manila' },
    MANILA,
    { name: 'e125', lat: 7, lon: 125, elevation: 0, tz: 'Asia/Manila' },
  ]

  it('step 7: around Manila 1844-12-31, every Vedic day has exactly one date on both sides of the LMT meridian, under both LMT policies', () => {
    const dates = ['1844-12-29', '1844-12-30', '1844-12-31', '1845-01-01', '1845-01-02']
    for (const lmtPolicy of ['birthplaceLongitude', 'zoneLmt'] as const) {
      const settings = settingsWith({ core: { time: { lmtPolicy } } })
      for (const place of SIDES) {
        const tag = `${lmtPolicy} ${place.name}`
        const kind = lmtPolicy === 'zoneLmt' ? 'did not occur' : place.lon < MERIDIAN ? 'did not begin before noon' : 'did not reach noon'
        const e = thrown(() => resolveIshtakala(ikInput(place, '1844-12-31', 10, 0), settings))
        expect([e.code, e.message.startsWith(`ishtakala.vedicDayDate 1844-12-31 ${kind} at this place: the clocks went from `)], tag).toEqual(['INVALID_INPUT', true])
        const days = dates.filter((d) => d !== '1844-12-31').map((d) => ({ d, r: resolveIshtakala(ikInput(place, d, 0, 0), settings) }))
        for (const { d, r } of days) {
          // the sunrise is on its own clock date: the message names no other date after its clock time
          expect(r.warnings[0]?.message, `${tag} ${d}`).toMatch(new RegExp(`after the sunrise of ${d} at \\d\\d:\\d\\d:\\d\\d \\(UTC`))
          expect(r.warnings[0]?.data?.['countedFromPreviousCivilDate'], `${tag} ${d}`).toBe(false)
        }
        for (let i = 0; i + 1 < days.length; i++) {
          const [a, b] = [days[i]?.r.ishtakala, days[i + 1]?.r.ishtakala]
          // G2: no two dates share a sunrise; G1 across the refused date: each Vedic day runs to the next date's sunrise
          expect(b?.sunriseJdUt as number, `${tag} ${days[i]?.d} < ${days[i + 1]?.d}`).toBeGreaterThan(a?.sunriseJdUt as number)
          expect(a?.nextSunriseJdUt, `${tag} N(${days[i]?.d}) = S(${days[i + 1]?.d})`).toBe(b?.sunriseJdUt)
        }
      }
    }
  })

  it('step 7: the jump readings either side of the LMT meridian (hand arithmetic on the zdump instant)', () => {
    const at = (lon: number): string => thrown(() => resolveIshtakala(ikInput({ name: 'x', lat: 14.6, lon, elevation: 0, tz: 'Asia/Manila' }, '1844-12-31', 0, 0), S0)).message
    // λ 120.96: 4λ = 8:03:50.4; old clock 15:56:07.999 − 15:56:09.6 = 23:59:58.399 on 12-30, new 15:56:08 + 8:03:50.4 = 23:59:58.4
    expect(at(120.96)).toBe('ishtakala.vedicDayDate 1844-12-31 did not begin before noon at this place: the clocks went from 1844-12-30 23:59:58 straight to 1844-12-31 23:59:58')
    // λ 120.97: 4λ = 8:03:52.8; old clock 15:56:07.999 − 15:56:07.2 = 00:00:00.799 on 12-31, new 15:56:08 + 8:03:52.8 = 00:00:00.8 on 01-01
    expect(at(120.97)).toBe('ishtakala.vedicDayDate 1844-12-31 did not reach noon at this place: the clocks went from 1844-12-31 00:00:00 straight to 1845-01-01 00:00:00')
    // λ 125: 4λ = 8:20:00; old clock 15:56:07.999 − 15:40:00 = 00:16:07.999 on 12-31, new 15:56:08 + 8:20:00 = 00:16:08 on 01-01
    expect(at(125)).toBe('ishtakala.vedicDayDate 1844-12-31 did not reach noon at this place: the clocks went from 1844-12-31 00:16:07 straight to 1845-01-01 00:16:08')
  })

  it('step 7: at Vigan a clock birth on 1844-12-31 belongs to the Vedic day of 1844-12-30, and is entered from that date (IK-INV1)', () => {
    const vigan = SIDES[2] as Place
    // the clock path: 1844-12-31 is read only from 23:57:40.8656 on (E4c-P25), so 12:00 is nonexistent and 23:58:30 exists
    const noon = resolveTime({ name: 'c', dateTime: { year: 1844, month: 12, day: 31, hour: 12, minute: 0, second: 0 }, place: vigan, timeMode: 'zone' }, S0)
    expect(noon.status).toBe('nonexistent')
    const late: LocalDateTime = { year: 1844, month: 12, day: 31, hour: 23, minute: 58, second: 30 }
    const clock = resolveTime({ name: 'c', dateTime: late, place: vigan, timeMode: 'zone' }, S0)
    expect([clock.status, clock.offsetMinutes]).toEqual(['ok', 4 * vigan.lon])
    // unknown time (E15, UT-3) accepts the date: its window is the 139 s the clock read it (15:56:08Z to 15:58:27.13Z)
    expect(unknownDay({ name: 'u', dateTime: { ...late, hour: 12, minute: 0, second: 0 }, place: vigan, timeMode: 'zone', timeKnown: false }, S0).windowSeconds).toBe(139)
    // the Vedic day of that birth began at the sunrise of 1844-12-30 (the old clock read that date all through the
    // local mean day 1844-12-31), so the iṣṭakāla is counted from 1844-12-30, and it gives the clock birth back
    const dayOf30 = resolveIshtakala(ikInput(vigan, '1844-12-30', 0, 0), S0)
    const s30 = dayOf30.ishtakala?.sunriseJdUt as number
    expect(vedicDayAt(clock.jdUt as number, { lat: vigan.lat, lon: vigan.lon, elevation: 0, dateLineShift: dateLineShift(clock.offsetMinutes as number, vigan.lon) }, S0).sunrise).toBe(s30)
    const e0 = ((clock.jdUt as number) - s30) * 3600
    const ik = resolveIshtakala(ikInput(vigan, '1844-12-30', Math.floor(e0 / 60), e0 - 60 * Math.floor(e0 / 60)), S0)
    expect(Math.abs((ik.jdUt as number) - (clock.jdUt as number))).toBeLessThanOrEqual(1e-9)
    expect(wallOf(ik)).toEqual(late)
    expect(ik.offsetMinutes).toBe(clock.offsetMinutes)
  })

  // E4c fix round 3: the dates the clocks went back over by a whole day (tzdata 2026f `zdump -v`; coordinates from
  // tzdb zone.tab). `zdump` is the gmtoff of the line before and after the jump, `readings` its two zdump readings.
  const dms = (d: number, m: number, s = 0): number => Math.sign(d) * (Math.abs(d) + m / 60 + s / 3600)
  const REPEATED: { place: Place; date: string; zdump: [number, number]; readings: [string, string] }[] = [
    { place: APIA, date: '1892-07-04', zdump: [45184, -41216], readings: ['1892-07-04 23:59:59', '1892-07-04 00:00:00'] },
    { place: { name: 'Pago Pago', lat: dms(-14, 16), lon: dms(-170, 42), elevation: 0, tz: 'Pacific/Pago_Pago' }, date: '1892-07-04', zdump: [45432, -40968], readings: ['1892-07-04 23:59:59', '1892-07-04 00:00:00'] },
    { place: { name: 'Midway', lat: dms(28, 13), lon: dms(-177, 22), elevation: 0, tz: 'Pacific/Midway' }, date: '1892-07-04', zdump: [45432, -40968], readings: ['1892-07-04 23:59:59', '1892-07-04 00:00:00'] },
    { place: { name: 'Rarotonga', lat: dms(-21, 14), lon: dms(-159, 46), elevation: 0, tz: 'Pacific/Rarotonga' }, date: '1899-12-25', zdump: [48056, -38344], readings: ['1899-12-25 23:59:59', '1899-12-25 00:00:00'] },
    { place: { name: 'Kwajalein', lat: dms(9, 5), lon: dms(167, 20), elevation: 0, tz: 'Pacific/Kwajalein' }, date: '1969-09-30', zdump: [39600, -43200], readings: ['1969-09-30 23:59:59', '1969-09-30 01:00:00'] },
    { place: { name: 'Sitka', lat: dms(57, 10, 35), lon: dms(-135, 18, 7), elevation: 0, tz: 'America/Sitka' }, date: '1867-10-19', zdump: [53927, -32473], readings: ['1867-10-19 15:29:59', '1867-10-18 15:30:00'] },
    { place: { name: 'Juneau', lat: dms(58, 18, 7), lon: dms(-134, 25, 11), elevation: 0, tz: 'America/Juneau' }, date: '1867-10-19', zdump: [54139, -32261], readings: ['1867-10-19 15:33:31', '1867-10-18 15:33:32'] },
    { place: { name: 'Nome', lat: dms(64, 30, 4), lon: dms(-165, 24, 23), elevation: 0, tz: 'America/Nome' }, date: '1867-10-19', zdump: [46702, -39698], readings: ['1867-10-19 13:29:34', '1867-10-18 13:29:35'] },
  ]
  // astro-core LM-8 F(m) of tzdb's gmtoff: sign, two-digit hours and minutes, and seconds only when not zero
  // (−09:01:13, +11:00; two-digit hours since 2026-12-09, the chart header's form)
  const utc = (s: number): string => {
    const a = Math.abs(s)
    const ss = a % 60 === 0 ? '' : `:${String(a % 60).padStart(2, '0')}`
    return `UTC${s < 0 ? '\u2212' : '+'}${String(Math.floor(a / 3600)).padStart(2, '0')}:${String(Math.floor(a / 60) % 60).padStart(2, '0')}${ss}`
  }
  const addDays = (date: string, n: number): string => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10)

  it('step 7: a date the clocks went back over (Samoa 1892, Rarotonga 1899, Kwajalein 1969, Alaska 1867) names two Vedic days and is refused under both LMT policies', () => {
    for (const lmtPolicy of ['zoneLmt', 'birthplaceLongitude'] as const) {
      const settings = settingsWith({ core: { time: { lmtPolicy } } })
      for (const { place, date, zdump, readings } of REPEATED) {
        const tag = `${lmtPolicy} ${place.name} ${date}`
        const [y, m, d] = date.split('-').map(Number) as [number, number, number]
        // the clock's two offsets: the zdump lines, or under birthplaceLongitude an LMT line's bLmt = 4λ + 1440k (§4.4)
        // (Kwajalein's 1969 lines are +11 and −12, not LMT, so both policies read them as they are)
        const zoneLines = lmtPolicy === 'zoneLmt' || place.tz === 'Pacific/Kwajalein'
        const expected = zdump.map((g) => (zoneLines ? g / 60 : 4 * place.lon + 1440 * Math.floor((g / 60 - 4 * place.lon) / 1440 + 0.5)))
        // the date line moves between them: k = 1 before, 0 after (−1 after at Kwajalein), so D's noon is read twice
        expect(expected.map((o) => dateLineShift(o, place.lon)), tag).toEqual(place.tz === 'Pacific/Kwajalein' ? [0, -1] : [1, 0])
        const e = thrown(() => resolveIshtakala(ikInput(place, date, 10, 0), settings))
        expect(e.code, tag).toBe('INVALID_INPUT')
        expect(e.message, tag).toMatch(new RegExp(`^ishtakala\\.vedicDayDate ${date} occurred twice at this place: the clocks went back from \\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d:\\d\\d to \\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d:\\d\\d, so ${date} names two Vedic days, one on each clock \\(UTC[+\u2212][\\d:]+ and UTC[+\u2212][\\d:]+\\)\\. Enter the clock time instead$`))
        if (zoneLines) {
          // the zone's own lines: the readings and offsets are zdump's, to the second
          expect(e.message, tag).toBe(
            `ishtakala.vedicDayDate ${date} occurred twice at this place: the clocks went back from ${readings[0]} to ${readings[1]}, ` +
              `so ${date} names two Vedic days, one on each clock (${utc(zdump[0])} and ${utc(zdump[1])}). Enter the clock time instead`,
          )
        }
        // the clock path finds D 12:00 twice, on the same two offsets, and resolves each when chosen (astro-core §4.3)
        const noonInput: ChartInput = { name: 'c', dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 }, place, timeMode: 'zone' }
        const noon = resolveTime(noonInput, settings)
        expect(noon.status, tag).toBe('ambiguous')
        expect(noon.candidates.length, tag).toBe(2)
        noon.candidates.forEach((c, i) => expect(c.offsetMinutes, `${tag} candidate ${i}`).toBeCloseTo(expected[i] as number, 9))
        // the dates either side resolve, and between them lie two Vedic days (about 48 h) with no date of their own
        const before = resolveIshtakala(ikInput(place, addDays(date, -1), 0, 0), settings)
        const after = resolveIshtakala(ikInput(place, addDays(date, 1), 0, 0), settings)
        expect([before.status, after.status], tag).toEqual(['ok', 'ok'])
        const gapStart = before.ishtakala?.nextSunriseJdUt as number
        const gapEnd = after.ishtakala?.sunriseJdUt as number
        expect(Math.abs(gapEnd - gapStart - 2), tag).toBeLessThan(0.02)
        // a clock birth at noon on either D is in one of those two days: one each, a day apart, so no iṣṭakāla names it
        const sunrises = noon.candidates.map((c) => {
          const r = resolveTime({ ...noonInput, offsetChoice: { offsetMinutes: c.offsetMinutes } }, settings)
          expect(r.status, `${tag} ${c.offsetMinutes}`).toBe('ok')
          const day = vedicDayAt(r.jdUt as number, { lat: place.lat, lon: place.lon, elevation: 0, dateLineShift: dateLineShift(c.offsetMinutes, place.lon) }, settings)
          return [day.sunrise as number, day.nextSunrise as number] as const
        })
        expect(Math.abs((sunrises[0]?.[0] as number) - gapStart), `${tag} first D`).toBeLessThanOrEqual(1e-9)
        expect(Math.abs((sunrises[1]?.[1] as number) - gapEnd), `${tag} second D`).toBeLessThanOrEqual(1e-9)
        expect(Math.abs((sunrises[0]?.[1] as number) - (sunrises[1]?.[0] as number)), `${tag} adjacent`).toBeLessThanOrEqual(1e-9)
      }
    }
  })

  it('step 7: the dates either side of a repeated date keep their own clocks (Apia 1892-07-03 and 07-05 under zoneLmt)', () => {
    // under zoneLmt 07-03 is on the old clock (UTC+12:33:04, k = 1) and 07-05 on the new (UTC−11:26:56, k = 0)
    const settings = settingsWith({ core: { time: { lmtPolicy: 'zoneLmt' } } })
    const r3 = resolveIshtakala(ikInput(APIA, '1892-07-03', 30, 0), settings)
    const r5 = resolveIshtakala(ikInput(APIA, '1892-07-05', 30, 0), settings)
    expect([r3.offsetMinutes, r5.offsetMinutes]).toEqual([45184 / 60, -41216 / 60])
    expect(wallOf(r3)).toMatchObject({ year: 1892, month: 7, day: 3 })
    expect(wallOf(r5)).toMatchObject({ year: 1892, month: 7, day: 5 })
  })

  it('step 7 comes after steps 3 and 6; days with an ordinary clock change pass it', () => {
    const skipped = ikInput(APIA, '2011-12-30', 10, 0)
    expect(thrown(() => resolveIshtakala({ ...skipped, timeKnown: false }, S0)).message).toMatch(/an iṣṭakāla is a known birth time/)
    expect(thrown(() => resolveIshtakala({ ...skipped, ishtakala: { vedicDayDate: { year: 2011, month: 12, day: 30 }, ghati: 1.5, vighati: 0 } }, S0)).message).toMatch(/ishtakala\.ghati/)
    // DST days (a gap at 02:00 or at midnight, an overlap at midnight) keep their noon: accepted
    const NY: Place = { name: 'NY', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' }
    const HAVANA: Place = { name: 'Havana', lat: 23.1136, lon: -82.3666, elevation: 0, tz: 'America/Havana' }
    for (const [place, date] of [[NY, '2026-03-08'], [NY, '2026-11-01'], [HAVANA, '2026-03-08'], [HAVANA, '2026-11-01']] as const) {
      expect(resolveIshtakala(ikInput(place, date, 0, 0), S0).status, `${place.tz} ${date}`).toBe('ok')
    }
  })

  it('dateTime, fixedOffsetMinutes, offsetChoice and pinnedResolution are not read', () => {
    const a = resolveIshtakala(ok, S0)
    const b = resolveIshtakala(
      {
        ...ok,
        dateTime: { year: 1900, month: 1, day: 1, hour: 0, minute: 0, second: 0 },
        fixedOffsetMinutes: 99,
        offsetChoice: { offsetMinutes: 1 },
        pinnedResolution: { offsetMinutes: 1, offsetSource: 'fixedOffset', tzdataVersion: '1999a' },
      },
      S0,
    )
    expect(b).toEqual(a)
  })

  it('the civil range is ephemerisRange()’s (astro-core §1.3.1 item 5), inclusive at both ends', () => {
    const { civilMin, civilMax } = ephemerisRange()
    expect([civilMin, civilMax]).toEqual([{ year: 1800, month: 2, day: 1 }, { year: 2399, month: 11, day: 30 }]) // §1.3
    expect(civilDateRangeText()).toBe('1800-02-01 .. 2399-11-30')
    expect([isCivilDateInRange(civilMin), isCivilDateInRange(civilMax)]).toEqual([true, true])
    expect([isCivilDateInRange({ year: 1800, month: 1, day: 31 }), isCivilDateInRange({ year: 2399, month: 12, day: 1 })]).toEqual([false, false])
  })

  it('validateCivilDate and daysInMonth follow the proleptic Gregorian leap rule (also for years 0–99)', () => {
    expect(daysInMonth(2000, 2)).toBe(29)
    expect(daysInMonth(1900, 2)).toBe(28)
    expect(daysInMonth(2024, 2)).toBe(29)
    expect(daysInMonth(0, 2)).toBe(29) // Date.UTC would read year 0 as 1900
    expect(daysInMonth(4, 2)).toBe(29)
    expect(daysInMonth(2023, 4)).toBe(30)
    expect(daysInMonth(2023, 12)).toBe(31)
    expect(() => validateCivilDate({ year: 2024, month: 2, day: 29 }, 'd')).not.toThrow()
    expect(() => validateCivilDate({ year: 2100, month: 2, day: 29 }, 'd')).toThrow(/^d\.day 29 out of range 1\.\.28$/)
    expect(() => validateCivilDate('2024-02-29', 'd')).toThrow(/d must be a date/)
  })
})

// ---------------------------------------------------------------------------------------------------
// IK-6 polar, IK-8 record and messages, errors
// ---------------------------------------------------------------------------------------------------

describe('the resolution record and messages (IK-6, IK-8, Errors)', () => {
  const VECTOR_P2 = ikInput(DELHI, '2026-12-07', 52, 337 / 12)

  it('E4c-P2 record: every TimeResolution field as IK-8 lists it', () => {
    const r = resolveIshtakala(VECTOR_P2, UPPER)
    const S = r.ishtakala?.sunriseJdUt as number
    const N = r.ishtakala?.nextSunriseJdUt as number
    const e = 52 * 60 + 337 / 12
    expect(r.status).toBe('ok')
    expect(r.jdUt).toBe(S + e / 3600) // IK-4 mean24min, in the spec's evaluation order
    expect(r.jdTt).toBe((r.jdUt as number) + sweDeltaTSeconds(r.jdUt as number) / 86400)
    expect(r.deltaTSeconds).toBe(((r.jdTt as number) - (r.jdUt as number)) * 86400)
    expect(r.offsetMinutes).toBe(330)
    expect(r.offsetSource).toBe('iana')
    expect(r.lmtEra).toBe(false)
    expect(r.zone).toBe('Asia/Kolkata')
    expect(r.gap).toBeNull()
    expect(r.tzdataVersion).toBe(tzdataVersion())
    expect(r.zoneRules).toEqual(zoneRulesFor('Asia/Kolkata'))
    expect(r.jdConversion).toBe('utcToJd')
    expect(r.historicalAlternatives).toEqual([])
    expect(r.candidates).toEqual([{ offsetMinutes: 330, utcIso: r.utcIso, jdUt: r.jdUt, jdTt: r.jdTt }])
    expect(r.utcIso).toMatch(/^2026-12-07T22:\d\d:\d\d\.\d{3}Z$/)
    expect(r.ishtakala).toEqual({
      input: { vedicDayDate: { year: 2026, month: 12, day: 7 }, ghati: 52, vighati: 337 / 12 },
      ghatiUnit: 'mean24min',
      sunriseDefinition: 'upperLimbRefracted',
      sunriseJdUt: S,
      nextSunriseJdUt: N,
      wall: wallOf(r),
    })
    expect(r.warnings).toHaveLength(1)
    const w = r.warnings[0]
    expect(w?.code).toBe('TIME_ISHTAKALA_RESOLVED')
    expect(w?.severity).toBe('info')
    expect(w?.source).toBe('astro-core §4.1.1')
    expect(w?.data).toEqual({
      vedicDayDate: '2026-12-07',
      ghati: 52,
      vighati: 337 / 12,
      ghatiUnit: 'mean24min',
      sunriseDefinition: 'upperLimbRefracted',
      sunriseJdUt: S,
      nextSunriseJdUt: N,
      elapsedVighati: e,
      dayVighati: (N - S) * 3600,
      birthCivilDate: '2026-12-08',
      countedFromPreviousCivilDate: true,
    })
  })

  it('E4c-P2 message: the IK-8 template, with Drik’s sunrise to ±10 s', () => {
    const r = resolveIshtakala(VECTOR_P2, UPPER)
    const m =
      /^Birth time from iṣṭakāla 52 ghaṭī 28\.08 vighaṭī after the sunrise of 2026-12-07 at (\d\d):(\d\d):(\d\d) \(UTC\+05:30\); mean ghaṭī of 24 min; sunrise: Upper limb, refracted\. Counted from the previous civil date's sunrise: the birth on 2026-12-08 is before that day's sunrise\.$/.exec(
        r.warnings[0]?.message ?? '',
      )
    expect(m).not.toBeNull()
    const [, hh, mm, ss] = m as RegExpExecArray
    const sec = Number(hh) * 3600 + Number(mm) * 60 + Number(ss)
    expect(Math.abs(sec - (7 * 3600 + 46))).toBeLessThanOrEqual(10 + 1) // DRIK-VT 07:00:46; the echo truncates the second
  })

  it('no previous-date sentence after sunrise; dayFraction names its unit; the definition label is the settings UI label', () => {
    const r = resolveIshtakala(ikInput(DELHI, '2026-12-07', 30, 0), settingsWith({ core: { time: { ishtakalaGhatiUnit: 'dayFraction' } } }))
    const msg = r.warnings[0]?.message ?? ''
    expect(msg).toMatch(/^Birth time from iṣṭakāla 30 ghaṭī 0 vighaṭī after the sunrise of 2026-12-07 at \d\d:\d\d:\d\d \(UTC\+05:30\); ghaṭī = 1\/60 of sunrise to next sunrise; sunrise: Hindu \(disc centre, no refraction\)\.$/)
    expect(r.warnings[0]?.data?.['countedFromPreviousCivilDate']).toBe(false)
    expect(r.warnings[0]?.data?.['dayVighati']).toBe(3600)
  })

  it('a negative offset prints with U+2212 (New York, UTC−05:00 in December)', () => {
    const r = resolveIshtakala(ikInput({ name: 'NY', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' }, '2026-12-07', 10, 0), S0)
    expect(r.offsetMinutes).toBe(-300)
    expect(r.warnings[0]?.message).toContain('(UTC−05:00)')
  })

  it('the time warnings of the clock path are not raised (IK-8): Kolkata 1950', () => {
    const place: Place = { name: 'Kolkata', lat: 22.5726, lon: 88.3639, elevation: 9, tz: 'Asia/Kolkata' }
    const clock = resolveTime({ name: 'k', dateTime: { year: 1950, month: 5, day: 14, hour: 10, minute: 0, second: 0 }, place, timeMode: 'zone' }, S0)
    expect(clock.warnings.map((w) => w.code)).toContain('TIME_INDIA_HISTORICAL')
    const r = resolveIshtakala(ikInput(place, '1950-05-14', 10, 0), S0)
    expect(r.warnings.map((w) => w.code)).toEqual(['TIME_ISHTAKALA_RESOLVED'])
    expect(r.historicalAlternatives).toEqual([])
  })

  // IK-8 TIME_HISTORICAL_ZONE (E4c fix round 1; SCOPE port delta). Places, instants and offsets are E4b's external
  // vectors E4b-ZR2-01 (Amsterdam) and E4b-ZR2-11 (Stockholm); the text is the IK-8 template.
  const AMSTERDAM: Place = { name: 'Amsterdam', lat: 52.37403, lon: 4.88969, elevation: 0, tz: 'Europe/Amsterdam' }
  const STOCKHOLM: Place = { name: 'Stockholm', lat: 59.32938, lon: 18.06871, elevation: 0, tz: 'Europe/Stockholm' }
  const historicalText = (tz: string, main: string): string =>
    `Before 1970 the runtime's tz data (tzdata ${zoneRulesFor(tz).version}, ICU) gives ${tz} the history of ${main}. ` +
    `IANA's backzone file keeps a separate, less reliable history for ${tz}. The iṣṭakāla instant is counted from the sunrise ` +
    'and does not depend on it, but the clock times shown for the birth and the sunrise do; check the time standard on the ' +
    'birth record before comparing them with it.'

  it('TIME_HISTORICAL_ZONE: a pre-1970 birth in a backzone name says that its clock times are uncertain (Amsterdam 1937, E4b-ZR2-01)', () => {
    const c: ClockCase = { label: 'Amsterdam 1937', place: AMSTERDAM, dateTime: { year: 1937, month: 1, day: 15, hour: 12, minute: 0, second: 0 } }
    const rt = roundTrip(c)
    expectSameBirth(c, rt) // the instant and the echo are the clock entry's (offset 0: the runtime's Brussels history)
    expect(rt.clock.offsetMinutes).toBe(0)
    expect(rt.clock.utcIso).toBe('1937-01-15T12:00:00.000Z')
    expect(rt.ik.warnings.map((w) => w.code)).toEqual(['TIME_ISHTAKALA_RESOLVED', 'TIME_HISTORICAL_ZONE'])
    const w = rt.ik.warnings[1]
    expect(w?.severity).toBe('info')
    expect(w?.source).toBe('astro-core §4.7')
    expect(w?.message).toBe(historicalText('Europe/Amsterdam', 'Europe/Brussels'))
    expect(w?.data).toEqual({ zone: 'Europe/Amsterdam', mainDataZone: 'Europe/Brussels', tzdataVersion: zoneRulesFor('Europe/Amsterdam').version, source: 'runtime-icu' })
    // the clock path raises the same notice for the same birth (§4.7 ZR-2), with the same data
    expect(rt.clock.warnings.find((x) => x.code === 'TIME_HISTORICAL_ZONE')?.data).toEqual(w?.data)
  })

  it('TIME_HISTORICAL_ZONE with BACKZONE_LEGAL: Stockholm 1890 gives the birth’s reading on Swedish Time, as info (E4b-ZR2-11)', () => {
    const c: ClockCase = { label: 'Stockholm 1890', place: STOCKHOLM, dateTime: { year: 1890, month: 6, day: 1, hour: 12, minute: 0, second: 0 } }
    const rt = roundTrip(c)
    expectSameBirth(c, rt)
    expect(rt.clock.utcIso).toBe('1890-06-01T10:47:43.510Z') // E4b-ZR2-11: the birthplace's mean time, 4 × 18.06871 min
    const w = rt.ik.warnings.find((x) => x.code === 'TIME_HISTORICAL_ZONE')
    // SET = +1:00:14 (TZ-BZ): 10:47:43.510Z + 1:00:14 = 11:47:57.510, seconds truncated (hand arithmetic)
    expect(w?.message).toBe(
      historicalText('Europe/Stockholm', 'Europe/Berlin') +
        ' Its backzone history gives Swedish Time (SET +01:00:14), the legal time of Sweden from 1879-01-01 to 1900-01-01 (law SFS 1878:14): ' +
        'on that clock the birth was at 11:47:57 on 1890-06-01.',
    )
    expect(w?.severity).toBe('info') // the instant is not in doubt, so nothing is offered for entry
    expect(w?.data).toMatchObject({ legalOffsetMinutes: 60 + 14 / 60, legalWall: '1890-06-01T11:47:57' })
  })

  it('TIME_HISTORICAL_ZONE is not raised from 1970, outside table ZR-T1, or with the setting off', () => {
    const codes = (r: TimeResolution): string[] => r.warnings.map((w) => w.code)
    expect(codes(resolveIshtakala(ikInput(AMSTERDAM, '1975-01-15', 10, 0), S0))).toEqual(['TIME_ISHTAKALA_RESOLVED'])
    expect(codes(resolveIshtakala(ikInput({ ...AMSTERDAM, tz: 'Europe/Brussels' }, '1937-01-15', 10, 0), S0))).toEqual(['TIME_ISHTAKALA_RESOLVED'])
    const off = settingsWith({ core: { time: { historicalZoneWarning: false } } })
    expect(codes(resolveIshtakala(ikInput(AMSTERDAM, '1937-01-15', 10, 0), off))).toEqual(['TIME_ISHTAKALA_RESOLVED'])
    // Oslo 1965 (runtime: Berlin's history) is raised; the name is matched case-insensitively as in ZR-2
    const oslo = resolveIshtakala(ikInput({ name: 'Oslo', lat: 59.91, lon: 10.75, elevation: 0, tz: 'Europe/Oslo' }, '1965-07-15', 10, 0), S0)
    expect(oslo.warnings[1]?.data).toMatchObject({ zone: 'Europe/Oslo', mainDataZone: 'Europe/Berlin' })
  })

  // E4c fix round 5 (E4b fix-round-3 request): ZR-2's bound E, the BACKZONE_STANDARD sentence and reading, and ZR-6 on
  // the iṣṭakāla path. The births are E4b's external vectors E4b-ZR2-27 and E4b-ZR6-01 (zdump of TZ-MAIN and of TZ-BZ
  // compiled with zic), read from the fixture.
  const E4B = (JSON.parse(readFileSync(resolve('test/fixtures/external/E4b.json'), 'utf8')) as { vectors: E4bZoneVector[] }).vectors
  const e4b = (id: string): E4bZoneVector => {
    const v = E4B.find((x) => x.id === id)
    if (v === undefined) throw new Error(`no ${id} in E4b.json`)
    return v
  }
  const e4bCase = (v: E4bZoneVector): ClockCase => {
    const [d, t] = v.input.dateTime.split('T') as [string, string]
    const [year, month, day] = d.split('-').map(Number) as [number, number, number]
    const [hour, minute, second] = t.split(':').map(Number) as [number, number, number]
    const { name, lat, lon, tz } = v.input.place
    return { label: v.id, place: { name, lat, lon, elevation: 0, tz }, dateTime: { year, month, day, hour, minute, second } }
  }

  it('TIME_HISTORICAL_ZONE for WET after 1970: ZR-2’s bound, the standard-time sentence and the birth’s reading on WET (E4b-ZR2-27)', () => {
    const v = e4b('E4b-ZR2-27')
    const c = e4bCase(v)
    const rt = roundTrip(c)
    expectSameBirth(c, rt)
    expect([rt.clock.offsetMinutes, rt.clock.utcIso]).toEqual([v.expected.offsetMinutes, v.expected.utcIso]) // Lisbon CET +01:00 (zdump)
    expect(rt.ik.warnings.map((w) => w.code)).toEqual(['TIME_ISHTAKALA_RESOLVED', 'TIME_HISTORICAL_ZONE'])
    const w = rt.ik.warnings[1]
    const version = zoneRulesFor('WET').version
    // TZ-BZ WET is +0:00 until 1977-04-03T01:00Z (zdump of TZ-BZ WET), so 11:00:00Z reads 11:00:00 on WET
    expect(w?.message).toBe(
      `Before 1996-03-31 the runtime's tz data (tzdata ${version}, ICU) gives WET the history of Europe/Lisbon. ` +
        "IANA's backzone file defines WET as the fixed standard time UTC+00:00 (with European summer time, UTC+01:00, from 1977), " +
        'extended to every date, which tzdb calls ahistorical. The iṣṭakāla instant is counted from the sunrise and does not ' +
        'depend on it, but the clock times shown for the birth and the sunrise do; check the time standard on the birth record ' +
        'before comparing them with it. On WET (UTC+00:00 at that instant) the birth was at 11:00:00 on 1975-01-01.',
    )
    expect(w?.severity).toBe('info') // the instant is not in doubt (IK-8); the clock path offers +00:00 as a warning
    expect(w?.data).toEqual({
      ...v.expected.data?.['TIME_HISTORICAL_ZONE'],
      tzdataVersion: version,
      standardWall: '1975-01-01T11:00:00',
    })
    // the clock path raises the same notice (ZR-2), with E4b's message
    const cw = rt.clock.warnings.find((x) => x.code === 'TIME_HISTORICAL_ZONE')
    expect(cw?.message).toBe(v.expected.message?.['TIME_HISTORICAL_ZONE']?.replace('<runtime process.versions.tz>', version))
    // in summer time: 1993-07-01 12:00 at Lisbon is CEST +2:00 (zdump Europe/Lisbon, 1993-03-28T01:00Z … 09-26T01:00Z)
    // and TZ-BZ WET is WEST +1:00 (zdump of TZ-BZ WET, the same instants), so the reading is 11:00:00
    const summer = roundTrip({ ...c, label: 'WET 1993-07-01', dateTime: { ...c.dateTime, year: 1993, month: 7, day: 1 } })
    expect([summer.clock.offsetMinutes, summer.clock.utcIso]).toEqual([120, '1993-07-01T10:00:00.000Z'])
    const sw = summer.ik.warnings[1]
    expect(sw?.message).toMatch(/ On WET \(UTC\+01:00 at that instant\) the birth was at 11:00:00 on 1993-07-01\.$/)
    expect(sw?.data).toMatchObject({ standardOffsetMinutes: 60, standardWall: '1993-07-01T11:00:00' })
    // 1980-07-01 12:00: Lisbon WEST +1:00 and TZ-BZ WEST +1:00 (both zdumps: 1980-04-06T01:00Z … 09-28T01:00Z): no reading
    const same = roundTrip({ ...c, label: 'WET 1980-07-01', dateTime: { ...c.dateTime, year: 1980, month: 7, day: 1 } })
    expect(same.clock.offsetMinutes).toBe(60)
    expect(same.ik.warnings[1]?.message).toMatch(/before comparing them with it\.$/)
    expect(same.ik.warnings[1]?.data).toMatchObject({ standardOffsetMinutes: 60 })
    expect(same.ik.warnings[1]?.data).not.toHaveProperty('standardWall')
    // a standard name whose offset is the echo's gets the standard sentence and no reading: CET in Brussels 1965
    // (TZ-MAIN Europe/Brussels +1:00 from 1946, TZ-BZ CET +1:00 outside 1916–1918 and 1940–1945)
    const cet = resolveIshtakala(ikInput({ name: 'Brussels', lat: 50.8503, lon: 4.3517, elevation: 0, tz: 'CET' }, '1965-01-15', 10, 0), S0)
    expect(cet.offsetMinutes).toBe(60)
    const cn = cet.warnings[1]
    expect(cn?.message).toContain("Before 1970 the runtime's tz data")
    expect(cn?.message).toContain('IANA\'s backzone file defines CET as the fixed standard time UTC+01:00 (with Central European summer time, UTC+02:00, in 1916–1918 and 1940–1945), extended to every date, which tzdb calls ahistorical. The iṣṭakāla')
    expect(cn?.message).not.toContain(' On CET')
    expect(cn?.data).toMatchObject({ zone: 'CET', standardOffsetMinutes: 60 })
    expect(cn?.data).not.toHaveProperty('standardWall')
    // from E on, nothing: WET 1996-06-01 (after 1996-03-31T01:00Z)
    expect(resolveIshtakala(ikInput(c.place, '1996-06-01', 10, 0), S0).warnings.map((x) => x.code)).toEqual(['TIME_ISHTAKALA_RESOLVED'])
  })

  it('TIME_LEGACY_ZONE_ID on the iṣṭakāla path: NST read as Pacific/Auckland, ZR-6’s warning (E4b-ZR6-01)', () => {
    const v = e4b('E4b-ZR6-01')
    const c = e4bCase(v)
    const settings = settingsWith({})
    const clock = resolveTime({ name: c.label, dateTime: c.dateTime, place: c.place, timeMode: 'zone' }, settings)
    expect([clock.offsetMinutes, clock.utcIso]).toEqual([v.expected.offsetMinutes, v.expected.utcIso]) // Pacific/Auckland +12:00 (zdump)
    // The zone decides the day counted from: k = floor((720 + 4 × 52.70931)/1440 + 1/2) = 1 (IK-3, hand arithmetic), so
    // the Vedic day of 1975-06-01 begins at the sunrise of local mean date 05-31, the one before this birth (local mean
    // 20:29 on 05-31), which the Auckland clock reads on 05-31. Read as America/St_Johns (k = 0) that sunrise is 05-31's.
    const geo: GeoPosition = { lat: c.place.lat, lon: c.place.lon, elevation: 0, dateLineShift: 1 }
    const sunrise = vedicDayAt(clock.jdUt as number, geo, settings).sunrise as number
    const e0 = ((clock.jdUt as number) - sunrise) * 3600
    const ghati = Math.floor(e0 / 60)
    const ik = resolveIshtakala(ikInput(c.place, '1975-06-01', ghati, e0 - 60 * ghati), settings)
    expect(Math.abs((ik.jdUt as number) - (clock.jdUt as number))).toBeLessThanOrEqual(1e-9)
    expect(wallOf(ik)).toEqual(c.dateTime)
    expect(ik.ishtakala?.sunriseJdUt).toBe(sunrise)
    expect(ik.warnings[0]?.message).toMatch(/ after the sunrise of 1975-06-01 at \d\d:\d\d:\d\d on 1975-05-31 \(UTC\+12:00\);/)
    expect(ik.warnings.map((w) => w.code)).toEqual(['TIME_ISHTAKALA_RESOLVED', 'TIME_LEGACY_ZONE_ID'])
    const w = ik.warnings[1]
    expect(w?.message).toBe(v.expected.message?.['TIME_LEGACY_ZONE_ID'])
    expect(w?.severity).toBe(v.expected.severity?.['TIME_LEGACY_ZONE_ID'])
    expect(w?.data).toEqual(v.expected.data?.['TIME_LEGACY_ZONE_ID'])
    expect(w?.source).toBe('astro-core §4.7')
    // ICU itself reads the id so (the runtime, not the engine's table)
    expect(new Intl.DateTimeFormat('en-US', { timeZone: 'NST' }).resolvedOptions().timeZone).toBe('Pacific/Auckland')
  })

  // Owner ruling 3 (2026-12-08; astro-core §4.4 LM-10 "Applied legal time", §4.1.1 IK-8): the echo of a birth inside a
  // territory is on its legal clock, with an info note naming the law and the birth's reading on the zone's own clock.
  // Births, offsets and instants are E4b's external vectors (zdump of TZ-MAIN Europe/Dublin, Europe/Berlin and the
  // zones; GN coordinates); the zone's own readings are zdump's GMT and WEST, or 4λ for the birthplace's mean time.
  it('TIME_TERRITORY_LEGAL_TIME on the iṣṭakāla path: Belfast 1900 on DMT, Strasbourg 1900 and Metz 1917 on German time (E4b-R3-01, -12, -13)', () => {
    const law = (id: string): string => (e4b(id).expected.message?.['TIME_TERRITORY_LEGAL_TIME'] ?? '').split(': ')[0] ?? ''
    const cases: [id: string, legal: string, zone: string][] = [
      // 12:00 DMT = 12:25:21Z; on GMT (+0:00, Europe/London zdump) 12:25:21
      ['E4b-R3-01', 'Dublin time (UTC−00:25:21 at the sunrise and the birth)', "On Great Britain's time (UTC+00:00 at that instant) the birth was at 12:25:21 on 1900-06-01."],
      // 12:00 CET = 11:00Z; the birthplace's mean time 4 × 7.74553 min = +0:30:58.927 gives 11:30:58.927, truncated
      ['E4b-R3-12', 'German time (UTC+01:00 at the sunrise and the birth)', "On the birthplace's mean time (UTC+00:30:59 at that instant) the birth was at 11:30:58 on 1900-06-01."],
      // 12:00 CEST = 10:00Z; France's WEST +1:00 (Europe/Paris zdump, 1917-03-24 … 10-07) gives 11:00:00
      ['E4b-R3-13', 'German time (UTC+02:00 at the sunrise and the birth)', "On France's time (UTC+01:00 at that instant) the birth was at 11:00:00 on 1917-07-01."],
    ]
    for (const [id, legal, zone] of cases) {
      const v = e4b(id)
      const c = e4bCase(v)
      const rt = roundTrip(c)
      expectSameBirth(c, rt)
      expect([rt.ik.offsetMinutes, rt.ik.utcIso, rt.ik.offsetSource, rt.ik.lmtEra], id).toEqual([v.expected.offsetMinutes, v.expected.utcIso, 'territoryLegal', false])
      expect(rt.ik.warnings.map((w) => w.code), id).toEqual(['TIME_ISHTAKALA_RESOLVED', 'TIME_TERRITORY_LEGAL_TIME'])
      const w = rt.ik.warnings[1]
      expect(w?.message, id).toBe(`${law(id)}: the clock times shown are ${legal}. ${zone}`)
      expect([w?.severity, w?.source], id).toEqual(['info', 'astro-core §4.4'])
      expect(w?.data, id).toMatchObject({ territory: v.expected.data?.['TIME_TERRITORY_LEGAL_TIME']?.['territory'], position: 'inside', legalApplied: true })
    }
    // under zoneLmt Strasbourg's own reading is PMT +0:09:21 (Europe/Paris zdump), 11:09:21
    const pmt = roundTrip({ ...e4bCase(e4b('E4b-R3-12')), settings: { core: { time: { lmtPolicy: 'zoneLmt' } } } })
    expect(pmt.ik.offsetMinutes).toBe(60)
    expect(pmt.ik.warnings[1]?.message).toMatch(/ On France's time \(UTC\+00:09:21 at that instant\) the birth was at 11:09:21 on 1900-06-01\.$/)
    // outside the territories, and before German legal time, nothing: Holyhead 1900 (GMT), Colmar 1893-03-31 (LMT)
    for (const id of ['E4b-R3-19', 'E4b-R3-14']) {
      const rt = roundTrip(e4bCase(e4b(id)))
      expect(rt.ik.warnings.map((w) => w.code), id).toEqual(['TIME_ISHTAKALA_RESOLVED'])
      expect(rt.ik.offsetSource, id).toBe(e4b(id).expected.offsetMinutes === 0 ? 'iana' : 'birthplaceLmt')
    }
  })

  it('error details are plain strings, finite numbers, booleans or null, so they fit EngineErrorInfo.details as they are', () => {
    const VORKUTA: Place = { name: 'Vorkuta', lat: 67.4974, lon: 64.0611, elevation: 0, tz: 'Europe/Moscow' }
    const NORILSK: Place = { name: 'Norilsk', lat: 69.3558, lon: 88.1893, elevation: 0, tz: 'Asia/Krasnoyarsk' }
    const errors = [
      thrown(() => resolveIshtakala(ikInput(DELHI, '2026-12-07', 999, 59.999999), S0)), // RANGE at the step-3 bound
      thrown(() => resolveIshtakala(ikInput(DELHI, '2026-12-07', 59, 59.9999999999), settingsWith({ core: { time: { ishtakalaGhatiUnit: 'dayFraction' } } }))), // RANGE, IK-5's second test
      thrown(() => resolveIshtakala(ikInput(DELHI, '2026-12-07', 999, 1e-7), S0)), // RANGE, count as entered below 1e-6
      thrown(() => resolveIshtakala(ikInput(DELHI, '2026-12-07', 60, 1e-7), settingsWith({ core: { time: { ishtakalaGhatiUnit: 'dayFraction' } } }))), // RANGE, Er = Lr
      thrown(() => resolveIshtakala(ikInput(TROMSO, '2026-12-07', 1, 0), UPPER)), // POLAR, no clock sunrise
      thrown(() => resolveIshtakala(ikInput(VORKUTA, '2020-07-07', 1, 0), S0)), // POLAR, kind (a)
      thrown(() => resolveIshtakala(ikInput(NORILSK, '2031-05-24', 0, 30), S0)), // POLAR, kind (b)
      thrown(() => resolveIshtakala(ikInput(TROMSO, '2026-11-27', 0, 30), UPPER)), // POLAR, no next sunrise
    ]
    expect(errors.map((e) => e.code)).toEqual([...Array<string>(4).fill('TIME_ISHTAKALA_RANGE'), ...Array<string>(4).fill('TIME_ISHTAKALA_POLAR')])
    for (const e of errors) {
      const details = e.details ?? {}
      expect(Object.keys(details).length, e.message).toBeGreaterThan(0)
      for (const [k, v] of Object.entries(details)) {
        const ok = v === null || typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))
        expect(ok, `${e.code} ${k} = ${String(v)}`).toBe(true)
      }
    }
    expect(errors[5]?.details?.['suggestedVedicDayDate']).toBe('2020-07-08')
    // no message prints a non-finite count (the step-3 bound) or a count in exponent form, either sign (fix round 4)
    for (const e of errors) expect(e.message, e.code).not.toMatch(/Infinity|NaN|e[+-]\d/)
    expect(errors[2]?.message).toMatch(/^Iṣṭakāla 999 ghaṭī 0\.0000001 vighaṭī does not fall /)
    expect(errors[3]?.message).toMatch(/^Iṣṭakāla 60 ghaṭī 0\.0000001 vighaṭī does not fall .*: that day is 60 ghaṭī 0 vighaṭī long /)
  })

  it('an accepted mean24min count that rounds to the day length prints as entered, in plain decimal (IK-8, fix round 4)', () => {
    // New Delhi, upper limb, vedicDayDate 2030-06-10: the oracle (pyswisseph) gives N − S = 86 400.0486 s, so
    // L = 3600.0020 vighaṭī; E = 60 ghaṭī 1e-7 vighaṭī = 3600.0000001 is below L and both round to 3600.00
    const r = resolveIshtakala(ikInput(DELHI, '2030-06-10', 60, 1e-7), UPPER)
    const L = r.warnings[0]?.data?.['dayVighati'] as number
    expect(L).toBeGreaterThan(3600 + 1e-7) // accepted: E < L ...
    expect(L).toBeLessThan(3600.005) // ... and L rounds to 3600.00, as E does
    expect(r.warnings[0]?.message).toMatch(
      /^Birth time from iṣṭakāla 60 ghaṭī 0\.0000001 vighaṭī after the sunrise of 2030-06-10 at \d\d:\d\d:\d\d \(UTC\+05:30\); mean ghaṭī of 24 min; sunrise: Upper limb, refracted\. Counted from the previous civil date's sunrise: the birth on 2030-06-11 is before that day's sunrise\.$/,
    )
  })

  it('the instant depends on neither jdConversion nor lmtPolicy; they change only the labels (IK-7, IK-8)', () => {
    const place: Place = { name: 'Kolkata', lat: 22.5726, lon: 88.3639, elevation: 9, tz: 'Asia/Kolkata' }
    const input = ikInput(place, '1850-03-01', 20, 12.5)
    const base = resolveIshtakala(input, S0)
    const jul = resolveIshtakala(input, settingsWith({ core: { time: { jdConversion: 'julday' } } }))
    const zoneLmt = resolveIshtakala(input, settingsWith({ core: { time: { lmtPolicy: 'zoneLmt' } } }))
    expect(jul.jdUt).toBe(base.jdUt)
    expect(zoneLmt.jdUt).toBe(base.jdUt)
    expect(jul.jdConversion).toBe('julday')
    expect(jul.warnings.map((w) => w.code)).toEqual(['TIME_ISHTAKALA_RESOLVED']) // no TIME_JULDAY_LEGACY (IK-8)
    // julday: UTC is the closed form (t − 2440587.5)·86 400 000, rounded to the millisecond
    expect(jul.utcIso).toBe(new Date(Math.floor(((base.jdUt as number) - JD_UNIX) * DAY_MS + 0.5)).toISOString())
    expect(base.offsetSource).toBe('birthplaceLmt')
    expect(zoneLmt.offsetSource).toBe('iana-zoneLmt')
    expect(zoneLmt.lmtEra).toBe(true)
    expect(zoneLmt.offsetMinutes).not.toBe(base.offsetMinutes)
    // the echo moves by the difference of the two clocks (to the truncated second)
    const diffMs = wallMsOf(wallOf(base)) - wallMsOf(wallOf(zoneLmt))
    expect(Math.abs(diffMs - ((base.offsetMinutes as number) - (zoneLmt.offsetMinutes as number)) * 60_000)).toBeLessThanOrEqual(1000)
  })

  it('changing the sunrise definition or the ghaṭī unit moves the instant, and the record names what was used', () => {
    const input = ikInput(DELHI, '2026-12-07', 45, 0)
    const hindu = resolveIshtakala(input, S0)
    const upper = resolveIshtakala(input, UPPER)
    const frac = resolveIshtakala(input, settingsWith({ core: { time: { ishtakalaGhatiUnit: 'dayFraction' } } }))
    // Upper limb with refraction rises about 4 min before the Hindu geometric disc centre at Delhi (astro-core §6.3)
    const shiftMin = ((hindu.jdUt as number) - (upper.jdUt as number)) * 1440
    expect(shiftMin).toBeGreaterThan(2)
    expect(shiftMin).toBeLessThan(6)
    expect(hindu.ishtakala?.sunriseDefinition).toBe('hinduGeometric')
    expect(upper.ishtakala?.sunriseDefinition).toBe('upperLimbRefracted')
    // 45 ghaṭī = 3/4 of the day: dayFraction differs from 18 h by 3/4 of (day − 24 h)
    const S = hindu.ishtakala?.sunriseJdUt as number
    const N = hindu.ishtakala?.nextSunriseJdUt as number
    expect(((frac.jdUt as number) - (hindu.jdUt as number)) * 86400).toBeCloseTo(0.75 * ((N - S) * 86400 - 86400), 3)
    expect(frac.ishtakala?.ghatiUnit).toBe('dayFraction')
  })

  it('the input is copied into the record (the source of truth is never aliased)', () => {
    const input = ikInput(DELHI, '2026-12-07', 12, 34.5)
    const r = resolveIshtakala(input, S0)
    const ik = input.ishtakala as NonNullable<ChartInput['ishtakala']>
    ik.vedicDayDate.day = 9
    ik.ghati = 0
    expect(r.ishtakala?.input).toEqual({ vedicDayDate: { year: 2026, month: 12, day: 7 }, ghati: 12, vighati: 34.5 })
  })

  it('TIME_ISHTAKALA_RANGE: message template and details', () => {
    const e = thrown(() => resolveIshtakala(ikInput(DELHI, '2026-12-07', 60, 5), UPPER))
    expect(e.code).toBe('TIME_ISHTAKALA_RANGE')
    expect(e.message).toMatch(
      /^Iṣṭakāla 60 ghaṭī 5 vighaṭī does not fall in the Vedic day that began at sunrise on 2026-12-07: that day is 60 ghaṭī 1\.\d+ vighaṭī long \(sunrise 07:00:\d\d, next sunrise 2026-12-08 07:01:\d\d\)\. A birth at or after the next sunrise belongs to the next Vedic day\.$/,
    )
    const d = e.details ?? {}
    expect(Object.keys(d).sort()).toEqual(['dayVighati', 'elapsedVighati', 'ghatiUnit', 'ghati', 'nextSunriseJdUt', 'sunriseDefinition', 'sunriseJdUt', 'vedicDayDate', 'vighati'].sort())
    expect(d['vedicDayDate']).toBe('2026-12-07')
    expect(d['elapsedVighati']).toBe(3605)
    expect(d['dayVighati']).toBe(((d['nextSunriseJdUt'] as number) - (d['sunriseJdUt'] as number)) * 3600)
    // DRIK-DP: 24 h 00 min 42 s = 3601.75 vighaṭī; Swiss Ephemeris within a few seconds of it
    expect(Math.abs((d['dayVighati'] as number) - 3601.75)).toBeLessThan(0.5)
    expect(d['ghatiUnit']).toBe('mean24min')
    expect(d['sunriseDefinition']).toBe('upperLimbRefracted')
  })

  it('TIME_ISHTAKALA_RANGE under dayFraction reads "60 ghaṭī 0 vighaṭī long"', () => {
    const e = thrown(() => resolveIshtakala(ikInput(DELHI, '2026-12-07', 60, 0), settingsWith({ core: { time: { ishtakalaGhatiUnit: 'dayFraction' } } })))
    expect(e.message).toContain('that day is 60 ghaṭī 0 vighaṭī long')
    // E = L: refused by IK-5's first test, so no <R> clause
    expect(e.message).toMatch(/\)\. A birth at or after the next sunrise belongs to the next Vedic day\.$/)
  })

  it('TIME_ISHTAKALA_RANGE <R>: a count below the day length whose instant rounds to N says so, and prints as entered (IK-5, IK-INV4)', () => {
    const DF = settingsWith({ core: { time: { ishtakalaGhatiUnit: 'dayFraction' } } })
    const e = thrown(() => resolveIshtakala(ikInput(MUMBAI, '2025-06-21', 59, 59.9999999999), DF))
    expect(e.code).toBe('TIME_ISHTAKALA_RANGE')
    expect(e.message).toMatch(
      /^Iṣṭakāla 59 ghaṭī 59\.9999999999 vighaṭī does not fall in the Vedic day that began at sunrise on 2025-06-21: that day is 60 ghaṭī 0 vighaṭī long \(sunrise \d\d:\d\d:\d\d, next sunrise 2025-06-22 \d\d:\d\d:\d\d\), and the instant of this count rounds to the next sunrise\. A birth at or after the next sunrise belongs to the next Vedic day\.$/,
    )
    expect((e.details?.['elapsedVighati'] as number) < (e.details?.['dayVighati'] as number)).toBe(true)
    // the same input under mean24min is far inside its day (E = 3599.9999999999 < L ≈ 3600.56): accepted, printed rounded
    const ok = resolveIshtakala(ikInput(MUMBAI, '2025-06-21', 59, 59.9999999999), S0)
    expect(ok.warnings[0]?.message).toMatch(/^Birth time from iṣṭakāla 60 ghaṭī 0 vighaṭī after the sunrise of 2025-06-21 /)
  })

  it('TIME_ISHTAKALA_POLAR (no sunrise): exact message and details (E4c-P11)', () => {
    const e = thrown(() => resolveIshtakala(ikInput(TROMSO, '2026-12-07', 1, 0), UPPER))
    expect(e.code).toBe('TIME_ISHTAKALA_POLAR')
    expect(e.message).toBe(
      'No sunrise at this place on 2026-12-07 (sunrise: Upper limb, refracted), so an iṣṭakāla cannot be counted from it. Enter the clock time instead.',
    )
    expect(e.details).toEqual({
      vedicDayDate: '2026-12-07',
      ghati: 1,
      vighati: 0,
      ghatiUnit: 'mean24min',
      sunriseDefinition: 'upperLimbRefracted',
      missing: 'sunrise',
      clockSunriseJdUt: null,
      clockSunriseKind: null,
      suggestedVedicDayDate: null,
    })
  })

  // IK-6 with E5's two frames (astro-core §6.4.1): the external facts (JPL Horizons via E5-VD-12 and E5-VD-15) are
  // checked in the pipeline tier (E4c-P18, P19); here the exact texts and what they promise.
  const VORKUTA: Place = { name: 'Vorkuta', lat: 67.4974, lon: 64.0611, elevation: 0, tz: 'Europe/Moscow' }
  const NORILSK: Place = { name: 'Norilsk', lat: 69.3558, lon: 88.1893, elevation: 0, tz: 'Asia/Krasnoyarsk' }
  /** "HH:MM:SS on YYYY-MM-DD" of a JD UT in a zone, by luxon (independent of the engine's clock code), seconds truncated. */
  function luxonClock(jdUt: number, tz: string): string {
    const d = DateTime.fromMillis(Math.round(utcMsOfJdUt(jdUt, 'utcToJd')), { zone: tz })
    return `${d.toFormat('HH:mm:ss')} on ${d.toISODate() as string}`
  }

  it('TIME_ISHTAKALA_POLAR, kind (a): the clock sunrise begins the next date’s Vedic day, and entering that date works (E4c-P18)', () => {
    const e = thrown(() => resolveIshtakala(ikInput(VORKUTA, '2020-07-07', 1, 0), S0))
    expect(e.code).toBe('TIME_ISHTAKALA_POLAR')
    const at = e.details?.['clockSunriseJdUt'] as number
    expect(e.message).toBe(
      `The sunrise at this place at ${luxonClock(at, VORKUTA.tz)} (sunrise: Hindu (disc centre, no refraction)) begins the Vedic day of 2020-07-08: ` +
        'the clock here runs behind local mean time, by which that sunrise is on 2020-07-08. No Vedic day is named for 2020-07-07. ' +
        'To count an iṣṭakāla from that sunrise, enter 2020-07-08; otherwise enter the clock time instead.',
    )
    expect(e.details).toEqual({
      vedicDayDate: '2020-07-07',
      ghati: 1,
      vighati: 0,
      ghatiUnit: 'mean24min',
      sunriseDefinition: 'hinduGeometric',
      missing: 'sunrise',
      clockSunriseJdUt: at,
      clockSunriseKind: 'startsNextDay',
      suggestedVedicDayDate: '2020-07-08',
    })
    // the suggestion is exact: 0 ghaṭī on 2020-07-08 is that very sunrise
    expect(resolveIshtakala(ikInput(VORKUTA, '2020-07-08', 0, 0), S0).jdUt).toBe(at)
    // by local mean time (UT + 4 min per degree east) it is after midnight on 2020-07-08 (hand arithmetic)
    const lmt = new Date(utcMsOfJdUt(at, 'utcToJd') + VORKUTA.lon * 4 * 60_000).toISOString()
    expect(lmt.slice(0, 10)).toBe('2020-07-08')
  })

  it('TIME_ISHTAKALA_POLAR, kind (b): the date’s own Vedic day begins before local mean midnight; nothing to suggest (E4c-P19)', () => {
    const e = thrown(() => resolveIshtakala(ikInput(NORILSK, '2031-05-24', 0, 30), S0))
    expect(e.code).toBe('TIME_ISHTAKALA_POLAR')
    const at = e.details?.['clockSunriseJdUt'] as number
    expect(e.message).toBe(
      `The sunrise at this place at ${luxonClock(at, NORILSK.tz)} (sunrise: Hindu (disc centre, no refraction)) begins the Vedic day of 2031-05-24, ` +
        'but it falls before local mean midnight, and this app dates sunrises by local mean time, so 2031-05-24 has no sunrise of record ' +
        'from which to count an iṣṭakāla. Enter the clock time instead.',
    )
    expect(e.details?.['clockSunriseKind']).toBe('beforeLocalMeanMidnight')
    expect(e.details?.['suggestedVedicDayDate']).toBeNull()
    // local mean time (hand arithmetic) puts it on 2031-05-23, a few seconds before midnight; the clock on 2031-05-24
    const lmtMs = utcMsOfJdUt(at, 'utcToJd') + NORILSK.lon * 4 * 60_000
    expect(new Date(lmtMs).toISOString().slice(0, 10)).toBe('2031-05-23')
    expect(Date.UTC(2031, 4, 24) - lmtMs).toBeGreaterThan(0)
    expect(Date.UTC(2031, 4, 24) - lmtMs).toBeLessThan(60_000)
    // the same sunrise begins the Vedic day of the 24th (vara Saturday): an instant just after it
    expect(vedicDayAt(at + 1e-6, { lat: NORILSK.lat, lon: NORILSK.lon, elevation: 0, dateLineShift: 0 }, S0).vara?.index).toBe(6)
  })

  it('TIME_ISHTAKALA_POLAR: a date whose clock day has no sunrise keeps the plain text (Vorkuta 2020-07-06, midnight sun)', () => {
    const e = thrown(() => resolveIshtakala(ikInput(VORKUTA, '2020-07-06', 1, 0), S0))
    expect(e.message).toBe('No sunrise at this place on 2020-07-06 (sunrise: Hindu (disc centre, no refraction)), so an iṣṭakāla cannot be counted from it. Enter the clock time instead.')
    // a plain rise search from the clock midnight (00:00 MSK = 21:00 UT the day before) finds nothing before the next one
    const from = 2440587.5 + Date.UTC(2020, 6, 5, 21) / DAY_MS
    const first = nextSunEvent(from, { lat: VORKUTA.lat, lon: VORKUTA.lon, elevation: 0, dateLineShift: 0 }, S0, 'rise')
    expect(first === null || first >= from + 1).toBe(true)
  })

  // E4c fix round 2: a clock change of more than 2.4 h on the date makes its clock day shorter or longer than E5's
  // civilDaySunrise accepts (0.9 … 1.1 d). Both dates below threw a RangeError from it before; both are polar with no
  // sunrise in the clock day at all, so the answer is the plain text. Clock days from tzdb's zdump listings (tzdata
  // 2026f); "no sunrise" by hand from the Sun's declination, and by a plain rise search over the clock day.
  it('TIME_ISHTAKALA_POLAR on a 21 h clock day (America/Danmarkshavn 1996-01-01, polar night)', () => {
    // zdump: "Mon Jan 1 02:59:59 1996 UT = Sun Dec 31 23:59:59 1995 -03", then "03:00:00 1996 UT = Mon Jan 1 03:00:00
    // 1996 GMT": the date is read from 03:00Z to 1996-01-02T00:00Z. Declination of the Sun −23.06° … −22.99° over it
    // (pyswisseph), so the highest altitude at 76.77° N is at most 90 − 76.77 − 22.99 = −9.8°.
    const place: Place = { name: 'Danmarkshavn', lat: 76.76667, lon: -18.66667, elevation: 0, tz: 'America/Danmarkshavn' } // zone.tab +7646−01840
    const e = thrown(() => resolveIshtakala(ikInput(place, '1996-01-01', 1, 0), S0))
    expect(e.code).toBe('TIME_ISHTAKALA_POLAR')
    expect(e.message).toBe('No sunrise at this place on 1996-01-01 (sunrise: Hindu (disc centre, no refraction)), so an iṣṭakāla cannot be counted from it. Enter the clock time instead.')
    expect(e.details).toMatchObject({ missing: 'sunrise', clockSunriseJdUt: null, clockSunriseKind: null, suggestedVedicDayDate: null })
    const from = JD_UNIX + Date.UTC(1996, 0, 1, 3) / DAY_MS
    const first = nextSunEvent(from, { lat: place.lat, lon: place.lon, elevation: 0, dateLineShift: 0 }, S0, 'rise')
    expect(first === null || first >= from + 21 / 24).toBe(true)
  })

  it('TIME_ISHTAKALA_POLAR on a 31 h clock day (Antarctica/Vostok 1994-01-31, midnight sun)', () => {
    // zdump: "Mon Jan 31 16:59:59 1994 UT = Mon Jan 31 23:59:59 1994 +07", then "17:00:00 1994 UT = Mon Jan 31
    // 17:00:00 1994 -00": the date is read from 1994-01-30T17:00Z (00:00 +07) to 1994-02-01T00:00Z. Declination of the
    // Sun −17.58° … −17.22° over it (pyswisseph), so the lowest altitude at 78.40° S is at least 78.40 + 17.22 − 90 =
    // +5.6°: the Sun does not set.
    const place: Place = { name: 'Vostok', lat: -78.4, lon: 106.9, elevation: 0, tz: 'Antarctica/Vostok' } // zone.tab −7824+10654
    const e = thrown(() => resolveIshtakala(ikInput(place, '1994-01-31', 1, 0), S0))
    expect(e.code).toBe('TIME_ISHTAKALA_POLAR')
    expect(e.message).toBe('No sunrise at this place on 1994-01-31 (sunrise: Hindu (disc centre, no refraction)), so an iṣṭakāla cannot be counted from it. Enter the clock time instead.')
    expect(e.details).toMatchObject({ missing: 'sunrise', clockSunriseJdUt: null, clockSunriseKind: null, suggestedVedicDayDate: null })
    const from = JD_UNIX + Date.UTC(1994, 0, 30, 17) / DAY_MS
    const first = nextSunEvent(from, { lat: place.lat, lon: place.lon, elevation: 0, dateLineShift: 0 }, S0, 'rise')
    expect(first === null || first >= from + 31 / 24).toBe(true)
  })

  it('IK-6 clockDaySunrise: a short or long clock day keeps exactly the clock sunrises inside it (Vorkuta 2020-07-07, E5-VD-12)', () => {
    // E5-VD-12 (JPL Horizons, airless centre = hinduGeometric, ±60 s): no rise on 2020-07-07 until 20:04:01.3Z (23:04 MSK),
    // which begins the Vedic day of 2020-07-08 (kind a). The MSK clock day is [2020-07-06T21:00Z, 2020-07-07T21:00Z);
    // shortened or lengthened copies of it ask whether that rise is inside them.
    const geo: GeoPosition = { lat: VORKUTA.lat, lon: VORKUTA.lon, elevation: 0, dateLineShift: 0 }
    const date = { year: 2020, month: 7, day: 7 }
    const s = JD_UNIX + Date.UTC(2020, 6, 6, 21) / DAY_MS
    const rise = JD_UNIX + Date.parse('2020-07-07T20:04:01.3Z') / DAY_MS // s + 0.9611 d
    const ask = (start: number, end: number) => clockDaySunrise(date, { start, end }, geo, S0)
    const found = (start: number, end: number): number => {
      const cs = ask(start, end).clockSunrise
      expect(cs?.kind, `[${start - s}, ${end - s})`).toBe('startsNextDay')
      return cs?.at as number
    }
    expect(Math.abs(found(s, s + 1) - rise) * 86400).toBeLessThanOrEqual(60) // the regular day: civilDaySunrise itself
    expect(Math.abs(found(s + 0.2, s + 1.05) - rise) * 86400).toBeLessThanOrEqual(60) // 0.85 d, contains the rise
    expect(ask(s, s + 0.85).clockSunrise).toBeNull() // 0.85 d, ends at 17:24Z, before the rise
    expect(Math.abs(found(s - 0.1, s + 1.1) - rise) * 86400).toBeLessThanOrEqual(60) // 1.2 d, the rise only in its last day
    expect(ask(s - 0.3, s + 0.9).clockSunrise).toBeNull() // 1.2 d, ends at 18:36Z, before the rise
    for (const [a, b] of [[0, 1], [0.2, 1.05], [0, 0.85], [-0.1, 1.1], [-0.3, 0.9]] as const) expect(ask(s + a, s + b).sunrise).toBeNull()
  })

  it('IK-6 clock day: m(X) is the first instant the clock reads X 00:00:00 or later (gap and overlap at midnight, Havana)', () => {
    // Cuba changes its clocks at midnight (America/Havana: 00:00 → 01:00 in March, 01:00 → 00:00 in November). The
    // expected instants come from luxon's offsets, not from the engine's zone code.
    const tz = 'America/Havana'
    const f = (u: number): number => DateTime.fromMillis(u, { zone: tz }).offset
    const wallOf0 = (y: number, m: number, d: number): number => Date.UTC(y, m - 1, d)
    // the earliest self-consistent reading of 00:00:00, or (none) the first instant after the jump
    const expected = (y: number, m: number, d: number): number => {
      const w = wallOf0(y, m, d)
      const hits = [-240, -300].map((o) => w - o * 60_000).filter((u) => w - f(u) * 60_000 === u)
      if (hits.length > 0) return Math.min(...hits)
      let lo = w - 6 * 3_600_000
      let hi = w + 6 * 3_600_000
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2)
        if (mid + f(mid) * 60_000 >= w) hi = mid
        else lo = mid
      }
      return hi
    }
    const offsetAt = (u: number): number => f(u)
    for (const [y, m, d] of [[2026, 3, 8], [2026, 11, 1], [2026, 6, 1]] as const) {
      expect(clockMidnightMs({ year: y, month: m, day: d }, offsetAt), `${y}-${m}-${d}`).toBe(expected(y, m, d))
    }
    // 2026-03-08: 00:00 is skipped, the date begins at the jump (05:00 UT = 01:00 CDT)
    expect(new Date(clockMidnightMs({ year: 2026, month: 3, day: 8 }, offsetAt)).toISOString()).toBe('2026-03-08T05:00:00.000Z')
    // 2026-11-01: 00:00 occurs twice (CDT, then CST); the date begins at the first (04:00 UT)
    expect(new Date(clockMidnightMs({ year: 2026, month: 11, day: 1 }, offsetAt)).toISOString()).toBe('2026-11-01T04:00:00.000Z')
  })

  // Updated (engine cohesion pass, 2026-12-09): "the length of that Vedic day is undefined" → "that Vedic day has no
  // length" (astro-core §4.1.1 IK-6 change log: no developer's "undefined" in a message).
  it('TIME_ISHTAKALA_POLAR (no next sunrise): exact message and details, whatever the unit (E4c-P12)', () => {
    for (const unit of ['mean24min', 'dayFraction'] as const) {
      const e = thrown(() => resolveIshtakala(ikInput(TROMSO, '2026-11-27', 0, 30), settingsWith({ core: { sunrise: { definition: 'upperLimbRefracted' }, time: { ishtakalaGhatiUnit: unit } } })))
      expect(e.code).toBe('TIME_ISHTAKALA_POLAR')
      expect(e.message).toBe(
        'No next sunrise after the sunrise of 2026-11-27 at this place (sunrise: Upper limb, refracted), so that Vedic day has no length to check an iṣṭakāla against. Enter the clock time instead.',
      )
      expect(e.details).toEqual({ vedicDayDate: '2026-11-27', ghati: 0, vighati: 30, ghatiUnit: unit, sunriseDefinition: 'upperLimbRefracted', missing: 'nextSunrise' })
    }
  })

  it('IK-3 polar note: a sunrise selected by its LMT date names its own civil date (UTC+1 clock at 66.6° N)', () => {
    // On a UTC+1 clock at 18.96° E the clock runs 15.8 min behind local mean time (4 min per degree), so a sunrise in
    // the first minutes after local mean midnight of 25 June falls before civil midnight, on 24 June.
    const place: Place = { name: '66.6 N UTC+1', lat: 66.6, lon: 18.95508, elevation: 0, tz: 'Etc/GMT-1' }
    const r = resolveIshtakala(ikInput(place, '2026-06-25', 0, 18), S0)
    const S = r.ishtakala?.sunriseJdUt as number
    const lmtMinutes = ((((S - JD_UNIX) * 1440 + place.lon * 4) % 1440) + 1440) % 1440
    expect(lmtMinutes).toBeGreaterThan(0)
    expect(lmtMinutes).toBeLessThan(15.8) // just after local mean midnight of 25 June ...
    expect(new Date(Math.round((S - JD_UNIX) * DAY_MS) + 3_600_000).toISOString().slice(0, 10)).toBe('2026-06-24') // ... still 24 June on the clock
    const msg = r.warnings[0]?.message ?? ''
    expect(msg).toMatch(/^Birth time from iṣṭakāla 0 ghaṭī 18 vighaṭī after the sunrise of 2026-06-25 at 23:\d\d:\d\d on 2026-06-24 \(UTC\+01:00\); /)
    expect(wallOf(r)).toMatchObject({ year: 2026, month: 6, day: 24, hour: 23 }) // 18 vighaṭī = 7 min 12 s after a sunrise in the last minutes before civil midnight
    expect(msg).not.toContain('Counted from the previous civil date')
    expect(r.warnings[0]?.data?.['birthCivilDate']).toBe('2026-06-24')
    expect(r.warnings[0]?.data?.['countedFromPreviousCivilDate']).toBe(false)
    // a birth after civil midnight is on vedicDayDate itself: no previous-date sentence (IK-8 judges it against
    // vedicDayDate). The sentence would be false here: the clock date 2026-06-25 has no sunrise at all.
    const late = resolveIshtakala(ikInput(place, '2026-06-25', 0, 30), S0)
    expect(late.ishtakala?.sunriseJdUt).toBe(S)
    expect(wallOf(late)).toMatchObject({ year: 2026, month: 6, day: 25, hour: 0 })
    expect(late.warnings[0]?.data?.['countedFromPreviousCivilDate']).toBe(false)
    expect(late.warnings[0]?.message).not.toContain('Counted from the previous civil date')
    const geo: GeoPosition = { lat: place.lat, lon: place.lon, elevation: 0, dateLineShift: 0 }
    const midnight25 = 2440587.5 + (Date.UTC(2026, 5, 25) - 3_600_000) / DAY_MS // 00:00 on the UTC+1 clock
    const firstRise = nextSunEvent(midnight25, geo, S0, 'rise') as number // a plain rise search, not the windowed one
    expect(firstRise).toBeGreaterThanOrEqual(midnight25 + 1) // the next rise is on 2026-06-26
    // the same event: two searches from different starts agree to a few ms on this grazing sunrise (4.7 ms measured)
    expect(Math.abs((late.ishtakala?.nextSunriseJdUt as number) - firstRise)).toBeLessThan(1e-6)
    // under the real zone (CEST) the same sunrise is on 25 June: no date suffix
    const oslo = resolveIshtakala(ikInput({ ...place, tz: 'Europe/Oslo' }, '2026-06-25', 0, 30), S0)
    expect(oslo.ishtakala?.sunriseJdUt).toBe(S)
    expect(oslo.warnings[0]?.message).toMatch(/after the sunrise of 2026-06-25 at 00:\d\d:\d\d \(UTC\+02:00\); /)
    expect(oslo.warnings[0]?.data?.['countedFromPreviousCivilDate']).toBe(false)
  })

  it('a clock-mode input passes the seam untouched (null)', () => {
    for (const timeMode of ['zone', 'fixedOffset', 'lmt'] as const) {
      expect(resolveTimeInput({ name: 'c', dateTime: NOON, place: DELHI, timeMode, fixedOffsetMinutes: 330 }, S0)).toBeNull()
    }
  })

  it('the count prints with at most two decimals and no trailing zeros (IK-8)', () => {
    expect(formatGhatiVighati(0)).toBe('0 ghaṭī 0 vighaṭī')
    expect(formatGhatiVighati(1.5)).toBe('0 ghaṭī 1.5 vighaṭī')
    expect(formatGhatiVighati(600.1)).toBe('10 ghaṭī 0.1 vighaṭī')
    expect(formatGhatiVighati(1200)).toBe('20 ghaṭī 0 vighaṭī')
    expect(formatGhatiVighati(1230.5)).toBe('20 ghaṭī 30.5 vighaṭī')
    expect(formatGhatiVighati(3599.994)).toBe('59 ghaṭī 59.99 vighaṭī')
    expect(formatGhatiVighati(3599.996)).toBe('60 ghaṭī 0 vighaṭī') // rounds to 0.01 vighaṭī first
  })

  it('a count whose rounding reaches the rounded day length prints as entered, never as the day length (IK-8)', () => {
    const count = (ghati: number, vighati: number, dayVighati: number): string => formatCount({ elapsedVighati: ghati * 60 + vighati, dayVighati }, ghati, vighati)
    // dayFraction (L = 3600): rounded while it stays below 60 ghaṭī 0 vighaṭī, else as entered
    expect(count(59, 59.99, 3600)).toBe('59 ghaṭī 59.99 vighaṭī')
    expect(count(59, 59.994, 3600)).toBe('59 ghaṭī 59.99 vighaṭī')
    expect(count(59, 59.995, 3600)).toBe('59 ghaṭī 59.995 vighaṭī')
    expect(count(59, 59.9999999999, 3600)).toBe('59 ghaṭī 59.9999999999 vighaṭī')
    expect(count(60, 0, 3600)).toBe('60 ghaṭī 0 vighaṭī')
    // mean24min, Drik's New Delhi day of 3601.75 vighaṭī (E4c-A9): 60 ghaṭī 1.745 rounds to the day length
    expect(count(60, 1.74, 3601.75)).toBe('60 ghaṭī 1.74 vighaṭī')
    expect(count(60, 1.745, 3601.75)).toBe('60 ghaṭī 1.745 vighaṭī')
    expect(count(60, 5, 3601.75)).toBe('60 ghaṭī 5 vighaṭī')
    expect(count(52, 11.25, 3601.75)).toBe('52 ghaṭī 11.25 vighaṭī')
    expect(count(52, 28.083333333333332, 3601.75)).toBe('52 ghaṭī 28.08 vighaṭī') // E4c-P2: rounded, below the day
    expect(count(999, 59.99, 3601.75)).toBe('999 ghaṭī 59.99 vighaṭī')
    // E4c fix round 4: as entered means plain decimal notation, never an exponent (1e-7 written out: 0.0000001)
    expect(count(999, 1e-7, 3601.75)).toBe('999 ghaṭī 0.0000001 vighaṭī') // refused, E > L
    expect(count(61, 1e-7, 3601.75)).toBe('61 ghaṭī 0.0000001 vighaṭī') // refused, E > L
    expect(count(60, 1e-7, 3600)).toBe('60 ghaṭī 0.0000001 vighaṭī') // dayFraction: refused, E > L but Er = Lr
    expect(count(60, 1e-7, 3600.003)).toBe('60 ghaṭī 0.0000001 vighaṭī') // mean24min: accepted, E < L and Er = Lr
    expect(count(60, 1.5e-7, 3600)).toBe('60 ghaṭī 0.00000015 vighaṭī')
    expect(count(61, 59.996, 3601.75)).toBe('61 ghaṭī 59.996 vighaṭī') // a refusal repeats the count as typed, not 62:0
  })

  it('plainDecimal writes the shortest round-trip digits with no exponent (IK-8 plain decimal notation)', () => {
    // expected texts written out by hand from the decimal value of each literal
    const table: [number, string][] = [
      [1e-7, '0.0000001'],
      [1.5e-7, '0.00000015'],
      [1.234e-10, '0.0000000001234'],
      [9.99999999999999e-7, `0.000000${'9'.repeat(15)}`],
      [1e-6, '0.000001'],
      [59.995, '59.995'],
      [59.9999999999, '59.9999999999'],
      [0, '0'],
      [-0, '0'],
      [999, '999'],
      [60, '60'],
      [0.5, '0.5'],
      [5e-324, `0.${'0'.repeat(323)}5`],
    ]
    for (const [x, want] of table) expect(plainDecimal(x), String(x)).toBe(want)
    // property sweep over every vighati magnitude, from the smallest subnormal to 59.99…: no exponent, no redundant
    // zero, and the text reads back as the same double
    const xs = [5e-324, 2.2250738585072014e-308, 59.99999999999999]
    for (let e = -320; e <= 1; e++) for (const m of [1, 1.5, 3.0000000000000004, 5.9]) xs.push(m * 10 ** e)
    const bad = xs.filter((x) => x >= 0 && x < 60).filter((x) => {
      const t = plainDecimal(x)
      return !/^(0|[1-9]\d*)(\.\d*[1-9])?$/.test(t) || Number(t) !== x
    })
    expect(bad).toEqual([])
    expect(xs.length).toBe(3 + 322 * 4)
  })

  it('the sunrise labels and unit phrases match the settings UI and the spec', () => {
    const meta = SKY_SETTING_ITEMS.find((i) => i.technical.key === 'core.sunrise.definition')
    const options = meta?.options ?? []
    expect(Object.fromEntries(options.map((o) => [o.value, o.label]))).toEqual(SUNRISE_DEFINITION_LABELS)
    expect(ISHTAKALA_UNIT_PHRASES).toEqual({ mean24min: 'mean ghaṭī of 24 min', dayFraction: 'ghaṭī = 1/60 of sunrise to next sunrise' })
  })
})

// ---------------------------------------------------------------------------------------------------
// The clock-path inverse (IK-8) and the IK-3 anchor
// ---------------------------------------------------------------------------------------------------

describe('UTC of an instant and the IK-3 anchor', () => {
  it('utcMsOfJdUt inverts the clock path to well under a millisecond (1900–2399, leap seconds on both sides)', () => {
    const instants = ['1900-01-01T00:00:00.000Z', '1971-12-31T23:59:59.000Z', '1972-07-01T00:00:00.000Z', '2016-12-31T23:59:59.000Z', '2017-01-01T00:00:00.000Z', '2026-12-07T22:29:54.820Z', '2399-11-30T12:00:00.000Z']
    for (const iso of instants) {
      const u = Date.parse(iso)
      for (const conv of ['utcToJd', 'julday'] as const) {
        const back = utcMsOfJdUt(utcMsToJd(u, conv).jdUt, conv)
        expect(Math.abs(back - u), `${iso} ${conv}`).toBeLessThan(0.1)
      }
    }
  })

  it('IK-3: S is the sunrise the day pañcāṅga uses for that civil date (date-line shift included)', () => {
    // Apia: zone UTC+13 at λ −171.77°, so k = +1 (astro-core §6.2 Review log 10). Without k, sunriseOnCivilDate would
    // pick the sunrise of 8 December, 24 h later (E4c-P10).
    const apia: Place = { name: 'Apia', lat: -13.833333333333334, lon: -171.76666666666668, elevation: 0, tz: 'Pacific/Apia' }
    const r = resolveIshtakala(ikInput(apia, '2026-12-07', 0, 0), UPPER)
    const k = dateLineShift(780, apia.lon)
    expect(k).toBe(1)
    const withK = sunriseOnCivilDate(2026, 12, 7, { lat: apia.lat, lon: apia.lon, elevation: 0, dateLineShift: 1 }, UPPER)
    const withoutK = sunriseOnCivilDate(2026, 12, 7, { lat: apia.lat, lon: apia.lon, elevation: 0, dateLineShift: 0 }, UPPER)
    expect(r.jdUt).toBe(withK)
    expect(Math.abs(((withoutK as number) - (withK as number)) * 24 - 24)).toBeLessThan(0.1)
    expect(wallOf(r).day).toBe(7)
  })
})

// ---------------------------------------------------------------------------------------------------
// The chart pipeline (resolveChartTime → computeChart): an iṣṭakāla birth equals the clock-time entry
// ---------------------------------------------------------------------------------------------------

describe('computeChart with timeMode "ishtakala" (ORC-T9 at chart level)', () => {
  // The iṣṭakāla input carries a placeholder dateTime, as the intake sends it (vedicDayDate at 12:00:00; IK-7: not
  // read), never the true clock reading, which would hide a chart that reads dateTime instead of the echo.
  const c: ClockCase = { label: 'Mumbai', place: MUMBAI, dateTime: { year: 2025, month: 6, day: 22, hour: 4, minute: 0, second: 0 } }
  const clockChart = computeChart({ name: 'clock', dateTime: c.dateTime, place: MUMBAI, timeMode: 'zone' }, S0)
  const rt = roundTrip(c)
  const intakeInput = (dateTime: LocalDateTime): ChartInput => ({ ...ikInput(MUMBAI, rt.vedicDayDate, rt.ghati, rt.vighati), dateTime })
  const VEDIC_NOON: LocalDateTime = { ...parseDate(rt.vedicDayDate), hour: 12, minute: 0, second: 0 }

  it('the clock chart: 2025-06-22 is a Sunday, and 04:00 IST is before its sunrise, so the vāra is Saturday', () => {
    expect(new Date(Date.UTC(2025, 5, 22)).getUTCDay()).toBe(0) // the calendar, not the engine
    expect(clockChart.panchanga.vara).toMatchObject({ index: 6, civilWeekday: 0, differsFromCivil: true })
  })

  it('Mumbai 2025-06-22 04:00 IST: same instant, Lagna, Moon, Sun and vāra as the clock-time chart, whatever dateTime carries', () => {
    for (const placeholder of [NOON, VEDIC_NOON]) {
      const ikChart = computeChart(intakeInput(placeholder), S0)
      const label = JSON.stringify(placeholder)
      expect(ikChart.time.ishtakala?.input, label).toEqual({ vedicDayDate: parseDate(rt.vedicDayDate), ghati: rt.ghati, vighati: rt.vighati })
      expect(ikChart.time.ishtakala?.wall, label).toEqual(c.dateTime)
      expect(Math.abs((ikChart.time.jdUt as number) - (clockChart.time.jdUt as number)), label).toBeLessThanOrEqual(1e-9)
      expect(Math.abs(ikChart.lagna.lon - clockChart.lagna.lon), label).toBeLessThan(1e-6)
      expect(Math.abs(ikChart.bodies.Mo.lon - clockChart.bodies.Mo.lon), label).toBeLessThan(1e-7)
      expect(Math.abs(ikChart.bodies.Su.lon - clockChart.bodies.Su.lon), label).toBeLessThan(1e-8)
      expect(ikChart.panchanga.vara?.index, label).toBe(clockChart.panchanga.vara?.index)
      expect(ikChart.time.warnings.map((w) => w.code), label).toEqual(['TIME_ISHTAKALA_RESOLVED'])
    }
  })

  // E15 (chart.ts) computes with `{...input, dateTime: time.ishtakala.wall}` (astro-core §4.1.1 IK-8, "Changed
  // 2026-12-07"), so ChartResult.input.dateTime and panchanga §8's civil weekday come from the echo, not the placeholder.
  it('ChartResult.input.dateTime is the echo, and the civil weekday note follows it (IK-8)', () => {
    const ikChart = computeChart(intakeInput(VEDIC_NOON), S0)
    expect(ikChart.input.dateTime).toEqual(c.dateTime)
    expect(ikChart.input.dateTime).toEqual(ikChart.time.ishtakala?.wall)
    expect(ikChart.panchanga.vara?.civilWeekday).toBe(clockChart.panchanga.vara?.civilWeekday)
    expect(ikChart.panchanga.vara?.differsFromCivil).toBe(clockChart.panchanga.vara?.differsFromCivil)
  })
})

// ---------------------------------------------------------------------------------------------------
// Cross-check section "time-ext" (IK-9)
// ---------------------------------------------------------------------------------------------------

describe('cross-check section time-ext (IK-9)', () => {
  function section(c: { id: string; jd_ut: number; lat: number; lon: number; alt: number; tz_offset_hours: number }, settings = S0): DumpTimeExt {
    const chart = computeChartForInstant(c, settings, sweDeltaTSeconds)
    const out = timeExtDump({ id: c.id, chart, dumpSettings: undefined, case: c })
    if (out === null) throw new Error('time-ext is null')
    return out
  }
  // New Delhi, 2026-12-08 04:00 IST = 2026-12-07 22:30 UT
  const delhi = { id: 'delhi', jd_ut: localJd('2026-12-07T22:30:00'), lat: DELHI.lat, lon: DELHI.lon, alt: 0, tz_offset_hours: 5.5 }

  it('shape: keys, 12 probes in the IK-9 nesting order, the round trip', () => {
    const x = section(delhi)
    expect(Object.keys(x)).toEqual(['vedic_day_date', 'sunrise', 'next_sunrise', 'probes', 'roundtrip'])
    expect(x.vedic_day_date).toBe('2026-12-08') // the case's own civil date
    expect(x.probes).toHaveLength(12)
    expect(x.probes.map((p) => p.unit)).toEqual(Array.from({ length: 12 }, (_, i) => (i % 2 === 0 ? 'mean24min' : 'dayFraction')))
    for (let i = 0; i < 12; i += 2) expect([x.probes[i + 1]?.ghati, x.probes[i + 1]?.vighati]).toEqual([x.probes[i]?.ghati, x.probes[i]?.vighati])
    const counts = x.probes.filter((_, i) => i % 2 === 0)
    expect(counts.map((p) => [p.ghati, p.vighati]).filter((_, i) => i !== 1)).toEqual([[0, 0], [29, 59.75], [59, 59.5], [60, 0], [60, 30]])
    // probe 2 is the case's clock time since civil midnight: 04:00 = 4 × 2.5 = 10 ghaṭī. x = jd_ut + 0.5 + 5.5/24 in
    // doubles lands a hair below it, so the spec's floor gives 9 ghaṭī 59.9999994… vighaṭī (the oracle gets the same).
    const own = counts[1] as DumpTimeExt['probes'][number]
    expect(Number.isInteger(own.ghati)).toBe(true)
    expect(own.vighati).toBeGreaterThanOrEqual(0)
    expect(own.vighati).toBeLessThan(60)
    expect(Math.abs(own.ghati * 60 + own.vighati - 600)).toBeLessThan(1e-5)
    for (const p of x.probes) expect(Object.keys(p)).toEqual(['unit', 'ghati', 'vighati', 'jd_ut', 'error'])
    expect(Object.keys(x.roundtrip)).toEqual(['vedic_day_date', 'ghati', 'vighati', 'jd_ut', 'error'])
  })

  it('values agree with the resolver for the same day and counts; the round trip returns the case instant', () => {
    const x = section(delhi)
    const S = x.sunrise as number
    expect(x.probes[0]?.jd_ut).toBe(S)
    for (const p of x.probes) {
      const settings = settingsWith({ core: { time: { ishtakalaGhatiUnit: p.unit } } })
      let r: TimeResolution | TimeError
      try {
        r = resolveIshtakala(ikInput(DELHI, x.vedic_day_date, p.ghati, p.vighati), settings)
      } catch (e) {
        r = e as TimeError
      }
      if (r instanceof TimeError) {
        expect(p.jd_ut, JSON.stringify(p)).toBeNull()
        expect(p.error).toBe(r.code)
      } else {
        expect(p.error).toBeNull()
        expect(p.jd_ut).toBe(r.jdUt)
      }
    }
    // a December Delhi day is 24 h 00 min ~42 s: 60 ghaṭī mean is inside, 60 ghaṭī dayFraction is not
    expect(x.probes[8]).toMatchObject({ unit: 'mean24min', ghati: 60, vighati: 0, error: null })
    expect(x.probes[9]).toMatchObject({ unit: 'dayFraction', ghati: 60, vighati: 0, jd_ut: null, error: 'TIME_ISHTAKALA_RANGE' })
    expect(x.roundtrip.vedic_day_date).toBe('2026-12-07')
    expect(x.roundtrip.error).toBeNull()
    expect(Math.abs((x.roundtrip.jd_ut as number) - delhi.jd_ut)).toBeLessThanOrEqual(1e-9)
  })

  it('polar night (Tromsø, December): every probe and the round trip are TIME_ISHTAKALA_POLAR', () => {
    const x = section({ id: 'tromso', jd_ut: localJd('2026-12-07T11:00:00'), lat: TROMSO.lat, lon: TROMSO.lon, alt: 0, tz_offset_hours: 1 })
    expect(x.sunrise).toBeNull()
    expect(x.next_sunrise).toBeNull()
    for (const p of x.probes) expect(p).toMatchObject({ jd_ut: null, error: 'TIME_ISHTAKALA_POLAR' })
    expect(x.roundtrip).toEqual({ vedic_day_date: null, ghati: null, vighati: null, jd_ut: null, error: 'TIME_ISHTAKALA_POLAR' })
  })

  it('date line (Apia, UTC+13): the case date’s own sunrise, through k = +1', () => {
    const x = section({ id: 'apia', jd_ut: localJd('2026-12-06T23:00:00'), lat: -13.833333333333334, lon: -171.76666666666668, alt: 0, tz_offset_hours: 13 })
    expect(x.vedic_day_date).toBe('2026-12-07')
    const sr = new Date(((x.sunrise as number) - JD_UNIX) * DAY_MS + 13 * 3_600_000).toISOString()
    expect(sr.slice(0, 10)).toBe('2026-12-07') // TAD: 05:50 on 7 December
    expect(x.roundtrip.error).toBeNull()
    expect(Math.abs((x.roundtrip.jd_ut as number) - localJd('2026-12-06T23:00:00'))).toBeLessThanOrEqual(1e-9)
  })

  it('reads only core.sunrise.*: core.time.ishtakalaGhatiUnit does not change the section', () => {
    const a = section(delhi)
    const b = section(delhi, settingsWith({ core: { time: { ishtakalaGhatiUnit: 'dayFraction' } } }))
    expect(b).toEqual(a)
    const c = section(delhi, UPPER)
    expect(c.sunrise).not.toBe(a.sunrise)
  })

  it('a case-less context gives null', () => {
    const chart = computeChartForInstant(delhi, S0, sweDeltaTSeconds)
    expect(timeExtDump({ id: 'x', chart, dumpSettings: undefined, case: null })).toBeNull()
  })
})
