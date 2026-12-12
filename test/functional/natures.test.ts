/**
 * Natural natures (docs/spec/functional.md §1; strength §B0.3). Hand-computed cases from the spec's rules (§4 "Unit
 * tests"; no external source exists for the equidistant fallback), the §1.4 warning text, and property checks over
 * seeded random longitudes: the engine never throws and its records are internally consistent.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { PlanetId, StrengthSettings } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeNatures, isMoonWaxing, NATURE_RULE_IDS, natureTieWarning, planetNatures, type MercurySettings } from '@engine/natures'
import { signedDiff } from '@engine/math'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { paragraphFrom } from './spec'

const C: StrengthSettings['common'] = DEFAULT_CALC_SETTINGS.strength.common
/** Every graha in its own sign away from Aries unless a case moves it: Su Ta, Mo Ge, Ma Cn, Me Ar, Ju Le, Ve Vi, Sa Li, Ra Sc, Ke Ta. */
const BASE: Record<PlanetId, number> = { Su: 45, Mo: 75, Ma: 105, Me: 15, Ju: 135, Ve: 165, Sa: 195, Ra: 225, Ke: 45.5 }
const lons = (patch: Partial<Record<PlanetId, number>>): Record<PlanetId, number> => ({ ...BASE, ...patch })
const me = (l: Record<PlanetId, number>, s: MercurySettings = C) => computeNatures(l, s).result.byPlanet.Me

describe('functional §1.1–1.2: the nine grahas', () => {
  it('the defaults are unchanged (D13): majority, nearest, nodes count', () => {
    expect({ r: C.mercuryRule, t: C.mercuryTieRule, n: C.nodesCountForMercury }).toEqual({ r: 'majority', t: 'nearest', n: true })
  })

  it('fixed natures, nodes malefic, and empty bases for every graha but Mercury', () => {
    const n = computeNatures(BASE, C).result.byPlanet
    expect(Object.keys(n)).toEqual(PLANET_IDS)
    const want: Record<Exclude<PlanetId, 'Me' | 'Mo'>, [string, string]> = {
      Su: ['malefic', 'fixed-malefic'],
      Ma: ['malefic', 'fixed-malefic'],
      Ju: ['benefic', 'fixed-benefic'],
      Ve: ['benefic', 'fixed-benefic'],
      Sa: ['malefic', 'fixed-malefic'],
      Ra: ['malefic', 'node-malefic'],
      Ke: ['malefic', 'node-malefic'],
    }
    for (const [p, [nature, ruleId]] of Object.entries(want)) {
      expect(n[p as PlanetId], p).toEqual({ nature, ruleId, basis: { coTenants: [], tieBreakUsed: false } })
    }
    expect(n.Mo.ruleId).toBe('moon-paksha')
    expect(n.Mo.basis).toEqual({ coTenants: [], tieBreakUsed: false })
  })

  it('Moon by paksha: e = norm360(λMo − λSu) < 180 is benefic; e = 180 exactly is waning (malefic)', () => {
    const moon = (su: number, mo: number): string => computeNatures(lons({ Su: su, Mo: mo }), C).result.byPlanet.Mo.nature
    expect(moon(10, 190)).toBe('malefic') // §4 "Moon at e = 180"
    expect(moon(10, 189.999999)).toBe('benefic')
    expect(moon(10, 10)).toBe('benefic') // e = 0: new Moon, waxing
    expect(moon(350, 10)).toBe('benefic') // e = 20 across 0°
    expect(moon(10, 350)).toBe('malefic') // e = 340
    expect(isMoonWaxing(10, 190)).toBe(false)
  })

  it('§4 Moon within rounding behind the Sun: e = norm360(−2^−46) = 0 (§0 = astro-core §1.4 norm) → benefic', () => {
    const mo = 100 - 2 ** -46 // the next double below 100
    expect(mo).toBeLessThan(100)
    expect(mo - 100).toBe(-(2 ** -46))
    expect(isMoonWaxing(100, mo)).toBe(true)
    expect(computeNatures(lons({ Su: 100, Mo: mo }), C).result.byPlanet.Mo).toEqual({
      nature: 'benefic',
      ruleId: 'moon-paksha',
      basis: { coTenants: [], tieBreakUsed: false },
    })
  })
})

describe('functional §1.3: Mercury', () => {
  it('sign boundary: Mercury 29.999999°, Sun 30° (Taurus) → no co-tenant, mercury-alone, benefic', () => {
    expect(me(lons({ Me: 29.999999, Su: 30, Ke: 300 }))).toEqual({ nature: 'benefic', ruleId: 'mercury-alone', basis: { coTenants: [], tieBreakUsed: false } })
  })

  it('alone is decided before anyMalefic (step 2 before step 3)', () => {
    expect(me(lons({}), { ...C, mercuryRule: 'anyMalefic' }).ruleId).toBe('mercury-alone')
  })

  it('nodes: Mercury with only Rahu is malefic when the nodes count, alone when they do not', () => {
    const l = lons({ Ra: 20 })
    expect(me(l)).toEqual({ nature: 'malefic', ruleId: 'mercury-majority', basis: { coTenants: ['Ra'], tieBreakUsed: false } })
    expect(me(l, { ...C, nodesCountForMercury: false })).toEqual({ nature: 'benefic', ruleId: 'mercury-alone', basis: { coTenants: [], tieBreakUsed: false } })
  })

  it('majority: more malefics → malefic, more benefics → benefic; co-tenants in PLANET_IDS order', () => {
    const mal = me(lons({ Sa: 2, Ve: 3, Su: 25 }))
    expect(mal).toEqual({ nature: 'malefic', ruleId: 'mercury-majority', basis: { coTenants: ['Su', 'Ve', 'Sa'], tieBreakUsed: false } })
    const ben = me(lons({ Ju: 1, Ve: 2, Ma: 3 }))
    expect(ben).toEqual({ nature: 'benefic', ruleId: 'mercury-majority', basis: { coTenants: ['Ma', 'Ju', 'Ve'], tieBreakUsed: false } })
  })

  it('the Moon counts by paksha as a co-tenant', () => {
    // Su 45 (Ta). Moon in Aries at 17°: e = 332 (waning, malefic), 1–1 with Venus, the Moon nearer (2° vs 5°)
    expect(me(lons({ Mo: 17, Ve: 10 }))).toEqual({ nature: 'malefic', ruleId: 'mercury-tie-nearest', basis: { coTenants: ['Mo', 'Ve'], tieBreakUsed: true } })
    // with the Sun at 350°: e = 27 (waxing, benefic), two benefics
    expect(me(lons({ Mo: 17, Ve: 10, Su: 350 }))).toEqual({ nature: 'benefic', ruleId: 'mercury-majority', basis: { coTenants: ['Mo', 'Ve'], tieBreakUsed: false } })
  })

  it('anyMalefic: one malefic co-tenant decides; none → benefic (ruleId mercury-any-malefic)', () => {
    const A: MercurySettings = { ...C, mercuryRule: 'anyMalefic' }
    expect(me(lons({ Ju: 1, Ve: 2, Ma: 3 }), A)).toEqual({ nature: 'malefic', ruleId: 'mercury-any-malefic', basis: { coTenants: ['Ma', 'Ju', 'Ve'], tieBreakUsed: false } })
    expect(me(lons({ Ju: 1, Ve: 2 }), A)).toEqual({ nature: 'benefic', ruleId: 'mercury-any-malefic', basis: { coTenants: ['Ju', 'Ve'], tieBreakUsed: false } })
  })

  it('tie rules benefic / malefic: the chosen outcome, tieBreakUsed, no warning', () => {
    const l = lons({ Su: 12, Ju: 20 })
    for (const [rule, nature] of [['benefic', 'benefic'], ['malefic', 'malefic']] as const) {
      const c = computeNatures(l, { ...C, mercuryTieRule: rule })
      expect(c.result.byPlanet.Me).toEqual({ nature, ruleId: `mercury-tie-${rule}`, basis: { coTenants: ['Su', 'Ju'], tieBreakUsed: true } })
      expect(natureTieWarning(c)).toBeNull()
    }
  })

  it('tie, nearest: the nearest co-tenant decides; warning names it (§1.4 text verbatim)', () => {
    const c = computeNatures(lons({ Su: 12, Ju: 20 }), C) // d(Su) = 2, d(Ju) = 5
    expect(c.result.byPlanet.Me).toEqual({ nature: 'malefic', ruleId: 'mercury-tie-nearest', basis: { coTenants: ['Su', 'Ju'], tieBreakUsed: true } })
    expect(c.decidedBy).toBe('Su')
    expect(natureTieWarning(c)).toEqual({
      code: 'NATURE_TIE_BREAK',
      severity: 'info',
      source: 'functional §1.4',
      data: { ruleId: 'mercury-tie-nearest', decidedBy: 'Su' },
      message:
        "Mercury's natural nature was decided by its nearest co-tenant, Sun, because its benefic and malefic co-tenants were equal in number. This tie-break (V. P. Jain) has not been checked against its primary source.",
    })
    const k = computeNatures(lons({ Ke: 14.5, Ve: 20 }), C) // Ketu nearer than Venus
    expect(natureTieWarning(k)?.message).toContain('nearest co-tenant, Ketu, because')
    // Hand-worked (§1.4, display §2.1): Mercury Ar 15°, Rāhu Ar 13° (counted, d = 2), Jupiter Ar 25° (d = 10): one
    // malefic, one benefic, Rāhu nearer, so Rāhu decides, named by its English name, which is its IAST (never "Rahu")
    const r = computeNatures(lons({ Ra: 13, Ju: 25 }), C)
    expect([r.result.byPlanet.Me.nature, r.decidedBy]).toEqual(['malefic', 'Ra'])
    expect(natureTieWarning(r)?.message).toContain('nearest co-tenant, Rāhu, because')
  })

  it('equidistant tie (§4): Mercury Ar 15°, Sun 10°, Venus 20° → benefic, mercury-tie-nearest-equidistant, decidedBy null', () => {
    const c = computeNatures(lons({ Me: 15, Su: 10, Ve: 20, Ke: 300 }), C)
    expect(c.result.byPlanet.Me).toEqual({ nature: 'benefic', ruleId: 'mercury-tie-nearest-equidistant', basis: { coTenants: ['Su', 'Ve'], tieBreakUsed: true } })
    expect(c.decidedBy).toBeNull()
    expect(natureTieWarning(c)).toEqual({
      code: 'NATURE_TIE_BREAK',
      severity: 'info',
      source: 'functional §1.4',
      data: { ruleId: 'mercury-tie-nearest-equidistant', decidedBy: null },
      message:
        "Mercury's benefic and malefic co-tenants were equal in number and the nearest of them were equally far, so Mercury is taken as benefic (this program's rule).",
    })
    expect(planetNatures(lons({ Me: 15, Su: 10, Ve: 20, Ke: 300 }), C).Me).toBe(1) // never throws (the old code did)
  })

  it('equidistant nearest of one nature: that nature, decided by the first of them in PLANET_IDS order', () => {
    // b = m = 2; nearest Su and Sa at 5°, both malefic
    const c = computeNatures(lons({ Me: 15, Sa: 10, Su: 20, Ju: 3, Ve: 28, Ke: 300 }), C)
    expect(c.result.byPlanet.Me).toEqual({ nature: 'malefic', ruleId: 'mercury-tie-nearest', basis: { coTenants: ['Su', 'Ju', 'Ve', 'Sa'], tieBreakUsed: true } })
    expect(c.decidedBy).toBe('Su')
  })

  it('the tie distance is abs(λg − λMe), not |signedDiff| (the two differ in the last bit here)', () => {
    const l = lons({ Me: 6.448725733350855, Ve: 3.822439794252385, Su: 9.075011672449325 })
    // the normative expression: the Sun is nearer by one ulp; the norm-based signedDiff form calls them equidistant
    expect(Math.abs(l.Su - l.Me)).toBeLessThan(Math.abs(l.Ve - l.Me))
    expect(Math.abs(signedDiff(l.Su, l.Me))).toBe(Math.abs(signedDiff(l.Ve, l.Me)))
    const c = computeNatures(l, C)
    expect(c.result.byPlanet.Me.ruleId).toBe('mercury-tie-nearest')
    expect(c.result.byPlanet.Me.nature).toBe('malefic')
    expect(c.decidedBy).toBe('Su')
  })

  it('strength §B0.3 states the same rule, and the Shadbala ±1 form agrees on that case (§1.2; §4 "Strength unit")', () => {
    const strength = readFileSync(resolve('docs/spec/strength.md'), 'utf8')
    const start = strength.indexOf('### B0.3 ')
    const end = strength.indexOf('### B0.4 ', start)
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    const b03 = strength.slice(start, end)
    expect(b03).toContain('d(g) = abs(λg − λMe)')
    expect(b03).toContain('functional §1.3 step 4')
    const rule = paragraphFrom('This is the rule of strength §B0.3, restated with record ids.')
    expect(rule).toContain('§1.2–1.3 and strength §B0.3 are identical')
    expect(rule).not.toContain('blocker')
    const l = lons({ Me: 6.448725733350855, Ve: 3.822439794252385, Su: 9.075011672449325 })
    // both differences are exact (Sterbenz); exact rational arithmetic gives d(Ve) − d(Su) = 2^−50 (spec §4)
    expect(l.Me - l.Ve - (l.Su - l.Me)).toBe(2 ** -50)
    expect(planetNatures(l, C).Me).toBe(-1)
  })

  it('no warning unless the nearest tie-break decided', () => {
    for (const l of [lons({}), lons({ Sa: 2, Ve: 3, Su: 25 }), lons({ Ju: 1 })]) expect(natureTieWarning(computeNatures(l, C))).toBeNull()
  })
})

describe('functional §1: properties over random charts', () => {
  // mulberry32: a fixed, seeded sequence
  function rng(seed: number): () => number {
    let a = seed >>> 0
    return () => {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
  const SETTINGS: MercurySettings[] = []
  for (const mercuryRule of ['majority', 'anyMalefic'] as const)
    for (const mercuryTieRule of ['nearest', 'benefic', 'malefic'] as const)
      for (const nodesCountForMercury of [true, false]) SETTINGS.push({ mercuryRule, mercuryTieRule, nodesCountForMercury })
  const r = rng(20261207)
  const sign = (x: number): number => Math.floor(x / 30)

  it('never throws; records are consistent with the rules; planetNatures is the same computation', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 3000; i++) {
      // crowd Mercury's sign so that ties happen: half the grahas are dropped into Mercury's sign
      const base = 30 * Math.floor(r() * 12)
      const l = {} as Record<PlanetId, number>
      for (const p of PLANET_IDS) l[p] = r() < 0.4 ? base + r() * 30 : r() * 360
      l.Ke = (l.Ra + 180) % 360
      for (const s of SETTINGS) {
        const c = computeNatures(l, s)
        const n = c.result.byPlanet
        const m = n.Me
        seen.add(m.ruleId)
        expect(NATURE_RULE_IDS).toContain(m.ruleId)
        const want = PLANET_IDS.filter((g) => g !== 'Me' && (s.nodesCountForMercury || (g !== 'Ra' && g !== 'Ke')) && sign(l[g]) === sign(l.Me))
        expect(m.basis.coTenants).toEqual(want)
        expect(m.basis.tieBreakUsed).toBe(m.ruleId.startsWith('mercury-tie-'))
        const mal = want.filter((g) => n[g].nature === 'malefic').length
        if (m.ruleId === 'mercury-majority') expect(m.nature).toBe(mal > want.length - mal ? 'malefic' : 'benefic')
        if (m.ruleId.startsWith('mercury-tie-')) expect(2 * mal).toBe(want.length)
        expect(c.decidedBy !== null).toBe(m.ruleId === 'mercury-tie-nearest')
        expect(natureTieWarning(c) !== null).toBe(m.ruleId === 'mercury-tie-nearest' || m.ruleId === 'mercury-tie-nearest-equidistant')
        const pn = planetNatures(l, s)
        for (const g of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) expect(pn[g]).toBe(n[g].nature === 'benefic' ? 1 : -1)
      }
    }
    // every Mercury rule except the measure-zero equidistant one was exercised
    expect([...seen].sort()).toEqual(NATURE_RULE_IDS.filter((x) => x.startsWith('mercury-') && x !== 'mercury-tie-nearest-equidistant').sort())
  })
})
