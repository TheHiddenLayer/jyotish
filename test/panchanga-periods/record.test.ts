/**
 * The full day record (spec docs/spec/panchanga.md §15.0.2, §15.0.3, §16.1–§16.3) on every kind of day.
 *
 * - On an ordinary day (sr0 < ss0 < sr1) `applyDayDivisions` overlays the §15 fields on E6a's `dayPanchanga`; every
 *   other record (polar, partly polar, §15.14 edges) is assembled by `dayRecordFromDivisions`. On ordinary days the two
 *   paths must agree field for field: the assembly is checked against E6a's own record, over every E6B-X DAY date and
 *   over settings that reach each branch (near-boundary, masa near a sankranti, the Wednesday Abhijit note, equal60,
 *   the calendar ayanamsa, a fixed-offset clock, topocentric positions, natal input).
 * - Polar and partly polar records at Tromsø (E6B-X POL-TRO-*, timeanddate.com): sun events, vara and
 *   `flags.unavailable` as published, exactly one SUNRISE_POLAR, and the values at sunrise defined exactly when the
 *   sunrise is. Where they are defined they are compared with E6a's ordinary record of New Delhi on the same date
 *   (Drik-verified by E6a), after checking that no month, year or tithi boundary falls between the two sunrises.
 * - The hinduGeometric dates of the same transitions (2025-05-21, 2025-11-22) and a bounded sweep of the four polar
 *   transitions of 2025-26: no throw, and the §15.0.2 / §16.3 invariants.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartWarning, Place } from '@shared/types'
import { initEphemeris, siderealLongitude } from '@engine/ephemeris'
import { dateLineShift } from '@engine/math'
import { amantaMonth, calendarSettings, dayPanchanga } from '@engine/panchanga'
import { mergeCalcSettings } from '@engine/settings'
import {
  applyDayDivisions,
  clockDay,
  dayDivisionsOnDate,
  dayPanchangaFull,
  dayRecordFromDivisions,
  vedicDayPanchanga,
  type DayDivisions,
  type DayPanchangaFull,
  type NatalMoon,
} from '@engine/panchangaPeriods'
import { DELHI, E6B, EPHE, H, TROMSO, U, dateRun, dmin, jdOfIso, placeOf, settingsOf, vector } from './helpers'

beforeAll(() => initEphemeris(EPHE))

interface Paths {
  rec: ReturnType<typeof dayPanchanga>
  dd: DayDivisions
  overlay: DayPanchangaFull
  rebuilt: DayPanchangaFull
}

/** E6a's record of a date, its §15 divisions on the date's clock, and both assemblies (as `dayPanchangaFull` builds them). */
function paths(date: string, place: Place, s: CalcSettings, opts: { fixedOffsetMinutes?: number; natal?: NatalMoon | null } = {}): Paths {
  const rec = dayPanchanga(date, place, s, opts.fixedOffsetMinutes)
  const geo = { lat: place.lat, lon: place.lon, elevation: place.elevation ?? 0, dateLineShift: dateLineShift(rec.civilOffset.minutes, place.lon) }
  const dd = dayDivisionsOnDate(date, geo, s, opts.natal, clockDay(date, place, s, opts.fixedOffsetMinutes))
  return { rec, dd, overlay: applyDayDivisions(rec, dd, s), rebuilt: dayRecordFromDivisions(rec, dd, s) }
}

/** The assembly equals the overlay on an ordinary day, and `dayPanchangaFull` is that record. */
function expectSamePaths(p: Paths, label: string): void {
  expect(p.rec.flags.polarUndefined, `${label}: an ordinary day`).toBe(false)
  expect(p.rebuilt, label).toStrictEqual(p.overlay)
}

const codes = (ws: readonly ChartWarning[]): string[] => ws.map((w) => w.code)

describe('§16.1 the record assembly equals the overlay on ordinary days', () => {
  const days = E6B.vectors.filter((v) => v.id.startsWith('DAY-'))

  it('every E6B-X DAY date (58 pages, U)', () => {
    expect(days.length).toBe(58)
    for (const v of days) {
      const p = paths(v.input.date as string, placeOf(v), settingsOf(v))
      expectSamePaths(p, v.id)
      expect(dayPanchangaFull(v.input.date as string, placeOf(v), settingsOf(v)), v.id).toStrictEqual(p.overlay)
    }
  }, 120_000)

  it('an element transition near sunrise (§9.4 PANCHANGA_NEAR_BOUNDARY): New Delhi 2025-12-19 and -20 under H', () => {
    const found: string[] = []
    for (const date of ['2025-12-19', '2025-12-20']) {
      const p = paths(date, DELHI, H)
      expectSamePaths(p, date)
      found.push(...p.overlay.flags.nearBoundary)
      if (p.overlay.flags.nearBoundary.length > 0) expect(codes(p.overlay.warnings)).toContain('PANCHANGA_NEAR_BOUNDARY')
    }
    expect(found.length, 'the case reaches the near-boundary branch').toBeGreaterThan(0)
  })

  it('a sankranti within 60 s of the new moon starting the month (§12.2 MASA_NEAR_BOUNDARY), USER calendar ayanamsa', () => {
    // Tune a USER calendar ayanamsa (mean kind: a constant shift of every sidereal longitude) so that the Kumbha
    // sankranti falls on the new moon of 2025-01-29 that starts the month of 2025-02-05.
    const tuned = (deg: number): CalcSettings =>
      mergeCalcSettings({
        core: { sunrise: { definition: 'upperLimbRefracted' }, ayanamsa: { userT0JdTt: 2435553.5, userAyanT0Deg: deg, userAyanT0Kind: 'mean' } },
        panchanga: { calendarAyanamsa: 'USER' },
      })
    const nm = amantaMonth(dayPanchanga('2025-02-05', DELHI, U).sun.sunrise as number, calendarSettings(U)).start
    let deg = 23.5
    for (let i = 0; i < 3; i++) deg += siderealLongitude(nm, 'Su', calendarSettings(tuned(deg))) - 300
    expect(Math.abs(siderealLongitude(nm, 'Su', calendarSettings(tuned(deg))) - 300) * 3600).toBeLessThan(1) // < 1″: ≈ 25 s of Sun motion
    const p = paths('2025-02-05', DELHI, tuned(deg))
    expectSamePaths(p, 'USER masa near')
    expect(p.overlay.flags.nearBoundary).toContain('masa')
    expect(codes(p.overlay.warnings)).toContain('MASA_NEAR_BOUNDARY')
  })

  it('a Wednesday with abhijit.wednesday = show (§15.3 UNVERIFIED note), and with the default (no note)', () => {
    const show = mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } }, panchanga: { abhijit: { wednesday: 'show' } } })
    const p = paths('2025-01-15', DELHI, show)
    expectSamePaths(p, 'Wednesday show')
    expect(p.overlay.vara?.index).toBe(3)
    expect(p.overlay.abhijit).not.toBeNull()
    expect(p.overlay.warnings.filter((w) => w.source === 'panchanga §15.3').length).toBe(1)
    const none = paths('2025-01-15', DELHI, U)
    expectSamePaths(none, 'Wednesday none')
    expect(none.overlay.abhijit).toBeNull()
    expect(none.overlay.warnings.filter((w) => w.source === 'panchanga §15.3')).toEqual([])
  })

  it('equal60 horas, north samvatsara fixedOffset, RAMAN calendar ayanamsa, a fixed +05:30 clock and a natal Moon', () => {
    const s = mergeCalcSettings({
      core: { sunrise: { definition: 'upperLimbRefracted' } },
      panchanga: { hora: { system: 'equal60' }, samvatsara: { north: 'fixedOffset' }, calendarAyanamsa: 'RAMAN', karana: { fixedOrder: 'suryaSiddhanta' } },
    })
    const p = paths('2025-01-14', DELHI, s, { fixedOffsetMinutes: 330, natal: { nakshatra: 4, sign: 1 } })
    expectSamePaths(p, 'settings branch')
    expect(codes(p.overlay.warnings)).toEqual(expect.arrayContaining(['UNVERIFIED_RULE', 'PANCHANGA_CALENDAR_AYANAMSA']))
    expect(p.overlay.natal).not.toBeUndefined()
    expect(dayPanchangaFull('2025-01-14', DELHI, s, { fixedOffsetMinutes: 330, natal: { nakshatra: 4, sign: 1 } })).toStrictEqual(p.overlay)
  })

  it('topocentric positions and the default hinduGeometric sunrise', () => {
    const topo = mergeCalcSettings({ core: { positions: { topocentric: true } } })
    for (const date of ['2025-01-14', '2025-01-17']) expectSamePaths(paths(date, DELHI, topo), `topocentric ${date}`)
    for (const date of ['2025-01-14', '2025-01-17']) expectSamePaths(paths(date, DELHI, H), `H ${date}`)
  })

  it('an ordinary day without the previous night (Tromsø after the midnight sun and after the polar night, U)', () => {
    // E6a calls these ordinary (sr0 < ss0 < sr1); §15.0.2 still makes Brāhma muhūrta unavailable on them.
    const hits: string[] = []
    for (const date of [...dateRun('2025-07-24', 5), ...dateRun('2026-01-13', 5)]) {
      const p = paths(date, TROMSO, U)
      if (p.rec.flags.polarUndefined) continue
      expectSamePaths(p, date)
      if (p.dd.polarUndefined) {
        hits.push(date)
        expect(p.overlay.flags.unavailable, date).toEqual(['brahmaMuhurta'])
        expect(p.overlay.warnings.filter((w) => w.code === 'SUNRISE_POLAR').length, date).toBe(1)
      }
    }
    expect(hits.length, 'at least one such day in each window').toBeGreaterThanOrEqual(2)
  })
})

// ---------------------------------------------------------------------------------------------------
// Polar and partly polar records
// ---------------------------------------------------------------------------------------------------

interface PolarExpected {
  sunrise: string | null
  sunset: string | null
  nextSunrise: string | null
  vara: number | null
  window: [string, string]
  unavailable: string[]
  polarUndefined: boolean
}

/** §15.0.2 / §15.0.3 / §16.3 invariants of any full record (no expected values). */
function expectRecordInvariants(r: DayPanchangaFull, label: string): void {
  const sr0 = r.sun.sunrise
  const sr1 = r.sun.nextSunrise
  // INV-P12: SUNRISE_POLAR exactly when polarUndefined, once, with the record's own lists.
  const polar = r.warnings.filter((w) => w.code === 'SUNRISE_POLAR')
  expect(polar.length, `${label} SUNRISE_POLAR count`).toBe(r.flags.polarUndefined ? 1 : 0)
  expect(r.flags.polarUndefined, label).toBe(r.flags.unavailable.length > 0)
  if (polar[0] !== undefined) expect(polar[0].data?.['unavailable'], label).toBe(r.flags.unavailable.join(','))
  // W (§15.0.3)
  if (sr0 !== null) expect(r.window, label).toEqual({ start: sr0, end: sr1 ?? sr0 + 1 })
  else expect(r.window.end - r.window.start, label).toBe(1)
  // The lists cover W; pastNextSunrise = end ≥ W.end, which is the last entry only.
  for (const el of ['tithi', 'nakshatra', 'yoga', 'karana'] as const) {
    const l = r[el]
    expect(l.length, `${label} ${el}`).toBeGreaterThan(0)
    expect(l[0]?.start, `${label} ${el} start`).toBeLessThanOrEqual(r.window.start)
    expect(l[l.length - 1]?.end, `${label} ${el} end`).toBeGreaterThanOrEqual(r.window.end)
    expect(l.map((e) => e.pastNextSunrise), `${label} ${el} pastNextSunrise`).toEqual(l.map((_, i) => i === l.length - 1))
    if (sr1 === null) expect(l.every((e) => !e.kshaya), `${label} ${el} kshaya`).toBe(true)
  }
  // Values at sunrise (§15.0.2 `udaya` row): defined exactly when sr0 is.
  const atSunrise = [r.vara, r.udayaTithi, r.udayaNakshatra, r.udayaYoga, r.moonSignAtSunrise, r.sunSignAtSunrise, r.masa, r.paksha, r.year, r.ayana, r.ritu]
  expect(atSunrise.map((x) => x === null), `${label} values at sunrise`).toEqual(atSunrise.map(() => sr0 === null))
  expect(r.flags.unavailable.includes('udaya'), label).toBe(sr0 === null)
  // kṣaya/vṛddhi and near-boundary need sr0 and sr1 (§15.0.2 `kshayaVriddhi` row).
  if (sr0 === null || sr1 === null) {
    expect([r.tithiVriddhi, r.nakshatraVriddhi], label).toEqual([false, false])
    expect(r.flags.nearBoundary.filter((x) => x !== 'masa'), label).toEqual([])
  }
}

describe('§15.0.2 / §16.2 polar and partly polar records (E6B-X POL-TRO-*, timeanddate.com, U)', () => {
  // New Delhi's ordinary record of the same date (E6a, Drik-verified there): the values at the Tromsø sunrise must equal
  // New Delhi's when no month, sankranti or paksha boundary lies between the two sunrises (checked first). Month ends are
  // roots found from different search starts, so they agree to the §9.1 root tolerance (0.01 s, §15.0.3), not bit for bit.
  function expectDateValuesAsDelhi(r: DayPanchangaFull, label: string): void {
    const sr0 = r.sun.sunrise as number
    const del = dayPanchangaFull(r.date, DELHI, U)
    const d0 = del.sun.sunrise as number
    const [a, b] = [Math.min(sr0, d0), Math.max(sr0, d0)]
    const [m0, m1] = [del.masa?.amanta.start, del.masa?.amanta.end]
    expect(m0 !== undefined && m1 !== undefined && m0 <= a && b < m1, `${label}: one amanta month spans both sunrises`).toBe(true)
    expect(r.sunSignAtSunrise, `${label}: no sankranti between the sunrises`).toBe(del.sunSignAtSunrise)
    const ends = [...r.tithi, ...del.tithi].filter((x) => a < x.start && x.start <= b && (x.index === 0 || x.index === 15))
    expect(ends, `${label}: no paksha boundary between the sunrises`).toEqual([])
    const [ra, da] = [r.masa?.amanta, del.masa?.amanta]
    expect([ra?.name, ra?.adhika, ra?.kshayaFollows], `${label} amanta`).toEqual([da?.name, da?.adhika, da?.kshayaFollows])
    expect(Math.abs((ra?.start ?? NaN) - (da?.start ?? NaN)) * 86400, `${label} amanta start`).toBeLessThan(0.01)
    expect(Math.abs((ra?.end ?? NaN) - (da?.end ?? NaN)) * 86400, `${label} amanta end`).toBeLessThan(0.01)
    expect(r.masa?.purnimanta, `${label} purnimanta`).toStrictEqual(del.masa?.purnimanta)
    expect(r.year, `${label} year`).toStrictEqual(del.year)
    expect([r.paksha, r.ayana, r.ritu], `${label} paksha, ayana, ritu`).toEqual([del.paksha, del.ayana, del.ritu])
  }

  it.each(['POL-TRO-2025-11-26', 'POL-TRO-2025-11-27', 'POL-TRO-2025-05-16', 'POL-TRO-2025-05-17'])('%s: the full record', (id) => {
    const v = vector(id)
    const date = v.input.date as string
    const exp = v.expected as unknown as PolarExpected
    const r = dayPanchangaFull(date, placeOf(v), settingsOf(v))
    for (const k of ['sunrise', 'sunset', 'nextSunrise'] as const) {
      const e = exp[k]
      if (e === null) expect(r.sun[k], `${id} ${k}`).toBeNull()
      else expect(Math.abs(dmin(r.sun[k] as number, jdOfIso(e))), `${id} ${k} (±3 min)`).toBeLessThanOrEqual(3)
    }
    expect(r.vara?.index ?? null).toBe(exp.vara)
    expect(r.flags.unavailable).toEqual(exp.unavailable)
    expect(r.flags.polarUndefined).toBe(exp.polarUndefined)
    expectRecordInvariants(r, id)
    if (r.sun.sunrise !== null) expectDateValuesAsDelhi(r, id)
  })

  it('POL-TRO-2025-11-26 (DAY ∧ ¬NIGHT): the day parts of the record, the night parts null or empty', () => {
    const r = dayPanchangaFull('2025-11-26', TROMSO, U)
    expect([r.rahuKalam, r.yamaganda, r.gulikaKalam].every((x) => x !== null)).toBe(true)
    expect(r.muhurtas?.day.length).toBe(15)
    expect(r.muhurtas?.night).toEqual([])
    expect(r.horas.length).toBe(12)
    expect([r.dinamana === null, r.ratrimana]).toEqual([false, null])
    expect(r.warnings.find((w) => w.code === 'SUNRISE_POLAR')?.message).toBe(
      "No next sunrise at this place for 2025-11-26: the night muhūrtas, the night horās, the night Choghaḍiyā, Niśītha, the night length, the next day's first horā, the next day's first Choghaḍiyā and the kṣaya/vṛddhi tags are not computed.",
    )
  })

  it('POL-TRO-2025-11-27 (no sunrise): W = [jd0, jd0 + 1), the last entry of every list is past the window end', () => {
    const r = dayPanchangaFull('2025-11-27', TROMSO, U)
    expect(r.sun).toMatchObject({ sunrise: null, sunset: null, nextSunrise: null })
    expect([r.masa, r.year, r.paksha, r.udayaTithi]).toEqual([null, null, null, null])
    for (const el of ['tithi', 'nakshatra', 'yoga', 'karana'] as const) expect(r[el][r[el].length - 1]?.pastNextSunrise, el).toBe(true)
  })

  it('the hinduGeometric dates of the same transitions: 2025-05-21 (Wednesday, no sunset) and 2025-11-22 (Saturday, no next sunrise)', () => {
    // hinduGeometric (Sun centre, no refraction) loses the night 4 days later in May and the day 4 days earlier in
    // November than U; the vara is the civil weekday (k = 0 at Tromsø; the sunrise is on the date's own clock date).
    const may = dayPanchangaFull('2025-05-21', TROMSO, H)
    expect([may.sun.sunrise === null, may.sun.sunset, may.sun.nextSunrise, may.vara?.index]).toEqual([false, null, null, 3])
    expect(may.sunriseClock.sunriseClockDate).toBe('same')
    expect(may.flags.unavailable).not.toContain('udaya')
    expect(may.flags.unavailable).toContain('rahuKalam')
    expectRecordInvariants(may, 'H 2025-05-21')
    expectDateValuesAsDelhi(may, 'H 2025-05-21')
    const nov = dayPanchangaFull('2025-11-22', TROMSO, H)
    expect([nov.sun.sunrise === null, nov.sun.sunset === null, nov.sun.nextSunrise, nov.vara?.index]).toEqual([false, false, null, 6])
    expect(nov.flags.unavailable).toEqual(['nightMuhurtas', 'nightHoras', 'nightChoghadiya', 'nishita', 'ratrimana', 'horaFollowing', 'choghadiyaFollowing', 'kshayaVriddhi'])
    expectRecordInvariants(nov, 'H 2025-11-22')
    expectDateValuesAsDelhi(nov, 'H 2025-11-22')
  })

  it('a bounded sweep of the four 2025-26 polar transitions at Tromsø (U and H): every date has a record', () => {
    const windows = [dateRun('2025-05-13', 12), dateRun('2025-07-21', 10), dateRun('2025-11-19', 11), dateRun('2026-01-10', 10)]
    let polar = 0
    for (const [name, s] of [['U', U], ['H', H]] as const) {
      for (const run of windows) {
        let prev: DayPanchangaFull | null = null
        for (const date of run) {
          const r = dayPanchangaFull(date, TROMSO, s)
          expectRecordInvariants(r, `${name} ${date}`)
          if (r.flags.polarUndefined) polar++
          // Consecutive records share the sunrise between them (E5 canonical sunrises, astro-core §6.4.2).
          if (prev !== null && prev.sun.nextSunrise !== null) expect(r.sun.sunrise, `${name} ${date} sr0 = previous sr1`).toBe(prev.sun.nextSunrise)
          prev = r
        }
      }
    }
    expect(polar, 'the sweep reaches polar records').toBeGreaterThan(40)
  }, 120_000)

  // §7, §16.1 "Assembly", §16.2 (Wave 2A engine pass, 2026-12-09): E6a's `dayPanchanga` (the record the dayPanchanga
  // channel serves) nulled every sunrise-dependent item of a day that is not ordinary. It is now the full record of the
  // date there, so the vāra is defined iff sr0 is, and the day parts iff sr0 and ss0 are (astro-core §6.4.3, §15.0.2).
  it('dayPanchanga is the full record on every day that is not ordinary (seeded sweep: 8 polar-belt places, both solstices, out to each transition)', () => {
    let seed = 20261209
    const rnd = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    }
    const iso = (ms: number): string => new Date(ms).toISOString().slice(0, 10)
    const seen = { dates: 0, ordinary: 0, noSunrise: 0, dayOnly: 0, noSunset: 0 }
    const check = (date: string, place: Place, s: CalcSettings, off: number): boolean => {
      seen.dates++
      const label = `${date} ${place.lat.toFixed(3)} ${place.lon.toFixed(3)} ${s.core.sunrise.definition}`
      const rec = dayPanchanga(date, place, s, off)
      if (!rec.flags.polarUndefined) {
        seen.ordinary++
        return false
      }
      expect(rec, label).toEqual(dayPanchangaFull(date, place, s, { fixedOffsetMinutes: off }))
      const { sunrise, sunset } = rec.sun
      expect(rec.vara !== null, `${label} vāra iff sunrise`).toBe(sunrise !== null)
      const dayParts = [rec.rahuKalam, rec.yamaganda, rec.gulikaKalam, rec.horas.length > 0 ? rec.horas : null, rec.choghadiya?.day.length ? rec.choghadiya : null]
      expect(dayParts.map((x) => x !== null), `${label} day parts iff sunrise and sunset`).toEqual(dayParts.map(() => sunrise !== null && sunset !== null))
      if (sunrise === null) seen.noSunrise++
      else if (sunset === null) seen.noSunset++
      else seen.dayOnly++
      return true
    }
    for (let i = 0; i < 8; i++) {
      const lat = (i % 2 === 0 ? 1 : -1) * (66.8 + 5 * rnd())
      const lon = -180 + 360 * rnd()
      const off = Math.round(lon / 15) * 60
      const place: Place = { name: `sweep ${i}`, lat, lon, elevation: 0, tz: 'UTC' }
      const s = i % 4 < 2 ? H : U
      const year = 2020 + Math.floor(rnd() * 10)
      for (const month of [5, 11]) {
        const solstice = Date.UTC(year, month, 21)
        // From the solstice outward in 3-day steps while the days are polar, then the days back to the last polar one
        // (the transition: a day with its sunrise and no sunset, or with its sunrise and sunset and no next sunrise).
        for (const dir of [-1, 1]) {
          let k = 0
          while (k < 120 && check(iso(solstice + k * dir * 86_400_000), place, s, off)) k += 3
          for (let j = Math.max(0, k - 2); j < k; j++) check(iso(solstice + j * dir * 86_400_000), place, s, off)
        }
      }
    }
    // The sweep reaches each kind of day (380 dates): every place has one last sunrise before its polar night (sunrise
    // and sunset, no next sunrise) and one first sunrise of its midnight sun (no sunset).
    expect(seen.ordinary > 0 && seen.noSunrise > 0, JSON.stringify(seen)).toBe(true)
    expect([seen.dayOnly, seen.noSunset], JSON.stringify(seen)).toEqual([8, 8])
  }, 180_000)

  it('§15.14 at 6-hour steps through the November transition (U): every instant has a record whose window contains it', () => {
    const start = jdOfIso('2025-11-24T00:00+00:00')
    for (let i = 0; i < 4 * 6; i++) {
      const t = start + i / 4
      const r = vedicDayPanchanga(t, TROMSO, U)
      expect(r.window.start <= t && t < r.window.end, `t = ${t}`).toBe(true)
      expectRecordInvariants(r, `vedic ${t}`)
    }
  }, 60_000)
})
