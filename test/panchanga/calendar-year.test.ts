/**
 * PA3: the calendar year (docs/spec/redesign/IR-PA3.md §4, §5, §7).
 *
 * - V1 (§4.2): 2026 at New Delhi under Lahiri, the T1-01 acceptance (Adhika Jyeṣṭha, the new moon 4.48 h before the
 *   Mithuna saṃkrānti, 10.7′), with PAC-PH's printed new moons (X3); the same year under RAMAN, YUKTESHWAR and
 *   TRUE_PUSHYA (Adhika Āṣāḍha, derived only: no almanac on these ayanāṃśas was found) and KRISHNAMURTI.
 * - V2, V3 (§4.3, §4.4, §5.1): the kṣaya years 1963–64 and 1982–83 against the transcription of NAOJ-R, the Indian
 *   Astronomical Ephemeris's tables (test/fixtures/calendar-year/naoj-iae.json): instants within 0.5 min, the adhika and
 *   kṣaya flags, the dropped names and the naming conventions on which the two differ; and the derived values to 1 s.
 * - V4–V6 (§4.5–§4.7): `startsAtAdhikaChaitra`, a saṃkrānti 30.45 s after a new moon, and USER calendar ayanāṃśas
 *   (§13.1's anchor repeating a run, Caitra dropped (a kṣaya Phālguna) at −30°, −57.5° and −90° (§3), the four
 *   refusals, and a saṃkrānti within 10 ms of a new moon with §2.4's float guard).
 * - The identities I1–I9 (§2.7) for every year 1990–2035 and the ten kṣaya years of §4.8 under LAHIRI and RAMAN; SSŚ's
 *   kṣaya pattern on Lahiri's five kṣaya years, with their kept and dropped names and the record that holds each
 *   adhika month under both `startsAtAdhikaChaitra`; Adhika Kārtika only in 1963 within 1901–2150 (X9), and in 2321
 *   and 2340 (§4.8); cancellation; the answer over IPC, the refusals included.
 * - The cross-check section "calendar-year-ext" (§6): registered, present in every case's dump with its keys in order,
 *   the year of the case's civil date, and the engine's record field for field under the case's settings and ΔT.
 *
 * Where the expected values come from:
 * - The vectors' values are the spec's: published, or derived with the oracle's helpers and pyswisseph's built-in ΔT,
 *   which differs from the app's by up to 0.33 s (hence 1 s for instants and 1 s of solar motion for the Sun's
 *   samples). These check the engine against values computed outside this repository's TypeScript.
 * - The identities I1–I9, the kṣaya-year records under both `af`, R8's holding year and the "calendar-year-ext"
 *   section compare the record with the engine's own functions (`amantaMonth`, `nextSankranti`, `yearStart`,
 *   `transitSeries`, `elementStart`, `elementEnd`, `calendarYear` under other settings, the dump runner). They check
 *   that the record agrees with the rest of the engine, not that the engine is accurate.
 * - The 10 ms vectors of §4.7 are placed on the engine's own new moon (provenance "derived (engine)", IR-PA3 §0): the
 *   construction is in the test, and the expected values are properties, not copied numbers.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { IPC } from '@shared/api'
import { JD_UT_MIN } from '@shared/constants'
import type { CalcSettings, CalendarMonth, CalendarYear, ChartInput, Place } from '@shared/types'
import { CALENDAR_YEAR_SOURCE, calendarYear } from '@engine/calendarYear'
import { DUMP_EXT } from '@engine/dumpExt'
import { calendarYearExtDump, type DumpCalendarYearExt } from '@engine/dumpExt/calendarYear'
import { initEphemeris, siderealLongitude, withEphemerisMemo, withUserDeltaT } from '@engine/ephemeris'
import { computeChartForInstant, sweDeltaTSeconds } from '@engine/index'
import { gregorianToJd, wrap180 } from '@engine/math'
import {
  amantaMonth,
  calendarSettings,
  elementEnd,
  elementIndexFromAngle,
  elementStart,
  newMoonAtOrBefore,
  nextSankranti,
  sankrantiWithin60s,
  yearStart,
} from '@engine/panchanga'
import { transitSeries } from '@engine/series'
import { mergeCalcSettings } from '@engine/settings'
import { TimeError } from '@engine/time'
import { TransitError } from '@engine/transits'
import { invokeHandler } from '../../src/main/handlers'
import { engineHandlers } from '../../src/main/handlers/engine'
import { angleSeries, lonSamples, type Series } from '../../src/renderer/src/instruments/kit/series'
import { caseCalcSettings, dumpCases, type DumpCase } from '../integration/dump-runner'
import { DELHI, dsec, EPHE, H, IST, jdAt, localDate, TROMSO } from './helpers'

beforeAll(() => initEphemeris(EPHE))

// ---------------------------------------------------------------------------------------------------
// Settings, tolerances, helpers
// ---------------------------------------------------------------------------------------------------

type CalA = CalcSettings['panchanga']['calendarAyanamsa']
const calendar = (calendarAyanamsa: CalA): CalcSettings => mergeCalcSettings({ panchanga: { calendarAyanamsa } })
const LAHIRI = H
const RAMAN = calendar('RAMAN')
/** `panchanga.year.startsAtAdhikaChaitra` false (§4.5). */
const NIJA_FIRST = mergeCalcSettings({ panchanga: { year: { startsAtAdhikaChaitra: false } } })
/** §4.7: USER with T0 = J2000 (TT), a mean ayanāṃśa of `deg` there, as the calendar ayanāṃśa. */
const user = (deg: number): CalcSettings =>
  mergeCalcSettings({ core: { ayanamsa: { userT0JdTt: 2451545.0, userAyanT0Deg: deg, userAyanT0Kind: 'mean' } }, panchanga: { calendarAyanamsa: 'USER' } })

/** §1 (a), after request R2: yearStart's refusal, which the entry passes on. */
const noStart = (year: number): string =>
  `no amānta month of ${year} is named Caitra under the calendar ayanāṃśa USER (Caitra is the dropped name of a kṣaya month)`
/** §1 (b) for USER −57.5°, year 2010 (§4.7). */
const NO_END_2010 =
  'request.year: the year after 2010 has no Caitra under the calendar ayanāṃśa USER (Caitra is the dropped name of a kṣaya month), so the calendar year 2010 has no end'

/** §4: a derived instant 1 s; `hours` 1 s (2.8e-4 h); `arcmin` 1e-3′. */
const INSTANT_S = 1
const HOURS_TOL = 1 / 3600
const ARCMIN_TOL = 1e-3
/** §2.1, I2, I3, I6, I7: the same crossing reached from two brackets, each within 10 ms after it. */
const SAME_ROOT_S = 0.01
/**
 * §4.2: the Sun's samples are values at fixed UT instants, so the ΔT difference between pyswisseph and the app (up to
 * 0.33 s) moves them by that much solar motion: 1 s of it at 1.02 °/d is 1.2e-5°. The Sun's acceleration is under
 * 6.6e-4 °/d² (at most 6.56e-4 in 2000–2029; the orbit's eccentricity alone gives 2e·n² ≈ 5.7e-4, and the Moon's pull
 * on the Earth adds about 8e-5), so 1 s of it is under 7.7e-9 °/d: hence 1e-8 °/d.
 */
const SAMPLE_LON_TOL = 1.2e-5
const SAMPLE_SPEED_TOL = 1e-8
/** The bound on the Sun's acceleration that SAMPLE_SPEED_TOL rests on, °/d² (asserted on V1's series). */
const SUN_ACCEL_MAX = 6.6e-4

const ist = (s: string): number => jdAt(s, IST)
const ut = (s: string): number => jdAt(s, 0)

/** |actual − expected| within `tolS` seconds, with the instants named. */
function near(actual: number | undefined, expected: number, what: string, tolS = INSTANT_S): void {
  expect(actual, `${what}: missing`).toBeTypeOf('number')
  const d = dsec(actual ?? NaN, expected)
  expect(Math.abs(d), `${what}: engine − expected = ${d.toFixed(3)} s`).toBeLessThanOrEqual(tolS)
}

const memo = new Map<string, CalendarYear>()
/** The record of `year` at New Delhi (the place is not read, §1), memoised per settings object. */
function cy(year: number, settings: CalcSettings = LAHIRI): CalendarYear {
  const key = `${year}|${JSON.stringify(settings)}`
  let r = memo.get(key)
  if (r === undefined) {
    r = calendarYear({ place: DELHI, settings, year })
    memo.set(key, r)
  }
  return r
}

/** The month's label as the spec's tables write it: names, `Adhika `, ` (kshayaFollows)`. */
const MONTHS = ['Caitra', 'Vaiśākha', 'Jyeṣṭha', 'Āṣāḍha', 'Śrāvaṇa', 'Bhādrapada', 'Āśvina', 'Kārtika', 'Mārgaśīrṣa', 'Pauṣa', 'Māgha', 'Phālguna']
const label = (m: CalendarMonth): string => `${m.adhika ? 'Adhika ' : ''}${MONTHS[m.name]}${m.kshayaFollows ? ' (kshayaFollows)' : ''}`

/** −1, 0 or +1. */
const sign = (x: number): number => (x > 0 ? 1 : x < 0 ? -1 : 0)

/** The error a call throws (fails the test when it returns). */
function thrown(f: () => unknown): Error & { code?: string } {
  try {
    f()
  } catch (e) {
    if (e instanceof Error) return e
    throw new Error(`threw a non-Error: ${String(e)}`, { cause: e })
  }
  throw new Error('expected a throw')
}

/** The kit's interpolant of the record's Sun series (IR-SKY §2.4, the one T1-01 draws with). */
function sunInterpolant(r: CalendarYear): Series {
  const s = angleSeries(r.sun.patches.map(lonSamples), r.sun.maxErrorDeg)
  if (!s.ok) throw new Error(`the kit refuses the Sun series: ${JSON.stringify(s.refusal)}`)
  return s.series
}

interface MarginVector {
  newMoon: number
  sankranti: string // IST
  sign: number
  hours: number
  arcmin: number
}

function expectMargins(r: CalendarYear, expected: readonly MarginVector[], what: string): void {
  expect(r.margins.map((m) => m.sign), `${what} margin signs`).toEqual(expected.map((m) => m.sign))
  expected.forEach((e, i) => {
    const m = r.margins[i]!
    near(m.newMoonJdUt, e.newMoon, `${what} margin ${i} new moon`)
    near(m.sankrantiJdUt, ist(e.sankranti), `${what} margin ${i} saṃkrānti`)
    expect(Math.abs(m.hours - e.hours), `${what} margin ${i} hours ${m.hours}`).toBeLessThanOrEqual(HOURS_TOL)
    expect(Math.abs(m.arcmin - e.arcmin), `${what} margin ${i} arcmin ${m.arcmin}`).toBeLessThanOrEqual(ARCMIN_TOL)
  })
}

// ---------------------------------------------------------------------------------------------------
// §4.2 V1: 2026, the T1-01 acceptance
// ---------------------------------------------------------------------------------------------------

/** §4.2: the 14 new moons of V1 (IST), months[i].start for i = 0 … 12 and the year's end. */
const V1_NEW_MOONS = [
  '2026-03-19 06:53:29.04', '2026-04-17 17:21:48.56', '2026-05-17 01:31:03.13', '2026-06-15 08:24:10.45', '2026-07-14 15:13:37.27',
  '2026-08-12 23:06:45.34', '2026-09-11 08:57:00.28', '2026-10-10 21:20:05.44', '2026-11-09 12:32:07.29', '2026-12-09 06:21:51.49',
  '2027-01-08 01:54:23.61', '2027-02-06 21:26:07.64', '2027-03-08 14:59:29.37', '2027-04-07 05:21:10.12',
]

/** §4.2: the twelve saṃkrāntis of 2026 (IST), Meṣa … Mīna. */
const V1_SANKRANTIS = [
  '2026-04-14 09:32:39.08', '2026-05-15 06:22:02.28', '2026-06-15 12:53:00.65', '2026-07-16 23:39:22.86', '2026-08-17 07:58:45.86',
  '2026-09-17 07:52:57.82', '2026-10-17 19:51:42.10', '2026-11-16 19:43:12.89', '2026-12-16 10:25:02.64', '2027-01-14 21:10:25.64',
  '2027-02-13 10:09:05.04', '2027-03-15 07:00:05.95',
]

/** §4.1 X3: PAC-PH's new moons of V1, IST to the minute (panchanga §17.3), ±1 min. */
const PAC_NEW_MOONS = [
  '2026-03-19 06:53', '2026-04-17 17:22', '2026-05-17 01:31', '2026-06-15 08:24', '2026-07-14 15:14', '2026-08-12 23:07',
  '2026-09-11 08:57', '2026-10-10 21:20', '2026-11-09 12:32', '2026-12-09 06:22', '2027-01-08 01:54',
]

describe('V1: 2026 at New Delhi, Lahiri (IR-PA3 §4.2, §5.2; the T1-01 acceptance)', () => {
  it('start, end and the thirteen months, with Adhika Jyeṣṭha', () => {
    const r = cy(2026)
    near(r.start, 2461118.557974994, 'start')
    near(r.end, 2461502.493867159, 'end')
    expect(r.months.map(label)).toEqual([
      'Caitra', 'Vaiśākha', 'Adhika Jyeṣṭha', 'Jyeṣṭha', 'Āṣāḍha', 'Śrāvaṇa', 'Bhādrapada', 'Āśvina', 'Kārtika', 'Mārgaśīrṣa', 'Pauṣa',
      'Māgha', 'Phālguna',
    ])
    V1_NEW_MOONS.forEach((s, i) => near(i < 13 ? r.months[i]!.start : r.end, ist(s), `new moon ${i}`))
    expect(r.calendarAyanamsa).toBe('LAHIRI')
  })

  it('X1–X3: the published statuses and PAC-PH’s new moons within ±1 min', () => {
    const r = cy(2026)
    // X1, X2: DRIK-DP 2026-06-05 and 06-15 print "Jyeshtha (Adhik)"; HP-GA: Adhik Jyeshta 17 May to 15 June
    const adhika = r.months.filter((m) => m.adhika)
    expect(adhika.map(label)).toEqual(['Adhika Jyeṣṭha'])
    expect([localDate(adhika[0]!.start, IST), localDate(adhika[0]!.end, IST)]).toEqual(['2026-05-17', '2026-06-15'])
    for (const d of ['2026-06-05 12:00', '2026-06-15 06:00']) expect(r.months.find((m) => m.start <= ist(d) && ist(d) < m.end), d).toBe(adhika[0])
    PAC_NEW_MOONS.forEach((s, i) => near(r.months[i]!.start, ist(s), `PAC-PH new moon ${s}`, 60))
  })

  it('the twelve saṃkrāntis, Meṣa to Mīna', () => {
    const r = cy(2026)
    expect(r.sankrantis.map((s) => s.sign)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    V1_SANKRANTIS.forEach((s, k) => near(r.sankrantis[k]!.jdUt, ist(s), `saṃkrānti ${k}`))
  })

  it('the margins: Vṛṣabha before Adhika Jyeṣṭha, and the new moon 4.48 h before the Mithuna saṃkrānti (10.7′)', () => {
    const r = cy(2026)
    expectMargins(r, [
      { newMoon: 2461177.334063947, sankranti: '2026-05-15 06:22:02.28', sign: 1, hours: -43.150236, arcmin: -104.063661 },
      { newMoon: 2461206.620954275, sankranti: '2026-06-15 12:53:00.65', sign: 2, hours: 4.480612, arcmin: 10.704843 },
    ], 'V1')
    near(r.margins[0]!.sankrantiJdUt, 2461175.536137462, 'Vṛṣabha margin saṃkrānti (JD)')
    near(r.margins[1]!.sankrantiJdUt, 2461206.807646453, 'Mithuna margin saṃkrānti (JD)')
    // T1-01's words, angles and hours truncated: "new moon 4.48 h before Mithuna saṃkrānti (10.7′)"
    const m = r.margins[1]!
    expect([Math.trunc(m.hours * 100) / 100, Math.trunc(m.arcmin * 10) / 10]).toEqual([4.48, 10.7])
  })

  it('the Sun series: one daily patch over [floor(start), ceil(end)], its samples and its interpolant at the saṃkrāntis', () => {
    const r = cy(2026)
    expect(r.sun.body).toBe('Su')
    expect(r.sun.maxErrorDeg).toBe(1e-6)
    expect(r.sun.patches.map((p) => [p.t0, p.stepDays, p.n])).toEqual([[2461118.0, 1, 386]])
    const p = r.sun.patches[0]!
    for (const [j, lon, speed] of [
      [0, 333.671141041, 0.995184057],
      [192, 159.190114064, 0.979943692],
      [385, 353.209093366, 0.98407659],
    ] as const) {
      expect(Math.abs(p.lon[j]! - lon), `lon[${j}] ${p.lon[j]}`).toBeLessThanOrEqual(SAMPLE_LON_TOL)
      expect(Math.abs(p.speed[j]! - speed), `speed[${j}] ${p.speed[j]}`).toBeLessThanOrEqual(SAMPLE_SPEED_TOL)
    }
    const sun = sunInterpolant(r)
    expect(Math.abs(wrap180((sun.at(r.sankrantis[2]!.jdUt) ?? NaN) - 60))).toBeLessThanOrEqual(1e-6)
    expect(Math.abs(wrap180((sun.at(r.sankrantis[1]!.jdUt) ?? NaN) - 30))).toBeLessThanOrEqual(1e-6)
    // SAMPLE_SPEED_TOL's premise: the daily change of the speed stays under SUN_ACCEL_MAX, and 1 s of that is < 1e-8 °/d
    const accel = Math.max(...p.speed.slice(1).map((v, j) => Math.abs(v - p.speed[j]!) / p.stepDays))
    expect(accel, `the Sun's largest acceleration in 2026, ${accel} °/d²`).toBeLessThan(SUN_ACCEL_MAX)
    expect(SUN_ACCEL_MAX / 86400).toBeLessThan(SAMPLE_SPEED_TOL)
  })

  it('the source: the fixed string, with exactly the four non-ASCII characters of §2.6', () => {
    const r = cy(2026)
    expect(r.source).toBe('Siddhānta Śiromaṇi, Gaṇitādhyāya, Madhyamādhikāra, Adhikamāsādinirṇaya 6; panchanga §12.2, §13.1')
    expect(r.source).toBe(CALENDAR_YEAR_SOURCE)
    const nonAscii = new Set([...r.source].filter((c) => c.codePointAt(0)! > 0x7f).map((c) => c.codePointAt(0)!.toString(16)))
    expect([...nonAscii].sort()).toEqual(['101', '15a', '1e47', 'a7'])
  })

  /** §4.2: the same year under the other calendar ayanāṃśas: the chain is V1's, only names and margins change. */
  const OTHERS: readonly { mode: CalA; adhika: string; adhikaIndex: number; margins: MarginVector[] }[] = [
    {
      mode: 'RAMAN',
      adhika: 'Adhika Āṣāḍha',
      adhikaIndex: 3,
      margins: [
        { newMoon: ist(V1_NEW_MOONS[3]!), sankranti: '2026-06-14 00:33:57.89', sign: 2, hours: -31.836821, arcmin: -76.073234 },
        { newMoon: ist(V1_NEW_MOONS[4]!), sankranti: '2026-07-15 11:17:02.90', sign: 3, hours: 20.057118, arcmin: 47.849032 },
      ],
    },
    {
      mode: 'YUKTESHWAR',
      adhika: 'Adhika Āṣāḍha',
      adhikaIndex: 3,
      margins: [
        { newMoon: ist(V1_NEW_MOONS[3]!), sankranti: '2026-06-14 02:16:25.27', sign: 2, hours: -30.129217, arcmin: -71.992514 },
        { newMoon: ist(V1_NEW_MOONS[4]!), sankranti: '2026-07-15 12:59:40.61', sign: 3, hours: 21.767594, arcmin: 51.929752 },
      ],
    },
    {
      mode: 'TRUE_PUSHYA',
      adhika: 'Adhika Āṣāḍha',
      adhikaIndex: 3,
      margins: [
        { newMoon: ist(V1_NEW_MOONS[3]!), sankranti: '2026-06-14 08:17:25.46', sign: 2, hours: -24.112497, arcmin: -57.618657 },
        { newMoon: ist(V1_NEW_MOONS[4]!), sankranti: '2026-07-15 18:58:59.74', sign: 3, hours: 27.75624, arcmin: 66.218987 },
      ],
    },
    {
      mode: 'KRISHNAMURTI',
      adhika: 'Adhika Jyeṣṭha',
      adhikaIndex: 2,
      margins: [
        { newMoon: ist(V1_NEW_MOONS[2]!), sankranti: '2026-05-15 03:57:30.97', sign: 1, hours: -45.558932, arcmin: -109.874798 },
        { newMoon: ist(V1_NEW_MOONS[3]!), sankranti: '2026-06-15 10:27:04.29', sign: 2, hours: 2.048288, arcmin: 4.893706 },
      ],
    },
  ]

  it.each(OTHERS)('$mode: $adhika on V1’s chain (derived; I7)', ({ mode, adhika, adhikaIndex, margins }) => {
    const r = cy(2026, calendar(mode))
    const l = cy(2026)
    expect(r.calendarAyanamsa).toBe(mode)
    expect(r.months.length).toBe(l.months.length)
    r.months.forEach((m, i) => {
      near(m.start, l.months[i]!.start, `${mode} month ${i} start`, SAME_ROOT_S)
      near(m.end, l.months[i]!.end, `${mode} month ${i} end`, SAME_ROOT_S)
    })
    expect(r.months.filter((m) => m.adhika).map(label)).toEqual([adhika])
    expect(r.months.findIndex((m) => m.adhika)).toBe(adhikaIndex)
    expect(r.months.some((m) => m.kshayaFollows)).toBe(false)
    expectMargins(r, margins, mode)
  })
})

// ---------------------------------------------------------------------------------------------------
// §4.3, §4.4, §5.1 V2, V3: the kṣaya years against the Indian Astronomical Ephemeris (NAOJ-R)
// ---------------------------------------------------------------------------------------------------

interface NaojRow {
  date: string
  time: string
  kind: 'newMoon' | 'sankranti'
  sign?: number
  label?: string
  labelName?: number
  status?: 'samsarpa' | 'amhaspati' | 'mala' | 'shuddha' | null
  convention?: string
  notCompared?: string
}
const NAOJ = JSON.parse(readFileSync(resolve('test/fixtures/calendar-year/naoj-iae.json'), 'utf8')) as {
  source: { key: string; url: string; read: string; zone: string }
  tables: { years: string; rows: NaojRow[] }[]
}

/** A printed "Hh MM.Mm" on `date`, read as IST (§5.1 "The zone"). */
function printedJd(row: NaojRow): number {
  const m = /^(\d{1,2})h(\d{2}\.\d)m$/.exec(row.time)
  if (m === null) throw new Error(`unreadable printed time ${row.time}`)
  const [y, mo, d] = row.date.split('-').map(Number) as [number, number, number]
  return gregorianToJd(y, mo, d, Number(m[1]) + Number(m[2]) / 60) - IST / 24
}

/** The months of consecutive records, in order (each record's months tile its year, §2.2). */
const monthsOf = (years: readonly number[], s: CalcSettings = LAHIRI): CalendarMonth[] => years.flatMap((y) => cy(y, s).months)
const sankrantisOf = (years: readonly number[], s: CalcSettings = LAHIRI): CalendarYear['sankrantis'] => years.flatMap((y) => cy(y, s).sankrantis)

describe('V2, V3: 1963–64 and 1982–83 against the Indian Astronomical Ephemeris (IR-PA3 §4.3, §4.4, §5.1)', () => {
  const TABLES = { '1963-64': [1963, 1964], '1982-83': [1982, 1983] } as const

  it('the transcription: 30 printed rows, one not compared, the source as read', () => {
    expect(NAOJ.source.key).toBe('NAOJ-R')
    expect(NAOJ.source.url).toBe('https://eco.mtk.nao.ac.jp/koyomi/wiki/A5A4A5F3A5C9CEF12FRasi.html')
    expect(NAOJ.tables.map((t) => [t.years, t.rows.length])).toEqual([['1963-64', 15], ['1982-83', 15]])
    expect(NAOJ.tables.flatMap((t) => t.rows).filter((r) => r.notCompared !== undefined).map((r) => [r.date, r.time])).toEqual([['1982-09-17', '1h25.8m']])
  })

  it.each(NAOJ.tables)('$years: every printed instant within 0.5 min of the engine’s, read as IST', ({ years, rows }) => {
    const span = TABLES[years as keyof typeof TABLES]
    const months = monthsOf(span)
    const sankrantis = sankrantisOf(span)
    for (const row of rows) {
      const printed = printedJd(row)
      const what = `${row.date} ${row.time} ${row.kind}`
      if (row.kind === 'newMoon') {
        const m = months.find((x) => Math.abs(dsec(x.start, printed)) < 3600)
        near(m?.start, printed, what, 30)
      } else {
        const s = sankrantis.find((x) => x.sign === row.sign && Math.abs(dsec(x.jdUt, printed)) < 86400)
        if (row.notCompared !== undefined) {
          // §5.1 "The exception": asserted to differ, so that a correction of the transcription is seen
          expect(s, what).toBeDefined()
          expect(Math.abs(dsec(s!.jdUt, printed)), `${what} (not compared)`).toBeGreaterThan(120)
        } else {
          near(s?.jdUt, printed, what, 30)
        }
      }
    }
  })

  it.each(NAOJ.tables)('$years: the adhika and kṣaya lunations, the dropped names, and the naming conventions on which the two differ', ({ years, rows }) => {
    const months = monthsOf(TABLES[years as keyof typeof TABLES])
    for (const row of rows.filter((r) => r.kind === 'newMoon')) {
      const printed = printedJd(row)
      const what = `${row.date} ${row.label}`
      const m = months.find((x) => Math.abs(dsec(x.start, printed)) < 3600)
      expect(m, what).toBeDefined()
      const status = row.status ?? null
      expect(m!.adhika, `${what}: adhika`).toBe(status === 'samsarpa' || status === 'mala')
      expect(m!.kshayaFollows, `${what}: kshayaFollows`).toBe(status === 'amhaspati')
      if (row.convention === undefined) {
        expect(m!.name, `${what}: name`).toBe(row.labelName)
      } else {
        // the page's name is one month ahead of panchanga §12.2's; for the kṣaya lunation that is the dropped name
        expect(row.labelName, `${what}: convention`).toBe((m!.name + 1) % 12)
      }
    }
  })

  it.each(NAOJ.tables)('$years: each margin printed (saṃkrānti − new moon, derived from published) within 1 min of the engine’s', ({ years, rows }) => {
    const span = TABLES[years as keyof typeof TABLES]
    const margins = span.flatMap((y) => cy(y).margins)
    let compared = 0
    for (const m of margins) {
      const nmRow = rows.find((x) => x.kind === 'newMoon' && Math.abs(dsec(printedJd(x), m.newMoonJdUt)) < 3600)
      const skRow = rows.find((x) => x.kind === 'sankranti' && x.sign === m.sign && Math.abs(dsec(printedJd(x), m.sankrantiJdUt)) < 86400)
      if (nmRow === undefined || skRow === undefined || skRow.notCompared !== undefined) continue
      compared += 1
      // two printed instants, each compared within 0.5 min
      const printedHours = (printedJd(skRow) - printedJd(nmRow)) * 24
      expect(Math.abs(m.hours - printedHours), `${years} margin at ${nmRow.date} ${nmRow.time}: ${m.hours} h, printed ${printedHours} h`).toBeLessThanOrEqual(1 / 60)
      expect(sign(printedHours), `${years} margin at ${nmRow.date}: the printed order`).toBe(sign(m.hours))
    }
    // 1963–64: Tulā, Vṛścika, Dhanu, Mīna, Meṣa; 1982–83: Tulā, Makara, Kumbha, Mīna (Kanyā is not compared)
    expect(compared).toBe(years === '1963-64' ? 5 : 4)
  })

  it('V2 (derived): 1963, twelve months, Adhika Kārtika then the kṣaya lunation; 1964 opens with Adhika Caitra', () => {
    const r = cy(1963)
    near(r.start, 2438114.006691754, '1963 start')
    near(r.end, 2438468.592897475, '1963 end')
    expect(r.months.length).toBe(12)
    expect(r.months.slice(6).map((m) => [localDate(m.start, IST), label(m)])).toEqual([
      ['1963-09-18', 'Āśvina'],
      ['1963-10-17', 'Adhika Kārtika'],
      ['1963-11-16', 'Kārtika (kshayaFollows)'],
      ['1963-12-16', 'Pauṣa'],
      ['1964-01-15', 'Māgha'],
      ['1964-02-13', 'Phālguna'],
    ])
    ;['1963-09-18 02:20:42.59', '1963-10-17 18:12:39.56', '1963-11-16 12:20:16.50', '1963-12-16 07:36:15.04', '1964-01-15 02:13:28.49', '1964-02-13 18:31:08.99'].forEach(
      (s, i) => near(r.months[6 + i]!.start, ist(s), `1963 month ${6 + i}`),
    )
    ;[
      '1963-04-14 05:39:31.81', '1963-05-15 02:33:32.39', '1963-06-15 09:13:03.70', '1963-07-16 20:08:54.62', '1963-08-17 04:34:44.59',
      '1963-09-17 04:29:55.57', '1963-10-17 16:24:28.58', '1963-11-16 16:09:36.80', '1963-12-16 06:46:24.84', '1964-01-14 17:29:39.95',
      '1964-02-13 06:28:52.12', '1964-03-14 03:21:48.68',
    ].forEach((s, k) => near(r.sankrantis[k]!.jdUt, ist(s), `1963 saṃkrānti ${k}`))
    // three margins; the Vṛścika one is shared by the adhika month's end and the kṣaya month's start
    expectMargins(r, [
      { newMoon: 2438320.029624581, sankranti: '1963-10-17 16:24:28.58', sign: 6, hours: -1.803052, arcmin: -4.47473 },
      { newMoon: 2438349.784913182, sankranti: '1963-11-16 16:09:36.80', sign: 7, hours: 3.822305, arcmin: 9.633048 },
      { newMoon: 2438379.587674081, sankranti: '1963-12-16 06:46:24.84', sign: 8, hours: -0.830611, arcmin: -2.113483 },
    ], '1963')
    const y = cy(1964)
    expect(y.months.slice(0, 3).map(label)).toEqual(['Adhika Caitra', 'Caitra', 'Vaiśākha'])
    near(y.months[1]!.start, ist('1964-04-12 18:07:23.52'), '1964 nija Caitra')
    near(y.months[2]!.start, ist('1964-05-12 02:31:36.79'), '1964 Vaiśākha')
    near(y.sankrantis[0]!.jdUt, ist('1964-04-13 11:52:06.36'), '1964 Meṣa')
    // its Mīna margin precedes `start` (§2.4)
    expectMargins(y, [
      { newMoon: ist('1964-03-14 07:43:46.34'), sankranti: '1964-03-14 03:21:48.68', sign: 11, hours: -4.366018, arcmin: -10.884096 },
      { newMoon: ist('1964-04-12 18:07:23.52'), sankranti: '1964-04-13 11:52:06.36', sign: 0, hours: 17.745234, arcmin: 43.492713 },
    ], '1964')
    expect(y.margins[0]!.sankrantiJdUt).toBeLessThan(y.start)
  })

  it('V3 (derived): 1982, thirteen months = 12 + 2 adhika − 1 kṣaya, with five margins', () => {
    const r = cy(1982)
    near(r.start, 2445053.928801358, '1982 start')
    near(r.end, 2445437.832162738, '1982 end')
    expect(r.months.length).toBe(13)
    expect(r.months.slice(6).map((m) => [localDate(m.start, IST), label(m)])).toEqual([
      ['1982-09-17', 'Adhika Āśvina'],
      ['1982-10-17', 'Āśvina'],
      ['1982-11-15', 'Kārtika'],
      ['1982-12-15', 'Mārgaśīrṣa'],
      ['1983-01-14', 'Pauṣa (kshayaFollows)'],
      ['1983-02-13', 'Adhika Phālguna'],
      ['1983-03-14', 'Phālguna'],
    ])
    ;['1982-09-17 17:39:05.39', '1982-10-17 05:34:06.67', '1982-11-15 20:39:54.17', '1982-12-15 14:48:03.55', '1983-01-14 10:37:46.70', '1983-02-13 06:01:49.33', '1983-03-14 23:13:25.67'].forEach(
      (s, i) => near(r.months[6 + i]!.start, ist(s), `1982 month ${6 + i}`),
    )
    near(r.end, ist('1983-04-13 13:28:18.86'), '1982 end (IST)')
    ;['1982-09-17 01:22:57.66', '1982-10-17 13:16:57.32', '1982-11-16 13:01:35.08', '1982-12-16 03:37:43.08', '1983-01-14 14:20:41.75', '1983-02-13 03:20:33.88', '1983-03-15 00:14:56.30'].forEach(
      (s, i) => near(r.sankrantis[5 + i]!.jdUt, ist(s), `1982 saṃkrānti ${5 + i}`),
    )
    expectMargins(r, [
      { newMoon: ist('1982-09-17 17:39:05.39'), sankranti: '1982-09-17 01:22:57.66', sign: 5, hours: -16.268814, arcmin: -39.690992 },
      { newMoon: ist('1982-10-17 05:34:06.67'), sankranti: '1982-10-17 13:16:57.32', sign: 6, hours: 7.71407, arcmin: 19.142769 },
      { newMoon: ist('1983-01-14 10:37:46.70'), sankranti: '1983-01-14 14:20:41.75', sign: 9, hours: 3.715293, arcmin: 9.464834 },
      { newMoon: ist('1983-02-13 06:01:49.33'), sankranti: '1983-02-13 03:20:33.88', sign: 10, hours: -2.687625, arcmin: -6.795618 },
      { newMoon: ist('1983-03-14 23:13:25.67'), sankranti: '1983-03-15 00:14:56.30', sign: 11, hours: 1.025175, arcmin: 2.555675 },
    ], '1982')
  })
})

// ---------------------------------------------------------------------------------------------------
// §4.5 V4: 2029 and startsAtAdhikaChaitra; §4.6 V5: a saṃkrānti 30.45 s after a new moon
// ---------------------------------------------------------------------------------------------------

describe('V4: 2029 and `startsAtAdhikaChaitra` (IR-PA3 §4.5)', () => {
  it('2029, Lahiri: the year opens with Adhika Caitra (X4: DRIK-DP 2029-03-20 "Chaitra (Adhik)", 2029-04-20 "Chaitra")', () => {
    const r = cy(2029)
    near(r.start, 2462210.680044949, '2029 start')
    near(r.start, ist('2029-03-15 09:49:15.88'), '2029 start (IST)')
    near(r.end, 2462594.418440104, '2029 end')
    expect(r.months.length).toBe(13)
    expect(r.months.slice(0, 2).map(label)).toEqual(['Adhika Caitra', 'Caitra'])
    near(r.months[0]!.end, ist('2029-04-14 03:10:11.27'), 'Adhika Caitra end')
    for (const [d, l] of [['2029-03-20 12:00', 'Adhika Caitra'], ['2029-04-20 12:00', 'Caitra']] as const) {
      expect(label(r.months.find((m) => m.start <= ist(d) && ist(d) < m.end)!), d).toBe(l)
    }
    // the Mīna saṃkrānti precedes `start`; the Meṣa one follows the nija Caitra's new moon by 44 min
    expectMargins(r, [
      { newMoon: ist('2029-03-15 09:49:15.88'), sankranti: '2029-03-14 19:23:30.98', sign: 11, hours: -14.429139, arcmin: -35.964311 },
      { newMoon: ist('2029-04-14 03:10:11.27'), sankranti: '2029-04-14 03:54:10.68', sign: 0, hours: 0.733167, arcmin: 1.796543 },
    ], '2029')
    expect(r.margins[0]!.sankrantiJdUt).toBeLessThan(r.start)
  })

  it('2029, KRISHNAMURTI: the same bounds, Caitra then Adhika Vaiśākha (E6A-X CAL-07’s contrast)', () => {
    const r = cy(2029, calendar('KRISHNAMURTI'))
    const l = cy(2029)
    near(r.start, l.start, 'KP start', SAME_ROOT_S)
    near(r.end, l.end, 'KP end', SAME_ROOT_S)
    expect(r.months.slice(0, 3).map(label)).toEqual(['Caitra', 'Adhika Vaiśākha', 'Vaiśākha'])
    near(r.months[1]!.end, ist('2029-05-13 19:12:09.55'), 'Adhika Vaiśākha end')
    expectMargins(r, [
      { newMoon: ist('2029-04-14 03:10:11.27'), sankranti: '2029-04-14 01:31:53.38', sign: 0, hours: -1.638303, arcmin: -4.014593 },
      { newMoon: ist('2029-05-13 19:12:09.55'), sankranti: '2029-05-14 22:21:25.74', sign: 1, hours: 27.154495, arcmin: 65.523863 },
    ], '2029 KP')
  })

  it('2028 and 2029 with the nija Caitra first: the Adhika Caitra closes 2028, and end(2028) = start(2029)', () => {
    const a = cy(2028, NIJA_FIRST)
    near(a.start, 2461856.688425243, '2028 start')
    near(a.start, ist('2028-03-26 10:01:19.94'), '2028 start (IST)')
    near(a.end, 2462240.402908266, '2028 end')
    expect(a.months.length).toBe(13)
    expect(label(a.months[12]!)).toBe('Adhika Caitra')
    near(a.months[12]!.start, ist('2029-03-15 09:49:15.88'), '2028 last month start')
    // its Meṣa margin's saṃkrānti lies after `end` (§2.4)
    const last = a.margins.at(-1)!
    expect(last.sign).toBe(0)
    near(last.sankrantiJdUt, ist('2029-04-14 03:54:10.68'), '2028 Meṣa margin')
    expect(last.sankrantiJdUt).toBeGreaterThan(a.end)
    const b = cy(2029, NIJA_FIRST)
    near(b.start, ist('2029-04-14 03:10:11.27'), '2029 start, nija first')
    near(b.end, ist('2030-04-03 03:32:33.22'), '2029 end, nija first')
    near(a.end, b.start, 'end(2028) = start(2029)', SAME_ROOT_S)
  })
})

describe('V5: SS_CITRA 2020, a saṃkrānti 30.45 s after a new moon (IR-PA3 §4.6)', () => {
  it('Adhika Kārtika, its Vṛścika margin of 30.45 s, and panchanga §12.2’s near-boundary flags', () => {
    const s = calendar('SS_CITRA')
    const r = cy(2020, s)
    near(r.start, 2458932.894590497, 'start')
    near(r.end, 2459316.604753196, 'end')
    expect(r.months.length).toBe(13)
    expect(r.months.filter((m) => m.adhika).map(label)).toEqual(['Adhika Kārtika'])
    const adhika = r.months.find((m) => m.adhika)!
    near(adhika.start, ist('2020-10-17 01:01:02.79'), 'Adhika Kārtika start')
    near(adhika.end, ist('2020-11-15 10:37:11.09'), 'Adhika Kārtika end')
    expectMargins(r, [
      { newMoon: 2459139.3132267, sankranti: '2020-10-16 10:30:14.78', sign: 6, hours: -14.513336, arcmin: -36.005008 },
      { newMoon: 2459168.713322759, sankranti: '2020-11-15 10:37:41.54', sign: 7, hours: 0.008459, arcmin: 0.021308 },
    ], 'SS_CITRA 2020')
    expect(r.margins[1]!.hours * 3600).toBeGreaterThan(0)
    expect(r.margins[1]!.hours * 3600).toBeLessThan(60)
    expect(sankrantiWithin60s(r.margins[1]!.newMoonJdUt, s)).toBe(true)
    expect(amantaMonth((adhika.start + adhika.end) / 2, s).nearBoundary).toBe(true)
    // Lahiri gives Adhika Āśvina in 2020 instead (panchanga §17.6)
    const l = cy(2020)
    expect(l.months.filter((m) => m.adhika).map(label)).toEqual(['Adhika Āśvina'])
    const la = l.months.find((m) => m.adhika)!
    near(la.start, ist('2020-09-17 16:30:12.46'), 'Lahiri Adhika Āśvina start')
    near(la.end, ist('2020-10-17 01:01:02.79'), 'Lahiri Adhika Āśvina end')
  })
})

// ---------------------------------------------------------------------------------------------------
// §4.7 V6: USER calendar ayanāṃśas; §1 refusals
// ---------------------------------------------------------------------------------------------------

describe('V6: USER calendar ayanāṃśas, §13.1’s anchor and the refusals (IR-PA3 §1, §4.7)', () => {
  it('−49.6°: §13.1’s anchor gives 2021 and 2022 the same start; the chain ends 2020 at the run no year starts with', () => {
    const s = user(-49.6)
    near(nextSankranti(gregorianToJd(2020, 1, 1), s, 11).jdUt, ut('2020-01-01 15:39:45.60'), 'Mīna saṃkrānti after 2020-01-01')
    near(nextSankranti(gregorianToJd(2020, 2, 1), s, 11).jdUt, ut('2020-12-31 21:51:31.93'), 'the next Mīna saṃkrānti')
    const y20 = cy(2020, s)
    near(y20.start, 2458873.404161155, 'start(2020)')
    near(y20.start, ut('2020-01-24 21:41:59.52'), 'start(2020) (UT)')
    near(y20.end, 2459227.708455682, 'end(2020)')
    near(y20.end, ut('2021-01-13 05:00:10.57'), 'end(2020) (UT)')
    expect(y20.months.length).toBe(12)
    const y21 = cy(2021, s)
    const y22 = cy(2022, s)
    near(y21.start, 2459582.27326709, 'start(2021)')
    near(y21.start, ut('2022-01-02 18:33:30.28'), 'start(2021) (UT)')
    expect(y21.start).toBe(y22.start)
    expect(calendarYear({ place: DELHI, settings: s, year: 2021 })).toEqual(calendarYear({ place: DELHI, settings: s, year: 2022 }))
    expect(y20.end).toBeLessThan(y21.start)
  })

  it('−57.5°, around the dropped Caitra of 2011 (a kṣaya Phālguna): 2010 has no end (refusal b), 2012 is a year', () => {
    const s = user(-57.5)
    near(yearStart(2010, s), ut('2011-01-04 09:02:36.62'), 'start(2010)')
    const b = thrown(() => calendarYear({ place: DELHI, settings: s, year: 2010 }))
    expect(b).toBeInstanceOf(TimeError)
    expect([b.code, b.message]).toEqual(['INVALID_INPUT', NO_END_2010])
    const y12 = cy(2012, s)
    near(y12.start, ut('2013-01-11 19:43:37.21'), 'start(2012)')
    expect(y12.months.length).toBe(12)
    expect(localDate(y12.end, 0)).toBe('2014-01-01')
  })

  /**
   * §3 "Caitra dropped (a kṣaya Phālguna)", §4.7: Mīna's solar month inside one lunation, the Sun in Kumbha at its
   * first new moon and in Meṣa at the next, so the lunation is the kṣaya month Phālguna (kshayaFollows) and Caitra is
   * its dropped name (§2.2 "Terms"). Derived with the oracle's helpers (`$SCRATCH/irpa3-fix1/derive.out`); under −90°
   * Mīna falls in November and December.
   */
  const DROPPED_CAITRA = [
    { deg: -30, year: 1958, nm: ['1958-01-19 22:07:47.09', '1958-02-18 15:38:10.10'], mina: '1958-01-19 23:44:22.61', mesa: '1958-02-18 13:58:13.44' },
    { deg: -57.5, year: 2011, nm: ['2011-12-24 18:06:23.31', '2012-01-23 07:39:16.59'], mina: '2011-12-24 20:26:04.14', mesa: '2012-01-23 07:11:37.60' },
    { deg: -90, year: 1938, nm: ['1938-11-22 00:04:40.44', '1938-12-21 18:06:40.02'], mina: '1938-11-22 02:54:47.50', mesa: '1938-12-21 16:13:36.35' },
  ] as const

  it.each(DROPPED_CAITRA)('$deg°: Caitra dropped in $year, one lunation (a kṣaya Phālguna) holding the Mīna and the Meṣa saṃkrāntis (§3)', ({ deg, nm, mina, mesa }) => {
    const s = user(deg)
    const k = amantaMonth((ut(nm[0]) + ut(nm[1])) / 2, s)
    near(k.start, ut(nm[0]), 'kṣaya lunation start')
    near(k.end, ut(nm[1]), 'kṣaya lunation end')
    // Phālguna (11) with kshayaFollows is the kept name; the dropped name is (11 + 1) mod 12, Caitra
    expect([k.name, k.adhika, k.kshayaFollows, k.sunRashiAtStart, k.sunRashiAtEnd]).toEqual([11, false, true, 10, 0])
    expect(MONTHS[(k.name + 1) % 12]).toBe('Caitra')
    near(nextSankranti(k.start, s, 11).jdUt, ut(mina), 'Mīna saṃkrānti')
    near(nextSankranti(k.start, s, 0).jdUt, ut(mesa), 'Meṣa saṃkrānti')
  })

  it.each(DROPPED_CAITRA)('$deg°, $year has no start: refusal (a), TimeError INVALID_INPUT with §1 (a)’s message (needs request R2)', ({ deg, year }) => {
    const e = thrown(() => calendarYear({ place: DELHI, settings: user(deg), year }))
    expect(e).toBeInstanceOf(TimeError)
    expect([e.code, e.message]).toEqual(['INVALID_INPUT', noStart(year)])
  })

  it('−45.6°, 1800: finding the start needs an instant before the range, though the Caitra lies inside it (refusal c1)', () => {
    const s = user(-45.6)
    // the anchor is the Mīna saṃkrānti of 1800-01-02; the new moon before it (1799-12-26) precedes JD_UT_MIN, and the
    // next one, the year's Caitra (the Sun in Mīna), lies inside the range
    near(nextSankranti(JD_UT_MIN + 1e-3, s, 11).jdUt, ut('1800-01-02 03:40:41.04'), 'Mīna saṃkrānti')
    const caitra = amantaMonth(ut('1800-02-01 00:00'), s)
    near(caitra.start, ut('1800-01-25 03:20:59.40'), 'the Caitra of 1800')
    expect([caitra.name, caitra.adhika, caitra.kshayaFollows]).toEqual([0, false, false])
    const e = thrown(() => calendarYear({ place: DELHI, settings: s, year: 1800 }))
    expect(e).toBeInstanceOf(TimeError)
    expect([e.code, e.message]).toEqual([
      'INVALID_INPUT',
      'request.year: finding the start of the calendar year 1800 under the calendar ayanāṃśa USER needs an instant before the start of the ephemeris range',
    ])
  })

  it('−57.5°, 2398: the chain needs a new moon after the range (refusal c2)', () => {
    const s = user(-57.5)
    near(nextSankranti(gregorianToJd(2398, 1, 1), s, 11).jdUt, ut('2398-12-30 02:14:30.73'), 'Mīna saṃkrānti')
    near(yearStart(2398, s), ut('2399-01-07 22:38:56.14'), 'start(2398)')
    // the chain's twelfth new moon has the Sun in Kumbha: the next Caitra run lies after it, and its search after
    // JD_UT_MAX
    const C = calendarSettings(s)
    const last = newMoonAtOrBefore(ut('2399-12-29 00:00'), C)
    near(last, ut('2399-12-27 23:53:43.86'), 'the twelfth new moon')
    expect(elementIndexFromAngle('sunRashi', siderealLongitude(last, 'Su', C))).toBe(10)
    const e = thrown(() => calendarYear({ place: DELHI, settings: s, year: 2398 }))
    expect(e).toBeInstanceOf(TimeError)
    expect([e.code, e.message]).toEqual([
      'INVALID_INPUT',
      'request.year: computing the calendar year 2398 under the calendar ayanāṃśa USER needs an instant after the end of the ephemeris range',
    ])
  })
})

describe('A saṃkrānti within 10 ms of a new moon: §2.4’s guards and sign rule, I4 (IR-PA3 §4.7)', () => {
  /** V1's new moon of 2026-06-15 (the start of its months[3]), where the Mithuna saṃkrānti is put. */
  const nmOf = (r: CalendarYear): number => r.months[3]!.start
  /** λS at an instant under USER `deg`, on the calendar basis (§0). */
  const lamAt = (t: number, deg: number): number => siderealLongitude(t, 'Su', calendarSettings(user(deg)))
  /**
   * d0 = 24 + λS(nm) − 60, with λS read under USER 24°: lowering the ayanāṃśa by x raises λS by x at every instant and
   * leaves the new moons in place (§0), so USER d0 puts λS(nm) at 60° to float rounding.
   */
  const d0 = (): number => 24 + lamAt(nmOf(cy(2026)), 24) - 60
  /** About 5 ms of solar motion at 0.957 °/d (§4.7). */
  const FIVE_MS_DEG = 5.5e-8

  /** The margin at the new moon: sign 2, and the start or end of the Sun's sign there as panchanga computes it. */
  function marginAt(r: CalendarYear, deg: number): CalendarYear['margins'][number] {
    const nm = nmOf(r)
    expect(nm, 'the new moon does not move with the ayanāṃśa').toBe(nmOf(cy(2026)))
    const m = r.margins.find((x) => x.newMoonJdUt === nm)
    if (m === undefined) throw new Error('no margin at the new moon')
    expect(m.sign).toBe(2)
    const C = calendarSettings(user(deg))
    const rNm = elementIndexFromAngle('sunRashi', siderealLongitude(nm, 'Su', C))
    expect(m.sankrantiJdUt).toBe(rNm === 2 ? elementStart('sunRashi', 2, nm, C) : elementEnd('sunRashi', 1, nm, C))
    return m
  }

  /** I4 for the months of `r`, those listed excepted. */
  function i4(r: CalendarYear, except: readonly number[] = []): void {
    r.months.forEach((m, i) => {
      if (except.includes(i)) return
      const n = r.sankrantis.filter((x) => x.jdUt > m.start && x.jdUt <= m.end).length
      expect(n, `I4 ${label(m)}`).toBe(1 - Number(m.adhika) + Number(m.kshayaFollows))
    })
  }

  it('5 ms after: Adhika Jyeṣṭha, the margin 0 to 10 ms after the new moon with arcmin > 0; I4 holds', () => {
    const deg = d0() + FIVE_MS_DEG
    const r = calendarYear({ place: DELHI, settings: user(deg), year: 2026 })
    expect(r.months.slice(2, 4).map(label)).toEqual(['Adhika Jyeṣṭha', 'Jyeṣṭha'])
    const m = marginAt(r, deg)
    expect(m.hours * 3600).toBeGreaterThan(0)
    expect(m.hours * 3600).toBeLessThanOrEqual(SAME_ROOT_S)
    expect(m.arcmin).toBeGreaterThan(0)
    expect(Math.abs(m.arcmin - FIVE_MS_DEG * 60)).toBeLessThan(1e-7)
    i4(r)
  })

  it('5 ms before: Jyeṣṭha then Adhika Āṣāḍha, hours 0 to −10 ms with arcmin < 0 (never opposite signs); I4 holds', () => {
    const deg = d0() - FIVE_MS_DEG
    const r = calendarYear({ place: DELHI, settings: user(deg), year: 2026 })
    expect(r.months.slice(2, 4).map(label)).toEqual(['Jyeṣṭha', 'Adhika Āṣāḍha'])
    const m = marginAt(r, deg)
    expect(m.hours * 3600).toBeLessThanOrEqual(0)
    expect(m.hours * 3600).toBeGreaterThanOrEqual(-SAME_ROOT_S)
    expect(m.arcmin).toBeLessThan(0)
    expect(Math.abs(m.arcmin + FIVE_MS_DEG * 60)).toBeLessThan(1e-7)
    i4(r)
  })

  it('the float case: r reads the Sun below the boundary while the root finder’s g is 0; the margin is the new moon itself', () => {
    // d0 moved by a few ulps until floor(λS(nm) / 30) is 1 and wrap180(λS(nm) − 60) is 0 (§4.7)
    const nm = nmOf(cy(2026))
    const base = d0()
    const deg = Array.from({ length: 33 }, (_, k) => base + (k - 16) * 4e-15).find((d) => {
      const lam = lamAt(nm, d)
      return elementIndexFromAngle('sunRashi', lam) === 1 && wrap180(lam - 60) === 0
    })
    if (deg === undefined) throw new Error('no calendar ayanāṃśa near d0 puts λS(nm) a rounding error below 60°')
    const r = calendarYear({ place: DELHI, settings: user(deg), year: 2026 })
    expect(r.months.slice(2, 4).map(label)).toEqual(['Adhika Jyeṣṭha', 'Jyeṣṭha'])
    const m = marginAt(r, deg)
    // §2.4 "The guards": the saṃkrānti is the new moon itself, not the next year's crossing (+8 766 h without them)
    expect(m.sankrantiJdUt).toBe(nm)
    expect(m.hours).toBe(0)
    expect(m.arcmin).toBeGreaterThanOrEqual(0)
    expect(m.arcmin).toBeLessThan(1e-9)
    // I4 as §2.7 states it: the Mithuna saṃkrānti lies within 10 ms of the bound months[2] and months[3] share
    expect(Math.abs(dsec(r.sankrantis[2]!.jdUt, nm))).toBeLessThanOrEqual(SAME_ROOT_S)
    i4(r, [2, 3])
  })
})

// ---------------------------------------------------------------------------------------------------
// §2.7 I1–I9 for 1990–2035 and the kṣaya years, under LAHIRI and RAMAN
// ---------------------------------------------------------------------------------------------------

/** §4.8: the record years with a kṣaya month under LAHIRI and under RAMAN. */
const KSHAYA_YEARS = { LAHIRI: [1822, 1963, 1982, 2123, 2283], RAMAN: [1814, 1955, 2096, 2115, 2256] } as const
const YEARS = [...Array.from({ length: 46 }, (_, i) => 1990 + i), ...KSHAYA_YEARS.LAHIRI, ...KSHAYA_YEARS.RAMAN]
const IDENTITY_MODES = { LAHIRI, RAMAN } as const

/**
 * I9: keys §1 does not read, changed at once (the place is moved beside them): the chart's ayanāṃśa mode and display,
 * the three USER parameters, the nodes, topocentric positions, the houses, the sunrise, and every `panchanga` key but
 * `calendarAyanamsa` and `year.startsAtAdhikaChaitra`. The other units' keys stay at their defaults.
 */
const unread = (calA: CalA): CalcSettings =>
  mergeCalcSettings({
    core: {
      ayanamsa: { mode: 'KRISHNAMURTI', display: 'mean', userT0JdTt: 2440000.5, userAyanT0Deg: 10, userAyanT0Kind: 'true' },
      nodes: { type: 'true', alwaysRetrograde: false },
      positions: { topocentric: true },
      houses: { bhavaSystem: 'placidus' },
      sunrise: { definition: 'upperLimbRefracted', pressureHPa: 900, temperatureC: 35, useElevation: true },
    },
    panchanga: {
      karana: { fixedOrder: 'suryaSiddhanta' },
      masa: { display: 'amanta' },
      samvatsara: { north: 'fixedOffset' },
      ritu: { system: 'solarTropical' },
      ayana: { system: 'tropical' },
      hora: { system: 'equal60' },
      abhijit: { wednesday: 'show' },
      choghadiya: { enabled: false },
      nearBoundarySeconds: 3600,
      calendarAyanamsa: calA,
    },
  })

describe.each(Object.entries(IDENTITY_MODES))('the identities I1–I9 under %s (IR-PA3 §2.7)', (mode, s) => {
  const C = calendarSettings(s)

  it.each(YEARS)('%i', (year) => {
    const r = cy(year, s)
    const what = `${mode} ${year}`
    // I1: the months tile [start, end) with identical numbers; 12 or 13 of them
    expect(r.months.length, `${what} months`).toBeGreaterThanOrEqual(12)
    expect(r.months.length, `${what} months`).toBeLessThanOrEqual(13)
    expect(r.months[0]!.start).toBe(r.start)
    expect(r.months.at(-1)!.end).toBe(r.end)
    r.months.forEach((m, i) => {
      if (i > 0) expect(m.start, `${what} month ${i} start`).toBe(r.months[i - 1]!.end)
      expect(Object.keys(m)).toEqual(['name', 'adhika', 'kshayaFollows', 'start', 'end'])
    })
    // I2: each month is panchanga §12.2's amānta month at its midpoint
    for (const m of r.months) {
      const a = amantaMonth((m.start + m.end) / 2, s)
      expect([a.name, a.adhika, a.kshayaFollows], `${what} ${label(m)}`).toEqual([m.name, m.adhika, m.kshayaFollows])
      near(a.start, m.start, `${what} ${label(m)} start`, SAME_ROOT_S)
      near(a.end, m.end, `${what} ${label(m)} end`, SAME_ROOT_S)
    }
    // I3: twelve saṃkrāntis Meṣa … Mīna, ascending, inside (start, end + 10 ms], each the next after the one before
    expect(r.sankrantis.map((x) => x.sign)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(r.sankrantis[0]!.jdUt).toBeGreaterThan(r.start)
    expect(dsec(r.sankrantis[11]!.jdUt, r.end)).toBeLessThanOrEqual(SAME_ROOT_S)
    r.sankrantis.forEach((x, k) => {
      const prev = k === 0 ? r.start : r.sankrantis[k - 1]!.jdUt
      expect(x.jdUt, `${what} saṃkrānti ${k}`).toBeGreaterThan(prev)
      near(nextSankranti(prev, s).jdUt, x.jdUt, `${what} saṃkrānti ${k}`, SAME_ROOT_S)
    })
    // I4: 1 − adhika + kshayaFollows saṃkrāntis in each month's (start, end]; its condition, no saṃkrānti within 10 ms
    // of a bound, holds for every named mode in 1800–2398 (the nearest pair is 30.45 s, §4.6)
    for (const m of r.months) {
      for (const x of r.sankrantis) expect(Math.min(Math.abs(dsec(x.jdUt, m.start)), Math.abs(dsec(x.jdUt, m.end)))).toBeGreaterThan(SAME_ROOT_S)
    }
    for (const m of r.months) {
      const n = r.sankrantis.filter((x) => x.jdUt > m.start && x.jdUt <= m.end).length
      expect(n, `${what} ${label(m)} saṃkrāntis`).toBe(1 - Number(m.adhika) + Number(m.kshayaFollows))
    }
    const adhika = r.months.filter((m) => m.adhika).length
    const kshaya = r.months.filter((m) => m.kshayaFollows).length
    expect(r.months.length).toBe(12 + adhika - kshaya)
    // I5: one margin at each boundary of an adhika or kshayaFollows month, ascending; the first row of §2.4 (sign r at
    // the new moon) with hours ≤ 0 and arcmin ≤ 0 and the saṃkrānti panchanga's start of the sign, the second (sign
    // r + 1) with both ≥ 0 and its end; a 0 beside a non-zero value only within 10 ms; arcmin exact
    const bounds = new Set<number>()
    for (const m of r.months) if (m.adhika || m.kshayaFollows) bounds.add(m.start).add(m.end)
    expect(r.margins.map((x) => x.newMoonJdUt), `${what} margins`).toEqual([...bounds].sort((a, b) => a - b))
    for (const x of r.margins) {
      const rNm = elementIndexFromAngle('sunRashi', siderealLongitude(x.newMoonJdUt, 'Su', C))
      const first = x.sign === rNm
      if (!first) expect(x.sign, `${what} margin sign`).toBe((rNm + 1) % 12)
      expect(first ? [sign(x.hours) <= 0, sign(x.arcmin) <= 0] : [sign(x.hours) >= 0, sign(x.arcmin) >= 0], `${what} margin signs`).toEqual([true, true])
      expect(x.sankrantiJdUt).toBe(first ? elementStart('sunRashi', rNm, x.newMoonJdUt, C) : elementEnd('sunRashi', rNm, x.newMoonJdUt, C))
      if (sign(x.hours) !== sign(x.arcmin)) expect(Math.abs(x.hours) * 3600, `${what} a 0 beside a non-zero value`).toBeLessThanOrEqual(SAME_ROOT_S)
      expect(Math.abs(x.arcmin / 60 - wrap180(30 * x.sign - siderealLongitude(x.newMoonJdUt, 'Su', C)))).toBeLessThanOrEqual(1e-9)
    }
    // I6: start is yearStart bit for bit, end is the next year's start within 10 ms
    expect(r.start).toBe(yearStart(year, s))
    near(r.end, yearStart(year + 1, s), `${what} end`, SAME_ROOT_S)
    // I8: the Sun series is transitSeries' on C bit for bit; its interpolant gives the saṃkrāntis and the margins
    const input: ChartInput = { name: 'I8', dateTime: { year: 2000, month: 1, day: 1, hour: 12, minute: 0, second: 0 }, place: TROMSO, timeMode: 'zone' }
    expect(r.sun).toStrictEqual(transitSeries({ input, settings: C, bodies: ['Su'], startJdUt: r.start, endJdUt: r.end }).series[0])
    const sun = sunInterpolant(r)
    for (const x of r.sankrantis) expect(Math.abs(wrap180((sun.at(x.jdUt) ?? NaN) - 30 * x.sign)), `${what} sun at saṃkrānti ${x.sign}`).toBeLessThanOrEqual(1e-6)
    for (const x of r.margins) {
      expect(Math.abs(wrap180((sun.at(x.newMoonJdUt) ?? NaN) - (30 * x.sign - x.arcmin / 60))), `${what} sun at margin ${x.sign}`).toBeLessThanOrEqual(1e-6)
    }
    // I9: the place and the keys `unread` changes (the chart's ayanāṃśa, nodes, topocentric positions, houses, sunrise
    // and the panchanga keys §1 does not read) change nothing, bit for bit
    const other: Place = { ...TROMSO, elevation: 2000 }
    expect(calendarYear({ place: other, settings: unread(mode as CalA), year })).toStrictEqual(r)
  })

  it('I7: the new moons both records hold are the same instants within 10 ms (they do not depend on the ayanāṃśa)', () => {
    const otherMode = mode === 'LAHIRI' ? RAMAN : LAHIRI
    let shared = 0
    for (const year of YEARS) {
      const mine = cy(year, s).months.map((m) => m.start)
      const theirs = cy(year, otherMode).months.map((m) => m.start)
      for (const t of mine) {
        const u = theirs.find((x) => Math.abs(x - t) < 1)
        if (u === undefined) continue
        shared += 1
        near(u, t, `${year} new moon ${localDate(t, IST)}`, SAME_ROOT_S)
      }
    }
    expect(shared).toBeGreaterThan(YEARS.length * 11) // most lunations of each year are in both records
  })
})

describe('R8: the Caitra year that holds an instant (IR-PA3 §9 R8)', () => {
  /** R8's rule: the civil year of t, or the year before when t precedes its start; null when neither holds t. */
  function holding(t: number, s: CalcSettings): CalendarYear | null {
    const civil = Number(localDate(t, IST).slice(0, 4))
    const r = cy(civil, s)
    const y = t < r.start ? cy(civil - 1, s) : r
    return y.start <= t && t < y.end ? y : null
  }

  it('2026-02-01 lies in the Caitra year 2025, not in 2026 (whose start is 2026-03-19)', () => {
    const t = ist('2026-02-01 12:00')
    expect(cy(2026).start).toBeGreaterThan(t)
    expect(holding(t, LAHIRI)).toBe(cy(2025))
    near(cy(2025).end, ist('2026-03-19 06:53:29.04'), 'end(2025) = start(2026)')
    expect(holding(ist('2026-06-15 12:00'), LAHIRI)).toBe(cy(2026))
  })

  it('USER −49.6°: 2021-06-01 lies in no Caitra year of §13.1 (the anchor skips that run, §4.7)', () => {
    const s = user(-49.6)
    expect(holding(ut('2021-06-01 00:00'), s)).toBeNull()
    expect(holding(ut('2020-06-01 00:00'), s)).toBe(cy(2020, s))
  })
})

describe('§1 settings: `calendarAyanamsa` "chart" takes the chart’s mode', () => {
  it('"chart" with the chart on RAMAN gives RAMAN’s record, bit for bit', () => {
    const chart = mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } }, panchanga: { calendarAyanamsa: 'chart' } })
    expect(calendarYear({ place: DELHI, settings: chart, year: 2026 })).toStrictEqual(cy(2026, RAMAN))
  })
})

// ---------------------------------------------------------------------------------------------------
// §4.8: SSŚ's kṣaya pattern on Lahiri's five kṣaya years; X6, X7, X9
// ---------------------------------------------------------------------------------------------------

describe('Lahiri’s kṣaya years (IR-PA3 §4.1 X6, X7, X9; §4.8)', () => {
  /**
   * §4.8's table: the kṣaya month's start (the two-saṃkrānti lunation, §2.2 "Terms"), its kept and dropped names, the
   * adhika months around it and the lunations from the kṣaya month to them.
   */
  const TABLE = [
    { year: 1822, kshaya: '1822-12-13', names: ['Mārgaśīrṣa', 'Pauṣa'], before: ['Adhika Āśvina', '1822-09-15', 3], after: ['Adhika Caitra', '1823-03-13', 3], ends: '1823-01-12' },
    { year: 1963, kshaya: '1963-11-16', names: ['Kārtika', 'Mārgaśīrṣa'], before: ['Adhika Kārtika', '1963-10-17', 1], after: ['Adhika Caitra', '1964-03-14', 4], ends: '1963-12-16' },
    { year: 1982, kshaya: '1983-01-14', names: ['Pauṣa', 'Māgha'], before: ['Adhika Āśvina', '1982-09-17', 4], after: ['Adhika Phālguna', '1983-02-13', 1], ends: '1983-02-13' },
    { year: 2123, kshaya: '2123-12-18', names: ['Mārgaśīrṣa', 'Pauṣa'], before: ['Adhika Āśvina', '2123-09-20', 3], after: ['Adhika Caitra', '2124-03-16', 3], ends: '2124-01-16' },
    { year: 2283, kshaya: '2284-01-18', names: ['Pauṣa', 'Māgha'], before: ['Adhika Āśvina', '2283-09-22', 4], after: ['Adhika Caitra', '2284-03-18', 2], ends: '2284-02-17' },
  ] as const

  it.each(TABLE)('$year: the kṣaya month from $kshaya, an adhika month before and one after it (SSŚ 6)', ({ year, kshaya, names, before, after, ends }) => {
    const months = monthsOf([year, year + 1])
    const k = months.findIndex((m) => m.kshayaFollows)
    expect(months.filter((m) => m.kshayaFollows).length).toBe(1)
    const km = months[k]!
    expect(localDate(km.start, IST)).toBe(kshaya)
    expect(localDate(km.end, IST), 'X6: the kṣaya lunation ends in the published kṣaya year').toBe(ends)
    // X7: the two-saṃkrānti (kṣaya) lunation's kept name is Kārtika, Mārgaśīrṣa or Pauṣa (§2.2 "Terms"); the dropped
    // name is the next (Māgha in 1982 and 2283, outside SSŚ's three)
    expect([MONTHS[km.name], MONTHS[(km.name + 1) % 12]]).toEqual(names)
    expect([7, 8, 9]).toContain(km.name)
    const b = months.findLastIndex((m, i) => i < k && m.adhika)
    const a = months.findIndex((m, i) => i > k && m.adhika)
    expect([label(months[b]!), localDate(months[b]!.start, IST), k - b]).toEqual(before)
    expect([label(months[a]!), localDate(months[a]!.start, IST), a - k]).toEqual(after)
  })

  /**
   * §3 "A kṣaya year", §4.8's second table: SSŚ's "two adhimāsas within the year" holds within the kṣaya year's record
   * only with `startsAtAdhikaChaitra` false. With it true (the default) the second adhika month of 1822, 1963, 2123
   * and 2283 is an Adhika Caitra that opens the next record.
   */
  it.each(TABLE)('$year: the record that holds each adhika month, with the Adhika Caitra first and with the nija Caitra first', ({ year, before, after }) => {
    const firstAdhika = [before[0], before[1]]
    const secondAdhika = [after[0], after[1]]
    const adhikaOf = (r: CalendarYear): string[][] => r.months.filter((m) => m.adhika).map((m) => [label(m), localDate(m.start, IST)])
    const t = cy(year)
    const n = cy(year, NIJA_FIRST)
    expect(n.start, 'the same start: no kṣaya year begins with an Adhika Caitra').toBe(t.start)
    if (after[0] === 'Adhika Caitra') {
      expect([t.months.length, adhikaOf(t)], '`af` true: one adhika month in the record').toEqual([12, [firstAdhika]])
      const next = cy(year + 1).months[0]!
      expect([label(next), localDate(next.start, IST)], '`af` true: the Adhika Caitra opens the next record').toEqual(secondAdhika)
    } else {
      expect([t.months.length, adhikaOf(t)], '`af` true: both adhika months in the record (1982)').toEqual([13, [firstAdhika, secondAdhika]])
    }
    expect([n.months.length, adhikaOf(n)], '`af` false: both adhika months in the record').toEqual([13, [firstAdhika, secondAdhika]])
  })

  /**
   * §4.8: under LAHIRI and TRUE_CITRA the pair nearest by arc is decisive (it bounds an Adhika Śrāvaṇa), and the table
   * lists another because it ranks by |hours|: the Sun is slower in July and August. Derived with the oracle's helpers
   * (`$SCRATCH/irpa3-fix2/chk.py`).
   */
  it.each([
    {
      mode: 'LAHIRI' as const,
      year: 2137,
      arc: { newMoon: '2137-07-18 10:29:30.01', sankranti: '2137-07-18 10:15:05.31', sign: 3, seconds: -864.7, arcmin: -0.573085 },
      table: { year: 2283, newMoon: '2284-01-18 18:56:41.43', sign: 9, seconds: 822.98, arcmin: 0.582284 },
    },
    {
      mode: 'TRUE_CITRA' as const,
      year: 2389,
      arc: { newMoon: '2389-08-22 07:27:48.66', sankranti: '2389-08-22 07:41:19.51', sign: 4, seconds: 810.85, arcmin: 0.541422 },
      table: { year: 2359, newMoon: '2359-10-23 04:00:04.85', sign: 6, seconds: -787.23, arcmin: -0.542312 },
    },
  ])('$mode $year: the pair nearest by arc bounds Adhika Śrāvaṇa; it has the smaller arc and the larger |hours|', ({ mode, year, arc, table }) => {
    const s = calendar(mode)
    const r = cy(year, s)
    expect(r.months.filter((m) => m.adhika).map(label)).toEqual(['Adhika Śrāvaṇa'])
    const find = (x: CalendarYear, at: string, sg: number): CalendarYear['margins'][number] => {
      const m = x.margins.find((g) => Math.abs(dsec(g.newMoonJdUt, ist(at))) <= INSTANT_S && g.sign === sg)
      if (m === undefined) throw new Error(`${mode}: no margin at ${at}`)
      return m
    }
    const a = find(r, arc.newMoon, arc.sign)
    near(a.sankrantiJdUt, ist(arc.sankranti), `${mode} ${year} saṃkrānti`)
    expect(Math.abs(a.hours * 3600 - arc.seconds), `${mode} ${year} seconds ${a.hours * 3600}`).toBeLessThanOrEqual(INSTANT_S)
    expect(Math.abs(a.arcmin - arc.arcmin), `${mode} ${year} arcmin ${a.arcmin}`).toBeLessThanOrEqual(ARCMIN_TOL)
    const t = find(cy(table.year, s), table.newMoon, table.sign)
    expect(Math.abs(t.hours * 3600 - table.seconds), `${mode} table pair seconds ${t.hours * 3600}`).toBeLessThanOrEqual(INSTANT_S)
    expect(Math.abs(t.arcmin - table.arcmin), `${mode} table pair arcmin ${t.arcmin}`).toBeLessThanOrEqual(ARCMIN_TOL)
    expect(Math.abs(a.arcmin), 'the smaller arc').toBeLessThan(Math.abs(t.arcmin))
    expect(Math.abs(a.hours), 'the larger |hours|').toBeGreaterThan(Math.abs(t.hours))
  })

  it('X9: in 1901–2150 Adhika Kārtika occurs only in 1963', () => {
    const years = Array.from({ length: 250 }, (_, i) => 1901 + i)
    expect(years.filter((y) => cy(y).months.some((m) => m.adhika && m.name === 7))).toEqual([1963])
  })

  /** §4.8 (derived, an independent pyswisseph script; the oracle agrees): Adhika Kārtika after 2150. */
  it.each([
    { year: 2321, from: '2321-10-22 11:01:47.51', to: '2321-11-20 20:45:01.57', tula: '2321-10-22 10:43:40.08', hours: [-0.302066, 14.281443] },
    { year: 2340, from: '2340-10-22 10:32:24.11', to: '2340-11-20 21:16:43.21', tula: '2340-10-22 07:36:04.49', hours: [-2.938782, 10.633651] },
  ])('$year: Adhika Kārtika from $from (Lahiri 1800–2398 has it in 1963, 2321 and 2340)', ({ year, from, to, tula, hours }) => {
    const r = cy(year)
    expect(r.months.filter((m) => m.adhika).map(label)).toEqual(['Adhika Kārtika'])
    const m = r.months.find((x) => x.adhika)!
    near(m.start, ist(from), `${year} Adhika Kārtika start`)
    near(m.end, ist(to), `${year} Adhika Kārtika end`)
    expect(r.margins.map((x) => x.sign)).toEqual([6, 7])
    near(r.margins[0]!.sankrantiJdUt, ist(tula), `${year} Tulā saṃkrānti`)
    r.margins.forEach((x, i) => expect(Math.abs(x.hours - hours[i]!), `${year} margin ${i} hours ${x.hours}`).toBeLessThanOrEqual(HOURS_TOL))
  })
})

// ---------------------------------------------------------------------------------------------------
// §1: cancellation and the answer over IPC
// ---------------------------------------------------------------------------------------------------

describe('cancellation and IPC (IR-PA3 §1; IC §6, §7)', () => {
  it('a signal already aborted, and one aborted after the first polls, give CANCELLED', () => {
    const req = { place: DELHI, settings: LAHIRI, year: 2026 }
    const e0 = thrown(() => calendarYear(req, { signal: { aborted: true } }))
    expect(e0).toBeInstanceOf(TransitError)
    expect([e0.code, e0.message]).toEqual(['CANCELLED', 'The calendar year was cancelled'])
    let reads = 0
    const later = {
      get aborted(): boolean {
        reads += 1
        return reads > 3
      },
    }
    const e1 = thrown(() => calendarYear(req, { signal: later }))
    expect([e1.code, e1.message]).toEqual(['CANCELLED', 'The calendar year was cancelled'])
    expect(reads).toBe(4) // polls before yearStart and before each new-moon search: the fourth, before the third search, stops it
  })

  it('main’s handler answers the engine’s record, and the refusals with INVALID_INPUT', async () => {
    const H2 = engineHandlers({ appVersion: 'calendar-year-test' })
    const ipc = (arg: unknown): Promise<unknown> => invokeHandler(H2[IPC.calendarYear]!, arg)
    const req = { place: DELHI, settings: LAHIRI, year: 2026 }
    expect(await ipc(req)).toEqual({ ok: true, value: calendarYear(req) })
    expect(await ipc({ ...req, year: 1799 })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT', message: expect.stringMatching(/^request\.year/) } })
    expect(await ipc({ place: DELHI, settings: user(-57.5), year: 2010 })).toEqual({
      ok: false,
      error: { code: 'INVALID_INPUT', message: NO_END_2010 },
    })
  })

  it('main’s handler answers refusal (a) with INVALID_INPUT and §1 (a)’s message, never INTERNAL (IC §6; needs request R2)', async () => {
    const ipc = (arg: unknown): Promise<unknown> => invokeHandler(engineHandlers({ appVersion: 'calendar-year-test' })[IPC.calendarYear]!, arg)
    expect(await ipc({ place: DELHI, settings: user(-57.5), year: 2011 })).toEqual({
      ok: false,
      error: { code: 'INVALID_INPUT', message: noStart(2011) },
    })
  })
})

// ---------------------------------------------------------------------------------------------------
// §6: the cross-check section "calendar-year-ext"
// ---------------------------------------------------------------------------------------------------

describe('calendar-year-ext (IR-PA3 §6)', () => {
  const CHENNAI = { lat: 13.0878, lon: 80.2785, alt: 6 }
  /** `year`: the proleptic Gregorian year of the case's civil date N = floor(jd_ut + tz_offset_hours/24 + 0.5). */
  const CASES: (DumpCase & { year: number })[] = [
    { id: 'J2000-Ujjain', jd_ut: 2451545.0, lat: 23.1765, lon: 75.7885, alt: 0, tz_offset_hours: 5.5, year: 2000 },
    // 2024-12-31 19:12 UT is 2025-01-01 00:42 IST and 2024-12-31 14:42 at UTC−04:30
    { id: 'new-year-ist', jd_ut: 2460676.3, ...CHENNAI, tz_offset_hours: 5.5, year: 2025 },
    { id: 'new-year-west', jd_ut: 2460676.3, lat: -33.87, lon: -70.65, alt: 500, tz_offset_hours: -4.5, year: 2024 },
    { id: 'fixed-dt', jd_ut: 2460676.8, ...CHENNAI, tz_offset_hours: 5.5, delta_t: 69.2 / 86400, year: 2025 },
    { id: 'raman-chart', jd_ut: 2447030.473605839, ...CHENNAI, tz_offset_hours: 5.5, dump_settings: { calc: { core: { ayanamsa: { mode: 'RAMAN' } }, panchanga: { calendarAyanamsa: 'chart' } } }, year: 1987 },
    { id: 'topocentric', jd_ut: 2447030.473605839, ...CHENNAI, tz_offset_hours: 5.5, dump_settings: { calc: { core: { positions: { topocentric: true } } } }, year: 1987 },
    { id: 'plain-1987', jd_ut: 2447030.473605839, ...CHENNAI, tz_offset_hours: 5.5, year: 1987 },
  ]
  const KEYS = ['year', 'start_jd', 'end_jd', 'calendar_ayanamsa', 'months', 'sankrantis', 'margins', 'sun', 'source']
  const entries = dumpCases(CASES)
  const sectionOf = (id: string): DumpCalendarYearExt => {
    const e = entries[CASES.findIndex((c) => c.id === id)]
    if (e === undefined || 'error' in e) throw new Error(`${id}: ${e === undefined ? 'missing' : e.error}`)
    const x = e['calendar-year-ext']
    if (x === undefined || x === null) throw new Error(`${id}: calendar-year-ext is ${String(x)}`)
    return x
  }

  /** The engine's record for a case, outside the dump, with the runner's settings and ΔT. */
  function engineRecord(c: DumpCase, year: number): CalendarYear {
    const settings = caseCalcSettings(c)
    const run = (): CalendarYear => {
      const dt = c.delta_t
      const chart = computeChartForInstant(c, settings, dt === undefined ? sweDeltaTSeconds : () => dt * 86400)
      return calendarYear({ place: chart.input.place, settings, year })
    }
    return c.delta_t === undefined ? withEphemerisMemo(run) : withUserDeltaT(c.delta_t, () => withEphemerisMemo(run))
  }

  it('is registered under its key', () => {
    expect(DUMP_EXT['calendar-year-ext']).toBe(calendarYearExtDump)
  })

  it.each(CASES)('$id: present, the §6 keys in order, the year of the civil date and the engine’s record field for field', (c) => {
    const x = sectionOf(c.id)
    expect(Object.keys(x)).toEqual(KEYS)
    for (const m of x.months) expect(Object.keys(m)).toEqual(['name', 'adhika', 'kshaya_follows', 'start_jd', 'end_jd'])
    for (const s of x.sankrantis) expect(Object.keys(s)).toEqual(['at_jd', 'sign'])
    for (const m of x.margins) expect(Object.keys(m)).toEqual(['new_moon_jd', 'sankranti_jd', 'sign', 'hours', 'arcmin'])
    expect(Object.keys(x.sun)).toEqual(['body', 'max_error_deg', 'patches'])
    for (const p of x.sun.patches) expect(Object.keys(p)).toEqual(['t0_jd', 'step_days', 'n', 'lon', 'speed'])
    expect(x.year).toBe(c.year)
    const y = engineRecord(c, c.year)
    expect(x).toStrictEqual({
      year: c.year,
      start_jd: y.start,
      end_jd: y.end,
      calendar_ayanamsa: y.calendarAyanamsa,
      months: y.months.map((m) => ({ name: m.name, adhika: m.adhika, kshaya_follows: m.kshayaFollows, start_jd: m.start, end_jd: m.end })),
      sankrantis: y.sankrantis.map((s) => ({ at_jd: s.jdUt, sign: s.sign })),
      margins: y.margins.map((m) => ({ new_moon_jd: m.newMoonJdUt, sankranti_jd: m.sankrantiJdUt, sign: m.sign, hours: m.hours, arcmin: m.arcmin })),
      sun: { body: 'Su', max_error_deg: y.sun.maxErrorDeg, patches: y.sun.patches.map((p) => ({ t0_jd: p.t0, step_days: p.stepDays, n: p.n, lon: p.lon, speed: p.speed })) },
      source: CALENDAR_YEAR_SOURCE,
    })
  })

  it('the case settings reach the record: "chart" on RAMAN gives RAMAN; topocentric positions change nothing', () => {
    expect(sectionOf('raman-chart').calendar_ayanamsa).toBe('RAMAN')
    expect(sectionOf('plain-1987').calendar_ayanamsa).toBe('LAHIRI')
    expect(sectionOf('topocentric')).toStrictEqual(sectionOf('plain-1987'))
  })
})
