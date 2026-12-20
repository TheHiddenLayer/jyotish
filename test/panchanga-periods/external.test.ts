/**
 * Every external vector of plan package E6b (test/fixtures/external/E6b.json, cited in docs/spec/panchanga.md §15–§16
 * as E6B-X) against the engine, with the tolerance each vector states. Expected values are published (Drik Panchang,
 * timeanddate.com, text tables); none is computed with this repository's code.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, JdUt, TimeSpan } from '@shared/types'
import { VARA_LORDS } from '@shared/constants'
import { initEphemeris } from '@engine/ephemeris'
import { SAMVATSARA_NAMES } from '@engine/panchanga'
import {
  AMRITA_GHATI,
  DURMUHURTA_TABLE,
  VARJYAM_GHATI,
  dayMoonEventsIn,
  moonEventSettings,
  natalDayBala,
  vedicDayPanchanga,
  type DayPanchangaFull,
} from '@engine/panchangaPeriods'
import { mergeCalcSettings } from '@engine/settings'
import { E6B, EPHE, divisions, dmin, fullDay, geoOn, jdOfIso, placeOf, settingsOf, vector, type ExternalVector } from './helpers'

beforeAll(() => initEphemeris(EPHE))

// ---------------------------------------------------------------------------------------------------
// Assertion helpers
// ---------------------------------------------------------------------------------------------------

/** |actual − published| ≤ tol minutes. */
function near(actual: JdUt | null | undefined, iso: string, tolMin: number, what: string): void {
  expect(actual, `${what}: expected ${iso}, got none`).not.toBeNull()
  expect(actual, `${what}: expected ${iso}, got none`).not.toBeUndefined()
  const d = dmin(actual as number, jdOfIso(iso))
  expect(Math.abs(d), `${what}: engine − published = ${d.toFixed(3)} min (tolerance ±${tolMin})`).toBeLessThanOrEqual(tolMin)
}

interface IsoSpan {
  start: string
  end: string
}

function nearSpan(actual: TimeSpan | null | undefined, exp: IsoSpan | null, tolMin: number, what: string): void {
  if (exp === null) {
    expect(actual ?? null, `${what}: expected none`).toBeNull()
    return
  }
  expect(actual ?? null, `${what}: expected ${exp.start}–${exp.end}, got none`).not.toBeNull()
  near(actual?.start, exp.start, tolMin, `${what} start`)
  near(actual?.end, exp.end, tolMin, `${what} end`)
}

/** Day/night lengths: ±10 s when |φ| < 35°, else ±60 s (E6B-X DAY tolerance). */
function nearSeconds(actualDays: number | null, expSeconds: number, tolSec: number, what: string): void {
  expect(actualDays, `${what}: expected ${expSeconds} s, got none`).not.toBeNull()
  const d = (actualDays as number) * 86400 - expSeconds
  expect(Math.abs(d), `${what}: engine − published = ${d.toFixed(2)} s (tolerance ±${tolSec})`).toBeLessThanOrEqual(tolSec)
}

/** Drik's karana spellings (E6B-X `limbs.karana[].name`) → the engine's KaranaName (panchanga §6, §15.5 table). */
const DRIK_KARANA: Readonly<Record<string, string>> = {
  Bava: 'Bava',
  Balava: 'Balava',
  Kaulava: 'Kaulava',
  Taitila: 'Taitila',
  Garaja: 'Gara',
  Vanija: 'Vanija',
  Vishti: 'Vishti',
  Shakuni: 'Shakuni',
  Chatushpada: 'Chatushpada',
  Nagava: 'Naga',
  Kinstughna: 'Kimstughna',
}

/**
 * A limb entry printed without an end (the last one on the page) or "upto Full Night" (Drik: it lasts through the
 * night, past the next sunrise) runs past the next sunrise (§9.2 `pastNextSunrise`).
 */
function runsPastNextSunrise(end: string | null): boolean {
  return end === null || end === 'Full Night'
}

/** §15.16: ±2 min for tithi, karana and nakshatra ends, ±3 min for yoga ends. */
const LIMB_TOL = { tithi: 2, nakshatra: 2, yoga: 3, karana: 2 } as const

// ---------------------------------------------------------------------------------------------------
// DAY-* (58 Drik day pages)
// ---------------------------------------------------------------------------------------------------

interface DayExpected {
  vara: number
  sunrise: string
  sunset: string
  dinamanaSeconds: number
  ratrimanaSeconds: number
  rahuKalam: IsoSpan
  yamaganda: IsoSpan
  gulikaKalam: IsoSpan
  abhijit: IsoSpan | null
  periods: {
    durmuhurta: (IsoSpan & { part: 'day' | 'night'; muhurta: number })[]
    nishita: IsoSpan | null
    brahmaMuhurta: IsoSpan | null
    varjyam: (IsoSpan & { nakshatra: number; ghati: number })[]
    amritaKala: (IsoSpan & { nakshatra: number; ghati: number })[]
    bhadra: IsoSpan[]
  }
  moonEvents: { firstRise: string | null; firstSet: string | null }
  limbs: {
    tithi: { name: string; end: string | null; index: number }[]
    nakshatra: { name: string; end: string | null; index: number }[]
    yoga: { name: string; end: string | null; index: number }[]
    karana: { name: string; end: string | null; bhadra: boolean }[]
  }
  kshayaVriddhi: Record<'tithi' | 'nakshatra' | 'yoga', { udaya: number; kshaya: number[]; vriddhi: boolean }>
  kshayaVriddhiNearSunrise: boolean
  /** E6B-X boundary page: a printed karana end equals the printed next sunrise to the minute (see the file comment). */
  karanaNearNextSunrise?: { karana: string; printedEnd: string; notAsserted: string[] }
}

const DAY_VECTORS = E6B.vectors.filter((v) => v.kind === 'dayPanchanga')

function dayOf(v: ExternalVector): { rec: DayPanchangaFull; exp: DayExpected } {
  const date = v.input.date as string
  return { rec: fullDay(date, placeOf(v), settingsOf(v)), exp: v.expected as unknown as DayExpected }
}

describe('E6B-X DAY-* day records against DRIK-DP2 (panchanga §15.1–§15.13)', () => {
  it('holds 58 day vectors (New Delhi 34, Chennai 11, Trondheim 13): at least 10 dates per city, every weekday at each', () => {
    expect(DAY_VECTORS.length).toBe(58)
    const city = (prefix: string): ExternalVector[] => DAY_VECTORS.filter((v) => v.id.startsWith(prefix))
    expect(city('DAY-DEL-').length).toBe(34)
    expect(city('DAY-CHE-').length).toBe(11)
    expect(city('DAY-TRD-').length).toBe(13)
    for (const prefix of ['DAY-DEL-', 'DAY-CHE-', 'DAY-TRD-']) {
      // Plan E6b acceptance: 10 dates per city fully asserted (a boundary page counts only beyond them).
      expect(city(prefix).filter((v) => (v.expected as unknown as DayExpected).karanaNearNextSunrise === undefined).length).toBeGreaterThanOrEqual(10)
      expect(new Set(city(prefix).map((v) => (v.expected as unknown as DayExpected).vara))).toEqual(new Set([0, 1, 2, 3, 4, 5, 6]))
    }
  })

  describe.each(DAY_VECTORS.map((v) => [v.id, v] as const))('%s', (_id, v) => {
    it('vara, sunrise, sunset, dinamana, ratrimana (±1 min; ±10 s / ±60 s)', () => {
      const { rec, exp } = dayOf(v)
      expect(rec.vara?.index).toBe(exp.vara)
      expect(rec.vara?.lord).toBe(VARA_LORDS[exp.vara])
      near(rec.sun.sunrise, exp.sunrise, 1, 'sunrise')
      near(rec.sun.sunset, exp.sunset, 1, 'sunset')
      const tol = Math.abs(placeOf(v).lat) < 35 ? 10 : 60
      nearSeconds(rec.dinamana, exp.dinamanaSeconds, tol, 'dinamana')
      nearSeconds(rec.ratrimana, exp.ratrimanaSeconds, tol, 'ratrimana')
      expect(rec.flags.polarUndefined).toBe(false)
      expect(rec.flags.unavailable).toEqual([])
    })

    it('Rahu kalam, Yamaganda, Gulika kalam, Abhijit (±1 min; Abhijit None on Wednesday)', () => {
      const { rec, exp } = dayOf(v)
      nearSpan(rec.rahuKalam, exp.rahuKalam, 1, 'rahuKalam')
      nearSpan(rec.yamaganda, exp.yamaganda, 1, 'yamaganda')
      nearSpan(rec.gulikaKalam, exp.gulikaKalam, 1, 'gulikaKalam')
      nearSpan(rec.abhijit, exp.abhijit, 1, 'abhijit')
      if (exp.abhijit === null) expect(exp.vara).toBe(3)
    })

    it('durmuhūrta, Niśītha, Brāhma muhūrta (±1 min)', () => {
      const { rec, exp } = dayOf(v)
      const got = rec.periods.durmuhurta
      expect(got.map((d) => [d.part, d.muhurta])).toEqual(exp.periods.durmuhurta.map((d) => [d.part, d.muhurta]))
      exp.periods.durmuhurta.forEach((d, i) => nearSpan(got[i], d, 1, `durmuhurta[${i}] ${d.part} ${d.muhurta}`))
      nearSpan(rec.periods.nishita, exp.periods.nishita, 1, 'nishita')
      nearSpan(rec.periods.brahmaMuhurta, exp.periods.brahmaMuhurta, 1, 'brahmaMuhurta')
    })

    it('varjyam and amrita kala: nakshatra, ghati exact; times ±2 min', () => {
      const { rec, exp } = dayOf(v)
      for (const key of ['varjyam', 'amritaKala'] as const) {
        const got = rec.periods[key]
        expect(got.map((w) => [w.nakshatra, w.ghati]), key).toEqual(exp.periods[key].map((w) => [w.nakshatra, w.ghati]))
        exp.periods[key].forEach((w, i) => nearSpan(got[i], w, 2, `${key}[${i}]`))
      }
    })

    it('Bhadra: ±2 min at karana instants, ±1 min at the sunrise clip', () => {
      const { rec, exp } = dayOf(v)
      if (exp.karanaNearNextSunrise !== undefined) return // asserted in the boundary test below
      const got = rec.periods.bhadra
      expect(got.length).toBe(exp.periods.bhadra.length)
      exp.periods.bhadra.forEach((b, i) => {
        const g = got[i] as TimeSpan
        near(g.start, b.start, g.start === rec.window.start ? 1 : 2, `bhadra[${i}] start`)
        near(g.end, b.end, g.end === rec.window.end ? 1 : 2, `bhadra[${i}] end`)
      })
    })

    it('first moonrise and moonset (±1 min; "No Moonrise"/"No Moonset" exact)', () => {
      const { rec, exp } = dayOf(v)
      const me = rec.moonEvents
      expect(me.moonrise).toBe(me.rises[0] ?? null)
      expect(me.moonset).toBe(me.sets[0] ?? null)
      if (exp.moonEvents.firstRise === null) expect(me.rises).toEqual([])
      else near(me.moonrise, exp.moonEvents.firstRise, 1, 'moonrise')
      if (exp.moonEvents.firstSet === null) expect(me.sets).toEqual([])
      else if (exp.moonEvents.firstSet.startsWith('GRAZING')) {
        // knownDifference: Drik prints "No Moonset"; §15.11 keeps the 41-min grazing set at 07:31 CET Feb 7.
        expect(v.knownDifference).toMatch(/07:31/)
        expect(me.sets.length).toBe(1)
        near(me.sets[0], '2025-02-07T07:31+01:00', 1, 'grazing moonset')
      } else near(me.moonset, exp.moonEvents.firstSet, 1, 'moonset')
    })

    it('limb lists: indices and names exact, ends ±2 min (yoga ±3), the open last entry runs past the next sunrise', () => {
      const { rec, exp } = dayOf(v)
      for (const el of ['tithi', 'nakshatra', 'yoga'] as const) {
        const got = rec[el]
        expect(got.map((e) => e.index), el).toEqual(exp.limbs[el].map((e) => e.index))
        exp.limbs[el].forEach((e, i) => {
          const g = got[i]
          if (runsPastNextSunrise(e.end)) expect(g?.pastNextSunrise, `${el}[${i}] ${e.name} runs past the next sunrise`).toBe(true)
          else near(g?.end, e.end as string, LIMB_TOL[el], `${el}[${i}] ${e.name} end`)
        })
      }
      // A boundary page's karana entries after the boundary karana are asserted in the boundary test below.
      const boundary = exp.karanaNearNextSunrise
      const pub = boundary === undefined ? exp.limbs.karana : exp.limbs.karana.slice(0, exp.limbs.karana.findIndex((e) => e.name === boundary.karana) + 1)
      const k = rec.karana.slice(0, pub.length)
      expect(k.map((e) => e.name)).toEqual(pub.map((e) => DRIK_KARANA[e.name]))
      expect(k.map((e) => e.bhadra)).toEqual(pub.map((e) => e.bhadra))
      expect(rec.karana.every((e) => !e.kshaya)).toBe(true)
      pub.forEach((e, i) => {
        const g = k[i]
        if (runsPastNextSunrise(e.end)) expect(g?.pastNextSunrise, `karana[${i}] ${e.name}`).toBe(true)
        else near(g?.end, e.end as string, LIMB_TOL.karana, `karana[${i}] ${e.name} end`)
      })
    })

    it('udaya, kshaya and vriddhi of tithi, nakshatra, yoga (exact)', () => {
      const { rec, exp } = dayOf(v)
      expect(exp.kshayaVriddhiNearSunrise).toBe(false)
      const kv = exp.kshayaVriddhi
      expect(rec.udayaTithi).toBe(kv.tithi.udaya)
      expect(rec.udayaNakshatra).toBe(kv.nakshatra.udaya)
      expect(rec.udayaYoga).toBe(kv.yoga.udaya)
      expect(rec.tithi.filter((e) => e.kshaya).map((e) => e.index)).toEqual(kv.tithi.kshaya)
      expect(rec.nakshatra.filter((e) => e.kshaya).map((e) => e.index)).toEqual(kv.nakshatra.kshaya)
      expect(rec.yoga.filter((e) => e.kshaya).map((e) => e.index)).toEqual(kv.yoga.kshaya)
      expect(rec.tithiVriddhi).toBe(kv.tithi.vriddhi)
      expect(rec.nakshatraVriddhi).toBe(kv.nakshatra.vriddhi)
      // §9.3: yoga vriddhi ⇔ the sunrise yoga still holds at the next sunrise; the record's PA5 field says the same
      expect(rec.yoga.length === 1 && rec.yoga[0]?.pastNextSunrise === true).toBe(kv.yoga.vriddhi)
      expect(rec.yogaVriddhi).toBe(kv.yoga.vriddhi)
    })
  })

  it('DAY-CHE-2025-01-23 boundary (karanaNearNextSunrise): Vanija ends with the next sunrise; Vishti and its Bhadra lie on either side', () => {
    const v = vector('DAY-CHE-2025-01-23')
    const { rec, exp } = dayOf(v)
    const boundary = exp.karanaNearNextSunrise
    expect(boundary?.karana).toBe('Vanija')
    expect(boundary?.notAsserted.length).toBe(2)
    const i = rec.karana.findIndex((e) => e.name === 'Vanija')
    const vanija = rec.karana[i]
    near(vanija?.end, boundary?.printedEnd ?? '', LIMB_TOL.karana, 'Vanija end')
    const sr1 = rec.sun.nextSunrise as number
    expect(Math.abs(dmin(vanija?.end ?? NaN, sr1))).toBeLessThanOrEqual(LIMB_TOL.karana)
    if (i === rec.karana.length - 1) {
      expect(vanija?.pastNextSunrise).toBe(true)
      expect(rec.periods.bhadra).toEqual([])
    } else {
      expect(rec.karana.slice(i + 1).map((e) => e.name)).toEqual(['Vishti'])
      expect(rec.periods.bhadra).toEqual([{ start: rec.karana[i + 1]?.start, end: sr1 }])
      expect(dmin(sr1, rec.karana[i + 1]?.start ?? NaN)).toBeLessThanOrEqual(2)
    }
  })

  it('DAY-TRD-2025-01-23 lists both moonsets of the day (09:28 Jan 23, 08:53 Jan 24)', () => {
    const v = vector('DAY-TRD-2025-01-23')
    expect(v.note).toMatch(/09:28 Jan 23 and 08:53 Jan 24/)
    const { rec } = dayOf(v)
    expect(rec.moonEvents.sets.length).toBe(2)
    near(rec.moonEvents.sets[0], '2025-01-23T09:28+01:00', 1, 'first moonset')
    near(rec.moonEvents.sets[1], '2025-01-24T08:53+01:00', 1, 'second moonset')
  })

  it('DAY-TRD-2025-02-06 lists both moonrises of the day (08:54 Feb 6, 08:12 Feb 7)', () => {
    const v = vector('DAY-TRD-2025-02-06')
    expect(v.note).toMatch(/08:54 Feb 6 and 08:12 Feb 7/)
    const { rec } = dayOf(v)
    expect(rec.moonEvents.rises.length).toBe(2)
    near(rec.moonEvents.rises[0], '2025-02-06T08:54+01:00', 1, 'first moonrise')
    near(rec.moonEvents.rises[1], '2025-02-07T08:12+01:00', 1, 'second moonrise')
  })
})

// ---------------------------------------------------------------------------------------------------
// CHOG-* and HORA-*
// ---------------------------------------------------------------------------------------------------

interface ChogRow extends IsoSpan {
  name: string
  lord: string
  quality: string
}

describe('E6B-X CHOG-* choghadiya against DRIK-CH2 (panchanga §15.5)', () => {
  const chog = E6B.vectors.filter((v) => v.kind === 'dayPanchanga.choghadiya')
  it('holds 6 vectors', () => expect(chog.length).toBe(6))

  it.each(chog.map((v) => [v.id, v] as const))('%s: names, lords, quality exact; times ±1 min', (_id, v) => {
    const rec = fullDay(v.input.date as string, placeOf(v), settingsOf(v))
    const exp = v.expected as { vara: number; day: ChogRow[]; night: ChogRow[] }
    expect(rec.vara?.index).toBe(exp.vara)
    expect(rec.choghadiya).not.toBeNull()
    for (const half of ['day', 'night'] as const) {
      const got = rec.choghadiya?.[half] ?? []
      expect(got.map((c) => [c.name, c.lord, c.quality]), half).toEqual(exp[half].map((c) => [c.name, c.lord, c.quality]))
      exp[half].forEach((c, i) => nearSpan(got[i], c, 1, `${half}[${i}] ${c.name}`))
    }
    // choghadiyaFollowing = the next day's first day part: the weekday lord of vara + 1.
    expect(rec.choghadiyaFollowing?.lord).toBe(VARA_LORDS[(exp.vara + 1) % 7])
    near(rec.choghadiyaFollowing?.start, (exp.night[7] as ChogRow).end, 1, 'choghadiyaFollowing start')
  })
})

describe('E6B-X HORA-* horas against DRIK-HO2 (panchanga §15.4)', () => {
  const hora = E6B.vectors.filter((v) => v.kind === 'dayPanchanga.horas')
  it('holds 2 vectors', () => expect(hora.length).toBe(2))

  it.each(hora.map((v) => [v.id, v] as const))('%s: 24 lords exact, times ±1 min, horaFollowing lord', (_id, v) => {
    const s = settingsOf(v)
    expect(s.panchanga.hora.system).toBe('unequal')
    const rec = fullDay(v.input.date as string, placeOf(v), s)
    const exp = v.expected as { vara: number; horas: (IsoSpan & { lord: string })[]; horaFollowing: { lord: string } }
    expect(rec.vara?.index).toBe(exp.vara)
    expect(rec.horas.map((h) => h.lord)).toEqual(exp.horas.map((h) => h.lord))
    exp.horas.forEach((h, i) => nearSpan(rec.horas[i], h, 1, `hora ${i + 1} ${h.lord}`))
    expect(rec.horaFollowing?.lord).toBe(exp.horaFollowing.lord)
    near(rec.horaFollowing?.start, (exp.horas[23] as IsoSpan).end, 1, 'horaFollowing start')
  })

  it('HORA-DEL-2025-01-14 horaFollowing equals the first hora of HORA-DEL-2025-01-15', () => {
    const a = vector('HORA-DEL-2025-01-14')
    const b = vector('HORA-DEL-2025-01-15')
    const recA = fullDay('2025-01-14', placeOf(a), settingsOf(a))
    const recB = fullDay('2025-01-15', placeOf(b), settingsOf(b))
    expect((b.expected as { horas: { lord: string }[] }).horas[0]?.lord).toBe(recA.horaFollowing?.lord)
    expect(recA.horaFollowing?.start).toBe(recB.horas[0]?.start)
  })
})

// ---------------------------------------------------------------------------------------------------
// TAB-* and MOON-DEF
// ---------------------------------------------------------------------------------------------------

describe('E6B-X tables (panchanga §15.6, §15.9)', () => {
  it('TAB-VARJ-AMRITA: the two 27-row ghati tables, 4-ghati windows', () => {
    const v = vector('TAB-VARJ-AMRITA')
    const exp = v.expected as { rows: { nakshatra: number; varjyamGhati: number[]; amritaGhati: number[] }[]; windowLengthGhati: number }
    expect(exp.rows.map((r) => r.nakshatra)).toEqual([...Array(27).keys()])
    expect(VARJYAM_GHATI.map((g) => [...g])).toEqual(exp.rows.map((r) => r.varjyamGhati))
    expect(AMRITA_GHATI.map((g) => [...g])).toEqual(exp.rows.map((r) => r.amritaGhati))
    expect(exp.windowLengthGhati).toBe(4)
    // Every window lies inside its nakshatra (g + 4 ≤ 60, §15.9).
    for (const g of [...VARJYAM_GHATI.flat(), ...AMRITA_GHATI.flat()]) expect(g + 4).toBeLessThanOrEqual(60)
  })

  it('TAB-DUR: the durmuhurta table by vara', () => {
    const exp = vector('TAB-DUR').expected as Record<string, [string, number][]>
    const rows = Object.entries(exp).sort(([a], [b]) => Number.parseInt(a, 10) - Number.parseInt(b, 10))
    expect(rows.map(([k]) => Number.parseInt(k, 10))).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(DURMUHURTA_TABLE.map((r) => r.map(([p, k]) => [p, k]))).toEqual(rows.map(([, r]) => r))
  })
})

describe('E6B-X MOON-DEF (panchanga §15.11: topocentric disc centre, no refraction, geopos altitude 0)', () => {
  it('the moon-event settings are hinduGeometric without elevation, whatever core.sunrise says', () => {
    for (const definition of ['hinduGeometric', 'discCentreRefracted', 'upperLimbRefracted'] as const) {
      for (const useElevation of [false, true]) {
        const s = mergeCalcSettings({ core: { sunrise: { definition, useElevation } } })
        const m = moonEventSettings(s).core.sunrise
        expect(m.definition).toBe('hinduGeometric')
        expect(m.useElevation).toBe(false)
        // Nothing but the Moon definition changes.
        expect({ ...moonEventSettings(s), core: { ...moonEventSettings(s).core, sunrise: s.core.sunrise } }).toEqual(s)
      }
    }
  })

  it('the moon events of a day do not depend on core.sunrise.definition or the elevation (New Delhi, Trondheim)', () => {
    const v = vector('MOON-DEF')
    expect(String(v.expected.definition)).toMatch(/SE_BIT_DISC_CENTER\|SE_BIT_NO_REFRACTION/)
    for (const [id, date] of [
      ['DAY-DEL-2025-01-12', '2025-01-12'],
      ['DAY-TRD-2025-02-06', '2025-02-06'],
    ] as const) {
      const place = { ...placeOf(vector(id)), elevation: 500 }
      const base = settingsOf(vector(id))
      const w = divisions(date, placeOf(vector(id)), base).window
      const all = (['hinduGeometric', 'discCentreRefracted', 'upperLimbRefracted'] as const).flatMap((definition) =>
        [false, true].map((useElevation) => {
          const s: CalcSettings = mergeCalcSettings({ core: { sunrise: { definition, useElevation } } })
          return dayMoonEventsIn(w, geoOn(date, place, s), s)
        }),
      )
      for (const m of all) expect(m).toEqual(all[0])
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// POL-* (timeanddate, Tromsø)
// ---------------------------------------------------------------------------------------------------

interface PolExpected {
  sunrise: string | null
  sunset: string | null
  nextSunrise: string | null
  previousSunrise?: string
  previousSunset?: string
  dinamanaSeconds?: number
  DAY: boolean
  NIGHT: boolean
  PREV_NIGHT: boolean
  vara: number | null
  window: [string, string]
  unavailable: string[]
  polarUndefined: boolean
}

describe('E6B-X POL-* polar availability (panchanga §15.0, §16.2; timeanddate Tromsø)', () => {
  const pol = E6B.vectors.filter((v) => v.kind === 'dayPanchanga.availability')
  it('holds 4 vectors', () => expect(pol.length).toBe(4))

  it.each(pol.map((v) => [v.id, v] as const))('%s: events (±3 min), DAY/NIGHT/PREV_NIGHT, vara, W, unavailable', (_id, v) => {
    const date = v.input.date as string
    const place = placeOf(v)
    const s = settingsOf(v)
    const dd = divisions(date, place, s)
    const exp = v.expected as unknown as PolExpected
    const ev = dd.events
    for (const [key, got] of [
      ['sunrise', ev.sunrise],
      ['sunset', ev.sunset],
      ['nextSunrise', ev.nextSunrise],
    ] as const) {
      const e = exp[key]
      if (e === null) expect(got, key).toBeNull()
      else near(got, e, 3, key)
    }
    if (exp.previousSunrise !== undefined) near(ev.previousSunrise, exp.previousSunrise, 3, 'previousSunrise')
    if (exp.previousSunset !== undefined) near(ev.previousSunset, exp.previousSunset, 3, 'previousSunset')
    expect(dd.availability).toEqual({ day: exp.DAY, night: exp.NIGHT, previousNight: exp.PREV_NIGHT })
    expect(dd.vara?.index ?? null).toBe(exp.vara)
    expect(dd.unavailable).toEqual(exp.unavailable)
    expect(dd.polarUndefined).toBe(exp.polarUndefined)
    expect(dd.warning !== null).toBe(exp.polarUndefined)
    if (dd.warning) {
      expect(dd.warning.code).toBe('SUNRISE_POLAR')
      expect(dd.warning.data?.unavailable).toBe(exp.unavailable.join(','))
    }
    if (exp.dinamanaSeconds !== undefined) nearSeconds(dd.dinamana, exp.dinamanaSeconds, 180, 'dinamana')
    // W (§15.0.3), named symbolically by the vector.
    const [ws, we] = exp.window
    if (ws === 'sr0' && we === 'sr1') expect(dd.window).toEqual({ start: ev.sunrise, end: ev.nextSunrise })
    else if (ws === 'sr0' && we === 'sr0 + 1 d') expect(dd.window).toEqual({ start: ev.sunrise, end: (ev.sunrise as number) + 1 })
    else {
      expect(ws).toBe(`local-mean midnight of ${date}`)
      // jd0 = julday(Y, M, D, 0) − k − λ/360 with k = 0 at Tromsø (astro-core §6.2 change 10).
      const [Y, M, D] = date.split('-').map(Number) as [number, number, number]
      const jd0 = Date.UTC(Y, M - 1, D) / 86_400_000 + 2440587.5 - place.lon / 360
      expect(Math.abs(dd.window.start - jd0)).toBeLessThan(1e-9)
      expect(dd.window.end).toBe(dd.window.start + 1)
    }
  })

  it('POL-TRO-2025-11-26 (DAY ∧ ¬NIGHT) keeps the vara, kalams, 15 day muhurtas, 12 day horas, 8 day choghadiya', () => {
    const v = vector('POL-TRO-2025-11-26')
    const dd = divisions('2025-11-26', placeOf(v), settingsOf(v))
    expect(dd.vara?.index).toBe(3)
    expect(dd.rahuKalam).not.toBeNull()
    expect(dd.yamaganda).not.toBeNull()
    expect(dd.gulikaKalam).not.toBeNull()
    expect(dd.abhijit).toBeNull() // Wednesday under the default abhijit.wednesday = none, not unavailable
    expect(dd.muhurtas?.day.length).toBe(15)
    expect(dd.muhurtas?.night).toEqual([])
    expect(dd.horas.length).toBe(12)
    expect(dd.choghadiya?.day.length).toBe(8)
    expect(dd.choghadiya?.night).toEqual([])
    expect(dd.periods.durmuhurta.map((d) => [d.part, d.muhurta])).toEqual([['day', 8]])
    expect(dd.periods.brahmaMuhurta).not.toBeNull()
    expect(dd.periods.nishita).toBeNull()
    expect(dd.horaFollowing).toBeNull()
    expect(dd.choghadiyaFollowing).toBeNull()
    expect(dd.dinamana).not.toBeNull()
    expect(dd.ratrimana).toBeNull()
    expect(dd.lists.tithi.length).toBeGreaterThan(0)
  })

  it('POL-TRO-2025-11-27 (no sunrise) keeps the element lists, following, moon events, varjyam/amrita/bhadra over W', () => {
    const v = vector('POL-TRO-2025-11-27')
    const dd = divisions('2025-11-27', placeOf(v), settingsOf(v))
    expect(dd.vara).toBeNull()
    expect(dd.muhurtas).toBeNull()
    expect(dd.horas).toEqual([])
    // §16.1 (2026-12-09): null when no half is computed, as muhurtas; was { day: [], night: [] }, which a view
    // testing for null drew as an empty Choghaḍiyā panel
    expect(dd.choghadiya).toBeNull()
    expect(dd.missing).toEqual(['sunrise'])
    for (const el of ['tithi', 'nakshatra', 'yoga', 'karana', 'moonRashi'] as const) {
      const l = dd.lists[el]
      expect(l.length, el).toBeGreaterThan(0)
      expect(l[0]?.start).toBeLessThanOrEqual(dd.window.start)
      expect(l[l.length - 1]?.end).toBeGreaterThan(dd.window.end)
    }
    expect(dd.following.tithi.length).toBe(2)
    for (const w of [...dd.periods.varjyam, ...dd.periods.amritaKala]) {
      expect(w.start).toBeGreaterThanOrEqual(dd.window.start)
      expect(w.start).toBeLessThan(dd.window.end)
    }
  })

  it('POL-TRO-2025-05-17 (sunrise, no sunset): vara Saturday and Brāhma muhūrta = [ssP + 13·NP/15, ssP + 14·NP/15)', () => {
    const v = vector('POL-TRO-2025-05-17')
    const dd = divisions('2025-05-17', placeOf(v), settingsOf(v))
    expect(dd.vara).toEqual({ index: 6, lord: 'Sa' })
    expect(dd.missing).toEqual(['sunset', 'nextSunrise'])
    const ssP = dd.events.previousSunset as number
    const sr0 = dd.events.sunrise as number
    near(ssP, '2025-05-17T00:06+02:00', 3, 'ssP')
    expect(Math.abs((sr0 - ssP) * 1440 - 67)).toBeLessThanOrEqual(6) // NP ≈ 67 min (01:13 − 00:06, each ±3 min)
    const NP = sr0 - ssP
    expect(dd.periods.brahmaMuhurta).toEqual({ start: ssP + (13 * NP) / 15, end: ssP + (14 * NP) / 15 })
    expect(dd.periods.durmuhurta).toEqual([])
  })
})

// ---------------------------------------------------------------------------------------------------
// BALA-*
// ---------------------------------------------------------------------------------------------------

interface BalaExpected {
  taraFavourable: { until: string; transitNakshatra: number; favourableJanma: number[] }[]
  chandraFavourableNatalSigns: number[]
  transitMoon: string
}

describe('E6B-X BALA-* tara bala and chandra bala (panchanga §15.12)', () => {
  it.each(['BALA-DEL-2025-01-14', 'BALA-DEL-2025-01-17'])('%s: favourable janma nakshatras and natal Moon signs', (id) => {
    const v = vector(id)
    const date = v.input.date as string
    const s = settingsOf(v)
    const exp = v.expected as unknown as BalaExpected
    const w = divisions(date, placeOf(v), s).window
    const signMatch = /^\S+ \((\d+)\) all day; Ashtama Chandra for \S+ \((\d+)\)$/.exec(exp.transitMoon)
    expect(signMatch, exp.transitMoon).not.toBeNull()
    const transitSign = Number(signMatch?.[1])
    const ashtamaFor = Number(signMatch?.[2])
    for (let janma = 0; janma < 27; janma++) {
      const bala = natalDayBala({ nakshatra: janma, sign: 0 }, w, s)
      expect(bala.tara.map((t) => t.nakshatra)).toEqual(exp.taraFavourable.map((t) => t.transitNakshatra))
      exp.taraFavourable.forEach((t, i) => {
        expect(bala.tara[i]?.favourable, `janma ${janma}, transit ${t.transitNakshatra}`).toBe(t.favourableJanma.includes(janma))
        if (t.until === 'next sunrise') expect(bala.tara[i]?.end).toBe(w.end)
        else near(bala.tara[i]?.end, t.until, 2, `tara span ${i} end`)
      })
    }
    for (let sign = 0; sign < 12; sign++) {
      const bala = natalDayBala({ nakshatra: 0, sign }, w, s)
      expect(bala.chandra.map((c) => c.sign)).toEqual([transitSign])
      expect(bala.chandra[0]?.favourable, `natal sign ${sign}`).toBe(exp.chandraFavourableNatalSigns.includes(sign))
      expect(bala.chandra[0]?.ashtama, `natal sign ${sign}`).toBe(sign === ashtamaFor)
    }
  })

  it('BALA-DEL-SHUKLA: the same six candra houses in Shukla paksha', () => {
    const v = vector('BALA-DEL-SHUKLA')
    const place = placeOf(vector('BALA-DEL-2025-01-14'))
    const s = settingsOf(v)
    const exp = v.expected as Record<string, number[]>
    const keys = Object.keys(exp)
    expect(keys.length).toBe(3)
    for (const key of keys) {
      const m = /^(\d{4}-\d{2}-\d{2}) \(Moon \S+ (\d+)/.exec(key)
      expect(m, key).not.toBeNull()
      const date = m?.[1] as string
      const moonSign = Number(m?.[2])
      const w = divisions(date, place, s).window
      for (let sign = 0; sign < 12; sign++) {
        const c = natalDayBala({ nakshatra: 0, sign }, w, s).chandra
        expect(c[0]?.sign, `${date}`).toBe(moonSign)
        expect(c[0]?.favourable, `${date} natal sign ${sign}`).toBe((exp[key] as number[]).includes(sign))
      }
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// TODAY-DEL-2025-01-15T14:00
// ---------------------------------------------------------------------------------------------------

function currentOf<T extends TimeSpan>(list: readonly T[], t: JdUt): { item: T; index: number } {
  const index = list.findIndex((x) => x.start <= t && t < x.end)
  expect(index, 'no current item').toBeGreaterThanOrEqual(0)
  return { item: list[index] as T, index }
}

describe('E6B-X TODAY-DEL-2025-01-15T14:00 (panchanga §15.13–§15.14, Today panel)', () => {
  const v = vector('TODAY-DEL-2025-01-15T14:00')
  const t = jdOfIso(v.input.instant as string)
  const exp = v.expected
  const today = (): DayPanchangaFull => vedicDayPanchanga(t, placeOf(v), settingsOf(v))

  it('the Hindu day of 14:00 IST is the 2025-01-15 record; vara, sunrise, sunset, lengths', () => {
    const r = today()
    expect(r.date).toBe('2025-01-15')
    expect(r.vara?.index).toBe(3)
    expect([exp.date, exp.vara]).toEqual(['2025-01-15', 3])
    near(r.sun.sunrise, exp.sunrise as string, 1, 'sunrise')
    near(r.sun.sunset, exp.sunset as string, 1, 'sunset')
    nearSeconds(r.dinamana, exp.dinamanaSeconds as number, 10, 'dinamana')
    nearSeconds(r.ratrimana, exp.ratrimanaSeconds as number, 10, 'ratrimana')
    expect(r.window.start <= t && t < r.window.end).toBe(true)
  })

  it('current hora Mercury 13:23–14:16, next Moon 14:16; horaFollowing Jupiter 07:15 Jan 16', () => {
    const r = today()
    const e = exp.hora as { current: IsoSpan & { lord: string }; next: { lord: string; start: string }; horaFollowing: { lord: string; start: string } }
    const { item, index } = currentOf(r.horas, t)
    expect(item.lord).toBe(e.current.lord)
    nearSpan(item, e.current, 1, 'current hora')
    const next = r.horas[index + 1]
    expect(next?.lord).toBe(e.next.lord)
    near(next?.start, e.next.start, 1, 'next hora start')
    expect(r.horaFollowing?.lord).toBe(e.horaFollowing.lord)
    near(r.horaFollowing?.start, e.horaFollowing.start, 1, 'horaFollowing start')
  })

  it('current choghadiya Udveg (unfavourable) 13:50–15:09, next Chal (neutral)', () => {
    const r = today()
    const e = exp.choghadiya as { current: IsoSpan & { name: string; quality: string }; next: { name: string; quality: string } }
    const day = r.choghadiya?.day ?? []
    const { item, index } = currentOf(day, t)
    expect([item.name, item.quality]).toEqual([e.current.name, e.current.quality])
    nearSpan(item, e.current, 1, 'current choghadiya')
    expect([day[index + 1]?.name, day[index + 1]?.quality]).toEqual([e.next.name, e.next.quality])
  })

  it('current tithi 16 (Krishna Dvitiya) 03:21–03:23 Jan 16, next 17', () => {
    const r = today()
    const e = exp.tithi as { current: IsoSpan & { index: number }; next: { index: number } }
    const { item, index } = currentOf(r.tithi, t)
    expect(item.index).toBe(e.current.index)
    nearSpan(item, e.current, 2, 'current tithi')
    const next = r.tithi[index + 1] ?? r.following.tithi[0]
    expect(next?.index).toBe(e.next.index)
  })

  it('current nakshatra Ashlesha (lord Mercury) 10:28–11:16 Jan 16, pada 1 10:28–16:36, pada ends, next Magha', () => {
    const r = today()
    const e = exp.nakshatra as {
      current: IsoSpan & { index: number; lord: string }
      pada: { number: number; since: string; until: string }
      padaEnds: string[]
      next: { index: number }
    }
    const { item, index } = currentOf(r.nakshatra, t)
    expect([item.index, item.lord]).toEqual([e.current.index, e.current.lord])
    nearSpan(item, e.current, 2, 'current nakshatra')
    expect(item.padaEnds.length).toBe(4)
    e.padaEnds.forEach((p, i) => near(item.padaEnds[i], p, 2, `padaEnds[${i}]`))
    expect(item.padaEnds[3]).toBe(item.end)
    // §15.13 current pada: the p with [p == 1 ? e.start : padaEnds[p − 2], padaEnds[p − 1]) containing t.
    const p = item.padaEnds.findIndex((end) => t < end) + 1
    expect(p).toBe(e.pada.number)
    near(p === 1 ? item.start : item.padaEnds[p - 2], e.pada.since, 2, 'pada since')
    near(item.padaEnds[p - 1], e.pada.until, 2, 'pada until')
    const next = r.nakshatra[index + 1] ?? r.following.nakshatra[0]
    expect(next?.index).toBe(e.next.index)
  })

  it('current yoga Priti from the previous yoga end 02:59 to 01:47 Jan 16, next Ayushman', () => {
    const r = today()
    const e = exp.yoga as { current: { index: number; end: string } & Record<string, string | number>; next: { index: number } }
    const { item, index } = currentOf(r.yoga, t)
    expect(item.index).toBe(e.current.index)
    // §15.13: the previous element's end is list[0].start.
    near(r.yoga[0]?.start, e.current['start (= previous yoga Vishkambha end)'] as string, 3, 'previous yoga end')
    near(item.end, e.current.end, 3, 'current yoga end')
    const next = r.yoga[index + 1] ?? r.following.yoga[0]
    expect(next?.index).toBe(e.next.index)
  })

  it('current karana Taitila 03:21–15:17, then Garaja, Vanija, Vishti (Bhadra); no Bhadra today', () => {
    const r = today()
    const e = exp.karana as {
      current: IsoSpan & { name: string; bhadra: boolean }
      then: { name: string; end?: string; bhadra: boolean }[]
      bhadraToday: unknown[]
    }
    const { item, index } = currentOf(r.karana, t)
    expect([item.name, item.bhadra]).toEqual([DRIK_KARANA[e.current.name], e.current.bhadra])
    nearSpan(item, e.current, 2, 'current karana')
    const then = [...r.karana.slice(index + 1), ...r.following.karana].slice(0, e.then.length)
    expect(then.map((k) => [k.name, k.bhadra])).toEqual(e.then.map((k) => [DRIK_KARANA[k.name], k.bhadra]))
    e.then.forEach((k, i) => {
      if (k.end !== undefined) near(then[i]?.end, k.end, 2, `then[${i}] ${k.name} end`)
    })
    expect(r.periods.bhadra).toEqual(e.bhadraToday)
  })

  it('Moon in Karka since 04:19 Jan 14 until 11:16 Jan 16; Sun in Makara', () => {
    const r = today()
    const e = exp.moonSign as { index: number; since: string; until: string }
    const { item } = currentOf(r.moonRashi, t)
    expect(item.index).toBe(e.index)
    near(item.start, e.since, 2, 'Moon sign since')
    near(item.end, e.until, 2, 'Moon sign until')
    expect(r.sunRashi.index).toBe((exp.sunSign as { index: number }).index)
  })

  it('kalas at 14:00: Yamaganda, Gulika, Rahu, durmuhurta passed; Abhijit none; varjyam upcoming', () => {
    const r = today()
    const k = exp['kalas at 14:00'] as Record<string, string>
    const passed = (s: TimeSpan | null | undefined): boolean => s !== null && s !== undefined && s.end <= t
    const pairs: [string, TimeSpan | null | undefined][] = [
      ['yamaganda', r.yamaganda],
      ['gulikaKalam', r.gulikaKalam],
      ['rahuKalam', r.rahuKalam],
      ['durmuhurta', r.periods.durmuhurta[0]],
    ]
    for (const [name, span] of pairs) {
      const key = Object.keys(k).find((x) => x.startsWith(`${name} `)) as string
      expect(k[key]).toBe('passed')
      const m = /(\d{2}:\d{2})–(\d{2}:\d{2})/.exec(key)
      nearSpan(span, { start: `2025-01-15T${m?.[1]}+05:30`, end: `2025-01-15T${m?.[2]}+05:30` }, 1, name)
      expect(passed(span), name).toBe(true)
    }
    expect(r.abhijit).toBeNull()
    expect(r.periods.varjyam.length).toBe(1)
    const vj = r.periods.varjyam[0] as TimeSpan
    expect(vj.start).toBeGreaterThan(t)
    nearSpan(vj, { start: '2025-01-15T23:42+05:30', end: '2025-01-16T01:21+05:30' }, 2, 'varjyam')
  })

  it('calendar: Pausha (amanta) / Magha (purnimanta), Krishna paksha, Hemanta, Uttarayana, Shaka 1946 Krodhi, VS 2081 Pingala, Kali 5125', () => {
    const r = today()
    const c = exp.calendar as Record<string, string | number>
    expect(r.masa?.amanta.name).toBe(9) // 0 = Chaitra … 9 = Pausha
    expect(r.masa?.purnimanta.name).toBe(10) // 10 = Magha
    expect(c.amanta).toBe('Pausha')
    expect(c.purnimanta).toBe('Magha')
    expect(r.paksha).toBe(c.paksha)
    expect(r.ritu).toBe(c['ritu (lunar)'])
    expect(r.ayana).toBe(c['ayana (sidereal)'])
    expect(r.year?.shaka).toBe(c.shaka)
    expect(SAMVATSARA_NAMES[r.year?.samvatsaraSouth ?? -1]).toBe(c.samvatsaraSouth)
    expect(r.year?.vsChaitradi).toBe(c.vsChaitradi)
    expect(SAMVATSARA_NAMES[r.year?.samvatsaraNorth ?? -1]).toBe(c.samvatsaraNorth)
    expect(r.year?.kali).toBe(c.kali)
  })

  it('every instant of the Hindu day gives the same record (§15.14: before sunrise is the previous date)', () => {
    const r = today()
    const place = placeOf(v)
    const s = settingsOf(v)
    const atSunrise = vedicDayPanchanga(r.window.start, place, s)
    expect(atSunrise.date).toBe('2025-01-15')
    const justBefore = vedicDayPanchanga(r.window.start - 1 / 86400, place, s)
    expect(justBefore.date).toBe('2025-01-14')
    const lastSecond = vedicDayPanchanga(r.window.end - 1 / 86400, place, s)
    expect(lastSecond.date).toBe('2025-01-15')
    expect(lastSecond.window).toEqual(r.window)
  })
})
