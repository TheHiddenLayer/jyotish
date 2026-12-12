/**
 * Vimshottari dasha (spec dashas §2; BPHS 46.12-16, 51.1-2, 61.1, 62.1, 63.1; PVR §16).
 */
import type { CalcSettings, ChartWarning, DashaCalendarZone, DashaPeriod, DashaTree, JdUt, PlanetId } from '@shared/types'
import { VIMSHOTTARI_ORDER, VIMSHOTTARI_TOTAL_YEARS, VIMSHOTTARI_YEARS } from '@shared/constants'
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
import { lagnaSpeedDegPerDay, type SeedSpan, seedSensitivity } from './sensitivity'

/** spec dashas §2.1: VIM_ORDER = [KE, VE, SU, MO, MA, RA, JU, SA, ME] (rotation of BPHS 46.12-14 from Ashwini). */
export const VIM_ORDER: readonly PlanetId[] = VIMSHOTTARI_ORDER
/** spec dashas §2.1: BPHS 46.15 years, Σ = 120 (BPHS 46.14). */
export const VIM_YEARS: Readonly<Record<PlanetId, number>> = VIMSHOTTARI_YEARS
export const VIM_TOTAL = VIMSHOTTARI_TOTAL_YEARS

/** spec dashas §2.1: lordOfNak(nak) = VIM_ORDER[nak mod 9]. */
export function vimLordOfNak(nak: number): PlanetId {
  const l = VIM_ORDER[((nak % 9) + 9) % 9]
  if (l === undefined) throw new DashaError('INTERNAL', 'vimLordOfNak')
  return l
}

/**
 * spec dashas §1.1 / §2.3: children of a Vimshottari period. The first child is the parent's own lord, then
 * VIM_ORDER (BPHS 51.2); durations ∝ years with total 120 at every level (BPHS 51.1, 61.1, 62.1, 63.1).
 */
export function vimshottariChildren(parent: DashaPeriod): { children: ChildSpec[]; total: number } {
  const k0 = indexOrThrow(VIM_ORDER, parent.key as PlanetId, 'vimshottari')
  const children = rotate(VIM_ORDER, k0).map((r) => ({ key: r, weight: VIM_YEARS[r] }))
  return { children, total: VIM_TOTAL }
}

export interface VimshottariInput {
  jdBirthUt: JdUt
  /** Sidereal Moon longitude at birth (dashas preamble). */
  moonLon: number
  /** Sidereal Lagna longitude (needed only for vimshottari.seed = "lagna"). */
  lagnaLon: number
  /** The chart's calendar zone; required when `dasha.yearLength = "calendarYear"` (dashas §1.2.2). */
  calendarZone?: DashaCalendarZone
}

/** One nakṣatra, 13°20′ (dashas §1.8 basis 'nakshatra'). */
export const NAKSHATRA_SPAN_DEG = 40 / 3

/** spec dashas §2.2 algorithm. Eagerly computes `min(2, levels)` levels; deeper ones via expandDasha. */
export function vimshottari(input: VimshottariInput, settings: CalcSettings, eph?: DashaEphemeris, eagerLevels = 2): DashaTree {
  const ctx = makeContext('vimshottari', input.jdBirthUt, settings, eph, input.calendarZone)
  const warnings: ChartWarning[] = []
  const vs = settings.dasha.vimshottari
  // spec dashas §2.6 vimshottari.seed: Moon (DEFAULT) or Lagna longitude for both nakshatra and fraction.
  const seedLon = vs.seed === 'lagna' ? input.lagnaLon : input.moonLon
  const { nak, frac } = nakshatraFraction(seedLon) // spec dashas §0.2
  let elapsed = frac // spec dashas §1.3 longitude (DEFAULT)
  let span: SeedSpan = { basis: 'nakshatra', method: 'longitude', seed: vs.seed, spanDeg: NAKSHATRA_SPAN_DEG, spanDays: null }
  if (settings.dasha.dasha.balanceMethod === 'time') {
    if (vs.seed === 'lagna') {
      // spec dashas §2.6: time method is not defined for the lagna seed; ignored, longitude used.
      warnings.push({
        code: 'UNVERIFIED_RULE',
        severity: 'info',
        message: 'Viṃśottarī from Lagna: the time-based balance is not defined; the longitude fraction is used.',
        source: 'dashas §2.6',
      })
    } else {
      if (eph === undefined) throw new DashaError('INVALID_INPUT', 'dasha.balanceMethod = time needs the Moon ephemeris')
      const tf = nakshatraTimeFraction(eph, input.jdBirthUt, nak) // spec dashas §1.3 time, BPHS 46.16
      elapsed = tf.elapsed
      span = { basis: 'nakshatra', method: 'time', seed: 'moon', spanDeg: null, spanDays: tf.bhabhog } // §1.8
    }
  }
  // spec dashas §2.6 startStar (PVR §16.4.1): lord of the 1st/4th/5th/8th star from the seed; balance fraction unchanged.
  const starNak = (nak + vs.startStar - 1) % 27
  const L0 = vimLordOfNak(starNak)
  const k0 = indexOrThrow(VIM_ORDER, L0, 'vimshottari')
  const years0 = VIM_YEARS[L0]
  const yd = ctx.yearDays
  // spec dashas §2.2 / V-23(e): t = jdBirthUt − (elapsed × years) × yd, evaluated left to right.
  const startJd = input.jdBirthUt - elapsed * years0 * yd
  const startY = -(elapsed * years0)
  const maxAge = settings.dasha.dasha.maxAgeYears
  const periods = layoutMahadashas(
    ctx,
    startY,
    startJd,
    (i) => {
      const L = VIM_ORDER[(k0 + i) % 9] as PlanetId
      return { key: L, years: VIM_YEARS[L], cycle: 1 + Math.floor(i / 9) }
    },
    (endY) => endY >= maxAge, // spec dashas §1.5
  )
  expandRecursive(ctx, periods, Math.min(eagerLevels, ctx.maxLevels) - 1, vimshottariChildren)
  yearModelWarnings(ctx, warnings)
  // spec dashas §1.8: Moon speed from the same SE call configuration as λ_MO; Lagna speed by central difference.
  const seedSpeed = vs.seed === 'lagna' ? lagnaSpeedDegPerDay(eph, input.jdBirthUt) : (eph?.moon(input.jdBirthUt).speed ?? null)
  return {
    system: 'vimshottari',
    yearDays: yd,
    yearLength: ctx.yearLength,
    ...(ctx.calendar === null ? {} : { calendarZone: { ...ctx.calendar.zone } }),
    levelsComputed: Math.min(eagerLevels, ctx.maxLevels),
    maxLevels: ctx.maxLevels,
    seedLon: norm(seedLon),
    seedNakshatra: nak,
    elapsedAtBirth: elapsed,
    balanceYears: (1 - elapsed) * years0, // spec dashas §2.2, BPHS 46.16: balance = full − expired
    periods,
    jdBirthUt: input.jdBirthUt,
    warnings,
    seedSensitivity: seedSensitivity(ctx, eph, periods, span, years0, seedSpeed),
  }
}

