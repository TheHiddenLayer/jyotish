/**
 * IR-YO §8 (docs/spec/redesign/IR-YO.md): the refs (YO1), figure templates (YO2) and labels and facts (YO3) of every
 * evaluated yoga condition.
 *
 * (a) Every external vector of test/fixtures/external/IR-YO.json (§7), field by field; a source's parenthesised quote
 * of yogas is yogas' own words. (b) Over the 300 incidence charts of yogas §9.3 under both variant settings, the two
 * unknown-time charts of yogas §9 (Chennai 1987-08-23 and 08-24, both variants) and the vector charts: every condition
 * and every cancellation condition has its fields; every item its §3.1 template; identities Y1–Y6 (§2.5); lists
 * sorted, without duplicates and in range; roles in §2.2's set and as §2.2's table gives them; `from` and `count` as
 * §2.1 says; every label equal to §2.4's template for its row, its placeholders bound from the condition's fact key and
 * checked against the item key and yogas §1.2; strings NFC, and a fact with its marks folded in Latin letters (§4.2).
 * (c) A label is constant across charts for its catalog id, condition id and fact key (and, for Neecha-bhanga, the
 * key's graha). (d) An applicable item of an unknown-time chart lights the same signs and says the same labels and
 * facts as at the window's last instant; R-K (§4.2 Unknown birth time): a fact or pass that varies over the window is
 * an undetermined item's, a lordship's pass never varies, and on 1987-08-24 facts that read no Lagna vary. (e) A
 * `rasiAspect` fact has no refs rule and throws. The section a dump builds refuses a condition without its fields
 * (§6). (f) §4.2's words: `W` and `G` at a count of 1, from a graha and from the Lagna; `G`'s groups separated by
 * "; "; `E(SEVEN_NOT_MO)`; the `none` fact on a computed chart whose Ketu is exalted in Scorpio; the dignity words
 * (W2). (g) The navāṃśa boundaries of §5. (h) The clauses the accessible line speaks (§4.2, §9 D17).
 *
 * The tables are read from IR-YO.md at test time (figureSpec.ts), and the expected values of (a) are transcribed from
 * §7; nothing expected is read from the engine.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, DeepPartial, PlanetId, YogaCondition, YogaResultItem, YogasResult } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { DIGNITY_NAMES } from '@shared/constants'
import { computeChart, computeChartForInstant, DEFAULT_CALC_SETTINGS, initEphemeris } from '@engine/index'
import { withUserDeltaT } from '@engine/ephemeris'
import { yogasExtDump } from '@engine/dumpExt/yogas'
import { CORE_1_IDS, evaluateYogas, yogaFactsFrom, type YogaFacts } from '@engine/yogas'
import { all, any, cond, evaluateRule, inHouseFrom, occupied, rasiAspectsNode, type Check } from '@engine/yogas/dsl'
import { describeConditions, type FigureTemplate } from '@engine/yogas/figures'
import { knownChartAt, S } from '../unknown-time/helpers'
import { at, cond as condOf, factsOf, item, place, settingsOf, yogasOf, type Lons, type Placed } from './helpers'
import { conditionTable, englishNames, IR_YO, kendra, ordinals, roles, roleTable, templateTable, type ConditionRow } from './figureSpec'
import { dignityTable } from './spec'

// ---------------------------------------------------------------------------------------------------
// The spec's tables and words
// ---------------------------------------------------------------------------------------------------

const TEMPLATES = templateTable()
const ROWS = conditionTable()
const ROLES = new Set(roles())
const ROLE_OF = roleTable()
const NAME = englishNames()
const ORD = ordinals()
const KENDRA = kendra()
const NB = dignityTable()

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
const nameOf = (p: string): string => {
  const n = NAME[p]
  if (n === undefined) throw new Error(`IR-YO §1 has no N(${p})`)
  return n
}

/** The §2.4 row of a condition: by catalog id (own conditions) or by rule id (cancellation conditions). */
function rowOf(owner: string, condition: string): ConditionRow {
  const rows = ROWS.filter((r) => r.ids.includes(owner) && r.condition === condition)
  const first = rows[0]
  if (first === undefined) throw new Error(`IR-YO §2.4 has no row for ${owner} ${condition}`)
  // Gajakesari's kendraFromMoon is printed under both variants: the rows must agree
  for (const r of rows) expect({ fact: r.fact, test: r.test, label: r.label }, `${owner} ${condition}`).toEqual({ fact: first.fact, test: first.test, label: first.label })
  return first
}

const VARS = new Set(['X', 'R', 'D', 'E', 'Xc', 'L', 'A', 'B', 'P', 'h'])

/** Binds a §2.4 fact template (`houseFrom(D,La)`) to a fact key (`houseFrom(Sa,La)`): `{D: 'Sa'}`; null when they differ. */
function bind(template: string, key: string): Record<string, string> | null {
  const parse = (s: string): [string, string[]] => {
    const m = s.match(/^(\w+)\(([^)]*)\)$/)
    if (m === null) throw new Error(`not a fact: ${s}`)
    return [m[1] ?? '', (m[2] ?? '').split(',')]
  }
  const [tn, ta] = parse(template)
  const [kn, ka] = parse(key)
  if (tn !== kn || ta.length !== ka.length) return null
  const out: Record<string, string> = {}
  for (let i = 0; i < ta.length; i++) {
    const t = ta[i] ?? ''
    const k = ka[i] ?? ''
    if (VARS.has(t)) {
      if (out[t] !== undefined && out[t] !== k) return null
      out[t] = k
    } else if (t !== k) return null
  }
  return out
}

/** The grahas of an item key (`raja:A-B`, `neechabhanga:P`, …). */
function keyGrahas(key: string): string[] {
  const i = key.indexOf(':')
  return i < 0 ? [] : key.slice(i + 1).split('-')
}

/**
 * The label §2.4 gives a condition (§4.1): the row's template, its placeholders named. Placeholders are bound from the
 * fact key, and each binding is checked against what the spec says it is: {A}, {B} and {P} the key's grahas; {D}, {E}
 * and {Xc} yogas §1.2's table for P; {L} the value of the item's `lord` condition; {X}, {R} and {h} what the ids cell
 * assigns.
 */
function expectedLabel(y: YogaResultItem, owner: string, c: YogaCondition): string {
  const row = rowOf(owner, c.id)
  const b = bind(row.fact, c.factKey)
  if (b === null) throw new Error(`${y.key} ${c.id}: fact key ${c.factKey} is not §2.4's ${row.fact}`)
  const [ka, kb] = keyGrahas(y.key)
  const want: Record<string, string | undefined> = { ...row.assign[y.id] }
  if (y.id === 'raja' || y.id === 'dhana' || y.id.startsWith('parivartana.')) Object.assign(want, { A: ka, B: kb })
  if (y.id === 'neechabhanga') {
    const p = ka as keyof typeof NB
    const t = NB[p]
    Object.assign(want, { P: p, D: t.D, E: t.E, Xc: t.X ?? 'none' })
  }
  if (y.id.startsWith('viparita.')) want.L = String(y.conditions.find((x) => x.id === 'lord')?.value)
  for (const [k, v] of Object.entries(b)) if (want[k] !== undefined) expect(v, `${y.key} ${c.id} {${k}}`).toBe(want[k])
  const words = { ...want, ...b }
  const template = b.Xc === 'none' ? row.labelNone : row.label
  if (template === null) throw new Error(`${y.key} ${c.id}: no indefinite label`)
  return cap(
    template.replace(/\{(ord\(h\)|\w+)\}/g, (_m, k: string) => {
      if (k === 'ord(h)') return ORD[Number(words.h) - 1] ?? '?'
      const g = words[k] ?? k
      return nameOf(g)
    }),
  )
}

// ---------------------------------------------------------------------------------------------------
// The general checks of (b)
// ---------------------------------------------------------------------------------------------------

const ascending = (xs: readonly number[]): boolean => xs.every((x, i) => i === 0 || (xs[i - 1] ?? Infinity) < x)

/** `bh(s)`, IR-YO §1. */
const bh = (f: YogaFacts, s: number): number => ((s - f.lagnaSign + 12) % 12) + 1

/** The §2.2 table's test column for a §2.4 test on a fact (`∈ KENDRA` on houseFrom is `∈ H`, on dignity `∈ K`, …). */
function roleTest(fact: string, test: string): string {
  if (test.startsWith('∈') || test.startsWith('∉')) return `${test[0]} ${fact === 'dignity' ? 'K' : 'H'}`
  if (fact === 'nature') return '= v'
  if (fact === 'd9Sign') return '= EXALT[X]'
  return test
}

/** H of a `∈ H` test: `KENDRA` or a set printed `{6,7,8}`. */
function houseSet(test: string): number[] {
  if (test.endsWith('KENDRA')) return KENDRA
  const m = test.match(/\{([\d,]+)\}/)
  if (m === null) throw new Error(`not a house set: ${test}`)
  return (m[1] ?? '').split(',').map(Number)
}

/** (b): one condition, own (`owner` the catalog id) or of a cancellation (`owner` its rule id). */
function checkCondition(tag: string, y: YogaResultItem, owner: string, c: YogaCondition, f: YogaFacts, veto: boolean): void {
  const where = `${tag} ${y.key} ${c.id}`
  const { refs, label, fact } = c
  if (refs === undefined || label === undefined || fact === undefined) throw new Error(`${where}: refs, label or fact missing`)
  expect(Object.keys(refs), where).toEqual(['grahas', 'houses', 'signs', 'from', 'count', 'role', 'veto'])
  // lists: CANON order, ascending, no duplicates, in range
  expect(PLANET_IDS.filter((p) => refs.grahas.includes(p)), `${where} grahas`).toEqual(refs.grahas)
  expect(ascending(refs.houses) && refs.houses.every((h) => Number.isInteger(h) && h >= 1 && h <= 12), `${where} houses ${refs.houses.join(',')}`).toBe(true)
  expect(ascending(refs.signs) && refs.signs.every((s) => Number.isInteger(s) && s >= 0 && s <= 11), `${where} signs ${refs.signs.join(',')}`).toBe(true)
  // §2.1 from and count; Y6
  const row = rowOf(owner, c.id)
  const name = c.factKey.slice(0, c.factKey.indexOf('('))
  const args = c.factKey.slice(name.length + 1, -1).split(',')
  const counted = name === 'houseFrom' || name === 'grahasIn' || name === 'grahasInKendra'
  const ref = name === 'grahasIn' ? args[1] : name === 'houseFrom' ? args[1] : args[0]
  expect(refs.from, `${where} from`).toBe(counted ? (ref === 'La' ? 'As' : ref) : null)
  expect(refs.count, `${where} count`).toBe(name === 'houseFrom' ? c.value : name === 'grahasIn' ? Number(args[0]) : null)
  expect(refs.veto, `${where} veto`).toBe(veto)
  // §2.2 roles
  const rk = `${name}|${roleTest(name, row.test)}`
  expect(ROLE_OF.has(rk), `${where}: §2.2 has no row ${rk}`).toBe(true)
  expect(refs.role, `${where} role`).toBe(ROLE_OF.get(rk))
  if (refs.role !== null) expect(ROLES.has(refs.role), `${where} role ${refs.role}`).toBe(true)
  // §2.5 identities
  const signOf = (p: string): number => f.sign[p as PlanetId]
  if (name === 'houseFrom' && row.test.startsWith('∈')) {
    // Y1
    const x = args[0] ?? ''
    expect(c.pass, `${where} Y1`).toBe(c.value !== null && refs.houses.includes(bh(f, signOf(x))))
    if (c.value !== null) expect(refs.houses.length, `${where} Y1 |H|`).toBe(houseSet(row.test).length)
    else expect(refs.houses, `${where} null value`).toEqual([])
  }
  if (name === 'houseFrom' && row.test.startsWith('∉')) expect([refs.houses, refs.signs], `${where} §9 D2`).toEqual([[], []])
  if (name === 'grahasIn' || name === 'grahasInKendra') {
    // Y2
    expect(refs.grahas, `${where} Y2 value`).toEqual(c.value)
    for (const g of refs.grahas) expect(refs.houses, `${where} Y2 ${g}`).toContain(bh(f, signOf(g)))
    if (row.test === '≥ 1') expect(c.pass, `${where} Y2 ≥ 1`).toBe(refs.grahas.length > 0)
    if (row.test === '= 0') expect(c.pass, `${where} Y2 = 0`).toBe(refs.grahas.length === 0)
    if (row.test === 'only benefics' && c.pass) expect(refs.grahas.length, `${where} Y2 only benefics`).toBeGreaterThan(0)
  }
  if (name === 'beneficsConjunct' || name === 'beneficsFullAspect') {
    // the tested graha and the value
    expect(refs.grahas, `${where} grahas`).toEqual(PLANET_IDS.filter((p) => p === args[0] || (c.value as string[]).includes(p)))
    expect(c.pass, `${where} ≥ 1`).toBe(refs.grahas.length > 1)
  }
  if (name === 'dignity' && row.test.startsWith('∈')) expect(c.pass, `${where} Y3`).toBe(refs.signs.includes(signOf(args[0] ?? '')))
  if (name === 'sameSign') expect(c.pass, `${where} Y4`).toBe(refs.houses.length === 1)
  // §2.4 label, §1 strings
  expect(label, `${where} label`).toBe(expectedLabel(y, owner, c))
  for (const s of [label, fact]) expect(s.normalize('NFC'), `${where} NFC`).toBe(s)
  expect(/[^\x20-\x7Eāūṃṇś’]/.test(label + fact), `${where} characters: ${label} | ${fact}`).toBe(false)
  expect(fact.charAt(0), `${where} Cap`).toBe(fact.charAt(0).toUpperCase())
  // §4.2: the spoken line folds the marks, and the folded fact is in Latin letters (IN-yoga §5, A11Y-008)
  expect(/^[A-Za-z0-9 ,;()’]+$/.test(fold(fact)), `${where} folded: ${fold(fact)}`).toBe(true)
  // §4.2 Dignity words (W2): display §2.5's English name of the value
  if (name === 'dignity') expect(fact, `${where} dignity words`).toBe(cap(`${nameOf(args[0] ?? '')} ${dignityPhrase(c.value)}`))
}

/** §4.2 `fold`: the marks folded into Latin letters, as IN-yoga §5's `latinName` folds them. */
const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '')

/** §4.2: the words of each dignity value after the graha's name, as the table prints them (moolatrikona: §9 D18). */
const DIGNITY_FACT_WORDS: Readonly<Record<string, string>> = {
  exalted: 'exalted',
  moolatrikona: 'in its moolatrikona sign',
  own: 'in its own sign',
  greatFriend: 'in a great friend’s sign',
  friend: 'in a friend’s sign',
  neutral: 'in a neutral sign',
  enemy: 'in an enemy’s sign',
  greatEnemy: 'in a great enemy’s sign',
  debilitated: 'debilitated',
}

function dignityPhrase(v: unknown): string {
  const w = typeof v === 'string' ? DIGNITY_FACT_WORDS[v] : undefined
  if (w === undefined) throw new Error(`no §4.2 dignity words for ${String(v)}`)
  return w
}

/** (b): every item and condition of one result on its facts. */
function checkResult(tag: string, r: YogasResult, f: YogaFacts): void {
  for (const y of r.yogas) {
    expect(y.figure?.template, `${tag} ${y.key} template`).toBe(TEMPLATES.get(y.id))
    for (const c of y.conditions) checkCondition(tag, y, y.id, c, f, false)
    for (const k of y.cancellations) for (const c of k.conditions) checkCondition(tag, y, k.ruleId, c, f, true)
    // Y5: every participant is a graha or the reference of a passing own condition
    const named = new Set(y.conditions.filter((c) => c.pass).flatMap((c) => [...(c.refs?.grahas ?? []), c.refs?.from ?? '']))
    for (const p of y.participants) expect(named.has(p), `${tag} ${y.key} Y5 ${p}`).toBe(true)
  }
}

// ---------------------------------------------------------------------------------------------------
// The external vectors (§7)
// ---------------------------------------------------------------------------------------------------

interface CondWant {
  value?: unknown
  pass?: boolean
  refs?: Record<string, unknown>
  label?: string
  fact?: string
}

interface ItemWant {
  id?: string
  present?: boolean
  figure?: string
  conditions?: Record<string, CondWant>
  cancellations?: Record<string, { applies?: boolean; conditions?: Record<string, CondWant> }>
  marks?: { lit?: number[]; litExcludes?: number[]; dashed?: number[]; hatched?: Record<string, number[]> }
}

interface YoVector {
  id: string
  provenance: 'published' | 'text' | 'derived'
  source: string
  publishedClaim?: string
  working: string
  input: { positionsFrom?: string; positions?: string; lagna: number; lon: Lons }
  expected: Record<string, ItemWant>
}

const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-YO.json'), 'utf8')) as { vectors: YoVector[] }
const Y_SPEC = readFileSync(resolve('docs/spec/yogas.md'), 'utf8')
const E10B = JSON.parse(readFileSync(resolve('test/fixtures/external/E10b.json'), 'utf8')) as { vectors: { id: string; input: { lagna: number; lon: Lons } | string }[] }

/** The union of refs.houses over conditions, ascending (§3.2). */
const union = (cs: readonly YogaCondition[]): number[] => [...new Set(cs.flatMap((c) => c.refs?.houses ?? []))].sort((a, b) => a - b)

/** §3.2 lit bhāvas: the passing own conditions of a present item; an absent item lights nothing. */
const litOf = (y: YogaResultItem): number[] => (y.present ? union(y.conditions.filter((c) => c.pass)) : [])

/** §3.2 dashed bhāvas: the failing own conditions. */
const dashedOf = (y: YogaResultItem): number[] => union(y.conditions.filter((c) => !c.pass))

/** Every mismatch of one condition's partial expectation. */
function condMismatches(where: string, c: YogaCondition | undefined, w: CondWant): string[] {
  if (c === undefined) return [`${where}: no condition`]
  const out: string[] = []
  const eq = (k: string, want: unknown, got: unknown): void => {
    if (JSON.stringify(want) !== JSON.stringify(got)) out.push(`${where}.${k}: want ${JSON.stringify(want)}, got ${JSON.stringify(got)}`)
  }
  for (const [k, v] of Object.entries(w)) {
    if (k === 'refs') for (const [rk, rv] of Object.entries(v as Record<string, unknown>)) eq(`refs.${rk}`, rv, (c.refs as Record<string, unknown> | undefined)?.[rk])
    else if (k === 'value' || k === 'pass' || k === 'label' || k === 'fact') eq(k, v, c[k])
    else throw new Error(`${where}: unknown field ${k}`)
  }
  return out
}

function vectorMismatches(v: YoVector, r: YogasResult): string[] {
  const out: string[] = []
  for (const [key, w] of Object.entries(v.expected)) {
    const y = r.yogas.find((x) => x.key === key)
    if (y === undefined) {
      out.push(`${v.id} ${key}: no item`)
      continue
    }
    for (const [field, fw] of Object.entries(w)) {
      const where = `${v.id} ${key}`
      if (field === 'id' && fw !== y.id) out.push(`${where}.id: want ${String(fw)}, got ${y.id}`)
      else if (field === 'present' && fw !== y.present) out.push(`${where}.present: want ${String(fw)}`)
      else if (field === 'figure' && fw !== y.figure?.template) out.push(`${where}.figure: want ${String(fw)}, got ${String(y.figure?.template)}`)
      else if (field === 'conditions') for (const [id, cw] of Object.entries(fw as Record<string, CondWant>)) out.push(...condMismatches(`${where}.${id}`, y.conditions.find((c) => c.id === id), cw))
      else if (field === 'cancellations') {
        for (const [rid, rw] of Object.entries(fw as NonNullable<ItemWant['cancellations']>)) {
          const k = y.cancellations.find((x) => x.ruleId === rid)
          if (k === undefined) {
            out.push(`${where}.${rid}: no cancellation`)
            continue
          }
          if (rw.applies !== undefined && rw.applies !== k.applies) out.push(`${where}.${rid}.applies: want ${String(rw.applies)}`)
          for (const [id, cw] of Object.entries(rw.conditions ?? {})) out.push(...condMismatches(`${where}.${rid}.${id}`, k.conditions.find((c) => c.id === id), cw))
        }
      } else if (field === 'marks') {
        const m = fw as NonNullable<ItemWant['marks']>
        const lit = litOf(y)
        if (m.lit !== undefined && JSON.stringify(m.lit) !== JSON.stringify(lit)) out.push(`${where} lit: want ${m.lit.join(',')}, got ${lit.join(',')}`)
        for (const h of m.litExcludes ?? []) if (lit.includes(h)) out.push(`${where} lit holds ${h}`)
        const dashed = dashedOf(y)
        if (m.dashed !== undefined && JSON.stringify(m.dashed) !== JSON.stringify(dashed)) out.push(`${where} dashed: want ${m.dashed.join(',')}, got ${dashed.join(',')}`)
        for (const [rid, hs] of Object.entries(m.hatched ?? {})) {
          const got = union(y.cancellations.find((x) => x.ruleId === rid)?.conditions ?? [])
          if (JSON.stringify(hs) !== JSON.stringify(got)) out.push(`${where} hatched ${rid}: want ${hs.join(',')}, got ${got.join(',')}`)
        }
      } else if (!['id', 'present', 'figure'].includes(field)) throw new Error(`${where}: unknown field ${field}`)
    }
  }
  return out
}

const placedResult = (v: YoVector): { r: YogasResult; f: YogaFacts } => {
  const s = settingsOf()
  const f = factsOf({ lagna: v.input.lagna, lon: v.input.lon }, s)
  return { r: evaluateYogas(f, s.yogas, true), f }
}

describe('(a) the external vectors of IR-YO §7', () => {
  it('are the seven published charts, the six text clauses and the derived chart, each with its provenance', () => {
    expect(FIXTURE.vectors.map((v) => `${v.id}:${v.provenance}`)).toEqual([
      'YO-P-R02:published', 'YO-P-R06:published', 'YO-P-R08:published', 'YO-P-R10:published', 'YO-P-R12:published',
      'YO-P-R20:published', 'YO-P-R66:published', 'YO-T-PV1:text', 'YO-T-PV2:text', 'YO-T-VP1:text', 'YO-T-NB-d:text',
      'YO-T-NB-e:text', 'YO-T-NB-moon:text', 'YO-D-AN:derived',
    ])
    for (const v of FIXTURE.vectors) {
      expect(v.working.startsWith('IR-YO §7'), v.id).toBe(true)
      if (v.provenance === 'published') expect(v.publishedClaim, v.id).toBeTruthy()
      if (v.input.positionsFrom !== undefined) {
        // the positions are E10b's, copied exactly
        const e = E10B.vectors.find((x) => x.id === v.input.positionsFrom)
        expect(e?.input, `${v.id} ${v.input.positionsFrom}`).toEqual(expect.objectContaining({ lagna: v.input.lagna, lon: v.input.lon }))
      } else expect(v.provenance, v.id).toBe('derived')
      // every vector names its rows in §7
      expect(IR_YO.includes(`**${v.id}**`), v.id).toBe(true)
      // a parenthesised quote of yogas is yogas' own words (YO-T-NB-moon: "no graha among the seven", §5 `none`)
      for (const m of v.source.matchAll(/yogas §[\d.]+ \(([^)]+)\)/g)) expect(Y_SPEC.toLowerCase(), `${v.id} quotes yogas`).toContain((m[1] ?? '').toLowerCase())
    }
    expect(FIXTURE.vectors.some((v) => /yogas §[\d.]+ \(/.test(v.source)), 'a vector quotes yogas').toBe(true)
  })
  for (const v of FIXTURE.vectors) {
    it(`${v.id}: every stated field, and the general checks of (b)`, () => {
      const { r, f } = placedResult(v)
      expect(vectorMismatches(v, r)).toEqual([])
      checkResult(v.id, r, f)
    })
  }
})

// ---------------------------------------------------------------------------------------------------
// (b), (c): 300 incidence charts, both variants; the unknown-time charts
// ---------------------------------------------------------------------------------------------------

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
const VARIANTS = [
  { gajakesari: 'bphs-36.3', kemadruma: 'bphs-37.11' },
  { gajakesari: 'moon-kendra', kemadruma: 'bj-13.3' },
] as const

const CHENNAI = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata' }
const unknownInput = (day: number): ChartInput => ({
  name: 'Ananya (unknown time)',
  dateTime: { year: 1987, month: 8, day, hour: 12, minute: 0, second: 0 },
  place: CHENNAI,
  timeMode: 'zone',
  timeKnown: false,
})

const chartFacts = (c: ChartResult): YogaFacts => {
  const lons = Object.fromEntries(Object.entries(c.bodies).map(([p, b]) => [p, b.lon])) as Lons
  return yogaFactsFrom({ lagnaLon: c.lagna.lon, lons, dignity: c.dignity, natures: c.natures, vargas: c.vargas, settings: c.settings })
}

interface Evaluated {
  tag: string
  r: YogasResult
  f: YogaFacts
}

let RESULTS: Evaluated[] = []
let UNKNOWN: { tag: string; input: ChartInput; settings: CalcSettings; chart: ChartResult }[] = []

beforeAll(() => {
  initEphemeris(resolve('resources/ephe'))
  RESULTS = CASES.flatMap((c) => {
    const chart = withUserDeltaT(c.delta_t, () => computeChartForInstant(c, DEFAULT_CALC_SETTINGS, () => c.delta_t * 86400))
    const f = chartFacts(chart)
    return VARIANTS.map((v) => ({ tag: `${c.id} ${v.gajakesari}/${v.kemadruma}`, r: evaluateYogas(f, { catalog: 'core@1', ...v }, true), f }))
  })
  UNKNOWN = [23, 24].flatMap((day) =>
    VARIANTS.map((v) => {
      const patch: DeepPartial<CalcSettings> = { yogas: { gajakesari: v.gajakesari, kemadruma: v.kemadruma } }
      const settings = S(patch)
      const input = unknownInput(day)
      return { tag: `Chennai 1987-08-${day} unknown ${v.gajakesari}/${v.kemadruma}`, input, settings, chart: computeChart(input, settings, { sensitivity: false }) }
    }),
  )
  for (const u of UNKNOWN) {
    if (u.chart.yogas === undefined) throw new Error(`${u.tag}: no yogas`)
    RESULTS.push({ tag: u.tag, r: u.chart.yogas, f: chartFacts(u.chart) })
  }
}, 120_000)

describe('(b) every condition of every chart', () => {
  it('covers the 300 charts under both variants and the four unknown-time charts', () => {
    expect(CASES).toHaveLength(300)
    expect(RESULTS).toHaveLength(604)
    expect(UNKNOWN.every((u) => u.chart.yogas?.yogas.some((y) => y.applicable === 'undetermined'))).toBe(true)
  })
  it('has its fields, the §3.1 template, the identities, the §2.2 roles and the §2.4 label', () => {
    for (const { tag, r, f } of RESULTS) checkResult(tag, r, f)
  })
  it('§3.1: every catalog id of core@1 has exactly one template, and every template is used', () => {
    expect([...TEMPLATES.keys()].sort()).toEqual([...CORE_1_IDS].sort())
    const seen = new Set(RESULTS.flatMap(({ r }) => r.yogas.map((y) => y.id)))
    expect([...seen].sort(), 'every catalog id occurs in the sample').toEqual([...CORE_1_IDS].sort())
    expect(new Set(TEMPLATES.values()).size).toBe(12)
  })
  it('every §2.4 row and every §2.2 role is exercised by the sample', () => {
    const rows = new Set<string>()
    const usedRoles = new Set<string | null>()
    for (const { r } of RESULTS) {
      for (const y of r.yogas) {
        for (const c of y.conditions) rows.add(`${y.id}|${c.id}`)
        for (const k of y.cancellations) for (const c of k.conditions) rows.add(`${k.ruleId}|${c.id}`)
        for (const c of [...y.conditions, ...y.cancellations.flatMap((k) => k.conditions)]) usedRoles.add(c.refs?.role ?? null)
      }
    }
    // A row may name several ids that share its conditions without each using all of them (Sunaphā has
    // `second` and `twelfthEmpty`, Anaphā `twelfth` and `secondEmpty`), so a row is exercised when one
    // of its ids shows the condition; checkResult already refuses a condition no row names.
    for (const row of ROWS) expect(row.ids.some((id) => rows.has(`${id}|${row.condition}`)), `${row.ids.join(',')} ${row.condition}`).toBe(true)
    for (const role of ROLES) expect(usedRoles.has(role), role).toBe(true)
  })
})

describe('(c) a label is the same on every chart', () => {
  it('for each catalog id, condition id and fact key (and the key’s graha for Neecha-bhanga)', () => {
    const seen = new Map<string, string>()
    for (const { tag, r } of RESULTS) {
      for (const y of r.yogas) {
        const p = y.id === 'neechabhanga' ? y.key : ''
        const all = [...y.conditions.map((c) => [y.id, c] as const), ...y.cancellations.flatMap((k) => k.conditions.map((c) => [k.ruleId, c] as const))]
        for (const [owner, c] of all) {
          const k = `${owner}|${p}|${c.id}|${c.factKey}`
          const was = seen.get(k)
          if (was === undefined) seen.set(k, c.label ?? '')
          else expect(c.label, `${tag} ${k}`).toBe(was)
        }
      }
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// (d) unknown time: the window's last instant
// ---------------------------------------------------------------------------------------------------

describe('(d) an applicable item of an unknown-time chart', () => {
  it('lights the same signs and says the same labels and facts as at the window’s last instant', () => {
    let compared = 0
    for (const u of UNKNOWN) {
      const w = u.chart.unknownTime?.window
      if (w === undefined || u.chart.yogas === undefined) throw new Error(`${u.tag}: no window`)
      const last = knownChartAt(u.input, u.settings, w.end - 1e-9)
      const at = new Map((last.yogas?.yogas ?? []).map((y) => [y.key, y]))
      const signs = (c: ChartResult, hs: readonly number[]): number[] => hs.map((h) => (Math.floor(c.lagna.lon / 30) + h - 1) % 12).sort((a, b) => a - b)
      const words = (y: YogaResultItem): string[] => [...y.conditions, ...y.cancellations.flatMap((k) => k.conditions)].map((c) => `${c.label ?? ''} | ${c.fact ?? ''}`)
      for (const y of u.chart.yogas.yogas.filter((x) => x.applicable === true)) {
        const z = at.get(y.key)
        if (z === undefined) throw new Error(`${u.tag} ${y.key}: absent at the last instant`)
        expect(signs(last, litOf(z)), `${u.tag} ${y.key} lit signs`).toEqual(signs(u.chart, litOf(y)))
        expect(words(z), `${u.tag} ${y.key} words`).toEqual(words(y))
        compared++
      }
    }
    expect(compared).toBeGreaterThan(20)
  })

  it('R-K (§4.2 Unknown birth time): what varies over the window is an undetermined item’s, and not only what reads the Lagna', () => {
    /** Every condition of an item, own and of its cancellations, by owner and id. */
    const conditionsOf = (y: YogaResultItem): Map<string, YogaCondition> =>
      new Map([...y.conditions.map((c) => [`${y.id} ${c.id}`, c] as const), ...y.cancellations.flatMap((k) => k.conditions.map((c) => [`${k.ruleId} ${c.id}`, c] as const))])
    /** §4.2 item 1: the fact key counts from the Lagna or is a lordship (S2's valueReadsLagna, given a value). */
    const readsLagna = (c: YogaCondition): boolean => /^(lordOf|housesRuled)\(/.test(c.factKey) || /^(houseFrom|grahasIn|grahasInKendra)\(.*\bLa\b/.test(c.factKey)
    const nonLagnaVarying = new Map<string, Set<string>>()
    let lordships = 0
    const nulls = new Set<string>()
    // 1987-08-04 and 08-05: the Moon debilitated in Scorpio and Mars in Cancer, so Neecha-bhanga lists conditions with
    // a null value (houseFrom(none,·), houseFrom(Mo,Mo))
    const debilitated = [4, 5].map((day) => {
      const input = unknownInput(day)
      return { tag: `Chennai 1987-08-0${day} unknown`, input, settings: S(), chart: computeChart(input, S(), { sensitivity: false }) }
    })
    for (const u of [...UNKNOWN, ...debilitated]) {
      const w = u.chart.unknownTime?.window
      if (w === undefined || u.chart.yogas === undefined) throw new Error(`${u.tag}: no window`)
      const steps = 12
      const instants = Array.from({ length: steps + 1 }, (_v, i) => w.start + ((w.end - 1e-9 - w.start) * i) / steps)
      const others = instants.map((t) => new Map((knownChartAt(u.input, u.settings, t).yogas?.yogas ?? []).map((y) => [y.key, y])))
      /** The same condition at each sampled instant; undefined where the item or the condition is not listed. */
      const sampled = (key: string, k: string): (YogaCondition | undefined)[] =>
        others.map((o) => {
          const z = o.get(key)
          return z === undefined ? undefined : conditionsOf(z).get(k)
        })
      const varying = new Set<string>()
      for (const y of u.chart.yogas.yogas) {
        for (const [k, c] of conditionsOf(y)) {
          const seen = sampled(y.key, k)
          if (c.value === null) {
            // §4.2 item 3: a condition whose value is null reads no key; wherever it is listed, its fact and "fails"
            // are the working moment's
            for (const d of seen) if (d !== undefined) expect([d.value, d.fact, d.pass], `${u.tag} ${y.key} ${k}`).toEqual([null, c.fact, c.pass])
            nulls.add(c.factKey)
          }
          if (seen.every((d) => d !== undefined && d.fact === c.fact && d.pass === c.pass)) continue
          const where = `${u.tag} ${y.key} ${k} (${c.factKey})`
          // the clauses of an applicable item are spoken plain: none of them varies
          expect(y.applicable, `${where} varies, so its item is undetermined`).toBe('undetermined')
          // §4.2 item 1: a lordship passes at every Lagna, and houseFrom(none,La) fails at every Lagna
          if (/^(lordOf|housesRuled)\(|^houseFrom\(none,/.test(c.factKey)) {
            for (const d of seen) if (d !== undefined) expect(d.pass, `${where} pass`).toBe(c.pass)
            lordships++
          }
          if (!readsLagna(c)) varying.add(`${y.key} ${k}`)
        }
      }
      nonLagnaVarying.set(u.tag, varying)
    }
    // E2E Ananya: no graha changes sign on 1987-08-23; on the 24th the Moon moves from Cancer to Leo, and facts that
    // read no Lagna vary (§4.2 item 2), Sunaphā's `second` among them (S2 R16's vector, §11 R5)
    for (const [tag, set] of nonLagnaVarying) {
      if (tag.includes('1987-08-24')) expect(set.has('sunapha sunapha second'), `${tag}: ${[...set].join('; ')}`).toBe(true)
    }
    expect(lordships, 'lordship facts that vary with the Lagna were checked').toBeGreaterThan(0)
    expect([...nulls].sort(), 'conditions whose value is null were checked').toEqual(['houseFrom(Mo,Mo)', 'houseFrom(none,La)', 'houseFrom(none,Mo)'])
  }, 120_000)
})

// ---------------------------------------------------------------------------------------------------
// (e) and the dump section
// ---------------------------------------------------------------------------------------------------

describe('(e) a fact with no refs rule, and a condition without its fields', () => {
  it('rasiAspect has no refs rule (IR-YO §2.2): describing it throws', () => {
    const s = settingsOf()
    const f = factsOf({ lagna: 5, lon: { Su: 40, Mo: 130, Ma: 220, Me: 340, Ju: 160, Ve: 70, Sa: 310, Ra: 345, Ke: 165 } }, s)
    const rule = all(any('x', cond('x', rasiAspectsNode('Mo', 'Ju'))))
    const { conditions } = evaluateRule(rule, f)
    expect(() => describeConditions(rule, conditions, f, { key: 'gajakesari', template: 'gajakesari' }, false)).toThrow(/no refs rule for rasiAspect\(Mo,Ju\)/)
  })
  it('the yogas-ext section refuses a condition without refs, label or fact, and an item without its template (§6)', () => {
    const chart = computeChart(unknownInput(23), S(), { sensitivity: false })
    const ctx = { id: 'x', chart, dumpSettings: undefined, case: null }
    expect(() => yogasExtDump(ctx)).not.toThrow()
    const yogas = chart.yogas
    if (yogas === undefined) throw new Error('no yogas')
    const strip = (k: keyof YogaCondition): ChartResult => ({
      ...chart,
      yogas: { ...yogas, yogas: yogas.yogas.map((y, i) => (i === 0 ? { ...y, conditions: y.conditions.map((c) => ({ ...c, [k]: undefined })) } : y)) },
    })
    for (const k of ['refs', 'label', 'fact'] as const) expect(() => yogasExtDump({ ...ctx, chart: strip(k) }), k).toThrow(/has no refs, label or fact/)
    const noFigure: ChartResult = { ...chart, yogas: { ...yogas, yogas: yogas.yogas.map((y) => ({ ...y, figure: undefined })) } }
    expect(() => yogasExtDump({ ...ctx, chart: noFigure })).toThrow(/has no figure template/)
  })
})

// ---------------------------------------------------------------------------------------------------
// (f) the words of §4.2
// ---------------------------------------------------------------------------------------------------

describe('(f) the §4.2 words', () => {
  // Lagna Ar. The Moon and Mars in Cn (house 4 from the Lagna; Mars the 1st from the Moon), Jupiter in Li (7th from
  // the Lagna, 4th from the Moon), Saturn in Ar (1st from the Lagna, 10th from the Moon); Su, Me Ge, Ve Ta, Ra Pi, Ke Vi
  const CHART: Placed = {
    lagna: at('Ar', 5),
    lon: { Su: at('Ge'), Mo: at('Cn'), Ma: at('Cn', 10), Me: at('Ge', 20), Ju: at('Li'), Ve: at('Ta'), Sa: at('Ar', 20), Ra: at('Pi'), Ke: at('Vi') },
  }
  /** The fact of one constructed condition, described under a template and condition id that have a label. */
  const factOf = (template: FigureTemplate, id: string, check: Check): string | undefined => {
    const s = settingsOf()
    const f = factsOf(CHART, s)
    const rule = all(any(id, cond(id, check)))
    return describeConditions(rule, evaluateRule(rule, f).conditions, f, { key: template, template }, false)[0]?.fact
  }
  const cancel = (ruleId: string, id: string): string | undefined => {
    const k = item(yogasOf(CHART), 'kemadruma').cancellations.find((x) => x.ruleId === ruleId)
    return k?.conditions.find((c) => c.id === id)?.fact
  }

  it('W: a count of 1 from a graha reads "with"; from the Lagna it stays a house (§9 D14)', () => {
    expect(cancel('kemadruma.cancel.moonConjunct', 'moonConjunct')).toBe('Mars with the Moon')
    expect(factOf('gajakesari', 'kendraFromMoon', inHouseFrom('Ma', 'Mo', KENDRA))).toBe('Mars with the Moon')
    expect(factOf('gajakesari', 'kendraFromLagna', inHouseFrom('Sa', 'La', KENDRA))).toBe('Saturn in house 1 from the Lagna')
    expect(factOf('kemadruma', 'moonConjunct', occupied(1, 'La', 'TARA'))).toBe('Saturn in house 1 from the Lagna')
  })
  it('G: the group in a graha’s own sign reads "with", the others "in house n … from"; from the Lagna every group is a house', () => {
    expect(cancel('kemadruma.cancel.kendraFromMoon', 'kendraFromMoon')).toBe('Mars with the Moon; Jupiter in house 4; Saturn in house 10 from the Moon')
    expect(cancel('kemadruma.cancel.kendraFromLagna', 'kendraFromLagna')).toBe('Saturn in house 1; Mars in house 4; Jupiter in house 7 from the Lagna')
    // Mars and Mercury both with the Moon, and no tārāgraha in another kendra from it: no "from" at all
    const both = place(CHART, { Me: at('Cn', 20), Ju: at('Ge'), Sa: at('Ge', 25) })
    const k = item(yogasOf(both), 'kemadruma').cancellations.find((x) => x.ruleId === 'kemadruma.cancel.kendraFromMoon')
    expect(k?.conditions[0]?.fact).toBe('Mars and Mercury with the Moon')
  })
  it('G: "; " separates the groups, so no group’s grahas read as more names after "with" (§9 D12)', () => {
    // the shape the review found (case R0066): Jupiter with the Moon in Ge, Mars and Mercury in Vi (the 4th), Saturn
    // in Sg (the 7th); the Sun in Le, Venus in Cn
    const p = place(CHART, { Mo: at('Ge'), Ju: at('Ge', 20), Ma: at('Vi'), Me: at('Vi', 20), Sa: at('Sg'), Su: at('Le'), Ve: at('Cn') })
    expect(item(yogasOf(p), 'kemadruma').cancellations.find((x) => x.ruleId === 'kemadruma.cancel.kendraFromMoon')?.conditions[0]?.fact).toBe(
      'Jupiter with the Moon; Mars and Mercury in house 4; Saturn in house 7 from the Moon',
    )
    // every grouped fact of the sample: groups of names, each "with R" (first) or "in house n", joined by "; ", and
    // " from R" after the last exactly when one group is counted
    const name = '(?:the Sun|the Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rāhu|Ketu)'
    const list = `${name}(?:, ${name})*(?: and ${name})?`
    const ref = '(the Lagna|the Moon|the Sun|Mars|Mercury|Jupiter|Venus|Saturn)'
    const shape = new RegExp(`^(${list} with ${ref})?((?:(?:^|; )${list} in house (?:1|4|7|10))*)( from ${ref})?$`)
    let nested = 0
    for (const { tag, r } of RESULTS) {
      for (const y of r.yogas) {
        for (const c of [...y.conditions, ...y.cancellations.flatMap((x) => x.conditions)]) {
          if (!c.factKey.startsWith('grahasInKendra(') || (c.value as string[]).length === 0) continue
          const m = shape.exec((c.fact ?? '').replace(/^The /, 'the '))
          expect(m, `${tag} ${y.key} ${c.id}: ${c.fact}`).not.toBeNull()
          const counted = (m?.[3] ?? '') !== ''
          expect(counted, `${tag} ${y.key} ${c.id}: "from" iff a group is counted`).toBe((m?.[4] ?? '') !== '')
          if (m?.[1] !== undefined && counted) nested++
        }
      }
    }
    expect(nested, 'grouped facts with a "with" group and a counted group').toBeGreaterThan(0)
  })
  it('E(SEVEN_NOT_MO) names the six grahas and never places the Moon (§9 D15)', () => {
    // Lagna Ar, the Moon in Sc (bhāva 8); the kendras Ar, Cn, Li, Cp hold none of the six
    const p: Placed = {
      lagna: at('Ar', 5),
      lon: { Su: at('Ta'), Mo: at('Sc'), Ma: at('Ta', 20), Me: at('Ge'), Ju: at('Ge', 20), Ve: at('Le'), Sa: at('Le', 20), Ra: at('Pi'), Ke: at('Vi') },
    }
    const c = condOf(item(yogasOf(p), 'kemadruma'), 'kendraFromLagnaEmpty')
    expect([c.pass, c.fact]).toEqual([true, 'None of the Sun, Mars, Mercury, Jupiter, Venus and Saturn in a kendra from the Lagna'])
  })
  it('the `none` fact names the seven: Ketu, exalted in Scorpio by default, stands there with the debilitated Moon (§5, §9 D15)', () => {
    const chart = computeChart(
      { name: 'Ketu in Scorpio', dateTime: { year: 2021, month: 6, day: 22, hour: 12, minute: 0, second: 0 }, place: { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 216, tz: 'Asia/Kolkata' }, timeMode: 'zone' },
      DEFAULT_CALC_SETTINGS,
      { sensitivity: false },
    )
    const sign = (lon: number): number => Math.floor(lon / 30)
    expect([sign(chart.lagna.lon), sign(chart.bodies.Mo.lon), sign(chart.bodies.Ke.lon)]).toEqual([5, 7, 7])
    expect(chart.settings.jaimini.dignity.nodeScheme).toBe('bphs47')
    expect(chart.dignity.dignity.Ke).toBe('exalted')
    const nb = chart.yogas?.yogas.find((y) => y.key === 'neechabhanga:Mo')
    if (nb === undefined) throw new Error('no neechabhanga:Mo')
    for (const id of ['c.lagna', 'c.moon']) expect(condOf(nb, id).fact, id).toBe('No graha of the seven exalted in the Moon’s debilitation sign')
  })
  it('the dignity words are display §2.5’s English names, moolatrikona included (§4.2 Dignity words, §9 D18, W2)', () => {
    expect(Object.keys(DIGNITY_FACT_WORDS).sort()).toEqual(Object.keys(DIGNITY_NAMES).sort())
    for (const [k, n] of Object.entries(DIGNITY_NAMES)) expect(DIGNITY_FACT_WORDS[k], k).toContain(n.english.toLowerCase())
    // (b) checked every dignity fact of the sample against these words; the sample holds a moolatrikona value
    const mt = RESULTS.flatMap(({ r }) => r.yogas.flatMap((y) => y.conditions)).find((c) => c.factKey.startsWith('dignity(') && c.value === 'moolatrikona')
    expect(mt?.fact).toMatch(/^.+ in its moolatrikona sign$/)
  })
})

// ---------------------------------------------------------------------------------------------------
// (g) the navāṃśa boundaries of §5
// ---------------------------------------------------------------------------------------------------

describe('(g) the navāṃśa boundaries of §5', () => {
  it('Saturn, debilitated in Aries: its D9 sign and `e` change at 13°20′ and 20°00′, the later part owning the boundary', () => {
    const base: Placed = {
      lagna: at('Cn', 5),
      lon: { Su: at('Ge'), Mo: at('Le'), Ma: at('Cn', 10), Me: at('Ge', 20), Ju: at('Li'), Ve: at('Ta'), Sa: at('Ar'), Ra: at('Pi'), Ke: at('Vi') },
    }
    const cases: [number, string, boolean][] = [
      [13 + 19 / 60 + 59 / 3600, 'Cancer', false],
      [40 / 3, 'Leo', false],
      [19 + 59 / 60 + 59 / 3600, 'Virgo', false],
      [20, 'Libra', true],
    ]
    for (const [deg, sign, pass] of cases) {
      const e = condOf(item(yogasOf(place(base, { Sa: at('Ar', deg) })), 'neechabhanga:Sa'), 'e')
      expect([e.pass, e.fact], `Saturn at Ar ${deg}°`).toEqual([pass, `Saturn in ${sign} in the navāṃśa`])
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// (h) the clauses the accessible line speaks
// ---------------------------------------------------------------------------------------------------

describe('(h) the clauses the accessible line speaks (§4.2, §9 D17)', () => {
  /** §4.2: the own clauses the figure draws (every one of a present item, the failing ones of an absent item), then
   * the cancellations' clauses, each its folded fact and result. */
  const spoken = (y: YogaResultItem): string[] =>
    [...y.conditions.filter((c) => y.present || !c.pass), ...y.cancellations.flatMap((k) => k.conditions)].map((c) => `${fold(c.fact ?? '')}: ${c.pass ? 'passes' : 'fails'}`)

  it('YO-D-AN: Gajakesari is absent under bphs-36.3 and speaks its two failing clauses; under moon-kendra the line is T1-09’s example', () => {
    const v = FIXTURE.vectors.find((x) => x.id === 'YO-D-AN')
    if (v === undefined) throw new Error('no YO-D-AN')
    const s = settingsOf()
    const f = factsOf({ lagna: v.input.lagna, lon: v.input.lon }, s)
    const byDefault = item(evaluateYogas(f, s.yogas, true), 'gajakesari')
    expect([byDefault.ruleVariant, byDefault.present, spoken(byDefault)]).toEqual(['bphs-36.3', false, ['No benefic with Jupiter: fails', 'No benefic aspecting Jupiter: fails']])
    const moonKendra = item(evaluateYogas(f, { ...s.yogas, gajakesari: 'moon-kendra' }, true), 'gajakesari')
    expect([moonKendra.present, spoken(moonKendra)]).toEqual([true, ['Jupiter in house 10 from the Moon: passes']])
  })
})
