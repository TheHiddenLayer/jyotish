import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartWarning, DignityKey, GeoPosition, PlanetId, StarPlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { gregorianToJd } from '@engine/math'
import { apparentMagnitude, bodyPositions, combustion, initEphemeris } from '@engine/ephemeris'
import { computeAvasthas, computeDignity, dignityOf, grahaYuddha } from '@engine/dignity'
import { dms } from '../vargas/md'

const S = DEFAULT_CALC_SETTINGS
const NAISARGIKA = mergeCalcSettings({ jaimini: { dignity: { relationshipMode: 'naisargika' } } })
const GEO0: GeoPosition = { lat: 0, lon: 0, elevation: 0 }

beforeAll(() => initEphemeris(resolve('resources/ephe')))

interface ChartCase {
  name: string
  jdUt: number
  geo: GeoPosition
  /** sign index + d°m′s″ as printed in jaimini-misc §13 */
  printed: Record<Exclude<PlanetId, 'Ke'>, [number, number, number, number]>
  dignity: Record<'Su' | 'Mo' | 'Ma' | 'Me' | 'Ju' | 'Ve' | 'Sa', DignityKey>
}

// jaimini-misc §13 end-to-end charts (SCRIPT, pyswisseph, Lahiri, mean node)
const CHARTS: ChartCase[] = [
  {
    name: 'C-A 1947-08-15 00:00 IST New Delhi',
    jdUt: gregorianToJd(1947, 8, 14, 18.5),
    geo: { lat: 28.6139, lon: 77.209, elevation: 0 },
    printed: {
      Su: [3, 27, 59, 20], Mo: [3, 3, 59, 1], Ma: [2, 7, 27, 22], Me: [3, 13, 40, 27], Ju: [6, 25, 52, 40],
      Ve: [3, 22, 33, 40], Sa: [3, 20, 28, 23], Ra: [1, 5, 4, 11],
    },
    dignity: { Su: 'neutral', Mo: 'own', Ma: 'neutral', Me: 'greatEnemy', Ju: 'neutral', Ve: 'greatEnemy', Sa: 'greatEnemy' },
  },
  {
    name: 'C-B 1990-06-15 10:30 IST Mumbai',
    jdUt: gregorianToJd(1990, 6, 15, 5),
    geo: { lat: 19.076, lon: 72.8777, elevation: 0 },
    printed: {
      Su: [2, 0, 7, 25], Mo: [10, 17, 44, 55], Ma: [11, 17, 6, 15], Me: [1, 11, 27, 54], Ju: [2, 22, 5, 57],
      Ve: [0, 24, 42, 26], Sa: [9, 0, 19, 18], Ra: [9, 15, 59, 10],
    },
    dignity: { Su: 'friend', Mo: 'friend', Ma: 'greatFriend', Me: 'greatFriend', Ju: 'neutral', Ve: 'friend', Sa: 'own' },
  },
  {
    name: 'C-C 2000-01-01 12:00 UTC London',
    jdUt: 2451545.0,
    geo: { lat: 51.5074, lon: -0.1278, elevation: 0 },
    printed: {
      Su: [8, 16, 30, 57], Mo: [6, 19, 28, 14], Ma: [10, 4, 6, 36], Me: [8, 8, 2, 10], Ju: [0, 1, 24, 0],
      Ve: [7, 7, 42, 45], Sa: [0, 16, 32, 33], Ra: [3, 11, 11, 15],
    },
    dignity: { Su: 'neutral', Mo: 'friend', Ma: 'friend', Me: 'enemy', Ju: 'greatFriend', Ve: 'friend', Sa: 'debilitated' },
  },
]

const printedLon = (x: [number, number, number, number]): number => 30 * x[0] + dms(x[1], x[2], x[3])

describe('jaimini-misc §13 end-to-end charts: dignities (printed longitudes, pure)', () => {
  it.each(CHARTS)('$name', (c) => {
    const lons = {} as Record<PlanetId, number>
    for (const p of PLANET_IDS) {
      lons[p] = p === 'Ke' ? (printedLon(c.printed.Ra) + 180) % 360 : printedLon(c.printed[p])
    }
    const signs = Object.fromEntries(PLANET_IDS.map((p) => [p, Math.floor(lons[p] / 30)])) as Record<PlanetId, number>
    for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) {
      expect([p, dignityOf(p, lons[p], signs, S)]).toEqual([p, c.dignity[p]])
    }
  })
  it('C-A naisargika mode: SU FRIEND, MO OWN, others ENEMY', () => {
    const c = CHARTS[0]
    if (c === undefined) throw new Error('chart')
    const lons = Object.fromEntries((['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const).map((p) => [p, printedLon(c.printed[p])])) as Record<PlanetId, number>
    const exp: Record<string, DignityKey> = { Su: 'friend', Mo: 'own', Ma: 'enemy', Me: 'enemy', Ju: 'enemy', Ve: 'enemy', Sa: 'enemy' }
    for (const [p, d] of Object.entries(exp)) expect([p, dignityOf(p as PlanetId, lons[p as PlanetId], {}, NAISARGIKA)]).toEqual([p, d])
  })
})

describe('jaimini-misc §13 end-to-end charts with the Swiss Ephemeris (computeDignity)', () => {
  it.each(CHARTS)('$name', (c) => {
    const bodies = bodyPositions(c.jdUt, c.geo, S)
    for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra'] as const) {
      // ±1″ (same engine) against the printed d°m′s″ (printed values are truncated/rounded to 1″)
      expect([p, Math.abs(bodies[p].lon - printedLon(c.printed[p])) * 3600 < 1.0001]).toEqual([p, true])
    }
    const warnings: ChartWarning[] = []
    const res = computeDignity({ bodies, combustion: combustion(c.jdUt, c.geo, bodies, S, warnings), settings: S, warnings })
    for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) expect([p, res.dignity[p]]).toEqual([p, c.dignity[p]])
    // negative check: no yuddha pairs in C-A, C-B, C-C
    expect(res.yuddha).toEqual([])
    expect(res.yuddhaExcluded).toEqual([])
    expect(res.rasiAspects).toHaveLength(12)
    expect(res.relationships.compound.Su.Mo).toBeDefined()
    expect(warnings).toEqual([])
  })
  it('C-A avasthas from the ephemeris', () => {
    const c = CHARTS[0]
    if (c === undefined) throw new Error('chart')
    const b = bodyPositions(c.jdUt, c.geo, S)
    const lons = Object.fromEntries(PLANET_IDS.map((p) => [p, b[p].lon])) as Record<PlanetId, number>
    const av = computeAvasthas(lons, S)
    expect(av.baladi).toMatchObject({ Su: 'BALA', Mo: 'MRITA', Ma: 'KUMARA', Me: 'YUVA', Ju: 'MRITA', Ve: 'KUMARA', Sa: 'KUMARA' })
    expect(av.jagradadi).toMatchObject({ Mo: 'JAGRAT', Su: 'SWAPNA', Me: 'SUSHUPTI', Ve: 'SUSHUPTI', Sa: 'SUSHUPTI' })
  })
})

describe('graha yuddha at the spec instants (Swiss Ephemeris latitudes; astro-core §7.4)', () => {
  const NOT_COMBUST: Record<StarPlanetId, boolean> = { Ma: false, Me: false, Ju: false, Ve: false, Sa: false }
  const star = (jd: number): Record<StarPlanetId, { lon: number; lat: number }> => {
    const b = bodyPositions(jd, GEO0, S)
    return { Ma: b.Ma, Me: b.Me, Ju: b.Ju, Ve: b.Ve, Sa: b.Sa }
  }
  const run = (jd: number, over: Partial<typeof S.core.grahaYuddha> = {}): ReturnType<typeof grahaYuddha> =>
    grahaYuddha({ bodies: star(jd), combust: NOT_COMBUST }, { ...S.core.grahaYuddha, ...over })
  // jaimini-misc T-GY: instant, pair, sep, β_a, β_b, winner (northernLatitude)
  const GY: [string, number, StarPlanetId, StarPlanetId, number, number, number, StarPlanetId][] = [
    ['GY-01', gregorianToJd(2020, 12, 21, 18), 'Ju', 'Sa', 0.001603, -0.480279, -0.378506, 'Sa'],
    ['GY-02', gregorianToJd(2017, 10, 5, 12), 'Ma', 'Ve', 0.122392, 1.170225, 1.371747, 'Ve'],
    ['GY-03', gregorianToJd(2016, 8, 27, 22), 'Ve', 'Ju', 0.020225, 1.167496, 1.100297, 'Ve'],
    ['GY-04', gregorianToJd(2023, 3, 2, 12), 'Ve', 'Ju', 0.265865, -0.605917, -1.107113, 'Ve'],
    ['GY-05', gregorianToJd(2024, 8, 14, 12), 'Ma', 'Ju', 0.069546, -0.389589, -0.693972, 'Ma'],
  ]
  it.each(GY)('%s', (_id, jd, a, b, sep, latA, latB, winner) => {
    const r = run(jd)
    expect(r.excluded).toEqual([])
    const pr = r.yuddha.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a))
    if (pr === undefined) throw new Error('pair not found')
    expect(Math.abs(pr.separationDeg - sep)).toBeLessThan(2e-6)
    const la = pr.a === a ? pr.latA : pr.latB
    const lb = pr.a === a ? pr.latB : pr.latA
    expect(Math.abs(la - latA)).toBeLessThan(2e-6)
    expect(Math.abs(lb - latB)).toBeLessThan(2e-6)
    expect([pr.winner, pr.loser, pr.rule]).toEqual([winner, winner === a ? b : a, 'northernLatitude'])
    expect(pr.magA).toBeNull()
  })
  it('astro-core §7.4.9 instants: pairs and victors; 2000-01-01 has none', () => {
    const cases: [number, [StarPlanetId, StarPlanetId, StarPlanetId, StarPlanetId][]][] = [
      [gregorianToJd(2020, 12, 21, 0), [['Ju', 'Sa', 'Sa', 'Ju']]],
      [gregorianToJd(2023, 3, 2, 0), [['Me', 'Sa', 'Sa', 'Me'], ['Ju', 'Ve', 'Ve', 'Ve']]],
      [gregorianToJd(2024, 4, 10, 0), [['Ma', 'Sa', 'Ma', 'Ma']]],
      [gregorianToJd(2024, 3, 21, 12), [['Ve', 'Sa', 'Ve', 'Ve']]],
      [gregorianToJd(2026, 1, 9, 0), [['Ma', 'Ve', 'Ve', 'Ma']]],
      [gregorianToJd(2000, 1, 1, 0), []],
    ]
    for (const [jd, exp] of cases) {
      const nl = run(jd)
      const ll = run(jd, { victorRule: 'lesserLongitude' })
      expect(nl.yuddha.map((p) => [p.a, p.b, p.winner, p.rule])).toEqual(exp.map((e) => [e[0], e[1], e[2], 'northernLatitude']))
      expect(ll.yuddha.map((p) => [p.a, p.b, p.winner, p.rule])).toEqual(exp.map((e) => [e[0], e[1], e[3], 'lesserLongitude']))
      expect([nl.excluded, ll.excluded]).toEqual([[], []])
    }
  })
  it('plan-fixes E7: 2023-03-02 12:00 IST New Delhi under brightness, Mercury beats Saturn (chart magnitudes)', () => {
    const geo: GeoPosition = { lat: 28.6139, lon: 77.209, elevation: 0 }
    const jd = gregorianToJd(2023, 3, 2, 6.5)
    const settings = mergeCalcSettings({ core: { grahaYuddha: { victorRule: 'brightness' } } })
    const bodies = bodyPositions(jd, geo, settings)
    const warnings: ChartWarning[] = []
    const magnitudes = { Ma: apparentMagnitude(jd, 'Ma'), Me: apparentMagnitude(jd, 'Me'), Ju: apparentMagnitude(jd, 'Ju'), Ve: apparentMagnitude(jd, 'Ve'), Sa: apparentMagnitude(jd, 'Sa') }
    const d = computeDignity({ bodies, combustion: combustion(jd, geo, bodies, settings, warnings), magnitudes, settings, warnings })
    const meSa = d.yuddha.find((y) => y.a === 'Me' && y.b === 'Sa')
    expect([meSa?.winner, meSa?.loser, meSa?.rule]).toEqual(['Me', 'Sa', 'brightness'])
    expect(warnings.filter((w) => w.code === 'YUDDHA_FALLBACK' || w.code === 'YUDDHA_SAMAGAMA')).toEqual([])
  })
  it('plan-fixes E7: 2020-12-11 12:00 IST, Jupiter/Saturn at war under orb 1.5 and not under the default orb 1', () => {
    const jd = gregorianToJd(2020, 12, 11, 6.5)
    const sep = Math.abs(((star(jd).Ju.lon - star(jd).Sa.lon + 540) % 360) - 180)
    expect(sep).toBeGreaterThan(1)
    expect(sep).toBeLessThan(1.5)
    expect(run(jd, { maxSeparationDeg: 1.5 }).yuddha.map((y) => [y.a, y.b])).toEqual([['Ju', 'Sa']])
    expect(run(jd).yuddha).toEqual([])
  })
})
