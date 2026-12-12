/**
 * Yogini dasha (spec dashas §3; BPHS 46.195-199 as worded in BPHS-S).
 */
import type { CalcSettings, ChartWarning, DashaCalendarZone, DashaPeriod, DashaTree, JdUt, PlanetId, YoginiName } from '@shared/types'
import { norm } from '@engine/math'
import {
  type ChildSpec,
  type DashaEphemeris,
  DashaError,
  expandRecursive,
  indexOrThrow,
  layoutMahadashas,
  makeContext,
  nakshatraFraction,
  rotate,
  yearModelWarnings,
} from './common'
import { nakshatraTimeFraction } from './balance'
import { type SeedSpan, seedSensitivity } from './sensitivity'
import { NAKSHATRA_SPAN_DEG } from './vimshottari'

export interface YoginiInfo {
  name: YoginiName
  planet: PlanetId
  years: number
}

/**
 * spec dashas §3 YOGINI table (BPHS 46.195-199): Mangala MO 1, Pingala SU 2, Dhanya JU 3, Bhramari MA 4,
 * Bhadrika ME 5, Ulka SA 6, Siddha VE 7, Sankata RA 8; Σ = 36.
 */
export const YOGINI: readonly YoginiInfo[] = [
  { name: 'Mangala', planet: 'Mo', years: 1 },
  { name: 'Pingala', planet: 'Su', years: 2 },
  { name: 'Dhanya', planet: 'Ju', years: 3 },
  { name: 'Bhramari', planet: 'Ma', years: 4 },
  { name: 'Bhadrika', planet: 'Me', years: 5 },
  { name: 'Ulka', planet: 'Sa', years: 6 },
  { name: 'Siddha', planet: 'Ve', years: 7 },
  { name: 'Sankata', planet: 'Ra', years: 8 },
]
export const YOGINI_NAMES: readonly YoginiName[] = YOGINI.map((y) => y.name)
export const YOGINI_TOTAL = 36

export function yoginiInfo(name: YoginiName): YoginiInfo {
  const y = YOGINI[indexOrThrow(YOGINI_NAMES, name, 'yogini')]
  if (y === undefined) throw new DashaError('INTERNAL', 'yoginiInfo')
  return y
}

/**
 * spec dashas §3: n = nak + 1 (Ashwini = 1); r = (n + 3) mod 8, r = 0 → 8; first yogini = YOGINI[r − 1]
 * (BPHS 46.195-199: "Add 3 to the Janma nakshatra and divide it by 8").
 */
export function firstYoginiIndex(nak: number): number {
  const n = nak + 1
  let r = (n + 3) % 8
  if (r === 0) r = 8
  return r - 1
}

/**
 * spec dashas §3 AD/PD: the first child is the parent's own yogini, then YOGINI order. `proportional` (DEFAULT,
 * BPHS 51.1 by extension, total 36) or `equal` (8 equal parts, PYJH behaviour).
 */
export function yoginiChildrenFor(settings: CalcSettings): (parent: DashaPeriod) => { children: ChildSpec[]; total: number } {
  const equal = settings.dasha.yogini.subdivision === 'equal'
  return (parent) => {
    const k0 = indexOrThrow(YOGINI_NAMES, parent.key as YoginiName, 'yogini')
    const children = rotate(YOGINI, k0).map((y) => ({ key: y.name, weight: equal ? 1 : y.years, planet: y.planet }))
    return { children, total: equal ? 8 : YOGINI_TOTAL }
  }
}

export interface YoginiInput {
  jdBirthUt: JdUt
  moonLon: number
  /** The chart's calendar zone; required when `dasha.yearLength = "calendarYear"` (dashas §1.2.2). */
  calendarZone?: DashaCalendarZone
}

/** spec dashas §3 algorithm. */
export function yogini(input: YoginiInput, settings: CalcSettings, eph?: DashaEphemeris, eagerLevels = 2): DashaTree {
  const ctx = makeContext('yogini', input.jdBirthUt, settings, eph, input.calendarZone)
  const warnings: ChartWarning[] = []
  const { nak, frac } = nakshatraFraction(input.moonLon) // spec dashas §0.2
  let elapsed = frac
  let span: SeedSpan = { basis: 'nakshatra', method: 'longitude', seed: 'moon', spanDeg: NAKSHATRA_SPAN_DEG, spanDays: null }
  if (settings.dasha.dasha.balanceMethod === 'time') {
    // spec dashas §3: "The balance of Dasa at birth should be worked out from the Bhayat and Bhabhog" (§1.3).
    if (eph === undefined) throw new DashaError('INVALID_INPUT', 'dasha.balanceMethod = time needs the Moon ephemeris')
    const tf = nakshatraTimeFraction(eph, input.jdBirthUt, nak)
    elapsed = tf.elapsed
    span = { basis: 'nakshatra', method: 'time', seed: 'moon', spanDeg: null, spanDays: tf.bhabhog } // §1.8
  }
  const k0 = firstYoginiIndex(nak)
  const first = YOGINI[k0] as YoginiInfo
  const yd = ctx.yearDays
  const startJd = input.jdBirthUt - elapsed * first.years * yd // spec dashas §3 start, left to right
  const startY = -(elapsed * first.years)
  const maxAge = settings.dasha.dasha.maxAgeYears
  const periods = layoutMahadashas(
    ctx,
    startY,
    startJd,
    (i) => {
      // spec dashas §3: MDs cycle through YOGINI in order (Mangala follows Sankata).
      const y = YOGINI[(k0 + i) % 8] as YoginiInfo
      return { key: y.name, years: y.years, cycle: 1 + Math.floor(i / 8), planet: y.planet }
    },
    (endY) => endY >= maxAge, // spec dashas §1.5
  )
  expandRecursive(ctx, periods, Math.min(eagerLevels, ctx.maxLevels) - 1, yoginiChildrenFor(settings))
  yearModelWarnings(ctx, warnings)
  return {
    system: 'yogini',
    yearDays: yd,
    yearLength: ctx.yearLength,
    ...(ctx.calendar === null ? {} : { calendarZone: { ...ctx.calendar.zone } }),
    levelsComputed: Math.min(eagerLevels, ctx.maxLevels),
    maxLevels: ctx.maxLevels,
    seedLon: norm(input.moonLon),
    seedNakshatra: nak,
    elapsedAtBirth: elapsed,
    balanceYears: (1 - elapsed) * first.years,
    periods,
    jdBirthUt: input.jdBirthUt,
    warnings,
    seedSensitivity: seedSensitivity(ctx, eph, periods, span, first.years, eph?.moon(input.jdBirthUt).speed ?? null), // §1.8
  }
}
