/**
 * Incidence guards and invariants over 300 seeded charts (docs/spec/yogas.md §9.3, §9.4).
 *
 * The cases are the output of `python -I oracle/gen_cases.py 300 test/yogas/fixtures/incidence-seed1010.json
 * --seed 1010 --edge-fraction 0` (instants and places only; no expected values). Each chart is computed by the whole
 * engine (default settings, ΔT fixed per case as the cross-check does), and the shipped `ChartResult.yogas` is read.
 * The variant settings are evaluated on the same chart facts. Bands come from the §9.4 table as printed: they catch a
 * rule that is always or never true, not small errors (the TS ↔ oracle dump catches those).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartResult, SevenPlanetId, YogaResultItem, YogasResult } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { computeChartForInstant, DEFAULT_CALC_SETTINGS, initEphemeris } from '@engine/index'
import { withUserDeltaT } from '@engine/ephemeris'
import { CORE_1_IDS, evaluateYogas, yogaFactsFrom, type YogaFacts } from '@engine/yogas'
import { CANON } from '@engine/yogas/facts'
import { dignityTable, incidenceBands, signLords } from './spec'

interface Case {
  id: string
  jd_ut: number
  lat: number
  lon: number
  alt: number
  tz_offset_hours: number
  delta_t: number
}

const CASES = JSON.parse(readFileSync(resolve('test/yogas/fixtures/incidence-seed1010.json'), 'utf8')) as Case[]

type Variant = { gajakesari: 'bphs-36.3' | 'moon-kendra'; kemadruma: 'bphs-37.11' | 'bj-13.3' }
const VARIANTS: Variant[] = [
  { gajakesari: 'bphs-36.3', kemadruma: 'bphs-37.11' },
  { gajakesari: 'moon-kendra', kemadruma: 'bj-13.3' },
]
const key = (v: Variant): string => `${v.gajakesari}/${v.kemadruma}`

interface Row {
  id: string
  chart: ChartResult
  facts: YogaFacts
  byVariant: Map<string, YogasResult>
}

let ROWS: Row[] = []

beforeAll(() => {
  initEphemeris(resolve('resources/ephe'))
  ROWS = CASES.map((c) => {
    const chart = withUserDeltaT(c.delta_t, () => computeChartForInstant(c, DEFAULT_CALC_SETTINGS, () => c.delta_t * 86400))
    const lons = Object.fromEntries(Object.entries(chart.bodies).map(([p, b]) => [p, b.lon])) as Parameters<typeof yogaFactsFrom>[0]['lons']
    const facts = yogaFactsFrom({ lagnaLon: chart.lagna.lon, lons, dignity: chart.dignity, natures: chart.natures, vargas: chart.vargas, settings: chart.settings })
    const byVariant = new Map(VARIANTS.map((v) => [key(v), evaluateYogas(facts, { catalog: 'core@1', ...v }, true)]))
    return { id: c.id, chart, facts, byVariant }
  })
}, 120_000)

const res = (r: Row, v: Variant): YogasResult => {
  const x = r.byVariant.get(key(v))
  if (x === undefined) throw new Error('variant missing')
  return x
}
const presentIds = (r: YogasResult): Set<string> => new Set(r.yogas.filter((y) => y.present).map((y) => y.id))

describe('the 300 charts', () => {
  it('are the seed-1010 random cases, all computed', () => {
    expect(CASES).toHaveLength(300)
    expect(CASES.every((c) => /^R\d{4}$/.test(c.id))).toBe(true) // random cases only (edge-fraction 0)
    expect(ROWS).toHaveLength(300)
  })
  it('ChartResult.yogas is the evaluator on the chart’s facts under the default settings (the seam)', () => {
    for (const r of ROWS) expect(r.chart.yogas, r.id).toEqual(res(r, VARIANTS[0] as Variant))
  })
})

describe('§9.3 invariants (every chart, both variant settings)', () => {
  it('INV-Y1: exactly one of Sunaphā, Anaphā, Durudharā and Kemadruma (bj-13.3)', () => {
    for (const r of ROWS) {
      const ids = presentIds(res(r, VARIANTS[1] as Variant))
      expect(['sunapha', 'anapha', 'durudhara', 'kemadruma'].filter((id) => ids.has(id)), r.id).toHaveLength(1)
    }
  })
  it('INV-Y2: at most one of Veśi, Vāśi, Ubhayacarī', () => {
    for (const r of ROWS) for (const v of VARIANTS) expect(['vesi', 'vasi', 'ubhayachari'].filter((id) => presentIds(res(r, v)).has(id)).length, r.id).toBeLessThanOrEqual(1)
  })
  it('INV-Y3: Kemadruma (bphs-37.11) ⇒ Kemadruma (bj-13.3)', () => {
    for (const r of ROWS) if (presentIds(res(r, VARIANTS[0] as Variant)).has('kemadruma')) expect(presentIds(res(r, VARIANTS[1] as Variant)).has('kemadruma'), r.id).toBe(true)
  })
  it('INV-Y4: participants are empty exactly when the item is absent; CANON order, no duplicates', () => {
    for (const r of ROWS) {
      for (const v of VARIANTS) {
        for (const y of res(r, v).yogas) {
          expect(y.participants.length === 0, `${r.id} ${y.key}`).toBe(!y.present)
          expect(y.participants, `${r.id} ${y.key}`).toEqual(CANON.filter((p) => y.participants.includes(p)))
        }
      }
    }
  })
  it('INV-Y5: the Mahāpuruṣa dignity test is sign ∈ OWN ∪ {EXALT} (spec §1.2 tables)', () => {
    const t = dignityTable()
    const lords = signLords()
    const graha: Record<string, SevenPlanetId> = { ruchaka: 'Ma', bhadra: 'Me', hamsa: 'Ju', malavya: 'Ve', sasa: 'Sa' }
    for (const r of ROWS) {
      for (const y of res(r, VARIANTS[0] as Variant).yogas.filter((x) => x.id.startsWith('mahapurusha.'))) {
        const x = graha[y.id.slice('mahapurusha.'.length)] as SevenPlanetId
        const s = r.facts.sign[x]
        expect(y.conditions[0]?.pass, `${r.id} ${y.id}`).toBe(lords[s] === x || t[x].exalt === s)
      }
    }
  })
  it('INV-Y6: the number of Rāja and Dhana candidates depends only on the Lagna sign', () => {
    const seen = new Map<number, string>()
    for (const r of ROWS) {
      const y = res(r, VARIANTS[0] as Variant).yogas
      const sig = `${y.filter((x) => x.id === 'raja').length}/${y.filter((x) => x.id === 'dhana').length}`
      const prev = seen.get(r.facts.lagnaSign)
      if (prev === undefined) seen.set(r.facts.lagnaSign, sig)
      else expect(sig, `${r.id} Lagna ${r.facts.lagnaSign}`).toBe(prev)
    }
    expect(seen.size).toBe(12) // every Lagna sign occurs in 300 random charts
  })
  it('INV-Y7: at most three parivartana items, each present, each a real exchange', () => {
    for (const r of ROWS) {
      const p = res(r, VARIANTS[0] as Variant).yogas.filter((y) => y.id.startsWith('parivartana.'))
      expect(p.length, r.id).toBeLessThanOrEqual(3)
      for (const y of p) expect([y.present, y.conditions[0]?.value], `${r.id} ${y.key}`).toEqual([true, true])
    }
  })
  it('INV-Y8: keys unique, items in the §5.1 order, modifiers empty, applicable true, presentCount by §5.3', () => {
    const order = (y: YogaResultItem): number => CORE_1_IDS.findIndex((id) => id === y.id || (y.id.startsWith('parivartana.') && id.startsWith('parivartana.')))
    for (const r of ROWS) {
      for (const v of VARIANTS) {
        const ys = res(r, v).yogas
        expect(new Set(ys.map((y) => y.key)).size, r.id).toBe(ys.length)
        const idx = ys.map(order)
        expect(idx.every((i) => i >= 0)).toBe(true)
        expect([...idx].sort((a, b) => a - b), r.id).toEqual(idx)
        for (const y of ys) {
          expect(y.modifiers).toEqual([])
          expect(y.applicable).toBe(true)
          expect('applicabilityReason' in y).toBe(false)
        }
        const counted = ys.filter((y) => y.present && !y.minor && !y.cancellations.some((c) => c.applies)).length
        expect(res(r, v).presentCount, r.id).toBe(counted)
      }
    }
  })
  it('INV-Y9: flags as §5.4; no Rāja or Dhana item lists a cancellation, and a present one is counted (§3.12, §3.13, §5.3)', () => {
    let joinedOutside = 0
    let flaggedNb = 0
    for (const r of ROWS) {
      for (const v of VARIANTS) {
        const result = res(r, v)
        const counted = new Set(result.yogas.filter((y) => y.present && y.applicable === true && !y.minor && !y.cancellations.some((c) => c.applies)).map((y) => y.key))
        for (const y of result.yogas) {
          const f = y.conditions.find((c) => c.id === 'f')
          const want = y.id === 'dhana' ? ['unverified:yogas.dhana.pairTable'] : y.id === 'neechabhanga' && f?.pass === true ? ['unverified:yogas.neechabhanga.f'] : []
          expect(y.flags, `${r.id} ${y.key}`).toEqual(want)
          if (y.id === 'neechabhanga' && v === VARIANTS[0] && y.flags.length > 0) flaggedNb++
          if (y.id !== 'raja' && y.id !== 'dhana') continue
          expect(y.cancellations, `${r.id} ${y.key}`).toEqual([])
          expect(counted.has(y.key), `${r.id} ${y.key}`).toBe(y.present)
          if (y.id !== 'raja') continue
          // the joinings round 1 had cancelled: a kendra and a trikona lord in one sign outside 1, 4, 5, 7, 9, 10
          const [a, b] = y.key.slice('raja:'.length).split('-') as [SevenPlanetId, SevenPlanetId]
          const house = ((r.facts.sign[a] - r.facts.lagnaSign + 12) % 12) + 1
          if (r.facts.sign[a] === r.facts.sign[b] && ![1, 4, 5, 7, 9, 10].includes(house) && v === VARIANTS[0]) {
            expect(y.present, `${r.id} ${y.key}`).toBe(true)
            joinedOutside++
          }
        }
      }
    }
    // the cases exercise both: Rāja pairs joined outside the kendras and trikonas, neecha-bhanga items flagged by f
    expect(joinedOutside).toBeGreaterThan(0)
    expect(flaggedNb).toBeGreaterThan(0)
  })
  it('neecha-bhanga: one item per debilitated graha (dignity label), in CANON order', () => {
    for (const r of ROWS) {
      const want = SEVEN_PLANET_IDS.filter((p) => r.chart.dignity.dignity[p] === 'debilitated').map((p) => `neechabhanga:${p}`)
      expect(res(r, VARIANTS[0] as Variant).yogas.filter((y) => y.id === 'neechabhanga').map((y) => y.key), r.id).toEqual(want)
    }
  })
})

describe('§9.4 incidence bands (fraction of the 300 charts with the yoga present)', () => {
  const bands = incidenceBands()
  it('the band table names every catalog id', () => {
    const named = new Set<string>()
    for (const b of bands) for (const t of b.tokens) for (const id of CORE_1_IDS) if (id === t || (t.endsWith('.*') && id.startsWith(t.slice(0, -1)))) named.add(id)
    expect([...named].sort()).toEqual([...CORE_1_IDS].sort())
  })
  for (const b of bands) {
    it(`${b.tokens.join(' ')}: [${b.lo}, ${b.hi}]`, () => {
      // a variant token (bphs-36.3, moon-kendra, bphs-37.11, bj-13.3) picks the run; otherwise the default run
      const variantToken = b.tokens.find((t) => ['bphs-36.3', 'moon-kendra', 'bphs-37.11', 'bj-13.3'].includes(t))
      const v = variantToken === 'moon-kendra' || variantToken === 'bj-13.3' ? (VARIANTS[1] as Variant) : (VARIANTS[0] as Variant)
      const groups: string[][] = []
      const idTokens = b.tokens.filter((t) => t !== variantToken)
      const expand = (t: string): string[] => (t.endsWith('.*') ? CORE_1_IDS.filter((id) => id.startsWith(t.slice(0, -1))) : [t])
      // "each `x.*`" and "`a`, `b`" lists: one guard per id; "any `x`": one guard over the family
      if (b.each || idTokens.length > 1) for (const t of idTokens) for (const id of expand(t)) groups.push([id])
      else groups.push(idTokens.flatMap(expand))
      for (const ids of groups) {
        for (const id of ids) expect(CORE_1_IDS.includes(id), id).toBe(true)
        const n = ROWS.filter((r) => res(r, v).yogas.some((y) => ids.includes(y.id) && y.present)).length
        const f = n / ROWS.length
        expect(f, `${ids.join('|')} ${key(v)}: ${n}/300`).toBeGreaterThanOrEqual(b.lo)
        expect(f, `${ids.join('|')} ${key(v)}: ${n}/300`).toBeLessThanOrEqual(b.hi)
      }
    })
  }
})
