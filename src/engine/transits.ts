/**
 * Transits (docs/spec/transits.md; plan E13a, plan-fixes E13 items 1–3): the transit ledger (§3) and the Saturn cycle
 * (§4). Gocara from the natal Moon (§5) and the kakṣyā (§6) are the pure modules src/shared/astro/gochara.ts and
 * src/shared/astro/kakshya.ts (D24); `gochara` is re-exported here. W1 owner E13a.
 *
 * Event set (§3.1–§3.4): every body is sampled on a fixed grid anchored at the window start; a change of the motion
 * predicate `v_geo < 0` (the geocentric sidereal speed, §2) between two samples is one station, and inside each
 * monotonic sub-interval a change of class is one crossing. Every emitted crossing instant is a boundary of the
 * classifying predicate to ≤ 1 ms (§3.5, R36, INV-059); where the predicate can change several times in a bracket (the
 * true node, topocentric Ma–Sa, and the slow brackets of Ma–Sa next to their stations) it is the reference bisection of
 * the bracket, bit for bit.
 */
import type {
  CalcSettings,
  ChartInput,
  ChartResult,
  ChartWarning,
  GeoPosition,
  GocharaRow,
  JdUt,
  NatalRef,
  PlanetId,
  Place,
  SaturnCycle,
  SaturnMerged,
  SaturnMoonSignZones,
  SaturnRaw,
  SaturnZone,
  SignIndex,
  TransitBodyState,
  TransitCrossing,
  TransitEvent,
  TransitLedger,
  TransitSettings,
  TransitStation,
} from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { gochara as gocharaOf } from '@shared/astro/gochara'
import { houseFrom } from '@shared/astro/houseFrom'
import { assertCalcSettings } from './settings'
import { computeChart } from './chart'
import { ephemerisRange, motionState, siderealPosition } from './ephemeris'
import { mod, nakshatraOf, norm, placeGeo, signedDiff, splitLongitude } from './math'

// ---------------------------------------------------------------------------------------------------
// Errors, options, constants (transits §1, §3.1, §4.1)
// ---------------------------------------------------------------------------------------------------

export type TransitErrorCode = 'DATE_OUT_OF_RANGE' | 'INVALID_INPUT' | 'CANCELLED' | 'INTERNAL'

/** Errors of this module; `code` is an EngineErrorCode (the IPC layer maps it). */
export class TransitError extends Error {
  readonly code: TransitErrorCode
  constructor(code: TransitErrorCode, message: string) {
    super(message)
    this.name = 'TransitError'
    this.code = code
  }
}

/** An AbortSignal-like flag supplied by the engine host (transits §1.4). */
export interface CancelSignal {
  readonly aborted: boolean
}

export interface TransitOptions {
  signal?: CancelSignal
}

export interface SaturnCycleOptions extends TransitOptions {
  /** Observer for `core.positions.topocentric` (the natal place); required only when that setting is on. */
  geo?: GeoPosition | null
}

/** 1 ms in days (transits §0.1). */
export const ONE_MS_DAYS = 1 / 86_400_000
/** Longest window: 120 Julian years (transits §1.3; the IPC validator enforces the same bound). */
export const TRANSIT_MAX_WINDOW_DAYS = 120 * 365.25
/** M of transits §4.1: more than the longest 3-sign Saturn passage of 1800–2400 (8.95 y). */
export const SATURN_SEARCH_MARGIN_DAYS = 3653
/** G of transits §4.2: more than Saturn's synodic period (378.09 d), the longest exit-to-re-entry gap. */
export const PASSAGE_EDGE_DAYS = 400
/** True-node grid step (transits §3.1). */
export const TRUE_NODE_STEP_DAYS = 0.25
/** The cancel flag is read at least once every this many ephemeris evaluations (transits §1.4). */
export const CANCEL_CHECK_EVALS = 1000

/** transits §3.1: grid step h_B in days (mean nodes 1 d, true nodes 0.25 d). */
const STEP_DAYS: Readonly<Record<PlanetId, number>> = { Su: 1, Mo: 0.5, Ma: 1, Me: 1, Ju: 1, Ve: 1, Sa: 1, Ra: 1, Ke: 1 }

const GRAHA_INDEX: Readonly<Record<PlanetId, number>> = { Su: 0, Mo: 1, Ma: 2, Me: 3, Ju: 4, Ve: 5, Sa: 6, Ra: 7, Ke: 8 }
const KIND_INDEX: Readonly<Record<TransitEvent['kind'], number>> = { station: 0, sign: 1, nakshatra: 2 }

const isNode = (b: PlanetId): boolean => b === 'Ra' || b === 'Ke'

/** transits §3.1 grid step of `body` under `settings`. */
export function gridStepDays(body: PlanetId, settings: CalcSettings): number {
  return isNode(body) && settings.core.nodes.type === 'true' ? TRUE_NODE_STEP_DAYS : STEP_DAYS[body]
}

/** transits §3.1 "stations located": Me–Sa always, Rāhu/Ketu for true nodes only, never the Sun, Moon or mean nodes. */
function locatesStations(body: PlanetId, settings: CalcSettings): boolean {
  if (body === 'Su' || body === 'Mo') return false
  if (isNode(body)) return settings.core.nodes.type === 'true'
  return true
}

/**
 * transits §3.5: brackets that may hold several changes of a predicate are refined by the reference bisection only, so
 * the change chosen is fixed by the algorithm: the true node, and under `core.positions.topocentric` every body whose
 * stations are located (Ma, Me, Ve, Ju, Sa: the diurnal parallax makes their speed change sign several times around a
 * station, §3.1). The Sun's and Moon's topocentric speeds never change sign, and the mean node's longitude is not
 * topocentric, so their crossing brackets hold one change.
 */
function referenceOnly(body: PlanetId, settings: CalcSettings): boolean {
  if (isNode(body)) return settings.core.nodes.type === 'true'
  return settings.core.positions.topocentric && locatesStations(body, settings)
}

/**
 * transits §3.1/§3.5 slow brackets (fix round 3): a crossing bracket of Ma, Me, Ve, Ju or Sa whose position speed is
 * below its body's value (°/day) at either end is refined by the reference bisection only. The ephemeris longitude
 * carries millisecond-scale noise (a 1-ms step deviates from its neighbours by up to about 2e-9° for Ma, Me, Ve and
 * 1.2e-10° for Ju, Sa, measured), so below about D / 1 ms (0.17 and 0.011 °/day) a step can go backwards and a
 * boundary there can be crossed more than once; near a station, for seconds. The values keep a margin over those
 * speeds; the bisection then fixes which change is listed. The Sun, Moon and nodes have none: the Sun and Moon never
 * move that slowly, the mean node never turns, and the true node is bisection-only anyway (`referenceOnly`).
 */
export const SLOW_BRACKET_SPEED: Readonly<Partial<Record<PlanetId, number>>> = { Ma: 0.4, Me: 0.4, Ve: 0.4, Ju: 0.04, Sa: 0.04 }

/** transits §3.2 coarse pass: grid intervals per stretch (8 d at h = 1 d, below Mercury's 19.75-d shortest run). */
export const COARSE_STRETCH_STEPS = 8

/**
 * transits §3.2 coarse pass (cost only; the result is that of the full grid, bit for bit): Ma, Me, Ve, Ju and Sa under
 * geocentric positions; the Sun, which never turns, and the mean nodes, which never turn either (Ketu from Rāhu's
 * evaluations), under any positions. Not for Ma–Sa under `core.positions.topocentric` (the parallax wobble next to a
 * station can cross a boundary and back between grid points), nor for the true nodes (their reversals are shorter than
 * a stretch), nor for the Moon (a nakṣatra about every second grid step).
 */
function coarsePass(body: PlanetId, settings: CalcSettings): boolean {
  if (body === 'Su') return true
  if (isNode(body)) return settings.core.nodes.type === 'mean'
  return locatesStations(body, settings) && !settings.core.positions.topocentric
}

// ---------------------------------------------------------------------------------------------------
// Classifiers (transits §2)
// ---------------------------------------------------------------------------------------------------

interface Classifier {
  kind: 'sign' | 'nakshatra' | 'arc'
  /** Number of classes N_K. */
  n: number
  of(lon: number): number
  /** Longitude of the boundary between class c and class c + 1 (guides the root finder; never classifies). */
  upper(c: number): number
}

/** The chart's sign classifier: splitLongitude(λ).sign (vargas §1.2). */
export function signClass(lon: number): SignIndex {
  return splitLongitude(lon).sign
}

/** The chart's nakṣatra classifier: floor(min(107, floor(norm(λ)·108/360)) / 4) (jaimini-misc §10.1). */
export function nakshatraClass(lon: number): number {
  return nakshatraOf(lon).index
}

/** transits §2 `arc(b0)`: splitLongitude(λ − b0).sign, 12 arcs of 30° from b0. */
export function arcClass(lon: number, b0: number): number {
  return splitLongitude(lon - b0).sign
}

const SIGN: Classifier = { kind: 'sign', n: 12, of: signClass, upper: (c) => (c + 1) * 30 }
const NAKSHATRA: Classifier = { kind: 'nakshatra', n: 27, of: nakshatraClass, upper: (c) => ((c + 1) * 40) / 3 }

function arcClassifier(b0: number): Classifier {
  return { kind: 'arc', n: 12, of: (lon) => arcClass(lon, b0), upper: (c) => b0 + (c + 1) * 30 }
}

/**
 * transits §4.3 degree-window Sāṛhe Sātī: b0 = norm(λMo − 45); the window is arcs 0, 1, 2 of `arc(b0)`, i.e. Saturn in
 * [λMo − 45°, λMo + 45°).
 */
export function sadeSatiDegreeWindow(moonLon: number): { b0: number; startLon: number; endLon: number } {
  const b0 = norm(moonLon - 45)
  return { b0, startLon: b0, endLon: norm(b0 + 90) }
}

// ---------------------------------------------------------------------------------------------------
// Sampling and refinement (transits §3.2, §3.5)
// ---------------------------------------------------------------------------------------------------

interface Sample {
  t: number
  /** Sidereal longitude of the chart's position function (topocentric when that setting is on), degrees. */
  lon: number
  /** Its sidereal speed, °/day (guides the crossing root finder only). */
  speed: number
  /**
   * The motion predicate's speed (transits §2): the geocentric sidereal speed, °/day. Equal to `speed` under geocentric
   * settings; under `core.positions.topocentric` it is a separate geocentric evaluation for the bodies whose stations
   * are located (Ma–Sa, true nodes), and NaN in the samples of a crossing refinement, which never read it.
   */
  vm: number
}

/** One computation's ephemeris access: settings snapshot, observer, cancel flag and the evaluation counter. */
interface Ctx {
  settings: CalcSettings
  geo: GeoPosition | null
  /**
   * transits §2: the settings snapshot with `core.positions.topocentric` off, for the geocentric motion predicate when
   * the snapshot is topocentric; null when it is geocentric (its speed is then already the geocentric one).
   */
  geocentric: CalcSettings | null
  signal: CancelSignal | undefined
  evals: number
}

function makeCtx(settings: CalcSettings, geo: GeoPosition | null, signal: CancelSignal | undefined): Ctx {
  const geocentric = settings.core.positions.topocentric
    ? { ...settings, core: { ...settings.core, positions: { ...settings.core.positions, topocentric: false } } }
    : null
  return { settings, geo, geocentric, signal, evals: 0 }
}

function cancelled(): TransitError {
  return new TransitError('CANCELLED', 'The transit computation was cancelled')
}

function checkCancel(ctx: Ctx): void {
  if (ctx.signal !== undefined && ctx.signal.aborted) throw cancelled()
}

function countEval(ctx: Ctx): void {
  ctx.evals += 1
  if (ctx.evals % CANCEL_CHECK_EVALS === 0) checkCancel(ctx)
}

/**
 * The evaluators of one body (transits §0.1, §2): `full` gives the position and the motion predicate's speed (grid
 * samples, station instants); `position` the position alone (crossing refinement); `motion` the predicate's speed
 * (station bisection). Under geocentric settings, or for a body whose stations are not located, all three are the one
 * position call (its speed is the predicate's); under `core.positions.topocentric` the predicate of Ma–Sa and the true
 * nodes is a separate geocentric call: the diurnal parallax swings the topocentric speed of a planet through zero
 * several times around a station (§3.1), which is not vakra, and SE's topocentric speed of the true node differs from
 * the geocentric one although its longitude is the same.
 */
function evaluators(
  ctx: Ctx,
  body: PlanetId,
): { full: (t: number) => Sample; position: (t: number) => Sample; motion: (t: number) => Sample; separate: boolean } {
  const position = (t: number): Sample => {
    countEval(ctx)
    const p = siderealPosition(t, body, ctx.settings, ctx.geo)
    return { t, lon: p.lon, speed: p.speedLon, vm: p.speedLon }
  }
  const geo = ctx.geocentric
  if (geo === null || !locatesStations(body, ctx.settings)) return { full: position, position, motion: position, separate: false }
  const vmOf = (t: number): number => {
    countEval(ctx)
    return siderealPosition(t, body, geo, null).speedLon
  }
  return {
    full: (t) => ({ ...position(t), vm: vmOf(t) }),
    position: (t) => ({ ...position(t), vm: Number.NaN }),
    motion: (t) => ({ t, lon: Number.NaN, speed: Number.NaN, vm: vmOf(t) }),
    separate: true,
  }
}

/**
 * transits §3.2: G = {lo, hi} ∪ {t0 + k·h : lo < t0 + k·h < hi} ∪ ({t0, t1} ∩ (lo, hi)), ascending, each grid point the
 * float64 expression `t0 + k*h` (never repeated addition).
 */
export function sampleGrid(lo: number, hi: number, t0: number, t1: number, h: number): number[] {
  if (!(lo < hi) || !(h > 0)) throw new TransitError('INTERNAL', `sampleGrid: bad range ${lo}..${hi} or step ${h}`)
  const out: number[] = [lo]
  let k = Math.floor((lo - t0) / h)
  while (t0 + k * h <= lo) k += 1
  while (t0 + (k - 1) * h > lo) k -= 1
  for (; t0 + k * h < hi; k += 1) out.push(t0 + k * h)
  out.push(hi)
  for (const x of [t0, t1]) if (lo < x && x < hi) out.push(x)
  out.sort((a, b) => a - b)
  return out.filter((x, i) => i === 0 || x !== out[i - 1])
}

/** Guided steps before refine falls back to plain bisection (termination does not depend on the guide). */
const MAX_GUIDED_STEPS = 8
/** Companion probe offset of a guided step (< 1 ms, so a straddling pair closes the bracket). */
const PROBE_DAYS = 0.9 * ONE_MS_DAYS
/** A guided estimate this close to a bracket end is taken as converged and gets the companion probe (0.86 s). */
const TIGHT_DAYS = 1e-5
/** Least distance of a guided evaluation from the bracket ends (1/8 ms, a few float64 ulps of a JD). */
const EDGE_DAYS = ONE_MS_DAYS / 8

/**
 * transits §3.5 refine: returns a sample s with pred(s) = pred(b), and an evaluated sample with pred = pred(a) lies
 * in [s − 1 ms, s), so pred(s − 1 ms) = pred(a) when pred changes once in the bracket. Without `guess` this is exactly
 * the reference bisection (m = (a + b)/2; same value → a = m, else b = m; stop when b − a ≤ 1 ms), which stations, the
 * true node, topocentric Ma–Sa (`referenceOnly`) and the slow brackets of Ma–Sa (`SLOW_BRACKET_SPEED`) always use
 * (§3.5). With `guess` (a root estimate from Newton or secant steps on λ − boundary), up to
 * MAX_GUIDED_STEPS evaluations are placed at the estimate (with a companion probe 0.9 ms to its far side once the
 * estimate is within TIGHT_DAYS of a bracket end), then bisection finishes; the contract is the same (§3.5 "any faster
 * method … with the same contract").
 */
function refine(
  a: Sample,
  b: Sample,
  pred: (s: Sample) => number,
  ev: (t: number) => Sample,
  guess: ((lo: Sample, hi: Sample) => number) | null,
): Sample {
  const pa = pred(a)
  let lo = a
  let hi = b
  let guided = 0
  while (hi.t - lo.t > ONE_MS_DAYS) {
    let m = Number.NaN
    if (guess !== null && guided < MAX_GUIDED_STEPS) {
      guided += 1
      m = guess(lo, hi)
    }
    // An estimate inside [lo, hi] is kept at least EDGE_DAYS from both ends (an estimate within float resolution of an
    // end would not move the bracket); one outside the bracket, or none, gives a bisection step.
    const isGuided = m >= lo.t && m <= hi.t
    if (isGuided) m = Math.min(Math.max(m, lo.t + EDGE_DAYS), hi.t - EDGE_DAYS)
    else m = (lo.t + hi.t) / 2
    const tight = isGuided && Math.min(m - lo.t, hi.t - m) < TIGHT_DAYS
    const sm = ev(m)
    const before = pred(sm) === pa
    if (before) lo = sm
    else hi = sm
    if (tight && hi.t - lo.t > ONE_MS_DAYS) {
      const q = before ? m + PROBE_DAYS : m - PROBE_DAYS
      if (q > lo.t && q < hi.t) {
        const sq = ev(q)
        if (pred(sq) === pa) lo = sq
        else hi = sq
      }
    }
  }
  return hi
}

/** Newton step on λ − B from the bracket end nearer the boundary, else a secant step (guide only). */
function crossingGuess(boundary: number): (lo: Sample, hi: Sample) => number {
  return (lo, hi) => {
    const fl = signedDiff(lo.lon, boundary)
    const fh = signedDiff(hi.lon, boundary)
    const s = Math.abs(fl) <= Math.abs(fh) ? lo : hi
    const fs = s === lo ? fl : fh
    if (s.speed !== 0) {
      const t = s.t - fs / s.speed
      if (t > lo.t && t < hi.t) return t
    }
    return fh !== fl ? lo.t - (fl * (hi.t - lo.t)) / (fh - fl) : Number.NaN
  }
}

// ---------------------------------------------------------------------------------------------------
// Scanning one body (transits §3.2–§3.4)
// ---------------------------------------------------------------------------------------------------

interface StationHit {
  /** The refined sample: the first instant with the new motion. */
  s: Sample
  /** Motion after the station. */
  retrograde: boolean
}

interface CrossingHit {
  t: number
  from: number
  to: number
  motion: 'direct' | 'retrograde'
  contrary: boolean
}

interface BodyScan {
  body: PlanetId
  lo: number
  hi: number
  /** The evaluated grid points, ascending: all of G_B, or under the coarse pass (§3.2) the points it evaluated. */
  times: number[]
  /** The samples at `times`. */
  samples: Sample[]
  /** Every located station in (lo, hi]. */
  stations: StationHit[]
  /** Every crossing in (lo, hi], per classifier, in time order. */
  crossings: CrossingHit[][]
}

/** transits §2 motion predicate on the geocentric sidereal speed (v = 0 counts as direct). */
const retroOf = (s: Sample): number => (s.vm < 0 ? 1 : 0)

/** Ketu's sample from Rāhu's: λKe = norm(λRa + 180), Rāhu's speed (astro-core §3.1, as the position function does). */
function ketuOf(ra: Sample): Sample {
  return { t: ra.t, lon: norm(ra.lon + 180), speed: ra.speed, vm: ra.vm }
}

/** What a Ketu scan takes from the Rāhu scan of the same range (transits §3.2, §3.3; bit-identical to evaluating Ketu). */
type KetuSource =
  /** Full grid (true nodes): Ketu's grid samples and stations are Rāhu's. */
  | { kind: 'grid'; samples: Sample[]; stations: StationHit[] }
  /** Coarse pass (mean nodes): Ketu's own stretches, each instant from Rāhu's sample there or a new Rāhu evaluation. */
  | { kind: 'rahu'; at: (t: number) => Sample }

/** Ketu's source from a Rāhu scan of the same range. */
function ketuFromRahu(ctx: Ctx, ra: BodyScan): KetuSource {
  if (!coarsePass('Ra', ctx.settings)) {
    return { kind: 'grid', samples: ra.samples.map(ketuOf), stations: ra.stations.map((h) => ({ s: ketuOf(h.s), retrograde: h.retrograde })) }
  }
  const known = new Map<number, Sample>()
  ra.times.forEach((t, i) => known.set(t, ra.samples[i] as Sample))
  const rahu = evaluators(ctx, 'Ra').full
  return { kind: 'rahu', at: (t) => ketuOf(known.get(t) ?? rahu(t)) }
}

/** Evaluated grid samples of one scan and the grid intervals to examine (transits §3.2). */
interface Sampled {
  times: number[]
  samples: Sample[]
  /** Consecutive grid samples [a, b]: every grid interval of the full scan that may hold a station or a crossing. */
  steps: [Sample, Sample][]
}

/**
 * transits §3.2 coarse pass over the grid `times`. Stretch ends are every COARSE_STRETCH_STEPS-th grid point, t0, t1 and
 * the last point. A stretch whose ends agree in the motion predicate and in every class of `classifiers` holds no
 * station and no crossing on the full grid, so its inner points are not evaluated; every other stretch is sampled at
 * each grid point and all its grid intervals are examined, exactly as the full scan does. A classifier of `inWindow`
 * counts only for stretches inside [t0, t1] (t0 and t1 are stretch ends, so a stretch is inside or outside).
 */
function coarseSamples(
  times: readonly number[],
  full: (t: number) => Sample,
  classifiers: readonly Classifier[],
  inWindow: ReadonlySet<Classifier>,
  t0: number,
  t1: number,
): Sampled {
  const n = times.length
  const at = (i: number): number => times[i] as number
  const isEnd = (i: number): boolean => i % COARSE_STRETCH_STEPS === 0 || i === n - 1 || at(i) === t0 || at(i) === t1
  let a = full(at(0))
  const out: Sampled = { times: [a.t], samples: [a], steps: [] }
  let i = 0
  while (i < n - 1) {
    let j = i + 1
    while (!isEnd(j)) j += 1
    const b = full(at(j))
    const inside = a.t >= t0 && b.t <= t1
    if (retroOf(a) !== retroOf(b) || classifiers.some((K) => (inside || !inWindow.has(K)) && K.of(a.lon) !== K.of(b.lon))) {
      let prev = a
      for (let k = i + 1; k < j; k += 1) {
        const s = full(at(k))
        out.times.push(s.t)
        out.samples.push(s)
        out.steps.push([prev, s])
        prev = s
      }
      out.steps.push([prev, b])
    }
    out.times.push(b.t)
    out.samples.push(b)
    a = b
    i = j
  }
  return out
}

/**
 * Samples `body` on the grid of [lo, hi] (anchored at t0), locates its stations and, in each monotonic sub-interval,
 * the one crossing per classifier whose class differs at the ends (transits §3.3–§3.4); through the coarse pass of
 * §3.2 where it applies (same samples, brackets and instants, fewer evaluations). A classifier of `inWindow` is followed
 * only on grid intervals inside [t0, t1]: the Saturn search's nakṣatra classifier, whose crossings outside the ledger
 * window would be discarded (§3.6, §4.1). `ketu` (Ketu from the Rāhu scan of the same range) replaces the grid samples
 * and the stations (true nodes) or the evaluations (mean nodes): Ketu's speed is Rāhu's, so the motion predicate, its
 * bisection and hence every station instant are the same.
 */
function scanBody(
  ctx: Ctx,
  body: PlanetId,
  lo: number,
  hi: number,
  t0: number,
  t1: number,
  classifiers: readonly Classifier[],
  inWindow: ReadonlySet<Classifier> = new Set(),
  ketu: KetuSource | null = null,
): BodyScan {
  checkCancel(ctx)
  const settings = ctx.settings
  const grid = sampleGrid(lo, hi, t0, t1, gridStepDays(body, settings))
  const ev = evaluators(ctx, body)
  const given = ketu?.kind === 'grid' ? ketu : null
  let sampled: Sampled
  if (given === null && coarsePass(body, settings)) {
    sampled = coarseSamples(grid, ketu?.kind === 'rahu' ? ketu.at : ev.full, classifiers, inWindow, t0, t1)
  } else {
    const samples = given?.samples ?? grid.map(ev.full)
    if (samples.length !== grid.length) throw new TransitError('INTERNAL', `scan ${body}: ${samples.length} samples for ${grid.length} grid points`)
    sampled = { times: grid, samples, steps: samples.slice(1).map((b, i): [Sample, Sample] => [samples[i] as Sample, b]) }
  }
  const exact = referenceOnly(body, settings)
  const stations: StationHit[] = []
  const mono: [Sample, Sample][] = []
  const locate = locatesStations(body, settings)
  let next = 0
  for (const [a, b] of sampled.steps) {
    if (locate && retroOf(a) !== retroOf(b)) {
      let s: Sample
      // Reference bisection always (§3.5): near zero the ephemeris speed carries ~3e-8 °/day of noise, so the sign of
      // v flips back and forth over up to ~1.5 s around a slow body's station; bisection fixes which flip is chosen.
      // With a separate geocentric predicate the bisection evaluates that speed alone, and the station sample is then
      // completed with the position at its instant (the position at a station is the topocentric one, §3.3).
      if (given === null) {
        s = refine(a, b, retroOf, ev.motion, null)
        if (ev.separate && s !== b) s = ev.full(s.t)
      } else {
        const h = given.stations[next]
        next += 1
        if (h === undefined || !(h.s.t > a.t && h.s.t <= b.t)) throw new TransitError('INTERNAL', `scan ${body}: given stations do not match the grid`)
        s = h.s
      }
      stations.push({ s, retrograde: retroOf(b) === 1 })
      if (s.t < b.t) mono.push([a, s], [s, b])
      else mono.push([a, b])
    } else mono.push([a, b])
  }
  if (given !== null && next !== given.stations.length) throw new TransitError('INTERNAL', `scan ${body}: given stations do not match the grid`)
  const contraryOf = (motion: 'direct' | 'retrograde'): boolean => (isNode(body) ? motion === 'direct' : motion === 'retrograde')
  const slow = SLOW_BRACKET_SPEED[body]
  // §3.5: the reference bisection where the predicate may change several times in the bracket (`exact`), and in a slow
  // bracket of Ma–Sa, where the ephemeris longitude is not monotonic at the 1-ms scale
  const bisectOnly = (a: Sample, b: Sample): boolean =>
    exact || (slow !== undefined && (Math.abs(a.speed) < slow || Math.abs(b.speed) < slow))
  const crossings = classifiers.map((K): CrossingHit[] => {
    const out: CrossingHit[] = []
    const cls = (s: Sample): number => K.of(s.lon)
    const windowOnly = inWindow.has(K)
    for (const [a, b] of mono) {
      if (windowOnly && !(a.t >= t0 && b.t <= t1)) continue
      const from = cls(a)
      const to = cls(b)
      if (from === to) continue
      let motion: 'direct' | 'retrograde'
      if (mod(to - from, K.n) === 1) motion = 'direct'
      else if (mod(from - to, K.n) === 1) motion = 'retrograde'
      else throw new TransitError('INTERNAL', `${body} ${K.kind} ${from} → ${to} between ${a.t} and ${b.t}: the step bounds of transits §3.1 were violated`)
      const boundary = K.upper(motion === 'direct' ? from : to)
      const s = refine(a, b, cls, ev.position, bisectOnly(a, b) ? null : crossingGuess(boundary))
      out.push({ t: s.t, from, to, motion, contrary: contraryOf(motion) })
    }
    return out
  })
  return { body, lo, hi, times: sampled.times, samples: sampled.samples, stations, crossings }
}

function sampleAt(scan: BodyScan, t: number): Sample {
  let a = 0
  let b = scan.times.length - 1
  while (a <= b) {
    const m = (a + b) >> 1
    const x = scan.times[m] as number
    if (x === t) return scan.samples[m] as Sample
    if (x < t) a = m + 1
    else b = m - 1
  }
  throw new TransitError('INTERNAL', `scan ${scan.body}: ${t} is not a grid point`)
}

// ---------------------------------------------------------------------------------------------------
// Inputs (transits §1.3)
// ---------------------------------------------------------------------------------------------------

export function checkWindow(startJdUt: number, endJdUt: number): void {
  if (!Number.isFinite(startJdUt) || !Number.isFinite(endJdUt)) {
    throw new TransitError('INVALID_INPUT', 'The transit window needs finite start and end instants')
  }
  if (!(startJdUt < endJdUt)) throw new TransitError('INVALID_INPUT', 'The transit window must end after it starts')
  if (endJdUt - startJdUt > TRANSIT_MAX_WINDOW_DAYS) {
    throw new TransitError('DATE_OUT_OF_RANGE', 'The transit window is longer than 120 years')
  }
  const r = ephemerisRange()
  if (startJdUt < r.jdUtMin || endJdUt > r.jdUtMax) {
    throw new TransitError(
      'DATE_OUT_OF_RANGE',
      `The transit window JD_UT ${startJdUt}..${endJdUt} is outside the ephemeris range ${r.jdUtMin}..${r.jdUtMax}`,
    )
  }
}

function checkBodies(bodies: readonly PlanetId[] | undefined): PlanetId[] {
  if (bodies === undefined) return [...PLANET_IDS]
  const set = new Set<PlanetId>()
  for (const b of bodies) {
    if (!PLANET_IDS.includes(b)) throw new TransitError('INVALID_INPUT', `Unknown body ${String(b)}`)
    if (set.has(b)) throw new TransitError('INVALID_INPUT', `Body ${b} is listed twice`)
    set.add(b)
  }
  return PLANET_IDS.filter((b) => set.has(b))
}

function checkSign(x: unknown, what: string): SignIndex {
  if (typeof x !== 'number' || !Number.isInteger(x) || x < 0 || x > 11) throw new TransitError('INVALID_INPUT', `${what} must be a sign index 0..11`)
  return x
}

function checkNatal(natal: NatalRef): void {
  checkSign(natal.moonSign, 'natal.moonSign')
  checkSign(natal.lagnaSign, 'natal.lagnaSign')
  if (typeof natal.moonLon !== 'number' || !Number.isFinite(natal.moonLon)) throw new TransitError('INVALID_INPUT', 'natal.moonLon must be finite')
  if (signClass(natal.moonLon) !== natal.moonSign) throw new TransitError('INVALID_INPUT', 'natal.moonLon is not in natal.moonSign')
}

function geoOfChart(chart: ChartResult): GeoPosition {
  return placeGeo(chart.input.place)
}

/** transits §1.2: the natal facts, from the natal chart computed with the same settings. */
export function natalRefOf(chart: ChartResult): NatalRef {
  return { moonSign: chart.bodies.Mo.sign, moonLon: chart.bodies.Mo.lon, lagnaSign: chart.lagna.sign }
}

// ---------------------------------------------------------------------------------------------------
// Saturn cycle (transits §4)
// ---------------------------------------------------------------------------------------------------

interface SearchRange {
  lo: number
  hi: number
  clippedLo: boolean
  clippedHi: boolean
}

/** transits §4.1: lo = max(jdUtMin, t0 − M), hi = min(jdUtMax, t1 + M). */
function saturnSearchRange(t0: number, t1: number): SearchRange {
  const r = ephemerisRange()
  const lo = Math.max(r.jdUtMin, t0 - SATURN_SEARCH_MARGIN_DAYS)
  const hi = Math.min(r.jdUtMax, t1 + SATURN_SEARCH_MARGIN_DAYS)
  return { lo, hi, clippedLo: lo > t0 - SATURN_SEARCH_MARGIN_DAYS, clippedHi: hi < t1 + SATURN_SEARCH_MARGIN_DAYS }
}

/** A maximal stretch of one class of Saturn in [lo, hi): bounded by crossings or by lo/hi. */
interface Segment {
  start: number
  end: number
  cls: number
  entry: CrossingHit | null
  exit: CrossingHit | null
}

/** The class timeline of [lo, hi) from the class at lo and the crossings inside (lo, hi) (transits §4.2). */
function segmentsOf(initialCls: number, crossings: readonly CrossingHit[], range: SearchRange): Segment[] {
  const segs: Segment[] = []
  let cur: Segment = { start: range.lo, end: range.hi, cls: initialCls, entry: null, exit: null }
  for (const x of crossings) {
    if (!(x.t < range.hi)) break // a crossing at hi belongs beyond the search range ([lo, hi) is half-open)
    if (x.from !== cur.cls) throw new TransitError('INTERNAL', `Saturn crossing chain broken at ${x.t}: ${x.from} after ${cur.cls}`)
    cur.end = x.t
    cur.exit = x
    segs.push(cur)
    cur = { start: x.t, end: range.hi, cls: x.to, entry: x, exit: null }
  }
  segs.push(cur)
  return segs
}

interface ZoneDef {
  /** Consecutive classes, near edge first. */
  classes: readonly number[]
  n: number
  sign: (cls: number) => SignIndex | null
  house: (cls: number) => number | null
  phase: (cls: number) => 1 | 2 | 3 | null
}

interface Passage {
  segs: Segment[]
}

/**
 * transits §4.2: raw intervals of the zone, joined into passages. Adjacent raws (a phase change inside the zone) always
 * join; across a gap they join when Saturn left and came back through the same edge.
 */
function passagesOf(segs: readonly Segment[], def: ZoneDef): Passage[] {
  const first = def.classes[0]
  const last = def.classes[def.classes.length - 1]
  if (first === undefined || last === undefined) throw new TransitError('INTERNAL', 'empty Saturn zone')
  const near = mod(first - 1, def.n)
  const far = mod(last + 1, def.n)
  const edge = (cls: number, what: string): 'near' | 'far' => {
    if (cls === near) return 'near'
    if (cls === far) return 'far'
    throw new TransitError('INTERNAL', `Saturn ${what} through class ${cls}, which borders neither edge of the zone`)
  }
  const out: Passage[] = []
  let prev: Segment | null = null
  for (const s of segs) {
    if (!def.classes.includes(s.cls)) continue
    const cur = out[out.length - 1]
    if (prev === null || cur === undefined) out.push({ segs: [s] })
    else if (prev.exit !== null && prev.exit === s.entry) cur.segs.push(s)
    else {
      if (prev.exit === null || s.entry === null) throw new TransitError('INTERNAL', 'Saturn zone gap without crossings')
      if (edge(prev.exit.to, 'exit') === edge(s.entry.from, 're-entry')) cur.segs.push(s)
      else out.push({ segs: [s] })
    }
    prev = s
  }
  return out
}

function rawOf(s: Segment, def: ZoneDef): SaturnRaw {
  return {
    start: s.start,
    end: s.end,
    openStart: s.entry === null,
    openEnd: s.exit === null,
    sign: def.sign(s.cls),
    house: def.house(s.cls),
    phase: def.phase(s.cls),
  }
}

/** transits §4.2 merged span and §4.3 phases (in order of first entry). */
function mergedOf(p: Passage, def: ZoneDef, range: SearchRange, withPhases: boolean): SaturnMerged {
  const raws = p.segs.map((s) => rawOf(s, def))
  const head = raws[0]
  const tail = raws[raws.length - 1]
  if (head === undefined || tail === undefined) throw new TransitError('INTERNAL', 'empty Saturn passage')
  const start = head.start
  const end = tail.end
  const phases: SaturnMerged['phases'] = []
  if (withPhases) {
    const firstEntry: { phase: 1 | 2 | 3; t: number }[] = []
    for (const r of raws) {
      if (r.phase === null) throw new TransitError('INTERNAL', 'Sāṛhe Sātī raw interval without a phase')
      if (!firstEntry.some((f) => f.phase === r.phase)) firstEntry.push({ phase: r.phase, t: r.start })
    }
    // raws are in time order, so firstEntry is in order of first entry
    firstEntry.forEach((f, i) => {
      const next = firstEntry[i + 1]
      phases.push({ phase: f.phase, start: i === 0 ? start : f.t, end: next === undefined ? end : next.t })
    })
  }
  return {
    start,
    end,
    openStart: range.clippedLo && (head.openStart || start - range.lo < PASSAGE_EDGE_DAYS),
    openEnd: range.clippedHi && (tail.openEnd || range.hi - end < PASSAGE_EDGE_DAYS),
    phases,
  }
}

/** One output zone group (transits §4.4: kaṇṭaka has three one-sign zones, ḍhaiyā two). */
function zoneOutput(
  segs: readonly Segment[],
  defs: readonly ZoneDef[],
  range: SearchRange,
  t0: number,
  t1: number,
  reference: 'moon' | 'lagna',
  referenceSign: SignIndex,
  withPhases: boolean,
): SaturnZone {
  const raw: SaturnRaw[] = []
  const merged: SaturnMerged[] = []
  for (const def of defs) {
    for (const p of passagesOf(segs, def)) {
      const m = mergedOf(p, def, range, withPhases)
      if (!(m.start < t1 && m.end > t0)) continue
      merged.push(m)
      for (const s of p.segs) raw.push(rawOf(s, def))
    }
  }
  raw.sort((a, b) => a.start - b.start)
  merged.sort((a, b) => a.start - b.start)
  return { reference, referenceSign, raw, merged }
}

/** A one-sign zone: the n-th sign from `ref` ((ref + n − 1) mod 12). */
function oneSign(ref: SignIndex, n: number): ZoneDef {
  return { classes: [mod(ref + n - 1, 12)], n: 12, sign: (c) => c, house: (c) => houseFrom(c, ref), phase: () => null }
}

const PHASES: readonly (1 | 2 | 3)[] = [1, 2, 3]

/**
 * transits §4.4: Kaṇṭaka Śani houses per reference. Kaṇṭaka are the kendras 1, 4, 7, 10 (PD 1.17). From the natal Moon
 * the 1st is the peak of Sāṛhe Sātī (reported there), so the zones are 4, 7, 10; from the Lagna nothing else reports
 * the 1st, so it is a zone.
 */
export const KANTAKA_HOUSES: Readonly<Record<'moon' | 'lagna', readonly number[]>> = { moon: [4, 7, 10], lagna: [1, 4, 7, 10] }

function phaseAt(i: number): 1 | 2 | 3 {
  const p = PHASES[i]
  if (p === undefined) throw new TransitError('INTERNAL', `Sāṛhe Sātī class outside the zone (${i})`)
  return p
}

/** transits §4.3 sign basis: the 12th, 1st and 2nd sign from R, phases 1, 2, 3. */
function sadeSatiSignDef(R: SignIndex): ZoneDef {
  const classes = [mod(R - 1, 12), R, mod(R + 1, 12)]
  return { classes, n: 12, sign: (c) => c, house: (c) => houseFrom(c, R), phase: (c) => phaseAt(classes.indexOf(c)) }
}

/** The Saturn classifiers the cycle needs: the sign, plus `arc(b0)` under the degree-window basis. */
function cycleClassifiers(natal: NatalRef, settings: CalcSettings): { sign: Classifier; arc: Classifier | null } {
  const arc = settings.transits.sadeSati.basis === 'degreeWindow' ? arcClassifier(sadeSatiDegreeWindow(natal.moonLon).b0) : null
  return { sign: SIGN, arc }
}

/** transits §4.2–§4.4 from a Saturn scan of the search range (its sign segments, and arc crossings when used). */
function buildSaturnCycle(
  natal: NatalRef,
  settings: CalcSettings,
  range: SearchRange,
  t0: number,
  t1: number,
  scan: BodyScan,
  signSegs: readonly Segment[],
  arc: { K: Classifier; crossings: readonly CrossingHit[] } | null,
): SaturnCycle {
  const R = natal.moonSign
  const basis = settings.transits.sadeSati.basis
  let sadeSati: SaturnZone
  if (basis === 'sign') sadeSati = zoneOutput(signSegs, [sadeSatiSignDef(R)], range, t0, t1, 'moon', R, true)
  else {
    if (arc === null) throw new TransitError('INTERNAL', 'degree-window Sāṛhe Sātī without arc crossings')
    const arcSegs = segmentsOf(arc.K.of(sampleAt(scan, range.lo).lon), arc.crossings, range)
    const def: ZoneDef = { classes: [0, 1, 2], n: 12, sign: () => null, house: () => null, phase: (c) => phaseAt(c) }
    sadeSati = zoneOutput(arcSegs, [def], range, t0, t1, 'moon', R, true)
  }
  const kRef = settings.transits.kantaka.reference
  const K = kRef === 'moon' ? natal.moonSign : natal.lagnaSign
  return {
    search: { lo: range.lo, hi: range.hi, clippedLo: range.clippedLo, clippedHi: range.clippedHi },
    sadeSati: { basis, ...sadeSati },
    ashtama: zoneOutput(signSegs, [oneSign(R, 8)], range, t0, t1, 'moon', R, false),
    kantaka: zoneOutput(
      signSegs,
      KANTAKA_HOUSES[kRef].map((h) => oneSign(K, h)),
      range,
      t0,
      t1,
      kRef,
      K,
      false,
    ),
    dhaiya: zoneOutput(signSegs, [oneSign(R, 4), oneSign(R, 8)], range, t0, t1, 'moon', R, false),
  }
}

/**
 * transits §4.6: Śani's Moon-counted zones under each Moon sign of an unknown birth time's date, from the cycle's own
 * sign segments; [] under fewer than two signs.
 */
function zonesByMoonSign(
  moonSigns: readonly SignIndex[],
  settings: CalcSettings,
  range: SearchRange,
  t0: number,
  t1: number,
  signSegs: readonly Segment[],
): SaturnMoonSignZones[] {
  if (moonSigns.length < 2) return []
  const t = settings.transits
  return moonSigns.map((R) => ({
    moonSign: R,
    sadeSati: t.sadeSati.basis === 'sign' ? zoneOutput(signSegs, [sadeSatiSignDef(R)], range, t0, t1, 'moon', R, true) : null,
    ashtama: zoneOutput(signSegs, [oneSign(R, 8)], range, t0, t1, 'moon', R, false),
    kantaka: t.kantaka.reference === 'moon' ? zoneOutput(signSegs, KANTAKA_HOUSES.moon.map((h) => oneSign(R, h)), range, t0, t1, 'moon', R, false) : null,
    dhaiya: zoneOutput(signSegs, [oneSign(R, 4), oneSign(R, 8)], range, t0, t1, 'moon', R, false),
  }))
}

/** transits §4.6: the natal Moon's signs over an unknown birth time's date (`unknownTime.moonSigns`); [] at a known time. */
function moonSignsOf(chart: ChartResult): SignIndex[] {
  return (chart.unknownTime?.moonSigns ?? []).map((a, i) => checkSign(a.value, `unknownTime.moonSigns[${i}]`))
}

/** Scans Saturn over the search range with the ledger's and the cycle's classifiers. */
function scanSaturn(
  ctx: Ctx,
  natal: NatalRef,
  t0: number,
  t1: number,
  withNakshatra: boolean,
): { range: SearchRange; scan: BodyScan; cycle: SaturnCycle; signSegs: Segment[] } {
  const range = saturnSearchRange(t0, t1)
  const { sign, arc } = cycleClassifiers(natal, ctx.settings)
  const classifiers: Classifier[] = [sign]
  if (withNakshatra) classifiers.push(NAKSHATRA)
  if (arc !== null) classifiers.push(arc)
  // §4.1: the nakṣatra classifier serves the ledger's events in (t0, t1) only (§3.6), so it is followed inside [t0, t1]
  const scan = scanBody(ctx, 'Sa', range.lo, range.hi, t0, t1, classifiers, new Set([NAKSHATRA]))
  const signSegs = segmentsOf(SIGN.of(sampleAt(scan, range.lo).lon), scan.crossings[0] ?? [], range)
  const arcCrossings = arc === null ? null : { K: arc, crossings: scan.crossings[classifiers.length - 1] ?? [] }
  return { range, scan, cycle: buildSaturnCycle(natal, ctx.settings, range, t0, t1, scan, signSegs, arcCrossings), signSegs }
}

/**
 * transits §4: Sāṛhe Sātī, Aṣṭama, Kaṇṭaka and Ḍhaiyā Śani for the window [startJdUt, endJdUt), with every raw interval
 * of each passage that meets the window and the merged spans. `natal` comes from the natal chart computed with
 * `settings`; `opts.geo` is the observer when `core.positions.topocentric` is on.
 */
export function saturnCycle(natal: NatalRef, startJdUt: JdUt, endJdUt: JdUt, settings: CalcSettings, opts: SaturnCycleOptions = {}): SaturnCycle {
  assertCalcSettings(settings)
  checkWindow(startJdUt, endJdUt)
  checkNatal(natal)
  const geo = opts.geo ?? null
  if (settings.core.positions.topocentric && geo === null) {
    throw new TransitError('INVALID_INPUT', 'Topocentric positions need the observer place (opts.geo)')
  }
  const ctx = makeCtx(settings, geo, opts.signal)
  checkCancel(ctx)
  return scanSaturn(ctx, natal, startJdUt, endJdUt, false).cycle
}

// ---------------------------------------------------------------------------------------------------
// Ledger (transits §3)
// ---------------------------------------------------------------------------------------------------

/**
 * transits §3.6: the state at t0. `retrograde` is the chart rule (astro-core §7.1, §3.2) applied to the motion
 * predicate's speed (§2), so it agrees with the stations: the geocentric speed, which is the chart's own under
 * geocentric settings.
 */
function initialState(body: PlanetId, s: Sample, settings: CalcSettings): TransitBodyState {
  return {
    body,
    sign: signClass(s.lon),
    nakshatra: nakshatraClass(s.lon),
    lon: s.lon,
    retrograde: motionState(body, s.vm, settings).retrograde,
  }
}

/** Events of one scan inside the open window (t0, t1) (transits §3.3, §3.4, §3.6). */
function eventsOf(scan: BodyScan, t0: number, t1: number, settings: CalcSettings): TransitEvent[] {
  const out: TransitEvent[] = []
  const body = scan.body
  const emitStations = !(isNode(body) && settings.core.nodes.alwaysRetrograde)
  if (emitStations) {
    for (const h of scan.stations) {
      if (!(t0 < h.s.t && h.s.t < t1)) continue
      const e: TransitStation = { kind: 'station', body, jdUt: h.s.t, station: h.retrograde ? 'retrograde' : 'direct', lon: h.s.lon }
      out.push(e)
    }
  }
  const kinds: ('sign' | 'nakshatra')[] = ['sign', 'nakshatra']
  kinds.forEach((kind, i) => {
    for (const x of scan.crossings[i] ?? []) {
      if (!(t0 < x.t && x.t < t1)) continue
      const e: TransitCrossing = { kind, body, jdUt: x.t, from: x.from, to: x.to, motion: x.motion, contrary: x.contrary }
      out.push(e)
    }
  })
  return out
}

/** transits §3.6 event order: jdUt, then graha order, then kind (station < sign < nakshatra). */
export function compareTransitEvents(a: TransitEvent, b: TransitEvent): number {
  return a.jdUt - b.jdUt || GRAHA_INDEX[a.body] - GRAHA_INDEX[b.body] || KIND_INDEX[a.kind] - KIND_INDEX[b.kind]
}

function info(code: ChartWarning['code'], message: string, source: string, data?: ChartWarning['data']): ChartWarning {
  return data === undefined ? { code, severity: 'info', message, source } : { code, severity: 'info', message, source, data }
}

/** The planets whose stations are located and whose longitude is topocentric under `core.positions.topocentric`. */
const STATION_PLANETS: ReadonlySet<PlanetId> = new Set<PlanetId>(['Ma', 'Me', 'Ju', 'Ve', 'Sa'])

/**
 * transits §1.5 `TRANSIT_TOPOCENTRIC_STATIONS`: under `core.positions.topocentric`, a followed body whose stations and
 * retrograde state follow the geocentric motion (§2) while its topocentric speed can have the other sign near a
 * station: Ma–Sa (the diurnal parallax, §3.1), and Rāhu/Ketu for true nodes that are not always retrograde (SE's
 * topocentric node speed differs from the geocentric one, §2). Mean nodes keep a negative speed either way.
 */
function topocentricMotionNote(settings: CalcSettings, bodies: readonly PlanetId[]): boolean {
  if (!settings.core.positions.topocentric) return false
  const nodesTurn = settings.core.nodes.type === 'true' && !settings.core.nodes.alwaysRetrograde
  return bodies.some((b) => STATION_PLANETS.has(b) || (nodesTurn && isNode(b)))
}

/** transits §1.5: the warnings of a ledger. */
function ledgerWarnings(settings: CalcSettings, bodies: readonly PlanetId[], range: SearchRange): ChartWarning[] {
  const w: ChartWarning[] = []
  if (range.clippedLo || range.clippedHi) {
    w.push(
      info(
        'TRANSIT_SEARCH_CLIPPED',
        'Saturn periods near the ephemeris limit (1800 or 2400) may extend beyond it.',
        'transits §4.1',
        { clippedLo: range.clippedLo, clippedHi: range.clippedHi },
      ),
    )
  }
  if (settings.core.nodes.type === 'true' && bodies.some(isNode)) {
    w.push(
      info(
        'TRANSIT_TRUE_NODE_GRID',
        'True nodes are sampled every 6 hours: a reversal of Rāhu and Ketu that begins and ends between two samples is not listed, so short reversals, and the instants listed near them, can depend on the window start.',
        'transits §3.1',
        { gridDays: TRUE_NODE_STEP_DAYS },
      ),
    )
  }
  if (topocentricMotionNote(settings, bodies)) {
    w.push(
      info(
        'TRANSIT_TOPOCENTRIC_STATIONS',
        "Topocentric positions: stations (vakra) and the retrograde state follow each body's geocentric motion, not its topocentric speed, which can change sign near a station; sign and nakṣatra changes use the topocentric longitude.",
        'transits §2',
      ),
    )
  }
  const t = settings.transits
  if (t.sadeSati.basis === 'degreeWindow') {
    w.push(
      info(
        'UNVERIFIED_RULE',
        'Sāṛhe Sātī by degree window (natal Moon ± 45°): no classical source located; its three phases are an app convention.',
        'transits §4.3',
        { setting: 'transits.sadeSati.basis' },
      ),
    )
  }
  if (t.kantaka.reference === 'lagna') {
    w.push(
      info('UNVERIFIED_RULE', 'Kaṇṭaka Śani counted from the Lagna (1st, 4th, 7th, 10th): secondary sources only.', 'transits §4.4', {
        setting: 'transits.kantaka.reference',
      }),
    )
  }
  // §1.5: raised when 'asSaturn' is chosen, and only then (SCOPE.md ruling 1, 2026-12-08): it is DISPUTED and no verse
  // for it is located (§11.4). The DEFAULT 'asSun' is Phaladīpikā 26.2 and raises none.
  if (t.gochara.nodes === 'asSaturn') {
    w.push(
      info(
        'UNVERIFIED_RULE',
        'Gocara of Rāhu and Ketu as Saturn (3rd, 6th, 11th from the Moon): no verse for it located; Phaladīpikā 26.2 judges the nodes like the Sun (3rd, 6th, 10th, 11th).',
        'transits §5.2',
        { setting: 'transits.gochara.nodes' },
      ),
    )
  }
  if (t.vedha.nodes === 'included') {
    w.push(
      info(
        'UNVERIFIED_RULE',
        'Vedha for Rāhu and Ketu: no classical source (Phaladīpikā 26.3–26.8 give vedha for the seven grahas only).',
        'transits §5.4',
        { setting: 'transits.vedha.nodes' },
      ),
    )
  }
  return w
}

/**
 * transits §3: the ledger of the window [startJdUt, endJdUt) against an already computed natal chart, with its settings
 * snapshot and its place as the observer. `bodies` (default all nine) filters `events` and `initial`; the Saturn cycle
 * is always computed.
 */
export function transitLedgerForChart(
  natalChart: ChartResult,
  startJdUt: JdUt,
  endJdUt: JdUt,
  bodies?: readonly PlanetId[],
  opts: TransitOptions = {},
): TransitLedger {
  checkWindow(startJdUt, endJdUt)
  const followed = checkBodies(bodies)
  const settings = natalChart.settings
  const ctx = makeCtx(settings, geoOfChart(natalChart), opts.signal)
  checkCancel(ctx)
  const t0 = startJdUt
  const t1 = endJdUt
  const natal = natalRefOf(natalChart)
  const saturn = scanSaturn(ctx, natal, t0, t1, followed.includes('Sa'))
  const initial: TransitBodyState[] = []
  const events: TransitEvent[] = []
  let rahu: BodyScan | null = null
  for (const body of followed) {
    let scan: BodyScan
    if (body === 'Sa') scan = saturn.scan
    else {
      const ketu = body === 'Ke' && rahu !== null ? ketuFromRahu(ctx, rahu) : null
      scan = scanBody(ctx, body, t0, t1, t0, t1, [SIGN, NAKSHATRA], new Set(), ketu)
      if (body === 'Ra') rahu = scan
    }
    initial.push(initialState(body, sampleAt(scan, t0), settings))
    events.push(...eventsOf(scan, t0, t1, settings))
  }
  events.sort(compareTransitEvents)
  return {
    start: t0,
    end: t1,
    bodies: followed,
    basis: {
      ayanamsa: settings.core.ayanamsa.mode,
      nodes: settings.core.nodes.type,
      nodesAlwaysRetrograde: settings.core.nodes.alwaysRetrograde,
      topocentric: settings.core.positions.topocentric,
    },
    natal,
    initial,
    events,
    saturn: saturn.cycle,
    saturnByMoonSign: zonesByMoonSign(moonSignsOf(natalChart), settings, saturn.range, t0, t1, saturn.signSegs),
    warnings: ledgerWarnings(settings, followed, saturn.range),
  }
}

/**
 * IPC `transitLedger` (transits §1.1): computes the natal chart of `input` with `settings` (without birth-time
 * sensitivity, D36), then the ledger of [startJdUt, endJdUt) with that chart's settings snapshot.
 */
export function transitLedger(
  input: ChartInput,
  settings: CalcSettings,
  startJdUt: JdUt,
  endJdUt: JdUt,
  bodies?: readonly PlanetId[],
  opts: TransitOptions = {},
): TransitLedger {
  checkWindow(startJdUt, endJdUt)
  checkBodies(bodies)
  if (opts.signal !== undefined && opts.signal.aborted) throw cancelled()
  const natal = computeChart(input, settings, { sensitivity: false })
  return transitLedgerForChart(natal, startJdUt, endJdUt, bodies, opts)
}

// ---------------------------------------------------------------------------------------------------
// The ledger's scan, exported for the instrument spans and contacts (IR-GO §10 R1)
// ---------------------------------------------------------------------------------------------------

/** One body's scan of (lo, t1]: its state at t0, its located stations and its crossings per classifier, ascending. */
export interface TransitScan {
  body: PlanetId
  initial: TransitBodyState
  stations: { jdUt: JdUt; retrograde: boolean }[]
  crossings: { jdUt: JdUt; from: number; to: number; motion: 'direct' | 'retrograde' }[][]
}

/**
 * The ledger's own scan (transits §3.2–§3.5), unchanged, over (lo, t1] with the grid anchored at t0, for the classifiers
 * given: the sign classifier, or one `arc(b0)` per b0 (transits §2). Bodies in canonical order; Ketu from the Rāhu scan
 * when Rāhu is listed, as in the ledger. `lo` is a lookback before the window, within the ephemeris: jdUtMin ≤ lo ≤ t0.
 */
export function scanTransits(
  settings: CalcSettings,
  place: Place,
  bodies: readonly PlanetId[],
  lo: JdUt,
  t0: JdUt,
  t1: JdUt,
  classifiers: { kind: 'sign' } | { kind: 'arc'; b0: readonly number[] },
  opts: TransitOptions = {},
): TransitScan[] {
  checkWindow(t0, t1)
  if (!(ephemerisRange().jdUtMin <= lo && lo <= t0)) throw new TransitError('INTERNAL', `scanTransits: lookback ${lo} is not in [jdUtMin, ${t0}]`)
  const followed = checkBodies(bodies)
  const ctx = makeCtx(settings, placeGeo(place), opts.signal)
  const K = classifiers.kind === 'sign' ? [SIGN] : classifiers.b0.map(arcClassifier)
  const out: TransitScan[] = []
  let rahu: BodyScan | null = null
  for (const body of followed) {
    const ketu = body === 'Ke' && rahu !== null ? ketuFromRahu(ctx, rahu) : null
    const scan = scanBody(ctx, body, lo, t1, t0, t1, K, new Set(), ketu)
    if (body === 'Ra') rahu = scan
    out.push({
      body,
      initial: initialState(body, sampleAt(scan, t0), settings),
      stations: scan.stations.map((h) => ({ jdUt: h.s.t, retrograde: h.retrograde })),
      crossings: scan.crossings.map((list) => list.map((x) => ({ jdUt: x.t, from: x.from, to: x.to, motion: x.motion }))),
    })
  }
  return out
}

/** Sidereal longitudes of the nine grahas at `jdUt` with the chart's settings and observer (gocara inputs). */
export function transitLongitudes(jdUt: JdUt, settings: CalcSettings, geo: GeoPosition | null): Record<PlanetId, number> {
  const out = {} as Record<PlanetId, number>
  for (const p of PLANET_IDS) out[p] = siderealPosition(jdUt, p, settings, geo).lon
  return out
}

// ---------------------------------------------------------------------------------------------------
// Gocara (transits §5; Phaladīpikā 26): the pure module src/shared/astro/gochara.ts (D24), re-exported here
// ---------------------------------------------------------------------------------------------------

export { GOCHARA_FAVOURABLE, GOCHARA_VEDHA } from '@shared/astro/gochara'

/**
 * transits §5.4: gocara of the nine grahas from the natal Moon sign (src/shared/astro/gochara.ts, the one
 * implementation). The engine entry maps the module's RangeError for an invalid sign to `INVALID_INPUT`.
 */
export function gochara(
  natal: Pick<NatalRef, 'moonSign' | 'lagnaSign'>,
  transitSigns: Readonly<Record<PlanetId, SignIndex>>,
  settings: { transits: TransitSettings },
): GocharaRow[] {
  try {
    return gocharaOf(natal, transitSigns, settings)
  } catch (e) {
    if (e instanceof RangeError) throw new TransitError('INVALID_INPUT', e.message)
    throw e
  }
}
