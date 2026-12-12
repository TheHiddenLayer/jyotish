// spec jaimini-misc §6, test vectors T-CK-01..04 (CK-05..10 are end-to-end in charts.test.ts), the KARAKA_TIE
// warning (§6.1) and the kārakāṃśa (§6.2, T-KK KK-06..08; the published KK rows are in e8-external.test.ts)
import { describe, expect, it } from 'vitest'
import type { ChartWarning, KarakaCode, KarakasResult, PlanetId } from '@shared/types'
import {
  KARAKAMSHA_RULE_ID,
  charaKarakas,
  computeKarakas,
  karakaAdvancement,
  karakaNames,
  karakaTieWarnings,
  karakasFromAdvancement,
} from '@engine/jaimini'
import { mergeCalcSettings } from '@engine/settings'
import { vargaSign } from '@engine/vargas'
import { cpt, sg } from './helpers'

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

// KK-06 input (T-KK): Sun and Venus both exactly 25°30′ into their signs
const KK06: Record<PlanetId, number> = { Su: 25.5, Mo: 200.0, Ma: 10.0, Me: 52.0, Ju: 130.25, Ve: 115.5, Sa: 245.0, Ra: 345.0, Ke: 165.0 }
const CK04: Record<PlanetId, number> = { Su: 10.5, Mo: 40.5, Ma: 75.0, Me: 100.0, Ju: 130.25, Ve: 200.1, Sa: 250.0, Ra: 330.0, Ke: 150.0 }

describe('T-KK kārakāṃśa and KARAKA_TIE (§6.1, §6.2)', () => {
  it('KK-06: SU+VE share AK, AmK vacant; candidates [SU Sc, VE Aq], ambiguous; one KARAKA_TIE (warning)', () => {
    const w: ChartWarning[] = []
    const r = computeKarakas(KK06, S8, w)
    expect(view(r)).toEqual([
      ['AK', 'Su+Ve'],
      ['AmK', ''],
      ['BK', 'Me'],
      ['MK', 'Mo'],
      ['PiK', 'Ra'],
      ['PK', 'Ju'],
      ['GK', 'Ma'],
      ['DK', 'Sa'],
    ])
    expect(r.karakamsha).toEqual({
      candidates: [
        { planet: 'Su', d9Sign: sg('Sc') },
        { planet: 'Ve', d9Sign: sg('Aq') },
      ],
      ambiguous: true,
      ruleId: 'jaimini.karakamsha.rath-pvr',
    })
    expect(w).toEqual([
      {
        code: 'KARAKA_TIE',
        severity: 'warning',
        message: 'Sun and Venus have the same advancement (25°30′00″): both are AK; AmK has no graha (use the sthira kāraka).',
        source: 'jaimini-misc §6.1',
        data: { karaka: 'AK', planets: 'Su,Ve', vacant: 'AmK', tiePrecision: 'full' },
      },
    ])
  })

  it('KK-07: SU half an arcsecond ahead: full separates them; arcsecond ties them as KK-06', () => {
    const lons = { ...KK06, Su: 25.5 + 0.5 / 3600 }
    const w: ChartWarning[] = []
    const full = computeKarakas(lons, S8, w)
    expect(full.byPlanet).toMatchObject({ Su: 'AK', Ve: 'AmK' })
    expect(full.karakamsha).toEqual({ candidates: [{ planet: 'Su', d9Sign: sg('Sc') }], ambiguous: false, ruleId: KARAKAMSHA_RULE_ID })
    expect(w).toEqual([])
    const arc = computeKarakas(lons, SARC, w)
    expect(view(arc)[0]).toEqual(['AK', 'Su+Ve'])
    expect(view(arc)[1]).toEqual(['AmK', ''])
    expect(arc.karakamsha?.candidates.map((c) => [c.planet, c.d9Sign])).toEqual([
      ['Su', sg('Sc')],
      ['Ve', sg('Aq')],
    ])
    expect(arc.karakamsha?.ambiguous).toBe(true)
    expect(w.map((x) => [x.severity, x.data, x.message])).toEqual([
      [
        'warning',
        { karaka: 'AK', planets: 'Su,Ve', vacant: 'AmK', tiePrecision: 'arcsecond' },
        'Sun and Venus have the same advancement (25°30′00″): both are AK; AmK has no graha (use the sthira kāraka).',
      ],
    ])
  })

  it('KK-08 (CK-04 input): candidates [RA Cn] from the actual longitude; two info ties, MK then GK', () => {
    const w: ChartWarning[] = []
    const r = computeKarakas(CK04, S8, w)
    // Rahu at 0° Pi: 30 − d = 30 ranks him AK; his navamsa is from 330° itself (Cn), not 30 − d (which would be Pi)
    expect(r.karakamsha).toEqual({ candidates: [{ planet: 'Ra', d9Sign: sg('Cn') }], ambiguous: false, ruleId: KARAKAMSHA_RULE_ID })
    expect(w).toEqual([
      {
        code: 'KARAKA_TIE',
        severity: 'info',
        message: 'Sun and Moon have the same advancement (10°30′00″): both are MK; PiK has no graha (use the sthira kāraka).',
        source: 'jaimini-misc §6.1',
        data: { karaka: 'MK', planets: 'Su,Mo', vacant: 'PiK', tiePrecision: 'full' },
      },
      {
        code: 'KARAKA_TIE',
        severity: 'info',
        message: 'Mercury and Saturn have the same advancement (10°00′00″): both are GK; DK has no graha (use the sthira kāraka).',
        source: 'jaimini-misc §6.1',
        data: { karaka: 'GK', planets: 'Me,Sa', vacant: 'DK', tiePrecision: 'full' },
      },
    ])
  })

  it('three-way tie: "all", "have", vacant names joined "A and B"; planets in Su..Ra order', () => {
    // Me 15 (AK); Ma, Su, Mo all exactly 10 (AmK; BK and MK vacant); Ra 9, Ve 8, Ju 5, Sa 3
    const lons: Record<PlanetId, number> = { Ma: 70, Su: 10, Mo: 40, Me: 105, Ju: 125, Ve: 158, Sa: 243, Ra: 351, Ke: 171 }
    const r = charaKarakas(lons, S8)
    const w = karakaTieWarnings(r, 'full')
    expect(w.map((x) => [x.severity, x.data, x.message])).toEqual([
      [
        'info',
        { karaka: 'AmK', planets: 'Su,Mo,Ma', vacant: 'BK,MK', tiePrecision: 'full' },
        'Sun, Moon and Mars have the same advancement (10°00′00″): all are AmK; BK and MK have no graha (use the sthira kāraka).',
      ],
    ])
    expect(r.karakamsha?.candidates).toEqual([{ planet: 'Me', d9Sign: vargaSign(105, 'D9', S8) }])
  })

  it('a tie with Rāhu names him in IAST, Rāhu (jaimini-misc §6.1; strings pass)', () => {
    // Me 15 (AK); Su 10 and Ra at 350° (30 − 20 = 10, measured from the end of his sign) tie at AmK, BK vacant;
    // Mo 8 (MK), Ma 6 (PiK), Ju 5 (PK), Ve 4 (GK), Sa 3 (DK)
    const lons: Record<PlanetId, number> = { Su: 10, Mo: 38, Ma: 66, Me: 105, Ju: 125, Ve: 154, Sa: 243, Ra: 350, Ke: 170 }
    const w = karakaTieWarnings(charaKarakas(lons, S8), 'full')
    expect(w.map((x) => [x.severity, x.data, x.message])).toEqual([
      [
        'info',
        { karaka: 'AmK', planets: 'Su,Ra', vacant: 'BK', tiePrecision: 'full' },
        'Sun and R\u0101hu have the same advancement (10°00′00″): both are AmK; BK has no graha (use the sthira kāraka).',
      ],
    ])
    expect(w[0]?.message).not.toMatch(/\bRahu\b/)
  })

  it('sevenMatruPutraSame: a tie at the combined slot is reported as MK/PK', () => {
    const lons: Record<PlanetId, number> = { Su: 25, Mo: 50, Ma: 78, Me: 105, Ju: 135, Ve: 160, Sa: 245, Ra: 0, Ke: 180 }
    const w = karakaTieWarnings(charaKarakas(lons, S7MP), 'full')
    expect(w.map((x) => x.data)).toEqual([{ karaka: 'MK/PK', planets: 'Me,Ju', vacant: 'PiK', tiePrecision: 'full' }])
    expect(w[0]?.message).toBe('Mercury and Jupiter have the same advancement (15°00′00″): both are MK/PK; PiK has no graha (use the sthira kāraka).')
  })

  it('no ties: no warning; kārakāṃśa is the AK alone and matches the D9 sign of the vargas module', () => {
    const w: ChartWarning[] = []
    const r = computeKarakas(CK01, S8, w)
    expect(w).toEqual([])
    expect(r.karakamsha).toEqual({ candidates: [{ planet: 'Me', d9Sign: vargaSign(CK01.Me, 'D9', S8) }], ambiguous: false, ruleId: KARAKAMSHA_RULE_ID })
    // 21 Sc 00 is in the 7th navamsa of Scorpio (20°00′–23°20′); fixed sign, counted from the 9th (Cn): Cp
    expect(r.karakamsha?.candidates[0]?.d9Sign).toBe(sg('Cp'))
  })

  it('kārakāṃśa ignores vargas.parivrittiOverride (the cyclic D9 equals the BPHS navamsa, §6.2)', () => {
    const s = mergeCalcSettings({ vargas: { parivrittiOverride: ['D9'] } })
    for (const lons of [CK01, KK06, CK04]) expect(charaKarakas(lons, s).karakamsha).toEqual(charaKarakas(lons, S8).karakamsha)
  })

  it('Rahu as AK under a seven-graha scheme cannot happen; Rahu is not a candidate there', () => {
    const r = charaKarakas(CK04, S7)
    expect(r.karakamsha?.candidates.map((c) => c.planet)).not.toContain('Ra')
    expect(r.karakamsha?.candidates.length).toBeGreaterThan(0)
  })
})
