/**
 * DA2 and DA3 (docs/spec/redesign/IR-DA.md §3, §4, §6; contract docs/spec/redesign/IC.md §4). Owner: IR-DA.
 *
 * - DA3 `expandDashaWindow` (§4): the periods of the chart's own tree that meet a window, nested to a depth. Each
 *   returned period is a copy of the tree's period (or of `expandDasha`'s below the eager levels), bit-identical in
 *   every field but `children`, which holds exactly the children that meet the window.
 * - DA2 `dashaBoundaryEnvelope` (§3): for each boundary of the tree in a window (the start of a period of level ≤ d), the
 *   least and the greatest shift of its counterpart (the trial tree's period with the same MD cycle and key path, §3.3)
 *   over every trial birth instant of the 1-ms grid within ±U. The extremes lie on the ends of the runs between the
 *   edges of the seed's classification (and of the calendar's, under `calendarYear`), which the reference algorithm of
 *   §3.5 lists (§3.5 "Why K_b is enough"). They are exact except for §3.5's stated limit: under `core.nodes.type =
 *   'true'`, two node stations, or two sign changes of a knrao speed difference with a node, that fall between the
 *   same two samples (so less than `CHUNK_MS` apart) are not split, so a Chara edge crossed twice between them is
 *   missed.
 *
 * Both refuse an unknown birth time (§3.1, §4; unknown-time §7.2); DA2 refuses a Lagna seed beyond the polar rule.
 */
import type {
  CalcSettings,
  CharaDetails,
  ChartResult,
  DashaBoundaryEnvelope,
  DashaBoundaryEnvelopeRequest,
  DashaCalendarZone,
  DashaKey,
  DashaPeriod,
  DashaSystem,
  DashaTree,
  ExpandDashaWindowRequest,
  GeoPosition,
  JdUt,
  PlanetId,
  SignIndex,
} from '@shared/types'
import { clockSegmentAt, PLANET_IDS } from '@shared/types'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { civilFromDays, dayIndex, isLeapYear, MS_PER_DAY } from '@shared/format'
import { zoneOffsetMinutes } from '@shared/tz'
import { computeChart } from '../chart'
import { lagnaPosition, siderealPosition } from '../ephemeris'
import { placeGeo, splitLongitude } from '../math'
import { jdAtMs, lagnaStabilityComputed } from '../sensitivity'
import { TimeError } from '../time'
import { type CancelSignal, TransitError } from '../transits'
import { ABHIJIT_BOUNDS, abhijitPart, ASH_GROUP, ASH_ORDER, ashtottariStart, ashYears } from './ashtottari'
import { moonCrossing } from './balance'
import { charaAdOrder, charaChartFromLongitudes, charaDetails } from './chara'
import { type DashaEphemeris, makeTrueSolarInstant, nakshatraFraction } from './common'
import { seDashaEphemeris } from './ephemerisProvider'
import { expandDasha } from './expand'
import { VIM_ORDER, VIM_YEARS, vimLordOfNak } from './vimshottari'
import { firstYoginiIndex, YOGINI, YOGINI_NAMES } from './yogini'

type NakshatraSystem = Exclude<DashaSystem, 'chara'>

const MS_PER_HOUR = 3_600_000
/**
 * §3.5: the split grid of the edge search (no classification moves through a whole circle of its parts within it); also
 * the step at which the nodes' speeds are sampled under `core.nodes.type = 'true'`, for their stations and for a knrao
 * speed difference with a node (§3.5 "Finding the edges").
 */
const CHUNK_MS = 600_000
/** JD of the Unix epoch (dashas §1.2.2 `u0`). */
const JD_UNIX_EPOCH = 2440587.5
/** §3.5 `E_cal`: the anniversary's offsets are sampled within ±36 h of its wall time (dashas §1.2.2). */
const OFFSET_WINDOW_HOURS = 36

/** §3.3: the cycle length C of each nakṣatra system in daśā years. */
const CYCLE_YEARS: Readonly<Record<NakshatraSystem, number>> = { vimshottari: 120, yogini: 36, ashtottari: 108 }

function cancelled(): TransitError {
  return new TransitError('CANCELLED', 'The daśā computation was cancelled')
}

function poll(signal: CancelSignal | undefined): void {
  if (signal?.aborted === true) throw cancelled()
}

function refuseUnknownTime(req: { input: { timeKnown?: boolean } }, what: string): void {
  if (req.input.timeKnown === false) throw new TimeError('INVALID_INPUT', `${what}: the birth time is unknown`)
}

/** The chart's observer (the trial chart keeps it, IC §10.3); the date-line shift is not read by any position. */
function chartGeo(chart: ChartResult): GeoPosition {
  return placeGeo(chart.input.place)
}

/** The tree's lazy expansion one level down, exactly as the tree's own eager levels were built (dashas §2.4). */
function expanderOf(chart: ChartResult, tree: DashaTree): (parent: DashaPeriod) => DashaPeriod[] {
  const geo = chartGeo(chart)
  const eph = seDashaEphemeris(chart.settings, geo)
  return (parent) => expandDasha({ parent, depth: 1, jdBirthUt: tree.jdBirthUt, settings: chart.settings, geo, calendarZone: tree.calendarZone }, eph)
}

// ---------------------------------------------------------------------------------------------------
// DA3 (§4)
// ---------------------------------------------------------------------------------------------------

/** §4 "Meets": P meets [a, b) iff P starts before b and ends after a, or is zero-length at an instant in [a, b). */
export function meetsWindow(p: DashaPeriod, a: JdUt, b: JdUt): boolean {
  return p.startJdUt < b && (p.endJdUt > a || (p.startJdUt === p.endJdUt && p.startJdUt >= a))
}

/**
 * §4, §6: the MDs of `tree` that meet [startJdUt, endJdUt), each nested to `d = min(depth, tree.maxLevels)` with only the
 * children that meet the window. Children come from the tree where it has them, else from `expand` (one level down).
 * `signal` is polled once per MD and once per expanded parent.
 */
export function windowOf(
  tree: DashaTree,
  startJdUt: JdUt,
  endJdUt: JdUt,
  depth: number,
  expand: (parent: DashaPeriod) => DashaPeriod[],
  signal?: CancelSignal,
): DashaPeriod[] {
  const d = Math.min(depth, tree.maxLevels)
  const copy = (p: DashaPeriod): DashaPeriod => {
    const { children, ...fields } = p
    const out: DashaPeriod = { ...fields, path: [...p.path] }
    if (p.level < d) {
      poll(signal)
      out.children = (children ?? expand(p)).filter((c) => meetsWindow(c, startJdUt, endJdUt)).map(copy)
    }
    return out
  }
  const out: DashaPeriod[] = []
  for (const md of tree.periods) {
    poll(signal)
    if (meetsWindow(md, startJdUt, endJdUt)) out.push(copy(md))
  }
  return out
}

/** DA3 on a computed chart (§6): the window of its `system` tree. */
export function dashaWindowFrom(chart: ChartResult, system: DashaSystem, startJdUt: JdUt, endJdUt: JdUt, depth: number, signal?: CancelSignal): DashaPeriod[] {
  const tree = chart.dashas[system]
  return windowOf(tree, startJdUt, endJdUt, depth, expanderOf(chart, tree), signal)
}

/** DA3 (§4): INVALID_INPUT for an unknown birth time; CANCELLED when `opts.signal` is aborted. */
export function expandDashaWindow(req: ExpandDashaWindowRequest, opts: { signal?: CancelSignal } = {}): DashaPeriod[] {
  refuseUnknownTime(req, 'expandDashaWindow')
  poll(opts.signal)
  const chart = computeChart(req.input, req.settings, { sensitivity: false })
  return dashaWindowFrom(chart, req.system, req.startJdUt, req.endJdUt, req.depth, opts.signal)
}

// ---------------------------------------------------------------------------------------------------
// DA2 (§3): the boundaries (§3.2)
// ---------------------------------------------------------------------------------------------------

interface Boundary {
  period: DashaPeriod
  /** §3.2: the MD's index in `periods`, then the index in each parent's `children` (zero-length children counted). */
  path: number[]
}

/** §3.2: the periods of level ≤ d, not zero-length, whose start lies in [a, b), in depth-first pre-order. */
function boundariesOf(tree: DashaTree, a: JdUt, b: JdUt, d: number, expand: (parent: DashaPeriod) => DashaPeriod[], signal?: CancelSignal): Boundary[] {
  const out: Boundary[] = []
  const walk = (periods: readonly DashaPeriod[], prefix: number[]): void => {
    for (let i = 0; i < periods.length; i++) {
      const p = periods[i] as DashaPeriod
      if (p.startJdUt >= b) break // siblings follow in time order
      const nonZero = p.startJdUt < p.endJdUt
      const path = [...prefix, i]
      if (nonZero && p.startJdUt >= a) out.push({ period: p, path })
      // a child starts in [p.start, p.end): descend only when that span reaches into the window
      if (nonZero && p.level < d && p.endJdUt > a) {
        poll(signal)
        walk(p.children ?? expand(p), path)
      }
    }
  }
  walk(tree.periods, [])
  return out
}

// ---------------------------------------------------------------------------------------------------
// §3.5: the edges of a classification on the 1-ms grid
// ---------------------------------------------------------------------------------------------------

/**
 * The k in (splits[0], splits[last]] with c(k) ≠ c(k − 1), ascending. Between two consecutive split points every
 * component of c is monotonic and moves through less than a whole circle of its parts, so equal values at the two ends
 * of an interval mean no edge inside it; otherwise the interval is bisected on integers down to the edge.
 */
function edgesOf(c: (k: number) => string, splits: readonly number[], signal: CancelSignal | undefined): number[] {
  const memo = new Map<number, string>()
  const at = (k: number): string => {
    let v = memo.get(k)
    if (v === undefined) {
      v = c(k)
      memo.set(k, v)
    }
    return v
  }
  const out: number[] = []
  const bisect = (lo: number, hi: number): void => {
    if (at(lo) === at(hi)) return
    if (hi - lo === 1) {
      out.push(hi)
      return
    }
    const mid = Math.floor((lo + hi) / 2)
    bisect(lo, mid)
    bisect(mid, hi)
  }
  for (let i = 1; i < splits.length; i++) {
    poll(signal)
    bisect(splits[i - 1] as number, splits[i] as number)
  }
  return out
}

/** The grid [−U, U] cut every CHUNK_MS, plus `extra` points inside it, ascending and unique. */
function splitGrid(uMs: number, extra: readonly number[] = []): number[] {
  const s = new Set<number>([-uMs, uMs, ...extra])
  for (let k = -uMs + CHUNK_MS; k < uMs; k += CHUNK_MS) s.add(k)
  return [...s].sort((x, y) => x - y)
}

/**
 * §3.5: the k in (−U, U] where `f` changes sign (the class `f(k) ≥ 0` differs from k − 1's), found between samples
 * `stepMs` apart from −U (and U itself) and bisected to the first ms of the new sign, ascending. Two changes between
 * one pair of samples are not seen: the step is §3.5's for each use (a graha's speed, for its stations; the difference
 * of two speeds, for the knrao degree comparisons).
 */
export function signChanges(f: (k: number) => number, uMs: number, stepMs: number): number[] {
  const nonNegative = (k: number): boolean => f(k) >= 0
  const samples: number[] = []
  for (let k = -uMs; k < uMs; k += stepMs) samples.push(k)
  samples.push(uMs)
  const signs = samples.map(nonNegative)
  const out: number[] = []
  for (let i = 1; i < samples.length; i++) {
    const s0 = signs[i - 1] as boolean
    if (signs[i] === s0) continue
    let lo = samples[i - 1] as number
    let hi = samples[i] as number
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2)
      if (nonNegative(mid) === s0) lo = mid
      else hi = mid
    }
    out.push(hi)
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// The trial sky: positions at jd(k) (the BT6 trial chart's, IC §10)
// ---------------------------------------------------------------------------------------------------

/** The positions the Chara edge search reads at jd(k) (§3.5): `TrialSky`'s, or a synthetic sky's in the tests. */
export interface SkyAt {
  /** The sidereal longitude of a graha or of the Lagna at jd(k), degrees in [0, 360). */
  lon(body: PlanetId | 'As', k: number): number
  /** The graha's sidereal speed in longitude at jd(k), °/day. */
  speed(body: PlanetId, k: number): number
}

class TrialSky implements SkyAt {
  /** One SE position per (graha, k): its longitude and its speed, which `lon` and `speed` both read. */
  private readonly positions = new Map<string, { lon: number; speed: number }>()
  private readonly lagnas = new Map<number, number>()
  readonly eph: DashaEphemeris
  constructor(
    readonly jdUt: JdUt,
    private readonly settings: CalcSettings,
    private readonly geo: GeoPosition,
  ) {
    this.eph = seDashaEphemeris(settings, geo)
  }
  jd(k: number): JdUt {
    return jdAtMs(this.jdUt, k) // §1: the quotient first, then the sum (AC §1.4.3)
  }
  private position(body: PlanetId, k: number): { lon: number; speed: number } {
    const key = `${body}|${k}`
    let v = this.positions.get(key)
    if (v === undefined) {
      const p = siderealPosition(this.jd(k), body, this.settings, this.geo)
      v = { lon: p.lon, speed: p.speedLon }
      this.positions.set(key, v)
    }
    return v
  }
  /** The sidereal longitude of a graha or of the Lagna at jd(k), as the trial chart computes it (memoised). */
  lon(body: PlanetId | 'As', k: number): number {
    if (body !== 'As') return this.position(body, k).lon
    let v = this.lagnas.get(k)
    if (v === undefined) {
      v = lagnaPosition(this.jd(k), this.geo, this.settings).lon
      this.lagnas.set(k, v)
    }
    return v
  }
  /** The graha's sidereal speed in longitude at jd(k), °/day (memoised); Ketu's is Rāhu's (astro-core §3.1). */
  speed(body: PlanetId, k: number): number {
    return this.position(body === 'Ke' ? 'Ra' : body, k).speed
  }
}

// ---------------------------------------------------------------------------------------------------
// §3.3: the counterpart offsets
// ---------------------------------------------------------------------------------------------------

/** cum(L): the full years of the lords before index i of a cyclic order table, from its first entry. */
function cumBefore(years: readonly number[], i: number): number {
  let s = 0
  for (let j = 0; j < i; j++) s += years[j] as number
  return s
}

const VIM_TABLE_YEARS = VIM_ORDER.map((p) => VIM_YEARS[p])
const YOGINI_TABLE_YEARS = YOGINI.map((y) => y.years)
const ASH_TABLE_YEARS = ASH_ORDER.map((p) => ashYears(p))

/**
 * §3.3 φ at one instant, in daśā years; its rate in daśā years per day (null under the longitude method); and i, the
 * index of the first lord L0 in the system's order table.
 */
interface CyclePoint {
  phi: number
  perDay: number | null
  lord: number
}

/**
 * §3.3 φ at one instant: the birth's position in the system's cycle, in daśā years, `cum(L0) + years(L0) × elapsed`,
 * from the seed longitude `lon` at the trial instant `jd` (DS §2.2, §3, §4.2: the seed, `startStar`, the balance method,
 * the Aṣṭottarī scheme). Under the time method `perDay` is φ's rate, `years(L0)` over the days of the span (the
 * nakṣatra's bhabhog, or the Aṣṭottarī group's or Abhijit part's span): elapsed grows linearly in the trial instant
 * between the nakṣatra's own ingress and egress (§3.5, DS §1.3).
 */
function cyclePosition(system: NakshatraSystem, settings: CalcSettings, eph: DashaEphemeris, jd: JdUt, lon: number): CyclePoint {
  const timeMethod = settings.dasha.dasha.balanceMethod === 'time'
  switch (system) {
    case 'vimshottari': {
      const vs = settings.dasha.vimshottari
      const { nak, frac } = nakshatraFraction(lon)
      const i = VIM_ORDER.indexOf(vimLordOfNak((nak + vs.startStar - 1) % 27))
      const years = VIM_TABLE_YEARS[i] as number
      // DS §2.6: the Lagna seed always uses the longitude fraction
      if (!timeMethod || vs.seed === 'lagna') return { phi: cumBefore(VIM_TABLE_YEARS, i) + years * frac, perDay: null, lord: i }
      const stay = nakshatraStayAt(eph, jd, nak)
      return { phi: cumBefore(VIM_TABLE_YEARS, i) + years * stay.elapsed, perDay: years / stay.days, lord: i }
    }
    case 'yogini': {
      const { nak, frac } = nakshatraFraction(lon)
      const i = firstYoginiIndex(nak)
      const years = YOGINI_TABLE_YEARS[i] as number
      if (!timeMethod) return { phi: cumBefore(YOGINI_TABLE_YEARS, i) + years * frac, perDay: null, lord: i }
      const stay = nakshatraStayAt(eph, jd, nak)
      return { phi: cumBefore(YOGINI_TABLE_YEARS, i) + years * stay.elapsed, perDay: years / stay.days, lord: i }
    }
    case 'ashtottari': {
      if (!timeMethod) {
        const st = ashtottariStart(lon, settings, jd, eph)
        const i = ASH_ORDER.indexOf(st.lord)
        return { phi: cumBefore(ASH_TABLE_YEARS, i) + (ASH_TABLE_YEARS[i] as number) * st.elapsed, perDay: null, lord: i }
      }
      // DS §4.2 and §1.8 under the time method: the stay in the k-th nakṣatra of the lord's group of c (elapsed
      // (k + f) / c, span c × bhabhog), or under bphs28Abhijit in the j-th of the Saturn group's four parts (elapsed
      // (j + f) / 4, span 4 × the part's stay)
      const { nak } = nakshatraFraction(lon)
      const g = ASH_GROUP[nak]
      if (g === undefined) throw new Error(`dashaBoundaryEnvelope: no Aṣṭottarī group for nakṣatra ${nak}`)
      const i = ASH_ORDER.indexOf(g.L)
      const years = ASH_TABLE_YEARS[i] as number
      let elapsed: number
      let spanDays: number
      if (g.L === 'Sa' && settings.dasha.ashtottari.nakshatraScheme === 'bphs28Abhijit') {
        const j = abhijitPart(lon)
        const stay = stayAt(eph, jd, ABHIJIT_BOUNDS[j] as number, ABHIJIT_BOUNDS[j + 1] as number)
        elapsed = (j + stay.elapsed) / 4
        spanDays = 4 * stay.days
      } else {
        const stay = nakshatraStayAt(eph, jd, nak)
        elapsed = (g.k + stay.elapsed) / g.c
        spanDays = g.c * stay.days
      }
      return { phi: cumBefore(ASH_TABLE_YEARS, i) + years * elapsed, perDay: years / spanDays, lord: i }
    }
  }
}

/**
 * §3.5 under `balanceMethod = 'time'`: the Moon's stay in the arc [a, b) that holds it at a run's anchor jd, by DS §1.3's
 * roots (Newton from jd − 0.5 d and from jd + 0.5 d), with `elapsed = (jd − ingress) / (egress − ingress)` exactly as
 * computed, never clamped or refused. At the anchor e − 1 the Moon reaches b within the next ms, so the egress root can
 * round onto jd itself and `elapsed` is then 1 (DA2-D-10); a birth tree's check that its roots bracket the birth
 * (`timeFractionInArc`) does not apply.
 */
function stayAt(eph: DashaEphemeris, jd: JdUt, a: number, b: number): { elapsed: number; days: number } {
  const ingress = moonCrossing(eph, a, jd - 0.5)
  const egress = moonCrossing(eph, b, jd + 0.5)
  return { elapsed: (jd - ingress) / (egress - ingress), days: egress - ingress }
}

/** DS §1.3: `stayAt` on the arc of nakṣatra `nak`, [nak · 40/3, ((nak + 1) mod 27) · 40/3). */
function nakshatraStayAt(eph: DashaEphemeris, jd: JdUt, nak: number): { elapsed: number; days: number } {
  return stayAt(eph, jd, (nak * 40) / 3, (((nak + 1) % 27) * 40) / 3)
}

/** §3.5 `E_struct`: the seed's nakṣatra index, or under `bphs28Abhijit` the 28-part index of DS §4.2. */
function seedClass(system: NakshatraSystem, settings: CalcSettings, lon: number): number {
  const { nak } = nakshatraFraction(lon)
  if (system === 'ashtottari' && settings.dasha.ashtottari.nakshatraScheme === 'bphs28Abhijit') {
    if (ASH_GROUP[nak]?.L === 'Sa') return 19 + abhijitPart(lon)
    return nak < 19 ? nak : nak + 1
  }
  return nak
}

/**
 * §3.3: `wrap(x, M) = x − M × ⌊x / M + ½⌋`, for Θ (M = C) and g (M = m). No jump of the tables is C/2 and no step of the
 * first lord's index is m/2, so the floor never meets a half there.
 */
function wrap(x: number, m: number): number {
  return x - m * Math.floor(x / m + 0.5)
}

/** ⌈a / b⌉ for integers a and b > 0, never −0 (§3.3 s_b). */
function ceilDiv(a: number, b: number): number {
  const q = Math.floor(a / b)
  return q * b === a ? q : q + 1
}

/** The years of the i-th MD of a Chara tree (DS §5.5: odd cycles years₁, even cycles years₂). */
function charaMdYears(det: CharaDetails, i: number): number {
  const cycle = 1 + Math.floor(i / 12)
  const years = (cycle % 2 === 1 ? det.years1 : det.years2)[det.sequence[i % 12] as SignIndex]
  if (years === undefined) throw new Error(`dashaBoundaryEnvelope: no Chara years for MD ${i}`)
  return years
}

/**
 * §3.3 Chara: the start offset, in the tree whose details are `det`, of the period with P's MD cycle number and key path,
 * with the tree's own arithmetic: MD offsets the running integer sums from 0 (DS §1.4), each deeper start
 * `parentStart + (DY × i) / 12` of the parent's span DY (DS §1.1, twelve equal children in `charaAdOrder`). The cycles
 * continue past the tree's stop until the period exists (DS §5.5).
 */
function charaStartYears(det: CharaDetails, p: DashaPeriod): number {
  const md = p.path[0] as SignIndex
  const i = ((p.cycle ?? 1) - 1) * 12 + det.sequence.indexOf(md)
  let start = 0
  for (let j = 0; j < i; j++) start += charaMdYears(det, j)
  let end = start + charaMdYears(det, i)
  for (let level = 1; level < p.path.length; level++) {
    const idx = charaAdOrder(p.path[level - 1] as SignIndex).indexOf(p.path[level] as SignIndex)
    const span = end - start
    const s = idx === 0 ? start : start + (span * idx) / 12
    end = idx === 11 ? end : start + (span * (idx + 1)) / 12
    start = s
  }
  return start
}

// ---------------------------------------------------------------------------------------------------
// §3.5 calendarYear: the zone clock, the trial year maps, and `E_cal` (where the trial's anniversaries can jump)
// ---------------------------------------------------------------------------------------------------

/** dashas §1.2.2 `offMs(u)`: the zone's offset at the UTC ms u, in integer ms east of UTC. */
function offsetMsOf(z: DashaCalendarZone): (u: number) => number {
  if (z.kind === 'fixed') {
    const o = Math.round(60000 * z.offsetMinutes)
    return () => o
  }
  if (z.kind === 'clock') {
    const segments = z.segments
    return (u) => {
      const s = clockSegmentAt(segments, u)
      if (s === null) throw new Error(`dashaBoundaryEnvelope: no clock segment at ${u}`)
      return s.kind === 'zone' ? Math.round(60000 * zoneOffsetMinutes(s.zone, u)) : Math.round(60000 * s.offsetMinutes)
    }
  }
  const zone = z.zone
  return (u) => Math.round(60000 * zoneOffsetMinutes(zone, u))
}

interface Transition {
  /** The first UTC ms of the new offset. */
  at: number
  before: number
  after: number
}

/**
 * §3.5 "Zone offsets under `calendarYear`": the zone's `offMs(u)` for one request, read through its transitions, found
 * once for each clock hour touched: `offMs` at the hour's two ends, and where they differ the first ms of the new
 * offset, by bisection on integers. It equals the zone's own `offMs(u)` wherever the zone changes its offset at most
 * once within a clock hour and does not change it back within the hour.
 */
export class ZoneClock {
  private readonly raw: (u: number) => number
  /** `offMs` at the start of clock hour h, by h. */
  private readonly starts = new Map<number, number>()
  /** The transition within clock hour h (its `at` in (hH, (h + 1)H]), or null when the hour's two ends agree. */
  private readonly hours = new Map<number, Transition | null>()

  constructor(z: DashaCalendarZone) {
    this.raw = offsetMsOf(z)
  }

  private startOf(h: number): number {
    let v = this.starts.get(h)
    if (v === undefined) {
      v = this.raw(h * MS_PER_HOUR)
      this.starts.set(h, v)
    }
    return v
  }

  private hour(h: number): Transition | null {
    let t = this.hours.get(h)
    if (t === undefined) {
      const before = this.startOf(h)
      const after = this.startOf(h + 1)
      if (before === after) {
        t = null
      } else {
        let lo = h * MS_PER_HOUR
        let hi = lo + MS_PER_HOUR
        while (hi - lo > 1) {
          const mid = Math.floor((lo + hi) / 2)
          if (this.raw(mid) === before) lo = mid
          else hi = mid
        }
        t = { at: hi, before, after }
      }
      this.hours.set(h, t)
    }
    return t
  }

  /** `offMs(u)`, u an integer UTC ms. */
  off(u: number): number {
    const h = Math.floor(u / MS_PER_HOUR)
    const t = this.hour(h)
    if (t === null) return this.startOf(h)
    return u < t.at ? t.before : t.after
  }

  /** The transitions whose first ms of the new offset lies in (from, to], ascending. */
  transitionsIn(from: number, to: number): Transition[] {
    const out: Transition[] = []
    for (let h = Math.floor(from / MS_PER_HOUR); h <= Math.floor(to / MS_PER_HOUR); h++) {
      const t = this.hour(h)
      if (t !== null && t.at > from && t.at <= to) out.push(t)
    }
    return out
  }
}

/** dashas §1.2.2's birth quantities of one trial tree under `calendarYear`. */
interface TrialBirth {
  /** `B`, the base of every anniversary n ≠ 0. */
  base: JdUt
  o0: number
  d0: number
  t0: number
  year: number
  month: number
  day: number
  /** A(n) by n, n ≠ 0. */
  anniversaries: Map<number, JdUt>
}

/**
 * §3.5 "Zone offsets under `calendarYear`": `inst_k(y)` of the trial tree at k (k an integer ms of the trial offset),
 * dashas §1.2.2's formulas with the zone's offsets read on `clock`: `B` = `JD_UNIX_EPOCH + (birthUtcMs + k) / 86400000`,
 * or jd(k) when the zone carries no `birthUtcMs`; A(0) = jd(k); A(n) = B + (Dn − D0) + (o0 − oStar) / 86400000;
 * `instant(y)` = A(n), or A(n) + f × (A(n + 1) − A(n)). Bit-identical to the model dashas §1.2.2 builds for the trial
 * chart (`makeCalendarYearModel(jd(k), z with birthUtcMs + k)`) where `clock` equals the zone (§9 item 2).
 */
export function trialCalendarMap(z: DashaCalendarZone, jdUt: JdUt, clock: ZoneClock): (k: number, y: number) => JdUt {
  const births = new Map<number, TrialBirth>()
  const birthAt = (k: number): TrialBirth => {
    let b = births.get(k)
    if (b === undefined) {
      const jd = jdAtMs(jdUt, k)
      const u0 = z.birthUtcMs === undefined ? Math.floor((jd - JD_UNIX_EPOCH) * MS_PER_DAY + 0.5) : z.birthUtcMs + k
      const o0 = clock.off(u0)
      const w0 = u0 + o0
      const d0 = Math.floor(w0 / MS_PER_DAY)
      const civil = civilFromDays(d0)
      const base = z.birthUtcMs === undefined ? jd : JD_UNIX_EPOCH + (z.birthUtcMs + k) / MS_PER_DAY
      b = { base, o0, d0, t0: w0 - d0 * MS_PER_DAY, year: civil.year, month: civil.month, day: civil.day, anniversaries: new Map() }
      births.set(k, b)
    }
    return b
  }
  const anniversary = (k: number, n: number): JdUt => {
    if (n === 0) return jdAtMs(jdUt, k)
    const b = birthAt(k)
    const hit = b.anniversaries.get(n)
    if (hit !== undefined) return hit
    const year = b.year + n
    const day = b.month === 2 && b.day === 29 && !isLeapYear(year) ? 28 : b.day
    const dn = dayIndex(year, b.month, day)
    const wall = dn * MS_PER_DAY + b.t0
    let oStar = b.o0
    if (z.kind !== 'fixed') {
      const offs = new Set<number>()
      for (let j = -OFFSET_WINDOW_HOURS; j <= OFFSET_WINDOW_HOURS; j++) offs.add(clock.off(wall + j * MS_PER_HOUR))
      const valid = [...offs].filter((o) => clock.off(wall - o) === o)
      if (valid.length > 0) oStar = valid.includes(b.o0) ? b.o0 : Math.max(...valid)
      else oStar = clock.off(wall - Math.max(...offs))
    }
    const a = b.base + (dn - b.d0) + (b.o0 - oStar) / MS_PER_DAY
    b.anniversaries.set(n, a)
    return a
  }
  return (k, y) => {
    const n = Math.floor(y)
    const f = y - n
    if (f === 0) return anniversary(k, n)
    const an = anniversary(k, n)
    return an + f * (anniversary(k, n + 1) - an)
  }
}

/**
 * §3.5 `E_cal` as candidates, for one request: every k of [−U, U] next to (k − 1, k, k + 1) an instant where the trial's
 * birth meets a zone transition (`o0`) or a wall midnight (`D0`), or where an anniversary n meets a transition through
 * its ±36 h sample (`L_n + j h = τ`) or its existence test (`L_n − o = τ`). The birth's candidates are found once, and
 * each anniversary's once, whatever the boundaries that read it (§11). A non-edge among them is harmless (§3.5).
 */
class CalendarEdges {
  /** dashas §1.2.2 u0: the birth's UTC ms (the trial's is u0 + k, or the nearest ms of jd(k) without birthUtcMs). */
  private readonly u0: number
  private readonly o0s: readonly number[]
  private readonly d0s: readonly number[]
  private readonly birth: readonly number[]
  private readonly byYear = new Map<number, readonly number[]>()

  constructor(
    private readonly z: DashaCalendarZone,
    private readonly clock: ZoneClock,
    jdUt: JdUt,
    private readonly uMs: number,
  ) {
    this.u0 = z.birthUtcMs ?? Math.floor((jdUt - JD_UNIX_EPOCH) * MS_PER_DAY + 0.5)
    const out = new Set<number>()
    const u0 = this.u0
    const birthSide = z.kind === 'fixed' ? [] : clock.transitionsIn(u0 - uMs - 1, u0 + uMs + 1)
    for (const t of birthSide) this.add(out, t.at - u0)
    const o0s = [...new Set<number>([clock.off(u0 - uMs), ...birthSide.map((t) => t.after)])]
    const d0s = new Set<number>()
    for (const o of o0s) {
      const first = Math.floor((u0 - uMs + o) / MS_PER_DAY)
      const last = Math.floor((u0 + uMs + o) / MS_PER_DAY)
      for (let m = first; m <= last + 1; m++) this.add(out, m * MS_PER_DAY - u0 - o)
      for (let m = first; m <= last; m++) d0s.add(m)
    }
    this.o0s = o0s
    this.d0s = [...d0s]
    this.birth = [...out]
  }

  /** k − 1, k and k + 1, each kept when it lies in [−U, U]. */
  private add(out: Set<number>, k: number): void {
    for (let x = k - 1; x <= k + 1; x++) if (x >= -this.uMs && x <= this.uMs) out.add(x)
  }

  /** The candidates of the birth and of the anniversaries `ns` (§3.5 `M_b`). */
  candidates(ns: readonly number[]): number[] {
    const out = new Set<number>(this.birth)
    if (this.z.kind === 'fixed') return [...out]
    for (const n of ns) for (const k of this.anniversary(n)) out.add(k)
    return [...out]
  }

  /** The candidates of anniversary n: one hourly transition scan over its reach from every (D0, o0) of the birth side. */
  private anniversary(n: number): readonly number[] {
    const hit = this.byYear.get(n)
    if (hit !== undefined) return hit
    const out = new Set<number>()
    if (n !== 0) {
      // A(0) is the trial birth itself
      const bases: number[] = []
      for (const d0 of this.d0s) {
        const birth = civilFromDays(d0)
        const day = birth.month === 2 && birth.day === 29 && !isLeapYear(birth.year + n) ? 28 : birth.day
        const dn = dayIndex(birth.year + n, birth.month, day)
        for (const o0 of this.o0s) bases.push((dn - d0) * MS_PER_DAY + this.u0 + o0) // L_n(k) = base + k on the run of (D0, o0)
      }
      const reach = this.uMs + (2 * OFFSET_WINDOW_HOURS + 2) * MS_PER_HOUR
      const near = this.clock.transitionsIn(Math.min(...bases) - reach, Math.max(...bases) + reach)
      for (const base of bases) {
        const local = near.filter((t) => t.at >= base - reach && t.at <= base + reach)
        const offs = new Set<number>([...this.o0s, ...local.flatMap((t) => [t.before, t.after])])
        for (const t of local) {
          for (let j = -OFFSET_WINDOW_HOURS; j <= OFFSET_WINDOW_HOURS; j++) this.add(out, t.at - j * MS_PER_HOUR - base)
          for (const o of offs) this.add(out, t.at + o - base)
        }
      }
    }
    const list = [...out]
    this.byYear.set(n, list)
    return list
  }
}

// ---------------------------------------------------------------------------------------------------
// DA2: the envelope
// ---------------------------------------------------------------------------------------------------

export interface EnvelopeArgs {
  system: DashaSystem
  uncertaintySec: number
  depth: number
  startJdUt: JdUt
  endJdUt: JdUt
}

/** A piece of §3.4: [min, max] of the shift in days over one stretch between the counterpart's jumps. */
type ShiftPiece = [number, number]

/** DA2 on a computed chart, with `E_struct` (§3.5) for the cross-check dump (§7.2). */
export interface EnvelopeResult {
  envelope: DashaBoundaryEnvelope
  /** §3.5 `E_struct`, ascending. */
  edgesMs: number[]
}

const plusZero = (x: number): number => (x === 0 ? 0 : x)

/**
 * DA2 (§3.2–§3.5) on the chart's own tree of `args.system`. INVALID_INPUT for a Lagna seed (Chara, or Viṃśottarī with
 * `vimshottari.seed = 'lagna'`) beyond the polar rule; DATE_OUT_OF_RANGE when a trial instant is outside the ephemeris
 * or a true-solar boundary of a trial tree is undefined (DS §1.2 R1); CANCELLED when `signal` is aborted.
 */
export function dashaEnvelopeFrom(chart: ChartResult, args: EnvelopeArgs, signal?: CancelSignal): EnvelopeResult {
  const { system, uncertaintySec } = args
  const settings = chart.settings
  const tree = chart.dashas[system]
  const jdUt = tree.jdBirthUt
  const lagnaSeed = system === 'chara' || (system === 'vimshottari' && settings.dasha.vimshottari.seed === 'lagna')
  if (lagnaSeed && !lagnaStabilityComputed(jdUt, chart.input.place.lat)) {
    throw new TimeError('INVALID_INPUT', 'dashaBoundaryEnvelope: beyond the polar rule the Lagna does not move monotonically, so its ±U positions are not facts (astro-core §1.4.4)')
  }
  const uMs = 1000 * uncertaintySec
  const geo = chartGeo(chart)
  const sky = new TrialSky(jdUt, settings, geo)
  if (sky.jd(-uMs) < JD_UT_MIN || sky.jd(uMs) > JD_UT_MAX) {
    throw new TimeError('DATE_OUT_OF_RANGE', 'dashaBoundaryEnvelope: a trial birth instant is outside the ephemeris range')
  }
  const d = Math.min(args.depth, tree.maxLevels)
  const boundaries = boundariesOf(tree, args.startJdUt, args.endJdUt, d, expanderOf(chart, tree), signal)

  // §3.5 step 1: E_struct; the counterpart y_b(k) (§3.3) and its jumps J_b (§3.4)
  const edgesMs =
    system === 'chara'
      ? charaEdges(sky, settings, uMs, signal)
      : edgesOf((k) => String(seedClass(system, settings, seedLon(sky, settings, system, k))), splitGrid(uMs), signal)
  const counterparts = system === 'chara' ? charaCounterparts(sky, settings, edgesMs, uMs) : nakshatraCounterparts(sky, settings, system, edgesMs)
  // the runs of E_struct start at −U and at each edge; K_struct holds both sides of every edge
  const structK = candidateSet([-uMs, 0, uMs], edgesMs)

  // calendarYear: the zone, read through one clock per request (§3.5 "Zone offsets under calendarYear")
  const zone = tree.yearLength === 'calendarYear' ? calendarZoneOf(tree) : null
  const cal = zone === null ? null : { zone, clock: new ZoneClock(zone) }
  const instantAt = cal === null ? trueSolarInstants(tree, sky) : trialCalendarMap(cal.zone, jdUt, cal.clock)
  const calendar = cal === null || uMs === 0 ? null : new CalendarEdges(cal.zone, cal.clock, jdUt, uMs)
  const rows: DashaBoundaryEnvelope['boundaries'] = []
  for (const { period: p, path } of boundaries) {
    poll(signal)
    const y = (k: number): number => counterparts.offset(p, k)
    // §3.5 step 2: K_b, with E_cal of the anniversaries M_b this boundary's counterparts read
    const ks = calendar === null ? structK : candidateSet(structK, [], calendar.candidates(anniversariesRead(y, uMs, edgesMs)))
    const shifts = ks.map((k) => (instantAt === null ? k / MS_PER_DAY + (y(k) - p.startYearsFromBirth) * tree.yearDays : instantAt(k, y(k)) - p.startJdUt))
    let minus = Infinity
    let plus = -Infinity
    for (const s of shifts) {
      if (s < minus) minus = s
      if (s > plus) plus = s
    }
    rows.push({ path, level: p.level, jdUt: p.startJdUt, shiftMinusDays: plusZero(minus), shiftPlusDays: plusZero(plus), pieces: piecesOf(ks, shifts, counterparts.jumps(p)) })
  }
  let maxDevDays = 0
  for (const r of rows) maxDevDays = Math.max(maxDevDays, -r.shiftMinusDays, r.shiftPlusDays)
  return { envelope: { system, uncertaintySec, boundaries: rows, maxDevDays: plusZero(maxDevDays) }, edgesMs }
}

/** {base} ∪ {e − 1, e : e ∈ edges} ∪ extra, ascending and unique. */
function candidateSet(base: readonly number[], edges: readonly number[], extra: readonly number[] = []): number[] {
  const s = new Set<number>([...base, ...extra])
  for (const e of edges) {
    s.add(e - 1)
    s.add(e)
  }
  return [...s].sort((a, b) => a - b)
}

/**
 * §3.5 `M_b`: over each run [p, q] of `E_struct` (from −U and from each edge), the anniversaries ⌊min⌋ … ⌊max⌋ + 1 of
 * y_b(p) and y_b(q). y_b is monotonic on such a run (constant for Chara), and `instant(y)` reads A(⌊y⌋) and
 * A(⌊y⌋ + 1) only.
 */
function anniversariesRead(y: (k: number) => number, uMs: number, edgesMs: readonly number[]): number[] {
  const ns = new Set<number>()
  const starts = [-uMs, ...edgesMs]
  for (let i = 0; i < starts.length; i++) {
    const a = y(starts[i] as number)
    const b = y(i + 1 < starts.length ? (starts[i + 1] as number) - 1 : uMs)
    for (let n = Math.floor(Math.min(a, b)); n <= Math.floor(Math.max(a, b)) + 1; n++) ns.add(n)
  }
  return [...ns]
}

/**
 * §3.4 pieces: the [min, max] of the shift over the members of K_b in each stretch (a new stretch begins at each jump,
 * which K_b holds), in ascending order of min, each merged with the one before it while its min ≤ that one's max.
 */
function piecesOf(ks: readonly number[], shifts: readonly number[], jumps: readonly number[]): ShiftPiece[] {
  const spans: ShiftPiece[] = []
  let next = 0
  let current: ShiftPiece | null = null
  ks.forEach((k, i) => {
    const s = shifts[i] as number
    let crossed = false
    while (next < jumps.length && (jumps[next] as number) <= k) {
      next++
      crossed = true
    }
    if (current === null || crossed) {
      current = [s, s]
      spans.push(current)
    } else {
      if (s < current[0]) current[0] = s
      if (s > current[1]) current[1] = s
    }
  })
  spans.sort((a, b) => a[0] - b[0])
  const out: ShiftPiece[] = []
  for (const [lo, hi] of spans) {
    const last = out.at(-1)
    if (last !== undefined && lo <= last[1]) last[1] = Math.max(last[1], hi)
    else out.push([lo, hi])
  }
  return out.map(([lo, hi]) => [plusZero(lo), plusZero(hi)])
}

function calendarZoneOf(tree: DashaTree): DashaCalendarZone {
  if (tree.calendarZone === undefined) throw new Error('dashaBoundaryEnvelope: a calendarYear tree without its calendar zone')
  return tree.calendarZone
}

/** The seed longitude of a nakṣatra system at jd(k): the Moon's, or the Lagna's under `vimshottari.seed = 'lagna'`. */
function seedLon(sky: TrialSky, settings: CalcSettings, system: NakshatraSystem, k: number): number {
  return system === 'vimshottari' && settings.dasha.vimshottari.seed === 'lagna' ? sky.lon('As', k) : sky.lon('Mo', k)
}

/** The anchor of k's run of E_struct: 0 for the run holding 0, else the run's instant nearest 0 (e for k > 0, e − 1 for k < 0). */
function runAnchor(edgesMs: readonly number[], k: number): number {
  let j = 0
  if (k > 0) {
    for (const e of edgesMs) if (e <= k && e > j) j = e
  } else {
    for (const e of edgesMs) if (e > k && e - 1 < j) j = e - 1
  }
  return j
}

/** §3.3 and §3.4 for one request: the counterpart offset y_b(k) and the jumps `J_b`. */
interface Counterparts {
  /** §3.3 y_b(k) of the boundary whose period is `p`, at any integer k of [−U, U]. */
  offset(p: DashaPeriod, k: number): number
  /** §3.4 `J_b` of the boundary whose period is `p`, ascending. */
  jumps(p: DashaPeriod): readonly number[]
}

/** The 27-nakṣatra indices of Revatī and Aśvinī: Yoginī's φ jumps where the Moon passes from one to the other (§3.3). */
const REVATI = 26
const ASHVINI = 0

/** §3.3 the order table of each nakṣatra system, whose index is i(k); its length is m. */
const ORDER_TABLE: Readonly<Record<NakshatraSystem, readonly DashaKey[]>> = { vimshottari: VIM_ORDER, yogini: YOGINI_NAMES, ashtottari: ASH_ORDER }

/**
 * §3.3 nakṣatra systems: y_b(k) = (y_b − Θ(k)) + C × s_b(k), the period of the trial tree with P_b's MD cycle and key
 * path. Θ is the cycle position φ lifted off the circle and g(k) the trial tree's first MD counted in MDs from T0's,
 * both walked outward from 0 over 0 and both sides of every edge (§3.5 step 3): between two consecutive walked instants
 * there is no edge, so the wrapped steps are φ's own change and the first lord's. s_b(k) = ⌈(g(k) − r_b) / m⌉, r_b the
 * place of P_b's MD in a cycle counted from T0's first MD; it is constant on each run of E_struct, and J_b holds the
 * edges where it changes (and Yoginī's Revatī/Aśvinī jumps).
 */
function nakshatraCounterparts(sky: TrialSky, settings: CalcSettings, system: NakshatraSystem, edgesMs: readonly number[]): Counterparts {
  const c = CYCLE_YEARS[system]
  const table = ORDER_TABLE[system]
  const m = table.length
  const pointMemo = new Map<number, CyclePoint>()
  const pointAt = (k: number): CyclePoint => {
    let v = pointMemo.get(k)
    if (v === undefined) {
      v = cyclePosition(system, settings, sky.eph, sky.jd(k), seedLon(sky, settings, system, k))
      pointMemo.set(k, v)
    }
    return v
  }
  // Under the time method one run of E_struct is one nakṣatra (or Abhijit part) with one ingress and egress: they are
  // found once, at the run's anchor, and φ moves by its rate times (k − anchor) / 86400000 days, so that a root found
  // afresh per trial instant does not add its own rounding to Θ.
  const phi = (k: number): number => {
    const a = runAnchor(edgesMs, k)
    const p = pointAt(a)
    if (a === k) return p.phi
    return p.perDay === null ? pointAt(k).phi : p.phi + (p.perDay * (k - a)) / MS_PER_DAY
  }
  const lordAt = (k: number): number => pointAt(runAnchor(edgesMs, k)).lord
  // the anchors of the walk: 0 and both sides of every edge; any other k is reached from the anchor of its own run
  const anchors = candidateSet([0], edgesMs)
  const thetaAt = new Map<number, number>([[0, 0]])
  const gAt = new Map<number, number>([[0, 0]])
  const i0 = anchors.indexOf(0)
  for (let i = i0 + 1; i < anchors.length; i++) {
    const k = anchors[i] as number
    const prev = anchors[i - 1] as number
    thetaAt.set(k, (thetaAt.get(prev) as number) + wrap(phi(k) - phi(prev), c))
    gAt.set(k, (gAt.get(prev) as number) + wrap(lordAt(k) - lordAt(prev), m))
  }
  for (let i = i0 - 1; i >= 0; i--) {
    const k = anchors[i] as number
    const next = anchors[i + 1] as number
    thetaAt.set(k, (thetaAt.get(next) as number) - wrap(phi(next) - phi(k), c))
    gAt.set(k, (gAt.get(next) as number) - wrap(lordAt(next) - lordAt(k), m))
  }
  const theta = (k: number): number => {
    const hit = thetaAt.get(k)
    if (hit !== undefined) return hit
    const j = runAnchor(edgesMs, k)
    const v = (thetaAt.get(j) as number) + wrap(phi(k) - phi(j), c)
    thetaAt.set(k, v)
    return v
  }
  // g is constant on each run of E_struct, so its value at the run's anchor serves every k of the run
  const g = (k: number): number => gAt.get(runAnchor(edgesMs, k)) as number
  const lord0 = lordAt(0)
  /** r_b = (i_b − i(0)) mod m, i_b the index of the lord of P_b's MD. */
  const placeInCycle = (p: DashaPeriod): number => {
    const ib = table.indexOf(p.path[0] as DashaKey)
    if (ib < 0) throw new Error(`dashaBoundaryEnvelope: ${String(p.path[0])} is not a ${system} lord`)
    return (((ib - lord0) % m) + m) % m
  }
  const cycles = (r: number, k: number): number => ceilDiv(g(k) - r, m)
  const cls = (k: number): number => seedClass(system, settings, seedLon(sky, settings, system, k))
  const tableJumps = system === 'yogini' ? edgesMs.filter((e) => cls(e - 1) === REVATI && cls(e) === ASHVINI) : []
  const jumpsByPlace = new Map<number, readonly number[]>()
  return {
    offset: (p, k) => p.startYearsFromBirth - theta(k) + c * cycles(placeInCycle(p), k),
    jumps: (p) => {
      const r = placeInCycle(p)
      let js = jumpsByPlace.get(r)
      if (js === undefined) {
        const changed = edgesMs.filter((e) => cycles(r, e) !== cycles(r, e - 1))
        js = [...new Set([...changed, ...tableJumps])].sort((x, y) => x - y)
        jumpsByPlace.set(r, js)
      }
      return js
    },
  }
}

/**
 * §3.3 Chara: y_b(k) is the start offset of the counterpart (same MD cycle, same key path) in the trial tree of the run
 * of E_struct that holds k; the tree's details are read once per run, at its first instant. Its jumps are the edges at
 * which that offset changes (§3.4).
 */
function charaCounterparts(sky: TrialSky, settings: CalcSettings, edgesMs: readonly number[], uMs: number): Counterparts {
  const runStarts = [-uMs, ...edgesMs]
  const details = runStarts.map((k) => {
    const lons = {} as Record<PlanetId, number>
    for (const g of PLANET_IDS) lons[g] = sky.lon(g, k)
    return charaDetails(charaChartFromLongitudes(sky.lon('As', k), lons), settings)
  })
  const runOf = (k: number): CharaDetails => {
    let i = 0
    while (i + 1 < runStarts.length && (runStarts[i + 1] as number) <= k) i++
    return details[i] as CharaDetails
  }
  return {
    offset: (p, k) => charaStartYears(runOf(k), p),
    jumps: (p) => edgesMs.filter((e) => charaStartYears(runOf(e), p) !== charaStartYears(runOf(e - 1), p)),
  }
}

/** §3.5: the two degree comparisons of DS §5.3 step 4 under `chara.variant = 'knrao'`, `degInSign(A) > degInSign(B)`. */
const KNRAO_PAIRS: readonly (readonly [PlanetId, PlanetId])[] = [
  ['Ma', 'Ke'],
  ['Sa', 'Ra'],
]

/**
 * §3.5: the grahas whose speed can change sign, so whose stations split Chara's edge search. The Sun and the Moon never
 * station, and Ketu's speed is Rāhu's (astro-core §3.1), so Rāhu's stations are Ketu's.
 */
const STATIONING: readonly PlanetId[] = ['Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra']

/**
 * §3.5: the split points of Chara's edge search in (−U, U), ascending and unique: the stations of every graha that can
 * station and, when `knrao`, the sign changes of the two compared speed differences `speed(A) − speed(B)` (DS §5.3 step
 * 4). The sampling step is 1 hour, and `CHUNK_MS` for a node's speed under `trueNodes` (for its stations, and for a
 * difference with it).
 */
export function charaSplits(speed: SkyAt['speed'], uMs: number, trueNodes: boolean, knrao: boolean, signal?: CancelSignal): number[] {
  const stepOf = (g: PlanetId): number => (trueNodes && (g === 'Ra' || g === 'Ke') ? CHUNK_MS : MS_PER_HOUR)
  const splits = new Set<number>()
  for (const g of STATIONING) {
    poll(signal)
    for (const k of signChanges((t) => speed(g, t), uMs, stepOf(g))) splits.add(k)
  }
  if (knrao) {
    for (const [a, b] of KNRAO_PAIRS) {
      poll(signal)
      for (const k of signChanges((t) => speed(a, t) - speed(b, t), uMs, Math.min(stepOf(a), stepOf(b)))) splits.add(k)
    }
  }
  return [...splits].filter((k) => k > -uMs && k < uMs).sort((x, y) => x - y)
}

/**
 * §3.5 E_struct for Chara: the Lagna's sign, the nine grahas' signs and, under `knrao`, the two degree comparisons of DS
 * §5.3 step 4, on the grid split at `charaSplits`.
 */
export function charaEdges(sky: SkyAt, settings: CalcSettings, uMs: number, signal?: CancelSignal): number[] {
  if (uMs === 0) return []
  const knrao = settings.dasha.chara.variant === 'knrao'
  const splits = charaSplits((g, k) => sky.speed(g, k), uMs, settings.core.nodes.type === 'true', knrao, signal)
  const deg = (g: PlanetId, k: number): number => splitLongitude(sky.lon(g, k)).deg
  const c = (k: number): string => {
    const parts = [splitLongitude(sky.lon('As', k)).sign, ...PLANET_IDS.map((g) => splitLongitude(sky.lon(g, k)).sign)].join(',')
    return knrao ? `${parts};${KNRAO_PAIRS.map(([a, b]) => (deg(a, k) > deg(b, k) ? 1 : 0)).join('')}` : parts
  }
  return edgesOf(c, splitGrid(uMs, splits), signal)
}

/**
 * §3.4: the year-to-instant map inst_k of the trial tree at k under `trueSolarSidereal` (null for the linear year models,
 * whose shift is `k / 86400000 + (y_b(k) − y_b) × yd`; `calendarYear` has `trialCalendarMap`). Each trial instant's map
 * is built once per request.
 */
function trueSolarInstants(tree: DashaTree, sky: TrialSky): ((k: number, y: number) => number) | null {
  if (tree.yearLength !== 'trueSolarSidereal') return null
  const maps = new Map<number, (y: number) => JdUt | null>()
  return (k, y) => {
    let f = maps.get(k)
    if (f === undefined) {
      f = makeTrueSolarInstant(sky.jd(k), sky.eph)
      maps.set(k, f)
    }
    const t = f(y)
    if (t === null) throw new TimeError('DATE_OUT_OF_RANGE', 'dashaBoundaryEnvelope: a true-solar boundary of a trial tree is outside the ephemeris range (dashas §1.2 R1)')
    return t
  }
}

/** DA2 (§3): INVALID_INPUT for an unknown birth time (§3.1); the rest as `dashaEnvelopeFrom`. */
export function dashaBoundaryEnvelope(req: DashaBoundaryEnvelopeRequest, opts: { signal?: CancelSignal } = {}): DashaBoundaryEnvelope {
  refuseUnknownTime(req, 'dashaBoundaryEnvelope')
  poll(opts.signal)
  const chart = computeChart(req.input, req.settings, { sensitivity: false })
  return dashaEnvelopeFrom(chart, req, opts.signal).envelope
}
