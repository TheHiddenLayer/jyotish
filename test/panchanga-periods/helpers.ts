/**
 * Shared helpers of the E6b tests (spec docs/spec/panchanga.md §15–§16; vectors test/fixtures/external/E6b.json,
 * cited in the spec as E6B-X). Not a test file itself.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { CalcSettings, GeoPosition, Place } from '@shared/types'
import { dateLineShift, gregorianToJd } from '@engine/math'
import { mergeCalcSettings } from '@engine/settings'
import { dayPanchanga, parseCivilDate } from '@engine/panchanga'
import { civilNoonOffset } from '@engine/time'
import { applyDayDivisions, clockDay, dayDivisionsOnDate, type DayDivisions, type DayPanchangaFull, type NatalMoon } from '@engine/panchangaPeriods'

export const EPHE = resolve('resources/ephe')

export interface ExternalVector {
  id: string
  kind: string
  rule?: string
  input: Record<string, unknown>
  expected: Record<string, unknown>
  published?: Record<string, unknown>
  tolerance?: unknown
  knownDifference?: string
  note?: string
}

export interface ExternalFile {
  package: string
  vectors: ExternalVector[]
}

export const E6B: ExternalFile = JSON.parse(readFileSync(resolve('test/fixtures/external/E6b.json'), 'utf8')) as ExternalFile

export function vector(id: string): ExternalVector {
  const v = E6B.vectors.find((x) => x.id === id)
  if (!v) throw new Error(`E6B-X vector ${id} not found`)
  return v
}

/** A vector's `input.place` as an engine Place. */
export function placeOf(v: ExternalVector): Place {
  const p = v.input.place as { name: string; lat: number; lon: number; elevation: number; tz: string }
  return { name: p.name, lat: p.lat, lon: p.lon, elevation: p.elevation, tz: p.tz }
}

/** The defaults patched by a vector's `input.settings` (dotted keys, E6B-X convention). */
export function settingsOf(v: ExternalVector): CalcSettings {
  const patches = (v.input.settings as Record<string, unknown>[] | undefined) ?? []
  const patch: Record<string, unknown> = {}
  for (const p of patches) {
    for (const [dotted, value] of Object.entries(p)) {
      const keys = dotted.split('.')
      let o = patch
      for (const k of keys.slice(0, -1)) {
        o[k] = (o[k] as Record<string, unknown> | undefined) ?? {}
        o = o[k] as Record<string, unknown>
      }
      const last = keys[keys.length - 1]
      if (last === undefined) throw new Error(`bad settings key ${dotted}`)
      o[last] = value
    }
  }
  return mergeCalcSettings(patch)
}

/** ISO local time with offset ("2025-01-14T07:15+05:30" or with seconds) → JD UT. */
export function jdOfIso(iso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?([+-])(\d{2}):(\d{2})$/.exec(iso)
  if (!m) throw new Error(`bad ISO time ${iso}`)
  const sign = m[7] === '-' ? -1 : 1
  const offH = sign * (Number(m[8]) + Number(m[9]) / 60)
  const h = Number(m[4]) + Number(m[5]) / 60 + Number(m[6] ?? 0) / 3600
  return gregorianToJd(Number(m[1]), Number(m[2]), Number(m[3]), h) - offH / 24
}

/** Minutes a − b. */
export const dmin = (a: number, b: number): number => (a - b) * 1440

/** The place's geo for a civil date: date-line shift from the zone offset at local noon (as dayPanchanga). */
export function geoOn(date: string, place: Place, settings: CalcSettings): GeoPosition {
  const off = civilNoonOffset(place, parseCivilDate(date), settings)
  return { lat: place.lat, lon: place.lon, elevation: place.elevation ?? 0, dateLineShift: dateLineShift(off.minutes, place.lon) }
}

const ddCache = new Map<string, DayDivisions>()
/** §15–§16 divisions of a civil date on the place's zone clock (§15.0.5; memoised per date, place, settings and natal). */
export function divisions(date: string, place: Place, settings: CalcSettings, natal?: NatalMoon | null): DayDivisions {
  const key = `${date}|${place.lat}|${place.lon}|${JSON.stringify(settings.core.sunrise)}|${settings.core.ayanamsa.mode}|${JSON.stringify(settings.panchanga)}|${JSON.stringify(natal)}`
  let d = ddCache.get(key)
  if (!d) {
    d = dayDivisionsOnDate(date, geoOn(date, place, settings), settings, natal, clockDay(date, place, settings))
    ddCache.set(key, d)
  }
  return d
}

/** The full §16.1 record of a civil date: E6a's dayPanchanga with the §15 fields applied (memoised divisions). */
export function fullDay(date: string, place: Place, settings: CalcSettings): DayPanchangaFull {
  return applyDayDivisions(dayPanchanga(date, place, settings), divisions(date, place, settings), settings)
}

/** The E6B-X places (GeoNames coordinates as the vectors give them). */
export const DELHI: Place = placeOf(vector('DAY-DEL-2025-01-14'))
export const CHENNAI: Place = placeOf(vector('DAY-CHE-2025-01-14'))
export const TRONDHEIM: Place = placeOf(vector('DAY-TRD-2025-06-21'))
export const TROMSO: Place = placeOf(vector('POL-TRO-2025-11-26'))

/** Default settings (hinduGeometric sunrise) and Drik's upperLimbRefracted. */
export const H: CalcSettings = mergeCalcSettings({})
export const U: CalcSettings = mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } } })

/** Next calendar date "YYYY-MM-DD". */
export function nextDate(date: string, n = 1): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** `count` consecutive dates from `start`. */
export function dateRun(start: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => nextDate(start, i))
}
