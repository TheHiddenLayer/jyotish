// spec jaimini-misc §6, test vectors T-CK-01..04 (CK-05..10 are end-to-end in charts.test.ts)
import { describe, expect, it } from 'vitest'
import type { KarakaCode, KarakasResult, PlanetId } from '@shared/types'
import { charaKarakas, karakaAdvancement, karakasFromAdvancement, karakaNames } from '@engine/jaimini'
import { mergeCalcSettings } from '@engine/settings'
import { cpt } from './helpers'

const S8 = mergeCalcSettings({})
const S7 = mergeCalcSettings({ jaimini: { karaka: { scheme: 'sevenNoPitri' } } })
const S7MP = mergeCalcSettings({ jaimini: { karaka: { scheme: 'sevenMatruPutraSame' } } })
const SARC = mergeCalcSettings({ jaimini: { karaka: { tiePrecision: 'arcsecond' } } })

/** Compact view: karaka → planets ('' = vacant), in karaka order. */
function view(r: KarakasResult): [KarakaCode, string][] {
  const out: [KarakaCode, string][] = []
  for (const a of r.assignments) {
    const last = out[out.length - 1]
    if (last && last[0] === a.karaka) last[1] = `${last[1]}+${a.planet ?? ''}`
    else out.push([a.karaka, a.planet ?? ''])
  }
  return out
}

const CK01: Record<PlanetId, number> = {
  Su: cpt('9Sg36'),
  Mo: cpt('15Le29'),
  Ma: cpt('13Ar40'),
  Me: cpt('21Sc00'),
  Ju: cpt('2Aq06'),
  Ve: cpt('17Sg42'),
  Sa: cpt('9Sc41'),
  Ra: cpt('14Ge30'),
  Ke: cpt('14Sg30'),
}

describe('T-CK chara karakas (BPHS 32, PVR §8.2)', () => {
  it('CK-01 eight scheme [PUB-PVR §8.5 Ex. 11]', () => {
    const r = charaKarakas(CK01, S8)
    expect(r.scheme).toBe('eight')
    expect(r.byPlanet).toEqual({ Me: 'AK', Ve: 'AmK', Ra: 'BK', Mo: 'MK', Ma: 'PiK', Sa: 'PK', Su: 'GK', Ju: 'DK' })
    const bk = r.assignments.find((a) => a.karaka === 'BK')
    expect(bk?.advancement).toBeCloseTo(15.5, 12) // Rahu adv 15°30′
    expect(r.byPlanet.Ke).toBeUndefined() // Ketu never participates
  })

  it('CK-02 sevenNoPitri', () => {
    expect(charaKarakas(CK01, S7).byPlanet).toEqual({ Me: 'AK', Ve: 'AmK', Mo: 'BK', Ma: 'MK', Sa: 'PK', Su: 'GK', Ju: 'DK' })
  })

  it('CK-03 advancements only [PUB-PVR Table 14; 2°28′ row = Saturn (erratum)]', () => {
    const adv: Partial<Record<PlanetId, number>> = {
      Ra: 30 - (1 + 43 / 60),
      Me: 25 + 18 / 60,
      Mo: 20 + 28 / 60,
      Ve: 17 + 21 / 60,
      Ma: 13 + 51 / 60,
      Su: 12 + 47 / 60,
      Ju: 5 + 40 / 60,
      Sa: 2 + 28 / 60,
    }
    const exp = { Ra: 'AK', Me: 'AmK', Mo: 'BK', Ve: 'MK', Ma: 'PiK', Su: 'PK', Ju: 'GK', Sa: 'DK' }
    expect(karakasFromAdvancement(adv, 'eight', 'full').byPlanet).toEqual(exp)
    // Same via longitudes: Rahu in-sign 1°43′ → adv 28°17′.
    const lons: Record<PlanetId, number> = {
      Ra: 60 + 1 + 43 / 60,
      Me: 25 + 18 / 60,
      Mo: 90 + 20 + 28 / 60,
      Ve: 17 + 21 / 60,
      Ma: 13 + 51 / 60,
      Su: 300 + 12 + 47 / 60,
      Ju: 5 + 40 / 60,
      Sa: 2 + 28 / 60,
      Ke: 240 + 1 + 43 / 60,
    }
    expect(charaKarakas(lons, S8).byPlanet).toEqual(exp)
  })

  it('CK-04 ties share a karaka, next name vacant; Rahu at 0° of a sign → adv 30', () => {
    const lons: Record<PlanetId, number> = { Su: 10.5, Mo: 40.5, Ma: 75.0, Me: 100.0, Ju: 130.25, Ve: 200.1, Sa: 250.0, Ra: 330.0, Ke: 150.0 }
    const r = charaKarakas(lons, S8)
    expect(view(r)).toEqual([
      ['AK', 'Ra'],
      ['AmK', 'Ve'],
      ['BK', 'Ma'],
      ['MK', 'Su+Mo'],
      ['PiK', ''],
      ['PK', 'Ju'],
      ['GK', 'Me+Sa'],
      ['DK', ''],
    ])
    expect(r.assignments.find((a) => a.karaka === 'AK')?.advancement).toBe(30)
    expect(r.assignments.filter((a) => a.planet === null).every((a) => a.advancement === null)).toBe(true)
  })

  it('sevenMatruPutraSame uses the combined MK/PK name', () => {
    expect(karakaNames('sevenMatruPutraSame')).toEqual(['AK', 'AmK', 'BK', 'MK/PK', 'PiK', 'GK', 'DK'])
    expect(charaKarakas(CK01, S7MP).byPlanet).toEqual({ Me: 'AK', Ve: 'AmK', Mo: 'BK', Ma: 'MK/PK', Sa: 'PiK', Su: 'GK', Ju: 'DK' })
  })

  it('tiePrecision arcsecond compares whole arcseconds (BPHS 32.3-8); full compares float64', () => {
    const lons: Record<PlanetId, number> = { ...CK01, Su: 240 + 10 + 0.1 / 3600, Mo: 120 + 10 + 0.9 / 3600 }
    // full: Mo (10°0′0.9″) beats Su (10°0′0.1″)
    const full = charaKarakas(lons, S8)
    expect(full.byPlanet.Mo).not.toBe(full.byPlanet.Su)
    const arc = charaKarakas(lons, SARC)
    expect(arc.byPlanet.Mo).toBe(arc.byPlanet.Su)
  })

  it('Rahu advancement edge cases', () => {
    expect(karakaAdvancement('Ra', 30)).toBe(30) // 0° Ta → 30
    expect(karakaAdvancement('Ra', 0)).toBe(30) // 0° Ar
    expect(karakaAdvancement('Ra', 359.999)).toBeCloseTo(0.001, 9)
    expect(karakaAdvancement('Su', 360)).toBe(0) // wrap
    expect(karakaAdvancement('Su', 29.999)).toBeCloseTo(29.999, 12)
  })

  it('missing longitude is an error, not a silent default', () => {
    const { Ra: _ra, ...noRahu } = CK01
    expect(() => charaKarakas(noRahu, S8)).toThrow(RangeError)
    expect(() => charaKarakas(noRahu, S7)).not.toThrow()
  })
})
