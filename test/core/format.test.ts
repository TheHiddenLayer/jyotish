import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { constants as C, split_deg } from 'sweph'
import type { ChartInput, DashaPeriod, DashaTree, DashaYearLength, PlanetId, YoginiName } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { computeDashas, dashaCalendarZone, expandDasha, seDashaEphemeris } from '@engine/dasha'
import { YEAR_LENGTHS } from '@shared/settings/dasha'
import {
  calDiff,
  calendarAge,
  civilDays,
  civilFromDays,
  dayIndex,
  daysInMonth,
  DURATION_EPSILON_DAYS,
  durationYmd,
  elapsedFraction,
  formatClockDuration,
  formatCountdown,
  formatDashaDuration,
  formatDashaPeriodDuration,
  formatDays,
  formatLeft,
  formatPercent,
  formatYmd,
  plusMonths,
  wallDateAt,
  wallPartsAt,
  ymdFromYears,
  formatClock,
  formatDecimal6,
  formatDurationYmd,
  formatGhati,
  formatLongitude,
  formatPanchangaTime,
  formatPeriodDuration,
  ghatiPala,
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
  it('durations: tolerance for JD-difference error (H2, display §9.6)', () => {
    const Y = 365.256363004
    // The engine's 7-year Ketu MD of the Delhi 2000 chart: 6.999999999999624 years.
    expect(formatDurationYmd(6.999999999999624 * Y, Y)).toBe('7y 0m 0d')
    expect(formatDurationYmd(7 * Y - 1e-7, Y)).toBe('7y 0m 0d')
    expect(formatDurationYmd((10 / 12) * Y - 1e-8, Y)).toBe('0y 10m 0d')
    // Genuinely short of the boundary by more than the epsilon: still truncated.
    expect(formatDurationYmd(7 * Y - 1e-3, Y)).toBe('6y 11m 30d')
    expect(formatDurationYmd(7 * Y - 2 * DURATION_EPSILON_DAYS, Y)).toBe('6y 11m 30d')
    // display §9.6.1 (E14): one ε = 1e-6 d replaces H2's two 1e-9 quotient epsilons and clamps. A length short of
    // 20 years by ε + 1.46e-7 d (more than ε) is genuinely shorter and truncates; no unit can go negative.
    const d = (20 - 4e-10) * Y - DURATION_EPSILON_DAYS
    expect(durationYmd(d, Y)).toEqual({ years: 19, months: 11, days: 30 })
    expect(durationYmd(20 * Y - DURATION_EPSILON_DAYS / 2, Y)).toEqual({ years: 20, months: 0, days: 0 })
    for (const yd of [360, 365.25, 365.2425, 365.24219, Y]) {
      for (let k = 0; k < 2000; k++) {
        const r = durationYmd(k * 1.37 + 0.003, yd)
        expect(r.months >= 0 && r.months <= 11 && r.days >= 0 && r.days <= 30 && r.years >= 0, `${k} ${yd}`).toBe(true)
      }
    }
    expect(formatDurationYmd(7 * Y, Y, 'devanagari')).toBe('७y ०m ०d')
  })
  it('period durations under one day use clock units, never "0y 0m 0d" (display §9.6)', () => {
    const Y = 365.256363004
    expect(formatPeriodDuration(6 * (6 / 120) ** 3 * Y, Y)).toBe('6h 34m') // Vimśottarī Su/Su/Su/Su sūkṣma
    expect(formatPeriodDuration(6 * (6 / 120) ** 4 * Y, Y)).toBe('19m 43s') // Su/Su/Su/Su/Su prāṇa
    expect(formatPeriodDuration(59.5 / 86400, Y)).toBe('59s')
    expect(formatPeriodDuration(0, Y)).toBe('0s')
    expect(formatPeriodDuration(3599.5 / 86400, Y)).toBe('59m 59s')
    expect(formatPeriodDuration(3600 / 86400, Y)).toBe('1h 00m') // display §9.6.1: MM zero-padded (E14)
    expect(formatPeriodDuration(1 - 1e-9, Y)).toBe('1d') // compact form (E14, DESIGN §2)
    expect(formatPeriodDuration(4000.5, 365.25)).toBe('10y 11m 13d')
    expect(formatPeriodDuration(6 * (6 / 120) ** 3 * Y, Y, 'devanagari')).toBe('६h ३४m')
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
    expect(wallPartsAt(2451545.0, { kind: 'iana', zone: 'Asia/Kolkata' })).toMatchObject({ year: 2000, month: 1, day: 1, hour: 17, minute: 30 })
    const f = jdUtToWallPartsFixed(2451545.0, 330)
    expect(f).toMatchObject({ year: 2000, month: 1, day: 1, hour: 17, minute: 30 })
    expect(f.second).toBeCloseTo(0, 3)
  })
})

// ---------------------------------------------------------------------------------------------------
// H2: engine-computed daśā periods (JD differences) print as whole years / months (display §9.6 tolerance)
// ---------------------------------------------------------------------------------------------------

initEphemeris(resolve('resources/ephe'))

const DELHI: ChartInput = {
  name: 'Delhi 2000',
  dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

// Mahādaśā years from the classical tables (BPHS 46.12-15, 46.195-199; dashas §2-§4), not from the engine.
const VIM_YEARS: Record<string, number> = { Ke: 7, Ve: 20, Su: 6, Mo: 10, Ma: 7, Ra: 18, Ju: 16, Sa: 19, Me: 17 }
const YOG_YEARS: Record<YoginiName, number> = { Mangala: 1, Pingala: 2, Dhanya: 3, Bhramari: 4, Bhadrika: 5, Ulka: 6, Siddha: 7, Sankata: 8 }
const ASH_YEARS: Partial<Record<PlanetId, number>> = { Su: 6, Mo: 15, Ma: 8, Me: 17, Sa: 10, Ju: 19, Ra: 12, Ve: 21 }

function mdYears(tree: DashaTree, p: DashaPeriod): number {
  switch (tree.system) {
    case 'vimshottari':
      return VIM_YEARS[String(p.key)] ?? Number.NaN
    case 'yogini':
      return YOG_YEARS[p.key as YoginiName]
    case 'ashtottari':
      return ASH_YEARS[p.key as PlanetId] ?? Number.NaN
    case 'chara': {
      const c = tree.chara
      if (!c || typeof p.key !== 'number') return Number.NaN
      return (p.cycle === 2 ? c.years2 : c.years1)[p.key] ?? Number.NaN
    }
  }
}

function child(p: DashaPeriod | undefined, key: string): DashaPeriod {
  const c = p?.children?.find((x) => x.key === key)
  if (!c) throw new Error(`no ${key} under ${String(p?.key)}`)
  return c
}

describe('H2: daśā durations from engine boundaries (display §9.6)', () => {
  const yearLengths: DashaYearLength[] = ['sidereal', 'gregorian', 'tropical', 'julian', 'savana']
  for (const yl of yearLengths) {
    const chart = computeChart(DELHI, mergeCalcSettings({ dasha: { dasha: { yearLength: yl } } }))
    it(`${yl}: every MD of the four systems prints as whole years`, () => {
      let n = 0
      for (const sys of ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const) {
        const tree = chart.dashas[sys]
        for (const p of tree.periods) {
          if (p.zeroLength) continue
          const years = mdYears(tree, p)
          expect(Number.isInteger(years), `${sys} ${String(p.key)}`).toBe(true)
          expect(formatDurationYmd(p.endJdUt - p.startJdUt, tree.yearDays), `${yl} ${sys} ${String(p.key)}`).toBe(`${years}y 0m 0d`)
          expect(formatPeriodDuration(p.endJdUt - p.startJdUt, tree.yearDays)).toBe(`${years}y 0m 0d`)
          n += 1
        }
      }
      expect(n).toBeGreaterThan(60)
    })
    it(`${yl}: Vimśottarī antardaśās of whole months`, () => {
      const tree = chart.dashas.vimshottari
      const md = (k: string): DashaPeriod | undefined => tree.periods.find((p) => p.key === k && p.cycle !== 2)
      const fmt = (p: DashaPeriod): string => formatDurationYmd(p.endJdUt - p.startJdUt, tree.yearDays)
      expect(fmt(child(md('Mo'), 'Mo'))).toBe('0y 10m 0d')
      expect(fmt(child(md('Ra'), 'Ve'))).toBe('3y 0m 0d')
      expect(fmt(child(md('Ra'), 'Mo'))).toBe('1y 6m 0d')
      expect(fmt(child(md('Mo'), 'Ra'))).toBe('1y 6m 0d')
      expect(fmt(child(md('Su'), 'Mo'))).toBe('0y 6m 0d')
    })
  }

  it('sub-day levels: the Su/Su/Su/Su sūkṣma and Su prāṇa print in clock units', () => {
    const settings = mergeCalcSettings({})
    const chart = computeChart(DELHI, settings)
    const tree = chart.dashas.vimshottari
    const su = tree.periods.find((p) => p.key === 'Su')
    if (!su) throw new Error('no Su MD')
    const [lat, lon, elevation] = [DELHI.place.lat, DELHI.place.lon, DELHI.place.elevation ?? 0]
    const kids = expandDasha({ parent: su, depth: 4, jdBirthUt: chart.time.jdUt, settings, geo: { lat, lon, elevation } })
    const pd = child({ ...su, children: kids }, 'Su')
    const sk = child(child(pd, 'Su'), 'Su')
    const pr = child(sk, 'Su')
    expect(sk.level).toBe(4)
    expect(pr.level).toBe(5)
    expect(formatPeriodDuration(sk.endJdUt - sk.startJdUt, tree.yearDays)).toBe('6h 34m')
    expect(formatPeriodDuration(pr.endJdUt - pr.startJdUt, tree.yearDays)).toBe('19m 43s')
    expect(formatDurationYmd(pr.endJdUt - pr.startJdUt, tree.yearDays)).toBe('0y 0m 0d') // why the period formatter exists
  })
})

// ---------------------------------------------------------------------------------------------------
// E14: display §9.6.0 – §9.6.4 (the external vectors are in test/dasha/e14-external.test.ts)
// ---------------------------------------------------------------------------------------------------

describe('display §9.6.1 durations from the nominal length in years (E14)', () => {
  it('compact and full forms; clock units under one day', () => {
    const v = (years: number, months: number, days: number) => ({ years, months, days })
    expect([v(20, 0, 0), v(3, 0, 4), v(0, 10, 0), v(0, 4, 16), v(0, 0, 27)].map((x) => formatYmd(x))).toEqual([
      '20y 0m 0d', '3y 0m 4d', '10m 0d', '4m 16d', '27d',
    ])
    expect(formatYmd(v(0, 10, 0), { form: 'full' })).toBe('0y 10m 0d')
    expect(formatYmd(v(0, 0, 27), { numerals: 'devanagari' })).toBe('२७d')
    expect(formatClockDuration(65 / 86400)).toBe('1m 05s')
    expect(formatClockDuration(3600 / 86400)).toBe('1h 00m')
    expect(formatClockDuration((24 * 3600 + 14 * 60) / 86400)).toBe('24h 14m')
    expect(formatClockDuration(0)).toBe('0s')
    // a nominally sub-day period that lasts slightly more than a day under a non-linear year model (display §9.6.1)
    expect(formatDashaDuration(0.5 / 365.2425, 365.2425, { elapsedDays: 1 + 14 / 1440 })).toBe('24h 14m')
    expect(formatDashaDuration(0.5 / 365.2425, 365.2425)).toBe('12h 00m') // E defaults to L × Y
  })

  it('ymdFromYears: 0 ≤ m ≤ 11, 0 ≤ d < Y/12, 0 ≤ dayFraction < 1 without clamps; invalid input is a RangeError', () => {
    let seed = 99
    const rnd = (): number => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296
    for (const Y of [360, 365.25, 365.2425, 365.24219, 365.256363004, 1577917828 / 4320000]) {
      for (let k = 0; k < 4000; k++) {
        const L = k < 2000 ? rnd() * 150 : Math.floor(rnd() * 1800) / 12 - rnd() * 1e-9 // near whole months too
        const r = ymdFromYears(Math.max(0, L), Y)
        expect(r.months >= 0 && r.months <= 11 && r.days >= 0 && r.days < Y / 12 && r.dayFraction >= 0 && r.dayFraction < 1).toBe(true)
      }
    }
    for (const [L, Y] of [[-1e-12, 360], [Number.NaN, 360], [Number.POSITIVE_INFINITY, 360], [1, 0], [1, Number.NaN]]) {
      expect(() => ymdFromYears(L as number, Y as number)).toThrow(RangeError)
    }
  })

  it('every MD prints Ny 0m 0d and the AD cases whole months under all nine year lengths (nominal L)', () => {
    const settings0 = mergeCalcSettings({})
    const chart = computeChart(DELHI, settings0)
    const geo = { lat: DELHI.place.lat, lon: DELHI.place.lon, elevation: DELHI.place.elevation ?? 0 }
    const lons = Object.fromEntries(PLANET_IDS.map((p) => [p, chart.bodies[p].lon])) as Record<PlanetId, number>
    const zone = dashaCalendarZone(DELHI, chart.time)
    expect(YEAR_LENGTHS.length).toBe(9)
    for (const yl of YEAR_LENGTHS) {
      const s = mergeCalcSettings({ dasha: { dasha: { yearLength: yl, customYearDays: 351.5 } } })
      const d = computeDashas(
        { jdBirthUt: chart.time.jdUt, lagnaLon: chart.lagna.lon, lons, calendarZone: zone },
        s,
        seDashaEphemeris(s, geo),
      )
      let n = 0
      for (const sys of ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const) {
        const tree = d[sys]
        for (const p of tree.periods) {
          if (p.zeroLength) continue
          const years = mdYears(tree, p)
          const L = p.endYearsFromBirth - p.startYearsFromBirth
          expect(formatDashaDuration(L, tree.yearDays), `${yl} ${sys} ${String(p.key)}`).toBe(`${years}y 0m 0d`)
          expect(formatDashaDuration(L, tree.yearDays, { form: 'full' })).toBe(`${years}y 0m 0d`)
          n++
        }
      }
      expect(n).toBeGreaterThan(60)
      const tree = d.vimshottari
      const md = (k: string): DashaPeriod | undefined => tree.periods.find((p) => p.key === k && p.cycle !== 2)
      const fmt = (p: DashaPeriod): string => formatDashaDuration(p.endYearsFromBirth - p.startYearsFromBirth, tree.yearDays)
      expect([child(md('Mo'), 'Mo'), child(md('Ra'), 'Ve'), child(md('Ra'), 'Mo'), child(md('Mo'), 'Ra'), child(md('Su'), 'Mo')].map(fmt), yl).toEqual([
        '10m 0d', '3y 0m 0d', '1y 6m 0d', '1y 6m 0d', '6m 0d',
      ])
      // balance at birth from balanceYears (dashas §1.7)
      expect(formatDashaDuration(tree.balanceYears, tree.yearDays)).toBe(formatYmd(ymdFromYears(tree.balanceYears, tree.yearDays)))
    }
  })
})

describe('formatDashaPeriodDuration: the one call views make for a period (display §9.6.1; fix round 1)', () => {
  // The days-based helper the views used before (formatPeriodDuration(end − start, yearDays)) prints a 20-year MD of
  // 7304 civil days as 19y 11m 30d under calendarYear; the period helper reads the nominal years from the period.
  const NY: ChartInput = {
    name: 'New York',
    dateTime: { year: 1990, month: 7, day: 4, hour: 15, minute: 0, second: 0 },
    place: { name: 'New York', lat: 40.71, lon: -74.01, elevation: 10, tz: 'America/New_York' },
    timeMode: 'zone',
  }
  for (const yl of ['calendarYear', 'trueSolarSidereal'] as const) {
    it(`${yl}: every MD of the four systems (both charts) and every AD of one MD print the nominal length`, () => {
      let whole = 0
      let daysBased = 0
      for (const input of [DELHI, NY]) {
        const s = mergeCalcSettings({ dasha: { dasha: { yearLength: yl } } })
        const chart = computeChart(input, s)
        for (const sys of ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const) {
          const tree = chart.dashas[sys]
          expect(tree.yearLength).toBe(yl)
          for (const p of tree.periods) {
            if (p.zeroLength) continue
            const years = mdYears(tree, p)
            expect(formatDashaPeriodDuration(p, tree.yearDays), `${input.name} ${sys} ${String(p.key)}`).toBe(`${years}y 0m 0d`)
            expect(formatDashaPeriodDuration(p, tree.yearDays, { form: 'full', numerals: 'devanagari' })).toBe(toNumerals(`${years}y 0m 0d`, 'devanagari'))
            whole++
            if (formatPeriodDuration(p.endJdUt - p.startJdUt, tree.yearDays) !== `${years}y 0m 0d`) daysBased++
          }
        }
        // Vimśottarī ADs of the Ra MD: Ra/Ve 3y 0m 0d, Ra/Mo 1y 6m 0d (nominal L × years / 120)
        const ra = chart.dashas.vimshottari.periods.find((p) => p.key === 'Ra' && p.cycle !== 2)
        expect(formatDashaPeriodDuration(child(ra, 'Ve'), chart.dashas.vimshottari.yearDays)).toBe('3y 0m 0d')
        expect(formatDashaPeriodDuration(child(ra, 'Mo'), chart.dashas.vimshottari.yearDays)).toBe('1y 6m 0d')
      }
      expect(whole).toBeGreaterThan(120)
      // Premise of the deprecation: the JD-difference form misprints MDs under this year length.
      expect(daysBased).toBeGreaterThan(10)
    })
  }
  it('sub-day periods use the actual elapsed time in clock units', () => {
    const p = { startJdUt: 2451545, endJdUt: 2451545 + (6 * 3600 + 34 * 60 + 5) / 86400, startYearsFromBirth: 3, endYearsFromBirth: 3 + 7.5e-4 }
    expect(formatDashaPeriodDuration(p, 365.256363004)).toBe('6h 34m')
  })
})

describe('display §9.6.0 wall time and §9.6.2 calendar differences (E14)', () => {
  it('wallPartsAt rounds to the nearest ms, on a fixed offset and on an IANA zone (the floor rule showed 10:30:46)', () => {
    const jd = 2461381.9380439813 // 2026-12-07 10:30:47 UTC
    expect(wallPartsAt(jd, { kind: 'fixed', offsetMinutes: 0 })).toEqual({ year: 2026, month: 12, day: 7, hour: 10, minute: 30, second: 47 })
    // Until 2026-12-09 this line pinned the floor-rule reader jdUtToWallParts at 46 s; display §9.6.0 removed it.
    expect(wallPartsAt(jd, { kind: 'iana', zone: 'UTC' })).toEqual({ year: 2026, month: 12, day: 7, hour: 10, minute: 30, second: 47 })
    // E14 fix round 3: the fixed-offset reader is wallPartsAt (vector E14-WALL-01: the entered time), not the floor rule.
    expect(jdUtToWallPartsFixed(jd, 0)).toEqual({ year: 2026, month: 12, day: 7, hour: 10, minute: 30, second: 47 })
    expect(jdUtToWallPartsFixed(2447892.2604166665, 345)).toEqual({ year: 1990, month: 1, day: 1, hour: 0, minute: 0, second: 0 })
    expect(wallPartsAt(2447892.2604166665, { kind: 'iana', zone: 'Asia/Kathmandu' })).toMatchObject({ year: 1990, month: 1, day: 1, hour: 0, minute: 0 })
    expect(wallDateAt(2447892.2604166665, { kind: 'iana', zone: 'Asia/Kathmandu' })).toEqual({ year: 1990, month: 1, day: 1 })
    expect(civilDays(2447892.2604166665, 2447892.2604166665 - 1e-6, { kind: 'iana', zone: 'Asia/Kathmandu' })).toBe(-1)
    expect(() => wallPartsAt(Number.NaN, { kind: 'fixed', offsetMinutes: 0 })).toThrow(RangeError)
  })

  it('dayIndex / civilFromDays round-trip over ±1000 years; plusMonths clamps to the month length', () => {
    for (let z = dayIndex(1000, 1, 1); z <= dayIndex(3000, 12, 31); z += 97) {
      const c = civilFromDays(z)
      expect(dayIndex(c.year, c.month, c.day)).toBe(z)
      expect(c.day >= 1 && c.day <= daysInMonth(c.year, c.month)).toBe(true)
    }
    expect(dayIndex(1970, 1, 1)).toBe(0)
    expect(dayIndex(2000, 3, 1)).toBe(11017)
    expect(plusMonths({ year: 2024, month: 1, day: 31 }, 1)).toEqual({ year: 2024, month: 2, day: 29 })
    expect(plusMonths({ year: 2024, month: 3, day: 31 }, -13)).toEqual({ year: 2023, month: 2, day: 28 })
  })

  it('calDiff is java.time LocalDate.until: a + (y, m) months then + d days = b, d below the month length', () => {
    let seed = 5
    const rnd = (n: number): number => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) % n
    for (let k = 0; k < 5000; k++) {
      const z1 = dayIndex(1900, 1, 1) + rnd(80000)
      const z2 = z1 + rnd(20000)
      const a = civilFromDays(z1)
      const b = civilFromDays(z2)
      const d = calDiff(a, b)
      const m = plusMonths(a, d.years * 12 + d.months)
      expect(dayIndex(m.year, m.month, m.day) + d.days).toBe(z2)
      expect(d.months >= 0 && d.months <= 11 && d.days >= 0 && d.days <= 30).toBe(true)
      // one more month would pass b (or reach it only through the month-end clamp: 31 Jan → 28 Feb is 28d, P28D)
      const m1 = plusMonths(a, d.years * 12 + d.months + 1)
      const z1m = dayIndex(m1.year, m1.month, m1.day)
      expect(z1m > z2 || (z1m === z2 && m1.day < a.day)).toBe(true)
      if (!(a.month === 2 && a.day === 29)) expect(calendarAge(a, b)).toEqual(d)
    }
    expect(() => calDiff({ year: 2020, month: 1, day: 2 }, { year: 2020, month: 1, day: 1 })).toThrow(RangeError)
  })
})

describe('display §9.6.3 countdowns and §9.6.4 decimals (E14)', () => {
  const IST = { kind: 'iana', zone: 'Asia/Kolkata' } as const
  const jd = (iso: string): number => Date.parse(iso) / 86400000 + 2440587.5
  it('past and present instants; exact form over several days; numerals', () => {
    const now = jd('2026-12-07T05:18:00Z') // 10:48 IST
    expect(formatCountdown(now, now, IST)).toEqual({ text: '<1m ago', exact: '0d 0h 00m 00s ago' })
    expect(formatCountdown(now, jd('2026-12-10T08:00:05Z'), IST).exact).toBe('3d 2h 42m 05s from now')
    expect(formatCountdown(now, jd('2025-10-01T05:18:00Z'), IST, { yearsMonths: true }).text).toBe('1y 2m ago')
    expect(formatCountdown(now, jd('2026-12-07T05:20:00Z'), IST, { numerals: 'devanagari' }).text).toBe('in २m')
    expect(formatLeft(now, now, IST)).toBeNull()
    // A clock set back across midnight (tzdb America/Sitka, 1867-10-19 15:30 LMT +14:58:47 became 1867-10-18 15:30
    // LMT −9:01:13): 2 h later reads an earlier date (c = −1), so the clock form is used (display §9.6.3).
    const sitka = { kind: 'iana', zone: 'America/Sitka' } as const
    const t0 = jd('1867-10-18T23:31:13Z')
    expect(civilDays(t0, t0 + 2 / 24, sitka)).toBe(-1)
    expect(formatCountdown(t0, t0 + 2 / 24, sitka).text).toBe('in 2h 00m')
    expect(formatCountdown(t0 + 2 / 24, t0, sitka).text).toBe('2h 00m ago')
    expect(formatLeft(now, jd('2028-10-26T05:18:00Z'), IST)).toBe('1y 10m 19d')
    // A setback of a whole day: 25 h later is still the same date (c = 0, S ≥ 1 day), so the clock form stays.
    expect(civilDays(t0, t0 + 25 / 24, sitka)).toBe(0)
    expect(formatCountdown(t0, t0 + 25 / 24, sitka).text).toBe('in 25h 00m')
    expect(formatLeft(t0, t0 + 25 / 24, sitka)).toBe('25h 00m')
  })
  it('SCOPE ruling 12 (2026-12-08): under 24 h of elapsed time the clock form, from 24 h the civil days, across midnight too', () => {
    const now = jd('2026-12-07T18:00:00Z') // 23:30 IST
    expect(formatCountdown(now, jd('2026-12-07T18:12:00Z'), IST).text).toBe('in 12m') // 23:42, same date
    expect(formatLeft(now, jd('2026-12-07T18:12:00Z'), IST)).toBe('12m')
    expect(formatCountdown(now, jd('2026-12-07T18:42:00Z'), IST)).toEqual({ text: 'in 42m', exact: '0d 0h 42m 00s from now' }) // 00:12 the next date
    expect(formatLeft(now, jd('2026-12-07T18:42:00Z'), IST)).toBe('42m')
    expect(formatCountdown(now, jd('2026-12-08T17:59:59Z'), IST).text).toBe('in 23h 59m') // the next date, 1 s short of a day
    expect(formatLeft(now, jd('2026-12-08T17:59:59Z'), IST)).toBe('23h 59m')
    expect(formatCountdown(now, jd('2026-12-08T18:00:00Z'), IST).text).toBe('in 1 d') // exactly 24 h: one civil day
    expect(formatLeft(now, jd('2026-12-08T18:00:00Z'), IST)).toBe('1d')
    expect(formatCountdown(now, jd('2026-12-09T17:00:00Z'), IST).text).toBe('in 2 d') // 47 h: two civil days
    expect(formatCountdown(now, jd('2026-12-07T17:00:00Z'), IST).text).toBe('1h 00m ago')
    expect(formatCountdown(now, jd('2026-12-06T18:30:00Z'), IST).text).toBe('23h 30m ago') // 00:00 the same date
    expect(formatCountdown(now, jd('2026-12-06T18:29:00Z'), IST)).toEqual({ text: '23h 31m ago', exact: '0d 23h 31m 00s ago' }) // 23:59 the date before
    expect(formatCountdown(now, jd('2026-12-06T18:00:00Z'), IST).text).toBe('1 d ago') // exactly 24 h back
  })
  it('elapsed share and decimal days; out-of-domain input is a RangeError', () => {
    expect(elapsedFraction(5, 0, 10)).toBe(0.5)
    expect(elapsedFraction(-5, 0, 10)).toBe(0)
    expect(elapsedFraction(50, 0, 10)).toBe(1)
    expect(elapsedFraction(5, 3, 3)).toBeNull()
    expect([formatPercent(0), formatPercent(1), formatPercent(1, 2), formatPercent(0.29, 1)]).toEqual(['0%', '100%', '100.00%', '29.0%'])
    expect([formatDays(0), formatDays(0.004999), formatDays(12, 0), formatDays(7.5, 1)]).toEqual(['0.00 d', '0.00 d', '12 d', '7.5 d'])
    for (const f of [() => formatPercent(-0.1), () => formatPercent(1.5), () => formatPercent(Number.NaN), () => formatPercent(0.5, 1.5)]) {
      expect(f).toThrow(RangeError)
    }
    for (const f of [() => formatDays(-1), () => formatDays(Number.POSITIVE_INFINITY), () => formatDays(1, -1)]) expect(f).toThrow(RangeError)
  })
})
