/** Ashtottari dasha tests: every vector of docs/spec/dashas.md §6.3 (A-01 … A-13, AP-01 … AP-12) plus edges. */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, DashaPeriod, DashaTree, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import {
  ASH_GROUP,
  ASH_ORDER,
  ashtottari,
  ashtottariApplicability,
  ashtottariStart,
  ashYears,
  expandDasha,
  timeFractionInArc,
} from '@engine/dasha'
import { expectInstant, keys, S, yearsOf } from './helpers'

const JD0 = 2451545.0
const ALL_IN_ARIES = Object.fromEntries(PLANET_IDS.map((p) => [p, 0])) as Record<PlanetId, number>
const ash = (lon: number, s: CalcSettings = S(), jd = JD0): DashaTree =>
  ashtottari({ jdBirthUt: jd, moonLon: lon, lagnaSign: 0, signs: ALL_IN_ARIES }, s)
const AMI_JD = 2430643.8958333335
const AMI_MO = 190.31712702634854
const EX50_JD = 2451662.909722222
const EX50_MO = 302.38761203488144
const BPHS28 = S({ dasha: { ashtottari: { nakshatraScheme: 'bphs28Abhijit' } } })

describe('§4.1-4.2 tables (BPHS 46.17-22, PVR Table 39)', () => {
  it('order and years, Σ = 108; Ketu has no dasha', () => {
    expect(ASH_ORDER).toEqual(['Su', 'Mo', 'Ma', 'Me', 'Sa', 'Ju', 'Ra', 'Ve'])
    expect(ASH_ORDER.map(ashYears)).toEqual([6, 15, 8, 17, 10, 19, 12, 21])
    expect(ASH_ORDER.map(ashYears).reduce((a, b) => a + b, 0)).toBe(108)
    expect(() => ashYears('Ke')).toThrow()
  })
  it('complete 27-row group table, consistent with BPHS counting 4,3,4,3,(3),3,4,3 from Ardra', () => {
    const exp: [PlanetId, number, number][] = [
      ['Ra', 2, 4], ['Ra', 3, 4], ['Ve', 0, 3], ['Ve', 1, 3], ['Ve', 2, 3], ['Su', 0, 4], ['Su', 1, 4], ['Su', 2, 4],
      ['Su', 3, 4], ['Mo', 0, 3], ['Mo', 1, 3], ['Mo', 2, 3], ['Ma', 0, 4], ['Ma', 1, 4], ['Ma', 2, 4], ['Ma', 3, 4],
      ['Me', 0, 3], ['Me', 1, 3], ['Me', 2, 3], ['Sa', 0, 3], ['Sa', 1, 3], ['Sa', 2, 3], ['Ju', 0, 3], ['Ju', 1, 3],
      ['Ju', 2, 3], ['Ra', 0, 4], ['Ra', 1, 4],
    ]
    expect(ASH_GROUP.map((g) => [g.L, g.k, g.c])).toEqual(exp)
    // group arcs contiguous: each group's nakshatras are consecutive (mod 27) with k = 0..c−1
    for (let n = 0; n < 27; n++) {
      const g = ASH_GROUP[n]
      const prev = ASH_GROUP[(n + 26) % 27]
      if (g === undefined || prev === undefined) throw new Error('table')
      if (g.k > 0) expect([prev.L, prev.k]).toEqual([g.L, g.k - 1])
      else expect(prev.k).toBe(prev.c - 1)
    }
  })
})

describe('§6.3 A-01 … A-10 balances', () => {
  it('A-01 PVR Ex. 59: λ = 144 (24° Le) → MO, remaining 0.4 → 6 y; then MA 8, ME 17, SA 10', () => {
    const t = ash(144)
    expect(t.periods[0]?.key).toBe('Mo')
    expect(t.balanceYears).toBeCloseTo(6, 12)
    expect(keys(t.periods.slice(1, 4))).toEqual(['Ma', 'Me', 'Sa'])
    t.periods.slice(1, 4).forEach((p, i) => expect(yearsOf(p)).toBeCloseTo([8, 17, 10][i] as number, 12))
  })
  it('A-02 λ = 10 → Rahu group, elapsed 0.6875, balance 3.75', () => {
    const t = ash(10)
    expect(t.periods[0]?.key).toBe('Ra')
    expect(t.elapsedAtBirth).toBeCloseTo(0.6875, 12)
    expect(t.balanceYears).toBeCloseTo(3.75, 12)
  })
  it('A-03 λ = 350 → elapsed 0.3125, balance 8.25', () => {
    const t = ash(350)
    expect(t.periods[0]?.key).toBe('Ra')
    expect(t.elapsedAtBirth).toBeCloseTo(0.3125, 12)
    expect(t.balanceYears).toBeCloseTo(8.25, 12)
  })
  it('A-04 PVR §17.2.2: Sun MD ADs MO 10 m, MA 5 m 10 d, ME 11 m 10 d', () => {
    const t = ash(66.66666666666667 + 1e-9) // Ardra start: full Sun MD
    const su = t.periods[0] as DashaPeriod
    expect(su.key).toBe('Su')
    const ads = su.children ?? []
    const y = (k: PlanetId): number => yearsOf(ads.find((a) => a.key === k) as DashaPeriod)
    expect(y('Mo')).toBeCloseTo((6 * 15) / 108, 12)
    expect(y('Mo') * 12).toBeCloseTo(10, 9)
    expect(y('Ma')).toBeCloseTo(0.4444444444444444, 12)
    expect(y('Ma') * 360).toBeCloseTo(160, 9) // 5 m 10 d in 30-day months
    expect(y('Me')).toBeCloseTo(0.9444444444444444, 12)
    expect(y('Me') * 360).toBeCloseTo(340, 9) // 11 m 10 d
  })
  it('A-05 AD order in JU MD: dashaLord JU RA VE SU MO MA ME SA; nextLord RA VE SU MO MA ME SA JU', () => {
    const lon = 293.3333333333333 + 1 // Dhanishtha → Jupiter MD
    const ju = ash(lon).periods[0] as DashaPeriod
    expect(ju.key).toBe('Ju')
    expect(keys(ju.children ?? [])).toEqual(['Ju', 'Ra', 'Ve', 'Su', 'Mo', 'Ma', 'Me', 'Sa'])
    const s = S({ dasha: { ashtottari: { antardashaStart: 'nextLord' } } })
    const ju2 = ash(lon, s).periods[0] as DashaPeriod
    expect(keys(ju2.children ?? [])).toEqual(['Ra', 'Ve', 'Su', 'Mo', 'Ma', 'Me', 'Sa', 'Ju'])
    // deeper levels follow the same start rule [IMPL]
    const pd = expandDasha({ parent: ju2.children?.[0] as DashaPeriod, depth: 1, jdBirthUt: JD0, settings: s })
    expect(keys(pd)).toEqual(['Ve', 'Su', 'Mo', 'Ma', 'Me', 'Sa', 'Ju', 'Ra'])
  })
  it('A-06 BPHS-S Note 2: λ = 60 (Mrigashira half) → VE, 17.5 expired (14 for Krittika+Rohini), balance 3.5', () => {
    const t = ash(60)
    expect(t.periods[0]?.key).toBe('Ve')
    expect(t.elapsedAtBirth).toBeCloseTo(0.8333333333333334, 12)
    expect(21 * t.elapsedAtBirth).toBeCloseTo(17.5, 12)
    expect(t.balanceYears).toBeCloseTo(3.5, 12)
    expect(ash(60, BPHS28).balanceYears).toBeCloseTo(3.5, 12)
  })
  it('A-07 λ = 66.66666666666667 → Ardra, SU, k = 0, balance 6.0 (to 1e-14)', () => {
    const t = ash(66.66666666666667)
    expect(t.periods[0]?.key).toBe('Su')
    expect(Math.abs(t.balanceYears - 6)).toBeLessThan(1e-14)
  })
  it('A-08 λ = 120 → Magha, MO, elapsed 0, balance 15 (index-based, not a naive arc comparison)', () => {
    const t = ash(120)
    expect([t.periods[0]?.key, t.elapsedAtBirth, t.balanceYears]).toEqual(['Mo', 0, 15])
  })
  it('A-09 Saturn group arc27 vs bphs28Abhijit', () => {
    const rows: [number, number, number, number, number][] = [
      [260, 0.1666667, 0.125, 8.333333333, 8.75],
      [270, 0.4166667, 0.3333333, 5.833333333, 6.666666667],
      [278, 0.6166667, 0.5789474, 3.833333333, 4.210526316],
      [285, 0.7916667, 0.8325893, 2.083333333, 1.674107143],
      [293.3, 0.9991667, 0.9993304, 0.008333333, 0.006696429],
    ]
    for (const [lon, e27, e28, b27, b28] of rows) {
      const a = ash(lon)
      const b = ash(lon, BPHS28)
      expect(a.periods[0]?.key).toBe('Sa')
      expect(b.periods[0]?.key).toBe('Sa')
      expect(a.elapsedAtBirth).toBeCloseTo(e27, 7)
      expect(b.elapsedAtBirth).toBeCloseTo(e28, 7)
      expect(a.balanceYears).toBeCloseTo(b27, 9)
      expect(b.balanceYears).toBeCloseTo(b28, 9)
    }
  })
  it('A-10 λ = 59 either scheme → VE, elapsed 0.808333333, balance 4.025', () => {
    for (const s of [S(), BPHS28]) {
      const t = ash(59, s)
      expect(t.periods[0]?.key).toBe('Ve')
      expect(t.elapsedAtBirth).toBeCloseTo(0.808333333, 9)
      expect(t.balanceYears).toBeCloseTo(4.025, 12)
    }
  })
  it('edges: Saturn-group boundaries 253°20′ and 293°20′ in both schemes; Abhijit part edges', () => {
    for (const s of [S(), BPHS28]) {
      expect(ash(253.33333333333334, s).periods[0]?.key).toBe('Sa')
      expect(ash(253.33333333333334, s).elapsedAtBirth).toBeCloseTo(0, 12)
      expect(ash(293.3333333333334, s).periods[0]?.key).toBe('Ju')
      expect(ash(253.3333333333333, s).periods[0]?.key).toBe('Me')
    }
    expect(ash(276 + 2 / 3, BPHS28).elapsedAtBirth).toBeCloseTo(0.5, 12)
    expect(ash(280 + 8 / 9, BPHS28).elapsedAtBirth).toBeCloseTo(0.75, 12)
    expect(ash(266 + 2 / 3, BPHS28).elapsedAtBirth).toBeCloseTo(0.25, 12)
    // outside the Saturn group the BPHS scheme equals arc27
    for (const lon of [0, 10, 100, 200, 300, 359.9]) expect(ash(lon, BPHS28).elapsedAtBirth).toBe(ash(lon).elapsedAtBirth)
    // 0/360 wrap in the Rahu group
    expect(ash(359.999999).periods[0]?.key).toBe('Ra')
    expect(ash(359.999999).elapsedAtBirth).toBeCloseTo(0.5, 7)
  })
})

function checkTimeline(periods: readonly DashaPeriod[], firstStart: string, ends: [unknown, string][]): void {
  expect(periods.length).toBe(ends.length)
  expectInstant((periods[0] as DashaPeriod).startJdUt, firstStart)
  ends.forEach(([key, end], i) => {
    const p = periods[i] as DashaPeriod
    expect(p.key).toBe(key)
    expectInstant(p.endJdUt, end)
    if (i > 0) expect(p.startJdUt).toBe((periods[i - 1] as DashaPeriod).endJdUt)
  })
}

describe('§6.3 A-11 … A-13 full timelines (sidereal year)', () => {
  it('A-11 Amitabh: Swati, Mars group k = 2, c = 4; all MDs', () => {
    const t = ash(AMI_MO, S(), AMI_JD)
    expect(t.elapsedAtBirth).toBeCloseTo(0.5684461317440355, 15)
    expect(t.balanceYears).toBeCloseTo(3.4524309460477163, 13)
    // the spec lists the first 9 MDs; §1.5 then continues (ME to age > 120)
    expect(keys(t.periods)).toEqual(['Ma', 'Me', 'Sa', 'Ju', 'Ra', 'Ve', 'Su', 'Mo', 'Ma', 'Me'])
    checkTimeline(t.periods.slice(0, 9), '1938-03-25 08:48:54.74', [
      ['Ma', '1946-03-25 10:02:12.84'],
      ['Me', '1963-03-25 18:37:58.82'],
      ['Sa', '1973-03-25 08:09:36.46'],
      ['Ju', '1992-03-25 05:03:41.97'],
      ['Ra', '2004-03-25 06:53:39.13'],
      ['Ve', '2025-03-25 16:06:04.16'],
      ['Su', '2031-03-26 05:01:02.75'],
      ['Mo', '2046-03-26 01:18:29.20'],
      ['Ma', '2054-03-26 02:31:47.31'],
    ])
  })
  it('A-12 Amitabh: ADs of the MA MD (dashaLord); RA running at birth', () => {
    const ma = ash(AMI_MO, S(), AMI_JD).periods[0] as DashaPeriod
    const ads = ma.children ?? []
    checkTimeline(ads, '1938-03-25 08:48:54.74', [
      ['Ma', '1938-10-27 19:34:20.52'],
      ['Me', '1940-01-30 18:25:52.82'],
      ['Sa', '1940-10-27 07:52:40.05'],
      ['Ju', '1942-03-25 09:25:33.79'],
      ['Ra', '1943-02-13 01:33:42.47'],
      ['Ve', '1944-09-03 05:47:57.66'],
      ['Su', '1945-02-12 13:52:02.00'],
      ['Mo', '1946-03-25 10:02:12.84'],
    ])
    const ra = ads[4] as DashaPeriod
    expect(ra.startJdUt <= AMI_JD && AMI_JD < ra.endJdUt).toBe(true)
  })
  it('A-13 Ex50: Dhanishtha, JU group k = 0; balance 14.699217616764653; first three MDs', () => {
    const t = ash(EX50_MO, S(), EX50_JD)
    expect(t.elapsedAtBirth).toBeCloseTo(0.2263569675387025, 15)
    expect(t.balanceYears).toBeCloseTo(14.699217616764653, 12)
    checkTimeline(t.periods.slice(0, 3), '1996-01-09 12:31:05.45', [
      ['Ju', '2015-01-09 09:25:10.96'],
      ['Ra', '2027-01-09 11:15:08.12'],
      ['Ve', '2048-01-09 20:27:33.15'],
    ])
  })
  it('§1.5 108-year cycle plus repeats until age 120', () => {
    const t = ash(AMI_MO, S(), AMI_JD)
    expect((t.periods.at(-1) as DashaPeriod).endYearsFromBirth).toBeGreaterThanOrEqual(120)
    expect((t.periods.at(-2) as DashaPeriod).endYearsFromBirth).toBeLessThan(120)
    expect(t.periods.at(-1)?.cycle).toBe(2)
  })
})

describe('§4.2 time method for arc27 and bphs28Abhijit (synthetic uniform Moon)', () => {
  // A Moon whose speed varies with time makes time ≠ longitude fractions; a uniform Moon makes them equal.
  const uniform = (lonAtBirth: number, jd: number, v = 13.2) => ({
    moon: (t: number) => ({ lon: ((lonAtBirth + v * (t - jd)) % 360 + 360) % 360, speed: v }),
    sun: () => ({ lon: 0, speed: 1 }),
  })
  it('uniform Moon: time-based elapsed equals the longitude-based elapsed in both schemes', () => {
    const sTime = S({ dasha: { dasha: { balanceMethod: 'time' } } })
    const sTime28 = S({ dasha: { dasha: { balanceMethod: 'time' }, ashtottari: { nakshatraScheme: 'bphs28Abhijit' } } })
    for (const lon of [10, 144, 260, 278, 285, 350]) {
      const eph = uniform(lon, JD0)
      const a = ashtottari({ jdBirthUt: JD0, moonLon: lon, lagnaSign: 0, signs: ALL_IN_ARIES }, sTime, eph)
      expect(a.elapsedAtBirth).toBeCloseTo(ash(lon).elapsedAtBirth, 9)
      const b = ashtottari({ jdBirthUt: JD0, moonLon: lon, lagnaSign: 0, signs: ALL_IN_ARIES }, sTime28, eph)
      expect(b.elapsedAtBirth).toBeCloseTo(ash(lon, BPHS28).elapsedAtBirth, 9)
    }
  })
  it('Abhijit part via time: arc [276°40′, 280°53′20″) ingress/egress bracket birth', () => {
    const f = timeFractionInArc(uniform(278, JD0), JD0, 276 + 2 / 3, 280 + 8 / 9)
    expect(f.ingress).toBeLessThan(JD0)
    expect(f.egress).toBeGreaterThan(JD0)
    expect(f.elapsed).toBeCloseTo((278 - (276 + 2 / 3)) / (280 + 8 / 9 - (276 + 2 / 3)), 9)
  })
  it('ashtottariStart reports the janma nakshatra', () => {
    expect(ashtottariStart(190.3, S(), JD0, undefined)).toMatchObject({ lord: 'Ma', nak: 14 })
  })
})

describe('§4.4 applicability (flag only, never hides data)', () => {
  const SIGN = { Ar: 0, Ta: 1, Ge: 2, Cn: 3, Le: 4, Vi: 5, Li: 6, Sc: 7, Sg: 8, Cp: 9, Aq: 10, Pi: 11 } as const
  type Sg = keyof typeof SIGN
  const rows: [string, Sg, PlanetId, Sg, Sg, number, boolean][] = [
    ['AP-01', 'Aq', 'Sa', 'Ta', 'Le', 4, true],
    ['AP-02', 'Ar', 'Ma', 'Cn', 'Ar', 10, false],
    ['AP-03', 'Ar', 'Ma', 'Cn', 'Cn', 1, true],
    ['AP-04', 'Ar', 'Ma', 'Cn', 'Sc', 5, true],
    ['AP-05', 'Ar', 'Ma', 'Cn', 'Le', 2, false],
    ['AP-06', 'Ar', 'Ma', 'Cn', 'Pi', 9, true],
    ['AP-07', 'Ar', 'Ma', 'Cn', 'Vi', 3, false],
    ['AP-08', 'Ta', 'Ve', 'Ta', 'Le', 4, true],
    ['AP-09', 'Ta', 'Ve', 'Ta', 'Ta', 1, false],
    ['AP-10', 'Aq', 'Sa', 'Sc', 'Ta', 7, true],
    ['AP-11', 'Cn', 'Mo', 'Cp', 'Li', 10, true],
    ['AP-12', 'Cn', 'Mo', 'Cp', 'Sg', 12, false],
  ]
  for (const [id, lagna, ll, llSign, ra, count, applicable] of rows) {
    it(`${id}: Lagna ${lagna}, LL ${ll} in ${llSign}, RA in ${ra} (count ${count}) → ${applicable}`, () => {
      const signs = Object.fromEntries(PLANET_IDS.map((p) => [p, 5])) as Record<PlanetId, number>
      signs[ll] = SIGN[llSign]
      signs.Ra = SIGN[ra]
      signs.Ke = (SIGN[ra] + 6) % 12
      if (ll === 'Sa') signs.Ra = SIGN[ra] // AP-10: LL = SA, never RA
      expect(((SIGN[ra] - SIGN[llSign] + 12) % 12) + 1).toBe(count)
      const w: never[] = []
      expect(ashtottariApplicability({ lagnaSign: SIGN[lagna], signs }, S(), w).applicable).toBe(applicable)
      const t = ashtottari({ jdBirthUt: JD0, moonLon: 100, lagnaSign: SIGN[lagna], signs }, S())
      expect(t.applicable).toBe(applicable)
      expect(t.applicabilityRule).toBe('rahuFromLagnaLord')
      expect(t.periods.length).toBeGreaterThan(0) // never hidden
    })
  }
  it('pakshaDayNight: (day ∧ Krishna) ∨ (night ∧ Shukla); null with a warning when undefined', () => {
    const s = S({ dasha: { ashtottari: { applicability: 'pakshaDayNight' } } })
    const base = { lagnaSign: 0, signs: ALL_IN_ARIES }
    const app = (dayNight: 'day' | 'night' | null, paksha: 'shukla' | 'krishna' | null): boolean | null =>
      ashtottariApplicability({ ...base, dayNight, paksha }, s, []).applicable
    expect(app('day', 'krishna')).toBe(true)
    expect(app('night', 'shukla')).toBe(true)
    expect(app('day', 'shukla')).toBe(false)
    expect(app('night', 'krishna')).toBe(false)
    const w: { code: string }[] = []
    expect(ashtottariApplicability({ ...base, dayNight: null, paksha: 'shukla' }, s, w as never).applicable).toBeNull()
    expect(w.length).toBe(1)
  })
  it('always → true', () => {
    expect(ash(100, S({ dasha: { ashtottari: { applicability: 'always' } } })).applicable).toBe(true)
  })
})
