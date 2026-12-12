/** Test helpers for jaimini-misc vectors (not a test file). */
import type { PlanetId, SevenPlanetId, VedicDay } from '@shared/types'
import { signedDiff } from '@engine/math'

export const SIGNS = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'] as const
export type SignAbbr = (typeof SIGNS)[number]

/** 'Ar' → 0 … 'Pi' → 11 */
export function sg(a: string): number {
  const i = SIGNS.indexOf(a as SignAbbr)
  if (i < 0) throw new Error(`bad sign ${a}`)
  return i
}

/** "Ge 04°35′45″" / "Ar 22°56′" / "Vi 17°48′30″" → absolute sidereal degrees. */
export function lonOf(s: string): number {
  const m = /^([A-Z][a-z]) (\d+)°(?:(\d+)′)?(?:([\d.]+)″)?$/.exec(s.trim())
  if (!m) throw new Error(`bad longitude ${s}`)
  return sg(m[1] ?? '') * 30 + Number(m[2]) + Number(m[3] ?? 0) / 60 + Number(m[4] ?? 0) / 3600
}

/** Compact "9Sg36" (deg, sign, minutes) → absolute degrees. */
export function cpt(s: string): number {
  const m = /^(\d+)([A-Z][a-z])(\d+)$/.exec(s)
  if (!m) throw new Error(`bad compact longitude ${s}`)
  return sg(m[2] ?? '') * 30 + Number(m[1]) + Number(m[3]) / 60
}

/** Angle-aware |a − b| in arcseconds. */
export function arcsec(a: number, b: number): number {
  return Math.abs(signedDiff(a, b)) * 3600
}

/** Longitudes with every graha in the middle (15°) of the given sign. */
export function signChart(signs: Record<PlanetId, string>): Record<PlanetId, number> {
  const out = {} as Record<PlanetId, number>
  for (const [p, s] of Object.entries(signs) as [PlanetId, string][]) out[p] = sg(s) * 30 + 15
  return out
}

/** Weekday lords Sun..Sat (astro-core §6.2), for building `VedicDay` fixtures. */
const VARA_LORD: readonly SevenPlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']

/**
 * A `VedicDay` fixture for an instant t, built the way astro-core §6.4.3 defines the record (test input only; the
 * engine reads it from `vedicDayAt`). `sunrise: null` = no Vedic day (missing ['sunrise']).
 */
export function vday(
  ev: { sunrise: number | null; sunset: number | null; nextSunrise: number | null; weekday: number },
  t: number,
): VedicDay {
  if (ev.sunrise === null) {
    return {
      sunrise: null,
      sunset: null,
      nextSunrise: null,
      vara: null,
      dayNight: null,
      flags: { dayParts: false, ishta: false, night: false },
      missing: ['sunrise'],
    }
  }
  const dayParts = ev.sunset !== null
  const night = ev.sunset !== null && ev.nextSunrise !== null
  const lord = VARA_LORD[ev.weekday]
  if (lord === undefined) throw new Error(`bad weekday ${ev.weekday}`)
  const missing: VedicDay['missing'] = []
  if (ev.sunset === null) missing.push('sunset')
  if (ev.nextSunrise === null) missing.push('nextSunrise')
  return {
    sunrise: ev.sunrise,
    sunset: ev.sunset,
    nextSunrise: ev.nextSunrise,
    vara: { index: ev.weekday, lord },
    dayNight: dayParts && ev.sunset !== null && t < ev.sunset ? 'day' : night && ev.sunset !== null && t >= ev.sunset ? 'night' : null,
    flags: { dayParts, ishta: true, night },
    missing,
  }
}
