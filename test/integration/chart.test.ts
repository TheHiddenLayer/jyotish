/**
 * computeChart integration (src/engine/chart.ts): the composition feeds every module the same chart quantities,
 * is deterministic, never resolves an ambiguous / nonexistent time silently (astro-core §4.3), degrades to explicit
 * nulls + SUNRISE_POLAR warnings when the Sun does not rise (astro-core §6.2), and validates its settings.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, DeepPartial } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { computeChart, computeChartForInstant, DEFAULT_CALC_SETTINGS, initEphemeris, mergeCalcSettings, sweDeltaTSeconds, wallTimeAt } from '@engine/index'
import { vargaSign } from '@engine/vargas'
import { nakshatraOf } from '@engine/math'

// Module scope (not beforeAll): describe bodies below compute charts at collection time.
initEphemeris(resolve('resources/ephe'))

const DELHI: ChartInput = {
  name: 'Delhi 2000',
  dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

const S = (patch: DeepPartial<CalcSettings>): CalcSettings => mergeCalcSettings(patch)

describe('computeChart composition', () => {
  const c = computeChart(DELHI, DEFAULT_CALC_SETTINGS)

  it('resolves the IANA time (astro-core §4.1) and records it', () => {
    expect(c.time.status).toBe('ok')
    expect(c.time.offsetMinutes).toBe(330)
    expect(c.time.offsetSource).toBe('iana')
    // 2000-01-01 12:00 UTC = JD 2451545.0 (UT1 differs from UTC by < 1 s)
    expect(Math.abs(c.time.jdUt - 2451545.0)).toBeLessThan(1 / 86400)
    expect(c.time.jdTt - c.time.jdUt).toBeCloseTo((c.time.deltaTSeconds ?? NaN) / 86400, 12)
  })

  it('meta: SE version, SWIEPH flag (astro-core §1.3), geocentric', () => {
    expect(c.meta.sweVersion).toMatch(/^2\.10/)
    expect(c.meta.ephemerisFlag & 2).toBe(2) // SEFLG_SWIEPH
    expect(c.meta.topocentric).toBe(false)
  })

  it('all modules see the same longitudes', () => {
    // vargas §1.4: D1 sign of every point = its sign; D9 matches a direct vargaSign evaluation
    for (const p of PLANET_IDS) {
      expect(c.vargas.charts.D1?.positions[p]?.sign).toBe(c.bodies[p].sign)
      expect(c.vargas.charts.D9?.positions[p]?.sign).toBe(vargaSign(c.bodies[p].lon, 'D9', DEFAULT_CALC_SETTINGS))
    }
    expect(c.vargas.charts.D1?.lagnaSign).toBe(c.lagna.sign)
    // panchanga §4: birth nakshatra = Moon's nakshatra
    expect(c.panchanga.nakshatra.index).toBe(c.bodies.Mo.nakshatra.index)
    expect(c.panchanga.moonSign).toBe(c.bodies.Mo.sign)
    // dashas §2.2: vimshottari seed is the Moon
    expect(c.dashas.vimshottari.seedLon).toBe(c.bodies.Mo.lon)
    // astro-core §5.2: whole-sign house of the lagna is 1
    expect(c.houses.houseOf.As).toBe(1)
    // jaimini-misc §10.2: the Moon's tara is Janma (count 1)
    expect(c.tara.Mo.count).toBe(1)
    // strength §A3: SAV total 337 (BPHS table)
    expect(c.ashtakavarga.sav.reduce((a, b) => a + b, 0)).toBe(337)
    expect(c.ashtakavarga.invariantsOk).toBe(true)
    // dignity consumes ephemeris combustion unchanged (astro-core §7.2)
    for (const p of PLANET_IDS) expect(c.dignity.combustion[p].distanceDeg).toBeGreaterThanOrEqual(0)
    expect(c.strength.shadbala).not.toBeNull()
    for (const p of SEVEN_PLANET_IDS) expect(Number.isFinite(c.strength.shadbala?.[p].total ?? NaN)).toBe(true)
  })

  it('special points are mapped into the vargas (vargas §1.4)', () => {
    const d9 = c.vargas.charts.D9?.positions
    for (const code of ['HL', 'GL', 'BL', 'SL', 'PP', 'Md', 'Gk', 'Dh', 'Vy', 'Pv', 'IC', 'UK', 'Kl', 'Mr', 'Ap', 'Yg'] as const) {
      expect(d9?.[code], code).toBeDefined()
    }
    expect(d9?.HL?.sign).toBe(vargaSign(c.specialLagnas.hora ?? NaN, 'D9', DEFAULT_CALC_SETTINGS))
    expect(d9?.Gk?.sign).toBe(vargaSign(c.upagrahas.gulika?.lon ?? NaN, 'D9', DEFAULT_CALC_SETTINGS))
  })

  it('default settings produce no error-severity warnings', () => {
    expect(c.warnings.filter((w) => w.severity === 'error')).toEqual([])
  })

  it('is deterministic (identical JSON on recomputation)', () => {
    expect(JSON.stringify(computeChart(DELHI, DEFAULT_CALC_SETTINGS))).toBe(JSON.stringify(c))
  })

  it('result is structured-clone safe (crosses the IPC bridge unchanged)', () => {
    expect(structuredClone(c)).toEqual(c)
  })
})

describe('time resolution is never silent (astro-core §4.3)', () => {
  const gap: ChartInput = {
    name: 'gap',
    dateTime: { year: 2021, month: 3, day: 14, hour: 2, minute: 30, second: 0 },
    place: { name: 'New York', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' },
    timeMode: 'zone',
  }

  it('nonexistent wall time without a choice → TIME_UNRESOLVED', () => {
    expect(() => computeChart(gap, DEFAULT_CALC_SETTINGS)).toThrow(expect.objectContaining({ code: 'TIME_UNRESOLVED' }))
  })

  it('with an offsetChoice among the candidates → computed, warning kept', () => {
    const c = computeChart({ ...gap, offsetChoice: { offsetMinutes: -300 } }, DEFAULT_CALC_SETTINGS)
    expect(c.time.offsetMinutes).toBe(-300)
    expect(c.warnings.some((w) => w.code === 'TIME_NONEXISTENT')).toBe(true)
  })
})

describe('iṣṭakāla input: the chart echoes the resolved clock time (unknown-time §10.4, UT-10.1)', () => {
  // E15-V21 (test/fixtures/external/E15.json; E4c-P2 from Drik Panchang's Vedic Time page and PVR-TB p47): at New
  // Delhi, 52 ghaṭī 28 1/12 vighaṭī of 24 min after the upper-limb refracted sunrise of 2026-12-07 (07:00:46 IST) is
  // 2026-12-08 04:00:00 IST (±10 s), before that day's sunrise (07:01:28 IST). So the vāra is still Monday (index 1,
  // lord the Moon), while the civil date 2026-12-08 is a Tuesday (index 2) by the Gregorian calendar.
  const NEW_DELHI = { name: 'New Delhi', lat: 28.635555555555555, lon: 77.22444444444444, elevation: 216, tz: 'Asia/Kolkata' }
  const placeholder = { year: 2026, month: 12, day: 7, hour: 12, minute: 0, second: 0 } // the intake's vedicDayDate at noon (IK-7)
  const input: ChartInput = {
    name: 'iṣṭakāla',
    dateTime: placeholder,
    place: NEW_DELHI,
    timeMode: 'ishtakala',
    ishtakala: { vedicDayDate: { year: 2026, month: 12, day: 7 }, ghati: 52, vighati: 28 + 1 / 12 },
  }
  const s = S({ core: { sunrise: { definition: 'upperLimbRefracted' }, time: { ishtakalaGhatiUnit: 'mean24min' } } })
  const c = computeChart(input, s)

  it('input.dateTime is the echo (2026-12-08 04:00:00 IST ± 10 s), not the placeholder', () => {
    expect(c.input.dateTime).toEqual(c.time.ishtakala?.wall)
    const dt = c.input.dateTime
    const got = Date.UTC(dt.year, dt.month - 1, dt.day, dt.hour, dt.minute, dt.second)
    expect(Math.abs(got - Date.UTC(2026, 11, 8, 4, 0, 0)) / 1000).toBeLessThanOrEqual(10)
    expect({ ...c.input, dateTime: placeholder }).toEqual(input) // nothing else of the input changes
  })

  it('the civil weekday follows the echo date: vāra Monday, civil Tuesday, differsFromCivil', () => {
    expect(c.panchanga.vara).toEqual({ index: 1, lord: 'Mo', civilWeekday: 2, differsFromCivil: true })
  })

  it('the echo entered as a clock time gives the same instant (to the truncated second) and the same vāra', () => {
    const z = computeChart({ name: 'clock time', dateTime: c.input.dateTime, place: NEW_DELHI, timeMode: 'zone' }, s)
    expect(z.time.status).toBe('ok')
    expect(Math.abs(z.time.jdUt - c.time.jdUt) * 86400).toBeLessThan(1)
    expect(z.panchanga.vara).toEqual(c.panchanga.vara)
  })
})

describe('the vāra takes the date-line shift of the clock at the Vedic day’s sunrise (unknown-time UT-10.7)', () => {
  // E4c-C1 and E4c-C2 (test/fixtures/external/E4c.json, read only; TZ-ZDUMP): Pacific/Apia 2011-12-31 03:00 on the
  // +14:00 clock is 2011-12-30T13:00Z, before that date's sunrise. The Vedic day began at the sunrise of Thursday
  // 2011-12-29 on the −10:00 clock, so the vāra is Thursday (4); the civil date 2011-12-31 is a Saturday (6). C2 is
  // the same birth entered as an iṣṭakāla of 50 ghaṭī from the 2011-12-29 sunrise. Until E15 fix round 4 the chart
  // took the shift of the birth offset (k = 1 on +14:00) and said Friday, a weekday Samoa skipped.
  interface ChartVector {
    id: string
    input: Omit<ChartInput, 'name' | 'place'> & { place: Omit<ChartInput['place'], 'name'>; settings: DeepPartial<CalcSettings> }
    expected: { vara: { index: number; civilWeekday: number; differsFromCivil: boolean }; echoDate?: string }
  }
  const e4c = JSON.parse(readFileSync(resolve('test/fixtures/external/E4c.json'), 'utf8')) as { vectors: ChartVector[] }
  for (const id of ['E4c-C1', 'E4c-C2']) {
    it(`${id}: vāra Thursday, civil Saturday`, () => {
      const v = e4c.vectors.find((x) => x.id === id)
      if (v === undefined) throw new Error(`${id} not in E4c.json`)
      const { settings, place, ...rest } = v.input
      const c = computeChart({ ...rest, name: id, place: { name: 'Apia', ...place } }, S(settings))
      expect(c.panchanga.vara).toMatchObject(v.expected.vara)
      expect(c.panchanga.vara?.lord).toBe('Ju')
      if (v.expected.echoDate !== undefined) {
        const d = c.input.dateTime
        expect(`${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`).toBe(v.expected.echoDate)
      }
    })
  }
})

describe('polar day (astro-core §6.2: undefined, not extrapolated)', () => {
  it('Tromsø at the winter solstice: sunrise-dependent values are null with SUNRISE_POLAR warnings', () => {
    const c = computeChart(
      {
        name: 'polar',
        dateTime: { year: 2020, month: 12, day: 21, hour: 12, minute: 0, second: 0 },
        place: { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: 10, tz: 'Europe/Oslo' },
        timeMode: 'zone',
      },
      DEFAULT_CALC_SETTINGS,
    )
    expect(c.panchanga.sun.sunrise).toBeNull()
    expect(c.panchanga.vara).toBeNull()
    expect(c.specialLagnas.hora).toBeNull()
    expect(c.upagrahas.gulika).toBeNull()
    expect(c.strength.shadbala).toBeNull()
    expect(c.warnings.some((w) => w.code === 'SUNRISE_POLAR')).toBe(true)
    // longitude-based results are still there
    expect(c.vargas.charts.D9?.positions.Mo).toBeDefined()
    expect(c.vargas.charts.D9?.positions.HL).toBeUndefined()
    expect(c.dashas.vimshottari.periods.length).toBeGreaterThan(0)
  })
})

describe('settings', () => {
  it('invalid settings → SettingsError (INVALID_SETTINGS)', () => {
    const bad = { ...DEFAULT_CALC_SETTINGS, core: { ...DEFAULT_CALC_SETTINGS.core, ayanamsa: { ...DEFAULT_CALC_SETTINGS.core.ayanamsa, mode: 'NOPE' } } }
    expect(() => computeChart(DELHI, bad as unknown as CalcSettings)).toThrow(expect.objectContaining({ code: 'INVALID_SETTINGS' }))
  })

  it('brightness yuddha rule is usable: magnitudes are supplied by the chart (jaimini-misc §12)', () => {
    // 2020-12-21 18:22 UT: Jupiter–Saturn great conjunction (separation ≈ 0.1°)
    const c = computeChart(
      { ...DELHI, dateTime: { year: 2020, month: 12, day: 21, hour: 23, minute: 52, second: 0 } },
      S({ core: { grahaYuddha: { victorRule: 'brightness' } } }),
    )
    const pair = c.dignity.yuddha.find((y) => [y.a, y.b].includes('Ju') && [y.a, y.b].includes('Sa'))
    expect(pair).toBeDefined()
    expect(pair?.winner).toBe('Ju') // Jupiter (mag ≈ −2) is far brighter than Saturn (≈ +0.6)
    expect(pair?.rule).toBe('brightness')
    expect(pair?.magA).not.toBeNull()
  })

  it('topocentric charts are labelled (astro-core §2.1)', () => {
    const c = computeChart(DELHI, S({ core: { positions: { topocentric: true } } }))
    expect(c.meta.topocentric).toBe(true)
    expect(c.warnings.some((w) => w.code === 'TOPOCENTRIC')).toBe(true)
  })
})

describe('place input in every clock time mode (astro-core §4.1 PL-1 … PL-3)', () => {
  const modes: Pick<ChartInput, 'timeMode' | 'fixedOffsetMinutes'>[] = [
    { timeMode: 'zone' },
    { timeMode: 'fixedOffset', fixedOffsetMinutes: 330 },
    { timeMode: 'lmt' },
  ]
  const at = (mode: (typeof modes)[number], place: Partial<ChartInput['place']>): ChartInput => {
    const { fixedOffsetMinutes: _f, ...base } = DELHI
    return { ...base, ...mode, place: { ...DELHI.place, ...place } }
  }
  it.each(modes)('$timeMode: the texts of PL-1 … PL-3', (mode) => {
    expect(() => computeChart({ ...at(mode, {}), place: null as unknown as ChartInput['place'] }, DEFAULT_CALC_SETTINGS)).toThrow(
      'input.place must be an object',
    )
    expect(() => computeChart(at(mode, { lat: 90.5 }), DEFAULT_CALC_SETTINGS)).toThrow('latitude 90.5 out of range')
    expect(() => computeChart(at(mode, { lon: -180.5 }), DEFAULT_CALC_SETTINGS)).toThrow('longitude -180.5 out of range')
    expect(() => computeChart(at(mode, { tz: 5 as unknown as string }), DEFAULT_CALC_SETTINGS)).toThrow(
      'input.place.tz must be an IANA zone id string',
    )
    // the zone is looked up only where its offsets are read: zone mode; a fixed offset or LMT reads no zone rules
    const unknownZone = (): unknown => computeChart(at(mode, { tz: 'Nowhere/Atlantis' }), DEFAULT_CALC_SETTINGS)
    if (mode.timeMode === 'zone') expect(unknownZone).toThrow('Unknown IANA time zone "Nowhere/Atlantis"')
    else expect(unknownZone).not.toThrow()
    // PL-3: a finite number of metres or null, in every mode
    expect(() => computeChart(at(mode, { elevation: Number.NaN }), DEFAULT_CALC_SETTINGS)).toThrow(
      'input.place.elevation must be a finite number (metres) or null',
    )
    expect(computeChart(at(mode, { elevation: null }), DEFAULT_CALC_SETTINGS).input.place.elevation).toBeNull()
    // the bounds themselves are valid
    expect(computeChart(at(mode, { lat: -90 + 1e-9, lon: 180 }), DEFAULT_CALC_SETTINGS).input.place.lon).toBe(180)
  })
})

describe('an unknown elevation (astro-core §4.1 PL-3, 2026-12-09)', () => {
  // null is "not known" (a gazetteer row with none); every computation reads it as 0 m, also where the elevation counts:
  // useElevation with a refracted sunrise and topocentric positions, where Delhi's real 216 m moves the result.
  const atElevation = (elevation: number | null): ChartInput => ({ ...DELHI, place: { ...DELHI.place, elevation } })
  const s = S({ core: { sunrise: { useElevation: true, definition: 'discCentreRefracted' }, positions: { topocentric: true } } })
  const unknown = computeChart(atElevation(null), s)
  const zero = computeChart(atElevation(0), s)
  const real = computeChart(atElevation(216), s)

  it('computes exactly as 0 m, and the chart echoes null, not 0', () => {
    expect(unknown.panchanga.sun.sunrise).toBe(zero.panchanga.sun.sunrise)
    expect(unknown.bodies.Mo.lon).toBe(zero.bodies.Mo.lon)
    expect(unknown.input.place.elevation).toBeNull()
    expect(real.panchanga.sun.sunrise).not.toBe(zero.panchanga.sun.sunrise)
    expect(real.bodies.Mo.lon).not.toBe(zero.bodies.Mo.lon)
  })

  it('a non-finite elevation is still invalid input', () => {
    expect(() => computeChart(atElevation(Number.NaN), s)).toThrow(/elevation must be a finite number \(metres\) or null/)
  })
})

describe('instant entry point (cross-check harness)', () => {
  it('wallTimeAt: JD + offset → civil wall time', () => {
    expect(wallTimeAt(2451545.0, 330)).toEqual({ year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 })
    expect(wallTimeAt(2451544.5, -60)).toEqual({ year: 1999, month: 12, day: 31, hour: 23, minute: 0, second: 0 })
  })

  it('computeChartForInstant agrees with computeChart at the same instant', () => {
    const a = computeChart(DELHI, DEFAULT_CALC_SETTINGS)
    const b = computeChartForInstant(
      { id: 'x', jd_ut: a.time.jdUt, lat: DELHI.place.lat, lon: DELHI.place.lon, alt: DELHI.place.elevation ?? 0, tz_offset_hours: 5.5 },
      DEFAULT_CALC_SETTINGS,
      sweDeltaTSeconds,
    )
    expect(b.time.jdTt).toBeCloseTo(a.time.jdTt, 9)
    for (const p of PLANET_IDS) expect(b.bodies[p].lon).toBe(a.bodies[p].lon)
    expect(b.lagna.lon).toBe(a.lagna.lon)
    expect(b.panchanga.vara).toEqual(a.panchanga.vara)
    expect(nakshatraOf(b.bodies.Mo.lon).index).toBe(a.panchanga.nakshatra.index)
  })
})
