/**
 * What the status bar states away from a chart (Home, Settings), DOM-free so test/ui/statusFacts.test.ts reads it.
 *
 * QA cohesion: on Home and Settings the bar read `Ayanāṃśa Lahiri` with no value and dropped the daśā year, so its items
 * changed from screen to screen and the bare name read as cut short. Away from a chart the bar now states the profile's
 * own values: the ayanāṃśa for today (the engine's, as the reference Home shows it: `Ayanāṃśa Lahiri 23°41′04″ true`)
 * and the profile's daśā year, which no chart decides (the shared `dashaYearDays`, the one the engine divides by).
 * Nothing here computes an astronomical value (D24): the instant and the place of the engine request, and lookups.
 */
import { DateTime } from 'luxon'
import type { CalcSettings, ChartInput, DashaYearLength, DisplaySettings, HomePlace } from '@shared/types'
import { formatClock, formatDate, toNumerals } from '@shared/format'
import { dashaYearDays, dashaYearModel, effectiveYearLength } from '@shared/settings/dasha'
import { civilDate, formatOffset, msToJd, zoneAbbr, type ZoneSpec } from '../model/time'

/** Where "today" is read: the Today panel's place (workspaceModel `recentChartPlace`), or null for this computer's zone. */
export type TodayPlace = Pick<HomePlace, 'name' | 'tz'>

export interface TodayAyanamsaRequest {
  /** Today's civil date at the place (`2026-12-09`); with the zone and the settings, the request's cache key. */
  date: string
  /** The IANA zone the date and noon are read in. */
  tz: string
  /** The place's name, or null when "today" is this computer's (no home place and no chart shown yet). */
  place: string | null
  /** Noon of `date` at the place: the instant asked for, and its UTC offset there. */
  noonJd: number
  offsetMinutes: number
  input: ChartInput
}

const iana = (tz: string): ZoneSpec => ({ kind: 'iana', zone: tz, label: tz })

/**
 * The engine request for today's ayanāṃśa: noon of today's civil date at the place whose day Home's Today panel shows
 * (the home place, else the birthplace of the chart shown last), on that place's clock (its IANA zone), read from the
 * app's clock (`useNow`) as the panel reads it, so the tooltip never names another date than the panel (INT-R q1: it
 * read this computer's clock, `2026-12-08` in PST beside the panel's Wednesday 9 December in Ujjain, and its `at noon`
 * named no clock). With no such place, this computer's zone (the tooltip says so). The ayanāṃśa depends on the instant
 * alone (precession, and nutation for the true one), so the request asks for that instant as a UTC time at a fixed
 * neutral place (the Transit view's `fixedOffset` 0 input); noon keeps it inside the date the tooltip names. Wall time
 * to UTC is a zone lookup (luxon over the runtime's zone rules), not an astronomical value (D24).
 */
export function todayAyanamsaRequest(/** the app's clock, a Julian Day (UT), as `useNow` gives it */ nowJd: number, at: TodayPlace | null): TodayAyanamsaRequest {
  const system = Intl.DateTimeFormat().resolvedOptions().timeZone
  // A place whose zone the runtime does not know reads as this computer's zone, and says so (`place` null).
  const known = at !== null && DateTime.now().setZone(at.tz).isValid
  const tz = known ? at.tz : system
  const date = civilDate(nowJd, iana(tz))
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  const noon = DateTime.fromObject({ year, month, day, hour: 12 }, { zone: tz })
  const utc = noon.toUTC()
  return {
    date,
    tz,
    place: known ? at.name : null,
    noonJd: msToJd(noon.toMillis()),
    offsetMinutes: noon.offset,
    input: {
      name: 'Today',
      dateTime: { year: utc.year, month: utc.month, day: utc.day, hour: utc.hour, minute: utc.minute, second: 0 },
      place: { name: 'UTC', lat: 0, lon: 0, elevation: 0, tz: 'UTC' },
      timeMode: 'fixedOffset',
      fixedOffsetMinutes: 0,
      offsetChoice: null,
    },
  }
}

/**
 * The tooltip of today's ayanāṃśa: the date and the clock it was computed for, the zone's short name where ICU has one
 * for the offset in force (the chart header's rule, `zoneAbbr`) and the UTC offset, and the place, so `noon` names its
 * clock: `Ayanāṃśa today, 2026-12-09 12:00 IST (UTC+05:30) at Ujjain, true (with nutation)`; with no place, `… 12:00 PST
 * (UTC−08:00) in this computer’s time zone, …`. The date and clock follow the display's formats and numerals.
 */
export function todayAyanamsaTitle(req: TodayAyanamsaRequest, kind: 'true' | 'mean', fmt: DisplaySettings['format']): string {
  const [year, month, day] = req.date.split('-').map(Number) as [number, number, number]
  const date = formatDate({ year, month, day }, fmt.date, fmt.numerals)
  const clock = formatClock({ hour: 12, minute: 0, second: 0 }, { clock: fmt.clock, numerals: fmt.numerals })
  const offset = toNumerals(formatOffset(req.offsetMinutes), fmt.numerals)
  const abbr = zoneAbbr(req.noonJd, iana(req.tz), null, req.offsetMinutes)
  const where = req.place !== null ? `at ${req.place}` : 'in this computer’s time zone'
  return `Ayanāṃśa today, ${date} ${clock} ${abbr ? `${abbr} (${offset})` : offset} ${where}, ${kind === 'true' ? 'true (with nutation)' : 'mean'}`
}

/**
 * The daśā year as the status bar states it: the year length's name, with its days where a year is a fixed number of
 * days (`365.256363 d sidereal`). Under the civil-calendar and true-solar-return models a daśā year is no fixed count
 * of days (DashaTree `yearDays` only converts fractions of a month there, dashas §1.2), so the bar names the model
 * alone (`calendar years (birth anniversaries)`), never `365.2425 d` as if it were the year.
 */
export function dashaYearFact(yearLength: DashaYearLength, yearDays: number): { days: number | null; name: DashaYearLength } {
  return { days: dashaYearModel(yearLength) === 'linear' ? yearDays : null, name: yearLength }
}

/** The profile's Viṃśottarī daśā year, which no chart decides (Home, Settings). */
export function profileDashaYear(calc: CalcSettings): { days: number | null; name: DashaYearLength } {
  return dashaYearFact(effectiveYearLength(calc, 'vimshottari'), dashaYearDays(calc, 'vimshottari'))
}
