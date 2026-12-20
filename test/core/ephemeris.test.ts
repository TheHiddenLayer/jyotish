import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import {
  azalt,
  calc_ut,
  constants as SE,
  fixstar2_ut,
  get_ayanamsa_ex,
  get_ayanamsa_ex_ut,
  houses_ex2,
  refrac_extended,
  rise_trans,
  rise_trans_true_hor,
  set_topo,
} from 'sweph'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { AyanamsaMode, BhavaSystem, CalcSettings, GeoPosition, MoonEvent, MoonEventKind, PlanetId, PointId } from '@shared/types'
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
  siderealLongitude,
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
    // C1 (astro-core §2.2.1): the star-anchored rows without the Sun's light deflection of their star.
    ['TRUE_CITRA', [22.449596567, 23.141361086, 23.836081331, 24.189038579]],
    ['KRISHNAMURTI', [22.368520757, 23.060955194, 23.75635118, 24.10954585]],
    ['KRISHNAMURTI_VP291', [22.388651176, 23.081083124, 23.776476124, 24.129669117]],
    ['RAMAN', [21.019071757, 21.711506194, 22.40690218, 22.76009685]],
    ['YUKTESHWAR', [21.087083744, 21.779518182, 22.474914167, 22.828108837]],
    ['TRUE_PUSHYA', [21.334223767, 22.02722039, 22.723178701, 23.076704467]],
    ['TRUE_REVATI', [18.650139833, 19.344247225, 20.041321815, 20.395253961]],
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
    ['TRUE_CITRA', [22.444753936, 23.142278654, 23.839951069, 24.18898354]], // C1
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
    // C1 (§2.2.1 (6)): Spica's place minus the ayanāṃśa without the Sun's deflection of the reference star; under
    // TRUE_CITRA that is 180° plus Spica's own deflection.
    ['TRUE_CITRA', [`179°59'59.9949"`, `179°59'59.9948"`, `179°59'59.9947"`, `179°59'59.9948"`]],
    ['KRISHNAMURTI', [`180°04'51.8678"`, `180°04'49.4560"`, `180°04'47.0232"`, `180°04'46.1686"`]],
    ['KRISHNAMURTI_VP291', [`180°03'39.3983"`, `180°03'36.9954"`, `180°03'34.5734"`, `180°03'33.7248"`]],
    ['RAMAN', [`181°25'49.8842"`, `181°25'47.4724"`, `181°25'45.0396"`, `181°25'44.1850"`]],
    ['YUKTESHWAR', [`181°21'45.0410"`, `181°21'42.6292"`, `181°21'40.1965"`, `181°21'39.3418"`]],
    ['TRUE_PUSHYA', [`181°06'55.3369"`, `181°06'50.9013"`, `181°06'46.4442"`, `181°06'44.3976"`]],
  ]
  it.each(spicaRows)('Spica sidereal longitude, %s', (mode, vals) => {
    const s = withMode(mode)
    vals.forEach((v, i) => expect(arcsec(fixedStarSiderealLongitude('Spica', dates[i] as number, s), dms(v))).toBeLessThan(6e-5))
  })
})

/**
 * astro-core §2.2.1 (Port-C ruling C1), checked against SE called directly with the spec's flags and arithmetic. The
 * engine sets the sidereal mode (and the observer) in each call; the direct calls that follow it use that SE state.
 */
describe('astro-core §2.2.1 the star-anchored ayanāṃśas leave out the Sun’s deflection of their star (Port-C ruling C1)', () => {
  const STAR_MODES: AyanamsaMode[] = ['TRUE_CITRA', 'TRUE_REVATI', 'TRUE_PUSHYA']
  const OTHER_MODES = (Object.keys(AYANAMSA_SE_ID) as AyanamsaMode[]).filter((m) => !STAR_MODES.includes(m))
  const H = 2 ** -10 // §2.2.1 (3)
  const SE_IPL: Record<Exclude<PlanetId, 'Ke'>, number> = { Su: SE.SE_SUN, Mo: SE.SE_MOON, Ma: SE.SE_MARS, Me: SE.SE_MERCURY, Ju: SE.SE_JUPITER, Ve: SE.SE_VENUS, Sa: SE.SE_SATURN, Ra: SE.SE_MEAN_NODE }
  const BODIES: Exclude<PlanetId, 'Ke'>[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra']
  const NOGDEFL = SE.SEFLG_SWIEPH | SE.SEFLG_NOGDEFL
  /** §2.2.1 (2), under the mode the engine set last. */
  const M = (t: number): number => get_ayanamsa_ex_ut(t, NOGDEFL | SE.SEFLG_NONUT).data
  /** §2.2.1 (3). */
  const rate = (t: number): number => {
    const { jdUtMin, jdUtMax } = ephemerisRange()
    const lo = Math.max(t - H, jdUtMin)
    const hi = Math.min(t + H, jdUtMax)
    return (M(hi) - M(lo)) / (hi - lo)
  }
  // 1900, J2000, the δ Cnc passage of 2026 and the Sun 0.08° from δ Cnc in 2090 (IR-GO F4), 1986's ζ Psc passage
  const INSTANTS = [2415020.5, 2451545.0, 2461253.815, 2484630.3, 2446530.34]

  it('(1), (2): every ayanāṃśa call takes SEFLG_NOGDEFL under the three modes and SE’s own flags under every other mode, bit for bit', () => {
    expect(OTHER_MODES).toHaveLength(Object.keys(AYANAMSA_SE_ID).length - 3)
    for (const mode of [...STAR_MODES, ...OTHER_MODES]) {
      const s = withMode(mode)
      const extra = STAR_MODES.includes(mode) ? SE.SEFLG_NOGDEFL : 0
      for (const t of INSTANTS) {
        const at = `${mode} ${t}`
        const tr = trueAyanamsaUt(t, s)
        expect(tr, at).toBe(get_ayanamsa_ex_ut(t, SE.SEFLG_SWIEPH | extra).data)
        expect(meanAyanamsaUt(t, s), at).toBe(get_ayanamsa_ex_ut(t, SE.SEFLG_SWIEPH | extra | SE.SEFLG_NONUT).data)
        expect(ayanamsaTt(t, s, 'true'), at).toBe(get_ayanamsa_ex(t, SE.SEFLG_SWIEPH | extra).data)
        expect(ayanamsaTt(t, s, 'mean'), at).toBe(get_ayanamsa_ex(t, SE.SEFLG_SWIEPH | extra | SE.SEFLG_NONUT).data)
        const v = ayanamsaValue(t, s)
        expect([v.trueDeg, v.displayDeg], at).toEqual([tr, tr])
      }
    }
  })

  it('SE honours the flag: at JD 2484630.30 SE’s TRUE_PUSHYA value minus (1) is −2.60″; on 1 January 2000 the three differ from SE’s by under 0.01″', () => {
    const s = withMode('TRUE_PUSHYA')
    const one = trueAyanamsaUt(2484630.3, s)
    expect((get_ayanamsa_ex_ut(2484630.3, SE.SEFLG_SWIEPH).data - one) * 3600).toBeCloseTo(-2.6, 2)
    for (const mode of STAR_MODES) {
      const c1 = trueAyanamsaUt(2451544.5, withMode(mode))
      const se = get_ayanamsa_ex_ut(2451544.5, SE.SEFLG_SWIEPH).data
      expect(Math.abs(c1 - se) * 3600, mode).toBeGreaterThan(5e-4)
      expect(Math.abs(c1 - se) * 3600, mode).toBeLessThan(0.01)
    }
  })

  it('(4): a position is the mean-equinox call minus (2), its speed minus (2)’s rate, bit for bit; geocentric and topocentric, mean and true nodes; Ketu from Rāhu', () => {
    const delhi: GeoPosition = { lat: 28.6139, lon: 77.209, elevation: 216 }
    for (const mode of STAR_MODES) {
      for (const [nodes, topocentric] of [['mean', false], ['true', false], ['mean', true]] as const) {
        const s = mergeCalcSettings({ core: { ayanamsa: { mode }, nodes: { type: nodes }, positions: { topocentric } } })
        for (const t of INSTANTS) {
          for (const b of BODIES) {
            const at = `${mode} ${nodes} ${topocentric ? 'topo' : 'geo'} ${t} ${b}`
            const p = siderealPosition(t, b, s, delhi)
            const ipl = b === 'Ra' && nodes === 'true' ? SE.SE_TRUE_NODE : SE_IPL[b]
            const r = calc_ut(t, ipl, SE.SEFLG_SWIEPH | SE.SEFLG_SPEED | SE.SEFLG_NONUT | (topocentric ? SE.SEFLG_TOPOCTR : 0))
            const d = r.data as number[]
            expect(p.lon, at).toBe(norm((d[0] as number) - M(t)))
            expect(p.speedLon, at).toBe((d[3] as number) - rate(t))
            expect([p.distanceAu, p.speedDistAu, p.flag], at).toEqual([d[2], d[5], r.flag])
            expect([p.lat, p.speedLat], at).toEqual(b === 'Ra' ? [0, 0] : [d[1], d[4]])
          }
          const ra = siderealPosition(t, 'Ra', s, delhi)
          const ke = siderealPosition(t, 'Ke', s, delhi)
          expect([ke.lon, ke.speedLon], `${mode} Ke ${t}`).toEqual([norm(ra.lon + 180), ra.speedLon])
        }
      }
    }
  })

  it('(4), IR-PA3 R15, IR-GO R21: positions, longitudes alone and the star’s longitude are SE’s in any order of modes and instants (the memo’s call counts: ephemeris-ayanamsa-memo.test.ts)', () => {
    const order: [AyanamsaMode, number][] = []
    for (const t of [...INSTANTS, INSTANTS[0] as number, INSTANTS[2] as number]) for (const mode of [...STAR_MODES, 'TRUE_PUSHYA' as const]) order.push([mode, t])
    for (const [mode, t] of order) {
      const s = withMode(mode)
      const at = `${mode} ${t}`
      const sa = calc_ut(t, SE.SE_SATURN, SE.SEFLG_SWIEPH | SE.SEFLG_SPEED | SE.SEFLG_NONUT).data as number[]
      expect(siderealLongitude(t, 'Sa', s), at).toBe(norm((sa[0] as number) - M(t)))
      expect(siderealPosition(t, 'Sa', s).speedLon, at).toBe((sa[3] as number) - rate(t))
      expect(siderealLongitude(t, 'Ke', s), at).toBe(norm(siderealLongitude(t, 'Ra', s) + 180))
      const spica = fixstar2_ut('Spica', t, SE.SEFLG_SWIEPH | SE.SEFLG_NONUT).data as number[]
      expect(fixedStarSiderealLongitude('Spica', t, s), at).toBe(norm((spica[0] as number) - M(t)))
      expect(siderealLongitude(t, 'Mo', s), at).toBe(siderealPosition(t, 'Mo', s).lon)
    }
  })

  it('(3): the rate is the central difference inside the range and one-sided at its ends, never evaluated outside it', () => {
    const { jdUtMin, jdUtMax } = ephemerisRange()
    const s = withMode('TRUE_PUSHYA')
    const v = (t: number): number => calc_ut(t, SE.SE_SATURN, SE.SEFLG_SWIEPH | SE.SEFLG_SPEED | SE.SEFLG_NONUT).data[3] as number
    let p = siderealPosition(jdUtMin, 'Sa', s)
    expect(p.speedLon).toBe(v(jdUtMin) - (M(jdUtMin + H) - M(jdUtMin)) / H)
    p = siderealPosition(jdUtMax, 'Sa', s)
    expect(p.speedLon).toBe(v(jdUtMax) - (M(jdUtMax) - M(jdUtMax - H)) / H)
    p = siderealPosition(2451545.0, 'Sa', s)
    expect(p.speedLon).toBe(v(2451545.0) - (M(2451545.0 + H) - M(2451545.0 - H)) / (2 * H))
  })

  it('every other mode: positions, Lagna and houses are SE’s SEFLG_SIDEREAL values, bit for bit', () => {
    for (const mode of OTHER_MODES) {
      const s = withMode(mode)
      for (const t of INSTANTS) {
        for (const b of BODIES) {
          const p = siderealPosition(t, b, s)
          const d = calc_ut(t, SE_IPL[b], SE.SEFLG_SWIEPH | SE.SEFLG_SPEED | SE.SEFLG_SIDEREAL).data as number[]
          expect([p.lon, p.speedLon, p.distanceAu], `${mode} ${t} ${b}`).toEqual([norm(d[0] as number), d[3], d[2]])
        }
        const g = geo(51.5, -0.12)
        const h = lagnaAndMc(t, g, s)
        const r = houses_ex2(t, SE.SEFLG_SIDEREAL, g.lat, g.lon, 'P')
        expect([h.lagna, h.mc], `${mode} ${t}`).toEqual([norm(r.data.points[0] as number), norm(r.data.points[1] as number)])
        expect(bhavaHouses(t, g, s, 'placidus').sandhis, `${mode} ${t}`).toEqual((r.data.houses as number[]).slice(0, 12).map(norm))
      }
    }
  })

  it('(5): Lagna, MC and cusps are the tropical call minus (1), bit for bit, which is SE’s houses_ex2(SIDEREAL | NOGDEFL)', () => {
    const places = [geo(28.6139, 77.209), geo(-33.87, 151.21), geo(64.13, -21.94)]
    for (const mode of STAR_MODES) {
      const s = withMode(mode)
      for (const t of INSTANTS) {
        for (const g of places) {
          const at = `${mode} ${t} ${g.lat}`
          const h = lagnaAndMc(t, g, s)
          const A = trueAyanamsaUt(t, s)
          const trop = houses_ex2(t, 0, g.lat, g.lon, 'P')
          const pts = trop.data.points as number[]
          expect([h.lagna, h.mc, h.armc], at).toEqual([norm((pts[0] as number) - A), norm((pts[1] as number) - A), norm(pts[2] as number)])
          const cusps = bhavaHouses(t, g, s, 'placidus').sandhis
          expect(cusps, at).toEqual((trop.data.houses as number[]).slice(0, 12).map((c) => norm(c - A)))
          const se = houses_ex2(t, SE.SEFLG_SIDEREAL | SE.SEFLG_NOGDEFL, g.lat, g.lon, 'P')
          expect([h.lagna, h.mc, ...cusps], at).toEqual([se.data.points[0], se.data.points[1], ...(se.data.houses as number[]).slice(0, 12)])
        }
      }
    }
  })

  it('the speed departs from the derivative of the longitude exactly as SE’s own sidereal speed does under LAHIRI (to 5e-9 °/d; a fourth-order difference over 2^-6 d)', () => {
    const D = 2 ** -6
    const departure = (s: CalcSettings, b: PlanetId, t: number): number => {
      const L = (u: number): number => siderealPosition(u, b, s).lon
      const d = (8 * signedDiff(L(t + D), L(t - D)) - signedDiff(L(t + 2 * D), L(t - 2 * D))) / (12 * D)
      return siderealPosition(t, b, s).speedLon - d
    }
    for (const mode of STAR_MODES) {
      for (const nodes of ['mean', 'true'] as const) {
        const s = mergeCalcSettings({ core: { ayanamsa: { mode }, nodes: { type: nodes } } })
        const lahiri = mergeCalcSettings({ core: { nodes: { type: nodes } } })
        for (const t of [2415020.5, 2433282.5, 2451545.0, 2461253.815, 2484630.3, 2446530.34, 2560000.25]) {
          for (const b of ['Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Ra'] as const) {
            expect(Math.abs(departure(s, b, t) - departure(lahiri, b, t)), `${mode} ${nodes} ${t} ${b}`).toBeLessThan(5e-9)
          }
        }
      }
    }
  })

  it('no reversal from the deflection (IR-GO F5): Saturn 1997 under TRUE_PUSHYA turns once near the passage of δ Cnc, at its station against the stars; SE’s own speed turns five times', () => {
    const s = withMode('TRUE_PUSHYA')
    const tc = 2450661.38
    const c1: number[] = []
    const se: number[] = []
    let prev: [number, number] | null = null
    for (let k = -1500; k <= 1500; k++) {
      const t = tc + k * 0.002
      const w = siderealPosition(t, 'Sa', s).speedLon
      const v = calc_ut(t, SE.SE_SATURN, SE.SEFLG_SWIEPH | SE.SEFLG_SPEED | SE.SEFLG_SIDEREAL).data[3] as number
      if (prev !== null) {
        if (prev[0] >= 0 !== w >= 0) c1.push(t)
        if (prev[1] >= 0 !== v >= 0) se.push(t)
      }
      prev = [w, v]
    }
    expect(se).toHaveLength(5)
    expect(c1).toHaveLength(1)
    // F5: the deflection-free station 1997-08-01 16:16 UT (sampled every 0.002 d: ±3 min); LAHIRI 16:15
    expect(Math.abs((c1[0] as number) - jd(1997, 8, 1, 16, 16)) * 1440).toBeLessThan(4)
  })

  it('smoothness (§2.2.1; transits §3.2): around the 2026 passage of δ Cnc the second derivative of (1) stays below 5e-5 °/d², SE’s exceeds 1e-2', () => {
    const s = withMode('TRUE_PUSHYA')
    const d = 1 / 64
    const second = (A: (t: number) => number, t: number): number => (A(t + d) - 2 * A(t) + A(t - d)) / (d * d)
    const c1 = (t: number): number => trueAyanamsaUt(t, s)
    const own = (t: number): number => get_ayanamsa_ex_ut(t, SE.SEFLG_SWIEPH).data
    let maxC1 = 0
    let maxSe = 0
    for (let t = 2461253.815 - 1.5; t <= 2461253.815 + 1.5; t += 0.01) {
      maxC1 = Math.max(maxC1, Math.abs(second(c1, t)))
      maxSe = Math.max(maxSe, Math.abs(second(own, t)))
    }
    expect(maxC1).toBeLessThan(5e-5)
    expect(maxSe).toBeGreaterThan(1e-2)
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
  /**
   * §6.3's vectors are pyswisseph 2.10.03's, under its own ΔT: its `deltat_ex(jd, FLG_SWIEPH)` at 0h UT of each date
   * (COMPUTED, $SCRATCH/port/c/c1-w3r3/py/dt63.py). The engine's SE 2.10.04 takes a ΔT 0.13 to 0.15 s larger in 2025, which
   * can move an event by one of SE's halvings, 13.7 ms. Each row is checked under pyswisseph's ΔT to half its last
   * digit, and under the engine's own ΔT within one halving of that.
   */
  const PYSWISSEPH_DELTA_T: Record<string, number> = {
    '2025-1-1': 7.986088169075411e-4,
    '2025-3-21': 7.983658397617534e-4,
    '2025-6-21': 7.980781219891027e-4,
    '2025-12-21': 7.974881134887668e-4,
  }
  /** One of SE's halvings of a 2-h step (7200 s / 2^19 = 13.73 ms) and the last bit of a JD (40 µs), in seconds. */
  const HALVING_S = 0.014
  const bothDeltaT = <T>(y: number, m: number, d: number, fn: () => T): { table: T; own: T } => {
    const dt = PYSWISSEPH_DELTA_T[`${y}-${m}-${d}`]
    if (dt === undefined) throw new Error(`no pyswisseph ΔT for ${y}-${m}-${d}`)
    return { table: withUserDeltaT(dt, fn), own: fn() }
  }
  // place, date, upper-limb UT [date-shift days, h, m, s], centre +min, hindu +min (§6.3: SE's slow search, C51)
  const defRows: [keyof typeof places, number[], number[], number, number][] = [
    ['Ujjain', [2025, 1, 1], [0, 1, 38, 17.44], 1.3, 3.98],
    ['Ujjain', [2025, 3, 21], [0, 1, 0, 5.14], 1.16, 3.59],
    ['Ujjain', [2025, 6, 21], [0, 0, 11, 55.71], 1.27, 3.96],
    ['Ujjain', [2025, 12, 21], [0, 1, 33, 41.09], 1.3, 3.99],
    ['NewDelhi', [2025, 1, 1], [0, 1, 43, 58.22], 1.37, 4.21],
    ['NewDelhi', [2025, 6, 21], [-1, 23, 53, 59.38], 1.35, 4.2],
    ['Chennai', [2025, 3, 21], [0, 0, 42, 29.52], 1.1, 3.39],
    ['London', [2025, 6, 21], [0, 3, 43, 13.78], 2.23, 6.92],
    ['Tromso', [2025, 3, 21], [0, 4, 38, 21.38], 3.07, 9.46],
  ]
  it.each(defRows)('definitions: %s %j', (p, date, up, centre, hindu) => {
    const [y, m, d] = date as [number, number, number]
    const g = places[p]
    const runs = bothDeltaT(y, m, d, () => [UPPER, CENTRE, S].map((s) => sunriseOnCivilDate(y, m, d, g, s)))
    const [shift, hh, mm, ss] = up as [number, number, number, number]
    const expected = jd(y, m, d + shift, hh, mm, ss)
    const [u, c, h] = runs.table as [number, number, number]
    expect(Math.abs(u - expected) * 86400).toBeLessThan(0.005)
    expect(Math.abs((c - u) * 1440 - centre)).toBeLessThan(0.005)
    expect(Math.abs((h - u) * 1440 - hindu)).toBeLessThan(0.005)
    runs.own.forEach((x, i) => expect(Math.abs((x as number) - (runs.table[i] as number)) * 86400).toBeLessThanOrEqual(HALVING_S))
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
      [UPPER, hms(7, 13, 58.2), hms(17, 35, 36.6)],
      [CENTRE, hms(7, 15, 20.7), hms(17, 34, 14.1)],
      [S, hms(7, 18, 10.6), hms(17, 31, 24.2)],
    ]
    for (const [s, rise, set] of cases) {
      const runs = bothDeltaT(2025, 1, 1, () => sunTimesOnCivilDate(2025, 1, 1, g, s))
      const t = runs.table
      // §6.3 gives each to 0.1 s: within half of it
      expect(Math.abs(secOfDay(t.sunrise as number, ist) - rise)).toBeLessThan(0.05)
      expect(Math.abs(secOfDay(t.sunset as number, ist) - set)).toBeLessThan(0.05)
      expect(Math.abs((runs.own.sunrise as number) - (t.sunrise as number)) * 86400).toBeLessThanOrEqual(HALVING_S)
      expect(Math.abs((runs.own.sunset as number) - (t.sunset as number)) * 86400).toBeLessThanOrEqual(HALVING_S)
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
    const runs = bothDeltaT(y, m, d, () => sunTimesOnCivilDate(y, m, d, g, S))
    const t = runs.table
    expect(Math.abs((t.sunrise as number) - srJd)).toBeLessThan(5e-7)
    expect(Math.abs(secOfDay(t.sunset as number, off) - setLocal)).toBeLessThan(0.05)
    expect(Math.abs((runs.own.sunrise as number) - (t.sunrise as number)) * 86400).toBeLessThanOrEqual(HALVING_S)
    expect(Math.abs((runs.own.sunset as number) - (t.sunset as number)) * 86400).toBeLessThanOrEqual(HALVING_S)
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

describe('astro-core §6.2.1 a refracted rise or set counts only when it is one (Port-C ruling C27)', () => {
  type Refracted = 'discCentreRefracted' | 'upperLimbRefracted'
  const DEG = Math.PI / 180
  const air = (definition: Refracted, pressureHPa: number, temperatureC: number, useElevation = false): CalcSettings =>
    mergeCalcSettings({ core: { sunrise: { definition, pressureHPa, temperatureC, useElevation } } })
  const position = (g: GeoPosition, s: CalcSettings): [number, number, number] => [g.lon, g.lat, s.core.sunrise.useElevation ? g.elevation : 0]
  const dipRule = (g: GeoPosition, s: CalcSettings): boolean => s.core.sunrise.useElevation && g.elevation > 0
  /** SE's own search, called as the engine calls it (§6.2 with C51's slow search, §6.5; the dip rule of Review log 11): its first result. */
  const seEvent = (start: number, ipl: number, g: GeoPosition, s: CalcSettings, event: 'rise' | 'set'): number | null => {
    const { definition, pressureHPa: P, temperatureC: T } = s.core.sunrise
    const rsmi =
      (event === 'rise' ? SE.SE_CALC_RISE : SE.SE_CALC_SET) | (definition === 'discCentreRefracted' ? SE.SE_BIT_DISC_CENTER : 0) | SE.SE_BIT_FORCE_SLOW_METHOD
    const pos = position(g, s)
    const r = dipRule(g, s)
      ? rise_trans_true_hor(start, ipl, null, SE.SEFLG_SWIEPH, rsmi, pos, P, T, -100)
      : rise_trans(start, ipl, null, SE.SEFLG_SWIEPH, rsmi, pos, P, T)
    if (r.flag === -1) throw new Error(r.error)
    return r.flag === -2 ? null : r.data
  }
  /** §6.2.1 (4): the true topocentric altitude of the centre at t and of the reference point (+ s for the upper limb). */
  const trueAltitude = (t: number, ipl: number, g: GeoPosition, s: CalcSettings): { centre: number; ref: number } => {
    const pos = position(g, s)
    set_topo(pos[0], pos[1], pos[2])
    const d = calc_ut(t, ipl, SE.SEFLG_SWIEPH | SE.SEFLG_EQUATORIAL | SE.SEFLG_TOPOCTR).data as number[]
    const [ra, dec, dist] = [d[0] as number, d[1] as number, d[2] as number]
    const centre = azalt(t, SE.SE_EQU2HOR, pos, 1013.25, 15, [ra, dec, dist])[1]
    const radius = ipl === SE.SE_SUN ? 696000 : 1737.5
    const semidiameter = Math.asin(radius / (SE.SE_AUNIT_TO_KM * dist)) / DEG
    return { centre, ref: centre + (s.core.sunrise.definition === 'upperLimbRefracted' ? semidiameter : 0) }
  }
  /** The reference point's altitude at t and the centre's rate over t ± 2^-13 d (§6.2.1 (5a)). */
  const refAltitude = (t: number, ipl: number, g: GeoPosition, s: CalcSettings): { ref: number; rate: number } => {
    const d = 2 ** -13
    const rate = (trueAltitude(t + d, ipl, g, s).centre - trueAltitude(t - d, ipl, g, s).centre) / (2 * d)
    return { ref: trueAltitude(t, ipl, g, s).ref, rate }
  }
  /** §6.2.1 (1)–(3): the horizon line H, the horizon crossing h_g of SE's refraction, and SE's apparent altitude. */
  const horizon = (g: GeoPosition, s: CalcSettings): { H: number; hg: number; app: (h: number) => number } => {
    const { pressureHPa: P, temperatureC: T } = s.core.sunrise
    const a = position(g, s)[2]
    const H = dipRule(g, s) ? 0.0001 + refrac_extended(0, a, P, T, 0.0065, SE.SE_TRUE_TO_APP).extended[3] : 0
    const P1 = P === 0 ? 1013.25 * Math.pow(1 - (0.0065 * a) / 288, 5.255) : P
    const app = (h: number): number => refrac_extended(h, a, P1, T, 0.0065, SE.SE_TRUE_TO_APP).data
    let k = 1
    while (app(H + 1 - k * 2 ** -10) >= H) k++
    let lo = H + 1 - k * 2 ** -10
    let hi = H + 1 - (k - 1) * 2 ** -10
    for (let i = 0; i < 50; i++) {
      const m = (lo + hi) / 2
      if (app(m) >= H) hi = m
      else lo = m
    }
    return { H, hg: hi, app }
  }
  /** §6.2.1 (5b), (6): the band's ends L and U (before the 0.01° margin) and whether the air has a fold. */
  const band = (g: GeoPosition, s: CalcSettings): { L: number; U: number; fold: boolean } => {
    const { H, hg, app } = horizon(g, s)
    const L = Math.min(H, hg)
    let fold = false
    for (let j = 1; !fold && L - 0.01 - j * 2 ** -10 >= -10; j++) fold = app(L - 0.01 - j * 2 ** -10) >= H
    return { L, U: Math.max(H, hg), fold }
  }
  /** §6.2.1 (5): the reference point lies in the band and the centre moves the event's way. */
  const accepted = (t: number, ipl: number, g: GeoPosition, s: CalcSettings, event: 'rise' | 'set', b = band(g, s)): boolean => {
    const { L, U } = b
    const k = refAltitude(t, ipl, g, s)
    return (event === 'rise' ? k.rate > 0 : k.rate < 0) && L - 0.01 <= k.ref && k.ref <= U + 0.01
  }
  /** §6.2.1 (7), (8) run from SE's own calls: the event a refracted search from `start` returns. */
  const ruleEvent = (start: number, ipl: number, g: GeoPosition, s: CalcSettings, event: 'rise' | 'set'): number | null => {
    const b = band(g, s)
    const { L, fold } = b
    const ok = (t: number | null): t is number => t !== null && accepted(t, ipl, g, s, event, b)
    if (!fold) {
      const t = seEvent(start, ipl, g, s, event) // (7a)
      if (t === null || ok(t)) return t
    } else if (event === 'rise' && accepted(start, ipl, g, s, event, b)) {
      const t = seEvent(start, ipl, g, s, event) // (7b)
      if (ok(t) && t < start + 1 / 12) return t
    }
    const rho = 361 * Math.abs(Math.cos(g.lat * DEG)) + 20 // (8)
    const ref = (t: number): number => trueAltitude(t, ipl, g, s).ref
    const { jdUtMax } = ephemerisRange()
    let x = start
    let h = ref(x)
    while (x < Math.min(start + 2, jdUtMax)) {
      const next = Math.min(x + Math.max(2 ** -16, Math.abs(h - L) / rho), jdUtMax)
      const hNext = ref(next)
      if (event === 'set' ? h >= L && hNext < L : h < L && hNext >= L) {
        const t = seEvent(event === 'set' ? next - 1 / 12 : x, ipl, g, s, event)
        if (ok(t) && t > start) return t
      }
      x = next
      h = hNext
    }
    return null
  }
  /**
   * The brute-force crossing, independent of SE's search: the first instant in [t0, t1) where SE's apparent altitude
   * of the reference point crosses H the event's way and (5) holds there; 30-s steps, then 50 halvings.
   */
  const bruteCrossing = (t0: number, t1: number, ipl: number, g: GeoPosition, s: CalcSettings, event: 'rise' | 'set'): number | null => {
    const { H, app } = horizon(g, s)
    const b = band(g, s)
    const f = (t: number): number => app(trueAltitude(t, ipl, g, s).ref) - H
    const crosses = (v: number, w: number): boolean => (event === 'rise' ? v < 0 && w >= 0 : v >= 0 && w < 0)
    let t = t0
    let v = f(t)
    while (t < t1) {
      const u = Math.min(t + 30 / 86400, t1)
      const w = f(u)
      if (crosses(v, w)) {
        let lo = t
        let hi = u
        for (let i = 0; i < 50; i++) {
          const m = (lo + hi) / 2
          if (crosses(v, f(m))) hi = m
          else lo = m
        }
        if (accepted(hi, ipl, g, s, event, b)) return hi
      }
      t = u
      v = w
    }
    return null
  }

  /**
   * §6.5 E(n) run from SE's own calls, window n's first event (null when it has none): the chain from A(n) − 2 h (C50);
   * after a NONE whose 24 h end before A(n + 1) + 1 s, on from the next boundary search's start, A(n) − 2 s or
   * A(n + 1) − 2 s; restarted 10 minutes after each event and never before A(n) − 2 s; an event within 1 s of A(n) or
   * A(n + 1) takes v of that start (C88): the window's first search from 2 h before it when that returns an event from
   * 2 s before it on, else the search from 2 s before it.
   */
  const chainEvent = (n: number, ipl: number, g: GeoPosition, s: CalcSettings, event: 'rise' | 'set', search = seEvent): number | null => {
    const A = sunriseSearchStart(n, g.lon)
    const A1 = sunriseSearchStart(n + 1, g.lon)
    const beta = 1 / 86400
    const boundary = (a: number): number => {
      const f = search(a - 1 / 12, ipl, g, s, event)
      if (f !== null && f >= a - 2 * beta) return f
      const b = search(a - 2 * beta, ipl, g, s, event)
      if (b === null) throw new Error(`no boundary event at ${a}`)
      return b
    }
    let t = A - 1 / 12
    for (;;) {
      let e = search(t, ipl, g, s, event)
      if (e === null) {
        if (t + 1 >= A1 + beta) return null
        t = t < A - 2 * beta ? A - 2 * beta : A1 - 2 * beta
        continue
      }
      if (Math.abs(e - A) < beta) e = boundary(A)
      else if (Math.abs(e - A1) < beta) e = boundary(A1)
      if (e >= A1) return null
      if (e >= A) return e
      t = Math.max(e + 10 / 1440, A - 2 * beta)
    }
  }

  it('the R14 examples: SE returns a sunrise with the Sun falling 2° below the horizon crossing; the engine finds none in the window, where the Sun never reaches it', () => {
    const cases: [number, GeoPosition, Refracted, number, number][] = [
      // n, place, definition, SE's R(n) (§6.2.1), the centre's true altitude there
      [2579448, geo(89.14, 0), 'discCentreRefracted', jd(2350, 3, 10, 17, 55, 50.14), -4.053],
      [2461107, geo(89.07, 100), 'upperLimbRefracted', jd(2026, 3, 6, 13, 18, 26.8), -5.954],
    ]
    for (const [n, g, def, seR, centre] of cases) {
      const s = air(def, 1100, -100)
      const A = sunriseSearchStart(n, g.lon)
      const se = seEvent(A, SE.SE_SUN, g, s, 'rise') as number
      expect(Math.abs(se - seR) * 86400, `${n}`).toBeLessThan(0.006)
      const { hg } = horizon(g, s)
      expect(hg).toBeCloseTo(-1.7817, 4) // R0 at 1100 hPa, −100 °C
      expect(refAltitude(se, SE.SE_SUN, g, s).rate, `${n}`).toBeLessThan(0)
      expect(trueAltitude(se, SE.SE_SUN, g, s).centre, `${n}`).toBeCloseTo(centre, 3)
      expect(canonicalSunrise(n, g, s), `${n}`).toBeNull()
      expect(canonicalSunrise(n, g, air(def, 1013.25, 15)), `${n} standard air`).toBeNull()
      let top = -90
      for (let t = A; t < A + 1; t += 1 / 1440) top = Math.max(top, trueAltitude(t, SE.SE_SUN, g, s).ref)
      expect(top, `${n}`).toBeLessThan(hg - 0.05) // at most 26°/d here: no crossing hides between minutes
    }
  })

  it('away from the poles: SE’s first sunrise lies 2° below the crossing with the Sun rising, so the direction alone does not decide; the engine’s is the crossing', () => {
    const cases: [GeoPosition, CalcSettings, number][] = [
      // 64.9° N at 300 m with the dip rule, 1013.25 hPa, −100 °C; Ujjain at 500 m with the dip rule, 1 hPa, −100 °C
      [{ lat: 64.9, lon: 75.7683, elevation: 300 }, air('upperLimbRefracted', 1013.25, -100, true), 31.9],
      [{ lat: 23.1765, lon: 75.7683, elevation: 500 }, air('upperLimbRefracted', 1, -100, true), 9.4],
    ]
    for (const [g, s, minutes] of cases) {
      const start = jd(2025, 1, 1)
      const { H, hg } = horizon(g, s)
      const se = seEvent(start, SE.SE_SUN, g, s, 'rise') as number
      const atSe = refAltitude(se, SE.SE_SUN, g, s)
      expect(atSe.rate, `${g.lat}`).toBeGreaterThan(0)
      expect(atSe.ref, `${g.lat}`).toBeLessThan(Math.min(H, hg) - 1.9)
      expect(band(g, s).fold, `${g.lat}`).toBe(true)
      const e = nextSunEvent(start, g, s, 'rise') as number
      expect(e, `${g.lat}`).toBe(ruleEvent(start, SE.SE_SUN, g, s, 'rise'))
      expect((e - se) * 1440, `${g.lat}`).toBeCloseTo(minutes, 1)
      const atE = refAltitude(e, SE.SE_SUN, g, s)
      expect(atE.rate, `${g.lat}`).toBeGreaterThan(0)
      expect(Math.abs(atE.ref - hg), `${g.lat}`).toBeLessThan(3.1e-4)
    }
  })

  it('below 80 hPa SE’s refraction is negative: in air without a fold the engine’s events are SE’s slow-search results, bit for bit, at h_g; at −100 °C the air has a fold and they are rule 7’s', () => {
    const ujjain = { lat: 23.1765, lon: 75.7683, elevation: 500 }
    const start = jd(2025, 1, 1)
    for (const P of [1, 50, 79]) {
      for (const T of [-100, 15, 100]) {
        for (const def of ['discCentreRefracted', 'upperLimbRefracted'] as const) {
          for (const useElevation of [false, true]) {
            const s = air(def, P, T, useElevation)
            const { fold } = band(ujjain, s)
            const { hg } = horizon(ujjain, s)
            expect(fold, `${P} ${T} ${useElevation}`).toBe(T === -100)
            for (const event of ['rise', 'set'] as const) {
              const at = `${P} ${T} ${def} ${useElevation} ${event}`
              const e = nextSunEvent(start, ujjain, s, event) as number
              if (fold) {
                expect(e, at).toBe(ruleEvent(start, SE.SE_SUN, ujjain, s, event))
                expect(accepted(e, SE.SE_SUN, ujjain, s, event), at).toBe(true)
              } else {
                expect(e, at).toBe(seEvent(start, SE.SE_SUN, ujjain, s, event))
              }
              // At sea level the slow search stops at h_g (= H here). SE's fast search, which it ran here before C51,
              // stopped at its own level instead, up to 0.138° above (40 s at 1 hPa and −100 °C).
              if (!useElevation) expect(Math.abs(refAltitude(e, SE.SE_SUN, ujjain, s).ref - hg), at).toBeLessThan(3.1e-4)
            }
          }
        }
      }
    }
  })

  it('in usual air the engine’s events are SE’s, bit for bit: Sun and Moon, rise and set, with and without the dip rule', () => {
    const places: GeoPosition[] = [
      { lat: 23.1765, lon: 75.7683, elevation: 500 },
      { lat: 51.5072, lon: -0.1276, elevation: 0 },
      { lat: 69.6492, lon: 18.9553, elevation: 100 },
      { lat: -33.8688, lon: 151.2093, elevation: 50 },
      { lat: 78.2232, lon: 15.6267, elevation: 10 },
    ]
    for (const g of places) {
      for (const [P, T] of [[1013.25, 15], [900, -20], [1050, 35], [0, 0]] as const) {
        for (const def of ['discCentreRefracted', 'upperLimbRefracted'] as const) {
          for (const useElevation of [false, true]) {
            const s = air(def, P, T, useElevation)
            for (const n of [2460677, 2460770, 2460850, 2460940]) {
              const A = sunriseSearchStart(n, g.lon)
              for (const event of ['rise', 'set'] as const) {
                const at = `${g.lat} ${P} ${T} ${def} ${useElevation} ${n} ${event}`
                expect(nextSunEvent(A, g, s, event), at).toBe(seEvent(A, SE.SE_SUN, g, s, event))
                const moon = chainEvent(n, SE.SE_MOON, g, s, event)
                if (moon !== null) expect(nextMoonEvent(A, g, s, event), `${at} moon`).toBe(moon)
              }
            }
          }
        }
      }
    }
  })

  it('near the pole in 1100 hPa and −100 °C SE returns false sunrises and false sunsets; every event the engine returns crosses h_g the right way, and a window without one has no crossing', () => {
    const seFalse = { rise: 0, set: 0 }
    const found = { rise: 0, set: 0 }
    for (const def of ['discCentreRefracted', 'upperLimbRefracted'] as const) {
      const s = air(def, 1100, -100)
      for (const g of [geo(89.0, 0), geo(-89.4, 270)]) {
        const { hg } = horizon(g, s)
        for (let n = 2461042; n < 2461407; n += 9) {
          const A = sunriseSearchStart(n, g.lon)
          for (const event of ['rise', 'set'] as const) {
            const at = `${def} ${g.lat} ${n} ${event}`
            const sign = event === 'rise' ? 1 : -1
            const se = seEvent(A, SE.SE_SUN, g, s, event)
            if (se !== null && se < A + 1) {
              const k = refAltitude(se, SE.SE_SUN, g, s)
              if (k.rate * sign <= 0 || k.ref < hg - 0.01) seFalse[event]++
            }
            const e = nextSunEvent(A, g, s, event)
            if (e !== null && e < A + 1) {
              found[event]++
              const k = refAltitude(e, SE.SE_SUN, g, s)
              expect(k.rate * sign, at).toBeGreaterThan(0)
              expect(Math.abs(k.ref - hg), at).toBeLessThan(3.1e-4)
            } else {
              // no event in [A, A + 1): the reference point never crosses h_g the right way (5-min samples, ≤ 27°/d)
              let prev = trueAltitude(A, SE.SE_SUN, g, s).ref - hg
              for (let t = A + 1 / 288; t < A + 1; t += 1 / 288) {
                const cur = trueAltitude(t, SE.SE_SUN, g, s).ref - hg
                expect(sign * prev < 0 && sign * cur >= 0, `${at} ${t}`).toBe(false)
                prev = cur
              }
            }
          }
        }
      }
    }
    expect(seFalse.rise).toBeGreaterThan(0)
    expect(seFalse.set).toBeGreaterThan(0)
    expect(found.rise).toBeGreaterThan(0)
    expect(found.set).toBeGreaterThan(0)
  })

  /** The event crosses h_g (within SE's convergence and bisection) with the centre moving the event's way. */
  const expectCrossing = (t: number | null, ipl: number, g: GeoPosition, s: CalcSettings, event: 'rise' | 'set', at: string, hg = horizon(g, s).hg): void => {
    expect(t, at).not.toBeNull()
    const k = refAltitude(t as number, ipl, g, s)
    expect(event === 'rise' ? k.rate > 0 : k.rate < 0, `${at} direction`).toBe(true)
    expect(Math.abs(k.ref - hg), `${at} at h_g`).toBeLessThan(3.1e-4)
  }

  it('the march recovers a sunset SE’s search skips: 45° N, 1000 m with the dip rule, 1013.25 hPa, −40 °C (review 1)', () => {
    const g = { lat: 45, lon: 0, elevation: 1000 }
    const s = air('discCentreRefracted', 1013.25, -40, true)
    expect(band(g, s).fold).toBe(true)
    const R = canonicalSunrise(2461074, g, s) as number
    // SE's first setting after R lies in the fold, 1.74° below L: (5) rejects it
    const se = seEvent(R, SE.SE_SUN, g, s, 'set') as number
    expect(accepted(se, SE.SE_SUN, g, s, 'set')).toBe(false)
    expect(trueAltitude(se, SE.SE_SUN, g, s).ref).toBeLessThan(band(g, s).L - 1.7)
    const day = sunTimesOnCivilDate(2026, 2, 2, g, s)
    expect(day.sunrise).toBe(R)
    expect(day.sunset).toBe(ruleEvent(R, SE.SE_SUN, g, s, 'set'))
    // the brute-force crossing (COMPUTED, $SCRATCH/port/c/c1-r3/truth45.mjs: SE's apparent altitude of the centre
    // against H at 1-s steps, then 50 halvings); SE's bisection puts its event within 6.9 ms of it
    expect(Math.abs((day.sunset as number) - 2461074.2197269294) * 86400).toBeLessThan(0.007)
    expectCrossing(day.sunset, SE.SE_SUN, g, s, 'set', 'sunset')
  })

  it('Nagqu (31.48° N 92.06° E, 4500 m with the dip rule, 1013.25 hPa, −25 °C): every civil day of 2026 has a sunrise and a sunset, each crossing h_g the right way (review 1)', () => {
    const g = { lat: 31.48, lon: 92.06, elevation: 4500 }
    for (const def of ['discCentreRefracted', 'upperLimbRefracted'] as const) {
      const s = air(def, 1013.25, -25, true)
      expect(band(g, s).fold, def).toBe(true)
      const { hg } = horizon(g, s)
      for (let d = Date.UTC(2026, 0, 1); d < Date.UTC(2027, 0, 1); d += 86400000) {
        const day = new Date(d)
        const at = `${def} ${day.toISOString().slice(0, 10)}`
        const t = sunTimesOnCivilDate(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), g, s)
        expectCrossing(t.sunrise, SE.SE_SUN, g, s, 'rise', `${at} sunrise`, hg)
        expectCrossing(t.sunset, SE.SE_SUN, g, s, 'set', `${at} sunset`, hg)
      }
    }
  })

  it('the march finds a sunrise whose real crossing SE’s search steps over: 47.9° N 77° E, 4500 m with the dip rule, 1013.25 hPa, −25 °C (review 1)', () => {
    const g = { lat: 47.9, lon: 77, elevation: 4500 }
    for (const def of ['discCentreRefracted', 'upperLimbRefracted'] as const) {
      const s = air(def, 1013.25, -25, true)
      const A = sunriseSearchStart(2461198, g.lon)
      const se = seEvent(A, SE.SE_SUN, g, s, 'rise') as number
      expect(accepted(se, SE.SE_SUN, g, s, 'rise'), def).toBe(false) // in the fold, 0.64° below h_g, rising
      const R = canonicalSunrise(2461198, g, s)
      expect(R, def).toBe(ruleEvent(A, SE.SE_SUN, g, s, 'rise'))
      expect(((R as number) - se) * 1440, def).toBeGreaterThan(4) // after SE's false one
      expectCrossing(R, SE.SE_SUN, g, s, 'rise', def)
    }
  })

  it('the march finds a sunrise where SE’s search returns none: 63.5° N, 1000 m with the dip rule, 1013.25 hPa, −40 °C', () => {
    const g = { lat: 63.5, lon: 0, elevation: 1000 }
    const s = air('discCentreRefracted', 1013.25, -40, true)
    const A = sunriseSearchStart(2461227, g.lon)
    expect(seEvent(A, SE.SE_SUN, g, s, 'rise')).toBeNull()
    const R = canonicalSunrise(2461227, g, s)
    expect(R).toBe(ruleEvent(A, SE.SE_SUN, g, s, 'rise'))
    expectCrossing(R, SE.SE_SUN, g, s, 'rise', 'sunrise')
  })

  it('the march takes a grazing sunrise: the reference point dips under L for 7 minutes (64.9° N, 1000 m with the dip rule, 1100 hPa, −100 °C, upper limb)', () => {
    const g = { lat: 64.9, lon: 75.7683, elevation: 1000 }
    const s = air('upperLimbRefracted', 1100, -100, true)
    const { L } = band(g, s)
    const A = sunriseSearchStart(2461231, g.lon)
    const R = canonicalSunrise(2461231, g, s) as number
    expect(R).toBe(ruleEvent(A, SE.SE_SUN, g, s, 'rise'))
    expectCrossing(R, SE.SE_SUN, g, s, 'rise', 'sunrise')
    expect(trueAltitude(R - 4 / 1440, SE.SE_SUN, g, s).ref).toBeLessThan(L) // under L, falling to its lowest point
    expect(trueAltitude(R - 10 / 1440, SE.SE_SUN, g, s).ref).toBeGreaterThan(L) // above L 10 minutes before
    expect(Math.abs(R - (seEvent(A, SE.SE_SUN, g, s, 'rise') as number)) * 86400).toBeLessThan(0.007)
  })

  it('a rising searched from inside the band, where the reference point is already above L, is SE’s search from the start (7b): 70° N and Ujjain, −500 m under useElevation (no dip rule), 1 hPa, −100 °C', () => {
    // At −500 m without the dip rule SE's slow search puts the rising at h_g = 0.138° above L = H = 0.
    for (const g of [{ lat: 70, lon: 0, elevation: -500 }, { lat: 23.1765, lon: 75.7683, elevation: -500 }]) {
      for (const def of ['discCentreRefracted', 'upperLimbRefracted'] as const) {
        const at = `${g.lat} ${def}`
        const s = air(def, 1, -100, true)
        const { L, fold } = band(g, s)
        expect(fold, at).toBe(true)
        const R = canonicalSunrise(2461074, g, s) as number
        const start = R - 15 / 86400
        // 15 s before R the reference point is above L, rising, in the band: the march alone would see no crossing
        expect(trueAltitude(start, SE.SE_SUN, g, s).ref, at).toBeGreaterThan(L + 0.05)
        expect(accepted(start, SE.SE_SUN, g, s, 'rise'), at).toBe(true)
        const e = nextSunEvent(start, g, s, 'rise') as number
        expect(e, at).toBe(seEvent(start, SE.SE_SUN, g, s, 'rise'))
        expect(e, at).toBe(ruleEvent(start, SE.SE_SUN, g, s, 'rise'))
        const truth = bruteCrossing(R - 1 / 24, R + 1 / 24, SE.SE_SUN, g, s, 'rise') as number
        expect(Math.abs(e - truth) * 86400, at).toBeLessThan(0.007)
        expect(Math.abs(R - truth) * 86400, at).toBeLessThan(0.007)
      }
    }
  })

  it('(7b) keeps SE’s result only within 2 h of the start: 3 s after a 70° N sunrise (−500 m, 1 hPa, −100 °C) the start lies in the band and SE’s result, the next day’s sunrise, passes (5), so the bound alone sends the search to the march, which finds that sunrise (C1-oracle’s case)', () => {
    const g = { lat: 70, lon: 0, elevation: -500 }
    // definition, window n: SE's result from R(n) + 3 s passes (5) here (COMPUTED, $SCRATCH/port/c/c1-w3r/p7b.mjs; on
    // other days it is a false event below the band, which (5) rejects with or without the bound)
    const rows: [Refracted, number][] = [['discCentreRefracted', 2461075], ['upperLimbRefracted', 2461074]]
    for (const [def, n] of rows) {
      const s = air(def, 1, -100, true)
      const R = canonicalSunrise(n, g, s) as number
      const start = R + 3 / 86400
      expect(accepted(start, SE.SE_SUN, g, s, 'rise'), def).toBe(true)
      const se = seEvent(start, SE.SE_SUN, g, s, 'rise') as number
      expect(se - start, def).toBeGreaterThan(1 / 12) // beyond (7b)'s 2 h
      expect(accepted(se, SE.SE_SUN, g, s, 'rise'), def).toBe(true) // (5) passes it: only the bound rejects it
      const e = nextSunEvent(start, g, s, 'rise') as number
      expect(e, def).toBe(ruleEvent(start, SE.SE_SUN, g, s, 'rise'))
      expect(e, def).not.toBe(se) // the march's search, not (7b)'s
      expect(Math.abs(e - se) * 86400, def).toBeLessThan(0.014) // both halve the next day's crossing
      expect(e - R, def).toBeGreaterThan(0.99)
      expect(e - R, def).toBeLessThan(1)
      expectCrossing(e, SE.SE_SUN, g, s, 'rise', def)
      const truth = bruteCrossing(e - 1 / 24, e + 1 / 24, SE.SE_SUN, g, s, 'rise') as number
      expect(Math.abs(e - truth) * 86400, def).toBeLessThan(0.007)
    }
  })

  /** The sunrises C1 review 2 found the march losing under SE's fast search: place, definition, P, T, the window n. */
  const fastLost: [string, GeoPosition, Refracted, number, number, number][] = [
    ['Fairbanks', geo(64.84, -147.72), 'upperLimbRefracted', 1013.25, -50, 2461042],
    ['Yakutsk', geo(62.03, 129.73), 'upperLimbRefracted', 1013.25, -50, 2461368],
    ['Yakutsk', geo(62.03, 129.73), 'discCentreRefracted', 1013.25, -50, 2461391],
    ['Moscow', geo(55.75, 37.62), 'upperLimbRefracted', 1013.25, -50, 2461381],
    ['64.9° N', geo(64.9, 0), 'discCentreRefracted', 1100, -60, 2461042],
  ]

  it('(7c) under SE’s slow search at every latitude (C51): the sunrises the march lost under SE’s fast search (C1 review 2) are each within 7 ms of the crossing, and the day has a sunset and a vara', () => {
    for (const [name, g, def, P, T, n] of fastLost) {
      const at = `${name} ${def} ${n}`
      const s = air(def, P, T)
      expect(band(g, s).fold, at).toBe(true)
      const A = sunriseSearchStart(n, g.lon)
      const R = canonicalSunrise(n, g, s) as number
      expect(R, at).toBe(ruleEvent(A, SE.SE_SUN, g, s, 'rise'))
      const truth = bruteCrossing(A, A + 1, SE.SE_SUN, g, s, 'rise') as number
      expect(Math.abs(R - truth) * 86400, at).toBeLessThan(0.007)
      expectCrossing(R, SE.SE_SUN, g, s, 'rise', at)
      const day = hinduDayAt(R + 1 / 24, g, s)
      expect(day.sunrise, at).toBe(R)
      expect(day.sunset, at).not.toBeNull()
      expect(day.vara, at).not.toBeNull()
    }
    const yakutsk = sunTimesOnCivilDate(2026, 12, 16, geo(62.03, 129.73), air('discCentreRefracted', 1013.25, -50))
    expect(yakutsk.sunrise).toBe(canonicalSunrise(2461391, geo(62.03, 129.73), air('discCentreRefracted', 1013.25, -50)))
    expect(yakutsk.sunset).not.toBeNull()
  })

  it('every sunrise of 2026 at Fairbanks (64.84° N, sea level, 1013.25 hPa, −50 °C, upper limb) exists and crosses h_g the right way; under SE’s fast search the march lost 36 (C1 review 2)', () => {
    const g = geo(64.84, -147.72)
    const s = air('upperLimbRefracted', 1013.25, -50)
    expect(band(g, s).fold).toBe(true)
    const { hg } = horizon(g, s)
    for (let n = 2461042; n < 2461407; n++) expectCrossing(canonicalSunrise(n, g, s), SE.SE_SUN, g, s, 'rise', `${n}`, hg)
  })

  it('C51: at 65.0° N in 1013.25 hPa and −60 °C every third sunrise of 2026–2027 is rule 7’s and crosses h_g, where SE’s fast search put some over a minute from it (upper limb)', () => {
    const g = geo(65, 0)
    const s = air('upperLimbRefracted', 1013.25, -60)
    expect(band(g, s).fold).toBe(true)
    const { hg } = horizon(g, s)
    let fastOff = 0
    for (let n = 2461042; n < 2461772; n += 3) {
      const A = sunriseSearchStart(n, 0)
      const R = canonicalSunrise(n, g, s) as number
      expect(R, `${n}`).toBe(ruleEvent(A, SE.SE_SUN, g, s, 'rise'))
      expectCrossing(R, SE.SE_SUN, g, s, 'rise', `${n}`, hg)
      // SE's fast search (rise_trans without SE_BIT_FORCE_SLOW_METHOD), which the engine ran here before C51
      const fast = rise_trans(A, SE.SE_SUN, null, SE.SEFLG_SWIEPH, SE.SE_CALC_RISE, [0, 65, 0], 1013.25, -60)
      if (fast.flag === 0) fastOff = Math.max(fastOff, Math.abs(fast.data - R) * 86400)
    }
    expect(fastOff).toBeGreaterThan(60)
  })

  it('the Moon in air with a fold at 59.5° N (1013.25 hPa, −50 °C, upper limb): the moonrise of 2026-04-07 is rule 7’s from the window’s chain (C50) and lies within 7 ms of the crossing', () => {
    const g = geo(59.5, 0)
    const s = air('upperLimbRefracted', 1013.25, -50)
    expect(band(g, s).fold).toBe(true)
    const A = sunriseSearchStart(2461138, g.lon)
    const e = nextMoonEvent(A, g, s, 'rise') as number
    expect(e).toBe(chainEvent(2461138, SE.SE_MOON, g, s, 'rise', ruleEvent))
    expect(e).toBeLessThan(sunriseSearchStart(2461139, g.lon))
    const rises = moonEventsBetween(2461137, 2461138.5, g, s).filter((m) => m.kind === 'rise')
    expect(rises.map((m) => m.jdUt)).toContain(e)
    const truth = bruteCrossing(A, A + 1, SE.SE_MOON, g, s, 'rise') as number
    expect(Math.abs(e - truth) * 86400).toBeLessThan(0.007)
  })

  it('§6.5 "The crossing’s side" in air with a fold: at 51.489162681° N 25° E (1013.25 hPa, −50 °C, disc centre) the moonset whose crossing lies 1.0 ms after A(n) takes F(n), rule 7’s march, 0.5 ms before A(n); it is listed once, in window n − 1, and nextMoonEvent from A(n) gives the next day’s (C1 wave 4 review 1)', () => {
    const g = geo(51.489162681, 25)
    const s = air('discCentreRefracted', 1013.25, -50)
    expect(band(g, s).fold).toBe(true)
    const n = 2460590
    const A = sunriseSearchStart(n, g.lon) // 2024-10-05 18:00 LMT
    const c = bruteCrossing(A - 1 / 24, A + 1 / 24, SE.SE_MOON, g, s, 'set') as number
    expect((c - A) * 86400).toBeGreaterThan(0)
    expect((c - A) * 86400).toBeLessThan(0.002)
    // F(n) is rule 7 from A(n) − 2 h. In air with a fold that is the march, whose SE search starts 2 h before the
    // march's sample just past the crossing: its 2-h grid does not hold A(n), and its value falls before A(n). SE's own
    // search from A(n) − 2 h, which rule 7 does not take here, has a sample at A(n) and falls after it.
    const f = ruleEvent(A - 1 / 12, SE.SE_MOON, g, s, 'set') as number
    expect(Math.abs(f - c) * 86400).toBeLessThan(0.007)
    expect(f).toBeLessThan(A)
    expect(seEvent(A - 1 / 12, SE.SE_MOON, g, s, 'set') as number).toBeGreaterThan(A)
    // listed once, at F(n)'s value, in window n − 1, the window of its value; rises and sets alternate
    const events = moonEventsBetween(A - 0.5, A + 0.5, g, s)
    events.slice(1).forEach((x, i) => expect(x.kind).not.toBe((events[i] as MoonEvent).kind))
    expect(events.filter((x) => x.kind === 'set' && Math.abs(x.jdUt - c) < 1 / 86400).map((x) => x.jdUt)).toEqual([f])
    const inWindow = (m: number): number =>
      moonEventsBetween(sunriseSearchStart(m, g.lon), sunriseSearchStart(m + 1, g.lon), g, s).filter((x) => x.jdUt === f).length
    expect([inWindow(n - 1), inWindow(n)]).toEqual([1, 0])
    // nextMoonEvent gives it from every instant up to its value. From A(n), after the value though before the crossing,
    // it gives the next day's moonset: the limit §6.5 states for air with a fold.
    for (const t of [A - 1 / 24, A - 1 / 1440, f]) expect(nextMoonEvent(t, g, s, 'set'), `${t}`).toBe(f)
    expect(nextMoonEvent(A, g, s, 'set') as number).toBeGreaterThan(A + 0.5)
  })

  it('§6.5 E(n): the chain starts at A(n) − 2 h (C50) and never restarts before A(n) − 2 s, b(n)’s start (C1 wave 3 review and review 2): Ujjain and Trondheim, 1013.25 hPa, 15 °C, upper limb', () => {
    const s = air('upperLimbRefracted', 1013.25, 15)
    // Ujjain, window 2461044: the first search finds the previous moonrise 1.8 h before A(n) and drops it. The chain
    // restarts at A(n) − 2 s, so the window's moonrise is SE's search from there, bit for bit; a search from A(n) and
    // a restart 10 minutes after the previous moonrise, as C50 was first written, halve the crossing on other brackets.
    const uj = geo(23.1765, 75.7683)
    const A = sunriseSearchStart(2461044, uj.lon)
    const previous = seEvent(A - 1 / 12, SE.SE_MOON, uj, s, 'rise') as number
    expect(previous).toBeLessThan(A - 10 / 1440)
    const fromFloor = seEvent(A - 2 / 86400, SE.SE_MOON, uj, s, 'rise') as number
    expect(seEvent(previous + 10 / 1440, SE.SE_MOON, uj, s, 'rise')).not.toBe(fromFloor)
    expect(seEvent(A, SE.SE_MOON, uj, s, 'rise')).not.toBe(fromFloor)
    expect(chainEvent(2461044, SE.SE_MOON, uj, s, 'rise')).toBe(fromFloor)
    expect(nextMoonEvent(A, uj, s, 'rise')).toBe(fromFloor)
    const rises = moonEventsBetween(A, sunriseSearchStart(2461045, uj.lon), uj, s).filter((m) => m.kind === 'rise')
    expect(rises.map((m) => m.jdUt)).toEqual([fromFloor])
    expect(Math.abs(fromFloor - (bruteCrossing(A, A + 1, SE.SE_MOON, uj, s, 'rise') as number)) * 86400).toBeLessThan(0.007)
    // Trondheim, window 2461298: the previous moonset lies 1.8 minutes before A(n), so the restart 10 minutes after it
    // follows A(n), and its moonset differs from a search from A(n) in the last bits (COMPUTED,
    // $SCRATCH/port/c/c1-w3r/c50b.mjs: 2 of 730 windows and kinds of 2026 here); each lies within 7 ms of the crossing
    const tr = geo(63.4305, 10.3951)
    const B = sunriseSearchStart(2461298, tr.lon)
    const previousSet = seEvent(B - 1 / 12, SE.SE_MOON, tr, s, 'set') as number
    expect(B - previousSet).toBeGreaterThan(0)
    expect(B - previousSet).toBeLessThan(10 / 1440)
    const chained = seEvent(previousSet + 10 / 1440, SE.SE_MOON, tr, s, 'set') as number
    const fromB = seEvent(B, SE.SE_MOON, tr, s, 'set') as number
    expect(chained).not.toBe(fromB)
    expect(chainEvent(2461298, SE.SE_MOON, tr, s, 'set')).toBe(chained)
    expect(nextMoonEvent(B, tr, s, 'set')).toBe(chained)
    const truth = bruteCrossing(B, B + 1, SE.SE_MOON, tr, s, 'set') as number
    expect(Math.abs(chained - truth) * 86400).toBeLessThan(0.007)
    expect(Math.abs(fromB - truth) * 86400).toBeLessThan(0.007)
  })

  it('the march evaluates no altitude past the ephemeris range: 89° N in 1100 hPa and −100 °C, the last windows have no sunrise, as in usual air', () => {
    const g = geo(89, 0)
    const { jdUtMax } = ephemerisRange()
    for (const s of [air('discCentreRefracted', 1100, -100), air('discCentreRefracted', 1013.25, 15)]) {
      for (const n of [2597640, 2597641]) {
        expect(sunriseSearchStart(n, g.lon) + 1, `${n}`).toBeLessThan(jdUtMax) // the window lies inside the range
        expect(canonicalSunrise(n, g, s), `${s.core.sunrise.temperatureC} ${n}`).toBeNull()
      }
    }
  })
})

describe('astro-core §6.2 observer range', () => {
  /** The code of the EphemerisError `f` throws, or null when it returns. */
  const codeOf = (f: () => unknown): string | null => {
    try {
      f()
      return null
    } catch (e) {
      return e instanceof EphemerisError ? e.code : String(e)
    }
  }
  const t = jd(2026, 3, 1)

  it('an observer below −500 m or above 25 000 m makes every rise and set search throw INVALID_INPUT, at every latitude; SE’s slow search refuses it', () => {
    for (const lat of [70, 45]) {
      for (const elevation of [-600, 25001]) {
        for (const definition of ['hinduGeometric', 'discCentreRefracted', 'upperLimbRefracted'] as const) {
          const g = { lat, lon: 0, elevation }
          const s = mergeCalcSettings({ core: { sunrise: { definition, useElevation: true } } })
          for (const event of ['rise', 'set'] as const) {
            const at = `${lat} ${elevation} ${definition} ${event}`
            expect(codeOf(() => nextSunEvent(t, g, s, event)), `${at} Sun`).toBe('INVALID_INPUT')
            expect(codeOf(() => nextMoonEvent(t, g, s, event)), `${at} Moon`).toBe('INVALID_INPUT')
          }
          // without useElevation the searches take 0 m
          const flat = mergeCalcSettings({ core: { sunrise: { definition } } })
          expect(nextSunEvent(t, g, flat, 'rise'), `${lat} ${elevation} ${definition} at 0 m`).not.toBeNull()
        }
      }
    }
    // SE's slow search (beyond 65° for the Sun) returns flag −1 for −600 m: the reason for the range
    const r = rise_trans(t, SE.SE_SUN, null, SE.SEFLG_SWIEPH, SE.SE_CALC_RISE, [0, 70, -600], 1013.25, 15)
    expect(r.flag).toBe(-1)
  })

  it('−500 m and 25 000 m are inside the range', () => {
    for (const elevation of [-500, 25000]) {
      for (const definition of ['hinduGeometric', 'discCentreRefracted', 'upperLimbRefracted'] as const) {
        const s = mergeCalcSettings({ core: { sunrise: { definition, useElevation: true } } })
        const g = { lat: 70, lon: 0, elevation }
        expect(codeOf(() => nextSunEvent(t, g, s, 'rise')), `${elevation} ${definition} Sun`).toBeNull()
        expect(codeOf(() => nextMoonEvent(t, g, s, 'rise')), `${elevation} ${definition} Moon`).toBeNull()
      }
    }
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

  const UPPER = mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } } })
  /** SE's own Moon search, called as the engine calls it at sea level without `useElevation` (§6.5 "The SE call"). */
  const seMoon = (start: number, g: GeoPosition, s: CalcSettings, kind: MoonEventKind): number | null => {
    const { definition, pressureHPa: P, temperatureC: T } = s.core.sunrise
    const bits = { hinduGeometric: SE.SE_BIT_DISC_CENTER | SE.SE_BIT_NO_REFRACTION, discCentreRefracted: SE.SE_BIT_DISC_CENTER, upperLimbRefracted: 0 }[definition]
    const rsmi = (kind === 'rise' ? SE.SE_CALC_RISE : SE.SE_CALC_SET) | bits | SE.SE_BIT_FORCE_SLOW_METHOD
    const r = rise_trans(start, SE.SE_MOON, null, SE.SEFLG_SWIEPH, rsmi, [g.lon, g.lat, 0], P, T)
    if (r.flag === -1) throw new Error(r.error)
    return r.flag === -2 ? null : r.data
  }
  /**
   * Brute force, independent of SE's search: every moonrise and moonset in [t0, t1), where the quantity SE's search
   * halves crosses 0 (under `hinduGeometric` the topocentric centre's true altitude; under `upperLimbRefracted` SE's
   * apparent altitude of the upper limb, in air without a fold, where rule 7 (a) keeps SE's result). 30-s steps, then
   * 50 halvings.
   */
  const moonCrossings = (t0: number, t1: number, g: GeoPosition, s: CalcSettings): MoonEvent[] => {
    const { definition, pressureHPa: P, temperatureC: T } = s.core.sunrise
    const pos: [number, number, number] = [g.lon, g.lat, 0]
    const f = (t: number): number => {
      set_topo(g.lon, g.lat, 0)
      const d = calc_ut(t, SE.SE_MOON, SE.SEFLG_SWIEPH | SE.SEFLG_EQUATORIAL | SE.SEFLG_TOPOCTR).data as number[]
      const [ra, dec, dist] = [d[0] as number, d[1] as number, d[2] as number]
      const centre = azalt(t, SE.SE_EQU2HOR, pos, P, T, [ra, dec, dist])[1]
      if (definition === 'hinduGeometric') return centre
      const limb = centre + (Math.asin(1737.5 / (SE.SE_AUNIT_TO_KM * dist)) * 180) / Math.PI
      return refrac_extended(limb, 0, P, T, 0.0065, SE.SE_TRUE_TO_APP).data
    }
    const out: MoonEvent[] = []
    let t = t0
    let v = f(t)
    while (t < t1) {
      const u = Math.min(t + 30 / 86400, t1)
      const w = f(u)
      if (v < 0 !== w < 0) {
        let lo = t
        let hi = u
        for (let i = 0; i < 50; i++) {
          const m = (lo + hi) / 2
          if (f(m) < 0 === v < 0) lo = m
          else hi = m
        }
        out.push({ kind: w >= 0 ? 'rise' : 'set', jdUt: hi })
      }
      t = u
      v = w
    }
    return out
  }

  it('a short appearance or disappearance late in a window belongs to it: the events C50’s chain as first written lost at 60.5° to 63.4° N in the 2024–2026 major lunar standstill (C1 wave 3 review)', () => {
    // place, settings, window n, kind, the event, SE's first search of the window (from A(n) − 2 h) finding NONE (true)
    // or the previous event of its kind before A(n) (false) (C1 wave 3 review, $SCRATCH/port/c/c1-w3-adv-astro/moongraze.mjs)
    const cases: [string, GeoPosition, CalcSettings, number, MoonEventKind, number, boolean][] = [
      ['Trondheim', geo(63.4305, 10.3951), S, 2460918, 'rise', 2460918.1589039, true],
      ['Anchorage', geo(61.2181, -149.9003), S, 2460564, 'rise', 2460564.646939, true],
      ['Anchorage', geo(61.2181, -149.9003), S, 2461301, 'rise', 2461301.619765, true],
      ['60.5° N 25° E', geo(60.5, 25), S, 2460948, 'rise', 2460948.151447, false],
      ['63° N 25° E', geo(63, 25), S, 2461316, 'set', 2461316.133978, true],
      ['62° N 25° E, upper limb', geo(62, 25), UPPER, 2461316, 'set', 2461316.119847, true],
    ]
    for (const [name, g, s, n, kind, pinned, firstNone] of cases) {
      const at = `${name} ${n} ${kind}`
      const A = sunriseSearchStart(n, g.lon)
      const A1 = sunriseSearchStart(n + 1, g.lon)
      const events = moonEventsBetween(A, A1, g, s)
      const truth = moonCrossings(A, A1, g, s)
      expect(events.map((x) => x.kind), at).toEqual(truth.map((x) => x.kind))
      events.forEach((x, i) => expect(Math.abs(x.jdUt - (truth[i] as MoonEvent).jdUt) * 86400, at).toBeLessThan(0.007))
      const found = events.find((x) => x.kind === kind && Math.abs(x.jdUt - pinned) < 2e-6)
      expect(found, at).toBeDefined()
      const e = (found as MoonEvent).jdUt
      // past A(n) + 22 h, beyond what the window's first search, from A(n) − 2 h, finds for certain (§6.5 "What one
      // search sees"); it misses this event, and so does a restart 10 minutes after the previous one
      expect(e - A, at).toBeGreaterThan(22 / 24)
      const first = seMoon(A - 1 / 12, g, s, kind)
      if (firstNone) expect(first, at).toBeNull()
      else {
        expect(first as number, at).toBeLessThan(A - 10 / 1440)
        const restart = seMoon((first as number) + 10 / 1440, g, s, kind)
        expect(restart === null || restart >= A1, at).toBe(true)
      }
      // the chain's search from b(n)'s start, A(n) − 2 s, finds it
      expect(e, at).toBe(seMoon(A - 2 / 86400, g, s, kind))
      expect(nextMoonEvent(A, g, s, kind), at).toBe(events.find((x) => x.kind === kind)?.jdUt)
      expect(nextMoonEvent(e - 1 / 24, g, s, kind), at).toBe(e)
    }
  })

  it('a moonrise whose crossing lies 1 ms after A(n) is listed once, at the value of window n’s first search, on the crossing’s side of A(n), from every query instant: 67.0774° N and 62.7308° N 25° E, September 2024 (C1 wave 3 review 2, Port-C ruling C88)', () => {
    // Moonrises less than 24 h apart: window n − 1 keeps a moonrise after A(n − 1) and restarts 10 minutes after it,
    // so its search halves the next crossing on another 2-h grid than window n's first search, from A(n) − 2 h. Before
    // the boundary rule window n − 1 listed this moonrise at A(n) − 4.4 ms and window n at A(n) + 6.9 ms
    // ($SCRATCH/port/c/c1-w3r2-astro/dup.mjs, edge.mjs); under the rule's first form, b(n), at A(n) − 1.85 ms, before
    // A(n) though the crossing follows it, so nextMoonEvent from A(n) gave the next day's moonrise.
    for (const [g, n] of [[geo(67.07741172, 25), 2460574], [geo(62.730758534, 25), 2460576]] as const) {
      const at = `${g.lat} ${n}`
      const A0 = sunriseSearchStart(n - 1, g.lon)
      const A = sunriseSearchStart(n, g.lon)
      const truth = moonCrossings(A - 1 / 24, A + 1 / 24, g, S)
      expect(truth.map((x) => x.kind), at).toEqual(['rise'])
      const c = (truth[0] as MoonEvent).jdUt
      expect((c - A) * 86400, at).toBeGreaterThan(0)
      expect((c - A) * 86400, at).toBeLessThan(0.002)
      // the two windows' own searches put the crossing on either side of A(n); b(n), 2 s before A(n), puts it before
      const previous = seMoon(A0 - 1 / 12, g, S, 'rise') as number
      expect(previous, at).toBeGreaterThanOrEqual(A0)
      expect(seMoon(previous + 10 / 1440, g, S, 'rise') as number, at).toBeLessThan(A)
      const first = seMoon(A - 1 / 12, g, S, 'rise') as number
      expect(first, at).toBeGreaterThanOrEqual(A)
      expect(seMoon(A - 2 / 86400, g, S, 'rise') as number, at).toBeLessThan(A)
      // the events around A(n): sets and rises alternate, and the moonrise is listed once, at F(n)'s value, after A(n)
      // like its crossing
      const events = moonEventsBetween(A - 0.5, A + 0.5, g, S)
      events.slice(1).forEach((x, i) => expect(x.kind, at).not.toBe((events[i] as MoonEvent).kind))
      const rises = events.filter((x) => x.kind === 'rise' && Math.abs(x.jdUt - c) < 1 / 86400)
      expect(rises, at).toHaveLength(1)
      const e = (rises[0] as MoonEvent).jdUt
      expect(e, at).toBe(first)
      expect(Math.abs(e - c) * 86400, at).toBeLessThan(0.007)
      // it lies in window n, the window of its crossing, and in no other
      const inWindow = (m: number): number =>
        moonEventsBetween(sunriseSearchStart(m, g.lon), sunriseSearchStart(m + 1, g.lon), g, S).filter((x) => x.jdUt === e).length
      expect([inWindow(n - 1), inWindow(n)], at).toEqual([0, 1])
      // nextMoonEvent gives it from A(n) − 1 h and from A(n) alike, and from every instant up to it; after it, the next day's
      for (const t of [A - 1 / 24, A - 1 / 1440, A, e]) expect(nextMoonEvent(t, g, S, 'rise'), `${at} ${t}`).toBe(e)
      expect(nextMoonEvent(e + 1e-9, g, S, 'rise') as number, at).toBeGreaterThan(e + 0.5)
    }
  })
})
