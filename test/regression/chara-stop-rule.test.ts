/**
 * Regression for cross-check group `dashas-ext.chara.<len>` (round 1). Spec dashas §1.5 and Review log C1 say the
 * MD list stops after the first MD whose years-from-birth total reaches maxAgeYears. The test is made on years,
 * never on the float JD running sum. That sum lands a few ulp below jdBirthUt + 120 × yd and would add a spurious
 * cycle-2 MD starting at exactly age 120.
 * Example case R0009 (jd_ut 2443992.816252517). The longitudes are the D1 (Lahiri, mean node) from its canonical dump.
 */
import { describe, expect, it } from 'vitest'
import type { PlanetId } from '@shared/types'
import { mergeCalcSettings } from '@engine/settings'
import { chara, charaChartFromLongitudes } from '@engine/dasha'

const JD = 2443992.816252517
const AS = 173.04884307557313
const LONS: Record<PlanetId, number> = {
  Su: 14.836208360872467,
  Mo: 49.54701117785919,
  Ma: 353.6337688478159,
  Me: 348.93049440040835,
  Ju: 97.22453295315047,
  Ve: 343.8417800154071,
  Sa: 133.60187282363876,
  Ra: 141.39291211107985,
  Ke: 321.39291211107985,
}

describe('chara §1.5 stop rule on years (R0009)', () => {
  const s = mergeCalcSettings({})
  const tree = chara({ jdBirthUt: JD, lagnaLon: AS, chart: charaChartFromLongitudes(AS, LONS) }, s)
  const mds = tree.periods

  it('emits 19 MDs: 12 of cycle 1, then cycle 2 up to the MD ending at exactly 120 years', () => {
    expect(mds.map((p) => [p.key, p.cycle, p.endYearsFromBirth - p.startYearsFromBirth])).toEqual([
      [5, 1, 6],
      [6, 1, 5],
      [7, 1, 4],
      [8, 1, 7],
      [9, 1, 5],
      [10, 1, 6],
      [11, 1, 8],
      [0, 1, 11],
      [1, 1, 10],
      [2, 1, 9],
      [3, 1, 2],
      [4, 1, 4],
      [5, 2, 6],
      [6, 2, 7],
      [7, 2, 8],
      [8, 2, 5],
      [9, 2, 7],
      [10, 2, 6],
      [11, 2, 4],
    ])
    expect(mds.at(-1)?.endYearsFromBirth).toBe(120)
  })

  it('the last MD ends a few ulp below the JD limit, and no MD starting at age 120 is added', () => {
    const last = mds.at(-1)
    expect(last?.endJdUt).toBe(2487823.5798129947)
    const limit = JD + 120 * tree.yearDays
    expect(limit).toBe(2487823.579812997)
    // A float-JD stop test (end_jd >= limit) would wrongly add {Ar, cycle 2, 1 y} starting at this end.
    expect(last !== undefined && last.endJdUt < limit).toBe(true)
    expect(mds.some((p) => p.startYearsFromBirth >= 120)).toBe(false)
  })
})
