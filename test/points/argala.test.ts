// Argalā (spec docs/spec/points.md §7): a fixture chart worked by hand under the three reversal states, constructed
// cases for vipareeta argalā and the natures it reads, and the chart wiring. External vectors are in
// e9-external.test.ts. Every expected value below is applied by hand from the spec to the listed sign occupancy.
import { beforeAll, describe, expect, it } from 'vitest'
import type { ArgalaAtReference, ArgalaResult, ChartResult, DeepPartial, PlanetId, PointsSettings, SignIndex, StrengthSettings } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { argalaAtSign, argalaMalefics, argalaOutcome, argalaReversalMode } from '@engine/argala'
import { splitLongitude } from '@engine/math'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { chennai1996, initEphe } from './helpers'

beforeAll(initEphe)

type ArgalaPatch = DeepPartial<PointsSettings['argala']>
const argalaSettings = (patch: ArgalaPatch = {}): PointsSettings['argala'] => mergeCalcSettings({ points: { argala: patch } }).points.argala
const COMMON = DEFAULT_CALC_SETTINGS.strength.common

/** "Su Me | Ve | argala": givers | obstructors | outcome, '-' for none. */
function parseEntry(text: string): { givers: PlanetId[]; obstructors: PlanetId[]; outcome: string } {
  const [g, o, outcome] = text.split('|').map((x) => x.trim()) as [string, string, string]
  const list = (s: string): PlanetId[] => (s === '-' ? [] : (s.split(/\s+/) as PlanetId[]))
  return { givers: list(g), obstructors: list(o), outcome }
}

const HOUSES: [number, number][] = [
  [2, 12],
  [4, 10],
  [11, 3],
  [5, 9],
  [3, 11],
]

/** Checks one reference against five hand-worked entries and the signs they are counted in. */
function expectReference(at: Omit<ArgalaAtReference, 'reference'>, signs: [number, number][], entries: string[], label: string): void {
  expect(at.entries.map((e) => e.houses), label).toEqual(HOUSES)
  expect(at.entries.map((e) => e.signs), `${label} signs`).toEqual(signs)
  for (const [i, text] of entries.entries()) {
    const want = parseEntry(text)
    const e = at.entries[i]
    if (e === undefined) throw new Error(`${label}: entry ${i} missing`)
    const where = `${label} ${JSON.stringify(e.houses)}`
    expect(e.givers, `${where} givers`).toEqual(want.givers)
    expect(e.obstructors, `${where} obstructors`).toEqual(want.obstructors)
    expect(e.outcome, `${where} outcome`).toBe(want.outcome)
    expect(e.counts, `${where} counts`).toEqual({ givers: want.givers.length, obstructors: want.obstructors.length })
  }
}

const forwardSigns = (R: number): [number, number][] => HOUSES.map(([n, m]) => [(R + n - 1) % 12, (R + m - 1) % 12])

describe('points §7.5 outcome by count', () => {
  it('none without givers; argala with more (or no) obstructors; tie on equal counts; obstructed otherwise', () => {
    expect(argalaOutcome(0, 0)).toBe('none')
    expect(argalaOutcome(0, 3)).toBe('none')
    expect(argalaOutcome(1, 0)).toBe('argala')
    expect(argalaOutcome(3, 2)).toBe('argala')
    expect(argalaOutcome(2, 2)).toBe('tie')
    expect(argalaOutcome(1, 2)).toBe('obstructed')
  })
  it('§7.4 effective reversal: Rahu reversal acts only together with Ketu reversal', () => {
    expect(argalaReversalMode(argalaSettings())).toBe('none')
    expect(argalaReversalMode(argalaSettings({ rahuReversal: true }))).toBe('none')
    expect(argalaReversalMode(argalaSettings({ ketuReversal: true }))).toBe('ketu')
    expect(argalaReversalMode(argalaSettings({ ketuReversal: true, rahuReversal: true }))).toBe('nodes')
  })
})

/**
 * Fixture chart 1996-12-07 10:34 IST, Chennai (mean nodes, Lahiri). Its sign occupancy, checked first:
 *   Cp Lagna (22°27′) · Le Ma · Vi Ra · Li Mo Ve · Sc Su · Sg Me Ju · Pi Sa Ke · Ar Ta Ge Cn Cp Aq empty.
 * Moon waning (Li 7° behind Sc 22° Sun: forward arc ≈ 315°) → malefic; Mercury in Sg with Jupiter only → benefic.
 * Houses from Cp: 1 Cp, 2 Aq, 3 Pi, 4 Ar, 5 Ta, 6 Ge, 7 Cn, 8 Le, 9 Vi, 10 Li, 11 Sc, 12 Sg. AL: Lagna lord Saturn is
 * 3rd from Cp (in Pi); 3rd from Pi is Ta, the 5th from the Lagna (no BPHS 29 exception) → AL Ta.
 */
describe('argalā on the fixture chart (points §7, §11.2)', () => {
  let base: ChartResult
  const argalaOf = (patch: ArgalaPatch): ArgalaResult => {
    const a = chennai1996({ points: { argala: patch } }).argala
    if (a === undefined) throw new Error('argala not computed')
    return a
  }
  beforeAll(() => {
    base = chennai1996()
  })

  it('the sky: signs, natures and AL as listed above', () => {
    const signs = Object.fromEntries(PLANET_IDS.map((p) => [p, splitLongitude(base.bodies[p].lon).sign]))
    expect(signs).toEqual({ Su: 7, Mo: 6, Ma: 4, Me: 8, Ju: 8, Ve: 6, Sa: 11, Ra: 5, Ke: 11 })
    expect(splitLongitude(base.lagna.lon).sign).toBe(9)
    // every graha is more than 4° inside its sign, so the occupancy does not hang on an arcsecond
    for (const p of PLANET_IDS) expect(Math.min(splitLongitude(base.bodies[p].lon).deg, 30 - splitLongitude(base.bodies[p].lon).deg), p).toBeGreaterThan(4)
    expect(base.arudhas.al).toBe(1)
    const lons = Object.fromEntries(PLANET_IDS.map((p) => [p, base.bodies[p].lon])) as Record<PlanetId, number>
    expect(argalaMalefics(lons, COMMON)).toEqual({ Su: true, Mo: true, Ma: true, Me: false, Ju: false, Ve: false, Sa: true, Ra: true, Ke: true })
  })

  /**
   * Hand-worked entries with forward counting, by reference sign (Cp = house 1 … Sg = house 12; Ta is also AL). No
   * reference has 3 malefics in its 3rd, so the vipareeta entry [3,11] never has givers; it lists the grahas of the
   * 11th as obstructors (§7.3, §10 D-18), the givers of the [11,3] entry in the same row.
   */
  const FORWARD: Record<number, string[]> = {
    9: ['- | Me Ju | none', '- | Mo Ve | none', 'Su | Sa Ke | obstructed', '- | Ra | none', '- | Su | none'], // h1 Cp
    10: ['Sa Ke | - | argala', '- | Su | none', 'Me Ju | - | argala', '- | Mo Ve | none', '- | Me Ju | none'], // h2 Aq
    11: ['- | - | none', '- | Me Ju | none', '- | - | none', '- | Su | none', '- | - | none'], // h3 Pi (Sa Ke)
    0: ['- | Sa Ke | none', '- | - | none', '- | - | none', 'Ma | Me Ju | obstructed', '- | - | none'], // h4 Ar
    1: ['- | - | none', 'Ma | - | argala', 'Sa Ke | - | argala', 'Ra | - | argala', '- | Sa Ke | none'], // h5 Ta, AL
    2: ['- | - | none', 'Ra | Sa Ke | obstructed', '- | Ma | none', 'Mo Ve | - | argala', '- | - | none'], // h6 Ge (3rd: Ma only)
    3: ['Ma | - | argala', 'Mo Ve | - | argala', '- | Ra | none', 'Su | Sa Ke | obstructed', '- | - | none'], // h7 Cn
    4: ['Ra | - | argala', 'Su | - | argala', '- | Mo Ve | none', 'Me Ju | - | argala', '- | - | none'], // h8 Le (3rd: Mo waning, 1 malefic)
    5: ['Mo Ve | Ma | argala', 'Me Ju | - | argala', '- | Su | none', '- | - | none', '- | - | none'], // h9 Vi (Ra)
    6: ['Su | Ra | tie', '- | - | none', 'Ma | Me Ju | obstructed', '- | - | none', '- | Ma | none'], // h10 Li
    7: ['Me Ju | Mo Ve | tie', '- | Ma | none', 'Ra | - | argala', 'Sa Ke | - | argala', '- | Ra | none'], // h11 Sc
    8: ['- | Su | none', 'Sa Ke | Ra | argala', 'Mo Ve | - | argala', '- | Ma | none', '- | Mo Ve | none'], // h12 Sg
  }
  /** Pi (Ketu) counted backwards: 2nd Aq, 12th Ar, 4th Sg, 10th Ge, 11th Ta, 3rd Cp, 5th Sc, 9th Cn. */
  const PI_REVERSED = { signs: [[10, 0], [8, 2], [1, 9], [7, 3], [9, 1]] as [number, number][], entries: ['- | - | none', 'Me Ju | - | argala', '- | - | none', 'Su | - | argala', '- | - | none'] }
  /** Vi (Rahu) counted backwards: 2nd Le, 12th Li, 4th Ge, 10th Sg, 11th Sc, 3rd Cn, 5th Ta, 9th Cp. */
  const VI_REVERSED = { signs: [[4, 6], [2, 8], [7, 3], [1, 9], [3, 7]] as [number, number][], entries: ['Ma | Mo Ve | obstructed', '- | Me Ju | none', 'Su | - | argala', '- | - | none', '- | Su | none'] }

  const check = (a: ArgalaResult, reversedSigns: Partial<Record<number, { by: 'Ke' | 'Ra'; signs: [number, number][]; entries: string[] }>>): void => {
    expect(a.byReference.map((r) => r.reference)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 'AL'])
    for (const r of a.byReference) {
      const R = r.reference === 'AL' ? 1 : (9 + r.reference - 1) % 12
      expect(r.sign, `reference ${r.reference}`).toBe(R)
      const rev = reversedSigns[R]
      const label = `reference ${r.reference} (sign ${R})`
      if (rev === undefined) {
        expect([r.reversed, r.reversedBy], label).toEqual([false, null])
        expectReference(r, forwardSigns(R), FORWARD[R] as string[], label)
      } else {
        expect([r.reversed, r.reversedBy], label).toEqual([true, rev.by])
        expectReference(r, rev.signs, rev.entries, label)
      }
    }
  }

  it('no reversal (DEFAULT): all 13 references', () => {
    const a = base.argala
    if (a === undefined) throw new Error('argala not computed')
    expect(a.reversal).toBe('none')
    check(a, {})
  })
  it('Ketu reversal: Pisces (house 3, holding Ketu) is counted backwards; Rahu’s Virgo is not', () => {
    const a = argalaOf({ ketuReversal: true })
    expect(a.reversal).toBe('ketu')
    check(a, { 11: { by: 'Ke', ...PI_REVERSED } })
  })
  it('both nodes: Pisces (Ketu) and Virgo (house 9, Rahu) are counted backwards', () => {
    const a = argalaOf({ ketuReversal: true, rahuReversal: true })
    expect(a.reversal).toBe('nodes')
    check(a, { 11: { by: 'Ke', ...PI_REVERSED }, 5: { by: 'Ra', ...VI_REVERSED } })
  })
  it('Rahu reversal alone is the default output (it acts only with Ketu reversal)', () => {
    expect(argalaOf({ rahuReversal: true })).toEqual(base.argala)
  })
  it('rules and the secondary flag follow the five pairs', () => {
    for (const r of base.argala?.byReference ?? []) {
      expect(r.entries.map((e) => e.rule)).toEqual(['points.argala.primary', 'points.argala.primary', 'points.argala.primary', 'points.argala.secondary', 'points.argala.vipareeta'])
      expect(r.entries.map((e) => e.secondary)).toEqual([false, false, false, true, false])
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// Vipareeta argalā and the natures it reads (constructed charts; longitudes in degrees)
// ---------------------------------------------------------------------------------------------------

function at(lons: Record<PlanetId, number>, refSign: SignIndex, patch: ArgalaPatch = {}, common: StrengthSettings['common'] = COMMON) {
  const signs = {} as Record<PlanetId, SignIndex>
  for (const p of PLANET_IDS) signs[p] = splitLongitude(lons[p]).sign
  return argalaAtSign(refSign, signs, argalaMalefics(lons, common), argalaSettings(patch))
}

describe('vipareeta argalā (points §7.3)', () => {
  // Reference Ar. 2nd Ta: Me. 3rd Ge: Ma 5°, Sa 10°, Mo 20°. 4th Cn: Ra. 10th Cp: Ke. 11th Aq: Ju. 12th Pi: Ve.
  const base = { Ma: 65, Sa: 70, Mo: 80, Ju: 310, Me: 40, Ve: 340, Ra: 100, Ke: 280 }
  it('waxing Moon in the 3rd is benefic: 2 malefics, no vipareeta; the 3rd obstructs the 11th', () => {
    const r = at({ ...base, Su: 10 }, 0) // Mo − Su = 70° → waxing
    expectReference(r, forwardSigns(0), ['Me | Ve | tie', 'Ra | Ke | tie', 'Ju | Mo Ma Sa | obstructed', '- | - | none', '- | Ju | none'], 'waxing')
  })
  it('waning Moon makes 3 malefics: vipareeta argalā from the 3rd (Ju in the 11th obstructs it, 3 vs 1), and the 11th is no longer obstructed', () => {
    const r = at({ ...base, Su: 200 }, 0) // Mo − Su = 240° → waning
    expectReference(r, forwardSigns(0), ['Me | Ve | tie', 'Ra | Ke | tie', 'Ju | - | argala', '- | - | none', 'Mo Ma Sa | Ju | argala'], 'waning')
  })

  // §7.3: every graha in the 11th obstructs the vipareeta argalā, benefic or malefic (North Star §2.11 alone; §10 D-18,
  // DISPUTED), while the 3rd's malefics give argalā to the reference instead of obstructing the 11th (PVR §10.6
  // "argala instead of virodhargala"; §10 D-13, DISPUTED). The pairing is one-sided: [11,3] has no obstructor here,
  // [3,11] has the 11th's grahas.
  // Reference Ar. 2nd Ta: Me. 3rd Ge: Su, Ma, Sa. 4th Cn: Ve. 5th Le: Ra. 11th Aq: Mo, Ju, Ke (+ Ve in the 4-graha case).
  const oneSided = { Su: 62, Ma: 64, Sa: 66, Me: 40, Ve: 100, Mo: 302, Ju: 305, Ke: 310, Ra: 130 }
  it('vipareeta met by 3 grahas in the 11th is a tie; by 4 it is obstructed (strength is not compared)', () => {
    expectReference(at(oneSided, 0), forwardSigns(0), ['Me | - | argala', 'Ve | - | argala', 'Mo Ju Ke | - | argala', 'Ra | - | argala', 'Su Ma Sa | Mo Ju Ke | tie'], '3 vs 3')
    // Venus moved from Cn into Aq: the 4th is empty, the 11th holds four grahas
    expectReference(at({ ...oneSided, Ve: 308 }, 0), forwardSigns(0), ['Me | - | argala', '- | - | none', 'Mo Ju Ve Ke | - | argala', 'Ra | - | argala', 'Su Ma Sa | Mo Ju Ve Ke | obstructed'], '3 vs 4')
  })

  // Reference Ar. 3rd Ge: Ma 2°, Sa 4°, Me 15°, Ju 16°, Ve 28°: Mercury's co-tenants tie 2–2, nearest is Jupiter.
  // 4th Cn: Mo. 5th Le: Ra. 11th Aq: Ke.
  const tie = { Su: 10, Mo: 100, Ma: 62, Sa: 64, Me: 75, Ju: 76, Ve: 88, Ra: 130, Ke: 310 }
  it('Mercury by functional §1.3 (DEFAULT majority, tie → nearest = Jupiter on the exact distance): benefic, no vipareeta', () => {
    expect(argalaMalefics(tie, COMMON).Me).toBe(false)
    const r = at(tie, 0)
    expectReference(r, forwardSigns(0), ['- | - | none', 'Mo | - | argala', 'Ke | Ma Me Ju Ve Sa | obstructed', 'Ra | - | argala', '- | Ke | none'], 'majority')
  })
  it('Mercury under anyMalefic (strength.common.mercuryRule): malefic, so 3 malefics give vipareeta; Ju and Ve still obstruct the 11th', () => {
    const anyMalefic = { ...COMMON, mercuryRule: 'anyMalefic' as const }
    expect(argalaMalefics(tie, anyMalefic).Me).toBe(true)
    const r = at(tie, 0, {}, anyMalefic)
    expectReference(r, forwardSigns(0), ['- | - | none', 'Mo | - | argala', 'Ke | Ju Ve | obstructed', 'Ra | - | argala', 'Ma Me Sa | Ke | argala'], 'anyMalefic')
  })

  // Reference Ar. 3rd Ge: Me 15° with Su, Mo (waxing), Ju, Ra: 2 malefics vs 2 benefics, a tie, so the nearest decides
  // on the exact distance abs(λg − λMe) (functional §1.3 step 4, normative; points §7.3). Su at the float just below 76
  // is 0.9999999999999858 from Me, Ju at 74 exactly 1: Su is nearer by one ulp. (|signedDiff| = norm(d + 180) − 180
  // rounds both to 1 and would report a false equidistant tie, benefic.) Le: Ve. Li: Ma. Sg: Ke. Aq: Sa.
  const ulpTie = { Su: 76 - 2 ** -46, Mo: 80, Ma: 200, Me: 75, Ju: 74, Ve: 130, Sa: 300, Ra: 85, Ke: 265 }
  it('Mercury tie decided on the exact distance (Sun nearer by one ulp): malefic, so Su Me Ra give vipareeta', () => {
    expect(ulpTie.Su).toBe(75.99999999999999)
    expect(ulpTie.Su - ulpTie.Me).toBeLessThan(Math.abs(ulpTie.Ju - ulpTie.Me))
    expect(argalaMalefics(ulpTie, COMMON)).toMatchObject({ Mo: false, Me: true })
    expectReference(at(ulpTie, 0), forwardSigns(0), ['- | - | none', '- | - | none', 'Sa | Mo Ju | obstructed', 'Ve | Ke | tie', 'Su Me Ra | Sa | argala'], 'exact tie')
    // contrast: mercuryTieRule benefic → 2 malefics in Ge, no vipareeta, and every graha there obstructs the 11th
    const tieBenefic = { ...COMMON, mercuryTieRule: 'benefic' as const }
    expectReference(at(ulpTie, 0, {}, tieBenefic), forwardSigns(0), ['- | - | none', '- | - | none', 'Sa | Su Mo Me Ju Ra | obstructed', 'Ve | Ke | tie', '- | Sa | none'], 'tie benefic')
  })

  // Reference Ar holding Ketu. Aq: Su, Ma, Sa (malefic) and Ju. Ge: Ve. Mo Cn, Me Pi, Ra Li.
  const rev = { Ke: 5, Ra: 185, Su: 305, Ma: 310, Sa: 315, Ju: 320, Ve: 70, Mo: 100, Me: 335 }
  it('at a reversed reference the vipareeta 3rd and its obstructing 11th are the zodiacal 11th and 3rd (Ketu reversal)', () => {
    const r = at(rev, 0, { ketuReversal: true })
    expect([r.reversed, r.reversedBy]).toEqual([true, 'Ke'])
    // reversed: 2nd Pi, 12th Ta, 4th Cp, 10th Cn, 11th Ge, 3rd Aq, 5th Sg, 9th Le
    expectReference(r, [[11, 1], [9, 3], [2, 10], [8, 4], [10, 2]], ['Me | - | argala', '- | Mo | none', 'Ve | Ju | tie', '- | - | none', 'Su Ma Sa | Ve | argala'], 'reversed')
  })
  it('the same chart counted forwards: the 3rd (Ge) holds only Venus, and Aq gives argalā from the 11th', () => {
    const r = at(rev, 0)
    expect([r.reversed, r.reversedBy]).toEqual([false, null])
    expectReference(r, forwardSigns(0), ['- | Me | none', 'Mo | - | argala', 'Su Ma Ju Sa | Ve | argala', '- | - | none', '- | Su Ma Ju Sa | none'], 'forward')
  })
  it('a reference holding no node is never reversed', () => {
    expect(at(rev, 3, { ketuReversal: true, rahuReversal: true }).reversed).toBe(false)
  })
})
