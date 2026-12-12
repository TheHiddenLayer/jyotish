// Internal tests of the special points (spec docs/spec/points.md §1–§6, §11.2): hand-derived cases, invariants
// against the vargas engine's own D9/D3 (an independent module), the float-boundary cases the spec documents, and the
// chart wiring. External vectors are in e9-external.test.ts.
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartResult, PointId, PointsResult, SignIndex } from '@shared/types'
import { PLANET_IDS, POINT_IDS } from '@shared/types'
import { countSigns, norm, signedDiff, splitLongitude } from '@engine/math'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import {
  avayogiPoint,
  bhriguBindu,
  computePoints,
  INDU_KALA,
  induFromSigns,
  induLagna,
  isPushkaraNavamsa,
  kharaOf,
  nakshatraIndex,
  yogiPoint,
} from '@engine/specialPoints'
import { vargaSign } from '@engine/vargas'
import { chartAtUt, initEphe, rng } from './helpers'

beforeAll(initEphe)

const D = DEFAULT_CALC_SETTINGS
const dms = (sign: number, d: number, m = 0, s = 0): number => 30 * sign + d + m / 60 + s / 3600
/** Every navāṃśa boundary k·3°20′ (the float nearest to it) and its float neighbours. */
const NAVAMSA_EDGES: number[] = Array.from({ length: 108 }, (_, k) => (k * 10) / 3).flatMap((x) => [x, x - 1e-9, x + 1e-9, x - 1e-13, x + 1e-13].map(norm))
/** Every drekkāṇa boundary k·10°. */
const DREKKANA_EDGES: number[] = Array.from({ length: 36 }, (_, k) => k * 10).flatMap((x) => [x, x - 1e-9, x + 1e-9, x - 1e-13, x + 1e-13].map(norm))
const randomLons = (seed: number, n: number): number[] => {
  const r = rng(seed)
  return Array.from({ length: n }, () => r() * 360)
}

describe('points §1 Indu Lagna (internal)', () => {
  it('Aquarius 9th → Saturn, kalā 1 (Lagna and Moon in Gemini): K 2, r 2, Cancer', () => {
    const { sign, derivation } = induFromSigns(2, 2)
    expect(derivation.ninthFromLagna).toEqual({ sign: 10, lord: 'Sa', kala: 1 })
    expect(derivation.ninthFromMoon).toEqual({ sign: 10, lord: 'Sa', kala: 1 })
    expect([derivation.k, derivation.r, sign]).toEqual([2, 2, 3])
  })
  it('Aquarius 9th from the Lagna only (Lagna Ge, Moon Ar → 9th Sg, Jupiter 10): K 11, r 11, Aquarius', () => {
    const { sign, derivation } = induFromSigns(2, 0)
    expect(derivation.ninthFromLagna.lord).toBe('Sa')
    expect(derivation.ninthFromMoon).toEqual({ sign: 8, lord: 'Ju', kala: 10 })
    expect([derivation.k, derivation.r, sign]).toEqual([11, 11, 10])
  })
  it('Scorpio 9th → Mars (single lord, never Ketu), kalā 6 (Lagna and Moon in Pisces): K 12, remainder 0 → 12, Aquarius', () => {
    const { sign, derivation } = induFromSigns(11, 11)
    expect(derivation.ninthFromLagna).toEqual({ sign: 7, lord: 'Ma', kala: 6 })
    expect([derivation.k, derivation.r, sign]).toEqual([12, 12, 10])
  })
  it('Scorpio 9th from the Lagna (Pi), Capricorn 9th from the Moon (Ta → Saturn 1): K 7, r 7, Scorpio', () => {
    const { sign, derivation } = induFromSigns(11, 1)
    expect(derivation.ninthFromMoon).toEqual({ sign: 9, lord: 'Sa', kala: 1 })
    expect([derivation.k, derivation.r, sign]).toEqual([7, 7, 7])
  })
  it('every (Lagna sign, Moon sign) pair: single lords, K = sum of kalās, r ∈ 1..12, IL the r-th sign from the Moon', () => {
    for (let L = 0; L < 12; L++) {
      for (let M = 0; M < 12; M++) {
        const { sign, derivation: d } = induFromSigns(L, M)
        expect(d.ninthFromLagna.sign).toBe((L + 8) % 12)
        expect(d.ninthFromMoon.sign).toBe((M + 8) % 12)
        for (const n of [d.ninthFromLagna, d.ninthFromMoon]) {
          expect(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']).toContain(n.lord)
          expect(n.kala).toBe(INDU_KALA[n.lord])
        }
        expect(d.k).toBe(d.ninthFromLagna.kala + d.ninthFromMoon.kala)
        expect(d.r).toBeGreaterThanOrEqual(1)
        expect(d.r).toBeLessThanOrEqual(12)
        expect(d.r % 12).toBe(d.k % 12)
        expect(sign).toBeGreaterThanOrEqual(0)
        expect(sign).toBeLessThanOrEqual(11)
        expect(countSigns(M, sign)).toBe(d.r) // inclusive count from the Moon's sign
      }
    }
  })
  it('§1.3: the longitude is the Moon’s degree inside the Indu sign', () => {
    for (const mo of randomLons(11, 500)) {
      const il = induLagna(mo * 0.7 + 13, mo)
      expect(splitLongitude(il.lon).sign).toBe(il.sign)
      expect(il.lon - 30 * il.sign).toBe(splitLongitude(mo).deg)
    }
  })
  it('§1.3 guard: Moon at the float just below Ar 30° with Indu in Cn stays in Cn (the plain sum is exactly 120)', () => {
    const mo = 30 - 2 ** -48 // 29.999999999999996, the largest float below 30
    expect(splitLongitude(mo)).toEqual({ sign: 0, deg: mo })
    // Moon Ar: 9th Sg (Jupiter 10); Lagna Le: 9th Ar (Mars 6). K 16, r 4 → Cn (sum near 120, a higher binade than 30)
    const il = induLagna(dms(4, 10), mo)
    expect([il.derivation.k, il.derivation.r, il.sign]).toEqual([16, 4, 3])
    expect(90 + mo).toBe(120) // the unguarded sum leaves Cn
    expect(il.lon).toBe(120 - 1e-12)
    expect(splitLongitude(il.lon).sign).toBe(3)
  })
  it('§1.3 guard: Indu in Pi with a plain sum of exactly 360 stays in Pi, below 360 (points §11.2)', () => {
    const mo = 60 - 2 ** -47 // Ta 29.999999999999993, the largest float below 60
    expect(splitLongitude(mo)).toEqual({ sign: 1, deg: 29.999999999999993 })
    // Lagna Ar: 9th Sg (Jupiter 10); Moon Ta: 9th Cp (Saturn 1). K 11, r 11 → Pi
    const il = induLagna(dms(0, 15), mo)
    expect([il.derivation.k, il.derivation.r, il.sign]).toEqual([11, 11, 11])
    expect(330 + splitLongitude(mo).deg).toBe(360) // the unguarded sum is not a longitude in [0, 360)
    expect(il.lon).toBe(360 - 1e-12)
    expect(splitLongitude(il.lon).sign).toBe(11)
  })
})

describe('points §2 Bhṛgu Bindu (internal)', () => {
  it('lies on the forward arc from Rahu to the Moon, halfway', () => {
    const r = rng(21)
    for (let i = 0; i < 2000; i++) {
      const ra = r() * 360
      const mo = r() * 360
      const bb = bhriguBindu(ra, mo, 'mean')
      expect(bb.arc).toBe(norm(mo - ra))
      expect(Math.abs(norm(bb.lon - ra) - bb.arc / 2)).toBeLessThan(1e-12)
      expect(splitLongitude(bb.lon).sign).toBe(bb.sign)
    }
  })
  it('edge cases: Moon on Rahu → Rahu; arc 180 → Rahu + 90; the forward arc wraps through 0°', () => {
    expect(bhriguBindu(123.25, 123.25, 'mean')).toMatchObject({ arc: 0, lon: 123.25, sign: 4 })
    expect(bhriguBindu(10, 190, 'true')).toMatchObject({ arc: 180, lon: 100, sign: 3, nodeType: 'true' })
    expect(bhriguBindu(350, 10, 'mean')).toMatchObject({ arc: 20, lon: 0, sign: 0 })
    // Moon 20° behind Rahu: the forward arc is 340°, so the bindu is 170° past Rahu, not 10° behind it
    expect(bhriguBindu(30, 10, 'mean')).toMatchObject({ arc: 340, lon: 200, sign: 6 })
  })
})

describe('points §3 Yogī, Duplicate Yogī, Avayogī (internal)', () => {
  it('§0.2 constants: 280/3 and 560/3 are the documented float64 values', () => {
    expect(280 / 3).toBe(93.33333333333333)
    expect(560 / 3).toBe(186.66666666666666)
  })
  it('float order: Yogī = norm((λSu + λMo) + 280/3), Avayogī = norm(Yogī + 560/3), exactly', () => {
    for (const [su, mo] of randomLons(31, 1000).map((x, i, a) => [x, a[(i + 7) % a.length] as number] as const)) {
      const y = yogiPoint(su, mo)
      expect(y.lon).toBe(norm(su + mo + 93.33333333333333))
      expect(avayogiPoint(y, 'plus186d40').lon).toBe(norm(y.lon + 186.66666666666666))
    }
  })
  /** Yogī point at `target` (Sun at 100°). */
  const yogiAt = (target: number) => yogiPoint(100, norm(target - 100 - 280 / 3))
  it('§3.2 Duplicate Yogī = lord of the sign holding the Yogī point', () => {
    // Dhaniṣṭhā (22) within Cp: Yogī Mars, Duplicate Saturn
    expect(yogiAt(296)).toMatchObject({ sign: 9, nakshatra: 22, yogiPlanet: 'Ma', duplicateYogi: 'Sa' })
    // Uttarāṣāḍhā (20) within Cp: Sun / Saturn
    expect(yogiAt(275)).toMatchObject({ sign: 9, nakshatra: 20, yogiPlanet: 'Su', duplicateYogi: 'Sa' })
    // the same graha twice: Uttara Phalgunī (11) in Le, Pūrva Bhādrapada (24) in Pi
    expect(yogiAt(148)).toMatchObject({ sign: 4, nakshatra: 11, yogiPlanet: 'Su', duplicateYogi: 'Su' })
    expect(yogiAt(331)).toMatchObject({ sign: 11, nakshatra: 24, yogiPlanet: 'Ju', duplicateYogi: 'Ju' })
    // Uttara Phalgunī past Le 30° is in Vi: Sun / Mercury
    expect(yogiAt(152)).toMatchObject({ sign: 5, nakshatra: 11, yogiPlanet: 'Su', duplicateYogi: 'Me' })
  })
  it('§3.3 both Avayogī rules give the same graha (14 ≡ 5 mod 9); nakshatras n+14 and n+5', () => {
    let checked = 0
    for (const [su, mo] of randomLons(41, 4000).map((x, i, a) => [x, a[(i + 3) % a.length] as number] as const)) {
      const y = yogiPoint(su, mo)
      const frac = (y.lon * 27) / 360 - y.nakshatra
      if (frac < 1e-9 || frac > 1 - 1e-9) continue // away from nakshatra boundaries (§3.3 float exception)
      const plus = avayogiPoint(y, 'plus186d40')
      const six = avayogiPoint(y, 'sixthNakshatra')
      expect(plus.avayogiPlanet).toBe(six.avayogiPlanet)
      expect(plus.nakshatra).toBe((y.nakshatra + 14) % 27)
      expect(six.nakshatra).toBe((y.nakshatra + 5) % 27)
      expect(six).toMatchObject({ sign: null, lon: null })
      expect(plus.sign).toBe(splitLongitude(plus.lon as number).sign)
      expect(plus.nakshatra).toBe(nakshatraIndex(plus.lon as number))
      checked++
    }
    expect(checked).toBeGreaterThan(3900)
  })
  it('the Yogī nakshatra uses the multiply-first form at the float nearest a boundary (jaimini-misc §0.2)', () => {
    // 93.33333333333333 is the float nearest Cn 3°20′, the start of Puṣya (index 7): multiply-first gives 7.0 → Puṣya,
    // division-first 6.999999999999999 → Punarvasu (6). The same at Svāti (14) and Uttara Bhādrapadā (25).
    expect((93.33333333333333 * 27) / 360).toBe(7)
    expect(93.33333333333333 / (360 / 27)).toBeLessThan(7)
    expect(nakshatraIndex(93.33333333333333)).toBe(7)
    expect(nakshatraIndex(186.66666666666666)).toBe(14)
    expect(nakshatraIndex(333.3333333333333)).toBe(25)
    expect(nakshatraIndex(359.99999999999994)).toBe(26)
  })
})

describe('points §5 64th navāṃśa and 22nd drekkāṇa (internal)', () => {
  const d3Parashari: CalcSettings = mergeCalcSettings({ vargas: { d3: { method: 'parashara' } } })
  it('= (displayed D9 + 3) and (Parāśarī D3 + 7), for random λ and every part boundary', () => {
    for (const lon of [...randomLons(51, 3000), ...NAVAMSA_EDGES, ...DREKKANA_EDGES]) {
      const k = kharaOf(lon)
      expect(k.navamsa64.sign, `${lon}`).toBe((vargaSign(lon, 'D9', D) + 3) % 12)
      expect(k.drekkana22.sign, `${lon}`).toBe((vargaSign(lon, 'D3', d3Parashari) + 7) % 12)
    }
  })
  it('= the D9 / D3 of λ + 210° (63 navāṃśas, 21 drekkāṇas later) away from part boundaries', () => {
    let checked = 0
    for (const lon of randomLons(52, 3000)) {
      const d = splitLongitude(lon).deg
      const f9 = (d * 9) / 30 - Math.floor((d * 9) / 30)
      const f3 = (d * 3) / 30 - Math.floor((d * 3) / 30)
      if (Math.min(f9, 1 - f9, f3, 1 - f3) < 1e-9) continue
      const k = kharaOf(lon)
      expect(k.navamsa64.sign).toBe(vargaSign(norm(lon + 210), 'D9', D))
      expect(k.drekkana22.sign).toBe(vargaSign(norm(lon + 210), 'D3', d3Parashari))
      checked++
    }
    expect(checked).toBeGreaterThan(2900)
  })
  it('§5 float cases: the +3/+7 form keeps the displayed part where λ + 210° would cross it', () => {
    // Ar 3°20′ as the float below the boundary: D9 part 0 (Ar) → 64th Cn; norm(λ + 210) = 213.33333333333334 → Le
    expect(kharaOf(3.333333333333333).navamsa64).toEqual({ sign: 3, lord: 'Mo' })
    expect(vargaSign(norm(3.333333333333333 + 210), 'D9', D)).toBe(4)
    // just below Ar 10°: D3 Ar → 22nd Sc; norm(λ + 210) = 220.0 → Pi
    expect(kharaOf(9.999999999999998).drekkana22).toEqual({ sign: 7, lord: 'Ma' })
    expect(norm(9.999999999999998 + 210)).toBe(220)
    expect(vargaSign(220, 'D3', d3Parashari)).toBe(11)
  })
  it('lords are single Parāśarī lords (Scorpio → Mars, Aquarius → Saturn)', () => {
    // Ar 13°20′–16°40′: D9 Le → 64th Sc, lord Mars (not Ketu)
    expect(kharaOf(15).navamsa64).toEqual({ sign: 7, lord: 'Ma' })
    // Ta 15°: D3 Vi → 22nd Ar (Sg's 2nd drekkāṇa); Pi 15°: D3 Cn → 22nd Aq (Li's 2nd drekkāṇa), lord Saturn
    expect(kharaOf(dms(1, 15)).drekkana22).toEqual({ sign: 0, lord: 'Ma' })
    expect(kharaOf(dms(11, 15)).drekkana22).toEqual({ sign: 10, lord: 'Sa' })
    // Sc 0°–3°20′: D9 Cn → 64th Li (Venus); Aq 26°40′–30°: D9 Ge → 64th Vi (Mercury)
    expect(kharaOf(dms(7, 1)).navamsa64).toEqual({ sign: 6, lord: 'Ve' })
    expect(kharaOf(dms(10, 28)).navamsa64).toEqual({ sign: 5, lord: 'Me' })
  })
})

describe('points §6 Puṣkara navāṃśa (internal)', () => {
  it('boundaries at representable values and the documented float case', () => {
    expect(isPushkaraNavamsa(dms(0, 20))).toBe(true) // Ar 20°00′00″ in
    expect(isPushkaraNavamsa(dms(0, 19, 59, 59))).toBe(false) // Ar 19°59′59″ out
    expect(isPushkaraNavamsa(dms(3, 10))).toBe(false) // Cn 10°00′00″ out
    expect(isPushkaraNavamsa(dms(3, 3, 20, 1))).toBe(false) // Cn 3°20′01″ out
    expect(isPushkaraNavamsa(dms(0, 26, 40, 1))).toBe(true) // Ar 26°40′01″ in
    expect(isPushkaraNavamsa(dms(0, 29, 59, 59))).toBe(true) // Ar 29°59′59″ in
    // 93.33333333333333 (the float nearest Cn 3°20′) is 4.9e-15° below it: Cancer's 1st navāṃśa (D9 Cn), so Puṣkara
    expect(splitLongitude(93.33333333333333).deg).toBe(3.3333333333333286)
    expect(vargaSign(93.33333333333333, 'D9', D)).toBe(3)
    expect(isPushkaraNavamsa(93.33333333333333)).toBe(true)
  })
  it('⇔ the displayed D9 sign is Li/Sg (fire), Pi/Ta (earth, air), Cn/Vi (water), for random λ and every boundary', () => {
    const D9_SET: readonly (readonly SignIndex[])[] = [[6, 8], [11, 1], [11, 1], [3, 5]]
    for (const lon of [...randomLons(61, 5000), ...NAVAMSA_EDGES]) {
      const s = splitLongitude(lon).sign
      expect(isPushkaraNavamsa(lon), `${lon}`).toBe((D9_SET[s % 4] as readonly SignIndex[]).includes(vargaSign(lon, 'D9', D)))
    }
  })
  it('two navāṃśas of 3°20′ per sign: 6°40′ of every sign, 80° of the zodiac', () => {
    let inside = 0
    const steps = 360 * 60 // every arcminute, at its middle
    for (let i = 0; i < steps; i++) if (isPushkaraNavamsa((i + 0.5) / 60)) inside++
    expect(inside).toBe(80 * 60)
  })
})

describe('ChartResult.points (points §8)', () => {
  let c: ChartResult
  let p: PointsResult
  beforeAll(() => {
    c = chartAtUt('2024-12-07T09:21:01Z', 13.0878, 80.2785)
    if (c.points === undefined) throw new Error('points not computed')
    p = c.points
  })
  it('is computed from the chart’s own longitudes', () => {
    const lons = { As: c.lagna.lon } as Record<PointId, number>
    for (const id of PLANET_IDS) lons[id] = c.bodies[id].lon
    expect(p).toEqual(computePoints(lons, c.settings))
    expect(Object.keys(p)).toEqual(['indu', 'bhriguBindu', 'yogi', 'avayogi', 'beeja', 'kshetra', 'khara', 'pushkara'])
    expect(Object.keys(p.pushkara)).toEqual([...POINT_IDS])
    expect(p.khara.ruleId).toBe('points.khara.parashari')
    expect(p.bhriguBindu.nodeType).toBe('mean')
    for (const x of [p.indu, p.bhriguBindu, p.yogi, p.beeja, p.kshetra]) {
      expect(x.lon).toBeGreaterThanOrEqual(0)
      expect(x.lon).toBeLessThan(360)
      expect(splitLongitude(x.lon).sign).toBe(x.sign)
    }
  })
  it('follows points.avayogi and core.nodes.type', () => {
    const six = chartAtUt('2024-12-07T09:21:01Z', 13.0878, 80.2785, { points: { avayogi: 'sixthNakshatra' } }).points
    expect(six?.avayogi).toMatchObject({ sign: null, lon: null, ruleId: 'points.avayogi.sixthNakshatra', avayogiPlanet: p.avayogi.avayogiPlanet })
    expect(six?.avayogi.nakshatra).toBe((p.yogi.nakshatra + 5) % 27)
    const tn = chartAtUt('2024-12-07T09:21:01Z', 13.0878, 80.2785, { core: { nodes: { type: 'true' } } })
    expect(tn.points?.bhriguBindu.nodeType).toBe('true')
    expect(tn.points?.bhriguBindu.lon).toBe(norm(tn.bodies.Ra.lon + norm(tn.bodies.Mo.lon - tn.bodies.Ra.lon) / 2))
    expect(Math.abs(signedDiff(tn.points?.bhriguBindu.lon ?? NaN, p.bhriguBindu.lon))).toBeGreaterThan(0)
  })
  it('the 22nd drekkāṇa stays on the Parāśarī D3 when the profile uses another D3 method', () => {
    // Moon Aq 5°32′: Parāśarī D3 Aq → 22nd Vi; Jagannātha D3 is Li, so "(displayed D3 + 7)" would give Ta
    expect(splitLongitude(c.bodies.Mo.lon).sign).toBe(10)
    expect(p.khara.Mo.drekkana22).toEqual({ sign: 5, lord: 'Me' })
    const j = chartAtUt('2024-12-07T09:21:01Z', 13.0878, 80.2785, { vargas: { d3: { method: 'jagannatha' } } })
    expect(j.vargas.charts.D3?.positions.Mo?.sign).toBe(6)
    expect(j.points?.khara).toEqual(p.khara)
  })
  it('is computed for a polar chart with no sunrise (nothing here reads the Vedic day)', () => {
    const polar = chartAtUt('2026-12-21T12:00:00Z', 78.22, 15.65, {}, 1) // Longyearbyen, polar night
    expect(polar.specialLagnas.hora).toBeNull() // the sunrise-based lagnas are undefined here
    expect(polar.points).toBeDefined()
    expect(polar.argala?.byReference).toHaveLength(13)
  })
})
