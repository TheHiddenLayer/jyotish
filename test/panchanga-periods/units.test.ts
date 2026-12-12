/**
 * Unit tests of src/engine/panchangaPeriods.ts (spec docs/spec/panchanga.md §15–§16) and of the "panchanga2-ext" dump
 * section (§16.4): tables, the pure span rules on synthetic inputs, the warning text, the seams called by
 * `dayPanchanga`, the record overlay, §15.14, and agreement with E6a's day record on ordinary days.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ElementSpan, TimeSpan } from '@shared/types'
import { VARA_LORDS, VIMSHOTTARI_ORDER } from '@shared/constants'
import { initEphemeris, sunriseOnCivilDate } from '@engine/ephemeris'
import { gregorianToJd } from '@engine/math'
import { calendarSettings, dayPanchanga, karanaName, pakshaOfTithi, sunMoonAt } from '@engine/panchanga'
import { mergeCalcSettings } from '@engine/settings'
import { skyHighLatitude } from '@engine/dumpExt/sky'
import type { DumpPanchanga2Ext } from '@engine/dumpExt/panchangaPeriods'
import {
  DAY_UNAVAILABLE_KEYS,
  applyDayDivisions,
  bhadraSpans,
  currentPada,
  dayEvents,
  dayMoonEvents,
  dayRecordFromDivisions,
  dayWindow,
  ghatiWindows,
  isBhadra,
  kalamSpans,
  localMeanMidnight,
  moonEventSettings,
  nakshatraPadaEnds,
  natalDayBala,
  panchangaPeriods,
  polarWarning,
  vedicDayOf,
  type PanchangaDayContext,
} from '@engine/panchangaPeriods'
import { dumpCases } from '../integration/dump-runner'
import { DELHI, E6B, EPHE, H, TROMSO, U, dateRun, divisions, fullDay, geoOn, placeOf } from './helpers'

beforeAll(() => initEphemeris(EPHE))

describe('tables and pure rules', () => {
  it('isBhadra: the movable Vishti karanas 7, 14, …, 56 (§15.10)', () => {
    const bhadra = Array.from({ length: 60 }, (_, k) => k).filter(isBhadra)
    expect(bhadra).toEqual([7, 14, 21, 28, 35, 42, 49, 56])
  })

  it('kalamSpans: the §15.1 table (parts of an 8-part day)', () => {
    const rahu = [8, 2, 7, 5, 6, 4, 3]
    const yama = [5, 4, 3, 2, 1, 7, 6]
    const gulika = [7, 6, 5, 4, 3, 2, 1]
    for (let v = 0; v < 7; v++) {
      const k = kalamSpans(v, 100, 8)
      expect(k.rahuKalam).toEqual({ start: 100 + (rahu[v] as number) - 1, end: 100 + (rahu[v] as number) })
      expect(k.yamaganda).toEqual({ start: 100 + (yama[v] as number) - 1, end: 100 + (yama[v] as number) })
      expect(k.gulikaKalam).toEqual({ start: 100 + (gulika[v] as number) - 1, end: 100 + (gulika[v] as number) })
    }
  })

  it('ghatiWindows: [e.start + g·L/60, e.start + (g + 4)·L/60), kept iff its start is in W, never clipped (§15.9)', () => {
    const mula: ElementSpan = { index: 18, start: 2460000.25, end: 2460001.25 } // L = 1 d: offsets 20 and 56
    const varj = [[50], ...Array.from({ length: 17 }, () => [10]), [20, 56], ...Array.from({ length: 8 }, () => [10])]
    const all = ghatiWindows([mula], varj, { start: 2460000, end: 2460002 })
    expect(all).toEqual([
      { nakshatra: 18, ghati: 20, start: mula.start + 20 / 60, end: mula.start + 24 / 60 },
      { nakshatra: 18, ghati: 56, start: mula.start + 56 / 60, end: mula.start + 60 / 60 },
    ])
    // W ends inside the second window: kept, unclipped.
    const w2 = { start: 2460000, end: mula.start + 57 / 60 }
    expect(ghatiWindows([mula], varj, w2).map((w) => [w.ghati, w.end])).toEqual([
      [20, mula.start + 24 / 60],
      [56, mula.start + 60 / 60],
    ])
    // W starts inside the first window: that window belongs to the previous day.
    expect(ghatiWindows([mula], varj, { start: mula.start + 21 / 60, end: 2460002 }).map((w) => w.ghati)).toEqual([56])
    // Half-open: a window starting exactly at W.end belongs to the next day; exactly at W.start to this one.
    const s56 = mula.start + 56 / 60
    expect(ghatiWindows([mula], varj, { start: 2460000, end: s56 }).map((w) => w.ghati)).toEqual([20])
    expect(ghatiWindows([mula], varj, { start: s56, end: 2460002 }).map((w) => w.ghati)).toEqual([56])
  })

  it('bhadraSpans: each Vishti entry clipped to W, empty clips and other karanas dropped (§15.10)', () => {
    const w: TimeSpan = { start: 10, end: 11 }
    const karana: ElementSpan[] = [
      { index: 56, start: 9.2, end: 10 }, // Vishti ending exactly at W.start: empty clip
      { index: 57, start: 10, end: 10.3 }, // Shakuni (fixed)
      { index: 6, start: 10.3, end: 10.5 },
      { index: 7, start: 10.5, end: 10.9 }, // inside W
      { index: 14, start: 10.95, end: 11.4 }, // crosses W.end
    ]
    expect(bhadraSpans(karana, w)).toEqual([
      { start: 10.5, end: 10.9 },
      { start: 10.95, end: 11 },
    ])
  })

  it('dayWindow and localMeanMidnight (§15.0.3; astro-core §6.2 change 10)', () => {
    expect(dayWindow(5, 6, 1)).toEqual({ start: 5, end: 6 })
    expect(dayWindow(5, null, 1)).toEqual({ start: 5, end: 6 })
    expect(dayWindow(null, null, 1.25)).toEqual({ start: 1.25, end: 2.25 })
    const geo = { lat: DELHI.lat, lon: DELHI.lon, elevation: 0 }
    expect(localMeanMidnight('2025-01-14', geo)).toBe(gregorianToJd(2025, 1, 14) - DELHI.lon / 360)
    expect(localMeanMidnight('2025-01-14', { ...geo, dateLineShift: 1 })).toBe(gregorianToJd(2025, 1, 14) - 1 - DELHI.lon / 360)
  })

  // Updated (engine cohesion pass, 2026-12-09): the messages end "are not computed" ("is not computed"), not the
  // developer's "undefined" (panchanga §15.0.2 change log); causes, names and data are unchanged.
  it('polarWarning: text and comma-joined data (§15.0.2, §16.3)', () => {
    const w = polarWarning('2025-11-26', ['nextSunrise'], ['nightMuhurtas', 'nishita'])
    expect(w).toEqual({
      code: 'SUNRISE_POLAR',
      severity: 'warning',
      message: 'No next sunrise at this place for 2025-11-26: the night muhūrtas and Niśītha are not computed.',
      source: 'panchanga §15.0.2; astro-core §6.4',
      data: { missing: 'nextSunrise', unavailable: 'nightMuhurtas,nishita' },
    })
    expect(polarWarning('2025-07-26', ['previousSunrise'], ['brahmaMuhurta']).message).toBe(
      'No previous sunrise at this place for 2025-07-26: Brāhma muhūrta is not computed.',
    )
    expect(polarWarning('2025-05-17', ['sunset', 'nextSunrise'], ['rahuKalam', 'yamaganda', 'gulikaKalam']).message).toBe(
      'No sunset and next sunrise at this place for 2025-05-17: Rāhu kāla, Yamagaṇḍa and Gulika kāla are not computed.',
    )
    // "and" joins list items only: the kṣaya/vṛddhi item is one name, so the list cannot be misread.
    expect(polarWarning('2025-11-27', ['sunrise'], ['vara', 'udaya', 'kshayaVriddhi']).message).toBe(
      'No sunrise at this place for 2025-11-27: the vāra, the values at sunrise and the kṣaya/vṛddhi tags are not computed.',
    )
  })

  it('polarWarning messages: one IAST name per key, no "and" inside a name, no section reference (§15.0.2)', () => {
    const all = polarWarning('2025-11-27', ['sunrise'], DAY_UNAVAILABLE_KEYS)
    const names = all.message.slice(all.message.indexOf(': ') + 2, -' are not computed.'.length)
    // n names joined by n − 2 commas and one " and ": splitting at both gives the n names back.
    expect(names.split(/, | and /)).toHaveLength(DAY_UNAVAILABLE_KEYS.length)
    for (const reason of [
      null,
      { at: 2459038.3358, kind: 'startsNextDay' as const },
      { at: 2463010.255, kind: 'beforeLocalMeanMidnight' as const },
      { at: 2459038.79, kind: 'beforeDateSunrise' as const },
    ]) {
      expect(polarWarning('2025-11-27', ['sunrise'], DAY_UNAVAILABLE_KEYS, reason).message).not.toMatch(/§|astro-core|panchanga /)
    }
  })

  it('polarWarning item names are the §15.0.2 names table, one per key', () => {
    const spec = readFileSync(resolve('docs/spec/panchanga.md'), 'utf8')
    const sec = spec.slice(spec.indexOf('#### 15.0.2 Availability'), spec.indexOf('#### 15.0.3'))
    const table = sec.slice(sec.indexOf('| Key | Name | Key | Name |'), sec.indexOf('Example: "No next sunrise'))
    const names = new Map([...table.matchAll(/\| `(\w+)` \| ([^|]+?) (?=\|)/g)].map((m) => [m[1], m[2]]))
    expect([...names.keys()].sort()).toEqual([...DAY_UNAVAILABLE_KEYS].sort())
    for (const key of DAY_UNAVAILABLE_KEYS) {
      expect(polarWarning('2025-11-27', ['sunrise'], [key]).message, key).toBe(`No sunrise at this place for 2025-11-27: ${names.get(key)} is not computed.`)
    }
  })

  it('polarWarning with a clock sunrise (§15.0.2, §15.0.5): never "No sunrise"; the instant and kind in data', () => {
    const a = polarWarning('2020-07-07', ['sunrise'], ['vara', 'udaya'], { at: 2459038.3358, kind: 'startsNextDay' })
    expect(a.message).toBe("The Sun rises during 2020-07-07 at this place, but that sunrise starts the next date's Vedic day: the vāra and the values at sunrise are not computed.")
    expect(a.data).toEqual({ missing: 'sunrise', unavailable: 'vara,udaya', clockSunrise: 2459038.3358, clockSunriseKind: 'startsNextDay' })
    const b = polarWarning('2031-05-24', ['sunrise'], ['vara'], { at: 2463010.255, kind: 'beforeLocalMeanMidnight' })
    expect(b.message).toBe("The Sun rises during 2031-05-24 at this place, but before local mean midnight, so it is not this date's sunrise: the vāra is not computed.")
    expect(b.data?.['clockSunriseKind']).toBe('beforeLocalMeanMidnight')
  })

  it('polarWarning before the date sunrise (§15.0.2, §15.14 second branch): the later sunrise in data.dateSunrise', () => {
    const c = polarWarning('2020-07-08', ['sunrise'], ['vara'], { at: 2459038.79, kind: 'beforeDateSunrise' })
    expect(c.message).toBe('At this place no Vedic day is running at this instant, which is before the sunrise that begins the Vedic day of 2020-07-08: the vāra is not computed.')
    expect(c.data).toEqual({ missing: 'sunrise', unavailable: 'vara', dateSunrise: 2459038.79 })
  })

  it('DAY_UNAVAILABLE_KEYS is the last column of the §15.0.2 table, in table order (a repeated key at its first row)', () => {
    const spec = readFileSync(resolve('docs/spec/panchanga.md'), 'utf8')
    const start = spec.indexOf('#### 15.0.2 Availability')
    const end = spec.indexOf('#### 15.0.3', start)
    const rows = spec
      .slice(start, end)
      .split('\n')
      .filter((l) => l.startsWith('| ') && !l.startsWith('| Record') && !l.startsWith('|---'))
    const keys = rows.flatMap((l) => {
      const cells = l.split('|')
      const last = cells[cells.length - 2] ?? ''
      return [...last.matchAll(/`([a-zA-Z]+)`/g)].map((m) => m[1] as string)
    })
    expect([...new Set(keys)]).toEqual([...DAY_UNAVAILABLE_KEYS])
  })

  it('moonEventSettings returns the settings object itself when already hinduGeometric without elevation', () => {
    expect(moonEventSettings(H)).toBe(H)
    expect(moonEventSettings(U)).not.toBe(U)
  })
})

describe('§15.0.1 day events', () => {
  it('no sunrise: every event NONE; a non-canonical sr0 is an internal error', () => {
    const geo = geoOn('2025-01-14', DELHI, U)
    expect(dayEvents(null, geo, U)).toEqual({
      events: { sunrise: null, sunset: null, nextSunrise: null, previousSunrise: null, previousSunset: null },
      availability: { day: false, night: false, previousNight: false },
      vara: null,
    })
    const sr0 = sunriseOnCivilDate(2025, 1, 14, geo, U) as number
    expect(() => dayEvents(sr0 + 1e-3, geo, U)).toThrow(/G4/)
  })

  it('the previous events are the previous date’s sr0 and ss0 bit for bit', () => {
    for (const date of dateRun('2025-03-01', 5)) {
      const dd = divisions(date, DELHI, H)
      const prevDate = new Date(`${date}T00:00:00Z`)
      prevDate.setUTCDate(prevDate.getUTCDate() - 1)
      const prev = divisions(prevDate.toISOString().slice(0, 10), DELHI, H)
      expect(dd.events.previousSunrise).toBe(prev.events.sunrise)
      expect(dd.events.previousSunset).toBe(prev.events.sunset)
      expect(prev.events.nextSunrise).toBe(dd.events.sunrise)
    }
  })
})

describe('agreement with the day record of E6a on ordinary days', () => {
  const DAY = E6B.vectors.filter((v) => v.kind === 'dayPanchanga')

  it.each(DAY.map((v) => [v.id, v] as const))('%s: events, lists, udaya / kshaya / vriddhi, pada ends', (_id, v) => {
    const date = v.input.date as string
    const place = placeOf(v)
    const s = mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } } })
    const rec = dayPanchanga(date, place, s)
    const dd = divisions(date, place, s)
    expect([rec.sun.sunrise, rec.sun.sunset, rec.sun.nextSunrise]).toEqual([dd.events.sunrise, dd.events.sunset, dd.events.nextSunrise])
    expect(rec.vara).toEqual(dd.vara)
    expect(rec.udayaTithi).toBe(dd.status.udaya?.tithi)
    expect(rec.udayaNakshatra).toBe(dd.status.udaya?.nakshatra)
    expect(rec.udayaYoga).toBe(dd.status.udaya?.yoga)
    expect(rec.tithiVriddhi).toBe(dd.status.vriddhi.tithi)
    expect(rec.nakshatraVriddhi).toBe(dd.status.vriddhi.nakshatra)
    expect(rec.tithi.map((e) => e.kshaya)).toEqual(dd.status.kshaya.tithi)
    expect(rec.nakshatra.map((e) => e.kshaya)).toEqual(dd.status.kshaya.nakshatra)
    expect(rec.yoga.map((e) => e.kshaya)).toEqual(dd.status.kshaya.yoga)
    expect(rec.nakshatra.map((e) => e.padaEnds)).toEqual(dd.padaEnds)
    // The seams dayPanchanga calls give the same periods and moon events as dayDivisions.
    expect(rec.periods).toEqual(dd.periods)
    expect(rec.moonEvents).toEqual(dd.moonEvents)
  })

  it('panchangaPeriods / dayMoonEvents seams on a context built from the record', () => {
    const date = '2025-01-14'
    const s = U
    const dd = divisions(date, DELHI, s)
    const rec = dayPanchanga(date, DELHI, s)
    const ctx: PanchangaDayContext = {
      date,
      geo: geoOn(date, DELHI, s),
      settings: s,
      sunrise: dd.events.sunrise as number,
      sunset: dd.events.sunset as number,
      nextSunrise: dd.events.nextSunrise as number,
      vara: dd.vara?.index as number,
      nakshatra: rec.nakshatra,
    }
    expect(panchangaPeriods(ctx)).toEqual(dd.periods)
    expect(dayMoonEvents(ctx)).toEqual(dd.moonEvents)
  })

  it('currentPada (§15.13) at the pada boundaries is half-open', () => {
    const dd = divisions('2025-01-15', DELHI, U)
    const e = dd.lists.nakshatra[1] as ElementSpan
    const ends = dd.padaEnds[1] as number[]
    expect(ends).toEqual(nakshatraPadaEnds(e, U))
    expect(currentPada(e, ends, e.start)).toBe(1)
    expect(currentPada(e, ends, ends[0] as number)).toBe(2)
    expect(currentPada(e, ends, (ends[2] as number) - 1e-9)).toBe(3)
    expect(currentPada(e, ends, ends[2] as number)).toBe(4)
    expect(currentPada(e, ends, e.end)).toBeNull()
  })
})

describe('applyDayDivisions (§16.1 overlay)', () => {
  it('overlays the ★ fields; karana kshaya false and bhadra tags; natal passed through', () => {
    const date = '2025-01-12'
    const rec = dayPanchanga(date, DELHI, U)
    const natal = { nakshatra: 4, sign: 1 as const }
    const dd = divisions(date, DELHI, U, natal)
    const full = applyDayDivisions(rec, dd, U)
    expect(full.window).toEqual(dd.window)
    expect(full.karana.map((k) => k.kshaya)).toEqual(rec.karana.map(() => false))
    expect(full.karana.map((k) => k.bhadra)).toEqual(rec.karana.map((k) => isBhadra(k.index)))
    expect(full.moonRashi.map((m) => m.end)).toEqual(rec.moonRashi.map((m) => m.end))
    expect(full.moonRashi[0]?.start).toBe(dd.lists.moonRashi[0]?.start)
    expect(full.natal).toEqual(dd.natal)
    expect(full.flags).toEqual({ nearBoundary: rec.flags.nearBoundary, polarUndefined: false, unavailable: [] })
    expect(full.warnings.filter((w) => w.code === 'SUNRISE_POLAR')).toEqual([])
    expect('natal' in applyDayDivisions(rec, divisions(date, DELHI, U), U)).toBe(false)
  })

  it('refuses a record and divisions of different dates', () => {
    const rec = dayPanchanga('2025-01-12', DELHI, U)
    expect(() => applyDayDivisions(rec, divisions('2025-01-13', DELHI, U), U)).toThrow(/different dates/)
    expect(() => dayRecordFromDivisions(rec, divisions('2025-01-13', DELHI, U), U)).toThrow(/different dates/)
  })

  it("refuses an ordinary record whose lists were not built over the divisions' window (§15.0.3)", () => {
    const rec = dayPanchanga('2025-01-12', DELHI, U)
    const dd = divisions('2025-01-12', DELHI, U)
    expect(() => applyDayDivisions({ ...rec, tithi: rec.tithi.slice(1) }, dd, U)).toThrow(/tithi list of 2025-01-12 differs/)
    expect(() => applyDayDivisions({ ...rec, moonRashi: rec.moonRashi.slice(1) }, dd, U)).toThrow(/Moon-sign list/)
  })

  it('a polar-night date gets exactly one SUNRISE_POLAR warning, the §15.0.2 one', () => {
    const full = fullDay('2025-11-27', TROMSO, U)
    const polar = full.warnings.filter((w) => w.code === 'SUNRISE_POLAR')
    expect(polar.length).toBe(1)
    expect(polar[0]?.data?.missing).toBe('sunrise')
    expect(full.flags.unavailable).toEqual(divisions('2025-11-27', TROMSO, U).unavailable)
    expect(full.vara).toBeNull()
  })
})

describe('natal bala (§15.12)', () => {
  it('rejects a natal Moon outside 0..26 / 0..11', () => {
    const w = divisions('2025-01-14', DELHI, U).window
    expect(() => natalDayBala({ nakshatra: 27, sign: 0 }, w, U)).toThrow(RangeError)
    expect(() => natalDayBala({ nakshatra: 1.5, sign: 0 }, w, U)).toThrow(RangeError)
    expect(() => natalDayBala({ nakshatra: 0, sign: 12 as never }, w, U)).toThrow(RangeError)
  })

  it('tara counts from the janma nakshatra (janma itself is not favourable); chandra house and ashtama', () => {
    const w = divisions('2025-01-14', DELHI, U).window
    const transit = divisions('2025-01-14', DELHI, U).lists.nakshatra.map((e) => e.index)
    for (const j of [0, 6, 7, 20, 26]) {
      const b = natalDayBala({ nakshatra: j, sign: 0 }, w, U)
      b.tara.forEach((t, i) => {
        const c = (((transit[i] as number) - j + 27) % 27) + 1
        const r = ((c - 1) % 9) + 1
        expect([t.tara.count, t.tara.tara, t.favourable]).toEqual([c, r, [2, 4, 6, 8, 9].includes(r)])
      })
    }
    const ch = natalDayBala({ nakshatra: 0, sign: 8 }, w, U).chandra
    expect(ch.map((c) => [c.sign, c.houseFromNatalMoon, c.ashtama, c.favourable])).toEqual([[3, 8, true, false]])
  })

  it('dayDivisions: natal absent when not given, null when given as null', () => {
    expect('natal' in divisions('2025-01-14', DELHI, U)).toBe(false)
    expect(divisions('2025-01-14', DELHI, U, null).natal).toBeNull()
  })
})

describe('following elements (§15.13)', () => {
  it('tithi paksha, nakshatra lord, karana name and bhadra', () => {
    for (const date of dateRun('2025-01-10', 10)) {
      const dd = divisions(date, DELHI, U)
      for (const t of dd.following.tithi) expect({ paksha: t.paksha, numberInPaksha: t.numberInPaksha }).toEqual(pakshaOfTithi(t.index))
      for (const n of dd.following.nakshatra) expect(n.lord).toBe(VIMSHOTTARI_ORDER[n.index % 9])
      for (const k of dd.following.karana) {
        expect(k.name).toBe(karanaName(k.index, U.panchanga.karana.fixedOrder))
        expect(k.bhadra).toBe(isBhadra(k.index))
      }
    }
  })
})

describe('choghadiya first parts (§15.5 text)', () => {
  it('day Sun Udveg, Mon Amrit, Tue Rog, Wed Labh, Thu Shubh, Fri Chal, Sat Kaal; night Sun Shubh, Mon Chal, Tue Kaal, Wed Udveg, Thu Amrit, Fri Rog, Sat Labh', () => {
    const day = ['Udveg', 'Amrit', 'Rog', 'Labh', 'Shubh', 'Chal', 'Kaal']
    const night = ['Shubh', 'Chal', 'Kaal', 'Udveg', 'Amrit', 'Rog', 'Labh']
    for (const date of dateRun('2025-01-12', 7)) {
      const dd = divisions(date, DELHI, U)
      const v = dd.vara?.index as number
      expect(dd.choghadiya?.day[0]?.name).toBe(day[v])
      expect(dd.choghadiya?.night[0]?.name).toBe(night[v])
      expect(dd.choghadiya?.day[0]?.lord).toBe(VARA_LORDS[v])
      expect(dd.horas[0]?.lord).toBe(VARA_LORDS[v])
    }
  })
})

describe('§15.14 vedicDayOf', () => {
  it('before sunrise: the previous civil date; after: the date; a polar night: the local-mean date without sunrise', () => {
    const geo = geoOn('2025-01-15', DELHI, U)
    const dd = divisions('2025-01-15', DELHI, U)
    const sr0 = dd.events.sunrise as number
    expect(vedicDayOf(sr0 - 1 / 1440, geo, U)).toEqual({ date: '2025-01-14', sunrise: divisions('2025-01-14', DELHI, U).events.sunrise })
    expect(vedicDayOf(sr0, geo, U)).toEqual({ date: '2025-01-15', sunrise: sr0 })
    const tgeo = geoOn('2025-12-10', TROMSO, U)
    const noon = gregorianToJd(2025, 12, 10, 12) - TROMSO.lon / 360
    expect(vedicDayOf(noon, tgeo, U)).toEqual({ date: '2025-12-10', sunrise: null })
  })
})

describe('"panchanga2-ext" dump section (§16.4)', () => {
  const entries = dumpCases([
    { id: 'J2000-Ujjain', jd_ut: 2451545.0, lat: 23.1765, lon: 75.7885, alt: 0, tz_offset_hours: 5.5 },
    { id: 'north-66', jd_ut: 2469807.25, lat: 66, lon: 25.7, alt: 0, tz_offset_hours: 2 },
    { id: 'tromso-midnight-sun', jd_ut: 2460837.0, lat: 69.6489, lon: 18.95508, alt: 0, tz_offset_hours: 2 }, // 2025-06-10 12:00 UT
  ])
  const sections = entries.map((e) => {
    if ('error' in e) throw new Error(e.error)
    return { id: e.id, ext: (e as unknown as Record<string, unknown>)['panchanga2-ext'] as DumpPanchanga2Ext }
  })

  it('has the §16.4 keys; P1 is the sky-ext high latitude; every instant is a *_jd key', () => {
    for (const { ext } of sections) {
      expect(Object.keys(ext)).toEqual(['date', 'places', 'vedic_day'])
      expect(ext.places.length).toBe(2)
      expect(ext.places[1].lat).toBe(skyHighLatitude(ext.places[0].lat))
      for (const place of ext.places) {
        expect(Object.keys(place)).toEqual([
          'lat', 'sun', 'clock', 'sunrise_clock_date', 'clock_sunrise', 'window', 'day', 'night', 'prev_night', 'vara', 'dinamana',
          'ratrimana', 'elements', 'udaya', 'vriddhi', 'following', 'rahu_kalam', 'yamaganda', 'gulika_kalam', 'abhijit', 'muhurtas',
          'horas', 'hora_following', 'choghadiya', 'choghadiya_following', 'periods', 'moon_events', 'natal', 'unavailable', 'missing',
          'polar_undefined',
        ])
        // §15.0.5 / §16.4: the case's fixed-offset clock; the flag's date exactly when there is a sunrise.
        expect(place.sunrise_clock_date === null).toBe(place.sun.sunrise_jd === null)
        expect(place.clock.end_jd - place.clock.start_jd).toBe(1)
      }
      // No float outside a *_jd key except lat and the two lengths.
      const walk = (o: unknown, key: string): void => {
        if (typeof o === 'number' && !Number.isInteger(o)) expect(key.endsWith('_jd') || ['lat', 'dinamana', 'ratrimana'].includes(key), key).toBe(true)
        else if (Array.isArray(o)) o.forEach((x) => walk(x, key))
        else if (o !== null && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, k)
      }
      walk(ext, '')
      expect(JSON.parse(JSON.stringify(ext))).toEqual(ext)
    }
  })

  it('the vedic day contains the case instant; places carry the §15.0.2 availability', () => {
    const instants: Record<string, number> = { 'J2000-Ujjain': 2451545.0, 'north-66': 2469807.25, 'tromso-midnight-sun': 2460837.0 }
    for (const { id, ext } of sections) {
      const w = ext.vedic_day.window
      const t = instants[id] as number
      expect(w.start_jd <= t && t < w.end_jd).toBe(true)
      for (const p of ext.places) {
        expect(p.polar_undefined).toBe(p.unavailable.length > 0)
        expect(p.day).toBe(p.sun.sunrise_jd !== null && p.sun.sunset_jd !== null)
        expect(p.vara === null).toBe(p.sun.sunrise_jd === null)
      }
    }
    // The Tromsø case (2025-06-10, default hinduGeometric sunrise) is a midnight-sun day at P0: no sunrise, no vara.
    const tromso = sections.find((s) => s.id === 'tromso-midnight-sun')?.ext
    expect(tromso?.places[0].sun.sunrise_jd).toBeNull()
    expect(tromso?.places[0].unavailable).toContain('vara')
    expect(tromso?.places[0].clock_sunrise).toBeNull() // the Sun does not rise that day: no clock sunrise either
  })

  it('§16.4 clock: c0 = julday(Y, M, D, 0h) − tz_offset_hours/24 (J2000-Ujjain: 2000-01-01, UTC+5:30)', () => {
    const ujjain = sections.find((s) => s.id === 'J2000-Ujjain')?.ext
    expect(ujjain?.date).toBe('2000-01-01')
    expect(ujjain?.places[0].clock).toEqual({ start_jd: 2451544.5 - 5.5 / 24, end_jd: 2451544.5 - 5.5 / 24 + 1 })
    expect([ujjain?.places[0].sunrise_clock_date, ujjain?.places[0].clock_sunrise]).toEqual(['same', null])
  })

  it('§16.4 P1 stands at 1000 m: under useElevation its refracted sunrise takes the dip and moves earlier', () => {
    const base = { id: 'north-66', jd_ut: 2469807.25, lat: 66, lon: 25.7, alt: 0, tz_offset_hours: 2 }
    const ulr = { core: { sunrise: { definition: 'upperLimbRefracted' } } }
    const [flat, dip] = dumpCases([
      { ...base, id: 'flat', dump_settings: { calc: ulr } },
      { ...base, id: 'dip', dump_settings: { calc: { core: { sunrise: { definition: 'upperLimbRefracted', useElevation: true } } } } },
    ]).map((e) => {
      if ('error' in e) throw new Error(e.error)
      return (e as unknown as Record<string, unknown>)['panchanga2-ext'] as DumpPanchanga2Ext
    })
    // P0 has altitude 0: unchanged. P1 (1000 m): the dip of Review log change 11 brings the sunrise forward.
    expect(dip?.places[0].sun).toEqual(flat?.places[0].sun)
    const r0 = flat?.places[1].sun.sunrise_jd
    const r1 = dip?.places[1].sun.sunrise_jd
    if (typeof r0 !== 'number' || typeof r1 !== 'number') throw new Error('P1 has no sunrise on this date')
    expect(r1).toBeLessThan(r0)
  })
})

describe('E6b step 3 reconciliation (TS ↔ oracle variant sweep)', () => {
  it('pada ends are on the calendar basis, like their nakshatra entry (§2.5.3, §15.13): calendarAyanamsa RAMAN and KRISHNAMURTI', () => {
    for (const cal of ['RAMAN', 'KRISHNAMURTI'] as const) {
      const s = mergeCalcSettings({ panchanga: { calendarAyanamsa: cal } })
      const dd = divisions('2025-01-15', DELHI, s)
      dd.lists.nakshatra.forEach((e, i) => {
        const ends = dd.padaEnds[i] as number[]
        expect(e.start < (ends[0] as number) && (ends[0] as number) < (ends[1] as number)).toBe(true)
        expect((ends[1] as number) < (ends[2] as number) && (ends[2] as number) < (ends[3] as number)).toBe(true)
        expect(ends[3]).toBe(e.end)
        for (let p = 1; p <= 3; p++) {
          const moon = sunMoonAt(ends[p - 1] as number, calendarSettings(s)).moon
          const target = ((e.index * 4 + p) * 10) / 3
          const d = ((((moon - target + 180) % 360) + 360) % 360) - 180
          expect(Math.abs(d), `${cal} nakshatra ${e.index} pada ${p}`).toBeLessThan(2e-6)
        }
      })
    }
  })

  it("the dump's natal input is the chart's own Moon, topocentric when the chart is (§8.2, §15.12, §16.4; E6A-X TOPO-02)", () => {
    interface TopoVector {
      id: string
      input: { jdUt: number; place: { lat: number; lon: number; elevation: number } }
      expected: Record<'geocentric (birth fields)' | 'topocentric', { nakshatra: number; moonSign: number }>
    }
    const e6a = JSON.parse(readFileSync(resolve('test/fixtures/external/E6a.json'), 'utf8')) as { vectors: TopoVector[] }
    const v = e6a.vectors.find((x) => x.id === 'TOPO-02')
    if (v === undefined) throw new Error('E6A-X TOPO-02 missing')
    const base = { jd_ut: v.input.jdUt, lat: v.input.place.lat, lon: v.input.place.lon, alt: v.input.place.elevation, tz_offset_hours: 5.5 }
    const [geo, topo] = dumpCases([
      { id: 'TOPO-02-geo', ...base },
      { id: 'TOPO-02-topo', ...base, dump_settings: { calc: { core: { positions: { topocentric: true } } } } },
    ]).map((e) => {
      if ('error' in e) throw new Error(e.error)
      return (e as unknown as Record<string, unknown>)['panchanga2-ext'] as DumpPanchanga2Ext
    })
    const g = v.expected['geocentric (birth fields)']
    const t = v.expected.topocentric
    for (const p of geo?.places ?? []) expect([p.natal.moon_nakshatra, p.natal.moon_sign]).toEqual([g.nakshatra, g.moonSign])
    for (const p of topo?.places ?? []) {
      expect([p.natal.moon_nakshatra, p.natal.moon_sign]).toEqual([t.nakshatra, t.moonSign])
      expect(p.natal.tara.map((r) => r.count)).toEqual(p.natal.tara.map((r) => ((r.nakshatra - t.nakshatra + 27) % 27) + 1))
    }
    expect(geo?.places.length).toBe(2)
    expect(topo?.places.length).toBe(2)
  })
})
