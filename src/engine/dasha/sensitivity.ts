/**
 * Seed sensitivity `dashaSeedSensitivity` (docs/spec/dashas.md §1.8; plan E14, D24: the one implementation, the
 * renderer only formats it). How far the dasha dates move per minute of birth time, from the seed's speed, the true
 * balance span of the seed and the tree's own year model, measured at the end of the first MD:
 *
 *   daysPerMinute = (a − edot·n·ydEff) / 1440
 *
 * PVR §32.2.2: "If we add m minutes to the birthtime, we should subtract (n x m)/4 days from dasa dates" is the special
 * case edot = 1 per day (a 24-hour nakshatra), ydEff = 360 (savana), without the birth instant's own +1/1440.
 */
import type { DashaPeriod, DashaSeedSensitivity, DashaSystem, JdUt } from '@shared/types'
import { signedDiff } from '@engine/math'
import { type DashaContext, type DashaEphemeris, DashaError } from './common'

/** dashas §1.8: signed days of boundary shift per minute of birth-time shift. */
export function seedDaysPerMinute(a: number, edot: number, n: number, ydEff: number): number {
  return (a - edot * n * ydEff) / 1440
}

/** dashas §1.8: half-width of the Lagna central difference, 60 s in days. */
export const LAGNA_SPEED_HALF_STEP_DAYS = 60 / 86400

/**
 * dashas §1.8 Lagna seed speed (deg/day): signedDiff(λ_LAGNA(jd + 60 s), λ_LAGNA(jd − 60 s)) / (120 / 86400).
 * `null` when the ephemeris has no Lagna function (no observer position).
 */
export function lagnaSpeedDegPerDay(eph: DashaEphemeris | undefined, jdBirthUt: JdUt): number | null {
  if (eph?.lagna === undefined) return null
  const hi = eph.lagna(jdBirthUt + LAGNA_SPEED_HALF_STEP_DAYS)
  const lo = eph.lagna(jdBirthUt - LAGNA_SPEED_HALF_STEP_DAYS)
  return signedDiff(hi, lo) / (120 / 86400)
}

/** The balance span of a tree's seed (dashas §1.8 table). */
export interface SeedSpan {
  basis: DashaSeedSensitivity['basis']
  method: DashaSeedSensitivity['method']
  seed: DashaSeedSensitivity['seed']
  /** Longitude method: the span in degrees (13°20′, c·13°20′, or 4·(b[j+1] − b[j])). */
  spanDeg: number | null
  /** Time method: the span in days (bhabhog, c·bhabhog, or 4·(part egress − part ingress)). */
  spanDays: number | null
}

/**
 * dashas §1.8 for one nakshatra-dasha tree. `periods` are the tree's MDs, `n` the first lord's full years and
 * `seedSpeed` the seed's speed at birth (deg/day; null when unavailable). Returns null when the first MD (the one
 * containing birth) is absent (trueSolarSidereal R1) or the seed speed is unknown.
 */
export function seedSensitivity(
  ctx: DashaContext,
  eph: DashaEphemeris | undefined,
  periods: readonly DashaPeriod[],
  span: SeedSpan,
  n: number,
  seedSpeed: number | null,
): DashaSeedSensitivity | null {
  const system = ctx.system
  if (system === 'chara') return null // dashas §1.8: Chara MDs start at birth and depend on signs, not on a balance
  if (seedSpeed === null || !Number.isFinite(seedSpeed)) return null
  // E: the end of the MD that contains jdBirthUt (the first MD); its year offset Y_E = (1 − elapsed)·n.
  const first = periods.find((p) => p.startYearsFromBirth <= 0 && 0 < p.endYearsFromBirth)
  if (first === undefined) return null
  const E = first.endJdUt
  const yE = first.endYearsFromBirth
  let edot: number
  if (span.method === 'time') {
    if (span.spanDays === null || !(span.spanDays > 0)) throw new DashaError('INTERNAL', 'seed sensitivity: time-method span missing')
    edot = 1 / span.spanDays
  } else {
    if (span.spanDeg === null || !(span.spanDeg > 0)) throw new DashaError('INTERNAL', 'seed sensitivity: longitude span missing')
    edot = seedSpeed / span.spanDeg
  }
  // (a, ydEff) from the effective year length (dashas §1.8).
  let a = 1
  let ydEff = ctx.yearDays
  if (ctx.yearLength === 'calendarYear') {
    if (ctx.calendar === null) throw new DashaError('INTERNAL', 'seed sensitivity: calendarYear without its model')
    const k = Math.ceil(yE) - 1 // the civil year that contains E approached from below
    ydEff = ctx.calendar.anniversary(k + 1) - ctx.calendar.anniversary(k)
  } else if (ctx.yearLength === 'trueSolarSidereal') {
    if (eph === undefined) throw new DashaError('INTERNAL', 'seed sensitivity: trueSolarSidereal without the ephemeris')
    const sunE = eph.sun(E).speed
    a = eph.sun(ctx.jdBirthUt).speed / sunE
    ydEff = 360 / sunE
  }
  return {
    system: system as Exclude<DashaSystem, 'chara'>,
    daysPerMinute: seedDaysPerMinute(a, edot, n, ydEff),
    basis: span.basis,
    method: span.method,
    seed: span.seed,
    spanDeg: span.method === 'longitude' ? span.spanDeg : null,
    spanDays: span.method === 'time' ? span.spanDays : null,
    seedSpeedDegPerDay: seedSpeed,
    firstLordYears: n,
    yearDaysEff: ydEff,
    measuredAt: E,
  }
}
