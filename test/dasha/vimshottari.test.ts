/**
 * Vimshottari dasha tests: every vector of docs/spec/dashas.md §6.1 (V-01 … V-23, incl. V-08b), plus edge cases.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, DashaPeriod, DashaTree, PlanetId } from '@shared/types'
import { computeChartForInstant } from '@engine/chart'
import { initEphemeris, siderealLongitude, withUserDeltaT } from '@engine/ephemeris'
import { nakshatraOf } from '@engine/math'
import {
  expandDasha,
  nakshatraFraction,
  runningPath,
  seDashaEphemeris,
  timeFractionInArc,
  vimLordOfNak,
  vimshottari,
  VIM_ORDER,
  VIM_YEARS,
  yearsToYmd,
} from '@engine/dasha'
import { expectInstant, jdOf, keys, S, yearsOf } from './helpers'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const JD0 = 2451545.0
const SID = 365.256363004
const vim = (lon: number, s: CalcSettings = S(), jd = JD0): DashaTree => vimshottari({ jdBirthUt: jd, moonLon: lon, lagnaLon: 0 }, s)

/** Ex50 chart (V-13): 2000-04-28 05:50 local UTC−4. */
const EX50_JD = 2451662.909722222
const EX50_MO = 302.38761203488144
/** Amitabh chart (V-17): 1942-10-11 15:00 IST. */
const AMI_JD = 2430643.8958333335
const AMI_MO = 190.31712702634854

function check(t: DashaTree, nak: number, lord: PlanetId, frac: number, balance: number, exact = true): void {
  expect(t.seedNakshatra).toBe(nak)
  expect(t.periods[0]?.key).toBe(lord)
  if (exact) {
    expect(t.elapsedAtBirth).toBe(frac)
    expect(t.balanceYears).toBe(balance)
  } else {
    expect(t.elapsedAtBirth).toBeCloseTo(frac, 12)
    expect(t.balanceYears).toBeCloseTo(balance, 12)
  }
}

describe('§2.1 lords/years table and §0.2 nakshatra index', () => {
  it('VIM_ORDER / VIM_YEARS (BPHS 46.12-15), Σ = 120', () => {
    expect(VIM_ORDER).toEqual(['Ke', 'Ve', 'Su', 'Mo', 'Ma', 'Ra', 'Ju', 'Sa', 'Me'])
    expect(VIM_ORDER.map((p) => VIM_YEARS[p])).toEqual([7, 20, 6, 10, 7, 18, 16, 19, 17])
    expect(VIM_ORDER.reduce((a, p) => a + VIM_YEARS[p], 0)).toBe(120)
  })
  it('27-row table: lord by nakshatra equals BPHS remainder rule from Krittika', () => {
    const table: PlanetId[] = ['Ke', 'Ve', 'Su', 'Mo', 'Ma', 'Ra', 'Ju', 'Sa', 'Me']
    const bphs: PlanetId[] = ['Su', 'Mo', 'Ma', 'Ra', 'Ju', 'Sa', 'Me', 'Ke', 'Ve'] // positions 1..9
    for (let nak = 0; nak < 27; nak++) {
      expect(vimLordOfNak(nak)).toBe(table[nak % 9])
      const n = ((nak - 2 + 27) % 27) + 1 // Krittika-based inclusive count
      const r = n % 9
      expect(vimLordOfNak(nak)).toBe(bphs[r === 0 ? 8 : r - 1])
      // a longitude inside nakshatra k (the float of k·40/3 itself can fall an ulp short, e.g. k = 11)
      const t = vim((nak * 40) / 3 + 6)
      expect(t.seedNakshatra).toBe(nak)
      expect(t.periods[0]?.key).toBe(table[nak % 9])
    }
  })
  it('dasha nakshatra index always agrees with the chart nakshatra (math.nakshatraOf, jaimini-misc §10.1)', () => {
    const probes: number[] = []
    for (let k = 0; k <= 27; k++) {
      const b = (k * 40) / 3
      for (const d of [-1e-9, -1e-12, 0, 1e-12, 1e-9]) probes.push(b + d)
      let x = b
      for (let i = 0; i < 5; i++) {
        x = nextDown(x)
        probes.push(x)
      }
      x = b
      for (let i = 0; i < 5; i++) {
        x = nextUp(x)
        probes.push(x)
      }
    }
    for (let i = 0; i < 20000; i++) probes.push(Math.random() * 360)
    for (const lon of probes) {
      if (lon < 0 || lon >= 360) continue
      expect(nakshatraFraction(lon).nak, `lon ${lon}`).toBe(nakshatraOf(lon).index)
    }
  })
})

function nextUp(x: number): number {
  const b = new Float64Array([x])
  const u = new BigInt64Array(b.buffer)
  u[0] = (u[0] as bigint) + (x >= 0 ? 1n : -1n)
  return b[0] as number
}
function nextDown(x: number): number {
  const b = new Float64Array([x])
  const u = new BigInt64Array(b.buffer)
  u[0] = (u[0] as bigint) - (x > 0 ? 1n : -1n)
  return b[0] as number
}

describe('§6.1 V-01 … V-08b: nakshatra boundaries and balances (pure arithmetic)', () => {
  it('V-01 λ = 0.0 → Ashwini, KE, frac 0, balance 7', () => check(vim(0.0), 0, 'Ke', 0, 7))
  it('V-02 λ = 13.333333333333334 → q = 1 exactly → Bharani, VE, balance 20', () => {
    expect((13.333333333333334 * 27) / 360).toBe(1)
    check(vim(13.333333333333334), 1, 'Ve', 0, 20)
  })
  it('V-03 λ = 13.3333333 → Ashwini, KE, frac 0.9999999974999999', () =>
    check(vim(13.3333333), 0, 'Ke', 0.9999999974999999, 1.7500000670800375e-8))
  it('V-04 λ = 53.33333333333333 → Rohini (not Mrigashira), no epsilon snapping', () => {
    expect((53.33333333333333 * 27) / 360).toBe(3.9999999999999996)
    check(vim(53.33333333333333), 3, 'Mo', 3.9999999999999996 - 3, 4.440892098500626e-15)
  })
  it('V-05 λ = 359.9999999 → Revati, ME', () => check(vim(359.9999999), 26, 'Me', 0.9999999924999976, 1.2750004074746357e-7))
  it('V-06 λ = 360.0 → as V-01', () => check(vim(360.0), 0, 'Ke', 0, 7))
  it('V-07 λ = −0.5 → 359.5, Revati, ME, frac 0.9625, balance 0.6375', () => {
    const t = vim(-0.5)
    check(t, 26, 'Me', 0.9625, 0.6375, false)
    expect(t.seedLon).toBe(359.5)
  })
  it('V-08 integer/float starts: Magha KE 7, Mula KE 7, Vishakha JU 16, Rohini MO 10, Revati ME 17', () => {
    check(vim(120.0), 9, 'Ke', 0, 7)
    check(vim(240.0), 18, 'Ke', 0, 7)
    check(vim(200.0), 15, 'Ju', 0, 16)
    check(vim(40.0), 3, 'Mo', 0, 10)
    check(vim(346.6666666666667), 26, 'Me', 0, 17)
  })
  it('V-08b multiply-first catches the divide-first bug: Pushya SA 19 / Swati RA 18 / U.Bhadrapada SA 19', () => {
    check(vim(93.33333333333333), 7, 'Sa', 0, 19)
    check(vim(186.66666666666666), 14, 'Ra', 0, 18)
    check(vim(333.3333333333333), 25, 'Sa', 0, 19)
    // divide-first would give 6 / 13 / 24:
    expect(Math.floor(93.33333333333333 / (360 / 27))).toBe(6)
    expect(Math.floor(186.66666666666666 / (360 / 27))).toBe(13)
    expect(Math.floor(333.3333333333333 / (360 / 27))).toBe(24)
  })
  it('edge: λ just below/above 0/360 wrap and sign boundaries', () => {
    check(vim(nextDown(360)), 26, 'Me', (nextDown(360) * 27) / 360 - 26, (1 - ((nextDown(360) * 27) / 360 - 26)) * 17)
    expect(vim(-360).seedNakshatra).toBe(0)
    expect(vim(720 + 13.333333333333334).seedNakshatra).toBe(1)
    expect(vim(nextDown(240)).seedNakshatra).toBe(17) // Jyeshtha end, Mercury
    expect(vim(nextDown(240)).periods[0]?.key).toBe('Me')
  })
})

describe('§6.1 V-09 … V-12: published PVR / BPHS-S examples', () => {
  it('V-09 PVR Ex. 50: Moon 2°23′ Aq → Dhanishtha MA, remaining 0.32125, balance 2.24875 = 2 y 2 m 29.55 d (savana)', () => {
    const t = vim(302.3833333333333)
    expect(t.seedNakshatra).toBe(22)
    expect(t.periods[0]?.key).toBe('Ma')
    expect(1 - t.elapsedAtBirth).toBeCloseTo(257 / 800, 12)
    expect(t.balanceYears).toBe(2.248750000000019)
    const ymd = yearsToYmd(2.24875, 360)
    expect(ymd.years).toBe(2)
    expect(ymd.months).toBe(2)
    expect(ymd.days).toBeCloseTo(29.55, 9) // "29 days 33 ghatis": 0.55 d = 33 ghatis
    expect((ymd.days - 29) * 60).toBeCloseTo(33, 6)
  })
  it('V-10 PVR Ex. 51: startStar 4/5/8 → SA 6.10375, ME 5.46125, SU 1.9275 (U.Bhadrapada / Revati / Krittika)', () => {
    const cases: [1 | 4 | 5 | 8, PlanetId, number, number][] = [
      [4, 'Sa', 19 * 0.32125, 25],
      [5, 'Me', 17 * 0.32125, 26],
      [8, 'Su', 6 * 0.32125, 2],
    ]
    for (const [star, lord, bal, starNak] of cases) {
      const t = vim(302.3833333333333, S({ dasha: { vimshottari: { startStar: star } } }))
      expect(t.periods[0]?.key).toBe(lord)
      expect(vimLordOfNak(starNak)).toBe(lord)
      expect(t.balanceYears).toBeCloseTo(bal, 12)
      expect(t.seedNakshatra).toBe(22) // the Moon's own nakshatra still gives the fraction
    }
  })
  it('V-11 BPHS-S 46.16 time-based balance: Mrigashira MA 7 y, bhayat 58 gh 15 pa, bhabhog 59 gh 31 pa', () => {
    // Synthetic Moon moving uniformly through Mrigashira so that bhayat = 3495 palas and bhabhog = 3571 palas.
    const pala = 1 / 3600 // day
    const jdBirth = 2451545.0
    const ingress = jdBirth - 3495 * pala
    const v = 40 / 3 / (3571 * pala)
    const eph = {
      moon: (t: number) => ({ lon: 160 / 3 + v * (t - ingress), speed: v }),
      sun: () => ({ lon: 0, speed: 1 }),
    }
    const s = S({ dasha: { dasha: { balanceMethod: 'time' } } })
    const moonAtBirth = 160 / 3 + v * (jdBirth - ingress)
    const t = vimshottari({ jdBirthUt: jdBirth, moonLon: moonAtBirth, lagnaLon: 0 }, s, eph)
    expect(t.periods[0]?.key).toBe('Ma')
    const expired = 7 * t.elapsedAtBirth
    expect(expired).toBeCloseTo((7 * 3495) / 3571, 9)
    expect(expired).toBeCloseTo(6.851022122654719, 9)
    expect(t.balanceYears).toBeCloseTo(0.14897787734528142, 9)
    // Santhanam prints expired 6/10/6/22/5 and balance 0/1/23/37/55 (y/m/d/gh/pa, 12 × 30 d).
    const e = yearsToYmd(6.851022122654719, 360)
    expect([e.years, e.months, Math.floor(e.days)]).toEqual([6, 10, 6])
    const egh = (e.days - 6) * 60
    expect(Math.floor(egh)).toBe(22)
    expect((egh - 22) * 60).toBeCloseTo(4.67, 2)
    const b = yearsToYmd(0.14897787734528142, 360)
    expect([b.years, b.months, Math.floor(b.days)]).toEqual([0, 1, 23])
    const bgh = (b.days - 23) * 60
    expect(Math.floor(bgh)).toBe(37)
    expect((bgh - 37) * 60).toBeCloseTo(55.3, 1)
  })
  it('V-12 PVR §16.3 Venus MD: ADs VE 3 y 4 m, SU 1 y, MO 1 y 8 m, MA 1 y 2 m; order VE SU MO MA RA JU SA ME KE', () => {
    const t = vim(13.333333333333334) // Bharani start: a full Venus MD from birth
    const ve = t.periods[0] as DashaPeriod
    const ads = ve.children ?? []
    expect(keys(ads)).toEqual(['Ve', 'Su', 'Mo', 'Ma', 'Ra', 'Ju', 'Sa', 'Me', 'Ke'])
    expect(yearsOf(ads[0] as DashaPeriod)).toBeCloseTo(20 / 6, 12)
    expect(yearsOf(ads[1] as DashaPeriod)).toBeCloseTo(1, 12)
    expect(yearsOf(ads[2] as DashaPeriod)).toBeCloseTo(1 + 8 / 12, 12)
    expect(yearsOf(ads[3] as DashaPeriod)).toBeCloseTo(1 + 2 / 12, 12)
    // in days with the sidereal year
    expect(((ads[1] as DashaPeriod).endJdUt - (ads[1] as DashaPeriod).startJdUt) / SID).toBeCloseTo(1, 9)
  })
})

/** MD list "L end" pairs (first start given separately). */
function checkTimeline(periods: readonly DashaPeriod[], firstStart: string, ends: [unknown, string][], tol?: number): void {
  expect(periods.length).toBe(ends.length)
  expectInstant((periods[0] as DashaPeriod).startJdUt, firstStart, tol)
  ends.forEach(([key, end], i) => {
    const p = periods[i] as DashaPeriod
    expect(p.key).toBe(key)
    expectInstant(p.endJdUt, end, tol)
    if (i > 0) expect(p.startJdUt).toBe((periods[i - 1] as DashaPeriod).endJdUt)
  })
}

describe('§6.1 V-13 … V-19: full published/computed timelines', () => {
  it('V-13 Ex50: λ_MO from the ephemeris equals the spec value (SE 2.10, Lahiri, geocentric)', () => {
    const lon = siderealLongitude(EX50_JD, 'Mo', S())
    expect(Math.abs(lon - EX50_MO) * 3600).toBeLessThan(1e-4)
  })
  it('V-13 Ex50: Dhanishtha MA, frac, balance and all 10 MDs (sidereal year)', () => {
    const t = vim(EX50_MO, S(), EX50_JD)
    expect(t.seedNakshatra).toBe(22)
    expect(t.elapsedAtBirth).toBeCloseTo(0.6790709026161075, 15)
    expect(t.balanceYears).toBeCloseTo(2.2465036816872477, 13)
    checkTimeline(t.periods, '1995-07-28 03:57:31.29', [
      ['Ma', '2002-07-27 23:01:39.63'],
      ['Ra', '2020-07-27 13:46:35.37'],
      ['Ju', '2036-07-27 16:13:11.59'],
      ['Sa', '2055-07-28 13:07:17.10'],
      ['Me', '2072-07-27 21:43:03.08'],
      ['Ke', '2079-07-28 16:47:11.42'],
      ['Ve', '2099-07-28 19:50:26.69'],
      ['Su', '2105-07-29 08:45:25.28'],
      ['Mo', '2115-07-29 22:17:02.91'],
      ['Ma', '2122-07-29 17:21:11.26'],
    ])
    expect(t.periods.map((p) => p.cycle)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 2])
  })
  it('V-14 Ex50: ADs of the first MD (MA), beforeBirth flags, KE running at birth', () => {
    const ma = vim(EX50_MO, S(), EX50_JD).periods[0] as DashaPeriod
    const ads = ma.children ?? []
    checkTimeline(ads, '1995-07-28 03:57:31.29', [
      ['Ma', '1995-12-24 07:28:15.77'],
      ['Ra', '1997-01-10 19:55:53.02'],
      ['Ju', '1997-12-17 17:40:26.14'],
      ['Sa', '1999-01-26 13:29:35.46'],
      ['Me', '2000-01-23 18:35:40.64'],
      ['Ke', '2000-06-20 22:06:25.13'],
      ['Ve', '2001-08-21 01:17:06.52'],
      ['Su', '2001-12-26 21:26:18.94'],
      ['Mo', '2002-07-27 23:01:39.63'],
    ])
    expect(ads.map((a) => a.beforeBirth)).toEqual([true, true, true, true, true, false, false, false, false])
    const ke = ads[5] as DashaPeriod
    expect(ke.startJdUt <= EX50_JD && EX50_JD < ke.endJdUt).toBe(true)
    expect(ads.map((a) => a.path)).toEqual(ads.map((a) => ['Ma', a.key]))
  })
  it('V-15 Ex50 savana: MA MD end 2002-07-16 03:37:30.5 UT; JU MD start 2020-04-12 03:37:30.52 UT; PVR anchor ±2 d', () => {
    const t = vim(EX50_MO, S({ dasha: { dasha: { yearLength: 'savana' } } }), EX50_JD)
    expect(t.yearDays).toBe(360)
    expectInstant((t.periods[0] as DashaPeriod).endJdUt, '2002-07-16 03:37:30.5', 0.06)
    expectInstant((t.periods[0] as DashaPeriod).endJdUt, '2002-07-15 23:37:30.5', 0.06, -4) // local UTC−4
    expectInstant((t.periods[2] as DashaPeriod).startJdUt, '2020-04-12 03:37:30.52')
    // PVR prints "about 7 pm on 2002 July 15" (local UTC−4); binding only to ±2 d (Moon rounded to 1′).
    expect(Math.abs((t.periods[0] as DashaPeriod).endJdUt - jdOf('2002-07-15 19:00', -4))).toBeLessThanOrEqual(2)
  })
  it('V-16 Ex50 balanceMethod = time: ingress/egress, bhayat/bhabhog, elapsed, balance, −7.408 d', () => {
    const s = S({ dasha: { dasha: { balanceMethod: 'time' } } })
    const eph = seDashaEphemeris(s)
    const t = vimshottari({ jdBirthUt: EX50_JD, moonLon: EX50_MO, lagnaLon: 0 }, s, eph)
    const tl = vim(EX50_MO, S(), EX50_JD)
    expect(t.elapsedAtBirth).toBeCloseTo(0.6819684356571867, 9)
    expect(t.balanceYears).toBeCloseTo(2.2262209503996933, 8)
    const d = (t.periods[0] as DashaPeriod).endJdUt - (tl.periods[0] as DashaPeriod).endJdUt
    expect(d).toBeCloseTo(-7.408, 3)
  })
  it('V-17 Amitabh: λ_MO from the ephemeris, Swati RA, balance and all 10 MDs', () => {
    // sweph 2.10.4 differs from the spec's pyswisseph 2.10.03 value by 3.3e-4″ at this 1942 instant (the 2000
    // instant agrees to < 1e-4″); the dasha vectors below use the spec's λ verbatim.
    expect(Math.abs(siderealLongitude(AMI_JD, 'Mo', S()) - AMI_MO) * 3600).toBeLessThan(1e-3)
    const t = vim(AMI_MO, S(), AMI_JD)
    expect(t.seedNakshatra).toBe(14)
    expect(t.elapsedAtBirth).toBeCloseTo(0.27378452697614186, 15)
    expect(t.balanceYears).toBeCloseTo(13.071878514429446, 12)
    checkTimeline(t.periods, '1937-11-06 08:50:04.11', [
      ['Ra', '1955-11-06 23:34:59.85'],
      ['Ju', '1971-11-07 02:01:36.07'],
      ['Sa', '1990-11-06 22:55:41.57'],
      ['Me', '2007-11-07 07:31:27.55'],
      ['Ke', '2014-11-07 02:35:35.90'],
      ['Ve', '2034-11-07 05:38:51.17'],
      ['Su', '2040-11-06 18:33:49.75'],
      ['Mo', '2050-11-07 08:05:27.39'],
      ['Ma', '2057-11-07 03:09:35.73'],
      ['Ra', '2075-11-07 17:54:31.47'],
    ])
  })
  it('V-18 Amitabh: ADs of the first MD (RA); RA-JU running at birth', () => {
    const ra = vim(AMI_MO, S(), AMI_JD).periods[0] as DashaPeriod
    const ads = ra.children ?? []
    checkTimeline(ads, '1937-11-06 08:50:04.11', [
      ['Ra', '1940-07-19 13:26:48.47'],
      ['Ju', '1942-12-13 04:12:47.90'],
      ['Sa', '1945-10-19 03:44:54.73'],
      ['Me', '1948-05-07 13:26:16.62'],
      ['Ke', '1949-05-26 01:53:53.87'],
      ['Ve', '1952-05-25 20:21:23.17'],
      ['Su', '1953-04-19 13:53:37.95'],
      ['Mo', '1954-10-19 11:07:22.60'],
      ['Ma', '1955-11-06 23:34:59.85'],
    ])
    expect(ads.map((a) => a.beforeBirth)).toEqual([true, false, false, false, false, false, false, false, false])
    const ju = ads[1] as DashaPeriod
    expect(ju.startJdUt <= AMI_JD && AMI_JD < ju.endJdUt).toBe(true)
  })
  it('V-16/V-19 Moon ingress/egress instants (time method)', async () => {
    const { nakshatraTimeFraction } = await import('@engine/dasha')
    const eph = seDashaEphemeris(S())
    const a = nakshatraTimeFraction(eph, EX50_JD, 22)
    expectInstant(a.ingress, '2000-04-27 16:05:20.41', 0.02)
    expectInstant(a.egress, '2000-04-28 18:06:29.83', 0.02)
    expect(a.bhayat).toBeCloseTo(0.7393471244722605, 7)
    expect(a.bhabhog).toBeCloseTo(1.084136868827045, 7)
    expect(a.elapsed).toBeCloseTo(0.6819684356571867, 9)
    // 1942: sweph 2.10.4 Moon differs from the spec's pyswisseph value by ~9e-8° (see V-17), i.e. ~0.6 ms in the
    // crossing instants and ~7e-9 in the elapsed fraction; tolerances are set accordingly.
    const b = nakshatraTimeFraction(eph, AMI_JD, 14)
    expectInstant(b.ingress, '1942-10-11 03:17:52.21', 0.02)
    expectInstant(b.egress, '1942-10-12 01:50:22.27', 0.02)
    expect(b.bhayat).toBeCloseTo(0.25842352118343115, 7)
    expect(b.bhabhog).toBeCloseTo(0.939236824400723, 7)
    expect(Math.abs(b.elapsed - 0.2751420243220526)).toBeLessThan(1e-8)
  })
  it('V-19 Amitabh balanceMethod = time: balance 13.047443562203053 y (−8.925 d vs longitude)', () => {
    const s = S({ dasha: { dasha: { balanceMethod: 'time' } } })
    const t = vimshottari({ jdBirthUt: AMI_JD, moonLon: AMI_MO, lagnaLon: 0 }, s, seDashaEphemeris(s))
    expect(Math.abs(t.elapsedAtBirth - 0.2751420243220526)).toBeLessThan(1e-8) // see the 1942 note above
    expect(Math.abs(t.balanceYears - 13.047443562203053) * SID * 86400).toBeLessThan(10) // seconds
    const tl = vim(AMI_MO, S(), AMI_JD)
    expect((t.periods[0] as DashaPeriod).endJdUt - (tl.periods[0] as DashaPeriod).endJdUt).toBeCloseTo(-8.925, 3)
  })
})

/** [key, start?, end?] per level. */
type Lvl = [PlanetId, string?, string?]
function checkPath(path: readonly DashaPeriod[], exp: Lvl[]): void {
  expect(path.map((p) => p.key)).toEqual(exp.map((e) => e[0]))
  path.forEach((p, i) => {
    const e = exp[i] as Lvl
    if (e[1] !== undefined) expectInstant(p.startJdUt, e[1])
    if (e[2] !== undefined) expectInstant(p.endJdUt, e[2])
    expect(p.level).toBe(i + 1)
    expect(p.path).toEqual(exp.slice(0, i + 1).map((x) => x[0]))
  })
}

describe('§6.1 V-20, V-21: running 5-level paths for every linear year length', () => {
  const at2025 = jdOf('2025-01-01 00:00')
  it('V-20 Ex50 sidereal', () => {
    const s = S()
    const t = vim(EX50_MO, s, EX50_JD)
    checkPath(runningPath(t, at2025, s), [
      ['Ju', '2020-07-27 13:46:35.37', '2036-07-27 16:13:11.59'],
      ['Sa', '2022-09-14 18:54:08.20', '2025-03-28 02:29:20.94'],
      ['Ju', '2024-11-24 17:28:39.24', '2025-03-28 02:29:20.94'],
      ['Me', '2024-12-30 17:06:21.40', '2025-01-17 04:34:57.31'],
      ['Me', '2024-12-30 17:06:21.40', '2025-01-02 04:31:54.49'],
    ])
  })
  it('V-20 Ex50 savana / julian / gregorian', () => {
    const sv = S({ dasha: { dasha: { yearLength: 'savana' } } })
    checkPath(runningPath(vim(EX50_MO, sv, EX50_JD), at2025, sv), [
      ['Ju'],
      ['Me'],
      ['Me'],
      ['Su'],
      ['Ju', '2024-12-31 12:18:04.12', '2025-01-01 06:47:49.72'],
    ])
    const jl = S({ dasha: { dasha: { yearLength: 'julian' } } })
    checkPath(runningPath(vim(EX50_MO, jl, EX50_JD), at2025, jl), [['Ju'], ['Sa'], ['Ju'], ['Me'], ['Me', undefined, '2025-01-02 00:45:45.95']])
    const gr = S({ dasha: { dasha: { yearLength: 'gregorian' } } })
    checkPath(runningPath(vim(EX50_MO, gr, EX50_JD), at2025, gr), [
      ['Ju'],
      ['Sa'],
      ['Ju'],
      ['Me'],
      ['Me', '2024-12-30 08:53:47.89', '2025-01-01 20:19:12.86'],
    ])
  })
  const at2000 = jdOf('2000-01-01 00:00')
  it('V-21 Amitabh sidereal', () => {
    const s = S()
    checkPath(runningPath(vim(AMI_MO, s, AMI_JD), at2000, s), [
      ['Me', '1990-11-06 22:55:41.57', '2007-11-07 07:31:27.55'],
      ['Ma', '1999-05-08 15:13:34.56', '2000-05-04 20:19:39.75'],
      ['Ke', '1999-12-27 01:17:58.89', '2000-01-17 04:23:50.19'],
      ['Su', '1999-12-31 19:23:47.93', '2000-01-01 20:45:05.50'],
      ['Ma', '1999-12-31 22:46:38.27', '2000-01-01 00:15:22.80'],
    ])
  })
  it('V-21 Amitabh julian / gregorian / savana (prana lord changes with year length)', () => {
    const jl = S({ dasha: { dasha: { yearLength: 'julian' } } })
    const pj = runningPath(vim(AMI_MO, jl, AMI_JD), at2000, jl)
    expect(keys(pj).slice(3)).toEqual(['Su', 'Sa'])
    expectInstant((pj[4] as DashaPeriod).startJdUt, '1999-12-31 22:42:05.88')
    expectInstant((pj[4] as DashaPeriod).endJdUt, '2000-01-01 02:42:57.91')
    const gr = S({ dasha: { dasha: { yearLength: 'gregorian' } } })
    const pg = runningPath(vim(AMI_MO, gr, AMI_JD), at2000, gr)
    expect(keys(pg).slice(3)).toEqual(['Su', 'Ve'])
    expectInstant((pg[4] as DashaPeriod).startJdUt, '1999-12-31 21:29:12.20')
    expectInstant((pg[4] as DashaPeriod).endJdUt, '2000-01-01 01:42:44.55')
    const sv = S({ dasha: { dasha: { yearLength: 'savana' } } })
    expect(keys(runningPath(vim(AMI_MO, sv, AMI_JD), at2000, sv))).toEqual(['Me', 'Ra', 'Ju', 'Me', 'Ve'])
  })
})

describe('§6.1 V-22 prana extremes (closed form §2.3)', () => {
  function deepest(lord: PlanetId): DashaPeriod {
    // λ at the start of a nakshatra of `lord` → a full MD of `lord` from birth; descend along `lord` 4 times.
    const nak = VIM_ORDER.indexOf(lord)
    const s = S()
    const t = vim((nak * 40) / 3, s)
    let p = t.periods[0] as DashaPeriod
    expect(p.key).toBe(lord)
    for (let i = 0; i < 4; i++) {
      const kids = p.children ?? expandDasha({ parent: p, depth: 1, jdBirthUt: JD0, settings: s })
      p = kids[0] as DashaPeriod
      expect(p.key).toBe(lord)
    }
    expect(p.level).toBe(5)
    return p
  }
  it('shortest SU⁵ = 6⁵/120⁴ = 3.75e-5 y = 0.013697114 d (19.72 min)', () => {
    const p = deepest('Su')
    expect(yearsOf(p) / 3.75e-5).toBeCloseTo(1, 12)
    expect(p.endJdUt - p.startJdUt).toBeCloseTo(0.013697114, 8)
    expect((p.endJdUt - p.startJdUt) * 1440).toBeCloseTo(19.72, 2)
  })
  it('KE⁵ = 8.105227623456790e-05 y (42.63 min); VE⁵ = 0.015432098765432098 y (5.6367 d)', () => {
    const k = deepest('Ke')
    expect(yearsOf(k) / 8.10522762345679e-5).toBeCloseTo(1, 12)
    expect((k.endJdUt - k.startJdUt) * 1440).toBeCloseTo(42.63, 2)
    const v = deepest('Ve')
    expect(yearsOf(v) / 0.015432098765432098).toBeCloseTo(1, 12)
    expect(v.endJdUt - v.startJdUt).toBeCloseTo(5.6367, 4)
  })
})

describe('§6.1 V-23 invariants and §1.5 period count (property tests over random charts)', () => {
  function rng(seed: number): () => number {
    let x = seed >>> 0
    return () => {
      x = (x * 1664525 + 1013904223) >>> 0
      return x / 2 ** 32
    }
  }
  const r = rng(12345)
  for (const yl of ['sidereal', 'julian', 'gregorian', 'tropical', 'savana', 'custom'] as const) {
    it(`invariants (a)-(e), yearLength = ${yl}`, () => {
      const s = S({ dasha: { dasha: { yearLength: yl, customYearDays: 365.3 } } })
      for (let n = 0; n < 60; n++) {
        const jd = 2378500 + r() * 219000
        const t = vim(r() * 360, s, jd)
        const yd = t.yearDays
        // (c) exactly one MD contains birth
        expect(t.periods.filter((p) => p.startJdUt <= jd && jd < p.endJdUt).length).toBe(1)
        // §1.5: 10 MDs (9 only when elapsed == 0)
        expect(t.periods.length).toBe(t.elapsedAtBirth === 0 ? 9 : 10)
        expect((t.periods.at(-1) as DashaPeriod).endJdUt).toBeGreaterThanOrEqual(jd + 120 * yd - 1e-6)
        t.periods.forEach((md, i) => {
          if (i > 0) expect(md.startJdUt).toBe((t.periods[i - 1] as DashaPeriod).endJdUt) // (d) bit-exact
          if (i + 8 < t.periods.length) {
            const span = (t.periods[i + 8] as DashaPeriod).endJdUt - md.startJdUt // (e) 9 consecutive MDs
            expect(Math.abs(span - 120 * yd)).toBeLessThan(1e-9)
          }
          expect(md.beforeBirth).toBe(md.endJdUt <= jd)
        })
        // (a), (b) on two random MDs down to level 5 (lazy)
        for (let k = 0; k < 2; k++) {
          const md = t.periods[Math.floor(r() * t.periods.length)] as DashaPeriod
          checkSubtree(md, s, jd)
        }
      }
    })
  }
  function checkSubtree(p: DashaPeriod, s: CalcSettings, jd: number): void {
    if (p.level >= 5) return
    const kids = p.children ?? expandDasha({ parent: p, depth: 1, jdBirthUt: jd, settings: s })
    expect(kids.length).toBe(9)
    expect(kids[0]?.key).toBe(p.key) // (b)
    expect(kids[0]?.startJdUt).toBe(p.startJdUt) // (a) boundaries exact by construction
    expect(kids.at(-1)?.endJdUt).toBe(p.endJdUt)
    kids.forEach((c, i) => {
      if (i > 0) expect(c.startJdUt).toBe((kids[i - 1] as DashaPeriod).endJdUt)
      expect(c.endJdUt).toBeGreaterThan(c.startJdUt)
      expect(c.beforeBirth).toBe(c.endJdUt <= jd)
    })
    checkSubtree(kids[Math.floor(Math.random() * 9)] as DashaPeriod, s, jd)
  }
  it('§1.5 exactly 9 MDs when elapsed == 0, and the 9th ends at the 120-year limit', () => {
    const t = vim(0, S(), JD0)
    expect(t.periods.length).toBe(9)
    expect((t.periods[8] as DashaPeriod).endYearsFromBirth).toBe(120)
  })
  it('levels: eager 2, lazy to vimshottari.levels (5 default; 6 = deha allowed; 1 = MD only)', () => {
    const t = vim(100)
    expect(t.levelsComputed).toBe(2)
    expect(t.maxLevels).toBe(5)
    const p5 = runningPath(t, JD0, S())
    expect(p5.length).toBe(5)
    const s6 = S({ dasha: { vimshottari: { levels: 6 } } })
    expect(runningPath(vim(100, s6), JD0, s6).length).toBe(6)
    const s1 = S({ dasha: { vimshottari: { levels: 1 } } })
    const t1 = vim(100, s1)
    expect(t1.levelsComputed).toBe(1)
    expect(t1.periods[0]?.children).toBeUndefined()
    expect(runningPath(t1, JD0, s1).length).toBe(1)
    // expansion beyond the configured maximum returns nothing deeper than the maximum
    const leaf = p5[4] as DashaPeriod
    expect(expandDasha({ parent: leaf, depth: 1, jdBirthUt: JD0, settings: S() })).toEqual([])
  })
  it('lazy expansion equals eager expansion bit-for-bit and does not mutate the request', () => {
    const s = S()
    const t = vim(EX50_MO, s, EX50_JD)
    const md = t.periods[3] as DashaPeriod
    const lazy = expandDasha({ parent: { ...md, children: undefined }, depth: 1, jdBirthUt: EX50_JD, settings: s })
    expect(lazy).toEqual(md.children)
    const deep = expandDasha({ parent: md, depth: 4, jdBirthUt: EX50_JD, settings: s })
    expect(deep[2]?.children?.[1]?.children?.[0]?.children?.length).toBe(9)
    expect(deep[2]?.children?.[1]?.children?.[0]?.children?.[0]?.level).toBe(5)
    expect(md.children?.[0]?.children).toBeUndefined()
  })
  it('running lookup is half-open: an exact boundary instant belongs to the later period', () => {
    const s = S()
    const t = vim(EX50_MO, s, EX50_JD)
    const b = (t.periods[1] as DashaPeriod).startJdUt
    expect(runningPath(t, b, s, undefined, 1)[0]?.key).toBe('Ra')
    expect(runningPath(t, b - 1e-6, s, undefined, 1)[0]?.key).toBe('Ma')
    expect(runningPath(t, (t.periods.at(-1) as DashaPeriod).endJdUt, s)).toEqual([])
  })
})

describe('§2.6 vimshottari.seed = lagna and settings interplay', () => {
  it('lagna seed uses the Ascendant for nakshatra and fraction', () => {
    const s = S({ dasha: { vimshottari: { seed: 'lagna' } } })
    const t = vimshottari({ jdBirthUt: JD0, moonLon: 10, lagnaLon: 200 }, s)
    expect(t.seedLon).toBe(200)
    expect(t.seedNakshatra).toBe(15)
    expect(t.periods[0]?.key).toBe('Ju')
    expect(t.balanceYears).toBe(16)
  })
  it('lagna seed with balanceMethod = time falls back to longitude, with an info warning', () => {
    const s = S({ dasha: { vimshottari: { seed: 'lagna' }, dasha: { balanceMethod: 'time' } } })
    const t = vimshottari({ jdBirthUt: JD0, moonLon: 10, lagnaLon: 206.66666666666666 }, s)
    expect(t.elapsedAtBirth).toBeCloseTo(0.5, 12)
    expect(t.warnings.map((w) => w.code)).toContain('UNVERIFIED_RULE')
  })
  it('time method and trueSolarSidereal without an ephemeris throw INVALID_INPUT', () => {
    expect(() => vim(10, S({ dasha: { dasha: { balanceMethod: 'time' } } }))).toThrow(/ephemeris/)
    expect(() => vim(10, S({ dasha: { dasha: { yearLength: 'trueSolarSidereal' } } }))).toThrow(/ephemeris/)
  })
  it('maxAgeYears controls the number of MDs (§1.5)', () => {
    const t = vim(0, S({ dasha: { dasha: { maxAgeYears: 7 } } }))
    expect(keys(t.periods)).toEqual(['Ke'])
    const t2 = vim(0, S({ dasha: { dasha: { maxAgeYears: 200 } } }))
    expect(t2.periods.length).toBe(16) // 9 MDs = 120 y, then KE 127 VE 147 SU 153 MO 163 MA 170 RA 188 JU 204
    expect((t2.periods.at(-1) as DashaPeriod).endYearsFromBirth).toBeGreaterThanOrEqual(200)
    expect((t2.periods.at(-2) as DashaPeriod).endYearsFromBirth).toBeLessThan(200)
  })
})

describe('§1.3 time method: a birth at the end of its nakṣatra (elapsed 1, balance 0)', () => {
  const sTime = S({ dasha: { dasha: { balanceMethod: 'time' } } })
  /** The first MD at full length, ending at the birth; the next lord's MD from there. */
  function endsAtBirth(t: DashaTree, jd: number, lord: PlanetId, next: PlanetId): void {
    expect(t.elapsedAtBirth).toBe(1)
    expect(t.balanceYears).toBe(0)
    const [first, second] = t.periods as [DashaPeriod, DashaPeriod]
    expect([first.key, second.key]).toEqual([lord, next])
    expect(Math.abs(first.endJdUt - jd)).toBeLessThan(1e-9)
    expect(second.startJdUt).toBe(first.endJdUt)
  }

  it('a uniform Moon 1e-12° short of Śatabhiṣā: the egress root rounds onto the birth, Dhaniṣṭhā elapsed 1', () => {
    const b = (23 * 40) / 3
    const lon = b - 1e-12
    const eph = { moon: (t: number) => ({ lon: lon + 13.2 * (t - JD0), speed: 13.2 }), sun: () => ({ lon: 0, speed: 1 }) }
    const tf = timeFractionInArc(eph, JD0, (22 * 40) / 3, b)
    expect(tf.egress).toBe(JD0)
    expect(tf.elapsed).toBe(1)
    endsAtBirth(vimshottari({ jdBirthUt: JD0, moonLon: lon, lagnaLon: 0 }, sTime, eph), JD0, 'Ma', 'Ra')
  })

  it('cross-check case R0022 (seed 4242), its trial chart at −20 525 361 ms: computes, Mars balance 0', () => {
    const c = { id: 'R0022', jd_ut: 2474968.284995602, lat: 39.950042810769546, lon: -89.1033168659466, alt: 0, tz_offset_hours: -6 }
    const dt = 0.0009218955301240456 // days
    const at = (ms: number) => withUserDeltaT(dt, () => computeChartForInstant(c, sTime, () => dt * 86400, { sensitivity: false, trialOffsetMs: ms }))
    const chart = at(-20_525_361)
    const jd = chart.time.jdUt
    expect(jd).toBe(2474968.0474335533)
    expect(chart.dashas.vimshottari.seedNakshatra).toBe(22)
    endsAtBirth(chart.dashas.vimshottari, jd, 'Ma', 'Ra')
    // 1 ms later the Moon is in Śatabhiṣā, and Rāhu's MD runs at the birth in both charts
    const later = at(-20_525_360).dashas.vimshottari
    expect(later.seedNakshatra).toBe(23)
    expect(later.periods[0]?.key).toBe('Ra')
    expect(later.elapsedAtBirth).toBeGreaterThan(0)
    expect(later.elapsedAtBirth).toBeLessThan(2e-8)
  })
})
