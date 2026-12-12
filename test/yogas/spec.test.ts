/**
 * The shipped rules against the text of docs/spec/yogas.md: the §1.2 tables, the §3.2 catalog table, and the
 * `id / group / fact` lists of every rule and cancellation of §3.3–3.16 (placeholders substituted), item by item over
 * every chart vector of E10b.json under both variant settings. The spec text is read, not re-typed. The §3.1 contract
 * type of `flags` against the §5.4 table and the shipped type.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, expectTypeOf, it } from 'vitest'
import type { SevenPlanetId, YogaFlag, YogaResultItem } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import type { DumpYogaItem } from '@engine/dumpExt/yogas'
import { CORE_1_IDS } from '@engine/yogas'
import { neechaLords } from '@engine/yogas/catalog'
import { signLord } from '@engine/dignity'
import { FIXTURE, placedOf, yogasOf, type Placed } from './helpers'
import {
  catalogTable,
  conditionTable,
  dignityTable,
  inlineConditions,
  rowsById,
  section,
  signLords,
  paragraph,
  substitute,
  tableAfter,
  ticks,
  type SpecCondition,
} from './spec'

describe('yogas §1.2 tables', () => {
  it('the single sign lords are the engine sign lords (jaimini-misc §1)', () => {
    expect(signLords()).toEqual(Array.from({ length: 12 }, (_, s) => signLord(s)))
  })
  it('D, E and X of every graha are the engine neecha-bhanga lords', () => {
    const t = dignityTable()
    for (const p of SEVEN_PLANET_IDS) {
      const { D, E, X } = neechaLords(p)
      expect({ D, E, X }, p).toEqual({ D: t[p].D, E: t[p].E, X: t[p].X })
    }
  })
})

describe('yogas §3.2 catalog table', () => {
  const rows = catalogTable()
  it('lists exactly the shipped ids, in the shipped order (§5.1), and no Nabhāsa yoga', () => {
    expect(rows.flatMap((r) => r.ids)).toEqual([...CORE_1_IDS])
    for (const id of CORE_1_IDS) expect(id.toLowerCase()).not.toMatch(/nabhas|sankhya|rajju|musala|nala/)
  })
})

/** Every chart vector, once per run (default and the variants it names), with the run's yoga settings. */
const SAMPLES: { tag: string; placed: Placed; patch: Record<string, unknown> }[] = FIXTURE.vectors
  .filter((v) => v.tier !== 'enumeration')
  .flatMap((v) => Object.entries(v.runs ?? {}).map(([run, patch]) => ({ tag: `${v.id} [${run}]`, placed: placedOf(v), patch: patch as Record<string, unknown> })))

const ITEMS: { tag: string; y: YogaResultItem; gk: string; kd: string }[] = SAMPLES.flatMap((s) => {
  const r = yogasOf(s.placed, s.patch)
  const ys = (s.patch['yogas'] ?? {}) as Record<string, string>
  return r.yogas.map((y) => ({ tag: s.tag, y, gk: ys['gajakesari'] ?? 'bphs-36.3', kd: ys['kemadruma'] ?? 'bphs-37.11' }))
})

const triples = (y: { conditions: readonly { id: string; group: string; factKey: string }[] }): SpecCondition[] =>
  y.conditions.map((c) => ({ id: c.id, group: c.group, fact: c.factKey }))
const bound = (list: SpecCondition[], bind: Record<string, string>): SpecCondition[] => list.map((c) => ({ ...c, fact: substitute(c.fact, bind) }))

/** The graha bound to a placeholder, read from an item's own condition (the spec's binding rule is tested elsewhere). */
function pairOf(y: YogaResultItem): [string, string] {
  const m = y.key.match(/^[a-z]+:([A-Z][a-z])-([A-Z][a-z])$/)
  if (m === null || m[1] === undefined || m[2] === undefined) throw new Error(`not a pair key: ${y.key}`)
  return [m[1], m[2]]
}

describe('yogas §3.3–3.16: condition ids, groups and fact keys equal the spec tables', () => {
  const t33 = conditionTable(tableAfter('### 3.3 Pañca Mahāpuruṣa'))
  const t34 = conditionTable(tableAfter('**`bphs-36.3` (default, D7)**'))
  const t34v = conditionTable(tableAfter('**`moon-kendra` (variant)**'))
  const t35 = rowsById(tableAfter('### 3.5 Sunaphā, Anaphā, Durudharā'))
  const t36 = conditionTable(tableAfter('**`bphs-37.11` (default, D7).**'))
  const t36c = tableAfter('**Cancellations** (both variants')
  const t37 = rowsById(tableAfter('### 3.7 Veśi, Vāśi, Ubhayacarī'))
  const t38 = conditionTable(tableAfter('### 3.8 Adhi'))
  const t39 = conditionTable(tableAfter('### 3.9 Amala'))
  const t310 = conditionTable(tableAfter('### 3.10 Śakaṭa'))
  const t310c = inlineConditions(paragraph('Cancellation `sakata.cancel.moonKendraFromLagna`'))
  const t311 = rowsById(tableAfter('### 3.11 Chandra-Maṅgala and Budhāditya'))
  const t312 = conditionTable(tableAfter('### 3.12 Parāśarī Rāja'))
  const t312n = paragraph('**The association may be in any house**')
  const t314 = conditionTable(tableAfter('### 3.14 Viparīta'))
  const t315 = conditionTable(tableAfter('### 3.15 Neecha-bhanga'))
  const t316 = tableAfter('### 3.16 Parivartana')
  const MAHAPURUSHA_GRAHA: Record<string, string> = { ruchaka: 'Ma', bhadra: 'Me', hamsa: 'Ju', malavya: 'Ve', sasa: 'Sa' }
  const cellOf = (m: Map<string, string[]>, id: string): string => {
    const r = m.get(id)
    if (r === undefined || r[1] === undefined) throw new Error(`no spec row for ${id}`)
    return r[1]
  }

  /** The spec's (id, group, fact) list of an item's main rule. */
  function specConditions(x: (typeof ITEMS)[number]): SpecCondition[] {
    const { y } = x
    const id = y.id
    if (id.startsWith('mahapurusha.')) return bound(t33, { X: MAHAPURUSHA_GRAHA[id.slice(12)] ?? '?' })
    if (id === 'gajakesari') return x.gk === 'moon-kendra' ? t34v : t34
    if (id === 'sunapha' || id === 'anapha' || id === 'durudhara') return inlineConditions(cellOf(t35, id))
    if (id === 'kemadruma') return x.kd === 'bj-13.3' ? t36.filter((c) => c.id === 'secondEmpty' || c.id === 'twelfthEmpty') : t36
    if (id === 'vesi' || id === 'vasi' || id === 'ubhayachari') return inlineConditions(cellOf(t37, id))
    if (id === 'adhi') return t38
    if (id === 'amala') return t39
    if (id === 'sakata') return t310
    if (id === 'chandraMangala' || id === 'budhaditya') return inlineConditions(cellOf(t311, id))
    if (id === 'raja' || id === 'dhana') {
      const [A, B] = pairOf(y)
      return bound(t312, { A, B })
    }
    if (id.startsWith('viparita.')) {
      const h = String(y.conditions[0]?.factKey.match(/^lordOf\((\d+)\)$/)?.[1])
      const L = String(y.conditions[0]?.value)
      return bound(t314, { h, L })
    }
    if (id === 'neechabhanga') {
      const P = y.key.split(':')[1] as SevenPlanetId
      const { D, E, X } = neechaLords(P)
      return bound(t315, { P, D, E, X: X ?? 'none' })
    }
    if (id.startsWith('parivartana.')) {
      const [A, B] = pairOf(y)
      const cls = id.slice('parivartana.'.length)
      const rowOf = (name: string): string => {
        const r = t316.find((row) => (row[0] ?? '').trim() === name)
        if (r === undefined || r[1] === undefined) throw new Error(`no §3.16 row "${name}"`)
        return r[1]
      }
      return bound([...inlineConditions(rowOf('all')), ...inlineConditions(rowOf(cls))], { A, B })
    }
    throw new Error(`no spec table for ${id}`)
  }

  it('every item of every sample chart', () => {
    const bad: string[] = []
    for (const x of ITEMS) {
      const want = specConditions(x)
      expect(want.length, `${x.tag} ${x.y.key}: spec list`).toBeGreaterThan(0)
      if (JSON.stringify(triples(x.y)) !== JSON.stringify(want)) bad.push(`${x.tag} ${x.y.key}: got ${JSON.stringify(triples(x.y))} want ${JSON.stringify(want)}`)
    }
    expect(bad).toEqual([])
  })

  it('cancellations: Kemadruma (§3.6, both variants, in order) and Śakaṭa (§3.10); none elsewhere (§3.12: Rāja has none)', () => {
    const kd = t36c.map((r) => {
      const [ruleId, condId, fact] = r.map((c) => ticks(c)[0])
      if (ruleId === undefined || condId === undefined || fact === undefined) throw new Error('short §3.6 cancellation row')
      return { ruleId, conditions: [{ id: condId, group: condId, fact }] }
    })
    const sk = [{ ruleId: 'sakata.cancel.moonKendraFromLagna', conditions: t310c }]
    // §3.12 states that a Rāja item has no cancellation
    expect(t312n).toContain('A `raja` item has no cancellation (`cancellations = []`)')
    for (const x of ITEMS) {
      const got = x.y.cancellations.map((c) => ({ ruleId: c.ruleId, conditions: triples(c) }))
      const want = x.y.id === 'kemadruma' ? kd : x.y.id === 'sakata' ? sk : []
      expect(got, `${x.tag} ${x.y.key}`).toEqual(want)
    }
  })

  it('the samples cover every catalog id and both variants of Gajakesari and Kemadruma', () => {
    const seen = new Set(ITEMS.map((x) => x.y.id))
    for (const id of CORE_1_IDS) expect(seen.has(id), id).toBe(true)
    for (const v of ['bphs-36.3', 'moon-kendra']) expect(ITEMS.some((x) => x.y.id === 'gajakesari' && x.y.ruleVariant === v), v).toBe(true)
    for (const v of ['bphs-37.11', 'bj-13.3']) expect(ITEMS.some((x) => x.y.id === 'kemadruma' && x.y.ruleVariant === v), v).toBe(true)
  })
})

describe('yogas §3.2: ruleVariant, minor and source of every item', () => {
  const rows = catalogTable()
  it('match the catalog table (Gajakesari and Kemadruma by the active setting)', () => {
    for (const x of ITEMS) {
      const row = rows.find((r) => r.ids.includes(x.y.id))
      if (row === undefined) throw new Error(`${x.y.id} is not in the §3.2 table`)
      const variantIndex = x.y.id === 'gajakesari' ? (x.gk === 'moon-kendra' ? 1 : 0) : x.y.id === 'kemadruma' ? (x.kd === 'bj-13.3' ? 1 : 0) : 0
      expect(row.ruleVariants.length, x.y.id).toBe(x.y.id === 'gajakesari' || x.y.id === 'kemadruma' ? 2 : 1)
      expect(x.y.ruleVariant, `${x.tag} ${x.y.key}`).toBe(row.ruleVariants[variantIndex])
      expect(x.y.minor, `${x.tag} ${x.y.key}`).toBe(row.minor)
      const pick = (list: string[]): string | undefined => (list.length === 1 ? list[0] : list[variantIndex])
      expect(x.y.source, `${x.tag} ${x.y.key}`).toEqual({ text: pick(row.sourceText), ref: pick(row.sourceRef) })
      expect(x.y.catalog).toBe('core@1')
      expect(`${x.y.ruleVariant}${x.y.source.text}${x.y.source.ref}`).toMatch(/^[\x20-\x7e]+$/) // §3.2: ASCII
    }
  })
})

describe('yogas §3.1 contract: the type of `flags` is the closed union of the §5.4 flags', () => {
  /** The lines of the §3.1 fenced contract block. */
  function contractBlock(): string[] {
    const lines = section('### 3.1 Contract')
    const open = lines.findIndex((l) => l.startsWith('```ts'))
    const close = lines.findIndex((l, i) => i > open && l.startsWith('```'))
    if (open < 0 || close < 0) throw new Error('yogas.md §3.1 has no ts block')
    return lines.slice(open + 1, close)
  }
  /** From TypeScript declaration text: the type of the `flags` field of `YogaResultItem`, and the `YogaFlag` literals. */
  function flagDeclaration(lines: readonly string[], where: string): { field: string; union: string[] } {
    const start = lines.findIndex((l) => /\binterface YogaResultItem\b/.test(l))
    const end = lines.findIndex((l, i) => i > start && l.startsWith('}'))
    const field = lines
      .slice(start, end)
      .map((l) => l.match(/^\s*flags:\s*([^\s/]+)/)?.[1])
      .find((x) => x !== undefined)
    const typeLine = lines.find((l) => l.startsWith('export type YogaFlag ='))
    if (start < 0 || end < 0 || field === undefined || typeLine === undefined) throw new Error(`${where}: no flags declaration`)
    const union = typeLine
      .slice('export type YogaFlag ='.length)
      .replace(/\/\/.*$/, '')
      .split('|')
      .map((t) => t.trim().replace(/^'(.*)'$/, '$1'))
    return { field, union }
  }
  const table54 = tableAfter('### 5.4 Flags').map((r) => ticks(r[0] ?? '')[0])

  it('§3.1 declares `flags: YogaFlag[]`, and `YogaFlag` lists exactly the §5.4 flags, in table order', () => {
    expect(table54).toHaveLength(2)
    expect(flagDeclaration(contractBlock(), 'yogas.md §3.1')).toEqual({ field: 'YogaFlag[]', union: table54 })
  })

  it('the shipped contract (src/shared/types/yogas.ts) declares the same field type and union as §3.1', () => {
    const shipped = readFileSync(resolve('src/shared/types/yogas.ts'), 'utf8').split('\n')
    expect(flagDeclaration(shipped, 'types/yogas.ts')).toEqual(flagDeclaration(contractBlock(), 'yogas.md §3.1'))
    // Type-level, checked by tsc (test/** is in tsconfig.node.json): the §5.4 union, on the item and on the dump item.
    expectTypeOf<YogaFlag>().toEqualTypeOf<'unverified:yogas.dhana.pairTable' | 'unverified:yogas.neechabhanga.f'>()
    expectTypeOf<YogaResultItem['flags']>().toEqualTypeOf<YogaFlag[]>()
    expectTypeOf<DumpYogaItem['flags']>().toEqualTypeOf<YogaFlag[]>()
  })
})

describe('yogas §5.4: flags of every item equal the spec table', () => {
  const rows = tableAfter('### 5.4 Flags')
  const flagOn = (family: string): string => {
    const r = rows.find((row) => ticks(row[1] ?? '').includes(family))
    const flag = r === undefined ? undefined : ticks(r[0] ?? '')[0]
    if (flag === undefined) throw new Error(`§5.4 has no flag row for ${family}`)
    return flag
  }
  it('two flags: Dhana always, neecha-bhanga when f passes; none on any other item', () => {
    expect(rows).toHaveLength(2)
    const dhana = flagOn('dhana')
    const nbF = flagOn('neechabhanga')
    expect(ticks(rows.find((r) => ticks(r[0] ?? '')[0] === nbF)?.[2] ?? '')).toContain('f')
    let seenNbFlag = false
    let seenNbNoFlag = false
    for (const x of ITEMS) {
      const f = x.y.conditions.find((c) => c.id === 'f')
      const want = x.y.id === 'dhana' ? [dhana] : x.y.id === 'neechabhanga' && f?.pass === true ? [nbF] : []
      expect(x.y.flags, `${x.tag} ${x.y.key}`).toEqual(want)
      if (x.y.id === 'neechabhanga' && f?.pass === true) seenNbFlag = true
      if (x.y.id === 'neechabhanga' && f?.pass !== true) seenNbNoFlag = true
    }
    expect([seenNbFlag, seenNbNoFlag]).toEqual([true, true])
  })
})
