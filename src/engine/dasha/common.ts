/**
 * Common dasha machinery (docs/spec/dashas.md §0.2, §1). Pure: no Swiss Ephemeris import. Ephemeris-dependent
 * options (`dasha.balanceMethod = "time"`, `dasha.yearLength = "trueSolarSidereal"`, the Lagna seed's sensitivity)
 * receive their Moon/Sun/Lagna functions through the injected `DashaEphemeris` interface (see ./ephemerisProvider.ts
 * for the SE-backed one).
 */
import type {
  CalcSettings,
  ChartWarning,
  DashaCalendarZone,
  DashaKey,
  DashaPeriod,
  DashaSystem,
  DashaYearLength,
  JdUt,
} from '@shared/types'
import { effectiveYearLength, yearDaysOf } from '@shared/settings/dasha'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { norm, signedDiff } from '@engine/math'
import { DashaError } from './errors'
import { type CalendarYearModel, makeCalendarYearModel } from './calendarYear'

export { DashaError }

// ---------------------------------------------------------------------------------------------------
// Injected ephemeris
// ---------------------------------------------------------------------------------------------------

/** Sidereal longitude (deg) and longitude speed (deg/day) of a body at an instant. */
export interface LonSpeed {
  lon: number
  speed: number
}

/**
 * Moon/Sun sidereal positions as functions of time (geocentric, apparent, `SEFLG_SIDEREAL`, ayanamsa per settings;
 * under TRUE_CITRA, TRUE_REVATI and TRUE_PUSHYA the tropical position less the ayanāṃśa taken with `SEFLG_NOGDEFL`,
 * without `SEFLG_SIDEREAL`: astro-core §2.2.1, Port-C ruling C1; dashas preamble). Needed only for `balanceMethod = "time"` (Moon) and `yearLength = "trueSolarSidereal"` (Sun).
 */
export interface DashaEphemeris {
  moon(jdUt: JdUt): LonSpeed
  sun(jdUt: JdUt): LonSpeed
  /**
   * Sidereal Lagna longitude (deg) at an instant for the chart's observer; used only for the Lagna seed's sensitivity
   * (dashas §1.8). Absent when no observer position is known (the sensitivity is then null for that seed).
   */
  lagna?(jdUt: JdUt): number
}

// ---------------------------------------------------------------------------------------------------
// Nakshatra index and elapsed fraction (spec dashas §0.2, exact-first form, no epsilon)
// ---------------------------------------------------------------------------------------------------

export interface NakFraction {
  /** 0 = Ashwini … 26 = Revati */
  nak: number
  /** elapsed fraction of the nakshatra, [0, 1) */
  frac: number
}

/**
 * spec dashas §0.2: q = norm(λ)·27/360 (multiply FIRST), nak = floor(q), clamp 26, frac = q − nak.
 * A longitude exactly on a nakshatra start belongs to the later nakshatra with frac = 0.
 */
export function nakshatraFraction(lon: number): NakFraction {
  const q = (norm(lon) * 27) / 360 // spec dashas §0.2: multiply first; never λ / (360/27)
  let nak = Math.floor(q)
  if (nak > 26) nak = 26 // spec dashas §0.2: defensive, cannot occur after norm()
  const frac = q - nak
  return { nak, frac }
}

// ---------------------------------------------------------------------------------------------------
// Year length and the boundary-instant model (spec dashas §1.2)
// ---------------------------------------------------------------------------------------------------

/** Mean sidereal year used to seed the true-solar-return Newton iteration (spec dashas §1.2). */
export const SIDEREAL_YEAR_DAYS = 365.256363004

export interface DashaContext {
  system: DashaSystem
  jdBirthUt: JdUt
  settings: CalcSettings
  /** The system's effective year length (dashas §1.2.3: `chara.yearLength` for Chara, else `dasha.yearLength`). */
  yearLength: DashaYearLength
  /**
   * Days per year (spec dashas §1.2 table): the boundary step of the linear lengths; for trueSolarSidereal the sidereal
   * mean and for calendarYear the Gregorian mean (display only, §1.7).
   */
  yearDays: number
  /**
   * The non-linear year lengths (dashas §1.2 "Year offsets"): maps an offset of Y years from birth to an instant.
   * `trueSolarSidereal`: the instant at which the sidereal Sun has advanced 360·Y degrees since birth (§1.2.1); a
   * `null` result = the instant lies outside the usable ephemeris range (Review log R1). `calendarYear`: §1.2.2,
   * never null. `null` (no function) for the linear year models.
   */
  instant: ((yearsFromBirth: number) => JdUt | null) | null
  /** `calendarYear` only: the anniversary model (§1.2.2); null otherwise. */
  calendar: CalendarYearModel | null
  /** MDs omitted by layoutMahadashas because a boundary is outside the ephemeris range (before / after birth). */
  omitted: { before: number; after: number }
  /** Configured maximum levels for this system. */
  maxLevels: number
}

/**
 * spec dashas §1.2 `trueSolarSidereal`: instant(Y) = the t with A(t) = 360·Y, A = unwrapped sidereal Sun advance
 * since birth. Newton t ← t − (A(t) − 360Y)/λ̇_SU(t), start t0 = jdBirthUt + Y·365.256363004, stop |Δt| < 1e-7 d.
 * The start guess is within about ±4 d (< 4° of solar motion) of the root, so the unwrapped advance equals
 * 360·Y + signedDiff(λ_SU(t), λ_SU(birth) + 360·Y) near the root (the Sun never retrogrades).
 */
export function makeTrueSolarInstant(jdBirthUt: JdUt, eph: DashaEphemeris): (y: number) => JdUt | null {
  const lon0 = eph.sun(jdBirthUt).lon
  const cache = new Map<number, JdUt>()
  return (y: number): JdUt | null => {
    if (y === 0) return jdBirthUt
    const hit = cache.get(y)
    if (hit !== undefined) return hit
    // Target longitude: add only the fractional part of Y to keep precision (360·integer is a no-op mod 360).
    const target = norm(lon0 + 360 * (y - Math.floor(y)))
    let t = jdBirthUt + y * SIDEREAL_YEAR_DAYS
    // dashas §1.2 Review log R1: the root and every Newton iterate lie within TRUE_SOLAR_MARGIN_DAYS of t0. If that
    // span leaves the usable ephemeris range (astro-core §1.3), the boundary cannot be computed: null, never a
    // substitute value.
    if (t - TRUE_SOLAR_MARGIN_DAYS < JD_UT_MIN || t + TRUE_SOLAR_MARGIN_DAYS > JD_UT_MAX) return null
    let converged = false
    for (let i = 0; i < 50; i++) {
      const p = eph.sun(t)
      if (!(p.speed > 0)) throw new DashaError('INTERNAL', `trueSolarSidereal: Sun speed ${p.speed} <= 0 at JD ${t}`)
      const dt = -signedDiff(p.lon, target) / p.speed
      t += dt
      if (Math.abs(dt) < 1e-7) {
        converged = true
        break
      }
    }
    if (!converged) throw new DashaError('INTERNAL', `trueSolarSidereal: Newton did not converge for Y = ${y}`)
    cache.set(y, t)
    return t
  }
}

/** Half-width of the span around jdBirthUt + Y·365.256363004 that the true-solar Newton iteration may evaluate. */
export const TRUE_SOLAR_MARGIN_DAYS = 10

/**
 * Builds the per-system context (effective year length, boundary model, level limit). `calendarZone` is required when
 * the system's effective year length is `calendarYear` (dashas §1.2.2) and ignored otherwise.
 */
export function makeContext(
  system: DashaSystem,
  jdBirthUt: JdUt,
  settings: CalcSettings,
  eph: DashaEphemeris | undefined,
  calendarZone?: DashaCalendarZone,
): DashaContext {
  if (!Number.isFinite(jdBirthUt)) throw new DashaError('INVALID_INPUT', `jdBirthUt must be finite, got ${jdBirthUt}`)
  const yearLength = effectiveYearLength(settings, system) // spec dashas §1.2.3
  const yearDays = yearDaysOf(yearLength, settings.dasha.dasha.customYearDays) // spec dashas §1.2
  if (!(yearDays > 0) || !Number.isFinite(yearDays)) throw new DashaError('INVALID_INPUT', `invalid dasha year length ${yearDays}`)
  let instant: DashaContext['instant'] = null
  let calendar: CalendarYearModel | null = null
  if (yearLength === 'trueSolarSidereal') {
    if (eph === undefined) {
      throw new DashaError('INVALID_INPUT', 'dasha.yearLength = trueSolarSidereal needs the Sun ephemeris (DashaEphemeris)')
    }
    instant = makeTrueSolarInstant(jdBirthUt, eph)
  } else if (yearLength === 'calendarYear') {
    if (calendarZone === undefined) {
      throw new DashaError('INVALID_INPUT', `${system}: yearLength = calendarYear needs the chart's calendar zone (dashas §1.2.2)`)
    }
    calendar = makeCalendarYearModel(jdBirthUt, calendarZone)
    instant = calendar.instant
  }
  return {
    system,
    jdBirthUt,
    settings,
    yearLength,
    yearDays,
    instant,
    calendar,
    maxLevels: maxLevelsOf(system, settings),
    omitted: { before: 0, after: 0 },
  }
}

/** Configured maximum levels per system (spec dashas §0.3). */
export function maxLevelsOf(system: DashaSystem, s: CalcSettings): number {
  switch (system) {
    case 'vimshottari':
      return s.dasha.vimshottari.levels
    case 'yogini':
      return s.dasha.yogini.levels
    case 'ashtottari':
      return s.dasha.ashtottari.levels
    case 'chara':
      return s.dasha.chara.levels
  }
}

// ---------------------------------------------------------------------------------------------------
// Mahadasha sequence (spec dashas §1.4, §1.5, §2.2)
// ---------------------------------------------------------------------------------------------------

export interface MdSpec {
  key: DashaKey
  years: number
  cycle: number
  /** Yogini only. */
  planet?: DashaPeriod['planet']
}

/**
 * Lays out consecutive mahadashas starting `startYears` (≤ 0) years from birth.
 * - Linear year models (spec dashas §2.2): t = jdBirthUt − (elapsed × years) × yd, then `end = t + years × yd`
 *   (running float sum, V-23(e)); the caller passes `startJd` evaluated left to right.
 * - trueSolarSidereal (spec dashas §1.2): each boundary is instant(Y_b), Y_b = the linear offset in years.
 * `next(i)` yields the i-th MD; generation stops after the first MD whose end offset ≥ maxAgeYears (spec dashas
 * §1.5). [IMPL] The stop test is made on the year offsets (exact integer sums when elapsed = 0, so exactly 9
 * Vimshottari MDs result, as §1.5 requires) rather than on float JD sums that can miss the limit by an ulp.
 */
export function layoutMahadashas(
  ctx: DashaContext,
  startYears: number,
  startJd: JdUt,
  next: (i: number) => MdSpec | null,
  stop: (endYears: number, i: number) => boolean,
): DashaPeriod[] {
  const out: DashaPeriod[] = []
  let y = startYears
  let t: JdUt | null = ctx.instant === null ? startJd : ctx.instant(startYears)
  for (let i = 0; i < 100000; i++) {
    const md = next(i)
    if (md === null) break
    const endY = y + md.years
    let end: JdUt | null
    if (ctx.instant === null) {
      if (t === null) throw new DashaError('INTERNAL', 'layoutMahadashas: linear boundary is null')
      end = t + md.years * ctx.yearDays
    } else {
      end = md.years === 0 ? t : ctx.instant(endY)
    }
    // dashas §1.2 Review log R1 (trueSolarSidereal only): an MD with a boundary outside the ephemeris range is
    // omitted (counted for the DASHA_RANGE_LIMITED warning); the kept MDs are unchanged and stay contiguous.
    if (t !== null && end !== null) out.push(makePeriod(ctx, 1, md.key, [md.key], t, end, y, endY, md.cycle, md.years === 0, md.planet))
    else if (y < 0) ctx.omitted.before++
    else ctx.omitted.after++
    y = endY
    t = end
    if (stop(endY, i)) return out
  }
  return out
}

/** dashas §1.2 Review log R1: warning for MDs omitted because a true-solar boundary is outside 1800–2399. */
export function rangeLimitedWarning(ctx: DashaContext): ChartWarning | null {
  const { before, after } = ctx.omitted
  if (before === 0 && after === 0) return null
  const parts: string[] = []
  if (before > 0) parts.push(`${before} before 1800-01-01`)
  if (after > 0) parts.push(`${after} after 2399-12-31`)
  return {
    code: 'DASHA_RANGE_LIMITED',
    severity: 'warning',
    message: `True solar (sidereal) daśā years need the Sun ephemeris at every boundary; ${parts.join(' and ')} mahādaśā(s) fall outside the ephemeris range and are not shown. Choose another daśā year length for the full timeline.`,
    source: 'dashas §1.2; astro-core §1.3',
  }
}

export function makePeriod(
  ctx: DashaContext,
  level: number,
  key: DashaKey,
  path: DashaKey[],
  start: JdUt,
  end: JdUt,
  startY: number,
  endY: number,
  cycle: number | undefined,
  zeroLength: boolean,
  planet: DashaPeriod['planet'],
): DashaPeriod {
  const p: DashaPeriod = {
    system: ctx.system,
    level,
    key,
    path,
    startJdUt: start,
    endJdUt: end,
    beforeBirth: end <= ctx.jdBirthUt, // spec dashas §1.4, §0.5
    startYearsFromBirth: startY,
    endYearsFromBirth: endY,
  }
  if (cycle !== undefined) p.cycle = cycle
  if (zeroLength) p.zeroLength = true
  if (planet !== undefined) p.planet = planet
  return p
}

// ---------------------------------------------------------------------------------------------------
// Subdivision (spec dashas §1.1)
// ---------------------------------------------------------------------------------------------------

export interface ChildSpec {
  key: DashaKey
  /** weight: years of the ruler (proportional) or 1 (equal split) */
  weight: number
  planet?: DashaPeriod['planet']
}

/**
 * spec dashas §1.1 subdivide: child boundary i = parentStart + D × cum_i / total, cum_i = integer cumulative weight,
 * evaluated `(D * cum) / total`; the first child starts at parentStart and the last ends exactly at parentEnd.
 * D is the parent duration in days, never recomputed from years. For trueSolarSidereal the same formula is applied
 * to the year offsets and each interior boundary is mapped through instant() (spec dashas §1.2).
 * Equal splits (Yogini `equal`, Chara ADs/PDs: boundaries parentStart + D·i/n) are the special case weight = 1.
 */
export function subdivide(ctx: DashaContext, parent: DashaPeriod, children: readonly ChildSpec[], total: number): DashaPeriod[] {
  const n = children.length
  const D = parent.endJdUt - parent.startJdUt
  const DY = parent.endYearsFromBirth - parent.startYearsFromBirth
  const bJd: number[] = [parent.startJdUt]
  const bY: number[] = [parent.startYearsFromBirth]
  const zero = parent.zeroLength === true
  let cum = 0
  for (let i = 0; i < n; i++) {
    const c = children[i]
    if (c === undefined) throw new DashaError('INTERNAL', 'subdivide: missing child')
    cum += c.weight
    if (i === n - 1) {
      if (cum !== total) throw new DashaError('INTERNAL', `subdivide: weights sum ${cum} != total ${total}`)
      bJd.push(parent.endJdUt)
      bY.push(parent.endYearsFromBirth)
    } else {
      const y = parent.startYearsFromBirth + (DY * cum) / total
      bY.push(y)
      // A zero-length parent (chara 0-year MD, dashas §5.4) has zero-length children: every boundary is its start,
      // as layoutMahadashas does for a 0-year MD (no instant() call that could drift by an ulp).
      let b: JdUt | null = zero ? parent.startJdUt : ctx.instant === null ? parent.startJdUt + (D * cum) / total : ctx.instant(y)
      // A kept parent lies inside the ephemeris range, so its interior boundaries do too (dashas §1.2 Review log R1).
      if (b === null) b = outOfRangeChild(parent)
      bJd.push(b)
    }
  }
  const out: DashaPeriod[] = []
  for (let i = 0; i < n; i++) {
    const c = children[i] as ChildSpec
    const s = bJd[i] as number
    const e = bJd[i + 1] as number
    out.push(
      makePeriod(ctx, parent.level + 1, c.key, [...parent.path, c.key], s, e, bY[i] as number, bY[i + 1] as number, parent.cycle, zero, c.planet),
    )
  }
  return out
}

function outOfRangeChild(parent: DashaPeriod): never {
  throw new DashaError('INTERNAL', `subdivide: a boundary inside ${parent.path.join('/')} is outside the ephemeris range`)
}

/** Rotate a cyclic list so that it starts at index k0 (spec dashas §1.1 `order[(k0 + i) mod len]`). */
export function rotate<T>(order: readonly T[], k0: number): T[] {
  const n = order.length
  const out: T[] = []
  for (let i = 0; i < n; i++) {
    const v = order[(((k0 + i) % n) + n) % n]
    if (v === undefined) throw new DashaError('INTERNAL', 'rotate: index out of range')
    out.push(v)
  }
  return out
}

export function indexOrThrow<T>(order: readonly T[], v: T, what: string): number {
  const k = order.indexOf(v)
  if (k < 0) throw new DashaError('INVALID_INPUT', `${what}: unknown key ${String(v)}`)
  return k
}

/** Recursively expand `parents` by `depth` levels with the system-specific `childrenOf` rule. */
export function expandRecursive(
  ctx: DashaContext,
  parents: DashaPeriod[],
  depth: number,
  childrenOf: (parent: DashaPeriod) => { children: ChildSpec[]; total: number } | null,
): void {
  if (depth <= 0) return
  for (const p of parents) {
    if (p.level >= ctx.maxLevels) continue
    const spec = childrenOf(p)
    if (spec === null) {
      p.children = []
      continue
    }
    const kids = subdivide(ctx, p, spec.children, spec.total)
    p.children = kids
    expandRecursive(ctx, kids, depth - 1, childrenOf)
  }
}

// ---------------------------------------------------------------------------------------------------
// Warnings shared by the systems
// ---------------------------------------------------------------------------------------------------

/**
 * Year-model warnings of a tree: DASHA_RANGE_LIMITED (trueSolarSidereal MDs omitted, Review log R1) and the UNVERIFIED
 * sub-year rule of the two non-linear year lengths (dashas §8 items 3 and 15).
 */
export function yearModelWarnings(ctx: DashaContext, warnings: ChartWarning[]): void {
  const limited = rangeLimitedWarning(ctx)
  if (limited !== null) warnings.push(limited)
  if (ctx.yearLength === 'trueSolarSidereal') {
    warnings.push({
      code: 'UNVERIFIED_RULE',
      severity: 'info',
      message: 'True solar (sidereal) daśā years: sub-period boundaries use Sun-longitude proportional subdivision (UNVERIFIED).',
      source: 'dashas §1.2',
    })
  }
  if (ctx.yearLength === 'calendarYear') {
    warnings.push({
      code: 'UNVERIFIED_RULE',
      severity: 'info',
      message:
        'Calendar-year daśā years: whole years fall on the birth anniversary; boundaries inside a year are linear fractions of that civil year (UNVERIFIED).',
      source: 'dashas §1.2.2, §8 item 15',
    })
  }
}

// ---------------------------------------------------------------------------------------------------
// Duration display helper (spec dashas §1.7)
// ---------------------------------------------------------------------------------------------------

/**
 * spec dashas §1.7 [IMPL]: Y = floor(B); r = (B − Y) × 12; M = floor(r); D = (r − M) × (yearDays / 12) (fractional
 * days), without the display epsilon. With savana (360) this is the classical 12 × 30-day convention. Display uses
 * `ymdFromYears` (src/shared/format.ts), which adds the epsilon and truncates the days: display §9.6.1 "Period
 * durations (daśā years)".
 */
export function yearsToYmd(years: number, yearDays: number): { years: number; months: number; days: number } {
  const Y = Math.floor(years)
  const r = (years - Y) * 12
  const M = Math.floor(r)
  return { years: Y, months: M, days: (r - M) * (yearDays / 12) }
}
