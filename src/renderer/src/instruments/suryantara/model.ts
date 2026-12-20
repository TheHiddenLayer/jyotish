/**
 * The Sūryāntara Dial's model (INSTRUMENTS T1-10; INSTRUMENTS-PORT §6.8; docs/spec/redesign/IN-suryantara.md): what
 * each dialled graha is on the dial at the moment or over the birth day, read from the engine only (D24): the chart
 * (`bodies`, `dignity.combustion`, `strength.shadbala`), SU1 synodic cycles, SU2 elongation samples and, in Transit
 * mode, the chart computed at the instant. Pure: no DOM, no React; the layout (layout.ts) draws what this returns.
 *
 * - A moment (Birth with a known time, Transit): the dot at e = signedDiff(λ, λ☉), its C and R the engine's flags, its
 *   lane and travel sense the SU1 leg the moment falls in, its arcs the SU1 cycle's.
 * - The birth day (unknown time, R-K, R-U; IR-SU §4): the capsule over the SU2 interpolant's day range of e (IR-SKY
 *   §3.9) per lane span, the printed range from e at the window's ends (IN-suryantara §9 delta 106), C and R for the
 *   whole day or from / until an SU1 event inside the window, Budha's and Śukra's lane and chevron changed at each
 *   `maxElongEast` / `maxElongWest` event inside it (never `legAt` alone), and the arcs of the cycles at the window's
 *   start and end: what they share plain, each end they differ in a caution stub.
 * - A refused cycle (SU1's `DATE_OUT_OF_RANGE`; INSTRUMENTS T1-10 States, rulings C2 and C3; IN-suryantara §9 delta 50):
 *   no arc; the lane and the chevron from SU2's `sense`; e, C and R the chart's at a moment, and over the birth day the
 *   SU2 capsule with C and R from the unknown-time keys.
 */
import type { ChartResult, ElongSense, GrahaArc, PlanetId, SynodicArc, SynodicCycle, SynodicEvent, SynodicLeg } from '@shared/types'
import { fail, pass, type CheckResult } from '../kit/checks'
import { wrap180 } from '../kit/frames'
import { angleRange, angleSeries, elongSamples, maxErrorOk, type DegRange, type Samples } from '../kit/series'

export const SU_ID = 'suryantara'

/** The dialled grahas, outer track to inner (the keys' order, ↑/↓). */
export const DIALLED = ['Sa', 'Ju', 'Ma', 'Ve', 'Me', 'Mo'] as const
export type Dialled = (typeof DIALLED)[number]

/** The SU1 calls' order (INSTRUMENTS-PORT §6.8 Performance): Budha and Śukra first, then Śani, Guru, Maṅgala, Candra. */
export const ISSUE_ORDER: readonly Dialled[] = ['Me', 'Ve', 'Sa', 'Ju', 'Ma', 'Mo']

/** The motion table's rows (the planet table's order). */
export const TABLE_ORDER: readonly PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']

/** The series name a pending graha speaks (`Budha: computing`). */
const NAMES: Readonly<Record<Dialled, string>> = {
  Sa: 'Śani',
  Ju: 'Guru',
  Ma: 'Maṅgala',
  Ve: 'Śukra',
  Me: 'Budha',
  Mo: 'Candra',
}
export const seriesName = (p: Dialled): string => NAMES[p]

/** The series name of Transit's chart at the instant, as its request and its pending cells say it (§9 delta 34). */
export const TRANSIT_CHART = 'Transit chart'
/** The series name of the birth day's GO4 with SU2 over the window: the motion table's From Sun (§3). */
export const DAY_SERIES = 'From Sun'

export const isDialled = (p: string): p is Dialled => (DIALLED as readonly string[]).includes(p)
export const isInner = (p: Dialled): boolean => p === 'Me' || p === 'Ve'

export type DialMode = 'birth' | 'transit'
/** What the dial draws: a moment (Birth with a known time, Transit) or the birth day (Birth under an unknown time). */
export type DialKind = 'birth' | 'transit' | 'day'
export type Lane = 'far' | 'near' | null
export type Sense = 'east' | 'west'
/** The chevron in the Sun's frame: |e| falling (toward the Sun) or rising (away from it). */
export type Approach = 'toward' | 'away'

/** Two SU1 instants or two elongations closer than these are one (an asta end is solved at |e| = orb in both cycles). */
const SAME_E = 1e-6
/** One second, in days: an SU1 event at U0 or U1 within it is not inside the window. */
const SEC = 1 / 86400

/** e = signedDiff(λ, λ☉) of a chart's body, in [−180, 180). */
export function elongationOf(chart: Pick<ChartResult, 'bodies'>, p: PlanetId): number {
  return wrap180(chart.bodies[p].lon - chart.bodies.Su.lon)
}

/** The leg an instant falls in (t0 ≤ t < t1; the cycle's end belongs to its last leg). */
export function legAt(c: SynodicCycle, t: number): SynodicLeg | null {
  const i = c.legs.findIndex((l) => l.t0 <= t && t < l.t1)
  if (i >= 0) return c.legs[i]!
  const last = c.legs[c.legs.length - 1]
  return last && t === last.t1 ? last : null
}

/** Whether a cycle holds an instant ([start, end)). */
export const holds = (c: SynodicCycle, t: number): boolean => c.start <= t && t < c.end

/**
 * An SU1 arc's signed sweep in e: the way e runs over its leg (`sense`, east = e increasing), from e0 to e1, at most a
 * whole turn. The leg is the one the arc starts in (SU1 cuts arcs at Budha's and Śukra's leg ends).
 */
export function arcSweep(a: Pick<SynodicArc, 'e0' | 'e1'>, sense: Sense): number {
  const d = sense === 'east' ? wrap360(a.e1 - a.e0) : -wrap360(a.e0 - a.e1)
  return d
}

const wrap360 = (x: number): number => ((x % 360) + 360) % 360

/** One asta or vakra arc as drawn: its lane, its start e and signed sweep, which ends are events (end ticks), and whether it is a caution stub. */
export interface DialArc {
  kind: 'asta' | 'vakra'
  lane: Lane
  e0: number
  sweep: number
  /** The ends that are events (an asta or udaya, a station): drawn with an end tick. A clipped end (the cycle's own boundary) is open. */
  end0: boolean
  end1: boolean
  /** A caution stub: where the cycles at the birth day's start and end differ. */
  stub: boolean
}

/** The leg of a cycle an arc lies on (the one its start falls in). */
function arcLeg(c: SynodicCycle, a: SynodicArc): SynodicLeg | null {
  return legAt(c, a.t0) ?? legAt(c, (a.t0 + a.t1) / 2)
}

/** A cycle's arcs as drawn (none under `kalamsha`: SU1 gives no asta arc there, and the vakra arcs stay). */
export function cycleArcs(c: SynodicCycle): DialArc[] {
  const out: DialArc[] = []
  for (const a of c.arcs) {
    const leg = arcLeg(c, a)
    if (!leg) continue
    out.push({
      kind: a.kind,
      lane: leg.leg,
      e0: a.e0,
      sweep: arcSweep(a, leg.sense),
      end0: !a.clipStart,
      end1: !a.clipEnd,
      stub: false,
    })
  }
  return out
}

/** An arc as an interval on the unwrapped e line. */
const span = (a: DialArc): DegRange => (a.sweep >= 0 ? { lo: a.e0, hi: a.e0 + a.sweep } : { lo: a.e0 + a.sweep, hi: a.e0 })

/** The arc of an interval, with its ends' event flags. */
function arcOf(kind: DialArc['kind'], lane: Lane, lo: number, hi: number, endLo: boolean, endHi: boolean, stub: boolean): DialArc {
  return { kind, lane, e0: lo, sweep: hi - lo, end0: endLo, end1: endHi, stub }
}

/** Whether an interval end is an event end of an arc (its end tick), lo or hi. */
const endAt = (a: DialArc, x: number): boolean => {
  const s = span(a)
  const loIsStart = a.sweep >= 0
  if (Math.abs(x - s.lo) <= SAME_E) return loIsStart ? a.end0 : a.end1
  if (Math.abs(x - s.hi) <= SAME_E) return loIsStart ? a.end1 : a.end0
  return false
}

/**
 * The arcs of the birth day when a new cycle begins inside it (INSTRUMENTS T1-10 States): for each kind and lane, what
 * the cycle at the window's start (A) and the one at its end (B) share drawn plain, each end they differ in a caution
 * stub between the two ends; an arc of one cycle that the other lacks is a stub whole.
 */
export function dayArcs(A: SynodicCycle, B: SynodicCycle | null): DialArc[] {
  const a = cycleArcs(A)
  if (!B) return a
  const b = cycleArcs(B)
  const out: DialArc[] = []
  const usedB = new Set<number>()
  for (const x of a) {
    const sx = span(x)
    let best: { j: number; shift: number; over: number } | null = null
    b.forEach((y, j) => {
      if (usedB.has(j) || y.kind !== x.kind || y.lane !== x.lane) return
      const sy = span(y)
      for (const shift of [-360, 0, 360]) {
        const over = Math.min(sx.hi, sy.hi + shift) - Math.max(sx.lo, sy.lo + shift)
        if (over > SAME_E && (!best || over > best.over)) best = { j, shift, over }
      }
    })
    if (!best) {
      out.push({ ...x, stub: true })
      continue
    }
    const { j, shift } = best as { j: number; shift: number }
    usedB.add(j)
    const y = b[j]!
    const sy = { lo: span(y).lo + shift, hi: span(y).hi + shift }
    const yAt = (v: number): boolean => endAt(y, v - shift)
    const lo = Math.max(sx.lo, sy.lo)
    const hi = Math.min(sx.hi, sy.hi)
    const shared = (v: number): boolean => endAt(x, v) && yAt(v)
    out.push(arcOf(x.kind, x.lane, lo, hi, shared(lo), shared(hi), false))
    // the ends they differ in: the stretch between the two lows and the two highs, each with its own event end
    if (Math.abs(sx.lo - sy.lo) > SAME_E) {
      const outer = Math.min(sx.lo, sy.lo)
      const outerEnd = sx.lo < sy.lo ? endAt(x, sx.lo) : yAt(sy.lo)
      const innerEnd = sx.lo < sy.lo ? yAt(sy.lo) : endAt(x, sx.lo)
      out.push(arcOf(x.kind, x.lane, outer, lo, outerEnd, innerEnd, true))
    }
    if (Math.abs(sx.hi - sy.hi) > SAME_E) {
      const outer = Math.max(sx.hi, sy.hi)
      const outerEnd = sx.hi > sy.hi ? endAt(x, sx.hi) : yAt(sy.hi)
      const innerEnd = sx.hi > sy.hi ? yAt(sy.hi) : endAt(x, sx.hi)
      out.push(arcOf(x.kind, x.lane, hi, outer, innerEnd, outerEnd, true))
    }
  }
  b.forEach((y, j) => {
    if (!usedB.has(j)) out.push({ ...y, stub: true })
  })
  return out
}

/** Budha's and Śukra's lanes' ends: the greatest elongations east and west of the cycles drawn (the widest of them). */
export function laneEnds(cycles: readonly SynodicCycle[]): { east: number; west: number } | null {
  let east = -Infinity
  let west = Infinity
  for (const c of cycles)
    for (const ev of c.events) {
      if (ev.kind === 'maxElongEast') east = Math.max(east, ev.e)
      if (ev.kind === 'maxElongWest') west = Math.min(west, ev.e)
    }
  return Number.isFinite(east) && Number.isFinite(west) ? { east, west } : null
}

/**
 * How far a refused Budha or Śukra lane runs either side of the Sun, in degrees: the greatest elongation over the
 * ephemeris (Budha 27.79°, Śukra 47.28°, geocentric and topocentric alike) rounded up to a whole degree. IN-suryantara §9
 * delta 58 gives the working.
 */
export const LANE_REACH: Readonly<Record<'Me' | 'Ve', number>> = { Me: 28, Ve: 48 }

/**
 * Whether a graha at e, moving `sense` (SU1's leg: east = e rising), draws toward the Sun or away from it: toward where
 * |e| falls (e > 0 moving west, e < 0 moving east, and at ±180°), away where it rises (and at e = 0). IN-suryantara §9
 * delta 11.
 */
export function approachOf(e: number, sense: Sense): Approach {
  const w = wrap180(e)
  if (w === 0) return 'away'
  if (w === -180) return 'toward'
  return w > 0 === (sense === 'west') ? 'toward' : 'away'
}

/** Whether an instant lies in one of a cycle's arcs of a kind ([t0, t1)). */
export function inArc(c: SynodicCycle, kind: SynodicArc['kind'], t: number): boolean {
  return c.arcs.some((a) => a.kind === kind && a.t0 <= t && t < a.t1)
}

// ---------------------------------------------------------------------------------------------- the birth day

/**
 * A state over the birth day: all day (or never), changing at SU1 events, or open: with no time (kālāṃśa), or, for a
 * refused cycle's R, changing at the engine's station times `at`, its direction not given (§9 delta 50).
 */
export type DayFlag = { kind: 'all'; on: boolean } | { kind: 'changes'; on0: boolean; changes: { t: number; on: boolean }[] } | { kind: 'varies'; at?: readonly number[] }

/** The SU1 events strictly inside the window (U0 < t < U1, by more than a second), from the cycles in time order, once each. */
export function windowEvents(cycles: readonly SynodicCycle[], U0: number, U1: number): SynodicEvent[] {
  const out: SynodicEvent[] = []
  for (const c of cycles)
    for (const ev of c.events) {
      if (!(ev.jdUt > U0 + SEC && ev.jdUt < U1 - SEC)) continue
      if (!out.some((x) => x.kind === ev.kind && Math.abs(x.jdUt - ev.jdUt) <= SEC)) out.push(ev)
    }
  return out.sort((a, b) => a.jdUt - b.jdUt)
}

const ON: Readonly<Record<string, { flag: 'C' | 'R'; on: boolean }>> = {
  asta: { flag: 'C', on: true },
  udaya: { flag: 'C', on: false },
  stationRetro: { flag: 'R', on: true },
  stationDirect: { flag: 'R', on: false },
}

/**
 * C or R over the birth day (R-U): the state at U0 by the cycle at U0 (inside an asta or vakra arc), changed at each
 * SU1 event of its kinds inside the window. C under `kalamsha` has no SU1 events: it is open (`varies`) where the
 * engine lists the chart's combustion key as indeterminate, else the chart's flag all day.
 */
export function dayFlag(flag: 'C' | 'R', A: SynodicCycle, events: readonly SynodicEvent[], U0: number, kalamsha: { varies: boolean; on: boolean } | null): DayFlag {
  if (flag === 'C' && kalamsha) return kalamsha.varies ? { kind: 'varies' } : { kind: 'all', on: kalamsha.on }
  const on0 = inArc(A, flag === 'C' ? 'asta' : 'vakra', U0)
  const changes = events.filter((e) => ON[e.kind]?.flag === flag).map((e) => ({ t: e.jdUt, on: ON[e.kind]!.on }))
  return changes.length === 0 ? { kind: 'all', on: on0 } : { kind: 'changes', on0, changes }
}

/** A stretch of the birth day on one lane, moving one way. */
export interface LaneSpan {
  lane: Lane
  sense: Sense
  from: number
  to: number
}

/**
 * The lanes and senses over the window (IR-SU §4 item 4): the legs of the cycles that meet [U0, U1), clipped to it and
 * joined where one lane runs on (a cycle's last far leg and the next cycle's first); a `maxElongEast` or
 * `maxElongWest` event inside the window is where one span ends and the next begins. Never `legAt` alone.
 */
export function laneSpans(cycles: readonly SynodicCycle[], U0: number, U1: number): LaneSpan[] {
  const out: LaneSpan[] = []
  for (const c of cycles)
    for (const l of c.legs) {
      const from = Math.max(l.t0, U0)
      const to = Math.min(l.t1, U1)
      if (!(to > from)) continue
      const last = out[out.length - 1]
      if (last && last.lane === l.leg && last.sense === l.sense && Math.abs(last.to - from) <= SEC) last.to = to
      else if (!last || from >= last.to - SEC) out.push({ lane: l.leg, sense: l.sense, from, to })
    }
  return out
}

// ---------------------------------------------------------------------------------------------- one graha

/**
 * A day range of e as printed (unwrapped, lo ≤ hi; IN-suryantara §9 deltas 14 and 106, SCOPE C162) with the way e runs
 * through it: `east` (rising) or `west` (falling) where its least and greatest e are reached at the window's two ends, so
 * e runs one way all day (a path, printed in time order); null where one of them is reached inside the window, so e
 * turns in the day (a span, printed low to high). Each bound is a value e takes, never widened by the series' error.
 */
export interface DayRange extends DegRange {
  run: Sense | null
}

/** e at the window's two ends, U0 and U1. */
export interface DayEnds {
  e0: number
  e1: number
}

/**
 * e at the window's two ends from the engine's positions at those instants (§9 delta 106): `unknownTime.arcs`, whose
 * `startLon` and `endLon` are λ at U0 and at U1 (unknown-time UT-7.1(a)), the graha's against the Sun's.
 */
export function dayEnds(arcs: Readonly<Record<PlanetId, Pick<GrahaArc, 'startLon' | 'endLon'>>>, p: Dialled): DayEnds {
  return { e0: wrap180(arcs[p].startLon - arcs.Su.startLon), e1: wrap180(arcs[p].endLon - arcs.Su.endLon) }
}

/**
 * The day range of e over [U0, U1] as printed (§9 deltas 14 and 106): which bound is reached where is read from the SU2
 * interpolant; a bound reached at a window's end is the engine's e there (`ends`), a turn inside the day the
 * interpolant's, unwidened. Null where the series does not cover the window.
 */
export function dayRange(elong: { patches: Samples[]; maxErrorDeg: number }, U0: number, U1: number, ends: DayEnds): DayRange | null {
  const r = angleRange(elong.patches, elong.maxErrorDeg, U0, U1)
  const ser = angleSeries(elong.patches, elong.maxErrorDeg)
  if (!r || !ser.ok) return null
  const a = ser.series.at(U0)
  const b = ser.series.at(U1)
  if (a === null || b === null) return null
  // the interpolant's range is unwrapped from wrap180(e(U0)) (kit/series angleRange) and widened by the declared error
  // each side: here it is taken back to the interpolant's own least and greatest
  const i0 = wrap180(a)
  const i1 = i0 + wrap180(b - i0)
  const lo = r.lo + elong.maxErrorDeg
  const hi = r.hi - elong.maxErrorDeg
  // the engine's e at the ends, unwrapped beside the interpolant's
  const e0 = i0 + wrap180(ends.e0 - i0)
  const e1 = e0 + wrap180(ends.e1 - e0)
  const at = (x: number, y: number): boolean => Math.abs(x - y) <= SAME_E
  const loAtEnd = at(Math.min(i0, i1), lo)
  const hiAtEnd = at(Math.max(i0, i1), hi)
  return {
    lo: loAtEnd ? Math.min(e0, e1) : Math.min(lo, e0, e1),
    hi: hiAtEnd ? Math.max(e0, e1) : Math.max(hi, e0, e1),
    run: loAtEnd && hiAtEnd ? (e1 >= e0 ? 'east' : 'west') : null,
  }
}

/**
 * Where a graha stands: a dot at the moment, or over the birth day the capsule pieces (one per lane span), the printed
 * range and the drawn enclosure (`drawn`: the day range widened by the series' declared error, IR-SKY §3.9, which only
 * the capsule and its label's placement read; §9 delta 106).
 */
export type GrahaAt =
  | { kind: 'point'; e: number; lane: Lane }
  | {
      kind: 'day'
      pieces: { lane: Lane; lo: number; hi: number }[]
      range: DayRange
      drawn: DegRange
    }

/** A stretch of the moment or the day with one approach to the Sun. */
export interface ApproachSpan {
  a: Approach
  from: number
  to: number
}

/** One dialled graha, drawn (its series landed). */
export interface GrahaDraw {
  p: Dialled
  at: GrahaAt
  /** The travel chevron's way (the leg's `sense`; over the day, its end's). */
  sense: Sense
  C: DayFlag
  R: DayFlag
  lanes: LaneSpan[]
  /** The chevron in the Sun's frame: one span at a moment; over the day, changed at a greatest elongation, a conjunction or an opposition. */
  approach: ApproachSpan[]
  arcs: DialArc[]
  ends: { east: number; west: number } | null
  /** The cycle(s) drawn (the almanac and the checks); none for a refused cycle. */
  cycles: SynodicCycle[]
  /** SU1 refused the graha's cycle (beyond the ephemeris): no arc, the lane and chevron from SU2's `sense` (§9 delta 50). */
  refused: boolean
}

/** A graha at a moment: the dot at e on the leg the moment falls in, C and R the engine's flags. */
export function grahaAt(p: Dialled, cycle: SynodicCycle, t: number, e: number, combust: boolean, retro: boolean): GrahaDraw {
  const leg = legAt(cycle, t)
  const lane = isInner(p) ? (leg?.leg ?? null) : null
  return {
    p,
    at: { kind: 'point', e, lane },
    sense: leg?.sense ?? 'east',
    C: { kind: 'all', on: combust },
    R: { kind: 'all', on: retro },
    lanes: leg ? [{ lane, sense: leg.sense, from: t, to: t }] : [],
    approach: [{ a: approachOf(e, leg?.sense ?? 'east'), from: t, to: t }],
    arcs: cycleArcs(cycle),
    ends: isInner(p) ? laneEnds([cycle]) : null,
    cycles: [cycle],
    refused: false,
  }
}

/** SU2's sense of a graha at an instant: the last turn at or before it, else the sense at the series' start (C3). */
export function senseAt(s: ElongSense, t: number): Sense {
  let out: Sense = s.atStart
  for (const x of s.turns) if (x.jdUt <= t) out = x.sense
  return out
}

/** Budha's and Śukra's lane for a refused cycle's sense (C3): the far lane moving east, the near lane moving west. */
const laneOfSense = (p: Dialled, sense: Sense): Lane => (isInner(p) ? (sense === 'east' ? 'far' : 'near') : null)

/**
 * A graha whose SU1 cycle was refused, at a moment (§9 delta 50): the dot at the chart's e with the chart's C and R, its
 * lane and chevron from SU2's `sense` at the moment; no arc and no lane ends.
 */
export function refusedAt(p: Dialled, t: number, e: number, combust: boolean, retro: boolean, sense: ElongSense): GrahaDraw {
  const sn = senseAt(sense, t)
  const lane = laneOfSense(p, sn)
  return {
    p,
    at: { kind: 'point', e, lane },
    sense: sn,
    C: { kind: 'all', on: combust },
    R: { kind: 'all', on: retro },
    lanes: [{ lane, sense: sn, from: t, to: t }],
    approach: [{ a: approachOf(e, sn), from: t, to: t }],
    arcs: [],
    ends: null,
    cycles: [],
    refused: true,
  }
}

/** The lane spans of a refused cycle over the window: SU2's sense at U0, changed at each turn inside it (C3). */
export function senseSpans(p: Dialled, sense: ElongSense, U0: number, U1: number): LaneSpan[] {
  const out: LaneSpan[] = []
  let sn = senseAt(sense, U0)
  let from = U0
  for (const x of sense.turns) {
    if (!(x.jdUt > U0 + SEC && x.jdUt < U1 - SEC) || x.sense === sn) continue
    out.push({ lane: laneOfSense(p, sn), sense: sn, from, to: x.jdUt })
    sn = x.sense
    from = x.jdUt
  }
  out.push({ lane: laneOfSense(p, sn), sense: sn, from, to: U1 })
  return out
}

/**
 * A graha whose SU1 cycle was refused over the birth day (§9 delta 50; C2: the whole day): the SU2 capsule per lane span
 * of SU2's sense, its printed range from e at the window's ends (`ends`), C and R as the unknown-time keys give them
 * (the caller's), no arc. Null where the series does not cover the window.
 */
export function refusedDay(p: Dialled, elong: { patches: Samples[]; maxErrorDeg: number }, sense: ElongSense, U0: number, U1: number, ends: DayEnds, C: DayFlag, R: DayFlag): GrahaDraw | null {
  const spans = senseSpans(p, sense, U0, U1)
  const range = dayRange(elong, U0, U1, ends)
  const drawn = angleRange(elong.patches, elong.maxErrorDeg, U0, U1)
  if (!range || !drawn) return null
  const pieces: { lane: Lane; lo: number; hi: number }[] = []
  for (const s of spans) {
    const r = angleRange(elong.patches, elong.maxErrorDeg, s.from, s.to)
    if (!r) return null
    pieces.push({ lane: s.lane, lo: r.lo, hi: r.hi })
  }
  const approach = dayApproach(spans, [], elong)
  if (!approach) return null
  return {
    p,
    at: { kind: 'day', pieces, range, drawn },
    sense: spans[spans.length - 1]!.sense,
    C,
    R,
    lanes: spans,
    approach,
    arcs: [],
    ends: null,
    cycles: [],
    refused: true,
  }
}

/** The SU2 samples of one body (null when the reply has none or its declared error is over the kit's limit). */
export function elongPatches(
  series: {
    elongation:
      | {
          body: PlanetId
          patches: {
            t0: number
            stepDays: number
            n: number
            e: number[]
            eRate: number[]
          }[]
          maxErrorDeg: number
        }[]
      | null
  },
  p: PlanetId,
): { patches: Samples[]; maxErrorDeg: number } | null {
  const s = series.elongation?.find((x) => x.body === p)
  if (!s || !maxErrorOk(s.maxErrorDeg)) return null
  return { patches: s.patches.map(elongSamples), maxErrorDeg: s.maxErrorDeg }
}

/**
 * A graha over the birth day [U0, U1] (INSTRUMENTS T1-10 States): A the cycle at U0, B the one at U1 where A ends inside
 * the window; the SU2 samples; e at the window's ends (`ends`, the printed range's). Null where a day range cannot be
 * read (the series does not cover the window).
 */
export function grahaDay(
  p: Dialled,
  A: SynodicCycle,
  B: SynodicCycle | null,
  elong: { patches: Samples[]; maxErrorDeg: number },
  U0: number,
  U1: number,
  ends: DayEnds,
  kalamsha: { varies: boolean; on: boolean } | null,
): GrahaDraw | null {
  const cycles = B ? [A, B] : [A]
  const spans = laneSpans(cycles, U0, U1)
  const range = dayRange(elong, U0, U1, ends)
  const drawn = angleRange(elong.patches, elong.maxErrorDeg, U0, U1)
  if (!range || !drawn || spans.length === 0) return null
  const pieces: { lane: Lane; lo: number; hi: number }[] = []
  for (const s of spans) {
    const r = angleRange(elong.patches, elong.maxErrorDeg, s.from, s.to)
    if (!r) return null
    pieces.push({ lane: isInner(p) ? s.lane : null, lo: r.lo, hi: r.hi })
  }
  const events = windowEvents(cycles, U0, U1)
  const approach = dayApproach(spans, events, elong)
  if (!approach) return null
  return {
    p,
    at: { kind: 'day', pieces, range, drawn },
    sense: spans[spans.length - 1]!.sense,
    C: dayFlag('C', A, events, U0, kalamsha),
    R: dayFlag('R', A, events, U0, null),
    lanes: spans.map((s) => ({ ...s, lane: isInner(p) ? s.lane : null })),
    approach,
    arcs: dayArcs(A, B),
    ends: isInner(p) ? laneEnds(cycles) : null,
    cycles,
    refused: false,
  }
}

/** The SU1 events where e crosses 0° or 180°: the approach turns there. */
const TURNS: ReadonlySet<SynodicEvent['kind']> = new Set(['conj', 'conjSup', 'conjInf', 'opposition'])

/**
 * The approach over the birth day: each lane span cut at the conjunction and opposition events inside it, each stretch
 * read at its middle (e from the SU2 interpolant, the sense from the span), runs of one approach joined.
 */
function dayApproach(spans: readonly LaneSpan[], events: readonly SynodicEvent[], elong: { patches: Samples[]; maxErrorDeg: number }): ApproachSpan[] | null {
  const ser = angleSeries(elong.patches, elong.maxErrorDeg)
  if (!ser.ok) return null
  const turns = events.filter((ev) => TURNS.has(ev.kind)).map((ev) => ev.jdUt)
  const out: ApproachSpan[] = []
  for (const s of spans) {
    const cuts = [s.from, ...turns.filter((t) => t > s.from && t < s.to), s.to]
    for (let i = 0; i + 1 < cuts.length; i++) {
      const e = ser.series.at((cuts[i]! + cuts[i + 1]!) / 2)
      if (e === null) return null
      const a = approachOf(e, s.sense)
      const last = out[out.length - 1]
      if (last && last.a === a) last.to = cuts[i + 1]!
      else out.push({ a, from: cuts[i]!, to: cuts[i + 1]! })
    }
  }
  return out
}

/** The change times of a flag in time order (the T-STATE reading). */
export const changeTimes = (f: DayFlag): number[] => (f.kind === 'changes' ? f.changes.map((c) => c.t) : [])

// ---------------------------------------------------------------------------------------------- words

/** The stretches of the day a part-day flag holds, each end an instant or the window's edge (null). */
function onStretches(f: Extract<DayFlag, { kind: 'changes' }>): { from: number | null; to: number | null }[] {
  const out: { from: number | null; to: number | null }[] = []
  let on = f.on0
  let from: number | null = null
  for (const c of f.changes) {
    if (c.on && !on) from = c.t
    else if (!c.on && on) out.push({ from, to: c.t })
    on = c.on
  }
  if (on) out.push({ from, to: null })
  return out
}

/**
 * The words for one part-day flag: `C until 18:24`, `R from 12:17`, `C from 03:10 until 09:40`, a refused cycle's `R
 * changes at 14:52`; '' when it holds all day or never, or is open with no time.
 */
export function flagWords(letter: string, f: DayFlag, time: (jd: number) => string): string {
  if (f.kind === 'varies') return f.at?.length ? `${letter} changes at ${f.at.map(time).join(', ')}` : ''
  if (f.kind !== 'changes') return ''
  const parts = onStretches(f).map(({ from, to }) => (from === null ? `until ${time(to!)}` : to === null ? `from ${time(from)}` : `from ${time(from)} until ${time(to)}`))
  return parts.length ? `${letter} ${parts.join(', ')}` : ''
}

/** Spans in a row with the same value of `key`, joined (the change points of a lane or of a sense). */
function runs<K extends 'lane' | 'sense'>(spans: readonly LaneSpan[], key: K): { v: LaneSpan[K]; from: number; to: number }[] {
  const out: { v: LaneSpan[K]; from: number; to: number }[] = []
  for (const s of spans) {
    const last = out[out.length - 1]
    if (last && last.v === s[key]) last.to = s.to
    else out.push({ v: s[key], from: s.from, to: s.to })
  }
  return out
}

/** The lane words over the day: `far side until 20:05, near side from then` (IR-SU vector SU1-UT-3), or one lane. */
export function laneWords(spans: readonly LaneSpan[], time: (jd: number) => string): string {
  const r = runs(spans, 'lane').filter((x) => x.v !== null)
  if (r.length === 0) return ''
  if (r.length === 1) return `${r[0]!.v} side`
  return r.map((x, i) => (i === r.length - 1 ? `${x.v} side from then` : `${x.v} side until ${time(x.to)}`)).join(', ')
}

const APPROACH_WORDS: Readonly<Record<Approach, string>> = {
  toward: 'toward the Sun',
  away: 'away from the Sun',
}

/**
 * The chevron's words in the Sun's frame (IN-suryantara §9 delta 11): `drawing toward the Sun`, or the change over the
 * day `drawing toward the Sun until 20:05, away from the Sun from then`.
 */
export function approachWords(spans: readonly ApproachSpan[], time: (jd: number) => string): string {
  if (spans.length <= 1) return `drawing ${APPROACH_WORDS[spans[0]?.a ?? 'away']}`
  return `drawing ${spans.map((x, i) => (i === spans.length - 1 ? `${APPROACH_WORDS[x.a]} from then` : `${APPROACH_WORDS[x.a]} until ${time(x.to)}`)).join(', ')}`
}

/** The day-flag words for the spoken list: `combust`, `not combust`, `combust until 18:24`, `combust: undetermined`, `retrograde: changes at 14:52`. */
export function flagSpoken(word: string, f: DayFlag, time: (jd: number) => string): string {
  if (f.kind === 'all') return f.on ? word : `not ${word}`
  if (f.kind === 'varies') return f.at?.length ? `${word}: changes at ${f.at.map(time).join(', ')}` : `${word}: undetermined`
  return flagWords(word, f, time)
}

// ---------------------------------------------------------------------------------------------- checks

/** The two checks on the chart the dial reads, by their rule-line labels (computing in Transit until its chart lands, §9 delta 95). */
export const FLAGS_LABEL = 'C/R = engine'
export const SUN_LABEL = 'Sun at top'

/**
 * `C/R = engine` (T-FAIL: a combust flag that contradicts distance < orb; a retrograde flag against the sign of the
 * speed): every dialled graha's flags against the engine's own test, which is strict (`combust: d < orb`).
 */
export function checkFlags(chart: Pick<ChartResult, 'bodies' | 'dignity'>): CheckResult {
  for (const p of DIALLED) {
    const c = chart.dignity.combustion[p]
    if (c.orbDeg !== null && c.combust !== c.distanceDeg < c.orbDeg) return fail('C/R', FLAGS_LABEL, `${p}: combust is ${String(c.combust)} at ${c.distanceDeg}° from the Sun with orb ${c.orbDeg}°`)
    const b = chart.bodies[p]
    if (b.retrograde !== b.speedLon < 0) return fail('C/R', FLAGS_LABEL, `${p}: retrograde is ${String(b.retrograde)} at speed ${b.speedLon}°/day`)
  }
  return pass('C/R', FLAGS_LABEL)
}

/**
 * `Sun at top` (T-FAIL: the Sun not at the top): under the longitude measure each dialled graha's distance from the
 * Sun is |e| of the frame (the dial puts the Sun at e = 0 and every dot at its e).
 */
export function checkSun(chart: Pick<ChartResult, 'bodies' | 'dignity'>): CheckResult {
  for (const p of DIALLED) {
    const c = chart.dignity.combustion[p]
    if (c.measure !== 'longitude') continue
    const d = Math.abs(elongationOf(chart, p))
    if (Math.abs(d - c.distanceDeg) > 1e-6) return fail('Sun', SUN_LABEL, `${p}: ${d}° from the Sun on the dial, the engine's distance ${c.distanceDeg}°`)
  }
  return pass('Sun', SUN_LABEL)
}

/**
 * `asta and vakra spans = engine`: each cycle's arcs lie in the cycle and end at its events (an asta arc's ends at an
 * asta and an udaya, a vakra arc's at the two stations, each end's e the event's), so a drawn arc is the engine's span.
 */
export function checkSpans(cycles: readonly SynodicCycle[]): CheckResult {
  for (const c of cycles) {
    for (const a of c.arcs) {
      if (!(a.t0 < a.t1) || a.t0 < c.start - SEC || a.t1 > c.end + SEC)
        return fail('Spans', 'asta and vakra spans = engine', `${c.body}: a ${a.kind} arc ${a.t0}–${a.t1} lies outside its cycle ${c.start}–${c.end}`)
      const kinds = a.kind === 'asta' ? (['asta', 'udaya'] as const) : (['stationRetro', 'stationDirect'] as const)
      const ends: [number, number, boolean, SynodicEvent['kind']][] = [
        [a.t0, a.e0, a.clipStart, kinds[0]],
        [a.t1, a.e1, a.clipEnd, kinds[1]],
      ]
      for (const [t, e, clip, kind] of ends) {
        if (clip) continue
        const ev = c.events.find((x) => x.kind === kind && Math.abs(x.jdUt - t) <= SEC / 1000)
        if (!ev || Math.abs(wrap180(ev.e - e)) > SAME_E) return fail('Spans', 'asta and vakra spans = engine', `${c.body}: a ${a.kind} arc's end at ${t} (e ${e}°) is no ${kind} event of its cycle`)
      }
    }
  }
  return pass('Spans', 'asta and vakra spans = engine')
}
