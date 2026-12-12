/**
 * The look-back bound of SCOPE ruling 13 (src/engine/dasha/lookBack.ts; dashas §1.4, astro-core §4.4 LM-10 "Which
 * charts"): how long before the birth any daśā period can have begun. Expected values from the cited tables, not from
 * the code: the longest mahādaśā of Vimśottarī is Venus, 20 years (BPHS 46.15, dashas §2.1); of Yoginī Saṅkaṭā, 8
 * (BPHS 46.195-199, dashas §3); of Aṣṭottarī Venus, 21 (dashas §4.1, PVR Table 39); Chara starts at the birth (dashas
 * §5.2). The longest year the settings offer is `custom` at 400 days (dashas §0.3: `dasha.customYearDays` 300 … 400).
 */
import { describe, expect, it } from 'vitest'
import type { DashaYearLength, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeDashas, MAX_PRE_BIRTH_PERIOD_DAYS, MAX_PRE_BIRTH_PERIOD_YEARS } from '@engine/dasha'
import { S } from './helpers'

describe('SCOPE ruling 13 look-back bound (dashas §1.4)', () => {
  it('21 daśā years (Aṣṭottarī Venus), 8400 days under the 400-day custom year: longer than 21 leap civil years', () => {
    expect(MAX_PRE_BIRTH_PERIOD_YEARS).toBe(21)
    expect(MAX_PRE_BIRTH_PERIOD_DAYS).toBe(21 * 400)
    expect(MAX_PRE_BIRTH_PERIOD_DAYS).toBeGreaterThan(21 * 366)
  })

  it('no system\'s first period starts earlier than the bound before the birth, under any of these year lengths; Aṣṭottarī nearly reaches it', () => {
    const jdBirthUt = 2447892.5 // 1990-01-01T00:00Z
    const lons = Object.fromEntries(PLANET_IDS.map((p) => [p, 100])) as Record<PlanetId, number>
    for (const yearLength of ['custom', 'sidereal', 'savana', 'calendarYear'] as DashaYearLength[]) {
      const settings = S({ dasha: { dasha: { yearLength, customYearDays: 400 } } })
      let most = 0
      // the Moon every half degree: the last sample of each group is at most 0.5° short of its end
      for (let moon = 0; moon < 360; moon += 0.5) {
        const d = computeDashas({ jdBirthUt, lagnaLon: 10, lons: { ...lons, Mo: moon }, calendarZone: { kind: 'fixed', offsetMinutes: 0 } }, settings)
        for (const tree of [d.vimshottari, d.yogini, d.ashtottari, d.chara]) {
          const first = tree.periods[0]
          if (first === undefined) throw new Error(`${yearLength}: an empty tree`)
          most = Math.max(most, jdBirthUt - first.startJdUt)
        }
        expect(d.chara.periods[0]?.startJdUt).toBe(jdBirthUt)
      }
      expect(most, yearLength).toBeLessThanOrEqual(MAX_PRE_BIRTH_PERIOD_DAYS)
      if (yearLength === 'custom') expect(most).toBeGreaterThan(0.98 * MAX_PRE_BIRTH_PERIOD_DAYS)
    }
  })
})
