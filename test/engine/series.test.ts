/**
 * GO4 `transitSeries` (with SU2 elongation) and PA1 `sunMoonSeries` (docs/spec/redesign/IR-SKY.md §7.1): the grid of
 * §2.1, the samples of §3.2 and §4.3, the declared bounds of §3.4 and §4.5 measured through the kit's own interpolant
 * (IK §3, the one the instruments draw with), the external vectors of §6 (test/fixtures/external/IR-SKY.json) and their
 * provenance classes, and the errors and cancellation of §2.3, §3.1, both for direct callers and through main's handler.
 * Random draws use a fixed seed.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { constants as SE, get_ayanamsa_ex_ut } from 'sweph'
import { beforeAll, describe, expect, it } from 'vitest'
import { IPC } from '@shared/api'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import type { BodySeries, CalcSettings, ChartInput, ElongationSeries, Place, PlanetId, SunMoonPatch, SunMoonSeries, TransitSeries } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { bodyPositions, ephemerisRange, initEphemeris, moonPhase, siderealPosition, trueAyanamsaUt } from '@engine/ephemeris'
import { norm, placeGeo, signedDiff } from '@engine/math'
import { calendarSettings } from '@engine/panchanga'
import { bodySeries, phaseKRate, SeriesError, sunMoonSeries, transitSeries } from '@engine/series'
import { TRANSIT_MAX_WINDOW_DAYS } from '@engine/transits'
import { invokeHandler } from '../../src/main/handlers'
import { engineHandlers } from '../../src/main/handlers/engine'
import { INSTRUMENT_WINDOW_MAX_DAYS } from '../../src/main/validate'
import { wrap180 } from '../../src/renderer/src/instruments/kit/frames'
import { angleSeries, elongSamples, lonSamples, scalarSeries, type Samples, type Series } from '../../src/renderer/src/instruments/kit/series'
import { jdOfUtc, settingsOf, utOfTt } from '../transits/helpers'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

// ---------------------------------------------------------------------------------------------------
// Fixture, places, helpers
// ---------------------------------------------------------------------------------------------------

interface Vector {
  id: string
  provenance: string
  [k: string]: unknown
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-SKY.json'), 'utf8')) as { vectors: Vector[] }
const vec = (id: string): Vector => {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`no vector ${id}`)
  return v
}
const vecs = (prefix: string): Vector[] => FIXTURE.vectors.filter((v) => v.id.startsWith(prefix))

/** IR-SKY §7.1 item 3: the New Delhi of the topocentric probes and of §3.10's table, the same point in both twins. */
const DELHI: Place = { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' }
/** IR-SKY §3.8, §12: observers from the equator to Longyearbyen (78.22° N), and Quito at 2 850 m. */
const OBSERVERS: Place[] = [
  DELHI,
  { name: 'Equator', lat: 0, lon: 0, elevation: 0, tz: 'UTC' },
  { name: 'Longyearbyen', lat: 78.2232, lon: 15.6267, elevation: 10, tz: 'Arctic/Longyearbyen' },
  { name: 'Quito', lat: -0.1807, lon: -78.4678, elevation: 2850, tz: 'America/Guayaquil' },
  { name: '45° S', lat: -45, lon: 170, elevation: 0, tz: 'Pacific/Auckland' },
]
const inputAt = (place: Place): ChartInput => ({
  name: 'Series test chart',
  dateTime: { year: 1990, month: 6, day: 15, hour: 9, minute: 30, second: 0 },
  place,
  timeMode: 'zone',
})
const INPUT = inputAt(DELHI)

const GEO_MEAN = settingsOf({})
const GEO_TRUE = settingsOf({ 'core.nodes.type': 'true', 'core.nodes.alwaysRetrograde': false })
const TOPO_MEAN = settingsOf({ 'core.positions.topocentric': true })
const TOPO_TRUE = settingsOf({ 'core.positions.topocentric': true, 'core.nodes.type': 'true', 'core.nodes.alwaysRetrograde': false })
const BASES: { name: string; s: CalcSettings }[] = [
  { name: 'geocentric, mean nodes', s: GEO_MEAN },
  { name: 'geocentric, true nodes', s: GEO_TRUE },
  { name: 'topocentric, mean nodes', s: TOPO_MEAN },
  { name: 'topocentric, true nodes', s: TOPO_TRUE },
]

/** IR-SKY §3.4: M_B by body, basis and node type (the spec's table). */
const M_GEO: Record<Exclude<PlanetId, 'Ra' | 'Ke'>, number> = { Su: 1e-6, Mo: 5e-4, Ma: 2e-3, Me: 3e-3, Ju: 6e-3, Ve: 1.5e-3, Sa: 6e-3 }
const M_TOPO: Record<Exclude<PlanetId, 'Ra' | 'Ke'>, number> = { Su: 1e-4, Mo: 5e-4, Ma: 5e-4, Me: 1e-3, Ju: 2e-3, Ve: 5e-4, Sa: 2e-3 }
const M_NODE = { mean: 1e-6, true: 5e-4 }
const specM = (body: PlanetId, s: CalcSettings): number =>
  body === 'Ra' || body === 'Ke' ? M_NODE[s.core.nodes.type] : (s.core.positions.topocentric ? M_TOPO : M_GEO)[body]

/** A seeded uniform generator in [0, 1) (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ok = (r: ReturnType<typeof angleSeries>): Series => {
  if (!r.ok) throw new Error(`the kit refused the series: ${JSON.stringify(r.refusal)}`)
  return r.series
}
const lonSeries = (s: BodySeries): Series => ok(angleSeries(s.patches.map(lonSamples), s.maxErrorDeg))
const elongSeries = (s: ElongationSeries): Series => ok(angleSeries(s.patches.map(elongSamples), s.maxErrorDeg))
type AngleChannel = 'sunLon' | 'moonLon' | 'elong' | 'yogaSum'
const RATE_OF: Record<AngleChannel | 'phaseK', keyof SunMoonPatch> = {
  sunLon: 'sunSpeed',
  moonLon: 'moonSpeed',
  elong: 'elongRate',
  yogaSum: 'yogaRate',
  phaseK: 'phaseKRate',
}
const channel = (sm: SunMoonSeries, ch: AngleChannel | 'phaseK'): Series => {
  const samples: Samples[] = sm.patches.map((p) => ({ t0: p.t0, stepDays: p.stepDays, n: p.n, value: p[ch], rate: p[RATE_OF[ch]] as number[] }))
  return ch === 'phaseK' ? ok(scalarSeries(samples, sm.maxErrorPhase)) : ok(angleSeries(samples, sm.maxErrorDeg))
}
const at = (s: Series, t: number): number => {
  const v = s.at(t)
  if (v === null) throw new Error(`the series has no value at ${t}`)
  return v
}
const circ = (a: number, b: number): number => Math.abs(signedDiff(a, b))
const bodyOf = (r: TransitSeries, b: PlanetId): BodySeries => {
  const s = r.series.find((x) => x.body === b)
  if (s === undefined) throw new Error(`no series for ${b}`)
  return s
}
const elongOf = (r: TransitSeries, b: PlanetId): ElongationSeries => {
  const s = r.elongation?.find((x) => x.body === b)
  if (s === undefined) throw new Error(`no elongation for ${b}`)
  return s
}
const P = (t: number, b: PlanetId, s: CalcSettings, place: Place = DELHI) =>
  siderealPosition(t, b, s, s.core.positions.topocentric ? placeGeo(place) : null)
/** IR-SKY §3.2: the true node's central-difference speed, written from the spec. */
const nodeRate = (t: number, s: CalcSettings, place: Place = DELHI): number => {
  const { jdUtMin, jdUtMax } = ephemerisRange()
  const lo = Math.max(t - 0.125, jdUtMin)
  const hi = Math.min(t + 0.125, jdUtMax)
  return signedDiff(P(hi, 'Ra', s, place).lon, P(lo, 'Ra', s, place).lon) / (hi - lo)
}
const series = (s: CalcSettings, startJdUt: number, endJdUt: number, bodies: PlanetId[] = [...PLANET_IDS], place: Place = DELHI, elongation = true): TransitSeries =>
  transitSeries({ input: inputAt(place), settings: s, bodies, startJdUt, endJdUt, elongation })
const sunMoon = (s: CalcSettings, startJdUt: number, endJdUt: number, place: Place = DELHI): SunMoonSeries =>
  sunMoonSeries({ place, settings: s, startJdUt, endJdUt })
const jdOfTt = (tt: string): number => utOfTt(Date.parse(`${tt}Z`) / 86_400_000 + 2440587.5)
const jdOfIst = (ist: string): number => Date.parse(`${ist}:00+05:30`) / 86_400_000 + 2440587.5
const dmsDeg = ([d, m, s]: number[]): number => (d as number) + (m as number) / 60 + (s as number) / 3600
const patchTriples = (r: { patches: { t0: number; stepDays: number; n: number }[] }): [number, number, number][] =>
  r.patches.map((p) => [p.t0, p.stepDays, p.n])
const codeOf = (f: () => unknown): string => {
  try {
    f()
  } catch (e) {
    return (e as { code?: string }).code ?? `no code: ${String(e)}`
  }
  return 'no error'
}

// ---------------------------------------------------------------------------------------------------
// §2.1 The grid
// ---------------------------------------------------------------------------------------------------

describe('the epoch-anchored grid (IR-SKY §2.1)', () => {
  it('V-GO4-20: the six §2.2 windows give the tabled patches exactly', () => {
    const v = vec('V-GO4-20')
    const { jdUtMin, jdUtMax } = ephemerisRange()
    expect([jdUtMin, jdUtMax]).toEqual([2378496.548, 2597641.493])
    const rows: [number, number, number, [number, number, number][]][] = [
      [2460676.5, 2460676.5 + 8.3, 1, [[2460676.0, 1, 10]]],
      [2460676.5, 2460676.5 + 8.3, 0.25, [[2460676.5, 0.25, 35]]],
      [2460676.5, 2460676.5 + 8.3, 0.0625, [[2460676.5, 0.0625, 134]]],
      [jdUtMin, jdUtMin + 2, 1, [[2378496.548, 0.4520000000484288, 2], [2378497.0, 1, 3]]],
      [jdUtMax - 2, jdUtMax, 1, [[2597639.0, 1, 3], [2597641.0, 0.49299999978393316, 2]]],
      [2460676.6, 2460676.7, 1, [[2460676.0, 1, 2]]],
    ]
    expect(rows.map((r) => r[3])).toEqual((v['windows'] as { patches: unknown }[]).map((w) => w.patches))
    for (const [S, E, h, want] of rows) {
      // h = 1: geocentric; 1/4: a topocentric body other than the Moon; 1/16: the topocentric Moon (§3.3)
      const s = h === 1 ? GEO_MEAN : TOPO_MEAN
      const body: PlanetId = h === 0.0625 ? 'Mo' : 'Su'
      const r = series(s, S, E, [body], DELHI, false)
      expect(patchTriples(bodyOf(r, body)), `[${S}, ${E}] h ${h}`).toEqual(want)
      expect([r.start, r.end]).toEqual([S, E])
    }
  })

  it('1 000 random windows: ordered patches of n ≥ 2 that share their ends, cover the window, sample t0 + j·stepDays, and agree on any overlap', () => {
    const { jdUtMin, jdUtMax } = ephemerisRange()
    const rand = rng(20261210)
    let edges = 0
    /** By kind of window: those whose two requests compared at least one common instant. */
    const comparedByKind = [0, 0, 0]
    for (let i = 0; i < 1000; i++) {
      // a third of the windows touch a range end, so the edge patches are exercised
      const len = 0.01 + rand() * 20
      const kind = i % 3
      const S = kind === 0 ? jdUtMin + rand() * 0.6 : kind === 1 ? jdUtMax - len - rand() * 0.6 : jdUtMin + 2 + rand() * (jdUtMax - jdUtMin - 30)
      const E = Math.min(S + len, jdUtMax)
      const s = i % 2 === 0 ? GEO_MEAN : TOPO_MEAN
      const body: PlanetId = i % 4 < 2 ? 'Su' : 'Mo'
      const su = bodyOf(series(s, S, E, [body], DELHI, false), body)
      const ps = su.patches
      if (ps.length > 1) edges += 1
      expect(ps.length).toBeGreaterThan(0)
      expect(ps[0]!.t0).toBeLessThanOrEqual(S)
      const last = ps[ps.length - 1]!
      expect(last.t0 + (last.n - 1) * last.stepDays).toBeGreaterThanOrEqual(E)
      for (let k = 0; k < ps.length; k++) {
        const p = ps[k]!
        expect(p.n).toBeGreaterThanOrEqual(2)
        expect(p.lon.length).toBe(p.n)
        if (k > 0) {
          const q = ps[k - 1]!
          expect(q.t0 + (q.n - 1) * q.stepDays, `window ${i}: patches share their end`).toBe(p.t0)
          expect(q.lon[q.n - 1]).toBe(p.lon[0])
        }
        // the instant sampled is the kit's t0 + j·stepDays (spot-checked at both ends of every patch)
        for (const j of [0, p.n - 1]) {
          const t = p.t0 + j * p.stepDays
          expect(p.lon[j], `window ${i} patch ${k} sample ${j}`).toBe(P(t, body, s).lon)
        }
      }
      // window independence: a second request that starts inside this one, at its middle, gives identical samples at
      // every common instant. When both replies hold a uniform patch they share at least the second one's first instant.
      const h = s.core.positions.topocentric ? (body === 'Mo' ? 0.0625 : 0.25) : 1
      const S2 = S + len / 2
      const other = bodyOf(series(s, S2, Math.min(S2 + 5, jdUtMax), [body], DELHI, false), body)
      const byInstant = new Map<number, number>()
      for (const p of other.patches) for (let j = 0; j < p.n; j++) byInstant.set(p.t0 + j * p.stepDays, p.lon[j]!)
      let compared = 0
      for (const p of ps) {
        if (p.stepDays !== h) continue // edge patches depend on S, E
        for (let j = 0; j < p.n; j++) {
          const twin = byInstant.get(p.t0 + j * p.stepDays)
          if (twin === undefined) continue
          expect(twin, `window ${i}`).toBe(p.lon[j])
          compared += 1
        }
      }
      const uniform = (b: BodySeries): boolean => b.patches.some((p) => p.stepDays === h)
      if (uniform(su) && uniform(other)) expect(compared, `window ${i}: the two requests share an instant`).toBeGreaterThan(0)
      if (compared > 0) comparedByKind[kind]! += 1
    }
    expect(edges).toBeGreaterThan(150)
    // every kind compares: all but the few windows that lie inside an edge patch (§12 overlap2.mjs: 331, 330 and 333)
    expect(comparedByKind.every((c) => c > 320), String(comparedByKind)).toBe(true)
  })
})

// ---------------------------------------------------------------------------------------------------
// §3 GO4 and SU2: shape, samples, bounds
// ---------------------------------------------------------------------------------------------------

describe('GO4 transitSeries: the reply (IR-SKY §3.1–§3.5)', () => {
  const S = 2460676.5
  const E = S + 40

  it('echoes the window and the basis; lists the series and the elongations in CANON order whatever the order asked', () => {
    const r = series(TOPO_TRUE, S, E, ['Ke', 'Sa', 'Mo', 'Su', 'Ra'])
    expect(Object.keys(r)).toEqual(['start', 'end', 'basis', 'series', 'elongation'])
    expect([r.start, r.end]).toEqual([S, E])
    expect(r.basis).toEqual({ ayanamsa: 'LAHIRI', nodes: 'true', topocentric: true })
    expect(r.series.map((x) => x.body)).toEqual(['Su', 'Mo', 'Sa', 'Ra', 'Ke'])
    expect(r.elongation?.map((x) => x.body)).toEqual(['Mo', 'Sa', 'Ra', 'Ke'])
    expect(series(GEO_MEAN, S, E, ['Su']).elongation).toEqual([])
    expect(series(GEO_MEAN, S, E, ['Mo'], DELHI, false).elongation).toBeNull()
    expect(transitSeries({ input: INPUT, settings: GEO_MEAN, bodies: ['Mo'], startJdUt: S, endJdUt: E }).elongation).toBeNull()
    expect(series(settingsOf({ 'core.ayanamsa.mode': 'RAMAN' }), S, E, ['Su']).basis).toEqual({ ayanamsa: 'RAMAN', nodes: 'mean', topocentric: false })
  })

  it.each(BASES)('$name: maxErrorDeg is §3.4 per body, M_B + M_Su per elongation, each ≤ 0.01; the steps are §3.3', ({ s }) => {
    const r = series(s, S, E)
    for (const b of r.series) {
      expect(b.maxErrorDeg, b.body).toBe(specM(b.body, s))
      expect(b.maxErrorDeg).toBeLessThanOrEqual(0.01)
      const step = !s.core.positions.topocentric ? 1 : b.body === 'Mo' ? 1 / 16 : 1 / 4
      expect(b.patches.map((p) => p.stepDays), b.body).toEqual([step])
    }
    for (const e of r.elongation ?? []) {
      expect(e.maxErrorDeg, e.body).toBe(specM(e.body, s) + specM('Su', s))
      expect(e.maxErrorDeg).toBeLessThanOrEqual(0.01)
      expect(patchTriples(e)).toEqual(patchTriples(bodyOf(r, e.body)))
    }
  })

  it('does not depend on the birth instant, a known or unknown birth time, or core.nodes.alwaysRetrograde (§3.1, §3.7, §3.8)', () => {
    const base = series(GEO_TRUE, S, E)
    const other: ChartInput = { ...INPUT, dateTime: { year: 1871, month: 2, day: 3, hour: 23, minute: 59, second: 59 }, timeKnown: false }
    expect(transitSeries({ input: other, settings: GEO_TRUE, bodies: [...PLANET_IDS], startJdUt: S, endJdUt: E, elongation: true })).toStrictEqual(base)
    const retro = settingsOf({ 'core.nodes.type': 'true', 'core.nodes.alwaysRetrograde': true })
    expect(series(retro, S, E).series).toStrictEqual(base.series)
    // geocentric: the observer is not read
    expect(series(GEO_MEAN, S, E, [...PLANET_IDS], OBSERVERS[2]!)).toStrictEqual(series(GEO_MEAN, S, E))
  })
})

describe('GO4 samples are the chart position function (IR-SKY §3.2, §3.5; §7.1 item 2)', () => {
  // 36 months, all nine, with elongations: every sample against siderealPosition (true node: the §3.2 central difference)
  const S = 2460676.5
  const E = S + 1095.75

  it.each(BASES)('$name', ({ s }) => {
    const r = series(s, S, E)
    const bad: string[] = []
    const sunAt = (t: number) => P(t, 'Su', s)
    for (const b of r.series) {
      for (const p of b.patches) {
        for (let j = 0; j < p.n; j++) {
          const t = p.t0 + j * p.stepDays
          const self: PlanetId = b.body === 'Ke' ? 'Ra' : b.body
          const x = P(t, self, s)
          const lon = b.body === 'Ke' ? norm(x.lon + 180) : x.lon
          const speed = self === 'Ra' && s.core.nodes.type === 'true' ? nodeRate(t, s) : x.speedLon
          if (p.lon[j] !== lon || p.speed[j] !== speed) bad.push(`${b.body} ${t}: ${p.lon[j]} ${p.speed[j]} vs ${lon} ${speed}`)
        }
      }
    }
    for (const e of r.elongation ?? []) {
      const lp = bodyOf(r, e.body).patches
      e.patches.forEach((p, k) => {
        for (let j = 0; j < p.n; j++) {
          const su = sunAt(p.t0 + j * p.stepDays)
          const b = lp[k]!
          if (p.e[j] !== signedDiff(b.lon[j]!, su.lon) || p.eRate[j] !== b.speed[j]! - su.speedLon) bad.push(`e ${e.body} ${p.t0 + j * p.stepDays}`)
          if (!(p.e[j]! >= -180 && p.e[j]! < 180)) bad.push(`e ${e.body} out of [−180, 180)`)
        }
      })
    }
    expect(bad.slice(0, 5)).toEqual([])
    // Ketu = Rāhu + 180° at every sample (above) and on the interpolant within 1e-9° (INSTRUMENTS-PORT §5.3)
    const ra = lonSeries(bodyOf(r, 'Ra'))
    const ke = lonSeries(bodyOf(r, 'Ke'))
    let worst = 0
    for (let t = S; t <= E; t += 0.37) worst = Math.max(worst, circ(at(ke, t), norm(at(ra, t) + 180)))
    expect(worst).toBeLessThanOrEqual(1e-9)
  })

  it('bodySeries (§3.2, IR-PA3 R1): each series of transitSeries, bit for bit, with the same window checks', () => {
    for (const { s } of BASES) {
      const r = series(s, 2460676.3, 2460679.9, [...PLANET_IDS], DELHI, true)
      for (const b of r.series) expect(bodySeries(b.body, 2460676.3, 2460679.9, s, DELHI), b.body).toStrictEqual(b)
    }
    const { jdUtMax } = ephemerisRange()
    expect(codeOf(() => bodySeries('As' as PlanetId, 2460676.5, 2460677.5, GEO_MEAN, DELHI))).toBe('INVALID_INPUT')
    expect(codeOf(() => bodySeries('Sa', 2460677.5, 2460676.5, GEO_MEAN, DELHI))).toBe('INVALID_INPUT')
    expect(codeOf(() => bodySeries('Sa', jdUtMax - 1, jdUtMax + 1e-6, GEO_MEAN, DELHI))).toBe('DATE_OUT_OF_RANGE')
    expect(codeOf(() => bodySeries('Sa', 2460676.5, 2460677.5, GEO_MEAN, DELHI, { signal: { aborted: true } }))).toBe('CANCELLED')
  })

  it('the true node at the range ends: the central difference is one-sided and stays inside the range', () => {
    const { jdUtMin, jdUtMax } = ephemerisRange()
    for (const [a, b] of [
      [jdUtMin, jdUtMin + 2],
      [jdUtMax - 2, jdUtMax],
    ] as const) {
      const ra = bodyOf(series(GEO_TRUE, a, b, ['Ra']), 'Ra')
      for (const p of ra.patches) for (let j = 0; j < p.n; j++) expect(p.speed[j]).toBe(nodeRate(p.t0 + j * p.stepDays, GEO_TRUE))
      expect(ra.patches[0]!.t0).toBeGreaterThanOrEqual(jdUtMin)
    }
  })
})

describe('GO4 and SU2 bounds: |H − P| ≤ maxErrorDeg (IR-SKY §3.4, §3.5; §7.1 item 3)', () => {
  it.each(BASES)('$name: 2 000 random instants 1800–2400, every body and every elongation', ({ s }) => {
    const { jdUtMin, jdUtMax } = ephemerisRange()
    const rand = rng(s.core.positions.topocentric ? 4242 : 2424)
    const nodesOnly = s.core.nodes.type === 'true' // the other bodies do not depend on the node type: measured once
    const bodies: PlanetId[] = nodesOnly ? ['Su', 'Ra', 'Ke'] : [...PLANET_IDS]
    const worst = new Map<string, number>()
    const note = (k: string, err: number, limit: number): void => {
      worst.set(k, Math.max(worst.get(k) ?? 0, err / limit))
    }
    for (let i = 0; i < 2000; i++) {
      const t = jdUtMin + 1 + rand() * (jdUtMax - jdUtMin - 2)
      const place = OBSERVERS[i % OBSERVERS.length]!
      const r = series(s, t - 1e-3, t + 1e-3, bodies, place)
      const su = P(t, 'Su', s, place)
      for (const b of r.series) {
        const x = P(t, b.body, s, place)
        note(b.body, circ(at(lonSeries(b), t), x.lon), b.maxErrorDeg)
        if (b.body === 'Su') continue
        const e = elongOf(r, b.body)
        note(`e ${b.body}`, circ(at(elongSeries(e), t), signedDiff(x.lon, su.lon)), e.maxErrorDeg)
      }
    }
    // each entry is the worst |H − P| as a fraction of the declared bound
    for (const [k, frac] of worst) expect(frac, k).toBeLessThanOrEqual(1)
    expect(worst.size).toBe(nodesOnly ? 5 : 17)
  })

  /** The worst |H − P| of one body every 1/1024 d over T ± 2 d (§7.1 item 3: a peak near s = 1/3 of a step falls between coarser points). */
  const probe = (s: CalcSettings, body: PlanetId, T: number): { worst: number; maxErrorDeg: number } => {
    const b = bodyOf(series(s, T - 2.5, T + 2.5, [body], DELHI, false), body)
    const h = lonSeries(b)
    let worst = 0
    for (let k = -2048; k <= 2048; k++) worst = Math.max(worst, circ(at(h, T + k / 1024), P(T + k / 1024, body, s).lon))
    return { worst, maxErrorDeg: b.maxErrorDeg }
  }

  it('the deflection probes, geocentric: the worst superior conjunction of each body on the engine’s grid k·1 d (§3.4, §12 defl2.py)', () => {
    // [body, instant of the worst error, the §12 figure]: the probe reaches the peak (95% of the figure) and stays within M_B
    const worstOnGrid: [PlanetId, number, number][] = [
      ['Me', 2593392.34, 1.6895e-3],
      ['Ve', 2581916.57, 6.42e-4],
      ['Ma', 2477426.42, 9.798e-4],
      ['Ju', 2499942.36, 3.0668e-3],
      ['Sa', 2539401.81, 2.4875e-3],
    ]
    for (const [body, T, figure] of worstOnGrid) {
      const { worst, maxErrorDeg } = probe(GEO_MEAN, body, T)
      expect(worst, `${body} at ${T}: the probe finds the peak`).toBeGreaterThanOrEqual(0.95 * figure)
      expect(worst, `${body} at ${T}`).toBeLessThanOrEqual(maxErrorDeg)
    }
  })

  it('the deflection probes, topocentric: the worst superior conjunctions for the step 1/4 d (§3.4, §12 defl2.py, defl3.py)', () => {
    const worstForQuarterDay: [PlanetId, number][] = [
      ['Me', 2576589.84],
      ['Me', 2434871.5],
      ['Ve', 2546302.61],
      ['Ma', 2402551.95],
      ['Ju', 2463232.86],
      ['Sa', 2383620.91],
      ['Sa', 2555654.69],
    ]
    for (const [body, T] of worstForQuarterDay) {
      const { worst, maxErrorDeg } = probe(TOPO_MEAN, body, T)
      expect(worst, `${body} at ${T}`).toBeLessThanOrEqual(maxErrorDeg)
    }
  })

  it('the topocentric Moon at its worst close perigee (§3.4, §12 moontopo.py): above the random intervals’ 1.15e-4, within M_Mo', () => {
    // the equatorial observer at 180° E; the peak at JD 2451919.844 (2001-01-10 08:15 UT), on the 1/1024-d lattice
    const place: Place = { name: 'Equator, 180° E', lat: 0, lon: 180, elevation: 0, tz: 'UTC' }
    const T = 2451919 + 864 / 1024
    const mo = bodyOf(series(TOPO_MEAN, T - 1, T + 1, ['Mo'], place, false), 'Mo')
    expect(mo.patches.map((p) => p.stepDays)).toEqual([1 / 16])
    const h = lonSeries(mo)
    let worst = 0
    for (let k = -512; k <= 512; k++) worst = Math.max(worst, circ(at(h, T + k / 1024), P(T + k / 1024, 'Mo', TOPO_MEAN, place).lon))
    expect(worst, 'the probe finds the peak of §3.4 (1.186e-4)').toBeGreaterThanOrEqual(0.95 * 1.186e-4)
    expect(worst, 'more than the random intervals found').toBeGreaterThan(1.15e-4)
    expect(worst).toBeLessThanOrEqual(mo.maxErrorDeg)
  })

  /** One §3.10 passage: the ayanāṃśa, the instant, the basis, and the table's figures from 1e-7 up. */
  interface Passage {
    mode: string
    T: number
    topocentric: boolean
    figures: Partial<Record<PlanetId, number>>
  }
  /**
   * §3.10 under ruling C1 (R17 option (a)): at the Sun's passage of the reference star of TRUE_PUSHYA (2026-08-01
   * 07:34:12 UT), TRUE_REVATI (2025-04-09 20:20:22 UT) and TRUE_CITRA (2025-10-17 07:44:43 UT), every 1/1024 d over
   * ± 1 d about the passage's JD to three decimals (`T`, within 41 s of the passage), each series has §3.4's M_B and
   * stays within it, and so does each elongation. The probe finds at least 95% of each figure of §3.10's table from 1e-7
   * up (§7.1 item 3); below that the twins' SE builds part, so the table's smaller figures are not listed here.
   */
  it.each<Passage>([
    { mode: 'TRUE_PUSHYA', T: 2461253.815, topocentric: false, figures: { Mo: 6.816e-6, Ju: 1.503e-7 } },
    { mode: 'TRUE_PUSHYA', T: 2461253.815, topocentric: true, figures: { Su: 2.631e-5, Mo: 7.814e-5, Ju: 4.791e-6 } },
    { mode: 'TRUE_REVATI', T: 2460775.347, topocentric: false, figures: { Mo: 1.821e-5 } },
    { mode: 'TRUE_REVATI', T: 2460775.347, topocentric: true, figures: { Su: 2.726e-5, Mo: 7.12e-5, Ju: 4.633e-6 } },
    { mode: 'TRUE_CITRA', T: 2460965.823, topocentric: false, figures: { Mo: 1.8e-5 } },
    { mode: 'TRUE_CITRA', T: 2460965.823, topocentric: true, figures: { Su: 2.669e-5, Mo: 7.182e-5, Ju: 5.945e-6 } },
  ])('the star-anchored passage, GO4 $mode, topocentric $topocentric (§3.10, ruling C1): every longitude and elongation within its bound', ({ mode, T, topocentric, figures }) => {
    const s = settingsOf({ 'core.ayanamsa.mode': mode, 'core.positions.topocentric': topocentric })
    const r = series(s, T - 2, T + 2, ['Su', 'Mo', 'Ju', 'Ra'], DELHI, true)
    const worst = (h: Series, want: (t: number) => number): number => {
      let w = 0
      for (let i = -1024; i <= 1024; i++) w = Math.max(w, circ(at(h, T + i / 1024), want(T + i / 1024)))
      return w
    }
    expect(r.series.map((b) => b.body)).toEqual(['Su', 'Mo', 'Ju', 'Ra'])
    for (const b of r.series) {
      const w = worst(lonSeries(b), (t) => P(t, b.body, s).lon)
      expect(b.maxErrorDeg, `${b.body}: §3.4's M_B`).toBe(specM(b.body, s))
      expect(w, b.body).toBeLessThanOrEqual(b.maxErrorDeg)
      const figure = figures[b.body]
      if (figure !== undefined) expect(w, `${b.body}: the probe finds §3.10's figure`).toBeGreaterThanOrEqual(0.95 * figure)
    }
    expect((r.elongation ?? []).map((e) => e.body)).toEqual(['Mo', 'Ju', 'Ra'])
    for (const e of r.elongation ?? []) {
      const w = worst(elongSeries(e), (t) => signedDiff(P(t, e.body, s).lon, P(t, 'Su', s).lon))
      expect(w, `e ${e.body}`).toBeLessThanOrEqual(e.maxErrorDeg)
    }
  })

  /**
   * §3.10, §7.1 item 3: the passages probed are where SE's own ayanāṃśa, with the Sun's deflection of the star, leaves
   * AC §2.2.1 (1): the largest difference every 1/1440 d over the passage ± 1 d is at least 95% of the swing §3.10
   * prints. A series sampled on SE's own ayanāṃśa fails the probes above.
   */
  it.each([
    { mode: 'TRUE_PUSHYA', T: 2461253.815, swing: 2.668 },
    { mode: 'TRUE_REVATI', T: 2460775.347, swing: 1.095 },
  ])("the $mode passage is there: SE's own ayanāṃśa leaves AC §2.2.1 (1) by §3.10's $swing″", ({ mode, T, swing }) => {
    const s = settingsOf({ 'core.ayanamsa.mode': mode })
    let worst = 0
    for (let k = -1440; k <= 1440; k++) {
      const t = T + k / 1440
      const one = trueAyanamsaUt(t, s) // AC §2.2.1 (1); it also sets the sidereal mode for SE's own value below
      worst = Math.max(worst, Math.abs(get_ayanamsa_ex_ut(t, SE.SEFLG_SWIEPH).data - one) * 3600)
    }
    expect(worst).toBeGreaterThanOrEqual(0.95 * swing)
  })

  it('V-GO4-19: the true-node outlier of F1: a sample on it takes the central difference, and the bound holds around it', () => {
    const v = vec('V-GO4-19')
    const T = v['jdUt'] as number
    const inp = v['inputs'] as { lonMinus: number; lonPlus: number; halfDays: number }
    const derived = (inp.lonPlus - inp.lonMinus) / (2 * inp.halfDays)
    expect(Math.abs(derived - (v['expectedSpeed'] as number))).toBeLessThanOrEqual(5e-8)
    // The working's inputs are the true node's geocentric Lahiri longitudes at T ± 1/8 d from pyswisseph 2.10.03; the
    // engine's SE 2.10.04 extrapolates ΔT for 2029 0.64 s longer, which moves the node by 4e-8° (0.00014″). So the
    // inputs agree within 1e-7°, and a speed from them within 2 × 1e-7 / 0.25 = 8e-7 °/d.
    expect(Math.abs(P(T - 0.125, 'Ra', GEO_TRUE).lon - inp.lonMinus)).toBeLessThanOrEqual(1e-7)
    expect(Math.abs(P(T + 0.125, 'Ra', GEO_TRUE).lon - inp.lonPlus)).toBeLessThanOrEqual(1e-7)
    // SE's own speed there is the outlier (§10 F1), in either version: why the series does not use it
    const se = P(T, 'Ra', GEO_TRUE).speedLon
    expect(Math.abs(se - (v['outlier'] as { seSpeedLon: number }).seSpeedLon)).toBeLessThanOrEqual(1e-4)
    expect(Math.abs(se - derived)).toBeGreaterThan(0.1)
    for (const s of [TOPO_TRUE, GEO_TRUE]) {
      const ra = bodyOf(series(s, T - 3, T + 3, ['Ra'], DELHI, false), 'Ra')
      if (s.core.positions.topocentric) {
        const p = ra.patches[0]!
        const j = (T - p.t0) / p.stepDays
        expect(Number.isInteger(j)).toBe(true) // the topocentric grid (1/4 d) puts a sample on T
        expect(Math.abs(p.speed[j]! - derived)).toBeLessThanOrEqual(8e-7)
        expect(p.speed[j]).toBe(nodeRate(T, s))
      }
      const h = lonSeries(ra)
      let worst = 0
      for (let k = -2048; k <= 2048; k++) worst = Math.max(worst, circ(at(h, T + k / 1024), P(T + k / 1024, 'Ra', s).lon))
      expect(worst).toBeLessThanOrEqual(ra.maxErrorDeg)
    }
  })

  it('the edge patches at both range ends, true nodes: every series and elongation within maxErrorDeg every 1/1024 d; the true node at its figure (§3.4 "The edge patches")', () => {
    const { jdUtMin, jdUtMax } = ephemerisRange()
    // [basis, range end, the true node's §3.4 figure there (the one-sided difference of §3.2 at the range end)]
    const ends: [CalcSettings, 'low' | 'high', number][] = [
      [GEO_TRUE, 'low', 1.69e-4],
      [GEO_TRUE, 'high', 5.35e-5],
      [TOPO_TRUE, 'low', 7.53e-5],
      [TOPO_TRUE, 'high', 2.63e-5],
    ]
    for (const [s, end, figure] of ends) {
      const r = end === 'low' ? series(s, jdUtMin, jdUtMin + 2) : series(s, jdUtMax - 2, jdUtMax)
      const label = `${s.core.positions.topocentric ? 'topocentric' : 'geocentric'}, ${end} end`
      let node = 0
      for (const b of r.series) {
        const edge = end === 'low' ? b.patches[0]! : b.patches[b.patches.length - 1]!
        const step = !s.core.positions.topocentric ? 1 : b.body === 'Mo' ? 1 / 16 : 1 / 4
        // the patch measured is the edge patch of §2.1: two samples, shorter than the body's step
        expect([edge.n, edge.stepDays < step], `${label} ${b.body}`).toEqual([2, true])
        const lon = lonSeries(b)
        const e = b.body === 'Su' ? null : elongSeries(elongOf(r, b.body))
        let worst = 0
        let worstE = 0
        for (let t = edge.t0; t <= edge.t0 + edge.stepDays; t += 1 / 1024) {
          const x = P(t, b.body, s)
          worst = Math.max(worst, circ(at(lon, t), x.lon))
          if (e !== null) worstE = Math.max(worstE, circ(at(e, t), signedDiff(x.lon, P(t, 'Su', s).lon)))
        }
        expect(worst, `${label} ${b.body}`).toBeLessThanOrEqual(b.maxErrorDeg)
        if (b.body !== 'Su') expect(worstE, `${label} e ${b.body}`).toBeLessThanOrEqual(elongOf(r, b.body).maxErrorDeg)
        if (b.body === 'Ra') node = worst
      }
      expect(node, `${label}: the probe finds the true node's figure`).toBeGreaterThanOrEqual(0.95 * figure)
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// §6.1 External vectors (GO4, SU2)
// ---------------------------------------------------------------------------------------------------

describe('GO4 and SU2 external vectors (IR-SKY §6.1)', () => {
  it('V-GO4-01 … 10: PAC-NL26 printed longitudes at 0h TT, within M_B + 0.001°', () => {
    const list = vecs('V-GO4-').filter((v) => /^V-GO4-(0\d|10)$/.test(v.id))
    expect(list.map((v) => v.id)).toEqual(['V-GO4-01', 'V-GO4-02', 'V-GO4-03', 'V-GO4-04', 'V-GO4-05', 'V-GO4-06', 'V-GO4-07', 'V-GO4-08', 'V-GO4-09', 'V-GO4-10'])
    const ser = list[0]!['series'] as { startJdUt: number; endJdUt: number }
    const r = series(GEO_MEAN, ser.startJdUt, ser.endJdUt, [...PLANET_IDS], DELHI, false)
    for (const v of list) {
      expect(v.provenance).toBe('published')
      const b = bodyOf(r, v['body'] as PlanetId)
      const t = jdOfTt(v['tt'] as string)
      const d = circ(at(lonSeries(b), t), dmsDeg(v['dms'] as number[]))
      expect(d, `${v.id} (${(d * 3600).toFixed(3)}″)`).toBeLessThanOrEqual(b.maxErrorDeg + (v['toleranceExtraDeg'] as number))
    }
  })

  it('V-GO4-11a … e: elongation from the two printed rows of the day, within M_B + M_Su + 0.002°', () => {
    const list = vecs('V-GO4-11')
    expect(list).toHaveLength(5)
    const ser = list[0]!['series'] as { startJdUt: number; endJdUt: number }
    const r = series(GEO_MEAN, ser.startJdUt, ser.endJdUt)
    for (const v of list) {
      const rows = v['rows'] as { lon: number[]; sun: number[] }
      const want = signedDiff(dmsDeg(rows.lon), dmsDeg(rows.sun)) // the working, re-derived from the printed rows
      expect(Math.abs(want - (v['expectedDeg'] as number)), v.id).toBeLessThanOrEqual(1e-7)
      const e = elongOf(r, v['body'] as PlanetId)
      const got = signedDiff(at(elongSeries(e), jdOfTt(v['tt'] as string)), 0)
      expect(Math.abs(got - want), v.id).toBeLessThanOrEqual(e.maxErrorDeg + (v['toleranceExtraDeg'] as number))
    }
  })

  it('V-GO4-12 … 15: the Moon’s elongation at the USNO phase instants (0, ±90, ±180), within ė × 30 s + M_Mo + M_Su', () => {
    const list = vecs('V-GO4-1').filter((x) => /^V-GO4-1[2-5]$/.test(x.id))
    expect(list).toHaveLength(4)
    for (const v of list) {
      const ser = v['series'] as { start: string; days: number }
      const start = jdOfUtc(ser.start.replace('Z', ':00Z'))
      const r = series(GEO_MEAN, start, start + ser.days, ['Su', 'Mo'])
      const e = elongOf(r, 'Mo')
      expect(patchTriples(e)[0]![1]).toBe(1)
      const t = jdOfUtc((v['ut'] as string).replace('Z', ':00Z'))
      // §6.1: the vector's rate ė bounds the chart's elongation rate over the printed minute ± 30 s, rounded up to 0.001 °/d
      const rate = v['elongRateDegPerDay'] as number
      const rates = [-30, 0, 30].map((dt) => P(t + dt / 86_400, 'Mo', GEO_MEAN).speedLon - P(t + dt / 86_400, 'Su', GEO_MEAN).speedLon)
      expect(Math.max(...rates), v.id).toBeLessThanOrEqual(rate)
      expect(rate - Math.max(...rates), v.id).toBeLessThan(0.001)
      const tol = (rate * 30) / 86_400 + specM('Mo', GEO_MEAN) + specM('Su', GEO_MEAN)
      expect(circ(at(elongSeries(e), t), v['expectedDeg'] as number), v.id).toBeLessThanOrEqual(tol)
    }
  })

  it('V-GO4-16, 17: mean Rāhu enters Kumbha and Ketu Siṃha at VAYA’s minute (2025-05-18T14:04Z)', () => {
    for (const id of ['V-GO4-16', 'V-GO4-17']) {
      const v = vec(id)
      expect(v.provenance).toBe('published')
      const ser = v['series'] as { startJdUt: number; endJdUt: number; patches: [number, number, number][] }
      const r = series(GEO_MEAN, ser.startJdUt, ser.endJdUt, ['Ra', 'Ke'], DELHI, false)
      const b = bodyOf(r, v['body'] as PlanetId)
      expect(patchTriples(b)).toEqual(ser.patches)
      const tol = (3 / 1440) * 0.053 + b.maxErrorDeg
      expect(circ(at(lonSeries(b), jdOfUtc('2025-05-18T14:04:00Z')), v['expectedDeg'] as number), id).toBeLessThanOrEqual(tol)
    }
  })

  it('V-GO4-16 fit: the page names no node type or zone; the mean node read in UTC fits, the true node and an IST reading do not', () => {
    const fit = vec('V-GO4-16')['fit'] as { meanNode330Ut: string; trueNode330Ut: string; istReadingUt: string }
    /** The instant in [a, b] where the chart's Rāhu (settings s) passes 330°, by bisection on the position function. */
    const crossing330 = (s: CalcSettings, a: number, b: number): number => {
      const g = (t: number): number => signedDiff(P(t, 'Ra', s).lon, 330)
      const ga = g(a)
      expect(ga * g(b), 'one crossing in the bracket').toBeLessThan(0)
      let lo = a
      let hi = b
      for (let i = 0; i < 50; i++) {
        const m = (lo + hi) / 2
        if ((g(m) < 0) === (ga < 0)) lo = m
        else hi = m
      }
      return (lo + hi) / 2
    }
    // the mean node reaches 330° inside VAYA's minute, at the tabled second (± 2 s: the two SE versions' ΔT)
    const mean = crossing330(GEO_MEAN, jdOfUtc(fit.meanNode330Ut) - 0.1, jdOfUtc(fit.meanNode330Ut) + 0.1)
    expect(Math.abs(mean - jdOfUtc(fit.meanNode330Ut)) * 86_400).toBeLessThanOrEqual(2)
    expect(mean).toBeGreaterThanOrEqual(jdOfUtc('2025-05-18T14:04:00Z'))
    expect(mean).toBeLessThan(jdOfUtc('2025-05-18T14:05:00Z'))
    // the true node reaches it eleven days later: VAYA's instant is not the true node's
    const trueNode = crossing330(GEO_TRUE, jdOfUtc(fit.trueNode330Ut) - 0.1, jdOfUtc(fit.trueNode330Ut) + 0.1)
    expect(Math.abs(trueNode - jdOfUtc(fit.trueNode330Ut)) * 86_400).toBeLessThanOrEqual(2)
    expect(circ(P(jdOfUtc('2025-05-18T14:04:00Z'), 'Ra', GEO_TRUE).lon, 330)).toBeGreaterThan(0.1)
    // the minute read as IST (08:34 UT) leaves the mean node about 0.012° from 330°, outside the tolerance
    const tol = (3 / 1440) * 0.053 + specM('Ra', GEO_MEAN)
    const ist = circ(P(jdOfUtc(fit.istReadingUt), 'Ra', GEO_MEAN).lon, 330)
    expect(ist).toBeGreaterThan(tol)
    expect(ist.toFixed(3)).toBe('0.012')
  })

  it('V-GO4-18: DE440 at every fixture instant, Su … Sa within M_B + 0.05″ and the true node against Ra_osc within M_Ra + 0.5″; the row’s figures', () => {
    const v = vec('V-GO4-18')
    expect(v.provenance).toBe('independent ephemeris')
    const de = JSON.parse(readFileSync(resolve('test/fixtures/jpl-de440.json'), 'utf8')) as {
      tolerances_arcsec: { planets_and_moon: number; true_node: number }
      cases: { id: string; jd_ut: number; de440_true_ecliptic_of_date: Record<string, number> }[]
    }
    expect(de.cases.map((c) => c.id)).toEqual(expect.arrayContaining(['ref-2000', 'ref-2025', 'r050']))
    expect(de.cases).toHaveLength(28)
    interface Worst {
      arcsec: number
      case: string
      body: string
    }
    const none = (): Worst => ({ arcsec: 0, case: '', body: '' })
    const worst = { largest: none(), moon: none(), trueNode: none(), named: none(), chart: 0 }
    const note = (w: Worst, arcsec: number, id: string, body: string): void => {
      if (arcsec > w.arcsec) Object.assign(w, { arcsec, case: id, body })
    }
    const figures = v['figures'] as Record<string, Worst & { cases?: string[]; bodies?: string[] }> & { chartVsDe440MaxArcsec: number }
    const named = figures['namedCases']!
    for (const c of de.cases) {
      const t = c.jd_ut
      const r = series(GEO_TRUE, t - 1, t + 1, ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra'], DELHI, false)
      const ayan = trueAyanamsaUt(t, GEO_TRUE)
      for (const b of r.series) {
        const key = b.body === 'Ra' ? 'Ra_osc' : b.body
        const tolArcsec = b.body === 'Ra' ? de.tolerances_arcsec.true_node : de.tolerances_arcsec.planets_and_moon
        const d = circ(norm(at(lonSeries(b), t) + ayan), c.de440_true_ecliptic_of_date[key]!)
        expect(d, `${c.id} ${b.body}: ${(d * 3600).toFixed(3)}″`).toBeLessThanOrEqual(b.maxErrorDeg + tolArcsec / 3600)
        if (b.body === 'Ra') {
          note(worst.trueNode, d * 3600, c.id, b.body)
          continue
        }
        note(worst.largest, d * 3600, c.id, b.body)
        if (b.body === 'Mo') note(worst.moon, d * 3600, c.id, b.body)
        if (named.cases!.includes(c.id) && named.bodies!.includes(b.body)) note(worst.named, d * 3600, c.id, b.body)
        // the chart's own position against DE440: what is left is the series' H − P
        worst.chart = Math.max(worst.chart, circ(norm(P(t, b.body, GEO_TRUE).lon + ayan), c.de440_true_ecliptic_of_date[key]!) * 3600)
      }
    }
    // §6.1's figures for the engine, printed to 3 decimals
    const printed = (w: Worst) => [w.arcsec.toFixed(3), w.case]
    expect(printed(worst.largest)).toEqual([figures['largest']!.arcsec.toFixed(3), figures['largest']!.case])
    expect(worst.largest.body).toBe(figures['largest']!.body)
    expect(printed(worst.moon)).toEqual([figures['moon']!.arcsec.toFixed(3), figures['moon']!.case])
    expect(printed(worst.trueNode)).toEqual([figures['trueNode']!.arcsec.toFixed(3), figures['trueNode']!.case])
    expect(printed(worst.named)).toEqual([named.arcsec.toFixed(3), named.case])
    expect(worst.named.body).toBe(named.body)
    expect(worst.chart.toFixed(3)).toBe(figures.chartVsDe440MaxArcsec.toFixed(3))
  })
})

// ---------------------------------------------------------------------------------------------------
// §3.9 The day range of an elongation (T1-10 under an unknown birth time)
// ---------------------------------------------------------------------------------------------------

describe('the day range of e over an unknown-time window (IR-SKY §3.9; §7.1 item 6)', () => {
  interface Candidate {
    t: number
    kind: 'end' | 'sample' | 'extremum'
    v: number
  }
  /**
   * §3.9, written here from the text: candidates at U0, the samples strictly inside, the interior extrema of each cubic
   * piece strictly inside, and U1; unwrapped from wrap180(e(U0)); the range widened by the series' maxErrorDeg.
   */
  const dayRange = (es: ElongationSeries, U0: number, U1: number): { lo: number; hi: number; candidates: Candidate[] } => {
    const h = elongSeries(es)
    const found: Omit<Candidate, 'v'>[] = [{ t: U0, kind: 'end' }]
    for (const p of es.patches) {
      for (let j = 0; j < p.n; j++) {
        const t = p.t0 + j * p.stepDays
        if (t > U0 && t < U1) found.push({ t, kind: 'sample' })
      }
      for (let j = 0; j + 1 < p.n; j++) {
        const step = p.stepDays
        const ta = p.t0 + j * step
        const ya = p.e[j]!
        const yb = ya + wrap180(p.e[j + 1]! - ya)
        const va = p.eRate[j]!
        const vb = p.eRate[j + 1]!
        const A = 6 * (ya - yb) + 3 * step * (va + vb)
        const B = 6 * (yb - ya) - 2 * step * (2 * va + vb)
        const C = step * va
        const roots: number[] = []
        if (A === 0) {
          if (B !== 0) roots.push(-C / B)
        } else {
          const disc = B * B - 4 * A * C
          if (disc >= 0) {
            // the two roots without cancellation: q = −(B ± √disc)/2 with the sign of B, then q/A and C/q
            const q = B >= 0 ? -0.5 * (B + Math.sqrt(disc)) : -0.5 * (B - Math.sqrt(disc))
            roots.push(q / A)
            if (q !== 0) roots.push(C / q)
          }
        }
        for (const s of roots) {
          const t = ta + s * step
          if (s > 0 && s < 1 && t > U0 && t < U1) found.push({ t, kind: 'extremum' })
        }
      }
    }
    found.push({ t: U1, kind: 'end' })
    found.sort((a, b) => a.t - b.t)
    const candidates: Candidate[] = []
    for (const c of found) {
      const e = at(h, c.t)
      const prev = candidates[candidates.length - 1]
      candidates.push({ ...c, v: prev === undefined ? wrap180(e) : prev.v + wrap180(e - prev.v) })
    }
    const vs = candidates.map((c) => c.v)
    return { lo: Math.min(...vs) - es.maxErrorDeg, hi: Math.max(...vs) + es.maxErrorDeg, candidates }
  }
  /** An angle at every minute of [U0, U1] (1 441 instants), unwrapped from its value at U0. */
  const minuteScan = (U0: number, U1: number, value: (t: number) => number): number[] => {
    const out: number[] = []
    for (let k = 0; k <= 1440; k++) {
      const e = value(U0 + (k * (U1 - U0)) / 1440)
      const prev = out[out.length - 1]
      out.push(prev === undefined ? wrap180(e) : prev + wrap180(e - prev))
    }
    return out
  }
  const chartE = (body: PlanetId) => (t: number): number => {
    const self: PlanetId = body === 'Ke' ? 'Ra' : body
    const lon = body === 'Ke' ? norm(P(t, self, GEO_MEAN).lon + 180) : P(t, self, GEO_MEAN).lon
    return signedDiff(lon, P(t, 'Su', GEO_MEAN).lon)
  }
  const BODIES: PlanetId[] = ['Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
  interface DayVector extends Vector {
    window: { U0: number; U1: number }
    trueRange: Record<string, [number, number]>
    samplesInside: Record<string, number[]>
  }

  /** The rule's guarantees for every body of one window; returns each body's day range, minute range and candidates. */
  const checkWindow = (v: DayVector) => {
    const { U0, U1 } = v.window
    const r = series(GEO_MEAN, U0, U1)
    const out = new Map<PlanetId, { lo: number; hi: number; M: number; truth: number[]; candidates: Candidate[]; es: ElongationSeries }>()
    for (const body of BODIES) {
      const es = elongOf(r, body)
      const M = es.maxErrorDeg
      const { lo, hi, candidates } = dayRange(es, U0, U1)
      expect(hi - lo, `${v.id} ${body}`).toBeLessThan(360)
      const raw = minuteScan(U0, U1, chartE(body))
      // the truth in the range's branch (its first value is within M of the first candidate's)
      const truth = raw.map((x) => x - 360 * Math.round((raw[0]! - candidates[0]!.v) / 360))
      // [lo, hi] contains the chart's e at every minute of the day
      for (const x of truth) expect(norm(x - lo), `${v.id} ${body} covers ${x}`).toBeLessThanOrEqual(hi - lo)
      // the candidates' extent is the interpolant's (its own minute scan lies inside) and within M of the true extent
      const interp = minuteScan(U0, U1, (t) => at(elongSeries(es), t)).map((x, k) => x - 360 * Math.round((x - truth[k]!) / 360))
      expect(Math.min(...interp), `${v.id} ${body}`).toBeGreaterThanOrEqual(lo + M - 1e-9)
      expect(Math.max(...interp), `${v.id} ${body}`).toBeLessThanOrEqual(hi - M + 1e-9)
      expect(Math.abs(lo + M - Math.min(...truth)), `${v.id} ${body} least`).toBeLessThanOrEqual(M + 1e-7)
      expect(Math.abs(hi - M - Math.max(...truth)), `${v.id} ${body} greatest`).toBeLessThanOrEqual(M + 1e-7)
      out.set(body, { lo, hi, M, truth, candidates, es })
    }
    // the tabled true ranges (SE, pyswisseph) agree with the engine's minute scan to their 4 printed decimals
    for (const [body, [a, b]] of Object.entries(v.trueRange)) {
      const { truth } = out.get(body as PlanetId)!
      expect(Math.abs(Math.min(...truth) - a), `${v.id} ${body} least`).toBeLessThanOrEqual(1e-4)
      expect(Math.abs(Math.max(...truth) - b), `${v.id} ${body} greatest`).toBeLessThanOrEqual(1e-4)
    }
    return out
  }

  it('V-GO4-21a: BIRTH-01’s day, all eight: the range covers the day; the samples alone collapse it and the reply’s overstate it; the Moon’s crosses ±180', () => {
    const v = vec('V-GO4-21a') as DayVector
    const { U0, U1 } = v.window
    expect(v.provenance).toBe('derived')
    const days = checkWindow(v)
    for (const body of BODIES) {
      const { candidates, es } = days.get(body)!
      const inside = candidates.filter((c) => c.kind === 'sample')
      expect(inside, `${body}: one sample of the grid inside the day`).toHaveLength(1)
      expect(candidates.filter((c) => c.kind === 'end').map((c) => c.t)).toEqual([U0, U1])
      expect(es.patches.map((p) => [p.t0, p.n])).toEqual([[2460689, 3]])
    }
    const me = days.get('Me')!
    const meInside = me.candidates.filter((c) => c.kind === 'sample').map((c) => c.v)
    expect(Math.abs(meInside[0]! - v.samplesInside['Me']![0]!)).toBeLessThanOrEqual(1e-4)
    // the samples alone: one value, which misses the day's least e by far more than M
    expect(meInside[0]! - Math.min(...me.truth)).toBeGreaterThan(0.3)
    // the reply's three samples (as tabled) overstate the day at both ends by more than M
    const replyMe = me.es.patches[0]!.e
    for (const body of ['Me', 'Ve', 'Mo'] as const) {
      const tabled = (v['replySamples'] as Record<string, number[]>)[body]!
      days.get(body)!.es.patches[0]!.e.forEach((x, j) => expect(circ(x, tabled[j]!), `${body} sample ${j}`).toBeLessThanOrEqual(1e-4))
    }
    expect(Math.min(...me.truth) - Math.min(...replyMe)).toBeGreaterThan(me.M)
    expect(Math.max(...replyMe) - Math.max(...me.truth)).toBeGreaterThan(me.M)
    // the Moon passes full (e = ±180) during the day: the range is one unwrapped arc through 180
    const mo = days.get('Mo')!
    expect(mo.lo).toBeLessThan(180)
    expect(mo.hi).toBeGreaterThan(180)
    expect(Math.abs(mo.lo + mo.M - v.trueRange['Mo']![0])).toBeLessThanOrEqual(mo.M + 1e-4)
    expect(Math.abs(mo.hi - mo.M - v.trueRange['Mo']![1])).toBeLessThanOrEqual(mo.M + 1e-4)
  })

  it('V-GO4-21b: Mercury turns inside the day between two samples: the extremum is a candidate, and without it the range misses the greatest e', () => {
    const v = vec('V-GO4-21b') as DayVector
    const days = checkWindow(v)
    const me = days.get('Me')!
    const ext = me.candidates.filter((c) => c.kind === 'extremum')
    expect(ext).toHaveLength(1)
    const turn = v['extremum'] as { jdUt: number; eDeg: number }
    expect(Math.abs(ext[0]!.t - turn.jdUt), 'the interpolant turns within 15 min of the chart').toBeLessThan(0.01)
    expect(Math.abs(ext[0]!.v - turn.eDeg)).toBeLessThanOrEqual(me.M)
    const ends = (v['endValues'] as Record<string, { U0: number; U1: number }>)['Me']!
    expect(Math.abs(me.truth[0]! - ends.U0)).toBeLessThanOrEqual(1e-4)
    expect(Math.abs(me.truth[me.truth.length - 1]! - ends.U1)).toBeLessThanOrEqual(1e-4)
    const others = me.candidates.filter((c) => c.kind !== 'extremum').map((c) => c.v)
    expect(Math.max(...me.truth) - Math.max(...others), 'the candidates without the extremum miss the greatest e').toBeGreaterThan(me.M)
    // the other bodies do not turn this day
    for (const body of BODIES.filter((b) => b !== 'Me')) expect(days.get(body)!.candidates.filter((c) => c.kind === 'extremum'), body).toEqual([])
  })
})

// ---------------------------------------------------------------------------------------------------
// §3.1, §2.3 Errors and cancellation
// ---------------------------------------------------------------------------------------------------

describe('GO4 errors and cancellation (IR-SKY §3.1, §2.3)', () => {
  const S = 2460676.5
  const req = (over: Record<string, unknown>) => () =>
    transitSeries({ input: INPUT, settings: GEO_MEAN, bodies: ['Sa'], startJdUt: S, endJdUt: S + 10, ...over } as never)

  it('each §3.1 window and body row (the two ephemeris rows: test/engine/series-ephemeris.test.ts)', () => {
    const { jdUtMin, jdUtMax } = ephemerisRange()
    expect(codeOf(req({ startJdUt: Number.NaN }))).toBe('INVALID_INPUT')
    expect(codeOf(req({ endJdUt: Number.POSITIVE_INFINITY }))).toBe('INVALID_INPUT')
    expect(codeOf(req({ endJdUt: S }))).toBe('INVALID_INPUT')
    expect(codeOf(req({ endJdUt: S - 1 }))).toBe('INVALID_INPUT')
    expect(codeOf(req({ startJdUt: jdUtMin, endJdUt: jdUtMin + TRANSIT_MAX_WINDOW_DAYS + 1e-6 }))).toBe('INVALID_INPUT')
    expect(codeOf(req({ startJdUt: jdUtMin - 1e-6, endJdUt: jdUtMin + 10 }))).toBe('DATE_OUT_OF_RANGE')
    expect(codeOf(req({ startJdUt: jdUtMax - 1, endJdUt: jdUtMax + 1e-6 }))).toBe('DATE_OUT_OF_RANGE')
    expect(codeOf(req({ bodies: [] }))).toBe('INVALID_INPUT')
    expect(codeOf(req({ bodies: [...PLANET_IDS, 'Su'] }))).toBe('INVALID_INPUT')
    expect(codeOf(req({ bodies: ['Sa', 'Sa'] }))).toBe('INVALID_INPUT')
    expect(codeOf(req({ bodies: ['As'] }))).toBe('INVALID_INPUT')
    expect(codeOf(req({ startJdUt: jdUtMin, endJdUt: jdUtMin + TRANSIT_MAX_WINDOW_DAYS }))).toBe('no error')
    expect(() => req({ bodies: [] })()).toThrow(SeriesError)
  })

  it('the window limit is the transit ledger’s, 120 Julian years, the same as the IC validator’s (§3.1, §4.1)', () => {
    expect([TRANSIT_MAX_WINDOW_DAYS, INSTRUMENT_WINDOW_MAX_DAYS]).toEqual([120 * 365.25, 120 * 365.25])
    // PA1 applies the §3.1 window rows too
    const { jdUtMin, jdUtMax } = ephemerisRange()
    const pa1 = (startJdUt: number, endJdUt: number) => () => sunMoonSeries({ place: DELHI, settings: GEO_MEAN, startJdUt, endJdUt })
    expect(codeOf(pa1(Number.NaN, S))).toBe('INVALID_INPUT')
    expect(codeOf(pa1(S, S))).toBe('INVALID_INPUT')
    expect(codeOf(pa1(jdUtMin, jdUtMin + TRANSIT_MAX_WINDOW_DAYS + 1e-6))).toBe('INVALID_INPUT')
    expect(codeOf(pa1(jdUtMin - 1e-6, jdUtMin + 1))).toBe('DATE_OUT_OF_RANGE')
    expect(codeOf(pa1(jdUtMax - 1, jdUtMax + 1e-6))).toBe('DATE_OUT_OF_RANGE')
  })

  it('over IPC (main’s handler, the IC validator first) a window past the range is INVALID_INPUT at the instant, never DATE_OUT_OF_RANGE', async () => {
    const H = engineHandlers({ appVersion: 'series-test' })
    const ipc = (channel: 'transitSeries' | 'sunMoonSeries', arg: unknown) => invokeHandler(H[IPC[channel]]!, arg)
    const { jdUtMin, jdUtMax } = ephemerisRange()
    expect([JD_UT_MIN, JD_UT_MAX]).toEqual([jdUtMin, jdUtMax])
    const go4 = { input: INPUT, settings: GEO_MEAN, bodies: ['Sa'] }
    const pa1 = { place: DELHI, settings: GEO_MEAN }
    for (const [channel, base] of [
      ['transitSeries', go4],
      ['sunMoonSeries', pa1],
    ] as const) {
      const low = await ipc(channel, { ...base, startJdUt: jdUtMin - 1e-6, endJdUt: jdUtMin + 10 })
      expect(low, channel).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT', message: expect.stringMatching(/^request\.startJdUt: /) } })
      const high = await ipc(channel, { ...base, startJdUt: jdUtMax - 10, endJdUt: jdUtMax + 1e-6 })
      expect(high, channel).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT', message: expect.stringMatching(/^request\.endJdUt: /) } })
    }
    // the same windows called directly: the engine's own code (§3.1)
    expect(codeOf(() => transitSeries({ ...go4, startJdUt: jdUtMin - 1e-6, endJdUt: jdUtMin + 10 } as never))).toBe('DATE_OUT_OF_RANGE')
    // a valid request answers with the engine's value
    const ok = { ...go4, startJdUt: S, endJdUt: S + 10, elongation: true }
    expect(await ipc('transitSeries', ok)).toEqual({ ok: true, value: transitSeries(ok as never) })
    expect(await ipc('sunMoonSeries', { ...pa1, startJdUt: S, endJdUt: S + 2 })).toEqual({ ok: true, value: sunMoonSeries({ ...pa1, startJdUt: S, endJdUt: S + 2 }) })
  })

  it('an aborted signal gives CANCELLED before any work, and a signal aborted mid-way stops a long request', () => {
    const aborted = { aborted: true }
    expect(codeOf(() => transitSeries({ input: INPUT, settings: GEO_MEAN, bodies: ['Sa'], startJdUt: S, endJdUt: S + 10 }, { signal: aborted }))).toBe('CANCELLED')
    let reads = 0
    const later = {
      get aborted(): boolean {
        reads += 1
        return reads > 3
      },
    }
    expect(codeOf(() => transitSeries({ input: INPUT, settings: GEO_MEAN, bodies: ['Sa'], startJdUt: S, endJdUt: S + 36_500 }, { signal: later }))).toBe('CANCELLED')
    expect(reads).toBe(4) // after validation, before the body, at 1 000 and at 2 000 evaluations of the 36 500-day series
    expect(codeOf(() => sunMoonSeries({ place: DELHI, settings: GEO_MEAN, startJdUt: S, endJdUt: S + 1 }, { signal: aborted }))).toBe('CANCELLED')
  })
})

// ---------------------------------------------------------------------------------------------------
// §4 PA1 sunMoonSeries
// ---------------------------------------------------------------------------------------------------

const BIRTH01 = settingsOf({ 'core.ayanamsa.mode': 'RAMAN', 'panchanga.calendarAyanamsa': 'LAHIRI' })

describe('PA1 sunMoonSeries: basis, channels, identities (IR-SKY §4.1–§4.4)', () => {
  const S = 2460676.5
  const E = S + 30

  it('the calendar basis: BIRTH-01 settings give LAHIRI, geocentric; the place and core.positions.topocentric are not read', () => {
    const r = sunMoon(BIRTH01, S, E)
    expect(Object.keys(r)).toEqual(['start', 'end', 'calendarAyanamsa', 'topocentric', 'patches', 'maxErrorDeg', 'maxErrorPhase'])
    expect([r.start, r.end, r.calendarAyanamsa, r.topocentric, r.maxErrorDeg, r.maxErrorPhase]).toEqual([S, E, 'LAHIRI', false, 1e-5, 1e-6])
    expect(patchTriples(r)).toEqual([[S, 0.25, 121]])
    const lahiri = settingsOf({})
    expect(r.patches[0]!.sunLon[7]).toBe(siderealPosition(S + 7 * 0.25, 'Su', lahiri, null).lon)
    expect(sunMoon(BIRTH01, S, E, OBSERVERS[2]!)).toStrictEqual(r)
    const topo = settingsOf({ 'core.ayanamsa.mode': 'RAMAN', 'panchanga.calendarAyanamsa': 'LAHIRI', 'core.positions.topocentric': true })
    expect(sunMoon(topo, S, E)).toStrictEqual(r)
    // calendarAyanamsa 'chart' takes the chart's mode
    const chart = settingsOf({ 'core.ayanamsa.mode': 'RAMAN', 'panchanga.calendarAyanamsa': 'chart' })
    const rc = sunMoon(chart, S, E)
    expect(rc.calendarAyanamsa).toBe('RAMAN')
    expect(rc.patches[0]!.moonLon[3]).toBe(siderealPosition(S + 0.75, 'Mo', settingsOf({ 'core.ayanamsa.mode': 'RAMAN' }), null).lon)
  })

  it('every sample: the §4.3 channels of the calendar positions, phaseK the chart’s illuminated fraction of the same positions', () => {
    for (const s of [settingsOf({}), BIRTH01, settingsOf({ 'core.positions.topocentric': true })]) {
      const cs = calendarSettings(s)
      const r = sunMoon(s, S, E)
      const bad: string[] = []
      for (const p of r.patches) {
        for (let j = 0; j < p.n; j++) {
          const t = p.t0 + j * p.stepDays
          const su = siderealPosition(t, 'Su', cs, null)
          const mo = siderealPosition(t, 'Mo', cs, null)
          const want = [su.lon, su.speedLon, mo.lon, mo.speedLon, norm(mo.lon - su.lon), mo.speedLon - su.speedLon, norm(su.lon + mo.lon), su.speedLon + mo.speedLon]
          const got = [p.sunLon[j], p.sunSpeed[j], p.moonLon[j], p.moonSpeed[j], p.elong[j], p.elongRate[j], p.yogaSum[j], p.yogaRate[j]]
          if (got.some((g, k) => g !== want[k])) bad.push(`${t}: ${got} vs ${want}`)
          // the chart's own composition (bodyPositions: bodies.Mo.phase) under the geocentric calendar settings
          const chartPhase = bodyPositions(t, placeGeo(DELHI), cs).Mo.phase.illuminatedFraction
          if (p.phaseK[j] !== moonPhase(su, mo, 'geocentric').illuminatedFraction || p.phaseK[j] !== chartPhase) bad.push(`phaseK ${t}`)
          if (p.phaseKRate[j] !== phaseKRate(su, mo)) bad.push(`phaseKRate ${t}`)
        }
      }
      expect(bad.slice(0, 3)).toEqual([])
    }
  })

  it('phaseKRate is the derivative of k: against a central difference (±0.001 d) at 2 000 random instants, ≤ 1e-6 per day', () => {
    const rand = rng(48)
    const cs = calendarSettings(settingsOf({}))
    const k = (t: number): number => moonPhase(siderealPosition(t, 'Su', cs, null), siderealPosition(t, 'Mo', cs, null), 'geocentric').illuminatedFraction
    let worst = 0
    for (let i = 0; i < 2000; i++) {
      const t = 2378500 + rand() * 219000
      const rate = phaseKRate(siderealPosition(t, 'Su', cs, null), siderealPosition(t, 'Mo', cs, null))
      worst = Math.max(worst, Math.abs(rate - (k(t + 0.001) - k(t - 0.001)) / 0.002))
    }
    expect(worst).toBeLessThanOrEqual(1e-6)
  })
})

describe('PA1 bounds: |H − P| ≤ maxErrorDeg and maxErrorPhase (IR-SKY §4.5)', () => {
  it.each([
    { name: 'Lahiri', s: settingsOf({}) },
    { name: 'BIRTH-01 (chart RAMAN, calendar LAHIRI)', s: BIRTH01 },
    { name: 'True Citra', s: settingsOf({ 'core.ayanamsa.mode': 'TRUE_CITRA', 'panchanga.calendarAyanamsa': 'chart' }) },
  ])('$name: 2 000 random instants 1800–2400', ({ s }) => {
    const rand = rng(1440)
    const cs = calendarSettings(s)
    const worst = { sunLon: 0, moonLon: 0, elong: 0, yogaSum: 0, phaseK: 0 }
    for (let i = 0; i < 2000; i++) {
      const t = 2378497.6 + rand() * 219140
      const r = sunMoon(s, t - 1e-3, t + 1e-3)
      const su = siderealPosition(t, 'Su', cs, null)
      const mo = siderealPosition(t, 'Mo', cs, null)
      const want = { sunLon: su.lon, moonLon: mo.lon, elong: norm(mo.lon - su.lon), yogaSum: norm(su.lon + mo.lon) }
      for (const ch of ['sunLon', 'moonLon', 'elong', 'yogaSum'] as const) worst[ch] = Math.max(worst[ch], circ(at(channel(r, ch), t), want[ch]))
      worst.phaseK = Math.max(worst.phaseK, Math.abs(at(channel(r, 'phaseK'), t) - moonPhase(su, mo, 'geocentric').illuminatedFraction))
    }
    for (const ch of ['sunLon', 'moonLon', 'elong', 'yogaSum'] as const) expect(worst[ch], ch).toBeLessThanOrEqual(1e-5)
    expect(worst.phaseK).toBeLessThanOrEqual(1e-6)
  })
})

describe('PA1 at the star-anchored passages (IR-SKY §3.10, ruling C1)', () => {
  /** §3.10's PA1 figures from 1e-7 up (`sunLon` is below it), found to at least 95%; every channel within its bound. */
  it.each<{ mode: string; T: number; figures: Partial<Record<AngleChannel, number>> }>([
    { mode: 'TRUE_PUSHYA', T: 2461253.815, figures: { moonLon: 1.188e-6, yogaSum: 1.183e-6, elong: 1.193e-6 } },
    { mode: 'TRUE_REVATI', T: 2460775.347, figures: { moonLon: 9.206e-7, yogaSum: 9.124e-7, elong: 9.287e-7 } },
    { mode: 'TRUE_CITRA', T: 2460965.823, figures: { moonLon: 9.645e-7, yogaSum: 9.565e-7, elong: 9.725e-7 } },
  ])('$mode, calendar ayanāṃśa chart: sunLon, moonLon, elong and yogaSum within maxErrorDeg', ({ mode, T, figures }) => {
    const s = settingsOf({ 'core.ayanamsa.mode': mode, 'panchanga.calendarAyanamsa': 'chart' })
    const cs = calendarSettings(s)
    const r = sunMoon(s, T - 2, T + 2)
    expect(r.maxErrorDeg, "§4.5's maxErrorDeg").toBe(1e-5)
    const worst = { sunLon: 0, moonLon: 0, elong: 0, yogaSum: 0 }
    for (let i = -1024; i <= 1024; i++) {
      const t = T + i / 1024
      const su = siderealPosition(t, 'Su', cs, null).lon
      const mo = siderealPosition(t, 'Mo', cs, null).lon
      const want = { sunLon: su, moonLon: mo, elong: norm(mo - su), yogaSum: norm(su + mo) }
      for (const ch of ['sunLon', 'moonLon', 'elong', 'yogaSum'] as const) worst[ch] = Math.max(worst[ch], circ(at(channel(r, ch), t), want[ch]))
    }
    for (const ch of ['sunLon', 'moonLon', 'elong', 'yogaSum'] as const) {
      expect(worst[ch], ch).toBeLessThanOrEqual(r.maxErrorDeg)
      const figure = figures[ch]
      if (figure !== undefined) expect(worst[ch], `${ch}: the probe finds §3.10's figure`).toBeGreaterThanOrEqual(0.95 * figure)
    }
  })
})

describe('PA1 external vectors (IR-SKY §6.2)', () => {
  /** The instant where the interpolant of a channel crosses `target`, by bisection in [lo, hi] (§6.2). */
  const crossing = (h: Series, target: number, lo: number, hi: number): number => {
    const g = (t: number): number => signedDiff(at(h, t), target)
    let a = lo
    let b = hi
    const ga = g(a)
    expect(ga * g(b), 'the bracket holds one crossing').toBeLessThan(0)
    for (let i = 0; i < 60; i++) {
      const m = (a + b) / 2
      if ((g(m) < 0) === (ga < 0)) a = m
      else b = m
    }
    return (a + b) / 2
  }

  it('V-PA1-01 … 06: PAC-PH and Drik Panchang instants (IST, to the minute) within 60 s', () => {
    const list = vecs('V-PA1-0').filter((v) => /^V-PA1-0[1-6]$/.test(v.id))
    expect(list).toHaveLength(6)
    for (const v of list) {
      const pub = jdOfIst(v['ist'] as string)
      const s = settingsOf(v['settings'] as Record<string, unknown>)
      const r = sunMoon(s, pub - 1, pub + 1)
      const t = crossing(channel(r, v['channel'] as AngleChannel), v['targetDeg'] as number, pub - 0.25, pub + 0.25)
      expect(Math.abs(t - pub) * 86_400, v.id).toBeLessThanOrEqual(v['toleranceSeconds'] as number)
    }
  })

  it('V-PA1-03 contrast: on the chart basis (RAMAN) the Vaidhṛti end falls more than 4 h earlier', () => {
    const v = vec('V-PA1-03')
    const pub = jdOfIst(v['ist'] as string)
    const s = settingsOf((v['contrast'] as { settings: Record<string, unknown> }).settings)
    const r = sunMoon(s, pub - 1.5, pub + 0.5)
    expect(r.calendarAyanamsa).toBe('RAMAN')
    const t = crossing(channel(r, 'yogaSum'), 0, pub - 0.5, pub - 0.1)
    expect((pub - t) * 24).toBeGreaterThan(4)
  })

  it('V-PA1-07: the Sun enters Makara at E13A-X’s PAC-NL26 instant, within 10 s', () => {
    const v = vec('V-PA1-07')
    const pub = jdOfTt(v['tt'] as string)
    const r = sunMoon(settingsOf({}), pub - 1, pub + 1)
    const t = crossing(channel(r, 'sunLon'), 270, pub - 0.25, pub + 0.25)
    expect(Math.abs(t - pub) * 86_400).toBeLessThanOrEqual(v['toleranceSeconds'] as number)
  })

  it('V-PA1-08, 09: phaseK against MEEUS Example 48.a and JPL Horizons', () => {
    for (const id of ['V-PA1-08', 'V-PA1-09']) {
      const v = vec(id)
      const t = typeof v['tt'] === 'string' ? jdOfTt(v['tt']) : jdOfUtc((v['ut'] as string).replace('Z', ':00Z'))
      const r = sunMoon(settingsOf({}), t - 1, t + 1)
      const k = at(channel(r, 'phaseK'), t)
      const expected = v['expected'] as Record<string, number>
      const tolerance = v['tolerance'] as Record<string, number>
      for (const src of Object.keys(expected)) expect(Math.abs(k - expected[src]!), `${id} ${src}`).toBeLessThanOrEqual(tolerance[src]! + r.maxErrorPhase)
    }
  })

  it('V-PA1-10: phaseKRate at the first-quarter instant of 2025-01-06, worked from §4.4', () => {
    const v = vec('V-PA1-10')
    const t = jdOfUtc((v['ut'] as string).replace('Z', ':00Z'))
    const cs = calendarSettings(settingsOf({}))
    const rate = phaseKRate(siderealPosition(t, 'Su', cs, null), siderealPosition(t, 'Mo', cs, null))
    expect(Math.abs(rate - (v['expected'] as number))).toBeLessThanOrEqual(v['tolerance'] as number)
  })
})

// ---------------------------------------------------------------------------------------------------
// The fixture's provenance classes (IR-SKY, the labels at its head; §6)
// ---------------------------------------------------------------------------------------------------

describe('IR-SKY.json: provenance classes and COMPUTED values (IR-SKY labels, §6)', () => {
  const CLASSES = ['published', 'derived from published', 'derived', 'independent ephemeris']
  /** The value at a dotted path of a vector; undefined when absent. */
  const valueAt = (v: Vector, path: string): unknown =>
    path.split('.').reduce<unknown>((x, k) => (typeof x === 'object' && x !== null ? (x as Record<string, unknown>)[k] : undefined), v)

  it('every vector has one class; V-GO4-18 alone is an independent ephemeris; every derived vector states its working', () => {
    for (const v of FIXTURE.vectors) {
      expect(CLASSES, `${v.id}: provenance`).toContain(v.provenance)
      if (v.provenance.startsWith('derived')) expect(typeof v['working'], `${v.id}: its working`).toBe('string')
    }
    expect(FIXTURE.vectors.filter((v) => v.provenance === 'independent ephemeris').map((v) => v.id)).toEqual(['V-GO4-18'])
    // MC 6.31 prints three pairs: the claim about all 132 is arithmetic on them
    expect(vec('V-DA4-05').provenance).toBe('derived from published')
  })

  it('a vector that carries COMPUTED values names them, each a field of the vector and never a published expected value', () => {
    const named = FIXTURE.vectors.filter((v) => v['computed'] !== undefined)
    expect(named.map((v) => v.id)).toEqual(['V-GO4-12', 'V-GO4-13', 'V-GO4-14', 'V-GO4-15', 'V-GO4-16', 'V-GO4-18', 'V-GO4-19', 'V-GO4-21a', 'V-GO4-21b', 'V-PA1-03', 'V-PA1-10'])
    for (const v of named) {
      const c = v['computed'] as { fields: string[]; by: string }
      expect(c.fields.length, v.id).toBeGreaterThan(0)
      // the script or probe of IR-SKY §12, or the spec that records the COMPUTED value
      expect(c.by, v.id).toMatch(/(IR-SKY §12 \w+\.(py|probe\.ts)|docs\/spec\/\w+\.md §[\d.]+ [\w-]+)$/)
      for (const f of c.fields) {
        expect(valueAt(v, f), `${v.id}: ${f}`).toBeDefined()
        if (v.provenance === 'published') expect(['expectedDeg', 'dms', 'expected', 'printed'], `${v.id}: ${f}`).not.toContain(f.split('.')[0])
      }
    }
    // a vector whose own text says COMPUTED, pyswisseph or the engine (a probe of §12) names its COMPUTED values
    for (const v of FIXTURE.vectors) {
      if (/COMPUTED|pyswisseph|[Tt]he engine \(SE|\.probe\.ts/.test(JSON.stringify({ ...v, computed: undefined }))) expect(v['computed'], v.id).toBeDefined()
    }
  })
})
