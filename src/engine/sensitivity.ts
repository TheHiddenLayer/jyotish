/**
 * Birth-time sensitivity in time units: astro-core §1.4.1–§1.4.14, vargas §1.3 (plan E12; D36 opt-in, D37). W1 owner E12.
 *
 * For each discrete fact — the Lagna in every varga the chart computes, the Moon's sign, nakṣatra and pada, and the vāra —
 * the engine reports, on the integer-millisecond grid `jd(k) = jdUt + k / 86400000` (§1.4.3):
 * - the stability window `[prevMs, nextMs)` of the birth's value (Lagna horizon ±6 h, Moon ±36 h, vāra unbounded);
 * - every change inside the uncertainty window `(−U, +U]` (at most MAX_WINDOW_CHANGES, else null);
 * - a status (`stable`, `unstable`, `belowResolution`), and the §1.4.8 warnings;
 * - every edge's clock label (§1.4.7): the birthplace clock's reading at that instant, including any clock change
 *   (a DST change, the end of an LMT era) between the birth and the edge.
 *
 * Every edge is a boundary of the fact's own classification `c(k)` (INV-059, CAN-066): the search finds where the
 * longitude crosses the next sign-change edge (vargas §1.3) with a safeguarded secant on the grid, then snaps on `c`
 * itself (§1.4.5 step 5). `c` is always the chart's own function: `lagnaAndMc` + `vargaSign` for the Lagna,
 * `siderealPosition` + `signIndex` / `nakshatraOf` for the Moon, `vedicDayWithIndex` + `varaOfDay` with the clock's
 * date-line shift at each sunrise for the vāra (§1.4.5 "Vāra", unknown-time UT-10.7).
 *
 * The result is metadata (§1.4.1): it changes no other chart value and enters no cache key.
 *
 * Wave 2A (owner IR-BT, docs/spec/redesign/IR-BT.md): each change of a `lagna` fact carries the part names on either
 * side (BT2, §3), the grahas' varga-sign changes inside (−U, U] are `vargaCells` (VA1, §5), and the facts' changes
 * over a wider window W with a cap of 64 come from the same code path as the chart's own (BT1's core, §2, §8).
 */
import type {
  CalcSettings,
  ChartInput,
  ChartResult,
  ChartWarning,
  GeoPosition,
  JdUt,
  PlanetId,
  SensitivityChange,
  SensitivityFact,
  SensitivityFactKind,
  SensitivityResult,
  SensitivityStatus,
  SensitivityWarningCode,
  VargaKey,
  VedicDay,
} from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { nearestEdge, spanText, uncertaintySpanText } from '@shared/astro/sensitivity'
import { canonicalSunrise, lagnaAndMc, siderealPosition, sunriseWindowOf, trueObliquity, varaOfDay } from './ephemeris'
import { arc, dateLineShift, mod, nakshatraOf, partIndex, placeGeo, signIndex, splitLongitude, wrap180 } from './math'
import { effectiveOffsetFn, ianaZone, TimeError, wallMs } from './time'
import { utcMsOfJdUt } from './time/civil'
import { ALL_VARGA_KEYS, D30_EVEN, D30_ODD, d30Segment, vargaPosition, vargaSign } from './vargas'
import { vedicDayAt, vedicDayWithIndex } from './vedicDay'
import type { BaseChart, ChartContext, ResolvedTime } from './chart'

// ---------------------------------------------------------------------------------------------------
// Constants (astro-core §1.4.3, §1.4.4, §1.4.8)
// ---------------------------------------------------------------------------------------------------

/** §1.4.3: a fact with more changes than this inside the window lists `changes: null`. */
export const MAX_WINDOW_CHANGES = 16
/** §1.4.3: the Lagna horizon H (6 h), for every varga. */
export const LAGNA_HORIZON_MS = 21_600_000
/** §1.4.3: the Moon horizon H (36 h), longer than the longest nakṣatra. */
export const MOON_HORIZON_MS = 129_600_000
/** §1.4.4: Lagna facts are computed iff `|lat| + ε_true < 89.99°`. */
export const POLAR_LAGNA_LIMIT_DEG = 89.99
/** §1.4.8: the `source` of every sensitivity warning. */
export const SENSITIVITY_WARNING_SOURCE = 'astro-core §1.4.8'
/** §1.4.2: the intake presets a chart's `timeAccuracyMin` may take. */
const TIME_ACCURACY_MIN: readonly number[] = [0, 5, 15, 30, 60]

const MS_PER_DAY = 86_400_000
/** Extra reach of a longitude search beyond its limit, so the classification snap can settle at the limit itself. */
const SEARCH_MARGIN_MS = 2
/** The snap (§1.4.5 step 5) moves a few ms at most; this many steps can only be a defect. */
const SNAP_GUARD = 100_000

/** §1.4.3: `jd(k) = jdUt + k / 86400000`, exactly this expression (the quotient first, then the sum). */
export function jdAtMs(jdUt: number, k: number): number {
  return jdUt + k / MS_PER_DAY
}

/** The smallest grid instant k with `jd(k) ≥ x` (§1.4.5 "Vāra"). */
function gridCeil(jdUt: number, x: number): number {
  let k = Math.ceil((x - jdUt) * MS_PER_DAY)
  while (jdAtMs(jdUt, k - 1) >= x) k--
  while (jdAtMs(jdUt, k) < x) k++
  return k
}

function snapFailed(what: string): never {
  throw new Error(`sensitivity: the ${what} snap did not settle (astro-core §1.4.5)`)
}

// ---------------------------------------------------------------------------------------------------
// The tracks: c(k) and the two edge searches of one fact (astro-core §1.4.3, §1.4.5)
// ---------------------------------------------------------------------------------------------------

/** One fact's classification on the grid and its edge searches (astro-core §1.4.3). */
export interface FactTrack {
  /** `c(k)`: the fact's value at grid instant k (null only for the vāra on a polar day without a sunrise). */
  value(k: number): number | null
  /** The first `k > k0` with `c(k) ≠ c(k0)`, when it is `≤ kMax`; else null. */
  next(k0: number, kMax: number): number | null
  /**
   * The first instant of the run of `c(k0)` that contains k0: the smallest `k ≤ k0` with `c(j) = c(k0)` on `[k, k0]`,
   * when the last instant of the previous value, `k − 1`, is `≥ kMin`; else null.
   */
  prev(k0: number, kMin: number): number | null
}

/** A longitude on the grid, memoised by k (one per quantity: every varga shares the Lagna's evaluations). */
class LongitudeGrid {
  private readonly memo = new Map<number, number>()
  constructor(
    private readonly jdUt: number,
    private readonly lonAt: (jd: number) => number,
  ) {}
  at(k: number): number {
    let v = this.memo.get(k)
    if (v === undefined) {
      v = this.lonAt(jdAtMs(this.jdUt, k))
      this.memo.set(k, v)
    }
    return v
  }
}

/**
 * The parts of a classification around the zodiac (§1.4.5 step 1): `count` parts, part g starting at `start(g)`, with
 * value `valueOf(g)`. `partOf(lon)` uses the classification's own integer arithmetic, never a float comparison with a
 * part start.
 */
interface Partition {
  count: number
  partOf(lon: number): number
  start(g: number): number
  valueOf(g: number): number
}

/**
 * The smallest integer t in [1, T] with `hit(F(t))`, where F is the arc progressed from the search start (F(0) = 0,
 * increasing in t, below 360° on [0, T]) and `hit(f)` is `f ≥ d`, or `f > d` when `strict`. Null when `F(T)` is no hit.
 * Safeguarded secant on the grid: a secant step from the last two points when it lands inside the bracket, regula falsi
 * on the bracket otherwise, and bisection when the bracket has not halved for two steps.
 */
function reach(F: (t: number) => number, d: number, strict: boolean, T: number, tGuess: number): number | null {
  if (!(T >= 1)) return null
  const hit = (f: number): boolean => (strict ? f > d : f >= d)
  if (hit(0)) return 1 // only for d = 0 non-strict: the start is already at the edge, the next instant is past it
  const fT = F(T)
  if (!hit(fT)) return null
  let lo = 0
  let gLo = -d
  let hi = T
  let gHi = fT - d
  // The last two evaluated points, for the secant: the start, then each probe.
  let a: number
  let ga: number
  let b = 0
  let gb = gLo
  let width = T
  let stall = 0
  let t = Math.min(Math.max(Math.ceil(tGuess), 1), T)
  for (let iter = 0; hi - lo > 1; iter++) {
    if (iter > 200) snapFailed('longitude search')
    if (!(t > lo && t < hi)) t = lo + Math.floor((hi - lo) / 2)
    const f = F(t)
    const g = f - d
    if (hit(f)) {
      hi = t
      gHi = g
    } else {
      lo = t
      gLo = g
    }
    a = b
    ga = gb
    b = t
    gb = g
    const w = hi - lo
    if (w <= 1) break
    stall = w > width / 2 ? stall + 1 : 0
    width = w
    let x = Number.NaN
    if (stall >= 2) {
      stall = 0
    } else {
      if (gb !== ga) x = b - (gb * (b - a)) / (gb - ga)
      if (!(x > lo && x < hi) && gHi !== gLo) x = lo + ((hi - lo) * -gLo) / (gHi - gLo)
    }
    t = x > lo && x < hi ? Math.ceil(x) : lo + Math.floor(w / 2)
    if (t >= hi) t = hi - 1
    if (t <= lo) t = lo + 1
  }
  return hi
}

/**
 * A fact whose longitude only moves forward (§1.4.4: the Lagna below the polar limit, and the Moon): its value can
 * change only where the longitude crosses the start of a part whose value differs from the preceding part's (vargas
 * §1.3 "sign-change edges").
 */
class MonotoneTrack implements FactTrack {
  constructor(
    private readonly lon: LongitudeGrid,
    private readonly part: Partition,
    private readonly classify: (lon: number) => number,
    /** Nominal motion in degrees per ms (first probe of a search only). */
    private readonly rate: number,
  ) {}

  value(k: number): number {
    return this.classify(this.lon.at(k))
  }

  next(k0: number, kMax: number): number | null {
    const lon0 = this.lon.at(k0)
    const v = this.classify(lon0)
    const n = this.part.count
    // §1.4.5 step 2: the first part ahead whose value is not v.
    let g = this.part.partOf(lon0)
    let i = 0
    do {
      g = (g + 1) % n
      i++
    } while (this.part.valueOf(g) === v && i < n)
    if (i >= n) return null // a constant classification has no edge
    let d = arc(lon0, this.part.start(g))
    if (d > 180) d = 0 // λ0 already at or past the edge by float rounding: the snap below settles it
    const t = reach((s) => arc(lon0, this.lon.at(k0 + s)), d, false, kMax + SEARCH_MARGIN_MS - k0, d / this.rate)
    if (t === null) return null
    // §1.4.5 step 5: snap on c itself.
    let k = k0 + t
    let guard = 0
    while (k - 1 > k0 && this.value(k - 1) !== v) {
      if (++guard > SNAP_GUARD) snapFailed('forward')
      k--
    }
    while (this.value(k) === v) {
      if (++guard > SNAP_GUARD) snapFailed('forward')
      k++
    }
    return k <= kMax ? k : null
  }

  prev(k0: number, kMin: number): number | null {
    const lon0 = this.lon.at(k0)
    const v = this.classify(lon0)
    const n = this.part.count
    // §1.4.5 "Backward": the start of the run of parts with value v that contains λ0.
    let g = this.part.partOf(lon0)
    let i = 0
    while (i < n) {
      const gp = (g - 1 + n) % n
      if (this.part.valueOf(gp) !== v) break
      g = gp
      i++
    }
    if (i >= n) return null
    let d = arc(this.part.start(g), lon0)
    if (d > 180) d = 0
    const t = reach((s) => arc(this.lon.at(k0 - s), lon0), d, true, k0 - (kMin - SEARCH_MARGIN_MS), d / this.rate)
    if (t === null) return null
    // k0 − t is the first instant (going back) before the run; snap on c.
    let k = k0 - t + 1
    let guard = 0
    while (this.value(k - 1) === v) {
      if (++guard > SNAP_GUARD) snapFailed('backward')
      k--
    }
    while (this.value(k) !== v) {
      if (++guard > SNAP_GUARD || k >= k0) snapFailed('backward')
      k++
    }
    return k - 1 >= kMin ? k : null
  }
}

/** vargas §1.3: the parts of varga V under the chart's methods (the five unequal D30 segments, else N equal parts). */
function vargaPartition(key: VargaKey, settings: CalcSettings, lon0: number): Partition {
  // The classification itself says which partition it uses: D30 under its default method has 5 parts per sign.
  const perSign = vargaPosition(lon0, key, settings).partCount
  const unequal = key === 'D30' && perSign === 5
  const segs = (s: number): typeof D30_ODD => (s % 2 === 0 ? D30_ODD : D30_EVEN)
  const segLo = (s: number, p: number): number => {
    const seg = segs(s)[p]
    if (seg === undefined) throw new RangeError(`sensitivity: D30 segment ${p} out of range`)
    return seg.lo
  }
  const segHi = (s: number, p: number): number => {
    const seg = segs(s)[p]
    if (seg === undefined) throw new RangeError(`sensitivity: D30 segment ${p} out of range`)
    return seg.hi
  }
  const startInSign = (s: number, p: number): number => (unequal ? segLo(s, p) : (30 * p) / perSign)
  const midInSign = (s: number, p: number): number => (unequal ? (segLo(s, p) + segHi(s, p)) / 2 : (30 * (p + 0.5)) / perSign)
  const values = new Map<number, number>()
  return {
    count: 12 * perSign,
    partOf(lon) {
      const { sign, deg } = splitLongitude(lon)
      return sign * perSign + (unequal ? d30Segment(sign, deg).index : partIndex(deg, perSign))
    },
    start(g) {
      const s = Math.floor(g / perSign)
      return 30 * s + startInSign(s, g - s * perSign)
    },
    valueOf(g) {
      let v = values.get(g)
      if (v === undefined) {
        // The part's sign, read by the classification at the part's middle (far from either edge).
        const s = Math.floor(g / perSign)
        v = vargaSign(30 * s + midInSign(s, g - s * perSign), key, settings)
        values.set(g, v)
      }
      return v
    },
  }
}

/** §1.4.5 step 1: the Moon's equal partitions (12 signs, 27 nakṣatras, 108 padas); each part's value is its index. */
function equalPartition(count: number, span: (g: number) => number, partOf: (lon: number) => number): Partition {
  return { count, partOf, start: span, valueOf: (g) => g }
}

/** The ingredients every track of one chart shares. */
export interface SensitivityBase {
  jdUt: number
  geo: GeoPosition
  settings: CalcSettings
}

/** The Lagna on the grid: the §5.1 Lagna (`houses_ex2`, sidereal, the chart's ayanamsa and place). */
function lagnaGrid(base: SensitivityBase): LongitudeGrid {
  return new LongitudeGrid(base.jdUt, (jd) => lagnaAndMc(jd, base.geo, base.settings).lagna)
}

/** The Moon on the grid: the chart's own Moon (`bodies.Mo.lon`; topocentric iff `core.positions.topocentric`). */
function moonGrid(base: SensitivityBase): LongitudeGrid {
  return new LongitudeGrid(base.jdUt, (jd) => siderealPosition(jd, 'Mo', base.settings, base.geo).lon)
}

/** Degrees per ms of a grid quantity around k = 0 (a central difference over ±1 s; first probes only). */
function rateAt0(grid: LongitudeGrid): number {
  return arc(grid.at(-1000), grid.at(1000)) / 2000
}

/** The Lagna tracks of `vargas` (astro-core §1.4.1 fact 1) and the one Lagna grid they share, BT2's for the part names. */
export function lagnaTrackSet(base: SensitivityBase, vargas: readonly VargaKey[]): { grid: LongitudeGrid; tracks: Map<VargaKey, FactTrack> } {
  const grid = lagnaGrid(base)
  const lon0 = grid.at(0)
  const rate = rateAt0(grid)
  const tracks = new Map<VargaKey, FactTrack>()
  for (const key of vargas) {
    tracks.set(key, new MonotoneTrack(grid, vargaPartition(key, base.settings, lon0), (l) => vargaSign(l, key, base.settings), rate))
  }
  return { grid, tracks }
}

/**
 * BT2 (IR-BT §1, §3.1): `name_V(λ) = vargaPosition(λ, V).deity`, the vargas §5 and §5.1 name of the part λ lies in
 * (D60 through `vargas.shashtiamsa.natureSource`). Undefined for a varga without a name list under the settings (D1,
 * D2, the §4 extras, and any varga under a method that is not its default), exactly where `VargaPosition.deity` is
 * absent; whether a varga has names does not depend on the longitude, so 0° decides it.
 */
function partNamer(key: VargaKey, settings: CalcSettings): ((lon: number) => string) | undefined {
  if (vargaPosition(0, key, settings).deity === undefined) return undefined
  return (lon) => {
    const name = vargaPosition(lon, key, settings).deity
    if (name === undefined) throw new Error(`sensitivity: no ${key} part name at ${lon}°`)
    return name
  }
}

/** The three Moon tracks (astro-core §1.4.1 facts 2–4), sharing one Moon grid. */
export function moonTracks(base: SensitivityBase): Record<'moonSign' | 'moonNakshatra' | 'moonPada', FactTrack> {
  const grid = moonGrid(base)
  const rate = rateAt0(grid)
  return {
    moonSign: new MonotoneTrack(grid, equalPartition(12, (g) => 30 * g, signIndex), signIndex, rate),
    moonNakshatra: new MonotoneTrack(
      grid,
      equalPartition(27, (g) => (40 * g) / 3, (l) => nakshatraOf(l).index),
      (l) => nakshatraOf(l).index,
      rate,
    ),
    moonPada: new MonotoneTrack(
      grid,
      equalPartition(108, (g) => (10 * g) / 3, (l) => nakshatraOf(l).padaIndex),
      (l) => nakshatraOf(l).padaIndex,
      rate,
    ),
  }
}

/**
 * The date-line shift `k_n` that names the weekday of the Vedic day whose sunrise is `sunrise` (JD UT; astro-core
 * §1.4.5 "Vāra", unknown-time UT-10.7): the k of the clock in force at that sunrise.
 */
export type VaraDayShift = (sunrise: number) => number

/**
 * astro-core §1.4.5 "Vāra": `k_n` of a chart's days. `zone` and `ishtakala`: `dateLineShift(F(R(n)), λ)`, F the
 * birthplace clock (`effectiveOffsetFn` under `core.time.lmtPolicy`, §4.4 LM-5); `fixedOffset` and `lmt`: the birth's k
 * (`geo.dateLineShift`), as the offset never changes.
 */
export function varaDayShift(input: ChartInput, settings: CalcSettings, geo: GeoPosition): VaraDayShift {
  const kBirth = geo.dateLineShift ?? 0
  if (input.timeMode !== 'zone' && input.timeMode !== 'ishtakala') return () => kBirth
  const { tz, lon, lat } = input.place
  const F = effectiveOffsetFn(ianaZone(tz), lon, settings.core.time.lmtPolicy, lat)
  const conversion = settings.core.time.jdConversion
  return (sunrise) => dateLineShift(F(utcMsOfJdUt(sunrise, conversion)), lon)
}

/** A run of equal vāras longer than this many days can only be a defect (consecutive days differ unless k falls by 1). */
const VARA_RUN_GUARD = 8

/**
 * The birth's Vedic day as the vāra track reads it (`ChartContext.day`): its sunrise and end, which do not depend on the
 * date-line shift, and the chart's vāra of that day, named on the clock at its sunrise (unknown-time UT-10.7).
 */
export interface SensitivityBirthDay {
  /** R(n), or null when the birth lies in no Vedic day (polar). */
  sunrise: JdUt | null
  /** R(n + 1), or null. */
  nextSunrise: JdUt | null
  /** The chart's vāra (`day.vara.index`); null exactly when `sunrise` is. */
  vara: number | null
}

/**
 * The vāra track (astro-core §1.4.1 fact 5): `c(k)` is the vāra of the Vedic day containing jd(k), `mod(n + 1 + k_n, 7)`
 * with `k_n` the date-line shift of the clock at that day's sunrise (`dayShift`; §1.4.5, unknown-time UT-10.7), the
 * birth's own day taking the chart's `day.vara`; null outside every Vedic day. It is constant on each Vedic day
 * `[sunrise, end)` with `end = nextSunrise ?? sunrise + 1` (§6.4.2), and null between a day that has no next sunrise
 * and the next canonical sunrise; so its edges are among the canonical sunrises `R(n)` and such day ends. A day start
 * whose vāra equals the one before it (a date the clocks repeated, k falling by one) is not an edge (§1.4.5).
 */
class VaraTrack implements FactTrack {
  private readonly days = new Map<number, { index: number | null; day: Pick<VedicDay, 'sunrise' | 'nextSunrise'> }>()
  /** The weekday of each Vedic day met, by its sunrise; the birth's day is the chart's. */
  private readonly weekdays = new Map<number, number>()
  constructor(
    private readonly base: SensitivityBase,
    birthDay: SensitivityBirthDay | null,
    private readonly dayShift: VaraDayShift,
  ) {
    if (birthDay !== null) {
      this.days.set(0, { index: null, day: birthDay })
      if (birthDay.sunrise !== null && birthDay.vara !== null) this.weekdays.set(birthDay.sunrise, birthDay.vara)
    }
  }

  private dayAt(k: number): { index: number | null; day: Pick<VedicDay, 'sunrise' | 'nextSunrise'> } {
    let d = this.days.get(k)
    if (d === undefined) {
      d = vedicDayWithIndex(jdAtMs(this.base.jdUt, k), this.base.geo, this.base.settings)
      this.days.set(k, d)
    }
    return d
  }

  value(k: number): number | null {
    const { index, day } = this.dayAt(k)
    if (day.sunrise === null) return null
    let w = this.weekdays.get(day.sunrise)
    if (w === undefined) {
      if (index === null) throw new Error('sensitivity: a Vedic day with a sunrise and no window index')
      w = varaOfDay(index, { ...this.base.geo, dateLineShift: this.dayShift(day.sunrise) })
      this.weekdays.set(day.sunrise, w)
    }
    return w
  }

  next(k0: number, kMax: number): number | null {
    const v = this.value(k0)
    let k = k0
    for (let run = 0; run <= VARA_RUN_GUARD; run++) {
      const e = this.dayEnd(k, kMax)
      if (e === null || this.value(e) !== v) return e
      k = e // the next day has the same vāra: not an edge
    }
    throw new Error(`sensitivity: the vāra stayed ${String(v)} for more than ${VARA_RUN_GUARD} days`)
  }

  prev(k0: number, kMin: number): number | null {
    const v = this.value(k0)
    let k = k0
    for (let run = 0; run <= VARA_RUN_GUARD; run++) {
      const s = this.dayStart(k, kMin)
      if (s === null || this.value(s - 1) !== v) return s
      k = s - 1 // the day before has the same vāra: not an edge
    }
    throw new Error(`sensitivity: the vāra stayed ${String(v)} for more than ${VARA_RUN_GUARD} days`)
  }

  /** The first grid instant after the Vedic day (or the stretch of no day) containing k0, when it is ≤ kMax. */
  private dayEnd(k0: number, kMax: number): number | null {
    const { day } = this.dayAt(k0)
    const x = day.sunrise !== null ? (day.nextSunrise ?? day.sunrise + 1) : this.sunriseAfter(jdAtMs(this.base.jdUt, k0), kMax)
    if (x === null) return null
    const k = gridCeil(this.base.jdUt, x)
    return k <= kMax ? k : null
  }

  /** The first grid instant of the Vedic day (or the stretch of no day) containing k0, when the one before is ≥ kMin. */
  private dayStart(k0: number, kMin: number): number | null {
    const { day } = this.dayAt(k0)
    const x = day.sunrise ?? this.noDayStart(jdAtMs(this.base.jdUt, k0), kMin)
    if (x === null) return null
    const k = gridCeil(this.base.jdUt, x)
    return k - 1 >= kMin ? k : null
  }

  /** A t in no Vedic day: the first canonical sunrise after it, searched up to the window of jd(kMax). */
  private sunriseAfter(t: number, kMax: number): number | null {
    const { geo, settings, jdUt } = this.base
    if (!Number.isFinite(kMax)) throw new Error('sensitivity: an unbounded vāra search from a polar instant')
    const last = sunriseWindowOf(jdAtMs(jdUt, kMax), geo.lon)
    for (let j = sunriseWindowOf(t, geo.lon); j <= last; j++) {
      const r = canonicalSunrise(j, geo, settings)
      if (r !== null && r > t) return r
    }
    return null
  }

  /**
   * A t in no Vedic day: where that stretch began, `R(m) + 1` for the last day m before t (its window m + 1 has no
   * sunrise, so the day ended one day after its sunrise, §6.4.2), searched down to the window before jd(kMin).
   */
  private noDayStart(t: number, kMin: number): number | null {
    const { geo, settings, jdUt } = this.base
    if (!Number.isFinite(kMin)) throw new Error('sensitivity: an unbounded vāra search from a polar instant')
    const first = sunriseWindowOf(jdAtMs(jdUt, kMin), geo.lon) - 1
    for (let j = sunriseWindowOf(t, geo.lon); j >= first; j--) {
      const r = canonicalSunrise(j, geo, settings)
      if (r !== null && r <= t) return r + 1
    }
    return null
  }
}

/**
 * The vāra track; `birthDay` (the chart's own Vedic day at k = 0) gives the birth's day its vāra, and `dayShift` the
 * date-line shift of every other day (default: the birth's k, as for a fixed offset).
 */
export function varaTrack(base: SensitivityBase, birthDay: SensitivityBirthDay | null = null, dayShift?: VaraDayShift): FactTrack {
  const kBirth = base.geo.dateLineShift ?? 0
  return new VaraTrack(base, birthDay, dayShift ?? (() => kBirth))
}

// ---------------------------------------------------------------------------------------------------
// One fact's window, status and margins (astro-core §1.4.3)
// ---------------------------------------------------------------------------------------------------

/** §1.4.3 status from the edges. */
export function sensitivityStatus(prevMs: number | null, nextMs: number | null, uMs: number): SensitivityStatus {
  const stable = (prevMs === null || prevMs <= -uMs) && (nextMs === null || nextMs > uMs)
  if (stable) return 'stable'
  return prevMs !== null && nextMs !== null && nextMs - prevMs < 2 * uMs ? 'belowResolution' : 'unstable'
}

/** §1.4.3 "Margins" and §1.4.8 `span`: one implementation for the engine and the screens (src/shared/astro/sensitivity.ts). */
export { nearestEdge, spanText, uncertaintySpanText }

/** One §1.4.1 fact with its track: the chart's ±U list and BT1's ±W list are built from the same plan (IR-BT §8). */
interface FactPlan {
  fact: SensitivityFactKind
  varga: VargaKey | null
  /** v0, the chart's own value, checked against c(0). */
  value: number
  horizonMs: number | null
  track: FactTrack
  /** BT2 (IR-BT §3.1): the part name at grid instant k, on a `lagna` fact of a varga with names; else absent. */
  partName?: (k: number) => string
}

/**
 * §1.4.3 "The window changes" over (−limit, limit] (the chart: U and 16; BT1: W and 64, IR-BT §2.2): forward from
 * nextMs while a change stays ≤ limit, backward from prevMs while it stays > −limit, ascending; null when there are
 * more than `cap`, the search stopping at the (cap + 1)th. Each change carries its §1.4.7 reading and BT2's `part`.
 */
function windowChanges(plan: FactPlan, prevMs: number | null, nextMs: number | null, limitMs: number, cap: number, wall: WallLabeller): SensitivityChange[] | null {
  const { track, partName } = plan
  const change = (k: number, from: number | null, to: number | null): SensitivityChange => {
    const c: SensitivityChange = { atMs: k, wallMs: wall(k), from, to }
    if (partName !== undefined) c.part = { fromName: partName(k - 1), toName: partName(k) }
    return c
  }
  const after: SensitivityChange[] = []
  const before: SensitivityChange[] = []
  let from: number | null = plan.value
  for (let k = nextMs; k !== null && k <= limitMs; k = track.next(k, limitMs)) {
    if (after.length === cap) return null
    const to = track.value(k)
    after.push(change(k, from, to))
    from = to
  }
  let to: number | null = plan.value
  for (let k = prevMs; k !== null && k > -limitMs; k = track.prev(k - 1, -limitMs)) {
    if (after.length + before.length === cap) return null
    const prior = track.value(k - 1)
    before.push(change(k, prior, to))
    to = prior
  }
  return [...before.reverse(), ...after]
}

/** §1.4.3 for one fact: the edges within the horizon, the window changes (capped), the status; §1.4.7 labels. */
function factWindow(plan: FactPlan, uMs: number, wall: WallLabeller): SensitivityFact {
  const h = plan.horizonMs ?? Number.POSITIVE_INFINITY
  const nextMs = plan.track.next(0, h)
  const prevMs = plan.track.prev(0, -h)
  const changes = windowChanges(plan, prevMs, nextMs, uMs, MAX_WINDOW_CHANGES, wall)
  return {
    fact: plan.fact,
    varga: plan.varga,
    value: plan.value,
    prevMs,
    nextMs,
    prevWallMs: prevMs === null ? null : wall(prevMs),
    nextWallMs: nextMs === null ? null : wall(nextMs),
    horizonMs: plan.horizonMs,
    status: sensitivityStatus(prevMs, nextMs, uMs),
    changes,
  }
}

// ---------------------------------------------------------------------------------------------------
// The result (astro-core §1.4.2, §1.4.4, §1.4.6, §1.4.7)
// ---------------------------------------------------------------------------------------------------

/** §1.4.2: U and its source. A `timeAccuracyMin` outside the intake presets is an invalid input. */
export function birthTimeUncertainty(input: ChartInput, settings: CalcSettings): { sec: number; source: 'chart' | 'settings' } {
  const acc: unknown = input.timeAccuracyMin
  if (acc === undefined) return { sec: settings.core.birthTimeUncertaintySec, source: 'settings' }
  if (typeof acc !== 'number' || !TIME_ACCURACY_MIN.includes(acc)) {
    throw new TimeError('INVALID_INPUT', `input.timeAccuracyMin must be one of ${TIME_ACCURACY_MIN.join(', ')} (minutes)`)
  }
  return { sec: acc * 60, source: 'chart' }
}

/** What the §1.4.7 clock labels read from the chart's time resolution. */
export type SensitivityTime = Pick<ResolvedTime, 'jdUt' | 'offsetMinutes' | 'unpinned'>

/**
 * §1.4.7 `birthWallMs`: the birth's wall time as UTC-encoded ms. A clock input: `input.dateTime` exactly (never through
 * the JD). An iṣṭakāla: the IK-8 echo's `w = floor(utcMsOfJdUt(jdUt) + o·60000 + 0.5)` (astro-core §4.1.1), so its
 * second is the chart's own echo. Null without an offset.
 */
export function birthWallMs(input: ChartInput, time: Pick<ResolvedTime, 'jdUt' | 'offsetMinutes'>, settings: CalcSettings): number | null {
  return time.offsetMinutes === null ? null : birthWallMsAt(input, time.jdUt, time.offsetMinutes, settings)
}

/** `birthWallMs` of a time with the offset `o`. */
function birthWallMsAt(input: ChartInput, jdUt: number, o: number, settings: CalcSettings): number {
  if (input.timeMode !== 'ishtakala') return wallMs(input.dateTime)
  return Math.floor(utcMsOfJdUt(jdUt, settings.core.time.jdConversion) + o * 60000 + 0.5)
}

/** §1.4.7 `wall(k)`: the birthplace clock's reading at grid instant k as UTC-encoded ms; null without `birthWallMs`. */
export type WallLabeller = (k: number) => number | null

/** §1.4.7: the clock labeller of a chart, `resolvedWallLabeller` when the time has an offset, else null readings. */
export function wallLabeller(input: ChartInput, time: SensitivityTime, settings: CalcSettings): WallLabeller {
  const o = time.offsetMinutes
  return o === null ? () => null : resolvedWallLabeller(input, { ...time, offsetMinutes: o }, settings)
}

/**
 * §1.4.7: the clock labeller of a time with an offset o (every resolved time has one, so BT5 `wallAt` reads this
 * form, IR-BT §4.2). `wall(k) = birthWallMs + k + floor(60000·(clock(k) − o) + 0.5)`, where
 * `clock(k)` is the offset of the birthplace clock at the edge's UTC instant `u0 + k`:
 * - `fixedOffset`, `lmt`: the birth's offset o throughout (no zone);
 * - `zone`: `F(u0 + k)`, the offset function that resolved the birth (§4.4 LM-5 `effectiveOffsetFn` under
 *   `core.time.lmtPolicy`, with the birthplace's latitude and longitude). A recorded time in a gap (§4.3) has
 *   `F(u0) ≠ o`, and its labels are still the zone's readings;
 * - `zone` with a pinned offset that today's rules no longer give (`time.unpinned.drift`), and `ishtakala`:
 *   `o + F(u0 + k) − F(u0)`, the birth's offset plus the clock changes since the birth.
 */
export function resolvedWallLabeller(input: ChartInput, time: SensitivityTime & { offsetMinutes: number }, settings: CalcSettings): (k: number) => number {
  const o = time.offsetMinutes
  const w0 = birthWallMsAt(input, time.jdUt, o, settings)
  if (input.timeMode === 'fixedOffset' || input.timeMode === 'lmt') return (k) => w0 + k
  const ishtakala = input.timeMode === 'ishtakala'
  const u0 = ishtakala ? utcMsOfJdUt(time.jdUt, settings.core.time.jdConversion) : wallMs(input.dateTime) - o * 60000
  const { tz, lon, lat } = input.place
  const F = effectiveOffsetFn(ianaZone(tz), lon, settings.core.time.lmtPolicy, lat)
  // clock(k) − o: counted from the birth's own F for an anchored clock, from o otherwise.
  const ref = ishtakala || time.unpinned?.drift === true ? F(u0) : o
  const memo = new Map<number, number>()
  return (k) => {
    let w = memo.get(k)
    if (w === undefined) {
      w = w0 + k + Math.floor(60000 * (F(u0 + k) - ref) + 0.5)
      memo.set(k, w)
    }
    return w
  }
}

/** §1.4.4: the Lagna moves forward monotonically iff `|lat| + ε_true(jdUt) < 89.99°`. */
export function lagnaStabilityComputed(jdUt: number, lat: number): boolean {
  return Math.abs(lat) + trueObliquity(jdUt) < POLAR_LAGNA_LIMIT_DEG
}

/** What `computeSensitivity` reads from the chart: its base, its own values at the birth, and the input. */
export interface SensitivitySource extends SensitivityBase {
  input: ChartInput
  time: SensitivityTime
  /** `vargas.charts[V].lagnaSign` of every varga the chart computes, in chart order. */
  lagnaSigns: readonly (readonly [VargaKey, number])[]
  moon: { sign: number; nakshatra: number; padaIndex: number }
  /** The chart's Vedic day at the birth (`ChartContext.day`). */
  day: SensitivityBirthDay
}

/**
 * The §1.4.1 facts of a source in output order, each with its track: the `lagna` facts in chart order unless polar
 * (§1.4.4), then the Moon's three, then the vāra iff the birth lies in a Vedic day. Each value is the chart's own; a
 * disagreement with `c(0)` is a defect and throws.
 */
function factPlans(src: SensitivitySource): { lagnaComputed: boolean; plans: FactPlan[] } {
  const plans: FactPlan[] = []
  const own = (track: FactTrack, v: number, what: string): number => {
    if (track.value(0) !== v) throw new Error(`sensitivity: c(0) of ${what} is ${String(track.value(0))}, the chart says ${v}`)
    return v
  }

  const lagnaComputed = lagnaStabilityComputed(src.jdUt, src.geo.lat)
  if (lagnaComputed) {
    const { grid, tracks } = lagnaTrackSet(src, src.lagnaSigns.map(([k]) => k))
    for (const [key, sign] of src.lagnaSigns) {
      const track = tracks.get(key)
      if (track === undefined) throw new Error(`sensitivity: no Lagna track for ${key}`)
      const plan: FactPlan = { fact: 'lagna', varga: key, value: own(track, sign, `the ${key} Lagna`), horizonMs: LAGNA_HORIZON_MS, track }
      const name = partNamer(key, src.settings)
      if (name !== undefined) plan.partName = (k) => name(grid.at(k))
      plans.push(plan)
    }
  }

  const moon = moonTracks(src)
  plans.push(
    { fact: 'moonSign', varga: null, value: own(moon.moonSign, src.moon.sign, 'the Moon sign'), horizonMs: MOON_HORIZON_MS, track: moon.moonSign },
    { fact: 'moonNakshatra', varga: null, value: own(moon.moonNakshatra, src.moon.nakshatra, 'the Moon nakṣatra'), horizonMs: MOON_HORIZON_MS, track: moon.moonNakshatra },
    { fact: 'moonPada', varga: null, value: own(moon.moonPada, src.moon.padaIndex, 'the Moon pāda'), horizonMs: MOON_HORIZON_MS, track: moon.moonPada },
  )

  const vara = src.day.vara
  if (vara !== null) {
    plans.push({ fact: 'vara', varga: null, value: vara, horizonMs: null, track: varaTrack(src, src.day, varaDayShift(src.input, src.settings, src.geo)) })
  }
  return { lagnaComputed, plans }
}

/**
 * astro-core §1.4.1–§1.4.7: the sensitivity result of a chart whose birth time is known, and its §1.4.8 warnings (in
 * order), with VA1's `vargaCells` (IR-BT §5) after the facts.
 */
export function computeSensitivity(src: SensitivitySource): { result: SensitivityResult; warnings: ChartWarning[] } {
  const u = birthTimeUncertainty(src.input, src.settings)
  const uMs = 1000 * u.sec
  const wall = wallLabeller(src.input, src.time, src.settings)
  const { lagnaComputed, plans } = factPlans(src)
  const result: SensitivityResult = {
    uncertaintySec: u.sec,
    uncertaintySource: u.source,
    birthWallMs: birthWallMs(src.input, src.time, src.settings),
    lagnaComputed,
    facts: plans.map((p) => factWindow(p, uMs, wall)),
    vargaCells: vargaCellsOf(src, uMs, wall),
  }
  return { result, warnings: sensitivityWarningsOf(result) }
}

/** `vargas.charts[V].lagnaSign` of every varga a chart computes, in chart order (`ALL_VARGA_KEYS`). */
function lagnaSignsOf(chart: BaseChart): [VargaKey, number][] {
  const out: [VargaKey, number][] = []
  for (const key of ALL_VARGA_KEYS) {
    const v = chart.vargas.charts[key]
    if (v !== undefined) out.push([key, v.lagnaSign])
  }
  return out
}

/**
 * BT1 (IR-BT §2.2): the source of a chart computed with `sensitivity: true` (`s` its sensitivity result), rebuilt from
 * the chart itself: its input, settings, resolved time, place (the date-line shift of its offset, as `computeChartAt`
 * builds it), varga Lagna signs and Moon. The birth's Vedic day is found again at the birth instant (its sunrise and
 * end do not depend on the date-line shift) and keeps the chart's own vāra, the `vara` fact's value.
 */
function sensitivitySourceOf(chart: ChartResult, s: SensitivityResult): SensitivitySource {
  const { input, settings, time } = chart
  const geo = placeGeo(input.place, time.offsetMinutes === null ? 0 : dateLineShift(time.offsetMinutes, input.place.lon))
  const day = vedicDayAt(time.jdUt, geo, settings)
  const vara = s.facts.find((f) => f.fact === 'vara')?.value ?? null
  if ((vara === null) !== (day.sunrise === null)) throw new Error('sensitivity: the vāra fact and the Vedic day of the birth disagree')
  const mo = chart.bodies.Mo
  return {
    jdUt: time.jdUt,
    geo,
    settings,
    input,
    time,
    lagnaSigns: lagnaSignsOf(chart),
    moon: { sign: mo.sign, nakshatra: mo.nakshatra.index, padaIndex: mo.nakshatra.padaIndex },
    day: { sunrise: day.sunrise, nextSunrise: day.nextSunrise, vara },
  }
}

/**
 * BT1's core (IR-BT §2.2, §8): the facts of a chart computed with `sensitivity: true`, with `changes` replaced by the
 * changes over (−W, W], `cap` at most (null beyond); every other field is the chart's. `beforeFact` runs before each
 * fact (the request's cancellation check).
 */
export function sensitivityWindowFacts(chart: ChartResult, wMs: number, cap: number, beforeFact: () => void): SensitivityFact[] {
  const s = chart.sensitivity
  if (s === undefined || s === null) throw new Error('sensitivity: the chart has no sensitivity result')
  const facts = s.facts
  const src = sensitivitySourceOf(chart, s)
  const wall = wallLabeller(src.input, src.time, src.settings)
  const { plans } = factPlans(src)
  if (plans.length !== facts.length) throw new Error(`sensitivity: ${plans.length} facts rebuilt, the chart has ${facts.length}`)
  return facts.map((f, i) => {
    beforeFact()
    const p = plans[i]
    if (p === undefined || p.fact !== f.fact || p.varga !== f.varga || p.value !== f.value) {
      throw new Error(`sensitivity: fact ${i} (${f.fact} ${f.varga ?? ''}) is not the chart's`)
    }
    return { ...f, changes: windowChanges(p, f.prevMs, f.nextMs, wMs, cap, wall) }
  })
}

// ---------------------------------------------------------------------------------------------------
// VA1: the varga cells of the grahas (IR-BT §5)
// ---------------------------------------------------------------------------------------------------

/** One entry of `SensitivityResult.vargaCells`. */
type VargaCell = NonNullable<SensitivityResult['vargaCells']>[number]

/** A charted varga as VA1 reads it: its partition (vargas §1.3) and BT2's part names, when it has them. */
interface CellVarga {
  key: VargaKey
  part: Partition
  name: ((lon: number) => string) | undefined
}

/** IR-BT §5.2 step 1: the sample step of a graha's speed (1 h; one station per step is assumed). */
const CELL_SAMPLE_STEP_MS = 3_600_000

/**
 * VA1 (IR-BT §5.1): for each charted varga V (chart order) and graha b (PLANET_IDS), the changes of b's V sign
 * `c(k) = vargaSign(λ_b(jd(k)), V)` inside (−U, U], ascending, with their §1.4.7 readings and BT2's part names; only
 * the cells with a change, no cap, `[]` at U = 0. λ_b is the chart's own longitude (topocentric iff the setting; Ketu
 * Rāhu + 180°). Computed whatever the polar rule (no graha reads the Lagna).
 */
export function vargaCellsOf(src: SensitivitySource, uMs: number, wall: WallLabeller): VargaCell[] {
  if (uMs === 0) return []
  const keys = src.lagnaSigns.map(([k]) => k)
  const vargas: CellVarga[] = keys.map((key) => ({ key, part: vargaPartition(key, src.settings, 0), name: partNamer(key, src.settings) }))
  const cells = new Map<string, SensitivityChange[]>()
  for (const body of PLANET_IDS) {
    for (const [key, changes] of bodyCells(src, body, vargas, uMs, wall)) if (changes.length > 0) cells.set(`${key}|${body}`, changes)
  }
  const out: VargaCell[] = []
  for (const varga of keys) {
    for (const body of PLANET_IDS) {
      const changes = cells.get(`${varga}|${body}`)
      if (changes !== undefined) out.push({ varga, body, changes })
    }
  }
  return out
}

/**
 * IR-BT §5.2 step 2: the station of a step (a, b] whose end speeds have opposite non-zero signs, by bisection on the
 * integer grid: a k with sign v(k − 1) = sign v(a) ≠ sign v(k), the first such k when the sign changes once in the
 * step, otherwise the change the bisection reaches.
 */
function stationIn(speed: (k: number) => number, a: number, b: number): number {
  const s = Math.sign(speed(a))
  let lo = a
  let hi = b
  while (hi - lo > 1) {
    const m = lo + Math.floor((hi - lo) / 2)
    if (Math.sign(speed(m)) === s) lo = m
    else hi = m
  }
  return hi
}

/**
 * IR-BT §5.2 steps 1–2: the cuts of [−U, U] into pieces on which the longitude is monotonic: −U, the stations in
 * ascending order, then U, each once, so for U > 0 they ascend strictly. The samples lie every hour from −U, then U
 * itself; a step whose end speeds have opposite non-zero signs holds one station, found by bisection on the integer
 * grid (one found at U is U, already the last cut), and a sample other than ±U whose speed is exactly 0 is one. A
 * reversal that begins and ends between two samples gives no cut (§5.2 step 2's bounded exception).
 */
export function stationCuts(speed: (k: number) => number, uMs: number): number[] {
  const samples: number[] = []
  for (let k = -uMs; k < uMs; k += CELL_SAMPLE_STEP_MS) samples.push(k)
  samples.push(uMs)
  const cuts = [-uMs]
  for (let j = 0; j + 1 < samples.length; j++) {
    const a = samples[j] as number
    const b = samples[j + 1] as number
    const va = speed(a)
    const vb = speed(b)
    if (va === 0) {
      if (a > -uMs) cuts.push(a)
    } else if (vb !== 0 && Math.sign(va) !== Math.sign(vb)) {
      const station = stationIn(speed, a, b)
      if (station < uMs) cuts.push(station)
    }
  }
  cuts.push(uMs)
  return cuts
}

/**
 * IR-BT §5.2 for one graha: the changes of its sign in each varga of `vargas` inside (−U, U]. The samples every hour
 * and their speeds give the stations, which cut [−U, U] into pieces of monotonic motion. On each piece every part
 * start the longitude passes that is a sign-change edge of its varga (vargas §1.3) is a crossing; one grid root per
 * distinct boundary longitude serves every varga that changes there, and each varga snaps on its own `c` (§1.4.5
 * step 5), in time order within the piece.
 */
function bodyCells(
  src: SensitivitySource,
  body: PlanetId,
  vargas: readonly CellVarga[],
  uMs: number,
  wall: WallLabeller,
): Map<VargaKey, SensitivityChange[]> {
  const { settings } = src
  const memo = new Map<number, { lon: number; speed: number }>()
  const pos = (k: number): { lon: number; speed: number } => {
    let p = memo.get(k)
    if (p === undefined) {
      const r = siderealPosition(jdAtMs(src.jdUt, k), body, settings, src.geo)
      p = { lon: r.lon, speed: r.speedLon }
      memo.set(k, p)
    }
    return p
  }
  const lon = (k: number): number => pos(k).lon

  // Steps 1–2: the samples, and the stations between them (a sample whose speed is exactly 0 is one).
  const cuts = stationCuts((k) => pos(k).speed, uMs)

  const out = new Map<VargaKey, SensitivityChange[]>(vargas.map((v) => [v.key, []]))
  for (let i = 0; i + 1 < cuts.length; i++) {
    const ka = cuts[i] as number
    const kb = cuts[i + 1] as number
    const la = lon(ka)
    const moved = wrap180(lon(kb) - la)
    if (moved === 0) continue
    const forward = moved > 0
    // Step 3: the sign-change edges each varga passes on the piece, by boundary longitude.
    const at = new Map<number, CellVarga[]>()
    for (const v of vargas) {
      const n = v.part.count
      const ga = v.part.partOf(la)
      const gb = v.part.partOf(lon(kb))
      const steps = forward ? mod(gb - ga, n) : mod(ga - gb, n)
      for (let s = 0; s < steps; s++) {
        const g = forward ? mod(ga + 1 + s, n) : mod(ga - s, n)
        if (v.part.valueOf(g) === v.part.valueOf(mod(g - 1, n))) continue
        const B = v.part.start(g)
        const list = at.get(B)
        if (list === undefined) at.set(B, [v])
        else list.push(v)
      }
    }
    if (at.size === 0) continue
    // One grid root per boundary: the first instant past it in the direction of motion (forward: λ ≥ B; backward:
    // λ < B, the part starting at B left).
    const T = kb - ka
    const rate = Math.abs(moved) / T
    const progressed = forward ? (t: number): number => arc(la, lon(ka + t)) : (t: number): number => arc(lon(ka + t), la)
    const roots: { k: number; vargas: CellVarga[] }[] = []
    for (const [B, here] of at) {
      let d = forward ? arc(la, B) : arc(B, la)
      if (d > 180) d = 0 // λ(ka) at the boundary by float rounding: the snap settles it
      const t = reach(progressed, d, !forward, T, d / rate)
      roots.push({ k: t === null ? kb : ka + t, vargas: here })
    }
    roots.sort((x, y) => x.k - y.k)
    // Step 4: snap on each varga's own c, in time order; keep −U < k ≤ U.
    const before = new Map<VargaKey, number>(vargas.map((v) => [v.key, vargaSign(la, v.key, settings)]))
    for (const root of roots) {
      for (const { key, name } of root.vargas) {
        const c = (k: number): number => vargaSign(lon(k), key, settings)
        const v = before.get(key) as number
        let k = root.k
        let guard = 0
        while (c(k - 1) !== v) {
          if (++guard > SNAP_GUARD) snapFailed('varga cell')
          k--
        }
        while (c(k) === v) {
          if (++guard > SNAP_GUARD) snapFailed('varga cell')
          k++
        }
        const to = c(k)
        before.set(key, to)
        if (k <= -uMs || k > uMs) continue
        const list = out.get(key) as SensitivityChange[]
        const last = list.at(-1)
        if (last !== undefined && last.atMs >= k) throw new Error(`sensitivity: ${key} ${body} changes out of order at ${k} ms`)
        const change: SensitivityChange = { atMs: k, wallMs: wall(k), from: v, to }
        if (name !== undefined) change.part = { fromName: name(lon(k - 1)), toName: name(lon(k)) }
        list.push(change)
      }
    }
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// Warnings (astro-core §1.4.8)
// ---------------------------------------------------------------------------------------------------

/**
 * The §1.4.8 warnings of a sensitivity result, in the table's order. The former arc-based `BOUNDARY_SIGN` and
 * `BOUNDARY_NAKSHATRA` (`core.boundaryWarningArcmin`) are gone; the codes now carry the time rule.
 */
export function sensitivityWarningsOf(result: SensitivityResult): ChartWarning[] {
  const uMs = 1000 * result.uncertaintySec
  // §1.4.8 W: U in whole minutes as the chips say it; "assumed" when no accuracy was given (U is the Settings value)
  const within = `within the ${result.uncertaintySource === 'settings' ? 'assumed ' : ''}±${uncertaintySpanText(result.uncertaintySec)} birth-time uncertainty`
  const out: ChartWarning[] = []
  const push = (code: SensitivityWarningCode, severity: ChartWarning['severity'], message: string, data: NonNullable<ChartWarning['data']>): void => {
    out.push({ code, severity, message, source: SENSITIVITY_WARNING_SOURCE, data })
  }
  const find = (fact: SensitivityFactKind, varga: VargaKey | null = null): SensitivityFact | undefined =>
    result.facts.find((f) => f.fact === fact && f.varga === varga)
  const when = (e: { marginMs: number; side: 'before' | 'after' }): string => `${spanText(e.marginMs)} ${e.side} the recorded time`
  /** A fact that is not stable, with its nearest in-window edge. */
  const unstable = (f: SensitivityFact | undefined): { f: SensitivityFact; e: { marginMs: number; side: 'before' | 'after' } } | null => {
    if (f === undefined || f.status === 'stable') return null
    const e = nearestEdge(f, uMs)
    if (e === null) throw new Error(`sensitivity: ${f.fact} ${f.varga ?? ''} is ${f.status} without an edge in the window`)
    return { f, e }
  }

  // 1. The polar rule (§1.4.4).
  if (!result.lagnaComputed) {
    push(
      'SENSITIVITY_LAGNA_POLAR',
      'info',
      'Lagna stability windows are not computed this close to the pole: the Lagna can move backwards or jump',
      {},
    )
  }
  // 2. The D1 Lagna sign.
  const d1 = unstable(find('lagna', 'D1'))
  if (d1 !== null) {
    push('BOUNDARY_SIGN', 'warning', `Lagna sign changes ${within}: ${when(d1.e)}`, { fact: 'lagna', varga: 'D1', marginMs: d1.e.marginMs, side: d1.e.side })
  }
  // 3. The D9 and D10 Lagnas, one warning (nearest edge; a tie goes to chart order).
  const vs = (['D9', 'D10'] as const).map((k) => unstable(find('lagna', k))).filter((x) => x !== null)
  const nearest = vs.reduce<(typeof vs)[number] | null>((best, x) => (best === null || x.e.marginMs < best.e.marginMs ? x : best), null)
  if (nearest !== null) {
    const list = vs.map((x) => `${x.f.varga ?? ''} ${spanText(x.e.marginMs)} ${x.e.side}`).join(', ')
    push('VARGA_LAGNA_UNSTABLE', 'warning', `Varga Lagna changes ${within}: ${list}`, {
      fact: 'lagna',
      varga: nearest.f.varga,
      vargas: vs.map((x) => x.f.varga ?? '').join(','),
      marginMs: nearest.e.marginMs,
      side: nearest.e.side,
    })
  }
  // 4–6. The Moon: sign, nakṣatra, and the pada only when it is the sole Moon change.
  const sign = unstable(find('moonSign'))
  const nak = unstable(find('moonNakshatra'))
  const pada = unstable(find('moonPada'))
  if (sign !== null) push('BOUNDARY_SIGN', 'warning', `Moon sign changes ${within}: ${when(sign.e)}`, { fact: 'moonSign', varga: null, marginMs: sign.e.marginMs, side: sign.e.side })
  if (nak !== null) {
    push('BOUNDARY_NAKSHATRA', 'warning', `Moon nakṣatra changes ${within}: ${when(nak.e)}`, { fact: 'moonNakshatra', varga: null, marginMs: nak.e.marginMs, side: nak.e.side })
  }
  if (pada !== null && sign === null && nak === null) {
    push('BOUNDARY_PADA', 'warning', `Moon pāda changes ${within}: ${when(pada.e)}`, { fact: 'moonPada', varga: null, marginMs: pada.e.marginMs, side: pada.e.side })
  }
  // 7. The vāra.
  const vara = unstable(find('vara'))
  if (vara !== null) {
    push('BOUNDARY_VARA', 'warning', `Vāra changes ${within}: ${when(vara.e)} (the Vedic day starts at sunrise)`, {
      fact: 'vara',
      varga: null,
      marginMs: vara.e.marginMs,
      side: vara.e.side,
    })
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// The chart seam (plan C2; D36)
// ---------------------------------------------------------------------------------------------------

/**
 * `ChartResult.sensitivity` (astro-core §1.4.1): computed iff `opts.sensitivity` (D36) and the birth time is known
 * (`timeKnown !== false`; unknown-time charts belong to E15); null otherwise. Appends the §1.4.8 warnings to the
 * chart's warnings (`ctx.warnings`) when computed.
 */
export function chartSensitivity(ctx: ChartContext, chart: BaseChart): SensitivityResult | null {
  if (!ctx.opts.sensitivity || ctx.input.timeKnown === false) return null
  const mo = chart.bodies.Mo
  const { result, warnings } = computeSensitivity({
    jdUt: ctx.jdUt,
    geo: ctx.geo,
    settings: ctx.settings,
    input: ctx.input,
    time: ctx.time,
    lagnaSigns: lagnaSignsOf(chart),
    moon: { sign: mo.sign, nakshatra: mo.nakshatra.index, padaIndex: mo.nakshatra.padaIndex },
    day: { sunrise: ctx.day.sunrise, nextSunrise: ctx.day.nextSunrise, vara: ctx.day.vara?.index ?? null },
  })
  ctx.warnings.push(...warnings)
  return result
}
