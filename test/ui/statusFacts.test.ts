/**
 * What the status bar states away from a chart (shell/statusFacts.ts). QA cohesion: on Home and Settings the bar read
 * `Ayanāṃśa Lahiri` with no value and dropped the daśā year; the reference Home states both. The ayanāṃśa comes from
 * the engine (an e2e check reads it on Home); here, the request's instant and the daśā year lookups.
 */
import { describe, expect, it } from 'vitest'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { CalcSettings } from '@shared/types'
import { dashaYearFact, profileDashaYear, todayAyanamsaRequest, todayAyanamsaTitle } from '../../src/renderer/src/shell/statusFacts'
import { msToJd } from '../../src/renderer/src/model/time'

const withYear = (yearLength: CalcSettings['dasha']['dasha']['yearLength'], customYearDays = 365.256363004): CalcSettings => ({
  ...DEFAULT_CALC_SETTINGS,
  dasha: { ...DEFAULT_CALC_SETTINGS.dasha, dasha: { ...DEFAULT_CALC_SETTINGS.dasha.dasha, yearLength, customYearDays } },
})

const UJJAIN = { name: 'Ujjain', tz: 'Asia/Kolkata' }
const FMT = { ...DEFAULT_DISPLAY_SETTINGS.format, date: 'iso', clock: '24h', numerals: 'latin' } as const
const utcJd = (...a: [number, number, number, number, number]): number => msToJd(Date.UTC(a[0], a[1] - 1, a[2], a[3], a[4]))
const systemDate = (jd: number): string => {
  const d = new Date((jd - 2440587.5) * 86_400_000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

describe('today’s ayanāṃśa request (statusFacts.ts)', () => {
  // INT-R q1: Home's Today panel read Wednesday 9 December 2026 at Ujjain (07:23 IST) while the bar's tooltip, on this
  // computer's clock (PST, 17:53 on the 8th), said `Ayanāṃśa today, 2026-12-08 at noon`: two todays, and no clock named.
  it('asks for noon of today’s civil date at the Today panel’s place, on its clock, as a UTC instant on a fixed offset of 0', () => {
    const now = utcJd(2026, 12, 9, 1, 53) // 07:23 IST on the 9th; 17:53 PST on the 8th
    const req = todayAyanamsaRequest(now, UJJAIN)
    expect(req.date).toBe('2026-12-09')
    expect(req.tz).toBe('Asia/Kolkata')
    expect(req.place).toBe('Ujjain')
    expect(req.offsetMinutes).toBe(330)
    expect(req.noonJd).toBeCloseTo(utcJd(2026, 12, 9, 6, 30), 9) // 12:00 IST
    expect(req.input.timeMode).toBe('fixedOffset')
    expect(req.input.fixedOffsetMinutes).toBe(0)
    expect(req.input.dateTime).toEqual({ year: 2026, month: 12, day: 9, hour: 6, minute: 30, second: 0 })
    expect(req.input.place.tz).toBe('UTC')
    expect(todayAyanamsaTitle(req, 'true', FMT)).toBe('Ayanāṃśa today, 2026-12-09 12:00 IST (UTC+05:30) at Ujjain, true (with nutation)')
  })

  it('reads the place’s date whatever this computer’s zone: the day before at Los Angeles, the day after at Kiritimati', () => {
    const now = utcJd(2026, 12, 9, 1, 53)
    expect(todayAyanamsaRequest(now, { name: 'Los Angeles', tz: 'America/Los_Angeles' }).date).toBe('2026-12-08')
    const kiri = todayAyanamsaRequest(utcJd(2026, 12, 8, 11, 0), { name: 'Kiritimati', tz: 'Pacific/Kiritimati' })
    expect(kiri.date).toBe('2026-12-09') // 01:00 on the 9th at UTC+14
    expect(kiri.input.dateTime).toEqual({ year: 2026, month: 12, day: 8, hour: 22, minute: 0, second: 0 })
    // a zone in summer time: noon on its clock then
    const london = todayAyanamsaRequest(utcJd(2026, 7, 1, 9, 0), { name: 'London', tz: 'Europe/London' })
    expect(london.offsetMinutes).toBe(60)
    expect(london.input.dateTime).toEqual({ year: 2026, month: 7, day: 1, hour: 11, minute: 0, second: 0 })
  })

  it('one request per civil date at the place: any time of its day gives the same request', () => {
    const a = todayAyanamsaRequest(utcJd(2026, 12, 8, 18, 31), UJJAIN) // 00:01 IST on the 9th
    const b = todayAyanamsaRequest(utcJd(2026, 12, 9, 18, 29), UJJAIN) // 23:59 IST on the 9th
    expect(a).toEqual(b)
    expect(todayAyanamsaRequest(utcJd(2026, 12, 9, 18, 31), UJJAIN).date).toBe('2026-12-10')
  })

  it('without a place (no home place, no chart shown yet) reads this computer’s zone, and the tooltip says so', () => {
    const now = utcJd(2026, 12, 9, 1, 53)
    const req = todayAyanamsaRequest(now, null)
    expect(req.place).toBeNull()
    expect(req.tz).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
    expect(req.date).toBe(systemDate(now))
    expect(todayAyanamsaTitle(req, 'mean', FMT)).toMatch(new RegExp(`^Ayanāṃśa today, ${req.date} 12:00 (\\S+ \\()?UTC[+−]\\d{2}:\\d{2}\\)? in this computer’s time zone, mean$`))
    // a place whose zone the runtime does not know is read the same way, never as UTC
    expect(todayAyanamsaRequest(now, { name: 'Nowhere', tz: 'Not/AZone' })).toEqual(req)
  })

  it('the tooltip follows the display’s date and clock formats and numerals; a zone with no short name gives its offset alone', () => {
    const req = todayAyanamsaRequest(utcJd(2026, 12, 9, 1, 53), UJJAIN)
    expect(todayAyanamsaTitle(req, 'true', { ...FMT, date: 'dmy', clock: '12h' })).toBe('Ayanāṃśa today, 09-12-2026 12:00 PM IST (UTC+05:30) at Ujjain, true (with nutation)')
    expect(todayAyanamsaTitle(req, 'true', { ...FMT, numerals: 'devanagari' })).toBe('Ayanāṃśa today, २०२६-१२-०९ १२:०० IST (UTC+०५:३०) at Ujjain, true (with nutation)')
    const ktm = todayAyanamsaRequest(utcJd(2026, 12, 9, 1, 53), { name: 'Kathmandu', tz: 'Asia/Kathmandu' })
    expect(todayAyanamsaTitle(ktm, 'mean', FMT)).toMatch(/^Ayanāṃśa today, 2026-12-09 12:00 ([A-Z]{2,5} \()?UTC\+05:45\)? at Kathmandu, mean$/)
  })

  // The first build passed the app's clock (a JD, `useNow`) where Unix ms were read: the tooltip said 1969-12-31 and the
  // value was the ayanāṃśa of that day (23°26′, not 2026's 24°14′).
  it('reads the app’s clock, a Julian Day: JD 2461383.0 is 2026-12-08 at noon UT', () => {
    const { date, input } = todayAyanamsaRequest(2461383, UJJAIN)
    expect(date).toBe('2026-12-08') // 17:30 IST
    expect(input.dateTime).toEqual({ year: 2026, month: 12, day: 8, hour: 6, minute: 30, second: 0 })
    expect(todayAyanamsaRequest(2461383, null).date).toBe(systemDate(2461383))
  })
})

describe('the daśā year the bar states (statusFacts.ts)', () => {
  it('the profile’s year away from a chart: 365.256363 d sidereal by default', () => {
    expect(profileDashaYear(DEFAULT_CALC_SETTINGS)).toEqual({ days: 365.256363004, name: 'sidereal' })
    expect(profileDashaYear(withYear('savana'))).toEqual({ days: 360, name: 'savana' })
    expect(profileDashaYear(withYear('custom', 364))).toEqual({ days: 364, name: 'custom' })
  })

  it('a year that is no fixed count of days names its model alone (never 365.2425 d as the civil-calendar year)', () => {
    expect(profileDashaYear(withYear('calendarYear'))).toEqual({ days: null, name: 'calendarYear' })
    expect(profileDashaYear(withYear('trueSolarSidereal'))).toEqual({ days: null, name: 'trueSolarSidereal' })
    expect(dashaYearFact('calendarYear', 365.2425)).toEqual({ days: null, name: 'calendarYear' })
    expect(dashaYearFact('julian', 365.25)).toEqual({ days: 365.25, name: 'julian' })
  })
})
