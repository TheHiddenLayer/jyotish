/**
 * Every external vector of test/fixtures/external/E10b.json (docs/spec/yogas.md §10): text-clause vectors, published
 * examples (Raman's Three Hundred Important Combinations, Santhanam's BPHS, P.V.R. Narasimha Rao's textbook) and the
 * two printed enumerations (BJ 13.4, PD 6.32). None of the expected values was produced by this repository's code.
 *
 * Each chart vector feeds its recorded longitudes (never its birth data) through the upstream engine and the shipped
 * yoga evaluator, once per named run, and checks every field the vector lists. `variant` vectors run the default and
 * the named variant; `disagrees-by-design` vectors assert the core@1 result (the source's claim is kept in the fixture).
 */
import { describe, expect, it } from 'vitest'
import { PLANET_IDS } from '@shared/types'
import { evaluateYogas, type YogaFacts } from '@engine/yogas'
import { parivartanaClass } from '@engine/yogas/catalog'
import { FIXTURE, factsOf, mismatches, placedOf, settingsOf, signAbbr, vector, yogasOf, type Vector } from './helpers'
import { paragraph } from './spec'

const tested = new Set<string>()

function runVector(v: Vector): void {
  tested.add(v.id)
  const p = placedOf(v)
  if (typeof v.input === 'string') throw new Error('unreachable')
  // The recorded signs are the fixture's reading aid; they must agree with the longitudes the test feeds.
  expect(signAbbr(p.lagna), `${v.id} La`).toBe(v.input.signs['La'])
  for (const g of PLANET_IDS) expect(signAbbr(p.lon[g]), `${v.id} ${g}`).toBe(v.input.signs[g])
  const runs = v.runs ?? {}
  expect(Object.keys(v.expected).sort(), `${v.id}: every expectation names a run`).toEqual(Object.keys(runs).sort())
  if (v.agreement === 'variant') expect(Object.keys(runs).length, `${v.id}: a variant vector runs the default and the variant`).toBeGreaterThanOrEqual(2)
  const bad = Object.entries(runs).flatMap(([run, patch]) => mismatches(v.expected[run] as Record<string, unknown>, yogasOf(p, patch), `${v.id} [${run}]`))
  expect(bad).toEqual([])
}

const chartVectors = FIXTURE.vectors.filter((v) => v.tier !== 'enumeration')

describe('E10b.json: text-clause vectors (yogas §10)', () => {
  for (const v of chartVectors.filter((x) => x.tier === 'text-clause')) {
    it(`${v.id} ${v.rule}`, () => runVector(v))
  }
})

describe('E10b.json: published examples (yogas §10, §9.6)', () => {
  for (const v of chartVectors.filter((x) => x.tier === 'published-example')) {
    it(`${v.id} ${v.rule} (${v.agreement}${v.handCheck === true ? ', hand-checked' : ''})`, () => runVector(v))
  }
})

describe('E10b.json: enumerations', () => {
  it('E10b-E-BJ13.4: the 3^5 placements of the tārā grahas give 31 Sunaphā, 31 Anaphā, 180 Durudharā, 1 Kemadruma (bj-13.3)', () => {
    const v = vector('E10b-E-BJ13.4')
    tested.add(v.id)
    // Moon in Leo (4); the 2nd is Virgo (5), the 12th Cancer (3), "elsewhere" Aquarius (10, the 7th). The Sun and the
    // nodes sit outside the 2nd and the 12th; they must not change any count (they are not counted, yogas §3.5).
    const SLOT = [5, 3, 10]
    const counts = { sunapha: 0, anapha: 0, durudhara: 0, kemadruma: 0 }
    const settings = settingsOf({ yogas: { kemadruma: 'bj-13.3' } })
    const tara = ['Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const
    for (let code = 0; code < 243; code++) {
      const lon = { Su: 4 * 30 + 1, Mo: 4 * 30 + 10, Ra: 0 * 30 + 15, Ke: 6 * 30 + 15 } as Record<string, number>
      let c = code
      for (const g of tara) {
        lon[g] = (SLOT[c % 3] as number) * 30 + 12
        c = Math.floor(c / 3)
      }
      const facts: YogaFacts = factsOf({ lagna: 15, lon: lon as Parameters<typeof factsOf>[0]['lon'] }, settings)
      const r = evaluateYogas(facts, settings.yogas, true)
      const present = (id: string): boolean => r.yogas.some((y) => y.id === id && y.present)
      for (const id of ['sunapha', 'anapha', 'durudhara', 'kemadruma'] as const) if (present(id)) counts[id]++
      expect([present('sunapha'), present('anapha'), present('durudhara'), present('kemadruma')].filter(Boolean)).toHaveLength(1)
    }
    expect(counts).toEqual({
      sunapha: v.expected['sunapha'],
      anapha: v.expected['anapha'],
      durudhara: v.expected['durudhara'],
      kemadruma: v.expected['neither (bj-13.3 kemadruma)'],
    })
  })

  it('E10b-E-PD6.32: the 66 house pairs give 30 Dainya, 8 Khala, 28 Mahā', () => {
    const v = vector('E10b-E-PD6.32')
    tested.add(v.id)
    const counts = { dainya: 0, khala: 0, maha: 0 }
    for (let a = 1; a <= 12; a++) for (let b = a + 1; b <= 12; b++) counts[parivartanaClass(a, b)]++
    expect(counts).toEqual(v.expected)
  })
})

describe('E10b.json coverage', () => {
  it('every vector of the fixture was run', () => {
    // vitest runs describe bodies in order, so by now every vector above has been registered and run
    expect([...tested].sort()).toEqual(FIXTURE.vectors.map((v) => v.id).sort())
  })
  it('the five Raman charts of yogas §9.6 are the hand-checked vectors', () => {
    const hand = FIXTURE.vectors.filter((v) => v.handCheck === true).map((v) => v.id)
    expect(hand.sort()).toEqual(['E10b-P-R09', 'E10b-P-R119', 'E10b-P-R12', 'E10b-P-R21', 'E10b-P-R67'])
  })
  it('BPHS 34.11-12 (yogas §11 Q1, DISPUTED) has a disagrees-by-design vector for each restriction core@1 does not apply', () => {
    // Read from the vector inputs and expectations alone. The placement clause: a counted Raja pair joined outside the
    // angles and trines. The aspect clause as Santhanam's note (6) reads it (mutual opposition): a counted Raja pair
    // related by mutual aspect only, not in opposition, with neither lord in an angle or a trine (notes (2)-(5)).
    const KT = new Set([1, 4, 5, 7, 9, 10])
    const obj = (x: unknown): Record<string, unknown> => (typeof x === 'object' && x !== null ? (x as Record<string, unknown>) : {})
    const passes = (conds: Record<string, unknown>, id: string): unknown => obj(conds[id])['pass']
    const kinds = new Map<string, string[]>()
    for (const v of FIXTURE.vectors) {
      if (v.agreement !== 'disagrees-by-design' || !v.source.includes('34.11-12') || typeof v.input === 'string') continue
      const { lagna, lon } = v.input
      const house = (s: number): number => ((s - Math.floor(lagna / 30) + 12) % 12) + 1
      for (const [key, want] of Object.entries(obj(v.expected['default']))) {
        const m = key.match(/^raja:([A-Z][a-z])-([A-Z][a-z])$/)
        if (m === null || obj(want)['counted'] !== true) continue
        const a = Math.floor(lon[m[1] as keyof typeof lon] / 30)
        const b = Math.floor(lon[m[2] as keyof typeof lon] / 30)
        const conds = obj(obj(want)['conditions'])
        const kind =
          a === b && !KT.has(house(a))
            ? 'placement'
            : a !== b && passes(conds, 'mutualAspect') === true && passes(conds, 'exchange') === false && (b - a + 12) % 12 !== 6 && !KT.has(house(a)) && !KT.has(house(b))
              ? 'aspect'
              : undefined
        if (kind !== undefined) kinds.set(kind, [...(kinds.get(kind) ?? []), `${v.id} ${key}`])
      }
    }
    expect(Object.fromEntries(kinds)).toEqual({ placement: ['E10b-T-RJ-PL1 raja:Su-Sa', 'E10b-T-RJ-PL1 raja:Su-Ve'], aspect: ['E10b-T-RJ-AS1 raja:Ma-Sa'] })
    const q1 = paragraph('| Q1 |')
    for (const s of ['**DISPUTED**', 'E10b-T-RJ-PL1', 'E10b-T-RJ-AS1']) expect(q1).toContain(s)
  })
  it('the handWorked block is a sanity reference, marked as not external, and never asserted here', () => {
    for (const h of FIXTURE.handWorked) expect(h.external).toBe(false)
  })
})
