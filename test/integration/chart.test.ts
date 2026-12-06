/**
 * computeChart integration (src/engine/chart.ts): the composition feeds every module the same chart quantities,
 * is deterministic, never resolves an ambiguous / nonexistent time silently (astro-core §4.3), degrades to explicit
 * nulls + SUNRISE_POLAR warnings when the Sun does not rise (astro-core §6.2), and validates its settings.
 */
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
      S({ jaimini: { yuddha: { winnerRule: 'brightness' } } }),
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

describe('instant entry point (cross-check harness)', () => {
  it('wallTimeAt: JD + offset → civil wall time', () => {
    expect(wallTimeAt(2451545.0, 330)).toEqual({ year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 })
    expect(wallTimeAt(2451544.5, -60)).toEqual({ year: 1999, month: 12, day: 31, hour: 23, minute: 0, second: 0 })
  })

  it('computeChartForInstant agrees with computeChart at the same instant', () => {
    const a = computeChart(DELHI, DEFAULT_CALC_SETTINGS)
    const b = computeChartForInstant(
      { id: 'x', jd_ut: a.time.jdUt, lat: DELHI.place.lat, lon: DELHI.place.lon, alt: DELHI.place.elevation, tz_offset_hours: 5.5 },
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
