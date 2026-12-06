// spec jaimini-misc §8, test vectors T-SL (SL-01..12, Varnada 19 rows × 4 settings, Pranapada 6 rows)
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartWarning } from '@shared/types'
import {
  bhavaLagna,
  ghatiLagna,
  ghatisSince,
  horaLagna,
  pranapada,
  sreeLagna,
  specialLagnasFromInputs,
  varnadaCount,
  varnadaSign,
} from '@engine/jaimini'
import { mergeCalcSettings } from '@engine/settings'
import { arcsec, cpt, lonOf, sg } from './helpers'

const DEF = mergeCalcSettings({})
const G = (dMin: number): number => dMin / 24 // civil24min ghatis (PVR §5.2-5.4)

describe('T-SL Bhava / Hora / Ghati lagnas (BPHS 5.2-8)', () => {
  const S0a = lonOf('Cp 24°17′') // 294°17′
  const S0b = lonOf('Ta 12°11′')
  it.each([
    ['SL-01 HL [PUB-PVR Ex. 8]', () => horaLagna(S0a, G(766)), 'Aq 17°17′'],
    ['SL-02 GL [PUB-PVR Ex. 9]', () => ghatiLagna(S0a, G(766)), 'Vi 21°47′'],
    ['SL-03 BL (PVR Ex. 7 "Pi 10°17′" is an erratum)', () => bhavaLagna(S0a, G(766)), 'Le 05°47′'],
    ['SL-04 HL [PUB-PVR Exercise 8]', () => horaLagna(S0b, G(1252.5)), 'Aq 08°26′'],
    ['SL-05 GL [PUB-PVR Exercise 8]', () => ghatiLagna(S0b, G(1252.5)), 'Vi 17°48′30″'],
    ['SL-08 HL wrap', () => horaLagna(359.5, G(1)), 'Ar 00°00′00″'],
    ['SL-09 GL exactly +30°', () => ghatiLagna(359.5, G(24)), 'Ar 29°30′'],
    ['SL-10 BL 12 signs = full circle', () => bhavaLagna(10, G(1440)), 'Ar 10°00′'],
  ] as const)('%s', (_n, f, exp) => {
    expect(arcsec(f(), lonOf(exp))).toBeLessThan(1)
  })

  it('SL-08 lands exactly on 0 (not 360)', () => {
    expect(horaLagna(359.5, G(1))).toBe(0)
  })

  it('SL-01..03 via specialLagnasFromInputs with explicit instants (Δ = 766 min)', () => {
    const sr = 2451545.0 + (6 * 60 + 37) / 1440 - 0.5
    const r = specialLagnasFromInputs(
      { jdBirth: sr + 766 / 1440, sunrise: sr, nextSunrise: sr + 1, sunAtSunrise: S0a, sunAtBirth: S0a, ascLon: 100, moonLon: 0 },
      DEF,
    )
    expect(r.elapsedMinutes).toBeCloseTo(766, 5)
    expect(r.ghatis).toBeCloseTo(766 / 24, 6)
    expect(arcsec(r.hora ?? NaN, lonOf('Aq 17°17′'))).toBeLessThan(1)
    expect(arcsec(r.ghati ?? NaN, lonOf('Vi 21°47′'))).toBeLessThan(1)
    expect(arcsec(r.bhava ?? NaN, lonOf('Le 05°47′'))).toBeLessThan(1)
  })
})

describe('T-SL Sree lagna (PVR §5.7)', () => {
  it.each([
    ['SL-06 [PUB-PVR Ex. 10]', cpt('13Li06'), cpt('25Vi05'), 'Pi 18°47′'],
    ['SL-07 [PUB-PVR Exercise 10]', cpt('15Le29'), cpt('14Sc19'), 'Cp 12°22′'],
    ['SL-11 boundary f = 0', 120.0, 100.0, 'Cn 10°00′'],
    ['SL-12 mid-Magha', 126.6666666667, 100.0, 'Cp 10°00′'],
  ] as const)('%s', (_n, moon, asc, exp) => {
    expect(arcsec(sreeLagna(moon, asc), lonOf(exp))).toBeLessThan(1)
  })

  it('SL-11 is exactly the lagna at a nakshatra start', () => {
    expect(sreeLagna(120.0, 100.0)).toBe(100)
  })

  it('multiply-first fraction at float64 nakshatra starts (§0.2): 93.33333333333333 → f = 0', () => {
    expect(sreeLagna(93.33333333333333, 50)).toBe(50)
    expect(sreeLagna(186.66666666666666, 50)).toBe(50)
    expect(sreeLagna(360, 50)).toBe(50) // 0/360 wrap
  })
})

describe('T-SL Varnada (BPHS 5.10-13½) — 19 rows × 4 settings', () => {
  // Lagna, HL, signParity+lagnaParity (default), signParity+resultParity, countParity+lagnaParity, countParity+resultParity
  const rows: [string, string, string, string, string, string][] = [
    ['Ar', 'Ar', 'Ta', 'Aq', 'Ta', 'Aq'],
    ['Ar', 'Le', 'Vi', 'Li', 'Vi', 'Li'],
    ['Ar', 'Ta', 'Cp', 'Ge', 'Pi', 'Ar'],
    ['Ta', 'Ta', 'Ge', 'Ge', 'Ge', 'Ge'],
    ['Ta', 'Cn', 'Le', 'Le', 'Le', 'Le'],
    ['Ge', 'Sc', 'Ta', 'Aq', 'Sc', 'Le'],
    ['Cn', 'Aq', 'Aq', 'Aq', 'Le', 'Le'],
    ['Vi', 'Li', 'Ar', 'Ar', 'Aq', 'Aq'],
    ['Li', 'Li', 'Ta', 'Aq', 'Ta', 'Aq'],
    ['Sc', 'Ar', 'Sg', 'Sg', 'Li', 'Li'],
    ['Cp', 'Pi', 'Sg', 'Sg', 'Sg', 'Sg'],
    ['Aq', 'Vi', 'Cn', 'Sg', 'Vi', 'Li'],
    ['Pi', 'Pi', 'Aq', 'Aq', 'Aq', 'Aq'],
    ['Le', 'Sg', 'Ta', 'Aq', 'Ta', 'Aq'],
    ['Ar', 'Pi', 'Pi', 'Ar', 'Ta', 'Aq'],
    ['Ta', 'Aq', 'Ar', 'Ar', 'Ge', 'Ge'],
    ['Cn', 'Li', 'Aq', 'Aq', 'Sg', 'Sg'],
    ['Sg', 'Cn', 'Pi', 'Ar', 'Vi', 'Li'],
    ['Pi', 'Ge', 'Aq', 'Aq', 'Sg', 'Sg'],
  ]
  const settingsFor = (
    addSubBy: CalcSettings['jaimini']['varnada']['addSubBy'],
    finalCountBy: CalcSettings['jaimini']['varnada']['finalCountBy'],
  ): CalcSettings => mergeCalcSettings({ jaimini: { varnada: { addSubBy, finalCountBy } } })
  const SP_LP = settingsFor('signParity', 'lagnaParity')
  const SP_RP = settingsFor('signParity', 'resultParity')
  const CP_LP = settingsFor('countParity', 'lagnaParity')
  const CP_RP = settingsFor('countParity', 'resultParity')

  it('default settings are signParity + lagnaParity', () => {
    expect(DEF.jaimini.varnada).toEqual({ addSubBy: 'signParity', finalCountBy: 'lagnaParity' })
  })

  it.each(rows)('lagna %s, HL %s → %s | %s | %s | %s', (l, h, a, b, c, d) => {
    expect(varnadaSign(sg(l), sg(h), SP_LP)).toBe(sg(a))
    expect(varnadaSign(sg(l), sg(h), DEF)).toBe(sg(a))
    expect(varnadaSign(sg(l), sg(h), SP_RP)).toBe(sg(b))
    expect(varnadaSign(sg(l), sg(h), CP_LP)).toBe(sg(c))
    expect(varnadaSign(sg(l), sg(h), CP_RP)).toBe(sg(d))
  })

  it('cnt(s) is always odd; resultParity always yields an odd-numbered sign (§8.4 arithmetic fact)', () => {
    for (let s = 0; s < 12; s++) expect(varnadaCount(s) % 2).toBe(1)
    expect(varnadaCount(sg('Pi'))).toBe(1)
    expect(varnadaCount(sg('Aq'))).toBe(11)
    expect(varnadaCount(sg('Ta'))).toBe(11)
    expect(varnadaCount(sg('Le'))).toBe(5)
    for (let l = 0; l < 12; l++) for (let h = 0; h < 12; h++) expect(varnadaSign(l, h, SP_RP) % 2).toBe(0)
  })
})

describe('T-SL Pranapada (BPHS 3.71-74)', () => {
  it.each([
    [10.0, 0, 'Ar 10°00′'],
    [40.0, 0, 'Cp 10°00′'],
    [70.0, 0, 'Li 10°00′'],
    [10.0, 6.0, 'Ta 10°00′'],
    [10.0, 3.0, 'Ar 25°00′'],
    [355.0, 7.5, 'Vi 02°30′'],
  ] as const)('Sun %f, Δ %f min → %s', (sun, d, exp) => {
    expect(arcsec(pranapada(sun, G(d)), lonOf(exp))).toBeLessThan(1)
  })

  it('modality boundary: Sun exactly at 30° (Ta, fixed) adds 240', () => {
    expect(pranapada(30, 0)).toBe(270)
    expect(pranapada(29.999999, 0)).toBeCloseTo(29.999999, 9)
  })

  it('sunAt=sunrise uses S0', () => {
    const s = mergeCalcSettings({ jaimini: { pranapada: { sunAt: 'sunrise' } } })
    const r = specialLagnasFromInputs(
      { jdBirth: 2451545.25, sunrise: 2451545.0, nextSunrise: 2451546.0, sunAtSunrise: 10, sunAtBirth: 40, ascLon: 0, moonLon: 0 },
      s,
    )
    const d = (2451545.25 - 2451545.0) * 1440
    expect(r.pranapada).toBeCloseTo(pranapada(10, d / 24), 9)
    const r2 = specialLagnasFromInputs(
      { jdBirth: 2451545.25, sunrise: 2451545.0, nextSunrise: 2451546.0, sunAtSunrise: 10, sunAtBirth: 40, ascLon: 0, moonLon: 0 },
      DEF,
    )
    expect(r2.pranapada).toBeCloseTo(pranapada(40, d / 24), 9)
  })
})

describe('ghati unit and undefined cases', () => {
  it('civil24min: G = Δmin/24; vedicDay: G = Δ/(day/60)', () => {
    expect(ghatisSince(10.5, 10, 11, 'civil24min')).toBeCloseTo(30, 9)
    expect(ghatisSince(10.5, 10, 11.2, 'vedicDay')).toBeCloseTo(0.5 / (1.2 / 60), 9)
    expect(ghatisSince(10.5, 10, null, 'vedicDay')).toBeNull()
    expect(ghatisSince(10.5, 10, null, 'civil24min')).toBeCloseTo(30, 9)
  })

  it('polar (no sunrise): time-dependent lagnas are null with a SUNRISE_POLAR warning; Sree still defined', () => {
    const w: ChartWarning[] = []
    const r = specialLagnasFromInputs(
      { jdBirth: 2451545, sunrise: null, nextSunrise: null, sunAtSunrise: null, sunAtBirth: 280, ascLon: 100, moonLon: 120 },
      DEF,
      w,
    )
    expect(r).toMatchObject({ bhava: null, hora: null, ghati: null, varnadaSign: null, pranapada: null, ghatis: null, sunriseJdUt: null })
    expect(r.sree).toBe(100)
    expect(w.map((x) => x.code)).toEqual(['SUNRISE_POLAR'])
  })

  it('birth before the given sunrise is rejected', () => {
    expect(() =>
      specialLagnasFromInputs(
        { jdBirth: 1, sunrise: 2, nextSunrise: 3, sunAtSunrise: 0, sunAtBirth: 0, ascLon: 0, moonLon: 0 },
        DEF,
      ),
    ).toThrow(RangeError)
  })
})
