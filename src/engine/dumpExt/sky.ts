/**
 * Cross-check extension "sky-ext" (docs/ARCHITECTURE.md "Extension registry"; spec astro-core §6.6). W1 owner E5.
 * The oracle side is `oracle/py/sunwin.py` `sky_ext`, written from the same spec text.
 *
 * Per case, with the case's calc settings and ΔT (the runner fixes both): the ayanāṃśa (USER kind applied), the Moon's
 * phase (§2.8), and for two places with the case's longitude, P0 at the case latitude and altitude and P1 at the
 * derived high latitude φ1 = s·(64 + (|φ0| mod 8)) and 1000 m: the civil-date sunrise (§6.4.1), the Vedic day at three
 * instants (§6.4.2–§6.4.3) and the Moon's next rise/set and events within ±1 d (§6.5). P1's elevation is read only
 * under `core.sunrise.useElevation` (the dip branch of Review log change 11 in the variant sweep). `ephemerisRange` is
 * not in the section (§1.3.1: the oracle's SE build differs at 2400).
 */
import type { GeoPosition, MoonEventKind } from '@shared/types'
import { moonEventsBetween, nextMoonEvent, sunriseOnCivilDate, sweJulday } from '../ephemeris'
import { dateLineShift, elevationOf, jdToGregorian } from '../math'
import { vedicDayWithIndex } from '../vedicDay'
import type { DumpExtContext } from './context'

/** One Vedic day of the section (astro-core §6.6 `day(t)`). */
export interface DumpSkyDay {
  t_jd: number
  index: number | null
  sunrise_jd: number | null
  sunset_jd: number | null
  next_sunrise_jd: number | null
  vara: number | null
  flags: { day_parts: boolean; ishta: boolean; night: boolean }
  missing: string[]
  day_night: 'day' | 'night' | null
}

/** One place of the section (astro-core §6.6 `place`). */
export interface DumpSkyPlace {
  lat: number
  civil: { date: string; sunrise_jd: number | null }
  days: DumpSkyDay[]
  moon: { next_rise_jd: number | null; next_set_jd: number | null; events: { kind: MoonEventKind; at_jd: number }[] }
}

/** Output shape of "sky-ext" (astro-core §6.6; key order as in the spec and the oracle). */
export interface DumpSkyExt {
  ayanamsa: { true: number; mean: number }
  moon_phase: {
    illuminated_fraction: number
    waxing: boolean
    elongation_deg: number
    phase_angle_deg: number
    frame: 'geocentric' | 'topocentric'
  }
  places: [DumpSkyPlace, DumpSkyPlace]
}

/** The derived high-latitude place: φ1 = s·(64 + (|φ0| mod 8)), s = +1 if φ0 ≥ 0 else −1 (|φ1| ∈ [64, 72)). */
export function skyHighLatitude(lat0: number): number {
  return (lat0 >= 0 ? 1 : -1) * (64 + (Math.abs(lat0) % 8))
}

/** astro-core §6.6: the elevation of P1, metres (gen_cases cases have altitude 0, so P0 never takes the dip branch). */
export const SKY_P1_ELEVATION_M = 1000

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0')
}

export function skyExtDump(ctx: DumpExtContext): DumpSkyExt {
  const r = ctx.chart
  const s = r.settings
  const jd = r.time.jdUt
  const raw = ctx.case?.['tz_offset_hours']
  const tzHours = typeof raw === 'number' && Number.isFinite(raw) ? raw : (r.time.offsetMinutes ?? 0) / 60
  const { lat, lon } = r.input.place
  const elevation = elevationOf(r.input.place)
  const k = dateLineShift(tzHours * 60, lon)
  // civil.date: N = floor(jd_ut + tz_offset_hours/24 + 0.5); the Gregorian date whose julday(…, 0h) is N − 0.5.
  const N = Math.floor(jd + tzHours / 24 + 0.5)
  const g = jdToGregorian(N - 0.5)
  if (sweJulday(g.year, g.month, g.day, 0) !== N - 0.5) throw new Error(`sky-ext: civil date of JD ${N - 0.5} does not round-trip`)
  const date = `${pad(g.year, 4)}-${pad(g.month, 2)}-${pad(g.day, 2)}`

  const place = (phi: number, elevationM: number): DumpSkyPlace => {
    const geo: GeoPosition = { lat: phi, lon, elevation: elevationM, dateLineShift: k }
    const days = [jd, jd + 0.4, jd - 0.65].map((t): DumpSkyDay => {
      const { index, day } = vedicDayWithIndex(t, geo, s)
      return {
        t_jd: t,
        index,
        sunrise_jd: day.sunrise,
        sunset_jd: day.sunset,
        next_sunrise_jd: day.nextSunrise,
        vara: day.vara === null ? null : day.vara.index,
        flags: { day_parts: day.flags.dayParts, ishta: day.flags.ishta, night: day.flags.night },
        missing: [...day.missing],
        day_night: day.dayNight,
      }
    })
    return {
      lat: phi,
      civil: { date, sunrise_jd: sunriseOnCivilDate(g.year, g.month, g.day, geo, s) },
      days,
      moon: {
        next_rise_jd: nextMoonEvent(jd, geo, s, 'rise'),
        next_set_jd: nextMoonEvent(jd, geo, s, 'set'),
        events: moonEventsBetween(jd - 1, jd + 1, geo, s).map((e) => ({ kind: e.kind, at_jd: e.jdUt })),
      },
    }
  }

  const phase = r.bodies.Mo.phase
  if (phase === undefined) throw new Error('sky-ext: the chart has no Moon phase')
  return {
    ayanamsa: { true: r.ayanamsa.trueDeg, mean: r.ayanamsa.meanDeg },
    moon_phase: {
      illuminated_fraction: phase.illuminatedFraction,
      waxing: phase.waxing,
      elongation_deg: phase.elongationDeg,
      phase_angle_deg: phase.phaseAngleDeg,
      frame: phase.frame,
    },
    places: [place(lat, elevation), place(skyHighLatitude(lat), SKY_P1_ELEVATION_M)],
  }
}
