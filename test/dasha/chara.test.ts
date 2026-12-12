/** Chara dasha tests: every vector of docs/spec/dashas.md §6.4 (C-01 … C-12, CE-01 … CE-14) plus edges. */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, DashaPeriod, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { bodyPositions, initEphemeris, lagnaPosition } from '@engine/ephemeris'
import { gregorianToJd } from '@engine/math'
import {
  chara,
  charaAdOrder,
  charaChartFromLongitudes,
  charaForward,
  charaSequence,
  charaYears,
  expandDasha,
  runningPath,
  type CharaChart,
} from '@engine/dasha'
import { chartOf, dateOf, dateTimeOf, keys, S, yearsOf } from './helpers'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const [Ar, Ta, Ge, Cn, Le, Vi, Li, Sc, Sg, Cp, Aq, Pi] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const
const NAMES = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
const IST = 5.5

/** C-01 Amitabh D1 (spec §6.4). */
const AMI_JD = 2430643.8958333335
const AMI_CHART: CharaChart = chartOf(Aq, {
  Su: [Vi, 24.4],
  Mo: [Li, 10.3],
  Ma: [Vi, 22.6],
  Me: [Vi, 23.7],
  Ju: [Cn, 0.5],
  Ve: [Vi, 15.2],
  Sa: [Ta, 19.2],
  Ra: [Le, 8.8],
  Ke: [Aq, 8.8],
})
const run = (c: CharaChart, s: CalcSettings = S(), jd = AMI_JD) => chara({ jdBirthUt: jd, lagnaLon: c.lagnaSign * 30 + 1, chart: c }, s)
const years = (c: CharaChart, variant: 'knrao' | 'bphs' = 'knrao'): Record<string, number> =>
  Object.fromEntries(NAMES.map((n, i) => [n, charaYears(i, c, variant).years]))

describe('§6.4 C-01 … C-04 Amitabh chart (AIFAS Example 3)', () => {
  it('C-01 knrao years (PUBLISHED, 12/12): Aq 9 Pi 8 Ar 5 Ta 4 Ge 3 Cn 9 Le 11 Vi 12 Li 11 Sc 10 Sg 7 Cp 8; Σ 97', () => {
    const y = years(AMI_CHART)
    expect(y).toEqual({ Aq: 9, Pi: 8, Ar: 5, Ta: 4, Ge: 3, Cn: 9, Le: 11, Vi: 12, Li: 11, Sc: 10, Sg: 7, Cp: 8 })
    expect(Object.values(y).reduce((a, b) => a + b, 0)).toBe(97)
    expect(charaYears(Aq, AMI_CHART, 'knrao').lord).toBe('Sa') // tie 0/0 companions → higher degree SA 19.2 > RA 8.8
    expect(charaYears(Sc, AMI_CHART, 'knrao').lord).toBe('Ma') // MA 3 companions vs KE 0
    expect(charaYears(Vi, AMI_CHART, 'knrao').lord).toBe('Me') // own sign → 12
  })
  it('C-01 from the ephemeris: SE/Lahiri/mean node reproduces the D1 and the same 12 years', () => {
    const s = S()
    const geo = { lat: 25.45, lon: 81.85, elevation: 0 }
    const b = bodyPositions(AMI_JD, geo, s)
    const lagna = lagnaPosition(AMI_JD, geo, s)
    expect(lagna.sign).toBe(Aq)
    expect(lagna.degInSign).toBeCloseTo(1.95, 1)
    const lons = Object.fromEntries(PLANET_IDS.map((p) => [p, b[p].lon])) as Record<PlanetId, number>
    const c = charaChartFromLongitudes(lagna.lon, lons)
    for (const p of PLANET_IDS) {
      expect(c.planets[p].sign, p).toBe(AMI_CHART.planets[p].sign)
      expect(Math.abs(c.planets[p].deg - AMI_CHART.planets[p].deg), p).toBeLessThan(0.06)
    }
    expect(years(c)).toEqual(years(AMI_CHART))
  })
  it('C-02 MD order (knrao rule): forward Aq Pi Ar Ta Ge Cn Le Vi Li Sc Sg Cp; gregorian dates (IST)', () => {
    const s = S({ dasha: { dasha: { yearLength: 'gregorian' } } })
    const t = run(AMI_CHART, s)
    expect(t.chara?.forward).toBe(true)
    const c1 = t.periods.slice(0, 12)
    expect(c1.map((p) => NAMES[p.key as number])).toEqual(['Aq', 'Pi', 'Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp'])
    expect(c1.map((p) => dateOf(p.startJdUt, IST))).toEqual([
      '1942-10-11', '1951-10-11', '1959-10-11', '1964-10-10', '1968-10-10', '1971-10-11',
      '1980-10-10', '1991-10-11', '2003-10-11', '2014-10-11', '2024-10-10', '2031-10-11',
    ])
    expect(dateTimeOf((c1[11] as DashaPeriod).endJdUt, IST)).toBe('2039-10-11 03:32')
    expect((c1[0] as DashaPeriod).startJdUt).toBe(AMI_JD) // no balance at birth (§5.2)
    const sid = run(AMI_CHART, S()).periods.slice(0, 12)
    expect(dateOf((sid[11] as DashaPeriod).startJdUt, IST)).toBe('2031-10-12')
    expect(dateTimeOf((sid[11] as DashaPeriod).endJdUt, IST)).toBe('2039-10-12 11:48')
  })
  it('C-02 ketuInSeedReverses = true (KE in Aq) reproduces the printed AIFAS order and anniversaries ±1 d (gregorian)', () => {
    const s = S({ dasha: { dasha: { yearLength: 'gregorian' }, chara: { ketuInSeedReverses: true } } })
    const t = run(AMI_CHART, s)
    expect(t.chara?.forward).toBe(false)
    const printed: [string, number][] = [
      ['Aq', 1942], ['Cp', 1951], ['Sg', 1959], ['Sc', 1966], ['Li', 1976], ['Vi', 1987],
      ['Le', 1999], ['Cn', 2010], ['Ge', 2019], ['Ta', 2022], ['Ar', 2026], ['Pi', 2031],
    ]
    printed.forEach(([sign, year], i) => {
      const p = t.periods[i] as DashaPeriod
      expect(NAMES[p.key as number]).toBe(sign)
      const anniversary = gregorianToJd(year, 10, 11, 15 - IST)
      expect(Math.abs(p.startJdUt - anniversary)).toBeLessThanOrEqual(1)
    })
    expect(Math.abs((t.periods[11] as DashaPeriod).endJdUt - gregorianToJd(2039, 10, 11, 15 - IST))).toBeLessThanOrEqual(1)
    expect(t.warnings.some((w) => w.code === 'UNVERIFIED_RULE')).toBe(true)
  })
  it('C-03 second cycle (twelveMinusFirst): Aq 3 Pi 4 Ar 7 Ta 8 Ge 9 Cn 3 Le 1 Vi 0 (zeroLength) Li 1 Sc 2 Sg 5 Cp 4; Σ 47, total 144', () => {
    const t = run(AMI_CHART, S({ dasha: { dasha: { maxAgeYears: 144 } } }))
    const y2 = Object.fromEntries(NAMES.map((n, i) => [n, t.chara?.years2[i]]))
    expect(y2).toEqual({ Aq: 3, Pi: 4, Ar: 7, Ta: 8, Ge: 9, Cn: 3, Le: 1, Vi: 0, Li: 1, Sc: 2, Sg: 5, Cp: 4 })
    expect(t.periods.length).toBe(24)
    const c2 = t.periods.slice(12)
    expect(c2.map((p) => p.cycle)).toEqual(Array(12).fill(2))
    expect(c2.map(yearsOf)).toEqual([3, 4, 7, 8, 9, 3, 1, 0, 1, 2, 5, 4])
    const vi = c2[7] as DashaPeriod
    expect(vi.zeroLength).toBe(true)
    expect(vi.endJdUt).toBe(vi.startJdUt)
    // dashas §5.4/§5.6 (Review log "Zero-length Chara MD children"): still 12 ADs, all zero-length and flagged
    expect(vi.children?.map((c) => c.key)).toEqual(charaAdOrder(Vi))
    expect(vi.children?.every((c) => c.startJdUt === vi.startJdUt && c.endJdUt === vi.startJdUt && c.zeroLength === true)).toBe(true)
    expect((t.periods.at(-1) as DashaPeriod).endYearsFromBirth).toBe(144)
    expect(t.warnings.map((w) => w.code)).toContain('DASHA_ZERO_LENGTH')
    // default maxAge 120: cycle 2 stops once age 120 is reached (97 + 3+4+7+8 = 119, + Ge 9 = 128)
    const d = run(AMI_CHART)
    expect(d.periods.length).toBe(17)
    expect((d.periods.at(-1) as DashaPeriod).endYearsFromBirth).toBe(128)
  })
  it('C-04 bphs variant: Aq 9 Pi 9 Ar 5 Ta 3 Ge 4 Cn 9 Le 11 Vi 12 Li 10 Sc 10 Sg 8 Cp 8', () => {
    expect(years(AMI_CHART, 'bphs')).toEqual({ Aq: 9, Pi: 9, Ar: 5, Ta: 3, Ge: 4, Cn: 9, Le: 11, Vi: 12, Li: 10, Sc: 10, Sg: 8, Cp: 8 })
    const t = run(AMI_CHART, S({ dasha: { chara: { variant: 'bphs' } } }))
    expect(t.chara?.variant).toBe('bphs')
    expect(t.chara?.years1).toEqual([5, 3, 4, 9, 11, 12, 10, 10, 8, 8, 9, 9])
  })
})

describe('§6.4 C-05 … C-10 sequences and sub-periods', () => {
  it('C-05 MD direction for each Lagna (AIFAS ch. 6 Rules 1-2)', () => {
    const fwd = [true, false, false, false, true, true, true, false, false, false, true, true]
    for (let a = 0; a < 12; a++) expect(charaForward(a), NAMES[a]).toBe(fwd[a])
  })
  it('C-06 AIFAS Example 1: Gemini Lagna → Ge Ta Ar Pi Aq Cp Sg Sc Li Vi Le Cn', () => {
    expect(charaSequence(Ge, charaForward(Ge)).map((s) => NAMES[s])).toEqual(
      ['Ge', 'Ta', 'Ar', 'Pi', 'Aq', 'Cp', 'Sg', 'Sc', 'Li', 'Vi', 'Le', 'Cn'],
    )
  })
  it('C-07 AD order, Leo MD: Vi Li Sc Sg Cp Aq Pi Ar Ta Ge Cn Le', () => {
    expect(charaAdOrder(Le).map((s) => NAMES[s])).toEqual(['Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi', 'Ar', 'Ta', 'Ge', 'Cn', 'Le'])
  })
  it('C-08 AD order, Scorpio MD: Li Vi Le Cn Ge Ta Ar Pi Aq Cp Sg Sc', () => {
    expect(charaAdOrder(Sc).map((s) => NAMES[s])).toEqual(['Li', 'Vi', 'Le', 'Cn', 'Ge', 'Ta', 'Ar', 'Pi', 'Aq', 'Cp', 'Sg', 'Sc'])
  })
  it('C-09 AD order, Aries MD; Taurus MD', () => {
    expect(charaAdOrder(Ar).map((s) => NAMES[s])).toEqual(['Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi', 'Ar'])
    expect(charaAdOrder(Ta).map((s) => NAMES[s])).toEqual(['Ar', 'Pi', 'Aq', 'Cp', 'Sg', 'Sc', 'Li', 'Vi', 'Le', 'Cn', 'Ge', 'Ta'])
  })
  it('C-10 AD/PD durations: 11 y MD → 11-month ADs; 7 → 7 months; savana: 330-d AD → 27.5-d PDs', () => {
    const s = S({ dasha: { dasha: { yearLength: 'savana' }, chara: { levels: 3 } } })
    const t = run(AMI_CHART, s)
    const le = t.periods.find((p) => p.key === Le) as DashaPeriod // Le 11 y
    expect(yearsOf(le)).toBe(11)
    const ads = le.children ?? []
    expect(keys(ads)).toEqual(charaAdOrder(Le))
    for (const a of ads) {
      expect(yearsOf(a) * 12).toBeCloseTo(11, 12)
      expect(a.endJdUt - a.startJdUt).toBeCloseTo(330, 9)
    }
    const sg7 = t.periods.find((p) => p.key === Sg) as DashaPeriod // Sg 7 y
    for (const a of sg7.children ?? []) expect(yearsOf(a) * 12).toBeCloseTo(7, 12)
    const pds = expandDasha({ parent: ads[0] as DashaPeriod, depth: 1, jdBirthUt: AMI_JD, settings: s })
    expect(keys(pds)).toEqual(charaAdOrder(ads[0]?.key as number))
    for (const p of pds) expect(p.endJdUt - p.startJdUt).toBeCloseTo(27.5, 9)
    expect(pds.at(-1)?.endJdUt).toBe(ads[0]?.endJdUt)
    // levels capped at chara.levels (3)
    expect(expandDasha({ parent: pds[0] as DashaPeriod, depth: 1, jdBirthUt: AMI_JD, settings: s })).toEqual([])
  })
})

describe('§6.4 C-11 BPHS example and C-12 AIFAS Lata Mangeshkar example', () => {
  // C-11 reconstruction (inferred): MA Ta, MO+RA Ge, SU Cp, SA Le, ME VE JU Aq, KE Sg; Aq Lagna.
  const bphsChart = chartOf(Aq, {
    Ma: [Ta, 10], Mo: [Ge, 10], Ra: [Ge, 12], Su: [Cp, 10], Sa: [Le, 10], Me: [Aq, 5], Ve: [Aq, 6], Ju: [Aq, 7], Ke: [Sg, 12],
  })
  it('C-11 binding values: forward from Aq; Aq → RA (associated with a graha), counted backward → 8; Ar → 1', () => {
    expect(charaForward(Aq)).toBe(true)
    expect(charaYears(Aq, bphsChart, 'bphs')).toEqual({ years: 8, lord: 'Ra' })
    expect(charaYears(Ar, bphsChart, 'bphs').years).toBe(1)
  })
  it('C-11 inferred reconstruction: 11 of 12 printed values; Sc = 1 by the BPHS strength text (printed 6, see spec)', () => {
    const y = years(bphsChart, 'bphs')
    expect(y).toEqual({ Aq: 8, Pi: 1, Ar: 1, Ta: 9, Ge: 8, Cn: 1, Le: 7, Vi: 7, Li: 4, Sc: 1, Sg: 2, Cp: 5 })
  })
  it('C-12 Lata Mangeshkar (SE/Lahiri/mean node): indirect order and all 11 printed years', () => {
    const s = S()
    const jd = gregorianToJd(1929, 9, 28, 22 + 44 / 60 + 59 / 3600 - IST)
    const geo = { lat: 22.72, lon: 75.86, elevation: 0 }
    const b = bodyPositions(jd, geo, s)
    const lagna = lagnaPosition(jd, geo, s)
    expect(lagna.sign).toBe(Ta)
    expect(lagna.degInSign).toBeCloseTo(29.74, 2)
    const exp: [PlanetId, number, number][] = [
      ['Su', Vi, 12.2], ['Mo', Cn, 17.1], ['Ma', Li, 1.9], ['Me', Vi, 30.0], ['Ju', Ta, 23.5],
      ['Ve', Le, 10.8], ['Sa', Sg, 1.8], ['Ra', Ar, 21.1], ['Ke', Li, 21.1],
    ]
    for (const [p, sign, deg] of exp) {
      expect(b[p].sign, p).toBe(sign)
      expect(Math.abs(b[p].degInSign - deg), p).toBeLessThan(0.051)
    }
    const lons = Object.fromEntries(PLANET_IDS.map((p) => [p, b[p].lon])) as Record<PlanetId, number>
    const t = chara({ jdBirthUt: jd, lagnaLon: lagna.lon, chart: charaChartFromLongitudes(lagna.lon, lons) }, s)
    expect(t.chara?.forward).toBe(false)
    const order = t.periods.slice(0, 12).map((p) => NAMES[p.key as number])
    expect(order).toEqual(['Ta', 'Ar', 'Pi', 'Aq', 'Cp', 'Sg', 'Sc', 'Li', 'Vi', 'Le', 'Cn', 'Ge'])
    expect(t.periods.slice(0, 12).map(yearsOf)).toEqual([3, 6, 10, 10, 1, 5, 11, 10, 12, 11, 12, 3])
    expect(t.chara?.lordUsed[Aq]).toBe('Ra') // tie on companions, RA 21.1° > SA 1.8°
    expect(t.chara?.lordUsed[Sc]).toBe('Ke') // both in Li with 1 companion each, KE higher degree; both give 11
  })
})

describe('§6.4 CE-01 … CE-14 constructed edge cases', () => {
  const both = (S_: number, placed: Parameters<typeof chartOf>[1], y: number): void => {
    for (const v of ['knrao', 'bphs'] as const) expect(charaYears(S_, chartOf(Ar, placed), v).years, v).toBe(y)
  }
  it('CE-01 Ar, MA in Ar → 12', () => both(Ar, { Ma: [Ar, 5] }, 12))
  it('CE-02 Ar, MA in Pi → 11 (forward count 12 − 1)', () => both(Ar, { Ma: [Pi, 5] }, 11))
  it('CE-03 Ta, VE in Ge → 1', () => both(Ta, { Ve: [Ge, 5] }, 1))
  it('CE-04 Cn, MO in Ge → 1 (backward count 2 − 1)', () => both(Cn, { Mo: [Ge, 5] }, 1))
  it('CE-05 Cn, MO in Le → 11 (backward count 12 − 1)', () => both(Cn, { Mo: [Le, 5] }, 11))
  it('CE-06 Sc, MA and KE in Sc → 12', () => {
    both(Sc, { Ma: [Sc, 5], Ke: [Sc, 6] }, 12)
    expect(charaYears(Sc, chartOf(Ar, { Ma: [Sc, 5], Ke: [Sc, 6] }), 'knrao').lord).toBe('both')
  })
  it('CE-07 Sc, KE in Sc, MA in Ge → 7 (count to MA, forward 8 − 1)', () => both(Sc, { Ke: [Sc, 5], Ma: [Ge, 5] }, 7))
  it('CE-08 Aq, SA in Aq, RA in Le → 6 (count to RA, backward 7 − 1)', () => both(Aq, { Sa: [Aq, 5], Ra: [Le, 5] }, 6))
  it('CE-09 Vi, ME in Vi (own + exalted) → 12, no +1', () => both(Vi, { Me: [Vi, 15] }, 12))
  it('CE-10 Pi, JU in Cn (exalted) → knrao 8; bphs 9', () => {
    const c = chartOf(Ar, { Ju: [Cn, 5] })
    expect(charaYears(Pi, c, 'knrao').years).toBe(8)
    expect(charaYears(Pi, c, 'bphs').years).toBe(9)
  })
  it('CE-11 Li, VE in Vi (debilitated) → knrao 11; bphs 10', () => {
    const c = chartOf(Ar, { Ve: [Vi, 5] })
    expect(charaYears(Li, c, 'knrao').years).toBe(11)
    expect(charaYears(Li, c, 'bphs').years).toBe(10)
  })
  it('CE-12 Sg, JU in Cp (debilitated) → knrao 1; bphs 0 (zeroLength), second cycle 12', () => {
    const c = chartOf(Sg, { Ju: [Cp, 5] })
    expect(charaYears(Sg, c, 'knrao').years).toBe(1)
    expect(charaYears(Sg, c, 'bphs').years).toBe(0)
    const t = chara({ jdBirthUt: AMI_JD, lagnaLon: Sg * 30 + 1, chart: c }, S({ dasha: { chara: { variant: 'bphs' } } }))
    const first = t.periods[0] as DashaPeriod
    expect([first.key, first.zeroLength, first.startJdUt, first.endJdUt]).toEqual([Sg, true, AMI_JD, AMI_JD])
    expect(t.chara?.years2[Sg]).toBe(12)
    expect(t.warnings.map((w) => w.code)).toContain('DASHA_ZERO_LENGTH')
    // a zero-length MD is never "running"
    expect(runningPath(t, AMI_JD, S({ dasha: { chara: { variant: 'bphs' } } }))[0]?.key).not.toBe(Sg)
  })
  it('CE-13 Sc, MA in Ta alone at 5°, KE in Sg alone at 20° → 1 (knrao: degree; bphs: dual > fixed)', () => {
    const c = chartOf(Ar, { Ma: [Ta, 5], Ke: [Sg, 20] }, [Li, 10])
    expect(charaYears(Sc, c, 'knrao')).toEqual({ years: 1, lord: 'Ke' })
    expect(charaYears(Sc, c, 'bphs')).toEqual({ years: 1, lord: 'Ke' })
  })
  it('CE-14 Aq, SA in Ge with JU, RA in Cn with MO and VE → knrao RA, 7', () => {
    const c = chartOf(Ar, { Sa: [Ge, 5], Ju: [Ge, 6], Ra: [Cn, 5], Mo: [Cn, 6], Ve: [Cn, 7] }, [Li, 10])
    expect(charaYears(Aq, c, 'knrao')).toEqual({ years: 7, lord: 'Ra' })
  })
  it('bphs step 5 compares counts, not adjusted years: SA (debilitated) and RA both in Ar → tie → SA, 11 − 1 − 1 = 9', () => {
    // spec §5.3 bphs step 5 (E14 reconciliation): both co-lords in one sign give equal counts (Aq → Ar backward = 11),
    // so step 7's final tie picks the Parashari lord even though SA is debilitated there (RA would give 10).
    const c = chartOf(Ge, { Sa: [Ar, 11.3], Ra: [Ar, 20], Ke: [Li, 20] }, [Li, 10])
    expect(charaYears(Aq, c, 'bphs')).toEqual({ years: 9, lord: 'Sa' })
    expect(charaYears(Aq, c, 'knrao')).toEqual({ years: 10, lord: 'Ra' }) // knrao: 1 companion each, RA 20° > SA 11.3°
  })
})

describe('§5 settings and structure', () => {
  it('repeatSame second cycle; ADs eager to level 2 (default chara.levels = 2)', () => {
    const t = run(AMI_CHART, S({ dasha: { chara: { secondCycle: 'repeatSame' } } }))
    expect(t.chara?.years2).toEqual(t.chara?.years1)
    expect(t.levelsComputed).toBe(2)
    expect(t.maxLevels).toBe(2)
    expect(t.periods[0]?.children?.length).toBe(12)
    expect(t.periods[0]?.children?.at(-1)?.key).toBe(Aq) // MD sign's own AD last (AIFAS ch. 7 Rule 3)
    expect(t.balanceYears).toBe(9)
    expect(t.elapsedAtBirth).toBe(0)
  })
  it('AD boundaries are start + D·i/12 with the last ending exactly at the MD end', () => {
    const md = run(AMI_CHART).periods[0] as DashaPeriod
    const D = md.endJdUt - md.startJdUt
    ;(md.children ?? []).forEach((a, i) => expect(a.startJdUt).toBe(i === 0 ? md.startJdUt : md.startJdUt + (D * i) / 12))
    expect(md.children?.at(-1)?.endJdUt).toBe(md.endJdUt)
  })
  it('invalid placements are rejected', () => {
    const bad = chartOf(Aq, { Su: [12, 0] })
    expect(() => run(bad)).toThrow(/invalid placement/)
  })
  it('maxAgeYears beyond the two-cycle total continues alternating cycles (spec §5.5 "Cycles 3, 4, …" [IMPL])', () => {
    const t = run(AMI_CHART, S({ dasha: { dasha: { maxAgeYears: 250 } } }))
    expect((t.periods.at(-1) as DashaPeriod).endYearsFromBirth).toBeGreaterThanOrEqual(250)
    expect(t.periods.at(-1)?.cycle).toBe(4) // 97 + 47 + 97 = 241 < 250 → cycle 4 (years₂)
    expect(yearsOf(t.periods[24] as DashaPeriod)).toBe(9) // cycle 3 uses years₁
    // maxAgeYears 200: cycle 3 = Aq 9 Pi 8 Ar 5 Ta 4 Ge 3 Cn 9 Le 11 Vi 12 and stops at 205 ≥ 200 (Cn ends at 182)
    const u = run(AMI_CHART, S({ dasha: { dasha: { maxAgeYears: 200 } } }))
    const c3 = u.periods.filter((p) => p.cycle === 3).map((p) => [NAMES[p.key as number], yearsOf(p)])
    expect(c3).toEqual([['Aq', 9], ['Pi', 8], ['Ar', 5], ['Ta', 4], ['Ge', 3], ['Cn', 9], ['Le', 11], ['Vi', 12]])
    expect(u.periods.at(-1)?.endYearsFromBirth).toBe(205)
  })
})
