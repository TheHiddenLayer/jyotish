/**
 * docs/spec/redesign/IR-SKY.md §3.2, §9.2: the ephemeris evaluations of Rāhu's series. With the true node each sample
 * takes its central difference from the longitudes at t ± 1/8 d; on the topocentric grid (h = 1/4) the upper end of one
 * sample's difference is the lower end of the next one's, bit for bit, and is evaluated once, so n samples take 2n + 1
 * evaluations, not 3n. The speeds themselves are checked bit for bit in series.test.ts (§7.1 item 2). And §3.5, §9.1
 * line 6, §9.2: the evaluations of `sense`, which line 6's budget relies on. Its own file: it wraps the ephemeris
 * module's `siderealPosition` to count the calls.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { BodySeries, CalcSettings, PlanetId, Place, TransitSeries } from '@shared/types'
import { initEphemeris, siderealPosition } from '@engine/ephemeris'
import { transitSeries } from '@engine/series'
import { settingsOf } from '../transits/helpers'

vi.mock('@engine/ephemeris', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@engine/ephemeris')>()
  return { ...mod, siderealPosition: vi.fn(mod.siderealPosition) }
})

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const DELHI: Place = { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' }
const S = 2460676.5

/** `transitSeries` of `bodies` over [start, end] at New Delhi, with the calls to `siderealPosition` it made. */
function counted(settings: CalcSettings, bodies: PlanetId[], start: number, end: number, elongation = false) {
  vi.mocked(siderealPosition).mockClear()
  const r: TransitSeries = transitSeries({
    input: { name: 'Series test chart', dateTime: { year: 1990, month: 6, day: 15, hour: 9, minute: 30, second: 0 }, place: DELHI, timeMode: 'zone' },
    settings,
    bodies,
    startJdUt: start,
    endJdUt: end,
    elongation,
  })
  return { r, calls: [...vi.mocked(siderealPosition).mock.calls] }
}

/** The calls to `siderealPosition` and the sample count of Rāhu's one-patch series over [S, S + days]. */
function countRahu(settings: CalcSettings, days: number): { calls: number; n: number } {
  const { r, calls } = counted(settings, ['Ra'], S, S + days)
  const patches = r.series[0]!.patches
  expect(patches.length).toBe(1)
  return { calls: calls.length, n: patches[0]!.n }
}

describe('the evaluations of Rāhu’s series (IR-SKY §3.2, §9.2)', () => {
  it('topocentric, true node: n samples take 2n + 1 evaluations (each midpoint between two samples once)', () => {
    const { calls, n } = countRahu(settingsOf({ 'core.positions.topocentric': true, 'core.nodes.type': 'true' }), 30)
    expect(n).toBe(121)
    expect(calls).toBe(2 * n + 1)
  })

  it('geocentric, true node: n samples take 3n (t ± 1/8 d never meets a neighbour on the 1-d grid)', () => {
    const { calls, n } = countRahu(settingsOf({ 'core.nodes.type': 'true' }), 30)
    expect(n).toBe(32)
    expect(calls).toBe(3 * n)
  })

  it('mean node, either basis: one evaluation per sample', () => {
    for (const topocentric of [false, true]) {
      const { calls, n } = countRahu(settingsOf({ 'core.positions.topocentric': topocentric }), 30)
      expect(calls, `topocentric ${topocentric}`).toBe(n)
    }
  })
})

/**
 * §3.5: `sense` reads r at the step-1 instants from the elongation samples under geocentric positions, and evaluates it
 * there under topocentric positions, B's geocentric speed first and then the Sun's, which the request evaluates once per
 * instant for every body; a turn costs 27 halvings of 2 geocentric calls (1 day to 1 ms). Counted against the same
 * request without `elongation`, whose samples are the same calls; the Sun is among the bodies, so its samples are too.
 */
describe('the evaluations of `sense` (IR-SKY §3.5, §9.1 line 6, §9.2)', () => {
  const GEO = settingsOf({})
  const TOPO = settingsOf({ 'core.positions.topocentric': true })
  /** The geocentric calls of a request (under topocentric settings, those of `sense` alone). */
  const geocentricOf = (calls: ReturnType<typeof counted>['calls']) => calls.filter((c) => !c[2].core.positions.topocentric)
  /** The step-1 instants of [start, end] inside the range (§2.1): the integers from floor(start) to ceil(end). */
  const stepOne = (start: number, end: number): number => Math.ceil(end) - Math.floor(start) + 1
  const turnsOf = (r: TransitSeries): number => (r.elongation ?? []).reduce((a, e) => a + (e.sense?.turns.length ?? 0), 0)
  /** The sample instants of a series (§2.1: `t0 + j·stepDays`). */
  const instantsOf = (x: BodySeries): number[] => x.patches.flatMap((p) => Array.from({ length: p.n }, (_, j) => p.t0 + j * p.stepDays))
  /**
   * Under topocentric settings the Moon's elongation reads the Sun at the Moon's own instants (step 1/16, §3.3, §3.5):
   * one topocentric call at each instant the Sun's series does not hold. These are the only topocentric calls that
   * `elongation` adds.
   */
  const moonSunCalls = (r: TransitSeries): number => {
    const sun = new Set(instantsOf(r.series.find((x) => x.body === 'Su')!))
    return new Set(instantsOf(r.series.find((x) => x.body === 'Mo')!).filter((t) => !sun.has(t))).size
  }
  const FOUR: PlanetId[] = ['Su', 'Mo', 'Ma', 'Ju', 'Sa']
  /** SU1-GE-01 (IR-SU §7.3): Mercury's greatest elongation east on 2026-02-19, inside [2026-02-16 0h UT, + 8.3 d]. */
  const GE01: [number, number] = [2461087.5, 2461087.5 + 8.3]

  it('geocentric: Mo, Ma, Ju and Sa cost no evaluation (r is the eRate samples, and they never turn)', () => {
    const without = counted(GEO, FOUR, S, S + 30)
    const withSense = counted(GEO, FOUR, S, S + 30, true)
    expect(turnsOf(withSense.r)).toBe(0)
    expect(withSense.r.elongation?.map((e) => [e.body, e.sense?.atStart])).toEqual([['Mo', 'east'], ['Ma', 'west'], ['Ju', 'west'], ['Sa', 'west']])
    expect(withSense.calls.length).toBe(without.calls.length)
  })

  it('topocentric: the four cost one geocentric call each per step-1 instant and the Sun one, shared (5·n₁, not 8·n₁)', () => {
    const n1 = stepOne(S, S + 30)
    expect(n1).toBe(32)
    const without = counted(TOPO, FOUR, S, S + 30)
    const withSense = counted(TOPO, FOUR, S, S + 30, true)
    expect(turnsOf(withSense.r)).toBe(0)
    const geo = geocentricOf(withSense.calls)
    expect(geocentricOf(without.calls).length).toBe(0)
    expect(withSense.calls.length - geo.length).toBe(without.calls.length + moonSunCalls(withSense.r))
    expect(geo.length).toBe(5 * n1)
    for (const b of FOUR) expect(geo.filter((c) => c[1] === b).length, b).toBe(n1)
    expect(new Set(geo.filter((c) => c[1] === 'Su').map((c) => c[0])).size).toBe(n1)
    // r is geocentric under every setting (IR-SU §4.1), so the shared Sun leaves every sense as under geocentric settings
    expect(withSense.r.elongation?.map((e) => e.sense)).toEqual(counted(GEO, FOUR, S, S + 30, true).r.elongation?.map((e) => e.sense))
  })

  it('a turn of Mercury costs 54 geocentric calls; all nine under topocentric settings 7·n₁ + 54', () => {
    const geoWithout = counted(GEO, ['Su', 'Me'], ...GE01)
    const geoWith = counted(GEO, ['Su', 'Me'], ...GE01, true)
    expect(turnsOf(geoWith.r)).toBe(1)
    expect(geoWith.calls.length - geoWithout.calls.length).toBe(54)
    const nine: PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
    const n1 = stepOne(...GE01)
    expect(n1).toBe(10)
    const without = counted(TOPO, nine, ...GE01)
    const withSense = counted(TOPO, nine, ...GE01, true)
    expect(turnsOf(withSense.r)).toBe(1)
    const geo = geocentricOf(withSense.calls)
    expect(geocentricOf(without.calls).length).toBe(0)
    expect(withSense.calls.length - geo.length).toBe(without.calls.length + moonSunCalls(withSense.r))
    expect(geo.length).toBe(7 * n1 + 54)
    const sun = geo.filter((c) => c[1] === 'Su').map((c) => c[0])
    expect(new Set(sun).size).toBe(sun.length)
    expect(withSense.r.elongation?.map((e) => e.sense)).toEqual(counted(GEO, nine, ...GE01, true).r.elongation?.map((e) => e.sense))
  })
})
