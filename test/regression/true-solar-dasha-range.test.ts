/**
 * Regression (review finding "trueSolarSidereal dasha years outside the ephemeris range"). With
 * `dasha.yearLength = trueSolarSidereal` every dasha boundary is an instant of the Sun ephemeris (dashas §1.2). The
 * first MD starts up to ~21 years before birth and the list runs maxAgeYears after it, so births near either end
 * of 1800-02-01 .. 2399-11-30 needed the Sun outside 1800-01-01 .. 2399-12-31 and the WHOLE chart failed with
 * DATE_OUT_OF_RANGE. Fix (dashas §1.2 Review log R1): MDs with a boundary outside the usable range are omitted,
 * with a DASHA_RANGE_LIMITED warning on the tree; the chart and the in-range periods are unaffected.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput, DashaTree } from '@shared/types'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { expandDasha, seDashaEphemeris } from '@engine/dasha'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const TRUE_SOLAR = mergeCalcSettings({ dasha: { dasha: { yearLength: 'trueSolarSidereal' } } })
const DELHI = { name: 'Delhi', lat: 28.6, lon: 77.2, elevation: 0, tz: 'Asia/Kolkata' }
const input = (year: number, month: number, day: number): ChartInput => ({
  name: 'x',
  dateTime: { year, month, day, hour: 12, minute: 0, second: 0 },
  place: DELHI,
  timeMode: 'zone',
})
const trees = (t: { vimshottari: DashaTree; yogini: DashaTree; ashtottari: DashaTree; chara: DashaTree }): DashaTree[] => [
  t.vimshottari,
  t.yogini,
  t.ashtottari,
  t.chara,
]

describe('trueSolarSidereal dashas near the ends of the supported range (dashas §1.2)', () => {
  for (const [y, m, d] of [
    [1805, 5, 14],
    [2300, 5, 14],
    [2350, 6, 1],
    [2390, 5, 14],
  ] as const) {
    it(`${y}-${m}-${d}: chart computes; periods stay in range; omission is warned`, () => {
      const c = computeChart(input(y, m, d), TRUE_SOLAR)
      let limited = 0
      for (const t of trees(c.dashas)) {
        for (const p of t.periods) {
          expect(p.startJdUt).toBeGreaterThanOrEqual(JD_UT_MIN)
          expect(p.endJdUt).toBeLessThanOrEqual(JD_UT_MAX)
        }
        // consecutive: no gap is invented inside the kept list
        for (let i = 1; i < t.periods.length; i++) expect(t.periods[i]?.startJdUt).toBe(t.periods[i - 1]?.endJdUt)
        const warned = t.warnings.some((w) => w.code === 'DASHA_RANGE_LIMITED')
        if (warned) limited++
        else {
          // nothing omitted ⇒ the list covers birth .. maxAgeYears as usual (dashas §1.5)
          expect(t.periods[0]?.startJdUt).toBeLessThanOrEqual(c.time.jdUt)
          expect(t.periods[t.periods.length - 1]?.endYearsFromBirth).toBeGreaterThanOrEqual(120)
        }
      }
      expect(limited).toBeGreaterThan(0)
      expect(c.dashas.vimshottari.warnings.some((w) => w.code === 'DASHA_RANGE_LIMITED')).toBe(true)
      // Lazy expansion of a kept period works (interior boundaries are inside the parent).
      const md = c.dashas.vimshottari.periods[0]
      if (md === undefined) throw new Error('no MD kept')
      const kids = expandDasha({ parent: md, depth: 2, jdBirthUt: c.time.jdUt, settings: TRUE_SOLAR }, seDashaEphemeris(TRUE_SOLAR))
      expect(kids.length).toBe(9)
    })
  }

  it('in-range births keep the full list, without the warning, identical to before', () => {
    const c = computeChart(input(1990, 5, 10), TRUE_SOLAR)
    for (const t of trees(c.dashas)) expect(t.warnings.some((w) => w.code === 'DASHA_RANGE_LIMITED')).toBe(false)
    const v = c.dashas.vimshottari.periods
    expect(v[0]?.startJdUt).toBeLessThanOrEqual(c.time.jdUt)
    expect(v[v.length - 1]?.endYearsFromBirth).toBeGreaterThanOrEqual(120)
  })
})
