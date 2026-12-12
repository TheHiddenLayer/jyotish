/**
 * Pure numeric helpers shared by every engine module. No Swiss Ephemeris, no I/O.
 *
 * All formulas are the normative float64 expressions of the specs; algebraically equal rewrites are NOT allowed
 * because they differ in the last ulp at boundaries (vargas §1.3 "Determinism requirement").
 */
import type { GeoPosition, PlanetId, Place } from '@shared/types'
import { VIMSHOTTARI_ORDER } from '@shared/constants'
import { houseFrom } from '@shared/astro/houseFrom'

// ---------------------------------------------------------------------------------------------------
// Angles (astro-core §1.4, vargas §1.2–1.3, jaimini-misc §0.2)
// ---------------------------------------------------------------------------------------------------

/**
 * Normalise to [0, 360). spec astro-core §1.4: r = x % 360; if r < 0: r += 360; if r >= 360: r -= 360.
 * The final `+ 0` turns −0 into +0 (vargas §1.2).
 */
export function norm(x: number): number {
  if (!Number.isFinite(x)) throw new RangeError(`norm: non-finite angle ${x}`)
  let r = x % 360
  if (r < 0) r += 360
  if (r >= 360) r -= 360 // e.g. x = −1e−17 → r = 360 after rounding (astro-core §1.4 vector)
  return r + 0
}

/** Sign index 0..11; boundary belongs to the LATER sign (astro-core §1.4). */
export function signIndex(lon: number): number {
  return splitLongitude(lon).sign
}

/** Degrees within the sign, [0, 30) (astro-core §1.4). */
export function degInSign(lon: number): number {
  return splitLongitude(lon).deg
}

/**
 * vargas §1.2 splitLongitude: sign and degree-in-sign with defensive guards. `deg = x − 30·s` is exact by
 * Sterbenz for s ≥ 1.
 */
export function splitLongitude(lon: number): { sign: number; deg: number } {
  const x = norm(lon)
  let s = Math.floor(x / 30)
  let d = x - 30 * s
  if (d < 0) {
    s -= 1
    d += 30
  }
  if (d >= 30) {
    s += 1
    d -= 30
  }
  return { sign: ((s % 12) + 12) % 12, deg: d }
}

/** astro-core §1.4 isOddSign(lon) = (signIndex(lon) + 1) is odd: Aries = 1 = odd. */
export function isOddSign(lon: number): boolean {
  return signIndex(lon) % 2 === 0
}

/** Odd sign by 0-based sign index (index 0, 2, 4, … = Ar, Ge, Le, …) (jaimini-misc §0.2). */
export function isOddSignIndex(sign: number): boolean {
  return mod(sign, 2) === 0
}

/** Forward arc from a to b, [0, 360) (astro-core §1.4). */
export function arc(a: number, b: number): number {
  return norm(b - a)
}

/**
 * Signed shortest difference a − b in [−180, 180) (astro-core §1.4 Review: norm-based form).
 * signedDiff(1, 359) = 2; signedDiff(359, 1) = −2.
 */
export function signedDiff(a: number, b: number): number {
  return norm(a - b + 180) - 180
}

/** panchanga §9.1: wrap180(x) = ((x + 180) mod 360 + 360) mod 360 − 180, in [−180, 180). */
export function wrap180(x: number): number {
  return (((x + 180) % 360) + 360) % 360 - 180
}

/** Mathematical modulo with a non-negative result for positive n. */
export function mod(a: number, n: number): number {
  return ((a % n) + n) % n
}

/** vargas §1.3 part index for an equal division: floor((d·N)/30), multiply first, clamped to 0..N−1. */
export function partIndex(d: number, n: number): number {
  let p = Math.floor((d * n) / 30)
  if (p > n - 1) p = n - 1
  if (p < 0) p = 0
  return p
}

// ---------------------------------------------------------------------------------------------------
// Nakshatra / pada (jaimini-misc §10.1, dashas §0.2)
// ---------------------------------------------------------------------------------------------------

export interface NakshatraSplit {
  /** 0..26 */
  index: number
  /** 1..4 */
  pada: number
  /** 0..107 */
  padaIndex: number
  /** Vimshottari lord (dashas §2.1). */
  lord: PlanetId
  /** Elapsed fraction in [0, 1): λ·27/360 − index (dashas §0.2). */
  fraction: number
}

/**
 * Nakshatra and pada, multiply first: q = floor(λ·108/360), nak = floor(q/4), pada = q mod 4 + 1
 * (jaimini-misc §10.1 / §0.2). The nakshatra index is taken from the pada index so the two can never disagree.
 */
export function nakshatraOf(lon: number): NakshatraSplit {
  const x = norm(lon)
  let q = Math.floor((x * 108) / 360)
  if (q > 107) q = 107
  if (q < 0) q = 0
  const index = Math.floor(q / 4)
  const pada = (q % 4) + 1
  // dashas §0.2: fraction = λ·27/360 − nak (multiply first), clamped to [0,1).
  let fraction = (x * 27) / 360 - index
  if (fraction < 0) fraction = 0
  if (fraction >= 1) fraction = 1 - Number.EPSILON
  const lord = VIMSHOTTARI_ORDER[index % 9]
  if (lord === undefined) throw new Error('unreachable: nakshatra lord')
  return { index, pada, padaIndex: q, lord, fraction }
}

// ---------------------------------------------------------------------------------------------------
// House/sign counting (jaimini-misc §0.2, display §5.2)
// ---------------------------------------------------------------------------------------------------

/**
 * Inclusive count from sign a to sign b (1..12): a = b gives 1 (jaimini-misc §0.2). The shared GO6 count with its
 * arguments in that order: the counted sign `to`, the reference `from` (IR-SKY §5.4).
 */
export function countSigns(from: number, to: number): number {
  return houseFrom(to, from)
}

/** Sign that is the k-th (1-based, inclusive) from `from` (jaimini-misc §0.2). */
export function kthSign(from: number, k: number): number {
  return mod(from + k - 1, 12)
}

/** display §5.2: signOfHouse(h, L) = ((L − 1) + (h − 1)) mod 12 + 1, with 1-based signs and houses. */
export function signOfHouse(h: number, lagnaSign1: number): number {
  return mod(lagnaSign1 - 1 + (h - 1), 12) + 1
}

// ---------------------------------------------------------------------------------------------------
// Julian Day helpers (astro-core §4, §6.2)
// ---------------------------------------------------------------------------------------------------

export const JD_UNIX_EPOCH = 2440587.5
export const MS_PER_DAY = 86_400_000

/** Unix milliseconds (UTC) → JD on the same time scale (no leap-second handling; use swe utc_to_jd for UT1). */
export function unixMsToJd(ms: number): number {
  return ms / MS_PER_DAY + JD_UNIX_EPOCH
}

/** JD → Unix milliseconds on the same time scale. */
export function jdToUnixMs(jd: number): number {
  return (jd - JD_UNIX_EPOCH) * MS_PER_DAY
}

/**
 * Proleptic Gregorian calendar date + decimal hour → JD (Meeus, Astronomical Algorithms ch. 7; same result as
 * swe_julday(..., SE_GREG_CAL)). Used only for pure computations that do not need SE (e.g. tests, UI math).
 */
export function gregorianToJd(year: number, month: number, day: number, hour = 0): number {
  let y = year
  let m = month
  if (m <= 2) {
    y -= 1
    m += 12
  }
  const a = Math.floor(y / 100)
  const b = 2 - a + Math.floor(a / 4)
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5 + hour / 24
}

/** JD → proleptic Gregorian calendar date with decimal hour (Meeus ch. 7). */
export function jdToGregorian(jd: number): { year: number; month: number; day: number; hour: number } {
  const z = Math.floor(jd + 0.5)
  const f = jd + 0.5 - z
  const alpha = Math.floor((z - 1867216.25) / 36524.25)
  const a = z + 1 + alpha - Math.floor(alpha / 4)
  const b = a + 1524
  const c = Math.floor((b - 122.1) / 365.25)
  const d = Math.floor(365.25 * c)
  const e = Math.floor((b - d) / 30.6001)
  const day = b - d - Math.floor(30.6001 * e)
  const month = e < 14 ? e - 1 : e - 13
  const year = month > 2 ? c - 4716 : c - 4715
  return { year, month, day, hour: f * 24 }
}

/**
 * Weekday of the civil day containing the sunrise instant (astro-core §6.2):
 * weekday(jdSunrise, lon) = (floor(jd + 0.5 + lon/360) + 1) mod 7, 0 = Sunday.
 */
export function weekdayAt(jdUt: number, lonDeg: number): number {
  return mod(Math.floor(jdUt + 0.5 + lonDeg / 360) + 1, 7)
}

/**
 * astro-core §6.2 Review log 10: whole days by which the place's civil (zone) date is ahead of its local-mean-time
 * date, k = round((offsetMinutes − 4·lon) / 1440). Non-zero only where the zone is on the other side of the date line
 * from the longitude (Samoa since 2011-12-30, Kiribati Line Islands, Tonga, Chukotka east of 180°: k = +1).
 */
export function dateLineShift(offsetMinutes: number, lonDeg: number): number {
  const k = Math.round((offsetMinutes - 4 * lonDeg) / 1440)
  return k === 0 ? 0 : k // never −0
}

/**
 * A place's elevation as the observer's height (astro-core §4.1 PL-3): metres, and 0 m when it is not known
 * (`null`: a gazetteer row whose source gives none). Every place-to-`GeoPosition` seam reads it through here.
 */
export function elevationOf(place: Pick<Place, 'elevation'>): number {
  return place.elevation ?? 0
}

/** The observer position of a place: φ, λ, `elevationOf`, and the date-line shift k when given. */
export function placeGeo(place: Pick<Place, 'lat' | 'lon' | 'elevation'>, shift?: number): GeoPosition {
  const g: GeoPosition = { lat: place.lat, lon: place.lon, elevation: elevationOf(place) }
  if (shift !== undefined) g.dateLineShift = shift
  return g
}

/**
 * astro-core §6.2 Review log 10: vara of a canonical sunrise = weekday of its sunrise window
 * w = floor(jd + 0.75 + lon/360) (the LMT day the window ends in), shifted by the date-line shift k:
 * vara = (w + 1 + k) mod 7, 0 = Sunday. Consecutive windows give consecutive varas, also when a polar sunrise is
 * near local midnight. Equal to weekdayAt(jd, lon) for every sunrise between 00:00 and 18:00 LMT when k = 0.
 */
export function varaOfSunrise(jdSunrise: number, lonDeg: number, shift = 0): number {
  return mod(Math.floor(jdSunrise + 0.75 + lonDeg / 360) + 1 + shift, 7)
}

// ---------------------------------------------------------------------------------------------------
// Root finding (panchanga §9.1; astro-core §7.1 stations)
// ---------------------------------------------------------------------------------------------------

export class NoBracketError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'NoBracketError'
  }
}

/** Default refinement tolerance: 0.01 s (panchanga §9.1). */
export const ROOT_TOL_DAYS = 0.01 / 86400

/**
 * Bisection on [a, b] for a function with g(a) < 0 ≤ g(b); returns the first instant with g ≥ 0, to
 * `tolDays` (panchanga §9.1 refine loop; returns b).
 */
export function bisectRising(g: (t: number) => number, a0: number, b0: number, tolDays = ROOT_TOL_DAYS): number {
  let a = a0
  let b = b0
  if (!(g(a) < 0) || !(g(b) >= 0)) throw new NoBracketError('bisectRising: invalid bracket')
  let guard = 0
  while ((b - a) > tolDays) {
    const m = (a + b) / 2
    if (m <= a || m >= b) break // float resolution reached
    if (g(m) < 0) a = m
    else b = m
    if (++guard > 200) break
  }
  return b
}

/**
 * First t > t0 at which the (strictly increasing, unwrapped mod 360) angle function f reaches `target`
 * (panchanga §9.1 transitionAfter). `stepDays` must keep |Δf| per step < 180°.
 */
export function transitionAfter(
  f: (t: number) => number,
  target: number,
  t0: number,
  stepDays: number,
  tolDays = ROOT_TOL_DAYS,
): number {
  const g = (t: number): number => wrap180(f(t) - target)
  let a = t0
  let ga = g(a)
  if (ga === 0) {
    // spec panchanga §9.1: an exact hit at t0 belongs to the later element; search the next crossing.
    a = t0 + 1e-9
    ga = g(a)
  }
  for (let i = 0; i < 200; i++) {
    const b = a + stepDays
    const gb = g(b)
    if (ga < 0 && gb >= 0) return bisectRising(g, a, b, tolDays)
    a = b
    ga = gb
  }
  throw new NoBracketError(`transitionAfter: no crossing of ${target} within 200 steps after ${t0}`)
}

/**
 * Last t ≤ t0 at which f crossed `target` (panchanga §9.1 transitionBefore, mirror image): returns the first
 * instant at which g ≥ 0 for the crossing at or before t0.
 */
export function transitionBefore(
  f: (t: number) => number,
  target: number,
  t0: number,
  stepDays: number,
  tolDays = ROOT_TOL_DAYS,
): number {
  const g = (t: number): number => wrap180(f(t) - target)
  let b = t0
  let gb = g(b)
  for (let i = 0; i < 200; i++) {
    const a = b - stepDays
    const ga = g(a)
    if (ga < 0 && gb >= 0) return bisectRising(g, a, b, tolDays)
    b = a
    gb = ga
  }
  throw new NoBracketError(`transitionBefore: no crossing of ${target} within 200 steps before ${t0}`)
}

/**
 * Generic sign-change root of a continuous function g on [a, b] with g(a)·g(b) ≤ 0 (bisection, tolerance in days).
 * Returns the midpoint of the final bracket. Used for stations (speed = 0, astro-core §7.1) and conjunctions.
 */
export function findRoot(g: (t: number) => number, a0: number, b0: number, tolDays = ROOT_TOL_DAYS): number {
  let a = a0
  let b = b0
  let ga = g(a)
  const gb = g(b)
  if (ga === 0) return a
  if (gb === 0) return b
  if (Math.sign(ga) === Math.sign(gb)) throw new NoBracketError('findRoot: endpoints have the same sign')
  let guard = 0
  while (b - a > tolDays) {
    const m = (a + b) / 2
    if (m <= a || m >= b) break
    const gm = g(m)
    if (gm === 0) return m
    if (Math.sign(gm) === Math.sign(ga)) {
      a = m
      ga = gm
    } else {
      b = m
    }
    if (++guard > 200) break
  }
  return (a + b) / 2
}

/**
 * Scan [t0, t1] in `stepDays` steps for sign changes of g and refine each with `findRoot`.
 * Returns all roots in ascending order.
 */
export function findRootsInRange(
  g: (t: number) => number,
  t0: number,
  t1: number,
  stepDays: number,
  tolDays = ROOT_TOL_DAYS,
): number[] {
  const roots: number[] = []
  let a = t0
  let ga = g(a)
  while (a < t1) {
    const b = Math.min(a + stepDays, t1)
    const gb = g(b)
    if (ga === 0) roots.push(a)
    else if (gb !== 0 && Math.sign(ga) !== Math.sign(gb)) roots.push(findRoot(g, a, b, tolDays))
    a = b
    ga = gb
  }
  return roots
}
