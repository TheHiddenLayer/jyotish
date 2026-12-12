/**
 * The chart-level tests that plan-fixes E7 names for Shadbala (Moon pakṣa at the syzygies; the two yuddha charts), on
 * full computed charts. Instants and geometry come from pyswisseph 2.10.03 (apparent geocentric ecliptic longitudes
 * and latitudes from `swe.calc_ut` with SEFLG_SWIEPH and the SE files of resources/ephe; magnitudes `swe.pheno_ut`
 * attribute 4), not from this repository's code; expected values follow from the rule text of strength §B3.2 and
 * astro-core §7.4.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, DeepPartial, GeoPosition, ShadbalaPlanet } from '@shared/types'
import { computeStrength } from '@engine/shadbala'
import { computeChart, initEphemeris } from '@engine/index'
import { mergeCalcSettings } from '@engine/settings'
import { EPHE } from './md'

beforeAll(() => initEphemeris(EPHE))

const MODES = ['ramanAshtami', 'byNature', 'alwaysBenefic'] as const
type MoonMode = (typeof MODES)[number]
const TEN_MIN = 10 / 1440

/** The Moon's own Pakṣa bala counted in the total: Kala paksha + Cheshta (2 × single under either bookkeeping, §B3.2). */
function moonPakshaInTotal(jd: number, geo: GeoPosition, moonMode: MoonMode, smc: 'bphs' | 'raman'): number {
  const s = mergeCalcSettings({ strength: { shadbala: { paksha: { moonMode }, sunMoonCheshta: smc } } } as DeepPartial<CalcSettings>)
  const sb = computeStrength(jd, geo, s).shadbala
  if (sb === null) throw new Error(`shadbala null at ${jd}`)
  const mo: ShadbalaPlanet = sb.Mo
  return mo.paksha + mo.cheshta
}

/**
 * Syzygies (pyswisseph: norm360(λMo − λSu) = 180 or 0 by bisection to 1e-9 d; the elongation does not depend on the
 * ayanamsa). Within ±10 min the elongation moves less than 0.11°, so the single value x = fold(e)/3 stays within 0.04
 * of 60 (Full Moon) or of 0 (New Moon).
 */
const FULL_MOONS: readonly { jd: number; geo: GeoPosition; label: string }[] = [
  // 2024-04-23 23:48:59 UT (published Full Moon 23:49 UTC), New Delhi: the plan-fixes E7 finding's chart
  { jd: 2460424.4923483264, geo: { lat: 28.6139, lon: 77.209, elevation: 0 }, label: 'New Delhi 2024-04-23' },
  { jd: 2460099.653984507, geo: { lat: 40.4168, lon: -3.7038, elevation: 0 }, label: 'Madrid 2023-06-04' },
  { jd: 2468338.5342288185, geo: { lat: -33.8688, lon: 151.2093, elevation: 0 }, label: 'Sydney 2045-12-24' },
  { jd: 2472059.5280720973, geo: { lat: 19.076, lon: 72.8777, elevation: 0 }, label: 'Mumbai 2056-03-02' },
]
const NEW_MOONS: readonly { jd: number; geo: GeoPosition; label: string }[] = [
  { jd: 2482261.704105537, geo: { lat: 13.0827, lon: 80.2707, elevation: 0 }, label: 'Chennai 2084-02-06' },
  { jd: 2468205.235611246, geo: { lat: 51.5074, lon: -0.1278, elevation: 0 }, label: 'London 2045-08-12' },
  { jd: 2480874.5422537094, geo: { lat: -23.5505, lon: -46.6333, elevation: 0 }, label: 'São Paulo 2080-04-20' },
]

describe('plan-fixes E7 Moon pakṣa at the syzygies (strength §B3.2), full charts', () => {
  it('New Delhi 2024-04-23 Full Moon ±10 min: byNature drops ≈120 virupas (the finding); ramanAshtami and alwaysBenefic stay ≈120', () => {
    const fm = FULL_MOONS[0]
    if (fm === undefined) throw new Error('no chart')
    for (const smc of ['bphs', 'raman'] as const) {
      const before = (m: MoonMode): number => moonPakshaInTotal(fm.jd - TEN_MIN, fm.geo, m, smc)
      const after = (m: MoonMode): number => moonPakshaInTotal(fm.jd + TEN_MIN, fm.geo, m, smc)
      // byNature: waxing (benefic, x ≈ 60) before, waning (malefic, 60 − x ≈ 0) after
      expect(before('byNature'), smc).toBeGreaterThan(119.9)
      expect(after('byNature'), smc).toBeLessThan(0.1)
      expect(before('byNature') - after('byNature'), smc).toBeGreaterThan(119.8)
      // ramanAshtami (e in [84, 264) on both sides) and alwaysBenefic: benefic x ≈ 60 on both sides
      for (const m of ['ramanAshtami', 'alwaysBenefic'] as const) {
        expect(before(m), `${smc} ${m}`).toBeGreaterThan(119.9)
        expect(after(m), `${smc} ${m}`).toBeGreaterThan(119.9)
        expect(Math.abs(before(m) - after(m)), `${smc} ${m}`).toBeLessThan(1)
      }
    }
  })

  it('every Full and New Moon: |Δ(paksha + cheshta)| < 1 virupa under ramanAshtami and alwaysBenefic; byNature steps ≈120', () => {
    for (const [list, kind] of [[FULL_MOONS, 'full'], [NEW_MOONS, 'new']] as const) {
      for (const z of list) {
        const v = {} as Record<MoonMode, [number, number]>
        for (const m of MODES) v[m] = [moonPakshaInTotal(z.jd - TEN_MIN, z.geo, m, 'bphs'), moonPakshaInTotal(z.jd + TEN_MIN, z.geo, m, 'bphs')]
        for (const m of ['ramanAshtami', 'alwaysBenefic'] as const) expect(Math.abs(v[m][0] - v[m][1]), `${z.label} ${m}`).toBeLessThan(1)
        // byNature: 2(x) → 2(60 − x) at Full Moon, 2(60 − x) → 2x at New Moon: ≈ 120 down either way
        expect(v.byNature[0] - v.byNature[1], `${z.label} byNature`).toBeGreaterThan(119.8)
        // levels: New Moon is malefic under ramanAshtami (≈120 in the total), benefic x ≈ 0 under alwaysBenefic
        expect(Math.min(...v.ramanAshtami), `${z.label} ramanAshtami level`).toBeGreaterThan(119.9)
        if (kind === 'full') expect(Math.min(...v.alwaysBenefic), `${z.label} alwaysBenefic level`).toBeGreaterThan(119.9)
        else expect(Math.max(...v.alwaysBenefic), `${z.label} alwaysBenefic level`).toBeLessThan(0.1)
      }
    }
  })
})

const delhiNoon = (year: number, month: number, day: number): ChartInput => ({
  name: `Delhi ${year}-${month}-${day} 12:00 IST`,
  dateTime: { year, month, day, hour: 12, minute: 0, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
})
const yuddhaSettings = (gy: Record<string, unknown>): CalcSettings => mergeCalcSettings({ core: { grahaYuddha: gy } } as DeepPartial<CalcSettings>)

describe('plan-fixes E7 yuddha charts (strength §B3.6 consumes astro-core §7.4)', () => {
  // pyswisseph at 2023-03-02 06:30 UT: Me − Sa = −0.529°, β Me −2.147°, β Sa −1.276°, V Me −0.663, V Sa +0.892;
  // Ju − Ve = −0.037° (a second, separate war).
  it('Delhi 2023-03-02 12:00 IST: Mercury beats Saturn under brightness (Saturn under northernLatitude), in both units', () => {
    for (const [rule, winner, loser] of [['brightness', 'Me', 'Sa'], ['northernLatitude', 'Sa', 'Me']] as const) {
      const chart = computeChart(delhiNoon(2023, 3, 2), yuddhaSettings({ victorRule: rule }))
      const pair = chart.dignity.yuddha.find((p) => p.a === 'Me' && p.b === 'Sa')
      expect(pair, rule).toBeDefined()
      expect(pair?.winner, rule).toBe(winner)
      expect(pair?.loser, rule).toBe(loser)
      const war = (chart.strength.context?.yuddha ?? []).find((w) => (w.victor === 'Me' && w.loser === 'Sa') || (w.victor === 'Sa' && w.loser === 'Me'))
      expect(war?.victor, rule).toBe(winner)
      expect(war?.loser, rule).toBe(loser)
      const sb = chart.strength.shadbala
      if (sb === null) throw new Error('shadbala null')
      // Mercury and Saturn take part in this war only, so their Yuddha bala is ±its amount
      expect(war?.amount ?? NaN, rule).toBeGreaterThan(0)
      expect(sb[winner].yuddha, rule).toBeCloseTo(war?.amount ?? NaN, 12)
      expect(sb[loser].yuddha, rule).toBeCloseTo(-(war?.amount ?? NaN), 12)
    }
  })

  // pyswisseph at 2020-12-11 06:30 UT: Ju − Sa = −1.159°.
  it('Delhi 2020-12-11 12:00 IST: a Jupiter/Saturn war at orb 1.5 in both units, none at orb 1', () => {
    for (const [orb, war] of [[1.5, true], [1, false]] as const) {
      const chart = computeChart(delhiNoon(2020, 12, 11), yuddhaSettings({ maxSeparationDeg: orb }))
      const inDignity = chart.dignity.yuddha.some((p) => p.a === 'Ju' && p.b === 'Sa')
      const inStrength = (chart.strength.context?.yuddha ?? []).some((w) => [w.victor, w.loser].sort().join() === 'Ju,Sa')
      expect(inDignity, `orb ${orb}`).toBe(war)
      expect(inStrength, `orb ${orb}`).toBe(war)
      const sb = chart.strength.shadbala
      if (sb === null) throw new Error('shadbala null')
      if (!war) {
        expect(sb.Ju.yuddha, `orb ${orb}`).toBe(0)
        expect(sb.Sa.yuddha, `orb ${orb}`).toBe(0)
      }
    }
  })
})
