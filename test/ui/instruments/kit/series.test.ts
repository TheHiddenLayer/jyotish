/**
 * Kit series (INSTRUMENTS-PORT §4.4, §4.11; docs/spec/redesign/IK.md §3): cubic Hermite on engine samples within
 * 0.01° of the engine at 500 random instants for the Sun, the Moon, Jupiter and Rāhu; a declared error over 0.01° and
 * an ambiguous unwrap are refused; nothing is extrapolated. The samples are the engine's own (value and speed from
 * `siderealPosition`, as IR-SKY's GO4 series will carry them); the instants are drawn from a fixed seed. The range of an
 * angle over a window (IR-SKY §3.9, request R12) on worked cubics and on the GO4 replies of V-GO4-21a and b.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { DEFAULT_CALC_SETTINGS } from '@shared/settings'
import type { ChartInput, PlanetId } from '@shared/types'
import { initEphemeris, transitSeries } from '@engine/index'
import { siderealPosition } from '@engine/ephemeris'
import { wrap180 } from '../../../../src/renderer/src/instruments/kit/frames'
import {
  MAX_ERROR_DEG,
  absRange,
  angleRange,
  angleSeries,
  canonicalJson,
  covers,
  elongSamples,
  fetchWindow,
  lonSamples,
  refusalText,
  scalarSeries,
  seriesKey,
  settingsHash,
  type Samples,
} from '../../../../src/renderer/src/instruments/kit/series'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

/** A seeded PRNG (mulberry32), so the 500 instants are the same on every run. */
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

/** Engine samples of a body: value and speed every `step` days over [t0, t0 + (n − 1)·step]. */
function engineSamples(body: PlanetId, t0: number, step: number, n: number): Samples {
  const lon: number[] = []
  const speed: number[] = []
  for (let i = 0; i < n; i++) {
    const p = siderealPosition(t0 + i * step, body, DEFAULT_CALC_SETTINGS)
    lon.push(p.lon)
    speed.push(p.speedLon)
  }
  return lonSamples({ t0, stepDays: step, n, lon, speed })
}

const T0 = 2461041.5 // 2026-01-01 00:00 UT
const SPAN = 120 // days

describe('Hermite against the engine (500 random instants per body, max error < 0.01°)', () => {
  const STEP: Readonly<Record<string, number>> = { Su: 1, Mo: 0.5, Ju: 2, Ra: 1 }
  for (const body of ['Su', 'Mo', 'Ju', 'Ra'] as const) {
    it(`${body}: step ${STEP[body]} d`, () => {
      const step = STEP[body]!
      const n = Math.floor(SPAN / step) + 1
      const r = angleSeries([engineSamples(body, T0, step, n)], 0.001)
      expect(r.ok).toBe(true)
      if (!r.ok) return
      const rand = rng(0x1d5 + body.charCodeAt(0))
      let worst = 0
      for (let i = 0; i < 500; i++) {
        const t = T0 + rand() * (n - 1) * step
        const got = r.series.at(t)
        expect(got).not.toBeNull()
        const want = siderealPosition(t, body, DEFAULT_CALC_SETTINGS).lon
        worst = Math.max(worst, Math.abs(wrap180(got! - want)))
      }
      expect(worst).toBeLessThan(MAX_ERROR_DEG)
    })
  }

  it('the result lies in [0°, 360°) across 0° Meṣa (the nearest-difference unwrap)', () => {
    // Two samples either side of 0°: 359° at 1°/d to 1° at 1°/d over 2 days.
    const r = angleSeries([lonSamples({ t0: 0, stepDays: 2, n: 2, lon: [359, 1], speed: [1, 1] })], 0)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.series.at(1)).toBeCloseTo(0, 12)
    expect(r.series.at(0.5)).toBeCloseTo(359.5, 12)
    expect(r.series.at(1.5)).toBeCloseTo(0.5, 12)
  })
})

describe('refusals and bounds', () => {
  const ok = lonSamples({ t0: 10, stepDays: 1, n: 3, lon: [10, 11, 12], speed: [1, 1, 1] })

  it('refuses a declared maximum error over 0.01° (fails closed), accepts 0.01° itself', () => {
    const r = angleSeries([ok], 0.02)
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.refusal).toEqual({ kind: 'maxError', maxErrorDeg: 0.02 })
      expect(refusalText(r.refusal)).toBe('the engine series declares a maximum error of 0.02°, over the 0.01° the instrument draws to')
    }
    expect(angleSeries([ok], 0.01).ok).toBe(true)
    expect(scalarSeries([ok], 0.010001).ok).toBe(false)
    expect(angleSeries([ok], Number.NaN).ok).toBe(false)
  })

  it('refuses a step that turns half a circle (|rate|·step ≥ 180°: the unwrap would be ambiguous)', () => {
    const r = angleSeries([lonSamples({ t0: 0, stepDays: 15, n: 2, lon: [0, 180], speed: [12, 12] })], 0)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.refusal).toEqual({ kind: 'unwrap', t: 0, turnDeg: 180 })
  })

  it('never extrapolates: null before the first and after the last sample, values at both ends', () => {
    const r = angleSeries([ok], 0)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.series.at(9.999)).toBeNull()
    expect(r.series.at(12.001)).toBeNull()
    expect(r.series.at(10)).toBe(10)
    expect(r.series.at(12)).toBe(12)
    expect([r.series.start, r.series.end]).toEqual([10, 12])
  })

  it('reads across patches and leaves a gap between them empty', () => {
    const a = lonSamples({ t0: 0, stepDays: 1, n: 2, lon: [0, 1], speed: [1, 1] })
    const b = lonSamples({ t0: 5, stepDays: 1, n: 2, lon: [5, 6], speed: [1, 1] })
    const r = angleSeries([b, a], 0)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.series.at(0.5)).toBeCloseTo(0.5, 12)
    expect(r.series.at(3)).toBeNull()
    expect(r.series.at(5.5)).toBeCloseTo(5.5, 12)
  })

  it('a malformed patch (fewer values than samples) is refused, not read', () => {
    const r = scalarSeries([{ t0: 0, stepDays: 1, n: 3, value: [1, 2], rate: [0, 0, 0] }], 0)
    expect(r.ok).toBe(false)
  })

  it('a declared error that is not a size (negative, NaN, infinite) is refused and said so, its figure written as a check writes figures', () => {
    const said: [number, string][] = [
      [-0.001, 'the engine series declares a maximum error of −0.001°, which is not a size'],
      [-1e-12, 'the engine series declares a maximum error of −0.000000000001°, which is not a size'],
      [Number.NaN, 'the engine series declares a maximum error that is not a finite number (NaN)'],
      [Number.NEGATIVE_INFINITY, 'the engine series declares a maximum error that is not a finite number (-Infinity)'],
      [Number.POSITIVE_INFINITY, 'the engine series declares a maximum error that is not a finite number (Infinity)'],
      [0.0100000001, 'the engine series declares a maximum error of 0.0100000001°, over the 0.01° the instrument draws to'],
      [0.1 + 0.2, 'the engine series declares a maximum error of 0.3°, over the 0.01° the instrument draws to'],
    ]
    for (const [e, text] of said) {
      const r = angleSeries([ok], e)
      expect(r.ok, String(e)).toBe(false)
      if (!r.ok) expect(refusalText(r.refusal)).toBe(text)
    }
  })

  it('a sample, rate, start or step that is not a finite number is refused (never interpolated into NaN)', () => {
    const bad = [
      lonSamples({ t0: 10, stepDays: 1, n: 3, lon: [10, Number.NaN, 12], speed: [1, 1, 1] }),
      lonSamples({ t0: 10, stepDays: 1, n: 3, lon: [10, 11, 12], speed: [1, Number.POSITIVE_INFINITY, 1] }),
      lonSamples({ t0: Number.NaN, stepDays: 1, n: 3, lon: [10, 11, 12], speed: [1, 1, 1] }),
      lonSamples({ t0: 10, stepDays: Number.POSITIVE_INFINITY, n: 3, lon: [10, 11, 12], speed: [1, 1, 1] }),
    ]
    for (const [i, p] of bad.entries()) {
      expect(angleSeries([p], 0).ok, `angle ${i}`).toBe(false)
      expect(scalarSeries([p], 0).ok, `scalar ${i}`).toBe(false)
    }
    const r = scalarSeries([bad[0]!], 0)
    if (!r.ok) expect(r.refusal).toEqual({ kind: 'shape', detail: 'sample 1 of the patch at 10 is not a finite number (NaN, rate 1)' })
  })

  it('reads null at an instant that is not a finite number', () => {
    const r = angleSeries([ok], 0)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect([r.series.at(Number.NaN), r.series.at(Number.POSITIVE_INFINITY), r.series.at(Number.NEGATIVE_INFINITY)]).toEqual([null, null, null])
  })

  it('elongation patches map field for field (e, eRate) and interpolate as a scalar where asked', () => {
    const s = elongSamples({ t0: 0, stepDays: 1, n: 2, e: [-10, 2], eRate: [12, 12] })
    expect(s.value).toEqual([-10, 2])
    const r = scalarSeries([s], 0)
    expect(r.ok && r.series.at(0.5)).toBeCloseTo(-4, 12)
  })
})

describe('windows and cache keys', () => {
  it('fetches the visible window plus one window on each side, and knows when it still covers', () => {
    const f = fetchWindow({ start: 100, end: 130 })
    expect(f).toEqual({ start: 70, end: 160 })
    expect(covers(f, { start: 75, end: 155 })).toBe(true)
    expect(covers(f, { start: 65, end: 100 })).toBe(false)
  })

  it('hashes settings by their canonical JSON: key order does not matter, a value does', () => {
    expect(canonicalJson({ b: 1, a: { d: [1, { y: 2, x: 1 }], c: null } })).toBe('{"a":{"c":null,"d":[1,{"x":1,"y":2}]},"b":1}')
    expect(settingsHash({ a: 1, b: 2 })).toBe(settingsHash({ b: 2, a: 1 }))
    expect(settingsHash({ a: 1, b: 2 })).not.toBe(settingsHash({ a: 1, b: 3 }))
    expect(settingsHash(DEFAULT_CALC_SETTINGS)).toMatch(/^[0-9a-f]{8}$/)
  })

  it('keys a series by tab, settings hash, body and window, so two tabs never share one', () => {
    const w = { start: 1, end: 2 }
    expect(seriesKey('tab-1', 'abcd0123', 'Mo', w)).toBe('series|tab-1|abcd0123|Mo|1|2')
    expect(seriesKey('tab-1', 'abcd0123', 'Mo', w)).not.toBe(seriesKey('tab-2', 'abcd0123', 'Mo', w))
  })
})

describe('the range of an angle over a window (IR-SKY §3.9; IK.md §3)', () => {
  const M = 0.001
  /** One cubic piece on [0, 1]: values ya, yb and rates va, vb (degrees, degrees per day). */
  const piece = (ya: number, yb: number, va: number, vb: number): Samples => elongSamples({ t0: 0, stepDays: 1, n: 2, e: [ya, yb], eRate: [va, vb] })

  it('a piece that turns once (A = 0): H(s) = s − s² peaks at s = ½ with ¼, between two equal ends', () => {
    // H′(s) = 1 − 2s: A = 6(0 − 0) + 3(1 − 1) = 0, B = −2(2 − 1) = −2, C = 1, root −C/B = ½
    expect(angleRange([piece(0, 0, 1, -1)], M, 0, 1)).toEqual({ lo: -M, hi: 0.25 + M })
    // the turning point must lie strictly inside the window: [0, 0.4] ends before it, where H(0.4) = 0.24
    const before = angleRange([piece(0, 0, 1, -1)], M, 0, 0.4)
    expect(before?.lo).toBe(-M)
    expect(before?.hi).toBeCloseTo(0.24 + M, 12)
  })

  it('a piece that turns twice: H(s) = 2s³ − 3s² + s has its extrema ±√3/18 at s = ½ ∓ √3/6', () => {
    const r = angleRange([piece(0, 0, 1, 1)], M, 0, 1)
    expect(r?.lo).toBeCloseTo(-Math.sqrt(3) / 18 - M, 12)
    expect(r?.hi).toBeCloseTo(Math.sqrt(3) / 18 + M, 12)
  })

  it('a samples-only reading would miss a turn: the range holds the turning point, not only the ends', () => {
    // two pieces whose shared sample is not the extremum: the first rises to 0.25 at s = ½ and returns
    const two = elongSamples({ t0: 0, stepDays: 1, n: 3, e: [0, 0, 0], eRate: [1, -1, 1] })
    const r = angleRange([two], M, 0, 2)
    expect(r?.hi).toBeCloseTo(0.25 + M, 12)
    expect(r?.lo).toBeCloseTo(-0.25 - M, 12)
  })

  it('unwraps across ±180 from wrap180 of the first value: one arc, 170 … 190, never −180 … 180', () => {
    const r = angleRange([piece(170, -170, 20, 20)], M, 0, 1)
    expect(r?.lo).toBeCloseTo(170 - M, 9)
    expect(r?.hi).toBeCloseTo(190 + M, 9)
    const abs = absRange(r!)
    expect(abs.lo).toBeCloseTo(170 - M, 9)
    expect(abs.hi).toBe(180)
  })

  it('patches in any order and patches that share an end cover the window; a gap or an end outside does not', () => {
    const a = elongSamples({ t0: 0, stepDays: 1, n: 3, e: [0, 1, 2], eRate: [1, 1, 1] })
    const b = elongSamples({ t0: 2, stepDays: 0.5, n: 5, e: [2, 2.5, 3, 3.5, 4], eRate: [1, 1, 1, 1, 1] })
    const r = angleRange([b, a], M, 0.5, 3.5)
    expect(r?.lo).toBeCloseTo(0.5 - M, 12)
    expect(r?.hi).toBeCloseTo(3.5 + M, 12)
    const gap = elongSamples({ t0: 4.5, stepDays: 1, n: 2, e: [4.5, 5.5], eRate: [1, 1] })
    expect(angleRange([a, b, gap], M, 0, 5)).toBeNull()
    expect(angleRange([a], M, -0.1, 1)).toBeNull()
    expect(angleRange([a], M, 1, 2.1)).toBeNull()
    expect(angleRange([a], M, 1.5, 1.5)).toEqual({ lo: 1.5 - M, hi: 1.5 + M })
  })

  it('null for a window that is not a finite [start ≤ end] and for a series the kit refuses', () => {
    const p = piece(0, 1, 1, 1)
    expect(angleRange([p], M, 1, 0)).toBeNull()
    expect(angleRange([p], M, Number.NaN, 1)).toBeNull()
    expect(angleRange([p], M, 0, Number.POSITIVE_INFINITY)).toBeNull()
    expect(angleRange([p], 0.02, 0, 1)).toBeNull()
    expect(angleRange([piece(0, 1, 200, 1)], M, 0, 1)).toBeNull()
    expect(angleRange([], M, 0, 1)).toBeNull()
  })

  it('absRange: 0 when the arc holds a multiple of 360°, 180 when it holds an odd multiple of 180°, else the ends', () => {
    const near = (r: { lo: number; hi: number }, lo: number, hi: number): void => {
      expect(r.lo).toBeCloseTo(lo, 9)
      expect(r.hi).toBeCloseTo(hi, 9)
    }
    near(absRange({ lo: -16.0822, hi: -15.608 }), 15.608, 16.0822)
    near(absRange({ lo: -2, hi: 3 }), 0, 3)
    near(absRange({ lo: 355, hi: 365 }), 0, 5)
    near(absRange({ lo: -190, hi: -175 }), 170, 180)
    near(absRange({ lo: 10, hi: 350 }), 10, 180)
    // 540 = 3·180 is an odd multiple of 180; |wrap180| is 180 there and 179 at 541
    near(absRange({ lo: 540, hi: 541 }), 179, 180)
  })

  interface DayVector {
    id: string
    provenance: string
    window: { U0: number; U1: number }
    trueRange: Record<string, [number, number]>
  }
  const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-SKY.json'), 'utf8')) as { vectors: DayVector[] }
  const DELHI = { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' }
  const INPUT: ChartInput = { name: 'x', dateTime: { year: 2025, month: 1, day: 14, hour: 12, minute: 0, second: 0 }, place: DELHI, timeMode: 'zone' }
  /** The GO4 reply's elongation of each body over the vector's window, and the kit's range of it (geocentric, Lahiri, mean nodes). */
  const ranges = (v: DayVector): Map<string, { lo: number; hi: number; M: number }> => {
    const { U0, U1 } = v.window
    const bodies = Object.keys(v.trueRange) as PlanetId[]
    const reply = transitSeries({ input: INPUT, settings: DEFAULT_CALC_SETTINGS, bodies, startJdUt: U0, endJdUt: U1, elongation: true })
    const out = new Map<string, { lo: number; hi: number; M: number }>()
    for (const es of reply.elongation ?? []) {
      const r = angleRange(es.patches.map(elongSamples), es.maxErrorDeg, U0, U1)
      if (r === null) throw new Error(`${v.id} ${es.body}: no range`)
      out.set(es.body, { ...r, M: es.maxErrorDeg })
    }
    return out
  }
  /** The range holds the day's true range (SE at every minute, printed to 4 decimals) and is within M of it at each end. */
  const holds = (v: DayVector): Map<string, { lo: number; hi: number; M: number }> => {
    const got = ranges(v)
    expect(v.provenance).toBe('derived')
    expect([...got.keys()].sort()).toEqual(Object.keys(v.trueRange).sort())
    for (const [body, [a, b]] of Object.entries(v.trueRange)) {
      const r = got.get(body)!
      expect(r.lo, `${v.id} ${body} least`).toBeLessThanOrEqual(a + 5e-5)
      expect(r.hi, `${v.id} ${body} greatest`).toBeGreaterThanOrEqual(b - 5e-5)
      expect(Math.abs(r.lo + r.M - a), `${v.id} ${body} least within M`).toBeLessThanOrEqual(r.M + 5e-5)
      expect(Math.abs(r.hi - r.M - b), `${v.id} ${body} greatest within M`).toBeLessThanOrEqual(r.M + 5e-5)
    }
    return got
  }
  const vector = (id: string): DayVector => {
    const v = FIXTURE.vectors.find((x) => x.id === id)
    if (v === undefined) throw new Error(`no vector ${id}`)
    return v
  }

  it('V-GO4-21a: BIRTH-01’s day at New Delhi; the Moon’s range is one arc through 180, so its |e| reaches 180', () => {
    const got = holds(vector('V-GO4-21a'))
    const mo = got.get('Mo')!
    expect(mo.lo).toBeLessThan(180)
    expect(mo.hi).toBeGreaterThan(180)
    expect(absRange(mo).hi).toBe(180)
    const me = got.get('Me')!
    // Mercury stays west of the Sun all day (e < 0): |e| runs from |hi| to |lo|
    const abs = absRange(me)
    expect(abs.lo).toBeCloseTo(-me.hi, 9)
    expect(abs.hi).toBeCloseTo(-me.lo, 9)
  })

  it('V-GO4-21b: Mercury turns between two samples; the range reaches its greatest e only through the turning point', () => {
    const v = vector('V-GO4-21b')
    const me = holds(v).get('Me')!
    // the ends and the one sample inside are 18.1510, 18.1262 and 18.1451: with M they stop short of 18.1564
    expect(Math.max(18.151, 18.1262, 18.1451) + me.M).toBeLessThan(v.trueRange['Me']![1])
  })
})
