// spec jaimini-misc §9, test vectors T-UP-01..05, T-PL (four 7×8 portion tables), PVR §4.3 worked example, the
// §9.3.1 Kerala ghaṭikā table, §9.3.3 conventions (T-MD MD-11) and §9.4 availability on synthetic Vedic days.
// Chart-based time upagrahas (C-A, C-B, C-C) are end-to-end in charts.test.ts; the published E8 vectors in
// e8-external.test.ts.
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartWarning } from '@shared/types'
import {
  KERALA_GHATI_DAY,
  KERALA_GHATI_NIGHT,
  TIME_UPAGRAHA_KEYS,
  jaiminiSettingWarnings,
  portionLords,
  sunUpagrahas,
  timeUpagrahas,
  upagrahaConventionWarning,
  upagrahaInstant,
  upagrahasFromDay,
} from '@engine/jaimini'
import { mergeCalcSettings } from '@engine/settings'
import { applyUpagrahaPreset } from '@shared/settings/jaimini'
import { arcsec, cpt, lonOf, vday } from './helpers'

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

  it('Gulika start by default, Māndi middle by default (§9.3.3); start/middle/end/table; Kaala depends on portionLordless', () => {
    // Thursday night (bphsEighth): Mo Ma Me Ju Ve Sa Su -. Saturn = 6th part: 01:30-03:00.
    const t = (s: CalcSettings, k: Parameters<typeof upagrahaInstant>[2]): number => (upagrahaInstant(h(23), thu, k, s).instantJdUt - J0) * 24
    expect(t(DEF, 'gulika')).toBeCloseTo(25.5, 9)
    expect(t(DEF, 'mandi')).toBeCloseTo(26.25, 9)
    expect(t(mergeCalcSettings({ jaimini: { upagraha: { gulikaPoint: 'middle' } } }), 'gulika')).toBeCloseTo(26.25, 9)
    expect(t(mergeCalcSettings({ jaimini: { upagraha: { gulikaPoint: 'end' } } }), 'gulika')).toBeCloseTo(27, 9)
    expect(t(mergeCalcSettings({ jaimini: { upagraha: { mandiPoint: 'start' } } }), 'mandi')).toBeCloseTo(25.5, 9)
    expect(t(mergeCalcSettings({ jaimini: { upagraha: { mandiPoint: 'end' } } }), 'mandi')).toBeCloseTo(27, 9)
    // Kerala table, Thursday night: T_NIGHT[4] = 22 ghaṭikās of a 30-ghaṭikā night of 12 h = 8.8 h after 18:00
    // (float64 JD resolution ~5e-10 d ≈ 1e-8 h)
    expect(t(mergeCalcSettings({ jaimini: { upagraha: { mandiPoint: 'keralaGhatiTable' } } }), 'mandi')).toBeCloseTo(26.8, 8)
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

  it('§9.4: a day birth needs no next sunrise; a night birth without one is rejected', () => {
    const last = { ...thu, nextSunrise: null }
    expect(upagrahaInstant(h(10), last, 'gulika', DEF)).toEqual(upagrahaInstant(h(10), thu, 'gulika', DEF))
    expect(() => upagrahaInstant(h(18), last, 'gulika', DEF)).toThrow(RangeError)
    expect(() => upagrahaInstant(h(10), { ...thu, sunset: h(6) }, 'gulika', DEF)).toThrow(RangeError)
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

describe('§9.3.1 Kerala ghaṭikā table (Māndi keralaGhatiTable)', () => {
  const KERALA = mergeCalcSettings({ jaimini: { upagraha: { mandiPoint: 'keralaGhatiTable' } } })
  const J0 = 2451544.5

  it('MD-01: the table and the identity T_NIGHT[w] = T_DAY[(w + 4) mod 7]', () => {
    expect(KERALA_GHATI_DAY).toEqual([26, 22, 18, 14, 10, 6, 2])
    expect(KERALA_GHATI_NIGHT).toEqual([10, 6, 2, 26, 22, 18, 14])
    for (let w = 0; w < 7; w++) expect(KERALA_GHATI_NIGHT[w]).toBe(KERALA_GHATI_DAY[(w + 4) % 7])
  })

  // spec §9.3.1 "Where the table falls": f = (3.5 − 0.25·w′)/3.75 of Saturn's portion, w′ = w by day, (w+4) mod 7 by night
  const cases: [number, boolean, 'bphsEighth' | 'afterSaturn'][] = []
  for (let w = 0; w < 7; w++) for (const night of [false, true]) for (const pl of ['bphsEighth', 'afterSaturn'] as const) cases.push([w, night, pl])
  it.each(cases)('weekday %i night=%s %s: strictly inside Saturn\'s portion at the proved fraction, portion = Saturn\'s', (w, night, pl) => {
    // an unequal day and night (13 h 10 m and 10 h 50 m) so that the scaling is exercised
    const day = { sunrise: J0 + 6 / 24, sunset: J0 + (19 + 10 / 60) / 24, nextSunrise: J0 + 30 / 24, weekday: w }
    const t = night ? J0 + 23 / 24 : J0 + 12 / 24
    const s = mergeCalcSettings({ jaimini: { upagraha: { mandiPoint: 'keralaGhatiTable', portionLordless: pl } } })
    const m = upagrahaInstant(t, day, 'mandi', s)
    const g = upagrahaInstant(t, day, 'gulika', s) // start of Saturn's portion
    const e = upagrahaInstant(t, day, 'gulika', mergeCalcSettings({ jaimini: { upagraha: { gulikaPoint: 'end', portionLordless: pl } } }))
    expect(m.night).toBe(night)
    expect(m.portion).toBe(g.portion)
    const wp = night ? (w + 4) % 7 : w
    expect(g.portion).toBe(7 - wp) // Saturn's 0-based index 6 − w′ under both schemes
    // differences of JDs near 2.45e6 (resolution ~5e-10 d) over a ~0.07 d portion: ~1e-8 relative
    const f = (m.instantJdUt - g.instantJdUt) / (e.instantJdUt - g.instantJdUt)
    expect(f).toBeCloseTo((3.5 - 0.25 * wp) / 3.75, 7)
    expect(f).toBeGreaterThan(0.5)
    expect(f).toBeLessThan(1)
    // and it is exactly start + T·(end − start)/30
    const [a, b] = night ? [day.sunset, day.nextSunrise] : [day.sunrise, day.sunset]
    const T = (night ? KERALA_GHATI_NIGHT : KERALA_GHATI_DAY)[w] ?? NaN
    expect(m.instantJdUt).toBe(a + (T * (b - a)) / 30)
  })

  it('the table is Māndi only: Gulika and the others ignore mandiPoint', () => {
    const day = { sunrise: J0 + 0.25, sunset: J0 + 0.75, nextSunrise: J0 + 1.25, weekday: 3 }
    for (const k of TIME_UPAGRAHA_KEYS.filter((x) => x !== 'mandi')) {
      expect(upagrahaInstant(J0 + 0.5, day, k, KERALA)).toEqual(upagrahaInstant(J0 + 0.5, day, k, DEF))
    }
  })
})

describe('§9.3.3 conventions and §9.4 availability (upagrahasFromDay, synthetic Vedic days)', () => {
  const J0 = 2451544.5
  const SR = J0 + 6 / 24
  const SS = J0 + 18 / 24
  const NSR = J0 + 30 / 24
  const asc = (jd: number): number => (jd - J0) * 360
  const run = (t: number, day: ReturnType<typeof vday>, s: CalcSettings = DEF) => {
    const w: ChartWarning[] = []
    const r = upagrahasFromDay(t, day, asc, 100, s, w)
    return { r, w }
  }
  const timeNull = (r: ReturnType<typeof upagrahasFromDay>): void => {
    for (const k of TIME_UPAGRAHA_KEYS) expect(r[k]).toBeNull()
  }
  const sunOk = (r: ReturnType<typeof upagrahasFromDay>): void => {
    expect(r).toMatchObject(sunUpagrahas(100))
  }

  it('MD-11: gulikaEqualsMandi and UPAGRAHA_CONVENTION for the defaults, the presets and the custom pairs', () => {
    const day = vday({ sunrise: SR, sunset: SS, nextSunrise: NSR, weekday: 4 }, J0 + 0.5)
    const rows: [CalcSettings, boolean, Record<string, unknown> | null, string[]][] = [
      [DEF, false, { gulikaPoint: 'start', mandiPoint: 'middle', preset: 'jhora' }, []],
      [applyUpagrahaPreset(DEF, 'bphsSynonym'), true, null, []],
      [applyUpagrahaPreset(DEF, 'pvrBook'), false, { gulikaPoint: 'middle', mandiPoint: 'start', preset: 'pvrBook' }, []],
      [mergeCalcSettings({ jaimini: { upagraha: { mandiPoint: 'keralaGhatiTable' } } }), false, { gulikaPoint: 'start', mandiPoint: 'keralaGhatiTable', preset: null }, []],
      [mergeCalcSettings({ jaimini: { upagraha: { mandiPoint: 'end' } } }), false, { gulikaPoint: 'start', mandiPoint: 'end', preset: null }, ['UNVERIFIED_RULE']],
    ]
    for (const [s, eq, data, settingCodes] of rows) {
      const { r, w } = run(J0 + 0.5, day, s)
      expect(r.gulikaEqualsMandi).toBe(eq)
      if (eq) expect(r.mandi).toEqual(r.gulika) // same lord, same formula: identical bit for bit
      else expect(r.mandi?.lon).not.toBe(r.gulika?.lon)
      expect(w.map((x) => x.data)).toEqual(data === null ? [] : [data])
      expect(w.every((x) => x.code === 'UPAGRAHA_CONVENTION' && x.severity === 'info' && x.source === 'jaimini-misc §9.3')).toBe(true)
      expect(jaiminiSettingWarnings(s).map((x) => x.code)).toEqual(settingCodes)
    }
  })

  it('UPAGRAHA_CONVENTION messages (§9.3.3 table)', () => {
    expect(upagrahaConventionWarning(DEF).message).toBe(
      "Gulika: rising degree at the start of Saturn's part (BPHS 3.70). Māndi: rising degree at the middle of Saturn's part (Jagannātha Horā convention, per secondary sources).",
    )
    expect(upagrahaConventionWarning(applyUpagrahaPreset(DEF, 'pvrBook')).message).toBe(
      "Gulika: rising degree at the middle of Saturn's part (PVR §4.3). Māndi: rising degree at the start of Saturn's part (PVR §4.3).",
    )
    expect(upagrahaConventionWarning(mergeCalcSettings({ jaimini: { upagraha: { gulikaPoint: 'end', mandiPoint: 'keralaGhatiTable' } } })).message).toBe(
      "Gulika: rising degree at the end of Saturn's part (Praśna Mārga, Raman's notes). Māndi: rising degree at the Kerala ghaṭikā-table time (Phaladīpikā 25.2; Praśna Mārga).",
    )
    expect(upagrahaConventionWarning(mergeCalcSettings({ jaimini: { upagraha: { mandiPoint: 'end' } } })).message).toBe(
      "Gulika: rising degree at the start of Saturn's part (BPHS 3.70). Māndi: rising degree at the end of Saturn's part (no source located).",
    )
  })

  it('ordinary day and night births: the six are defined and equal timeUpagrahas', () => {
    for (const t of [J0 + 0.5, J0 + 0.9]) {
      const day = vday({ sunrise: SR, sunset: SS, nextSunrise: NSR, weekday: 2 }, t)
      const { r, w } = run(t, day)
      const ref = timeUpagrahas(t, { sunrise: SR, sunset: SS, nextSunrise: NSR, weekday: 2 }, asc, DEF)
      for (const k of TIME_UPAGRAHA_KEYS) expect(r[k]).toEqual(ref[k])
      sunOk(r)
      expect(w.map((x) => x.code)).toEqual(['UPAGRAHA_CONVENTION'])
    }
  })

  it('last day before a polar night (no next sunrise): a day birth gets all six (the §9.4 change), no SUNRISE_POLAR', () => {
    const day = vday({ sunrise: SR, sunset: SS, nextSunrise: null, weekday: 5 }, J0 + 0.5)
    const { r, w } = run(J0 + 0.5, day)
    expect(r.gulika).toMatchObject({ portion: 2, night: false }) // Friday day: Ve Sa ...
    for (const k of TIME_UPAGRAHA_KEYS) expect(r[k]).not.toBeNull()
    expect(w.map((x) => x.code)).toEqual(['UPAGRAHA_CONVENTION'])
  })

  it('the same day after sunset: the six are null, one SUNRISE_POLAR (missing nextSunrise, period night), no convention', () => {
    const day = vday({ sunrise: SR, sunset: SS, nextSunrise: null, weekday: 5 }, J0 + 0.8)
    const { r, w } = run(J0 + 0.8, day)
    timeNull(r)
    sunOk(r)
    expect(r.gulikaEqualsMandi).toBe(false)
    expect(w).toEqual([
      {
        code: 'SUNRISE_POLAR',
        severity: 'warning',
        message: 'Gulika, Māndi, Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka are not computed: this Vedic day has no next sunrise at this place.',
        source: 'jaimini-misc §9.4',
        data: { scope: 'upagrahas', missing: 'nextSunrise', period: 'night' },
      },
    ])
  })

  it('a birth exactly at sunset is a night birth (half-open day)', () => {
    const day = vday({ sunrise: SR, sunset: SS, nextSunrise: null, weekday: 5 }, SS)
    expect(run(SS, day).w[0]?.data).toEqual({ scope: 'upagrahas', missing: 'nextSunrise', period: 'night' })
    const day2 = vday({ sunrise: SR, sunset: SS, nextSunrise: NSR, weekday: 5 }, SS)
    expect(run(SS, day2).r.gulika?.night).toBe(true)
  })

  it('midnight Sun (sunrise, no sunset): null, period null, missing sunset,nextSunrise', () => {
    const day = vday({ sunrise: SR, sunset: null, nextSunrise: null, weekday: 0 }, J0 + 0.5)
    const { r, w } = run(J0 + 0.5, day)
    timeNull(r)
    expect(w.map((x) => [x.data, x.message])).toEqual([
      [
        { scope: 'upagrahas', missing: 'sunset,nextSunrise', period: null },
        'Gulika, Māndi, Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka are not computed: this Vedic day has no sunset or next sunrise at this place.',
      ],
    ])
  })

  it('no Vedic day (polar night): null, missing sunrise, period null; gulikaEqualsMandi still reported', () => {
    const day = vday({ sunrise: null, sunset: null, nextSunrise: null, weekday: 0 }, J0 + 0.5)
    for (const [s, eq] of [
      [DEF, false],
      [applyUpagrahaPreset(DEF, 'bphsSynonym'), true],
    ] as const) {
      const { r, w } = run(J0 + 0.5, day, s)
      timeNull(r)
      sunOk(r)
      expect(r.gulikaEqualsMandi).toBe(eq)
      expect(w.map((x) => x.data)).toEqual([{ scope: 'upagrahas', missing: 'sunrise', period: null }])
    }
  })
})
