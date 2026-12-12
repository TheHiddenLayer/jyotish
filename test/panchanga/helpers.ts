/**
 * Shared helpers for the panchanga tests (spec docs/spec/panchanga.md §17). Not a test file itself.
 */
import { resolve } from 'node:path'
import type { CalcSettings, GeoPosition, Place } from '@shared/types'
import { gregorianToJd } from '@engine/math'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'

export const EPHE = resolve('resources/ephe')

/** App default: sunrise.definition = hinduGeometric (spec panchanga §2.3, "H"). */
export const H: CalcSettings = DEFAULT_CALC_SETTINGS
/** upperLimbRefracted (PAC / Drik convention, spec panchanga §17.4 "U"). */
export const U: CalcSettings = mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } } })

/** spec panchanga §17: New Delhi = 28.63576 N, 77.22445 E (GeoNames 1261481), alt 0. */
export const DELHI: Place = { name: 'New Delhi', lat: 28.63576, lon: 77.22445, elevation: 0, tz: 'Asia/Kolkata' }
/** spec panchanga §17.4: Chennai 13.08778N 80.27833E. */
export const CHENNAI: Place = { name: 'Chennai', lat: 13.08778, lon: 80.27833, elevation: 0, tz: 'Asia/Kolkata' }
/** spec panchanga §17.4: Trondheim 63.43049N 10.39506E (CEST in summer). */
export const TRONDHEIM: Place = { name: 'Trondheim', lat: 63.43049, lon: 10.39506, elevation: 0, tz: 'Europe/Oslo' }
/** spec panchanga §17.4: Tromsø 69.6489N 18.95508E. */
export const TROMSO: Place = { name: 'Tromsø', lat: 69.6489, lon: 18.95508, elevation: 0, tz: 'Europe/Oslo' }

export const geoOf = (p: Place): GeoPosition => ({ lat: p.lat, lon: p.lon, elevation: p.elevation ?? 0 })

export const IST = 5.5
export const CEST = 2

/** Local civil "YYYY-MM-DD hh:mm[:ss]" at a fixed UTC offset (hours) → JD (UT scale, as the spec's vectors). */
export function jdAt(s: string, offsetHours: number): number {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?$/.exec(s)
  if (!m) throw new Error(`bad datetime ${s}`)
  const h = Number(m[4]) + Number(m[5]) / 60 + Number(m[6] ?? 0) / 3600
  return gregorianToJd(Number(m[1]), Number(m[2]), Number(m[3]), h) - offsetHours / 24
}

/** Seconds between two JDs (a − b). */
export const dsec = (a: number, b: number): number => (a - b) * 86400

/** Local wall time of a JD at a fixed offset, floored to the minute: "hh:mm" (spec panchanga §9.1 display floor). */
export function hhmmFloor(jd: number, offsetHours: number): string {
  const x = jd + 0.5 + offsetHours / 24
  const secOfDay = (x - Math.floor(x)) * 86400
  const totalMin = Math.floor(secOfDay / 60 + 1e-9)
  const h = Math.floor(totalMin / 60) % 24
  const mi = totalMin % 60
  return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`
}

/** Local calendar date "YYYY-MM-DD" of a JD at a fixed offset. */
export function localDate(jd: number, offsetHours: number): string {
  const ms = (jd - 2440587.5) * 86_400_000 + offsetHours * 3_600_000
  const d = new Date(Math.floor(ms))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}
