import { describe, expect, it } from 'vitest'
import {
  arc,
  countSigns,
  degInSign,
  findRoot,
  findRootsInRange,
  gregorianToJd,
  houseOfSign,
  isOddSign,
  isOddSignIndex,
  jdToGregorian,
  jdToUnixMs,
  kthSign,
  nakshatraOf,
  norm,
  partIndex,
  signedDiff,
  signIndex,
  signOfHouse,
  splitLongitude,
  transitionAfter,
  transitionBefore,
  unixMsToJd,
  weekdayAt,
  wrap180,
} from '@engine/math'

describe('astro-core §1.4 normalisation vectors', () => {
  // input, norm, signIndex, degInSign, odd
  const rows: [number, number, number, number, boolean][] = [
    [0, 0, 0, 0, true],
    [29.999999999, 29.999999999, 0, 29.999999999, true],
    [30, 30, 1, 0, false],
    [359.99999999999994, 359.99999999999994, 11, 29.99999999999994, false],
    [360, 0, 0, 0, true],
    [-0.0000001, 359.9999999, 11, 29.9999999, false],
    [-1e-17, 0, 0, 0, true],
    [720.5, 0.5, 0, 0.5, true],
    [-390, 330, 11, 0, false],
    [180, 180, 6, 0, true],
  ]
  it.each(rows)('norm(%s)', (x, n, s, d, odd) => {
    expect(norm(x)).toBeCloseTo(n, 9)
    expect(norm(x)).toBeGreaterThanOrEqual(0)
    expect(norm(x)).toBeLessThan(360)
    expect(signIndex(x)).toBe(s)
    expect(degInSign(x)).toBeCloseTo(d, 9)
    expect(isOddSign(x)).toBe(odd)
  })
  it('exact values where the spec states them exactly', () => {
    expect(norm(-1e-17)).toBe(0)
    expect(Object.is(norm(-0), 0)).toBe(true)
    // exact by Sterbenz (vargas §1.2); the spec prints it rounded as 29.99999999999994
    expect(degInSign(359.99999999999994)).toBe(359.99999999999994 - 330)
    expect(norm(360)).toBe(0)
  })
  it('signedDiff vectors', () => {
    expect(signedDiff(1, 359)).toBe(2)
    expect(signedDiff(359, 1)).toBe(-2)
    // review note: valid for non-normalised inputs (e.g. negative oblique ascensions)
    expect(signedDiff(-10, 350)).toBeCloseTo(0, 12)
    expect(signedDiff(0, 180)).toBe(-180)
    expect(signedDiff(359.8, 0.3)).toBeCloseTo(-0.5, 12)
  })
  it('arc', () => {
    expect(arc(243.779090, 332.464682)).toBeCloseTo(88.685592, 6)
    expect(arc(350, 10)).toBe(20)
    expect(arc(10, 10)).toBe(0)
  })
  it('wrap180 (panchanga §9.1) is in [-180, 180)', () => {
    expect(wrap180(180)).toBe(-180)
    expect(wrap180(-180)).toBe(-180)
    expect(wrap180(540)).toBe(-180)
    expect(wrap180(179.5)).toBe(179.5)
    expect(wrap180(-190)).toBe(170)
  })
  it('every exact sign boundary belongs to the later sign', () => {
    for (let k = 0; k < 12; k++) {
      expect(signIndex(30 * k)).toBe(k)
      expect(degInSign(30 * k)).toBe(0)
      expect(signIndex(30 * k - 1e-9)).toBe((k + 11) % 12)
    }
  })
  it('isOddSignIndex', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(isOddSignIndex)).toEqual([
      true, false, true, false, true, false, true, false, true, false, true, false,
    ])
  })
})

describe('vargas §1.2–1.3 split and part index', () => {
  it('splitLongitude guards', () => {
    expect(splitLongitude(-1e-15)).toEqual({ sign: 0, deg: 0 })
    expect(splitLongitude(359.99999999999994).sign).toBe(11)
    for (let x = 0; x < 360; x += 0.37) {
      const { sign, deg } = splitLongitude(x)
      expect(deg).toBeGreaterThanOrEqual(0)
      expect(deg).toBeLessThan(30)
      expect(sign).toBe(Math.floor(x / 30))
    }
  })
  it('partIndex multiply-first with clamp; boundary belongs to the later part', () => {
    expect(partIndex(0, 9)).toBe(0)
    expect(partIndex(10 / 3, 9)).toBe(1)
    expect(partIndex(30, 9)).toBe(8)
    expect(partIndex(29.999999999999996, 9)).toBe(8)
    expect(partIndex(15, 2)).toBe(1)
    expect(partIndex(14.999999999999998, 2)).toBe(0)
    expect(partIndex(-1e-12, 3)).toBe(0)
  })
})

describe('nakshatra / pada (jaimini-misc §0.2, §10.1; dashas §0.2)', () => {
  it('exactness rule: float64 nakshatra starts resolve to the later nakshatra', () => {
    const pushya = nakshatraOf(93.33333333333333)
    expect(pushya.index).toBe(7)
    expect(pushya.pada).toBe(1)
    expect(pushya.lord).toBe('Sa')
    expect(nakshatraOf(186.66666666666666).index).toBe(14)
    expect(nakshatraOf(333.3333333333333).index).toBe(25)
  })
  it('dashas V-04: 53.33333333333333 stays in Rohini with tiny fraction (no epsilon snapping)', () => {
    const r = nakshatraOf(53.33333333333333)
    expect(r.index).toBe(3)
    expect(r.lord).toBe('Mo')
    expect(1 - r.fraction).toBeLessThan(1e-14)
  })
  it('boundaries, 0/360 wrap and lords', () => {
    expect(nakshatraOf(0)).toMatchObject({ index: 0, pada: 1, padaIndex: 0, lord: 'Ke', fraction: 0 })
    expect(nakshatraOf(360)).toMatchObject({ index: 0, pada: 1 })
    expect(nakshatraOf(-1e-9)).toMatchObject({ index: 26, pada: 4, padaIndex: 107, lord: 'Me' })
    expect(nakshatraOf(359.99999999999994)).toMatchObject({ index: 26, pada: 4 })
    expect(nakshatraOf(40)).toMatchObject({ index: 3, pada: 1, lord: 'Mo' })
    expect(nakshatraOf(120)).toMatchObject({ index: 9, pada: 1, lord: 'Ke' })
    expect(nakshatraOf(10 / 3)).toMatchObject({ index: 0, pada: 2 })
    // dashas V-09: Moon 2°23' Aq = 302.3833333333333 → Dhanishtha (index 22), Mars; remaining 257/800
    const v9 = nakshatraOf(302.3833333333333)
    expect(v9.index).toBe(22)
    expect(v9.lord).toBe('Ma')
    expect(1 - v9.fraction).toBeCloseTo(0.32125, 12)
  })
  it('the nakshatra from the pada index agrees with floor(λ·27/360) on random and boundary inputs', () => {
    let seed = 12345
    const rnd = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    }
    const xs: number[] = []
    for (let i = 0; i < 20000; i++) xs.push(rnd() * 360)
    for (let k = 0; k <= 108; k++) xs.push((k * 10) / 3, (k * 10) / 3 - 1e-12, (k * 10) / 3 + 1e-12)
    for (const x0 of xs) {
      const x = norm(x0)
      const n = nakshatraOf(x)
      expect(n.index).toBe(Math.min(26, Math.floor((x * 27) / 360)))
      expect(n.fraction).toBeGreaterThanOrEqual(0)
      expect(n.fraction).toBeLessThan(1)
    }
  })
})

describe('sign/house counting (jaimini-misc §0.2, display §5.2)', () => {
  it('signOfHouse table', () => {
    const table: [number, number[]][] = [
      [1, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]],
      [3, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2]],
      [5, [5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3, 4]],
      [12, [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
    ]
    for (const [L, signs] of table) {
      expect(Array.from({ length: 12 }, (_, i) => signOfHouse(i + 1, L))).toEqual(signs)
    }
  })
  it('houseOfSign vectors', () => {
    expect(houseOfSign(1, 3)).toBe(11)
    expect(houseOfSign(3, 3)).toBe(1)
    expect(houseOfSign(2, 3)).toBe(12)
    expect(houseOfSign(12, 1)).toBe(12)
    expect(houseOfSign(1, 12)).toBe(2)
    expect(houseOfSign(7, 7)).toBe(1)
  })
  it('inclusive counting', () => {
    expect(countSigns(0, 0)).toBe(1)
    expect(countSigns(11, 0)).toBe(2)
    expect(countSigns(0, 11)).toBe(12)
    expect(kthSign(0, 1)).toBe(0)
    expect(kthSign(10, 7)).toBe(4)
  })
})

describe('JD helpers', () => {
  it('weekday (astro-core §6.2): JD 2451545.0 → 6 Saturday', () => {
    expect(weekdayAt(2451545.0, 0)).toBe(6)
    // vara edge vector: sunriseBefore JD 2460675.574938 at New Delhi → 2 Tuesday
    expect(weekdayAt(2460675.574938, 77.209)).toBe(2)
    expect(weekdayAt(2460676.575123, 77.209)).toBe(3)
  })
  it('gregorian ↔ JD', () => {
    expect(gregorianToJd(2000, 1, 1, 12)).toBe(2451545.0)
    expect(gregorianToJd(1975, 11, 30, 23.75)).toBeCloseTo(2442747.4895833335, 9)
    expect(gregorianToJd(1800, 1, 1, 0)).toBe(2378496.5)
    expect(jdToGregorian(2451545.0)).toEqual({ year: 2000, month: 1, day: 1, hour: 12 })
    expect(jdToGregorian(2378496.5)).toMatchObject({ year: 1800, month: 1, day: 1 })
    expect(unixMsToJd(0)).toBe(2440587.5)
    expect(jdToUnixMs(2440588.5)).toBe(86400000)
  })
})

describe('root finding (panchanga §9.1)', () => {
  it('transitionAfter finds the first crossing to 10 ms and returns the later side', () => {
    const f = (t: number): number => 13 * t // deg, strictly increasing
    const t = transitionAfter(f, 360, 0, 0.25)
    expect(t).toBeGreaterThanOrEqual(360 / 13)
    expect(t - 360 / 13).toBeLessThanOrEqual(0.01 / 86400)
    // exact hit at t0 belongs to the later element → next crossing
    const t2 = transitionAfter(f, 0, 0, 0.25)
    expect(t2).toBeCloseTo(360 / 13, 6)
  })
  it('transitionBefore mirrors it', () => {
    const f = (t: number): number => 13 * t
    const t = transitionBefore(f, 26, 5, 0.25)
    expect(Math.abs(t - 2)).toBeLessThanOrEqual(0.01 / 86400)
  })
  it('findRoot / findRootsInRange', () => {
    expect(findRoot((t) => t * t - 2, 0, 2, 1e-12)).toBeCloseTo(Math.SQRT2, 10)
    const roots = findRootsInRange((t) => Math.sin(t), 0.5, 10, 0.3, 1e-10)
    expect(roots.map((r) => r / Math.PI)).toEqual([expect.closeTo(1, 9), expect.closeTo(2, 9), expect.closeTo(3, 9)])
  })
})
