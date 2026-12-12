/**
 * The look-back bound of SCOPE ruling 13 (2026-12-08; astro-core §4.4 LM-10 "Which charts"; dashas §1.4): how long
 * before the birth any period a chart shows can have begun. The presence test of a chart's birthplace clock covers every
 * instant the chart can show, from the birth minus this bound on, so `resolveChartTime` (src/engine/chart.ts) can decide
 * it without computing the daśās, and the `resolveTime` channel and the chart stay identical.
 *
 * Derived from the period tables and the settings schema, never typed: a nakṣatra daśā's first mahādaśā is generated
 * at full length from `jdBirthUt − elapsed × years[first] × yearDays` with `elapsed < 1` (§1.4; Yoginī §3, Aṣṭottarī §4
 * alike, whatever `balanceMethod`, `seed`, `startStar` or `nakshatraScheme`), and Chara starts at the birth (§5.2), so
 * no period begins more than the longest mahādaśā of the three tables before the birth: Aṣṭottarī's Venus, 21 years.
 * The sunrise of the birth's Vedic day and the start of its tithi and nakṣatra (about 27 h before it at most) lie well
 * inside.
 */
import type { DashaYearLength } from '@shared/types'
import { schemaAt } from '@shared/settings/schema'
import { dashaYearModel, SCHEMA, YEAR_LENGTHS, yearDaysOf } from '@shared/settings/dasha'
import { DashaError, TRUE_SOLAR_MARGIN_DAYS } from './common'
import { ASH_YEARS } from './ashtottari'
import { VIM_YEARS } from './vimshottari'
import { YOGINI } from './yogini'

/**
 * The longest mahādaśā of any nakṣatra daśā table, in daśā years (Vimśottarī `VIM_YEARS`, Yoginī `YOGINI`, Aṣṭottarī
 * `ASH_YEARS`): the most daśā years a first period can have begun before the birth (dashas §1.4). 21, Aṣṭottarī's Venus.
 */
export const MAX_PRE_BIRTH_PERIOD_YEARS: number = Math.max(
  ...Object.values(VIM_YEARS),
  ...YOGINI.map((y) => y.years),
  ...Object.values(ASH_YEARS).filter((y): y is number => y !== undefined),
)

/** Days of a leap civil year: the longest year of `calendarYear` (dashas §1.2.2, real civil years of 365 or 366 days). */
const LEAP_CIVIL_YEAR_DAYS = 366

/**
 * The longest one daśā year of `yearLength` can be, in days: its fixed length (`custom` at `customMax`), a leap civil
 * year for `calendarYear`, and for `trueSolarSidereal` the mean sidereal year plus the span its Newton iteration may move
 * a boundary (`TRUE_SOLAR_MARGIN_DAYS`, §1.2.1 R1), counted per year so the bound holds for any number of years.
 */
function longestYearDays(yearLength: DashaYearLength, customMax: number): number {
  switch (dashaYearModel(yearLength)) {
    case 'linear':
      return yearDaysOf(yearLength, customMax)
    case 'civilCalendar':
      return LEAP_CIVIL_YEAR_DAYS
    case 'trueSolar':
      return yearDaysOf(yearLength, customMax) + TRUE_SOLAR_MARGIN_DAYS
  }
}

/**
 * `MAX_PRE_BIRTH_PERIOD_YEARS` in days under the longest year any `dasha.yearLength` the settings offer can have (the
 * `custom` year at its schema maximum of 400 days, dashas §0.3: 8400 days, about 23 Gregorian years): the bound holds
 * whatever the chart's daśā settings, so the presence of its birthplace clock does not depend on them.
 */
export const MAX_PRE_BIRTH_PERIOD_DAYS: number = (() => {
  const custom = schemaAt(SCHEMA, 'dasha.dasha.customYearDays')
  if (custom?.kind !== 'number') throw new DashaError('INTERNAL', 'the settings schema gives dasha.dasha.customYearDays no numeric bound')
  return MAX_PRE_BIRTH_PERIOD_YEARS * Math.max(...YEAR_LENGTHS.map((yl) => longestYearDays(yl, custom.max)))
})()
