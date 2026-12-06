// spec jaimini-misc §9, test vectors T-UP-01..05, T-PL (four 7×8 portion tables), PVR §4.3 worked example.
// Chart-based time upagrahas (C-A, C-B, C-C) are end-to-end in charts.test.ts.
import { describe, expect, it } from 'vitest'
import type { CalcSettings } from '@shared/types'
import { portionLords, sunUpagrahas, timeUpagrahas, upagrahaInstant } from '@engine/jaimini'
import { mergeCalcSettings } from '@engine/settings'
import { arcsec, cpt, lonOf } from './helpers'

const DEF = mergeCalcSettings({})
const AFTER_SA = mergeCalcSettings({ jaimini: { upagraha: { portionLordless: 'afterSaturn' } } })

describe('T-UP Sun-based upagrahas (BPHS 3.61-64)', () => {
  // [#, Sun, Dhuma, Vyatipata, Parivesha, Indrachapa, Upaketu]
  const rows: [string, number, string, string, string, string, string][] = [
    ['UP-01 [PUB-PVR Ex. 6]', cpt('9Sg36'), 'Ar 22°56′', 'Pi 07°04′', 'Vi 07°04′', 'Li 22°56′', 'Sc 09°36′'],
    // PVR's printed Upaketu "19°1′ Sc" is an erratum; the rule gives Sun − 30°.
    ['UP-02 [PUB-PVR Exercise 7]', cpt('13Ta19'), 'Vi 26°39′', 'Li 03°21′', 'Ar 03°21′', 'Pi 26°39′', 'Ar 13°19′'],
    ['UP-03 C-A', lonOf('Cn 27°59′20″'), 'Sg 11°19′20″', 'Cn 18°40′40″', 'Cp 18°40′40″', 'Ge 11°19′20″', 'Ge 27°59′20″'],
    ['UP-04 C-B', lonOf('Ge 00°07′25″'), 'Li 13°27′25″', 'Vi 16°32′35″', 'Pi 16°32′35″', 'Ar 13°27′25″', 'Ta 00°07′25″'],
    ['UP-05 C-C', lonOf('Sg 16°30′57″'), 'Ar 29°50′57″', 'Pi 00°09′03″', 'Vi 00°09′03″', 'Li 29°50′57″', 'Sc 16°30′57″'],
  ]
  it.each(rows)('%s', (_n, sun, dh, vy, pv, ic, uk) => {
    const r = sunUpagrahas(sun)
    expect(arcsec(r.dhuma, lonOf(dh))).toBeLessThan(1)
    expect(arcsec(r.vyatipata, lonOf(vy))).toBeLessThan(1)
    expect(arcsec(r.parivesha, lonOf(pv))).toBeLessThan(1)
    expect(arcsec(r.indrachapa, lonOf(ic))).toBeLessThan(1)
    expect(arcsec(r.upaketu, lonOf(uk))).toBeLessThan(1)
  })

  it('identities over a sweep incl. 0/360: Upaketu = Sun − 30; Dhuma ⟂ Indrachapa and Vyatipata ⟂ Parivesha by 180°', () => {
    for (let i = 0; i <= 3600; i++) {
      const sun = i / 10
      const r = sunUpagrahas(sun)
      for (const v of Object.values(r)) {
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThan(360)
      }
      expect(arcsec(r.upaketu, sun - 30)).toBeLessThan(1e-5)
      expect(arcsec(r.dhuma, r.indrachapa + 180)).toBeLessThan(1e-5)
      expect(arcsec(r.vyatipata, r.parivesha + 180)).toBeLessThan(1e-5)
    }
  })
})

describe('T-PL portion lords (BPHS 3.66-69; PVR Table 10)', () => {
  const t = (rows: string[]): (string | null)[][] => rows.map((r) => r.split(' ').map((x) => (x === '-' ? null : x)))
  const DAY_BPHS = t([
    'Su Mo Ma Me Ju Ve Sa -',
    'Mo Ma Me Ju Ve Sa Su -',
    'Ma Me Ju Ve Sa Su Mo -',
    'Me Ju Ve Sa Su Mo Ma -',
    'Ju Ve Sa Su Mo Ma Me -',
    'Ve Sa Su Mo Ma Me Ju -',
    'Sa Su Mo Ma Me Ju Ve -',
  ])
  const NIGHT_BPHS = t([
    'Ju Ve Sa Su Mo Ma Me -',
    'Ve Sa Su Mo Ma Me Ju -',
    'Sa Su Mo Ma Me Ju Ve -',
    'Su Mo Ma Me Ju Ve Sa -',
    'Mo Ma Me Ju Ve Sa Su -',
    'Ma Me Ju Ve Sa Su Mo -',
    'Me Ju Ve Sa Su Mo Ma -',
  ])
  const DAY_PVR = t([
    'Su Mo Ma Me Ju Ve Sa -',
    'Mo Ma Me Ju Ve Sa - Su',
    'Ma Me Ju Ve Sa - Su Mo',
    'Me Ju Ve Sa - Su Mo Ma',
    'Ju Ve Sa - Su Mo Ma Me',
    'Ve Sa - Su Mo Ma Me Ju',
    'Sa - Su Mo Ma Me Ju Ve',
  ])
  const NIGHT_PVR = t([
    'Ju Ve Sa - Su Mo Ma Me',
    'Ve Sa - Su Mo Ma Me Ju',
    'Sa - Su Mo Ma Me Ju Ve',
    'Su Mo Ma Me Ju Ve Sa -',
    'Mo Ma Me Ju Ve Sa - Su',
    'Ma Me Ju Ve Sa - Su Mo',
    'Me Ju Ve Sa - Su Mo Ma',
  ])
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const cases: [string, boolean, 'bphsEighth' | 'afterSaturn', (string | null)[][]][] = [
    ['bphsEighth day', false, 'bphsEighth', DAY_BPHS],
    ['bphsEighth night', true, 'bphsEighth', NIGHT_BPHS],
    ['afterSaturn day', false, 'afterSaturn', DAY_PVR],
    ['afterSaturn night', true, 'afterSaturn', NIGHT_PVR],
  ]
  for (const [name, night, scheme, table] of cases) {
    it.each(WD.map((w, i) => [w, i] as const))(`${name}: %s`, (_w, i) => {
      expect(portionLords(i, night, scheme)).toEqual(table[i])
    })
  }

  it('both schemes always give the same Saturn portion (Gulika/Mandi unaffected)', () => {
    for (let w = 0; w < 7; w++) {
      for (const night of [false, true]) {
        expect(portionLords(w, night, 'bphsEighth').indexOf('Sa')).toBe(portionLords(w, night, 'afterSaturn').indexOf('Sa'))
      }
    }
  })
})

describe('time-based upagraha instants (BPHS 3.70; PVR §4.3)', () => {
  // Synthetic day: sunrise 06:00, sunset 18:00, next sunrise 06:00 (JD fractions relative to a 0h UT epoch).
  const J0 = 2451544.5
  const h = (x: number): number => J0 + x / 24
  const thu = { sunrise: h(6), sunset: h(18), nextSunrise: h(30), weekday: 4 }

  it('[PUB-PVR §4.3] Thursday night 18:00-06:00: Jupiter part 4th 22:30-24:00, Yamaghantaka at middle 23:15', () => {
    const r = upagrahaInstant(h(23), thu, 'yamaghantaka', DEF)
    expect(r.portion).toBe(4)
    expect(r.night).toBe(true)
    expect((r.instantJdUt - J0) * 24).toBeCloseTo(23.25, 9)
    const s = mergeCalcSettings({ jaimini: { upagraha: { kalaVelaPoint: 'start' } } })
    expect((upagrahaInstant(h(23), thu, 'yamaghantaka', s).instantJdUt - J0) * 24).toBeCloseTo(22.5, 9)
    const e = mergeCalcSettings({ jaimini: { upagraha: { kalaVelaPoint: 'end' } } })
    expect((upagrahaInstant(h(23), thu, 'yamaghantaka', e).instantJdUt - J0) * 24).toBeCloseTo(24, 9)
  })

  it('Gulika start/middle/end, Mandi start by default; Kaala depends on portionLordless', () => {
    // Thursday night (bphsEighth): Mo Ma Me Ju Ve Sa Su -. Saturn = 6th part: 01:30-03:00.
    const t = (s: CalcSettings, k: Parameters<typeof upagrahaInstant>[2]): number => (upagrahaInstant(h(23), thu, k, s).instantJdUt - J0) * 24
    expect(t(DEF, 'gulika')).toBeCloseTo(25.5, 9)
    expect(t(DEF, 'mandi')).toBeCloseTo(25.5, 9)
    expect(t(mergeCalcSettings({ jaimini: { upagraha: { gulikaPoint: 'middle' } } }), 'gulika')).toBeCloseTo(26.25, 9)
    expect(t(mergeCalcSettings({ jaimini: { upagraha: { gulikaPoint: 'end' } } }), 'gulika')).toBeCloseTo(27, 9)
    expect(t(mergeCalcSettings({ jaimini: { upagraha: { mandiPoint: 'middle' } } }), 'mandi')).toBeCloseTo(26.25, 9)
    // Kaala (Su): bphsEighth 7th part middle 03:45; afterSaturn 8th part middle 05:15.
    expect(t(DEF, 'kaala')).toBeCloseTo(27.75, 9)
    expect(t(AFTER_SA, 'kaala')).toBeCloseTo(29.25, 9)
    // Mrityu (Ma) 2nd part, Ardhaprahara (Me) 3rd part, same in both schemes.
    expect(t(DEF, 'mrityu')).toBeCloseTo(20.25, 9)
    expect(t(AFTER_SA, 'mrityu')).toBeCloseTo(20.25, 9)
    expect(t(DEF, 'ardhaprahara')).toBeCloseTo(21.75, 9)
  })

  it('day/night split is half-open: birth exactly at sunset is a night birth', () => {
    expect(upagrahaInstant(h(18), thu, 'gulika', DEF).night).toBe(true)
    expect(upagrahaInstant(h(17.999), thu, 'gulika', DEF).night).toBe(false)
    expect(upagrahaInstant(h(6), thu, 'gulika', DEF).night).toBe(false)
    // Thursday day: Ju Ve Sa ... → Saturn 3rd part 09:00
    expect((upagrahaInstant(h(6), thu, 'gulika', DEF).instantJdUt - J0) * 24).toBeCloseTo(9, 9)
  })

  it('birth outside [sunrise, nextSunrise) is rejected', () => {
    expect(() => upagrahaInstant(h(5.99), thu, 'gulika', DEF)).toThrow(RangeError)
    expect(() => upagrahaInstant(h(30), thu, 'gulika', DEF)).toThrow(RangeError)
  })

  it('timeUpagrahas evaluates the ascendant function at each instant', () => {
    const asc = (jd: number): number => (jd - J0) * 360 // fake: 1 rotation per day
    const r = timeUpagrahas(h(23), thu, asc, DEF)
    expect(r.gulika).toMatchObject({ portion: 6, night: true })
    expect(r.gulika.lon).toBeCloseTo((25.5 / 24) * 360 - 360, 6)
    expect(r.yamaghantaka.lon).toBeCloseTo((23.25 / 24) * 360, 6)
    expect(r.kaala.portion).toBe(7)
  })
})
