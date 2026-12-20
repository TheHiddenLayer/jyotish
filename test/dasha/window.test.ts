/**
 * DA2 `dashaBoundaryEnvelope` and DA3 `expandDashaWindow` (docs/spec/redesign/IR-DA.md §3, §4, §8.3, §8.4, §9 item 2):
 * every external vector of test/fixtures/external/IR-DA.json, with each boundary's pieces (§3.4); §3.7's three checks
 * that do not use §3.5 (recomputed trial trees, including the DST gap and overlap, the counterpart by MD cycle and key
 * path and the Chara variants; the seed sensitivity of DS §1.8; seeded random offsets at every boundary); the order and
 * paths of DA2-D-01 at depth 3 and of every system at depths 1..3; the bench request of IC §14 line 17; §3.5's zone
 * offsets and station splits; and DA3 against the union of `expandDasha` calls, bit-identical.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, DashaCalendarZone, DashaKey, DashaPeriod, DashaSystem, DashaTree, DeepPartial, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { JD_UT_MIN } from '@shared/constants'
import { computeChart, computeChartForInstant, DEFAULT_CALC_SETTINGS, initEphemeris, type InstantCase, sweDeltaTSeconds } from '@engine/index'
import { chara, charaChartFromLongitudes, computeDashas, expandDasha, moonCrossing, nakshatraTimeFraction, seDashaEphemeris, type CharaChart } from '@engine/dasha'
import { makeCalendarYearModel } from '@engine/dasha/calendarYear'
import { charaEdges, charaSplits, dashaBoundaryEnvelope, dashaEnvelopeFrom, dashaWindowFrom, type EnvelopeResult, expandDashaWindow, meetsWindow, signChanges, type SkyAt, trialCalendarMap, windowOf, ZoneClock } from '@engine/dasha/window'
import { lagnaPosition, siderealPosition, withUserDeltaT } from '@engine/ephemeris'
import { placeGeo, splitLongitude } from '@engine/math'
import { jdAtMs } from '@engine/sensitivity'
import { mergeCalcSettings } from '@engine/settings'
import { mulberry32 } from '../bhavesha/helpers'
import { expectInstant, jdOf } from './helpers'

initEphemeris(resolve('resources/ephe'))

const MS = 86_400_000
const SECOND = 1 / 86400

type Settings = DeepPartial<CalcSettings>
type WindowSpec = 'firstMd' | { fromBirthDays: [number, number] } | { jdUt: [number, number] } | { fromBirthYears: [number, number] }
interface Da2Expected {
  depth: number
  uncertaintySec?: number
  edgesMs: number[]
  count: number
  paths?: number[][]
  jdUt?: number[]
  keys?: DashaKey[]
  years?: [number, number][]
  shifts?: [number, number][]
  shiftMinusDays?: number
  shiftPlusDays?: number
  maxDevDays?: number
  endsOnly?: [number, number][]
  pieces?: [number, number][][]
}
interface Da2Vector {
  id: string
  provenance: string
  chart?: string
  chartInput?: ChartInput
  jdUt?: number
  settings?: Settings
  system: DashaSystem
  uncertaintySec: number
  window?: WindowSpec
  quotedLongitudes?: { body: PlanetId | 'As'; atMs: number[]; lon: number[] }
  expected?: Da2Expected[]
  runs?: { settings: Settings; depth: number; shiftMinusDays: number; shiftPlusDays: number }[]
  refusedRuns?: { settings: Settings; system: DashaSystem; refused: string }[]
  refused?: string
  toleranceDays?: number
  deltaT?: 'heldAtBirth'
  dumpCase?: InstantCase & { delta_t: number }
  birthUtcMs?: number
  calEdgesMs?: number[]
  calendarZone?: DashaCalendarZone
}
interface Da3Period {
  key: DashaKey
  fromBirthDays?: [number, number]
  utc?: [string, string]
  years?: [number, number]
  zeroLength?: boolean
  children?: Da3Period[]
}
interface Da3Vector {
  id: string
  moonLon?: number
  jdBirthUt?: number
  charaChart?: { lagnaSign: number; planets: Record<PlanetId, [number, number]> }
  settings: Settings
  system: DashaSystem
  window: WindowSpec
  depth: number
  expected: Da3Period[]
  toleranceSeconds?: number
}

const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-DA.json'), 'utf8')) as { da2: Da2Vector[]; da3: Da3Vector[] }
const STATES = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput } | null>

const da2 = (id: string): Da2Vector => {
  const v = FIXTURE.da2.find((x) => x.id === id)
  if (v === undefined) throw new Error(`IR-DA.json has no ${id}`)
  return v
}
const da3 = (id: string): Da3Vector => {
  const v = FIXTURE.da3.find((x) => x.id === id)
  if (v === undefined) throw new Error(`IR-DA.json has no ${id}`)
  return v
}

function stateInput(key: string): ChartInput {
  const s = STATES[key]
  if (s === undefined || s === null) throw new Error(`instrument-states.json has no input "${key}"`)
  return s.input
}

const settingsOf = (patch: Settings = {}): CalcSettings => mergeCalcSettings(patch)

function inputOf(v: { chart?: string; chartInput?: ChartInput }): ChartInput {
  if (v.chart !== undefined) return stateInput(v.chart)
  if (v.chartInput !== undefined) return v.chartInput
  throw new Error('no chart input')
}

const chartOf = (input: ChartInput, settings: CalcSettings, trialOffsetMs?: number): ChartResult =>
  computeChart(input, settings, trialOffsetMs === undefined ? { sensitivity: false } : { sensitivity: false, trialOffsetMs })

/** A vector's window on a chart's tree (IR-DA.json "schema": window). */
function windowOn(w: WindowSpec, tree: DashaTree): [number, number] {
  if (w === 'firstMd') {
    const md = tree.periods[0]
    if (md === undefined) throw new Error('no first MD')
    return [md.startJdUt, md.endJdUt]
  }
  if ('fromBirthDays' in w) return [tree.jdBirthUt + w.fromBirthDays[0], tree.jdBirthUt + w.fromBirthDays[1]]
  if ('fromBirthYears' in w) return [tree.jdBirthUt + w.fromBirthYears[0] * tree.yearDays, tree.jdBirthUt + w.fromBirthYears[1] * tree.yearDays]
  return [w.jdUt[0], w.jdUt[1]]
}

/** The tree's own lazy expansion, as the engine's: the chart's observer and the tree's calendar zone. */
function expanderOf(chart: ChartResult, tree: DashaTree): (p: DashaPeriod) => DashaPeriod[] {
  const geo = placeGeo(chart.input.place)
  const eph = seDashaEphemeris(chart.settings, geo)
  return (parent) => expandDasha({ parent, depth: 1, jdBirthUt: tree.jdBirthUt, settings: chart.settings, geo, calendarZone: tree.calendarZone }, eph)
}

/** The period of `tree` at an index path (zero-length children counted), expanding lazily. */
function periodAt(chart: ChartResult, tree: DashaTree, path: readonly number[]): DashaPeriod {
  const expand = expanderOf(chart, tree)
  let list: DashaPeriod[] = tree.periods
  let p: DashaPeriod | undefined
  for (const i of path) {
    if (p !== undefined) list = p.children ?? expand(p)
    p = list[i]
    if (p === undefined) throw new Error(`no period at ${path.join('/')}`)
  }
  if (p === undefined) throw new Error('empty path')
  return p
}

/**
 * The period of `tree` with MD cycle number `cycle` and `p`'s key path (§3.3's counterpart), or undefined when the tree
 * stops before it. Every period carries its MD's cycle (the tree's own count from its first MD); each MD has one child
 * per key at every level.
 */
function periodByCycle(chart: ChartResult, tree: DashaTree, p: DashaPeriod, cycle: number | undefined): DashaPeriod | undefined {
  const expand = expanderOf(chart, tree)
  const md = tree.periods.find((m) => m.key === p.path[0] && m.cycle === cycle)
  let q: DashaPeriod | undefined = md
  for (let level = 1; level < p.path.length && q !== undefined; level++) q = (q.children ?? expand(q)).find((c) => c.key === p.path[level])
  return q
}

/** §3.3 C, the nakṣatra systems' cycle in daśā years. */
const CYCLE_YEARS: Readonly<Record<Exclude<DashaSystem, 'chara'>, number>> = { vimshottari: 120, yogini: 36, ashtottari: 108 }

const isLinear = (tree: DashaTree): boolean => tree.yearLength !== 'calendarYear' && tree.yearLength !== 'trueSolarSidereal'

/**
 * §3.7 "Recomputed trees": the shift of boundary `p` (a period of T0) read off a trial chart's own tree (IC §10, BT6):
 * the start of its counterpart, the trial tree's period with `p`'s MD cycle number and key path, minus `p`'s start.
 * When the trial tree stops before that period (a nakṣatra system under a linear year), the period one cycle earlier
 * moved by C years of yearDays days. Null when T(k) holds neither.
 */
function trialShift(trial: ChartResult, system: DashaSystem, p: DashaPeriod): number | null {
  const tree = trial.dashas[system]
  const q = periodByCycle(trial, tree, p, p.cycle)
  if (q !== undefined) return q.startJdUt - p.startJdUt
  if (system === 'chara' || !isLinear(tree)) return null
  const earlier = periodByCycle(trial, tree, p, (p.cycle ?? 1) - 1)
  return earlier === undefined ? null : earlier.startJdUt + CYCLE_YEARS[system] * tree.yearDays - p.startJdUt
}

/**
 * §3.4's pieces of every boundary: ascending, disjoint, the first min `shiftMinusDays`, the greatest max
 * `shiftPlusDays`, one piece holding 0, no −0.
 */
function expectPieceShape(r: EnvelopeResult, label: string): void {
  r.envelope.boundaries.forEach((x) => {
    const got = x.pieces
    const at = `${label} ${x.path.join('/')}`
    expect(got.length, at).toBeGreaterThan(0)
    got.forEach(([lo, hi], j) => {
      expect(lo, at).toBeLessThanOrEqual(hi)
      expect(Object.is(lo, -0) || Object.is(hi, -0), at).toBe(false)
      if (j > 0) expect(lo, at).toBeGreaterThan((got[j - 1] as [number, number])[1])
    })
    expect(got[0]?.[0], at).toBe(x.shiftMinusDays)
    expect(Math.max(...got.map((q) => q[1])), at).toBe(x.shiftPlusDays)
    expect(got.some(([lo, hi]) => lo <= 0 && 0 <= hi), at).toBe(true)
  })
}

/** `expectPieceShape`, and the vector's own pieces within `tol` (absent: one piece per boundary, its pair). */
function expectPieces(r: EnvelopeResult, want: [number, number][][] | undefined, tol: number, label: string): void {
  expectPieceShape(r, label)
  r.envelope.boundaries.forEach((x, i) => {
    const got = x.pieces
    const at = `${label} ${x.path.join('/')}`
    const w = want?.[i] ?? [[x.shiftMinusDays, x.shiftPlusDays]]
    expect(got.length, at).toBe(w.length)
    w.forEach(([lo, hi], j) => {
      expect(Math.abs((got[j]?.[0] ?? NaN) - lo), `${at} piece ${j} lo`).toBeLessThanOrEqual(tol)
      expect(Math.abs((got[j]?.[1] ?? NaN) - hi), `${at} piece ${j} hi`).toBeLessThanOrEqual(tol)
    })
  })
}

/** The PlanetId → sidereal longitude map of a chart (the input of `charaChartFromLongitudes`). */
const lonsOf = (chart: ChartResult): Record<PlanetId, number> => Object.fromEntries(PLANET_IDS.map((g) => [g, chart.bodies[g].lon])) as Record<PlanetId, number>

/**
 * DA2-O-DST: the chart with its Chara tree recomputed under a synthetic calendar zone (DashaCalendarZone 'clock'), the
 * trial at k with the zone's birth millisecond moved by k as a trial moves it (IC §10.3).
 */
function withCalendarZone(chart: ChartResult, zone: DashaCalendarZone, k: number): ChartResult {
  if (zone.birthUtcMs === undefined) throw new Error('withCalendarZone: the zone needs birthUtcMs')
  const z: DashaCalendarZone = { ...zone, birthUtcMs: zone.birthUtcMs + k }
  const eph = seDashaEphemeris(chart.settings, placeGeo(chart.input.place))
  const tree = chara({ jdBirthUt: chart.time.jdUt, lagnaLon: chart.lagna.lon, chart: charaChartFromLongitudes(chart.lagna.lon, lonsOf(chart)), calendarZone: z }, chart.settings, eph)
  return { ...chart, dashas: { ...chart.dashas, chara: tree } }
}

/**
 * A calendarYear vector (DA2-D-05, O-DST, D-11, D-12): E_struct, keys, the boundary instants, the per-boundary pairs
 * and pieces; and its `endsOnly`, the trial trees' shifts at −U, 0 and +U alone, which miss the extremes.
 */
function expectCalendarVector(v: Da2Vector, chart: ChartResult, trialAt: (k: number) => ChartResult): void {
  const tree = chart.dashas[v.system]
  expect(tree.yearLength).toBe('calendarYear')
  const [a, b] = windowOn(v.window ?? 'firstMd', tree)
  const tol = v.toleranceDays ?? 0
  for (const e of v.expected ?? []) {
    const r = dashaEnvelopeFrom(chart, { system: v.system, uncertaintySec: v.uncertaintySec, depth: e.depth, startJdUt: a, endJdUt: b })
    expect(r.edgesMs).toEqual(e.edgesMs)
    expect(r.envelope.boundaries).toHaveLength(e.count)
    expect(r.envelope.boundaries.map((x) => periodAt(chart, tree, x.path).key)).toEqual(e.keys)
    r.envelope.boundaries.forEach((x, i) => {
      if (e.jdUt !== undefined) expect(Math.abs(x.jdUt - (e.jdUt[i] as number)), `${v.id} ${i} jdUt`).toBeLessThan(1e-6)
      const [minus, plus] = e.shifts?.[i] as [number, number]
      expect(Math.abs(x.shiftMinusDays - minus), `${v.id} ${i} minus`).toBeLessThanOrEqual(tol)
      expect(Math.abs(x.shiftPlusDays - plus), `${v.id} ${i} plus`).toBeLessThanOrEqual(tol)
    })
    expectPieces(r, e.pieces, tol, v.id)
    if (e.endsOnly === undefined) continue
    const uMs = v.uncertaintySec * 1000
    const ends = [-uMs, 0, uMs].map((k) => trialAt(k))
    r.envelope.boundaries.forEach((x, i) => {
      const p = periodAt(chart, tree, x.path)
      const s = ends.map((t) => trialShift(t, v.system, p) ?? NaN)
      const [lo, hi] = e.endsOnly?.[i] as [number, number]
      expect(Math.abs(Math.min(...s) - lo), `${v.id} ${i} endsOnly min`).toBeLessThanOrEqual(SECOND)
      expect(Math.abs(Math.max(...s) - hi), `${v.id} ${i} endsOnly max`).toBeLessThanOrEqual(SECOND)
    })
  }
}

describe('DA2 vectors (IR-DA §8.3)', () => {
  it('DA2-D-01 reference, Viṃśottarī, U = 300 s: one boundary at depth 1, 91 in pre-order at depth 3, one pair', () => {
    const v = da2('DA2-D-01')
    const input = inputOf(v)
    const chart = chartOf(input, settingsOf())
    const tree = chart.dashas.vimshottari
    const [a, b] = windowOn(v.window ?? 'firstMd', tree)
    const tol = v.toleranceDays ?? 0
    // the quoted SWE Moon longitudes at k = −U, 0, +U
    const q = v.quotedLongitudes
    if (q === undefined) throw new Error('no quoted longitudes')
    q.atMs.forEach((k, i) => expect(Math.abs(siderealPosition(chart.time.jdUt + k / MS, 'Mo', chart.settings).lon - (q.lon[i] as number))).toBeLessThan(1e-6))
    for (const e of v.expected ?? []) {
      const r = dashaEnvelopeFrom(chart, { system: v.system, uncertaintySec: v.uncertaintySec, depth: e.depth, startJdUt: a, endJdUt: b })
      expect(r.edgesMs).toEqual(e.edgesMs)
      expect(r.envelope.system).toBe('vimshottari')
      expect(r.envelope.uncertaintySec).toBe(300)
      expect(r.envelope.boundaries).toHaveLength(e.count)
      if (e.paths !== undefined) expect(r.envelope.boundaries.map((x) => x.path)).toEqual(e.paths)
      for (const x of r.envelope.boundaries) {
        expect(Math.abs(x.shiftMinusDays - (e.shiftMinusDays as number)), `${x.path.join('/')} minus`).toBeLessThanOrEqual(tol)
        expect(Math.abs(x.shiftPlusDays - (e.shiftPlusDays as number)), `${x.path.join('/')} plus`).toBeLessThanOrEqual(tol)
        expect(x.jdUt).toBe(periodAt(chart, tree, x.path).startJdUt)
        expect(x.level).toBe(x.path.length)
      }
      expect(Math.abs(r.envelope.maxDevDays - (e.maxDevDays as number))).toBeLessThanOrEqual(tol)
      expectPieces(r, e.pieces, tol, `${v.id} depth ${e.depth}`)
      if (e.depth === 3) {
        // §3.2: depth-first pre-order = ascending jdUt, ties by ascending level; the index paths of 1 MD, 9 ADs, 81 PDs
        const want: number[][] = [[0]]
        for (let i = 0; i < 9; i++) {
          want.push([0, i])
          for (let j = 0; j < 9; j++) want.push([0, i, j])
        }
        expect(r.envelope.boundaries.map((x) => x.path)).toEqual(want)
        const bs = r.envelope.boundaries
        for (let i = 1; i < bs.length; i++) {
          const p = bs[i - 1] as (typeof bs)[number]
          const c = bs[i] as (typeof bs)[number]
          expect(p.jdUt < c.jdUt || (p.jdUt === c.jdUt && p.level < c.level)).toBe(true)
        }
      }
    }
  })

  it('DA2-T-01 time balance (PVR §32.2.2 with the true nakṣatra length): savana and sidereal years, ΔT held', () => {
    const v = da2('DA2-T-01')
    expect(v.deltaT).toBe('heldAtBirth')
    const input = inputOf(v)
    // the working holds ΔT at ΔT(jdUt), as the dump and the oracle do (§8.3): the tree and the envelope run under it
    const deltaTDays = sweDeltaTSeconds(chartOf(input, settingsOf()).time.jdUt) / 86400
    for (const run of v.runs ?? []) {
      withUserDeltaT(deltaTDays, () => {
        const chart = chartOf(input, settingsOf(run.settings))
        const tree = chart.dashas.vimshottari
        const [a, b] = windowOn(v.window ?? 'firstMd', tree)
        const r = dashaEnvelopeFrom(chart, { system: v.system, uncertaintySec: v.uncertaintySec, depth: run.depth, startJdUt: a, endJdUt: b })
        expect(r.envelope.boundaries).toHaveLength(1)
        const x = r.envelope.boundaries[0]
        expect(Math.abs((x?.shiftMinusDays ?? NaN) - run.shiftMinusDays)).toBeLessThanOrEqual(v.toleranceDays ?? 0)
        expect(Math.abs((x?.shiftPlusDays ?? NaN) - run.shiftPlusDays)).toBeLessThanOrEqual(v.toleranceDays ?? 0)
      })
    }
  })

  it('the time method under SE\'s own ΔT: PVR\'s rule with the engine\'s own ingress and egress (§3.5, §9 item 2)', () => {
    const input = inputOf(da2('DA2-T-01'))
    for (const yearLength of ['savana', 'sidereal'] as const) {
      const chart = chartOf(input, settingsOf({ dasha: { dasha: { balanceMethod: 'time', yearLength } } }))
      const tree = chart.dashas.vimshottari
      const md = tree.periods[0] as DashaPeriod
      const x = dashaEnvelopeFrom(chart, { system: 'vimshottari', uncertaintySec: 300, depth: 1, startJdUt: md.startJdUt, endJdUt: md.endJdUt }).envelope.boundaries[0]
      // one ingress and egress per nakṣatra, elapsed time in exact ms: to 1e-10 d (φ's ulp near 120 years is 5.2e-12 d)
      const tf = nakshatraTimeFraction(seDashaEphemeris(chart.settings, placeGeo(input.place)), tree.jdBirthUt, tree.seedNakshatra as number)
      const u = 300_000 / MS
      const rule = (17 * tree.yearDays * u) / tf.bhabhog - u
      // a later birth moves the dates earlier: shift(+U) = −rule is the minimum, shift(−U) = +rule the maximum
      expect(Math.abs((x?.shiftMinusDays ?? NaN) + rule), yearLength).toBeLessThanOrEqual(1e-10)
      expect(Math.abs((x?.shiftPlusDays ?? NaN) - rule), yearLength).toBeLessThanOrEqual(1e-10)
    }
  })

  it('DA2-D-03 Yoginī across the Revatī/Aśvinī jump: both extremes at the edge, two pieces 15 years apart', () => {
    const v = da2('DA2-D-03')
    const input = inputOf(v)
    const chart = chartOf(input, settingsOf())
    expect(Math.abs(chart.time.jdUt - (v.jdUt as number))).toBeLessThan(1e-8)
    const tree = chart.dashas.yogini
    const [a, b] = windowOn(v.window ?? 'firstMd', tree)
    const e = v.expected?.[0] as Da2Expected
    const r = dashaEnvelopeFrom(chart, { system: 'yogini', uncertaintySec: v.uncertaintySec, depth: e.depth, startJdUt: a, endJdUt: b })
    expect(r.edgesMs).toEqual(e.edgesMs)
    expect(r.envelope.boundaries.map((x) => x.path)).toEqual(e.paths)
    r.envelope.boundaries.forEach((x, i) => {
      expect(Math.abs(x.jdUt - (e.jdUt?.[i] as number))).toBeLessThan(1e-6)
      expect(Math.abs(x.shiftMinusDays - (e.shiftMinusDays as number))).toBeLessThanOrEqual(v.toleranceDays ?? 0)
      expect(Math.abs(x.shiftPlusDays - (e.shiftPlusDays as number))).toBeLessThanOrEqual(v.toleranceDays ?? 0)
    })
    expect(Math.abs(r.envelope.maxDevDays - (e.maxDevDays as number))).toBeLessThanOrEqual(v.toleranceDays ?? 0)
    // §3.4: an 11-day piece and a 3-day piece 15 years apart, never the hull
    expect(e.pieces?.every((ps) => ps.length === 2)).toBe(true)
    expectPieces(r, e.pieces, v.toleranceDays ?? 0, v.id)
  })

  it('DA2-D-04 Chara knrao across the Lagna Cn/Le edge: eight boundaries, the counterparts by cycle and key, two pieces each', () => {
    const v = da2('DA2-D-04')
    const input = inputOf(v)
    const settings = settingsOf()
    const chart = chartOf(input, settings)
    expect(Math.abs(chart.time.jdUt - (v.jdUt as number))).toBeLessThan(1e-8)
    const tree = chart.dashas.chara
    const [a, b] = windowOn(v.window ?? 'firstMd', tree)
    const e = v.expected?.[0] as Da2Expected
    const r = dashaEnvelopeFrom(chart, { system: 'chara', uncertaintySec: v.uncertaintySec, depth: e.depth, startJdUt: a, endJdUt: b })
    expect(r.edgesMs).toEqual(e.edgesMs)
    expect(r.envelope.boundaries).toHaveLength(e.count)
    const edge = e.edgesMs[0] as number
    const trialAtEdge = chartOf(input, settings, edge).dashas.chara
    r.envelope.boundaries.forEach((x, i) => {
      const p = periodAt(chart, tree, x.path)
      expect(p.key).toBe(e.keys?.[i])
      const [y0, ye] = e.years?.[i] as [number, number]
      expect(p.startYearsFromBirth).toBe(y0)
      // the counterpart in the trial tree at the edge, read off the engine's own trial chart (IC §10)
      expect(trialAtEdge.periods.find((m) => m.key === p.key && m.cycle === p.cycle)?.startYearsFromBirth).toBe(ye)
      const [minus, plus] = e.shifts?.[i] as [number, number]
      expect(Math.abs(x.shiftMinusDays - minus), `${String(p.key)} minus`).toBeLessThanOrEqual(v.toleranceDays ?? 0)
      expect(Math.abs(x.shiftPlusDays - plus), `${String(p.key)} plus`).toBeLessThanOrEqual(v.toleranceDays ?? 0)
    })
    // §3.4: two pieces per boundary, the birth's and the restarted sequence's
    expect(e.pieces?.every((ps) => ps.length === 2)).toBe(true)
    expectPieces(r, e.pieces, v.toleranceDays ?? 0, v.id)
  })

  it('DA2-D-05 Chara under calendarYear across a wall midnight into 29 February: one piece each', () => {
    const v = da2('DA2-D-05')
    const input = inputOf(v)
    const settings = settingsOf(v.settings)
    const chart = chartOf(input, settings)
    expect(Math.abs(chart.time.jdUt - (v.jdUt as number))).toBeLessThan(1e-8)
    expectCalendarVector(v, chart, (k) => chartOf(input, settings, k))
  })

  it('DA2-D-06 Lagna seed: the quoted Lagna longitudes and the envelope', () => {
    const v = da2('DA2-D-06')
    const chart = chartOf(inputOf(v), settingsOf(v.settings))
    const q = v.quotedLongitudes
    if (q === undefined) throw new Error('no quoted longitudes')
    const geo = placeGeo(chart.input.place)
    q.atMs.forEach((k, i) => expect(Math.abs(lagnaPosition(chart.time.jdUt + k / MS, geo, chart.settings).lon - (q.lon[i] as number))).toBeLessThan(1e-6))
    const [a, b] = windowOn(v.window ?? 'firstMd', chart.dashas.vimshottari)
    const e = v.expected?.[0] as Da2Expected
    const r = dashaEnvelopeFrom(chart, { system: 'vimshottari', uncertaintySec: v.uncertaintySec, depth: e.depth, startJdUt: a, endJdUt: b })
    expect(r.edgesMs).toEqual(e.edgesMs)
    expect(r.envelope.boundaries.map((x) => x.path)).toEqual(e.paths)
    expect(Math.abs((r.envelope.boundaries[0]?.shiftMinusDays ?? NaN) - (e.shiftMinusDays as number))).toBeLessThanOrEqual(v.toleranceDays ?? 0)
    expect(Math.abs((r.envelope.boundaries[0]?.shiftPlusDays ?? NaN) - (e.shiftPlusDays as number))).toBeLessThanOrEqual(v.toleranceDays ?? 0)
    expectPieces(r, e.pieces, v.toleranceDays ?? 0, v.id)
  })

  it('DA2-D-07 polar: the Moon seed is computed, the Lagna seed and Chara are refused', () => {
    const v = da2('DA2-D-07')
    const input = inputOf(v)
    const chart = chartOf(input, settingsOf())
    const q = v.quotedLongitudes
    if (q === undefined) throw new Error('no quoted longitudes')
    q.atMs.forEach((k, i) => expect(Math.abs(siderealPosition(chart.time.jdUt + k / MS, 'Mo', chart.settings).lon - (q.lon[i] as number))).toBeLessThan(1e-6))
    const [a, b] = windowOn(v.window ?? 'firstMd', chart.dashas.vimshottari)
    const e = v.expected?.[0] as Da2Expected
    const r = dashaEnvelopeFrom(chart, { system: 'vimshottari', uncertaintySec: v.uncertaintySec, depth: e.depth, startJdUt: a, endJdUt: b })
    expect(r.edgesMs).toEqual(e.edgesMs)
    expect(Math.abs((r.envelope.boundaries[0]?.shiftMinusDays ?? NaN) - (e.shiftMinusDays as number))).toBeLessThanOrEqual(v.toleranceDays ?? 0)
    expect(Math.abs((r.envelope.boundaries[0]?.shiftPlusDays ?? NaN) - (e.shiftPlusDays as number))).toBeLessThanOrEqual(v.toleranceDays ?? 0)
    expectPieces(r, e.pieces, v.toleranceDays ?? 0, v.id)
    for (const run of v.refusedRuns ?? []) {
      const settings = settingsOf(run.settings)
      expect(() => dashaBoundaryEnvelope({ input, settings, system: run.system, uncertaintySec: 300, depth: 1, startJdUt: a, endJdUt: b })).toThrow(
        expect.objectContaining({ code: run.refused }),
      )
    }
  })

  it('DA2-D-08 U = 0: every boundary {0, 0}, maxDevDays 0 (+0, never −0)', () => {
    const v = da2('DA2-D-08')
    const chart = chartOf(inputOf(v), settingsOf())
    const [a, b] = windowOn(v.window ?? 'firstMd', chart.dashas.vimshottari)
    const e = v.expected?.[0] as Da2Expected
    const r = dashaEnvelopeFrom(chart, { system: 'vimshottari', uncertaintySec: 0, depth: e.depth, startJdUt: a, endJdUt: b })
    expect(r.envelope.boundaries).toHaveLength(e.count)
    for (const x of r.envelope.boundaries) {
      expect(Object.is(x.shiftMinusDays, 0)).toBe(true)
      expect(Object.is(x.shiftPlusDays, 0)).toBe(true)
    }
    expect(Object.is(r.envelope.maxDevDays, 0)).toBe(true)
    expect(r.envelope.boundaries.every(({ pieces: ps }) => ps.length === 1 && Object.is(ps[0]?.[0], 0) && Object.is(ps[0]?.[1], 0))).toBe(true)
    for (const system of ['yogini', 'ashtottari', 'chara'] as const) {
      const t = chart.dashas[system]
      const env = dashaEnvelopeFrom(chart, { system, uncertaintySec: 0, depth: 2, startJdUt: t.jdBirthUt - 3650, endJdUt: t.jdBirthUt + 3650 }).envelope
      expect(env.boundaries.every((x) => Object.is(x.shiftMinusDays, 0) && Object.is(x.shiftPlusDays, 0))).toBe(true)
    }
  })

  it('DA2-D-09 unknownTime: INVALID_INPUT', () => {
    const v = da2('DA2-D-09')
    const req = { input: inputOf(v), settings: DEFAULT_CALC_SETTINGS, system: v.system, uncertaintySec: v.uncertaintySec, depth: 1 as const, startJdUt: 2447000, endJdUt: 2448000 }
    expect(() => dashaBoundaryEnvelope(req)).toThrow(expect.objectContaining({ code: v.refused, message: 'dashaBoundaryEnvelope: the birth time is unknown' }))
  })

  it('DA2-D-10 the time method at an anchor whose egress root rounds onto jd(e − 1): elapsed 1, a value, never a refusal', () => {
    const v = da2('DA2-D-10')
    const c = v.dumpCase
    if (c === undefined) throw new Error('DA2-D-10: no dump case')
    expect(v.deltaT).toBe('heldAtBirth')
    const e = v.expected?.[0] as Da2Expected
    const tol = v.toleranceDays ?? 0
    // the cross-check case as both dumps compute it: the chart at jd_ut with SE's ΔT fixed at delta_t
    withUserDeltaT(c.delta_t, () => {
      const chart = computeChartForInstant(c, settingsOf(v.settings), () => c.delta_t * 86400, { sensitivity: false })
      expect(chart.time.jdUt).toBe(c.jd_ut)
      const tree = chart.dashas[v.system]
      // the case exercises the rule: below the edge (Dhaniṣṭhā, 22) the egress root is not after jd(e − 1)
      const edge = e.edgesMs[0] as number
      const jdAnchor = chart.time.jdUt + (edge - 1) / MS
      const eph = seDashaEphemeris(chart.settings, placeGeo(chart.input.place))
      expect(siderealPosition(jdAnchor, 'Mo', chart.settings).lon).toBeLessThan((23 * 40) / 3)
      expect(moonCrossing(eph, (23 * 40) / 3, jdAnchor + 0.5)).toBeLessThanOrEqual(jdAnchor)
      const [a, b] = windowOn(v.window ?? 'firstMd', tree)
      const r = dashaEnvelopeFrom(chart, { system: v.system, uncertaintySec: v.uncertaintySec, depth: e.depth, startJdUt: a, endJdUt: b })
      expect(r.edgesMs).toEqual(e.edgesMs)
      expect(r.envelope.boundaries.map((x) => x.path)).toEqual(e.paths)
      for (const x of r.envelope.boundaries) {
        expect(Math.abs(x.shiftMinusDays - (e.shiftMinusDays as number)), `${x.path.join('/')} minus`).toBeLessThanOrEqual(tol)
        expect(Math.abs(x.shiftPlusDays - (e.shiftPlusDays as number)), `${x.path.join('/')} plus`).toBeLessThanOrEqual(tol)
      }
      expect(Math.abs(r.envelope.maxDevDays - (e.maxDevDays as number))).toBeLessThanOrEqual(tol)
      expectPieces(r, e.pieces, tol, v.id)
    })
  })

  it('DA2-O-DST the oracle\'s synthetic DST gap at an anniversary: the oStar candidates give both extremes', () => {
    const v = da2('DA2-O-DST')
    const zone = v.calendarZone
    if (zone === undefined) throw new Error('DA2-O-DST: no calendar zone')
    const input = inputOf(v)
    const settings = settingsOf(v.settings)
    const base = chartOf(input, settings)
    expect(Math.abs(base.time.jdUt - (v.jdUt as number))).toBeLessThan(1e-8)
    // the recorded fixed zone's birth millisecond is the synthetic zone's (offset 0 before the transition)
    expect(base.dashas.chara.calendarZone?.birthUtcMs).toBe(zone.birthUtcMs)
    const chart = withCalendarZone(base, zone, 0)
    expect(chart.dashas.chara.periods.slice(0, 2).map((p) => [p.key, p.startYearsFromBirth])).toEqual([
      [11, 0],
      [0, 10],
    ])
    expectCalendarVector(v, chart, (k) => withCalendarZone(chartOf(input, settings, k), zone, k))
  })

  it('DA2-D-11 a DST gap at an anniversary, New York: the minimum at the wall time leaving the gap, one piece', () => {
    const v = da2('DA2-D-11')
    const input = inputOf(v)
    const settings = settingsOf(v.settings)
    const chart = chartOf(input, settings)
    expect(Math.abs(chart.time.jdUt - (v.jdUt as number))).toBeLessThan(1e-8)
    expect(chart.dashas.chara.calendarZone).toEqual({ kind: 'iana', zone: 'America/New_York', birthUtcMs: v.birthUtcMs })
    expectCalendarVector(v, chart, (k) => chartOf(input, settings, k))
  })

  it('DA2-D-12 a DST overlap at an anniversary, New York: the birth\'s offset, then an hour later; one piece', () => {
    const v = da2('DA2-D-12')
    const input = inputOf(v)
    const settings = settingsOf(v.settings)
    const chart = chartOf(input, settings)
    expect(Math.abs(chart.time.jdUt - (v.jdUt as number))).toBeLessThan(1e-8)
    expect(chart.dashas.chara.calendarZone).toEqual({ kind: 'iana', zone: 'America/New_York', birthUtcMs: v.birthUtcMs })
    expectCalendarVector(v, chart, (k) => chartOf(input, settings, k))
  })

  it('DA2-D-13 the Lagna seed at U of hours: the counterpart by MD cycle and key path (§3.3), two pieces at 4 h, one at 6 h', () => {
    const v = da2('DA2-D-13')
    const chart = chartOf(inputOf(v), settingsOf(v.settings))
    const q = v.quotedLongitudes
    if (q === undefined) throw new Error('no quoted longitudes')
    const geo = placeGeo(chart.input.place)
    q.atMs.forEach((k, i) => expect(Math.abs(lagnaPosition(chart.time.jdUt + k / MS, geo, chart.settings).lon - (q.lon[i] as number)), `k=${k}`).toBeLessThan(1e-6))
    const tree = chart.dashas.vimshottari
    const [a, b] = windowOn(v.window ?? 'firstMd', tree)
    const tol = v.toleranceDays ?? 0
    for (const e of v.expected ?? []) {
      const u = e.uncertaintySec ?? v.uncertaintySec
      const r = dashaEnvelopeFrom(chart, { system: v.system, uncertaintySec: u, depth: e.depth, startJdUt: a, endJdUt: b })
      expect(r.edgesMs, `U=${u}`).toEqual(e.edgesMs)
      expect(r.envelope.boundaries.map((x) => x.path), `U=${u}`).toEqual(e.paths)
      const x = r.envelope.boundaries[0]
      if (x === undefined) throw new Error('no boundary')
      expect(Math.abs(x.shiftMinusDays - (e.shiftMinusDays as number)), `U=${u} minus`).toBeLessThanOrEqual(tol)
      expect(Math.abs(x.shiftPlusDays - (e.shiftPlusDays as number)), `U=${u} plus`).toBeLessThanOrEqual(tol)
      expect(Math.abs(r.envelope.maxDevDays - (e.maxDevDays as number)), `U=${u} maxDev`).toBeLessThanOrEqual(tol)
      expectPieces(r, e.pieces, tol, `${v.id} U=${u}`)
    }
  })

  it('DA2-D-14 the Moon seed passing the boundary\'s MD lord: Mercury–Saturn moves 120 years on, the Ketu boundaries do not', () => {
    const v = da2('DA2-D-14')
    const chart = chartOf(inputOf(v), settingsOf(v.settings))
    expect(Math.abs(chart.time.jdUt - (v.jdUt as number))).toBeLessThan(1e-8)
    const q = v.quotedLongitudes
    if (q === undefined) throw new Error('no quoted longitudes')
    q.atMs.forEach((k, i) => expect(Math.abs(siderealPosition(chart.time.jdUt + k / MS, 'Mo', chart.settings).lon - (q.lon[i] as number)), `k=${k}`).toBeLessThan(1e-6))
    const tree = chart.dashas.vimshottari
    const [a, b] = windowOn(v.window ?? 'firstMd', tree)
    const tol = v.toleranceDays ?? 0
    const e = v.expected?.[0] as Da2Expected
    const r = dashaEnvelopeFrom(chart, { system: v.system, uncertaintySec: v.uncertaintySec, depth: e.depth, startJdUt: a, endJdUt: b })
    expect(r.edgesMs).toEqual(e.edgesMs)
    expect(r.envelope.boundaries.map((x) => x.path)).toEqual(e.paths)
    expect(r.envelope.boundaries.map((x) => periodAt(chart, tree, x.path).key)).toEqual(e.keys)
    r.envelope.boundaries.forEach((x, i) => {
      expect(Math.abs(x.jdUt - (e.jdUt?.[i] as number)), `${i} jdUt`).toBeLessThan(1e-6)
      const [minus, plus] = e.shifts?.[i] as [number, number]
      expect(Math.abs(x.shiftMinusDays - minus), `${x.path.join('/')} minus`).toBeLessThanOrEqual(tol)
      expect(Math.abs(x.shiftPlusDays - plus), `${x.path.join('/')} plus`).toBeLessThanOrEqual(tol)
    })
    expect(Math.abs(r.envelope.maxDevDays - (e.maxDevDays as number))).toBeLessThanOrEqual(tol)
    expectPieces(r, e.pieces, tol, v.id)
  })
})

describe('DA2 checks that do not use §3.5 (IR-DA §3.7)', () => {
  /** The trial offsets every edge pair, ±U and 0 give (§3.5 K_b without E_cal) and `extra` (the E_cal edges the working names). */
  const candidates = (uMs: number, edgesMs: readonly number[], extra: readonly number[] = []): number[] =>
    [...new Set([-uMs, 0, uMs, ...edgesMs.flatMap((e) => [e - 1, e]), ...extra.flatMap((e) => [e - 1, e])])].sort((x, y) => x - y)

  interface Case {
    label: string
    input: ChartInput
    settings: CalcSettings
    system: DashaSystem
    window: WindowSpec
    depth: number
    /** U in seconds; 300 when absent. */
    uSec?: number
    extraEdges?: number[]
    /** The chart at trial offset k as the case reads it (DA2-O-DST: its Chara tree under the synthetic zone). */
    trial?: (k: number) => ChartResult
  }
  const d04 = { input: inputOf(da2('DA2-D-04')), system: 'chara' as const, window: { fromBirthDays: [0, 14610] as [number, number] }, depth: 1 }
  const calendar = (id: string, label: string): Case => {
    const v = da2(id)
    return { label: `${id} ${label}`, input: inputOf(v), settings: settingsOf(v.settings), system: v.system, window: v.window ?? 'firstMd', depth: 1, extraEdges: v.calEdgesMs }
  }
  const oDst = ((): Case => {
    const v = da2('DA2-O-DST')
    const zone = v.calendarZone
    if (zone === undefined) throw new Error('DA2-O-DST: no calendar zone')
    const c = calendar('DA2-O-DST', 'Chara calendarYear, a synthetic gap')
    return { ...c, trial: (k) => withCalendarZone(chartOf(c.input, c.settings, k), zone, k) }
  })()
  const d13 = da2('DA2-D-13')
  const lagnaSeed = (e: Da2Expected | undefined): Case => ({
    label: `DA2-D-13 Viṃśottarī Lagna seed, U = ${e?.uncertaintySec ?? NaN} s`,
    input: inputOf(d13),
    settings: settingsOf(d13.settings),
    system: 'vimshottari',
    window: 'firstMd',
    depth: 1,
    uSec: e?.uncertaintySec,
  })
  // 1987-08-23 07:38:00 IST at Chennai: the Lagna enters Virgo, where Ketu is, about 2 minutes later (DA2-D-04's day)
  const ketuInSeed: ChartInput = { ...d04.input, name: 'Chennai 1987-08-23 07:38 (the Lagna enters Ketu\'s sign)', dateTime: { ...d04.input.dateTime, hour: 7, minute: 38, second: 0 } }

  const CASES: Case[] = [
    { label: 'reference Viṃśottarī', input: stateInput('reference'), settings: settingsOf(), system: 'vimshottari', window: 'firstMd', depth: 2 },
    { label: 'reference Aṣṭottarī', input: stateInput('reference'), settings: settingsOf(), system: 'ashtottari', window: { fromBirthDays: [-3650, 36500] }, depth: 1 },
    // 26 years: Bhrāmarī (21.0 years) and Bhadrikā (25.0) have r_b 6 and 7, so past the jump their counterparts are a cycle earlier (s_b = −1)
    { label: 'DA2-D-03 Yoginī', input: inputOf(da2('DA2-D-03')), settings: settingsOf(), system: 'yogini', window: { fromBirthDays: [-2556.75, 9500] }, depth: 1 },
    { label: 'DA2-D-04 Chara', settings: settingsOf(), ...d04 },
    calendar('DA2-D-05', 'Chara calendarYear'),
    { label: 'reference Viṃśottarī, time method', input: stateInput('reference'), settings: settingsOf({ dasha: { dasha: { balanceMethod: 'time' } } }), system: 'vimshottari', window: 'firstMd', depth: 2 },
    { label: 'reference Aṣṭottarī, time method', input: stateInput('reference'), settings: settingsOf({ dasha: { dasha: { balanceMethod: 'time' } } }), system: 'ashtottari', window: { fromBirthDays: [-3650, 36500] }, depth: 1 },
    { label: 'reference Viṃśottarī, trueSolarSidereal', input: stateInput('reference'), settings: settingsOf({ dasha: { dasha: { yearLength: 'trueSolarSidereal' } } }), system: 'vimshottari', window: 'firstMd', depth: 2 },
    oDst,
    calendar('DA2-D-11', 'Chara calendarYear, the New York gap'),
    calendar('DA2-D-12', 'Chara calendarYear, the New York overlap'),
    lagnaSeed(d13.expected?.[0]),
    lagnaSeed(d13.expected?.[1]),
    { label: 'DA2-D-14 Viṃśottarī, the Moon passing Mercury', input: inputOf(da2('DA2-D-14')), settings: settingsOf(), system: 'vimshottari', window: { fromBirthDays: [-1095.75, 365.25] }, depth: 2 },
    // §7.2's Chara variants: the counterparts by cycle and key under each
    { label: 'DA2-D-04 Chara, core.nodes.type true', settings: settingsOf({ core: { nodes: { type: 'true' } } }), ...d04 },
    { label: 'DA2-D-04 Chara, chara.yearLength savana', settings: settingsOf({ dasha: { chara: { yearLength: 'savana' } } }), ...d04 },
    { label: 'DA2-D-04 Chara, chara.yearLength custom 360.25', settings: settingsOf({ dasha: { dasha: { customYearDays: 360.25 }, chara: { yearLength: 'custom' } } }), ...d04 },
    {
      label: 'DA2-D-04 Chara, chara.secondCycle repeatSame: the second cycle (maxAgeYears 150)',
      settings: settingsOf({ dasha: { dasha: { maxAgeYears: 150 }, chara: { secondCycle: 'repeatSame' } } }),
      ...d04,
      window: { fromBirthYears: [72.9, 90] },
    },
    { label: 'Chara, chara.ketuInSeedReverses true across the Lagna\'s Le/Vi edge (Ketu in Vi)', input: ketuInSeed, settings: settingsOf({ dasha: { chara: { ketuInSeedReverses: true } } }), system: 'chara', window: { fromBirthDays: [0, 14610] }, depth: 1 },
  ]

  for (const c of CASES) {
    it(`recomputed trial trees at ±U and both sides of every edge give the hull and each piece's ends within 1 s: ${c.label}`, () => {
      const trialAt = c.trial ?? ((k: number) => chartOf(c.input, c.settings, k))
      const chart = c.trial === undefined ? chartOf(c.input, c.settings) : c.trial(0)
      const tree = chart.dashas[c.system]
      const [a, b] = windowOn(c.window, tree)
      const uMs = (c.uSec ?? 300) * 1000
      const r = dashaEnvelopeFrom(chart, { system: c.system, uncertaintySec: uMs / 1000, depth: c.depth, startJdUt: a, endJdUt: b })
      expect(r.envelope.boundaries.length).toBeGreaterThan(0)
      const ks = candidates(uMs, r.edgesMs, c.extraEdges)
      const trials = new Map(ks.map((k) => [k, trialAt(k)]))
      r.envelope.boundaries.forEach((x) => {
        const p = periodAt(chart, tree, x.path)
        const at = `${c.label} ${x.path.join('/')}`
        const pieces = x.pieces
        const shifts = ks.map((k) => {
          const s = trialShift(trials.get(k) as ChartResult, c.system, p)
          if (s === null) throw new Error(`${at}: no counterpart at k=${k}`)
          // the counterpart lies in one piece
          expect(pieces.some(([lo, hi]) => s >= lo - SECOND && s <= hi + SECOND), `${at} k=${k} in a piece`).toBe(true)
          return s
        })
        expect(Math.abs(Math.min(...shifts) - x.shiftMinusDays), `${at} minus`).toBeLessThanOrEqual(SECOND)
        expect(Math.abs(Math.max(...shifts) - x.shiftPlusDays), `${at} plus`).toBeLessThanOrEqual(SECOND)
        for (const [lo, hi] of pieces) {
          expect(shifts.some((s) => Math.abs(s - lo) <= SECOND), `${at} piece [${lo}, ${hi}] lo reached`).toBe(true)
          expect(shifts.some((s) => Math.abs(s - hi) <= SECOND), `${at} piece [${lo}, ${hi}] hi reached`).toBe(true)
        }
      })
    })
  }

  it('chara.ketuInSeedReverses: the Lagna\'s Le/Vi edge is in E_struct, and across it the MD order is reversed', () => {
    const c = CASES.find((x) => x.label.startsWith('Chara, chara.ketuInSeedReverses'))
    if (c === undefined) throw new Error('no ketuInSeedReverses case')
    const chart = chartOf(c.input, c.settings)
    const tree = chart.dashas.chara
    const [a, b] = windowOn(c.window, tree)
    const r = dashaEnvelopeFrom(chart, { system: 'chara', uncertaintySec: 300, depth: 1, startJdUt: a, endJdUt: b })
    // SWE (pyswisseph, Lahiri, Placidus ascendant) at jd(k) for 1987-08-23 02:08:00 UTC, bisected on integer ms: the
    // Lagna is 149.99999844446825° at k = 119368 and 150.0000025994052° at 119369; Ketu (mean) is at 160.415° in Vi
    expect(r.edgesMs).toContain(119369)
    const before = chartOf(c.input, c.settings, 119368)
    const after = chartOf(c.input, c.settings, 119369)
    expect(before.lagna.lon).toBeLessThan(150)
    expect(after.lagna.lon).toBeGreaterThanOrEqual(150)
    expect(Math.floor(after.bodies.Ke.lon / 30)).toBe(5)
    // Le counts in one direction at e − 1; at e the seed is Vi, where Ketu is, and the setting reverses Vi's own direction
    const order = (t: ChartResult): DashaKey[] => t.dashas.chara.periods.slice(0, 12).map((p) => p.key)
    const step = (keys: DashaKey[]): number => ((((keys[1] as number) - (keys[0] as number)) % 12) + 12) % 12
    const plain = chartOf(c.input, settingsOf(), 119369)
    expect(order(before)[0]).toBe(4)
    expect(order(after)[0]).toBe(5)
    expect(order(plain)[0]).toBe(5)
    expect(new Set([step(order(after)), step(order(plain))])).toEqual(new Set([1, 11]))
  })

  it('seed sensitivity: within 2 % of U / 60 × |daysPerMinute| (linear years, no edge, U ≤ 3600 s)', () => {
    const chart = chartOf(stateInput('reference'), settingsOf())
    let checked = 0
    for (const system of ['vimshottari', 'yogini', 'ashtottari'] as const) {
      const tree = chart.dashas[system]
      const s = tree.seedSensitivity
      if (s === null || s === undefined) throw new Error(`${system}: no seed sensitivity`)
      for (const u of [60, 300, 3600]) {
        const md = tree.periods[0] as DashaPeriod
        const r = dashaEnvelopeFrom(chart, { system, uncertaintySec: u, depth: 1, startJdUt: md.startJdUt, endJdUt: md.endJdUt })
        if (r.edgesMs.length > 0) continue
        const want = (u / 60) * Math.abs(s.daysPerMinute)
        const x = r.envelope.boundaries[0]
        expect(Math.abs((x?.shiftPlusDays ?? NaN) - want) / want, `${system} U=${u} plus`).toBeLessThan(0.02)
        expect(Math.abs(-(x?.shiftMinusDays ?? NaN) - want) / want, `${system} U=${u} minus`).toBeLessThan(0.02)
        checked++
      }
    }
    expect(checked).toBeGreaterThanOrEqual(6)
  })

  it('50 seeded random offsets: at every boundary the trial tree\'s shift lies within one piece', () => {
    const rnd = mulberry32(0xda2)
    const labels = [
      'reference Viṃśottarī',
      'DA2-D-03 Yoginī',
      'DA2-D-04 Chara',
      'DA2-D-05 Chara calendarYear',
      'DA2-D-11 Chara calendarYear, the New York gap',
      'DA2-D-13 Viṃśottarī Lagna seed, U = 14400 s',
      'DA2-D-14 Viṃśottarī, the Moon passing Mercury',
    ]
    for (const label of labels) {
      const c = CASES.find((x) => x.label === label)
      if (c === undefined) throw new Error(`no case ${label}`)
      const chart = chartOf(c.input, c.settings)
      const tree = chart.dashas[c.system]
      const [a, b] = windowOn(c.window, tree)
      const uMs = (c.uSec ?? 300) * 1000
      const r = dashaEnvelopeFrom(chart, { system: c.system, uncertaintySec: uMs / 1000, depth: c.depth, startJdUt: a, endJdUt: b })
      expect(r.envelope.boundaries.length, label).toBeGreaterThan(0)
      const periods = r.envelope.boundaries.map((x) => periodAt(chart, tree, x.path))
      for (let i = 0; i < 50; i++) {
        const k = Math.round(-uMs + rnd() * 2 * uMs)
        const trial = chartOf(c.input, c.settings, k)
        periods.forEach((p, j) => {
          const s = trialShift(trial, c.system, p)
          if (s === null) throw new Error(`${c.label}: no counterpart of ${p.path.join('/')} at k=${k}`)
          expect((r.envelope.boundaries[j]?.pieces ?? []).some(([lo, hi]) => s >= lo - SECOND && s <= hi + SECOND), `${c.label} ${p.path.join('/')} k=${k}`).toBe(true)
        })
      }
    }
  })
})

/** The k in (from, to] where `f(k) ≥ 0` differs from `f(k − 1) ≥ 0`, by a scan of every ms (§3.5's sign changes). */
function signFlips(f: (k: number) => number, from: number, to: number): number[] {
  const out: number[] = []
  let prev = f(from) >= 0
  for (let k = from + 1; k <= to; k++) {
    const cur = f(k) >= 0
    if (cur !== prev) out.push(k)
    prev = cur
  }
  return out
}

/**
 * A synthetic sky for `charaEdges` and `charaSplits` (§3.5): every body fixed in its sign at speed +1°/day (no station,
 * both knrao comparisons false and fixed), except the bodies in `moving`; Ketu's speed is Rāhu's, as the engine's.
 */
function syntheticSky(moving: Partial<Record<PlanetId | 'As', { lon: (k: number) => number; speed?: (k: number) => number }>>): SkyAt {
  const fixed: Record<PlanetId | 'As', number> = { As: 100, Su: 15, Mo: 45, Ma: 70, Me: 105, Ju: 195, Ve: 225, Sa: 255, Ra: 285, Ke: 315 }
  const speed = (body: PlanetId, k: number): number => moving[body]?.speed?.(k) ?? 1
  return {
    lon: (body, k) => moving[body]?.lon(k) ?? fixed[body],
    speed: (body, k) => speed(body === 'Ke' ? 'Ra' : body, k),
  }
}

/**
 * §3.5's Chara classification at jd(k), from the engine's positions: the Lagna's sign and the nine signs, and the two
 * knrao degree comparisons `degInSign(Ma) > degInSign(Ke)`, `degInSign(Sa) > degInSign(Ra)`.
 */
function charaClassOf(chart: ChartResult, settings: CalcSettings): (k: number) => { signs: string; cmp: string } {
  const geo = placeGeo(chart.input.place)
  return (k) => {
    const jd = jdAtMs(chart.time.jdUt, k)
    const lon = (g: PlanetId): number => siderealPosition(jd, g, settings, geo).lon
    const deg = (g: PlanetId): number => lon(g) % 30
    return {
      signs: [Math.floor(lagnaPosition(jd, geo, settings).lon / 30), ...PLANET_IDS.map((g) => Math.floor(lon(g) / 30))].join(','),
      cmp: [deg('Ma') > deg('Ke'), deg('Sa') > deg('Ra')].join(','),
    }
  }
}

/** The Chara E_struct of `chart` over ±U: every edge changes the classification, and each changed minute of a 1-minute scan holds exactly one. */
function expectEdgesOnMinuteScan(chart: ChartResult, settings: CalcSettings, uMs: number): { edges: number[]; cls: (k: number) => { signs: string; cmp: string } } {
  const cls = charaClassOf(chart, settings)
  const key = (k: number): string => {
    const c = cls(k)
    return `${c.signs};${c.cmp}`
  }
  const tree = chart.dashas.chara
  const r = dashaEnvelopeFrom(chart, { system: 'chara', uncertaintySec: uMs / 1000, depth: 1, startJdUt: tree.jdBirthUt, endJdUt: tree.jdBirthUt + 3650 })
  const changed: [number, number][] = []
  let prev = key(-uMs)
  for (let k = -uMs + 60_000; k <= uMs; k += 60_000) {
    const c = key(k)
    if (c !== prev) changed.push([k - 60_000, k])
    prev = c
  }
  expect(changed.length).toBeGreaterThan(0)
  for (const [lo, hi] of changed) expect(r.edgesMs.filter((e) => e > lo && e <= hi), `(${lo}, ${hi}]`).toHaveLength(1)
  for (const e of r.edgesMs) {
    expect(key(e - 1), `edge ${e}`).not.toBe(key(e))
    expect(changed.some(([lo, hi]) => e > lo && e <= hi), `edge ${e} in a changed minute`).toBe(true)
  }
  return { edges: r.edgesMs, cls }
}

describe('§3.5 zone offsets and station splits', () => {
  it('the trial calendar maps on one ZoneClock are bit-identical to the trial trees\' own calendarYear models (DST, clock, fixed; 120 years)', () => {
    const zones: { label: string; zone: DashaCalendarZone; jdUt: number }[] = []
    for (const id of ['DA2-D-11', 'DA2-D-12']) {
      const v = da2(id)
      const chart = chartOf(inputOf(v), settingsOf(v.settings))
      const z = chart.dashas.chara.calendarZone
      if (z === undefined) throw new Error(`${id}: no calendar zone`)
      zones.push({ label: id, zone: z, jdUt: chart.time.jdUt })
      // without birthUtcMs: B = jd(k), u0 the nearest ms of jd(k)
      zones.push({ label: `${id} without birthUtcMs`, zone: { kind: 'iana', zone: 'America/New_York' }, jdUt: chart.time.jdUt })
    }
    const oDst = da2('DA2-O-DST')
    if (oDst.calendarZone === undefined) throw new Error('DA2-O-DST: no calendar zone')
    zones.push({ label: 'DA2-O-DST clock', zone: oDst.calendarZone, jdUt: oDst.jdUt as number })
    zones.push({ label: 'fixed −05:00', zone: { kind: 'fixed', offsetMinutes: -300, birthUtcMs: da2('DA2-D-11').birthUtcMs }, jdUt: da2('DA2-D-11').jdUt as number })
    const ks = [-21_600_000, -300_000, -1, 0, 1, 119_999, 120_000, 300_000, 3_599_999, 3_600_000, 21_600_000]
    const ys: number[] = []
    for (let y = -3; y <= 121; y += 0.25) ys.push(y)
    ys.push(-0.0000001, 10.999999999, 11.000000001)
    for (const { label, zone, jdUt } of zones) {
      const map = trialCalendarMap(zone, jdUt, new ZoneClock(zone))
      for (const k of ks) {
        const model = makeCalendarYearModel(jdAtMs(jdUt, k), zone.birthUtcMs === undefined ? zone : { ...zone, birthUtcMs: zone.birthUtcMs + k })
        for (const y of ys) expect(map(k, y), `${label} k=${k} y=${y}`).toBe(model.instant(y))
      }
    }
  })

  it('ZoneClock reads New York\'s transitions to the ms: offsets on both sides, and the transitions of a span', () => {
    const clock = new ZoneClock({ kind: 'iana', zone: 'America/New_York' })
    // 2016-03-13 07:00:00 UTC (02:00 EST → 03:00 EDT) and 2020-11-01 06:00:00 UTC (02:00 EDT → 01:00 EST)
    const spring = Date.UTC(2016, 2, 13, 7)
    const fall = Date.UTC(2020, 10, 1, 6)
    expect([clock.off(spring - 1), clock.off(spring)]).toEqual([-5 * 3_600_000, -4 * 3_600_000])
    expect([clock.off(fall - 1), clock.off(fall)]).toEqual([-4 * 3_600_000, -5 * 3_600_000])
    expect(clock.transitionsIn(spring - 86_400_000, spring + 86_400_000)).toEqual([{ at: spring, before: -18_000_000, after: -14_400_000 }])
    expect(clock.transitionsIn(spring - 1, spring - 1)).toEqual([])
    expect(clock.transitionsIn(spring - 1, spring).map((t) => t.at)).toEqual([spring])
    expect(clock.transitionsIn(spring, spring + 3_600_000)).toEqual([])
  })

  it('Chara knrao where Saturn\'s speed crosses the mean node\'s within ±U: each edge is a sign change of a 1-minute scan, one per changed minute', () => {
    // SWE (pyswisseph, Lahiri, mean node): Saturn's speed equals the mean node's, −0.052992°/day, at JD 2450695.4588737497
    // (1997-09-03 23:00:47 UT; Saturn 355.62° in Pi, Rāhu 146.21° in Le); this birth is that instant in IST at Chennai.
    // Neither knrao comparison flips within ±6 h here, so every edge is a change of the signs: this chart shows that the
    // split at the speed crossing adds no edge; the split itself is shown on a synthetic sky below.
    const place = inputOf(da2('DA2-D-04')).place
    const input: ChartInput = { name: 'Chennai 1997-09-04 04:30:47 (Saturn as fast as the mean node)', dateTime: { year: 1997, month: 9, day: 4, hour: 4, minute: 30, second: 47 }, place, timeMode: 'zone', offsetChoice: null }
    const settings = settingsOf()
    expect(settings.dasha.chara.variant).toBe('knrao')
    const chart = chartOf(input, settings)
    const uMs = 21_600_000
    const geo = placeGeo(place)
    const jd = (k: number): number => jdAtMs(chart.time.jdUt, k)
    const speedGap = (k: number): number => siderealPosition(jd(k), 'Sa', settings, geo).speedLon - siderealPosition(jd(k), 'Ra', settings, geo).speedLon
    expect(speedGap(-uMs) * speedGap(uMs)).toBeLessThan(0)
    const { edges, cls } = expectEdgesOnMinuteScan(chart, settings, uMs)
    for (const e of edges) expect(cls(e - 1).cmp, `edge ${e}`).toBe(cls(e).cmp)
  })

  it('Chara knrao where Mars\'s degree passes Ketu\'s within ±U: the comparison edge is in E_struct at SWE\'s instant, and every edge is a change of a 1-minute scan', () => {
    // SWE (pyswisseph, Lahiri, mean node; derived, the working in IR-DA §9 item 2): degInSign(Ma) = degInSign(Ke) =
    // 10.734745° (Mars 310.734745° in Aq, Ketu 280.734745° in Cp) at JD 2451553.5424004770 (2000-01-10 01:01:03.4 UT),
    // Mars gaining 0.828°/day on Ketu; no other sign of Mars or Ketu changes within ±6 h. This birth is 28.9 minutes later.
    const place = inputOf(da2('DA2-D-04')).place
    const input: ChartInput = { name: 'Chennai 2000-01-10 07:00 (Mars past Ketu in degree)', dateTime: { year: 2000, month: 1, day: 10, hour: 7, minute: 0, second: 0 }, place, timeMode: 'zone', offsetChoice: null }
    const settings = settingsOf()
    expect(settings.dasha.chara.variant).toBe('knrao')
    const chart = chartOf(input, settings)
    const uMs = 21_600_000
    const { edges, cls } = expectEdgesOnMinuteScan(chart, settings, uMs)
    const flips = edges.filter((e) => cls(e - 1).cmp !== cls(e).cmp)
    expect(flips).toHaveLength(1)
    const e = flips[0] as number
    expect(cls(e - 1).signs).toBe(cls(e).signs)
    // Mars passes Ketu in degree (false to true); Saturn against Rāhu is unchanged
    const [ma0, sa0] = cls(e - 1).cmp.split(',')
    const [ma1, sa1] = cls(e).cmp.split(',')
    expect([ma0, ma1, sa1]).toEqual(['false', 'true', sa0])
    const kSwe = (2451553.542400477 - chart.time.jdUt) * MS
    expect(Math.abs(e - kSwe)).toBeLessThan(1000)
  })

  it('charaEdges on a synthetic sky: a knrao comparison that flips twice within one 10-minute cell is found through the split where the two speeds are equal', () => {
    // Saturn's degree dips below Rāhu's on (k0 − 200000, k0 + 200000) only, both flips inside the cell (1200000, 1800000];
    // their speeds are equal at k0 alone, and neither stations (Saturn's speed stays within −0.053 ± 0.01°/day).
    const uMs = 21_600_000
    const k0 = 1_500_000
    const c = 2.5e-18
    const sky = syntheticSky({
      Ra: { lon: (k) => 145.5 - (0.053 * k) / MS, speed: () => -0.053 },
      Sa: { lon: (k) => 355.5 - (0.053 * k) / MS + c * (k - k0) ** 2 - 1e-7, speed: (k) => -0.053 + 2 * c * (k - k0) * MS },
    })
    expect(charaSplits(sky.speed, uMs, false, true)).toEqual(signFlips((k) => sky.speed('Sa', k) - sky.speed('Ra', k), 0, 3_600_000))
    expect(charaSplits(sky.speed, uMs, false, true)).toEqual([k0])
    expect(charaSplits(sky.speed, uMs, false, false)).toEqual([])
    const saPastRa = (k: number): boolean => splitLongitude(sky.lon('Sa', k)).deg > splitLongitude(sky.lon('Ra', k)).deg
    const flips = signFlips((k) => (saPastRa(k) ? 1 : -1), 1_200_000, 1_800_000)
    expect(flips).toHaveLength(2)
    // the cell's two ends agree, so only the split at k0 lets the search see the flips; elsewhere the comparison is fixed
    expect(saPastRa(1_200_000)).toBe(saPastRa(1_800_000))
    expect(charaEdges(sky, settingsOf(), uMs)).toEqual(flips)
  })

  it('charaEdges on a synthetic sky: a true node\'s two stations 30 minutes apart are found at the 10-minute step, and the cusp it crosses on both sides of its first station, inside one 10-minute cell, is found', () => {
    // Rāhu = 150° + p(k − m), p(τ) = A (w² τ − τ³ / 3) + C: its speed A (w² − τ²) is positive only between the stations
    // m ∓ w (900000 and 2700000 ms, one clock hour's cell; on the ms grid 900000 and 2700001, as a speed of exactly 0 is
    // not retrograde, §3.5), and it is below the Le/Vi cusp near 800000..1000000, on both sides of the first station
    // (one 10-minute cell), and again from about 3600000. Mars's speed equals Rāhu's at m ∓ 680000 (the knrao difference).
    // Ketu is held in Aquarius so that each edge is Rāhu's alone.
    const uMs = 21_600_000
    const m = 1_800_000
    const w = 900_000
    const A = 1e-22
    const C = (2 / 3) * A * w ** 3 - A * w * 1e10
    const sky = syntheticSky({
      Ra: { lon: (k) => 150 + A * (w * w * (k - m) - (k - m) ** 3 / 3) + C, speed: (k) => A * (w * w - (k - m) ** 2) * MS },
      Ma: { lon: () => 70, speed: () => 0.003 },
    })
    const stations = signFlips((k) => sky.speed('Ra', k), 0, 3_600_000)
    expect(stations).toEqual([900_000, 2_700_001])
    const gap = signFlips((k) => sky.speed('Ma', k) - sky.speed('Ke', k), 0, 3_600_000)
    expect(gap).toHaveLength(2)
    expect(charaSplits(sky.speed, uMs, true, false)).toEqual(stations)
    expect(charaSplits(sky.speed, uMs, true, true)).toEqual([...stations, ...gap].sort((x, y) => x - y))
    // at an hourly step (the mean node's) neither pair is seen: the premise of the 10-minute step (§3.5)
    expect(charaSplits(sky.speed, uMs, false, true)).toEqual([])
    const sign = (k: number): number => splitLongitude(sky.lon('Ra', k)).sign
    const edges = signFlips((k) => (sign(k) === 5 ? 1 : -1), 0, 4_000_000)
    expect(edges).toHaveLength(3)
    expect(edges.slice(0, 2).every((e) => e > 600_000 && e <= 1_200_000)).toBe(true)
    // Rāhu falls monotonically before the first station and after the second, so no edge lies outside (0, 4000000]
    expect([sign(-uMs), sign(4_000_000)]).toEqual([sign(0), sign(uMs)])
    const bphs = { dasha: { chara: { variant: 'bphs' as const } } }
    expect(charaEdges(sky, settingsOf({ ...bphs, core: { nodes: { type: 'true' } } }), uMs)).toEqual(edges)
    expect(charaEdges(sky, settingsOf(bphs), uMs)).toEqual(edges.slice(2))
  })

  it('signChanges finds two sign changes 30 minutes apart at a 10-minute step, each at the first ms of the new sign', () => {
    // a synthetic speed, negative on [1000000, 2800000) only
    const f = (k: number): number => (k >= 1_000_000 && k < 2_800_000 ? -1 : 1)
    expect(signChanges(f, 21_600_000, 600_000)).toEqual([1_000_000, 2_800_000])
    // an hourly step does not see them: the premise the 10-minute step for the true node rests on (§3.5)
    expect(signChanges(f, 21_600_000, 3_600_000)).toEqual([])
  })
})

describe('DA2 requests', () => {
  it('the bench request of IC §14 line 17 answers: Viṃśottarī, U 300 s, depth 3, the MD containing t₀', () => {
    const input = stateInput('reference')
    const chart = chartOf(input, DEFAULT_CALC_SETTINGS)
    const md = chart.dashas.vimshottari.periods.find((p) => p.startJdUt <= chart.time.jdUt && chart.time.jdUt < p.endJdUt) as DashaPeriod
    const req = { input, settings: DEFAULT_CALC_SETTINGS, system: 'vimshottari' as const, uncertaintySec: 300, depth: 3 as const, startJdUt: md.startJdUt, endJdUt: md.endJdUt }
    const env = dashaBoundaryEnvelope(req)
    expect(env).toEqual(dashaEnvelopeFrom(chart, req).envelope)
    expect(env.boundaries).toHaveLength(91)
  })

  it('every system at depths 1..3 answers on the reference chart, U = 6 h: boundaries in pre-order inside the window, level = path length', () => {
    const chart = chartOf(stateInput('reference'), DEFAULT_CALC_SETTINGS)
    const jd = chart.time.jdUt
    const [a, b] = [jd - 21 * 365.25, jd + 99 * 365.25]
    for (const system of ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const) {
      const tree = chart.dashas[system]
      for (const depth of [1, 2, 3] as const) {
        const at = `${system} depth ${depth}`
        const r = dashaEnvelopeFrom(chart, { system, uncertaintySec: 21600, depth, startJdUt: a, endJdUt: b })
        const bs = r.envelope.boundaries
        expect(bs.length, at).toBeGreaterThan(0)
        // §3.2: every level up to min(depth, maxLevels) is present
        expect(Math.max(...bs.map((x) => x.level)), at).toBe(Math.min(depth, tree.maxLevels))
        bs.forEach((x, i) => {
          expect(x.level, at).toBe(x.path.length)
          expect(x.shiftMinusDays, at).toBeLessThanOrEqual(0)
          expect(x.shiftPlusDays, at).toBeGreaterThanOrEqual(0)
          expect(x.jdUt >= a && x.jdUt < b, at).toBe(true)
          // depth-first pre-order: ascending jdUt, ties by ascending level
          const prev = bs[i - 1]
          if (prev !== undefined) expect(prev.jdUt < x.jdUt || (prev.jdUt === x.jdUt && prev.level < x.level), `${at} ${x.path.join('/')}`).toBe(true)
        })
        expectPieceShape(r, at)
        expect(r.edgesMs.every((e) => e > -21_600_000 && e <= 21_600_000), at).toBe(true)
        expect(r.edgesMs, at).toEqual([...r.edgesMs].sort((p, q) => p - q))
      }
    }
  })

  it('DATE_OUT_OF_RANGE when a trial instant leaves the ephemeris; CANCELLED on an aborted signal', () => {
    // A chart computes only some days inside the ephemeris (its panchanga searches reach further than U's 6 hours), so
    // the refusal is shown on the reference chart's tree moved to 0.1 d after the range's first instant.
    const chart = chartOf(stateInput('reference'), DEFAULT_CALC_SETTINGS)
    const t = { ...chart.dashas.vimshottari, jdBirthUt: JD_UT_MIN + 0.1 }
    const moved: ChartResult = { ...chart, dashas: { ...chart.dashas, vimshottari: t } }
    expect(() => dashaEnvelopeFrom(moved, { system: 'vimshottari', uncertaintySec: 21600, depth: 1, startJdUt: t.jdBirthUt, endJdUt: t.jdBirthUt + 3650 })).toThrow(
      expect.objectContaining({ code: 'DATE_OUT_OF_RANGE' }),
    )
    const input = stateInput('reference')
    const req = { input, settings: DEFAULT_CALC_SETTINGS, system: 'vimshottari' as const, uncertaintySec: 300, depth: 1 as const, startJdUt: 2447000, endJdUt: 2448000 }
    expect(() => dashaBoundaryEnvelope(req, { signal: { aborted: true } })).toThrow(expect.objectContaining({ code: 'CANCELLED' }))
  })
})

// ---------------------------------------------------------------------------------------------------
// DA3
// ---------------------------------------------------------------------------------------------------

/** A tree for the pure seam: computeDashas with the vector's Moon (the other longitudes do not enter Viṃśottarī). */
function seamTree(v: Da3Vector, jd: number): { tree: DashaTree; settings: CalcSettings } {
  const settings = settingsOf(v.settings)
  if (v.charaChart !== undefined) {
    const planets = {} as CharaChart['planets']
    for (const p of PLANET_IDS) {
      const [sign, deg] = v.charaChart.planets[p]
      ;(planets as Record<PlanetId, { sign: number; deg: number }>)[p] = { sign, deg }
    }
    const cc: CharaChart = { lagnaSign: v.charaChart.lagnaSign, planets }
    return { tree: chara({ jdBirthUt: jd, lagnaLon: cc.lagnaSign * 30 + 1, chart: cc }, settings), settings }
  }
  const lons = Object.fromEntries(PLANET_IDS.map((p) => [p, 100])) as Record<PlanetId, number>
  lons.Mo = v.moonLon as number
  return { tree: computeDashas({ jdBirthUt: jd, lagnaLon: 10, lons }, settings).vimshottari, settings }
}

const seamExpand = (tree: DashaTree, settings: CalcSettings) => (parent: DashaPeriod) => expandDasha({ parent, depth: 1, jdBirthUt: tree.jdBirthUt, settings })

function expectPeriods(got: DashaPeriod[], want: Da3Period[], tree: DashaTree, label: string, tolS = 0): void {
  expect(got.map((p) => p.key), `${label} keys`).toEqual(want.map((w) => w.key))
  got.forEach((p, i) => {
    const w = want[i] as Da3Period
    const l = `${label} ${String(w.key)}`
    if (w.fromBirthDays !== undefined) {
      expect(p.startJdUt - tree.jdBirthUt, `${l} start`).toBeCloseTo(w.fromBirthDays[0], 6)
      expect(p.endJdUt - tree.jdBirthUt, `${l} end`).toBeCloseTo(w.fromBirthDays[1], 6)
    }
    if (w.utc !== undefined) {
      expectInstant(p.startJdUt, w.utc[0], tolS)
      expectInstant(p.endJdUt, w.utc[1], tolS)
    }
    if (w.years !== undefined) expect([p.startYearsFromBirth, p.endYearsFromBirth], `${l} years`).toEqual(w.years)
    expect(p.zeroLength === true, `${l} zeroLength`).toBe(w.zeroLength === true)
    if (w.children !== undefined) expectPeriods(p.children ?? [], w.children, tree, l, tolS)
    else expect(p.children, `${l} children`).toBeUndefined()
  })
}

describe('DA3 vectors (IR-DA §8.4)', () => {
  it('DA3-T-01 PVR §16.3 antardaśā lengths through the pure seam', () => {
    const v = da3('DA3-T-01')
    const J = 2451545.0
    const { tree, settings } = seamTree(v, J)
    const [a, b] = windowOn(v.window, tree)
    expectPeriods(windowOf(tree, a, b, v.depth, seamExpand(tree, settings)), v.expected, tree, v.id)
  })

  it('DA3-D-01 Ex50: the Mars MD and its three ADs in 2000-01-01 … 2000-07-01', () => {
    const v = da3('DA3-D-01')
    const { tree, settings } = seamTree(v, v.jdBirthUt as number)
    const [a, b] = windowOn(v.window, tree)
    expect(a).toBe(jdOf('2000-01-01'))
    expectPeriods(windowOf(tree, a, b, v.depth, seamExpand(tree, settings)), v.expected, tree, v.id, v.toleranceSeconds)
  })

  it('DA3-T-02 the zero-length Vi MD of the Amitabh chart is returned at its instant', () => {
    const v = da3('DA3-T-02')
    const { tree, settings } = seamTree(v, v.jdBirthUt as number)
    const [a, b] = windowOn(v.window, tree)
    expectPeriods(windowOf(tree, a, b, v.depth, seamExpand(tree, settings)), v.expected, tree, v.id)
  })

  it('DA3-D-02 a window before the first MD returns []', () => {
    const chart = chartOf(stateInput('reference'), DEFAULT_CALC_SETTINGS)
    for (const system of ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const) {
      const first = chart.dashas[system].periods[0] as DashaPeriod
      expect(dashaWindowFrom(chart, system, first.startJdUt - 1000, first.startJdUt, 3)).toEqual([])
      const last = chart.dashas[system].periods.at(-1) as DashaPeriod
      expect(dashaWindowFrom(chart, system, last.endJdUt, last.endJdUt + 1000, 3)).toEqual([])
    }
  })

  it('DA3-D-03 Chara with chara.levels 2 and depth 5 returns MDs and ADs only', () => {
    const chart = chartOf(stateInput('reference'), DEFAULT_CALC_SETTINGS)
    const jd = chart.time.jdUt
    const out = dashaWindowFrom(chart, 'chara', jd, jd + 3650, 5)
    expect(out.length).toBeGreaterThan(0)
    for (const md of out) {
      expect(md.children?.length).toBeGreaterThan(0)
      for (const ad of md.children ?? []) expect(ad.children).toBeUndefined()
    }
  })

  it('DA3-D-04 unknownTime: INVALID_INPUT', () => {
    const req = { input: stateInput('unknownTime'), settings: DEFAULT_CALC_SETTINGS, system: 'vimshottari' as const, startJdUt: 2447000, endJdUt: 2448000, depth: 3 }
    expect(() => expandDashaWindow(req)).toThrow(expect.objectContaining({ code: 'INVALID_INPUT', message: 'expandDashaWindow: the birth time is unknown' }))
  })
})

/** §9 item 2: the expected window from `expandDasha` on each MD that meets it (the whole subtree, then filtered). */
function unionOfExpand(chart: ChartResult, system: DashaSystem, a: number, b: number, depth: number): DashaPeriod[] {
  const tree = chart.dashas[system]
  const d = Math.min(depth, tree.maxLevels)
  const geo = placeGeo(chart.input.place)
  const eph = seDashaEphemeris(chart.settings, geo)
  const prune = (p: DashaPeriod): DashaPeriod => {
    const { children, ...rest } = p
    const out: DashaPeriod = { ...rest }
    if (p.level < d) out.children = (children ?? []).filter((c) => meetsWindow(c, a, b)).map(prune)
    return out
  }
  return tree.periods
    .filter((md) => meetsWindow(md, a, b))
    .map((md) => {
      const { children: _c, ...rest } = md
      const full: DashaPeriod = { ...rest }
      if (d > 1) full.children = expandDasha({ parent: md, depth: d - 1, jdBirthUt: tree.jdBirthUt, settings: chart.settings, geo, calendarZone: tree.calendarZone }, eph)
      return prune(full)
    })
}

describe('DA3 against expandDasha (IR-DA §9 item 2)', () => {
  const chart = chartOf(stateInput('reference'), DEFAULT_CALC_SETTINGS)
  const jd = chart.time.jdUt
  const WINDOWS: [string, number, number][] = [
    ['three years from the birth', jd, jd + 1095.75],
    ['before and across the birth', jd - 4000, jd + 200],
    ['120 years', jd, jd + 120 * 365.25],
  ]
  for (const system of ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const) {
    it(`${system}: every depth 1..d (the 120-year window to depth 3, IC §14 line 19) equals the union of expandDasha calls, bit-identical`, () => {
      const maxLevels = chart.dashas[system].maxLevels
      for (const [label, a, b] of WINDOWS) {
        for (let depth = 1; depth <= Math.min(maxLevels, label === '120 years' ? 3 : 5); depth++) {
          expect(dashaWindowFrom(chart, system, a, b, depth), `${system} ${label} depth ${depth}`).toStrictEqual(unionOfExpand(chart, system, a, b, depth))
        }
      }
    })
  }

  it('a returned period of level < d always has children; the request equals the pure function on its chart', () => {
    const out = expandDashaWindow({ input: stateInput('reference'), settings: DEFAULT_CALC_SETTINGS, system: 'vimshottari', startJdUt: jd, endJdUt: jd + 1095.75, depth: 3 })
    expect(out).toStrictEqual(dashaWindowFrom(chart, 'vimshottari', jd, jd + 1095.75, 3))
    const walk = (ps: DashaPeriod[]): void => {
      for (const p of ps) {
        if (p.level < 3) {
          expect(p.children?.length).toBeGreaterThan(0)
          walk(p.children ?? [])
        } else expect(p.children).toBeUndefined()
      }
    }
    walk(out)
  })

  it('a cancelled signal aborts', () => {
    expect(() => dashaWindowFrom(chart, 'vimshottari', jd, jd + 1095.75, 3, { aborted: true })).toThrow(expect.objectContaining({ code: 'CANCELLED' }))
    const req = { input: stateInput('reference'), settings: DEFAULT_CALC_SETTINGS, system: 'vimshottari' as const, startJdUt: jd, endJdUt: jd + 10, depth: 3 }
    expect(() => expandDashaWindow(req, { signal: { aborted: true } })).toThrow(expect.objectContaining({ code: 'CANCELLED' }))
  })
})
