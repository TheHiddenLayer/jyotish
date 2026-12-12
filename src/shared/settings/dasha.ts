/** Settings unit `dasha`: `dasha.*` (dashas §0.3; `chara.yearLength` dashas §1.2.3). W1 owner E14. */
import type { CalcSettings, DashaSettingsUnit, DashaSystem, DashaYearLength } from '../types'
import type { DefaultChange, RemovedKey, Upgrades } from './schema'
import { bool, e, g, num } from './schema'

export const DEFAULTS: DashaSettingsUnit = {
  // spec dashas §0.3
  dasha: {
    dasha: {
      yearLength: 'sidereal',
      customYearDays: 365.256363004,
      balanceMethod: 'longitude',
      displayTimeZone: 'birthPlace',
      maxAgeYears: 120,
    },
    vimshottari: { levels: 5, seed: 'moon', startStar: 1 },
    yogini: { levels: 3, subdivision: 'proportional' },
    ashtottari: { applicability: 'rahuFromLagnaLord', nakshatraScheme: 'arc27', antardashaStart: 'dashaLord', levels: 3 },
    // yearLength 'inherit' = dasha.dasha.yearLength (dashas §1.2.3).
    chara: { variant: 'knrao', secondCycle: 'twelveMinusFirst', ketuInSeedReverses: false, levels: 2, yearLength: 'inherit' },
  },
}

/** dashas §0.3 / §1.2: every `dasha.yearLength` value, in the spec's order (default first). */
export const YEAR_LENGTHS: readonly DashaYearLength[] = [
  'sidereal',
  'julian',
  'gregorian',
  'tropical',
  'savana',
  'suryaSiddhanta',
  'calendarYear',
  'trueSolarSidereal',
  'custom',
]

export const SCHEMA = g({
  dasha: g({
    dasha: g({
      yearLength: e(...YEAR_LENGTHS),
      customYearDays: num(300, 400),
      balanceMethod: e('longitude', 'time'),
      displayTimeZone: e('birthPlace', 'system', 'utc'),
      maxAgeYears: num(1, 250, true),
    }),
    vimshottari: g({ levels: num(1, 6, true), seed: e('moon', 'lagna'), startStar: e(1, 4, 5, 8) }),
    yogini: g({ levels: num(1, 5, true), subdivision: e('proportional', 'equal') }),
    ashtottari: g({
      applicability: e('rahuFromLagnaLord', 'pakshaDayNight', 'always'),
      nakshatraScheme: e('arc27', 'bphs28Abhijit'),
      antardashaStart: e('dashaLord', 'nextLord'),
      levels: num(1, 5, true),
    }),
    chara: g({
      variant: e('knrao', 'bphs'),
      secondCycle: e('twelveMinusFirst', 'repeatSame'),
      ketuInSeedReverses: bool,
      levels: num(1, 3, true),
      yearLength: e('inherit', ...YEAR_LENGTHS),
    }),
  }),
})

/**
 * Epoch 1 (C1): `chara.yearLength` added with its default 'inherit' (today's behaviour). E14 adds the enum values
 * `suryaSiddhanta` and `calendarYear` and the non-'inherit' values of `chara.yearLength`: no key added, no default
 * changed, no stored value altered, so nothing is recorded here (dashas §0.3).
 */
export const UPGRADES: Upgrades = {
  1: { added: [{ key: 'dasha.chara.yearLength' }] },
}

export const DEFAULT_CHANGES: readonly DefaultChange[] = []

export const REMOVED: readonly RemovedKey[] = []

/**
 * The effective year length of a dasha system (dashas §1.2.3): `chara.yearLength` replaces `dasha.yearLength` for Chara
 * unless it is 'inherit'; the nakshatra dashas always use `dasha.yearLength`.
 */
export function effectiveYearLength(s: CalcSettings, system: DashaSystem): DashaYearLength {
  const c = s.dasha.chara.yearLength
  return system === 'chara' && c !== 'inherit' ? c : s.dasha.dasha.yearLength
}

/**
 * Days per year of a year length (dashas §1.2 table). The linear lengths use it for every boundary; `trueSolarSidereal`
 * reports the mean sidereal year and `calendarYear` the mean Gregorian year, which only convert fractions of a month
 * to days for display (§1.7). `suryaSiddhanta` is the float64 division 1577917828 / 4320000 (SSB I.29, I.37).
 */
export function yearDaysOf(yearLength: DashaYearLength, customYearDays: number): number {
  switch (yearLength) {
    case 'sidereal':
    case 'trueSolarSidereal':
      return 365.256363004
    case 'julian':
      return 365.25
    case 'gregorian':
    case 'calendarYear':
      return 365.2425
    case 'tropical':
      return 365.24219
    case 'savana':
      return 360
    case 'suryaSiddhanta':
      return 1577917828 / 4320000
    case 'custom':
      return customYearDays
  }
}

/**
 * How a year length maps years to instants (dashas §1.2): `linear` (a fixed number of days, `DashaTree.yearDays`, for
 * every boundary), `civilCalendar` (`calendarYear`: real civil years of 365 or 366 days, §1.2.2) or `trueSolar`
 * (`trueSolarSidereal`: the Sun's returns, §1.2.1). Only under `linear` is `yearDays` the length of a daśā year; under
 * the other two it only splits fractions of a month into days (§1.7), so a surface that states the year length
 * (status bar, Daśā header) prints "civil calendar years" / "true solar returns" there, never a day count.
 */
export type DashaYearModel = 'linear' | 'civilCalendar' | 'trueSolar'

/** dashas §1.2: the year model of a year length (see `DashaYearModel`). */
export function dashaYearModel(yearLength: DashaYearLength): DashaYearModel {
  return yearLength === 'calendarYear' ? 'civilCalendar' : yearLength === 'trueSolarSidereal' ? 'trueSolar' : 'linear'
}

/** Days per year of `dasha.yearLength` (dashas §1.2), as `yearDaysOf`; per system see `effectiveYearLength`. */
export function dashaYearDays(s: CalcSettings, system: DashaSystem = 'vimshottari'): number {
  return yearDaysOf(effectiveYearLength(s, system), s.dasha.dasha.customYearDays)
}
