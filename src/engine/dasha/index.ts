/**
 * Dasha systems (docs/spec/dashas.md): Vimshottari (§2), Yogini (§3), Ashtottari (§4), Chara (§5).
 * All instants are JD UT. Deeper levels are generated lazily (§2.4) with `expandDasha`; `dashaAt` returns the running
 * chain at an instant with next / previous change (§2.5, half-open intervals §0.2); `runningPath` is its old name.
 * Year models (§1.2): fixed lengths, `trueSolarSidereal`, `calendarYear` (calendarYear.ts); seed sensitivity §1.8
 * (sensitivity.ts).
 */
import type { CalcSettings, DashaCalendarZone, DashaPeriod, DashaTree, DashasResult, JdUt, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { splitLongitude } from '@engine/math'
import { type DashaEphemeris, DashaError } from './common'
import { vimshottari } from './vimshottari'
import { yogini } from './yogini'
import { ashtottari } from './ashtottari'
import { chara, charaChartFromLongitudes } from './chara'
import { dashaAt } from './at'

export * from './common'
export * from './balance'
export * from './vimshottari'
export * from './yogini'
export * from './ashtottari'
export * from './chara'
export * from './calendarYear'
export * from './sensitivity'
export * from './expand'
export * from './at'
export * from './lookBack'
export { seDashaEphemeris } from './ephemerisProvider'

/** Chart quantities the dashas need (spec dashas preamble). */
export interface DashaChartInput {
  jdBirthUt: JdUt
  /** Sidereal Lagna longitude (Chara seed, Ashtottari applicability, Vimshottari lagna seed). */
  lagnaLon: number
  /** Sidereal D1 longitudes of the nine grahas (Moon = λ_MO; Ketu = Rahu + 180°, node type per settings). */
  lons: Readonly<Record<PlanetId, number>>
  /** Panchanga paksha at birth (Ashtottari `pakshaDayNight` only). */
  paksha?: 'shukla' | 'krishna' | null
  /** Day/night birth (Ashtottari `pakshaDayNight` only); null when polar. */
  dayNight?: 'day' | 'night' | null
  /**
   * The chart's calendar zone `Z` (dashas §1.2.2; build it with `dashaCalendarZone(input, time)`). Required when any
   * system's effective year length is `calendarYear`; ignored otherwise.
   */
  calendarZone?: DashaCalendarZone
}

/**
 * Computes all four dasha trees, eagerly to `min(2, levels)` levels each. `eph` is required only for
 * `balanceMethod = "time"` or `yearLength = "trueSolarSidereal"` (use `seDashaEphemeris(settings, geo)`).
 */
export function computeDashas(input: DashaChartInput, settings: CalcSettings, eph?: DashaEphemeris): DashasResult {
  for (const p of PLANET_IDS) {
    if (!Number.isFinite(input.lons[p])) throw new DashaError('INVALID_INPUT', `longitude of ${p} is not finite`)
  }
  if (!Number.isFinite(input.lagnaLon)) throw new DashaError('INVALID_INPUT', 'lagna longitude is not finite')
  const moonLon = input.lons.Mo
  const signs = {} as Record<PlanetId, number>
  for (const p of PLANET_IDS) signs[p] = splitLongitude(input.lons[p]).sign
  const lagnaSign = splitLongitude(input.lagnaLon).sign
  const calendarZone = input.calendarZone
  return {
    vimshottari: vimshottari({ jdBirthUt: input.jdBirthUt, moonLon, lagnaLon: input.lagnaLon, calendarZone }, settings, eph),
    yogini: yogini({ jdBirthUt: input.jdBirthUt, moonLon, calendarZone }, settings, eph),
    ashtottari: ashtottari(
      { jdBirthUt: input.jdBirthUt, moonLon, lagnaSign, signs, paksha: input.paksha ?? null, dayNight: input.dayNight ?? null, calendarZone },
      settings,
      eph,
    ),
    chara: chara(
      { jdBirthUt: input.jdBirthUt, lagnaLon: input.lagnaLon, chart: charaChartFromLongitudes(input.lagnaLon, input.lons), calendarZone },
      settings,
      eph,
    ),
  }
}

/**
 * spec dashas §2.5 running(jd), the historic name of `dashaAt(tree, jd, { depth: levels, side: 'right' }).chain`:
 * one period per level from level 1 (copies without children), down to `levels` (DEFAULT: the tree's configured
 * maximum; clamped to 1 … maxLevels); empty if jd is outside the timeline. Missing levels are generated lazily.
 */
export function runningPath(
  tree: DashaTree,
  jd: JdUt,
  settings: CalcSettings,
  eph?: DashaEphemeris,
  levels: number = tree.maxLevels,
): DashaPeriod[] {
  return dashaAt(tree, jd, { depth: levels, side: 'right', settings, eph }).chain
}
