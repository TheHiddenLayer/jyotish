/**
 * Balance at birth (spec dashas §1.3). `longitude` (DEFAULT) uses the elapsed longitude fraction of §0.2;
 * `time` uses bhayat / bhabhog, BPHS 46.16: "Multiply the Dasha period … by the period of the stay of Candr in
 * Janm Nakshatr, that has expired and divide that amount by the total period of the stay of Candr in that Nakshatr."
 */
import type { JdUt } from '@shared/types'
import { norm, signedDiff } from '@engine/math'
import { DashaError, type DashaEphemeris } from './common'

/** One Moon crossing of a target longitude (spec dashas §1.3 `time` algorithm). */
export function moonCrossing(eph: DashaEphemeris, targetLon: number, guess: JdUt): JdUt {
  // spec dashas §1.3: Newton on signedDiff(λ_MO(t), target) / λ̇_MO(t), stop |Δt| < 1e-10 d.
  // [IMPL] 1e-10 d is below the float64 resolution of a JD near 2.4e6 (ulp ≈ 4.7e-10 d), so the iteration also
  // stops once the step is within 2 ulp of t (further steps cannot change t meaningfully).
  const target = norm(targetLon)
  let t = guess
  for (let i = 0; i < 60; i++) {
    const p = eph.moon(t)
    if (!(p.speed > 0)) throw new DashaError('INTERNAL', `balanceMethod=time: Moon speed ${p.speed} <= 0 at JD ${t}`)
    const dt = -signedDiff(p.lon, target) / p.speed
    t += dt
    if (Math.abs(dt) < Math.max(1e-10, 2 * ulp(t))) return t
  }
  throw new DashaError('INTERNAL', `balanceMethod=time: Newton did not converge for target ${target}`)
}

export interface TimeFraction {
  ingress: JdUt
  egress: JdUt
  /** bhayat (days) */
  bhayat: number
  /** bhabhog (days) */
  bhabhog: number
  /** bhayat / bhabhog, in [0, 1] (1: a birth at the arc's end, spec dashas §1.3) */
  elapsed: number
}

/**
 * spec dashas §1.3's two roots for the arc [a, b) that holds the Moon at `jd`, and their quotient as computed: ingress
 * = root of λ_MO(t) = a searched from jd − 0.5 d, egress = root of λ_MO(t) = b from jd + 0.5 d, elapsed = (jd −
 * ingress) / (egress − ingress). No bracket check and no clamp.
 */
export function moonArcRoots(eph: DashaEphemeris, jd: JdUt, a: number, b: number): { ingress: JdUt; egress: JdUt; elapsed: number } {
  const ingress = moonCrossing(eph, a, jd - 0.5)
  const egress = moonCrossing(eph, b, jd + 0.5)
  return { ingress, egress, elapsed: (jd - ingress) / (egress - ingress) }
}

/**
 * Time-elapsed fraction of the Moon's stay in the arc [a, b) that contains λ_MO at birth (spec dashas §1.3), from
 * `moonArcRoots`. The Moon never retrogrades, so each root is unique within ±1.5 d. Used for a nakshatra (a = nak·40/3)
 * and, for Ashtottari `bphs28Abhijit`, for each of the four Saturn-group parts (spec dashas §4.2).
 */
export function timeFractionInArc(eph: DashaEphemeris, jdBirthUt: JdUt, a: number, b: number): TimeFraction {
  const { ingress, egress, elapsed } = moonArcRoots(eph, jdBirthUt, a, b)
  // [IMPL] sanity (spec dashas §1.3): the roots bracket the birth, each up to 1e-6 d on the wrong side (a birth within
  // float resolution of either end of the arc: its root rounds onto the birth), and lie within the ±1.5 d uniqueness
  // window; anything else is an invariant violation
  const slack = 1e-6
  if (!(ingress <= jdBirthUt + slack && egress >= jdBirthUt - slack && jdBirthUt - ingress < 1.5 && egress - jdBirthUt < 1.5)) {
    throw new DashaError(
      'INTERNAL',
      `balanceMethod=time: Moon roots do not bracket birth (ingress ${ingress}, egress ${egress}, birth ${jdBirthUt})`,
    )
  }
  // spec dashas §1.3: clamped to [0, 1] inside the slack (the exact ingress gives 0, the exact egress 1: balance 0)
  return { ingress, egress, bhayat: jdBirthUt - ingress, bhabhog: egress - ingress, elapsed: Math.min(1, Math.max(0, elapsed)) }
}

/** spec dashas §1.3 `time` for the janma nakshatra `nak`: arc [nak·40/3, (nak+1 mod 27)·40/3). */
export function nakshatraTimeFraction(eph: DashaEphemeris, jdBirthUt: JdUt, nak: number): TimeFraction {
  const a = (nak * 40) / 3
  const b = (((nak + 1) % 27) * 40) / 3
  return timeFractionInArc(eph, jdBirthUt, a, b)
}

/** Unit in the last place of a positive finite double. */
export function ulp(x: number): number {
  const a = Math.abs(x)
  if (a === 0) return Number.MIN_VALUE
  return 2 ** (Math.floor(Math.log2(a)) - 52)
}
