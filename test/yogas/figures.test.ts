/**
 * IR-YO §8 (docs/spec/redesign/IR-YO.md): the refs (YO1), figure templates (YO2) and labels and facts (YO3) of every
 * evaluated yoga condition.
 *
 * (a) Every external vector of test/fixtures/external/IR-YO.json (§7), field by field; a source's parenthesised quote
 * of yogas is yogas' own words; Raman's two relation words evaluated under both relation settings (§0, §7.1). (b) Over
 * the 300 incidence charts of yogas §9.3 under both variant settings, the two unknown-time charts of yogas §9 (Chennai
 * 1987-08-23 and 08-24, both variants) and the vector charts: every condition and every cancellation condition has its
 * fields; every item its §3.1 template; identities Y1–Y6 (§2.5); lists sorted, without duplicates and in range; roles
 * in §2.2's set and as §2.2's table gives them; `from` and `count` as §2.1 says; every label equal to §2.4's template
 * for its row, its placeholders bound from the condition's fact key and checked against the item key and yogas §1.2;
 * strings NFC, and a fact with its marks folded in Latin letters (§4.2); the conditions with no place (§3.2) are
 * exactly those whose value is null.
 * (c) A label is constant across charts for its catalog id, condition id and fact key (and, for Neecha-bhanga, the
 * key's graha). (d) An applicable item of an unknown-time chart lights the same signs and says the same labels and
 * facts as at the window's last instant; R-K (§4.2 Unknown birth time): a fact or pass that varies over the window is
 * an undetermined item's and has its §4.4 field set, a Viparīta label that varies has its `lord` condition's
 * `valueVaries` set, a lordship's pass never varies, and on 1987-08-24 facts that read no Lagna vary. (e) A
 * `rasiAspect` fact has no refs rule and throws. The section a dump builds refuses a condition without its fields
 * (§6). (f) §4.2's words: `W` and `G` at a count of 1, from a graha and from the Lagna; `G`'s groups separated by
 * "; "; `E(SEVEN_NOT_MO)`; the `none` fact on a computed chart whose Ketu is exalted in Scorpio; the dignity words
 * (W2). (g) The navāṃśa boundaries of §5, and the Moon's `e`, which fails in every navāṃśa of Scorpio. (h) The
 * clauses the accessible line speaks, in §4.2's two sentences (§9 D17, D19), on YO-D-AN, YO-D-AN-Sc and YO-P-R02, on
 * CHART1 computed and on E2E Ananya, with the varies words where §4.4's fields place them: the clauses §3.2 draws (§9
 * D21, SCOPE C94), so never a failing alternative of a group that holds, of an absent item or of a present one.
 * (i) §4.4's `valueVaries`, `passVaries` and `appliesVaries`: where they are set, S2 R16's vectors on E2E Ananya and
 * Chennai 1987-08-24, a segment where the catalog emits no item, and a chart with no window.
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

/** The conditions tested `always` (yogas §3.12, §3.14): the lordships. */
const always = (c: YogaCondition): boolean => /^(lordOf|housesRuled)\(/.test(c.factKey)

/**
 * §4.4 vectors: the fact key reads the Lagna (`houseFrom(X,La)`, `grahasIn(n,La,·)`, `grahasInKendra(La,·)`, a
 * lordship), as S2's `valueReadsLagna` decides it.
 */
const readsLagna = (c: YogaCondition): boolean => always(c) || /^(houseFrom|grahasIn|grahasInKendra)\(.*\bLa\b/.test(c.factKey)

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
  // Y3 for d9Sign: its signs are navāṃśa signs (§2.2), and the value is the graha's D9 sign
  if (name === 'd9Sign') expect(c.pass, `${where} Y3 d9Sign`).toBe(refs.signs.includes(c.value as number))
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
  agreement?: 'disagrees-by-setting'
  agreementSetting?: Record<string, string>
  agreementNote?: string
  working: string
  input: { positionsFrom?: string; positions?: string; lagna: number; lon: Lons }
  expected: Record<string, ItemWant>
}

const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-YO.json'), 'utf8')) as { vectors: YoVector[] }
const Y_SPEC = readFileSync(resolve('docs/spec/yogas.md'), 'utf8')
const E10B = JSON.parse(readFileSync(resolve('test/fixtures/external/E10b.json'), 'utf8')) as { vectors: { id: string; input: { lagna: number; lon: Lons } | string }[] }

/** The union of refs.houses over conditions, ascending (§3.2). */
const union = (cs: readonly YogaCondition[]): number[] => [...new Set(cs.flatMap((c) => c.refs?.houses ?? []))].sort((a, b) => a - b)

/**
 * §3.2 the drawn clauses (SCOPE C94): the passing own conditions of a present item; the own conditions of the groups
 * that fail (no condition of the group passes) of an absent item. A failing alternative of a group that holds is never
 * drawn.
 */
const drawnOf = (y: YogaResultItem): YogaCondition[] => {
  const holds = new Set(y.conditions.filter((c) => c.pass).map((c) => c.group))
  return y.conditions.filter((c) => (y.present ? c.pass : !holds.has(c.group)))
}

/** §3.2 lit bhāvas: the drawn clauses of a present item; an absent item lights nothing. */
const litOf = (y: YogaResultItem): number[] => (y.present ? union(drawnOf(y)) : [])

/** §3.2 dashed bhāvas: the drawn clauses of an absent item; a present item dashes nothing. */
const dashedOf = (y: YogaResultItem): number[] => (y.present ? [] : union(drawnOf(y)))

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

const vectorOf = (id: string): YoVector => {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`IR-YO.json has no ${id}`)
  return v
}

const placedResult = (v: YoVector): { r: YogasResult; f: YogaFacts } => {
  const s = settingsOf()
  const f = factsOf({ lagna: v.input.lagna, lon: v.input.lon }, s)
  return { r: evaluateYogas(f, s.yogas, true), f }
}

describe('(a) the external vectors of IR-YO §7', () => {
  it('are the seven published charts, the six text clauses and the two derived charts, each with its provenance', () => {
    expect(FIXTURE.vectors.map((v) => `${v.id}:${v.provenance}`)).toEqual([
      'YO-P-R02:published', 'YO-P-R06:published', 'YO-P-R08:published', 'YO-P-R10:published', 'YO-P-R12:published',
      'YO-P-R20:published', 'YO-P-R66:published', 'YO-T-PV1:text', 'YO-T-PV2:text', 'YO-T-VP1:text', 'YO-T-NB-d:text',
      'YO-T-NB-e:text', 'YO-T-NB-moon:text', 'YO-D-AN:derived', 'YO-D-AN-Sc:derived',
    ])
    for (const v of FIXTURE.vectors) {
      expect(v.working.startsWith('IR-YO §7'), v.id).toBe(true)
      if (v.provenance === 'published') expect(v.publishedClaim, v.id).toBeTruthy()
      if (v.input.positionsFrom !== undefined) {
        // the positions are E10b's, copied exactly
        const e = E10B.vectors.find((x) => x.id === v.input.positionsFrom)
        expect(e?.input, `${v.id} ${v.input.positionsFrom}`).toEqual(expect.objectContaining({ lagna: v.input.lagna, lon: v.input.lon }))
      } else {
        // a derived vector takes CHART1's graha signs (§7.3): YO-D-AN-Sc moves only the Lagna
        expect(v.provenance, v.id).toBe('derived')
        expect(v.input.lon, v.id).toEqual(vectorOf('YO-D-AN').input.lon)
      }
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
  it('Raman’s relation words (§0, §7.1): "neutral" on Chart 2 is the panchadha value, "inimical" on Chart 12 the natural one', () => {
    // YO-P-R12 records its disagreement; no other vector has one
    expect(FIXTURE.vectors.filter((v) => v.agreement !== undefined).map((v) => [v.id, v.agreement, v.agreementSetting])).toEqual([
      ['YO-P-R12', 'disagrees-by-setting', { 'jaimini.dignity.relationshipMode': 'naisargika' }],
    ])
    expect(vectorOf('YO-P-R12').agreementNote).toMatch(/"in an inimical house"/)
    /** Gajakesari's `notEnemySign` on a vector's positions under one relation setting: value, pass, fact. */
    const notEnemy = (id: string, relationshipMode: 'panchadha' | 'naisargika'): unknown[] => {
      const v = vectorOf(id)
      const c = condOf(item(yogasOf({ lagna: v.input.lagna, lon: v.input.lon }, { jaimini: { dignity: { relationshipMode } } }), 'gajakesari'), 'notEnemySign')
      return [c.value, c.pass, c.fact]
    }
    // Chart 12: Jupiter in Li; Venus its natural enemy (jaimini-misc §3.1) and, in Vi, the 12th, its temporal friend
    expect(notEnemy('YO-P-R12', 'panchadha')).toEqual(['neutral', true, 'Jupiter in a neutral sign'])
    expect(notEnemy('YO-P-R12', 'naisargika')).toEqual(['enemy', false, 'Jupiter in an enemy’s sign'])
    // Chart 2: Jupiter in Ge; Mercury its natural enemy and, in Cn, the 2nd, its temporal friend. Raman says neutral,
    // the panchadha value, so neither setting gives both of Raman's words
    expect(notEnemy('YO-P-R02', 'panchadha')).toEqual(['neutral', true, 'Jupiter in a neutral sign'])
    expect(notEnemy('YO-P-R02', 'naisargika')).toEqual(['enemy', false, 'Jupiter in an enemy’s sign'])
  })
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

type UnknownChart = { tag: string; input: ChartInput; settings: CalcSettings; chart: ChartResult }

let RESULTS: Evaluated[] = []
let UNKNOWN: UnknownChart[] = []
/**
 * Chennai 1987-08-04 and 08-05, unknown time: the Moon debilitated in Scorpio and Mars in Cancer, so Neecha-bhanga
 * lists conditions with a null value (houseFrom(none,·), houseFrom(Mo,Mo)); on the 4th the Moon enters Scorpio.
 */
let DEBILITATED: UnknownChart[] = []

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
  DEBILITATED = [4, 5].map((day) => {
    const input = unknownInput(day)
    return { tag: `Chennai 1987-08-0${day} unknown`, input, settings: S(), chart: computeChart(input, S(), { sensitivity: false }) }
  })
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
  it('§3.2: the conditions with no place are exactly those whose value is null: houseFrom(none,·) and houseFrom(Mo,Mo)', () => {
    const noPlace = new Map<string, number>()
    for (const { tag, r } of RESULTS) {
      for (const y of r.yogas) {
        for (const c of [...y.conditions, ...y.cancellations.flatMap((k) => k.conditions)]) {
          const rf = c.refs
          if (rf === undefined) throw new Error(`${tag} ${y.key} ${c.id}: no refs`)
          // grahas alone draw no mark: the rings are the participants, a badge needs a count or a role
          const none = rf.houses.length === 0 && rf.signs.length === 0 && rf.count === null && rf.role === null
          expect(none, `${tag} ${y.key} ${c.id} (${c.factKey}): no place exactly when the value is null`).toBe(c.value === null)
          if (none) noPlace.set(c.factKey, (noPlace.get(c.factKey) ?? 0) + 1)
        }
      }
    }
    expect([...noPlace.keys()].sort()).toEqual(['houseFrom(Mo,Mo)', 'houseFrom(none,La)', 'houseFrom(none,Mo)'])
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
  it('lights and dashes the same signs and says the same labels and facts as at the window’s last instant', () => {
    let compared = 0
    let litSeen = 0
    let dashedSeen = 0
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
        expect(signs(last, dashedOf(z)), `${u.tag} ${y.key} dashed signs`).toEqual(signs(u.chart, dashedOf(y)))
        expect(words(z), `${u.tag} ${y.key} words`).toEqual(words(y))
        compared++
        if (litOf(y).length > 0) litSeen++
        if (dashedOf(y).length > 0) dashedSeen++
      }
    }
    expect(compared).toBeGreaterThan(20)
    // neither comparison is vacuous: some compared items light bhāvas and some dash them
    expect([litSeen > 0, dashedSeen > 0]).toEqual([true, true])
  })

  it('R-K (§4.2 Unknown birth time): what varies over the window is an undetermined item’s, and §4.4’s fields say so', () => {
    /** Every condition of an item, own and of its cancellations, by owner and id. */
    const conditionsOf = (y: YogaResultItem): Map<string, YogaCondition> =>
      new Map([...y.conditions.map((c) => [`${y.id} ${c.id}`, c] as const), ...y.cancellations.flatMap((k) => k.conditions.map((c) => [`${k.ruleId} ${c.id}`, c] as const))])
    const nonLagnaVarying = new Map<string, Set<string>>()
    let lordships = 0
    let changes = 0
    let labels = 0
    const nulls = new Set<string>()
    for (const u of [...UNKNOWN, ...DEBILITATED]) {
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
            // §4.4 consequences: a condition whose value is null reads no key; wherever it is listed, its fact and
            // "fails" are the working moment's, and neither is marked
            for (const d of seen) if (d !== undefined) expect([d.value, d.fact, d.pass], `${u.tag} ${y.key} ${k}`).toEqual([null, c.fact, c.pass])
            if (y.applicable === 'undetermined') expect([c.valueVaries, c.passVaries], `${u.tag} ${y.key} ${k}`).toEqual([false, false])
            nulls.add(c.factKey)
          }
          if (seen.every((d) => d !== undefined && d.fact === c.fact && d.pass === c.pass)) continue
          const where = `${u.tag} ${y.key} ${k} (${c.factKey})`
          // the clauses of an applicable item are spoken plain: none of them varies
          expect(y.applicable, `${where} varies, so its item is undetermined`).toBe('undetermined')
          // §4.4: a sampled change of the fact or the result is marked (a sample can miss a change, never invent one);
          // where the instance has another fact key (Viparīta's {L}), the label varies, marked by the `lord` condition
          for (const d of seen) {
            if (d === undefined) continue
            if (d.factKey !== c.factKey) {
              expect([y.figure?.template, c.id], `${where}: another fact key at another instant`).toEqual(['viparita', 'lordInDusthana'])
              expect(y.conditions.find((x) => x.id === 'lord')?.valueVaries, `${where}: the label's {L}`).toBe(true)
              labels++
              continue
            }
            if (d.fact !== c.fact) {
              expect(c.valueVaries, `${where}: fact "${d.fact}"`).toBe(true)
              changes++
            }
            if (d.pass !== c.pass) {
              expect(c.passVaries, `${where}: pass ${String(d.pass)}`).toBe(true)
              changes++
            }
          }
          // §4.2 Unknown birth time (the paragraph after item 4) and §4.4 Consequences: a lordship passes at every
          // Lagna, and houseFrom(none,La) fails at every Lagna
          if (always(c) || c.factKey.startsWith('houseFrom(none,')) {
            for (const d of seen) if (d !== undefined) expect(d.pass, `${where} pass`).toBe(c.pass)
            lordships++
          }
          if (!readsLagna(c)) varying.add(`${y.key} ${k}`)
        }
      }
      nonLagnaVarying.set(u.tag, varying)
    }
    // E2E Ananya: no graha changes sign on 1987-08-23; on the 24th the Moon moves from Cancer to Leo, and facts that
    // read no Lagna vary, Sunaphā's `second` among them (S2 R16's vector, §4.4)
    for (const [tag, set] of nonLagnaVarying) {
      if (tag.includes('1987-08-24')) expect(set.has('sunapha sunapha second'), `${tag}: ${[...set].join('; ')}`).toBe(true)
    }
    expect(lordships, 'lordship facts that vary with the Lagna were checked').toBeGreaterThan(0)
    expect(changes, 'sampled changes checked against §4.4').toBeGreaterThan(0)
    expect(labels, 'Viparīta labels that vary were checked').toBeGreaterThan(0)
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

  it('the Moon, debilitated in Scorpio: its D9 sign changes at each pāda, Cancer to Pisces, and `e` fails in every one', () => {
    // §5: Scorpio is fixed, so its navāṃśas run from its 9th, Cancer; none is Taurus, the Moon's exaltation sign. The
    // gate's moon-nak cases (Sc 16°40′ + 1 s) change the value and fact, Scorpio to Sagittarius, and not `pass`.
    const base: Placed = {
      lagna: at('Cn', 5),
      lon: { Su: at('Ge'), Mo: at('Sc'), Ma: at('Cn', 10), Me: at('Ge', 20), Ju: at('Li'), Ve: at('Ta'), Sa: at('Ar'), Ra: at('Pi'), Ke: at('Vi') },
    }
    const signs = ['Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
    const moonE = (deg: number): unknown[] => {
      const e = condOf(item(yogasOf(place(base, { Mo: at('Sc', deg) })), 'neechabhanga:Mo'), 'e')
      return [e.pass, e.fact]
    }
    signs.forEach((sign, part) => expect(moonE(part * (10 / 3) + 1 / 7200), `part ${part}`).toEqual([false, `The Moon in ${sign} in the navāṃśa`]))
    expect(moonE(50 / 3 - 1 / 3600)).toEqual([false, 'The Moon in Scorpio in the navāṃśa'])
    expect(moonE(50 / 3 + 1 / 3600)).toEqual([false, 'The Moon in Sagittarius in the navāṃśa'])
  })
})

// ---------------------------------------------------------------------------------------------------
// (h) the clauses the accessible line speaks
// ---------------------------------------------------------------------------------------------------

describe('(h) the clauses the accessible line speaks (§4.2, §9 D17, D19)', () => {
  /** §4.2: the own clauses the figure draws (§3.2 `drawnOf`: the passing ones of a present item, those of the groups
   * that fail of an absent item), then the cancellations' clauses, each as two sentences: the folded label and its
   * result, then the folded fact. */
  const spoken = (y: YogaResultItem): string[] =>
    [...drawnOf(y), ...y.cancellations.flatMap((k) => k.conditions)].map(
      (c) => `${fold(c.label ?? '')}: ${c.pass ? 'passes' : 'fails'}. ${fold(c.fact ?? '')}.`,
    )
  const NO_BENEFIC = ['A benefic with Jupiter: fails. No benefic with Jupiter.', 'A benefic aspecting Jupiter: fails. No benefic aspecting Jupiter.']
  const VARIES = ', varies with birth time'
  /**
   * §4.2 Unknown birth time: the same clauses, with the varies words where §4.4's fields are true: after the fact
   * (`valueVaries`), after the result (`passVaries`), and after Viparīta's `lordInDusthana` label, before its colon,
   * when the item's `lord` condition has `valueVaries`.
   */
  const spokenVaries = (y: YogaResultItem): string[] => {
    const lordVaries = y.conditions.find((c) => c.id === 'lord')?.valueVaries === true
    return [...drawnOf(y), ...y.cancellations.flatMap((k) => k.conditions)].map((c) => {
      const label = `${fold(c.label ?? '')}${y.figure?.template === 'viparita' && c.id === 'lordInDusthana' && lordVaries ? VARIES : ''}`
      return `${label}: ${c.pass ? 'passes' : 'fails'}${c.passVaries === true ? VARIES : ''}. ${fold(c.fact ?? '')}${c.valueVaries === true ? VARIES : ''}.`
    })
  }

  it('YO-D-AN: Gajakesari is absent under bphs-36.3 and speaks its two failing clauses; under moon-kendra T1-09’s one clause', () => {
    const v = vectorOf('YO-D-AN')
    const s = settingsOf()
    const f = factsOf({ lagna: v.input.lagna, lon: v.input.lon }, s)
    const byDefault = item(evaluateYogas(f, s.yogas, true), 'gajakesari')
    expect([byDefault.ruleVariant, byDefault.present, spoken(byDefault)]).toEqual(['bphs-36.3', false, NO_BENEFIC])
    const moonKendra = item(evaluateYogas(f, { ...s.yogas, gajakesari: 'moon-kendra' }, true), 'gajakesari')
    expect([moonKendra.present, spoken(moonKendra)]).toEqual([true, ['Jupiter in a kendra from the Moon: passes. Jupiter in house 10 from the Moon.']])
  })

  it('YO-D-AN-Sc: the absent Gajakesari speaks its failing group only, not the failing alternative of the group that holds (§3.2, SCOPE C94)', () => {
    const gk = item(placedResult(vectorOf('YO-D-AN-Sc')).r, 'gajakesari')
    const kfl = condOf(gk, 'kendraFromLagna')
    const kfm = condOf(gk, 'kendraFromMoon')
    // `kendraFromLagna` fails (Jupiter in the 6th from Scorpio) but its `kendra` group holds through `kendraFromMoon`
    expect([gk.ruleVariant, gk.present, kfl.group, kfl.pass, kfm.group, kfm.pass]).toEqual(['bphs-36.3', false, 'kendra', false, 'kendra', true])
    expect(spoken(gk)).toEqual(NO_BENEFIC)
    // every failing own clause (PORT §6.5 States as first written) would dash 1, 4, 6, 7, 10
    expect([litOf(gk), dashedOf(gk)]).toEqual([[], [6]])
  })

  it('YO-P-R02: the present Gajakesari speaks its five passing clauses in the order of the fields, and neither failing alternative (§3.2, SCOPE C94)', () => {
    const gk = item(placedResult(vectorOf('YO-P-R02')).r, 'gajakesari')
    expect([gk.present, gk.conditions.filter((c) => !c.pass).map((c) => c.id)]).toEqual([true, ['kendraFromLagna', 'beneficConjunct']])
    expect(spoken(gk)).toEqual([
      'Jupiter in a kendra from the Moon: passes. Jupiter in house 7 from the Moon.',
      'A benefic aspecting Jupiter: passes. The Moon aspecting Jupiter.',
      'Jupiter not debilitated: passes. Jupiter in a neutral sign.',
      'Jupiter not combust: passes. Jupiter not combust.',
      'Jupiter not in an inimical sign: passes. Jupiter in a neutral sign.',
    ])
  })

  it('CHART1 (Ananya Rao, Chennai 1987-08-23 04:52 IST) has Lagna Cancer and speaks the same two clauses; E2E Ananya (unknown time) has Lagna Scorpio and speaks the same two, not the failing alternative of a group that holds', () => {
    const ananyaAt = (hour: number, minute: number, timeKnown: boolean): ChartResult =>
      computeChart({ name: 'Ananya', dateTime: { year: 1987, month: 8, day: 23, hour, minute, second: 0 }, place: CHENNAI, timeMode: 'zone', timeKnown }, S(), { sensitivity: false })
    const chart1 = ananyaAt(4, 52, true)
    const gk1 = chart1.yogas?.yogas.find((y) => y.key === 'gajakesari')
    if (gk1 === undefined) throw new Error('CHART1: no gajakesari')
    expect([Math.floor(chart1.lagna.lon / 30), gk1.applicable, gk1.present, spoken(gk1)]).toEqual([3, true, false, NO_BENEFIC])
    // the unknown-time chart of the same date and place: its working moment is local noon, Lagna Scorpio
    const ananya = ananyaAt(12, 0, false)
    const gk = ananya.yogas?.yogas.find((y) => y.key === 'gajakesari')
    if (gk === undefined) throw new Error('E2E Ananya: no gajakesari')
    expect([Math.floor(ananya.lagna.lon / 30), gk.applicable, gk.present]).toEqual([7, 'undetermined', false])
    // §3.2 (SCOPE C94): `kendraFromLagna` fails (Jupiter in Aries, the 6th from Scorpio) and reads the Lagna, but its
    // `kendra` group holds through `kendraFromMoon` (Aries is the 10th from the Moon in Cancer), so it is neither drawn
    // nor spoken; the `benefic` group fails, and no benefic joins or aspects Jupiter all day, so no varies words
    const kfl = condOf(gk, 'kendraFromLagna')
    expect([kfl.group, kfl.pass, kfl.passVaries, kfl.valueVaries, kfl.refs?.houses]).toEqual(['kendra', false, true, true, [1, 4, 7, 10]])
    expect([condOf(gk, 'kendraFromMoon').group, condOf(gk, 'kendraFromMoon').pass, condOf(gk, 'kendraFromMoon').value]).toEqual(['kendra', true, 10])
    expect(spoken(gk)).toEqual(NO_BENEFIC)
    expect(spokenVaries(gk)).toEqual(NO_BENEFIC)
    expect([litOf(gk), dashedOf(gk)]).toEqual([[], [6]])
    // Haṃsa: both groups fail (Jupiter in Aries is in neither its own nor its exaltation sign, and is in the 6th from
    // the Lagna), so both are spoken; only `kendraFromLagna` reads the Lagna, so only its result and fact are marked.
    // Jupiter's dignity: Mars, the lord of Aries, is its natural friend and, in Leo (the 5th from Aries), its temporal
    // enemy, so the panchadha compound is neutral (jaimini-misc §3.3).
    const hamsa = ananya.yogas?.yogas.find((y) => y.key === 'mahapurusha.hamsa')
    if (hamsa === undefined) throw new Error('E2E Ananya: no mahapurusha.hamsa')
    expect([hamsa.applicable, hamsa.present, spokenVaries(hamsa)]).toEqual([
      'undetermined',
      false,
      ['Jupiter in own, mulatrikona or exaltation sign: fails. Jupiter in a neutral sign.', `Jupiter in a kendra from the Lagna: fails${VARIES}. Jupiter in house 6 from the Lagna${VARIES}.`],
    ])
    // Viparīta's Harṣa: the 6th from Scorpio is Aries, whose lord Mars stands in Leo, the 10th; {L} is the working
    // moment's, so the label is marked too (§4.2 item 3); the passing `lord` clause of an absent item is not spoken
    const harsha = ananya.yogas?.yogas.find((y) => y.key === 'viparita.harsha')
    if (harsha === undefined) throw new Error('E2E Ananya: no viparita.harsha')
    expect([harsha.applicable, harsha.present, spokenVaries(harsha)]).toEqual([
      'undetermined',
      false,
      [`Mars in the 6th, 8th or 12th${VARIES}: fails${VARIES}. Mars in house 10 from the Lagna${VARIES}.`],
    ])
    // the fault §9 D19 removes: Anaphā, absent all day, fails on Mars, Mercury and Venus in the 2nd from the Moon; the
    // fact found is spoken after the result, never as the thing that fails
    const anapha = ananya.yogas?.yogas.find((y) => y.key === 'anapha')
    if (anapha === undefined) throw new Error('E2E Ananya: no anapha')
    expect([anapha.applicable, anapha.present, spoken(anapha)]).toEqual([
      true,
      false,
      ['A taragraha in the 12th from the Moon: fails. No taragraha in house 12 from the Moon.', 'No taragraha in the 2nd from the Moon: fails. Mars, Mercury and Venus in house 2 from the Moon.'],
    ])
  })
})

// ---------------------------------------------------------------------------------------------------
// (i) §4.4: valueVaries, passVaries, appliesVaries
// ---------------------------------------------------------------------------------------------------

describe('(i) §4.4 valueVaries, passVaries and appliesVaries (S2 R16)', () => {
  const allConditions = (y: YogaResultItem): YogaCondition[] => [...y.conditions, ...y.cancellations.flatMap((k) => k.conditions)]
  const yogasOfChart = (u: UnknownChart): YogaResultItem[] => {
    if (u.chart.yogas === undefined) throw new Error(`${u.tag}: no yogas`)
    return u.chart.yogas.yogas
  }
  const itemOf = (u: UnknownChart, key: string): YogaResultItem => {
    const y = yogasOfChart(u).find((x) => x.key === key)
    if (y === undefined) throw new Error(`${u.tag}: no ${key}`)
    return y
  }
  const field = (o: object, k: string): string => (k in o ? typeof (o as Record<string, unknown>)[k] : 'absent')

  it('are set on every condition and cancellation of an undetermined item, and on nothing else', () => {
    let undetermined = 0
    const charts = [...RESULTS, ...DEBILITATED.map((u) => ({ tag: u.tag, r: { yogas: yogasOfChart(u) } }))]
    for (const e of charts) {
      for (const y of e.r.yogas) {
        const set = y.applicable === 'undetermined'
        for (const c of allConditions(y)) {
          expect([field(c, 'valueVaries'), field(c, 'passVaries')], `${e.tag} ${y.key} ${c.id}`).toEqual(set ? ['boolean', 'boolean'] : ['absent', 'absent'])
        }
        for (const k of y.cancellations) expect(field(k, 'appliesVaries'), `${e.tag} ${y.key} ${k.ruleId}`).toBe(set ? 'boolean' : 'absent')
        if (set) undetermined++
      }
    }
    expect(undetermined).toBeGreaterThan(50)
  })

  it('E2E Ananya, both variants: exactly the facts and results that read the Lagna vary, and the cancellations that read it', () => {
    let checked = 0
    for (const u of UNKNOWN.filter((x) => x.tag.includes('1987-08-23'))) {
      for (const y of yogasOfChart(u)) {
        if (y.applicable !== 'undetermined') continue
        for (const c of allConditions(y)) {
          const lagna = readsLagna(c) && c.value !== null
          expect([c.valueVaries, c.passVaries], `${u.tag} ${y.key} ${c.id} ${c.factKey}`).toEqual([lagna, lagna && !always(c)])
          checked++
        }
        for (const k of y.cancellations) expect(k.appliesVaries, `${u.tag} ${y.key} ${k.ruleId}`).toBe(k.conditions.some(readsLagna))
      }
      const applies = (key: string, ruleId: string): boolean | undefined => itemOf(u, key).cancellations.find((k) => k.ruleId === ruleId)?.appliesVaries
      expect([
        applies('kemadruma', 'kemadruma.cancel.moonConjunct'),
        applies('kemadruma', 'kemadruma.cancel.kendraFromLagna'),
        applies('kemadruma', 'kemadruma.cancel.kendraFromMoon'),
        applies('sakata', 'sakata.cancel.moonKendraFromLagna'),
      ]).toEqual([false, true, false, true])
      // a pair the catalog emits only from some Lagnas: its conjunction holds all day, so it is not marked
      expect([condOf(itemOf(u, 'raja:Su-Ma'), 'conjunct').valueVaries, itemOf(u, 'raja:Su-Ma').presenceVaries]).toEqual([false, true])
    }
    expect(checked).toBeGreaterThan(200)
  })

  it('Chennai 1987-08-24: Sunaphā’s `second` varies with the Moon’s sign; its `twelfthEmpty`, also counted from the Moon, does not', () => {
    for (const u of UNKNOWN.filter((x) => x.tag.includes('1987-08-24'))) {
      const y = itemOf(u, 'sunapha')
      const at = (id: string): unknown[] => {
        const c = condOf(y, id)
        return [c.factKey, c.value, c.valueVaries, c.passVaries]
      }
      expect(y.applicable).toBe('undetermined')
      expect(at('second')).toEqual(['grahasIn(2,Mo,TARA)', [], true, true])
      expect(at('twelfthEmpty')).toEqual(['grahasIn(12,Mo,TARA)', [], false, false])
    }
  })

  it('a segment where the catalog emits no item counts (§9 D20): the Moon enters Scorpio on 1987-08-04, and stays all the 5th', () => {
    const [d4, d5] = DEBILITATED
    if (d4 === undefined || d5 === undefined) throw new Error('no debilitated charts')
    const w = d4.chart.unknownTime?.window
    if (w === undefined) throw new Error('no window')
    // at the window's start the Moon is in Libra, not debilitated, and the catalog emits no Neecha-bhanga item for it
    const start = knownChartAt(d4.input, d4.settings, w.start)
    expect([Math.floor(start.bodies.Mo.lon / 30), start.yogas?.yogas.some((y) => y.key === 'neechabhanga:Mo')]).toEqual([6, false])
    const debilitated = (u: UnknownChart): unknown[] => {
      const y = itemOf(u, 'neechabhanga:Mo')
      const c = condOf(y, 'debilitated')
      return [y.applicable, c.fact, c.valueVaries, c.passVaries]
    }
    expect(debilitated(d4)).toEqual(['undetermined', 'The Moon debilitated', true, true])
    expect(debilitated(d5)).toEqual(['undetermined', 'The Moon debilitated', false, false])
  })

  it('without a window: true, but where a null value or a test `always` decides the field whatever the window', () => {
    const u = DEBILITATED[0]
    if (u === undefined) throw new Error('no debilitated chart')
    const r = evaluateYogas(chartFacts(u.chart), u.settings.yogas, false, new Set(u.chart.indeterminate))
    let nulls = 0
    let lordships = 0
    for (const y of r.yogas) {
      if (y.applicable !== 'undetermined') continue
      for (const c of allConditions(y)) {
        expect([c.valueVaries, c.passVaries], `${y.key} ${c.id}`).toEqual([c.value !== null, c.value !== null && !always(c)])
        if (c.value === null) nulls++
        if (always(c)) lordships++
      }
      for (const k of y.cancellations) expect(k.appliesVaries, `${y.key} ${k.ruleId}`).toBe(true)
    }
    expect([nulls > 0, lordships > 0]).toEqual([true, true])
  })
})
