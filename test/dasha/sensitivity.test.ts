/**
 * Seed sensitivity `DashaTree.seedSensitivity` (docs/spec/dashas.md §1.8; plan E14 tests, PF E14).
 *
 * The property test of §1.8: for Vimśottarī, Yoginī and Aṣṭottarī, both balance methods, the Moon and Lagna seeds and
 * every year length, the tree is rebuilt at birth ± 60 s with all other inputs equal (the seed longitude follows the
 * birth instant); the finite difference (E(+60 s) − E(−60 s)) / 2 of the first-MD end, in days per minute, must be
 * within 2% of the reported `daysPerMinute`. A chart is skipped when the seed changes nakshatra, Aṣṭottarī group or
 * Abhijit part within ±60 s, or (calendarYear) when the birth wall date or zone offset changes within ±60 s.
 * The expected value is the engine's own tree rebuilt from shifted inputs: an independent measurement of the
 * quantity the formula predicts, not a re-evaluation of the formula.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, DashaCalendarZone, DashaPeriod, DashaTree, DashaYearLength, GeoPosition, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { wallDateAt, zoneOffsetMs, instantMs } from '@shared/format'
import { initEphemeris, lagnaPosition, siderealPosition } from '@engine/ephemeris'
import {
  ashtottari,
  chara,
  charaChartFromLongitudes,
  computeDashas,
  LAGNA_SPEED_HALF_STEP_DAYS,
  makeCalendarYearModel,
  lagnaSpeedDegPerDay,
  NAKSHATRA_SPAN_DEG,
  seDashaEphemeris,
  seedDaysPerMinute,
  vimshottari,
  yogini,
  type DashaEphemeris,
} from '@engine/dasha'
import { S } from './helpers'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const MINUTE = 60 / 86400
const ALL_YEAR_LENGTHS: DashaYearLength[] = [
  'sidereal',
  'julian',
  'gregorian',
  'tropical',
  'savana',
  'suryaSiddhanta',
  'calendarYear',
  'trueSolarSidereal',
  'custom',
]

interface Birth {
  name: string
  jd: number
  geo: GeoPosition
  zone: DashaCalendarZone
}

/** The first Julian Day ≥ jd0 (0.02-day steps) at which the sidereal Moon lies in [lo, hi). */
function moonIn(jd0: number, lo: number, hi: number): number {
  for (let jd = jd0; jd < jd0 + 60; jd += 0.02) {
    const m = siderealPosition(jd, 'Mo', S()).lon
    if (m >= lo && m < hi) return jd
  }
  throw new Error('Moon range not reached')
}

const firstMd = (t: DashaTree): DashaPeriod | undefined => t.periods.find((p) => p.startYearsFromBirth <= 0 && 0 < p.endYearsFromBirth)

function trees(b: Birth, jd: number, s: CalcSettings, eph: DashaEphemeris): DashaTree[] {
  const moonLon = siderealPosition(jd, 'Mo', s, s.core.positions.topocentric ? b.geo : null).lon
  const lagnaLon = lagnaPosition(jd, b.geo, s).lon
  const signs = Object.fromEntries(PLANET_IDS.map((p) => [p, 0])) as Record<PlanetId, number>
  const calendarZone = b.zone
  return [
    vimshottari({ jdBirthUt: jd, moonLon, lagnaLon, calendarZone }, s, eph, 1),
    yogini({ jdBirthUt: jd, moonLon, calendarZone }, s, eph, 1),
    ashtottari({ jdBirthUt: jd, moonLon, lagnaSign: 0, signs, calendarZone }, s, eph, 1),
  ]
}

describe('dashas §1.8 seed sensitivity: finite difference at birth ± 60 s within 2%', () => {
  it('Vimśottarī, Yoginī, Aṣṭottarī × balance methods × Moon / Lagna seeds × every year length', () => {
    const births: Birth[] = [
      { name: 'Amitabh 1942 Allahabad', jd: 2430643.8958333335, geo: { lat: 25.45, lon: 81.85, elevation: 0 }, zone: { kind: 'iana', zone: 'Asia/Kolkata' } },
      { name: 'PVR Ex. 50 (2000)', jd: 2451662.909722222, geo: { lat: 17.38, lon: 78.47, elevation: 0 }, zone: { kind: 'fixed', offsetMinutes: 330 } },
      { name: 'New York 1990-07-04 15:00 EDT', jd: Date.parse('1990-07-04T19:00:00Z') / 86400000 + 2440587.5, geo: { lat: 40.71, lon: -74.01, elevation: 10 }, zone: { kind: 'iana', zone: 'America/New_York' } },
      // Moon in the Saturn group: P.Ashadha (part 0) and the Abhijit part (276°40′ … 280°53′20″) for bphs28Abhijit.
      { name: 'Sydney, Moon in P.Ashadha', jd: moonIn(2459000.5, 256, 262), geo: { lat: -33.87, lon: 151.21, elevation: 0 }, zone: { kind: 'iana', zone: 'Australia/Sydney' } },
      { name: 'London, Moon in Abhijit', jd: moonIn(2459000.5, 277.5, 280), geo: { lat: 51.5, lon: -0.12, elevation: 0 }, zone: { kind: 'iana', zone: 'Europe/London' } },
    ]
    const seen = new Set<string>()
    let checked = 0
    let skipped = 0
    let worst = 0
    for (const b of births) {
      for (const method of ['longitude', 'time'] as const) {
        for (const [seed, scheme] of [['moon', 'arc27'], ['lagna', 'bphs28Abhijit'], ['moon', 'bphs28Abhijit']] as const) {
          for (const yearLength of ALL_YEAR_LENGTHS) {
            const s = S({
              dasha: {
                dasha: { yearLength, balanceMethod: method, customYearDays: 350 },
                vimshottari: { seed },
                ashtottari: { nakshatraScheme: scheme },
              },
            })
            const eph = seDashaEphemeris(s, b.geo)
            const [t0, tp, tm] = [trees(b, b.jd, s, eph), trees(b, b.jd + MINUTE, s, eph), trees(b, b.jd - MINUTE, s, eph)]
            // calendarYear skip rule: the birth wall date or the zone offset changes within ±60 s.
            if (yearLength === 'calendarYear') {
              const wd = (jd: number): string => JSON.stringify(wallDateAt(jd, b.zone))
              const off = (jd: number): number => zoneOffsetMs(b.zone, instantMs(jd))
              if (wd(b.jd + MINUTE) !== wd(b.jd - MINUTE) || off(b.jd + MINUTE) !== off(b.jd - MINUTE)) {
                skipped++
                continue
              }
            }
            for (let i = 0; i < 3; i++) {
              const [a, p, m] = [t0[i], tp[i], tm[i]] as [DashaTree, DashaTree, DashaTree]
              const sens = a.seedSensitivity
              const tag = `${b.name} ${a.system} ${method} ${seed} ${scheme} ${yearLength}`
              expect(sens, tag).not.toBeNull()
              if (sens === null || sens === undefined) continue
              // Skip rule: nakshatra, Aṣṭottarī group (first lord) or Abhijit part (span) changes within ±60 s.
              const span = (t: DashaTree): number | null | undefined => t.seedSensitivity?.spanDeg ?? t.seedSensitivity?.spanDays
              if (
                p.seedNakshatra !== m.seedNakshatra ||
                firstMd(p)?.key !== firstMd(m)?.key ||
                Math.abs((span(p) ?? 0) - (span(m) ?? 0)) > 1e-6 * Math.abs(span(a) ?? 1)
              ) {
                skipped++
                continue
              }
              const Ep = firstMd(p)?.endJdUt
              const Em = firstMd(m)?.endJdUt
              expect(Ep !== undefined && Em !== undefined, tag).toBe(true)
              const fd = ((Ep as number) - (Em as number)) / 2 // days per minute of birth time
              const rel = Math.abs(fd - sens.daysPerMinute) / Math.abs(sens.daysPerMinute)
              worst = Math.max(worst, rel)
              expect(rel, `${tag}: finite difference ${fd} vs daysPerMinute ${sens.daysPerMinute}`).toBeLessThanOrEqual(0.02)
              expect(sens.measuredAt, tag).toBe(firstMd(a)?.endJdUt)
              expect(sens.method, tag).toBe(seed === 'lagna' && a.system === 'vimshottari' ? 'longitude' : method)
              expect(sens.seed, tag).toBe(a.system === 'vimshottari' ? seed : 'moon')
              seen.add(`${a.system}|${sens.method}|${sens.seed}|${sens.basis}|${yearLength}`)
              checked++
            }
          }
        }
      }
    }
    // Every system, method, seed, basis and year length was actually measured (not skipped away).
    for (const yl of ALL_YEAR_LENGTHS) {
      for (const sys of ['vimshottari', 'yogini'] as const) {
        for (const m of ['longitude', 'time'] as const) expect(seen.has(`${sys}|${m}|moon|nakshatra|${yl}`), `${sys} ${m} ${yl}`).toBe(true)
      }
      expect(seen.has(`vimshottari|longitude|lagna|nakshatra|${yl}`), `lagna ${yl}`).toBe(true)
      for (const m of ['longitude', 'time'] as const) {
        for (const basis of ['ashtottariGroup', 'abhijitPart'] as const) {
          expect(seen.has(`ashtottari|${m}|moon|${basis}|${yl}`), `ashtottari ${m} ${basis} ${yl}`).toBe(true)
        }
      }
    }
    expect(checked).toBeGreaterThan(600)
    expect(skipped).toBeLessThan(checked / 5)
    expect(worst).toBeLessThan(0.02)
  })
})

describe('dashas §1.8 seed sensitivity: fields and null cases', () => {
  const AMI_JD = 2430643.8958333335
  const AMI_GEO = { lat: 25.45, lon: 81.85, elevation: 0 }

  it('the reported fields reproduce daysPerMinute (linear years: a = 1, ydEff = yearDays)', () => {
    const s = S()
    const eph = seDashaEphemeris(s, AMI_GEO)
    const moon = siderealPosition(AMI_JD, 'Mo', s)
    const t = vimshottari({ jdBirthUt: AMI_JD, moonLon: moon.lon, lagnaLon: 0 }, s, eph)
    const x = t.seedSensitivity
    expect(x).toMatchObject({
      system: 'vimshottari',
      basis: 'nakshatra',
      method: 'longitude',
      seed: 'moon',
      spanDeg: NAKSHATRA_SPAN_DEG,
      spanDays: null,
      seedSpeedDegPerDay: moon.speedLon,
      yearDaysEff: 365.256363004,
      measuredAt: firstMd(t)?.endJdUt,
    })
    const md = firstMd(t) as DashaPeriod
    expect(x?.firstLordYears).toBe(md.endYearsFromBirth - md.startYearsFromBirth)
    expect(x?.daysPerMinute).toBe(seedDaysPerMinute(1, moon.speedLon / (40 / 3), x?.firstLordYears ?? NaN, 365.256363004))
    // A later birth moves the dates earlier: the Moon term dominates the +1/1440 of the birth instant.
    expect(x?.daysPerMinute).toBeLessThan(0)
  })

  it('calendarYear: ydEff is the civil year containing E approached from below (365 or 366 d)', () => {
    const s = S({ dasha: { dasha: { yearLength: 'calendarYear' } } })
    const eph = seDashaEphemeris(s, AMI_GEO)
    const t = vimshottari(
      { jdBirthUt: AMI_JD, moonLon: siderealPosition(AMI_JD, 'Mo', s).lon, lagnaLon: 0, calendarZone: { kind: 'iana', zone: 'Asia/Kolkata' } },
      s,
      eph,
    )
    const x = t.seedSensitivity
    expect(x).not.toBeNull()
    expect([365, 366]).toContain(Math.round(x?.yearDaysEff ?? NaN))
    expect(Math.abs((x?.yearDaysEff ?? NaN) - Math.round(x?.yearDaysEff ?? NaN))).toBeLessThan(1 / 24 + 1e-9) // ≤ 1 h of offset change
    // k = ceil(Y_E) − 1: the civil year [A(k), A(k + 1)) that contains E. Births are chosen so that this year and the
    // next one differ in length (a leap year on one side), so the wrong year would be visible.
    const zone: DashaCalendarZone = { kind: 'fixed', offsetMinutes: 330 }
    let found = 0
    for (let i = 0; i < 40 && found < 3; i++) {
      const jd = AMI_JD + 97.3 * i
      const ti = vimshottari({ jdBirthUt: jd, moonLon: siderealPosition(jd, 'Mo', s).lon, lagnaLon: 0, calendarZone: zone }, s, eph)
      const yE = (firstMd(ti) as DashaPeriod).endYearsFromBirth
      const A = makeCalendarYearModel(jd, zone).anniversary
      const k = Math.ceil(yE) - 1
      if (A(k + 1) - A(k) === A(k + 2) - A(k + 1)) continue
      expect(ti.seedSensitivity?.yearDaysEff).toBe(A(k + 1) - A(k))
      expect(ti.seedSensitivity?.measuredAt).toBe(makeCalendarYearModel(jd, zone).instant(yE))
      found++
    }
    expect(found).toBe(3)
  })

  it('trueSolarSidereal: a = Sun speed at birth / at E and ydEff = 360 / Sun speed at E', () => {
    const s = S({ dasha: { dasha: { yearLength: 'trueSolarSidereal' } } })
    const eph = seDashaEphemeris(s, AMI_GEO)
    const moon = siderealPosition(AMI_JD, 'Mo', s)
    const t = vimshottari({ jdBirthUt: AMI_JD, moonLon: moon.lon, lagnaLon: 0 }, s, eph)
    const x = t.seedSensitivity
    const E = firstMd(t)?.endJdUt as number
    const sunE = siderealPosition(E, 'Su', s).speedLon
    const sunB = siderealPosition(AMI_JD, 'Su', s).speedLon
    expect(x?.yearDaysEff).toBe(360 / sunE)
    expect(x?.daysPerMinute).toBe(seedDaysPerMinute(sunB / sunE, moon.speedLon / (40 / 3), x?.firstLordYears ?? NaN, 360 / sunE))
  })

  it('Lagna seed: central difference over ±60 s; null without an observer (no Lagna function)', () => {
    const s = S({ dasha: { vimshottari: { seed: 'lagna' } } })
    const eph = seDashaEphemeris(s, AMI_GEO)
    const lagna = lagnaPosition(AMI_JD, AMI_GEO, s).lon
    const t = vimshottari({ jdBirthUt: AMI_JD, moonLon: 0, lagnaLon: lagna }, s, eph)
    const v = lagnaSpeedDegPerDay(eph, AMI_JD) as number
    expect(LAGNA_SPEED_HALF_STEP_DAYS).toBe(60 / 86400)
    const hi = lagnaPosition(AMI_JD + 60 / 86400, AMI_GEO, s).lon
    const lo = lagnaPosition(AMI_JD - 60 / 86400, AMI_GEO, s).lon
    expect(Math.abs(v - (((hi - lo + 540) % 360) - 180) / (120 / 86400))).toBeLessThan(1e-6)
    expect(v).toBeGreaterThan(200) // ≈ 360°/sidereal day, faster or slower with the rising sign
    expect(v).toBeLessThan(800)
    expect(t.seedSensitivity).toMatchObject({ seed: 'lagna', method: 'longitude', seedSpeedDegPerDay: v })
    expect(vimshottari({ jdBirthUt: AMI_JD, moonLon: 0, lagnaLon: lagna }, s, seDashaEphemeris(s, null)).seedSensitivity).toBeNull()
  })

  it('null for Chara, and when the engine has no ephemeris (seed speed unknown)', () => {
    const s = S()
    const geo = AMI_GEO
    const lons = Object.fromEntries(PLANET_IDS.map((p) => [p, siderealPosition(AMI_JD, p, s).lon])) as Record<PlanetId, number>
    const lagnaLon = lagnaPosition(AMI_JD, geo, s).lon
    const d = computeDashas({ jdBirthUt: AMI_JD, lagnaLon, lons }, s, seDashaEphemeris(s, geo))
    expect(d.chara.seedSensitivity).toBeNull()
    for (const sys of ['vimshottari', 'yogini', 'ashtottari'] as const) expect(d[sys].seedSensitivity, sys).not.toBeNull()
    const bare = computeDashas({ jdBirthUt: AMI_JD, lagnaLon, lons }, s)
    for (const sys of ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const) expect(bare[sys].seedSensitivity, sys).toBeNull()
    expect(chara({ jdBirthUt: AMI_JD, lagnaLon, chart: charaChartFromLongitudes(lagnaLon, lons) }, s, seDashaEphemeris(s, geo)).seedSensitivity).toBeNull()
  })
})
