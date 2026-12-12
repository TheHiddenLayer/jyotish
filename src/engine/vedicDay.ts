/**
 * The Vedic (sunrise-to-sunrise) day containing an instant and the polar predicate (astro-core §6.4), in the published
 * contract shape `VedicDay` of @shared/types (types/positions.ts): sunrise, sunset, next sunrise, the vara and its lord,
 * `dayNight`, and which sunrise-anchored quantities are defined (`flags`, `missing`). W1 owner E5.
 *
 * This is the only polar predicate: pañcāṅga (E6), shadbala (E7b), the special lagnas (E8) and the iṣṭakāla (E4c)
 * consume `vedicDayAt`; none of them re-derives these flags. The window searches and the events of a day are
 * `vedicDayEventsAt` in ephemeris.ts (astro-core §6.4.2).
 */
import type { CalcSettings, CivilDate, CivilDaySunrise, GeoPosition, JdUt, SevenPlanetId, VaraCivilShift, VedicDay, VedicDayEvent } from '@shared/types'
import { VARA_LORDS } from '@shared/constants'
import { canonicalSunrise, civilDateWindow, sunriseBefore, varaOfDay, vedicDayEventsAt } from './ephemeris'
import { gregorianToJd, mod } from './math'

/** The lord of weekday `index` (Sunday = 0). */
function varaLord(index: number): SevenPlanetId {
  const lord = VARA_LORDS[index]
  if (lord === undefined) throw new RangeError(`vedicDay: weekday index ${index} out of range`)
  return lord
}

/** astro-core §6.4.3: t lies in no Vedic day. Only the sunrise is reported missing: the later events are undefined. */
function noDay(): VedicDay {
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

/**
 * astro-core §6.4.3 `vedicDayAt` together with the day index n (the window of its sunrise; null when t lies in no
 * Vedic day). The cross-check section `sky-ext` reports n.
 */
export function vedicDayWithIndex(jdUt: JdUt, geo: GeoPosition, settings: CalcSettings): { index: number | null; day: VedicDay } {
  const d = vedicDayEventsAt(jdUt, geo, settings)
  if (d === null) return { index: null, day: noDay() }
  const { sunrise, sunset, nextSunrise } = d
  const index = varaOfDay(d.index, geo)
  // sunrise < sunset < end and sunrise ≤ t < end hold by construction (astro-core §6.4.2).
  const dayParts = sunset !== null
  const night = sunset !== null && nextSunrise !== null
  let dayNight: VedicDay['dayNight'] = null
  if (sunset !== null) dayNight = jdUt < sunset ? 'day' : night ? 'night' : null
  const missing: VedicDayEvent[] = []
  if (sunset === null) missing.push('sunset')
  if (nextSunrise === null) missing.push('nextSunrise')
  return {
    index: d.index,
    day: {
      sunrise,
      sunset,
      nextSunrise,
      vara: { index, lord: varaLord(index) },
      dayNight,
      flags: { dayParts, ishta: true, night },
      missing,
    },
  }
}

/**
 * astro-core §6.4.3: the Vedic day containing `jdUt` (sunrise per `core.sunrise.*`), with its flags:
 * - `vara` (and its lord) exactly when the sunrise exists: the weekday needs no sunset;
 * - `ishta` exactly when the sunrise exists (then sunrise ≤ t < end);
 * - `dayParts` when the sunset exists (before the day's end);
 * - `night` when the sunset and the next sunrise exist;
 * - `dayNight` 'day' / 'night' / null from those flags;
 * - `missing` the null members of [sunset, nextSunrise]; `['sunrise']` when there is no day.
 */
export function vedicDayAt(jdUt: JdUt, geo: GeoPosition, settings: CalcSettings): VedicDay {
  return vedicDayWithIndex(jdUt, geo, settings).day
}

/**
 * astro-core §6.4.3, G6 in the clock frame: s with vara ≡ weekday(civil) + s (mod 7), where `civil` is the clock (civil)
 * date of the instant whose Vedic day `day` is; null when there is no Vedic day. +1: the Vedic day began at a sunrise
 * before the clock midnight that starts the date it is named for; −1: the Vedic day of an earlier date still runs
 * ("before sunrise"); 0: the vara is the civil weekday (see `VaraCivilShift`).
 *
 * Exact from the weekdays: the true day count is (n + k) − Z, with Z the clock date number, and it lies in −2..+1
 * (astro-core §6.4.3), so its residue mod 7 decides it. Any other residue means `civil` is not the clock date of the
 * instant: a caller error (RangeError).
 */
export function varaCivilShift(day: Pick<VedicDay, 'vara'>, civil: CivilDate): VaraCivilShift | null {
  if (day.vara === null) return null
  const civilWeekday = mod(Math.floor(gregorianToJd(civil.year, civil.month, civil.day) + 0.5) + 1, 7) // 0 = Sunday
  switch (mod(day.vara.index - civilWeekday, 7)) {
    case 0:
      return 0
    case 1:
      return 1
    case 6:
      return -1
    case 5:
      return -2
    default:
      throw new RangeError(
        `varaCivilShift: vara ${day.vara.index} is ${mod(day.vara.index - civilWeekday, 7)} days from the weekday ${civilWeekday} of ` +
          `${civil.year}-${civil.month}-${civil.day}; that is not the clock date of the instant (astro-core §6.4.3)`,
      )
  }
}

/**
 * astro-core §6.4.1 "two frames": the day view of clock date `civil` (its `sunriseOnCivilDate`) placed on that date's
 * clock. `clock` is the date on the caller's clock: the UT instants of the midnight that starts it and of the one that
 * ends it (from the chart's zone or fixed offset; local mean midnights for an LMT chart). See `CivilDaySunrise`.
 *
 * The windows n and n + 1 of the date are searched (R(n) once). With a clock less than 11 h 43 min ahead of local mean
 * time no other window has a sunrise on the date: R(n − 1) < jd0 − 0.488 d (a sunrise is before 12:17 local mean time).
 * A `clock` that does not start within 13 h of the date's local mean midnight jd0 belongs to another date (RangeError).
 */
export function civilDaySunrise(civil: CivilDate, clock: { start: JdUt; end: JdUt }, geo: GeoPosition, settings: CalcSettings): CivilDaySunrise {
  const { n, jd0 } = civilDateWindow(civil.year, civil.month, civil.day, geo)
  const len = clock.end - clock.start
  if (!(len > 0.9 && len < 1.1) || !(Math.abs(clock.start - jd0) <= 13 / 24)) {
    throw new RangeError(
      `civilDaySunrise: clock [${clock.start}, ${clock.end}) is not the clock day of ${civil.year}-${civil.month}-${civil.day} ` +
        `(local mean midnight ${jd0}; astro-core §6.4.1)`,
    )
  }
  const r = canonicalSunrise(n, geo, settings)
  if (r !== null && r >= jd0) {
    return { sunrise: r, sunriseClockDate: r < clock.start ? 'previous' : r >= clock.end ? 'next' : 'same', clockSunrise: null }
  }
  if (r !== null && r >= clock.start) return { sunrise: null, sunriseClockDate: null, clockSunrise: { at: r, kind: 'beforeLocalMeanMidnight' } }
  const r1 = canonicalSunrise(n + 1, geo, settings)
  if (r1 !== null && r1 >= clock.start && r1 < clock.end) {
    return { sunrise: null, sunriseClockDate: null, clockSunrise: { at: r1, kind: 'startsNextDay' } }
  }
  return { sunrise: null, sunriseClockDate: null, clockSunrise: null }
}

/** The sunrise that starts the Vedic day containing jdUt, R(vedicDayIndex(t)), or null (polar). */
export function vedicDaySunrise(jdUt: JdUt, geo: GeoPosition, settings: CalcSettings): JdUt | null {
  return sunriseBefore(jdUt, geo, settings)
}
