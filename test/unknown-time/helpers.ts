/**
 * Shared fixtures of the unknown-time tests (docs/spec/unknown-time.md UT-13; test/fixtures/external/E15.json).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { CalcSettings, ChartInput, ChartResult, DeepPartial, JdUt, OffsetSource, TimeResolution } from '@shared/types'
import { computeChartAt, initEphemeris, mergeCalcSettings, wallTimeAt } from '@engine/index'
import { sweDeltaTSeconds } from '@engine/ephemeris'
import { isoOf, utcMsOfJdUt } from '@engine/time/civil'
import { effectiveOffsetFn, isLmtEra } from '@engine/time/lmt'
import { ianaZone, tzdataVersion } from '@engine/time/zone'

initEphemeris(resolve('resources/ephe'))

export interface FixturePlace {
  lat: number
  lon: number
  elevation: number
  tz: string
}

export interface FixtureVector {
  id: string
  rules: string[]
  tier: string
  input: {
    place?: FixturePlace
    places?: Record<string, FixturePlace>
    timeMode?: 'zone'
    date?: string
    dates?: string[]
    timeKnown?: boolean
    settings: DeepPartial<CalcSettings>
  }
  // Each vector has its own shape (E15.json "schema"); the tests read it field by field.
  expected: Record<string, unknown>
  tolerance?: { instantDays?: number; windowMs?: number; md1ExactRelationDays?: number }
}

export const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E15.json'), 'utf8')) as { vectors: FixtureVector[] }

export function vector(id: string): FixtureVector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`no vector ${id}`)
  return v
}

/** E15.json schema "input.date": the stored wall time is D 12:00:00 (UT-1 ignores it). */
export function unknownInput(place: FixturePlace, date: string, name = 'unknown time'): ChartInput {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return {
    name,
    dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 },
    place: { name, lat: place.lat, lon: place.lon, elevation: place.elevation, tz: place.tz },
    timeMode: 'zone',
    timeKnown: false,
  }
}

export const S = (patch: DeepPartial<CalcSettings> = {}): CalcSettings => mergeCalcSettings(patch)

/** A UT JD as the UTC milliseconds of the settings' JD convention (UT1 − UTC is not ignored). */
export function msOf(jd: JdUt, settings: CalcSettings): number {
  return utcMsOfJdUt(jd, settings.core.time.jdConversion)
}

export const DAY_MS = 86_400_000

/** |instant − iso| in milliseconds. */
export function msDiff(jd: JdUt, iso: string, settings: CalcSettings): number {
  return Math.abs(msOf(jd, settings) - Date.parse(iso))
}

/** Seeded PRNG (mulberry32), so every property run sees the same cases. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------------------------------------------
// Known-time charts at an instant of the window (UT-13 T3, T4)
// ---------------------------------------------------------------------------------------------------

/**
 * The clock offset of an input at an instant (zone rules with the LMT policy at the birthplace, whose latitude places
 * the astro-core §4.4 LM-10 territories; the fixed offset; or 4λ): unknown-time UT-2's chart clock f.
 */
export function offsetAt(input: ChartInput, settings: CalcSettings, utcMs: number): number {
  switch (input.timeMode) {
    case 'fixedOffset':
      return input.fixedOffsetMinutes as number
    case 'lmt':
      return 4 * input.place.lon
    default:
      return effectiveOffsetFn(ianaZone(input.place.tz), input.place.lon, settings.core.time.lmtPolicy, input.place.lat)(utcMs)
  }
}

/**
 * The known-time chart of a birth at instant `t` on the unknown-time input's date: the same place, clock and settings,
 * resolved to `t` exactly (computeChartAt with the record of `t`). `dateTime` keeps the civil date D (the birth date
 * the record states; a fold can show the neighbouring date's readings inside the covering window, UT-3) with the
 * wall time of day at `t`; only panchanga §8's civil weekday reads it.
 */
export function knownChartAt(input: ChartInput, settings: CalcSettings, t: JdUt, opts: { sensitivity?: boolean } = { sensitivity: false }): ChartResult {
  const conv = settings.core.time.jdConversion
  const ms = utcMsOfJdUt(t, conv)
  const offsetMinutes = offsetAt(input, settings, ms)
  const wall = wallTimeAt(t, offsetMinutes)
  const known: ChartInput = { ...input, dateTime: { ...wall, year: input.dateTime.year, month: input.dateTime.month, day: input.dateTime.day } }
  delete known.timeKnown
  let offsetSource: OffsetSource
  let lmtEra = false
  if (input.timeMode === 'zone') {
    lmtEra = isLmtEra(ianaZone(input.place.tz), ms, input.place)
    offsetSource = lmtEra ? (settings.core.time.lmtPolicy === 'birthplaceLongitude' ? 'birthplaceLmt' : 'iana-zoneLmt') : 'iana'
  } else {
    offsetSource = input.timeMode === 'fixedOffset' ? 'fixedOffset' : 'lmt'
  }
  const dt = sweDeltaTSeconds(t)
  const time: TimeResolution & { status: 'ok'; jdUt: number; jdTt: number } = {
    status: 'ok',
    jdUt: t,
    jdTt: t + dt / 86400,
    utcIso: isoOf(Math.floor(ms + 0.5)),
    offsetMinutes,
    offsetSource,
    deltaTSeconds: dt,
    candidates: [],
    gap: null,
    zone: input.timeMode === 'zone' ? input.place.tz : null,
    lmtEra,
    tzdataVersion: tzdataVersion(),
    jdConversion: conv,
    historicalAlternatives: [],
    warnings: [],
  }
  return computeChartAt(known, time, settings, opts)
}

// ---------------------------------------------------------------------------------------------------
// Random unknown-time cases (UT-13 T2–T4)
// ---------------------------------------------------------------------------------------------------

/** Zones with DST, half- and quarter-hour offsets, date-line moves and LMT eras, each at a city of the zone. */
export const ZONES: readonly [string, number, number][] = [
  ['Asia/Kolkata', 22.5726, 88.3639],
  ['America/New_York', 40.7143, -74.006],
  ['Europe/London', 51.5074, -0.1278],
  ['Australia/Lord_Howe', -31.5553, 159.0821],
  ['America/St_Johns', 47.5649, -52.7093],
  ['Pacific/Apia', -13.8333, -171.7667],
  ['Asia/Kathmandu', 27.7017, 85.3206],
  ['Pacific/Chatham', -43.9535, -176.5597],
  ['Europe/Oslo', 59.9139, 10.7522],
  ['America/Sao_Paulo', -23.5505, -46.6333],
  ['Asia/Tehran', 35.6892, 51.389],
  ['Africa/Casablanca', 33.5731, -7.5898],
  ['Pacific/Kiritimati', 1.8721, -157.4278],
  ['America/Anchorage', 61.2181, -149.9003],
  ['Asia/Tokyo', 35.6895, 139.6917],
  ['Australia/Adelaide', -34.9285, 138.6007],
  ['America/Chicago', 41.85, -87.65],
  ['Europe/Moscow', 55.7558, 37.6173],
  ['America/Los_Angeles', 34.0522, -118.2437],
  ['Asia/Colombo', 6.9271, 79.8612],
  ['Asia/Dhaka', 23.8103, 90.4125],
  ['Europe/Berlin', 52.52, 13.405],
  ['America/Havana', 23.1136, -82.3666],
  ['Asia/Manila', 14.5995, 120.9842],
  ['Europe/Dublin', 53.3498, -6.2603],
  ['America/Santiago', -33.4489, -70.6693],
]

export interface RandomCase {
  input: ChartInput
  /** True when the date was picked as a day of a clock change of its zone. */
  transitionDay: boolean
}

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
function daysIn(y: number, m: number): number {
  return m === 2 && (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : (MONTH_DAYS[m - 1] as number)
}

/** The local dates of the year on which the zone's offset changes (a daily scan of the offset at 00:00 UTC). */
function transitionDates(tz: string, lat: number, lon: number, year: number, settings: CalcSettings): string[] {
  const off = effectiveOffsetFn(ianaZone(tz), lon, settings.core.time.lmtPolicy, lat)
  const out: string[] = []
  let prev = off(Date.UTC(year, 0, 1))
  for (let d = 1; d <= 366; d++) {
    const u = Date.UTC(year, 0, 1 + d)
    const o = off(u)
    if (o !== prev) {
      // the change lies in (u − 1 d, u]; the local dates around it
      for (const x of [u - DAY_MS + prev * 60_000, u + o * 60_000]) {
        const w = new Date(x)
        if (w.getUTCFullYear() === year) out.push(w.toISOString().slice(0, 10))
      }
      prev = o
    }
  }
  return [...new Set(out)]
}

/**
 * `n` seeded cases: random dates 1801–2398 (about a third of them a clock-change day of the zone), random places near the zone's
 * city, mostly `zone` mode, some `fixedOffset` and `lmt`.
 */
export function randomCases(n: number, seed: number, settings: CalcSettings = mergeCalcSettings({})): RandomCase[] {
  const rnd = mulberry32(seed)
  const out: RandomCase[] = []
  for (let i = 0; i < n; i++) {
    const [tz, lat0, lon0] = ZONES[Math.floor(rnd() * ZONES.length)] as [string, number, number]
    const lat = Math.max(-66, Math.min(66, lat0 + (rnd() - 0.5) * 2))
    const lon = lon0 + (rnd() - 0.5) * 2
    let year = 1801 + Math.floor(rnd() * 598)
    let month = 1 + Math.floor(rnd() * 12)
    let day = 1 + Math.floor(rnd() * daysIn(year, month))
    let transitionDay = false
    const modeDraw = rnd()
    const timeMode: ChartInput['timeMode'] = modeDraw < 0.85 ? 'zone' : modeDraw < 0.95 ? 'fixedOffset' : 'lmt'
    if (timeMode === 'zone' && rnd() < 0.6) {
      // a year with clock changes: modern years have DST in most of these zones
      if (rnd() < 0.8) year = 1900 + Math.floor(rnd() * 126)
      const dates = transitionDates(tz, lat, lon, year, settings)
      if (dates.length > 0) {
        const pick = dates[Math.floor(rnd() * dates.length)] as string
        ;[year, month, day] = pick.split('-').map(Number) as [number, number, number]
        transitionDay = true
      } else {
        day = Math.min(day, daysIn(year, month)) // 29 February drawn for a leap year, kept in another year
      }
    }
    const input: ChartInput = {
      name: `case ${i}`,
      dateTime: { year, month, day, hour: 12, minute: 0, second: 0 },
      place: { name: `case ${i}`, lat, lon, elevation: Math.floor(rnd() * 2000), tz },
      timeMode,
      timeKnown: false,
    }
    if (timeMode === 'fixedOffset') input.fixedOffsetMinutes = 15 * Math.round((rnd() - 0.5) * 2 * 14 * 4)
    out.push({ input, transitionDay })
  }
  return out
}
