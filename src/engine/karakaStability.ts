/**
 * JA1, JA2 and JA4 (docs/spec/redesign/IR-JA.md §1–§3, §5, §7; INSTRUMENTS-PORT §5.3, §5.4). Owner IR-JA.
 *
 * - JA1 `karakaOrderStability`: every change of the chara kāraka map (jaimini-misc §6.1) that IR-JA §2.3's search finds
 *   on the 1-ms grid of the birth instant (astro-core §1.4.3) in (−W, W], with its kind, grahas, moves, ties and the
 *   rank orders either side.
 * - JA2 `advancementRange`: each participant's advancement over the closed ±U grid, one [min, max] per D1-sign piece,
 *   merged into sorted disjoint intervals.
 * - JA4 `karakaDay`: over UT-3's window of an unknown birth time, each rank's holders in turn with their advancement
 *   ranges, and the kārakāṃśa runs.
 *
 * One search serves all three: `karakaSearch`, IR-JA §2.3, which is normative. Positions are sampled every 600 s; the
 * station brackets and the pairs' equal-rate brackets are found by IR-JA §1's integer bisection; each participant's
 * sign and D9 part are halved between its own bracket points, and each pair's relation between the points of its own
 * runs. Every candidate is confirmed by evaluating the state at k − 1 and k, so a reported change is always exact;
 * completeness rests on §2.3's assumptions (A1) and (A2), and where SE's millisecond structure makes a quantity step
 * back the fixed points make both implementations find the same changes.
 *
 * Positions come from `siderealPosition`, the call `bodyPositions` makes for `bodies.P.lon` (the same SE call, frame,
 * node type and observer), so every advancement is the chart's own value at that instant. Rāhu's speed comes from the
 * same call without the observer (IR-JA §1 Speeds). No chart, house or sensitivity pass is computed.
 */
import type {
  AdvancementRange,
  AdvancementRangeRequest,
  CalcSettings,
  GeoPosition,
  JaiminiSettings,
  JdUt,
  KarakaCode,
  KarakaDay,
  KarakaDayRequest,
  KarakaOrderStability,
  KarakaOrderStabilityRequest,
  KarakaSwapEvent,
  PlanetId,
} from '@shared/types'
import { LADDER_WINDOW_SEC_MAX, UNCERTAINTY_SEC_MAX } from '@shared/types'
import { resolveChartTime } from './chart'
import { siderealPosition } from './ephemeris'
import { karakaAdvancement, karakaNames, karakaParticipants } from './jaimini'
import { partIndex, placeGeo, splitLongitude } from './math'
import { jdAtMs } from './sensitivity'
import { assertCalcSettings, mergeCalcSettings } from './settings'
import { requireResolved, TimeError } from './time'
import { resolveTimeInput } from './timeInput'
import { TransitError, type CancelSignal } from './transits'
import { assertTimeKnownField, unknownDay } from './unknownTime'
import { vargaSign } from './vargas'

type Scheme = JaiminiSettings['karaka']['scheme']
type TiePrecision = JaiminiSettings['karaka']['tiePrecision']

/**
 * IR-JA §2.1: the widest JA1 window, IC §6's validator bound (`LADDER_WINDOW_SEC_MAX`, 2 h, shared with BT1), checked
 * again for an in-process caller. The dump's `window_sec` reads it too (§8; §11 Q6).
 */
export const MAX_WINDOW_SEC = LADDER_WINDOW_SEC_MAX
/**
 * IR-JA §3.1: the widest JA2 bound, IC §6's validator bound (`UNCERTAINTY_SEC_MAX`, 6 h, the largest birth-time
 * uncertainty U), checked again for an in-process caller. The dump's `uncertainty_sec` reads it too (§8).
 */
export const MAX_UNCERTAINTY_SEC = UNCERTAINTY_SEC_MAX
/** IR-JA §1: the grid step; every change lies between the grid instants k − 1 and k. */
export const KARAKA_EPS_MS = 1
/** IR-JA §2.3 item 1: the sample step. */
const SAMPLE_MS = 600_000
/**
 * IR-JA §2.3 item 5, arcsecond: two keys `floor(adv · 3600)` can be equal, or reverse, only while the advancements
 * differ by less than 1″. The band is twice that, so a float rounding at its edge loses nothing.
 */
const BAND_DEG = 2 / 3600
const MS_PER_DAY = 86_400_000
/** IR-JA §6: `KarakaDay.source`. */
export const KARAKA_DAY_SOURCE = 'jaimini-misc §6.1, §6.2; IR-JA §5'

function item<T>(xs: readonly T[], i: number): T {
  const v = xs[i]
  if (v === undefined) throw new Error(`kāraka search: index ${i} out of range`)
  return v
}

function cancelled(what: string): TransitError {
  return new TransitError('CANCELLED', `${what} was cancelled`)
}

function checker(signal: CancelSignal | undefined, what: string): () => void {
  return () => {
    if (signal?.aborted === true) throw cancelled(what)
  }
}

// ---------------------------------------------------------------------------------------------------
// The participants on one grid (IR-JA §1)
// ---------------------------------------------------------------------------------------------------

/** A participant's sidereal longitude and longitude speed at one grid instant (IR-JA §1). */
export interface SkyPoint {
  lon: number
  speed: number
}

/** Participant i's position at the integer grid instant k. */
export type Sky = (i: number, k: number) => SkyPoint

/** IR-JA §1 at one grid instant: each participant's D1 sign, key and slot. */
interface KarakaState {
  signs: number[]
  keys: number[]
  slots: number[]
}

/**
 * The participants of a scheme on one grid, their positions given by `sky` and memoised by k. The requests pass the
 * chart's positions on `jd(k) = base + k / 86400000` (`skyOn`); the tests also pass constructed skies (IR-JA §10).
 */
export class KarakaTrack {
  private readonly memo: Map<number, SkyPoint>[]
  private readonly states = new Map<number, KarakaState>()
  readonly arcsecond: boolean

  constructor(
    readonly parts: readonly PlanetId[],
    private readonly sky: Sky,
    tiePrecision: TiePrecision,
  ) {
    this.memo = parts.map(() => new Map())
    this.arcsecond = tiePrecision === 'arcsecond'
  }

  body(i: number, k: number): SkyPoint {
    const memo = item(this.memo, i)
    let b = memo.get(k)
    if (b === undefined) {
      b = this.sky(i, k)
      memo.set(k, b)
    }
    return b
  }

  sign(i: number, k: number): number {
    return splitLongitude(this.body(i, k).lon).sign
  }

  /** §1: degrees in the sign, Rāhu's counted from its end (`karakaAdvancement`). */
  adv(i: number, k: number): number {
    return karakaAdvancement(item(this.parts, i), this.body(i, k).lon)
  }

  /** §1: the advancement under `full`, its whole arcseconds under `arcsecond` (the float64 product, then the floor). */
  key(i: number, k: number): number {
    const adv = this.adv(i, k)
    return this.arcsecond ? Math.floor(adv * 3600) : adv
  }

  /** §1: the advancement's rate, the longitude speed, negated for Rāhu (`30 − d`). */
  rate(i: number, k: number): number {
    const v = this.body(i, k).speed
    return item(this.parts, i) === 'Ra' ? -v : v
  }

  /** §2.3 item 4: `9 · sign + partIndex(d, 9)`, the navāṃśa index, whose changes are the D9 sign's. */
  part9(i: number, k: number): number {
    const { sign, deg } = splitLongitude(this.body(i, k).lon)
    return 9 * sign + partIndex(deg, 9)
  }

  /** §1: every participant's sign, key and slot `#{Q : key_Q > key_P}` at grid instant k. */
  state(k: number): KarakaState {
    let s = this.states.get(k)
    if (s === undefined) {
      const idx = this.parts.map((_, i) => i)
      const keys = idx.map((i) => this.key(i, k))
      s = {
        signs: idx.map((i) => this.sign(i, k)),
        keys,
        slots: keys.map((x) => keys.filter((y) => y > x).length),
      }
      this.states.set(k, s)
    }
    return s
  }
}

/**
 * The chart's positions of `parts` on the grid `jd(k) = base + k / 86400000` (`jdAtMs`; IR-JA §1 Positions, Speeds).
 * Rāhu's speed is the geocentric call's: under topocentric positions SE returns the node's geocentric longitude with a
 * speed that is not that longitude's rate.
 */
function skyOn(base: JdUt, geo: GeoPosition, settings: CalcSettings, parts: readonly PlanetId[]): Sky {
  const geocentric = settings.core.positions.topocentric ? mergeCalcSettings({ core: { positions: { topocentric: false } } }, settings) : null
  return (i, k) => {
    const P = item(parts, i)
    const jd = jdAtMs(base, k)
    const p = siderealPosition(jd, P, settings, geo)
    const speed = P === 'Ra' && geocentric !== null ? siderealPosition(jd, P, geocentric).speedLon : p.speedLon
    return { lon: p.lon, speed }
  }
}

function trackOn(base: JdUt, geo: GeoPosition, settings: CalcSettings, parts: readonly PlanetId[]): KarakaTrack {
  return new KarakaTrack(parts, skyOn(base, geo, settings, parts), settings.jaimini.karaka.tiePrecision)
}

/** −1, 0 or 1: the relation of a to b. */
function relation(a: number, b: number): number {
  return a > b ? 1 : a < b ? -1 : 0
}

// ---------------------------------------------------------------------------------------------------
// The search (IR-JA §2.3, normative)
// ---------------------------------------------------------------------------------------------------

/**
 * §2.3 item 2, `H(f, a, b)` for a < b: nothing when f(a) = f(b); b when b − a = 1; otherwise H over [a, m] and [m, b],
 * m = floor((a + b) / 2). Appended to `out` in ascending order.
 */
function halve(a: number, b: number, f: (k: number) => number, out: number[]): void {
  if (f(a) === f(b)) return
  if (b - a === 1) {
    out.push(b)
    return
  }
  const m = Math.floor((a + b) / 2)
  halve(a, m, f, out)
  halve(m, b, f, out)
}

/** H between every two consecutive points (ascending). */
function halveOver(points: readonly number[], f: (k: number) => number, out: number[]): void {
  for (let p = 1; p < points.length; p++) halve(item(points, p - 1), item(points, p), f, out)
}

/**
 * IR-JA §1: the left instant c of the bracket (c, c + 1) where `pred` changes between the consecutive samples a < b,
 * by integer bisection, or null when `pred` is the same at both.
 */
function bracket(a: number, b: number, pred: (k: number) => boolean): number | null {
  const atA = pred(a)
  if (atA === pred(b)) return null
  let lo = a
  let hi = b
  while (hi - lo > 1) {
    const m = Math.floor((lo + hi) / 2)
    if (pred(m) === atA) lo = m
    else hi = m
  }
  return lo
}

/** The brackets of `pred` over every two consecutive samples. */
function brackets(samples: readonly number[], pred: (k: number) => boolean): number[] {
  const out: number[] = []
  for (let s = 1; s < samples.length; s++) {
    const c = bracket(item(samples, s - 1), item(samples, s), pred)
    if (c !== null) out.push(c)
  }
  return out
}

const ascending = (xs: Iterable<number>): number[] => [...new Set(xs)].sort((x, y) => x - y)

/**
 * §2.3 item 5: [k0, k1] cut at each junction (c, c + 1) of a cut c with k0 ≤ c < k1, each run as its points: its first
 * instant, the samples strictly inside it, and its last instant.
 */
function runPoints(k0: number, k1: number, cuts: readonly number[], samples: readonly number[]): number[][] {
  const run = (x: number, y: number): number[] => (y > x ? [x, ...samples.filter((k) => k > x && k < y), y] : [x])
  const out: number[][] = []
  let a = k0
  for (const c of ascending(cuts).filter((x) => x >= k0 && x < k1)) {
    out.push(run(a, c))
    a = c + 1
  }
  out.push(run(a, k1))
  return out
}

/** §2.3 item 5: the changes `R_PQ` of the pair (i, j) in one run. */
function pairChanges(t: KarakaTrack, i: number, j: number, run: readonly number[], out: number[]): void {
  if (!t.arcsecond) {
    halveOver(run, (k) => relation(t.adv(i, k), t.adv(j, k)), out)
    return
  }
  const band = (k: number): number => {
    const h = t.adv(i, k) - t.adv(j, k)
    return h > BAND_DEG ? 1 : h < -BAND_DEG ? -1 : 0
  }
  const edges: number[] = []
  halveOver(run, band, edges)
  out.push(...edges)
  const first = item(run, 0)
  const last = item(run, run.length - 1)
  const los = [first, ...edges]
  los.forEach((lo, s) => {
    const hi = s < edges.length ? item(edges, s) - 1 : last
    if (lo >= hi || band(lo) !== 0) return
    const sub = [lo, ...run.filter((k) => k > lo && k < hi), hi]
    halveOver(sub, (k) => t.key(i, k), out)
    halveOver(sub, (k) => t.key(j, k), out)
  })
}

/** The result of `karakaSearch` over one grid range. */
export interface KarakaSearch {
  /** C of IR-JA §2.3 item 6: every k in (kFrom, kTo] where the map or (with D9) a D9 part can change, ascending. */
  candidates: number[]
  /** Per participant: the k_s of each station bracket (k_s, k_s + 1) (IR-JA §1), ascending. */
  stations: number[][]
  /** Per participant: its wraps `W_P`, each k with sign(k − 1) ≠ sign(k) that the search finds, ascending. */
  wraps: number[][]
}

/**
 * IR-JA §2.3 (normative) over the grid range [kFrom, kTo] of `t`: the samples; each participant's station brackets,
 * its wraps and (with `withD9`) its D9 part changes by halving between its own bracket points; each pair's equal-rate
 * brackets, and its relation changes (`full`) or its band changes and key steps (`arcsecond`) by halving between the
 * points of its own runs. `check` runs before each participant and each pair.
 */
export function karakaSearch(t: KarakaTrack, kFrom: number, kTo: number, withD9: boolean, check: () => void = () => undefined): KarakaSearch {
  const idx = t.parts.map((_, i) => i)
  const stations = idx.map((): number[] => [])
  const wraps = idx.map((): number[] => [])
  if (kTo <= kFrom) return { candidates: [], stations, wraps }

  const samples: number[] = []
  for (let k = kFrom; k < kTo; k += SAMPLE_MS) samples.push(k)
  samples.push(kTo)

  const found: number[] = []
  for (const i of idx) {
    check()
    const st = brackets(samples, (k) => t.body(i, k).speed > 0)
    stations[i] = st
    const points = ascending([...samples, ...st, ...st.map((c) => c + 1)])
    const ws: number[] = []
    halveOver(points, (k) => t.sign(i, k), ws)
    wraps[i] = ws
    found.push(...ws, ...st.map((c) => c + 1))
    if (withD9) halveOver(points, (k) => t.part9(i, k), found)
  }
  for (const i of idx) {
    for (const j of idx) {
      if (j <= i) continue
      check()
      const equal = brackets(samples, (k) => t.rate(i, k) - t.rate(j, k) > 0)
      found.push(...equal.map((c) => c + 1))
      const cuts = [...item(stations, i), ...item(stations, j), ...item(wraps, i).map((w) => w - 1), ...item(wraps, j).map((w) => w - 1), ...equal]
      for (const run of runPoints(kFrom, kTo, cuts, samples)) pairChanges(t, i, j, run, found)
    }
  }
  return { candidates: ascending(found).filter((k) => k > kFrom && k <= kTo), stations, wraps }
}

/**
 * The least and greatest advancement of participant i over the critical instants of a … b (§3.2, §5.2): the ends, each
 * wrap's two sides and each station bracket's two instants inside, between which the advancement is monotonic, and
 * each of `also` inside (JA2's k = 0).
 */
function extremes(t: KarakaTrack, w: KarakaSearch, i: number, a: number, b: number, also: readonly number[] = []): { lo: number; hi: number } {
  const ks = new Set([a, b])
  const add = (k: number): void => {
    if (k >= a && k <= b) ks.add(k)
  }
  for (const k of also) add(k)
  for (const c of item(w.stations, i)) {
    add(c)
    add(c + 1)
  }
  for (const k of item(w.wraps, i)) {
    add(k - 1)
    add(k)
  }
  const vs = [...ks].map((k) => t.adv(i, k))
  return { lo: Math.min(...vs), hi: Math.max(...vs) }
}

// ---------------------------------------------------------------------------------------------------
// JA1: kāraka order stability (IR-JA §2)
// ---------------------------------------------------------------------------------------------------

/** §1 `order`: the participants by key, most first; equal keys in CANON order (the participants' own order). */
function order(s: KarakaState): number[] {
  return s.keys.map((_, i) => i).sort((x, y) => item(s.keys, y) - item(s.keys, x) || x - y)
}

/** §1 tie groups: each set of two or more participants with one slot, in slot order, each in CANON order. */
function tieGroups(s: KarakaState): number[][] {
  const bySlot = new Map<number, number[]>()
  s.slots.forEach((r, i) => bySlot.set(r, [...(bySlot.get(r) ?? []), i]))
  return [...bySlot.entries()]
    .filter(([, g]) => g.length > 1)
    .sort(([r1], [r2]) => r1 - r2)
    .map(([, g]) => g)
}

function sameList(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i])
}

/** §2.2 `event(k)` on t₀'s grid from the states at k − 1 and k. */
function swapEvent(t: KarakaTrack, t0: JdUt, k: number, before: KarakaState, after: KarakaState): KarakaSwapEvent {
  const P = (i: number): PlanetId => item(t.parts, i)
  const idx = t.parts.map((_, i) => i)
  const wrapped = idx.map((i) => item(before.signs, i) !== item(after.signs, i))
  const named = new Set(idx.filter((i) => item(wrapped, i)))
  for (const i of idx) {
    for (const j of idx) {
      if (i >= j || item(wrapped, i) || item(wrapped, j)) continue
      const r0 = relation(item(before.keys, i), item(before.keys, j))
      if (r0 !== relation(item(after.keys, i), item(after.keys, j))) named.add(i).add(j)
    }
  }
  const startedOrEnded = (from: number[][], other: number[][]): PlanetId[][] =>
    from.filter((g) => !other.some((h) => sameList(g, h))).map((g) => g.map(P))
  const groups0 = tieGroups(before)
  const groups1 = tieGroups(after)
  const afterOrder = order(after)
  return {
    atMs: k,
    jdUt: jdAtMs(t0, k),
    kind: wrapped.some((x) => x) ? 'wrap' : 'cross',
    grahas: idx.filter((i) => named.has(i)).map(P),
    moves: afterOrder
      .filter((i) => item(before.slots, i) !== item(after.slots, i))
      .map((i) => ({ graha: P(i), fromRank: item(before.slots, i), toRank: item(after.slots, i) })),
    tiesStarted: startedOrEnded(groups1, groups0),
    tiesEnded: startedOrEnded(groups0, groups1),
    before: order(before).map(P),
    after: afterOrder.map(P),
  }
}

/**
 * IR-JA §2.2 on t₀'s grid with W = `wMs` ms: each candidate of §2.3's search in (−W, W] where the kāraka map changes,
 * ascending. The dump runs it at the case's instant (§8).
 */
export function orderStabilityAt(t0: JdUt, geo: GeoPosition, settings: CalcSettings, wMs: number, signal?: CancelSignal): KarakaOrderStability {
  const check = checker(signal, 'Kāraka order stability')
  const scheme = settings.jaimini.karaka.scheme
  const t = trackOn(t0, geo, settings, karakaParticipants(scheme))
  const events: KarakaSwapEvent[] = []
  for (const k of karakaSearch(t, -wMs, wMs, false, check).candidates) {
    check()
    const before = t.state(k - 1)
    const after = t.state(k)
    if (!sameList(before.slots, after.slots)) events.push(swapEvent(t, t0, k, before, after))
  }
  return { windowSec: wMs / 1000, scheme, events, epsMs: KARAKA_EPS_MS }
}

/**
 * JA1 (IR-JA §2): INVALID_INPUT for an unknown birth time or a `windowSec` that is not an integer from 1 to 7200; the
 * time resolution's and the positions' errors unchanged; CANCELLED when `opts.signal` is aborted before a participant
 * or a pair of the search, or before a candidate.
 */
export function karakaOrderStability(req: KarakaOrderStabilityRequest, opts: { signal?: CancelSignal } = {}): KarakaOrderStability {
  if (req.input.timeKnown === false) throw new TimeError('INVALID_INPUT', 'karakaOrderStability: the birth time is unknown')
  const w = req.windowSec
  if (!Number.isInteger(w) || w < 1 || w > MAX_WINDOW_SEC) {
    throw new TimeError('INVALID_INPUT', `karakaOrderStability: windowSec must be an integer from 1 to ${MAX_WINDOW_SEC}`)
  }
  assertCalcSettings(req.settings)
  const time = requireResolved(resolveChartTime(req.input, req.settings))
  return orderStabilityAt(time.jdUt, placeGeo(req.input.place), req.settings, 1000 * w, opts.signal)
}

// ---------------------------------------------------------------------------------------------------
// JA2: the advancement range (IR-JA §3)
// ---------------------------------------------------------------------------------------------------

type PlanetRange = NonNullable<AdvancementRange['byPlanet'][PlanetId]>

/** §3.2 pieces: [a, b] cut before each wrap w (ascending, in (a, b]): [a, w₁ − 1], [w₁, w₂ − 1], …, [w_m, b]. */
function pieces(a: number, b: number, wraps: readonly number[]): [number, number][] {
  const out: [number, number][] = []
  let start = a
  for (const w of wraps) {
    out.push([start, w - 1])
    start = w
  }
  out.push([start, b])
  return out
}

/** §3.2 for one participant on t₀'s grid over [−U, U]; k = 0, the chart's instant, is a critical instant. */
function participantRange(t0: JdUt, geo: GeoPosition, settings: CalcSettings, P: PlanetId, uMs: number): PlanetRange {
  const t = trackOn(t0, geo, settings, [P])
  const w = karakaSearch(t, -uMs, uMs, false)
  const ranges = pieces(-uMs, uMs, item(w.wraps, 0)).map(([a, b]): [number, number] => {
    const e = extremes(t, w, 0, a, b, [0])
    return [e.lo, e.hi]
  })
  ranges.sort((x, y) => x[0] - y[0])
  const intervals: [number, number][] = []
  for (const [lo, hi] of ranges) {
    const last = intervals[intervals.length - 1]
    if (last !== undefined && lo <= last[1]) last[1] = Math.max(last[1], hi)
    else intervals.push([lo, hi])
  }
  return { intervals, ends: [t.adv(0, -uMs), t.adv(0, uMs)], wraps: ranges.length > 1 }
}

/** IR-JA §3.2 on t₀'s grid with U = `uMs` ms, for each participant of the configured scheme in CANON order. */
export function advancementRangeAt(t0: JdUt, geo: GeoPosition, settings: CalcSettings, uMs: number, signal?: CancelSignal): AdvancementRange {
  const check = checker(signal, 'The advancement range')
  const byPlanet: AdvancementRange['byPlanet'] = {}
  for (const P of karakaParticipants(settings.jaimini.karaka.scheme)) {
    check()
    byPlanet[P] = participantRange(t0, geo, settings, P, uMs)
  }
  return { uncertaintySec: uMs / 1000, byPlanet }
}

/**
 * JA2 (IR-JA §3): INVALID_INPUT for an unknown birth time or an `uncertaintySec` that is not an integer from 0 to
 * 21600; the time resolution's and the positions' errors unchanged; CANCELLED when `opts.signal` is aborted before a
 * participant.
 */
export function advancementRange(req: AdvancementRangeRequest, opts: { signal?: CancelSignal } = {}): AdvancementRange {
  if (req.input.timeKnown === false) throw new TimeError('INVALID_INPUT', 'advancementRange: the birth time is unknown')
  const u = req.uncertaintySec
  if (!Number.isInteger(u) || u < 0 || u > MAX_UNCERTAINTY_SEC) {
    throw new TimeError('INVALID_INPUT', `advancementRange: uncertaintySec must be an integer from 0 to ${MAX_UNCERTAINTY_SEC}`)
  }
  assertCalcSettings(req.settings)
  const time = requireResolved(resolveChartTime(req.input, req.settings))
  return advancementRangeAt(time.jdUt, placeGeo(req.input.place), req.settings, 1000 * u, opts.signal)
}

// ---------------------------------------------------------------------------------------------------
// JA4: the kāraka day (IR-JA §5)
// ---------------------------------------------------------------------------------------------------

/** One stretch on the window's grid: holder (null on a vacant rank) over [a, b) with its advancement range. */
export interface KarakaDayGridStretch {
  planet: PlanetId | null
  a: number
  b: number
  lo: number | null
  hi: number | null
}

/** One kārakāṃśa entry on the window's grid over [a, b). */
export interface KarakaDayGridAmsha {
  a: number
  b: number
  atmakaraka: PlanetId
  d9Sign: number | null
}

/** §5.2 with the run bounds as grid instants of `τ(k) = U0 + k / 86400000`, k = 0 … n − 1 (the dump's form, §8). */
export interface KarakaDayGrid {
  scheme: Scheme
  U0: JdUt
  U1: JdUt
  n: number
  ranks: { karaka: KarakaCode; stretches: KarakaDayGridStretch[] }[]
  karakamsha: KarakaDayGridAmsha[]
}

/** §1: n = min{k : τ(k) ≥ U1}. */
function gridEnd(U0: JdUt, U1: JdUt): number {
  let k = Math.ceil((U1 - U0) * MS_PER_DAY)
  while (k > 0 && jdAtMs(U0, k - 1) >= U1) k--
  while (jdAtMs(U0, k) < U1) k++
  return k
}

/** §5.2: [0, n) cut at each of `changes` (ascending) where `label` differs at k − 1 and k, as [a, b) runs. */
function runsAt(changes: readonly number[], n: number, label: (k: number) => string): [number, number][] {
  const cuts = changes.filter((k) => label(k - 1) !== label(k))
  return [0, ...cuts].map((a, s): [number, number] => [a, s < cuts.length ? item(cuts, s) : n])
}

/** IR-JA §5.2 over [U0, U1): the ranks' stretches and the kārakāṃśa runs. The dump calls it with UT-12's window. */
export function karakaDayOver(U0: JdUt, U1: JdUt, geo: GeoPosition, settings: CalcSettings, signal?: CancelSignal): KarakaDayGrid {
  const check = checker(signal, 'The kāraka day')
  const scheme = settings.jaimini.karaka.scheme
  const names = karakaNames(scheme)
  const t = trackOn(U0, geo, settings, karakaParticipants(scheme))
  const idx = t.parts.map((_, i) => i)
  const n = gridEnd(U0, U1)
  const w = karakaSearch(t, 0, n - 1, true, check)

  const holders = (k: number, r: number): number[] => idx.filter((i) => item(t.state(k).slots, i) === r)
  /** §5.2 `value(k)`: the AK group with the D9 sign (jaimini-misc §6.2) of a single AK, null for each member of a tie. */
  const amsha = (k: number): [number, number | null][] => {
    const ak = holders(k, 0)
    return ak.length === 1 ? [[item(ak, 0), vargaSign(t.body(item(ak, 0), k).lon, 'D9', settings)]] : ak.map((i) => [i, null])
  }
  const amshaLabel = (k: number): string => JSON.stringify(amsha(k))

  const changes = w.candidates.filter((k) => {
    check()
    return !sameList(t.state(k - 1).slots, t.state(k).slots) || amshaLabel(k - 1) !== amshaLabel(k)
  })

  const ranks = names.map((karaka, r) => {
    const stretches: KarakaDayGridStretch[] = []
    for (const [a, b] of runsAt(changes, n, (k) => holders(k, r).join(','))) {
      const hs = holders(a, r)
      if (hs.length === 0) stretches.push({ planet: null, a, b, lo: null, hi: null })
      for (const i of hs) {
        const e = extremes(t, w, i, a, b - 1)
        stretches.push({ planet: item(t.parts, i), a, b, lo: e.lo, hi: e.hi })
      }
    }
    return { karaka, stretches }
  })
  const karakamsha: KarakaDayGridAmsha[] = []
  for (const [a, b] of runsAt(changes, n, amshaLabel)) {
    for (const [i, d9Sign] of amsha(a)) karakamsha.push({ a, b, atmakaraka: item(t.parts, i), d9Sign })
  }
  return { scheme, U0, U1, n, ranks, karakamsha }
}

/** §5.2: the grid record with each run bound as its instant, τ(a) (U0 at 0) and τ(b) (U1 at n). */
function karakaDayOf(g: KarakaDayGrid): KarakaDay {
  const tau = (k: number): JdUt => (k === 0 ? g.U0 : k === g.n ? g.U1 : jdAtMs(g.U0, k))
  return {
    scheme: g.scheme,
    window: { start: g.U0, end: g.U1 },
    ranks: g.ranks.map(({ karaka, stretches }) => ({
      karaka,
      stretches: stretches.map((s) => ({
        planet: s.planet,
        start: tau(s.a),
        end: tau(s.b),
        advancement: s.lo === null || s.hi === null ? null : { lo: s.lo, hi: s.hi },
      })),
    })),
    karakamsha: g.karakamsha.map((m) => ({ start: tau(m.a), end: tau(m.b), atmakaraka: m.atmakaraka, d9Sign: m.d9Sign })),
    epsMs: KARAKA_EPS_MS,
    source: KARAKA_DAY_SOURCE,
  }
}

/**
 * JA4 (IR-JA §5): INVALID_INPUT for a known birth time; the refusals `computeChart` raises before its first position
 * for an unknown-time input unchanged (an iṣṭakāla with `timeKnown: false`; a date the clocks skipped or that did not
 * reach noon); CANCELLED when `opts.signal` is aborted before a participant or a pair of the search, or before a
 * candidate. The window is `unknownDay`'s [U0, U1), the chart's `unknownTime.window`; the chart itself is not computed.
 */
export function karakaDay(req: KarakaDayRequest, opts: { signal?: CancelSignal } = {}): KarakaDay {
  const { input, settings } = req
  assertTimeKnownField(input)
  if (input.timeKnown !== false) throw new TimeError('INVALID_INPUT', 'karakaDay needs an unknown birth time')
  assertCalcSettings(settings)
  // UT-1: an iṣṭakāla is a known time; its resolution refuses timeKnown: false (IK-7 step 6) as computeChart does
  if (input.timeMode === 'ishtakala') resolveTimeInput(input, settings)
  const day = unknownDay(input, settings)
  return karakaDayOf(karakaDayOver(day.U0, day.U1, placeGeo(input.place), settings, opts.signal))
}
