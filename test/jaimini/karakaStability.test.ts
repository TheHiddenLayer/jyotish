/**
 * IR-JA JA1 and JA2 (docs/spec/redesign/IR-JA.md §2, §3, §9.1, §9.2, §10 item 1): kāraka order stability and the
 * advancement range.
 * - The external vectors JA1-D-01, JA1-P-01, JA1-D-03 (from their ChartInput), JA1-D-02, JA1-D-04, JA1-D-05,
 *   JA1-D-06 (on the seam with t₀) and JA2-P-01, JA2-D-01 … JA2-D-06 (test/fixtures/external/IR-JA.json), field by
 *   field; the published ingress of JA1-P-01 within ±60 s of 20:05:00 IST, the page's 14 rows against SWE's
 *   ingresses under truncation and rounding, and the page's model (SWE + Δψ, truncated) on those rows and AM-SAT's
 *   four Saturn rows to the ms; JA1-D-06's key steps; the station brackets of JA2-D-03 and JA2-D-04 and the k = 0 ends
 *   of JA2-D-05 bit for bit; JA2-D-06's unbracketed true-node reversal.
 * - IR-JA §1 Speeds: Rāhu's longitude under topocentric positions is the geocentric call's, and only the geocentric
 *   call's speed is its rate; §2.4's topocentric Moon rate bound at its 2016 instants.
 * - The search (§2.3) on constructed skies: a participant's wraps do not depend on what stands beside it, and the
 *   arcsecond band finds a tie that the slower key ends.
 * - PORT §5.3 JA1's dual computation: at every event the BT6 trial charts at `atMs − 1` and `atMs` give the event's
 *   slots, orders, kind, grahas and ties.
 * - Completeness on the reference chart, the bench chart, JA1-D-04, D-05, D-06, a Mercury station, Tromsø and 50
 *   seeded charts: the kāraka map, recomputed directly at 1-s samples, at each station and equal-rate bracket ± 1 ms
 *   and at each key step inside a pair's 2″ band ± 1 ms, is constant between consecutive events, for
 *   W ∈ {600, 3600, 7200} s.
 * - PORT §5.3 JA2's ends by trial charts at ±U; each interval set by direct recomputation at 1-s steps, every cut ± 1 ms,
 *   k = 0 and §1's station brackets, merged by §3.2's rule; on charts near true-node stations under topocentric
 *   positions too.
 * - Refusals, cancellation and the polar chart.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { AdvancementRange, CalcSettings, ChartInput, ChartResult, GeoPosition, KarakaOrderStability, KarakaSwapEvent, PlanetId } from '@shared/types'
import { computeChart, computeChartForInstant, type InstantCase } from '@engine/index'
import { findStations, meanAyanamsaUt, siderealPosition, sweDeltaTSeconds, sweUtcToJd, trueAyanamsaUt, withUserDeltaT } from '@engine/ephemeris'
import { karakaAdvancement, karakaNames, karakaParticipants, karakaTieWarnings, karakasFromAdvancement } from '@engine/jaimini'
import {
  advancementRange,
  advancementRangeAt,
  karakaOrderStability,
  KarakaTrack,
  karakaSearch,
  orderStabilityAt,
  type Sky,
  type SkyPoint,
} from '@engine/karakaStability'
import { norm } from '@engine/math'
import { mergeCalcSettings } from '@engine/settings'
import { TimeError } from '@engine/time'
import { TransitError } from '@engine/transits'
import {
  bracketsOf,
  CANON,
  directOn,
  geocentricOf,
  geoOfPlace,
  initEphe,
  inputOf,
  irjaIds,
  irjaVector,
  jdAt,
  placeOf,
  prng,
  rank,
  rateOf,
  samplesOf,
  settingsOf,
  type Direct,
  type Rec,
} from './irja'

beforeAll(initEphe)

const tested = new Set<string>()
const DEFAULTS = settingsOf({})
const ARCSECOND = settingsOf({ 'jaimini.karaka.tiePrecision': 'arcsecond' })
const W_MAX = 7_200_000

interface ExpEvent {
  atMs: number
  kind?: 'cross' | 'wrap'
  grahas?: PlanetId[]
  moves?: [PlanetId, number, number][]
  tiesStarted?: PlanetId[][]
  tiesEnded?: PlanetId[][]
  before?: PlanetId[]
  after?: PlanetId[]
  advancements?: Partial<Record<PlanetId, [number, number]>>
  lonBefore?: Partial<Record<PlanetId, number>>
  keysAfter?: Partial<Record<PlanetId, number>>
  saturnAt?: number
  published?: boolean
}
interface ExpRun {
  settings: Record<string, unknown>
  windowSec: number
  events: ExpEvent[]
}
/** A vector computed on the seam with t₀ (IR-JA §9.0): the instant, the ΔT set and the fixture's place. */
interface Seam {
  t0: number
  deltaTDays: number
  place: string
}
/** A station bracket of a vector: the two samples it lies between, k_s and the advancements at k_s and k_s + 1. */
interface Station {
  planet: PlanetId
  samplesMs: [number, number]
  ks: number
  advAtKs: number
  advAtKsPlus1: number
}

const num = (x: number | undefined): number => {
  if (x === undefined) throw new Error('a value is missing')
  return x
}

/** IR-JA §2.2 field by field against the fixture; values the fixture gives as full doubles bit for bit. */
function expectRun(r: KarakaOrderStability, run: ExpRun, t0: number, direct: (k: number) => Direct, label: string): void {
  expect(r.windowSec, label).toBe(run.windowSec)
  expect(r.epsMs, label).toBe(1)
  expect(r.events.map((e) => e.atMs), label).toEqual(run.events.map((x) => x.atMs))
  run.events.forEach((x, i) => {
    const e = r.events[i] as KarakaSwapEvent
    const at = `${label} at ${x.atMs}`
    expect(e.jdUt, at).toBe(jdAt(t0, x.atMs))
    if (x.kind !== undefined) expect(e.kind, at).toBe(x.kind)
    if (x.grahas !== undefined) expect(e.grahas, at).toEqual(x.grahas)
    if (x.moves !== undefined) expect(e.moves.map((m) => [m.graha, m.fromRank, m.toRank]), at).toEqual(x.moves)
    if (x.tiesStarted !== undefined) expect(e.tiesStarted, at).toEqual(x.tiesStarted)
    if (x.tiesEnded !== undefined) expect(e.tiesEnded, at).toEqual(x.tiesEnded)
    if (x.before !== undefined) expect(e.before, at).toEqual(x.before)
    if (x.after !== undefined) expect(e.after, at).toEqual(x.after)
    for (const [P, [a0, a1]] of Object.entries(x.advancements ?? {}) as [PlanetId, [number, number]][]) {
      expect(direct(x.atMs - 1).advs[P], `${at} ${P} at k − 1`).toBe(a0)
      expect(direct(x.atMs).advs[P], `${at} ${P} at k`).toBe(a1)
    }
    for (const [P, lon] of Object.entries(x.lonBefore ?? {}) as [PlanetId, number][]) expect(direct(x.atMs - 1).lons[P], at).toBe(lon)
    for (const [P, key] of Object.entries(x.keysAfter ?? {}) as [PlanetId, number][]) expect(Math.floor(num(direct(x.atMs).advs[P]) * 3600), at).toBe(key)
    if (x.saturnAt !== undefined) {
      const sa = num(direct(x.atMs).advs.Sa)
      expect(Math.abs(sa - x.saturnAt), at).toBeLessThanOrEqual(1e-9)
      expect(num(direct(x.atMs - 1).advs.Mo), at).toBeLessThan(num(direct(x.atMs - 1).advs.Sa))
      expect(num(direct(x.atMs).advs.Mo), at).toBeGreaterThan(sa)
    }
  })
}

/** The record's slots, orders, keys and tie groups of a chart's `karakas` (the chart's own ranking). */
function chartView(c: ChartResult): { slots: Partial<Record<PlanetId, number>>; keys: Partial<Record<PlanetId, number>>; order: PlanetId[]; groups: PlanetId[][] } {
  const { scheme, tiePrecision } = c.settings.jaimini.karaka
  const names = karakaNames(scheme)
  const slots: Partial<Record<PlanetId, number>> = {}
  const keys: Partial<Record<PlanetId, number>> = {}
  const order: PlanetId[] = []
  for (const a of c.karakas.assignments) {
    if (a.planet === null || a.advancement === null) continue
    slots[a.planet] = names.indexOf(a.karaka)
    keys[a.planet] = tiePrecision === 'arcsecond' ? Math.floor(a.advancement * 3600) : a.advancement
    order.push(a.planet)
  }
  const groups = names
    .map((n) => c.karakas.assignments.filter((a) => a.karaka === n).flatMap((a) => (a.planet === null ? [] : [a.planet])))
    .filter((g) => g.length > 1)
  return { slots, keys, order, groups }
}

const sameGroup = (a: readonly PlanetId[], b: readonly PlanetId[]): boolean => a.length === b.length && a.every((x, i) => x === b[i])

/**
 * PORT §5.3 JA1: each event rebuilt from the BT6 trial charts at `atMs − 1` and `atMs` (IC §10), whose `jdUt` is
 * `jd(k)` exactly; and the chart's own assignments are the map at k = 0.
 */
function expectTrialCharts(r: KarakaOrderStability, t0: number, trial: (offsetMs: number) => ChartResult, label: string): void {
  const recorded = trial(0)
  expect(recorded.time.jdUt, label).toBe(t0)
  const order0 = chartView(recorded).order
  const lastBefore = r.events.filter((e) => e.atMs <= 0).at(-1)
  const firstAfter = r.events.find((e) => e.atMs > 0)
  if (lastBefore !== undefined) expect(lastBefore.after, `${label}: M(jd(0))`).toEqual(order0)
  if (firstAfter !== undefined) expect(firstAfter.before, `${label}: M(jd(0))`).toEqual(order0)
  const parts = karakaParticipants(recorded.settings.jaimini.karaka.scheme)
  for (const e of r.events) {
    const at = `${label} at ${e.atMs}`
    const c0 = trial(e.atMs - 1)
    const c1 = trial(e.atMs)
    expect(c0.time.jdUt, at).toBe(jdAt(t0, e.atMs - 1))
    expect(c1.time.jdUt, at).toBe(jdAt(t0, e.atMs))
    const v0 = chartView(c0)
    const v1 = chartView(c1)
    expect(JSON.stringify(v0.slots), at).not.toBe(JSON.stringify(v1.slots))
    expect(e.before, at).toEqual(v0.order)
    expect(e.after, at).toEqual(v1.order)
    expect(e.moves, at).toEqual(
      v1.order.filter((P) => v0.slots[P] !== v1.slots[P]).map((P) => ({ graha: P, fromRank: num(v0.slots[P]), toRank: num(v1.slots[P]) })),
    )
    const wrapped = parts.filter((P) => c0.bodies[P].sign !== c1.bodies[P].sign)
    expect(e.kind, at).toBe(wrapped.length > 0 ? 'wrap' : 'cross')
    const named = new Set<PlanetId>(wrapped)
    for (const P of parts) {
      for (const Q of parts) {
        if (P >= Q || wrapped.includes(P) || wrapped.includes(Q)) continue
        const rel = (v: typeof v0): number => Math.sign(num(v.keys[P]) - num(v.keys[Q]))
        if (rel(v0) !== rel(v1)) named.add(P).add(Q)
      }
    }
    expect(e.grahas, at).toEqual(parts.filter((P) => named.has(P)))
    expect(e.tiesStarted, at).toEqual(v1.groups.filter((g) => !v0.groups.some((h) => sameGroup(g, h))))
    expect(e.tiesEnded, at).toEqual(v0.groups.filter((g) => !v1.groups.some((h) => sameGroup(g, h))))
  }
}

/**
 * IR-JA §10 item 1, completeness: under both tie precisions the map recomputed directly is constant between
 * consecutive events at 1-s samples over ±7200 s, at each station and equal-rate bracket of §1 ± 1 ms, and at each key
 * step of each pair inside its 2″ band ± 1 ms (found between the 1-s samples, so that a tie shorter than 1 s is seen:
 * JA1-D-04, D-05); each event's two sides differ; the 600-s and 3600-s windows are the 7200-s list cut to (−W, W].
 * Returns the failures.
 */
function completenessFailures(t0: number, geo: GeoPosition, settings: CalcSettings): string[] {
  const failures: string[] = []
  const direct = directOn(t0, geo, settings)
  const scheme = settings.jaimini.karaka.scheme
  const parts = karakaParticipants(scheme)
  const samples: number[] = []
  for (let k = -W_MAX; k <= W_MAX; k += 1000) samples.push(k)
  const probes = new Set(samples)
  const addAround = (x: number): void => {
    for (let d = -1; d <= 2; d++) {
      const k = Math.floor(x) + d
      if (k >= -W_MAX && k <= W_MAX) probes.add(k)
    }
  }
  const coarse = samplesOf(-W_MAX, W_MAX)
  for (const P of parts) for (const c of bracketsOf(coarse, (k) => num(direct(k).speeds[P]) > 0)) addAround(c)
  for (const P of parts) {
    for (const Q of parts) if (P < Q) for (const c of bracketsOf(coarse, (k) => rateOf(direct(k), P) - rateOf(direct(k), Q) > 0)) addAround(c)
  }
  const keyAt = (k: number, P: PlanetId): number => Math.floor(num(direct(k).advs[P]) * 3600)
  const keySteps = (a: number, b: number, P: PlanetId): void => {
    if (keyAt(a, P) === keyAt(b, P)) return
    if (b - a === 1) {
      addAround(b)
      return
    }
    const m = Math.floor((a + b) / 2)
    keySteps(a, m, P)
    keySteps(m, b, P)
  }
  const inBand = (k: number, P: PlanetId, Q: PlanetId): boolean => Math.abs(num(direct(k).advs[P]) - num(direct(k).advs[Q])) <= 2 / 3600
  for (let i = 1; i < samples.length; i++) {
    const a = num(samples[i - 1])
    const b = num(samples[i])
    const banded = new Set<PlanetId>()
    for (const P of parts) for (const Q of parts) if (P < Q && (inBand(a, P, Q) || inBand(b, P, Q))) banded.add(P).add(Q)
    for (const P of banded) keySteps(a, b, P)
  }
  const sorted = [...probes].sort((a, b) => a - b)
  for (const tiePrecision of ['full', 'arcsecond'] as const) {
    const s = mergeCalcSettings({ jaimini: { karaka: { tiePrecision } } }, settings)
    const r = orderStabilityAt(t0, geo, s, W_MAX)
    for (const w of [600_000, 3_600_000]) {
      const cut = r.events.filter((e) => e.atMs > -w && e.atMs <= w)
      if (JSON.stringify(orderStabilityAt(t0, geo, s, w).events) !== JSON.stringify(cut)) failures.push(`${tiePrecision} W ${w}: not the 7200-s list cut`)
    }
    // §1: the map differs iff some pair's key relation differs, so the relations stand for it
    const keyOf = (a: number | undefined): number => (tiePrecision === 'arcsecond' ? Math.floor(num(a) * 3600) : num(a))
    const M = (k: number): string => {
      const keys = parts.map((P) => keyOf(direct(k).advs[P]))
      let out = ''
      for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) out += Math.sign(num(keys[i]) - num(keys[j])) + 1
      return out
    }
    for (const e of r.events) if (M(e.atMs - 1) === M(e.atMs)) failures.push(`${tiePrecision}: no change at ${e.atMs}`)
    const starts = [-W_MAX, ...r.events.map((e) => e.atMs)]
    let j = 0
    for (const k of sorted) {
      while (j + 1 < starts.length && num(starts[j + 1]) <= k) j++
      const b = num(starts[j])
      if (M(k) !== M(b)) failures.push(`${tiePrecision}: the map at ${k} differs from the map at ${b}, with no event between`)
    }
  }
  return failures
}

/** 50 seeded instants, |lat| ≤ 66°, 1900–2100. */
function seededCases(n: number, seed: number): InstantCase[] {
  const r = prng(seed)
  return Array.from({ length: n }, (_, i) => {
    const lon = -180 + 360 * r()
    return { id: `ja-${seed}-${i}`, jd_ut: 2415020.5 + 73049 * r(), lat: -66 + 132 * r(), lon, alt: Math.round(1500 * r()), tz_offset_hours: Math.round(lon / 15) }
  })
}

/** The seeded charts' settings: the true node on every other chart, topocentric positions on the first ten. */
function seededSettings(i: number): CalcSettings {
  return mergeCalcSettings({ core: { nodes: { type: i % 2 === 1 ? 'true' : 'mean' }, positions: { topocentric: i < 10 } } })
}

const instantGeo = (c: InstantCase): GeoPosition => ({ lat: c.lat, lon: c.lon, elevation: c.alt })
const instantTrial = (c: InstantCase, s: CalcSettings) => (offsetMs: number): ChartResult =>
  computeChartForInstant(c, s, sweDeltaTSeconds, { sensitivity: false, trialOffsetMs: offsetMs })

/** A chart 40 min after a Mercury station (2000), so that the station lies inside every JA1 and JA2 window here. */
function stationCase(): InstantCase {
  const st = findStations('Me', 2451545, 2451545 + 200, DEFAULTS)[0]
  if (st === undefined) throw new Error('no Mercury station in 2000')
  return { id: 'me-station', jd_ut: st + 40 / 1440, lat: 28.61, lon: 77.21, alt: 216, tz_offset_hours: 5.5 }
}

describe('JA1: the external vectors (IR-JA §9.1)', () => {
  it.each(['JA1-D-01', 'JA1-P-01', 'JA1-D-03'])('%s field by field', (id) => {
    const v = irjaVector(id, tested)
    const input = inputOf(v)
    const x = v.expected
    const chart = computeChart(input, DEFAULTS, { sensitivity: false })
    const t0 = chart.time.jdUt
    expect(t0).toBe(x['jdUt'])
    const direct = directOn(t0, geoOfPlace(input.place), DEFAULTS)
    for (const run of x['runs'] as ExpRun[]) {
      const s = settingsOf(run.settings)
      const r = karakaOrderStability({ input, settings: s, windowSec: run.windowSec })
      expect(r.scheme).toBe('eight')
      expectRun(r, run, t0, direct, `${id} ${JSON.stringify(run.settings)} W ${run.windowSec}`)
      expectTrialCharts(r, t0, (offsetMs) => computeChart(input, s, { sensitivity: false, trialOffsetMs: offsetMs }), `${id} trial`)
    }
    const order = x['orderAtT0'] as [string, PlanetId, number][] | PlanetId[] | undefined
    if (order !== undefined && typeof order[0] !== 'string') {
      const tol = x['orderTolerance'] as number
      const rows = order as [string, PlanetId, number][]
      expect(chart.karakas.assignments.map((a) => [a.karaka, a.planet])).toEqual(rows.map(([k, P]) => [k, P]))
      rows.forEach(([, , adv], i) => expect(Math.abs(num(chart.karakas.assignments[i]?.advancement ?? undefined) - adv)).toBeLessThanOrEqual(tol))
    } else if (order !== undefined) {
      expect(chart.karakas.assignments.map((a) => a.planet)).toEqual(order)
    }
    for (const [P, adv] of Object.entries((x['advancementsAtT0'] ?? {}) as Record<PlanetId, number>) as [PlanetId, number][]) {
      expect(Math.abs(num(chart.karakas.assignments.find((a) => a.planet === P)?.advancement ?? undefined) - adv), `${id} ${P}`).toBeLessThanOrEqual(1e-9)
    }
  })

  it('JA1-P-01: the Moon enters Pisces within ±60 s of the published 20:05 IST', () => {
    const v = irjaVector('JA1-P-01', tested)
    const input = inputOf(v)
    const chart = computeChart(input, DEFAULTS, { sensitivity: false })
    const wrap = karakaOrderStability({ input, settings: DEFAULTS, windowSec: 600 }).events.find((e) => e.kind === 'wrap')
    if (wrap === undefined || chart.time.utcIso === null) throw new Error('JA1-P-01: no wrap or no UTC')
    expect(wrap.grahas).toEqual(['Mo'])
    // the wall time of the wrap: the recorded UTC plus the elapsed ms, at IST (no clock change, no leap second)
    const wall = Date.parse(chart.time.utcIso) + 330 * 60_000 + wrap.atMs
    expect(Math.abs(wall - Date.UTC(1980, 2, 16, 20, 5, 0))).toBeLessThanOrEqual(60_000)
  })

  it('JA1-D-02: the golden instant JD 2416075.28631 on the seam with t₀, a near-tie of 66″ (§11 Q16)', () => {
    const v = irjaVector('JA1-D-02', tested)
    const seam = v['seam'] as { t0: number; deltaTDays: number; place: string }
    const x = v.expected
    const geo = geoOfPlace(placeOf(seam.place))
    withUserDeltaT(seam.deltaTDays, () => {
      const direct = directOn(seam.t0, geo, DEFAULTS)
      const d = direct(0)
      for (const tiePrecision of ['full', 'arcsecond'] as const) {
        const k = karakasFromAdvancement(d.advs, 'eight', tiePrecision)
        expect(karakaTieWarnings(k, tiePrecision), `no KARAKA_TIE under ${tiePrecision}`).toEqual([])
      }
      const rows = x['orderAtT0'] as [string, PlanetId, number][]
      expect(rank(d, 'eight', 'full').assignments).toEqual(rows.map(([k, P]) => [k, P]))
      for (const [, P, adv] of rows) expect(Math.abs(num(d.advs[P]) - adv), P).toBeLessThanOrEqual(x['orderTolerance'] as number)
      for (const [P, s] of Object.entries(x['signsAtT0'] as Record<PlanetId, number>) as [PlanetId, number][]) expect(d.signs[P]).toBe(s)
      for (const [P, key] of Object.entries(x['arcsecondKeysAtT0'] as Record<PlanetId, number>) as [PlanetId, number][]) {
        expect(Math.floor(num(d.advs[P]) * 3600)).toBe(key)
      }
      for (const run of x['runs'] as ExpRun[]) {
        const r = orderStabilityAt(seam.t0, geo, settingsOf(run.settings), 1000 * run.windowSec)
        expectRun(r, run, seam.t0, direct, `JA1-D-02 ${JSON.stringify(run.settings)}`)
      }
    })
  })

  it.each(['JA1-D-04', 'JA1-D-05', 'JA1-D-06'])('%s: four events within seconds as the Moon passes Venus, a tie the slower key ends (on the seam with t₀)', (id) => {
    const v = irjaVector(id, tested)
    const seam = v['seam'] as Seam
    const geo = geoOfPlace(placeOf(seam.place))
    withUserDeltaT(seam.deltaTDays, () => {
      for (const run of v.expected['runs'] as (ExpRun & { rangeMs: [number, number] })[]) {
        const s = settingsOf(run.settings)
        const [k0, k1] = run.rangeMs
        const direct = directOn(seam.t0, geo, s)
        const r = orderStabilityAt(seam.t0, geo, s, 1000 * run.windowSec)
        expectRun({ ...r, events: r.events.filter((e) => e.atMs >= k0 && e.atMs <= k1) }, run, seam.t0, direct, id)
        // §9.1: the map recomputed at every ms of the range changes exactly at the events
        const { scheme, tiePrecision } = s.jaimini.karaka
        const M = (k: number): string => JSON.stringify(rank(direct(k), scheme, tiePrecision).slots)
        const changes: number[] = []
        for (let k = k0 + 1; k <= k1; k++) if (M(k - 1) !== M(k)) changes.push(k)
        expect(changes, id).toEqual(run.events.map((e) => e.atMs))
        expect(completenessFailures(seam.t0, geo, s), id).toEqual([])
      }
    })
  })

  it('JA1-D-05: the pinned ΔT is pyswisseph\'s model value; the app\'s own is 17 ms larger and gives other ms (§9.0, §9.1)', () => {
    const v = irjaVector('JA1-D-05', tested)
    const seam = v['seam'] as Seam
    const app = v['appDeltaT'] as { deltaTDays: number; eventsMs: number[] }
    const run = (v.expected['runs'] as (ExpRun & { rangeMs: [number, number] })[])[0]
    if (run === undefined) throw new Error('JA1-D-05: no run')
    expect(sweDeltaTSeconds(seam.t0) / 86_400).toBe(app.deltaTDays)
    expect(Math.round((app.deltaTDays - seam.deltaTDays) * 86_400_000)).toBe(17)
    // without withUserDeltaT the engine reads the app's own ΔT
    const s = settingsOf(run.settings)
    const geo = geoOfPlace(placeOf(seam.place))
    const [k0, k1] = run.rangeMs
    const got = orderStabilityAt(seam.t0, geo, s, 1000 * run.windowSec).events.map((e) => e.atMs).filter((k) => k >= k0 && k <= k1)
    expect(got).toEqual(app.eventsMs)
    expect(got).not.toEqual(run.events.map((e) => e.atMs))
  })

  it('JA1-D-06: R0033\'s 76-ms tie; the order at the range start, the key steps, and a 0.5-s or 1-s scan finds only the last two changes', () => {
    const v = irjaVector('JA1-D-06', tested)
    const seam = v['seam'] as Seam
    const run = (v.expected['runs'] as (ExpRun & { rangeMs: [number, number] })[])[0]
    if (run === undefined) throw new Error('JA1-D-06: no run')
    const s = settingsOf(run.settings)
    const geo = geoOfPlace(placeOf(seam.place))
    const [k0, k1] = run.rangeMs
    expect(sweDeltaTSeconds(seam.t0) / 86_400, 'the case\'s pinned ΔT is the app\'s own').toBe(seam.deltaTDays)
    withUserDeltaT(seam.deltaTDays, () => {
      const direct = directOn(seam.t0, geo, s)
      const M = (k: number): string => JSON.stringify(rank(direct(k), 'eight', 'arcsecond').slots)
      expect(rank(direct(k0), 'eight', 'arcsecond').order).toEqual(v.expected['orderAtRangeStart'])
      // §9.1: Venus's key steps about every 21.1 s, the Moon's about every 1.6 s (each bisected to the first ms of the new key)
      const steps = v.expected['keySteps'] as Record<'Ve' | 'Mo', { rangeMs: [number, number]; steps: [number, number][] }>
      for (const [P, dt] of [['Ve', 1000], ['Mo', 200]] as const) {
        const key = (k: number): number => Math.floor(num(direct(k).advs[P]) * 3600)
        const [a0, a1] = steps[P].rangeMs
        const found: [number, number][] = []
        for (let a = a0; a < a1; a += dt) {
          if (key(a) === key(a + dt)) continue
          const at = bracketsOf([a, a + dt], (k) => key(k) === key(a + dt))
          found.push([num(at[0]) + 1, key(a + dt)])
        }
        expect(found, P).toEqual(steps[P].steps)
      }
      for (const step of [500, 1000]) {
        const samples: number[] = []
        for (let k = k0; k <= k1; k += step) samples.push(k)
        // the scan of §9.0: consecutive samples whose maps differ, bisected to the ms
        const found: number[] = []
        for (let i = 1; i < samples.length; i++) {
          let lo = num(samples[i - 1])
          let hi = num(samples[i])
          if (M(lo) === M(hi)) continue
          const left = M(lo)
          while (hi - lo > 1) {
            const m = Math.floor((lo + hi) / 2)
            if (M(m) === left) lo = m
            else hi = m
          }
          found.push(hi)
        }
        expect(found, `a ${step}-ms scan`).toEqual(v.expected['scanFindsOnly'])
      }
    })
  })

  it('JA1-P-01: the page\'s 14 rows are SWE\'s ingresses plus 11.434 to 21.753 s, truncated to the minute (§9.1)', () => {
    const v = irjaVector('JA1-P-01', tested)
    const page = v['pageRows'] as {
      rows: [number, string, number, number][]
      truncationDeltaSec: [number, number]
      roundingDeltaSec: [number, number]
      roundingMatches: number
    }
    const chennai = placeOf('Chennai')
    let lo = -Infinity
    let hi = Infinity
    let roundLo = -Infinity
    let roundHi = Infinity
    let rounded = 0
    for (const [sign, printed, ms, rate] of page.rows) {
      const [y, mo, d, h, mi] = printed.split(/[- :]/).map(Number) as [number, number, number, number, number]
      const input: ChartInput = { name: printed, place: chennai, timeMode: 'zone', dateTime: { year: y, month: mo, day: d, hour: h, minute: mi, second: 0 } }
      const base = computeChart(input, DEFAULTS, { sensitivity: false }).time.jdUt
      const direct = directOn(base, geoOfPlace(chennai), DEFAULTS)
      // the first ms in the new sign on the grid of the printed minute
      expect(bracketsOf([-600_000, 600_000], (k) => direct(k).signs.Mo === sign).map((c) => c + 1), printed).toEqual([ms])
      expect(direct(ms - 1).signs.Mo, printed).toBe((sign + 11) % 12)
      expect(Math.abs(num(direct(ms).speeds.Mo) - rate), printed).toBeLessThanOrEqual(5e-4)
      // truncation: printed ≤ SWE + δ < printed + 60 s; rounding: printed − 30 s ≤ SWE + δ′ < printed + 30 s
      lo = Math.max(lo, -ms / 1000)
      hi = Math.min(hi, 60 - ms / 1000)
      roundLo = Math.max(roundLo, -ms / 1000 - 30)
      roundHi = Math.min(roundHi, 30 - ms / 1000)
      if (Math.abs(ms) < 30_000) rounded++
    }
    expect(lo).toBeCloseTo(page.truncationDeltaSec[0], 9)
    expect(hi).toBeCloseTo(page.truncationDeltaSec[1], 9)
    // a constant offset fits under rounding too, but only a negative one: the Moon rows alone do not decide
    expect(roundLo).toBeCloseTo(page.roundingDeltaSec[0], 9)
    expect(roundHi).toBeCloseTo(page.roundingDeltaSec[1], 9)
    expect(roundLo).toBeLessThan(roundHi)
    expect(roundHi).toBeLessThan(0)
    expect(rounded).toBe(page.roundingMatches)
  })

  it('JA1-P-01: the page\'s model, SWE + Δψ truncated to the minute, gives AM-MOON\'s 14 and AM-SAT\'s 4 printed minutes (§9.1)', () => {
    const v = irjaVector('JA1-P-01', tested)
    const rows = (v['pageRows'] as { rows: [number, string, number, number][] }).rows
    const model = v['pageModel'] as {
      moonModelMs: number[]
      moonRoundingMatches: number
      saturn: { rows: [number, string, number, number, [number, number], number, number][]; roundingMatches: number }
    }
    const chennai = placeOf('Chennai')
    /** The grid of the printed IST minute (its chart's jdUt), and on it the page's model and SWE's sign of P. */
    const gridOf = (printed: string, P: PlanetId) => {
      const [y, mo, d, h, mi] = printed.split(/[- :]/).map(Number) as [number, number, number, number, number]
      const input: ChartInput = { name: printed, place: chennai, timeMode: 'zone', dateTime: { year: y, month: mo, day: d, hour: h, minute: mi, second: 0 } }
      const base = computeChart(input, DEFAULTS, { sensitivity: false }).time.jdUt
      const at = (k: number) => siderealPosition(jdAt(base, k), P, DEFAULTS)
      const lon = (k: number): number => at(k).lon
      // Δψ: the true less the mean ayanāṃśa (§9.1 JA1-P-01, the page's model)
      const dpsi = (k: number): number => trueAyanamsaUt(jdAt(base, k), DEFAULTS) - meanAyanamsaUt(jdAt(base, k), DEFAULTS)
      return {
        lon,
        dpsi,
        speed: (k: number): number => at(k).speedLon,
        modelSign: (k: number): number => Math.floor(norm(lon(k) + dpsi(k)) / 30),
        sweSign: (k: number): number => Math.floor(lon(k) / 30),
      }
    }
    /** The first ms in `sign` within [−span, span], which must hold exactly one change into it. */
    const firstMs = (f: (k: number) => number, sign: number, span: number, what: string): number => {
      const b = bracketsOf([-span, span], (k) => f(k) === sign)
      expect(b, what).toHaveLength(1)
      expect(f(-span), what).not.toBe(sign)
      return num(b[0]) + 1
    }
    const moonMs = rows.map(([sign, printed]) => firstMs(gridOf(printed, 'Mo').modelSign, sign, 600_000, printed))
    expect(moonMs).toEqual(model.moonModelMs)
    for (const ms of moonMs) expect(ms >= 0 && ms < 60_000, `${ms}`).toBe(true)
    expect(moonMs.filter((ms) => ms < 30_000)).toHaveLength(model.moonRoundingMatches)

    const satMs: number[] = []
    for (const [sign, printed, sweMs, modelMs, [at0, at60], minusDpsi, speed] of model.saturn.rows) {
      const g = gridOf(printed, 'Sa')
      expect(firstMs(g.sweSign, sign, 14_400_000, `${printed} SWE`), printed).toBe(sweMs)
      const ms = firstMs(g.modelSign, sign, 600_000, `${printed} model`)
      expect(ms, printed).toBe(modelMs)
      expect(ms >= 0 && ms < 60_000, printed).toBe(true)
      satMs.push(ms)
      const sp = g.speed(0)
      expect(Math.abs(sp - speed), printed).toBeLessThanOrEqual(1e-4)
      // the boundary Saturn crosses: the sign's start, or its end while retrograde
      const boundary = 30 * (sp > 0 ? sign : sign + 1)
      const off0 = (g.lon(0) - boundary) * 3600
      const off60 = (g.lon(60_000) - boundary) * 3600
      expect(Math.abs(off0 - at0), printed).toBeLessThanOrEqual(5e-4)
      expect(Math.abs(off60 - at60), printed).toBeLessThanOrEqual(5e-4)
      const m = -g.dpsi(0) * 3600
      expect(Math.abs(m - minusDpsi), printed).toBeLessThanOrEqual(5e-4)
      // the model's longitude reaches the boundary inside the printed minute: −Δψ lies between the two offsets
      expect(m > Math.min(off0, off60) && m < Math.max(off0, off60), printed).toBe(true)
    }
    expect(satMs.filter((ms) => ms < 30_000)).toHaveLength(model.saturn.roundingMatches)
  })
})

describe('The search (IR-JA §2.3) on constructed skies', () => {
  /** The test's own H of §2.3 item 2, between every two consecutive points. */
  function halvings(points: readonly number[], f: (k: number) => number): number[] {
    const out: number[] = []
    const h = (a: number, b: number): void => {
      if (f(a) === f(b)) return
      if (b - a === 1) {
        out.push(b)
        return
      }
      const m = Math.floor((a + b) / 2)
      h(a, m)
      h(m, b)
    }
    for (let i = 1; i < points.length; i++) h(num(points[i - 1]), num(points[i]))
    return out
  }

  // the Sun's sign changes three times within 4 ms: Ta to Ge at 500 000, back at 500 002, Ge again at 500 003
  const sun = (k: number): SkyPoint => ({ lon: k === 500_002 ? 59.999 : 60 + (k - 499_999.5) * 1e-7, speed: 8.64 })
  const sunSign = (k: number): number => Math.floor(sun(k).lon / 30)

  it('a participant\'s wraps are H over its own bracket points, whatever stands beside it (§2.3 item 4)', () => {
    const own = halvings([0, 600_000, 1_200_000], sunSign)
    expect(own).toEqual([500_000])
    // halving also between 500 001 and 500 002 finds the other two changes: the points decide what H finds
    expect(halvings([0, 500_001, 500_002, 600_000, 1_200_000], sunSign)).toEqual([500_000, 500_002, 500_003])

    const alone = karakaSearch(new KarakaTrack(['Su'], (_i, k) => sun(k), 'full'), 0, 1_200_000, false)
    expect(alone.wraps).toEqual([own])
    // beside the Moon with a station bracket (500 001, 500 002) in the same sample step
    const station: Sky = (i, k) => (i === 0 ? sun(k) : { lon: 100, speed: k <= 500_001 ? -1 : 1 })
    const withStation = karakaSearch(new KarakaTrack(['Su', 'Mo'], station, 'full'), 0, 1_200_000, false)
    expect(withStation.stations).toEqual([[], [500_001]])
    expect(withStation.wraps[0]).toEqual(own)
    // beside the pair (Mo, Ma), whose rates are equal in (500 001, 500 002)
    const equalRate: Sky = (i, k) => (i === 0 ? sun(k) : i === 1 ? { lon: 100, speed: 1 } : { lon: 200, speed: k <= 500_001 ? 2 : 0.5 })
    const withPair = karakaSearch(new KarakaTrack(['Su', 'Mo', 'Ma'], equalRate, 'full'), 0, 1_200_000, false)
    expect(withPair.stations).toEqual([[], [], []])
    expect(withPair.candidates).toContain(500_002)
    expect(withPair.wraps[0]).toEqual(own)
  })

  it('arcsecond: the band\'s edges and the key steps inside it find a tie that the slower key ends, and the re-tie (§2.3 item 5)', () => {
    // advancements 10° plus, in arcseconds, the Moon's 99.5005 + 1/s and Venus's 100.90005 + 0.1/s
    const sky: Sky = (i, k) => ({ lon: 10 + (i === 0 ? 99.5005 + 0.001 * k : 100.90005 + 0.0001 * k) / 3600, speed: i === 0 ? 24 : 2.4 })
    const t = new KarakaTrack(['Mo', 'Ve'], sky, 'arcsecond')
    const w = karakaSearch(t, -600_000, 600_000, false)
    // the band |h| ≤ 2″ from −667 to 3777; inside it the Moon's key steps at −500, 500, 1500, 2500, 3500, Venus's at 1000
    expect(w.candidates).toEqual([-667, -500, 500, 1000, 1500, 2500, 3500, 3778])
    const changes = w.candidates.filter((k) => JSON.stringify(t.state(k - 1).slots) !== JSON.stringify(t.state(k).slots))
    // the tie starts at 500 (the Moon's key reaches Venus's), ends at 1000 (Venus's key steps), starts again at 1500
    // and ends at 2500 (the Moon's key steps past)
    expect(changes).toEqual([500, 1000, 1500, 2500])
    expect([500, 1000, 1500, 2500].map((k) => t.state(k).keys)).toEqual([
      [36100, 36100],
      [36100, 36101],
      [36101, 36101],
      [36102, 36101],
    ])
  })
})

describe('JA1: completeness and the dual computation (IR-JA §10 item 1; PORT §5.3)', () => {
  it.each(['JA1-D-01', 'JA1-D-03'])('%s chart: the map is constant between events (1-s samples, stations, equal rates)', (id) => {
    const input = inputOf(irjaVector(id, tested))
    const t0 = computeChart(input, DEFAULTS, { sensitivity: false }).time.jdUt
    expect(completenessFailures(t0, geoOfPlace(input.place), DEFAULTS)).toEqual([])
  })

  it('a Mercury station inside the window: complete, and every event matches its trial charts', () => {
    const c = stationCase()
    const geo = instantGeo(c)
    expect(completenessFailures(c.jd_ut, geo, DEFAULTS)).toEqual([])
    for (const s of [DEFAULTS, ARCSECOND]) expectTrialCharts(orderStabilityAt(c.jd_ut, geo, s, W_MAX), c.jd_ut, instantTrial(c, s), c.id)
  })

  const cases = seededCases(50, 20261211)
  it.each(cases.map((c, i) => [c.id, c, i] as const))('%s: complete under both tie precisions; events match the trial charts', (_id, c, i) => {
    const s = seededSettings(i)
    const geo = instantGeo(c)
    expect(completenessFailures(c.jd_ut, geo, s)).toEqual([])
    for (const tiePrecision of ['full', 'arcsecond'] as const) {
      const st = mergeCalcSettings({ jaimini: { karaka: { tiePrecision } } }, s)
      expectTrialCharts(orderStabilityAt(c.jd_ut, geo, st, W_MAX), c.jd_ut, instantTrial(c, st), `${c.id} ${tiePrecision}`)
    }
  })

  it('the seeded set exercises both node types, topocentric positions, wraps, crosses and arcsecond ties', () => {
    const kinds = new Set<string>()
    cases.forEach((c, i) => {
      const s = mergeCalcSettings({ jaimini: { karaka: { tiePrecision: 'arcsecond' } } }, seededSettings(i))
      for (const e of orderStabilityAt(c.jd_ut, instantGeo(c), s, W_MAX).events) {
        kinds.add(e.kind)
        if (e.tiesStarted.length > 0) kinds.add('tie')
      }
    })
    expect([...kinds].sort()).toEqual(['cross', 'tie', 'wrap'])
  })
})

// ---------------------------------------------------------------------------------------------------
// JA2
// ---------------------------------------------------------------------------------------------------

type ExpRange = { intervals?: [number, number][]; ends?: [number, number]; wraps?: boolean; cutMs?: number }

function expectClose(actual: readonly number[], expected: readonly number[], label: string): void {
  expect(actual.length, label).toBe(expected.length)
  expected.forEach((x, i) => expect(Math.abs(num(actual[i]) - x), `${label}[${i}]`).toBeLessThanOrEqual(1e-9))
}

function expectRanges(r: AdvancementRange, byPlanet: Record<string, ExpRange>, others: readonly PlanetId[], label: string): void {
  for (const [P, x] of Object.entries(byPlanet) as [PlanetId, ExpRange][]) {
    const got = r.byPlanet[P]
    if (got === undefined) throw new Error(`${label}: no ${P}`)
    if (x.intervals !== undefined) {
      expect(got.intervals.length, `${label} ${P}`).toBe(x.intervals.length)
      x.intervals.forEach((iv, i) => expectClose(got.intervals[i] ?? [], iv, `${label} ${P} interval ${i}`))
    }
    if (x.ends !== undefined) expectClose(got.ends, x.ends, `${label} ${P} ends`)
    if (x.wraps !== undefined) expect(got.wraps, `${label} ${P} wraps`).toBe(x.wraps)
  }
  for (const P of others) {
    expect(r.byPlanet[P]?.intervals.length, `${label} ${P}`).toBe(1)
    expect(r.byPlanet[P]?.wraps, `${label} ${P}`).toBe(false)
  }
}

/** An end of a recomputed interval: its value, and whether k = 0 or one of §1's station bracket instants gives it. */
interface End {
  v: number
  exact: boolean
}

/**
 * §3.2 recomputed directly for P over [−U, U]: the sign cuts by integer bisection between 1-s samples, and the station
 * brackets by §1's integer bisection on §1's samples (Rāhu's on his geocentric speed, §1 Speeds). The extremes are
 * taken over the ends, the 1-s samples, each cut ± 1 ms, k = 0 and each bracket's two instants, leaving out the 1-s
 * samples within ±60 s of a bracket: there SE's sawtooth can pass the bracket's value by up to about 1.2e-9° (IR-JA
 * §3.3). Merged by §3.2's rule. An end that k = 0 or a bracket instant gives is marked exact: the record reads the same
 * instant, so it must be the same double.
 */
function recomputedIntervals(direct: (k: number) => Direct, P: PlanetId, uMs: number): { intervals: [End, End][]; cuts: number[] } {
  const samples: number[] = []
  for (let k = -uMs; k < uMs; k += 1000) samples.push(k)
  samples.push(uMs)
  const sign = (k: number): number => num(direct(k).signs[P])
  const cuts: number[] = []
  for (let i = 1; i < samples.length; i++) {
    let lo = num(samples[i - 1])
    let hi = num(samples[i])
    if (sign(lo) === sign(hi)) continue
    while (hi - lo > 1) {
      const m = Math.floor((lo + hi) / 2)
      if (sign(m) === sign(lo)) lo = m
      else hi = m
    }
    cuts.push(hi)
  }
  const brackets = bracketsOf(samplesOf(-uMs, uMs), (k) => num(direct(k).speeds[P]) > 0)
  const atBracket = new Set(brackets.flatMap((c) => [c, c + 1]))
  const probes = new Set(samples.filter((k) => brackets.every((c) => Math.abs(k - c) > 60_000)))
  probes.add(-uMs).add(uMs).add(0)
  for (const k of cuts) probes.add(k - 1).add(k)
  for (const k of atBracket) probes.add(k)
  const end = (k: number): End => ({ v: num(direct(k).advs[P]), exact: k === 0 || atBracket.has(k) })
  const bounds = [-uMs, ...cuts, uMs + 1]
  const pieces: [End, End][] = []
  for (let i = 0; i + 1 < bounds.length; i++) {
    const ends = [...probes].filter((k) => k >= num(bounds[i]) && k < num(bounds[i + 1])).map(end)
    let lo = ends[0] as End
    let hi = lo
    for (const e of ends) {
      if (e.v < lo.v || (e.v === lo.v && e.exact)) lo = e
      if (e.v > hi.v || (e.v === hi.v && e.exact)) hi = e
    }
    pieces.push([lo, hi])
  }
  pieces.sort((a, b) => a[0].v - b[0].v)
  const intervals: [End, End][] = []
  for (const [lo, hi] of pieces) {
    const last = intervals.at(-1)
    if (last === undefined || lo.v > last[1].v) intervals.push([lo, hi])
    else if (hi.v > last[1].v || (hi.v === last[1].v && hi.exact)) last[1] = hi
  }
  return { intervals, cuts }
}

/** A recomputed end against the record's: bit for bit where a bracket instant gives it, else at 1e-9. */
function expectEnd(got: number | undefined, want: End, label: string): void {
  if (want.exact) expect(got, `${label} (a station bracket's value)`).toBe(want.v)
  else expect(Math.abs(num(got) - want.v), label).toBeLessThanOrEqual(1e-9)
}

/**
 * PORT §5.3 JA2: the ends by trial charts at ±U, and every interval set by direct recomputation (`direct` on t₀'s grid,
 * shared with the caller's own checks where it has one).
 */
function expectRecomputed(
  r: AdvancementRange,
  t0: number,
  geo: GeoPosition,
  s: CalcSettings,
  trial: (offsetMs: number) => ChartResult,
  label: string,
  direct: (k: number) => Direct = directOn(t0, geo, s),
): void {
  const uMs = 1000 * r.uncertaintySec
  const lo = trial(-uMs)
  const hi = trial(uMs)
  const recorded = trial(0)
  const advIn = (c: ChartResult, P: PlanetId): number => num(c.karakas.assignments.find((a) => a.planet === P)?.advancement ?? undefined)
  const parts = karakaParticipants(s.jaimini.karaka.scheme)
  expect(Object.keys(r.byPlanet), label).toEqual(parts)
  for (const P of parts) {
    const got = r.byPlanet[P]
    if (got === undefined) throw new Error(`${label}: no ${P}`)
    expect(got.ends, `${label} ${P} ends`).toEqual([advIn(lo, P), advIn(hi, P)])
    const want = recomputedIntervals(direct, P, uMs)
    expect(got.intervals.length, `${label} ${P}`).toBe(want.intervals.length)
    want.intervals.forEach(([lo, hi], i) => {
      expectEnd(got.intervals[i]?.[0], lo, `${label} ${P} interval ${i} lo`)
      expectEnd(got.intervals[i]?.[1], hi, `${label} ${P} interval ${i} hi`)
    })
    expect(got.wraps, `${label} ${P} wraps`).toBe(want.cuts.length > 0)
    const a0 = advIn(recorded, P)
    expect(got.intervals.some(([a, b]) => a <= a0 && a0 <= b), `${label} ${P}: the chart's advancement`).toBe(true)
  }
}

describe('JA2: the external vectors (IR-JA §9.2)', () => {
  it('JA2-P-01: the Moon wraps at the published ingress; Saturn retrograde', () => {
    const v = irjaVector('JA2-P-01', tested)
    const input = inputOf(v)
    const x = v.expected
    const r = advancementRange({ input, settings: DEFAULTS, uncertaintySec: x['uncertaintySec'] as number })
    expect(r.uncertaintySec).toBe(600)
    expectRanges(r, x['byPlanet'] as Record<string, ExpRange>, x['othersOneInterval'] as PlanetId[], 'JA2-P-01')
    // the cut is JA1-P-01's wrap: the Moon's sign changes exactly there, which lies inside ±10 min
    const t0 = computeChart(input, DEFAULTS, { sensitivity: false }).time.jdUt
    const cut = (x['byPlanet'] as Record<string, ExpRange>)['Mo']?.cutMs as number
    const direct = directOn(t0, geoOfPlace(input.place), DEFAULTS)
    expect(direct(cut - 1).signs.Mo).toBe(10)
    expect(direct(cut).signs.Mo).toBe(11)
    expect(Math.abs(cut)).toBeLessThanOrEqual(600_000)
  })

  it('JA2-D-01: the bench chart at U = 300 s and 21600 s; Saturn re-enters Leo at JA1-D-01\'s wrap', () => {
    const v = irjaVector('JA2-D-01', tested)
    const input = inputOf(v)
    for (const run of v.expected['runs'] as Rec[]) {
      const u = run['uncertaintySec'] as number
      const r = advancementRange({ input, settings: DEFAULTS, uncertaintySec: u })
      expectRanges(r, run['byPlanet'] as Record<string, ExpRange>, (run['othersOneInterval'] ?? []) as PlanetId[], `JA2-D-01 U ${u}`)
      const sa = (run['byPlanet'] as Record<string, ExpRange>)['Sa']
      if (sa?.cutMs !== undefined) {
        const t0 = computeChart(input, DEFAULTS, { sensitivity: false }).time.jdUt
        const direct = directOn(t0, geoOfPlace(input.place), DEFAULTS)
        expect(direct(sa.cutMs - 1).signs.Sa).toBe(5)
        expect(direct(sa.cutMs).signs.Sa).toBe(4)
      }
    }
  })

  it('JA2-D-03: R0163\'s Mercury station inside ±6 h; the lower end is §1\'s bracket value, bit for bit', () => {
    const v = irjaVector('JA2-D-03', tested)
    const seam = v['seam'] as Seam
    const x = v.expected
    const st = x['station'] as Station
    const dense = x['denseMinNearKs'] as { halfWidthMs: number; min: number }
    const place = placeOf(seam.place)
    const geo = geoOfPlace(place)
    const uMs = 1000 * (x['uncertaintySec'] as number)
    const c: InstantCase = { id: v.id, jd_ut: seam.t0, lat: place.lat, lon: place.lon, alt: 0, tz_offset_hours: 0 }
    withUserDeltaT(seam.deltaTDays, () => {
      const direct = directOn(seam.t0, geo, DEFAULTS)
      const samples = samplesOf(-uMs, uMs)
      const [s0, s1] = st.samplesMs
      expect(samples.indexOf(s1)).toBe(samples.indexOf(s0) + 1)
      expect(num(direct(s0).speeds.Me)).toBeLessThanOrEqual(0)
      expect(num(direct(s1).speeds.Me)).toBeGreaterThan(0)
      expect(bracketsOf(samples, (k) => num(direct(k).speeds.Me) > 0)).toEqual([st.ks])
      expect(direct(st.ks).advs.Me).toBe(st.advAtKs)
      expect(direct(st.ks + 1).advs.Me).toBe(st.advAtKsPlus1)

      const r = advancementRangeAt(seam.t0, geo, DEFAULTS, uMs)
      expectRanges(r, x['byPlanet'] as Record<string, ExpRange>, [], 'JA2-D-03')
      expect(r.byPlanet.Me?.intervals[0]?.[0]).toBe(st.advAtKsPlus1)
      // for comparison only: a 1-ms scan around k_s reaches lower, on another tooth of SE's sawtooth (§3.3)
      let min = Infinity
      for (let k = st.ks - dense.halfWidthMs; k <= st.ks + dense.halfWidthMs; k++) {
        min = Math.min(min, karakaAdvancement('Me', siderealPosition(jdAt(seam.t0, k), 'Me', DEFAULTS, geo).lon))
      }
      expect(min).toBe(dense.min)
      expect(st.advAtKsPlus1 - min).toBeGreaterThan(4e-10)
      expectRecomputed(r, seam.t0, geo, DEFAULTS, instantTrial(c, DEFAULTS), 'JA2-D-03')
    })
  })

  it('JA2-D-02: the reference chart at U = 300 s', () => {
    const v = irjaVector('JA2-D-02', tested)
    const r = advancementRange({ input: inputOf(v), settings: DEFAULTS, uncertaintySec: v.expected['uncertaintySec'] as number })
    expectRanges(r, v.expected['byPlanet'] as Record<string, ExpRange>, [], 'JA2-D-02')
    // Jupiter is retrograde: its ends decrease
    const ju = r.byPlanet.Ju
    expect(num(ju?.ends[0])).toBeGreaterThan(num(ju?.ends[1]))
  })

  it('JA2-D-04: a true-node station under topocentric positions is bracketed by Rāhu\'s geocentric speed (§1 Speeds)', () => {
    const v = irjaVector('JA2-D-04', tested)
    const seam = v['seam'] as Seam
    const x = v.expected
    const st = x['station'] as Station
    const s = settingsOf(v['settings'] as Record<string, unknown>)
    const place = placeOf(seam.place)
    const geo = geoOfPlace(place)
    const uMs = 1000 * (x['uncertaintySec'] as number)
    expect(sweDeltaTSeconds(seam.t0) / 86_400, 'pyswisseph\'s ΔT is the app\'s here').toBe(seam.deltaTDays)
    const direct = directOn(seam.t0, geo, s)
    const samples = samplesOf(-uMs, uMs)
    const [s0, s1] = st.samplesMs
    expect(samples.indexOf(s1)).toBe(samples.indexOf(s0) + 1)
    expect(num(direct(s0).speeds.Ra)).toBeGreaterThan(0)
    expect(num(direct(s1).speeds.Ra)).toBeLessThanOrEqual(0)
    expect(bracketsOf(samples, (k) => num(direct(k).speeds.Ra) > 0)).toEqual([st.ks])
    expect(direct(st.ks).advs.Ra).toBe(st.advAtKs)
    expect(direct(st.ks + 1).advs.Ra).toBe(st.advAtKsPlus1)
    expect(direct(0).advs.Ra).toBe(x['advAtZero'])

    const r = advancementRangeAt(seam.t0, geo, s, uMs)
    expectRanges(r, x['byPlanet'] as Record<string, ExpRange>, [], 'JA2-D-04')
    expect(r.byPlanet.Ra?.intervals[0]?.[0]).toBe(st.advAtKsPlus1)
    // independent of the bracket rule: a 1-s scan of the window
    const scan = x['scanOneSecond'] as { min: number; minAtMs: number; max: number }
    let min = Infinity
    let minAt = 0
    let max = -Infinity
    for (let k = -uMs; k <= uMs; k += 1000) {
      const a = num(direct(k).advs.Ra)
      if (a < min) [min, minAt] = [a, k]
      max = Math.max(max, a)
    }
    expect([min, minAt, max]).toEqual([scan.min, scan.minAtMs, scan.max])
    expectClose(r.byPlanet.Ra?.intervals[0] ?? [], [min, max], 'JA2-D-04 against the 1-s scan')
    // the rule this vector tests: the FLG_TOPOCTR speed changes sign 2.4 h early, and its bracket misses the turn
    const topo = x['topocentricSpeedBracket'] as { ks: number; lo: number }
    const topoSpeed = (k: number): number => siderealPosition(jdAt(seam.t0, k), 'Ra', s, geo).speedLon
    expect(bracketsOf(samples, (k) => topoSpeed(k) > 0)).toEqual([topo.ks])
    expect(Math.min(...[-uMs, uMs, topo.ks, topo.ks + 1].map((k) => num(direct(k).advs.Ra)))).toBe(topo.lo)
    expect((topo.lo - min) * 3600).toBeGreaterThan(0.44)
    const c: InstantCase = { id: v.id, jd_ut: seam.t0, lat: place.lat, lon: place.lon, alt: geo.elevation, tz_offset_hours: 5.5 }
    expectRecomputed(r, seam.t0, geo, s, instantTrial(c, s), 'JA2-D-04', direct)
  })

  it('JA2-D-05: k = 0 is a critical instant: the chart\'s own advancement is the lower end, on another tooth of the sawtooth', () => {
    const v = irjaVector('JA2-D-05', tested)
    const seam = v['seam'] as Seam & { fromR0163: { t0: number; offsetMs: number } }
    const x = v.expected
    const place = placeOf(seam.place)
    const geo = geoOfPlace(place)
    expect(jdAt(seam.fromR0163.t0, seam.fromR0163.offsetMs)).toBe(seam.t0)
    const c: InstantCase = { id: v.id, jd_ut: seam.t0, lat: place.lat, lon: place.lon, alt: 0, tz_offset_hours: 0 }
    withUserDeltaT(seam.deltaTDays, () => {
      const direct = directOn(seam.t0, geo, DEFAULTS)
      const a0 = x['advAtZero'] as number
      expect(direct(0).advs.Me).toBe(a0)
      const chart = instantTrial(c, DEFAULTS)(0)
      expect(chart.karakas.assignments.find((a) => a.planet === 'Me')?.advancement).toBe(a0)
      for (const run of x['runs'] as { uncertaintySec: number; ks: number; interval: [number, number]; bracketLo: number }[]) {
        const uMs = 1000 * run.uncertaintySec
        const label = `JA2-D-05 U ${run.uncertaintySec}`
        const samples = samplesOf(-uMs, uMs)
        expect(bracketsOf(samples, (k) => num(direct(k).speeds.Me) > 0), label).toEqual([run.ks])
        // without k = 0 the lower end would be the bracket's or an end's value, above the chart's advancement
        const bracketLo = Math.min(...[-uMs, uMs, run.ks, run.ks + 1].map((k) => num(direct(k).advs.Me)))
        expect(bracketLo, label).toBe(run.bracketLo)
        expect(bracketLo, label).toBeGreaterThan(a0)
        const r = advancementRangeAt(seam.t0, geo, DEFAULTS, uMs)
        const me = r.byPlanet.Me
        expect(me?.wraps, label).toBe(false)
        expect(me?.intervals.length, label).toBe(1)
        expect(me?.intervals[0]?.[0], label).toBe(a0)
        expectClose(me?.intervals[0] ?? [], run.interval, label)
        expectRecomputed(r, seam.t0, geo, DEFAULTS, instantTrial(c, DEFAULTS), label, direct)
      }
    })
  })

  it('JA2-D-06: a true-node reversal 11.7 s before the end is not bracketed, and hi misses the grid\'s maximum by about its jump', () => {
    const v = irjaVector('JA2-D-06', tested)
    const seam = v['seam'] as Seam
    const x = v.expected
    const s = settingsOf(v['settings'] as Record<string, unknown>)
    const geo = geoOfPlace(placeOf(seam.place))
    const uMs = 1000 * (x['uncertaintySec'] as number)
    expect(sweDeltaTSeconds(seam.t0) / 86_400, 'pyswisseph\'s ΔT is the app\'s here').toBe(seam.deltaTDays)
    const direct = directOn(seam.t0, geo, s)
    const samples = samplesOf(-uMs, uMs)
    expect(samples).toEqual(x['samplesMs'])
    for (const k of samples) expect(num(direct(k).speeds.Ra), `speed at ${k}`).toBeLessThan(0)
    expect(bracketsOf(samples, (k) => num(direct(k).speeds.Ra) > 0)).toEqual([])
    const flips: number[] = []
    const drops: [number, number][] = []
    let gridMax = { atMs: 0, value: -Infinity }
    for (let k = 590_001; k <= 620_000; k++) {
      if (num(direct(k - 1).speeds.Ra) > 0 !== num(direct(k).speeds.Ra) > 0) flips.push(k)
      const step = num(direct(k).advs.Ra) - num(direct(k - 1).advs.Ra)
      if (step < -1e-6) drops.push([k, -step])
      if (num(direct(k).advs.Ra) > gridMax.value) gridMax = { atMs: k, value: num(direct(k).advs.Ra) }
    }
    expect(flips).toEqual(x['speedSignChangesMs'])
    const drop = x['drop'] as { atMs: number; by: number }
    expect(drops).toEqual([[drop.atMs, drop.by]])
    expect(gridMax).toEqual(x['gridMax'])
    const r = advancementRangeAt(seam.t0, geo, s, uMs)
    expectRanges(r, x['byPlanet'] as Record<string, ExpRange>, [], 'JA2-D-06')
    const hi = num(r.byPlanet.Ra?.intervals[0]?.[1])
    expect(hi).toBe(direct(uMs).advs.Ra)
    // the accepted exception of §2.3 and §3.4: missed, by less than the jump
    expect(gridMax.value - hi).toBeGreaterThan(1.9e-5)
    expect(gridMax.value - hi).toBeLessThan(drop.by)
  })
})

describe('JA2: the ends and intervals by recomputation (PORT §5.3; IR-JA §10 item 1)', () => {
  it.each([
    ['JA2-D-01', 300],
    ['JA2-D-01', 21_600],
    ['JA2-D-02', 300],
    ['JA2-D-02', 3600],
    ['JA2-P-01', 600],
  ] as const)('%s at U = %i s', (id, u) => {
    const input = inputOf(irjaVector(id, tested))
    const t0 = computeChart(input, DEFAULTS, { sensitivity: false }).time.jdUt
    const r = advancementRange({ input, settings: DEFAULTS, uncertaintySec: u })
    expectRecomputed(r, t0, geoOfPlace(input.place), DEFAULTS, (offsetMs) => computeChart(input, DEFAULTS, { sensitivity: false, trialOffsetMs: offsetMs }), `${id} U ${u}`)
  })

  it('a Mercury station inside ±1 h: the extreme is the station\'s', () => {
    const c = stationCase()
    const r = advancementRangeAt(c.jd_ut, instantGeo(c), DEFAULTS, 3_600_000)
    expectRecomputed(r, c.jd_ut, instantGeo(c), DEFAULTS, instantTrial(c, DEFAULTS), c.id)
    // the range lies on one side of the end values: both ends exceed the lower bound (Mercury turns inside the window)
    const me = r.byPlanet.Me
    if (me === undefined) throw new Error('no Mercury')
    const [[lo, hi]] = me.intervals as [[number, number]]
    expect(Math.min(...me.ends) > lo || Math.max(...me.ends) < hi).toBe(true)
  })

  const cases = seededCases(10, 77)
  it.each(cases.map((c, i) => [c.id, c, i] as const))('%s at U = 3600 s', (_id, c, i) => {
    const s = seededSettings(i)
    const r = advancementRangeAt(c.jd_ut, instantGeo(c), s, 3_600_000)
    expectRecomputed(r, c.jd_ut, instantGeo(c), s, instantTrial(c, s), c.id)
  })

  const TRUE_TOPO = settingsOf({ 'core.nodes.type': 'true', 'core.positions.topocentric': true })

  // JA2-D-04's own instant, 2451606.32, is recomputed in its vector test
  it.each([2451601.669, 2451616.785])('Chennai at JD %s, the true node and topocentric positions: a station inside ±6 h', (t0) => {
    const place = placeOf('Chennai')
    const geo = geoOfPlace(place)
    const uMs = 21_600_000
    const direct = directOn(t0, geo, TRUE_TOPO)
    expect(bracketsOf(samplesOf(-uMs, uMs), (k) => num(direct(k).speeds.Ra) > 0).length).toBeGreaterThan(0)
    const c: InstantCase = { id: `chennai-${t0}`, jd_ut: t0, lat: place.lat, lon: place.lon, alt: geo.elevation, tz_offset_hours: 5.5 }
    expectRecomputed(advancementRangeAt(t0, geo, TRUE_TOPO, uMs), t0, geo, TRUE_TOPO, instantTrial(c, TRUE_TOPO), c.id, direct)
  })

  /** The first true-node station after jd: the geocentric speed changes sign and stays changed 0.01 d either side. */
  function trueNodeStation(jd: number): number {
    const s = settingsOf({ 'core.nodes.type': 'true' })
    const speed = (t: number): number => siderealPosition(t, 'Ra', s).speedLon
    const st = findStations('Ra', jd, jd + 120, s, 0.25).find((t) => speed(t - 0.01) > 0 !== speed(t + 0.01) > 0)
    if (st === undefined) throw new Error(`no true-node station within 120 d of ${jd}`)
    return st
  }

  it.each([0, 1, 2, 3, 4, 5])('seeded chart %i within ±U/2 of a true-node station, topocentric, at U = 3600 s', (i) => {
    const r = prng(20_261_211 + i)
    const st = trueNodeStation(2415020.5 + 73049 * r())
    const lon = -180 + 360 * r()
    const c: InstantCase = { id: `tn-${i}`, jd_ut: st + ((r() - 0.5) * 3600) / 86_400, lat: -66 + 132 * r(), lon, alt: Math.round(1500 * r()), tz_offset_hours: Math.round(lon / 15) }
    const geo = instantGeo(c)
    const direct = directOn(c.jd_ut, geo, TRUE_TOPO)
    expect(bracketsOf(samplesOf(-3_600_000, 3_600_000), (k) => num(direct(k).speeds.Ra) > 0).length, c.id).toBeGreaterThan(0)
    expectRecomputed(advancementRangeAt(c.jd_ut, geo, TRUE_TOPO, 3_600_000), c.jd_ut, geo, TRUE_TOPO, instantTrial(c, TRUE_TOPO), c.id, direct)
  })

  it('U = 0: one instant, [[a, a]], ends [a, a], no wrap; the chart\'s advancement', () => {
    const input = inputOf(irjaVector('JA2-D-02', tested))
    const chart = computeChart(input, DEFAULTS, { sensitivity: false })
    const r = advancementRange({ input, settings: DEFAULTS, uncertaintySec: 0 })
    expect(r.uncertaintySec).toBe(0)
    for (const a of chart.karakas.assignments) {
      if (a.planet === null || a.advancement === null) continue
      expect(r.byPlanet[a.planet], a.planet).toEqual({ intervals: [[a.advancement, a.advancement]], ends: [a.advancement, a.advancement], wraps: false })
    }
  })

  it('the seven-graha schemes have no Rāhu entry; the participants in CANON order', () => {
    const input = inputOf(irjaVector('JA2-D-02', tested))
    for (const scheme of ['sevenNoPitri', 'sevenMatruPutraSame'] as const) {
      const r = advancementRange({ input, settings: settingsOf({ 'jaimini.karaka.scheme': scheme }), uncertaintySec: 300 })
      expect(Object.keys(r.byPlanet)).toEqual(CANON.filter((P) => P !== 'Ra'))
    }
    expect(Object.keys(advancementRange({ input, settings: DEFAULTS, uncertaintySec: 300 }).byPlanet)).toEqual(CANON)
  })
})

describe('IR-JA §1 Speeds and §2.4\'s Moon rate', () => {
  it('under topocentric positions SE returns Rāhu\'s geocentric longitude bit for bit, with a speed that is not its rate', () => {
    const r = prng(1_211)
    for (const type of ['mean', 'true'] as const) {
      const topo = settingsOf({ 'core.nodes.type': type, 'core.positions.topocentric': true })
      const geocentric = geocentricOf(topo)
      for (let i = 0; i < 200; i++) {
        const jd = 2378497 + 219000 * r()
        const geo = { lat: -66 + 132 * r(), lon: -180 + 360 * r(), elevation: Math.round(1500 * r()) }
        expect(siderealPosition(jd, 'Ra', topo, geo).lon, `${type} at ${jd}`).toBe(siderealPosition(jd, 'Ra', geocentric).lon)
      }
    }
    // Chennai, the bench instant, the true node: the geocentric call's speed is the rate of the longitude, the
    // FLG_TOPOCTR call's is not
    const topo = settingsOf({ 'core.nodes.type': 'true', 'core.positions.topocentric': true })
    const geo = geoOfPlace(placeOf('Chennai'))
    const t = 2444313.552088737
    const lonAt = (jd: number): number => siderealPosition(jd, 'Ra', topo, geo).lon
    const rate = (lonAt(t + 0.01) - lonAt(t - 0.01)) / 0.02
    expect(Math.abs(rate - siderealPosition(t, 'Ra', geocentricOf(topo)).speedLon)).toBeLessThan(1e-6)
    expect(Math.abs(rate - siderealPosition(t, 'Ra', topo, geo).speedLon)).toBeGreaterThan(1e-3)
  })

  it('the topocentric Moon\'s rate at §2.4\'s 2016 instants lies inside about 5.4–21.8°/d and outside 6.4–21.1°/d', () => {
    const topo = settingsOf({ 'core.positions.topocentric': true })
    const geo = { lat: 0, lon: 100, elevation: 0 }
    const fast = siderealPosition(sweUtcToJd(2016, 11, 15, 6, 0, 0).jdUt, 'Mo', topo, geo).speedLon
    const slow = siderealPosition(sweUtcToJd(2016, 10, 6, 9, 13, 0).jdUt, 'Mo', topo, geo).speedLon
    expect(Math.abs(fast - 21.340)).toBeLessThan(5e-4)
    expect(Math.abs(slow - 6.330)).toBeLessThan(5e-4)
    for (const v of [fast, slow]) expect(v > 5.4 && v < 21.8).toBe(true)
    expect(fast).toBeGreaterThan(21.1)
    expect(slow).toBeLessThan(6.4)
  })
})

describe('JA1 and JA2: refusals, cancellation and the polar chart (IR-JA §2.1, §3.1, §6)', () => {
  const input = inputOf(irjaVector('JA1-D-03', tested))

  it('an unknown birth time is refused by both', () => {
    const unknown = { ...input, timeKnown: false }
    expect(() => karakaOrderStability({ input: unknown, settings: DEFAULTS, windowSec: 600 })).toThrow(
      new TimeError('INVALID_INPUT', 'karakaOrderStability: the birth time is unknown'),
    )
    expect(() => advancementRange({ input: unknown, settings: DEFAULTS, uncertaintySec: 300 })).toThrow(
      new TimeError('INVALID_INPUT', 'advancementRange: the birth time is unknown'),
    )
  })

  it.each([0, 7201, 1.5, -600])('windowSec %s is refused', (windowSec) => {
    expect(() => karakaOrderStability({ input, settings: DEFAULTS, windowSec })).toThrow(
      new TimeError('INVALID_INPUT', 'karakaOrderStability: windowSec must be an integer from 1 to 7200'),
    )
  })

  it.each([-1, 21_601, 0.5])('uncertaintySec %s is refused', (uncertaintySec) => {
    expect(() => advancementRange({ input, settings: DEFAULTS, uncertaintySec })).toThrow(
      new TimeError('INVALID_INPUT', 'advancementRange: uncertaintySec must be an integer from 0 to 21600'),
    )
  })

  it('a cancelled signal aborts each with its message', () => {
    const signal = { aborted: true }
    expect(() => karakaOrderStability({ input, settings: DEFAULTS, windowSec: 600 }, { signal })).toThrow(
      new TransitError('CANCELLED', 'Kāraka order stability was cancelled'),
    )
    expect(() => advancementRange({ input, settings: DEFAULTS, uncertaintySec: 300 }, { signal })).toThrow(
      new TransitError('CANCELLED', 'The advancement range was cancelled'),
    )
    let reads = 0
    const later = {
      get aborted(): boolean {
        reads++
        return reads > 3
      },
    }
    // the 4th read is the 4th participant's check inside §2.3's search, before any candidate is evaluated
    expect(() => karakaOrderStability({ input, settings: DEFAULTS, windowSec: 7200 }, { signal: later })).toThrow('Kāraka order stability was cancelled')
  })

  it('the signal is read before each participant and each pair of the search and before each candidate (JA1), and before each participant (JA2)', () => {
    let reads = 0
    const counting = {
      get aborted(): boolean {
        reads++
        return false
      },
    }
    const n = karakaParticipants(DEFAULTS.jaimini.karaka.scheme).length
    expect(n).toBe(8)
    // ±1 s around the reference chart holds no candidate, so JA1 reads the signal once per participant and per pair
    expect(karakaOrderStability({ input, settings: DEFAULTS, windowSec: 1 }, { signal: counting }).events).toEqual([])
    expect(reads).toBe(n + (n * (n - 1)) / 2)
    reads = 0
    advancementRange({ input, settings: DEFAULTS, uncertaintySec: 300 }, { signal: counting })
    expect(reads).toBe(n)
  })

  it('the bounds 1 and 7200, 0 and 21600 are accepted', () => {
    expect(karakaOrderStability({ input, settings: DEFAULTS, windowSec: 1 }).events).toEqual([])
    expect(karakaOrderStability({ input, settings: DEFAULTS, windowSec: 7200 }).events.length).toBe(1)
    expect(advancementRange({ input, settings: DEFAULTS, uncertaintySec: 0 }).uncertaintySec).toBe(0)
    expect(advancementRange({ input, settings: DEFAULTS, uncertaintySec: 21_600 }).uncertaintySec).toBe(21_600)
  })

  it('a polar birthplace (Tromsø, midnight sun) is computed: JA1 and JA2 read no Lagna or sunrise', () => {
    const tromso = {
      name: 'Tromsø',
      dateTime: { year: 1995, month: 6, day: 21, hour: 3, minute: 30, second: 0 },
      place: { name: 'Tromsø', lat: 69.6489, lon: 18.95508, elevation: null, tz: 'Europe/Oslo' },
      timeMode: 'zone' as const,
    }
    const chart = computeChart(tromso, DEFAULTS, { sensitivity: false })
    const geo = geoOfPlace(tromso.place)
    expect(completenessFailures(chart.time.jdUt, geo, DEFAULTS)).toEqual([])
    const r = karakaOrderStability({ input: tromso, settings: DEFAULTS, windowSec: 7200 })
    expectTrialCharts(r, chart.time.jdUt, (offsetMs) => computeChart(tromso, DEFAULTS, { sensitivity: false, trialOffsetMs: offsetMs }), 'Tromsø')
    const a = advancementRange({ input: tromso, settings: DEFAULTS, uncertaintySec: 3600 })
    expectRecomputed(a, chart.time.jdUt, geo, DEFAULTS, (offsetMs) => computeChart(tromso, DEFAULTS, { sensitivity: false, trialOffsetMs: offsetMs }), 'Tromsø')
  })
})

describe('IR-JA.json JA1 and JA2 vectors', () => {
  it('every JA1 and JA2 vector was read by a test above', () => {
    expect([...irjaIds('JA1-'), ...irjaIds('JA2-')].filter((id) => !tested.has(id))).toEqual([])
  })
})
