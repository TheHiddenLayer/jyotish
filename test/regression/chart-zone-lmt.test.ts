/**
 * Regression (review finding "chartZone ignores TimeResolution.offsetSource"). For timeMode = zone the renderer always
 * formatted instants in the IANA zone, even when the engine resolved the birth with the DEFAULT
 * lmtPolicy = birthplaceLongitude (offsetSource 'birthplaceLmt', offset = lon × 4 min, astro-core §4.4). The birth
 * time, dasha dates and sunrise times were then shown in the zone city's LMT: Delhi 1850-03-10 06:00 was shown as
 * 06:44:32. Fix: the chart zone is the IANA zone only when the offset came from the zone's own rules.
 *
 * Owner ruling 3 (2026-12-08; astro-core §4.4 LM-10 "Applied legal time"): inside Ireland (1880-08-02 … 1916-10-01) and
 * Alsace-Moselle (1893-04-01 … 1918-11-11T11:00Z) the territory's legal time is the clock (offsetSource territoryLegal),
 * and every path that reads the birthplace clock agrees on it: the clock time, iṣṭakāla, unknown time (noon and sunrise
 * anchors), civilNoonOffset, the panchanga periods' clock day and the sensitivity wall labels.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { BirthplaceClockSegment, ChartInput } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/constants'
import { BIRTH_SEGMENT_MS, instantMs, keptClockSegments } from '@shared/format'
import { computeChart, DEFAULT_CALC_SETTINGS, initEphemeris } from '@engine/index'
import { resolveChartTime } from '@engine/chart'
import { clockDay } from '@engine/panchangaPeriods'
import { wallLabeller } from '@engine/sensitivity'
import { mergeCalcSettings } from '@engine/settings'
import { civilNoonOffset } from '@engine/time'
import {
  birthplaceClockTitle,
  birthUtcMs,
  birthWallParts,
  chartZone,
  clockNames,
  fmtDateTime,
  formatOffset,
  msToJd,
  spanZone,
  wallParts,
  zoneAbbr,
  zoneAt,
} from '../../src/renderer/src/model/time'

/** The JD's Unix millisecond before any rounding (model/time `jdToMs` rounds to the nearest ms, display §9.6.0). */
const rawMs = (jd: number): number => (jd - 2440587.5) * 86_400_000

initEphemeris(resolve('resources/ephe'))

const input = (tz: string, lat: number, lon: number, year: number): ChartInput => ({
  name: 'x',
  dateTime: { year, month: 3, day: 10, hour: 6, minute: 0, second: 0 },
  place: { name: 'p', lat, lon, elevation: 0, tz },
  timeMode: 'zone',
})

describe('chart zone follows the resolved offset source (astro-core §4.4, display §8.2)', () => {
  // SCOPE ruling 11 (2026-12-08): an LMT-era birth entered in zone mode is shown on the birthplace's clock
  // (`time.birthplaceClock`), labelled "LMT" with the birth's offset; later dates read the clock the place kept then.
  // Later dates from zdump -v (this machine, 2026-12-08): Asia/Kolkata `IST gmtoff=19800` from 1945-10-14T17:30Z;
  // America/Chicago `CST gmtoff=-21600` until 1950-04-30T08:00Z; Europe/Berlin `CEST gmtoff=7200` 1917-04-16T01:00Z …
  // 1917-09-17T01:00Z; Europe/Dublin `DMT gmtoff=-1521` 1880-08-02T00:25:21Z … 1916-05-21T02:25:21Z.
  for (const [name, i, later] of [
    ['Delhi 1850 (Asia/Kolkata LMT era)', input('Asia/Kolkata', 28.61, 77.21, 1850), ['1950-03-10T00:30:00Z', 6, 0, 0]],
    ['Springfield IL 1870 (America/Chicago LMT era)', input('America/Chicago', 39.8, -89.64, 1870), ['1950-03-10T12:00:00Z', 6, 0, 0]],
    // astro-core §4.4 LM-10 (E4b fix round 1): Paris PMT was not the legal time of German Alsace-Moselle (before German
    // legal time began on 1893-04-01, the birthplace's mean time)
    ['Strasbourg 1892 (Europe/Paris PMT, not legal in Alsace-Moselle)', input('Europe/Paris', 48.58392, 7.74553, 1892), ['1917-07-01T12:00:00Z', 14, 0, 0]],
    // astro-core §4.4 LM-3 step 6 (E4b fix round 2): Ireland kept local mean time under Europe/London until 1880-08-02
    ['Belfast 1870 (Europe/London GMT, not kept in Ireland before the 1880 Act)', input('Europe/London', 54.59682, -5.92541, 1870), ['1910-06-01T12:00:00Z', 11, 34, 39]],
  ] as const) {
    it(`${name}: birth instant formats back to the entered 06:00; a later date on the birthplace's clock`, () => {
      const c = computeChart(i, DEFAULT_CALC_SETTINGS)
      expect(c.time.offsetSource).toBe('birthplaceLmt')
      expect(c.time.birthplaceClock).toBeDefined()
      const z = chartZone(c.input, c.time)
      expect(z).toMatchObject({ kind: 'clock', segments: c.time.birthplaceClock, label: `LMT ${formatOffset(c.time.offsetMinutes as number)}` })
      const p = wallParts(c.time.jdUt + 1 / 86400, z) // +1 s: UT1 vs UTC (0 before 1972, about 1 s at most after; astro-core §4.1) must not truncate to 05:59:59
      expect([p.year, p.month, p.day, p.hour, p.minute]).toEqual([i.dateTime.year, 3, 10, 6, 0])
      expect(fmtDateTime(c.time.jdUt + 1 / 86400, z, DEFAULT_DISPLAY_SETTINGS)).toContain('06:00')
      const [iso, h, m, sec] = later
      const q = wallParts(msToJd(Date.parse(iso) + 500), z) // +0.5 s: the IANA reader floors to the ms
      expect([q.hour, q.minute, Math.floor(q.second)], iso).toEqual([h, m, sec])
      // the same birth in LMT mode keeps one clock (ruling 11): the birth's fixed offset
      const lmt = computeChart({ ...i, timeMode: 'lmt' }, DEFAULT_CALC_SETTINGS)
      expect(lmt.time.birthplaceClock).toBeUndefined()
      expect(chartZone(lmt.input, lmt.time)).toMatchObject({ kind: 'fixed', offsetMinutes: lmt.time.offsetMinutes })
    })
  }

  // plan E4b (astro-core §4.4 LM-4, LM-6): a legal mean time is the zone's own offset (Brest: the IANA zone at the
  // birth); SCOPE ruling 11: an Irish birthplace (ruling 8 applies to every one: Cork kept its own mean time before 1880)
  // and an LMT-era birth (a date-line LMT, an unlisted MMT) are on the birthplace's clock. SCOPE ruling 13: Brest 1900's
  // look-back (the longest daśā period begun before the birth, about 23 years) reaches Europe/Paris's LMT era (zdump -v:
  // `LMT gmtoff=561` until 1891-03-15 23:50:38 UT, then `PMT gmtoff=561`), when Brest kept its own mean time, so it
  // carries the clock too; at the birth the clock is the zone, on Paris Mean Time.
  for (const [name, i, kind] of [
    ['Brest 1900 (Europe/Paris, legal Paris Mean Time)', input('Europe/Paris', 48.39029, -4.48628, 1900), 'clock'],
    ['Cork 1900 (Europe/Dublin, legal Dublin Mean Time)', input('Europe/Dublin', 51.89797, -8.47061, 1900), 'clock'],
    ['Manila 1840 (Asia/Manila, American date)', input('Asia/Manila', 14.6042, 120.9822, 1840), 'clock'],
    ['Vologda 1900 (Europe/Moscow MMT, unlisted)', input('Europe/Moscow', 59.2239, 39.88398, 1900), 'clock'],
  ] as const) {
    it(`${name}: birth instant formats back to the entered 06:00 on the entered date`, () => {
      const c = computeChart(i, DEFAULT_CALC_SETTINGS)
      const z = chartZone(c.input, c.time)
      expect(z.kind).toBe(kind)
      const p = wallParts(c.time.jdUt + 1 / 86400, z)
      expect([p.year, p.month, p.day, p.hour, p.minute]).toEqual([i.dateTime.year, 3, 10, 6, 0])
      if (name.startsWith('Brest')) {
        expect(c.time.offsetSource).toBe('iana')
        expect(zoneAt(z, Date.parse(c.time.utcIso as string))).toMatchObject({ kind: 'iana', zone: 'Europe/Paris' })
        const before = zoneAt(z, Date.parse('1891-03-15T23:50:38Z')) // Brest mean time, 4 min × λ (GN 3030300)
        expect(before.kind === 'fixed' ? before.offsetMinutes : null).toBeCloseTo(4 * -4.48628, 9)
      }
    })
  }

  // owner ruling 3 and orchestrator ruling R9 (astro-core §4.4 LM-10 "Display of other dates"): a birth on a territory's
  // legal clock is shown on the birthplace's clock (`time.birthplaceClock`), labelled with the birth's offset without
  // "LMT": the legal clock in the territory's period, the chart's IANA zone outside it. Later dates from zdump -v
  // (TZ-MAIN 2026f): Europe/Dublin `DMT gmtoff=-1521` in 1910; Europe/London `BST gmtoff=3600` 1930-04-13T02:00Z …
  // 1930-10-05T02:00Z; Europe/Berlin `CEST gmtoff=7200` 1917-04-16T01:00Z … 1917-09-17T01:00Z; Europe/Paris `WEST
  // gmtoff=3600` 1925-04-04T23:00Z … 1925-10-03T23:00Z
  for (const [name, i, offset, later] of [
    ['Strasbourg 1900 (German time)', input('Europe/Paris', 48.58392, 7.74553, 1900), 60, [['1917-07-01T12:00:00Z', 14, 0, 0], ['1925-07-01T12:00:00Z', 13, 0, 0]]],
    ['Belfast 1900 (Dublin Mean Time)', input('Europe/London', 54.59682, -5.92541, 1900), -1521 / 60, [['1910-06-01T12:00:00Z', 11, 34, 39], ['1930-07-01T12:00:00Z', 13, 0, 0]]],
  ] as const) {
    it(`${name}: birth instant formats back to the entered 06:00 on the legal clock; later dates on the birthplace's clock`, () => {
      const c = computeChart(i, DEFAULT_CALC_SETTINGS)
      expect(c.time.offsetSource).toBe('territoryLegal')
      const z = chartZone(c.input, c.time)
      expect(z).toMatchObject({ kind: 'clock', label: formatOffset(offset) })
      expect(z.label).not.toMatch(/LMT/)
      const p = wallParts(c.time.jdUt + 1 / 86400, z)
      expect([p.year, p.month, p.day, p.hour, p.minute]).toEqual([i.dateTime.year, 3, 10, 6, 0])
      const b = birthWallParts(c.input, c.time, z)
      expect([b.year, b.month, b.day, b.hour, b.minute, b.second]).toEqual([i.dateTime.year, 3, 10, 6, 0, 0])
      for (const [iso, h, m, s] of later) {
        const q = wallParts(msToJd(Date.parse(iso) + 500), z) // +0.5 s: the IANA reader floors to the ms
        expect([q.hour, q.minute, Math.floor(q.second)], iso).toEqual([h, m, s])
      }
      // the same day entered as an iṣṭakāla, or with the time unknown, is on the legal clock too: the same clock
      const ik = computeChart({ ...i, timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: i.dateTime.year, month: 3, day: 10 }, ghati: 15, vighati: 0 } }, DEFAULT_CALC_SETTINGS)
      const unknown = computeChart({ ...i, timeKnown: false }, DEFAULT_CALC_SETTINGS)
      for (const other of [ik, unknown]) {
        expect(other.time.offsetSource).toBe('territoryLegal')
        expect(chartZone(other.input, other.time)).toMatchObject({ kind: 'clock', segments: c.time.birthplaceClock })
      }
    })
  }

  // astro-core §4.4 LM-10 "Display of other dates", a birth before From on the legal clock (fix of 2026-12-08): the legal
  // reading chosen in the gap at the birthplace's From is an instant before it, and the clock reads it back on the offset
  // chosen. GN Derry 2643736 (−7.30934°): From 1880-08-02T00:29:14.2416Z, the clocks jumped from 00:00:00 to 00:03:53;
  // 00:02 on DMT (zdump -v Europe/Dublin `gmtoff=-1521`) is 00:27:21Z. GN Strasbourg (7.74553° E): From
  // 1893-03-31T23:29:01.0728Z; 00:10 on CET (zdump -v Europe/Berlin `gmtoff=3600`) is 1893-03-31T23:10:00Z.
  for (const [name, i, offset, utc] of [
    ['Derry 1880-08-02 00:02 on Dublin time', { ...input('Europe/London', 54.9981, -7.30934, 1880), dateTime: { year: 1880, month: 8, day: 2, hour: 0, minute: 2, second: 0 }, offsetChoice: { offsetMinutes: -1521 / 60 } }, -1521 / 60, '1880-08-02T00:27:21.000Z'],
    ['Strasbourg 1893-04-01 00:10 on German time', { ...input('Europe/Paris', 48.58392, 7.74553, 1893), dateTime: { year: 1893, month: 4, day: 1, hour: 0, minute: 10, second: 0 }, offsetChoice: { offsetMinutes: 60 } }, 60, '1893-03-31T23:10:00.000Z'],
  ] as const) {
    it(`${name}: a legal reading chosen in the gap at From formats back to the entered time on the birthplace's clock`, () => {
      const c = computeChart(i, DEFAULT_CALC_SETTINGS)
      expect([c.time.offsetSource, c.time.offsetMinutes, c.time.utcIso]).toEqual(['territoryLegal', offset, utc])
      const z = chartZone(c.input, c.time)
      expect(z).toMatchObject({ kind: 'clock', label: formatOffset(offset) })
      const q = wallParts(msToJd(Date.parse(utc) + 500), z)
      expect([q.year, q.month, q.day, q.hour, q.minute]).toEqual([i.dateTime.year, i.dateTime.month, i.dateTime.day, 0, i.dateTime.minute])
      const b = birthWallParts(c.input, c.time, z)
      expect([b.hour, b.minute, b.second]).toEqual([0, i.dateTime.minute, 0])
    })
  }

  // display §9.6.0: an instant reads its clock segment at its nearest millisecond, in every reader. zdump -v
  // Europe/Berlin (this machine, 2026-12-08): `Sun Apr 30 22:00:00 1916 UT = Mon May  1 00:00:00 1916 CEST isdst=1
  // gmtoff=7200`, CEST until `Sat Sep 30 23:00:00 1916 UT`. The JD of that instant converts back to 0.013 ms below it, so
  // a reader that took the raw millisecond would put it on CET (+1) while `wallParts` shows it on CEST.
  it('Strasbourg 1900: at the start of German summer time 1916 wallParts, zoneAt and spanZone read the same segment', () => {
    const c = computeChart(input('Europe/Paris', 48.58392, 7.74553, 1900), DEFAULT_CALC_SETTINGS)
    const z = chartZone(c.input, c.time)
    const start = Date.parse('1916-04-30T22:00:00Z')
    const jd = msToJd(start)
    expect(rawMs(jd)).toBeLessThan(start) // the case: the raw millisecond is below the segment start
    expect(instantMs(jd)).toBe(start)
    const w = wallParts(jd, z)
    expect([w.year, w.month, w.day, w.hour, w.minute, w.second]).toEqual([1916, 5, 1, 0, 0, 0])
    expect(zoneAt(z, instantMs(jd))).toMatchObject({ kind: 'fixed', offsetMinutes: 120 })
    expect(spanZone(z, jd, jd + 30, c.time.offsetMinutes)).toMatchObject({ kind: 'fixed', offsetMinutes: 120, label: formatOffset(120) })
  })

  it('Strasbourg 1900 carries the LM-10 info naming the law, with the birthplace\'s mean time offered, not the PMT legal-time note', () => {
    const c = computeChart(input('Europe/Paris', 48.58392, 7.74553, 1900), DEFAULT_CALC_SETTINGS)
    expect(c.time.warnings.map((w) => [w.code, w.severity])).toEqual([['TIME_TERRITORY_LEGAL_TIME', 'info']])
    expect(c.time.warnings[0]?.data).toMatchObject({ territory: 'ALSACE-MOSELLE', position: 'inside', legalOffsetMinutes: 60, legalApplied: true })
    expect(c.time.warnings[0]?.data?.['zoneOffsetMinutes']).toBeCloseTo(4 * 7.74553, 9)
    expect(c.time.warnings[0]?.message).toContain('(Reich law of 12 March 1893; summer time 1916–1918): +01:00 was used, German time.')
  })

  // astro-core §4.4 LM-10 "Every caller passes the birthplace" (E4b fix round 4) and "Applied legal time" (owner ruling
  // 3): every path reads the same clock at the same birthplace. Expected offsets are independent of the engine: 4 min × λ
  // for the birthplace's mean time (GN cities15000: Strasbourg 2973783 7.74553° E, Belfast 2655984 5.92541° W, Brest
  // 3030300 4.48628° W, Metz 2994160 6.17269° E, Holyhead about 4.63° W); TZ-MAIN zdump -v Europe/Dublin `DMT
  // gmtoff=-1521` (1880-08-02 … 1916-05-21) and `IST gmtoff=2079` (1916-05-21 … 1916-10-01) for Ireland; RG-1893 with
  // TZ-MAIN zdump -v Europe/Berlin (CET, CEST 1917-04-16 … 1917-09-17) for Alsace-Moselle; Europe/London `0:00 GB-Eire
  // %s` (GMT) outside Ireland; Europe/Paris `0:09:21 - PMT 1911 Mar 11` for Brest 1900 (561 s).
  const sunrise = mergeCalcSettings({ core: { time: { unknownAnchor: 'sunrise' } } })
  for (const [name, tz, lat, lon, year, month, offset, source, territory] of [
    ['Strasbourg 1892 (Alsace-Moselle before German legal time: PMT not legal there)', 'Europe/Paris', 48.58392, 7.74553, 1892, 6, 4 * 7.74553, 'birthplaceLmt', 'ALSACE-MOSELLE'],
    ['Strasbourg 1900 (Alsace-Moselle: German time applied)', 'Europe/Paris', 48.58392, 7.74553, 1900, 6, 60, 'territoryLegal', 'ALSACE-MOSELLE'],
    ['Metz 1917 (Alsace-Moselle: German summer time applied)', 'Europe/Paris', 49.11911, 6.17269, 1917, 7, 120, 'territoryLegal', 'ALSACE-MOSELLE'],
    ['Belfast 1870 (Ireland before the 1880 Act)', 'Europe/London', 54.59682, -5.92541, 1870, 6, 4 * -5.92541, 'birthplaceLmt', 'IRELAND'],
    ['Belfast 1900 (Ireland: Dublin Mean Time applied)', 'Europe/London', 54.59682, -5.92541, 1900, 6, -1521 / 60, 'territoryLegal', 'IRELAND'],
    ['Belfast 1916 (Ireland: Irish summer time applied)', 'Europe/London', 54.59682, -5.92541, 1916, 7, 2079 / 60, 'territoryLegal', 'IRELAND'],
    ['Holyhead 1900 (Great Britain, outside Ireland\'s ring: GMT)', 'Europe/London', 53.31, -4.63, 1900, 6, 0, 'iana', null],
    ['Brest 1900 (France: Paris Mean Time, legal)', 'Europe/Paris', 48.39029, -4.48628, 1900, 6, 561 / 60, 'iana', null],
  ] as const) {
    it(`${name}: clock, iṣṭakāla, unknown time, civilNoonOffset, clock day and sensitivity labels agree`, () => {
      const place = { name: 'p', lat, lon, elevation: 0, tz }
      const dateTime = { year, month, day: 1, hour: 12, minute: 0, second: 0 }
      const clock = resolveChartTime({ name: 'x', dateTime, place, timeMode: 'zone' }, DEFAULT_CALC_SETTINGS)
      const unknown = resolveChartTime({ name: 'x', dateTime, place, timeMode: 'zone', timeKnown: false }, DEFAULT_CALC_SETTINGS)
      const unknownSunrise = resolveChartTime({ name: 'x', dateTime, place, timeMode: 'zone', timeKnown: false }, sunrise)
      const ishtakala = resolveChartTime(
        { name: 'x', dateTime, place, timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year, month, day: 1 }, ghati: 15, vighati: 0 } },
        DEFAULT_CALC_SETTINGS,
      )
      for (const r of [clock, unknown, unknownSunrise, ishtakala]) {
        expect(r.offsetMinutes).toBeCloseTo(offset, 9)
        expect(r.offsetSource).toBe(source)
        expect(r.lmtEra).toBe(source === 'birthplaceLmt')
      }
      // the clock and unknown-time paths carry the same LM-10 note; the iṣṭakāla path its own (IK-8) where the legal
      // time was applied, and none otherwise
      const note = (r: typeof clock): unknown => r.warnings.find((w) => w.code === 'TIME_TERRITORY_LEGAL_TIME')?.data?.territory ?? null
      expect([note(clock), note(unknown)]).toEqual([territory, territory])
      expect(note(ishtakala)).toBe(source === 'territoryLegal' ? territory : null)
      // civilNoonOffset (day panchanga, iṣṭakāla IK-3)
      expect(civilNoonOffset(place, { year, month, day: 1 }, DEFAULT_CALC_SETTINGS)).toEqual({
        minutes: expect.closeTo(offset, 9) as number,
        birthplaceLmt: source === 'birthplaceLmt',
      })
      // the panchanga periods' clock day starts at the clock's midnight
      const day = clockDay(`${year}-${String(month).padStart(2, '0')}-01`, place, DEFAULT_CALC_SETTINGS)
      expect((day.start - 2440587.5) * 86_400_000).toBeCloseTo(Date.UTC(year, month - 1, 1) - offset * 60_000, 0)
      // the sensitivity wall labels read the same clock: the birth's own wall time at k = 0
      const c = computeChart({ name: 'x', dateTime, place, timeMode: 'zone' }, DEFAULT_CALC_SETTINGS)
      expect(wallLabeller(c.input, c.time, DEFAULT_CALC_SETTINGS)(0)).toBe(Date.UTC(year, month - 1, 1, 12))
    })
  }

  // owner ruling 3, fix of 2026-12-08 (astro-core §4.4 LM-9 item 9): German legal time began at 1893-04-01 00:00 of the
  // birthplace's mean time, tzdb's reading of RG-1893 (zdump -v Europe/Berlin: 23:06:31 UT = 23:59:59 LMT, then 23:06:32
  // UT = 00:06:32 CET). At Strasbourg (GN 7.74553° E, 4λ = 30.98212 min) that is 1893-04-01T00:00Z − 30.98212 min =
  // 1893-03-31T23:29:01.0728Z, so 1893-03-31 is a whole day on the birthplace's mean time and 1893-04-01 begins with
  // the jump to German time. Every path reads that switch.
  it('Strasbourg 1893-03-31 / 04-01: every path switches to German time at 00:00 of the birthplace\'s mean time', () => {
    const lon = 7.74553
    const place = { name: 'p', lat: 48.58392, lon, elevation: 0, tz: 'Europe/Paris' }
    const from = Date.UTC(1893, 3, 1) - 4 * lon * 60_000 // 1893-03-31T23:29:01.0728Z
    const msOfJd = (jd: number): number => (jd - 2440587.5) * 86_400_000
    for (const [day, offset, source] of [[31, 4 * lon, 'birthplaceLmt'], [1, 60, 'territoryLegal']] as const) {
      const month = day === 31 ? 3 : 4
      const date = { year: 1893, month, day }
      const dateTime = { ...date, hour: 12, minute: 0, second: 0 }
      const clock = resolveChartTime({ name: 'x', dateTime, place, timeMode: 'zone' }, DEFAULT_CALC_SETTINGS)
      const unknown = resolveChartTime({ name: 'x', dateTime, place, timeMode: 'zone', timeKnown: false }, DEFAULT_CALC_SETTINGS)
      const unknownSunrise = resolveChartTime({ name: 'x', dateTime, place, timeMode: 'zone', timeKnown: false }, sunrise)
      const ishtakala = resolveChartTime({ name: 'x', dateTime, place, timeMode: 'ishtakala', ishtakala: { vedicDayDate: date, ghati: 15, vighati: 0 } }, DEFAULT_CALC_SETTINGS)
      for (const r of [clock, unknown, unknownSunrise, ishtakala]) {
        expect(r.offsetMinutes).toBeCloseTo(offset, 9)
        expect(r.offsetSource).toBe(source)
      }
      // the clock's noon: 12:00 − offset
      expect(Math.abs(Date.parse(clock.utcIso as string) - (Date.UTC(1893, month - 1, day, 12) - offset * 60_000))).toBeLessThanOrEqual(1)
      expect(civilNoonOffset(place, date, DEFAULT_CALC_SETTINGS)).toEqual({ minutes: expect.closeTo(offset, 9) as number, birthplaceLmt: source === 'birthplaceLmt' })
      // the clock day: 1893-03-31 from its mean midnight to the switch; 1893-04-01 from the switch to German midnight
      const cd = clockDay(`1893-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, place, DEFAULT_CALC_SETTINGS)
      const [start, end] = day === 31 ? [Date.UTC(1893, 2, 31) - 4 * lon * 60_000, from] : [from, Date.UTC(1893, 3, 1, 23)]
      expect(Math.abs(msOfJd(cd.start) - start)).toBeLessThanOrEqual(1)
      expect(Math.abs(msOfJd(cd.end) - end)).toBeLessThanOrEqual(1)
      // the unknown-time window (UT-3): the date 1893-04-01 is first read in whole seconds at 00:29:02 on German time
      // (the reading at the switch, 00:29:01.073, truncates into the gap: the UT-2 one-second step), 23:29:02Z
      const c = computeChart({ name: 'x', dateTime, place, timeMode: 'zone', timeKnown: false }, DEFAULT_CALC_SETTINGS)
      const w = c.unknownTime?.window
      const [u0, u1] = day === 31 ? [Date.UTC(1893, 2, 31) - 4 * lon * 60_000, Date.UTC(1893, 2, 31, 23, 29, 2)] : [Date.UTC(1893, 2, 31, 23, 29, 2), Date.UTC(1893, 3, 1, 23)]
      expect(Math.abs(msOfJd(w?.start as number) - u0)).toBeLessThanOrEqual(1)
      expect(Math.abs(msOfJd(w?.end as number) - u1)).toBeLessThanOrEqual(1)
      // the sensitivity wall labels: the birth's own wall time
      const k = computeChart({ name: 'x', dateTime, place, timeMode: 'zone' }, DEFAULT_CALC_SETTINGS)
      expect(wallLabeller(k.input, k.time, DEFAULT_CALC_SETTINGS)(0)).toBe(Date.UTC(1893, month - 1, day, 12))
      // the iṣṭakāla echo carries IK-8's note only on German time
      expect(ishtakala.warnings.some((x) => x.code === 'TIME_TERRITORY_LEGAL_TIME')).toBe(source === 'territoryLegal')
    }
  })

  // owner ruling 3, fix of 2026-12-08 (unknown-time §4.2): on Armistice day the sunrise is on German time and noon on
  // France's (Until 1918-11-11T11:00Z; zdump -v Europe/Paris WET +0:00 since 1918-10-06T23:00Z): each record carries the
  // note of its own clock. E15-V29 checks the instants and the message.
  it('Strasbourg 1918-11-11 unknown time: the sunrise record names German time, the noon record has no territory note', () => {
    const place = { name: 'p', lat: 48.58392, lon: 7.74553, elevation: 0, tz: 'Europe/Paris' }
    const dateTime = { year: 1918, month: 11, day: 11, hour: 12, minute: 0, second: 0 }
    const noon = resolveChartTime({ name: 'x', dateTime, place, timeMode: 'zone', timeKnown: false }, DEFAULT_CALC_SETTINGS)
    const rise = resolveChartTime({ name: 'x', dateTime, place, timeMode: 'zone', timeKnown: false }, sunrise)
    expect([noon.offsetMinutes, noon.offsetSource]).toEqual([0, 'iana'])
    expect([rise.offsetMinutes, rise.offsetSource]).toEqual([60, 'territoryLegal'])
    expect(noon.warnings.map((x) => x.code)).toEqual(['TIME_UNKNOWN'])
    expect(rise.warnings.map((x) => [x.code, x.severity])).toEqual([['TIME_UNKNOWN', 'warning'], ['TIME_TERRITORY_LEGAL_TIME', 'info']])
    expect(rise.warnings[1]?.data).toMatchObject({ territory: 'ALSACE-MOSELLE', offsetMinutes: 60, legalApplied: true, zoneOffsetMinutes: 0 })
  })

  it('the sensitivity labels follow German summer time inside Alsace-Moselle, not France\'s (Strasbourg 1917-04-15)', () => {
    // zdump -v: Europe/Berlin CEST from 1917-04-16T01:00Z; Europe/Paris WEST since 1917-03-24T23:00Z (no change then)
    const c = computeChart(
      { name: 'x', dateTime: { year: 1917, month: 4, day: 15, hour: 12, minute: 0, second: 0 }, place: { name: 'p', lat: 48.58392, lon: 7.74553, elevation: 0, tz: 'Europe/Paris' }, timeMode: 'zone' },
      DEFAULT_CALC_SETTINGS,
    )
    const label = wallLabeller(c.input, c.time, DEFAULT_CALC_SETTINGS)
    expect(label(2 * 86_400_000)).toBe(Date.UTC(1917, 3, 17, 13))
  })

  // SCOPE ruling 13 (2026-12-08): an iṣṭakāla whose offset comes from the zone's rules (iana, iana-choice, iana-zoneLmt)
  // is a zone chart: its sunrise and later dates are on the clock the place kept, never the birth's one offset. Births
  // whose clock changed between the sunrise and the birth:
  // - Omaha (GN 5074472, 41.25626, −95.94043), America/Chicago, under lmtPolicy zoneLmt, 1883-11-18 + 20 ghaṭī. zdump -v
  //   America/Chicago: `LMT gmtoff=-21036` until 1883-11-18 17:59:59 UT, `CST gmtoff=-21600` from 18:00:00 UT. The
  //   sunrise is on LMT (−5:50:36), the birth 8 h later on CST.
  // - Niort (GN 2990355, 46.32313, −0.45877), Europe/Paris, 1911-03-10 + 59 ghaṭī. zdump -v Europe/Paris: `PMT
  //   gmtoff=561` until 1911-03-10 23:50:38 UT, `WET gmtoff=0` from 23:50:39 UT (Paris Mean Time, a legal time, not the
  //   LMT era, astro-core LM-6). The sunrise is on PMT (+0:09:21), the birth the next morning on WET.
  // Under zoneLmt neither carries a birthplace clock (the zone's LMT line is the chart's clock, so the descriptor would
  // be the IANA zone alone): the iṣṭakāla is shown on the IANA zone. Under the default policy Niort's look-back (about
  // 23 years before the birth) reaches Europe/Paris's LMT era (`LMT gmtoff=561` until 1891-03-15 23:50:38 UT), when
  // Niort kept its own mean time, so it carries the birthplace clock, whose segment at the sunrise is the zone.
  // Before the ruling the views read the sunrise at the birth's offset: Omaha 07:20:21, Niort 06:31:33, while the
  // iṣṭakāla note (IK-8) gave 07:29:45 and 06:40:54.
  const OMAHA = { name: 'Omaha', lat: 41.25626, lon: -95.94043, elevation: 0, tz: 'America/Chicago' }
  const NIORT = { name: 'Niort', lat: 46.32313, lon: -0.45877, elevation: 0, tz: 'Europe/Paris' }
  const zoneLmt = mergeCalcSettings({ core: { time: { lmtPolicy: 'zoneLmt' } } })
  for (const [name, place, vedicDayDate, ghati, settings, kind, sunriseOffsetS, sunriseNote, birthOffsetS] of [
    ['Omaha 1883-11-18, 20 ghaṭī (zoneLmt)', OMAHA, { year: 1883, month: 11, day: 18 }, 20, zoneLmt, 'iana', -21036, '(UTC−05:50:36)', -21600],
    ['Niort 1911-03-10, 59 ghaṭī (zoneLmt)', NIORT, { year: 1911, month: 3, day: 10 }, 59, zoneLmt, 'iana', 561, '(UTC+00:09:21)', 0],
    ['Niort 1911-03-10, 59 ghaṭī', NIORT, { year: 1911, month: 3, day: 10 }, 59, DEFAULT_CALC_SETTINGS, 'clock', 561, '(UTC+00:09:21)', 0],
  ] as const) {
    it(`${name}: an iṣṭakāla on the zone's rules reads its sunrise on the clock of the sunrise, never the birth's offset (SCOPE ruling 13)`, () => {
      const i: ChartInput = { name: 'x', dateTime: { ...vedicDayDate, hour: 12, minute: 0, second: 0 }, place, timeMode: 'ishtakala', ishtakala: { vedicDayDate, ghati, vighati: 0 } }
      const c = computeChart(i, settings)
      const ik = c.time.ishtakala
      if (ik === undefined) throw new Error('expected the iṣṭakāla echo')
      // Premise: the birth's offset came from the zone's rules and differs from the sunrise's.
      expect([c.time.offsetSource, c.time.offsetMinutes]).toEqual(['iana', birthOffsetS / 60])
      expect(c.time.birthplaceClock === undefined).toBe(kind === 'iana')
      const z = chartZone(c.input, c.time)
      if (kind === 'iana') expect(z).toEqual({ kind: 'iana', zone: place.tz, label: place.tz })
      else expect(z).toMatchObject({ kind: 'clock', segments: c.time.birthplaceClock })
      // the sunrise on the zone, on its offset at the sunrise (zdump), as the IK-8 note writes it
      const rise = instantMs(ik.sunriseJdUt)
      expect(zoneAt(z, rise)).toMatchObject({ kind: 'iana', zone: place.tz })
      const exp = new Date(rise + sunriseOffsetS * 1000)
      const p = wallParts(ik.sunriseJdUt, z)
      expect([p.year, p.month, p.day, p.hour, p.minute, Math.floor(p.second)]).toEqual([exp.getUTCFullYear(), exp.getUTCMonth() + 1, exp.getUTCDate(), exp.getUTCHours(), exp.getUTCMinutes(), exp.getUTCSeconds()])
      const hms = `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}:${String(Math.floor(p.second)).padStart(2, '0')}`
      expect(c.time.warnings.find((w) => w.code === 'TIME_ISHTAKALA_RESOLVED')?.message).toContain(`at ${hms} ${sunriseNote}`)
      // the birth on the zone's offset at the birth: the echo's wall time, on the view's clock and as the birth's parts
      const b = wallParts(c.time.jdUt as number, z)
      const echo = new Date(Date.parse(c.time.utcIso as string) + birthOffsetS * 1000)
      expect([b.hour, b.minute]).toEqual([echo.getUTCHours(), echo.getUTCMinutes()])
      expect([ik.wall.hour, ik.wall.minute, ik.wall.second]).toEqual([echo.getUTCHours(), echo.getUTCMinutes(), echo.getUTCSeconds()])
      const bw = birthWallParts(c.input, c.time, z)
      expect([bw.hour, bw.minute, bw.second]).toEqual([ik.wall.hour, ik.wall.minute, ik.wall.second])
      // the engine's calendar zone is the same zone (dashas §1.2.2 Z, chartWallZone)
      const cy = computeChart(i, mergeCalcSettings({ dasha: { chara: { yearLength: 'calendarYear' } } }, settings))
      expect(cy.dashas.chara.calendarZone).toMatchObject(kind === 'iana' ? { kind: 'iana', zone: place.tz } : { kind: 'clock', segments: c.time.birthplaceClock })
    })
  }

  it('a zone-rule offset keeps the IANA zone (Delhi 1990)', () => {
    const c = computeChart(input('Asia/Kolkata', 28.61, 77.21, 1990), DEFAULT_CALC_SETTINGS)
    expect(chartZone(c.input, c.time)).toEqual({ kind: 'iana', zone: 'Asia/Kolkata', label: 'Asia/Kolkata' })
  })
})

/**
 * The renderer's reading of a birthplace clock (astro-core §4.4 LM-10 "Display of other dates", SCOPE rulings 9 and 11),
 * on clocks written here by hand, not by the engine: Belfast's from zdump -v (this machine, 2026-12-08) Europe/Dublin
 * `DMT gmtoff=-1521` 1880-08-02T00:25:21Z … 1916-05-21T02:25:21Z, `IST gmtoff=2079` to 1916-10-01T02:25:21Z, then
 * Europe/London (`BST gmtoff=3600` 1930-04-13T02:00Z … 1930-10-05T02:00Z).
 */
describe('birthplace clock in the renderer (chartZone, zoneAt, wallParts, birthWallParts, spanZone, zoneAbbr)', () => {
  const DMT = -1521 / 60
  const BELFAST: BirthplaceClockSegment[] = [
    { fromUtcMs: null, kind: 'fixed', offsetMinutes: 4 * -5.92541 },
    { fromUtcMs: Date.parse('1880-08-02T00:23:42.099Z'), kind: 'fixed', offsetMinutes: DMT },
    { fromUtcMs: Date.parse('1916-05-21T02:25:21Z'), kind: 'fixed', offsetMinutes: 2079 / 60 },
    { fromUtcMs: Date.parse('1916-10-01T02:25:21Z'), kind: 'zone', zone: 'Europe/London' },
  ]
  const zoneInput = input('Europe/London', 54.59682, -5.92541, 1900)
  const time = { offsetMinutes: DMT, offsetSource: 'territoryLegal' as const, birthplaceClock: BELFAST }
  const at = (iso: string): [number, number, number] => {
    const q = wallParts(msToJd(Date.parse(iso) + 500), chartZone(zoneInput, time)) // +0.5 s: the IANA reader floors to the ms
    return [q.hour, q.minute, Math.floor(q.second)]
  }

  it('a zone-mode chart with a clock gets the clock, labelled with the birth offset; a fixed-offset or LMT-mode chart one clock', () => {
    expect(chartZone(zoneInput, time)).toEqual({ kind: 'clock', segments: BELFAST, label: formatOffset(DMT) })
    expect(chartZone({ ...zoneInput, timeMode: 'fixedOffset', fixedOffsetMinutes: DMT }, { ...time, offsetSource: 'fixedOffset' })).toMatchObject({ kind: 'fixed', offsetMinutes: DMT })
    expect(chartZone({ ...zoneInput, timeMode: 'lmt' }, { ...time, offsetMinutes: 4 * -5.92541, offsetSource: 'lmt' })).toMatchObject({ kind: 'fixed', label: `LMT ${formatOffset(4 * -5.92541)}` })
    // no resolved offset: no clock
    expect(chartZone(zoneInput, { ...time, offsetMinutes: null }).kind).not.toBe('clock')
  })

  it('each instant reads the segment in force: DMT in 1910, Irish summer time in 1916, BST in 1930, GMT in 1950', () => {
    expect(at('1910-06-01T12:00:00Z')).toEqual([11, 34, 39])
    expect(at('1916-07-01T12:00:00Z')).toEqual([12, 34, 39])
    expect(at('1930-07-01T12:00:00Z')).toEqual([13, 0, 0])
    expect(at('1950-01-15T12:00:00Z')).toEqual([12, 0, 0])
    // the segment start itself is in the new segment; one ms before is in the old one
    const z = chartZone(zoneInput, time)
    expect(zoneAt(z, Date.parse('1916-10-01T02:25:21Z'))).toMatchObject({ kind: 'iana', zone: 'Europe/London' })
    expect(zoneAt(z, Date.parse('1916-10-01T02:25:21Z') - 1)).toMatchObject({ kind: 'fixed', offsetMinutes: 2079 / 60 })
    // an empty clock (never sent by the engine) reads UTC rather than throwing
    expect(zoneAt({ kind: 'clock', segments: [], label: 'x' }, 0)).toMatchObject({ kind: 'fixed', offsetMinutes: 0 })
  })

  it('the zone abbreviation names the zone segment at the instant and none on a legal or mean time', () => {
    const z = chartZone(zoneInput, time)
    expect(zoneAbbr(msToJd(Date.parse('1930-07-01T12:00:00Z')), z, 'GB', null)).toBe('BST')
    expect(zoneAbbr(msToJd(Date.parse('1910-06-01T12:00:00Z')), z, 'GB', null)).toBeNull()
  })

  it('a span inside one segment reads as that segment; across a change it stays the clock', () => {
    const z = chartZone(zoneInput, time)
    const jd = (iso: string): number => msToJd(Date.parse(iso))
    expect(spanZone(z, jd('1950-01-01T00:00:00Z'), jd('2026-12-08T00:00:00Z'), DMT)).toMatchObject({ kind: 'iana', zone: 'Europe/London' })
    // the birth's own segment keeps the chart's label
    expect(spanZone(z, jd('1900-03-10T06:25:21Z'), jd('1910-01-01T00:00:00Z'), DMT)).toEqual({ kind: 'fixed', offsetMinutes: DMT, label: z.label })
    expect(spanZone(z, jd('1900-03-10T06:25:21Z'), jd('1950-01-01T00:00:00Z'), DMT)).toBe(z)
  })

  it('a pinned birth keeps its pinned offset at the birth (the engine\'s birth segment), and DMT around it', () => {
    // Belfast 1900-06-01 12:00 saved at +0:00 (SCOPE ruling 11: "a pinned saved birth keeps its pinned offset for the
    // birth itself"): 12:00Z; the birth's fixed segment covers the second on either side
    const u0 = Date.parse('1900-06-01T12:00:00Z')
    const pinned: BirthplaceClockSegment[] = [
      ...BELFAST.slice(0, 2),
      { fromUtcMs: u0 - 1000, kind: 'fixed', offsetMinutes: 0 },
      { fromUtcMs: u0 + 1000, kind: 'fixed', offsetMinutes: DMT },
      ...BELFAST.slice(2),
    ]
    const i: ChartInput = { ...zoneInput, dateTime: { year: 1900, month: 6, day: 1, hour: 12, minute: 0, second: 0 } }
    const t = { offsetMinutes: 0, offsetSource: 'territoryLegal' as const, birthplaceClock: pinned }
    const z = chartZone(i, t)
    expect(z).toMatchObject({ kind: 'clock', label: formatOffset(0) })
    const b = birthWallParts(i, t, z)
    expect([b.year, b.month, b.day, b.hour, b.minute, b.second]).toEqual([1900, 6, 1, 12, 0, 0])
    const w = wallParts(msToJd(u0), z)
    expect([w.hour, w.minute, w.second]).toEqual([12, 0, 0])
    const later = wallParts(msToJd(u0 + 3_600_000), z) // an hour after: Dublin Mean Time again
    expect([later.hour, later.minute, Math.round(later.second)]).toEqual([12, 34, 39])
  })

  it('a pinned birth\'s own second is no clock the birthplace kept: the Daśā "Times" title and spanZone leave it out (SCOPE ruling 13)', () => {
    // the same pinned Belfast 1900-06-01 12:00 at +0:00. Offsets by hand: 4 × 5.92541′ = 23.70164 min = 0:23:42.098
    // (Belfast mean time), 1521 s = 0:25:21 (DMT), 2079 s = 0:34:39 (IST); formatOffset rounds to the nearest second
    // (astro-core S(z,u) = round(off·60)): 1422.098 s → 1422 s = 0:23:42.
    const u0 = Date.parse('1900-06-01T12:00:00Z')
    const pinned: BirthplaceClockSegment[] = [
      ...BELFAST.slice(0, 2),
      { fromUtcMs: u0 - BIRTH_SEGMENT_MS, kind: 'fixed', offsetMinutes: 0 },
      { fromUtcMs: u0 + BIRTH_SEGMENT_MS, kind: 'fixed', offsetMinutes: DMT },
      ...BELFAST.slice(2),
    ]
    const i: ChartInput = { ...zoneInput, dateTime: { year: 1900, month: 6, day: 1, hour: 12, minute: 0, second: 0 } }
    const t = { offsetMinutes: 0, offsetSource: 'territoryLegal' as const, birthplaceClock: pinned, utcIso: '1900-06-01T12:00:00.000Z' }
    const z = chartZone(i, t)
    if (z.kind !== 'clock') throw new Error('expected the birthplace clock')
    expect(birthUtcMs(t)).toBe(u0)
    const KEPT = 'UTC−00:23:42, UTC−00:25:21, UTC+00:34:39, then Europe/London'
    expect(birthplaceClockTitle(z, birthUtcMs(t))).toBe(`Each date is shown on the clock the birthplace kept at that date: ${KEPT}`)
    // the clocks the place kept, as the unpinned chart names them; the pin itself was the old reading UTC+00:00, and with
    // it DMT read twice
    const plain = chartZone(zoneInput, time)
    if (plain.kind !== 'clock') throw new Error('expected the birthplace clock')
    expect(clockNames(plain, null)).toBe(KEPT)
    expect(clockNames(z, null)).toBe('UTC−00:23:42, UTC−00:25:21, UTC+00:00, UTC−00:25:21, UTC+00:34:39, then Europe/London')
    expect(keptClockSegments(pinned, u0)).toEqual(BELFAST)
    // a span through the birth inside Dublin Mean Time reads as DMT, labelled by its offset (the pin is the birth's only)
    const jd = (iso: string): number => msToJd(Date.parse(iso))
    expect(spanZone(z, jd('1890-01-01T00:00:00Z'), jd('1910-01-01T00:00:00Z'), 0, u0)).toEqual({ kind: 'fixed', offsetMinutes: DMT, label: formatOffset(DMT) })
    expect(spanZone(z, jd('1890-01-01T00:00:00Z'), jd('1910-01-01T00:00:00Z'), 0)).toBe(z) // the birth's ms not given: a change
    expect(spanZone(z, jd('1890-01-01T00:00:00Z'), jd('1950-01-01T00:00:00Z'), 0, u0)).toBe(z) // a real change of clock
    // the birth itself still reads its pinned offset
    const w = wallParts(msToJd(u0), z)
    expect([w.hour, w.minute, w.second]).toEqual([12, 0, 0])
    // a list without that segment (another birth's ms, no ms) is left as it is
    expect(keptClockSegments(pinned, u0 + 1)).toBe(pinned)
    expect(keptClockSegments(BELFAST, u0)).toBe(BELFAST)
  })

  it('the engine\'s pinned Belfast 1900 clock carries that birth segment, and the Daśā title names the unpinned clocks', () => {
    // a chart saved at +0:00 before ruling 3 (zdump -v Europe/London: GMT gmtoff=0 in 1900); reopened, the pin holds
    const place = { name: 'Belfast', lat: 54.59682, lon: -5.92541, elevation: 0, tz: 'Europe/London' }
    const dateTime = { year: 1900, month: 6, day: 1, hour: 12, minute: 0, second: 0 }
    const c = computeChart({ name: 'b', dateTime, place, timeMode: 'zone', pinnedResolution: { offsetMinutes: 0, offsetSource: 'iana', tzdataVersion: '2026a' } }, DEFAULT_CALC_SETTINGS)
    const u0 = Date.parse('1900-06-01T12:00:00Z')
    expect([c.time.offsetMinutes, c.time.utcIso]).toEqual([0, '1900-06-01T12:00:00.000Z'])
    const clock = c.time.birthplaceClock ?? []
    const at = clock.findIndex((s) => s.fromUtcMs === u0 - BIRTH_SEGMENT_MS)
    expect(clock[at]).toEqual({ fromUtcMs: u0 - BIRTH_SEGMENT_MS, kind: 'fixed', offsetMinutes: 0 })
    expect(clock[at + 1]?.fromUtcMs).toBe(u0 + BIRTH_SEGMENT_MS)
    const unpinned = computeChart({ name: 'b', dateTime, place, timeMode: 'zone' }, DEFAULT_CALC_SETTINGS)
    expect(keptClockSegments(clock, u0)).toEqual(unpinned.time.birthplaceClock)
    const z = chartZone(c.input, c.time)
    if (z.kind !== 'clock') throw new Error('expected the birthplace clock')
    expect(birthplaceClockTitle(z, birthUtcMs(c.time))).toBe('Each date is shown on the clock the birthplace kept at that date: UTC−00:23:42, UTC−00:25:21, UTC+00:34:39, then Europe/London')
  })

  it('an instant within half a millisecond before a segment start reads the new segment in wallParts, spanZone and zoneAbbr (display §9.6.0)', () => {
    // Belfast 1930-07-01 12:00 saved at +0:00 while the rules give BST: the birth's fixed segment ends at 12:00:01Z and
    // the clock resumes Europe/London (BST, gmtoff=3600). The instant 0.3 ms before 12:00:01Z is that start at the nearest
    // millisecond, so every reader puts it on BST.
    const u0 = Date.parse('1930-07-01T12:00:00Z')
    const pinned: BirthplaceClockSegment[] = [...BELFAST, { fromUtcMs: u0 - 1000, kind: 'fixed', offsetMinutes: 0 }, { fromUtcMs: u0 + 1000, kind: 'zone', zone: 'Europe/London' }]
    const i: ChartInput = { ...zoneInput, dateTime: { year: 1930, month: 7, day: 1, hour: 12, minute: 0, second: 0 } }
    const z = chartZone(i, { offsetMinutes: 0, offsetSource: 'territoryLegal', birthplaceClock: pinned })
    const jd = msToJd(u0 + 1000 - 0.3)
    expect(rawMs(jd)).toBeLessThan(u0 + 1000) // the case: the raw millisecond is below the segment start
    expect(instantMs(jd)).toBe(u0 + 1000)
    const w = wallParts(jd, z)
    expect([w.hour, w.minute]).toEqual([13, 0])
    expect(spanZone(z, jd, jd + 1, 0)).toMatchObject({ kind: 'iana', zone: 'Europe/London' })
    expect(zoneAbbr(jd, z, 'GB', null)).toBe('BST')
  })
})
