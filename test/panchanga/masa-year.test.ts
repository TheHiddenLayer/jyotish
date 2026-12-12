/**
 * Lunar month (spec panchanga §12) and years / samvatsara (§13): every vector of §17.6 and §17.7, the DRIK-verified
 * year numbers of §13.1 / §13.3, and the 1900–2100 adhika/kshaya scan.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartWarning } from '@shared/types'
import { initEphemeris } from '@engine/ephemeris'
import { mergeCalcSettings } from '@engine/settings'
import {
  amantaMonth,
  birthPanchanga,
  calendarSettings,
  chaitraStarts,
  dayPanchanga,
  elementIndexAt,
  jovianIndex,
  jovianYearSpan,
  meshaSankranti,
  nextNewMoon,
  nextSankranti,
  newMoonAtOrBefore,
  purnimantaMonth,
  SAMVATSARA_NAMES,
  sankrantiWithin60s,
  yearInfoAt,
  yearStart,
} from '@engine/panchanga'
import { dayPanchangaFull } from '@engine/panchangaPeriods'
import { siderealLongitude } from '@engine/ephemeris'
import { DELHI, dsec, EPHE, geoOf, H, IST, jdAt, localDate, U } from './helpers'

beforeAll(() => initEphemeris(EPHE))

const sam = (name: string): number => {
  const i = SAMVATSARA_NAMES.indexOf(name)
  if (i < 0) throw new Error(`unknown samvatsara ${name}`)
  return i
}

// masa indices
const CHAITRA = 0, VAISHAKHA = 1, JYESHTHA = 2, ASHADHA = 3, SHRAVANA = 4, BHADRAPADA = 5, ASHWINA = 6, KARTIKA = 7
const PAUSHA = 9, PHALGUNA = 11

// ---------------------------------------------------------------------------------------------------
// spec panchanga §17.6
// ---------------------------------------------------------------------------------------------------

interface MasaCase {
  label: string
  start: string
  end: string
  name: number
  adhika: boolean
  kshayaFollows: boolean
  /** sankrantis named in the table: [sign, local "YYYY-MM-DD hh:mm"] (minute precision) */
  sankrantis: [number, string][]
}

const MASA_CASES: MasaCase[] = [
  { label: '2023 Adhika Shravana', start: '2023-07-18 00:01:50', end: '2023-08-16 15:08:11', name: SHRAVANA, adhika: true, kshayaFollows: false, sankrantis: [[3, '2023-07-17 05:07'], [4, '2023-08-17 13:32']] },
  { label: '2026 Adhika Jyeshtha', start: '2026-05-17 01:31:03', end: '2026-06-15 08:24:10', name: JYESHTHA, adhika: true, kshayaFollows: false, sankrantis: [[1, '2026-05-15 06:22'], [2, '2026-06-15 12:53']] },
  { label: '2029 Adhika Chaitra', start: '2029-03-15 09:49:16', end: '2029-04-14 03:10:11', name: CHAITRA, adhika: true, kshayaFollows: false, sankrantis: [[11, '2029-03-14 19:23'], [0, '2029-04-14 03:54']] },
  { label: '1963 Kartika, Margashirsha kshaya', start: '1963-11-16 12:20:16', end: '1963-12-16 07:36:15', name: KARTIKA, adhika: false, kshayaFollows: true, sankrantis: [[7, '1963-11-16 16:09'], [8, '1963-12-16 06:46']] },
  { label: '1983 Pausha, Magha kshaya', start: '1983-01-14 10:37:47', end: '1983-02-13 06:01:49', name: PAUSHA, adhika: false, kshayaFollows: true, sankrantis: [[9, '1983-01-14 14:20'], [10, '1983-02-13 03:20']] },
  { label: '1926 edge (Meena 33 min after NM)', start: '1926-03-14 08:50:00', end: '1926-04-12 18:26:14', name: PHALGUNA, adhika: false, kshayaFollows: false, sankrantis: [[11, '1926-03-14 09:23']] },
]

describe('spec panchanga §17.6 masa, adhika and kshaya masa', () => {
  it.each(MASA_CASES.map((c) => [c.label, c] as const))('%s', (_l, c) => {
    const start = jdAt(c.start, IST)
    const end = jdAt(c.end, IST)
    const m = amantaMonth(start + 2, H)
    expect(Math.abs(dsec(m.start, start))).toBeLessThanOrEqual(1)
    expect(Math.abs(dsec(m.end, end))).toBeLessThanOrEqual(1)
    expect(m.name).toBe(c.name)
    expect(m.adhika).toBe(c.adhika)
    expect(m.kshayaFollows).toBe(c.kshayaFollows)
    expect(m.nearBoundary).toBe(false) // closest pair 1900–2100 is 33 min (1926)
    for (const [sign, when] of c.sankrantis) {
      const t = nextSankranti(jdAt(when, IST) - 2, H, sign).jdUt
      expect(Math.abs(dsec(t, jdAt(when, IST)))).toBeLessThanOrEqual(60)
    }
  })

  it('1926 edge: λS at the two new moons and the 33-minute gap; next month Chaitra (normal)', () => {
    const nm1 = jdAt('1926-03-14 08:50:00', IST)
    const nm2 = jdAt('1926-04-12 18:26:14', IST)
    expect(siderealLongitude(nm1, 'Su', H)).toBeCloseTo(329.97695, 4)
    expect(siderealLongitude(nm2, 'Su', H)).toBeCloseTo(359.03934, 4)
    const meena = nextSankranti(nm1, H, 11).jdUt
    expect(Math.abs(dsec(meena, jdAt('1926-03-14 09:23:17', IST)))).toBeLessThanOrEqual(1)
    const next = amantaMonth(nm2 + 2, H)
    expect(next.name).toBe(CHAITRA)
    expect(next.adhika).toBe(false)
  })

  it('§12.2 near-boundary test: true within 60 s of a sankranti on either side, false at 61 s', () => {
    const k = nextSankranti(jdAt('2026-06-01 00:00:00', IST), H, 2).jdUt // Mithuna 2026-06-15 12:53:01 IST
    for (const dt of [-59, -30, 0, 30, 59]) expect(sankrantiWithin60s(k + dt / 86400, H)).toBe(true)
    for (const dt of [-61, 61, 3600]) expect(sankrantiWithin60s(k + dt / 86400, H)).toBe(false)
  })

  it('§12.2 MASA_NEAR_BOUNDARY: the spec message, verbatim, on the birth record, the day record and the full day record', () => {
    // A USER calendar ayanāṃśa (mean kind: a constant shift of every sidereal longitude) tuned so that the Kumbha
    // saṃkrānti falls on the new moon of 2025-01-29 that starts the lunar month of 2025-02-05.
    const tuned = (deg: number): CalcSettings =>
      mergeCalcSettings({
        core: { sunrise: { definition: 'upperLimbRefracted' }, ayanamsa: { userT0JdTt: 2435553.5, userAyanT0Deg: deg, userAyanT0Kind: 'mean' } },
        panchanga: { calendarAyanamsa: 'USER' },
      })
    const noon = jdAt('2025-02-05 12:00:00', IST)
    const nm = amantaMonth(noon, calendarSettings(U)).start
    let deg = 23.5
    for (let i = 0; i < 3; i++) deg += siderealLongitude(nm, 'Su', calendarSettings(tuned(deg))) - 300
    const s = tuned(deg)
    expect(Math.abs(siderealLongitude(nm, 'Su', calendarSettings(s)) - 300) * 3600).toBeLessThan(1) // < 1″: ≈ 25 s of Sun motion
    // panchanga §12.2 "Boundary": the message text of the spec, saṃkrānti with ṃ (SCOPE ruling 14)
    const want: ChartWarning = {
      code: 'MASA_NEAR_BOUNDARY',
      severity: 'warning',
      message: 'A saṃkrānti falls within 60 s of a new moon bounding this lunar month; the month name/adhika status may differ between ephemerides.',
      source: 'panchanga §12.2',
    }
    const near = (ws: readonly ChartWarning[]): ChartWarning[] => ws.filter((w) => w.code === 'MASA_NEAR_BOUNDARY')
    const birthWarnings: ChartWarning[] = []
    birthPanchanga(noon, geoOf(DELHI), s, { year: 2025, month: 2, day: 5 }, birthWarnings)
    expect(near(birthWarnings)).toEqual([want])
    expect(near(dayPanchanga('2025-02-05', DELHI, s).warnings)).toEqual([want])
    expect(near(dayPanchangaFull('2025-02-05', DELHI, s).warnings)).toEqual([want])
  })

  it('the month starting exactly at a new moon instant belongs to the new month (half-open)', () => {
    const nm = jdAt('2026-05-17 01:31:03', IST)
    const exact = newMoonAtOrBefore(nm + 1 / 86400, H)
    const m = amantaMonth(exact, H)
    expect(Math.abs(dsec(m.start, exact))).toBeLessThan(0.02)
    expect(m.adhika).toBe(true)
    const before = amantaMonth(exact - 1 / 86400, H)
    expect(before.name).toBe(VAISHAKHA)
  })
})

describe('spec panchanga §17.6 adhika months 2000–2100 and kshaya 1900–2100 (full scan)', () => {
  const ADHIKA_2000_2100: [string, number][] = [
    ['2001-09-17', ASHWINA], ['2004-07-17', SHRAVANA], ['2007-05-17', JYESHTHA], ['2010-04-14', VAISHAKHA],
    ['2012-08-17', BHADRAPADA], ['2015-06-16', ASHADHA], ['2018-05-15', JYESHTHA], ['2020-09-17', ASHWINA],
    ['2023-07-18', SHRAVANA], ['2026-05-17', JYESHTHA], ['2029-03-15', CHAITRA], ['2031-08-18', BHADRAPADA],
    ['2034-06-16', ASHADHA], ['2037-05-15', JYESHTHA], ['2039-09-18', ASHWINA], ['2042-07-17', SHRAVANA],
    ['2045-05-16', JYESHTHA], ['2048-03-14', CHAITRA], ['2050-08-17', BHADRAPADA], ['2053-06-16', ASHADHA],
    ['2056-04-15', VAISHAKHA], ['2058-09-18', ASHWINA], ['2061-07-17', SHRAVANA], ['2064-05-16', JYESHTHA],
    ['2067-03-15', CHAITRA], ['2069-07-18', SHRAVANA], ['2072-06-16', ASHADHA], ['2075-04-15', VAISHAKHA],
    ['2077-09-17', ASHWINA], ['2080-07-17', SHRAVANA], ['2083-05-16', JYESHTHA], ['2086-03-15', CHAITRA],
    ['2088-07-18', SHRAVANA], ['2091-06-17', ASHADHA], ['2094-04-15', VAISHAKHA], ['2096-08-18', BHADRAPADA],
    ['2099-07-18', SHRAVANA],
  ]

  it('amantaMonth over every lunation 1900–2100: 76 adhika, kshaya only 1963 and 1983, list 2000–2100 exact', () => {
    const adhika: [string, number][] = []
    const kshaya: [string, number][] = []
    let nm = newMoonAtOrBefore(jdAt('1900-01-01 00:00:00', IST), H)
    const stop = jdAt('2101-01-01 00:00:00', IST)
    let prevEnd: number | null = null
    while (nm < stop) {
      const m = amantaMonth(nm + 1, H)
      if (prevEnd !== null) expect(Math.abs(dsec(m.start, prevEnd))).toBeLessThan(0.05)
      const startDate = localDate(m.start, IST)
      if (startDate >= '1900-01-01') {
        if (m.adhika) adhika.push([startDate, m.name])
        if (m.kshayaFollows) kshaya.push([startDate, m.name])
        expect(m.nearBoundary).toBe(false)
      }
      prevEnd = m.end
      nm = m.end
    }
    expect(adhika).toHaveLength(76)
    expect(adhika.filter(([d]) => d >= '2000-01-01')).toEqual(ADHIKA_2000_2100)
    expect(kshaya).toEqual([['1963-11-16', KARTIKA], ['1983-01-14', PAUSHA]])
  }, 300_000)
})

describe('spec panchanga §12.3 / §17.6 purnimanta checks (DRIK-DP)', () => {
  // evaluated at 06:00 IST (all well after the Delhi sunrise-day boundary for these dates' masa)
  const cases: [string, number, boolean, number, boolean][] = [
    ['2026-05-10', VAISHAKHA, false, JYESHTHA, false],
    ['2026-06-05', JYESHTHA, true, JYESHTHA, true],
    ['2026-06-20', JYESHTHA, false, JYESHTHA, false],
    ['2026-07-05', JYESHTHA, false, ASHADHA, false],
    ['2029-03-10', PHALGUNA, false, CHAITRA, false],
    ['2025-01-14', PAUSHA, false, 10, false],
    ['2024-10-31', ASHWINA, false, KARTIKA, false],
    ['2025-12-19', 8, false, PAUSHA, false],
    ['2029-03-20', CHAITRA, true, CHAITRA, true],
    ['2029-04-20', CHAITRA, false, CHAITRA, false],
  ]
  it.each(cases)('%s', (date, an, aa, pn, pa) => {
    const t = jdAt(`${date} 08:00:00`, IST)
    const a = amantaMonth(t, H)
    expect([a.name, a.adhika]).toEqual([an, aa])
    const p = purnimantaMonth(t, H)
    expect([p.name, p.adhika]).toEqual([pn, pa])
  })
})

// ---------------------------------------------------------------------------------------------------
// spec panchanga §17.7 (all rows)
// ---------------------------------------------------------------------------------------------------

/** [G, Mesha IST, Shaka, South, VS, North (Jovian at Mesha), (VS+9) mod 60, Jovian span end (model IST, minute)] */
const YEARS: [number, string, number, string, number, string, string, string][] = [
  [2018, '2018-04-14 08:12:55', 1940, 'Vilambi', 2075, 'Virodhikrit', 'Virodhikrit', '2018-05-25 11:26'],
  [2019, '2019-04-14 14:09:04', 1941, 'Vikari', 2076, 'Paridhavi', 'Paridhavi', '2019-05-21 12:16'],
  [2020, '2020-04-13 20:23:02', 1942, 'Sharvari', 2077, 'Pramadicha', 'Pramadicha', '2020-05-16 13:06'],
  [2021, '2021-04-14 02:32:49', 1943, 'Plava', 2078, 'Ananda', 'Ananda', '2021-05-12 13:55'],
  [2022, '2022-04-14 08:41:25', 1944, 'Shubhakrit', 2079, 'Rakshasa', 'Rakshasa', '2022-05-08 14:45'],
  [2023, '2023-04-14 14:58:58', 1945, 'Shobhakrit', 2080, 'Nala', 'Nala', '2023-05-04 15:35'],
  [2024, '2024-04-13 21:04:24', 1946, 'Krodhi', 2081, 'Pingala', 'Pingala', '2024-04-29 16:25'],
  [2025, '2025-04-14 03:21:26', 1947, 'Vishvavasu', 2082, 'Kalayukta', 'Kalayukta', '2025-04-25 17:15'],
  [2026, '2026-04-14 09:32:39', 1948, 'Parabhava', 2083, 'Siddharthi', 'Siddharthi', '2026-04-21 18:05'],
  [2027, '2027-04-14 15:28:23', 1949, 'Plavanga', 2084, 'Raudra', 'Raudra', '2027-04-17 18:55'],
  [2028, '2028-04-13 21:44:15', 1950, 'Kilaka', 2085, 'Dundubhi', 'Durmati', '2029-04-08 20:35'],
  [2029, '2029-04-14 03:54:11', 1951, 'Saumya', 2086, 'Rudhirodgari', 'Dundubhi', '2030-04-04 21:25'],
  [2030, '2030-04-14 09:57:35', 1952, 'Sadharana', 2087, 'Raktakshi', 'Rudhirodgari', '2031-03-31 22:14'],
  [2031, '2031-04-14 16:09:54', 1953, 'Virodhikrit', 2088, 'Krodhana', 'Raktakshi', '2032-03-26 23:04'],
  [2032, '2032-04-13 22:10:28', 1954, 'Paridhavi', 2089, 'Akshaya', 'Krodhana', '2033-03-22 23:54'],
  [2033, '2033-04-14 04:24:56', 1955, 'Pramadicha', 2090, 'Prabhava', 'Akshaya', '2034-03-19 00:44'],
  [2034, '2034-04-14 10:39:59', 1956, 'Ananda', 2091, 'Vibhava', 'Prabhava', '2035-03-15 01:34'],
  [2035, '2035-04-14 16:39:23', 1957, 'Rakshasa', 2092, 'Shukla', 'Vibhava', '2036-03-10 02:24'],
  [2036, '2036-04-13 22:59:08', 1958, 'Nala', 2093, 'Pramoda', 'Shukla', '2037-03-06 03:14'],
  [2037, '2037-04-14 05:11:18', 1959, 'Pingala', 2094, 'Prajapati', 'Pramoda', '2038-03-02 04:04'],
  [2038, '2038-04-14 11:14:05', 1960, 'Kalayukta', 2095, 'Angirasa', 'Prajapati', '2039-02-26 04:54'],
  [2039, '2039-04-14 17:27:36', 1961, 'Siddharthi', 2096, 'Shrimukha', 'Angirasa', '2040-02-22 05:44'],
  [2040, '2040-04-13 23:30:52', 1962, 'Raudra', 2097, 'Bhava', 'Shrimukha', '2041-02-17 06:33'],
]

const FIXED = mergeCalcSettings({ panchanga: { samvatsara: { north: 'fixedOffset' } } })

describe('spec panchanga §17.7 years and samvatsara (all rows)', () => {
  it.each(YEARS)('G = %i', (G, mesha, shaka, south, vs, north, fixed, spanEnd) => {
    const m = meshaSankranti(G, H)
    // COMPUTED ±1 s. For G ≥ 2027 the spec values carry pyswisseph 2.10.03's ΔT extrapolation, which is smaller than
    // sweph 2.10.04's (astro-core §8 table: "pyswisseph 2.10.03 differs (model update in 2.10.04)"); measured
    // ΔT(2.10.04) − ΔT(2.10.03) = +0.54 s (2028), +0.97 s (2033), +0.91 s (2039), so UT instants are up to ~1 s
    // earlier here. Tolerance for those rows: 1 s rounding + 1 s ΔT model = 2 s.
    const tol = G >= 2027 ? 2 : 1
    expect(Math.abs(dsec(m, jdAt(mesha, IST)))).toBeLessThanOrEqual(tol)
    expect(jovianIndex(m)).toBe(sam(north))
    const span = jovianYearSpan(m)
    expect(span.index).toBe(sam(north))
    expect(Math.abs(dsec(span.end, jdAt(spanEnd, IST)))).toBeLessThanOrEqual(60)
    // a day inside the VS year (after the year start, before Kartika)
    const t = m + 20
    const y = yearInfoAt(t, H)
    expect(y.shaka).toBe(shaka)
    expect(y.vsChaitradi).toBe(vs)
    expect(y.kali).toBe(shaka + 3179)
    expect(y.samvatsaraSouth).toBe(sam(south))
    expect(y.samvatsaraNorth).toBe(sam(north))
    expect(y.vsKartikadi).toBe(vs - 1)
    expect(y.samvatsaraKartikadi).toBe((vs - 1 + 8) % 60)
    expect(yearInfoAt(t, FIXED).samvatsaraNorth).toBe(sam(fixed))
  })

  it('2018 Jovian year start (model) 2017-05-29 10:36 IST; 2028 Durmati span 2027-04-17 18:55 → 2028-04-12 19:45', () => {
    const s18 = jovianYearSpan(meshaSankranti(2018, H))
    expect(Math.abs(dsec(s18.start, jdAt('2017-05-29 10:36', IST)))).toBeLessThanOrEqual(60)
    const dur = jovianYearSpan(jdAt('2027-12-01 00:00', IST))
    expect(dur.index).toBe(sam('Durmati'))
    expect(Math.abs(dsec(dur.start, jdAt('2027-04-17 18:55', IST)))).toBeLessThanOrEqual(60)
    expect(Math.abs(dsec(dur.end, jdAt('2028-04-12 19:45', IST)))).toBeLessThanOrEqual(60)
  })

  it('DRIK Jovian year-ends 2024–2030: model is 2 h 08 m – 3 h 21 m late (within the ±4 h display tolerance)', () => {
    const drik: [string, string][] = [
      ['Pingala', '2024-04-29 14:14'], ['Kalayukta', '2025-04-25 15:07'], ['Siddharthi', '2026-04-21 15:53'],
      ['Raudra', '2027-04-17 16:25'], ['Durmati', '2028-04-12 17:04'], ['Dundubhi', '2029-04-08 17:17'],
      ['Rudhirodgari', '2030-04-04 18:04'],
    ]
    for (const [name, upto] of drik) {
      const t = jdAt(upto, IST) - 30
      const span = jovianYearSpan(t)
      expect(span.index).toBe(sam(name))
      const lateH = dsec(span.end, jdAt(upto, IST)) / 3600
      expect(lateH).toBeGreaterThan(2)
      expect(lateH).toBeLessThan(3.5)
      expect(lateH).toBeLessThanOrEqual(4)
    }
  })
})

describe('spec panchanga §13.1 / §13.3 year numbers verified against DRIK-DP', () => {
  // [date, Shaka, VS, VS Kartikadi | null, south, north | null, kartikadi name | null]
  const cases: [string, number, number, number | null, string, string | null, string | null][] = [
    ['2024-10-31', 1946, 2081, 2080, 'Krodhi', 'Pingala', 'Rakshasa'],
    ['2025-04-29', 1947, 2082, 2081, 'Vishvavasu', 'Kalayukta', null],
    ['2025-10-20', 1947, 2082, 2081, 'Vishvavasu', null, 'Nala'],
    ['2026-04-20', 1948, 2083, 2082, 'Parabhava', 'Siddharthi', 'Pingala'],
    ['2026-11-20', 1948, 2083, 2083, 'Parabhava', null, 'Kalayukta'],
    ['2027-04-20', 1949, 2084, 2083, 'Plavanga', 'Raudra', null],
    ['2027-11-20', 1949, 2084, 2084, 'Plavanga', null, 'Siddharthi'],
    ['2028-04-20', 1950, 2085, 2084, 'Kilaka', 'Dundubhi', null],
    ['2029-03-10', 1950, 2085, 2085, 'Kilaka', 'Dundubhi', 'Raudra'],
    ['2029-03-20', 1951, 2086, 2085, 'Saumya', 'Rudhirodgari', 'Raudra'],
  ]
  it.each(cases)('%s', (date, shaka, vs, vsk, south, north, kname) => {
    const y = yearInfoAt(jdAt(`${date} 08:00:00`, IST), H)
    expect(y.shaka).toBe(shaka)
    expect(y.vsChaitradi).toBe(vs)
    if (vsk !== null) expect(y.vsKartikadi).toBe(vsk)
    expect(y.samvatsaraSouth).toBe(sam(south))
    if (north !== null) expect(y.samvatsaraNorth).toBe(sam(north))
    if (kname !== null) expect(y.samvatsaraKartikadi).toBe(sam(kname))
  })
  it('Kali 5126 on 2025-04-29', () => {
    expect(yearInfoAt(jdAt('2025-04-29 08:00:00', IST), H).kali).toBe(5126)
  })
  it('2029: Adhika Chaitra starts the year (DEFAULT); with startsAtAdhikaChaitra = false the nija Chaitra does', () => {
    const starts = chaitraStarts(2029, H)
    expect(starts).toHaveLength(2)
    expect(Math.abs(dsec(starts[0] ?? NaN, jdAt('2029-03-15 09:49:16', IST)))).toBeLessThanOrEqual(1)
    expect(Math.abs(dsec(starts[1] ?? NaN, jdAt('2029-04-14 03:10:11', IST)))).toBeLessThanOrEqual(1)
    expect(yearStart(2029, H)).toBe(starts[0])
    const late = mergeCalcSettings({ panchanga: { year: { startsAtAdhikaChaitra: false } } })
    expect(yearStart(2029, late)).toBe(starts[1])
    const y = yearInfoAt(jdAt('2029-03-20 08:00:00', IST), late)
    expect(y.shaka).toBe(1950)
    expect(y.vsChaitradi).toBe(2085)
    expect(y.vsKartikadi).toBe(2085) // the Adhika Chaitra closes the previous (Kartikadi) year
    expect(yearInfoAt(jdAt('2029-04-20 08:00:00', IST), late).shaka).toBe(1951)
  })
  it('a normal year has a single Chaitra start (2026: new moon 2026-03-19 06:53:29 IST)', () => {
    const s = chaitraStarts(2026, H)
    expect(s).toHaveLength(1)
    expect(Math.abs(dsec(s[0] ?? NaN, jdAt('2026-03-19 06:53:29', IST)))).toBeLessThanOrEqual(1)
    // Shaka changes exactly at the year start
    const ys = s[0] ?? NaN
    expect(yearInfoAt(ys - 1 / 86400, H).shaka).toBe(1947)
    expect(yearInfoAt(ys + 1 / 86400, H).shaka).toBe(1948)
  })
  it('Sun sign at each Chaitra start is Meena; next new moon is in Mesha', () => {
    for (const G of [2024, 2025, 2026, 2027, 2028, 2029]) {
      for (const st of chaitraStarts(G, H)) expect(elementIndexAt('sunRashi', st, H)).toBe(11)
      const last = chaitraStarts(G, H).at(-1) ?? NaN
      expect(elementIndexAt('sunRashi', nextNewMoon(last, H), H)).toBe(0)
    }
  })
})
