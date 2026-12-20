/**
 * Intake text readers (src/renderer/src/model/parseInput.ts; plan I1, plan-redesign §3.10, D34): the parsing table for
 * dates in every accepted form and both `display.format.dateOrder` values, times with am/pm, DMS and decimal angles,
 * pasted coordinate pairs, UTC offsets, elevations, zones, ghaṭīs and vighaṭīs, each with the sentence a wrong entry
 * gets. External anchors: DESIGN §5 echoes `Sunday, 23 August 1987` (and the reference render 05-intake), plan-redesign
 * §3.10 `Saturday, 15 March 1980` and `6:45 am` → 06:45:00, astro-core §1.3's range 1800-02-01 … 2399-11-30, and the
 * tzdb sign of `Etc/GMT+5` (UTC−05:00) through the runtime's zone rules.
 */
import { describe, expect, it } from 'vitest'
import {
  DATE_RANGE_MESSAGE,
  SECONDS_MESSAGE,
  angleText,
  clockText,
  formatOffsetInput,
  inSupportedRange,
  longDateText,
  orderText,
  parseAngleText,
  parseCoordinatePair,
  parseDateText,
  parseElevationText,
  parseGhatiText,
  parseOffsetText,
  parseTimeText,
  parseVighatiText,
  parseZoneText,
  signedDegreesText,
  valueOf,
  weekdayOf,
  type DateOrder,
  type Reading,
} from '../../src/renderer/src/model/parseInput'

function okOf<T>(r: Reading<T>, label: string): T {
  if (r.kind !== 'ok') throw new Error(`${label}: expected a reading, got ${JSON.stringify(r)}`)
  return r.value
}
const errOf = <T>(r: Reading<T>): string | null => (r.kind === 'error' ? r.message : null)
const ymd = (d: { year: number; month: number; day: number }): string =>
  `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`

describe('dates', () => {
  const table: [text: string, order: DateOrder, iso: string, fieldOrder: string, basis: string][] = [
    ['1987-08-23', 'dmy', '1987-08-23', 'ymd', 'year-first'],
    ['1987/8/23', 'mdy', '1987-08-23', 'ymd', 'year-first'],
    ['1987.08.23', 'dmy', '1987-08-23', 'ymd', 'year-first'],
    ['23 aug 1987', 'dmy', '1987-08-23', 'dmy', 'month-name'],
    ['23 Aug 1987', 'mdy', '1987-08-23', 'dmy', 'month-name'],
    ['23-Aug-1987', 'dmy', '1987-08-23', 'dmy', 'month-name'],
    ['23aug1987', 'dmy', '1987-08-23', 'dmy', 'month-name'],
    ['23rd of August 1987', 'dmy', '1987-08-23', 'dmy', 'month-name'],
    ['Aug 23, 1987', 'dmy', '1987-08-23', 'mdy', 'month-name'],
    ['August 23rd 1987', 'dmy', '1987-08-23', 'mdy', 'month-name'],
    ['Sept. 1, 1987', 'dmy', '1987-09-01', 'mdy', 'month-name'],
    ['1987 Aug 23', 'mdy', '1987-08-23', 'ymd', 'month-name'],
    ['Sunday, 23 August 1987', 'dmy', '1987-08-23', 'dmy', 'month-name'],
    ['Sun 23 Aug 1987', 'dmy', '1987-08-23', 'dmy', 'month-name'],
    ['23 August 1987, Sunday', 'dmy', '1987-08-23', 'dmy', 'month-name'],
    ['15 Mar 1980', 'mdy', '1980-03-15', 'dmy', 'month-name'],
    // Slashed: day > 12 makes it unambiguous; the setting decides only when both orders are dates.
    ['15/03/1980', 'dmy', '1980-03-15', 'dmy', 'unambiguous'],
    ['03/15/1980', 'mdy', '1980-03-15', 'mdy', 'unambiguous'],
    ['03/15/1980', 'dmy', '1980-03-15', 'mdy', 'forced'],
    ['15/03/1980', 'mdy', '1980-03-15', 'dmy', 'forced'],
    ['03/04/1980', 'dmy', '1980-04-03', 'dmy', 'setting'],
    ['03/04/1980', 'mdy', '1980-03-04', 'mdy', 'setting'],
    ['04/04/1980', 'dmy', '1980-04-04', 'dmy', 'unambiguous'],
    ['15.03.1980', 'dmy', '1980-03-15', 'dmy', 'unambiguous'],
    ['15-03-1980', 'dmy', '1980-03-15', 'dmy', 'unambiguous'],
    ['15 03 1980', 'dmy', '1980-03-15', 'dmy', 'unambiguous'],
    ['  2000-02-29  ', 'dmy', '2000-02-29', 'ymd', 'year-first'],
    // Devanagari and full-width digits, en dash separators.
    ['१५/०३/१९८०', 'dmy', '1980-03-15', 'dmy', 'unambiguous'],
    ['１９８７－０８－２３', 'dmy', '1987-08-23', 'ymd', 'year-first'],
    ['23–08–1987', 'dmy', '1987-08-23', 'dmy', 'unambiguous'],
    // No-break spaces and a zero-width space from pasted text.
    ['15\u00a0March\u00a01980', 'dmy', '1980-03-15', 'dmy', 'month-name'],
    ['\ufeff1980-03-15\u200b', 'dmy', '1980-03-15', 'ymd', 'year-first'],
    // astro-core §1.3 range ends are inside.
    ['1800-02-01', 'dmy', '1800-02-01', 'ymd', 'year-first'],
    ['2399-11-30', 'dmy', '2399-11-30', 'ymd', 'year-first'],
  ]
  it.each(table)('%s (%s) → %s read %s, %s', (text, order, iso, fieldOrder, basis) => {
    const r = okOf(parseDateText(text, order), text)
    expect(ymd(r.date)).toBe(iso)
    expect(r.order).toBe(fieldOrder)
    expect(r.basis).toBe(basis)
    expect(r.weekday).toBe(weekdayOf(r.date))
  })

  it('names the other reading when the setting decided', () => {
    expect(okOf(parseDateText('03/04/1980', 'dmy'), 'a').alternative).toEqual({ year: 1980, month: 3, day: 4 })
    expect(okOf(parseDateText('03/04/1980', 'mdy'), 'b').alternative).toEqual({ year: 1980, month: 4, day: 3 })
    expect(okOf(parseDateText('15/03/1980', 'dmy'), 'c').alternative).toBeNull()
    expect(okOf(parseDateText('04/04/1980', 'dmy'), 'd').alternative).toBeNull()
  })

  it('echoes the weekday in words (DESIGN §5, plan-redesign §3.10)', () => {
    expect(longDateText({ year: 1987, month: 8, day: 23 })).toBe('Sunday, 23 August 1987')
    expect(longDateText({ year: 1980, month: 3, day: 15 })).toBe('Saturday, 15 March 1980')
    expect(weekdayOf({ year: 1970, month: 1, day: 1 })).toBe(4)
    expect(weekdayOf({ year: 1800, month: 2, day: 1 })).toBe(6) // a Saturday
    expect(weekdayOf({ year: 2000, month: 2, day: 29 })).toBe(2) // a Tuesday
    expect(orderText('dmy')).toBe('day-month-year')
    expect(orderText('mdy')).toBe('month-day-year')
    expect(orderText('ymd')).toBe('year-month-day')
  })

  const errors: [text: string, order: DateOrder, message: string][] = [
    ['23/08/87', 'dmy', 'Write the year in full, e.g. 1987.'],
    ['87-08-23', 'dmy', 'Write the year in full, e.g. 1987.'],
    ['23 aug 87', 'dmy', 'Write the year in full, e.g. 1987.'],
    ['aug 23 87', 'dmy', 'Write the year in full, e.g. 1987.'],
    ['aug 23 198', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'],
    ['1987-13-01', 'dmy', 'There is no month 13.'],
    ['31/13/1990', 'dmy', 'There is no month 13.'],
    ['1900-02-29', 'dmy', '1900 is not a leap year: February 1900 has 28 days.'],
    ['1987-04-31', 'dmy', 'April 1987 has 30 days.'],
    ['31 Sep 1987', 'dmy', 'September 1987 has 30 days.'],
    ['1987-08-00', 'dmy', 'Days are numbered from 1.'],
    ['Monday, 23 August 1987', 'dmy', '23 August 1987 is a Sunday, not a Monday.'],
    ['1800-01-31', 'dmy', DATE_RANGE_MESSAGE],
    ['2399-12-01', 'dmy', DATE_RANGE_MESSAGE],
    ['23 foo 1987', 'dmy', '‘foo’ is not a month.'],
    ['Sat 15 1980', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'], // a weekday, no month
    ['23 ma 1987', 'dmy', '‘ma’ is not a month.'],
    ['1987-08-23 04:52', 'dmy', 'Enter only the date here: the time has its own field.'],
    ['yesterday', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'],
    ['23/08', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'],
    ['sun 23 aug', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'],
    ['aug 1987 23', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'],
    ['23 1987 aug', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'],
    ['1987 aug 123', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'],
    ['123 aug 1987', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'],
    ['23 aug 987', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'],
    ['aug 123 1987', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'],
    ['aug sep 1987', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'],
    ['23/1987/08', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'],
    ['23_08_1987', 'dmy', 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'],
  ]
  it.each(errors)('%s (%s) → %s', (text, order, message) => {
    expect(errOf(parseDateText(text, order))).toBe(message)
  })

  it('reads blank text as empty and states the supported range from astro-core §1.3', () => {
    expect(parseDateText('', 'dmy')).toEqual({ kind: 'empty' })
    expect(parseDateText('   ', 'mdy')).toEqual({ kind: 'empty' })
    expect(DATE_RANGE_MESSAGE).toBe('Dates from 1 February 1800 to 30 November 2399 are supported.')
    expect(inSupportedRange({ year: 1800, month: 2, day: 1 })).toBe(true)
    expect(inSupportedRange({ year: 1800, month: 1, day: 31 })).toBe(false)
    expect(inSupportedRange({ year: 2399, month: 11, day: 30 })).toBe(true)
    expect(inSupportedRange({ year: 2399, month: 12, day: 1 })).toBe(false)
  })
})

describe('times', () => {
  const table: [text: string, hms: string, clock: '12h' | '24h', withSeconds: boolean][] = [
    ['04:52', '04:52:00', '24h', false],
    ['4:52', '04:52:00', '24h', false],
    ['06:45:00', '06:45:00', '24h', true],
    ['6:45 am', '06:45:00', '12h', false],
    ['4:52 AM', '04:52:00', '12h', false],
    ['4:52 a.m.', '04:52:00', '12h', false],
    ['4:52 a. m.', '04:52:00', '12h', false],
    ['4:52am', '04:52:00', '12h', false],
    ['4:52 a', '04:52:00', '12h', false],
    ['6.45 pm', '18:45:00', '12h', false],
    ['4.52 p.m.', '16:52:00', '12h', false],
    ['6:45:30 PM', '18:45:30', '12h', true],
    ['12:05 am', '00:05:00', '12h', false],
    ['12:05 pm', '12:05:00', '12h', false],
    ['12 pm', '12:00:00', '12h', false],
    ['6 am', '06:00:00', '12h', false],
    ['0452', '04:52:00', '24h', false],
    ['045230', '04:52:30', '24h', true],
    ['0452 pm', '16:52:00', '12h', false],
    ['4h52', '04:52:00', '24h', false],
    ['23:59:59', '23:59:59', '24h', true],
    ['00:00', '00:00:00', '24h', false],
    ['noon', '12:00:00', '12h', false],
    ['12 Noon', '12:00:00', '12h', false],
    ['१०:३०', '10:30:00', '24h', false],
    ['  17 : 30 : 05 ', '17:30:05', '24h', true],
    // Pasted from macOS (narrow no-break space before PM) and with a zero-width space.
    ['6:45\u202fPM', '18:45:00', '12h', false],
    ['6:4\u200b5', '06:45:00', '24h', false],
  ]
  it.each(table)('%s → %s', (text, hms, clock, withSeconds) => {
    const r = okOf(parseTimeText(text), text)
    expect(clockText(r)).toBe(hms)
    expect(r.clock).toBe(clock)
    expect(r.withSeconds).toBe(withSeconds)
  })

  const errors: [text: string, message: string][] = [
    ['06:45:00.5', SECONDS_MESSAGE], // D34
    ['06:45:00,5', SECONDS_MESSAGE],
    ['6:45:00.25 pm', SECONDS_MESSAGE],
    ['06:45:60', SECONDS_MESSAGE],
    ['06:45:100.5', SECONDS_MESSAGE], // no time pattern reads it, but it has seconds and a fraction
    ['645.5', 'Write a time like 04:52, 4:52 am or 04:52:30.'], // a fraction, but no seconds
    ['24:00', '24:00 is 00:00 of the next day: enter the next date and 00:00.'],
    ['24:00:00', '24:00 is 00:00 of the next day: enter the next date and 00:00.'],
    ['24:30', 'Hours run 0–23.'],
    ['25:00', 'Hours run 0–23.'],
    ['06:60', 'Minutes run 0–59.'],
    ['1987', 'Minutes run 0–59.'],
    ['13:00 pm', 'With am or pm, hours run 1–12.'],
    ['0:30 am', 'With am or pm, hours run 1–12.'],
    ['6:5', 'Write minutes with two digits, e.g. 6:05.'],
    ['6:45:5', 'Write seconds with two digits, e.g. 6:45:05.'],
    ['6', 'Add the minutes, e.g. 6:00.'],
    ['midnight', '‘Midnight’ is ambiguous: enter 00:00 on the date of the day that begins.'],
    ['12 midnight', '‘Midnight’ is ambiguous: enter 00:00 on the date of the day that begins.'],
    ['half past six', 'Write a time like 04:52, 4:52 am or 04:52:30.'],
    ['4:52:30:10', 'Write a time like 04:52, 4:52 am or 04:52:30.'],
  ]
  it.each(errors)('%s → %s', (text, message) => {
    expect(errOf(parseTimeText(text))).toBe(message)
  })

  it('D34 text and blank input', () => {
    expect(SECONDS_MESSAGE).toBe('Seconds must be whole (0–59).')
    expect(parseTimeText('')).toEqual({ kind: 'empty' })
  })
})

describe('latitude and longitude', () => {
  const D = (d: number, m = 0, s = 0): number => d + m / 60 + s / 3600
  const table: [text: string, axis: 'lat' | 'lon', degrees: number, form: 'decimal' | 'dms', signedBy: string][] = [
    ['13.0878', 'lat', 13.0878, 'decimal', 'default'],
    ['+13.0878', 'lat', 13.0878, 'decimal', 'sign'],
    ['-8.396', 'lon', -8.396, 'decimal', 'sign'],
    ['−8.396', 'lon', -8.396, 'decimal', 'sign'],
    ['13°05′16″N', 'lat', D(13, 5, 16), 'dms', 'letter'],
    ['13°05\'16"N', 'lat', D(13, 5, 16), 'dms', 'letter'],
    ['13°05’16”N', 'lat', D(13, 5, 16), 'dms', 'letter'],
    ["13°05'16''N", 'lat', D(13, 5, 16), 'dms', 'letter'],
    ['13º 05′ 16″ N', 'lat', D(13, 5, 16), 'dms', 'letter'],
    ['13 5 16 N', 'lat', D(13, 5, 16), 'dms', 'letter'],
    ['13 05 16 n', 'lat', D(13, 5, 16), 'dms', 'letter'],
    ['N 13 05 16', 'lat', D(13, 5, 16), 'dms', 'letter'],
    ['13:05:16 N', 'lat', D(13, 5, 16), 'dms', 'letter'],
    ['13 5 N', 'lat', D(13, 5), 'dms', 'letter'], // plan-redesign §3.10
    ['13°05.27′N', 'lat', D(13, 5.27), 'dms', 'letter'],
    ['80 17 E', 'lon', D(80, 17), 'dms', 'letter'], // plan-redesign §3.10
    ['80°16′42″E', 'lon', D(80, 16, 42), 'dms', 'letter'],
    ['33 52 S', 'lat', -D(33, 52), 'dms', 'letter'],
    ['W 74 0 21', 'lon', -D(74, 0, 21), 'dms', 'letter'],
    ['13.08 north', 'lat', 13.08, 'decimal', 'letter'],
    ['80.27 east', 'lon', 80.27, 'decimal', 'letter'],
    ['8.4 west', 'lon', -8.4, 'decimal', 'letter'],
    ['13.5°', 'lat', 13.5, 'decimal', 'default'],
    ['90', 'lat', 90, 'decimal', 'default'],
    ['-90', 'lat', -90, 'decimal', 'sign'],
    ['180', 'lon', 180, 'decimal', 'default'],
    ['-180', 'lon', -180, 'decimal', 'sign'],
    ['१३.०८', 'lat', 13.08, 'decimal', 'default'],
  ]
  it.each(table)('%s (%s) → %f', (text, axis, degrees, form, signedBy) => {
    const r = okOf(parseAngleText(text, axis), text)
    expect(r.degrees).toBeCloseTo(degrees, 12)
    expect(r.form).toBe(form)
    expect(r.signedBy).toBe(signedBy)
    expect(r.hemisphere).toBe(axis === 'lat' ? (degrees < 0 ? 'S' : 'N') : degrees < 0 ? 'W' : 'E')
  })

  it('never yields minus zero', () => {
    expect(Object.is(okOf(parseAngleText('-0', 'lat'), '-0').degrees, 0)).toBe(true)
    expect(okOf(parseAngleText('0 S', 'lat'), '0 S').hemisphere).toBe('N')
  })

  const errors: [text: string, axis: 'lat' | 'lon', message: string][] = [
    ['13°05′16″E', 'lat', 'E is for longitude: latitude takes N or S.'],
    ['80 N', 'lon', 'N is for latitude: longitude takes E or W.'],
    ['-13 N', 'lat', 'Use either a minus sign or N/S, not both.'],
    ['-80 E', 'lon', 'Use either a minus sign or E/W, not both.'],
    ['N 13 S', 'lat', 'Use one of N or S.'],
    ['E 80 W', 'lon', 'Use one of E or W.'],
    ['91', 'lat', 'Latitude runs from 90° S to 90° N.'],
    ['90 0 1 N', 'lat', 'Latitude runs from 90° S to 90° N.'],
    ['180.5', 'lon', 'Longitude runs from 180° W to 180° E.'],
    ['13 60 N', 'lat', 'Minutes run 0–59.'],
    ['13 5 60 N', 'lat', 'Seconds run 0–59.'],
    ['13.5 30 N', 'lat', 'Only the last number may have decimals.'],
    ['13′', 'lat', 'Write degrees, then minutes, then seconds.'],
    ['13° 5″ 2′', 'lat', 'Write degrees, then minutes, then seconds.'],
    ['13 5 16 2', 'lat', 'Write degrees, then minutes, then seconds.'],
    ['13,0878', 'lat', 'Write decimals with a dot, e.g. 13.0878.'],
    ['13.08, 80.27', 'lat', 'This holds both coordinates: paste it into Place, or enter each one in its own field.'],
    ['abc', 'lat', 'Write degrees like 13.0878 or 13°05′16″.'],
    ['n', 'lat', 'Write degrees like 13.0878 or 13°05′16″.'],
    ['13.0.5', 'lat', 'Write degrees like 13.0878 or 13°05′16″.'],
    ['°', 'lat', 'Write degrees like 13.0878 or 13°05′16″.'],
  ]
  it.each(errors)('%s (%s) → %s', (text, axis, message) => {
    expect(errOf(parseAngleText(text, axis))).toBe(message)
  })

  it('echoes truncated DMS with the hemisphere, and the signed decimal', () => {
    expect(parseAngleText('', 'lat')).toEqual({ kind: 'empty' })
    expect(angleText(D(13, 5, 16), 'lat')).toBe('13°05′16″N')
    expect(angleText(-8.396, 'lon')).toBe('8°23′45″W') // 0.396° = 23′45.6″, truncated
    expect(angleText(0, 'lon')).toBe('0°00′00″E')
    expect(angleText(-32.88946, 'lat')).toBe('32°53′22″S') // Mendoza: 0.88946° = 53′22.056″
    expect(signedDegreesText(D(13, 5, 16))).toBe('+13.08777')
    expect(signedDegreesText(-8.396)).toBe('−8.39600')
  })
})

describe('coordinate pairs (the place field)', () => {
  const D = (d: number, m = 0, s = 0): number => d + m / 60 + s / 3600
  const table: [text: string, lat: number, lon: number, order: 'lat-lon' | 'lon-lat'][] = [
    ['13.0878, 80.2785', 13.0878, 80.2785, 'lat-lon'],
    ['13.0878,80.2785', 13.0878, 80.2785, 'lat-lon'],
    ['-33.8688; 151.2093', -33.8688, 151.2093, 'lat-lon'],
    ['13.0878 80.2785', 13.0878, 80.2785, 'lat-lon'],
    ['13°05′16″N 80°16′42″E', D(13, 5, 16), D(80, 16, 42), 'lat-lon'],
    ['80°16′42″E 13°05′16″N', D(13, 5, 16), D(80, 16, 42), 'lon-lat'],
    ['N 13 5 E 80 17', D(13, 5), D(80, 17), 'lat-lon'],
    ['13 5 N 80 17 E', D(13, 5), D(80, 17), 'lat-lon'],
    ['13.0878 N, 80.2785 E', 13.0878, 80.2785, 'lat-lon'],
    ['80.2785 E, 13.0878 N', 13.0878, 80.2785, 'lon-lat'],
    ['80.2785, 13.0878 N', 13.0878, 80.2785, 'lon-lat'],
    ['13.0878 N, 80.2785', 13.0878, 80.2785, 'lat-lon'],
    ['33.87 south, 151.21 east', -33.87, 151.21, 'lat-lon'],
    ['13° 05′ 16″ 80° 16′ 42″', D(13, 5, 16), D(80, 16, 42), 'lat-lon'],
  ]
  it.each(table)('%s', (text, lat, lon, order) => {
    const r = okOf(parseCoordinatePair(text), text)
    expect(r.lat.degrees).toBeCloseTo(lat, 12)
    expect(r.lon.degrees).toBeCloseTo(lon, 12)
    expect(r.order).toBe(order)
  })

  it('place names are not coordinates', () => {
    for (const t of ['Chennai', 'Sector 17', 'New Delhi', 'Ewa Beach', '', '   ', 'N E']) expect(parseCoordinatePair(t)).toEqual({ kind: 'empty' })
  })

  const errors: [text: string, message: string][] = [
    ['13.0878', 'Paste both coordinates, e.g. 13.0878, 80.2785.'],
    ['13.08 N 80.27', 'Mark both coordinates with N/S and E/W, or neither.'],
    ['13 N, 80 S', 'Both are latitudes (N or S): the longitude needs E or W.'],
    ['13 E, 80 W', 'Both are longitudes (E or W): the latitude needs N or S.'],
    ['13,08, 80,27', 'Separate latitude and longitude with one comma, and write decimals with a dot.'],
    ['13.08, ', 'Separate latitude and longitude with one comma, and write decimals with a dot.'],
    ['13 05 16 80 16 42', 'Separate latitude and longitude with a comma.'],
    ['95, 80', 'Latitude runs from 90° S to 90° N.'],
    ['13, 190', 'Longitude runs from 180° W to 180° E.'],
    ['13 60, 80', 'Latitude: minutes run 0–59.'],
    ['13, 80 5 60', 'Longitude: seconds run 0–59.'],
    ['13 n 5 e 80', 'Paste both coordinates, e.g. 13.0878, 80.2785.'],
    ['13 n e 80 w', 'Paste both coordinates, e.g. 13.0878, 80.2785.'],
    ['13, °', 'Longitude: write degrees like 13.0878 or 13°05′16″.'],
  ]
  it.each(errors)('%s → %s', (text, message) => {
    expect(errOf(parseCoordinatePair(text))).toBe(message)
  })
})

describe('UTC offsets', () => {
  const table: [text: string, minutes: number][] = [
    ['+05:30', 330],
    ['-3:30', -210],
    ['+5', 300],
    ['+05:53:20', 353 + 20 / 60],
    ['+05:21:08.33', 321 + 8.33 / 60],
    ['UTC+5:30', 330],
    ['GMT−4', -240],
    ['utc -03:00', -180],
    ['+0530', 330],
    ['+530', 330],
    ['+5.30', 330],
    ['5:30', 330],
    ['UTC', 0],
    ['gmt', 0],
    ['Z', 0],
    ['+15:00', 900],
    ['+18:00', 1080],
    ['-18:00', -1080],
  ]
  it.each(table)('%s → %f', (text, minutes) => {
    expect(okOf(parseOffsetText(text), text)).toBeCloseTo(minutes, 12)
  })

  it('has no minus zero', () => {
    expect(Object.is(okOf(parseOffsetText('-00:00'), '-00:00'), 0)).toBe(true)
  })

  const errors: [text: string, message: string][] = [
    ['5:3', 'Write minutes with two digits, e.g. +05:30.'],
    ['+5.5', 'Write minutes with two digits, e.g. +05:30.'],
    ['+18:30', 'UTC offsets run from −18:00 to +18:00.'],
    ['+05:60', 'Minutes run 0–59.'],
    ['+05:30:60', 'Seconds run 0–59.'],
    ['IST', 'Write an offset like +05:30 or −04:00.'],
    ['+5:30 IST', 'Write an offset like +05:30 or −04:00.'],
  ]
  it.each(errors)('%s → %s', (text, message) => {
    expect(errOf(parseOffsetText(text))).toBe(message)
  })

  it('formats field text (ASCII sign, seconds only when present)', () => {
    expect(parseOffsetText('')).toEqual({ kind: 'empty' })
    expect(formatOffsetInput(330)).toBe('+05:30')
    expect(formatOffsetInput(-210)).toBe('-03:30')
    expect(formatOffsetInput(353 + 20 / 60)).toBe('+05:53:20')
    expect(formatOffsetInput(0)).toBe('+00:00')
  })
})

describe('elevation, zone, ghaṭī, vighaṭī', () => {
  it('elevation in metres', () => {
    expect(valueOf(parseElevationText('216'))).toBe(216)
    expect(valueOf(parseElevationText('216 m'))).toBe(216)
    expect(valueOf(parseElevationText('6m'))).toBe(6)
    expect(valueOf(parseElevationText('1284.5 metres'))).toBe(1284.5)
    expect(valueOf(parseElevationText('-28'))).toBe(-28)
    expect(Object.is(valueOf(parseElevationText('-0')), 0)).toBe(true)
    expect(parseElevationText('')).toEqual({ kind: 'empty' })
    expect(errOf(parseElevationText('20 ft'))).toBe('Elevation is in metres: 20 ft is 6.0 m.')
    // one height floor, the rise and set searches' own (SCOPE C49): −500 m is taken, −501 m and −1000 m are not
    expect(errOf(parseElevationText('9001'))).toBe('Elevation runs from −500 m to 9000 m.')
    expect(valueOf(parseElevationText('9000'))).toBe(9000)
    expect(valueOf(parseElevationText('-500'))).toBe(-500)
    expect(valueOf(parseElevationText('-430 m'))).toBe(-430)
    expect(errOf(parseElevationText('-500.5'))).toBe('Elevation runs from −500 m to 9000 m.')
    expect(errOf(parseElevationText('-501'))).toBe('Elevation runs from −500 m to 9000 m.')
    expect(errOf(parseElevationText('-1000'))).toBe('Elevation runs from −500 m to 9000 m.')
    expect(errOf(parseElevationText('1,284'))).toBe('Write the elevation in metres, e.g. 216.')
  })

  it('IANA zones', () => {
    for (const z of ['Asia/Kolkata', 'Asia/Calcutta', 'UTC', 'Etc/GMT+5', 'America/Argentina/Mendoza', 'America/Port-au-Prince', 'EST5EDT']) {
      expect(valueOf(parseZoneText(z))).toBe(z)
    }
    expect(valueOf(parseZoneText('  Asia/Kolkata '))).toBe('Asia/Kolkata')
    expect(parseZoneText('')).toEqual({ kind: 'empty' })
    expect(errOf(parseZoneText('+05:30'))).toBe('‘+05:30’ is an offset, not a time zone: choose Fixed offset, or enter a zone such as Asia/Kolkata.')
    expect(errOf(parseZoneText('UTC+5'))).toBe('‘UTC+5’ is an offset, not a time zone: choose Fixed offset, or enter a zone such as Asia/Kolkata.')
    expect(errOf(parseZoneText('GMT −4'))).toBe('‘GMT -4’ is an offset, not a time zone: choose Fixed offset, or enter a zone such as Asia/Kolkata.')
    expect(errOf(parseZoneText('asia/kolkata'))).toBe('Write the zone with its capitals, e.g. Asia/Kolkata.')
    expect(errOf(parseZoneText('Kolkata'))).toBe('Unknown time zone ‘Kolkata’: use a name such as Asia/Kolkata, or pick a place.')
    expect(errOf(parseZoneText('Kolkta'))).toBe('Unknown time zone ‘Kolkta’: use a name such as Asia/Kolkata, or pick a place.')
    expect(valueOf(parseZoneText('EST'))).toBe('EST') // a tzdb name
    expect(valueOf(parseZoneText('PRC'))).toBe('PRC')
  })

  it('refuses the ICU-only ids the runtime would read as one far-away city', () => {
    // ICU accepts these (BST is Asia/Dhaka, AST America/Anchorage, NST Pacific/Auckland); tzdb has none of them.
    for (const id of ['IST', 'BST', 'AST', 'NST', 'ist', 'SystemV/AST4']) {
      expect(errOf(parseZoneText(id))).toBe(`‘${id}’ is an abbreviation, not a time zone: use a name such as Asia/Kolkata, or pick a place.`)
    }
    expect(errOf(parseZoneText('Asia/ Kolkata'))).toBe('Unknown time zone ‘Asia/ Kolkata’: use a name such as Asia/Kolkata, or pick a place.')
  })

  it('ghaṭīs are whole; vighaṭīs are below 60 (astro-core §4.1.1 IK-7)', () => {
    expect(valueOf(parseGhatiText('52'))).toBe(52)
    expect(valueOf(parseGhatiText('0'))).toBe(0)
    expect(valueOf(parseGhatiText('99'))).toBe(99)
    expect(parseGhatiText('')).toEqual({ kind: 'empty' })
    expect(errOf(parseGhatiText('52.5'))).toBe('Ghaṭīs are whole: put the fraction in vighaṭīs.')
    expect(errOf(parseGhatiText('100'))).toBe('A Vedic day has about 60 ghaṭīs.')
    expect(errOf(parseGhatiText('x'))).toBe('Write ghaṭīs as a whole number, e.g. 52.')
    expect(valueOf(parseVighatiText('11.25'))).toBe(11.25)
    expect(valueOf(parseVighatiText('59.99'))).toBe(59.99)
    expect(parseVighatiText(' ')).toEqual({ kind: 'empty' })
    expect(errOf(parseVighatiText('60'))).toBe('60 vighaṭīs make 1 ghaṭī: add it to the ghaṭīs.')
    expect(errOf(parseVighatiText('-1'))).toBe('Write vighaṭīs as a number below 60, e.g. 11.25.')
    expect(valueOf(parseVighatiText('x'))).toBeNull()
  })
})
