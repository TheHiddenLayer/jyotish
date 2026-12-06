import { describe, expect, it } from 'vitest'
import { constants as C, split_deg } from 'sweph'
import {
  durationYmd,
  formatClock,
  formatDecimal6,
  formatDurationYmd,
  formatGhati,
  formatLongitude,
  formatPanchangaTime,
  ghatiPala,
  jdUtToWallParts,
  jdUtToWallPartsFixed,
  norm360,
  splitZodiacal,
  timelineX,
  toNumerals,
} from '@shared/format'

// display §4.5: input, norm360, sign-dms (truncate), sign-dms 2 dec, sign-dm, round-sec-keep-sign
const ROWS: [number, number, string, string, string, string][] = [
  [0.0, 0.0, '00°00′00″ Ar', '00°00′00.00″ Ar', '00°00′ Ar', '00°00′00″ Ar'],
  [29.999999, 29.999999, '29°59′59″ Ar', '29°59′59.99″ Ar', '29°59′ Ar', '29°59′59″ Ar'],
  [29.9999998, 29.9999998, '29°59′59″ Ar', '29°59′59.99″ Ar', '29°59′ Ar', '29°59′59″ Ar'],
  [30.0, 30.0, '00°00′00″ Ta', '00°00′00.00″ Ta', '00°00′ Ta', '00°00′00″ Ta'],
  [359.9999999, 359.9999999, '29°59′59″ Pi', '29°59′59.99″ Pi', '29°59′ Pi', '29°59′59″ Pi'],
  [360.0, 0.0, '00°00′00″ Ar', '00°00′00.00″ Ar', '00°00′ Ar', '00°00′00″ Ar'],
  [-0.5, 359.5, '29°30′00″ Pi', '29°30′00.00″ Pi', '29°30′ Pi', '29°30′00″ Pi'],
  [-360.0, 0.0, '00°00′00″ Ar', '00°00′00.00″ Ar', '00°00′ Ar', '00°00′00″ Ar'],
  [720.25, 0.25, '00°15′00″ Ar', '00°15′00.00″ Ar', '00°15′ Ar', '00°15′00″ Ar'],
  [123.456789, 123.456789, '03°27′24″ Le', '03°27′24.44″ Le', '03°27′ Le', '03°27′24″ Le'],
  [15.0, 15.0, '15°00′00″ Ar', '15°00′00.00″ Ar', '15°00′ Ar', '15°00′00″ Ar'],
  [14.999999999999998, 14.999999999999998, '14°59′59″ Ar', '14°59′59.99″ Ar', '14°59′ Ar', '15°00′00″ Ar'],
  [93.33333333333333, 93.33333333333333, '03°19′59″ Cn', '03°19′59.99″ Cn', '03°19′ Cn', '03°20′00″ Cn'],
  [13.333333333333334, 13.333333333333334, '13°20′00″ Ar', '13°20′00.00″ Ar', '13°20′ Ar', '13°20′00″ Ar'],
  [0.0002777777777777778, 0.0002777777777777778, '00°00′01″ Ar', '00°00′01.00″ Ar', '00°00′ Ar', '00°00′01″ Ar'],
  [0.000277, 0.000277, '00°00′00″ Ar', '00°00′00.99″ Ar', '00°00′ Ar', '00°00′01″ Ar'],
  [266.6666666667, 266.6666666667, '26°40′00″ Sg', '26°40′00.00″ Sg', '26°40′ Sg', '26°40′00″ Sg'],
  [256.515696, 256.515696, '16°30′56″ Sg', '16°30′56.50″ Sg', '16°30′ Sg', '16°30′57″ Sg'],
  [76.338091, 76.338091, '16°20′17″ Ge', '16°20′17.12″ Ge', '16°20′ Ge', '16°20′17″ Ge'],
]

describe('display §4.5 formatting vectors (19 rows)', () => {
  it.each(ROWS)('%s', (lon, n, dms, dms2, dm, round) => {
    expect(norm360(lon)).toBe(n)
    expect(formatLongitude(lon)).toBe(dms)
    expect(formatLongitude(lon, { secondsDecimals: 2 })).toBe(dms2)
    expect(formatLongitude(lon, { style: 'sign-dm' })).toBe(dm)
    expect(formatLongitude(lon, { rounding: 'round-sec-keep-sign' })).toBe(round)
  })
  it('jh style', () => {
    expect(formatLongitude(256.515696, { style: 'jh' })).toBe('16 Sg 30′ 56″')
    expect(formatLongitude(0, { style: 'jh' })).toBe('0 Ar 00′ 00″')
  })
  it('other styles of the §4.4 table (lon = 256.515696)', () => {
    expect(formatLongitude(256.515696, { style: 'sign-deg' })).toBe('16° Sg')
    expect(formatLongitude(256.515696, { style: 'absolute-dms' })).toBe('256°30′56″')
    expect(formatLongitude(256.515696, { style: 'decimal' })).toBe('256.515696')
    expect(formatLongitude(5.5, { style: 'absolute-dms' })).toBe('005°30′00″')
  })
  it('decimal style vectors (guarded truncation)', () => {
    expect(formatDecimal6(256.515696)).toBe('256.515696')
    expect(formatDecimal6(29.999999999999996)).toBe('29.999999')
    expect(formatDecimal6(1.005)).toBe('1.004999')
    expect(formatDecimal6(304.11008)).toBe('304.110080')
    expect(formatDecimal6(0.0)).toBe('0.000000')
  })
  it('Hindi script and Devanagari numerals (U+0966..U+096F)', () => {
    expect(toNumerals('0123456789', 'devanagari')).toBe('०१२३४५६७८९')
    expect(formatLongitude(256.515696, { script: 'hi', numerals: 'devanagari' })).toBe('१६°३०′५६″ ध')
    expect(formatLongitude(256.515696, { ascii: true })).toBe('16°30\'56" Sg')
  })
  it('truncation never shows the next sign (display §4.1 rule 2)', () => {
    for (let k = 1; k <= 12; k++) {
      const x = 30 * k - 1e-9
      const s = formatLongitude(x)
      expect(s.startsWith('29°59′59″')).toBe(true)
    }
  })
})

describe('display §4.6 property test: splitZodiacal == sweph.split_deg', () => {
  // seeded LCG (deterministic)
  let seed = 20261206
  const rnd = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const hi = seed
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return (hi * 4294967296 + seed) / 18446744073709551616
  }
  const values: number[] = []
  for (let i = 0; i < 100000; i++) values.push(rnd() * 360)
  for (const r of ROWS) values.push(r[0])
  for (let k = 0; k <= 12; k++) values.push(k * 30, k * 30 - 1e-7, (k * 40) / 3)

  it('truncate mode: all integer fields equal, |fraction diff| ≤ 1e-9', () => {
    let mismatches = 0
    for (const v of values) {
      const x = norm360(v)
      const mine = splitZodiacal(x, false)
      const se = split_deg(x, C.SE_SPLIT_DEG_ZODIACAL)
      if (
        mine.sign !== se.sign ||
        mine.deg !== se.degree ||
        mine.min !== se.minute ||
        mine.sec !== se.second ||
        !(Math.abs(mine.frac - se.fraction) <= 1e-9)
      ) {
        mismatches++
      }
    }
    expect(mismatches).toBe(0)
  })
  it('round-sec-keep-sign mode: integer fields equal', () => {
    let mismatches = 0
    const flags = C.SE_SPLIT_DEG_ZODIACAL | C.SE_SPLIT_DEG_ROUND_SEC | C.SE_SPLIT_DEG_KEEP_SIGN
    for (const v of values) {
      const x = norm360(v)
      const mine = splitZodiacal(x, true)
      const se = split_deg(x, flags)
      if (mine.sign !== se.sign || mine.deg !== se.degree || mine.min !== se.minute || mine.sec !== se.second) mismatches++
    }
    expect(mismatches).toBe(0)
  })
})

describe('display §9.6 time formatting', () => {
  it('7 time vectors', () => {
    expect(formatClock({ hour: 10, minute: 14, second: 59.7 }, { showSeconds: true })).toBe('10:14:59')
    expect(formatClock({ hour: 10, minute: 14, second: 59.7 })).toBe('10:14')
    const p = { year: 2026, month: 12, day: 8, hour: 4, minute: 12, second: 30 }
    expect(formatPanchangaTime(p, '2026-12-07', 'next-day-date')).toBe('04:12, Dec 08')
    expect(formatPanchangaTime(p, '2026-12-07', 'extended-24h')).toBe('28:12')
    expect(formatClock({ hour: 0, minute: 5, second: 0 }, { clock: '12h' })).toBe('12:05 AM')
    expect(formatClock({ hour: 12, minute: 0, second: 0 }, { clock: '12h' })).toBe('12:00 PM')
    expect(formatClock({ hour: 23, minute: 59, second: 59.999 }, { showSeconds: true })).toBe('23:59:59')
  })
  it('same panchanga day prints the plain clock', () => {
    const p = { year: 2026, month: 12, day: 7, hour: 23, minute: 1, second: 0 }
    expect(formatPanchangaTime(p, '2026-12-07', 'extended-24h')).toBe('23:01')
  })
  it('durations', () => {
    expect(durationYmd(4000.5, 365.25)).toEqual({ years: 10, months: 11, days: 13 })
    expect(formatDurationYmd(4000.5, 365.25)).toBe('10y 11m 13d')
    expect(formatDurationYmd(4000.5, 360)).toBe('11y 1m 10d')
  })
  it('ghati / pala', () => {
    expect(ghatiPala(11400)).toMatchObject({ ghati: 7, pala: 55 })
    expect(formatGhati(11400)).toBe('7 gh 55 pa')
  })
  it('timeline x', () => {
    expect(timelineX(2461000.5, 0, 1000, 2451545.0, 2451545.0 + 43830)).toBeCloseTo(215.731, 3)
  })
  it('JD → wall parts', () => {
    // 2000-01-01 12:00 UT in Asia/Kolkata = 17:30
    expect(jdUtToWallParts(2451545.0, 'Asia/Kolkata')).toMatchObject({ year: 2000, month: 1, day: 1, hour: 17, minute: 30 })
    const f = jdUtToWallPartsFixed(2451545.0, 330)
    expect(f).toMatchObject({ year: 2000, month: 1, day: 1, hour: 17, minute: 30 })
    expect(f.second).toBeCloseTo(0, 3)
  })
})
