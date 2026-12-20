/**
 * Day panchanga (spec panchanga §16): every sunrise-dependent vector of §17.4 (both sunrise conventions), §17.8
 * (Rahu/Yama/Gulika/Abhijit, U and H, DRIK), §17.9 (hora and choghadiya), §17.10 (ayana/ritu), plus polar and
 * setting variants. COMPUTED ±1 s; DRIK ±1 min (U convention).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, DayPanchanga, Place } from '@shared/types'
import { initEphemeris } from '@engine/ephemeris'
import { mergeCalcSettings } from '@engine/settings'
import { dayPanchanga, parseCivilDate } from '@engine/panchanga'
import { TimeError } from '@engine/time'
import { CEST, CHENNAI, DELHI, dsec, EPHE, H, hhmmFloor, IST, jdAt, TROMSO, TRONDHEIM, U } from './helpers'

/** test/fixtures/external/E6b.json (E6B-X): the DRIK-CH2 choghadiya pages, as this file reads them. */
interface ChogPage {
  id: string
  kind: string
  input: { date: string; place: { name: string; lat: number; lon: number; elevation: number; tz: string }; settings: unknown }
  expected: { vara: number; day: { lord: string; drikLabel: string }[]; night: { lord: string; drikLabel: string }[] }
}
const E6B = JSON.parse(readFileSync(resolve('test/fixtures/external/E6b.json'), 'utf8')) as { vectors: ChogPage[] }

beforeAll(() => initEphemeris(EPHE))

const cache = new Map<string, DayPanchanga>()
function day(date: string, place: Place, s: CalcSettings): DayPanchanga {
  const key = `${date}|${place.name}|${JSON.stringify(s.core.sunrise)}|${JSON.stringify(s.panchanga)}`
  let d = cache.get(key)
  if (!d) {
    d = dayPanchanga(date, place, s)
    cache.set(key, d)
  }
  return d
}

/** Next calendar date "YYYY-MM-DD". */
function nextDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

const expectWithin = (actual: number | null | undefined, expected: number, sec: number): void => {
  expect(actual).not.toBeNull()
  expect(actual).not.toBeUndefined()
  expect(Math.abs(dsec(actual ?? NaN, expected))).toBeLessThanOrEqual(sec)
}

// ---------------------------------------------------------------------------------------------------
// spec panchanga §17.4 (all rows)
// ---------------------------------------------------------------------------------------------------

interface SunRow {
  place: Place
  date: string
  offset: number
  vara: number
  /** U sunrise / sunset / next sunrise (local hh:mm:ss; next sunrise on the next date), null if not given */
  U: [string, string, string | null]
  H: [string, string, string] | null
  drik: [string, string]
  udayaTithi: number
  /** 'normal' | 'vriddhi' | kshaya tithi index (0-based) */
  status: 'normal' | 'vriddhi' | { kshaya: number } | null
  amanta: [number, boolean]
  purnimanta: [number, boolean]
}

// masa indices: 0 Chaitra … 6 Ashwina, 7 Kartika, 8 Margashirsha, 9 Pausha, 10 Magha, 11 Phalguna
const SUN_ROWS: SunRow[] = [
  { place: DELHI, date: '2024-10-31', offset: IST, vara: 4, U: ['06:32:34', '17:36:28', '06:33:17'], H: ['06:36:29', '17:32:33', '06:37:13'], drik: ['06:32', '17:36'], udayaTithi: 28, status: 'normal', amanta: [6, false], purnimanta: [7, false] },
  { place: DELHI, date: '2024-11-01', offset: IST, vara: 5, U: ['06:33:17', '17:35:42', '06:34:00'], H: ['06:37:13', '17:31:47', '06:37:56'], drik: ['06:33', '17:36'], udayaTithi: 29, status: 'normal', amanta: [6, false], purnimanta: [7, false] },
  { place: DELHI, date: '2025-01-14', offset: IST, vara: 2, U: ['07:15:04', '17:45:27', '07:14:58'], H: ['07:19:12', '17:41:19', '07:19:06'], drik: ['07:15', '17:46'], udayaTithi: 15, status: 'normal', amanta: [9, false], purnimanta: [10, false] },
  { place: DELHI, date: '2025-01-15', offset: IST, vara: 3, U: ['07:14:58', '17:46:16', null], H: null, drik: ['07:15', '17:46'], udayaTithi: 16, status: null, amanta: [9, false], purnimanta: [10, false] },
  { place: DELHI, date: '2025-02-27', offset: IST, vara: 4, U: ['06:48:17', '18:19:38', '06:47:16'], H: ['06:52:06', '18:15:49', '06:51:05'], drik: ['06:48', '18:20'], udayaTithi: 28, status: { kshaya: 29 }, amanta: [10, false], purnimanta: [11, false] },
  { place: DELHI, date: '2025-04-29', offset: IST, vara: 2, U: ['05:42:08', '18:55:08', '05:41:16'], H: ['05:46:03', '18:51:13', '05:45:11'], drik: ['05:42', '18:55'], udayaTithi: 1, status: 'normal', amanta: [1, false], purnimanta: [1, false] },
  { place: DELHI, date: '2025-10-20', offset: IST, vara: 1, U: ['06:25:01', '17:46:23', '06:25:40'], H: ['06:28:52', '17:42:33', '06:29:30'], drik: ['06:25', '17:46'], udayaTithi: 28, status: null, amanta: [6, false], purnimanta: [7, false] },
  { place: DELHI, date: '2025-10-21', offset: IST, vara: 2, U: ['06:25:40', '17:45:25', '06:26:18'], H: ['06:29:30', '17:41:34', '06:30:09'], drik: ['06:26', '17:45'], udayaTithi: 29, status: null, amanta: [6, false], purnimanta: [7, false] },
  { place: DELHI, date: '2025-12-19', offset: IST, vara: 5, U: ['07:08:33', '17:27:47', '07:09:06'], H: ['07:12:47', '17:23:34', '07:13:19'], drik: ['07:09', '17:28'], udayaTithi: 29, status: 'vriddhi', amanta: [8, false], purnimanta: [9, false] },
  { place: DELHI, date: '2026-04-20', offset: IST, vara: 1, U: ['05:50:50', '18:49:40', '05:49:50'], H: ['05:54:41', '18:45:49', '05:53:42'], drik: ['05:51', '18:50'], udayaTithi: 2, status: { kshaya: 3 }, amanta: [1, false], purnimanta: [1, false] },
  { place: DELHI, date: '2026-05-10', offset: IST, vara: 0, U: ['05:33:41', '19:01:40', '05:33:01'], H: ['05:37:41', '18:57:40', '05:37:01'], drik: ['05:34', '19:02'], udayaTithi: 22, status: null, amanta: [1, false], purnimanta: [2, false] },
  { place: DELHI, date: '2026-06-05', offset: IST, vara: 5, U: ['05:23:00', '19:16:18', '05:22:54'], H: ['05:27:10', '19:12:08', '05:27:04'], drik: ['05:23', '19:16'], udayaTithi: 19, status: null, amanta: [2, true], purnimanta: [2, true] },
  { place: DELHI, date: '2026-06-15', offset: IST, vara: 1, U: ['05:22:54', '19:20:17', '05:23:01'], H: ['05:27:06', '19:16:05', '05:27:12'], drik: ['05:23', '19:20'], udayaTithi: 29, status: { kshaya: 0 }, amanta: [2, true], purnimanta: [2, true] },
  { place: DELHI, date: '2026-06-20', offset: IST, vara: 6, U: ['05:23:38', '19:21:41', '05:23:50'], H: ['05:27:50', '19:17:29', '05:28:02'], drik: ['05:24', '19:22'], udayaTithi: 5, status: null, amanta: [2, false], purnimanta: [2, false] },
  { place: DELHI, date: '2026-07-05', offset: IST, vara: 0, U: ['05:28:23', '19:22:51', '05:28:49'], H: ['05:32:33', '19:18:40', '05:32:59'], drik: ['05:28', '19:23'], udayaTithi: 19, status: null, amanta: [2, false], purnimanta: [3, false] },
  { place: CHENNAI, date: '2025-01-14', offset: IST, vara: 2, U: ['06:34:59', '18:00:59', '06:35:09'], H: ['06:38:39', '17:57:20', '06:38:48'], drik: ['06:35', '18:01'], udayaTithi: 15, status: null, amanta: [9, false], purnimanta: [10, false] },
  { place: TRONDHEIM, date: '2025-06-21', offset: CEST, vara: 6, U: ['03:02:37', '23:37:53', '03:02:54'], H: ['03:19:47', '23:20:43', '03:20:03'], drik: ['03:02', '23:38'], udayaTithi: 24, status: null, amanta: [2, false], purnimanta: [3, false] },
]

function checkSun(d: DayPanchanga, row: SunRow, times: [string, string, string | null]): void {
  expectWithin(d.sun.sunrise, jdAt(`${row.date} ${times[0]}`, row.offset), 1)
  expectWithin(d.sun.sunset, jdAt(`${row.date} ${times[1]}`, row.offset), 1)
  if (times[2] !== null) expectWithin(d.sun.nextSunrise, jdAt(`${nextDate(row.date)} ${times[2]}`, row.offset), 1)
}

describe('spec panchanga §17.4 sunrise-dependent day vectors', () => {
  for (const row of SUN_ROWS) {
    describe(`${row.place.name} ${row.date}`, () => {
      it('U: sunrise/sunset/next sunrise (±1 s) and DRIK (±1 min)', () => {
        const d = day(row.date, row.place, U)
        checkSun(d, row, row.U)
        expect(Math.abs(dsec(d.sun.sunrise ?? NaN, jdAt(`${row.date} ${row.drik[0]}`, row.offset))) / 60).toBeLessThanOrEqual(1)
        expect(Math.abs(dsec(d.sun.sunset ?? NaN, jdAt(`${row.date} ${row.drik[1]}`, row.offset))) / 60).toBeLessThanOrEqual(1)
        expect(d.sunriseDefinition).toBe('upperLimbRefracted')
      })
      if (row.H !== null) {
        const h = row.H
        it('H: sunrise/sunset/next sunrise (±1 s)', () => checkSun(day(row.date, row.place, H), row, h))
      }
      for (const [conv, s] of [['U', U], ['H', H]] as const) {
        if (conv === 'H' && row.H === null) continue
        it(`${conv}: vara, udaya tithi, status, masa`, () => {
          const d = day(row.date, row.place, s)
          expect(d.vara?.index).toBe(row.vara)
          expect(d.udayaTithi).toBe(row.udayaTithi)
          if (row.status === 'normal') {
            expect(d.tithiVriddhi).toBe(false)
            expect(d.tithi.some((t) => t.kshaya)).toBe(false)
          } else if (row.status === 'vriddhi') {
            expect(d.tithiVriddhi).toBe(true)
            expect(d.tithi).toHaveLength(1)
          } else if (row.status !== null) {
            const k = row.status.kshaya
            expect(d.tithi.filter((t) => t.kshaya).map((t) => t.index)).toEqual([k])
            expect(d.tithiVriddhi).toBe(false)
          }
          expect(d.masa?.amanta.name).toBe(row.amanta[0])
          expect(d.masa?.amanta.adhika).toBe(row.amanta[1])
          expect(d.masa?.purnimanta.name).toBe(row.purnimanta[0])
          expect(d.masa?.purnimanta.adhika).toBe(row.purnimanta[1])
        })
      }
    })
  }

  it('2025-12-19 Delhi under H: Amavasya ends 1.7 s after the next sunrise → vriddhi + near-boundary flag', () => {
    const d = day('2025-12-19', DELHI, H)
    expectWithin(d.sun.nextSunrise, 2461029.5717513, 1)
    const ama = d.tithi[0]
    expect(ama?.index).toBe(29)
    expectWithin(ama?.end, 2461029.5717711, 1)
    expect(d.tithiVriddhi).toBe(true)
    expect(ama?.pastNextSunrise).toBe(true)
    expect(d.flags.nearBoundary).toContain('tithi:nextSunrise')
    expect(d.warnings.some((w) => w.code === 'PANCHANGA_NEAR_BOUNDARY')).toBe(true)
    // the 12-20 day sees the same transition 1.7 s after its own sunrise (spec §9.4 example)
    const d20 = day('2025-12-20', DELHI, H)
    expect(d20.udayaTithi).toBe(29)
    expect(d20.flags.nearBoundary).toContain('tithi:sunrise')
    // under U the margin is ~4 min: no flag
    expect(day('2025-12-19', DELHI, U).flags.nearBoundary).not.toContain('tithi:nextSunrise')
    // DRIK "Full Night" for Amavasya under U
    expect(day('2025-12-19', DELHI, U).tithi[0]?.pastNextSunrise).toBe(true)
  })

  it('§9.4 panchanga.nearBoundarySeconds is honoured (0 disables; 600 flags the 4-min U margin)', () => {
    const off = mergeCalcSettings({ panchanga: { nearBoundarySeconds: 0 } })
    expect(day('2025-12-19', DELHI, off).flags.nearBoundary).toEqual([])
    const wide = mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } }, panchanga: { nearBoundarySeconds: 600 } })
    expect(day('2025-12-19', DELHI, wide).flags.nearBoundary).toContain('tithi:nextSunrise')
  })

  it('2026-06-05 Delhi: nakshatra Shravana vriddhi (DRIK "Full Night"; starts 06-05 03:41:50, before sunrise)', () => {
    for (const s of [U, H]) {
      const d = day('2026-06-05', DELHI, s)
      expect(d.udayaNakshatra).toBe(21)
      expect(d.nakshatraVriddhi).toBe(true)
      expectWithin(d.nakshatra[0]?.start, jdAt('2026-06-05 03:41:50', IST), 1)
      expect(d.nakshatra[0]?.lord).toBe('Mo') // Shravana → Moon (BPHS 46.12)
    }
  })

  it('2026-06-15 Delhi: Pratipada kshaya and yoga 9 Ganda kshaya', () => {
    for (const s of [U, H]) {
      const d = day('2026-06-15', DELHI, s)
      expect(d.tithi.filter((t) => t.kshaya).map((t) => t.index)).toEqual([0])
      expect(d.yoga.filter((t) => t.kshaya).map((t) => t.index)).toEqual([9])
      expect(d.udayaYoga).toBe(8)
    }
  })

  it('2025-02-27 Delhi: Amavasya kshaya (both conventions); Shatabhisha pada ends', () => {
    const d = day('2025-02-27', DELHI, U)
    expect(d.tithi.map((t) => [t.index, t.kshaya])).toEqual([[28, false], [29, true], [0, false]])
    const sh = d.nakshatra.find((n) => n.index === 23)
    expect(sh?.padaEnds).toHaveLength(4)
    const exp = ['2025-02-27 21:14:48', '2025-02-28 02:44:30', '2025-02-28 08:13:02', '2025-02-28 13:40:30']
    exp.forEach((e, i) => expectWithin(sh?.padaEnds[i], jdAt(e, IST), 1))
  })

  it('DRIK "Full Night" karanas: Kimstughna past next sunrise on 2024-11-01 and 2025-10-21', () => {
    for (const date of ['2024-11-01', '2025-10-21']) {
      const d = day(date, DELHI, U)
      const last = d.karana[d.karana.length - 1]
      expect(last?.index).toBe(0)
      expect(last?.name).toBe('Kimstughna')
      expect(last?.pastNextSunrise).toBe(true)
    }
  })

  it('karana names in the day record follow panchanga.karana.fixedOrder (DRIK 2024-10-31: Shakuni, Chatushpada, Nagava)', () => {
    const d = day('2024-10-31', DELHI, U)
    expect(d.karana.map((k) => [k.index, k.name])).toEqual([[57, 'Shakuni'], [58, 'Chatushpada'], [59, 'Naga']])
    const ss = day('2024-10-31', DELHI, mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } }, panchanga: { karana: { fixedOrder: 'suryaSiddhanta' } } }))
    expect(ss.karana.map((k) => [k.index, k.name])).toEqual([[57, 'Shakuni'], [58, 'Naga'], [59, 'Chatushpada']])
  })

  it('Trondheim 2025-06-21: udaya Dashami ends 46 min after U and 29 min after H sunrise', () => {
    const u = day('2025-06-21', TRONDHEIM, U)
    const h = day('2025-06-21', TRONDHEIM, H)
    const end = jdAt('2025-06-21 03:49:17', CEST)
    expect(Math.round(dsec(end, u.sun.sunrise ?? NaN) / 60)).toBe(47) // 03:02:36.9 → 03:49:17 = 46 m 40 s (C111)
    expect(Math.round(dsec(end, h.sun.sunrise ?? NaN) / 60)).toBe(30) // 03:19:47 → 03:49:17 = 29 m 30 s
    expect(dsec(end, u.sun.sunrise ?? NaN) / 60).toBeGreaterThan(46)
    expect(dsec(end, h.sun.sunrise ?? NaN) / 60).toBeGreaterThan(29)
  })
})

describe('spec panchanga §7 / §17.4 polar day (Tromsø 2025-06-21)', () => {
  it.each([['U', U], ['H', H]] as const)('%s: sunrise NONE → sunrise-dependent values undefined, transitions computed', (_n, s) => {
    const d = day('2025-06-21', TROMSO, s)
    expect(d.sun.sunrise).toBeNull()
    expect(d.flags.polarUndefined).toBe(true)
    expect(d.vara).toBeNull()
    expect(d.udayaTithi).toBeNull()
    expect(d.udayaNakshatra).toBeNull()
    expect(d.udayaYoga).toBeNull()
    expect(d.rahuKalam).toBeNull()
    expect(d.yamaganda).toBeNull()
    expect(d.gulikaKalam).toBeNull()
    expect(d.abhijit).toBeNull()
    expect(d.muhurtas).toBeNull()
    expect(d.horas).toEqual([])
    // §16.1 (Wave 2A engine pass, 2026-12-09): a day that is not ordinary is the §16.1 record from the divisions; its
    // choghaḍiyā is null when no half is computed (no DAY), as muhurtas, and has one empty half on a partial day.
    expect(d.choghadiya).toBeNull()
    expect(d.masa).toBeNull()
    expect(d.warnings.some((w) => w.code === 'SUNRISE_POLAR')).toBe(true)
    // element transition instants are still computed (place-independent, §9): Dashami ends 03:49:17 CEST
    expect(d.tithi.length).toBeGreaterThan(0)
    const dashami = d.tithi.find((t) => t.index === 24)
    expectWithin(dashami?.end, jdAt('2025-06-21 03:49:17', CEST), 1)
    // kṣaya needs sr0 and sr1 (§15.0.2); pastNextSunrise = end ≥ W.end on every record (§15.0.3, W = [jd0, jd0 + 1)
    // here), so it marks the last entry only. E6a's record set it false on every polar entry; this check said so.
    expect(d.tithi.every((t) => !t.kshaya)).toBe(true)
    expect(d.tithi.map((t) => t.pastNextSunrise)).toEqual(d.tithi.map((_t, i) => i === d.tithi.length - 1))
  })
})

// ---------------------------------------------------------------------------------------------------
// spec panchanga §17.8 (all rows): Rahu, Yama, Gulika, Abhijit for U and H, DRIK (U, ±1 min)
// ---------------------------------------------------------------------------------------------------

type Span = [string, string]
interface KalRow {
  place: Place
  date: string
  offset: number
  U: [Span, Span, Span, Span | null]
  drik: [Span | null, Span | null, Span | null, Span | 'None' | null] | null
  H: [Span, Span, Span, Span] | null
}

const KAL_ROWS: KalRow[] = [
  { place: DELHI, date: '2024-10-31', offset: IST, U: [['13:27:30', '14:50:30'], ['06:32:34', '07:55:33'], ['09:18:33', '10:41:32'], ['11:42:23', '12:26:39']], drik: [['13:27', '14:50'], ['06:32', '07:55'], ['09:18', '10:41'], ['11:42', '12:27']], H: [['13:26:32', '14:48:32'], ['06:36:29', '07:58:30'], ['09:20:30', '10:42:31'], ['11:42:39', '12:26:23']] },
  { place: DELHI, date: '2024-11-01', offset: IST, U: [['10:41:41', '12:04:30'], ['14:50:06', '16:12:54'], ['07:56:05', '09:18:53'], ['11:42:25', '12:26:34']], drik: [['10:42', '12:04'], ['14:50', '16:13'], ['07:56', '09:19'], ['11:42', '12:27']], H: [['10:42:40', '12:04:30'], ['14:48:08', '16:09:57'], ['07:59:02', '09:20:51'], ['11:42:40', '12:26:19']] },
  { place: DELHI, date: '2025-01-14', offset: IST, U: [['15:07:51', '16:26:39'], ['09:52:40', '11:11:28'], ['12:30:15', '13:49:03'], ['12:09:15', '12:51:16']], drik: [['15:08', '16:27'], ['09:53', '11:12'], ['12:30', '13:49'], ['12:09', '12:51']], H: [['15:05:47', '16:23:33'], ['09:54:44', '11:12:30'], ['12:30:15', '13:48:01'], ['12:09:31', '12:51:00']] },
  { place: DELHI, date: '2025-01-15', offset: IST, U: [['12:30:37', '13:49:32'], ['08:33:53', '09:52:47'], ['11:11:42', '12:30:37'], null], drik: [['12:31', '13:50'], ['08:34', '09:53'], ['11:12', '12:31'], 'None'], H: null },
  { place: DELHI, date: '2025-02-27', offset: IST, U: [['14:00:23', '15:26:48'], ['06:48:17', '08:14:42'], ['09:41:08', '11:07:33'], ['12:10:55', '12:57:01']], drik: null, H: [['13:59:26', '15:24:54'], ['06:52:06', '08:17:34'], ['09:43:02', '11:08:30'], ['12:11:10', '12:56:45']] },
  { place: DELHI, date: '2025-04-29', offset: IST, U: [['15:36:53', '17:16:01'], ['09:00:23', '10:39:31'], ['12:18:38', '13:57:46'], ['11:52:12', '12:45:04']], drik: [['15:37', '17:16'], ['09:00', '10:39'], ['12:19', '13:58'], ['11:52', '12:45']], H: [['15:34:55', '17:13:04'], ['09:02:20', '10:40:29'], ['12:18:38', '13:56:47'], ['11:52:28', '12:44:48']] },
  { place: DELHI, date: '2025-10-20', offset: IST, U: [['07:50:11', '09:15:22'], ['10:40:32', '12:05:42'], ['13:30:52', '14:56:02'], ['11:42:59', '12:28:25']], drik: [['07:50', '09:15'], ['10:40', '12:06'], ['13:31', '14:56'], ['11:43', '12:28']], H: [['07:53:04', '09:17:17'], ['10:41:30', '12:05:42'], ['13:29:55', '14:54:07'], ['11:43:15', '12:28:09']] },
  { place: DELHI, date: '2025-10-21', offset: IST, U: [['14:55:29', '16:20:27'], ['09:15:36', '10:40:34'], ['12:05:32', '13:30:30'], ['11:42:53', '12:28:12']], drik: [['14:55', '16:20'], ['09:16', '10:40'], ['12:05', '13:30'], ['11:43', '12:28']], H: [['14:53:33', '16:17:34'], ['09:17:31', '10:41:32'], ['12:05:32', '13:29:33'], ['11:43:08', '12:27:56']] },
  { place: DELHI, date: '2025-12-19', offset: IST, U: [['11:00:46', '12:18:10'], ['14:52:59', '16:10:23'], ['08:25:58', '09:43:22'], ['11:57:32', '12:38:49']], drik: [['11:01', '12:18'], null, null, ['11:58', '12:39']], H: [['11:01:50', '12:18:10'], ['14:50:52', '16:07:13'], ['08:29:08', '09:45:29'], ['11:57:49', '12:38:32']] },
  { place: DELHI, date: '2026-04-20', offset: IST, U: [['07:28:11', '09:05:33'], ['10:42:54', '12:20:15'], ['13:57:36', '15:34:58'], ['11:54:17', '12:46:13']], drik: null, H: [['07:31:05', '09:07:28'], ['10:43:51', '12:20:15'], ['13:56:38', '15:33:02'], ['11:54:33', '12:45:57']] },
  { place: DELHI, date: '2026-05-10', offset: IST, U: [['17:20:40', '19:01:40'], ['12:17:40', '13:58:40'], ['15:39:40', '17:20:40'], ['11:50:44', '12:44:36']], drik: null, H: [['17:17:40', '18:57:40'], ['12:17:40', '13:57:40'], ['15:37:40', '17:17:40'], ['11:51:00', '12:44:20']] },
  { place: DELHI, date: '2026-06-05', offset: IST, U: [['10:35:29', '12:19:39'], ['15:47:58', '17:32:08'], ['07:07:10', '08:51:20'], ['11:51:52', '12:47:26']], drik: [['10:36', '12:20'], null, null, ['11:52', '12:48']], H: [['10:36:32', '12:19:39'], ['15:45:53', '17:29:00'], ['07:10:17', '08:53:25'], ['11:52:09', '12:47:09']] },
  { place: DELHI, date: '2026-06-15', offset: IST, U: [['07:07:35', '08:52:15'], ['10:36:55', '12:21:36'], ['14:06:16', '15:50:56'], ['11:53:41', '12:49:30']], drik: null, H: [['07:10:43', '08:54:21'], ['10:37:58', '12:21:36'], ['14:05:13', '15:48:50'], ['11:53:58', '12:49:14']] },
  { place: DELHI, date: '2026-06-20', offset: IST, U: [['08:53:09', '10:37:54'], ['14:07:25', '15:52:10'], ['05:23:38', '07:08:23'], ['11:54:43', '12:50:36']], drik: [null, null, null, ['11:55', '12:51']], H: [['08:55:15', '10:38:57'], ['14:06:22', '15:50:04'], ['05:27:50', '07:11:33'], ['11:55:00', '12:50:19']] },
  { place: DELHI, date: '2026-07-05', offset: IST, U: [['17:38:32', '19:22:51'], ['12:25:37', '14:09:55'], ['15:54:14', '17:38:32'], ['11:57:48', '12:53:26']], drik: [['17:39', '19:23'], ['12:26', '14:10'], ['15:54', '17:39'], ['11:58', '12:53']], H: [['17:35:24', '19:18:40'], ['12:25:37', '14:08:53'], ['15:52:09', '17:35:24'], ['11:58:05', '12:53:09']] },
  { place: CHENNAI, date: '2025-01-14', offset: IST, U: [['15:09:29', '16:35:14'], ['09:26:29', '10:52:14'], ['12:17:59', '13:43:44'], ['11:55:07', '12:40:51']], drik: [['15:10', '16:35'], ['09:27', '10:52'], ['12:18', '13:44'], ['11:55', '12:41']], H: [['15:07:39', '16:32:29'], ['09:28:19', '10:53:09'], ['12:17:59', '13:42:49'], ['11:55:22', '12:40:36']] },
  { place: TRONDHEIM, date: '2025-06-21', offset: CEST, U: [['08:11:26', '10:45:50'], ['15:54:39', '18:29:04'], ['03:02:37', '05:37:01'], ['12:39:04', '14:01:25']], drik: [['08:11', '10:46'], ['15:55', '18:29'], ['03:02', '05:37'], ['12:39', '14:01']], H: [['08:20:01', '10:50:08'], ['15:50:22', '18:20:29'], ['03:19:47', '05:49:54'], ['12:40:13', '14:00:17']] },
]

function checkSpan(actual: { start: number; end: number } | null, exp: Span, row: KalRow, sec: number): void {
  expect(actual).not.toBeNull()
  expectWithin(actual?.start, jdAt(`${row.date} ${exp[0]}`, row.offset), sec)
  expectWithin(actual?.end, jdAt(`${row.date} ${exp[1]}`, row.offset), sec)
}

describe('spec panchanga §17.8 Rahu kalam / Yamaganda / Gulika kalam / Abhijit', () => {
  for (const row of KAL_ROWS) {
    it(`${row.place.name} ${row.date} U (±1 s) and DRIK (±1 min)`, () => {
      const d = day(row.date, row.place, U)
      checkSpan(d.rahuKalam, row.U[0], row, 1)
      checkSpan(d.yamaganda, row.U[1], row, 1)
      checkSpan(d.gulikaKalam, row.U[2], row, 1)
      const ab = row.U[3]
      if (ab === null) expect(d.abhijit).toBeNull() // Wednesday, DEFAULT abhijit.wednesday = none
      else checkSpan(d.abhijit, ab, row, 1)
      if (row.drik !== null) {
        const [r, y, g, a] = row.drik
        if (r !== null) checkSpan(d.rahuKalam, r, row, 60)
        if (y !== null) checkSpan(d.yamaganda, y, row, 60)
        if (g !== null) checkSpan(d.gulikaKalam, g, row, 60)
        if (a === 'None') expect(d.abhijit).toBeNull()
        else if (a !== null) checkSpan(d.abhijit, a, row, 60)
      }
    })
    if (row.H !== null) {
      const h = row.H
      it(`${row.place.name} ${row.date} H (±1 s)`, () => {
        const d = day(row.date, row.place, H)
        checkSpan(d.rahuKalam, h[0], row, 1)
        checkSpan(d.yamaganda, h[1], row, 1)
        checkSpan(d.gulikaKalam, h[2], row, 1)
        checkSpan(d.abhijit, h[3], row, 1)
      })
    }
  }

  it('2025-01-15 (Wednesday): abhijit.wednesday = show gives 12:09:34–12:51:40 with an UNVERIFIED_RULE note', () => {
    const s = mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } }, panchanga: { abhijit: { wednesday: 'show' } } })
    const d = day('2025-01-15', DELHI, s)
    const row = KAL_ROWS[3]
    if (!row) throw new Error('row')
    checkSpan(d.abhijit, ['12:09:34', '12:51:40'], row, 1)
    expect(d.warnings.some((w) => w.code === 'UNVERIFIED_RULE')).toBe(true)
  })

  it('Abhijit length is D/15, not a fixed 48 min (DRIK 42 min on 2025-01-14, 56 min on 2026-06-05)', () => {
    const a = day('2025-01-14', DELHI, U).abhijit
    const b = day('2026-06-05', DELHI, U).abhijit
    expect(Math.round(dsec(a?.end ?? NaN, a?.start ?? NaN) / 60)).toBe(42)
    expect(Math.round(dsec(b?.end ?? NaN, b?.start ?? NaN) / 60)).toBe(56)
  })
})

// ---------------------------------------------------------------------------------------------------
// spec panchanga §17.9 Hora and Choghadiya — New Delhi 2025-01-14 (Tuesday), U, floored hh:mm
// ---------------------------------------------------------------------------------------------------

describe('spec panchanga §17.9 hora and choghadiya (Delhi 2025-01-14, U)', () => {
  const HORAS: [string, string, string][] = [
    ['Ma', '07:15', '08:07'], ['Su', '08:07', '09:00'], ['Ve', '09:00', '09:52'], ['Me', '09:52', '10:45'],
    ['Mo', '10:45', '11:37'], ['Sa', '11:37', '12:30'], ['Ju', '12:30', '13:22'], ['Ma', '13:22', '14:15'],
    ['Su', '14:15', '15:07'], ['Ve', '15:07', '16:00'], ['Me', '16:00', '16:52'], ['Mo', '16:52', '17:45'],
    ['Sa', '17:45', '18:52'], ['Ju', '18:52', '20:00'], ['Ma', '20:00', '21:07'], ['Su', '21:07', '22:15'],
    ['Ve', '22:15', '23:22'], ['Me', '23:22', '00:30'], ['Mo', '00:30', '01:37'], ['Sa', '01:37', '02:45'],
    ['Ju', '02:45', '03:52'], ['Ma', '03:52', '05:00'], ['Su', '05:00', '06:07'], ['Ve', '06:07', '07:14'],
  ]
  it('24 horas: lords and floored times', () => {
    const d = day('2025-01-14', DELHI, U)
    expect(d.horas).toHaveLength(24)
    d.horas.forEach((h, i) => {
      const e = HORAS[i]
      if (!e) throw new Error('row')
      expect(h.lord).toBe(e[0])
      expect(hhmmFloor(h.start, IST)).toBe(e[1])
      expect(hhmmFloor(h.end, IST)).toBe(e[2])
    })
    // DRIK-HO: hora 2 "08:08 AM to 09:00 AM", hora 13 "05:46 PM to 06:53 PM" — within 1 min
    expect(Math.abs(dsec(d.horas[1]?.start ?? NaN, jdAt('2025-01-14 08:08', IST)))).toBeLessThanOrEqual(60)
    expect(Math.abs(dsec(d.horas[12]?.start ?? NaN, jdAt('2025-01-14 17:46', IST)))).toBeLessThanOrEqual(60)
    expect(Math.abs(dsec(d.horas[12]?.end ?? NaN, jdAt('2025-01-14 18:53', IST)))).toBeLessThanOrEqual(60)
  })

  // §15.5 quality, hand-worked for this Tuesday: DRIK-CH prints the names (Roga, Udvega, Chara, Labha, Amrita, Kala,
  // Shubha, Roga / Kala, Labha, Udvega, Shubha, Amrita, Chara, Roga, Kala) and Drik labels each name (DRIK-CH2: Roga
  // Evil, Udvega Bad, Chara Neutral, Labha Gain, Amrita Best, Kala Loss, Shubha Good); §15.5 reads Best, Good, Gain as
  // favourable, Neutral as neutral, Bad, Evil, Loss as unfavourable.
  const F = 'favourable'
  const N = 'neutral'
  const X = 'unfavourable'
  it('choghadiya day and night: names, quality and floored times', () => {
    const DAY: [string, string, string, string][] = [
      ['Rog', X, '07:15', '08:33'], ['Udveg', X, '08:33', '09:52'], ['Chal', N, '09:52', '11:11'], ['Labh', F, '11:11', '12:30'],
      ['Amrit', F, '12:30', '13:49'], ['Kaal', X, '13:49', '15:07'], ['Shubh', F, '15:07', '16:26'], ['Rog', X, '16:26', '17:45'],
    ]
    const NIGHT: [string, string, string, string][] = [
      ['Kaal', X, '17:45', '19:26'], ['Labh', F, '19:26', '21:07'], ['Udveg', X, '21:07', '22:49'], ['Shubh', F, '22:49', '00:30'],
      ['Amrit', F, '00:30', '02:11'], ['Chal', N, '02:11', '03:52'], ['Rog', X, '03:52', '05:33'], ['Kaal', X, '05:33', '07:14'],
    ]
    const c = day('2025-01-14', DELHI, U).choghadiya
    expect(c).not.toBeNull()
    const check = (list: { name: string; quality?: string; start: number; end: number }[], exp: [string, string, string, string][]): void => {
      expect(list).toHaveLength(8)
      list.forEach((p, i) => {
        const e = exp[i]
        if (!e) throw new Error('row')
        expect(p.name).toBe(e[0])
        expect(p.quality).toBe(e[1])
        expect(hhmmFloor(p.start, IST)).toBe(e[2])
        expect(hhmmFloor(p.end, IST)).toBe(e[3])
      })
    }
    check(c?.day ?? [], DAY)
    check(c?.night ?? [], NIGHT)
  })

  it('choghadiya quality on every DRIK-CH2 page (E6B-X CHOG-DEL-*): lord and quality as Drik labels each part', () => {
    const LABEL: Readonly<Record<string, string>> = { Best: F, Good: F, Gain: F, Neutral: N, Bad: X, Evil: X, Loss: X }
    const pages = E6B.vectors.filter((v) => v.kind === 'dayPanchanga.choghadiya')
    expect(pages).toHaveLength(6)
    for (const v of pages) {
      expect(v.input.settings).toEqual([{ 'core.sunrise.definition': 'upperLimbRefracted' }])
      const pl = v.input.place
      const d = day(v.input.date, { name: pl.name, lat: pl.lat, lon: pl.lon, elevation: pl.elevation, tz: pl.tz }, U)
      expect(d.vara?.index).toBe(v.expected.vara)
      for (const part of ['day', 'night'] as const) {
        const want = v.expected[part].map((e) => [e.lord, LABEL[e.drikLabel.split('-')[1]?.trim() ?? '']])
        expect((d.choghadiya?.[part] ?? []).map((e) => [e.lord, e.quality]), `${v.id} ${part}`).toEqual(want)
      }
    }
  })

  it('H convention first horas: Mars 07:19–08:11, Sun 08:11–09:02, Venus 09:02–09:54', () => {
    const d = day('2025-01-14', DELHI, H)
    const exp: [string, string, string][] = [['Ma', '07:19', '08:11'], ['Su', '08:11', '09:02'], ['Ve', '09:02', '09:54']]
    exp.forEach((e, i) => {
      expect(d.horas[i]?.lord).toBe(e[0])
      expect(hhmmFloor(d.horas[i]?.start ?? NaN, IST)).toBe(e[1])
      expect(hhmmFloor(d.horas[i]?.end ?? NaN, IST)).toBe(e[2])
    })
  })

  it('settings: equal60 horas (UNVERIFIED_RULE note) and choghadiya disabled', () => {
    const s = mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } }, panchanga: { hora: { system: 'equal60' }, choghadiya: { enabled: false } } })
    const d = day('2025-01-14', DELHI, s)
    expect(dsec(d.horas[0]?.end ?? NaN, d.horas[0]?.start ?? NaN)).toBeCloseTo(3600, 3)
    expect(d.choghadiya).toBeNull()
    expect(d.warnings.some((w) => w.code === 'UNVERIFIED_RULE' && w.source === 'panchanga §15.4')).toBe(true)
  })
})

// ---------------------------------------------------------------------------------------------------
// spec panchanga §17.10 ayana / ritu (DRIK-DP published)
// ---------------------------------------------------------------------------------------------------

describe('spec panchanga §17.10 ayana and ritu at sunrise', () => {
  const rows: [string, 'uttarayana' | 'dakshinayana', 'uttarayana' | 'dakshinayana', string, string][] = [
    ['2025-01-14', 'dakshinayana', 'uttarayana', 'Hemanta', 'Shishira'],
    ['2024-10-31', 'dakshinayana', 'dakshinayana', 'Sharad', 'Hemanta'],
    ['2025-04-29', 'uttarayana', 'uttarayana', 'Vasanta', 'Grishma'],
  ]
  const trop = mergeCalcSettings({
    core: { sunrise: { definition: 'upperLimbRefracted' } },
    panchanga: { ayana: { system: 'tropical' }, ritu: { system: 'solarTropical' } },
  })
  it.each(rows)('%s', (date, sidAyana, tropAyana, lunarRitu, tropRitu) => {
    for (const s of [U, H]) {
      const d = day(date, DELHI, s)
      expect(d.ayana).toBe(sidAyana)
      expect(d.ritu).toBe(lunarRitu)
    }
    const t = day(date, DELHI, trop)
    expect(t.ayana).toBe(tropAyana)
    expect(t.ritu).toBe(tropRitu)
  })
  it('solarSidereal ritu (SS 14.10) on 2025-04-29: Sun in Mesha → Vasanta', () => {
    const s = mergeCalcSettings({ panchanga: { ritu: { system: 'solarSidereal' } } })
    expect(day('2025-04-29', DELHI, s).ritu).toBe('Vasanta')
    expect(day('2025-04-29', DELHI, s).sunSignAtSunrise).toBe(0)
  })
})

describe('spec panchanga §16 record details', () => {
  it('2026-06-15: Mithuna sankranti 12:53:01 IST is reported as today; Sun sign at sunrise is Vrishabha', () => {
    const d = day('2026-06-15', DELHI, U)
    expect(d.sunSignAtSunrise).toBe(1)
    expect(d.sunRashi.index).toBe(1)
    expectWithin(d.sunRashi.sankrantiToday, jdAt('2026-06-15 12:53:01', IST), 1)
    expect(day('2026-06-20', DELHI, U).sunRashi.sankrantiToday).toBeNull()
  })
  it('2024-10-31: Moon rashi Kanya until 11:15:38 then Tula', () => {
    const d = day('2024-10-31', DELHI, U)
    expect(d.moonSignAtSunrise).toBe(5)
    expect(d.moonRashi[0]?.index).toBe(5)
    expectWithin(d.moonRashi[0]?.end, jdAt('2024-10-31 11:15:38', IST), 1)
    expect(d.moonRashi[1]?.index).toBe(6)
  })
  // §16.1 / §15.13: every Moon-sign entry says since when. External vector: DRIK-DP New Delhi 2025-01-13 (E6a.json)
  // prints "Mithuna upto 04:19 AM, Jan 14", so on 2025-01-14 the Moon has been in Karka since 04:19 IST (±2 min, the
  // Moon-sign tolerance of that fixture), before that day's sunrise.
  it('2025-01-14: Moon rashi Karka since 04:19 IST (Drik: Mithuna upto 04:19 AM, Jan 14); each later entry starts at the previous end', () => {
    const d = day('2025-01-14', DELHI, U)
    const first = d.moonRashi[0]
    expect(first?.index).toBe(3)
    expectWithin(first?.start, jdAt('2025-01-14 04:19:00', IST), 120)
    expect(first?.start ?? Infinity).toBeLessThan(d.sun.sunrise ?? -Infinity)
    // the same ingress, found from the other side: the previous day's Mithuna entry ends there (two root searches,
    // §9.1); that day's window runs to this sunrise, so its list ends with this Karka entry, which has the same start
    const prev = day('2025-01-13', DELHI, U).moonRashi
    expect(prev.map((m) => m.index)).toEqual([2, 3])
    expectWithin(first?.start, prev[0]?.end ?? NaN, 0.05)
    expect(prev[1]?.start).toBe(prev[0]?.end)
    for (const date of ['2024-10-31', '2025-01-14', '2025-06-21']) {
      const l = day(date, DELHI, U).moonRashi
      for (let i = 1; i < l.length; i++) expect(l[i]?.start, `${date} [${i}]`).toBe(l[i - 1]?.end)
      for (const m of l) expect((m.start ?? Infinity) < m.end, date).toBe(true)
    }
  })
  it('paksha and tithi metadata; nakshatra lords; vara lord', () => {
    const d = day('2025-01-14', DELHI, U)
    expect(d.paksha).toBe('krishna')
    expect(d.tithi[0]).toMatchObject({ index: 15, paksha: 'krishna', numberInPaksha: 1 })
    expect(d.nakshatra.map((n) => [n.index, n.lord])).toEqual([[6, 'Ju'], [7, 'Sa']])
    expect(d.vara).toEqual({ index: 2, lord: 'Ma' })
    expect(d.ayanamsaMode).toBe('LAHIRI')
    expect(d.muhurtas?.day).toHaveLength(15)
  })
  it('invalid / out-of-range dates are rejected', () => {
    expect(() => parseCivilDate('2025-02-30')).toThrow(TimeError)
    expect(() => parseCivilDate('2025-1-5')).toThrow(TimeError)
    expect(() => parseCivilDate('1700-01-01')).toThrow(TimeError)
  })
})
