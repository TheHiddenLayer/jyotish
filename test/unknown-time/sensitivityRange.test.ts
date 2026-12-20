/**
 * UT-13 T14 (docs/spec/unknown-time.md UT-6.5, SCOPE ruling C145): each daśā seed candidate's `sensitivityRange` is the
 * least and the greatest seed sensitivity (dashas §1.8 `daysPerMinute`) of a birth anywhere in its span.
 * - The §6.5 vector (New Delhi 2025-10-08, the place of E15-V02) within 1e-5 d per minute, and a known-time chart's
 *   sensitivity at instants of a span equal to this file's read there.
 * - On that day and on seeded random charts under each linear year, both balance methods, `bphs28Abhijit` and a
 *   topocentric Moon: lo ≤ sens(t) ≤ hi at 1441 instants of each read span (its ends included), and lo and hi equal
 *   the extremes found on that denser grid (each key change bisected, each extreme refined), each within the jumps of
 *   SE's Moon speed (UT-6.5 "Precision": 4e-8 °/d geocentric, 8e-3 °/d topocentric, times |∂sens/∂λdot|).
 * - Null under `calendarYear` and `trueSolarSidereal`.
 * Count: E15_T14_CASES (default two cases per settings variant).
 */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, DashaSeedCandidate, DashaTree, DeepPartial, GeoPosition, JdUt, PlanetId } from '@shared/types'
import { computeChart } from '@engine/index'
import { ashtottari } from '@engine/dasha/ashtottari'
import { seDashaEphemeris } from '@engine/dasha/ephemerisProvider'
import { vimshottari } from '@engine/dasha/vimshottari'
import { yogini } from '@engine/dasha/yogini'
import { siderealPosition } from '@engine/ephemeris'
import { placeGeo } from '@engine/math'
import { TimeError } from '@engine/time/civil'
import { unknownTimeAlternatives, type UnknownTimeAlternatives } from '@engine/unknownTime'
import { knownChartAt, randomCases, S, unknownInput, vector, type FixturePlace } from './helpers'

/** UT-6.4 / UT-6.5: a span's end before U1 is read 10 ms earlier. */
const END_TOL_DAYS = 0.01 / 86400
const DENSE = 1440
/** UT-6.5 "Precision": the largest jump of SE's Moon speed between two reads (°/d), geocentric and topocentric. */
const SPEED_JUMP = { geocentric: 4e-8, topocentric: 8e-3 }
const ZERO_SIGNS: Record<PlanetId, number> = { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0, Ra: 0, Ke: 0 }

interface Read {
  t: JdUt
  v: number
  key: string
  /** |∂sens/∂λdot| = n·ydEff/(spanDeg·1440) under the longitude method (dashas §1.8); 0 under the time method. */
  k: number
}

/**
 * `sens(t)` of UT-6.5 for one candidate: the system's tree at one level for a birth at t (λ_Mo(t) of the chart's
 * observer), or null where its first mahādaśā is not the candidate's lord. Linear years only (no calendar zone).
 */
function sensOf(d: DashaSeedCandidate, s: CalcSettings, geo: GeoPosition): (t: JdUt) => Read | null {
  const eph = seDashaEphemeris(s, geo)
  return (t) => {
    const moonLon = siderealPosition(t, 'Mo', s, geo).lon
    const tree: DashaTree =
      d.system === 'vimshottari'
        ? vimshottari({ jdBirthUt: t, moonLon, lagnaLon: 0 }, s, eph, 1)
        : d.system === 'yogini'
          ? yogini({ jdBirthUt: t, moonLon }, s, eph, 1)
          : ashtottari({ jdBirthUt: t, moonLon, lagnaSign: 0, signs: ZERO_SIGNS, paksha: null, dayNight: null }, s, eph, 1)
    const md = tree.periods.find((p) => p.startYearsFromBirth <= 0 && 0 < p.endYearsFromBirth)
    const ss = tree.seedSensitivity
    if (md === undefined || String(md.key) !== d.seedLord || ss === null || ss === undefined) return null
    const k = ss.spanDeg === null ? 0 : (ss.firstLordYears * ss.yearDaysEff) / (ss.spanDeg * 1440)
    return { t, v: ss.daysPerMinute, key: `${ss.spanDeg}|${ss.spanDays}`, k }
  }
}

/** The UT-6.5 read span [a, b] of a candidate. */
function readSpan(d: DashaSeedCandidate, U1: JdUt): [JdUt, JdUt] {
  const { start, end } = d.utWindow
  return [start, end < U1 ? end - END_TOL_DAYS : U1]
}

/**
 * The extremes over [a, b] on a grid of 1441 instants: each change of the balance span bisected 50 times (both sides
 * read), each discrete extreme of a piece refined by ternary search over its two steps (60 steps). Returns the grid
 * reads too, and the grid indices whose read is not valid.
 */
function denseExtremes(sens: (t: JdUt) => Read | null, a: JdUt, b: JdUt): { lo: number; hi: number; grid: Read[]; invalid: number[] } {
  const raw = Array.from({ length: DENSE + 1 }, (_, j) => sens(j === DENSE ? b : a + (j * (b - a)) / DENSE))
  const invalid = raw.flatMap((r, j) => (r === null ? [j] : []))
  const grid = raw.filter((r): r is Read => r !== null)
  const reads = [...grid]
  for (let j = 0; j + 1 < grid.length; j++) {
    const r0 = grid[j] as Read
    const r1 = grid[j + 1] as Read
    if (r0.key === r1.key) continue
    let l = r0.t
    let r = r1.t
    for (let k = 0; k < 50; k++) {
      const m = (l + r) / 2
      if (sens(m)?.key === r0.key) l = m
      else r = m
    }
    for (const x of [sens(l), sens(r)]) if (x !== null) reads.push(x)
  }
  reads.sort((x, y) => x.t - y.t)
  const out = reads.map((r) => r.v)
  for (let i = 0; i < reads.length; i++) {
    const c = reads[i] as Read
    const nb = [reads[i - 1], reads[i + 1]].filter((x): x is Read => x !== undefined && x.key === c.key)
    for (const dir of [1, -1]) {
      // dir 1: a maximum, −1: a minimum (a flat piece, the time method's, has none)
      if (nb.length === 0 || !nb.every((x) => dir * c.v >= dir * x.v) || !nb.some((x) => dir * c.v > dir * x.v)) continue
      let l = (nb[0] as Read).t < c.t ? (nb[0] as Read).t : c.t
      let r = (nb[nb.length - 1] as Read).t > c.t ? (nb[nb.length - 1] as Read).t : c.t
      const at = (t: JdUt): number => {
        const x = sens(t)
        return x !== null && x.key === c.key ? dir * x.v : -Infinity
      }
      for (let k = 0; k < 60; k++) {
        const m1 = l + (r - l) / 3
        const m2 = r - (r - l) / 3
        if (at(m1) < at(m2)) l = m1
        else r = m2
      }
      const x = sens((l + r) / 2)
      if (x !== null) out.push(x.v)
    }
  }
  return { lo: Math.min(...out), hi: Math.max(...out), grid, invalid }
}

/** Every candidate of one day: the range contains each grid read and its ends are the grid's refined extremes. */
function expectRanges(a: UnknownTimeAlternatives, s: CalcSettings, geo: GeoPosition, label: string): number {
  const jump = s.core.positions.topocentric ? SPEED_JUMP.topocentric : SPEED_JUMP.geocentric
  let checked = 0
  for (const d of a.dashaCandidates) {
    const where = `${label} ${d.system} ${d.seedLord}`
    const range = d.sensitivityRange
    expect(range, where).not.toBeNull()
    if (range === null) continue
    const [lo0, hi0] = readSpan(d, a.day.U1)
    const dense = denseExtremes(sensOf(d, s, geo), lo0, hi0)
    // UT-6.5: a read is left out only at U0 within the float error of an ingress, or at U1 behind a boundary
    for (const j of dense.invalid) expect(j === 0 || j === DENSE, `${where}: no first MD of the lord at grid ${j}`).toBe(true)
    expect(range.lo, where).toBeLessThanOrEqual(range.hi)
    const tol = jump * Math.max(...dense.grid.map((r) => r.k))
    for (const r of dense.grid) {
      expect(r.v, `${where} at ${r.t}`).toBeGreaterThanOrEqual(range.lo - tol)
      expect(r.v, `${where} at ${r.t}`).toBeLessThanOrEqual(range.hi + tol)
    }
    expect(Math.abs(range.lo - dense.lo), `${where} lo ${range.lo} vs ${dense.lo}`).toBeLessThanOrEqual(tol)
    expect(Math.abs(range.hi - dense.hi), `${where} hi ${range.hi} vs ${dense.hi}`).toBeLessThanOrEqual(tol)
    checked++
  }
  return checked
}

const SKIPPED_DAY = /^The date \d{4}-\d{2}-\d{2} did not (occur|reach noon) at this place/

/** UT-3 / UT-4.1 refuse a date the clocks skipped or left before noon; every other error is a failure. */
function alternativesOrSkip(input: ChartInput, s: CalcSettings): UnknownTimeAlternatives | null {
  try {
    return unknownTimeAlternatives(input, s)
  } catch (e) {
    if (e instanceof TimeError && e.code === 'INVALID_INPUT' && SKIPPED_DAY.test(e.message)) return null
    throw e
  }
}

const V02 = vector('E15-V02')
const DELHI = V02.input.place as FixturePlace
const DELHI_GEO = placeGeo(DELHI)

describe('T14 the UT-6.5 vector: New Delhi 2025-10-08 (pyswisseph, derived)', () => {
  const input = unknownInput(DELHI, '2025-10-08')
  const s = S()
  const chart = computeChart(input, s)
  const cands = chart.unknownTime?.dashaCandidates ?? []
  const range = (system: DashaSeedCandidate['system'], lord: string) => cands.find((d) => d.system === system && d.seedLord === lord)?.sensitivityRange
  const WANT: [DashaSeedCandidate['system'], string, number, number][] = [
    ['vimshottari', 'Ke', -2.003844, -1.997154],
    ['yogini', 'Bhramari', -1.144756, -1.140933],
    ['vimshottari', 'Ve', -5.726357, -5.726023],
    ['vimshottari', 'Me', -4.851223, -4.848668],
  ]
  for (const [system, lord, lo, hi] of WANT) {
    it(`${system} ${lord}: {lo: ${lo}, hi: ${hi}}`, () => {
      const r = range(system, lord)
      expect(r, `${system} ${lord}`).toBeDefined()
      expect(Math.abs((r?.lo as number) - lo), `lo ${r?.lo}`).toBeLessThanOrEqual(1e-5)
      expect(Math.abs((r?.hi as number) - hi), `hi ${r?.hi}`).toBeLessThanOrEqual(1e-5)
    })
  }

  it("a known-time chart's seed sensitivity is this file's read, and in the range", () => {
    for (const d of cands) {
      const sens = sensOf(d, s, DELHI_GEO)
      const [a, b] = readSpan(d, chart.unknownTime?.window.end as JdUt)
      for (const q of [0.1, 0.5, 0.9]) {
        const t = a + q * (b - a)
        const tree = knownChartAt(input, s, t).dashas[d.system]
        const v = tree.seedSensitivity?.daysPerMinute as number
        expect(v, `${d.system} ${d.seedLord} q=${q}`).toBe(sens(t)?.v)
        expect(v).toBeGreaterThanOrEqual(d.sensitivityRange?.lo as number)
        expect(v).toBeLessThanOrEqual(d.sensitivityRange?.hi as number)
      }
    }
  })

  it('every candidate of the day: the range holds 1441 reads and its ends are reached', () => {
    expect(expectRanges(unknownTimeAlternatives(input, s), s, DELHI_GEO, 'New Delhi')).toBe(cands.length)
  })
})

/** The linear years, both balance methods, the Abhijit scheme (with each method) and a topocentric Moon. */
const LINEAR: DeepPartial<CalcSettings>[] = [
  {},
  { dasha: { dasha: { yearLength: 'julian' } } },
  { dasha: { dasha: { yearLength: 'gregorian' } } },
  { dasha: { dasha: { yearLength: 'tropical' } } },
  { dasha: { dasha: { yearLength: 'savana' } } },
  { dasha: { dasha: { yearLength: 'suryaSiddhanta' } } },
  { dasha: { dasha: { yearLength: 'custom', customYearDays: 300 } } },
  { dasha: { dasha: { balanceMethod: 'time' } } },
  { dasha: { ashtottari: { nakshatraScheme: 'bphs28Abhijit' } } },
  { dasha: { ashtottari: { nakshatraScheme: 'bphs28Abhijit' }, dasha: { balanceMethod: 'time' } } },
  { dasha: { vimshottari: { startStar: 4 } } },
  { core: { positions: { topocentric: true } } },
  { core: { positions: { topocentric: true } }, dasha: { dasha: { balanceMethod: 'time' } } },
]
const T14_CASES = Number(process.env['E15_T14_CASES'] ?? 2 * LINEAR.length)

describe(`T14 random charts: ${T14_CASES} cases under the linear years`, () => {
  randomCases(T14_CASES, 145).forEach(({ input }, i) => {
    const variant = LINEAR[i % LINEAR.length] as DeepPartial<CalcSettings>
    const s = S(variant)
    const label = `case ${i} ${input.place.tz} ${input.timeMode} ${input.dateTime.year}-${input.dateTime.month}-${input.dateTime.day} ${JSON.stringify(variant)}`
    it(label, () => {
      const a = alternativesOrSkip(input, s)
      if (a === null) return
      expect(expectRanges(a, s, placeGeo(input.place), label)).toBe(a.dashaCandidates.length)
    })
  })
})

describe('T14 a balance span that changes inside a candidate (New Delhi 2025-10-02, bphs28Abhijit)', () => {
  // The Moon goes from 275.06° to 288.04°: the Saturn group's Uttarāṣāḍhā, Abhijit and Śravaṇa parts (dashas §4.2),
  // so the Aṣṭottarī Saturn candidate's sensitivity has three pieces, each with its own spanDeg
  const s = S({ dasha: { ashtottari: { nakshatraScheme: 'bphs28Abhijit' } } })
  const a = unknownTimeAlternatives(unknownInput(DELHI, '2025-10-02'), s)

  it('three pieces in the Saturn candidate, and every range of the day holds', () => {
    const sa = a.dashaCandidates.find((d) => d.system === 'ashtottari' && d.seedLord === 'Sa') as DashaSeedCandidate
    const [lo, hi] = readSpan(sa, a.day.U1)
    expect(new Set(denseExtremes(sensOf(sa, s, DELHI_GEO), lo, hi).grid.map((r) => r.key)).size).toBe(3)
    expect(expectRanges(a, s, DELHI_GEO, 'New Delhi 2025-10-02')).toBe(a.dashaCandidates.length)
  })
})

describe('T14 null under a year that is not linear', () => {
  for (const yearLength of ['calendarYear', 'trueSolarSidereal'] as const) {
    it(yearLength, () => {
      const a = unknownTimeAlternatives(unknownInput(DELHI, '2025-10-08'), S({ dasha: { dasha: { yearLength } } }))
      expect(a.dashaCandidates.length).toBeGreaterThan(0)
      for (const d of a.dashaCandidates) expect(d.sensitivityRange, `${d.system} ${d.seedLord}`).toBeNull()
    })
  }
})
