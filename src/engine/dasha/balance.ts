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
  /** bhayat / bhabhog, in [0, 1) */
  elapsed: number
}

/**
 * Time-elapsed fraction of the Moon's stay in the arc [a, b) that contains λ_MO at birth (spec dashas §1.3):
 * ingress = root of λ_MO(t) = a searched from jdBirthUt − 0.5 d, egress = root of λ_MO(t) = b from jdBirthUt + 0.5 d.
 * The Moon never retrogrades, so each root is unique within ±1.5 d. Used for a nakshatra (a = nak·40/3) and, for
 * Ashtottari `bphs28Abhijit`, for each of the four Saturn-group parts (spec dashas §4.2).
 */
export function timeFractionInArc(eph: DashaEphemeris, jdBirthUt: JdUt, a: number, b: number): TimeFraction {
  const ingress = moonCrossing(eph, a, jdBirthUt - 0.5)
  const egress = moonCrossing(eph, b, jdBirthUt + 0.5)
  // [IMPL] sanity: the roots must bracket the birth instant (1e-6 d slack for an exact-boundary birth) and lie
  // within the ±1.5 d uniqueness window of spec dashas §1.3; anything else is an invariant violation.
  const slack = 1e-6
  if (!(ingress <= jdBirthUt + slack && egress > jdBirthUt && jdBirthUt - ingress < 1.5 && egress - jdBirthUt < 1.5)) {
    throw new DashaError(
      'INTERNAL',
      `balanceMethod=time: Moon roots do not bracket birth (ingress ${ingress}, egress ${egress}, birth ${jdBirthUt})`,
    )
  }
  const bhayat = jdBirthUt - ingress
  const bhabhog = egress - ingress
  let elapsed = bhayat / bhabhog // spec dashas §1.3: elapsed = (jdBirthUt − ingress) / (egress − ingress)
  if (elapsed < 0) elapsed = 0 // only within the 1e-6 d slack above (birth on the exact ingress)
  return { ingress, egress, bhayat, bhabhog, elapsed }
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
