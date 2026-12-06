/** Yogini dasha tests: every vector of docs/spec/dashas.md §6.2 (Y-01 … Y-10) plus edge cases. */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, DashaPeriod, DashaTree, YoginiName } from '@shared/types'
import { expandDasha, firstYoginiIndex, runningPath, YOGINI, yogini } from '@engine/dasha'
import { expectInstant, keys, S, yearsOf } from './helpers'

const JD0 = 2451545.0
const yog = (lon: number, s: CalcSettings = S(), jd = JD0): DashaTree => yogini({ jdBirthUt: jd, moonLon: lon }, s)
const AMI_JD = 2430643.8958333335
const AMI_MO = 190.31712702634854
const EX50_JD = 2451662.909722222
const EX50_MO = 302.38761203488144

describe('§3 table (BPHS 46.195-199)', () => {
  it('8 yoginis, planets and years 1..8, Σ = 36', () => {
    expect(YOGINI.map((y) => [y.name, y.planet, y.years])).toEqual([
      ['Mangala', 'Mo', 1],
      ['Pingala', 'Su', 2],
      ['Dhanya', 'Ju', 3],
      ['Bhramari', 'Ma', 4],
      ['Bhadrika', 'Me', 5],
      ['Ulka', 'Sa', 6],
      ['Siddha', 'Ve', 7],
      ['Sankata', 'Ra', 8],
    ])
    expect(YOGINI.reduce((a, y) => a + y.years, 0)).toBe(36)
  })
  it('Y-01 Mrigashira (#5): (5+3) mod 8 = 0 → Sankata (RA, 8 y) [BPHS-S example]', () => {
    expect(YOGINI[firstYoginiIndex(4)]?.name).toBe('Sankata')
    const t = yog(60)
    expect(t.periods[0]?.key).toBe('Sankata')
    expect(t.periods[0]?.planet).toBe('Ra')
  })
  it('Y-02 complete 27-row nakshatra → first yogini table', () => {
    const table: [YoginiName, string, number][] = [
      ['Bhramari', 'Ma', 4], ['Bhadrika', 'Me', 5], ['Ulka', 'Sa', 6], ['Siddha', 'Ve', 7], ['Sankata', 'Ra', 8],
      ['Mangala', 'Mo', 1], ['Pingala', 'Su', 2], ['Dhanya', 'Ju', 3], ['Bhramari', 'Ma', 4], ['Bhadrika', 'Me', 5],
      ['Ulka', 'Sa', 6], ['Siddha', 'Ve', 7], ['Sankata', 'Ra', 8], ['Mangala', 'Mo', 1], ['Pingala', 'Su', 2],
      ['Dhanya', 'Ju', 3], ['Bhramari', 'Ma', 4], ['Bhadrika', 'Me', 5], ['Ulka', 'Sa', 6], ['Siddha', 'Ve', 7],
      ['Sankata', 'Ra', 8], ['Mangala', 'Mo', 1], ['Pingala', 'Su', 2], ['Dhanya', 'Ju', 3], ['Bhramari', 'Ma', 4],
      ['Bhadrika', 'Me', 5], ['Ulka', 'Sa', 6],
    ]
    table.forEach(([name, planet, years], nak) => {
      const y = YOGINI[firstYoginiIndex(nak)]
      expect([y?.name, y?.planet, y?.years]).toEqual([name, planet, years])
      const t = yog((nak * 40) / 3 + 1)
      expect(t.seedNakshatra).toBe(nak)
      expect(t.periods[0]?.key).toBe(name)
    })
  })
})

describe('§6.2 Y-03 … Y-07 balances', () => {
  it('Y-03 λ = 0.0 → Ashwini → Bhramari (MA) 4 y, frac 0, balance 4.0', () => {
    const t = yog(0)
    expect([t.periods[0]?.key, t.elapsedAtBirth, t.balanceYears]).toEqual(['Bhramari', 0, 4])
  })
  it('Y-04 λ = 60.0 → Mrigashira, frac 0.5 → Sankata, balance 4.0', () => {
    const t = yog(60)
    expect([t.periods[0]?.key, t.elapsedAtBirth, t.balanceYears]).toEqual(['Sankata', 0.5, 4])
  })
  it('Y-05 λ = 66.66666666666667 → q = 5.000000000000001 → Ardra, Mangala, balance 0.9999999999999991', () => {
    const t = yog(66.66666666666667)
    expect(t.seedNakshatra).toBe(5)
    expect(t.periods[0]?.key).toBe('Mangala')
    expect(t.elapsedAtBirth).toBe(8.881784197001252e-16)
    expect(t.balanceYears).toBe(0.9999999999999991)
  })
  it('Y-06 λ = 359.99 → Revati → Ulka (SA 6), frac 0.99925, balance 0.0045', () => {
    const t = yog(359.99)
    expect(t.periods[0]?.key).toBe('Ulka')
    expect(t.elapsedAtBirth).toBeCloseTo(0.99925, 12)
    expect(t.balanceYears).toBeCloseTo(0.0045, 12)
  })
  it('Y-07 λ = 13.333333333333334 → Bharani → Bhadrika (ME 5), balance 5.0', () => {
    const t = yog(13.333333333333334)
    expect([t.periods[0]?.key, t.balanceYears]).toEqual(['Bhadrika', 5])
  })
  it('edge: 0/360 wrap', () => {
    expect(yog(360).periods[0]?.key).toBe('Bhramari')
    expect(yog(-1e-9).periods[0]?.key).toBe('Ulka')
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

describe('§6.2 Y-08 … Y-10 full timelines (sidereal year)', () => {
  it('Y-08 Amitabh: Swati → Pingala; balance 1.4524309460477163; 12 MDs', () => {
    const t = yog(AMI_MO, S(), AMI_JD)
    expect(t.periods[0]?.key).toBe('Pingala')
    expect(t.balanceYears).toBeCloseTo(1.4524309460477163, 13)
    checkTimeline(t.periods.slice(0, 12), '1942-03-25 09:25:33.79', [
      ['Pingala', '1944-03-24 21:43:53.32'],
      ['Dhanya', '1947-03-25 16:11:22.61'],
      ['Bhramari', '1951-03-25 16:48:01.66'],
      ['Bhadrika', '1956-03-24 23:33:50.48'],
      ['Ulka', '1962-03-25 12:28:49.06'],
      ['Siddha', '1969-03-25 07:32:57.41'],
      ['Sankata', '1977-03-25 08:46:15.51'],
      ['Mangala', '1978-03-25 14:55:25.28'],
      ['Pingala', '1980-03-25 03:13:44.80'],
      ['Dhanya', '1983-03-25 21:41:14.09'],
      ['Bhramari', '1987-03-25 22:17:53.15'],
      ['Bhadrika', '1992-03-25 05:03:41.97'],
    ])
    expect(t.periods.slice(0, 12).map((p) => p.cycle)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2])
    // §1.5: repeated 36-year cycles until age 120
    const last = t.periods.at(-1) as DashaPeriod
    expect(last.endYearsFromBirth).toBeGreaterThanOrEqual(120)
    expect((t.periods.at(-2) as DashaPeriod).endYearsFromBirth).toBeLessThan(120)
  })
  it('Y-09 Amitabh: ADs of the first Pingala MD (proportional, total 36); Bhadrika running at birth', () => {
    const md = yog(AMI_MO, S(), AMI_JD).periods[0] as DashaPeriod
    const ads = md.children ?? []
    checkTimeline(ads, '1942-03-25 09:25:33.79', [
      ['Pingala', '1942-05-04 23:26:34.87'],
      ['Dhanya', '1942-07-04 20:28:06.50'],
      ['Bhramari', '1942-09-24 00:30:08.67'],
      ['Bhadrika', '1943-01-03 11:32:41.38'],
      ['Ulka', '1943-05-05 05:35:44.64'],
      ['Siddha', '1943-09-24 06:39:18.43'],
      ['Sankata', '1944-03-04 14:43:22.77'],
      ['Mangala', '1944-03-24 21:43:53.32'],
    ])
    const b = ads[3] as DashaPeriod
    expect(b.startJdUt <= AMI_JD && AMI_JD < b.endJdUt).toBe(true)
    expect(ads.map((a) => a.planet)).toEqual(['Su', 'Ju', 'Ma', 'Me', 'Sa', 'Ve', 'Ra', 'Mo'])
  })
  it('Y-10 Ex50: Dhanishtha → Pingala; frac, balance 0.641858194767785; first three MDs', () => {
    const t = yog(EX50_MO, S(), EX50_JD)
    expect(t.elapsedAtBirth).toBeCloseTo(0.6790709026161075, 15)
    expect(t.balanceYears).toBeCloseTo(0.641858194767785, 13)
    checkTimeline(t.periods.slice(0, 3), '1998-12-19 08:09:17.51', [
      ['Pingala', '2000-12-18 20:27:37.04'],
      ['Dhanya', '2003-12-19 14:55:06.33'],
      ['Bhramari', '2007-12-19 15:31:45.38'],
    ])
  })
})

describe('§3 subdivision setting and levels', () => {
  it('yogini.subdivision = equal: 8 equal ADs starting with the MD yogini (PYJH behaviour)', () => {
    const s = S({ dasha: { yogini: { subdivision: 'equal' } } })
    const md = yog(AMI_MO, s, AMI_JD).periods[1] as DashaPeriod
    const ads = md.children ?? []
    expect(keys(ads)).toEqual(['Dhanya', 'Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata', 'Mangala', 'Pingala'])
    const D = md.endJdUt - md.startJdUt
    ads.forEach((a, i) => {
      expect(a.startJdUt).toBe(i === 0 ? md.startJdUt : md.startJdUt + (D * i) / 8)
      expect(yearsOf(a)).toBeCloseTo(3 / 8, 12)
    })
    expect(ads.at(-1)?.endJdUt).toBe(md.endJdUt)
  })
  it('proportional AD durations = MD years × yogini years / 36; PD level 3 lazily; default levels 3', () => {
    const s = S()
    const t = yog(AMI_MO, s, AMI_JD)
    expect(t.maxLevels).toBe(3)
    const md = t.periods[1] as DashaPeriod // Dhanya 3 y
    for (const a of md.children ?? []) {
      const y = YOGINI.find((x) => x.name === a.key)?.years ?? NaN
      expect(yearsOf(a)).toBeCloseTo((3 * y) / 36, 12)
    }
    const pds = expandDasha({ parent: md.children?.[0] as DashaPeriod, depth: 1, jdBirthUt: AMI_JD, settings: s })
    expect(pds.length).toBe(8)
    expect(pds[0]?.key).toBe('Dhanya')
    expect(pds[0]?.level).toBe(3)
    expect(runningPath(t, AMI_JD, s).map((p) => p.key)).toEqual(['Pingala', 'Bhadrika', expect.any(String)])
    expect(expandDasha({ parent: pds[0] as DashaPeriod, depth: 2, jdBirthUt: AMI_JD, settings: s })).toEqual([])
  })
})
