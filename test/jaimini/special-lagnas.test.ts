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
import { arcsec, cpt, lonOf, sg, vday } from './helpers'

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
    const jdBirth = sr + 766 / 1440
    const day = vday({ sunrise: sr, sunset: sr + 0.5, nextSunrise: sr + 1, weekday: 0 }, jdBirth)
    const r = specialLagnasFromInputs({ jdBirth, day, sunAtSunrise: S0a, sunAtBirth: S0a, ascLon: 100, moonLon: 0 }, DEF)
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
    const day = vday({ sunrise: 2451545.0, sunset: 2451545.5, nextSunrise: 2451546.0, weekday: 6 }, 2451545.25)
    const r = specialLagnasFromInputs({ jdBirth: 2451545.25, day, sunAtSunrise: 10, sunAtBirth: 40, ascLon: 0, moonLon: 0 }, s)
    const d = (2451545.25 - 2451545.0) * 1440
    expect(r.pranapada).toBeCloseTo(pranapada(10, d / 24), 9)
    const r2 = specialLagnasFromInputs({ jdBirth: 2451545.25, day, sunAtSunrise: 10, sunAtBirth: 40, ascLon: 0, moonLon: 0 }, DEF)
    expect(r2.pranapada).toBeCloseTo(pranapada(40, d / 24), 9)
  })

  // §8.6: V = 60·G vighatis in the §8 ghaṭī unit. Vedic day of 0.96 d, birth 0.12 d after sunrise:
  // vedicDay G = 0.12/(0.96/60) = 7.5, V = 450, adv = 900°; Sun 40° (Ta, fixed, +240°) → 40 + 900 + 240 ≡ 100°.
  // civil24min: Δmin = 172.8, G = 7.2, V = 432, adv = 864° → 40 + 864 + 240 ≡ 64°.
  it('vedicDay ghaṭīs: V = 60·G in the same unit (Prāṇapada), and HL = S0 + 12·G', () => {
    const vd = mergeCalcSettings({ jaimini: { specialLagna: { ghatiUnit: 'vedicDay' } } })
    const day = vday({ sunrise: 10, sunset: 10.4, nextSunrise: 10.96, weekday: 2 }, 10.12)
    const inp = { jdBirth: 10.12, day, sunAtSunrise: 39.9, sunAtBirth: 40, ascLon: 0, moonLon: 0 }
    const r = specialLagnasFromInputs(inp, vd)
    expect(r.ghatis).toBeCloseTo(7.5, 9)
    expect(r.pranapada).toBeCloseTo(100, 7)
    expect(r.hora).toBeCloseTo(39.9 + 90, 7)
    const c = specialLagnasFromInputs(inp, DEF)
    expect(c.ghatis).toBeCloseTo(7.2, 9)
    expect(c.pranapada).toBeCloseTo(64, 7)
  })
})

describe('ghati unit and undefined cases', () => {
  it('civil24min: G = Δmin/24; vedicDay: G = Δ/(day/60)', () => {
    expect(ghatisSince(10.5, 10, 11, 'civil24min')).toBeCloseTo(30, 9)
    expect(ghatisSince(10.5, 10, 11.2, 'vedicDay')).toBeCloseTo(0.5 / (1.2 / 60), 9)
    expect(ghatisSince(10.5, 10, null, 'vedicDay')).toBeNull()
    expect(ghatisSince(10.5, 10, null, 'civil24min')).toBeCloseTo(30, 9)
  })

  it('polar (no Vedic day): sunrise-based lagnas null, one SUNRISE_POLAR scope specialLagnas (§8.7); Sree still defined', () => {
    const w: ChartWarning[] = []
    const day = vday({ sunrise: null, sunset: null, nextSunrise: null, weekday: 0 }, 2451545)
    const r = specialLagnasFromInputs({ jdBirth: 2451545, day, sunAtSunrise: null, sunAtBirth: 280, ascLon: 100, moonLon: 120 }, DEF, w)
    expect(r).toEqual({
      sunriseJdUt: null,
      elapsedMinutes: null,
      ghatis: null,
      bhava: null,
      hora: null,
      ghati: null,
      varnadaSign: null,
      sree: 100,
      pranapada: null,
    })
    expect(w).toEqual([
      {
        code: 'SUNRISE_POLAR',
        severity: 'warning',
        message: 'Bhāva, Horā and Ghaṭī Lagnas, Varṇada and Prāṇapada are not computed: this Vedic day has no sunrise at this place.',
        source: 'jaimini-misc §8.7',
        data: { scope: 'specialLagnas', missing: 'sunrise', ghatiUnit: 'civil24min' },
      },
    ])
  })

  // §8.7: the last day before a polar night has a sunrise (and a sunset) but no next sunrise.
  const SR = 2461371.9
  const lastDay = (t: number) => vday({ sunrise: SR, sunset: SR + 0.03, nextSunrise: null, weekday: 5 }, t)
  const inputs = (t: number) => ({ jdBirth: t, day: lastDay(t), sunAtSunrise: 245, sunAtBirth: 245.1, ascLon: 100, moonLon: 120 })

  it('no next sunrise, civil24min: everything is computed (the change of §8.7), no warning', () => {
    const w: ChartWarning[] = []
    const t = SR + 0.1
    const r = specialLagnasFromInputs(inputs(t), DEF, w)
    expect(w).toEqual([])
    expect(r.sunriseJdUt).toBe(SR)
    expect(r.elapsedMinutes).toBeCloseTo(144, 6)
    // JD 2.46e6 resolves ~5e-10 d, so 0.1 d elapsed is exact only to ~1e-8 ghaṭī
    expect(r.ghatis).toBeCloseTo(6, 7)
    expect(r.hora).toBeCloseTo(norm360(245 + 72), 6)
    expect(r.bhava).not.toBeNull()
    expect(r.ghati).not.toBeNull()
    expect(r.varnadaSign).not.toBeNull()
    expect(r.pranapada).not.toBeNull()
  })

  it('no next sunrise, vedicDay ghaṭīs: sunrise and elapsed minutes kept, the rest null, one SUNRISE_POLAR (missing nextSunrise)', () => {
    const w: ChartWarning[] = []
    const s = mergeCalcSettings({ jaimini: { specialLagna: { ghatiUnit: 'vedicDay' } } })
    const t = SR + 0.1
    const r = specialLagnasFromInputs(inputs(t), s, w)
    expect(r).toMatchObject({ sunriseJdUt: SR, ghatis: null, bhava: null, hora: null, ghati: null, varnadaSign: null, pranapada: null, sree: 100 })
    expect(r.elapsedMinutes).toBeCloseTo(144, 6)
    expect(w).toHaveLength(1)
    expect(w[0]).toMatchObject({
      code: 'SUNRISE_POLAR',
      severity: 'warning',
      source: 'jaimini-misc §8.7',
      message: 'Bhāva, Horā and Ghaṭī Lagnas, Varṇada and Prāṇapada are not computed: this Vedic day has no next sunrise at this place.',
      data: { scope: 'specialLagnas', missing: 'nextSunrise', ghatiUnit: 'vedicDay' },
    })
  })

  it('missing events are listed in the order sunrise, sunset, next sunrise, joined with " or "', () => {
    const w: ChartWarning[] = []
    const s = mergeCalcSettings({ jaimini: { specialLagna: { ghatiUnit: 'vedicDay' } } })
    const t = SR + 0.5
    const day = vday({ sunrise: SR, sunset: null, nextSunrise: null, weekday: 1 }, t) // midnight Sun: no sunset either
    specialLagnasFromInputs({ jdBirth: t, day, sunAtSunrise: 80, sunAtBirth: 80.4, ascLon: 100, moonLon: 120 }, s, w)
    expect(w[0]?.data).toEqual({ scope: 'specialLagnas', missing: 'sunset,nextSunrise', ghatiUnit: 'vedicDay' })
    expect(w[0]?.message).toContain('this Vedic day has no sunset or next sunrise at this place.')
    // the same day under civil24min computes everything (no next sunrise is needed)
    const w2: ChartWarning[] = []
    expect(specialLagnasFromInputs({ jdBirth: t, day, sunAtSunrise: 80, sunAtBirth: 80.4, ascLon: 100, moonLon: 120 }, DEF, w2).hora).not.toBeNull()
    expect(w2).toEqual([])
  })

  it('birth before the given sunrise is rejected', () => {
    const day = vday({ sunrise: 2, sunset: 2.5, nextSunrise: 3, weekday: 0 }, 1)
    expect(() => specialLagnasFromInputs({ jdBirth: 1, day, sunAtSunrise: 0, sunAtBirth: 0, ascLon: 0, moonLon: 0 }, DEF)).toThrow(RangeError)
  })
})

function norm360(x: number): number {
  return ((x % 360) + 360) % 360
}
