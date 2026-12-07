/**
 * Cross-system dasha tests: index API (computeDashas / expandDasha / runningPath), §1.2 year lengths incl.
 * trueSolarSidereal (checked against an independent bisection root finder, tolerance 1e-5 d), §1.7 Y-M-D.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { DashaPeriod, DashaSystem, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { bodyPositions, initEphemeris, lagnaPosition, siderealPosition } from '@engine/ephemeris'
import { findRoot, signedDiff } from '@engine/math'
import { dashaYearDays } from '@engine/settings'
import {
  computeDashas,
  DashaError,
  expandDasha,
  makeTrueSolarInstant,
  nakshatraFraction,
  runningPath,
  seDashaEphemeris,
  vimshottari,
  yearsToYmd,
} from '@engine/dasha'
import { S } from './helpers'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const AMI_JD = 2430643.8958333335
const AMI_GEO = { lat: 25.45, lon: 81.85, elevation: 0 }

function chartInput(jd: number, geo: typeof AMI_GEO) {
  const s = S()
  const b = bodyPositions(jd, geo, s)
  const lons = Object.fromEntries(PLANET_IDS.map((p) => [p, b[p].lon])) as Record<PlanetId, number>
  return { jdBirthUt: jd, lagnaLon: lagnaPosition(jd, geo, s).lon, lons }
}

describe('§1.2 year lengths (dashaYearDays)', () => {
  it('sidereal 365.256363004 (DEFAULT), julian 365.25, gregorian 365.2425, tropical 365.24219, savana 360, custom', () => {
    const cases = [
      ['sidereal', 365.256363004],
      ['julian', 365.25],
      ['gregorian', 365.2425],
      ['tropical', 365.24219],
      ['savana', 360],
      ['trueSolarSidereal', 365.256363004],
    ] as const
    for (const [yl, d] of cases) expect(dashaYearDays(S({ dasha: { dasha: { yearLength: yl } } }))).toBe(d)
    expect(dashaYearDays(S({ dasha: { dasha: { yearLength: 'custom', customYearDays: 365.3 } } }))).toBe(365.3)
    expect(S().dasha.dasha.yearLength).toBe('sidereal')
  })
  it('120-year shifts relative to sidereal: gregorian −1.67 d, julian −0.76 d, tropical −1.70 d, savana −630.8 d', () => {
    // the spec's figures are rounded: (yd − 365.256363004) × 120 d
    const end = (yl: 'sidereal' | 'gregorian' | 'julian' | 'tropical' | 'savana'): number => {
      const t = vimshottari({ jdBirthUt: AMI_JD, moonLon: 0, lagnaLon: 0 }, S({ dasha: { dasha: { yearLength: yl } } }))
      return (t.periods[8] as DashaPeriod).endJdUt // elapsed 0: nine MDs end exactly 120 years after birth
    }
    const sid = end('sidereal')
    expect(end('gregorian') - sid).toBeCloseTo(-1.67, 1)
    expect(end('julian') - sid).toBeCloseTo(-0.76, 2)
    expect(end('tropical') - sid).toBeCloseTo(-1.7, 1)
    expect(end('savana') - sid).toBeCloseTo(-630.8, 1)
  })
})

describe('§1.2 trueSolarSidereal', () => {
  const s = S({ dasha: { dasha: { yearLength: 'trueSolarSidereal' } } })
  const eph = seDashaEphemeris(s)
  /** Independent root finder: bisection on the unwrapped Sun advance, bracket ±6 d around the mean-year guess. */
  function independentInstant(y: number): number {
    const sun0 = siderealPosition(AMI_JD, 'Su', S()).lon
    const target = sun0 + 360 * (y - Math.floor(y))
    const g = (t: number): number => signedDiff(siderealPosition(t, 'Su', S()).lon, target)
    const guess = AMI_JD + y * 365.256363004
    return findRoot(g, guess - 6, guess + 6, 1e-8)
  }
  it('MD and AD boundaries equal an independent bisection root of the Sun advance (≤ 1e-5 d)', () => {
    const t = vimshottari({ jdBirthUt: AMI_JD, moonLon: 190.31712702634854, lagnaLon: 0 }, s, eph)
    expect(t.yearDays).toBe(365.256363004)
    expect(t.warnings.some((w) => w.code === 'UNVERIFIED_RULE')).toBe(true)
    const checks: DashaPeriod[] = [...t.periods.slice(0, 4), ...(t.periods[1]?.children ?? []).slice(0, 4)]
    for (const p of checks) {
      expect(Math.abs(p.startJdUt - independentInstant(p.startYearsFromBirth))).toBeLessThan(1e-5)
      expect(Math.abs(p.endJdUt - independentInstant(p.endYearsFromBirth))).toBeLessThan(1e-5)
    }
    // consecutive boundaries remain bit-exact and the first child shares the parent start
    t.periods.forEach((p, i) => i > 0 && expect(p.startJdUt).toBe((t.periods[i - 1] as DashaPeriod).endJdUt))
    const md = t.periods[1] as DashaPeriod
    expect(md.children?.[0]?.startJdUt).toBe(md.startJdUt)
    expect(md.children?.at(-1)?.endJdUt).toBe(md.endJdUt)
  })
  it('offsets from the mean year: whole-year anniversaries within minutes, sub-year boundaries within ±3.9 d', () => {
    const instOrNull = makeTrueSolarInstant(AMI_JD, eph)
    const inst = (y: number): number => {
      const t = instOrNull(y)
      if (t === null) throw new Error(`instant(${y}) outside the ephemeris range`)
      return t
    }
    expect(inst(0)).toBe(AMI_JD)
    for (const y of [1, 10, 50, 100]) expect(Math.abs(inst(y) - (AMI_JD + y * 365.256363004)) * 1440).toBeLessThan(60)
    let maxDev = 0
    for (let k = 1; k < 64; k++) {
      const y = k / 16
      maxDev = Math.max(maxDev, Math.abs(inst(y) - (AMI_JD + y * 365.256363004)))
    }
    expect(maxDev).toBeLessThan(3.9)
    expect(maxDev).toBeGreaterThan(0.5) // the true return really differs from the mean year inside the year
    // negative offsets (MDs starting before birth)
    expect(Math.abs(inst(-2.5) - independentInstant(-2.5))).toBeLessThan(1e-5)
  })
  it('lazy expansion and running path work in true-solar mode', () => {
    const t = vimshottari({ jdBirthUt: AMI_JD, moonLon: 190.31712702634854, lagnaLon: 0 }, s, eph)
    const path = runningPath(t, AMI_JD + 20000, s, eph)
    expect(path.length).toBe(5)
    const leaf = path[4] as DashaPeriod
    expect(Math.abs(leaf.startJdUt - independentInstant(leaf.startYearsFromBirth))).toBeLessThan(1e-5)
    expect(() => runningPath(t, AMI_JD + 20000, s)).toThrow(DashaError) // needs the ephemeris for lazy levels
  })
})

describe('index: computeDashas / expandDasha / runningPath', () => {
  it('computes the four systems for the Amitabh chart from ephemeris positions', () => {
    const inp = chartInput(AMI_JD, AMI_GEO)
    const r = computeDashas(inp, S())
    const systems: DashaSystem[] = ['vimshottari', 'yogini', 'ashtottari', 'chara']
    for (const sys of systems) {
      const t = r[sys]
      expect(t.system).toBe(sys)
      expect(t.jdBirthUt).toBe(AMI_JD)
      expect(t.periods.filter((p) => p.startJdUt <= AMI_JD && AMI_JD < p.endJdUt).length).toBe(1)
      expect(t.periods.every((p) => p.system === sys)).toBe(true)
    }
    expect(r.vimshottari.periods[0]?.key).toBe('Ra')
    expect(r.yogini.periods[0]?.key).toBe('Pingala')
    expect(r.ashtottari.periods[0]?.key).toBe('Ma')
    expect(r.ashtottari.applicable).toBe(true) // AP-01 is this chart
    expect(r.chara.periods[0]?.key).toBe(10) // Aquarius
    expect(r.chara.chara?.years1).toEqual([5, 4, 3, 9, 11, 12, 11, 10, 7, 8, 9, 8])
    expect(r.vimshottari.seedNakshatra).toBe(nakshatraFraction(inp.lons.Mo).nak)
  })
  it('balanceMethod = time and trueSolarSidereal through computeDashas with the SE provider', () => {
    const inp = chartInput(AMI_JD, AMI_GEO)
    const s = S({ dasha: { dasha: { balanceMethod: 'time', yearLength: 'trueSolarSidereal' } } })
    const r = computeDashas(inp, s, seDashaEphemeris(s, AMI_GEO))
    expect(Math.abs(r.vimshottari.elapsedAtBirth - 0.2751420243220526)).toBeLessThan(1e-8)
    expect(r.chara.periods[0]?.startJdUt).toBe(AMI_JD)
  })
  it('rejects non-finite input and invalid expansion depth', () => {
    const inp = chartInput(AMI_JD, AMI_GEO)
    expect(() => computeDashas({ ...inp, lagnaLon: NaN }, S())).toThrow(DashaError)
    const md = computeDashas(inp, S()).vimshottari.periods[0] as DashaPeriod
    expect(() => expandDasha({ parent: md, depth: 0, jdBirthUt: AMI_JD, settings: S() })).toThrow(DashaError)
  })
  it('expandDasha for every system returns children of the parent with correct level/path', () => {
    const r = computeDashas(chartInput(AMI_JD, AMI_GEO), S())
    for (const sys of ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const) {
      const md = r[sys].periods[1] as DashaPeriod
      const kids = expandDasha({ parent: md, depth: 1, jdBirthUt: AMI_JD, settings: S() })
      expect(kids.length).toBe(sys === 'vimshottari' ? 9 : sys === 'chara' ? 12 : 8)
      expect(kids.every((k) => k.level === 2 && k.path[0] === md.key)).toBe(true)
      expect(kids).toEqual(md.children)
    }
  })
})

describe('§1.7 duration display', () => {
  it('Y-M-D split: savana reduces to 12 × 30 days', () => {
    expect(yearsToYmd(2.24875, 360)).toEqual({ years: 2, months: 2, days: expect.closeTo(29.55, 9) as unknown as number })
    const s = yearsToYmd(1.5, 365.256363004)
    expect([s.years, s.months, s.days]).toEqual([1, 6, 0])
  })
})
