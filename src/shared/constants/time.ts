/**
 * Time-input constants (astro-core §1.3, §4.1.1, §4.5). DOM-safe; part of the `@shared/constants` barrel. Unit file
 * constants/time (W1 owner E4c).
 */
import type { IshtakalaGhatiUnit, SunriseDefinition } from '../types'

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

/** astro-core §4.5 alternatives offered as one-click fixed offsets (minutes east of UTC). */
export const INDIA_HISTORICAL_OFFSETS = [
  { label: 'Calcutta', offsetMinutes: 5 * 60 + 53 + 20 / 60 },
  { label: 'Bombay', offsetMinutes: 4 * 60 + 51 },
  { label: 'Madras', offsetMinutes: 5 * 60 + 21 + 10 / 60 },
  { label: 'IST', offsetMinutes: 5 * 60 + 30 },
  { label: 'WarTime', offsetMinutes: 6 * 60 + 30 },
] as const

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
