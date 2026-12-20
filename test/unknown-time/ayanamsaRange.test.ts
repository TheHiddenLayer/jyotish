/**
 * UT-13 T15 (docs/spec/unknown-time.md UT-8.1, SCOPE ruling C149): `unknownTime.ayanamsaRange` is the least and the
 * greatest of the chart's displayed ayanāṃśa (`ayanamsa.displayDeg`) over the window, the turns of its rate included.
 * - The §8.1 vectors (derived: pyswisseph 2.10.03, a 1-second scan of the window, each turn refined by golden-section):
 *   Chennai 1974-08-23, whose printed arcsecond changes over the day; 1980-03-16, whose interior maximum is the
 *   greatest; 1990-10-04, whose interior minimum alone prints another arcsecond. Within 2e-4″, with the printed
 *   arcseconds of each end; and the turn's value itself within 1e-11° of a dense golden-section search (an hourly
 *   sample near the turn misses it by up to about 2e-5″, 6e-9°: only the bisection reads it).
 * - Seeded random unknown-time charts under LAHIRI, RAMAN, TRUE_CITRA and TRUE_PUSHYA, true and mean: lo ≤ A(t) ≤ hi at
 *   1441 instants of the window (its ends included), and lo and hi equal to the least and the greatest of those reads,
 *   each discrete extreme refined by golden-section over its two steps, each within the §8.1 bound of the window.
 * - The mean value of LAHIRI, whose rate never turns: {A(U0), A(U1)} exactly.
 * Count: E15_T15_CASES (default two cases per settings variant).
 */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, JdUt } from '@shared/types'
import { computeChart } from '@engine/index'
import { ayanamsaValue } from '@engine/ephemeris'
import { randomCases, S, unknownInput, type FixturePlace } from './helpers'

/** The §8.1 vectors' place: Chennai (13.08784° N, 80.27847° E), on India's clock. */
const CHENNAI: FixturePlace = { lat: 13.08784, lon: 80.27847, elevation: 6, tz: 'Asia/Kolkata' }
const DENSE = 1440
/** UT-8.1: the true value's largest second derivative over 1800–2399 (astro-core §2.2.1 "Smoothness"), °/d². */
const MAX_ACCEL = 2.54e-5
/** UT-8.1: under the true TRUE_CITRA the rate's sign can be wrong over a stretch in which A moves under 1e-8°. */
const SIGN_SLACK = 1e-8

/** UT-8.1's bound on a window: a pair of turns inside one step, `|Ä|·step²/4`, and the sign's slack. */
function boundOf(U0: JdUt, U1: JdUt): number {
  const step = (U1 - U0) / 24
  return (MAX_ACCEL * step * step) / 4 + SIGN_SLACK
}

/** The printed arcsecond of a value in degrees (truncated, as `degMinSec` prints it): the whole arcseconds. */
const arcsec = (deg: number): number => Math.floor(deg * 3600)

/**
 * The least and the greatest of A over [U0, U1] on a grid of 1441 instants, each discrete extreme refined by
 * golden-section over its two steps (60 steps); the grid's reads too.
 */
function denseExtremes(A: (t: JdUt) => number, U0: JdUt, U1: JdUt): { lo: number; hi: number; grid: number[] } {
  const ts = Array.from({ length: DENSE + 1 }, (_, j) => (j === DENSE ? U1 : U0 + (j * (U1 - U0)) / DENSE))
  const grid = ts.map(A)
  const reads = [...grid]
  const g = (Math.sqrt(5) - 1) / 2
  for (let j = 1; j < DENSE; j++) {
    const [a, v, b] = [grid[j - 1] as number, grid[j] as number, grid[j + 1] as number]
    const max = v >= a && v >= b && (v > a || v > b)
    const min = v <= a && v <= b && (v < a || v < b)
    if (!max && !min) continue
    let l = ts[j - 1] as number
    let r = ts[j + 1] as number
    for (let n = 0; n < 60; n++) {
      const c = r - g * (r - l)
      const d = l + g * (r - l)
      if (max ? A(c) > A(d) : A(c) < A(d)) r = d
      else l = c
    }
    reads.push(A((l + r) / 2))
  }
  return { lo: Math.min(...reads), hi: Math.max(...reads), grid }
}

describe('UT-8.1 the §8.1 vectors (Chennai, an unknown time, default settings: LAHIRI, true)', () => {
  const rangeOf = (date: string): { lo: number; hi: number; U0: JdUt; U1: JdUt } => {
    const c = computeChart(unknownInput(CHENNAI, date), S())
    const u = c.unknownTime
    if (u === undefined) throw new Error('no unknownTime')
    return { ...u.ayanamsaRange, U0: u.window.start, U1: u.window.end }
  }

  it('1974-08-23: 84627.9472″ to 84628.0708″, no turn; printed 23°30′27″ and 23°30′28″', () => {
    const r = rangeOf('1974-08-23')
    expect(Math.abs(r.lo * 3600 - 84627.9472)).toBeLessThan(2e-4)
    expect(Math.abs(r.hi * 3600 - 84628.0708)).toBeLessThan(2e-4)
    expect([arcsec(r.lo), arcsec(r.hi)]).toEqual([84627, 84628])
    // no turn: the ends of the window
    const s = S()
    expect([r.lo, r.hi]).toEqual([ayanamsaValue(r.U0, s).displayDeg, ayanamsaValue(r.U1, s).displayDeg])
  })

  it('1980-03-16: 84881.2072″ to 84881.2117″, the greatest at the turn near 12:19 IST, above both ends; printed 23°34′41″ at both', () => {
    const r = rangeOf('1980-03-16')
    expect(Math.abs(r.lo * 3600 - 84881.2072)).toBeLessThan(2e-4)
    expect(Math.abs(r.hi * 3600 - 84881.2117)).toBeLessThan(2e-4)
    const s = S()
    expect(r.hi * 3600 - Math.max(ayanamsaValue(r.U0, s).displayDeg, ayanamsaValue(r.U1, s).displayDeg) * 3600).toBeGreaterThan(2.5e-3)
    expect(Math.abs(r.hi - denseExtremes((t) => ayanamsaValue(t, s).displayDeg, r.U0, r.U1).hi)).toBeLessThan(1e-11)
    expect([arcsec(r.lo), arcsec(r.hi)]).toEqual([84881, 84881])
  })

  it('1990-10-04: 85433.9987″ to 85434.0043″, the least at the turn near 16:24 IST; the ends print 23°43′54″, the turn 23°43′53″', () => {
    const r = rangeOf('1990-10-04')
    expect(Math.abs(r.lo * 3600 - 85433.9987)).toBeLessThan(2e-4)
    expect(Math.abs(r.hi * 3600 - 85434.0043)).toBeLessThan(2e-4)
    const s = S()
    expect([arcsec(ayanamsaValue(r.U0, s).displayDeg), arcsec(ayanamsaValue(r.U1, s).displayDeg)]).toEqual([85434, 85434])
    expect(Math.abs(r.lo - denseExtremes((t) => ayanamsaValue(t, s).displayDeg, r.U0, r.U1).lo)).toBeLessThan(1e-11)
    expect([arcsec(r.lo), arcsec(r.hi)]).toEqual([85433, 85434])
  })
})

describe('UT-8.1 on random unknown-time charts: the least and the greatest over the window', () => {
  const n = Number(process.env['E15_T15_CASES'] ?? 2)
  const variants: [string, CalcSettings][] = []
  for (const mode of ['LAHIRI', 'RAMAN', 'TRUE_CITRA', 'TRUE_PUSHYA'] as const)
    for (const display of ['true', 'mean'] as const) variants.push([`${mode} ${display}`, S({ core: { ayanamsa: { mode, display } } })])
  variants.forEach(([name, s], v) => {
    it(`${name}: ${n} charts, lo ≤ A(t) ≤ hi at ${DENSE + 1} instants, lo and hi the extremes`, () => {
      for (const { input } of randomCases(n, 1500 + v, s)) {
        const c = computeChart(input as ChartInput, s)
        const u = c.unknownTime
        if (u === undefined) throw new Error('no unknownTime')
        const { lo, hi } = u.ayanamsaRange
        const { start: U0, end: U1 } = u.window
        const A = (t: JdUt): number => ayanamsaValue(t, s).displayDeg
        const bound = boundOf(U0, U1)
        const d = denseExtremes(A, U0, U1)
        const tag = `${name} ${input.dateTime.year}-${input.dateTime.month}-${input.dateTime.day} ${input.place.tz}`
        expect(lo, tag).toBeLessThanOrEqual(hi)
        expect(Math.min(...d.grid) - lo, tag).toBeGreaterThanOrEqual(-bound)
        expect(hi - Math.max(...d.grid), tag).toBeGreaterThanOrEqual(-bound)
        expect(Math.abs(lo - d.lo), tag).toBeLessThanOrEqual(bound)
        expect(Math.abs(hi - d.hi), tag).toBeLessThanOrEqual(bound)
        // the working moment's value, the one the chart prints, lies in the range
        expect(c.ayanamsa.displayDeg - lo, tag).toBeGreaterThanOrEqual(-bound)
        expect(hi - c.ayanamsa.displayDeg, tag).toBeGreaterThanOrEqual(-bound)
      }
    })
  })

  it('the mean value of LAHIRI never turns: {A(U0), A(U1)} exactly', () => {
    const s = S({ core: { ayanamsa: { display: 'mean' } } })
    for (const { input } of randomCases(4, 1600, s)) {
      const u = computeChart(input as ChartInput, s).unknownTime
      if (u === undefined) throw new Error('no unknownTime')
      expect(u.ayanamsaRange).toEqual({ lo: ayanamsaValue(u.window.start, s).displayDeg, hi: ayanamsaValue(u.window.end, s).displayDeg })
    }
  })
})
