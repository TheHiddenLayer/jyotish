/**
 * Time-input constants (astro-core §1.3, §4.1.1, §4.5). DOM-safe; part of the `@shared/constants` barrel. Unit file
 * constants/time (W1 owner E4c).
 */
import type { HistoricalOffsetAlternative, IshtakalaGhatiUnit, LocalDateTime, SunriseDefinition } from '../types'

/**
 * Accepted civil-date range for the bundled ephemeris files (astro-core §1.3, §1.3.1): 1800-02-01 .. 2399-11-30
 * inclusive. Static copies for code that runs without the engine (the renderer validates before IPC). The engine's
 * range checks (`assertJdUtInRange`, the civil-date check in src/engine/time/civil.ts) read `ephemerisRange()` (E5),
 * which equals these for the bundled files (test/core/ephemeris.test.ts).
 */
export const CIVIL_DATE_MIN = { year: 1800, month: 2, day: 1 } as const
export const CIVIL_DATE_MAX = { year: 2399, month: 11, day: 30 } as const
/** The usable JD UT range of the bundled files (`ephemerisRange().jdUtMin` / `jdUtMax`, astro-core §1.3.1), static copies. */
export const JD_UT_MIN = 2378496.548
export const JD_UT_MAX = 2597641.493

/** Indian-subcontinent zones that trigger the historical-time warning before 1956-01-01 (astro-core §4.5). */
export const INDIA_HISTORICAL_ZONES: readonly string[] = [
  'Asia/Kolkata',
  'Asia/Calcutta',
  'Asia/Karachi',
  'Asia/Dhaka',
  'Asia/Dacca',
  'Asia/Colombo',
]

/** A civil date [year, month, day]; as a bound, 00:00 of that date. */
type Ymd = readonly [year: number, month: number, day: number]

/**
 * astro-core §4.5 "Which clocks are offered" (Port-C rulings C87 and C123): a clock offered as a one-click fixed offset
 * for a reading before 1956-01-01 in one of `INDIA_HISTORICAL_ZONES`. Every bound it has must hold; a clock without
 * bounds is offered on every such date.
 */
interface IndiaHistoricalClock {
  label: Exclude<HistoricalOffsetAlternative['label'], 'LMT'>
  /** Minutes east of UTC. */
  offsetMinutes: number
  /** The reading's first and last year, both included (the sources give these ends to the year only). */
  years?: readonly [first: number, last: number]
  /** The city's reference point: the clock is offered where the place lies within `INDIA_CITY_CLOCK_KM` of it. */
  near?: { readonly lat: number; readonly lon: number }
  /** Half-open spans [from, to) of the reading as entered, compared as clock readings (gaps and overlaps included). */
  spans?: readonly (readonly [from: Ymd, to: Ymd])[]
}

/**
 * astro-core §4.5 the clocks of the table, in its order (LMT, the place's own, follows them: `indiaClocksOffered`).
 * Calcutta and Bombay: WP-TII's years, the gazetteer's GeoNames rows 1275004 "Kolkata" and 1275339 "Mumbai" as the
 * points. Madras: IANA's MMT line, 1870-01-01 to 1906-01-01, at any place (C123: the railway and telegraph clock across
 * India, so no point). War time: IANA's Zone Asia/Kolkata spans, the first resting on Shanks alone.
 */
const INDIA_HISTORICAL_OFFSETS: readonly IndiaHistoricalClock[] = [
  { label: 'Calcutta', offsetMinutes: 5 * 60 + 53 + 20 / 60, years: [1884, 1948], near: { lat: 22.56263, lon: 88.36304 } },
  { label: 'Bombay', offsetMinutes: 4 * 60 + 51, years: [1884, 1955], near: { lat: 19.07283, lon: 72.88261 } },
  {
    label: 'Madras',
    offsetMinutes: 5 * 60 + 21 + 10 / 60,
    spans: [
      [
        [1870, 1, 1],
        [1906, 1, 1],
      ],
    ],
  },
  { label: 'IST', offsetMinutes: 5 * 60 + 30 },
  {
    label: 'WarTime',
    offsetMinutes: 6 * 60 + 30,
    spans: [
      [
        [1941, 10, 1],
        [1942, 5, 15],
      ],
      [
        [1942, 9, 1],
        [1945, 10, 15],
      ],
    ],
  },
]

/** astro-core §4.5 "The place test": a city's clock is offered within this distance of its point, km ([IMPL], C87). */
const INDIA_CITY_CLOCK_KM = 50
/** astro-core §4.5 "The place test": the mean Earth radius R, km (the gazetteer's, src/main/places.ts). */
const EARTH_RADIUS_KM = 6371.0088

/** A clock reading as one number that orders as the reading does (fields within their ranges). */
function readingKey(year: number, month: number, day: number, hour = 0, minute = 0, second = 0): number {
  return ((((year * 100 + month) * 100 + day) * 100 + hour) * 100 + minute) * 100 + second
}

/** astro-core §4.5 "The place test": d = 2R · asin(min(1, √(sin²(Δφ/2) + cos φ₁ cos φ₂ sin²(Δλ/2)))), km. */
function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/**
 * astro-core §4.5 (Port-C rulings C87 and C123): the clocks offered for a reading as entered (the birthplace's clock
 * reading) at a place, in the order of the table, LMT (the place's longitude × 4 min) last. The caller has checked the
 * zone, the date (before 1956-01-01) and `time.indiaHistoricalWarning`.
 */
export function indiaClocksOffered(reading: LocalDateTime, place: { lat: number; lon: number }): HistoricalOffsetAlternative[] {
  const key = readingKey(reading.year, reading.month, reading.day, reading.hour, reading.minute, reading.second)
  const offered = INDIA_HISTORICAL_OFFSETS.filter(
    (c) =>
      (c.years === undefined || (reading.year >= c.years[0] && reading.year <= c.years[1])) &&
      (c.near === undefined || distanceKm(place, c.near) <= INDIA_CITY_CLOCK_KM) &&
      (c.spans === undefined || c.spans.some(([from, to]) => key >= readingKey(...from) && key < readingKey(...to))),
  )
  return [...offered.map((c) => ({ label: c.label, offsetMinutes: c.offsetMinutes })), { label: 'LMT', offsetMinutes: place.lon * 4 }]
}

/**
 * `core.sunrise.definition` labels exactly as the settings UI shows them (src/renderer/src/model/settingsMeta/sky.ts),
 * for engine messages that name the sunrise in use (astro-core §4.1.1 IK-8).
 */
export const SUNRISE_DEFINITION_LABELS: Readonly<Record<SunriseDefinition, string>> = {
  hinduGeometric: 'Hindu (disc centre, no refraction)',
  discCentreRefracted: 'Disc centre, refracted',
  upperLimbRefracted: 'Upper limb, refracted',
}

/**
 * The largest `ishtakala.ghati` an iṣṭakāla input may carry (astro-core §4.1.1 IK-7 step 3). Every valid count is below
 * 120 ghaṭī (a Vedic day with a next sunrise is shorter than 2 days), so 120 … 999 is refused by the range rule, which
 * names the day's length; the bound only keeps the count and its message arithmetic exact.
 */
export const ISHTAKALA_GHATI_MAX = 999

/** How `TIME_ISHTAKALA_RESOLVED` names each `core.time.ishtakalaGhatiUnit` (astro-core §4.1.1 IK-8). */
export const ISHTAKALA_UNIT_PHRASES: Readonly<Record<IshtakalaGhatiUnit, string>> = {
  mean24min: 'mean ghaṭī of 24 min',
  dayFraction: 'ghaṭī = 1/60 of sunrise to next sunrise',
}
