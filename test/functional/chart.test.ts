/**
 * The natures and functional seams inside computeChart (functional §1.1, §1.4, §2.1) and the "functional-ext" dump
 * section (§3). The tie chart is a real instant found by scanning 2024 at Delhi noon; its preconditions (who shares
 * Mercury's sign, who is nearer) are asserted from the chart itself, so the expected outcome follows from the rule by
 * hand.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeChart, computeChartForInstant, DEFAULT_CALC_SETTINGS, initEphemeris, mergeCalcSettings, sweDeltaTSeconds } from '@engine/index'
import { functionalFor } from '@engine/functional'
import { computeNatures, planetNatures } from '@engine/natures'
import { deeptadiChartInputs } from '@engine/deeptadi'
import { functionalExtDump } from '@engine/dumpExt/functional'
import { dumpExtSections } from '@engine/dumpExt'
import { SEVEN } from './spec'

initEphemeris(resolve('resources/ephe'))

const DELHI: ChartInput = {
  name: 'Delhi 2000',
  dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

/** 2024-01-13 12:00 UT at New Delhi: Mercury shares Sagittarius with Mars and Venus only. */
const tieChart = (settings: CalcSettings = DEFAULT_CALC_SETTINGS): ChartResult =>
  computeChartForInstant({ id: 'tie', jd_ut: 2460329.0, lat: 28.6139, lon: 77.209, alt: 0, tz_offset_hours: 5.5 }, settings, sweDeltaTSeconds)

const lonsOf = (c: ChartResult): Record<PlanetId, number> => {
  const out = {} as Record<PlanetId, number>
  for (const p of PLANET_IDS) out[p] = c.bodies[p].lon
  return out
}

describe('computeChart: natures and functional are always present', () => {
  const c = computeChart(DELHI, DEFAULT_CALC_SETTINGS)

  it('natures: nine records, the §1 computation on the chart longitudes and the strength settings', () => {
    expect(c.natures).toBeDefined()
    expect(Object.keys(c.natures?.byPlanet ?? {})).toEqual(PLANET_IDS)
    expect(c.natures).toEqual(computeNatures(lonsOf(c), c.settings.strength.common).result)
  })

  it('one implementation: Shadbala’s planetNatures and Deeptādi read the same natures', () => {
    const n = c.natures?.byPlanet
    if (n === undefined) throw new Error('no natures')
    const pn = planetNatures(lonsOf(c), c.settings.strength.common)
    const dn = deeptadiChartInputs(c).natures
    for (const p of SEVEN) {
      expect(pn[p]).toBe(n[p].nature === 'benefic' ? 1 : -1)
      expect(dn[p]).toBe(n[p].nature)
    }
  })

  it('functional: the D1 Lagna sign under the default basis (bphs34-table, D8)', () => {
    expect(c.functional).toEqual(functionalFor(c.lagna.sign, 'bphs34-table'))
    expect(c.functional?.lagnaSign).toBe(Math.floor(c.lagna.lon / 30))
  })

  it('yogas.functional.basis = derived reaches the chart', () => {
    const d = computeChart(DELHI, mergeCalcSettings({ yogas: { functional: { basis: 'derived' } } }))
    expect(d.functional).toEqual(functionalFor(d.lagna.sign, 'derived'))
    for (const p of SEVEN) expect(d.functional?.byPlanet[p]?.ref.startsWith('derived:')).toBe(true)
  })

})

describe('computeChart: NATURE_TIE_BREAK (functional §1.4)', () => {
  const c = tieChart()
  const l = lonsOf(c)
  const sg = (p: PlanetId): boolean => Math.floor(l[p] / 30) === 8

  it('preconditions: Mercury in Sagittarius with Mars (malefic) and Venus (benefic) only; Mars is nearer', () => {
    expect(PLANET_IDS.filter((p) => p !== 'Me' && sg(p))).toEqual(['Ma', 'Ve'])
    expect(sg('Me')).toBe(true)
    expect(Math.abs(l.Ma - l.Me)).toBeLessThan(Math.abs(l.Ve - l.Me))
  })

  it('Mercury is malefic by the nearest co-tenant, and the chart carries exactly one info warning naming Mars', () => {
    expect(c.natures?.byPlanet.Me).toEqual({ nature: 'malefic', ruleId: 'mercury-tie-nearest', basis: { coTenants: ['Ma', 'Ve'], tieBreakUsed: true } })
    const w = c.warnings.filter((x) => x.code === 'NATURE_TIE_BREAK')
    expect(w).toEqual([
      {
        code: 'NATURE_TIE_BREAK',
        severity: 'info',
        source: 'functional §1.4',
        data: { ruleId: 'mercury-tie-nearest', decidedBy: 'Ma' },
        message:
          "Mercury's natural nature was decided by its nearest co-tenant, Mars, because its benefic and malefic co-tenants were equal in number. This tie-break (V. P. Jain) has not been checked against its primary source.",
      },
    ])
  })

  it('a tie rule chosen by the user decides without the warning', () => {
    const b = tieChart(mergeCalcSettings({ strength: { common: { mercuryTieRule: 'benefic' } } }))
    expect(b.natures?.byPlanet.Me.ruleId).toBe('mercury-tie-benefic')
    expect(b.natures?.byPlanet.Me.nature).toBe('benefic')
    expect(b.warnings.some((x) => x.code === 'NATURE_TIE_BREAK')).toBe(false)
  })
})

describe('"functional-ext" dump section (functional §3)', () => {
  const c = tieChart()
  const ctx = { id: 'tie', chart: c, dumpSettings: undefined, case: null }
  const d = functionalExtDump(ctx)

  it('keys and order as §3', () => {
    expect(Object.keys(d)).toEqual(['natures', 'natureWarnings', 'functional'])
    expect(Object.keys(d.natures)).toEqual(PLANET_IDS)
    for (const p of PLANET_IDS) expect(Object.keys(d.natures[p])).toEqual(['nature', 'ruleId', 'coTenants', 'tieBreakUsed'])
    expect(Object.keys(d.functional)).toEqual(['lagnaSign', 'basis', 'byPlanet'])
    expect(Object.keys(d.functional.byPlanet)).toEqual(SEVEN)
    for (const p of SEVEN) {
      expect(Object.keys(d.functional.byPlanet[p])).toEqual(['verdict', 'ref', 'housesRuled', 'flags', 'trace', 'conflict'])
      expect(Object.keys(d.functional.byPlanet[p].flags)).toEqual(['yogakaraka', 'rajayogaKaraka', 'maraka', 'badhaka', 'kendradhipati'])
    }
  })

  it('values are the chart records; the warning without its message; JSON-safe', () => {
    for (const p of PLANET_IDS) {
      const n = c.natures?.byPlanet[p]
      expect(d.natures[p]).toEqual({ nature: n?.nature, ruleId: n?.ruleId, coTenants: n?.basis.coTenants, tieBreakUsed: n?.basis.tieBreakUsed })
    }
    expect(d.natureWarnings).toEqual([{ code: 'NATURE_TIE_BREAK', severity: 'info', data: { ruleId: 'mercury-tie-nearest', decidedBy: 'Ma' } }])
    expect(d.functional).toEqual(c.functional)
    expect(JSON.parse(JSON.stringify(d))).toEqual(d)
  })

  it('no tie: natureWarnings is empty; the registry runs the section', () => {
    const plain = computeChart(DELHI, DEFAULT_CALC_SETTINGS)
    const s = dumpExtSections({ id: 'delhi', chart: plain, dumpSettings: undefined, case: null })
    expect(s['functional-ext']).toEqual(functionalExtDump({ id: 'delhi', chart: plain, dumpSettings: undefined, case: null }))
    expect(plain.natures?.byPlanet.Me.ruleId.startsWith('mercury-tie-nearest')).toBe(false)
    expect(s['functional-ext']?.natureWarnings).toEqual([])
  })

  it('a chart without the seams is an error, not a silent null', () => {
    const { natures: _n, ...bare } = c
    expect(() => functionalExtDump({ ...ctx, chart: bare })).toThrow(/natures was not computed/)
  })
})
