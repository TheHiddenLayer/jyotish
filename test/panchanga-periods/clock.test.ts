/**
 * The record's clock (spec docs/spec/panchanga.md §15.0.5; astro-core §6.4.1 "two frames"): integration of E5's
 * `civilDaySunrise` flag into the day record (E6b step 3b).
 *
 * External vectors: E5-VD-12..16 (test/fixtures/external/E5.json, JPL Horizons airless Sun-centre crossings; ±60 s,
 * Norilsk ±10 s on the geocentric value derived from Horizons) and the IANA tz rules for the clock days (tzdb 2025b):
 * - EU summer time: last Sunday of March and October at 01:00 UTC (`europe`);
 * - Chile from 2023: Apr Sun>=2 at 03:00 UTC and Sep Sun>=2 at 04:00 UTC (`southamerica`);
 * - Cuba from 2013: summer time ends Nov Sun>=1 at 00:00 standard time = 01:00 CDT = 05:00 UTC, so local midnight
 *   occurs twice (`northamerica`, Rule Cuba 2013 max Nov Sun>=1 0:00s);
 * - Samoa: Pacific/Apia went from −10 (summer time) to +14 at 2011-12-29 24:00 local = 2011-12-30 10:00 UTC, so the
 *   clock skipped 2011-12-30 (`australasia`, Zone Pacific/Apia "2011 Dec 29 24:00").
 * Weekdays are calendar facts (2011-12-29 Thursday, 2011-12-31 Saturday, 2020-07-08 Wednesday, 2031-05-24 Saturday).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Place } from '@shared/types'
import { initEphemeris } from '@engine/ephemeris'
import { TimeError } from '@engine/time'
import { clockDay, dayDivisions, dayDivisionsOnDate, dayPanchangaFull, localMeanMidnight, vedicDayPanchanga } from '@engine/panchangaPeriods'
import type { DumpPanchanga2Ext } from '@engine/dumpExt/panchangaPeriods'
import { dumpCases, parseCases } from '../integration/dump-runner'
import { EPHE, H, dmin } from './helpers'

interface E5Vector {
  id: string
  input: { place: { name: string; lat: number; lon: number; elevation: number; tz: string }; date?: string; utc?: string }
  expected: Record<string, unknown>
  tolerance: { instants: string }
}
const E5: Map<string, E5Vector> = new Map(
  (JSON.parse(readFileSync(resolve('test/fixtures/external/E5.json'), 'utf8')) as { vectors: E5Vector[] }).vectors.map((v) => [v.id, v]),
)
function e5(id: string): E5Vector {
  const v = E5.get(id)
  if (v === undefined) throw new Error(`E5 vector ${id} not found`)
  return v
}
const placeOf = (v: E5Vector): Place => {
  const p = v.input.place
  return { name: p.name, lat: p.lat, lon: p.lon, elevation: p.elevation, tz: p.tz }
}
/** An expected instant of a vector (`{ jdUt }`). */
const jdOf = (v: E5Vector, key: string): number => {
  const x = v.expected[key] as { jdUt?: unknown } | null
  if (x === null || typeof x.jdUt !== 'number') throw new Error(`${v.id}: expected.${key}.jdUt missing`)
  return x.jdUt
}
/** The vector's instant tolerance in minutes ("60 s" or "10 s (…)"). */
const tolMin = (v: E5Vector): number => Number(/^(\d+) s/.exec(v.tolerance.instants)?.[1]) / 60
/** UTC ISO → JD (UTC as UT; |UT1 − UTC| < 0.9 s, inside the 1 s used below). */
const jdUtc = (iso: string): number => Date.parse(iso) / 86_400_000 + 2440587.5

const VORKUTA = placeOf(e5('E5-VD-12'))
const NORILSK = placeOf(e5('E5-VD-15'))
/** GeoNames 4035413 (Apia, Samoa). */
const APIA: Place = { name: 'Apia', lat: -13.83333, lon: -171.76666, elevation: 0, tz: 'Pacific/Apia' }

beforeAll(() => {
  initEphemeris(EPHE)
})

describe('§15.0.5 clockDay: the date on the record clock', () => {
  it('a fixed offset: c0 = julday(Y, M, D, 0h) − o/1440, c1 = c0 + 1', () => {
    expect(clockDay('2025-01-14', VORKUTA, H, 330)).toEqual({ start: 2460689.5 - 330 / 1440, end: 2460689.5 - 330 / 1440 + 1 })
  })

  it('a zone without clock changes: Moscow time on 2020-07-08 is [07-07 21:00 UTC, 07-08 21:00 UTC)', () => {
    const c = clockDay('2020-07-08', VORKUTA, H)
    expect(Math.abs(dmin(c.start, jdUtc('2020-07-07T21:00:00Z')))).toBeLessThan(1 / 60)
    expect(Math.abs(dmin(c.end, jdUtc('2020-07-08T21:00:00Z')))).toBeLessThan(1 / 60)
  })

  it('EU summer time (Europe/Oslo): 2025-03-30 lasts 23 h and 2025-10-26 lasts 25 h', () => {
    const oslo: Place = { name: 'Oslo', lat: 59.91273, lon: 10.74609, elevation: 0, tz: 'Europe/Oslo' }
    const spring = clockDay('2025-03-30', oslo, H)
    expect(Math.abs(dmin(spring.start, jdUtc('2025-03-29T23:00:00Z')))).toBeLessThan(1 / 60)
    expect(Math.abs(dmin(spring.end, jdUtc('2025-03-30T22:00:00Z')))).toBeLessThan(1 / 60)
    const autumn = clockDay('2025-10-26', oslo, H)
    expect(Math.abs(dmin(autumn.start, jdUtc('2025-10-25T22:00:00Z')))).toBeLessThan(1 / 60)
    expect(Math.abs(dmin(autumn.end, jdUtc('2025-10-26T23:00:00Z')))).toBeLessThan(1 / 60)
  })

  it('clock changes at midnight (America/Santiago): a fall-back hour lengthens the date before; a gap starts the date at the jump', () => {
    const santiago: Place = { name: 'Santiago', lat: -33.45694, lon: -70.64827, elevation: 0, tz: 'America/Santiago' }
    // 2025-04-06 00:00 −03 → 2025-04-05 23:00 −04 (03:00 UTC): 04-05 lasts 25 h; 04-06 begins at 00:00 −04.
    const apr5 = clockDay('2025-04-05', santiago, H)
    expect(Math.abs(dmin(apr5.start, jdUtc('2025-04-05T03:00:00Z')))).toBeLessThan(1 / 60)
    expect(Math.abs(dmin(apr5.end, jdUtc('2025-04-06T04:00:00Z')))).toBeLessThan(1 / 60)
    // 2025-09-07 00:00 −04 → 01:00 −03 (04:00 UTC): midnight does not exist; 09-07 begins at the jump and lasts 23 h.
    const sep7 = clockDay('2025-09-07', santiago, H)
    expect(Math.abs(dmin(sep7.start, jdUtc('2025-09-07T04:00:00Z')))).toBeLessThan(1 / 60)
    expect(Math.abs(dmin(sep7.end, jdUtc('2025-09-08T03:00:00Z')))).toBeLessThan(1 / 60)
    expect(clockDay('2025-09-06', santiago, H).end).toBe(sep7.start)
  })

  it('a repeated midnight (America/Havana 2025-11-02): the date starts at the earlier reading and lasts 25 h', () => {
    const havana: Place = { name: 'Havana', lat: 23.13302, lon: -82.38304, elevation: 0, tz: 'America/Havana' }
    // 00:00 CDT (04:00 UTC) → 01:00 CDT = 00:00 CST (05:00 UTC) → 00:00 CST again: 00:00 on 11-02 is read twice.
    const nov1 = clockDay('2025-11-01', havana, H)
    const nov2 = clockDay('2025-11-02', havana, H)
    const nov3 = clockDay('2025-11-03', havana, H)
    expect(Math.abs(dmin(nov1.start, jdUtc('2025-11-01T04:00:00Z')))).toBeLessThan(1 / 60)
    expect(Math.abs(dmin(nov2.start, jdUtc('2025-11-02T04:00:00Z')))).toBeLessThan(1 / 60)
    expect(Math.abs(dmin(nov3.start, jdUtc('2025-11-03T05:00:00Z')))).toBeLessThan(1 / 60)
    expect(Math.abs(dmin(nov3.end, jdUtc('2025-11-04T05:00:00Z')))).toBeLessThan(1 / 60)
    expect([nov1.end, nov2.end]).toEqual([nov2.start, nov3.start])
    expect(dmin(nov1.end, nov1.start)).toBeCloseTo(24 * 60, 3) // JD UT doubles near 2.46e6 resolve ~40 µs
    expect(dmin(nov2.end, nov2.start)).toBeCloseTo(25 * 60, 3)
  })

  it('a date the clock skipped (Pacific/Apia 2011-12-30) has no clock day: TimeError INVALID_INPUT', () => {
    expect(() => clockDay('2011-12-30', APIA, H)).toThrow(TimeError)
    expect(() => clockDay('2011-12-30', APIA, H)).toThrow(/does not exist on the Pacific\/Apia clock/)
    try {
      clockDay('2011-12-30', APIA, H)
    } catch (e) {
      expect((e as TimeError).code).toBe('INVALID_INPUT')
    }
    const dec29 = clockDay('2011-12-29', APIA, H)
    const dec31 = clockDay('2011-12-31', APIA, H)
    expect(Math.abs(dmin(dec29.start, jdUtc('2011-12-29T10:00:00Z')))).toBeLessThan(1 / 60)
    expect(Math.abs(dmin(dec29.end, jdUtc('2011-12-30T10:00:00Z')))).toBeLessThan(1 / 60)
    expect(dec31).toEqual({ start: dec29.end, end: dec31.end })
    expect(Math.abs(dmin(dec31.end, jdUtc('2011-12-31T10:00:00Z')))).toBeLessThan(1 / 60)
  })
})

describe('§15.0.5 the day record on its clock (E5-VD-12..15, JPL Horizons)', () => {
  it('E5-VD-12 Vorkuta Tuesday 2020-07-07, kind (a): the Sun rises that evening, but that sunrise starts Wednesday', () => {
    const v = e5('E5-VD-12')
    const rec = dayPanchangaFull('2020-07-07', VORKUTA, H)
    expect(rec.sun.sunrise).toBeNull()
    expect(rec.vara).toBeNull()
    expect([rec.sunriseClock.sunrise, rec.sunriseClock.sunriseClockDate, rec.sunriseClock.clockSunrise?.kind]).toEqual([null, null, 'startsNextDay'])
    expect(Math.abs(dmin(rec.sunriseClock.clockSunrise?.at ?? NaN, jdOf(v, 'clockSunrise')))).toBeLessThanOrEqual(tolMin(v))
    const polar = rec.warnings.filter((w) => w.code === 'SUNRISE_POLAR')
    expect(polar.length).toBe(1)
    const w = polar[0]
    expect(w?.message).toMatch(/^The Sun rises during 2020-07-07 at this place, but that sunrise starts the next date's Vedic day: the vāra, /)
    expect(w?.message).not.toMatch(/No sunrise/) // astro-core §6.4.1 consumer duty
    expect(w?.data).toEqual({
      missing: 'sunrise',
      unavailable: rec.flags.unavailable.join(','),
      clockSunrise: rec.sunriseClock.clockSunrise?.at,
      clockSunriseKind: 'startsNextDay',
    })
  })

  it('E5-VD-13 / -14 Vorkuta 2020-07-08 and -09: the sunrise is on the previous civil date; the vara is the date’s weekday', () => {
    for (const [id, date] of [
      ['E5-VD-13', '2020-07-08'],
      ['E5-VD-14', '2020-07-09'],
    ] as const) {
      const v = e5(id)
      const rec = dayPanchangaFull(date, VORKUTA, H)
      expect(Math.abs(dmin(rec.sun.sunrise ?? NaN, jdOf(v, 'sunrise'))), id).toBeLessThanOrEqual(tolMin(v))
      expect(rec.sunriseClock).toEqual({ sunrise: rec.sun.sunrise, sunriseClockDate: 'previous', clockSunrise: null })
      expect(rec.sun.sunrise ?? NaN).toBeLessThan(rec.clock.start)
      expect(rec.vara?.index, id).toBe(v.expected['vara'])
      if (id === 'E5-VD-13') {
        expect(Math.abs(dmin(rec.sun.sunset ?? NaN, jdOf(v, 'sunset')))).toBeLessThanOrEqual(tolMin(v))
        expect(Math.abs(dmin(rec.sun.nextSunrise ?? NaN, jdOf(v, 'nextSunrise')))).toBeLessThanOrEqual(tolMin(v))
        expect(rec.rahuKalam).not.toBeNull() // a full day: every day part is defined
      }
      // A sunrise on the previous civil date is a label, not a warning (§16.3).
      for (const w of rec.warnings) expect(w.data?.['clockSunrise']).toBeUndefined()
    }
  })

  it('E5-VD-15 Norilsk Saturday 2031-05-24, kind (b): the Sun rises at 01:07 KRAT, 4.7 s before local mean midnight', () => {
    const v = e5('E5-VD-15')
    const rec = dayPanchangaFull('2031-05-24', NORILSK, H)
    expect(rec.sun.sunrise).toBeNull()
    expect(rec.sunriseClock.clockSunrise?.kind).toBe('beforeLocalMeanMidnight')
    const at = rec.sunriseClock.clockSunrise?.at ?? NaN
    expect(Math.abs(dmin(at, jdOf(v, 'clockSunrise')))).toBeLessThanOrEqual(tolMin(v))
    expect(at).toBeLessThan(jdOf(v, 'localMeanMidnight'))
    expect(at).toBeGreaterThanOrEqual(rec.clock.start)
    const w = rec.warnings.find((x) => x.code === 'SUNRISE_POLAR')
    expect(w?.message).toMatch(/^The Sun rises during 2031-05-24 at this place, but before local mean midnight, so it is not this date's sunrise: the vāra, /)
    expect(w?.data?.['clockSunriseKind']).toBe('beforeLocalMeanMidnight')
  })

  it('on local mean time (no clock given) the same dates are never "previous" and never kind (b)', () => {
    const geo = { lat: VORKUTA.lat, lon: VORKUTA.lon, elevation: 0, dateLineShift: 0 }
    expect(dayDivisionsOnDate('2020-07-08', geo, H).sunriseClock.sunriseClockDate).toBe('same')
    const nor = { lat: NORILSK.lat, lon: NORILSK.lon, elevation: 0, dateLineShift: 0 }
    const dd = dayDivisionsOnDate('2031-05-24', nor, H)
    expect(dd.clock).toEqual({ start: localMeanMidnight('2031-05-24', nor), end: localMeanMidnight('2031-05-24', nor) + 1 })
    expect(dd.sunriseClock.clockSunrise).toBeNull() // the 18:07:10 UT sunrise is on the previous LMT date
    expect(dd.warning?.message).toMatch(/^No sunrise at this place for 2031-05-24: /)
  })

  it('dayDivisions refuses a sunrise that is not the date’s sunriseOnCivilDate', () => {
    const geo = { lat: VORKUTA.lat, lon: VORKUTA.lon, elevation: 0, dateLineShift: 0 }
    const sr = dayDivisionsOnDate('2020-07-08', geo, H).events.sunrise
    expect(() => dayDivisions({ date: '2020-07-09', geo, settings: H, sunrise: sr, jd0: localMeanMidnight('2020-07-09', geo) })).toThrow(/sunriseOnCivilDate/)
  })
})

describe('§15.14 vedicDayPanchanga across the clock midnight (E5-VD-12, -13, -16)', () => {
  it('Vorkuta Tuesday 2020-07-07 23:30 MSK lies in Wednesday’s Vedic day: the record of 2020-07-08, sunrise on the previous civil date', () => {
    const t = jdUtc('2020-07-07T20:30:00Z')
    const rec = vedicDayPanchanga(t, VORKUTA, H)
    expect(rec.date).toBe('2020-07-08')
    expect(rec.vara?.index).toBe(3)
    expect(rec.sunriseClock.sunriseClockDate).toBe('previous')
    expect(rec.window.start <= t && t < rec.window.end).toBe(true)
  })

  it('Vorkuta Tuesday 2020-07-07 23:00 MSK lies in no Vedic day: the record of 2020-07-08 without a sunrise (E5-VD-12)', () => {
    // The Sun set at 22:34 MSK and rises at 23:04 MSK (E5-VD-12); the Vedic day of that sunrise is Wednesday's. The
    // instant is 00:16 LMT on 2020-07-08, so the record is that date's with sr0 treated as NONE (§15.14 second branch).
    const v = e5('E5-VD-12')
    const t = jdUtc('2020-07-07T20:00:00Z')
    const rec = vedicDayPanchanga(t, VORKUTA, H)
    expect(rec.date).toBe('2020-07-08')
    expect([rec.sun.sunrise, rec.sun.sunset, rec.sun.nextSunrise, rec.vara]).toEqual([null, null, null, null])
    expect(rec.window.start <= t && t < rec.window.end).toBe(true)
    expect(rec.window).toEqual({ start: localMeanMidnight('2020-07-08', { lat: VORKUTA.lat, lon: VORKUTA.lon, elevation: 0, dateLineShift: 0 }), end: rec.window.start + 1 })
    // The date's own clock flag is kept: its sunrise (23:04 MSK, on the previous civil date) is later than t.
    expect(rec.sunriseClock.sunriseClockDate).toBe('previous')
    expect(Math.abs(dmin(rec.sunriseClock.sunrise ?? NaN, jdOf(v, 'clockSunrise')))).toBeLessThanOrEqual(tolMin(v))
    expect(rec.flags.unavailable).toContain('udaya')
    expect([rec.masa, rec.year, rec.paksha, rec.udayaTithi]).toEqual([null, null, null, null])
    const polar = rec.warnings.filter((w) => w.code === 'SUNRISE_POLAR')
    expect(polar.length).toBe(1)
    expect(polar[0]?.message).toMatch(/^At this place no Vedic day is running at this instant, which is before the sunrise that begins the Vedic day of 2020-07-08: the vāra, /)
    expect(polar[0]?.message).not.toMatch(/No sunrise/)
    expect(polar[0]?.data).toEqual({ missing: 'sunrise', unavailable: rec.flags.unavailable.join(','), dateSunrise: rec.sunriseClock.sunrise })
    expect(rec.tithi.map((e) => e.pastNextSunrise)).toEqual(rec.tithi.map((_, i) => i === rec.tithi.length - 1))
  })

  it('Norilsk Saturday 2031-05-24 01:30 KRAT (E5-VD-16): the Vedic day of the kind (b) sunrise, no sunset, no next sunrise', () => {
    const v = e5('E5-VD-16')
    if (v.input.utc === undefined) throw new Error('E5-VD-16: input.utc missing')
    const t = jdUtc(v.input.utc)
    const rec = vedicDayPanchanga(t, NORILSK, H)
    expect(rec.date).toBe('2031-05-24')
    expect(Math.abs(dmin(rec.sun.sunrise ?? NaN, jdOf(v, 'sunrise')))).toBeLessThanOrEqual(tolMin(v))
    expect([rec.sun.sunset, rec.sun.nextSunrise]).toEqual([v.expected['sunset'], v.expected['nextSunrise']])
    expect(rec.vara?.index).toBe(v.expected['vara'])
    expect(rec.window).toEqual({ start: rec.sun.sunrise, end: (rec.sun.sunrise as number) + 1 })
    expect(rec.window.start <= t && t < rec.window.end).toBe(true)
    // The record keeps its date's flag: the same sunrise is the date's kind (b) clock sunrise, not its sunriseOnCivilDate.
    expect(rec.sunriseClock.sunrise).toBeNull()
    expect(rec.sunriseClock.clockSunrise).toEqual({ at: rec.sun.sunrise, kind: 'beforeLocalMeanMidnight' })
    // A sunrise without a sunset: the vara and the values at sunrise are defined, the day parts are not (§15.0.2).
    expect(rec.masa).not.toBeNull()
    expect(rec.flags.unavailable).not.toContain('udaya')
    expect(rec.flags.unavailable).toContain('rahuKalam')
    const polar = rec.warnings.filter((w) => w.code === 'SUNRISE_POLAR')
    expect(polar.length).toBe(1)
    expect(polar[0]?.data?.['missing']).toBe((v.expected['missing'] as string[]).join(','))
    expect(polar[0]?.message).toMatch(/^No sunset and next sunrise at this place for 2031-05-24: /)
  })
})

describe('§15.14 across a skipped date (Pacific/Apia 2011-12-30)', () => {
  it('the records of 2011-12-29 (Thursday) and 2011-12-31 (Saturday) are contiguous; the Hindu days are found from their sunrises', () => {
    const thu = dayPanchangaFull('2011-12-29', APIA, H)
    const sat = dayPanchangaFull('2011-12-31', APIA, H)
    expect([thu.vara?.index, sat.vara?.index]).toEqual([4, 6])
    expect(thu.sun.nextSunrise).toBe(sat.sun.sunrise)
    expect(thu.window.end).toBe(sat.window.start)
    expect(() => dayPanchangaFull('2011-12-30', APIA, H)).toThrow(TimeError)
    // 2011-12-30 12:00 UTC = 02:00 on Saturday by the clock, but in the Hindu day that began at Thursday's sunrise
    // (before the jump, on the −10 clock): k is taken at that sunrise (k = 0), not at t (+14, k = 1).
    expect(thu.sun.sunrise as number).toBeLessThan(jdUtc('2011-12-30T10:00:00Z'))
    expect(sat.sun.sunrise as number).toBeGreaterThan(jdUtc('2011-12-30T12:00:00Z'))
    expect(sat.sun.sunrise as number).toBeLessThan(jdUtc('2011-12-30T20:00:00Z'))
    const a = vedicDayPanchanga(jdUtc('2011-12-30T12:00:00Z'), APIA, H)
    expect([a.date, a.vara?.index, a.sun.sunrise]).toEqual(['2011-12-29', 4, thu.sun.sunrise])
    const b = vedicDayPanchanga(jdUtc('2011-12-30T20:00:00Z'), APIA, H)
    expect([b.date, b.vara?.index, b.sun.sunrise]).toEqual(['2011-12-31', 6, sat.sun.sunrise])
  })
})

describe('§15.0.5 clock-frame cases of the cross-check (test/panchanga-periods/clock-frame-cases.json)', () => {
  // The committed subset of oracle/py/panchanga_periods.py `clock_frame_cases` (Vorkuta on UTC+3, Norilsk on UTC+7,
  // local noon). oracle/tests/test_panchanga_periods.py `test_clock_frame_cross_check` compares this section with the
  // oracle's on the same file (compare.py tolerances); here the dates of E5-VD-12..15 must reach their branches.
  it('the dump section reaches kind (a), previous and kind (b) on the E5-VD-12..15 dates, on both places', () => {
    const cases = parseCases(readFileSync(resolve('test/panchanga-periods/clock-frame-cases.json'), 'utf8'))
    expect(cases.map((c) => c.id)).toEqual(['VOR-20200706', 'VOR-20200707', 'VOR-20200708', 'VOR-20200709', 'NOR-20310523', 'NOR-20310524', 'NOR-20310525'])
    const ext = new Map(
      dumpCases(cases).map((e) => {
        if ('error' in e) throw new Error(`${e.id}: ${e.error}`)
        return [e.id, (e as unknown as Record<string, unknown>)['panchanga2-ext'] as DumpPanchanga2Ext]
      }),
    )
    const branch = (id: string): (string | null)[] =>
      (ext.get(id)?.places ?? []).map((p) => (p.clock_sunrise === null ? p.sunrise_clock_date : p.clock_sunrise.kind))
    // P0 is the case place; P1 (sky-ext high latitude 64 + |φ| mod 8, at 1000 m) is the same latitude here.
    expect(branch('VOR-20200707')[0]).toBe('startsNextDay') // E5-VD-12
    expect(branch('VOR-20200708')[0]).toBe('previous') // E5-VD-13
    expect(branch('VOR-20200709')[0]).toBe('previous') // E5-VD-14
    expect(branch('NOR-20310524')[0]).toBe('beforeLocalMeanMidnight') // E5-VD-15
    for (const [id, e] of ext) {
      expect(e.date, id).toBe(`${id.slice(4, 8)}-${id.slice(8, 10)}-${id.slice(10, 12)}`)
      expect(e.vedic_day.window.start_jd, id).toBeLessThanOrEqual(cases.find((c) => c.id === id)?.jd_ut ?? NaN)
    }
  }, 60_000)
})
