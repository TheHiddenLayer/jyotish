/**
 * Every external vector of test/fixtures/external/E5.json (astro-core §1.3.1, §2.4.1, §2.4.2, §2.7, §2.8, §6.4, §6.5,
 * §6.7): Swiss Ephemeris documentation, MEEUS, Erlewine, USNO and JPL Horizons values. None of the expected values was
 * produced by this repository's code. Each vector is read from the fixture and asserted with the tolerance the fixture
 * states; a last test checks that every vector of the file was asserted.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { DateTime } from 'luxon'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, GeoPosition, MoonEvent, VedicDay } from '@shared/types'
import {
  ayanamsaTt,
  bodyPositions,
  canonicalSunrise,
  ephemerisRange,
  initEphemeris,
  moonEventsBetween,
  nextMoonEvent,
  sunriseOnCivilDate,
  sweDeltaTSeconds,
  trueAyanamsaUt,
} from '@engine/ephemeris'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { norm, signedDiff } from '@engine/math'
import { civilDaySunrise, varaCivilShift, vedicDayAt } from '@engine/vedicDay'

const EPHE = resolve('resources/ephe')
beforeAll(() => initEphemeris(EPHE))

interface Vector {
  id: string
  kind: string
  input: Record<string, unknown>
  expected: Record<string, unknown>
  tolerance: unknown
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E5.json'), 'utf8')) as { package: string; vectors: Vector[] }
const tested = new Set<string>()
function vec(id: string): Vector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`E5.json has no vector ${id}`)
  tested.add(id)
  return v
}
const rec = (x: unknown): Record<string, unknown> => x as Record<string, unknown>
const num = (x: unknown, what: string): number => {
  if (typeof x !== 'number') throw new Error(`${what}: not a number`)
  return x
}
const ids = (prefix: string): string[] => FIXTURE.vectors.map((v) => v.id).filter((id) => id.startsWith(prefix))

/** An ISO UTC instant ("2026-01-19T10:35:52.0Z", "2025-01-01T03:02Z") as a JD (UTC = UT1 within the stated tolerances). */
const jdOfUtc = (s: string): number => {
  const ms = Date.parse(s)
  if (!Number.isFinite(ms) || !s.endsWith('Z')) throw new Error(`bad UTC ${s}`)
  return ms / 86400000 + 2440587.5
}
/** JD TT → JD UT with the engine's ΔT (the fixture's stated conversion). */
const utOfTt = (jdTt: number): number => {
  let u = jdTt
  for (let i = 0; i < 4; i++) u = jdTt - sweDeltaTSeconds(u) / 86400
  return u
}
/** A fixture settings entry: a dotted-key patch over the defaults, or one of the two named defaults. */
function settingsOf(x: unknown): CalcSettings {
  if (x === 'defaults with core.ayanamsa.mode = USER') return mergeCalcSettings({ core: { ayanamsa: { mode: 'USER' } } })
  if (typeof x === 'string') {
    if (!x.startsWith('defaults')) throw new Error(`unknown settings ${x}`)
    return DEFAULT_CALC_SETTINGS
  }
  const nested: Record<string, unknown> = {}
  for (const [path, value] of Object.entries(rec(x))) {
    const keys = path.split('.')
    let node = nested
    for (const k of keys.slice(0, -1)) node = rec((node[k] ??= {}))
    node[keys.at(-1) as string] = value
  }
  return mergeCalcSettings(nested)
}
const settingsList = (x: unknown): CalcSettings[] => (Array.isArray(x) ? x.map(settingsOf) : [settingsOf(x)])
const placeOf = (x: unknown): GeoPosition => {
  const p = rec(x)
  return { lat: num(p['lat'], 'lat'), lon: num(p['lon'], 'lon'), elevation: num(p['elevation'], 'elevation'), dateLineShift: 0 }
}
const dateOf = (s: unknown): [number, number, number] => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s))
  if (m === null) throw new Error(`bad date ${String(s)}`)
  return [Number(m[1]), Number(m[2]), Number(m[3])]
}
const SEC = 1 / 86400
/** |a − b| ≤ tol seconds, both JD UT. */
const expectNear = (a: number | null | undefined, b: number, tolSec: number, what: string): void => {
  expect(a, what).not.toBeNull()
  expect(Math.abs((a as number) - b) / SEC, what).toBeLessThanOrEqual(tolSec)
}
/** An expected instant: `{ jdUt }` when given (Horizons), else `{ utc }`. */
const instantOf = (x: unknown): number => {
  const r = rec(x)
  return typeof r['jdUt'] === 'number' ? r['jdUt'] : jdOfUtc(String(r['utc']))
}
const GEO0: GeoPosition = { lat: 0, lon: 0, elevation: 0, dateLineShift: 0 }

describe('E5-RNG: ephemerisRange() of the bundled files (astro-core §1.3.1)', () => {
  it('E5-RNG-01 blocks and nominal bounds', () => {
    const v = vec('E5-RNG-01')
    for (const f of v.input['files'] as string[]) expect(existsSync(join(EPHE, f)), f).toBe(true)
    const r = ephemerisRange()
    expect(r.blocks).toEqual(v.expected['blocks'])
    expect(r.nominalJdTt).toEqual(v.expected['nominalJdTt']) // tolerance 0
  })
  it('E5-RNG-02 usable UT bounds just inside the block, rounded to 0.001 d', () => {
    const v = vec('E5-RNG-02')
    const r = ephemerisRange()
    const lo = rec(v.expected['jdUtMin'])
    const hi = rec(v.expected['jdUtMax'])
    expect(r.jdUtMin).toBeGreaterThan(num(lo['gt'], 'gt'))
    expect(r.jdUtMin).toBeLessThan(num(lo['lt'], 'lt'))
    expect(r.jdUtMax).toBeGreaterThan(num(hi['gt'], 'gt'))
    expect(r.jdUtMax).toBeLessThan(num(hi['lt'], 'lt'))
    expect(num(v.expected['roundedTo'], 'roundedTo')).toBe(0.001)
    for (const x of [r.jdUtMin, r.jdUtMax]) expect(Math.round(x * 1000) / 1000).toBe(x)
  })
  it('E5-RNG-03 civil limits with the 30-day margin', () => {
    const v = vec('E5-RNG-03')
    const r = ephemerisRange()
    expect({ civilMin: r.civilMin, civilMax: r.civilMax }).toEqual(v.expected)
  })
})

describe('E5-AYA: USER, FAGAN_BRADLEY and USHA_SHASHI against published values (astro-core §2.4.1, §2.4.2, §2.5.1)', () => {
  it.each(ids('E5-AYA-'))('%s', (id) => {
    const v = vec(id)
    const s = settingsOf(v.input['settings'])
    const which = v.input['which']
    if (which !== 'true' && which !== 'mean') throw new Error(`${id}: which`)
    const got = ayanamsaTt(num(v.input['jdTt'], 'jdTt'), s, which)
    const tol = num(rec(v.tolerance)['deg'], 'tolerance.deg')
    expect(Math.abs(got - num(v.expected['deg'], 'deg'))).toBeLessThanOrEqual(tol)
  })
})

describe('E5-PT: planet-table fields (astro-core §2.7)', () => {
  it('E5-PT-01 ecliptic latitude of Su..Sa against JPL Horizons', () => {
    const v = vec('E5-PT-01')
    const b = bodyPositions(num(v.input['jdUt'], 'jdUt'), GEO0, settingsOf(v.input['settings']))
    const tol = num(rec(v.tolerance)['lat'], 'tol')
    for (const [p, lat] of Object.entries(rec(v.expected['lat']))) {
      expect(Math.abs(b[p as 'Su'].lat - num(lat, p)), p).toBeLessThanOrEqual(tol)
    }
  })
  it('E5-PT-02 longitude speed (tropical) against Horizons finite differences', () => {
    const v = vec('E5-PT-02')
    const t = num(v.input['jdUt'], 'jdUt')
    const s = settingsOf(v.input['settings'])
    const b = bodyPositions(t, GEO0, s)
    // the fixture's stated conversion: sidereal speed + the true-ayanāṃśa rate (central difference over ±1 h)
    const r = (trueAyanamsaUt(t + 1 / 24, s) - trueAyanamsaUt(t - 1 / 24, s)) / (2 / 24)
    const tol = rec(v.tolerance)
    for (const [p, speed] of Object.entries(rec(v.expected['tropicalSpeedDegPerDay']))) {
      const t1 = p === 'Mo' ? num(tol['Mo'], 'Mo') : num(tol['Su,Me,Ve,Ma,Ju,Sa'], 'others')
      expect(Math.abs(b[p as 'Su'].speedLon + r - num(speed, p)), p).toBeLessThanOrEqual(t1)
    }
  })
  it('E5-PT-03 Venus latitude, MEEUS 33.a and Horizons', () => {
    const v = vec('E5-PT-03')
    const b = bodyPositions(utOfTt(num(v.input['jdTt'], 'jdTt')), GEO0, settingsOf(v.input['settings']))
    const tol = rec(v.tolerance)
    expect(Math.abs(b.Ve.lat - num(v.expected['lat'], 'lat'))).toBeLessThanOrEqual(num(tol['lat (vs MEEUS)'], 'meeus'))
    expect(Math.abs(b.Ve.lat - num(v.expected['horizons'], 'horizons'))).toBeLessThanOrEqual(num(tol['lat (vs Horizons)'], 'horizons'))
  })
  it('E5-PT-04 nodes: latitude and latitude speed exactly +0; Ketu opposite Rahu with Rahu speed', () => {
    const v = vec('E5-PT-04')
    for (const s of settingsList(v.input['settings'])) {
      const b = bodyPositions(num(v.input['jdUt'], 'jdUt'), GEO0, s)
      const label = s.core.nodes.type
      for (const x of [b.Ra.lat, b.Ke.lat, b.Ra.speedLat, b.Ke.speedLat]) {
        expect(x, label).toBe(0)
        expect(Object.is(x, -0), label).toBe(false)
      }
      expect(b.Ke.lon, label).toBe(norm(b.Ra.lon + 180))
      expect(b.Ke.speedLon, label).toBe(b.Ra.speedLon)
    }
    expect(v.expected['Object.is(x, -0)']).toBe(false)
  })
  it('E5-PT-05 Saturn retrograde at J2000: speedLon < 0', () => {
    const v = vec('E5-PT-05')
    const b = bodyPositions(num(v.input['jdUt'], 'jdUt'), GEO0, settingsOf(v.input['settings']))
    expect(b.Sa.speedLon).toBeLessThan(0)
    expect(b.Sa.retrograde).toBe(v.expected['retrograde'])
  })
})

describe("E5-PH: the Moon's phase (astro-core §2.8)", () => {
  it('E5-PH-01 MEEUS Ex. 48.a and Horizons', () => {
    const v = vec('E5-PH-01')
    const ph = bodyPositions(utOfTt(num(v.input['jdTt'], 'jdTt')), GEO0, settingsOf(v.input['settings'])).Mo.phase
    const tol = rec(v.tolerance)
    expect(Math.abs(ph.illuminatedFraction - num(v.expected['illuminatedFraction'], 'k'))).toBeLessThanOrEqual(num(tol['illuminatedFraction (vs MEEUS)'], 'm'))
    expect(Math.abs(ph.illuminatedFraction - num(v.expected['horizonsIlluminatedFraction'], 'kH'))).toBeLessThanOrEqual(
      num(tol['illuminatedFraction (vs Horizons)'], 'h'),
    )
    expect(ph.waxing).toBe(v.expected['waxing'])
    expect(ph.frame).toBe('geocentric')
  })
  it.each(ids('E5-PH-').filter((id) => id !== 'E5-PH-01'))('%s', (id) => {
    const v = vec(id)
    const ph = bodyPositions(num(v.input['jdUt'], 'jdUt'), GEO0, settingsOf(v.input['settings'])).Mo.phase
    const tol = rec(v.tolerance)
    const e = v.expected
    expect(Math.abs(ph.illuminatedFraction - num(e['illuminatedFraction'], 'k'))).toBeLessThanOrEqual(num(tol['illuminatedFraction'], 'k'))
    expect(Math.abs(signedDiff(ph.elongationDeg, num(e['elongationDeg'], 'el')))).toBeLessThanOrEqual(num(tol['elongationDeg'], 'el'))
    expect(Math.abs(ph.phaseAngleDeg - num(e['phaseAngleDeg'], 'i'))).toBeLessThanOrEqual(num(tol['phaseAngleDeg'], 'i'))
    expect(ph.waxing).toBe(e['waxing'])
    expect(ph.frame).toBe('geocentric')
  })
})

describe('E5-VD: the polar Vedic day (astro-core §6.4)', () => {
  const S = (v: Vector): CalcSettings => settingsOf(v.input['settings'])
  const civil = (v: Vector): number | null => sunriseOnCivilDate(...dateOf(v.input['date']), placeOf(v.input['place']), S(v))
  const day = (v: Vector, utc: string): VedicDay => vedicDayAt(jdOfUtc(utc), placeOf(v.input['place']), S(v))
  const NO_DAY = { sunrise: null, sunset: null, nextSunrise: null, vara: null, dayNight: null, flags: { dayParts: false, ishta: false, night: false }, missing: ['sunrise'] }
  /** The exact parts of an expected day (flags, missing, vara index) and the instants within 60 s. */
  const expectDay = (d: VedicDay, e: Record<string, unknown>, what: string): void => {
    expectNear(d.sunrise, instantOf(e['sunrise']), 60, `${what} sunrise`)
    for (const k of ['sunset', 'nextSunrise'] as const) {
      if (e[k] === null) expect(d[k], `${what} ${k}`).toBeNull()
      else expectNear(d[k], instantOf(e[k]), 60, `${what} ${k}`)
    }
    expect(d.vara?.index, what).toBe(e['vara'])
    expect(d.flags, what).toEqual(e['flags'])
    expect(d.missing, what).toEqual(e['missing'])
  }

  /** The clock (civil) date of a JD in the place's zone, from luxon (independent of the engine). */
  const clockDate = (jd: number, v: Vector): DateTime =>
    DateTime.fromMillis(Math.round((jd - 2440587.5) * 86400000), { zone: String(rec(v.input['place'])['tz']) })
  const ymd = (d: DateTime): { year: number; month: number; day: number } => ({ year: d.year, month: d.month, day: d.day })
  /** Luxon weekday (Monday = 1 … Sunday = 7) as the vara index (Sunday = 0). */
  const weekdayOf = (d: DateTime): number => d.weekday % 7
  /** The clock day of an ISO date in the place's zone: the UT JDs of its two midnights, from luxon. */
  const clockDayOf = (iso: string, v: Vector): { start: number; end: number } => {
    const d = DateTime.fromISO(iso, { zone: String(rec(v.input['place'])['tz']) }).startOf('day')
    const jd = (x: DateTime): number => x.toMillis() / 86400000 + 2440587.5
    return { start: jd(d), end: jd(d.plus({ days: 1 })) }
  }
  const civilDayOf = (iso: string, v: Vector): ReturnType<typeof civilDaySunrise> => {
    const [year, month, day] = iso.split('-').map(Number) as [number, number, number]
    return civilDaySunrise({ year, month, day }, clockDayOf(iso, v), placeOf(v.input['place']), settingsOf(v.input['settings']))
  }

  it.each(['E5-VD-01', 'E5-VD-03', 'E5-VD-09'])('%s a polar civil date has no sunrise', (id) => {
    const v = vec(id)
    expect(v.expected['sunrise']).toBeNull()
    expect(civil(v)).toBeNull()
  })

  it.each(['E5-VD-02', 'E5-VD-04'])('%s the first sunrise after the polar period keeps its date; its Vedic day', (id) => {
    const v = vec(id)
    const e = v.expected
    const sr = civil(v)
    expectNear(sr, instantOf(e['sunrise']), 60, 'civil sunrise')
    const d = day(v, String(v.input['vedicDayAtUtc']))
    expectDay(d, e, id)
    expect(d.sunrise).toBe(sr) // the civil-date sunrise is the Vedic day's sunrise bit for bit (G4)
    expect(d.dayNight).toBe(e['dayNight'])
    expect(vedicDayAt(sr as number, placeOf(v.input['place']), S(v)).vara?.index).toBe(e['vara'])
    if (id === 'E5-VD-04') {
      // the day lasts 24 h 18 min 34 s: longer than 24 h (G5 under mean24min)
      expect(((d.nextSunrise as number) - (d.sunrise as number)) * 86400).toBeGreaterThan(86400)
      expect(Math.abs(((d.nextSunrise as number) - (d.sunrise as number)) * 86400 - (24 * 3600 + 18 * 60 + 34))).toBeLessThanOrEqual(120)
    }
  })

  it('E5-VD-05 a day with a sunrise and no sunset: vara and iṣṭakāla, no day parts, no dayNight', () => {
    const v = vec('E5-VD-05')
    const d = day(v, String(v.input['utc']))
    expectDay(d, v.expected, 'E5-VD-05')
    expect(d.dayNight).toBeNull()
    expect(d.vara?.lord).toBe('Me') // Wednesday
    expect(sunriseOnCivilDate(2025, 5, 21, placeOf(v.input['place']), S(v))).toBe(d.sunrise) // "the same sunrise"
  })

  it.each(['E5-VD-06', 'E5-VD-08', 'E5-VD-11'])('%s no Vedic day', (id) => {
    const v = vec(id)
    const d = day(v, String(v.input['utc']))
    expect(d).toEqual(NO_DAY)
    for (const [k, x] of Object.entries(v.expected)) expect(d[k as keyof VedicDay], k).toEqual(x)
  })

  it('E5-VD-07 a day with sunrise and sunset but no next sunrise: vara and day parts, no night', () => {
    const v = vec('E5-VD-07')
    const e = v.expected
    const sr = civil(v)
    expectNear(sr, instantOf(e['sunrise']), 60, 'civil sunrise')
    const dn = rec(e['dayNight'])
    for (const utc of v.input['vedicDayAtUtc'] as string[]) {
      const d = day(v, utc)
      expectDay(d, e, utc)
      expect(d.sunrise).toBe(sr)
      expect(d.dayNight, utc).toBe(dn[utc])
    }
  })

  it('E5-VD-12 Vorkuta, Tuesday 2020-07-07 (MSK, 76 min behind LMT): NONE although the Sun rises at 23:04 that Tuesday', () => {
    const v = vec('E5-VD-12')
    const e = v.expected
    expect(e['sunrise']).toBeNull()
    expect(civil(v)).toBeNull()
    // §6.4.1 kind (a): the clock sunrise of that Tuesday starts the Vedic day named for Wednesday
    const g = placeOf(v.input['place'])
    const wed = sunriseOnCivilDate(2020, 7, 8, g, S(v)) as number
    expectNear(wed, instantOf(e['clockSunrise']), 60, 'clock sunrise')
    expect(clockDate(wed, v).toISODate()).toBe('2020-07-07')
    expect(vedicDayAt(wed, g, S(v)).vara?.index).toBe(3) // Wednesday
    // the flag: the Horizons sunrise is on this clock date and, by local mean time, on Wednesday (kind (a))
    const at = instantOf(e['clockSunrise'])
    expect(clockDate(at, v).toISODate()).toBe('2020-07-07')
    expect(DateTime.fromMillis((at - 2440587.5) * 86400000 + (g.lon / 15) * 3600000, { zone: 'utc' }).toISODate()).toBe('2020-07-08')
    const cd = civilDayOf('2020-07-07', v)
    expect([cd.sunrise, cd.sunriseClockDate, cd.clockSunrise?.kind]).toEqual([null, null, 'startsNextDay'])
    expectNear(cd.clockSunrise?.at ?? null, at, 60, 'flagged clock sunrise')
  })

  it('E5-VD-13 Vorkuta: the Wednesday Vedic day begins Tuesday 23:04 MSK; at 23:30 the vara is civil + 1', () => {
    const v = vec('E5-VD-13')
    const e = v.expected
    const sr = civil(v)
    expectNear(sr, instantOf(e['sunrise']), 60, 'civil sunrise')
    expect(clockDate(sr as number, v).toISODate()).toBe('2020-07-07') // on the previous civil date (§6.4.1)
    expect(clockDate(instantOf(e['sunrise']), v).toISODate()).toBe('2020-07-07') // so is the Horizons instant
    const cd = civilDayOf(String(v.input['date']), v)
    expect([cd.sunrise, cd.sunriseClockDate, cd.clockSunrise]).toEqual([sr, 'previous', null]) // the flag
    const t = jdOfUtc(String(v.input['vedicDayAtUtc']))
    const d = day(v, String(v.input['vedicDayAtUtc']))
    expectDay(d, e, 'E5-VD-13')
    expect(d.sunrise).toBe(sr) // G4
    expect(d.dayNight).toBe(e['dayNight'])
    const c = clockDate(t, v)
    expect(c.toISODate()).toBe(e['civilDate'])
    expect(weekdayOf(c)).toBe(e['civilWeekday'])
    expect(varaCivilShift(d, ymd(c))).toBe(e['varaCivilShift']) // §6.4.3 G6, clock frame: +1
    expect(day(v, String(v.input['beforeSunriseUtc']))).toEqual(NO_DAY) // 23:00 MSK: no Vedic day
  })

  it('E5-VD-14 Vorkuta: the Thursday day view starts Wednesday 23:18 MSK', () => {
    const v = vec('E5-VD-14')
    const sr = civil(v) as number
    expectNear(sr, instantOf(v.expected['sunrise']), 60, 'civil sunrise')
    expect(clockDate(sr, v).toISODate()).toBe('2020-07-08')
    expect(clockDate(instantOf(v.expected['sunrise']), v).toISODate()).toBe('2020-07-08')
    expect(vedicDayAt(sr, placeOf(v.input['place']), S(v)).vara?.index).toBe(v.expected['vara'])
    expect(civilDayOf(String(v.input['date']), v).sunriseClockDate).toBe('previous')
  })

  it('E5-VD-15 Norilsk, Saturday 2031-05-24 (KRAT): NONE by the PF bound although the Sun rises 01:07 that Saturday', () => {
    const v = vec('E5-VD-15')
    const e = v.expected
    expect(e['sunrise']).toBeNull()
    expect(civil(v)).toBeNull()
    // §6.4.1 kind (b): R(n) of the Saturday window exists, starts that Saturday's Vedic day, and lies before jd0
    const g = placeOf(v.input['place'])
    const r = canonicalSunrise(2463011, g, S(v)) as number // window of 2031-05-24 (julday 0h + 0.5)
    expectNear(r, instantOf(e['clockSunrise']), 10, 'window sunrise (geocentric)')
    expect(r).toBeLessThan(instantOf(e['localMeanMidnight']))
    expect(instantOf(e['localMeanMidnight']) - r).toBeLessThan(10 / 86400) // 4.7 s
    expect(clockDate(r, v).toISODate()).toBe('2031-05-24')
    expect(vedicDayAt(r, g, S(v)).vara?.index).toBe(6) // Saturday
    // the flag: the derived sunrise is on this clock date and before local mean midnight (kind (b))
    expect(clockDate(instantOf(e['clockSunrise']), v).toISODate()).toBe('2031-05-24')
    const cd = civilDayOf(String(v.input['date']), v)
    expect([cd.sunrise, cd.sunriseClockDate, cd.clockSunrise?.kind]).toEqual([null, null, 'beforeLocalMeanMidnight'])
    expect(cd.clockSunrise?.at).toBe(r)
  })

  it('E5-VD-16 Norilsk at 01:30 KRAT Saturday: vara Saturday (civil + 0), no sunset, no next sunrise', () => {
    const v = vec('E5-VD-16')
    const e = v.expected
    const t = jdOfUtc(String(v.input['utc']))
    const d = day(v, String(v.input['utc']))
    expectNear(d.sunrise, instantOf(e['sunrise']), 10, 'sunrise (geocentric)')
    expect([d.sunset, d.nextSunrise, d.vara?.index, d.flags, d.missing, d.dayNight]).toEqual([
      e['sunset'],
      e['nextSunrise'],
      e['vara'],
      e['flags'],
      e['missing'],
      e['dayNight'],
    ])
    const c = clockDate(t, v)
    expect(c.toISODate()).toBe(e['civilDate'])
    expect(weekdayOf(c)).toBe(e['civilWeekday'])
    expect(varaCivilShift(d, ymd(c))).toBe(e['varaCivilShift'])
  })

  it('E5-VD-10 the date after a polar date keeps its own sunrise and weekday', () => {
    const v = vec('E5-VD-10')
    const sr = civil(v)
    expectNear(sr, instantOf(v.expected['sunrise']), 60, 'civil sunrise')
    const d = vedicDayAt(sr as number, placeOf(v.input['place']), S(v))
    expect(d.sunrise).toBe(sr)
    expect(d.vara?.index).toBe(v.expected['vara'])
  })
})

describe('E5-MR: moonrise and moonset (astro-core §6.5)', () => {
  const S = (v: Vector): CalcSettings => settingsOf(v.input['settings'])
  const between = (v: Vector, s: CalcSettings): MoonEvent[] =>
    moonEventsBetween(jdOfUtc(String(v.input['fromUtc'])), jdOfUtc(String(v.input['toUtc'])), placeOf(v.input['place']), s)
  const tolSec = (v: Vector): number => {
    const m = /^(\d+) s$/.exec(String(rec(v.tolerance)['instants']))
    if (m === null) throw new Error(`${v.id}: instants tolerance`)
    return Number(m[1])
  }

  it.each(['E5-MR-01', 'E5-MR-02', 'E5-MR-03'])('%s the events of one day', (id) => {
    const v = vec(id)
    const got = between(v, S(v))
    const want = v.expected['events'] as Record<string, unknown>[]
    expect(got.map((e) => e.kind)).toEqual(want.map((e) => e['kind']))
    want.forEach((e, i) => expectNear(got[i]?.jdUt, instantOf(e), tolSec(v), `${id} ${String(e['kind'])}`))
  })

  it.each(['E5-MR-04', 'E5-MR-05'])('%s no events for days, under every definition', (id) => {
    const v = vec(id)
    const list = settingsList(v.input['settings'])
    expect(list.map((s) => s.core.sunrise.definition)).toEqual(['hinduGeometric', 'discCentreRefracted', 'upperLimbRefracted'])
    for (const s of list) expect(between(v, s), s.core.sunrise.definition).toEqual(v.expected['events'])
  })

  it('E5-MR-06 nextMoonEvent: null beyond its horizon, the event once in range', () => {
    const v = vec('E5-MR-06')
    for (const q of v.input['queries'] as Record<string, unknown>[]) {
      const from = String(q['fromUtc'])
      const got = nextMoonEvent(jdOfUtc(from), placeOf(v.input['place']), S(v), q['kind'] as 'rise')
      const want = v.expected[from]
      if (want === null) expect(got, from).toBeNull()
      else expectNear(got, instantOf(want), tolSec(v), from)
    }
  })

  it('E5-MR-07 the event does not depend on the query instant (bit-identical)', () => {
    const v = vec('E5-MR-07')
    const got = (v.input['queries'] as Record<string, unknown>[]).map((q) =>
      nextMoonEvent(jdOfUtc(String(q['fromUtc'])), placeOf(v.input['place']), S(v), q['kind'] as 'rise'),
    )
    expect(new Set(got).size).toBe(1)
    const m = /^(\d+) s$/.exec(String(rec(v.tolerance)['value']))
    expectNear(got[0], instantOf(v.expected['value']), Number(m?.[1]), 'value')
  })
})

it('every vector of E5.json is asserted above', () => {
  const all = FIXTURE.vectors.map((v) => v.id)
  expect(FIXTURE.package).toBe('E5')
  expect(all).toHaveLength(50)
  expect([...tested].sort()).toEqual([...all].sort())
})
