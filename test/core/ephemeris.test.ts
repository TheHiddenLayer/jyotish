import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { AyanamsaMode, BhavaSystem, CalcSettings, GeoPosition, PlanetId, PointId } from '@shared/types'
import { AYANAMSA_SE_ID, CIVIL_DATE_MAX, CIVIL_DATE_MIN, JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import {
  assertJdUtInRange,
  ayanamsaTt,
  ayanamsaValue,
  bhavaHouses,
  bhavaOf,
  bodyPositions,
  canonicalSunrise,
  combustion,
  computeHouses,
  EphemerisError,
  ephemerisRange,
  equatorialPosition,
  findConjunctions,
  findStations,
  fixedStarSiderealLongitude,
  hinduDayAt,
  initEphemeris,
  lagnaAndMc,
  meanAyanamsaUt,
  MOON_EVENTS_MAX_SPAN_DAYS,
  moonEventsBetween,
  moonPhase,
  nextMoonEvent,
  nextSunEvent,
  nextSunriseAfter,
  siderealPosition,
  sripatiBhavas,
  sunriseBefore,
  sunriseOnCivilDate,
  sunriseSearchStart,
  sunriseWindowOf,
  sunTimesOnCivilDate,
  sweDeltaTSeconds,
  withUserDeltaT,
  sweJulday,
  swissEphemerisVersion,
  trueAyanamsaUt,
  wholeSignHouse,
} from '@engine/ephemeris'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { norm, signedDiff, weekdayAt } from '@engine/math'

const EPHE = resolve('resources/ephe')
beforeAll(() => initEphemeris(EPHE))

const S = DEFAULT_CALC_SETTINGS
const withMode = (mode: AyanamsaMode): CalcSettings => mergeCalcSettings({ core: { ayanamsa: { mode } } })
const TRUE_NODES = mergeCalcSettings({ core: { nodes: { type: 'true' } } })
const jd = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0): number => sweJulday(y, mo, d, h + mi / 60 + s / 3600)
const geo = (lat: number, lon: number): GeoPosition => ({ lat, lon, elevation: 0 })
/** `179°59'03.1989"` → degrees */
const dms = (s: string): number => {
  const m = /^(\d+)°(\d+)'([\d.]+)"$/.exec(s)
  if (!m) throw new Error(`bad dms ${s}`)
  return Number(m[1]) + Number(m[2]) / 60 + Number(m[3]) / 3600
}
/** |a − b| in arcseconds (angle-aware) */
const arcsec = (a: number, b: number): number => Math.abs(signedDiff(a, b)) * 3600
/** seconds of day of a JD (UT), shifted by an offset in hours */
const secOfDay = (jdUt: number, offsetHours: number): number => {
  const x = jdUt + 0.5 + offsetHours / 24
  return (x - Math.floor(x)) * 86400
}
const hms = (h: number, m: number, s: number): number => h * 3600 + m * 60 + s

describe('initialisation and failure detection (astro-core §1.3)', () => {
  it('reports the SE version', () => {
    expect(swissEphemerisVersion()).toBe('2.10.04')
  })
  it('a directory without SE files is rejected (Moshier fallback never accepted), and re-init recovers', () => {
    const empty = mkdtempSync(join(tmpdir(), 'jyotish-noephe-'))
    try {
      expect(() => initEphemeris(empty)).toThrow(EphemerisError)
    } finally {
      initEphemeris(EPHE)
      rmSync(empty, { recursive: true, force: true })
    }
    expect(siderealPosition(2451545.0, 'Su', S).lon).toBeCloseTo(256.515696, 6)
  })
  it('date-range guard on every SE call (mean node returns SWIEPH even outside the files)', () => {
    expect(() => assertJdUtInRange(2378496.547)).toThrow(EphemerisError)
    expect(() => assertJdUtInRange(2597641.494)).toThrow(EphemerisError)
    expect(() => assertJdUtInRange(2378496.548)).not.toThrow()
    expect(() => siderealPosition(2378490.0, 'Ra', S)).toThrow(/outside the ephemeris range/)
    expect(() => siderealPosition(2597700.0, 'Su', S)).toThrow(/outside the ephemeris range/)
    expect(() => nextSunEvent(2378495.0, geo(23.1765, 75.7683), S, 'rise')).toThrow(EphemerisError)
    expect(() => lagnaAndMc(2597700.0, geo(0, 0), S)).toThrow(EphemerisError)
  })
  it('planet flags carry SEFLG_SWIEPH', () => {
    expect(siderealPosition(2451545.0, 'Mo', S).flag & 2).toBe(2)
  })
})

describe('astro-core §2.5 ayanamsa reference values', () => {
  const dates = [2415020.5, 2433282.5, 2451544.5, 2460676.5]
  const trueRows: [AyanamsaMode, number[]][] = [
    ['LAHIRI', [22.465373224, 23.157807576, 23.853203493, 24.206398135]],
    ['LAHIRI_ICRC', [22.465069886, 23.157504239, 23.852900156, 24.206094798]],
    ['LAHIRI_1940', [22.450603977, 23.143038414, 23.8384344, 24.19162907]],
    ['LAHIRI_VP285', [22.471767479, 23.164199399, 23.85959237, 24.212785347]],
    ['TRUE_CITRA', [22.449595139, 23.141359636, 23.836079859, 24.189037123]],
    ['KRISHNAMURTI', [22.368520757, 23.060955194, 23.75635118, 24.10954585]],
    ['KRISHNAMURTI_VP291', [22.388651176, 23.081083124, 23.776476124, 24.129669117]],
    ['RAMAN', [21.019071757, 21.711506194, 22.40690218, 22.76009685]],
    ['YUKTESHWAR', [21.087083744, 21.779518182, 22.474914167, 22.828108837]],
    ['TRUE_PUSHYA', [21.334223489, 22.027220103, 22.723178405, 23.076704178]],
    ['TRUE_REVATI', [18.650140827, 19.344248205, 20.04132278, 20.395254936]],
    ['SURYASIDDHANTA', [19.503343233, 20.195776054, 20.891169992, 21.244363477]],
    ['SS_CITRA', [21.614047673, 22.306480494, 23.001874432, 23.355067917]],
  ]
  it.each(trueRows)('true %s', (mode, vals) => {
    const s = withMode(mode)
    // SURYASIDDHANTA and SS_CITRA differ from the printed values by a constant 3.5e-9° (1.3e-5″) in sweph 2.10.04,
    // although §2.5 claims ≤ 1e-9° agreement; reported as a spec issue, tolerance 5e-9° for those two.
    const tol = mode === 'SURYASIDDHANTA' || mode === 'SS_CITRA' ? 5e-9 : 6e-10
    vals.forEach((v, i) => expect(Math.abs(trueAyanamsaUt(dates[i] as number, s) - v)).toBeLessThan(tol))
  })
  const meanRows: [AyanamsaMode, number[]][] = [
    ['LAHIRI', [22.460530592, 23.158725144, 23.857073231, 24.206343097]],
    ['LAHIRI_ICRC', [22.460227255, 23.158421806, 23.856769894, 24.206039759]],
    ['LAHIRI_1940', [22.445761346, 23.143955982, 23.842304138, 24.191574031]],
    ['LAHIRI_VP285', [22.466924848, 23.165116966, 23.863462108, 24.212730309]],
    ['TRUE_CITRA', [22.444752508, 23.142277204, 23.839949597, 24.188982084]],
  ]
  it.each(meanRows)('mean %s', (mode, vals) => {
    const s = withMode(mode)
    vals.forEach((v, i) => expect(Math.abs(meanAyanamsaUt(dates[i] as number, s) - v)).toBeLessThan(6e-10))
  })
  it('display choice never affects positions (astro-core §2.2)', () => {
    const mean = mergeCalcSettings({ core: { ayanamsa: { display: 'mean' } } })
    const a = ayanamsaValue(2451544.5, S)
    const b = ayanamsaValue(2451544.5, mean)
    expect(a.displayDeg).toBe(a.trueDeg)
    expect(b.displayDeg).toBe(b.meanDeg)
    expect(a.seId).toBe(1)
    expect(siderealPosition(2451544.5, 'Mo', mean).lon).toBe(siderealPosition(2451544.5, 'Mo', S).lon)
  })
  const spicaRows: [AyanamsaMode, string[]][] = [
    ['LAHIRI', [`179°59'03.1989"`, `179°59'00.7874"`, `179°58'58.3549"`, `179°58'57.5004"`]],
    ['LAHIRI_ICRC', [`179°59'04.2909"`, `179°59'01.8794"`, `179°58'59.4469"`, `179°58'58.5924"`]],
    ['LAHIRI_1940', [`179°59'56.3682"`, `179°59'53.9564"`, `179°59'51.5237"`, `179°59'50.6690"`]],
    ['LAHIRI_VP285', [`179°58'40.1796"`, `179°58'37.7769"`, `179°58'35.3550"`, `179°58'34.5064"`]],
    ['TRUE_CITRA', [`180°00'00.0000"`, `180°00'00.0000"`, `180°00'00.0000"`, `180°00'00.0000"`]],
    ['KRISHNAMURTI', [`180°04'51.8678"`, `180°04'49.4560"`, `180°04'47.0232"`, `180°04'46.1686"`]],
    ['KRISHNAMURTI_VP291', [`180°03'39.3983"`, `180°03'36.9954"`, `180°03'34.5734"`, `180°03'33.7248"`]],
    ['RAMAN', [`181°25'49.8842"`, `181°25'47.4724"`, `181°25'45.0396"`, `181°25'44.1850"`]],
    ['YUKTESHWAR', [`181°21'45.0410"`, `181°21'42.6292"`, `181°21'40.1965"`, `181°21'39.3418"`]],
    ['TRUE_PUSHYA', [`181°06'55.3379"`, `181°06'50.9023"`, `181°06'46.4452"`, `181°06'44.3986"`]],
  ]
  it.each(spicaRows)('Spica sidereal longitude, %s', (mode, vals) => {
    const s = withMode(mode)
    vals.forEach((v, i) => expect(arcsec(fixedStarSiderealLongitude('Spica', dates[i] as number, s), dms(v))).toBeLessThan(6e-5))
  })
})

describe('astro-core §2.6 IAE / CRC / Rashtriya Panchang (production modes, no 8192)', () => {
  // [mode, instant JD, time scale, kind, published or null, SE production value]
  const rows: [AyanamsaMode, number, 'TT' | 'UT', 'true' | 'mean', string | null, string][] = [
    ['LAHIRI_ICRC', jd(1956, 3, 21), 'TT', 'true', `23°15'00"`, `23°14'59.7043"`],
    ['LAHIRI', jd(1956, 3, 21), 'TT', 'true', null, `23°15'00.7963"`],
    ['LAHIRI_ICRC', jd(1959, 2, 20), 'TT', 'true', `23°17'16"`, `23°17'15.6769"`],
    ['LAHIRI_ICRC', jd(1961, 3, 22), 'TT', 'true', `23°18'47"`, `23°18'47.0368"`],
    ['LAHIRI', jd(2019, 3, 22), 'TT', 'true', null, `24°07'16.1413"`],
    ['LAHIRI', jd(2019, 1, 1), 'UT', 'true', null, `24°07'05.9213"`],
    ['LAHIRI', jd(2020, 1, 1), 'UT', 'true', null, `24°07'54.7735"`],
    ['LAHIRI', jd(2020, 1, 31), 'UT', 'true', null, `24°07'59.5131"`],
    ['LAHIRI', jd(1950, 1, 1), 'TT', 'mean', `23°09'30.79"`, `23°09'31.4105"`],
    ['LAHIRI', jd(1989, 1, 1), 'TT', 'mean', `23°42'12.34"`, `23°42'12.4125"`],
    ['LAHIRI', jd(1990, 1, 1), 'TT', 'mean', `23°43'02.62"`, `23°43'02.6638"`],
    ['LAHIRI', jd(2000, 1, 1, 12), 'TT', 'mean', `23°51'25.53"`, `23°51'25.5324"`],
    ['LAHIRI', jd(2019, 1, 1, 12), 'TT', 'mean', `24°07'21.20"`, `24°07'21.0781"`],
    ['LAHIRI', jd(2020, 1, 1, 12), 'TT', 'mean', `24°08'11.46"`, `24°08'11.3359"`],
  ]
  const value = (mode: AyanamsaMode, t: number, scale: 'TT' | 'UT', kind: 'true' | 'mean'): number => {
    const s = withMode(mode)
    if (scale === 'TT') return ayanamsaTt(t, s, kind)
    return kind === 'true' ? trueAyanamsaUt(t, s) : meanAyanamsaUt(t, s)
  }
  it.each(rows)('%s %f %s %s', (mode, t, scale, kind, _pub, prod) => {
    // regression against the SE production column (printed to 0.0001")
    expect(Math.abs(value(mode, t, scale, kind) - dms(prod)) * 3600).toBeLessThan(6e-5)
  })
  it('acceptance: LAHIRI reproduces published IAE rows ≥ 1985 within 0.2"', () => {
    const accept = rows.filter((r) => r[0] === 'LAHIRI' && r[4] !== null && r[1] >= jd(1985, 1, 1))
    expect(accept).toHaveLength(5)
    for (const [mode, t, scale, kind, pub] of accept) {
      expect(Math.abs(value(mode, t, scale, kind) - dms(pub as string)) * 3600).toBeLessThan(0.2)
    }
  })
  it('acceptance: LAHIRI_ICRC reproduces CRC/RP-1961 rows within 0.4"', () => {
    const accept = rows.filter((r) => r[0] === 'LAHIRI_ICRC')
    expect(accept).toHaveLength(3)
    for (const [mode, t, scale, kind, pub] of accept) {
      expect(Math.abs(value(mode, t, scale, kind) - dms(pub as string)) * 3600).toBeLessThan(0.4)
    }
  })
  it('the 1950 mean row is informational only (0.62")', () => {
    const d = Math.abs(value('LAHIRI', jd(1950, 1, 1), 'TT', 'mean') - dms(`23°09'30.79"`)) * 3600
    expect(d).toBeGreaterThan(0.2)
    expect(d).toBeLessThan(0.7)
  })
  it('production code never sets SE_SIDBIT_PREC_ORIG (8192)', () => {
    for (const id of Object.values(AYANAMSA_SE_ID)) expect(id & 8192).toBe(0)
  })
})

describe('astro-core §3.4 nodes', () => {
  // jdUt, mean Rahu, mean speed, true Rahu, true speed, mean Ketu
  const rows: [number, number, number, number, number, number][] = [
    [2415020.5, 236.695934, -0.052992, 237.802977, -0.015244, 56.695934],
    [2433282.5, 348.954488, -0.052992, 349.403022, -0.147276, 168.954488],
    [2440587.5, 321.847558, -0.052992, 320.620676, -0.000796, 141.847558],
    [2447892.5, 294.740766, -0.052992, 293.139749, 0.01595, 114.740766],
    [2451544.5, 101.21392, -0.052992, 100.126456, -0.047573, 281.21392],
    [2460676.5, 337.290982, -0.052992, 336.670837, -0.202314, 157.290982],
    [2451545.0, 101.187424, -0.052992, 100.100800, -0.054779, 281.187424],
  ]
  it.each(rows)('%f', (t, mean, meanSpd, tru, truSpd, ketu) => {
    const ra = siderealPosition(t, 'Ra', S)
    expect(Math.abs(ra.lon - mean)).toBeLessThan(6e-7)
    expect(Math.abs(ra.speedLon - meanSpd)).toBeLessThan(6e-7)
    const ke = siderealPosition(t, 'Ke', S)
    expect(Math.abs(ke.lon - ketu)).toBeLessThan(6e-7)
    expect(ke.lat).toBe(0)
    expect(ke.speedLon).toBe(ra.speedLon)
    const tr = siderealPosition(t, 'Ra', TRUE_NODES)
    expect(Math.abs(tr.lon - tru)).toBeLessThan(6e-7)
    expect(Math.abs(tr.speedLon - truSpd)).toBeLessThan(6e-7)
    expect(Math.abs(signedDiff(siderealPosition(t, 'Ke', TRUE_NODES).lon, tr.lon + 180))).toBeLessThan(1e-12)
  })
  it('true-node station 2023-02-27 07:54:53.9 UT, λ 11.7027, turning retrograde', () => {
    const target = jd(2023, 2, 27, 7, 54, 53.9)
    const st = findStations('Ra', target - 0.5, target + 0.5, TRUE_NODES, 0.25)
    expect(st).toHaveLength(1)
    const t = st[0] as number
    expect(Math.abs(t - target) * 86400).toBeLessThan(1)
    expect(Math.abs(siderealPosition(t, 'Ra', TRUE_NODES).lon - 11.7027)).toBeLessThan(6e-5)
    expect(siderealPosition(t - 0.01, 'Ra', TRUE_NODES).speedLon).toBeGreaterThan(0)
    expect(siderealPosition(t + 0.01, 'Ra', TRUE_NODES).speedLon).toBeLessThan(0)
  })
  it('nodes.alwaysRetrograde', () => {
    const t = 2447892.5 // true node direct (+0.015950)
    const g = geo(0, 0)
    expect(bodyPositions(t, g, TRUE_NODES).Ra.retrograde).toBe(true)
    const noForce = mergeCalcSettings({ core: { nodes: { type: 'true', alwaysRetrograde: false } } })
    expect(bodyPositions(t, g, noForce).Ra.retrograde).toBe(false)
    expect(bodyPositions(t, g, noForce).Ke.retrograde).toBe(false)
  })
})

describe('astro-core §5.5 Lagna, MC and houses', () => {
  // place, lat, lon, UT parts, lagna, sign (1-based), mc, true ayanamsa (null = not given)
  const rows: [string, number, number, number[], number, number, number, number | null][] = [
    ['New Delhi', 28.6139, 77.209, [2000, 1, 1, 6, 0], 332.464682, 12, 243.77909, 23.853213],
    ['Mumbai', 19.076, 72.8777, [1990, 7, 15, 12, 30], 250.756783, 9, 170.913263, 23.72876],
    ['London', 51.5072, -0.1276, [1985, 3, 21, 0, 0], 218.550686, 8, 154.529347, 23.647005],
    ['Sydney', -33.8688, 151.2093, [2010, 10, 10, 3, 0], 289.923934, 10, 193.160205, 24.012018],
    ['Equator/Greenwich', 0, 0, [2024, 6, 1, 18, 0], 227.999371, 8, 134.921478, 24.196942],
    ['Chennai', 13.0827, 80.2707, [1947, 8, 14, 18, 30], 33.997523, 2, 294.536607, 23.121821],
    ['Kolkata', 22.5726, 88.3639, [1975, 11, 30, 23, 45], 214.060093, 8, 128.306787, 23.524079],
    ['New York', 40.7128, -74.006, [2001, 9, 11, 12, 45], 170.273977, 6, 82.58103, 23.876044],
    ['Reykjavik', 64.1466, -21.9426, [1960, 6, 21, 0, 0], 250.410031, 9, 225.650894, 23.30403],
    ['Ujjain', 23.1765, 75.7683, [1900, 1, 1, 0, 0], 234.27461, 8, 153.128525, 22.465373],
    ['Tromsø', 69.6492, 18.9553, [2025, 12, 21, 10, 0], 23.405377, 1, 235.838386, null],
  ]
  const jdOf = (p: number[]): number => jd(p[0] as number, p[1] as number, p[2] as number, p[3] as number, p[4] as number)
  it.each(rows)('%s', (_n, lat, lon, ut, lagna, sign, mc, ayan) => {
    const t = jdOf(ut)
    const r = lagnaAndMc(t, geo(lat, lon), S)
    expect(Math.abs(signedDiff(r.lagna, lagna))).toBeLessThan(6e-7)
    expect(Math.floor(r.lagna / 30) + 1).toBe(sign)
    expect(Math.abs(signedDiff(r.mc, mc))).toBeLessThan(6e-7)
    if (ayan !== null) expect(Math.abs(trueAyanamsaUt(t, S) - ayan)).toBeLessThan(6e-7)
  })
  it('jd values quoted in the table', () => {
    expect(jdOf([2000, 1, 1, 6, 0])).toBe(2451544.75)
    expect(jdOf([1990, 7, 15, 12, 30])).toBeCloseTo(2448088.0208333, 7)
    expect(jdOf([1947, 8, 14, 18, 30])).toBeCloseTo(2432412.2708333, 7)
    expect(jdOf([2025, 12, 21, 10, 0])).toBeCloseTo(2461030.9166667, 7)
  })

  const sripati: [number, number[]][] = [
    [0, [317.6837, 347.6837, 18.1219, 48.56, 78.56, 108.1219, 137.6837, 167.6837, 198.1219, 228.56, 258.56, 288.1219]],
    [1, [237.4495, 267.4495, 300.835, 334.2205, 4.2205, 30.835, 57.4495, 87.4495, 120.835, 154.2205, 184.2205, 210.835]],
    [2, [207.8805, 237.8805, 276.54, 315.1996, 345.1996, 6.54, 27.8805, 57.8805, 96.54, 135.1996, 165.1996, 186.54]],
    [3, [273.7966, 303.7966, 331.5421, 359.2875, 29.2875, 61.5421, 93.7966, 123.7966, 151.5421, 179.2875, 209.2875, 241.5421]],
    [4, [212.4864, 242.4864, 271.4604, 300.4345, 330.4345, 1.4604, 32.4864, 62.4864, 91.4604, 120.4345, 150.4345, 181.4604]],
    [10, [358.8109, 28.8109, 39.6219, 50.4329, 80.4329, 129.6219, 178.8109, 208.8109, 219.6219, 230.4329, 260.4329, 309.6219]],
  ]
  it.each(sripati)('Sripati sandhis row %i (direct algorithm, asserted equal to SE "S")', (i, sandhis) => {
    const row = rows[i]
    if (!row) throw new Error('row')
    const h = bhavaHouses(jdOf(row[3]), geo(row[1], row[2]), S, 'sripati')
    expect(h.fallbackToPorphyry).toBe(false)
    h.sandhis.forEach((c, k) => expect(Math.abs(signedDiff(c, sandhis[k] as number))).toBeLessThan(6e-5))
  })
  it('Sripati hand check #1 (madhya 11, 12)', () => {
    const { madhyas, sandhis } = sripatiBhavas(332.4647, 243.7791)
    expect(madhyas[10]).toBeCloseTo(273.341, 3)
    expect(madhyas[11]).toBeCloseTo(302.9028, 3)
    expect(sandhis[0]).toBeCloseTo(317.6837, 3)
  })
  const placidus: [number, number[]][] = [
    [0, [332.4647, 10.6664, 39.5853, 63.7791, 87.6471, 115.5427, 152.4647, 190.6664, 219.5853, 243.7791, 267.6471, 295.5427]],
    [2, [218.5507, 252.2787, 295.682, 334.5293, 2.2897, 22.421, 38.5507, 72.2787, 115.682, 154.5293, 182.2897, 202.421]],
  ]
  it.each(placidus)('Placidus cusps row %i', (i, cusps) => {
    const row = rows[i]
    if (!row) throw new Error('row')
    const h = bhavaHouses(jdOf(row[3]), geo(row[1], row[2]), S, 'placidus')
    expect(h.fallbackToPorphyry).toBe(false)
    expect(h.madhyas).toBeNull()
    h.sandhis.forEach((c, k) => expect(Math.abs(signedDiff(c, cusps[k] as number))).toBeLessThan(6e-5))
  })
  it('Placidus at Tromsø: SE error flag, Porphyry shown, warning raised (astro-core §5.4)', () => {
    const t = jd(2025, 12, 21, 10, 0)
    const g = geo(69.6492, 18.9553)
    const h = bhavaHouses(t, g, S, 'placidus')
    expect(h.fallbackToPorphyry).toBe(true)
    expect(h.warning).toBe('within polar circle, switched to Porphyry')
    const porph = [23.4054, 34.2164, 45.0274, 55.8384, 105.0274, 154.2164, 203.4054, 214.2164, 225.0274, 235.8384, 285.0274, 334.2164]
    h.sandhis.forEach((c, k) => expect(Math.abs(signedDiff(c, porph[k] as number))).toBeLessThan(6e-5))
    const kp = mergeCalcSettings({ core: { houses: { bhavaSystem: 'placidus' } } })
    const warnings: never[] = []
    const lag = lagnaAndMc(t, g, kp).lagna
    const hr = computeHouses(t, g, kp, { As: lag } as Record<PointId, number>, warnings)
    expect(hr.bhava.fallbackToPorphyry).toBe(true)
    expect((warnings as { code: string; message: string }[])[0]).toMatchObject({
      code: 'HOUSES_POLAR_FALLBACK',
      // Updated (engine cohesion pass, 2026-12-09): was 'Placidus undefined at this latitude — Porphyry shown' (astro-core §5.4)
      message: 'Placidus cusps are not computed beyond the polar circle — Porphyry shown',
    })
    // Porphyry setting itself works everywhere
    expect(bhavaHouses(t, g, S, 'porphyry').fallbackToPorphyry).toBe(false)
  })
  it('whole-sign houses: Lagna Pisces, Sun 256.006011 → house 10; cusps 330, 0, …, 300', () => {
    const t = 2451544.75
    const g = geo(28.6139, 77.209)
    const lagna = lagnaAndMc(t, g, S).lagna
    expect(wholeSignHouse(256.006011, lagna)).toBe(10)
    const hr = computeHouses(t, g, S, { As: lagna, Su: 256.006011 } as Record<PointId, number>, [])
    expect(hr.wholeSign.cuspSigns.map((s) => s * 30)).toEqual([330, 0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300])
    expect(hr.houseOf.Su).toBe(10)
    expect(hr.houseOf.As).toBe(1)
    expect(hr.chalit.system).toBe('sripati')
    expect(hr.chalit.bhavaOf.As).toBe(1)
  })
  it('equalMadhya and bhavaOf (start inclusive, end exclusive)', () => {
    const h = bhavaHouses(2451544.75, geo(28.6139, 77.209), mergeCalcSettings({}), 'equalMadhya' as BhavaSystem)
    expect(h.madhyas?.[0]).toBeCloseTo(332.464682, 6)
    expect(h.sandhis[0]).toBeCloseTo(317.464682, 6)
    const sandhis = h.sandhis
    expect(bhavaOf(sandhis[0] as number, sandhis)).toBe(1)
    expect(bhavaOf(sandhis[1] as number, sandhis)).toBe(2)
    expect(bhavaOf((sandhis[0] as number) - 1e-9, sandhis)).toBe(12)
    expect(bhavaOf(332.464682, sandhis)).toBe(1)
  })
})

describe('astro-core §6.3 sunrise', () => {
  const places = {
    Ujjain: geo(23.1765, 75.7683),
    NewDelhi: geo(28.6139, 77.209),
    Chennai: geo(13.0827, 80.2707),
    Kolkata: geo(22.5726, 88.3639),
    London: geo(51.5072, -0.1276),
    NewYork: geo(40.7128, -74.006),
    Sydney: geo(-33.8688, 151.2093),
    Tromso: geo(69.6492, 18.9553),
  }
  const UPPER = mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } } })
  const CENTRE = mergeCalcSettings({ core: { sunrise: { definition: 'discCentreRefracted' } } })
  // place, date, upper-limb UT [date-shift days, h, m, s], centre +min, hindu +min
  const defRows: [keyof typeof places, number[], number[], number, number][] = [
    ['Ujjain', [2025, 1, 1], [0, 1, 38, 17.44], 1.3, 3.98],
    ['Ujjain', [2025, 3, 21], [0, 1, 0, 5.15], 1.16, 3.59],
    ['Ujjain', [2025, 6, 21], [0, 0, 11, 55.72], 1.27, 3.96],
    ['Ujjain', [2025, 12, 21], [0, 1, 33, 41.1], 1.3, 3.99],
    ['NewDelhi', [2025, 1, 1], [0, 1, 43, 58.22], 1.37, 4.21],
    ['NewDelhi', [2025, 6, 21], [-1, 23, 53, 59.39], 1.35, 4.2],
    ['Chennai', [2025, 3, 21], [0, 0, 42, 29.52], 1.1, 3.39],
    ['London', [2025, 6, 21], [0, 3, 43, 13.82], 2.23, 6.92],
    ['Tromso', [2025, 3, 21], [0, 4, 38, 21.38], 3.07, 9.46],
  ]
  it.each(defRows)('definitions: %s %j', (p, date, up, centre, hindu) => {
    const [y, m, d] = date as [number, number, number]
    const g = places[p]
    const u = sunriseOnCivilDate(y, m, d, g, UPPER)
    const c = sunriseOnCivilDate(y, m, d, g, CENTRE)
    const h = sunriseOnCivilDate(y, m, d, g, S)
    if (u === null || c === null || h === null) throw new Error('no sunrise')
    const [shift, hh, mm, ss] = up as [number, number, number, number]
    const expected = jd(y, m, d + shift, hh, mm, ss)
    expect(Math.abs(u - expected) * 86400).toBeLessThan(0.006)
    expect(Math.abs((c - u) * 1440 - centre)).toBeLessThan(0.0051)
    expect(Math.abs((h - u) * 1440 - hindu)).toBeLessThan(0.0051)
  })
  it('Tromsø 2025-01-01, 06-21, 12-21: NONE (circumpolar) for every definition', () => {
    for (const s of [S, UPPER, CENTRE]) {
      for (const [m, d] of [[1, 1], [6, 21], [12, 21]] as const) {
        expect(sunriseOnCivilDate(2025, m, d, places.Tromso, s)).toBeNull()
      }
    }
    const day = hinduDayAt(jd(2025, 6, 21, 12), places.Tromso, S)
    expect(day.sunrise).toBeNull()
    expect(day.vara).toBeNull()
  })
  it('Drik cross-check New Delhi 2025-01-01 (IST)', () => {
    const g = places.NewDelhi
    const ist = 5.5
    const cases: [CalcSettings, number, number][] = [
      [UPPER, hms(7, 13, 58.2), hms(17, 35, 36.5)],
      [CENTRE, hms(7, 15, 20.7), hms(17, 34, 14.1)],
      [S, hms(7, 18, 10.6), hms(17, 31, 24.2)],
    ]
    for (const [s, rise, set] of cases) {
      const t = sunTimesOnCivilDate(2025, 1, 1, g, s)
      expect(Math.abs(secOfDay(t.sunrise as number, ist) - rise)).toBeLessThan(0.06)
      expect(Math.abs(secOfDay(t.sunset as number, ist) - set)).toBeLessThan(0.06)
    }
  })
  // place, date, offset h, hindu sunrise JD, sunset local, vara
  const hinduRows: [keyof typeof places, number[], number, number, number, number][] = [
    ['Ujjain', [2025, 1, 1], 5.5, 2460676.571019, hms(17, 48, 49.4), 3],
    ['Ujjain', [2025, 6, 21], 5.5, 2460847.511036, hms(19, 11, 35.0), 6],
    ['NewDelhi', [2025, 1, 1], 5.5, 2460676.575123, hms(17, 31, 24.2), 3],
    ['NewDelhi', [2025, 6, 21], 5.5, 2460847.498743, hms(19, 17, 45.5), 6],
    ['Chennai', [2025, 1, 1], 5.5, 2460676.545152, hms(17, 50, 0.5), 3],
    ['Chennai', [2025, 6, 21], 5.5, 2460847.51218, hms(18, 33, 54.8), 6],
    ['Kolkata', [2025, 1, 1], 5.5, 2460676.535171, hms(16, 59, 38.6), 3],
    ['Kolkata', [2025, 6, 21], 5.5, 2460847.476915, hms(18, 19, 56.3), 6],
    ['London', [2025, 1, 1], 0, 2460676.842321, hms(15, 55, 37.9), 3],
    ['London', [2025, 6, 21], 0, 2460847.659826, hms(20, 14, 34.4), 6],
    ['NewYork', [2025, 1, 1], -5, 2460677.017505, hms(16, 34, 32.3), 3],
    ['Sydney', [2025, 1, 1], 10, 2460676.286278, hms(19, 4, 53.0), 3],
    ['Sydney', [2025, 6, 21], 10, 2460847.37816, hms(16, 49, 18.4), 6],
  ]
  it.each(hinduRows)('Hindu sunrise/sunset/vara: %s %j', (p, date, off, srJd, setLocal, vara) => {
    const [y, m, d] = date as [number, number, number]
    const g = places[p]
    const t = sunTimesOnCivilDate(y, m, d, g, S)
    expect(Math.abs((t.sunrise as number) - srJd)).toBeLessThan(6e-7)
    expect(Math.abs(secOfDay(t.sunset as number, off) - setLocal)).toBeLessThan(0.06)
    expect(weekdayAt(t.sunrise as number, g.lon)).toBe(vara)
    expect(t.nextSunrise as number).toBeGreaterThan((t.sunrise as number) + 0.9)
    expect(t.definition).toBe('hinduGeometric')
  })
  it('vara edge: New Delhi 2025-01-01 07:00 IST (before sunrise) → previous sunrise, Tuesday', () => {
    const t = jd(2025, 1, 1, 1, 30)
    const sr = sunriseBefore(t, places.NewDelhi, S)
    expect(Math.abs((sr as number) - 2460675.574938)).toBeLessThan(6e-7)
    expect(Math.abs(secOfDay(sr as number, 0) - hms(1, 47, 54.7))).toBeLessThan(0.06)
    const day = hinduDayAt(t, places.NewDelhi, S)
    expect(day.vara).toBe(2)
    // after sunrise the same civil day is Wednesday
    expect(hinduDayAt(jd(2025, 1, 1, 6, 0), places.NewDelhi, S).vara).toBe(3)
  })
  it('sunriseBefore just after a sunrise returns that sunrise (bit-identical: canonical search, §6.2 RL7)', () => {
    const sr = sunriseOnCivilDate(2025, 1, 1, places.Ujjain, S) as number
    expect(sunriseBefore(sr + 1 / 86400, places.Ujjain, S)).toBe(sr)
    expect(sunriseBefore(sr, places.Ujjain, S)).toBe(sr)
    expect(sunriseBefore(sr - 1 / 86400, places.Ujjain, S)).toBeLessThan(sr - 0.9)
    expect(hinduDayAt(sr + 1 / 86400, places.Ujjain, S).vara).toBe(3)
  })
})

describe('canonical sunrise search (astro-core §6.2 Review log 7)', () => {
  const places = {
    Ujjain: geo(23.1765, 75.7683),
    London: geo(51.5072, -0.1276),
    Sydney: geo(-33.8688, 151.2093),
  }
  it('search start A(n) = (n − 0.75) − lon/360 is 18:00 LMT before day n; w(t) = floor(t + 0.75 + lon/360)', () => {
    const lon = 75.7683
    const n = 2460677 // LMT civil date 2025-01-01
    const a = sunriseSearchStart(n, lon)
    expect(a).toBe(n - 0.75 - lon / 360)
    expect(secOfDay(a, lon / 15)).toBeCloseTo(18 * 3600, 3) // 18:00 LMT on 2024-12-31
    expect(sunriseWindowOf(a, lon)).toBe(n)
    expect(sunriseWindowOf(a - 1e-6, lon)).toBe(n - 1)
  })
  it('raw rise_trans is start-dependent; the canonical sunrise is not', () => {
    const g = places.Sydney
    const sr = canonicalSunrise(2460677, g, S) as number
    const raw = new Set<number>()
    for (let k = 0; k < 200; k++) raw.add(nextSunEvent(sr - 0.05 - k * 0.004, g, S, 'rise') as number)
    expect(raw.size).toBeGreaterThan(1) // SE's own start dependence (why the rule exists)
    for (const r of raw) expect(Math.abs(r - sr) * 86400).toBeLessThan(0.2)
  })
  // (place, date) pairs including high latitudes where the SE post-sunrise quirk bites (Trondheim 63.4°N).
  const days: [GeoPosition, number, number, number][] = [
    [places.Ujjain, 2025, 1, 1],
    [places.London, 2025, 6, 21],
    [places.Sydney, 2025, 6, 21],
    [geo(63.4305, 10.3951), 2025, 6, 21],
    [geo(-55.75, -67.6), 1987, 12, 3],
    [geo(65.9, -150.1), 2040, 5, 10],
  ]
  it.each(days)('every instant of the Hindu day gives bit-identical sun times: %j %d-%d-%d', (g, y, m, d) => {
    for (const s of [S, mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } } })]) {
      const sr = sunriseOnCivilDate(y, m, d, g, s) as number
      const day0 = hinduDayAt(sr, g, s)
      expect(day0.sunrise).toBe(sr)
      expect(day0.nextSunrise).toBe(nextSunriseAfter(sr, g, s))
      const nsr = day0.nextSunrise as number
      expect(nsr - sr).toBeGreaterThan(0.9)
      expect(nsr - sr).toBeLessThan(1.1)
      for (let f = 0.001; f < 1; f += 0.0617) {
        const t = sr + f * (nsr - sr)
        const day = hinduDayAt(t, g, s)
        expect(day.sunrise).toBe(sr)
        expect(day.sunset).toBe(day0.sunset)
        expect(day.nextSunrise).toBe(nsr)
      }
      // the next Hindu day starts exactly at nextSunrise
      expect(sunriseBefore(nsr, g, s)).toBe(nsr)
      expect(sunriseBefore(nsr - 1e-7, g, s)).toBe(sr)
    }
  })
  it('a fixed ΔT (cross-check harness) is scoped: the SE ΔT model is restored, even after a throw', () => {
    const t = 2451545.0
    const auto = sweDeltaTSeconds(t)
    expect(withUserDeltaT(0.001, () => sweDeltaTSeconds(t))).toBeCloseTo(86.4, 9)
    expect(sweDeltaTSeconds(t)).toBe(auto)
    expect(() => withUserDeltaT(0.001, () => { throw new Error('boom') })).toThrow('boom')
    expect(sweDeltaTSeconds(t)).toBe(auto)
    expect(() => withUserDeltaT(Number.NaN, () => 0)).toThrow(EphemerisError)
  })
})

describe('astro-core §7.1 motion', () => {
  it('J2000 positions, latitudes and speeds', () => {
    const rows: [PlanetId, number, number, number, boolean][] = [
      ['Su', 256.515696, 0.000227, 1.019394, false],
      ['Mo', 199.470529, 5.170741, 12.021264, false],
      ['Me', 248.036054, -0.994829, 1.556218, false],
      ['Ve', 217.712566, 2.066349, 1.209003, false],
      ['Ma', 304.11008, -1.067785, 0.775634, false],
      ['Ju', 1.399865, -1.262188, 0.040721, false],
      ['Sa', 16.542441, -2.444855, -0.019985, true],
    ]
    const b = bodyPositions(2451545.0, geo(0, 0), S)
    for (const [id, lon, lat, spd, r] of rows) {
      expect(Math.abs(b[id].lon - lon)).toBeLessThan(6e-7)
      expect(Math.abs(b[id].lat - lat)).toBeLessThan(6e-7)
      expect(Math.abs(b[id].speedLon - spd)).toBeLessThan(6e-7)
      expect(b[id].retrograde).toBe(r)
    }
    expect(Math.abs(b.Ra.lon - 101.187424)).toBeLessThan(6e-7)
    expect(Math.abs(b.Ra.speedLon - -0.052992)).toBeLessThan(6e-7)
    expect(b.Ra.retrograde).toBe(true)
    expect(b.Ke.retrograde).toBe(true)
    const tb = bodyPositions(2451545.0, geo(0, 0), TRUE_NODES)
    expect(Math.abs(tb.Ra.lon - 100.1008)).toBeLessThan(6e-7)
    expect(Math.abs(tb.Ra.speedLon - -0.054779)).toBeLessThan(6e-7)
    // sidereal speed = tropical − ayanamsa rate (≈ 4.02e-5 °/d)
    expect(b.Su.sign).toBe(8)
    expect(b.Su.nakshatra.index).toBe(19)
  })
  // UT parts, Su Mo Ma Me Ju Ve Sa RaMean RaTrue, retrograde flags (planets), true node direct?
  const full: [number[], number[], PlanetId[], boolean][] = [
    [[1900, 1, 1, 0, 0], [257.687988, 249.950959, 261.402369, 236.532397, 218.670572, 283.909067, 245.251435, 236.695934, 237.802977], [], false],
    [[1947, 8, 14, 18, 30], [117.989017, 93.983569, 67.456238, 103.674277, 205.877686, 112.561196, 110.473051, 35.069725, 35.745807], [], false],
    [[1984, 10, 31, 4, 0], [194.272955, 279.912321, 264.812594, 206.89231, 255.0569, 229.639595, 204.10172, 34.780875, 33.97679], [], true],
    [[2000, 1, 1, 0, 0], [256.006011, 193.440082, 303.722266, 247.258603, 1.379926, 217.108207, 16.552661, 101.21392, 100.126456], ['Sa'], false],
    [[2025, 1, 1, 0, 0], [256.607213, 269.707182, 97.711525, 235.66358, 49.009063, 303.505711, 320.317673, 337.290982, 336.670837], ['Ma', 'Ju'], false],
    [[2099, 12, 31, 12, 0], [254.839828, 125.161605, 4.067605, 261.940017, 175.897675, 294.214085, 180.347284, 325.70896, 324.596232], [], false],
  ]
  const order: PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
  // The 1900/2025/2099 rows were generated with pyswisseph 2.10.03, whose ΔT differs from sweph 2.10.04
  // (§4.6 ΔT table: 1900 −1.953 vs −1.944 s, 2025 69.000 vs 69.137 s, 2100 93.182 vs 93.477 s). §8 requires
  // comparisons at the same JD_TT, so those rows are evaluated at jdUt + (ΔT_py − ΔT_swe).
  const pyDeltaT: Record<number, number> = { 1900: -1.953, 2025: 69.0, 2099: 93.182 }
  it.each(full)('full position vector %j', (ut, vals, retro, trueDirect) => {
    const t0 = jd(ut[0] as number, ut[1] as number, ut[2] as number, ut[3] as number, ut[4] as number)
    const py = pyDeltaT[ut[0] as number]
    const t = py === undefined ? t0 : t0 + (py - sweDeltaTSeconds(t0)) / 86400
    const b = bodyPositions(t, geo(0, 0), S)
    order.forEach((id, i) => {
      expect(Math.abs(signedDiff(b[id].lon, vals[i] as number))).toBeLessThan(6e-7)
      expect(b[id].retrograde).toBe(retro.includes(id))
    })
    expect(Math.abs(signedDiff(b.Ra.lon, vals[7] as number))).toBeLessThan(6e-7)
    const noForce = mergeCalcSettings({ core: { nodes: { type: 'true', alwaysRetrograde: false } } })
    const tn = bodyPositions(t, geo(0, 0), noForce)
    expect(Math.abs(signedDiff(tn.Ra.lon, vals[8] as number))).toBeLessThan(6e-7)
    expect(tn.Ra.retrograde).toBe(!trueDirect)
  })
  const stations: [PlanetId, 'R' | 'D', number[], number, number][] = [
    ['Me', 'R', [2024, 4, 1, 22, 13, 42.2], 2460402.42618, 3.0242],
    ['Me', 'D', [2024, 4, 25, 12, 54, 52.8], 2460426.03811, 351.786],
    ['Ve', 'R', [2025, 3, 2, 0, 36, 7.7], 2460736.52509, 346.6267],
    ['Ve', 'D', [2025, 4, 13, 1, 2, 40.9], 2460778.54353, 330.4146],
    ['Ma', 'R', [2024, 12, 6, 23, 28, 15.5], 2460651.47796, 101.9661],
    ['Ma', 'D', [2025, 2, 24, 2, 7, 17.1], 2460730.58839, 82.8064],
    ['Ju', 'R', [2024, 10, 9, 6, 37, 53.2], 2460592.77631, 57.1353],
    ['Ju', 'D', [2025, 2, 4, 9, 53, 53.3], 2460710.91242, 47.0703],
  ]
  it.each(stations)('station %s → %s', (id, kind, ut, jdv, lon) => {
    const target = jd(ut[0] as number, ut[1] as number, ut[2] as number, ut[3] as number, ut[4] as number, ut[5] as number)
    expect(Math.abs(target - jdv)).toBeLessThan(6e-6)
    const st = findStations(id, target - 3, target + 3, S, 1)
    expect(st).toHaveLength(1)
    const t = st[0] as number
    expect(Math.abs(t - target) * 86400).toBeLessThan(1)
    expect(Math.abs(siderealPosition(t, id, S).lon - lon)).toBeLessThan(6e-5)
    const after = siderealPosition(t + 0.5, id, S).speedLon
    expect(kind === 'R' ? after < 0 : after > 0).toBe(true)
    // stationary label (app convention) at the station itself
    expect(bodyPositions(t, geo(0, 0), S)[id].stationary).toBe(true)
  })
})

describe('astro-core §7.2 combustion', () => {
  const comb = (t: number, s: CalcSettings = S): ReturnType<typeof combustion> => {
    const b = bodyPositions(t, geo(0, 0), s)
    return combustion(t, geo(0, 0), b, s, [])
  }
  // UT parts, planet, d, retrograde, combust
  const rows: [number[], PlanetId, number, boolean, boolean][] = [
    [[2024, 4, 11, 0, 0, 0], 'Me', 1.6558, true, true],
    [[2024, 4, 1, 0, 0, 0], 'Me', 15.415, false, false],
    [[2025, 3, 23, 0, 0, 0], 'Ve', 0.076, true, true],
    [[2025, 3, 23, 0, 0, 0], 'Me', 3.3659, true, true],
    [[2025, 3, 23, 0, 0, 0], 'Sa', 9.2082, false, true],
    [[2025, 1, 10, 0, 0, 0], 'Me', 17.7506, false, false],
    [[2025, 1, 10, 0, 0, 0], 'Ma', 171.3471, true, false],
    [[2000, 1, 1, 12, 0, 0], 'Me', 8.4796, false, true],
    [[2000, 1, 1, 12, 0, 0], 'Mo', 57.0452, false, false],
    [[2026, 1, 9, 0, 0, 0], 'Ma', 0.1204, false, true],
    [[2026, 1, 9, 0, 0, 0], 'Ve', 0.5519, false, true],
    [[2026, 1, 9, 0, 0, 0], 'Me', 7.671, false, true],
  ]
  it.each(rows)('%j %s', (ut, id, d, r, c) => {
    const t = jd(ut[0] as number, ut[1] as number, ut[2] as number, ut[3] as number, ut[4] as number, ut[5] as number)
    const b = bodyPositions(t, geo(0, 0), S)
    expect(b[id].retrograde).toBe(r)
    const res = comb(t)
    expect(Math.abs(res[id].distanceDeg - d)).toBeLessThan(6e-5)
    expect(res[id].combust).toBe(c)
    expect(res[id].measure).toBe('longitude')
  })
  // boundary rows: at the listed instant d = orb (not combust); 1 s on the approaching side → combust
  const boundary: [number[], PlanetId, number][] = [
    [[2024, 4, 4, 5, 4, 42.6], 'Me', 12],
    [[2025, 3, 18, 1, 45, 42.5], 'Ve', 8],
    [[2025, 1, 28, 14, 6, 33.1], 'Mo', 12],
  ]
  it.each(boundary)('boundary %j %s (strict <)', (ut, id, orb) => {
    const t = jd(ut[0] as number, ut[1] as number, ut[2] as number, ut[3] as number, ut[4] as number, ut[5] as number)
    const r = comb(t)[id]
    expect(r.orbDeg).toBe(orb)
    expect(Math.abs(r.distanceDeg - orb)).toBeLessThan(2e-4) // instant printed to 0.1 s
    expect(comb(t - 1 / 86400)[id].combust).toBe(false)
    expect(comb(t + 1 / 86400)[id].combust).toBe(true)
  })
  it('Sun, Rahu, Ketu never combust; Saturn orb setting', () => {
    const r = comb(jd(2025, 3, 23))
    for (const id of ['Su', 'Ra', 'Ke'] as PlanetId[]) {
      expect(r[id].combust).toBe(false)
      expect(r[id].orbDeg).toBeNull()
    }
    expect(r.Sa.orbDeg).toBe(15)
    const s16 = mergeCalcSettings({ core: { combustion: { saturnOrb: 16 } } })
    expect(comb(jd(2025, 3, 23), s16).Sa.orbDeg).toBe(16)
    const noRetro = mergeCalcSettings({ core: { combustion: { useRetrogradeOrbs: false } } })
    expect(comb(jd(2024, 4, 11), noRetro).Me.orbDeg).toBe(14)
  })
  it('kalamsha measure runs and falls back to longitude where undefined', () => {
    const k = mergeCalcSettings({ core: { combustion: { measure: 'kalamsha' } } })
    const t = jd(2025, 3, 23)
    const b = bodyPositions(t, geo(28.6, 77.2), k)
    const res = combustion(t, geo(28.6, 77.2), b, k, [])
    expect(res.Ve.measure).toBe('kalamsha')
    expect(res.Ve.distanceDeg).toBeLessThan(10)
    const warnings: { code: string }[] = []
    const polar = combustion(jd(2025, 12, 21), geo(89, 0), bodyPositions(jd(2025, 12, 21), geo(89, 0), k), k, warnings as never[])
    expect(polar.Me.fellBackToLongitude).toBe(true)
    expect(warnings.some((w) => w.code === 'COMBUSTION_KALAMSHA_FALLBACK')).toBe(true)
  })
})

describe('astro-core §7.3 declination and §7.4 planetary-war positions', () => {
  const decl: [number[], PlanetId, number, PlanetId, number][] = [
    [[2020, 12, 21, 18, 20, 37], 'Ju', -20.5137, 'Sa', -20.4143],
    [[2023, 3, 2, 5, 35, 54], 'Ve', 4.2317, 'Ju', 3.7808],
    [[2024, 4, 10, 20, 36, 5], 'Ma', -7.1855, 'Sa', -7.5912],
    [[2024, 3, 21, 23, 9, 30], 'Ve', -8.1181, 'Sa', -8.4147],
  ]
  it.each(decl)('declination %j', (ut, a, da, b, db) => {
    const t = jd(ut[0] as number, ut[1] as number, ut[2] as number, ut[3] as number, ut[4] as number, ut[5] as number)
    expect(Math.abs(equatorialPosition(t, a, S).dec - da)).toBeLessThan(6e-5)
    expect(Math.abs(equatorialPosition(t, b, S).dec - db)).toBeLessThan(6e-5)
    const bp = bodyPositions(t, geo(0, 0), S)
    expect(Math.abs(bp[a].declination - da)).toBeLessThan(6e-5)
  })
  it('declination is independent of the ayanamsa; eclipticPoint ignores latitude', () => {
    const t = jd(2020, 12, 21, 18, 20, 37)
    expect(equatorialPosition(t, 'Ju', withMode('RAMAN')).dec).toBe(equatorialPosition(t, 'Ju', S).dec)
    const ep = mergeCalcSettings({ core: { declination: { mode: 'eclipticPoint' } } })
    const d = equatorialPosition(t, 'Ju', ep).dec
    expect(Math.abs(d - -20.5137)).toBeGreaterThan(0.01) // Jupiter latitude −0.48° matters
    expect(Math.abs(d)).toBeLessThan(23.5)
    // Ketu is the antipode of Rahu
    const ra = equatorialPosition(t, 'Ra', S)
    const ke = equatorialPosition(t, 'Ke', S)
    expect(ke.dec).toBe(-ra.dec)
    expect(Math.abs(signedDiff(ke.ra, ra.ra + 180))).toBeLessThan(1e-12)
  })
  // UT parts, a, λa, βa, b, λb, βb, |Δλ|
  const war: [number[], PlanetId, number, number, PlanetId, number, number, number][] = [
    [[2020, 12, 21, 0], 'Ju', 276.1726, -0.4796, 'Sa', 276.2581, -0.3778, 0.0855],
    [[2023, 3, 2, 0], 'Ve', 347.6827, -0.6284, 'Ju', 347.9153, -1.108, 0.2326],
    [[2023, 3, 2, 0], 'Me', 304.2082, -2.143, 'Sa', 305.1622, -1.2755, 0.954],
    [[2024, 4, 10, 0], 'Ma', 319.8172, -1.2476, 'Sa', 320.393, -1.6874, 0.5758],
    [[2024, 3, 21, 12], 'Ve', 317.6728, -1.3182, 'Sa', 318.1932, -1.6476, 0.5203],
    [[2026, 1, 9, 0], 'Ve', 265.049, -0.7895, 'Ma', 264.6175, -0.9387, 0.4315],
  ]
  it.each(war)('planetary-war positions %j', (ut, a, la, ba, b, lb, bb, sep) => {
    const t = jd(ut[0] as number, ut[1] as number, ut[2] as number, ut[3] as number)
    const pa = siderealPosition(t, a, S)
    const pb = siderealPosition(t, b, S)
    expect(Math.abs(pa.lon - la)).toBeLessThan(6e-5)
    expect(Math.abs(pa.lat - ba)).toBeLessThan(6e-5)
    expect(Math.abs(pb.lon - lb)).toBeLessThan(6e-5)
    expect(Math.abs(pb.lat - bb)).toBeLessThan(6e-5)
    expect(Math.abs(Math.abs(signedDiff(pa.lon, pb.lon)) - sep)).toBeLessThan(1.1e-4)
  })
  it('2000-01-01 00:00: no star-planet pair within 1°', () => {
    const b = bodyPositions(2451544.5, geo(0, 0), S)
    const ids: PlanetId[] = ['Ma', 'Me', 'Ju', 'Ve', 'Sa']
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++)
        expect(Math.abs(signedDiff(b[ids[i] as PlanetId].lon, b[ids[j] as PlanetId].lon))).toBeGreaterThanOrEqual(1)
  })
  const conj: [PlanetId, PlanetId, number[], number][] = [
    ['Ju', 'Sa', [2020, 12, 21, 18, 20, 37.1], 276.3407],
    ['Ve', 'Ju', [2023, 3, 2, 5, 35, 54.3], 347.9677],
    ['Ma', 'Sa', [2024, 4, 10, 20, 36, 5.1], 320.4843],
    ['Ve', 'Sa', [2024, 3, 21, 23, 9, 30.1], 318.2479],
  ]
  it.each(conj)('exact conjunction %s–%s', (a, b, ut, lon) => {
    const target = jd(ut[0] as number, ut[1] as number, ut[2] as number, ut[3] as number, ut[4] as number, ut[5] as number)
    const roots = findConjunctions(a, b, target - 1, target + 1, S)
    expect(roots).toHaveLength(1)
    const t = roots[0] as number
    expect(Math.abs(t - target) * 86400).toBeLessThan(0.6)
    expect(Math.abs(siderealPosition(t, a, S).lon - lon)).toBeLessThan(6e-5)
  })
  it('Jupiter–Saturn conjunction latitudes (β −0.4803 / −0.3785)', () => {
    const t = jd(2020, 12, 21, 18, 20, 37.1)
    expect(Math.abs(siderealPosition(t, 'Ju', S).lat - -0.4803)).toBeLessThan(6e-5)
    expect(Math.abs(siderealPosition(t, 'Sa', S).lat - -0.3785)).toBeLessThan(6e-5)
  })
})

describe('topocentric option (astro-core §2.1)', () => {
  it('moves the Moon by up to ~1° and is off by default', () => {
    const topo = mergeCalcSettings({ core: { positions: { topocentric: true } } })
    const g = geo(28.6139, 77.209)
    const a = siderealPosition(2451545.0, 'Mo', S, g).lon
    const b = siderealPosition(2451545.0, 'Mo', topo, g).lon
    expect(Math.abs(signedDiff(a, b))).toBeGreaterThan(0.01)
    expect(Math.abs(signedDiff(a, b))).toBeLessThan(1.1)
    expect(siderealPosition(2451545.0, 'Mo', S).lon).toBe(a)
  })
})

describe('ephemerisRange() (astro-core §1.3.1)', () => {
  const BUNDLED = {
    blocks: [18],
    nominalJdTt: [2378496.5, 2597641.5],
    jdUtMin: 2378496.548,
    jdUtMax: 2597641.493,
    civilMin: { year: 1800, month: 2, day: 1 },
    civilMax: { year: 2399, month: 11, day: 30 },
  }
  it('the bundled files give the §1.3 values; the renderer static copies (constants/time.ts) equal them', () => {
    const r = ephemerisRange()
    expect(r).toEqual(BUNDLED)
    expect([r.jdUtMin, r.jdUtMax]).toEqual([JD_UT_MIN, JD_UT_MAX])
    expect(r.civilMin).toEqual(CIVIL_DATE_MIN)
    expect(r.civilMax).toEqual(CIVIL_DATE_MAX)
    expect([Object.isFrozen(r), Object.isFrozen(r.blocks), Object.isFrozen(r.nominalJdTt), Object.isFrozen(r.civilMin)]).toEqual([true, true, true, true])
    expect(ephemerisRange()).toBe(r) // computed once per path
    // the range checks read it (inclusive ends)
    expect(() => assertJdUtInRange(r.jdUtMin)).not.toThrow()
    expect(() => assertJdUtInRange(r.jdUtMax)).not.toThrow()
    expect(() => assertJdUtInRange(r.jdUtMax + 1e-6)).toThrow(/2399-12-31 23:49 UT/)
  })
  it('reflects the files present: a block counts only with both files, and block 18 is required', () => {
    const dir = mkdtempSync(join(tmpdir(), 'jyotish-ephe-'))
    const half = mkdtempSync(join(tmpdir(), 'jyotish-ephe-half-'))
    try {
      for (const f of ['sepl_18.se1', 'semo_18.se1']) symlinkSync(join(EPHE, f), join(dir, f))
      writeFileSync(join(dir, 'semo_12.se1'), '') // sepl_12.se1 is missing: block 12 is not present
      initEphemeris(dir)
      expect(ephemerisRange()).toEqual(BUNDLED)
      expect(siderealPosition(2451545.0, 'Su', S).lon).toBeCloseTo(256.515696, 6)
      symlinkSync(join(EPHE, 'sepl_18.se1'), join(half, 'sepl_18.se1'))
      let err: unknown = null
      try {
        initEphemeris(half)
      } catch (e) {
        err = e
      }
      expect(err).toBeInstanceOf(EphemerisError)
      expect((err as EphemerisError).code).toBe('EPHEMERIS_FILE')
      expect((err as Error).message).toContain(half)
      expect((err as Error).message).toContain('semo_18.se1')
      expect((err as Error).message).not.toContain('sepl_18.se1')
      expect(() => ephemerisRange()).toThrow(EphemerisError) // a failed init leaves no stale range
    } finally {
      initEphemeris(EPHE)
      for (const d of [dir, half]) rmSync(d, { recursive: true, force: true }) // removes the symlinks, not their targets
    }
    expect(ephemerisRange()).toEqual(BUNDLED)
  })
  it('throws INTERNAL before initEphemeris', async () => {
    vi.resetModules()
    const fresh = await import('@engine/ephemeris')
    let err: unknown = null
    try {
      fresh.ephemerisRange()
    } catch (e) {
      err = e
    }
    expect((err as EphemerisError | null)?.code).toBe('INTERNAL')
  })
  it('pre-1800 instants are rejected, never computed with Moshier (no pre-1800 files bundled)', () => {
    expect(() => siderealPosition(jd(1250, 3, 1), 'Su', S)).toThrow(/outside the ephemeris range/)
    expect(() => bodyPositions(jd(1799, 12, 31), geo(0, 0), S)).toThrow(EphemerisError)
  })
})

describe('astro-core §2.7 planet-table fields', () => {
  it('every graha has finite lat, speedLon, speedLat, distanceAu; the nodes lat and speedLat are exactly +0', () => {
    const topo = mergeCalcSettings({ core: { positions: { topocentric: true } } })
    for (const s of [S, TRUE_NODES, topo]) {
      for (let t = 2378600.5; t < 2597000; t += 21913.37) {
        const b = bodyPositions(t, geo(51.5, -0.13), s)
        for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) {
          for (const k of ['lat', 'speedLon', 'speedLat', 'distanceAu'] as const) expect(Number.isFinite(b[p][k]), `${p}.${k}`).toBe(true)
        }
        for (const x of [b.Ra.lat, b.Ke.lat, b.Ra.speedLat, b.Ke.speedLat]) expect(Object.is(x, 0)).toBe(true)
        expect(b.Ke.lon).toBe(norm(b.Ra.lon + 180))
        expect(b.Ke.speedLon).toBe(b.Ra.speedLon)
        expect(b.Ke.distanceAu).toBe(b.Ra.distanceAu)
        expect(b.Su.lat).not.toBe(0) // the Sun's latitude is kept as SE returns it (EMB offset)
      }
    }
  })
})

describe("astro-core §2.8 the Moon's phase", () => {
  it('only the Moon carries it; frame echoes positions.topocentric', () => {
    const g = geo(28.6139, 77.209)
    const b = bodyPositions(2460703.5, g, S)
    for (const p of ['Su', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) expect('phase' in b[p], p).toBe(false)
    expect(b.Mo.phase.frame).toBe('geocentric')
    expect(b.Mo.phase.elongationDeg).toBe(norm(b.Mo.lon - b.Su.lon))
    const topo = bodyPositions(2460703.5, g, mergeCalcSettings({ core: { positions: { topocentric: true } } }))
    expect(topo.Mo.phase.frame).toBe('topocentric')
    expect(topo.Mo.phase.illuminatedFraction).not.toBe(b.Mo.phase.illuminatedFraction)
  })
  it('the formula: conjunction k = 0, opposition k = 1, quadrature; half-open waxing boundary (0° waxing, 180° waning)', () => {
    const sun = { lon: 10, lat: 0, distanceAu: 1 }
    const at = (lon: number, lat = 0): ReturnType<typeof moonPhase> => moonPhase(sun, { lon, lat, distanceAu: 0.00257 }, 'geocentric')
    const nm = at(10)
    expect([nm.waxing, nm.elongationDeg, nm.frame]).toEqual([true, 0, 'geocentric'])
    expect(nm.illuminatedFraction).toBeLessThan(1e-12)
    expect(Math.abs(nm.phaseAngleDeg - 180)).toBeLessThan(1e-9)
    const full = at(190)
    expect(full.waxing).toBe(false)
    expect(full.elongationDeg).toBe(180)
    expect(1 - full.illuminatedFraction).toBeLessThan(1e-12)
    expect(full.phaseAngleDeg).toBeLessThan(1e-9)
    // the elongation (longitude only) decides waxing; the 3-D angle ψ (with latitude) decides k
    const fullHigh = at(190, 5)
    expect(fullHigh.waxing).toBe(false)
    expect(fullHigh.illuminatedFraction).toBeLessThan(1)
    expect(fullHigh.illuminatedFraction).toBeGreaterThan(0.99)
    // first quarter: ψ = 90°, i = 90° − asin-sized parallax term; k just above 1/2
    const q = at(100)
    expect(q.waxing).toBe(true)
    expect(q.illuminatedFraction).toBeGreaterThan(0.5)
    expect(q.illuminatedFraction).toBeLessThan(0.502)
    expect(at(359.999).waxing).toBe(false)
    expect(at(189.999).waxing).toBe(true)
  })
})

describe('astro-core §6.5 moonrise and moonset', () => {
  const DELHI = geo(28.6139, 77.209)
  const t0 = jd(2025, 1, 1)
  it('moonEventsBetween needs t0 < t1 and a span of at most 32 d', () => {
    expect(MOON_EVENTS_MAX_SPAN_DAYS).toBe(32)
    expect(() => moonEventsBetween(t0, t0, DELHI, S)).toThrow(RangeError)
    expect(() => moonEventsBetween(t0 + 1, t0, DELHI, S)).toThrow(RangeError)
    expect(() => moonEventsBetween(t0, t0 + 32.001, DELHI, S)).toThrow(RangeError)
    expect(() => moonEventsBetween(t0, Number.NaN, DELHI, S)).toThrow(RangeError)
    expect(() => moonEventsBetween(t0, t0 + 32, DELHI, S)).not.toThrow()
  })
  it('a month at New Delhi: rises and sets alternate, ascending; chunked queries give the same events (canonical)', () => {
    for (const s of [S, mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } } })]) {
      const all = moonEventsBetween(t0, t0 + 30, DELHI, s)
      expect(all.length).toBeGreaterThanOrEqual(56)
      expect(all.length).toBeLessThanOrEqual(60)
      for (let i = 1; i < all.length; i++) {
        const [a, b] = [all[i - 1], all[i]] as [{ kind: string; jdUt: number }, { kind: string; jdUt: number }]
        expect(b.jdUt).toBeGreaterThan(a.jdUt + 10 / 1440)
        expect(b.kind).not.toBe(a.kind)
      }
      const chunks: typeof all = []
      for (let d = 0; d < 30; d += 3.7) chunks.push(...moonEventsBetween(t0 + d, Math.min(t0 + d + 3.7, t0 + 30), DELHI, s))
      expect(chunks).toEqual(all)
    }
  })
  it('half-open ends and nextMoonEvent at the event; independent of the query instant', () => {
    const [e] = moonEventsBetween(t0, t0 + 1, DELHI, S)
    if (e === undefined) throw new Error('no event')
    expect(moonEventsBetween(e.jdUt, e.jdUt + 0.5, DELHI, S)[0]).toEqual(e) // an event at t0 belongs to the span
    expect(moonEventsBetween(e.jdUt - 0.5, e.jdUt, DELHI, S).some((x) => x.jdUt === e.jdUt)).toBe(false) // ... not at t1
    expect(nextMoonEvent(e.jdUt, DELHI, S, e.kind)).toBe(e.jdUt)
    for (let k = 1; k <= 40; k++) expect(nextMoonEvent(e.jdUt - k * 0.0227, DELHI, S, e.kind)).toBe(e.jdUt)
    expect(nextMoonEvent(e.jdUt + 1e-9, DELHI, S, e.kind)).toBeGreaterThan(e.jdUt + 0.9)
  })
})
