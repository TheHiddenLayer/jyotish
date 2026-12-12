/**
 * IR-BT VA2 (docs/spec/redesign/IR-BT.md §6, §10.4, §11 item 4): `UnknownTimeResult.vimshopakaDayRange`, the Viṃśopaka
 * score's range, grades and viśva ranges over the unknown-time window.
 * - VA2-D-01 … D-03 (test/fixtures/external/IR-BT.json): every scheme and graha of Chennai 1980-03-15 and 03-16, with
 *   every viśva range, exactly; the one D1 change of each day (§10.4) at its IST clock reading, to the second.
 * - The dual computation (INSTRUMENTS-PORT §5.3): the bounds equal the extremes of direct `vimshopakaForPlanet`
 *   recomputations at instants of the window (the seven D1 signs read at the same instant), at 30-s steps and at every
 *   instant where a D1 sign of the seven or a scheme varga sign of the graha changes, ± 1 ms; the grades are the grades
 *   of those scores. It reads neither the pieces nor the cells of src/engine/unknownTime.ts.
 * - §6.1's consequences: listed iff `lo < hi` (the grade iff more than one grade); the working chart's score inside;
 *   the Σ bounds. Under the defaults, `includeNodes`, `exaltMtOwnFull` and `santhanam8`, and across a station.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, PlanetId, SevenPlanetId, VimshopakaDayRange, VimshopakaScheme } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { computeChart } from '@engine/index'
import { siderealPosition } from '@engine/ephemeris'
import { signIndex } from '@engine/math'
import { utcMsOfJdUt } from '@engine/time/civil'
import { vargaSign, vimshopakaForPlanet, vimshopakaGrade, vimshopakaWeights, VIMSHOPAKA_SCHEMES } from '@engine/vargas'
import { initEphe } from '../sensitivity/helpers'
import { irbtIds, irbtVector, type Rec } from '../sensitivity/irbt'
import { S } from './helpers'

beforeAll(initEphe)

const tested = new Set<string>()
type Ranges = Record<VimshopakaScheme, Partial<Record<PlanetId, VimshopakaDayRange>>>
const MS_PER_DAY = 86_400_000
const CHENNAI = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' }
const DELHI = { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' }
const unknownAt = (place: ChartInput['place'], y: number, m: number, d: number): ChartInput => ({
  name: 'VA2',
  dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 },
  place,
  timeMode: 'zone',
  timeKnown: false,
})

function rangesOf(chart: ChartResult): Ranges {
  const r = chart.unknownTime?.vimshopakaDayRange
  if (r === undefined) throw new Error(`${chart.input.name}: no vimshopakaDayRange`)
  return r
}

/** A range as the fixture writes it. */
const asFixture = (r: VimshopakaDayRange): Rec => ({
  score: [r.score.lo, r.score.hi],
  grades: r.grades,
  contributions: r.contributions.map((c) => [c.varga, c.weight, c.vishwa.lo, c.vishwa.hi]),
})
const withoutTaken = (e: Rec): Rec => ({ score: e['score'], grades: e['grades'], contributions: e['contributions'] })

describe('VA2-D-01 … D-03 (IR-BT §10.4)', () => {
  it('VA2-D-01: 1980-03-16, Ṣaḍvarga, every graha; the Sun\'s and the Moon\'s scores listed, Saturn\'s and Jupiter\'s not', () => {
    const v = irbtVector('VA2-D-01', tested)
    const chart = computeChart(v.input as ChartInput, S())
    const shad = rangesOf(chart).shadvarga
    const ex = (v.expected as Rec)['shadvarga'] as Record<string, Rec>
    expect(Object.keys(shad)).toEqual(Object.keys(ex))
    for (const [P, e] of Object.entries(ex)) expect(asFixture(shad[P as PlanetId] as VimshopakaDayRange), P).toEqual(withoutTaken(e))
    const ind = v['indeterminate'] as { listed: string[]; notListed: string[] }
    for (const k of ind.listed) expect(chart.indeterminate, k).toContain(k)
    for (const k of ind.notListed) expect(chart.indeterminate, k).not.toContain(k)
  })

  it('VA2-D-02: 1980-03-15, Ṣaḍvarga: Saturn across its D1 change, Jupiter through its lord\'s', () => {
    const v = irbtVector('VA2-D-02', tested)
    const shad = rangesOf(computeChart(v.input as ChartInput, S())).shadvarga
    for (const [P, e] of Object.entries((v.expected as Rec)['shadvarga'] as Record<string, Rec>)) {
      expect(asFixture(shad[P as PlanetId] as VimshopakaDayRange), P).toEqual(withoutTaken(e))
    }
  })

  it('§10.4: the one D1 change of each day at its IST clock reading (UTC + 5:30), truncated to the second', () => {
    for (const id of ['VA2-D-01', 'VA2-D-02']) {
      const v = irbtVector(id, tested)
      const ch = v['d1Change'] as { body: SevenPlanetId; from: number; to: number; istClock: string }
      const chart = computeChart(v.input as ChartInput, S())
      const ut = chart.unknownTime
      if (ut === undefined) throw new Error(`${id}: no unknownTime`)
      const { lat, lon, elevation } = chart.input.place
      const sign = (jd: number): number => signIndex(siderealPosition(jd, ch.body, chart.settings, { lat, lon, elevation: elevation ?? 0 }).lon)
      let a = ut.window.start
      let b = ut.window.end
      expect([sign(a), sign(b)], id).toEqual([ch.from, ch.to])
      for (let i = 0; i < 60; i++) {
        const m = (a + b) / 2
        if (sign(m) === ch.from) a = m
        else b = m
      }
      const ist = utcMsOfJdUt(b, 'utcToJd') + 330 * 60_000
      expect(new Date(Math.floor(ist / 1000) * 1000).toISOString().slice(0, 19), id).toBe(ch.istClock)
    }
  })

  it('VA2-D-03: both days, every scheme and graha, with every viśva range', () => {
    const v = irbtVector('VA2-D-03', tested)
    for (const day of v['days'] as { input: ChartInput; expected: Record<string, Record<string, Rec>> }[]) {
      const r = rangesOf(computeChart(day.input, S()))
      expect(Object.keys(r)).toEqual([...VIMSHOPAKA_SCHEMES])
      for (const scheme of VIMSHOPAKA_SCHEMES) {
        const ex = day.expected[scheme] as Record<string, Rec>
        expect(Object.keys(r[scheme]), scheme).toEqual(Object.keys(ex))
        for (const [P, e] of Object.entries(ex)) expect(asFixture(r[scheme][P as PlanetId] as VimshopakaDayRange), `${day.input.dateTime.day} ${scheme} ${P}`).toEqual(withoutTaken(e))
      }
    }
  })
})

/**
 * The direct dual computation of one chart's window (§11 item 4): per scheme and graha with a record, the distinct
 * scores n (fortieths) and each contribution's viśva extremes over the probe instants.
 */
function direct(chart: ChartResult): Map<string, { n: Set<number>; lo: number[]; hi: number[] }> {
  const settings: CalcSettings = chart.settings
  const ut = chart.unknownTime
  if (ut === undefined) throw new Error('no unknownTime')
  const { start: U0, end: U1 } = ut.window
  const geo = { lat: chart.input.place.lat, lon: chart.input.place.lon, elevation: chart.input.place.elevation ?? 0 }
  const planets = PLANET_IDS.filter((P) => VIMSHOPAKA_SCHEMES.some((s) => chart.vargas.vimshopaka[s][P] !== undefined))
  const vargas = [...new Set(VIMSHOPAKA_SCHEMES.flatMap((s) => Object.keys(vimshopakaWeights(s, settings.vargas.vimshopaka.saptavargaWeights))))] as Parameters<typeof vargaSign>[1][]
  const bodies = [...new Set<PlanetId>([...SEVEN_PLANET_IDS, ...planets])]
  const jdOf = (ms: number): number => U0 + ms / MS_PER_DAY
  const memo = new Map<number, Map<PlanetId, number>>()
  const lons = (ms: number): Map<PlanetId, number> => {
    let m = memo.get(ms)
    if (m === undefined) {
      m = new Map(bodies.map((b) => [b, siderealPosition(jdOf(ms), b, settings, geo).lon]))
      memo.set(ms, m)
    }
    return m
  }
  // the state that fixes every score: the seven D1 signs and every scheme varga sign of each graha with a record
  const state = (ms: number): string => {
    const l = lons(ms)
    return [...SEVEN_PLANET_IDS.map((G) => signIndex(l.get(G) as number)), ...planets.flatMap((P) => vargas.map((K) => vargaSign(l.get(P) as number, K, settings)))].join(',')
  }
  const endMs = Math.round((U1 - U0) * MS_PER_DAY)
  const probes = new Set<number>()
  // every change of the state, to the ms, by bisection inside each 30-s step whose two ends differ
  const split = (a: number, b: number, sa: string, sb: string): void => {
    if (sa === sb) return
    if (b - a <= 1) {
      for (const k of [a, b, b + 1]) if (k >= 0 && k < endMs) probes.add(k)
      return
    }
    const m = a + Math.floor((b - a) / 2)
    const sm = state(m)
    split(a, m, sa, sm)
    split(m, b, sm, sb)
  }
  let prev = 0
  let sPrev = state(0)
  for (let k = 0; k < endMs; k = Math.min(k + 30_000, endMs - 1)) {
    probes.add(k)
    if (k > prev) {
      const sk = state(k)
      split(prev, k, sPrev, sk)
      prev = k
      sPrev = sk
    }
    if (k === endMs - 1) break
  }
  const out = new Map<string, { n: Set<number>; lo: number[]; hi: number[] }>()
  for (const ms of probes) {
    const l = lons(ms)
    const d1 = Object.fromEntries(SEVEN_PLANET_IDS.map((G) => [G, signIndex(l.get(G) as number)])) as Record<SevenPlanetId, number>
    for (const P of planets) {
      for (const scheme of VIMSHOPAKA_SCHEMES) {
        if (chart.vargas.vimshopaka[scheme][P] === undefined) continue
        const r = vimshopakaForPlanet(P, l.get(P) as number, scheme, d1, settings)
        const key = `${scheme}.${P}`
        let acc = out.get(key)
        if (acc === undefined) {
          acc = { n: new Set(), lo: r.contributions.map(() => Infinity), hi: r.contributions.map(() => -Infinity) }
          out.set(key, acc)
        }
        acc.n.add(Math.round(40 * r.score))
        r.contributions.forEach((c, j) => {
          acc.lo[j] = Math.min(acc.lo[j] as number, c.vishwa)
          acc.hi[j] = Math.max(acc.hi[j] as number, c.vishwa)
        })
      }
    }
  }
  return out
}

/** §6.1: the dual computation, and the consequences, for one unknown-time chart. */
function dualFailures(chart: ChartResult): string[] {
  const bad: string[] = []
  const ranges = rangesOf(chart)
  const grading = chart.settings.vargas.vimshopaka.grading
  const want = direct(chart)
  const ind = new Set(chart.indeterminate)
  for (const scheme of VIMSHOPAKA_SCHEMES) {
    const records = chart.vargas.vimshopaka[scheme]
    const expectedPlanets = PLANET_IDS.filter((P) => records[P] !== undefined)
    if (Object.keys(ranges[scheme]).join() !== expectedPlanets.join()) bad.push(`${scheme}: grahas ${Object.keys(ranges[scheme]).join()} ≠ ${expectedPlanets.join()}`)
    for (const P of expectedPlanets) {
      const r = ranges[scheme][P] as VimshopakaDayRange
      const rec = records[P]
      const d = want.get(`${scheme}.${P}`)
      const name = `${scheme}.${P}`
      if (rec === undefined || d === undefined) {
        bad.push(`${name}: no record or no direct evaluation`)
        continue
      }
      const ns = [...d.n].sort((a, b) => a - b)
      const grades = [...new Set(ns.map((n) => vimshopakaGrade(n / 40, grading)))]
      const directRange = { score: { lo: (ns[0] as number) / 40, hi: (ns.at(-1) as number) / 40 }, grades, vishwa: d.lo.map((lo, j) => [lo, d.hi[j]]) }
      const got = { score: r.score, grades: r.grades, vishwa: r.contributions.map((c) => [c.vishwa.lo, c.vishwa.hi]) }
      if (JSON.stringify(got) !== JSON.stringify(directRange)) bad.push(`${name}: ${JSON.stringify(got)} ≠ direct ${JSON.stringify(directRange)}`)
      if (JSON.stringify(r.contributions.map((c) => [c.varga, c.weight])) !== JSON.stringify(rec.contributions.map((c) => [c.varga, c.weight]))) bad.push(`${name}: contributions not the record's`)
      // the consequences: listed iff lo < hi, the grade iff more than one grade
      if (ind.has(`vargas.vimshopaka.${name}`) !== r.score.lo < r.score.hi) bad.push(`${name}: listed ${ind.has(`vargas.vimshopaka.${name}`)}, lo ${r.score.lo} hi ${r.score.hi}`)
      if (ind.has(`vargas.vimshopaka.${name}.grade`) !== r.grades.length > 1) bad.push(`${name}.grade: listed ${ind.has(`vargas.vimshopaka.${name}.grade`)}, grades ${r.grades.join()}`)
      // the working chart's score inside; Σ weight·viśva.lo / 20 ≤ lo and hi ≤ Σ weight·viśva.hi / 20 (in fortieths)
      const n0 = Math.round(40 * rec.score)
      const nLo = Math.round(40 * r.score.lo)
      const nHi = Math.round(40 * r.score.hi)
      if (n0 < nLo || n0 > nHi) bad.push(`${name}: the chart's score ${rec.score} outside [${r.score.lo}, ${r.score.hi}]`)
      const sum = (pick: (c: VimshopakaDayRange['contributions'][number]) => number): number => r.contributions.reduce((s, c) => s + 2 * c.weight * pick(c), 0)
      if (sum((c) => c.vishwa.lo) > nLo || nHi > sum((c) => c.vishwa.hi)) bad.push(`${name}: the Σ bounds fail`)
    }
  }
  return bad
}

describe('§6.1: the dual computation and the consequences', () => {
  const cases: [string, ChartInput, CalcSettings][] = [
    ['Chennai 1980-03-15', unknownAt(CHENNAI, 1980, 3, 15), S()],
    ['Chennai 1980-03-16', unknownAt(CHENNAI, 1980, 3, 16), S()],
    ['Chennai 1980-03-16 includeNodes, true node', unknownAt(CHENNAI, 1980, 3, 16), S({ vargas: { vimshopaka: { includeNodes: true } }, core: { nodes: { type: 'true' } } })],
    ['Chennai 1980-03-15 exaltMtOwnFull', unknownAt(CHENNAI, 1980, 3, 15), S({ vargas: { vimshopaka: { dignityMode: 'exaltMtOwnFull' } } })],
    ['Chennai 1980-03-16 santhanam8', unknownAt(CHENNAI, 1980, 3, 16), S({ vargas: { vimshopaka: { grading: 'santhanam8' } } })],
    ['New Delhi 2020-09-10 (Mars stands still)', unknownAt(DELHI, 2020, 9, 10), S()],
    ['New Delhi 2020-09-10 topocentric', unknownAt(DELHI, 2020, 9, 10), S({ core: { positions: { topocentric: true } } })],
  ]
  for (const [name, input, settings] of cases) {
    it(name, () => {
      const chart = computeChart(input, settings)
      expect('vimshopakaDayRange' in (chart.unknownTime ?? {})).toBe(true)
      expect(dualFailures(chart)).toEqual([])
    }, 300_000)
  }

  it('the direct computation finds the scores of §10.0\'s method (VA2-D-03 scoresTaken)', () => {
    const v = irbtVector('VA2-D-03', tested)
    for (const day of v['days'] as { input: ChartInput; expected: Record<string, Record<string, Rec>> }[]) {
      const d = direct(computeChart(day.input, S()))
      for (const scheme of VIMSHOPAKA_SCHEMES) {
        for (const [P, e] of Object.entries(day.expected[scheme] as Record<string, Rec>)) {
          const ns = [...(d.get(`${scheme}.${P}`)?.n ?? [])].sort((a, b) => a - b)
          expect(ns.map((n) => n / 40), `${day.input.dateTime.day} ${scheme} ${P}`).toEqual(e['scoresTaken'])
        }
      }
    }
  }, 300_000)

  it('absent for a known time (no unknownTime record)', () => {
    const chart = computeChart({ ...unknownAt(CHENNAI, 1980, 3, 15), timeKnown: true }, S())
    expect(chart.unknownTime).toBeUndefined()
  })
})

it('every VA2 vector of IR-BT.json was asserted', () => {
  expect([...tested].sort()).toEqual(irbtIds('VA2-').sort())
})
