/**
 * Calendar ayanāṃśa, basis echo and system echo (spec panchanga §1.5, §2.5, §8.1, §14.3; plan E6a, PF E6 items 1 and
 * 3, D5, D5′, D21).
 *
 * - Every external vector of test/fixtures/external/E6a.json (E6A-X) of kind dayPanchanga, birthPanchanga, sankranti
 *   and settings is run here (the topocentric ones in topocentric.test.ts). Expected values are the fixture's
 *   published ones (Drik Panchang, Swiss Ephemeris documentation, the pre-epoch golden), never this engine's output;
 *   the fixture's "contrast" blocks are not used as expected values.
 * - The bit-exact properties P1–P4 of §2.5.3, the note of §2.5.5 (condition, sentences, order, data), the echo
 *   fields of §2.5.4, the defaults of §2.5.7 and the Settings catalogue entry.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { BirthPanchanga, CalcSettings, ChartInput, ChartWarning, DayPanchanga, Place } from '@shared/types'
import { AYANAMSA_MODES } from '@shared/constants'
import { applyKpPreset, DEFAULT_CHANGES, effectiveCalendarAyanamsa, getAt, SELECTABLE_AYANAMSA_MODES } from '@shared/settings'
import { initEphemeris } from '@engine/ephemeris'
import { computeChart } from '@engine/index'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings, upgradeCalcSettings } from '@engine/settings'
import {
  amantaMonth,
  AYANAMSA_DISPLAY_NAMES,
  ayanaAt,
  BIRTH_PANCHANGA_BASIS,
  birthPanchanga,
  calendarAyanamsaNote,
  calendarSettings,
  chartGeoSettings,
  dayPanchanga,
  elementIndexAt,
  elementSpanAt,
  meshaSankranti,
  nextSankranti,
  rituAt,
  sankrantisBetween,
  sankrantiWithin60s,
  yearInfoAt,
  yearStart,
} from '@engine/panchanga'
import { ayanamsaName } from '../../src/renderer/src/model/format'
import { ITEMS as PANCHANGA_SETTING_ITEMS } from '../../src/renderer/src/model/settingsMeta/panchanga'
import { ITEMS as SKY_SETTING_ITEMS } from '../../src/renderer/src/model/settingsMeta/sky'
import { DELHI, EPHE, geoOf, IST, jdAt, TROMSO } from './helpers'

beforeAll(() => initEphemeris(EPHE))

// ---------------------------------------------------------------------------------------------------
// Fixture access
// ---------------------------------------------------------------------------------------------------

interface Vector {
  id: string
  kind: string
  input: Record<string, unknown>
  expected: Record<string, unknown>
  expectedUnderLahiriChart?: Record<string, unknown>
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E6a.json'), 'utf8')) as { vectors: Vector[] }
const vector = (id: string): Vector => {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`E6a.json has no vector ${id}`)
  return v
}

/** A flat {"a.b.c": v} settings patch (the fixture's form) as nested CalcSettings over the defaults. */
function settingsOf(flat: Record<string, unknown>, extra: Record<string, unknown> = {}): CalcSettings {
  const nested: Record<string, unknown> = {}
  for (const [k, v] of Object.entries({ ...flat, ...extra })) {
    const parts = k.split('.')
    let node = nested
    for (const p of parts.slice(0, -1)) node = (node[p] ??= {}) as Record<string, unknown>
    node[parts[parts.length - 1] as string] = v
  }
  return mergeCalcSettings(nested as Parameters<typeof mergeCalcSettings>[0])
}

function placeOf(v: Vector): Place {
  const p = v.input['place'] as Place & { note?: string }
  return { name: p.name, lat: p.lat, lon: p.lon, elevation: p.elevation, tz: p.tz }
}

/** JD (UT) of the leading ISO local time of a fixture string, e.g. "2025-01-14T09:03+05:30 (Drik); …". */
function jdOfIso(s: string): number {
  const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?)([+-]\d{2}:\d{2}|Z)/.exec(s)
  if (!m) throw new Error(`no ISO instant in "${s}"`)
  return Date.parse(`${m[1]}${m[2]}`) / 86_400_000 + 2440587.5
}
const minutes = (a: number, b: number): number => (a - b) * 1440

/** Drik end times are shown to the minute (panchanga §1.4, §17 intro tolerances). */
function expectNearDrik(engine: number, drikIso: string, tolMin: number, what: string): void {
  expect(Math.abs(minutes(engine, jdOfIso(drikIso))), what).toBeLessThanOrEqual(tolMin)
}

/** Saṃkrānti: Drik − engine ∈ [+5, +12] min (panchanga §1.4: Drik uses a mean-Lahiri variant, 7–11 min later). */
function expectSankrantiVsDrik(engine: number, drikIso: string, what: string): void {
  const d = minutes(jdOfIso(drikIso), engine)
  expect(d, what).toBeGreaterThanOrEqual(5)
  expect(d, what).toBeLessThanOrEqual(12)
}

/**
 * Checks a day record against one `expected` block of a dayPanchanga vector. Every key is handled (an unknown key
 * fails), so no expected value is skipped silently. "x (system)" keys recompute the day with that system.
 */
function checkDay(d: DayPanchanga, exp: Record<string, unknown>, recompute: (patch: Record<string, unknown>) => DayPanchanga, what: string): void {
  for (const [key, value] of Object.entries(exp)) {
    const w = `${what} ${key}`
    const sys = /^(ayana|ritu) \((\w+)\)$/.exec(key)
    if (sys) {
      const [, field, system] = sys as unknown as [string, 'ayana' | 'ritu', string]
      const other = recompute({ [`panchanga.${field}.system`]: system })
      expect(other[field], w).toBe(value)
      expect(other[field === 'ayana' ? 'ayanaSystem' : 'rituSystem'], w).toBe(system)
      continue
    }
    switch (key) {
      case 'calendarAyanamsa':
      case 'paksha':
      case 'sunSignAtSunrise':
      case 'moonSignAtSunrise':
      case 'udayaNakshatra':
      case 'udayaYoga':
      case 'ayana':
      case 'ritu':
      case 'ayanaSystem':
      case 'rituSystem':
        expect(d[key], w).toBe(value)
        break
      case 'masa':
      case 'year':
        expect(d[key], w).toMatchObject(value as object)
        break
      case 'sunRashi': {
        const e = value as { index: number; sankrantiToday: string | null }
        expect(d.sunRashi.index, w).toBe(e.index)
        if (e.sankrantiToday === null) expect(d.sunRashi.sankrantiToday, w).toBeNull()
        else expectSankrantiVsDrik(d.sunRashi.sankrantiToday ?? NaN, e.sankrantiToday, w)
        break
      }
      case 'nakshatra[0]':
      case 'yoga[0]':
      case 'moonRashi[0]': {
        const e = value as { index: number; end: string }
        const list = key === 'nakshatra[0]' ? d.nakshatra : key === 'yoga[0]' ? d.yoga : d.moonRashi
        const first = list[0]
        expect(first?.index, w).toBe(e.index)
        expectNearDrik(first?.end ?? NaN, e.end, key === 'yoga[0]' ? 3 : 2, w)
        break
      }
      default:
        throw new Error(`${w}: unhandled expected key`)
    }
  }
}

const withoutNote = (ws: readonly ChartWarning[]): ChartWarning[] => ws.filter((x) => x.code !== 'PANCHANGA_CALENDAR_AYANAMSA')
const notes = (ws: readonly ChartWarning[]): ChartWarning[] => ws.filter((x) => x.code === 'PANCHANGA_CALENDAR_AYANAMSA')

// ---------------------------------------------------------------------------------------------------
// External vectors (E6A-X): the calendar follows calendarAyanamsa, not the chart
// ---------------------------------------------------------------------------------------------------

describe('E6A-X day vectors: the calendar is a Lahiri fact whatever the chart ayanamsa (panchanga §2.5.2, §2.5.3)', () => {
  for (const id of ['CAL-01', 'CAL-02', 'CAL-03', 'CAL-04', 'CAL-05', 'CAL-06']) {
    const v = vector(id)
    const list = v.input['settings'] as Record<string, unknown>[]
    for (const flat of list) {
      it(`${id} ${String(v.input['date'])} under ${JSON.stringify(flat)} equals Drik`, () => {
        const date = v.input['date'] as string
        const d = dayPanchanga(date, placeOf(v), settingsOf(flat))
        checkDay(d, v.expected, (patch) => dayPanchanga(date, placeOf(v), settingsOf(flat, patch)), id)
      })
    }
  }

  it('CAL-02 2021-04-14 starts Śaka 1943 Plava under every selectable chart ayanamsa (plan-fixes E6 tests)', () => {
    const v = vector('CAL-02')
    const year = (v.expected['year'] as Record<string, number>)
    for (const mode of SELECTABLE_AYANAMSA_MODES) {
      const d = dayPanchanga('2021-04-14', placeOf(v), settingsOf({ 'core.ayanamsa.mode': mode }))
      expect(d.year, mode).toMatchObject(year)
      expect(d.masa?.amanta, mode).toMatchObject({ name: 0, adhika: false })
      expect(d.calendarAyanamsa, mode).toBe('LAHIRI')
    }
  })

  const cal07 = vector('CAL-07')
  for (const flat of cal07.input['settings'] as Record<string, unknown>[]) {
    for (const date of cal07.input['dates'] as string[]) {
      it(`CAL-07 ${date} under ${JSON.stringify(flat)}: the 2029 Lahiri adhika Caitra (a KP chart keeps it)`, () => {
        const d = dayPanchanga(date, placeOf(cal07), settingsOf(flat))
        checkDay(d, cal07.expected[date] as Record<string, unknown>, (patch) => dayPanchanga(date, placeOf(cal07), settingsOf(flat, patch)), `CAL-07 ${date}`)
        expect(d.calendarAyanamsa).toBe('LAHIRI')
      })
    }
  }
})

describe('E6A-X AYR-01: ayana and ṛtu per system, with the system echoed (panchanga §14.3)', () => {
  const v = vector('AYR-01')
  const exp = v.expected as { ayana: Record<string, string>; ritu: Record<string, string> }
  for (const flat of v.input['settings'] as Record<string, string>[]) {
    it(JSON.stringify(flat), () => {
      const ayana = flat['panchanga.ayana.system'] as string
      const ritu = flat['panchanga.ritu.system'] as string
      const d = dayPanchanga(v.input['date'] as string, placeOf(v), settingsOf(flat))
      expect(d.ayana).toBe(exp.ayana[ayana])
      expect(d.ritu).toBe(exp.ritu[ritu])
      expect(d.ayanaSystem).toBe(ayana)
      expect(d.rituSystem).toBe(ritu)
      const b = birthPanchanga(jdAt('2025-01-13 12:00', IST), geoOf(DELHI), settingsOf(flat), { year: 2025, month: 1, day: 13 })
      expect([b.ayana, b.ritu, b.ayanaSystem, b.rituSystem]).toEqual([exp.ayana[ayana], exp.ritu[ritu], ayana, ritu])
    })
  }
})

describe('E6A-X BIRTH-01: birth yoga on the calendar basis, the janma limbs on the chart basis (panchanga §2.5.3, §8)', () => {
  const v = vector('BIRTH-01')
  const jd = jdOfIso(v.input['instantUt'] as string)
  const civil = { year: 2025, month: 1, day: 14 }

  it('core RAMAN, calendar LAHIRI: published Lahiri calendar values, RAMAN signs and nakṣatra, the info note', () => {
    const e = v.expected as Record<string, unknown>
    const w: ChartWarning[] = []
    const b = birthPanchanga(jd, geoOf(placeOf(v)), settingsOf(v.input['settings'] as Record<string, unknown>), civil, w)
    expect(jdOfIso(v.input['instantLocal'] as string)).toBe(jd)
    expect(b.calendarAyanamsa).toBe(e['calendarAyanamsa'])
    expect(b.basis).toEqual(e['basis'])
    const ey = e['yoga'] as { index: number; end: string }
    expect(b.yoga.index).toBe(ey.index)
    expectNearDrik(b.yoga.end, ey.end, 3, 'yoga end')
    const et = e['tithi'] as { index: number; end: string }
    expect(b.tithi.index).toBe(et.index)
    expectNearDrik(b.tithi.end, et.end, 2, 'tithi end')
    expect(b.paksha).toBe(e['paksha'])
    expect(b.masa).toMatchObject(e['masa'] as object)
    expect(b.ayana).toBe(e['ayana'])
    expect(b.ritu).toBe(e['ritu'])
    expect(b.year).toMatchObject(e['year'] as object)
    expect(b.moonSign).toBe(e['moonSign'])
    expect({ index: b.nakshatra.index, pada: b.nakshatra.pada }).toEqual(e['nakshatra'])
    expect(b.sunSign).toBe(e['sunSign'])
    expect(w).toHaveLength(1)
    expect(w).toMatchObject(e['warnings'] as object[])
  })

  it('the same instant under LAHIRI for both bases: the Lahiri signs and nakṣatra, no note', () => {
    const e = v.expectedUnderLahiriChart as Record<string, unknown>
    const w: ChartWarning[] = []
    const b = birthPanchanga(jd, geoOf(placeOf(v)), settingsOf(e['settings'] as Record<string, unknown>), civil, w)
    expect(b.moonSign).toBe(e['moonSign'])
    expect({ index: b.nakshatra.index, pada: b.nakshatra.pada }).toEqual(e['nakshatra'])
    expect(b.sunSign).toBe(e['sunSign'])
    expect(b.yoga.index).toBe((e['yoga'] as { index: number }).index)
    expect(w).toEqual(e['warnings'])
  })

  it('through computeChart: the chart planet table agrees with the chart-basis limbs (§2.5.2 "must agree")', () => {
    const settings = settingsOf(v.input['settings'] as Record<string, unknown>)
    const input: ChartInput = {
      name: 'BIRTH-01',
      dateTime: { year: 2025, month: 1, day: 14, hour: 3, minute: 0, second: 0 },
      place: placeOf(v),
      timeMode: 'zone',
    }
    const c = computeChart(input, settings)
    expect(c.panchanga.moonSign).toBe(c.bodies.Mo.sign)
    expect(c.panchanga.sunSign).toBe(c.bodies.Su.sign)
    expect(c.panchanga.nakshatra.index).toBe(c.bodies.Mo.nakshatra.index)
    expect(c.panchanga.nakshatra.pada).toBe(c.bodies.Mo.nakshatra.pada)
    expect(c.panchanga.yoga.index).toBe((v.expected['yoga'] as { index: number }).index)
    expect(notes(c.warnings)).toHaveLength(1)
  })
})

describe('E6A-X SS-01: Sūrya Siddhānta as a calendar ayanamsa is an approximation (panchanga §2.5.6)', () => {
  const v = vector('SS-01')
  it('Lahiri Meṣa saṃkrānti 2025 against Drik (03:30 IST; Drik − engine ∈ [+5, +12] min) on the festival date', () => {
    const t = meshaSankranti(2025, settingsOf({ 'panchanga.calendarAyanamsa': 'LAHIRI' }))
    expectSankrantiVsDrik(t, (v.expected['LAHIRI'] as string), 'Meṣa saṃkrānti')
    const festival = (v.expected['published festival date'] as string).slice(0, 10)
    expect(new Date((t - 2440587.5) * 86_400_000 + 330 * 60_000).toISOString().slice(0, 10)).toBe(festival)
  })

  it('with Sūrya Siddhānta the saṃkrānti leaves the published festival date, and both the label and the note say approximation', () => {
    const ss = settingsOf({ 'panchanga.calendarAyanamsa': 'SURYASIDDHANTA' })
    const t = meshaSankranti(2025, ss)
    const festival = (v.expected['published festival date'] as string).slice(0, 10)
    expect(new Date((t - 2440587.5) * 86_400_000 + 330 * 60_000).toISOString().slice(0, 10)).not.toBe(festival)
    const option = PANCHANGA_SETTING_ITEMS.find((i) => i.technical.key === 'panchanga.calendarAyanamsa')?.options?.find((o) => o.value === 'SURYASIDDHANTA')
    expect(option?.label).toBe('Sūrya Siddhānta (approximation)')
    const sentence4 = "Here the Sūrya Siddhānta ayanāṃśa is an approximation: modern positions with the Sūrya Siddhānta zero point (499 CE), not the Sūrya Siddhānta's own calendar."
    const d = dayPanchanga('2025-04-14', placeOf(v), ss)
    expect(notes(d.warnings)[0]?.message).toContain(sentence4)
    const w: ChartWarning[] = []
    birthPanchanga(jdAt('2025-04-14 12:00', IST), geoOf(DELHI), ss, { year: 2025, month: 4, day: 14 }, w)
    expect(notes(w)[0]?.message).toContain(sentence4)
  })
})

// ---------------------------------------------------------------------------------------------------
// DEF-01 (D21) and P4: defaults, upgrade, and the pre-epoch golden
// ---------------------------------------------------------------------------------------------------

describe('E6A-X DEF-01: LAHIRI for new settings, chart for upgraded ones (panchanga §2.5.7, D21)', () => {
  const epoch0 = (name: string): Record<string, unknown> =>
    (JSON.parse(readFileSync(resolve(`test/fixtures/settings-epoch0-${name}.json`), 'utf8')) as { calc: Record<string, unknown> }).calc
  const upgraded = (calc: Record<string, unknown>): CalcSettings => {
    const { settings, issues } = upgradeCalcSettings(calc)
    expect(issues).toEqual([])
    return settings
  }

  it('fresh defaults: LAHIRI; the KP preset never touches it', () => {
    expect(DEFAULT_CALC_SETTINGS.panchanga.calendarAyanamsa).toBe('LAHIRI')
    const kp = applyKpPreset(DEFAULT_CALC_SETTINGS)
    expect(kp.core.ayanamsa.mode).toBe('KRISHNAMURTI')
    expect(kp.panchanga.calendarAyanamsa).toBe('LAHIRI')
    expect(effectiveCalendarAyanamsa(kp)).toBe('LAHIRI')
  })

  it('every epoch-0 settings file is upgraded to chart, with one pending change chart → LAHIRI citing §2.5', () => {
    for (const name of ['defaults', 'theme', 'custom']) {
      const s = upgraded(epoch0(name))
      expect(s.panchanga.calendarAyanamsa, name).toBe('chart')
      expect(applyKpPreset(s).panchanga.calendarAyanamsa, name).toBe('chart')
    }
    const changes = DEFAULT_CHANGES.filter((c) => c.key === 'panchanga.calendarAyanamsa')
    expect(changes).toHaveLength(1)
    expect(changes[0]).toMatchObject({ scope: 'calc', from: 'chart', to: 'LAHIRI', epoch: 1, source: 'panchanga §2.5' })
  })

  it('the one-time notice names the almanac and the pāda in IAST, as sentence 3 of §2.5.5 does (strings pass)', () => {
    // The rationale is the text the defaults notice shows (DefaultsNotice). राष्ट्रीय पञ्चाङ्ग is Rāṣṭrīya Pañcāṅga in IAST
    // and पाद is pāda; "Drik Panchang" is a website's brand name and stays as it is.
    const rationale = DEFAULT_CHANGES.find((c) => c.key === 'panchanga.calendarAyanamsa')?.rationale ?? ''
    expect(rationale).toContain('the ayan\u0101\u1e43\u015ba of the R\u0101\u1e63\u1e6dr\u012bya Pa\u00f1c\u0101\u1e45ga and Drik Panchang,')
    expect(rationale).toContain('The birth nak\u1e63atra, p\u0101da, Sun sign and Moon sign stay on the chart ayan\u0101\u1e43\u015ba.')
    expect(rationale).not.toMatch(/Rashtriya|\bpada\b/)
  })

  // P4: with 'chart', the birth pañcāṅga of the release before C1 (test/fixtures/settings-epoch0-golden.json; only its
  // three panchanga.sun fields were regenerated, under C51's slow search, from a raw SE script: Port-C ruling C121) is
  // reproduced exactly, including the RAMAN and KP (KRISHNAMURTI + Placidus) settings.
  const golden = JSON.parse(readFileSync(resolve('test/fixtures/settings-epoch0-golden.json'), 'utf8')) as {
    cases: Record<string, { panchanga: Record<string, unknown> }>
  }
  const INPUTS: Readonly<Record<string, ChartInput>> = {
    pune1984: {
      name: 'Pune 1984',
      dateTime: { year: 1984, month: 7, day: 9, hour: 21, minute: 15, second: 0 },
      place: { name: 'Pune', lat: 18.5204, lon: 73.8567, elevation: 560, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    },
    delhi2023: {
      name: 'New Delhi 2023',
      dateTime: { year: 2023, month: 8, day: 1, hour: 12, minute: 0, second: 0 },
      place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    },
  }
  const SETTINGS: Readonly<Record<string, () => CalcSettings>> = {
    theme: () => upgraded(epoch0('theme')),
    custom: () => upgraded(epoch0('custom')),
    themeRaman: () => mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } }, upgraded(epoch0('theme'))),
    themeKp: () => applyKpPreset(upgraded(epoch0('theme'))),
  }
  for (const [name, make] of Object.entries(SETTINGS)) {
    for (const [inputName, input] of Object.entries(INPUTS)) {
      it(`P4 ${name}/${inputName}: calendarAyanamsa 'chart' reproduces the pre-epoch birth pañcāṅga`, () => {
        const settings = make()
        expect(settings.panchanga.calendarAyanamsa).toBe('chart')
        const c = computeChart(structuredClone(input), settings)
        expect(c.panchanga).toMatchObject(golden.cases[`${name}/${inputName}`]?.panchanga ?? { missing: true })
        // The upgraded calendar follows the chart: the note says so whenever that is not Lahiri (§2.5.5 sentence 2).
        expect(notes(c.warnings).map((n) => n.data?.['setting'])).toEqual(c.settings.core.ayanamsa.mode === 'LAHIRI' ? [] : ['chart'])
      })
    }
  }
  it('the golden discriminates: under RAMAN and KP a Lahiri calendar would differ from it', () => {
    const lahiriCal = (s: CalcSettings): CalcSettings => mergeCalcSettings({ panchanga: { calendarAyanamsa: 'LAHIRI' } }, s)
    const raman = computeChart(structuredClone(INPUTS['delhi2023'] as ChartInput), lahiriCal(SETTINGS['themeRaman']?.() ?? DEFAULT_CALC_SETTINGS))
    expect(golden.cases['themeRaman/delhi2023']?.panchanga['masa']).toMatchObject({ amanta: { adhika: false } })
    expect(raman.panchanga.masa.amanta.adhika).toBe(true) // the Lahiri Adhika Śrāvaṇa 2023 (CAL-03)
    const kp = computeChart(structuredClone(INPUTS['pune1984'] as ChartInput), lahiriCal(SETTINGS['themeKp']?.() ?? DEFAULT_CALC_SETTINGS))
    expect(kp.panchanga.yoga.start).not.toBe(getAt(golden.cases['themeKp/pune1984'], 'panchanga.yoga.start'))
  })
})

// ---------------------------------------------------------------------------------------------------
// §2.5.1 resolution and the bit-exact properties P1–P3
// ---------------------------------------------------------------------------------------------------

describe('panchanga §2.5.1 chartGeo and calSettings', () => {
  it('calSettings is chartGeo with the calendar mode; the identity case returns chartGeo; idempotent; one set of USER parameters', () => {
    const s = mergeCalcSettings({ core: { positions: { topocentric: true }, ayanamsa: { mode: 'RAMAN' } } })
    expect(chartGeoSettings(s).core.positions.topocentric).toBe(false)
    expect(calendarSettings(s).core.positions.topocentric).toBe(false)
    expect(calendarSettings(s).core.ayanamsa.mode).toBe('LAHIRI')
    const chart = mergeCalcSettings({ panchanga: { calendarAyanamsa: 'chart' } })
    expect(calendarSettings(chart)).toBe(chart) // geocentric already and calA == chartA: the object itself
    for (const cal of ['chart', 'LAHIRI', 'RAMAN', 'USER'] as const) {
      const x = mergeCalcSettings({ core: { ayanamsa: { mode: 'KRISHNAMURTI' } }, panchanga: { calendarAyanamsa: cal } })
      const once = calendarSettings(x)
      expect(calendarSettings(once).core.ayanamsa).toEqual(once.core.ayanamsa)
      expect(once.core.ayanamsa.mode).toBe(cal === 'chart' ? 'KRISHNAMURTI' : cal)
    }
    const user = mergeCalcSettings({ core: { ayanamsa: { mode: 'LAHIRI', userT0JdTt: 2451545, userAyanT0Deg: 23.5 } }, panchanga: { calendarAyanamsa: 'USER' } })
    expect(calendarSettings(user).core.ayanamsa).toMatchObject({ mode: 'USER', userT0JdTt: 2451545, userAyanT0Deg: 23.5 })
  })
})

/** The ayanamsa-dependent fields of a day record (all on the calendar basis, §2.5.3). */
const dayCalendarFields = (d: DayPanchanga): unknown => ({
  tithi: d.tithi,
  nakshatra: d.nakshatra,
  yoga: d.yoga,
  karana: d.karana,
  moonRashi: d.moonRashi,
  sunRashi: d.sunRashi,
  moonSignAtSunrise: d.moonSignAtSunrise,
  sunSignAtSunrise: d.sunSignAtSunrise,
  udaya: [d.udayaTithi, d.udayaNakshatra, d.udayaYoga, d.tithiVriddhi, d.nakshatraVriddhi],
  masa: d.masa,
  paksha: d.paksha,
  year: d.year,
  ayana: d.ayana,
  ritu: d.ritu,
  nearBoundary: d.flags.nearBoundary,
  calendarAyanamsa: d.calendarAyanamsa,
})
const birthCalendarFields = (b: BirthPanchanga): unknown => ({ yoga: b.yoga, masa: b.masa, year: b.year, ayana: b.ayana, ritu: b.ritu, cal: b.calendarAyanamsa })
const birthChartFields = (b: BirthPanchanga): unknown => ({
  tithi: b.tithi,
  karana: b.karana,
  paksha: b.paksha,
  nakshatra: b.nakshatra,
  moonSign: b.moonSign,
  sunSign: b.sunSign,
  sun: b.sun,
  vara: b.vara,
  dayNight: b.dayNight,
})

// Dates chosen where the bases discriminate: CAL-01 (adhika under RAMAN), CAL-06 (Makara saṃkrānti day), CAL-07.
const DATES = ['2021-03-20', '2025-01-14', '2029-04-20'] as const
const BIRTHS = [jdAt('2021-03-20 12:00', IST), jdAt('2025-01-14 03:00', IST), jdAt('2029-04-14 02:30', IST)] as const
const civilOf = (jd: number): { year: number; month: number; day: number } => {
  const d = new Date((jd - 2440587.5) * 86_400_000 + 330 * 60_000)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
}
const birth = (jd: number, s: CalcSettings, w: ChartWarning[] = []): BirthPanchanga => birthPanchanga(jd, geoOf(DELHI), s, civilOf(jd), w)

describe('panchanga §2.5.3 P1: calendarAyanamsa chart ≡ the chart mode named explicitly (bit-exact)', () => {
  for (const mode of ['LAHIRI', 'RAMAN', 'KRISHNAMURTI', 'SURYASIDDHANTA', 'USER'] as const) {
    it(mode, () => {
      const viaChart = mergeCalcSettings({ core: { ayanamsa: { mode } }, panchanga: { calendarAyanamsa: 'chart' } })
      const named = mergeCalcSettings({ core: { ayanamsa: { mode } }, panchanga: { calendarAyanamsa: mode } })
      for (const date of DATES) {
        const a = dayPanchanga(date, DELHI, viaChart)
        const b = dayPanchanga(date, DELHI, named)
        expect({ ...a, warnings: withoutNote(a.warnings) }, date).toEqual({ ...b, warnings: withoutNote(b.warnings) })
        // The note differs only in what names the setting (§2.5.5 data.setting and sentence 2).
        expect(notes(a.warnings).map((n) => [n.data?.['calendar'], n.data?.['chart']])).toEqual(notes(b.warnings).map((n) => [n.data?.['calendar'], n.data?.['chart']]))
      }
      for (const jd of BIRTHS) {
        const wa: ChartWarning[] = []
        const wb: ChartWarning[] = []
        expect(birth(jd, viaChart, wa)).toEqual(birth(jd, named, wb))
        expect(withoutNote(wa)).toEqual(withoutNote(wb))
      }
    })
  }
})

describe('panchanga §2.5.3 P2: calendar-basis fields depend only on the calendar ayanamsa (bit-exact)', () => {
  for (const cal of ['LAHIRI', 'RAMAN', 'SURYASIDDHANTA'] as const) {
    it(`calendar ${cal}: independent of the chart mode and of topocentric positions`, () => {
      const variants = (['LAHIRI', 'RAMAN', 'KRISHNAMURTI', 'TRUE_CITRA', 'USER'] as const).flatMap((mode) =>
        [false, true].map((topocentric) => mergeCalcSettings({ core: { ayanamsa: { mode }, positions: { topocentric } }, panchanga: { calendarAyanamsa: cal } })),
      )
      const [first, ...rest] = variants as [CalcSettings, ...CalcSettings[]]
      for (const date of DATES) {
        const ref = dayCalendarFields(dayPanchanga(date, DELHI, first))
        for (const s of rest) expect(dayCalendarFields(dayPanchanga(date, DELHI, s)), `${date} ${s.core.ayanamsa.mode} ${s.core.positions.topocentric}`).toEqual(ref)
      }
      for (const jd of BIRTHS) {
        const ref = birthCalendarFields(birth(jd, first))
        for (const s of rest) expect(birthCalendarFields(birth(jd, s)), `${jd} ${s.core.ayanamsa.mode}`).toEqual(ref)
      }
    })
  }

  it('the named calendar functions resolve calSettings whoever calls them; the element functions do not (§2.5.3)', () => {
    const raman = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } } }) // calendar: the fresh default LAHIRI
    // CAL-06, 2025-01-14 07:20 IST. Independent pyswisseph 2.10.03: LAHIRI λS 269.9323° (Dhanu), RAMAN λS 271.3786°
    // (Makara); LAHIRI Makara saṃkrānti 2025-01-14 08:55:41.57 IST, RAMAN 2025-01-12 22:50:27.08 IST (spec §10).
    const t = jdAt('2025-01-14 07:20', IST)
    expect(dayPanchanga('2025-01-14', DELHI, raman).sunRashi.index).toBe(8)
    expect(nextSankranti(t, raman)).toEqual(nextSankranti(t, DEFAULT_CALC_SETTINGS))
    expect(Math.abs(nextSankranti(t, raman).jdUt - jdAt('2025-01-14 08:55:41.57', IST)) * 86400).toBeLessThan(1)
    expect(nextSankranti(t, raman).sign).toBe(9)
    const jan = [jdAt('2025-01-01 00:00', IST), jdAt('2025-02-01 00:00', IST)] as const
    expect(sankrantisBetween(jan[0], jan[1], raman)).toEqual(sankrantisBetween(jan[0], jan[1], DEFAULT_CALC_SETTINGS))
    expect(sankrantisBetween(jan[0], jan[1], raman).map((x) => x.sign)).toEqual([9])
    expect(sankrantiWithin60s(jdAt('2025-01-14 08:55:41.57', IST), raman)).toBe(true)
    expect(sankrantiWithin60s(jdAt('2025-01-12 22:50:27.08', IST), raman)).toBe(false) // the RAMAN instant is not a calendar one
    // The element functions use the ayanāṃśa of the settings they are given, the Sun-rashi element included: the
    // chart basis gives the RAMAN Sun sign (unknown-time §7.2), the calendar basis the LAHIRI one.
    expect(elementIndexAt('sunRashi', t, chartGeoSettings(raman))).toBe(9)
    expect(elementIndexAt('sunRashi', t, calendarSettings(raman))).toBe(8)
    expect(elementSpanAt('sunRashi', t, calendarSettings(raman))).toEqual(elementSpanAt('sunRashi', t, DEFAULT_CALC_SETTINGS))
    const chartSpan = elementSpanAt('sunRashi', t, chartGeoSettings(raman))
    expect(chartSpan.index).toBe(9)
    expect(Math.abs(chartSpan.start - jdAt('2025-01-12 22:50:27.08', IST)) * 86400).toBeLessThan(1)
    // Independent pyswisseph 2.10.03: RAMAN λS = 270.2826° (Makara), LAHIRI 268.8363° (Dhanu) at 2025-01-13 0h UT.
    expect(elementIndexAt('sunRashi', 2460688.5, chartGeoSettings(raman))).toBe(9)
    expect(elementIndexAt('sunRashi', 2460688.5, calendarSettings(raman))).toBe(8)
    expect(amantaMonth(t, raman)).toEqual(amantaMonth(t, DEFAULT_CALC_SETTINGS))
    expect(yearInfoAt(t, raman)).toEqual(yearInfoAt(t, DEFAULT_CALC_SETTINGS))
    expect(yearStart(2021, raman)).toBe(yearStart(2021, DEFAULT_CALC_SETTINGS))
    expect(meshaSankranti(2029, raman)).toBe(meshaSankranti(2029, DEFAULT_CALC_SETTINGS))
    expect(ayanaAt(t, raman)).toBe('dakshinayana')
    expect(rituAt(t, mergeCalcSettings({ panchanga: { ritu: { system: 'solarSidereal' } } }, raman))).toBe('Hemanta')
  })
})

describe('panchanga §2.5.3: an unknown-time chart flags the chart-basis Sun sign (unknown-time §7.2), RAMAN chart', () => {
  // The window is [D 00:00, D+1 00:00) IST at New Delhi (unknown-time UT-3). Independent pyswisseph 2.10.03, λS at
  // 00:00 IST of 2025-01-12 / 13 / 14 / 15: RAMAN 269.0307°, 270.0492°, 271.0675°, 272.0857°; LAHIRI 267.5844°,
  // 268.6029°, 269.6212°, 270.6394°. The RAMAN Sun enters Makara on 01-12 (22:50:27 IST), the LAHIRI Sun on 01-14
  // (08:55:42 IST). The `panchanga.sunSign` row is the chart-basis Sun sign, so it follows RAMAN whatever the calendar.
  const unknown = (day: number): ChartInput => ({
    name: 'unknown time',
    dateTime: { year: 2025, month: 1, day, hour: 12, minute: 0, second: 0 },
    place: DELHI,
    timeMode: 'zone',
    timeKnown: false,
  })
  for (const cal of ['LAHIRI', 'chart'] as const) {
    const s = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } }, panchanga: { calendarAyanamsa: cal } })
    for (const [day, flagged] of [
      [12, true],
      [13, false],
      [14, false],
    ] as const) {
      it(`calendar ${cal}, 2025-01-${day}: panchanga.sunSign ${flagged ? 'is' : 'is not'} indeterminate`, () => {
        const c = computeChart(unknown(day), s)
        expect(c.indeterminate, 'an unknown-time chart lists its indeterminate facts').toBeDefined()
        expect((c.indeterminate ?? []).includes('panchanga.sunSign')).toBe(flagged)
      })
    }
  }
})

describe('panchanga §2.5.3 P3: chart-basis birth fields do not depend on the calendar ayanamsa (bit-exact)', () => {
  it('chart RAMAN, every calendar ayanamsa', () => {
    const at = (cal: CalcSettings['panchanga']['calendarAyanamsa']): CalcSettings =>
      mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } }, panchanga: { calendarAyanamsa: cal } })
    for (const jd of BIRTHS) {
      const ref = birthChartFields(birth(jd, at('chart')))
      for (const cal of ['LAHIRI', 'KRISHNAMURTI', 'SURYASIDDHANTA', 'USER'] as const) expect(birthChartFields(birth(jd, at(cal))), `${jd} ${cal}`).toEqual(ref)
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// §2.5.4 echoes and §2.5.5 note
// ---------------------------------------------------------------------------------------------------

describe('panchanga §2.5.4 echo fields', () => {
  it('always emitted: calendarAyanamsa (never chart), the constant basis, the system echoes; ayanamsaMode is the chart mode', () => {
    for (const [mode, cal] of [
      ['LAHIRI', 'LAHIRI'],
      ['RAMAN', 'LAHIRI'],
      ['RAMAN', 'chart'],
      ['LAHIRI', 'KRISHNAMURTI'],
    ] as const) {
      const s = mergeCalcSettings({ core: { ayanamsa: { mode } }, panchanga: { calendarAyanamsa: cal } })
      const calA = cal === 'chart' ? mode : cal
      const b = birth(BIRTHS[1], s)
      expect(b.calendarAyanamsa).toBe(calA)
      expect(b.basis).toEqual({ nakshatra: 'chart', yoga: 'calendar', moonSign: 'chart', sunSign: 'chart' })
      expect([b.ayanaSystem, b.rituSystem]).toEqual(['sidereal', 'lunar'])
      expect(b.topocentric).toBeNull()
      const d = dayPanchanga('2025-01-14', DELHI, s)
      expect([d.calendarAyanamsa, d.ayanamsaMode, d.ayanaSystem, d.rituSystem]).toEqual([calA, mode, 'sidereal', 'lunar'])
    }
  })

  it('the basis object is a copy of the constant', () => {
    const b = birth(BIRTHS[0], DEFAULT_CALC_SETTINGS)
    expect(b.basis).not.toBe(BIRTH_PANCHANGA_BASIS)
    expect(b.basis).toEqual(BIRTH_PANCHANGA_BASIS)
  })

  it('a polar day carries the echoes too (Tromsø 2025-06-21)', () => {
    const s = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } }, panchanga: { ritu: { system: 'solarTropical' } } })
    const d = dayPanchanga('2025-06-21', TROMSO, s)
    expect(d.flags.polarUndefined).toBe(true)
    expect([d.calendarAyanamsa, d.ayanamsaMode, d.ayanaSystem, d.rituSystem]).toEqual(['LAHIRI', 'RAMAN', 'sidereal', 'solarTropical'])
  })
})

describe('panchanga §2.5.5 note PANCHANGA_CALENDAR_AYANAMSA', () => {
  const S1_BIRTH = (cal: string, chart: string): string =>
    `The calendar elements (lunar month, year, saṃvatsara, saṃkrāntis, sidereal ayana and ṛtu, and the yoga) use ${cal}; the nakṣatra, pāda and the Sun and Moon signs use the chart's ${chart}. The Yogī and Avayogī also use the chart's ${chart}, so they can differ from those of the yoga shown.`
  const S1_DAY = (cal: string, chart: string): string =>
    `This day's nakṣatra, yoga, Sun and Moon signs, saṃkrānti, lunar month, year, saṃvatsara, sidereal ayana and ṛtu use ${cal}, not the chart's ${chart}.`
  const S2 = (chart: string): string => `The calendar follows the chart ayanāṃśa ${chart} (setting "Same as the chart").`
  // strings pass (2026-12-08): the almanac's name in IAST (राष्ट्रीय पञ्चाङ्ग); "Drik Panchang" is a website's brand name and stays
  const S3 = 'The R\u0101\u1e63\u1e6dr\u012bya Pa\u00f1c\u0101\u1e45ga and Drik Panchang use Lahiri, so the lunar month, year and saṃvatsara can differ from theirs.'
  const S4 = "Here the Sūrya Siddhānta ayanāṃśa is an approximation: modern positions with the Sūrya Siddhānta zero point (499 CE), not the Sūrya Siddhānta's own calendar."
  const at = (mode: CalcSettings['core']['ayanamsa']['mode'], cal: CalcSettings['panchanga']['calendarAyanamsa']): CalcSettings =>
    mergeCalcSettings({ core: { ayanamsa: { mode } }, panchanga: { calendarAyanamsa: cal } })

  const CASES: [CalcSettings['core']['ayanamsa']['mode'], CalcSettings['panchanga']['calendarAyanamsa'], string | null, string | null][] = [
    ['LAHIRI', 'LAHIRI', null, null],
    ['LAHIRI', 'chart', null, null],
    ['RAMAN', 'LAHIRI', S1_BIRTH('Lahiri', 'Raman'), S1_DAY('Lahiri', 'Raman')],
    ['RAMAN', 'chart', `${S2('Raman')} ${S3}`, `${S2('Raman')} ${S3}`],
    ['KRISHNAMURTI', 'chart', `${S2('Krishnamurti')} ${S3}`, `${S2('Krishnamurti')} ${S3}`], // an upgraded KP user (§2.5.7)
    ['LAHIRI', 'RAMAN', `${S1_BIRTH('Raman', 'Lahiri')} ${S3}`, `${S1_DAY('Raman', 'Lahiri')} ${S3}`],
    ['RAMAN', 'RAMAN', S3, S3],
    ['LAHIRI', 'SURYASIDDHANTA', `${S1_BIRTH('Sūrya Siddhānta', 'Lahiri')} ${S3} ${S4}`, `${S1_DAY('Sūrya Siddhānta', 'Lahiri')} ${S3} ${S4}`],
    ['SURYASIDDHANTA', 'chart', `${S2('Sūrya Siddhānta')} ${S3} ${S4}`, `${S2('Sūrya Siddhānta')} ${S3} ${S4}`],
    ['USER', 'TRUE_CITRA', `${S1_BIRTH('True Citrā', 'User-defined')} ${S3}`, `${S1_DAY('True Citrā', 'User-defined')} ${S3}`],
    // §2.5.5 table: the chart-list label, "(Western sidereal)" included (astro-core §2.4.2)
    ['FAGAN_BRADLEY', 'chart', `${S2('Fagan-Bradley (Western sidereal)')} ${S3}`, `${S2('Fagan-Bradley (Western sidereal)')} ${S3}`],
    ['FAGAN_BRADLEY', 'LAHIRI', S1_BIRTH('Lahiri', 'Fagan-Bradley (Western sidereal)'), S1_DAY('Lahiri', 'Fagan-Bradley (Western sidereal)')],
  ]
  for (const [mode, cal, birthText, dayText] of CASES) {
    it(`chart ${mode}, setting ${cal}: ${birthText === null ? 'no note' : 'note'}`, () => {
      const s = at(mode, cal)
      const calA = cal === 'chart' ? mode : cal
      for (const [record, text] of [
        ['birth', birthText],
        ['day', dayText],
      ] as const) {
        const n = calendarAyanamsaNote(s, record)
        if (text === null) {
          expect(n).toBeNull()
          continue
        }
        expect(n).toEqual({
          code: 'PANCHANGA_CALENDAR_AYANAMSA',
          severity: 'info',
          message: text,
          source: 'panchanga §2.5',
          data: { calendar: calA, chart: mode, setting: cal },
        })
      }
      const w: ChartWarning[] = []
      birth(BIRTHS[1], s, w)
      expect(notes(w).map((x) => x.message)).toEqual(birthText === null ? [] : [birthText])
      const d = dayPanchanga('2025-01-14', DELHI, s)
      expect(notes(d.warnings).map((x) => x.message)).toEqual(dayText === null ? [] : [dayText])
    })
  }

  it('the day note is the last warning, after the UNVERIFIED setting notes, on polar days too', () => {
    const s = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } }, panchanga: { hora: { system: 'equal60' } } })
    const d = dayPanchanga('2025-01-14', DELHI, s)
    expect(d.warnings.map((x) => x.code)).toEqual(['UNVERIFIED_RULE', 'PANCHANGA_CALENDAR_AYANAMSA'])
    const polar = dayPanchanga('2025-06-21', TROMSO, s)
    expect(polar.warnings.map((x) => x.code)).toEqual(['SUNRISE_POLAR', 'UNVERIFIED_RULE', 'PANCHANGA_CALENDAR_AYANAMSA'])
  })

  it('a polar birth: SUNRISE_POLAR first, then the note', () => {
    const w: ChartWarning[] = []
    const b = birthPanchanga(jdAt('2025-06-21 12:00', 2), geoOf(TROMSO), at('RAMAN', 'LAHIRI'), { year: 2025, month: 6, day: 21 }, w)
    expect(b.vara).toBeNull()
    expect(w.map((x) => x.code)).toEqual(['SUNRISE_POLAR', 'PANCHANGA_CALENDAR_AYANAMSA'])
  })
})

// ---------------------------------------------------------------------------------------------------
// Settings catalogue entry and the display names the note uses
// ---------------------------------------------------------------------------------------------------

/** The chart-ayanāṃśa list of Settings (meta/sky, astro-core §2.4): the labels the §2.5.5 note names modes by. */
const CHART_AYANAMSA_OPTIONS = SKY_SETTING_ITEMS.find((i) => i.technical.key === 'core.ayanamsa.mode')?.options ?? []

describe('Settings: panchanga.calendarAyanamsa (panchanga §2.5.6, §2.5.7)', () => {
  const item = PANCHANGA_SETTING_ITEMS.find((i) => i.technical.key === 'panchanga.calendarAyanamsa')
  it('is active, cites the spec, offers Lahiri (default) first, then chart, then every selectable mode by its display name', () => {
    expect(item?.inactive).toBeUndefined()
    expect(item?.cite).toBe('panchanga §1.5, §2.5')
    const options = item?.options ?? []
    expect(options.map((o) => o.value)).toEqual(['LAHIRI', 'chart', ...SELECTABLE_AYANAMSA_MODES.filter((m) => m !== 'LAHIRI')])
    expect(options[0]?.label).toBe('Lahiri')
    expect(options[1]?.label).toBe('Same as the chart')
    // the label of the same mode in the chart-ayanāṃśa list, plus " (approximation)" for Sūrya Siddhānta (§2.5.6)
    for (const o of options.slice(2)) {
      const chartLabel = CHART_AYANAMSA_OPTIONS.find((c) => c.value === o.value)?.label
      expect(chartLabel, String(o.value)).toBeDefined()
      expect(o.label, String(o.value)).toBe(o.value === 'SURYASIDDHANTA' ? `${chartLabel} (approximation)` : chartLabel)
      expect(o.label, String(o.value)).not.toBe(o.value) // never the raw enum
    }
    expect(options.find((o) => o.value === 'SURYASIDDHANTA')?.label).toBe('Sūrya Siddhānta (approximation)')
    expect(options.find((o) => o.value === 'FAGAN_BRADLEY')?.label).toBe('Fagan-Bradley (Western sidereal)') // astro-core §2.4.2
    expect(options.find((o) => o.value === 'SS_CITRA')?.label).toBe('Sūrya Siddhānta (Citrā)') // §2.5.10 item 1
  })

  it("the note's ayanamsa names are the Settings display names: the chart-list labels (§2.5.5 table)", () => {
    const TABLE: Record<string, string> = {
      LAHIRI: 'Lahiri', LAHIRI_ICRC: 'Lahiri (ICRC)', LAHIRI_1940: 'Lahiri (1940)', LAHIRI_VP285: 'Lahiri (VP285)',
      TRUE_CITRA: 'True Citrā', KRISHNAMURTI: 'Krishnamurti', KRISHNAMURTI_VP291: 'Krishnamurti (VP291)', RAMAN: 'Raman',
      YUKTESHWAR: 'Yukteshwar', TRUE_PUSHYA: 'True Puṣya', TRUE_REVATI: 'True Revatī', SURYASIDDHANTA: 'Sūrya Siddhānta',
      SS_CITRA: 'Sūrya Siddhānta (Citrā)', FAGAN_BRADLEY: 'Fagan-Bradley (Western sidereal)', USHA_SHASHI: 'Usha-Shashi',
      USER: 'User-defined',
    }
    expect(AYANAMSA_DISPLAY_NAMES).toEqual(TABLE)
    for (const m of SELECTABLE_AYANAMSA_MODES) {
      expect(AYANAMSA_DISPLAY_NAMES[m], m).toBe(CHART_AYANAMSA_OPTIONS.find((c) => c.value === m)?.label)
    }
    for (const m of AYANAMSA_MODES) expect(AYANAMSA_DISPLAY_NAMES[m], m).toBe(ayanamsaName(m)) // the shell's chip name
  })
})
