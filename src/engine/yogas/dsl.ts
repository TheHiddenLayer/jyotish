/**
 * The yoga predicate DSL (docs/spec/yogas.md §3.0; plan E10 item 3) and its one interpreter. W1 owner E10b.
 *
 * A rule is declarative data in conjunctive normal form: an ordered list of groups, each an ordered list of named
 * conditions. Conditions in a group are OR-ed, groups are AND-ed: `holds = ∀ group ∃ condition: pass`. Every
 * condition is evaluated (no short-circuit), so each one reported has a definite value. A condition is a fact
 * (facts.ts, yogas §2) and a pass test on its value; a `not` is folded into the test, and a `null` value (a fact that
 * is not evaluable) never passes, negated or not.
 *
 * The node builders below are the PF E10 vocabulary: house-from(ref), lordOf, dignityIn(varga), conjunct, aspects
 * (graha or rashi), exchange, count / atLeast, occupied / empty with exclusions (a count over a named set that leaves
 * them out), hemmed, natureSet (the profile-resolved natures), not / any / all. `any` names a group; `all` joins
 * groups. A disjunction of conjunctions is not expressible (no `core@1` rule needs one), so no rule is ever silently
 * rewritten.
 */
import type { NaturalNature, PlanetId, SevenPlanetId, YogaCondition, YogaFactValue, YogaFlag } from '@shared/types'
import { EXALTATION } from '@shared/constants'
import { canonical, checkFact, factKey, factKeysRead, readFact, readsLagna, type Fact, type GrahaSetName, type Ref, type YogaFacts } from './facts'

// ---------------------------------------------------------------------------------------------------
// Pass tests
// ---------------------------------------------------------------------------------------------------

/** A pass test on a fact value (yogas §3.3–3.16 "pass" column). */
export type Test =
  | { op: 'in'; values: readonly (string | number)[] }
  | { op: 'eq'; value: string | number | boolean }
  | { op: 'count'; cmp: 'ge' | 'eq' | 'le'; k: number }
  | { op: 'allOfNature'; nature: NaturalNature }
  | { op: 'always' }
  | { op: 'not'; test: Test }

function isList(v: YogaFactValue): v is string[] | number[] {
  return Array.isArray(v)
}

function testValue(t: Test, v: Exclude<YogaFactValue, null>, facts: YogaFacts): boolean {
  switch (t.op) {
    case 'in':
      if (isList(v) || typeof v === 'boolean') throw new TypeError(`yogas: test "in" on a ${isList(v) ? 'list' : 'boolean'}`)
      return (t.values as readonly (string | number)[]).includes(v)
    case 'eq':
      if (isList(v)) throw new TypeError('yogas: test "eq" on a list')
      return v === t.value
    case 'count': {
      if (!isList(v)) throw new TypeError('yogas: test "count" on a value that is not a list')
      const n = v.length
      return t.cmp === 'ge' ? n >= t.k : t.cmp === 'eq' ? n === t.k : n <= t.k
    }
    case 'allOfNature':
      // "only benefics": non-empty, and every member has the nature (yogas §3.9)
      if (!isList(v)) throw new TypeError('yogas: test "allOfNature" on a value that is not a list')
      return v.length > 0 && (v as string[]).every((p) => facts.nature[p as PlanetId] === t.nature)
    case 'always':
      return true
    case 'not':
      return !testValue(t.test, v, facts)
  }
}

/** Applies a test to a fact value. A `null` value never passes (yogas §2, §3.15). */
export function passes(t: Test, v: YogaFactValue, facts: YogaFacts): boolean {
  return v !== null && testValue(t, v, facts)
}

// ---------------------------------------------------------------------------------------------------
// Nodes
// ---------------------------------------------------------------------------------------------------

/** An unnamed atomic predicate: a fact and a pass test. */
export interface Check {
  fact: Fact
  test: Test
}

/** A named condition (yogas §3.0 `id`). */
export interface Condition {
  id: string
  check: Check
}

/** One OR group of a rule (yogas §3.0 `group`). */
export interface Group {
  group: string
  any: readonly Condition[]
}

/** A rule in conjunctive normal form: the AND of its groups, in order. */
export type Rule = readonly Group[]

const check = (fact: Fact, test: Test): Check => ({ fact, test })

/** `houseFrom(X,R) ∈ H`. `x: null` is the undefined graha (never passes). */
export function inHouseFrom(x: PlanetId | null, r: Ref, houses: readonly number[]): Check {
  return check({ kind: 'houseFrom', x, r }, { op: 'in', values: houses })
}

/** The graha that rules house h, always passing (the binding is reported as the condition value). */
export function lordOf(h: number): Check {
  return check({ kind: 'lordOf', h }, { op: 'always' })
}

/** The houses graha x rules, always passing (reported as the condition value). */
export function housesRuled(x: PlanetId): Check {
  return check({ kind: 'housesRuled', x }, { op: 'always' })
}

/**
 * `dignityIn(X, varga, K)` (yogas §3.0): D1, the dignity label is one of `keys`; D9, the only varga test of `core@1`,
 * the D9 sign is X's exaltation sign.
 */
export function dignityIn(x: SevenPlanetId, varga: 'D1', keys: readonly string[]): Check
export function dignityIn(x: SevenPlanetId, varga: 'D9', keys: 'exalted'): Check
export function dignityIn(x: SevenPlanetId, varga: 'D1' | 'D9', keys: readonly string[] | 'exalted'): Check {
  if (varga === 'D9') return check({ kind: 'd9Sign', x }, { op: 'eq', value: EXALTATION[x].sign })
  if (typeof keys === 'string') throw new TypeError('yogas: dignityIn D1 takes a list of dignity keys')
  return check({ kind: 'dignity', x }, { op: 'in', values: keys })
}

/** `combust(X)` is true. */
export function combust(x: SevenPlanetId): Check {
  return check({ kind: 'combust', x }, { op: 'eq', value: true })
}

/** `nature(X)` equals the given natural nature (profile-resolved). */
export function natureIs(x: PlanetId, nature: NaturalNature): Check {
  return check({ kind: 'nature', x }, { op: 'eq', value: nature })
}

/** Same sign. */
export function conjunct(a: PlanetId, b: PlanetId): Check {
  return check({ kind: 'sameSign', a, b }, { op: 'eq', value: true })
}

/** Full whole-sign graha drishti of A on B's sign (jaimini-misc §4.1). */
export function aspects(a: SevenPlanetId, b: PlanetId): Check {
  return check({ kind: 'fullAspect', a, b }, { op: 'eq', value: true })
}

/** Mutual full graha drishti. */
export function mutualAspects(a: SevenPlanetId, b: SevenPlanetId): Check {
  return check({ kind: 'mutualFullAspect', a, b }, { op: 'eq', value: true })
}

/** Rasi drishti of A's sign on B's sign (jaimini-misc §5). Defined for completeness; unused in `core@1`. */
export function rasiAspectsNode(a: PlanetId, b: PlanetId): Check {
  return check({ kind: 'rasiAspect', a, b }, { op: 'eq', value: true })
}

/** Parivartana. */
export function exchange(a: SevenPlanetId, b: SevenPlanetId): Check {
  return check({ kind: 'exchange', a, b }, { op: 'eq', value: true })
}

/** `|grahasIn(n,R,SET)|` compared with k. */
export function count(set: GrahaSetName, n: number, r: Ref, cmp: 'ge' | 'eq' | 'le', k: number): Check {
  return check({ kind: 'grahasIn', n, r, set }, { op: 'count', cmp, k })
}

/** `|grahasIn(n,R,SET)| ≥ k`. */
export function atLeast(set: GrahaSetName, n: number, r: Ref, k: number): Check {
  return count(set, n, r, 'ge', k)
}

/** The n-th sign from R holds at least one member of SET. */
export function occupied(n: number, r: Ref, set: GrahaSetName): Check {
  return atLeast(set, n, r, 1)
}

/** The n-th sign from R holds no member of SET. */
export function empty(n: number, r: Ref, set: GrahaSetName): Check {
  return count(set, n, r, 'eq', 0)
}

/** Some member of SET is in a kendra from R. */
export function occupiedKendra(r: Ref, set: GrahaSetName): Check {
  return check({ kind: 'grahasInKendra', r, set }, { op: 'count', cmp: 'ge', k: 1 })
}

/** No member of SET is in a kendra from R. */
export function emptyKendra(r: Ref, set: GrahaSetName): Check {
  return check({ kind: 'grahasInKendra', r, set }, { op: 'count', cmp: 'eq', k: 0 })
}

/** natureSet: the benefics (profile-resolved) of SEVEN, other than X, in X's sign. Passes when there is one. */
export function beneficsConjunct(x: PlanetId): Check {
  return check({ kind: 'beneficsConjunct', x }, { op: 'count', cmp: 'ge', k: 1 })
}

/** natureSet: the benefics of SEVEN, other than X, that fully aspect X's sign. Passes when there is one. */
export function beneficsAspecting(x: PlanetId): Check {
  return check({ kind: 'beneficsFullAspect', x }, { op: 'count', cmp: 'ge', k: 1 })
}

/** natureSet: the n-th sign from R is occupied, and only by members of SET with the given nature. */
export function onlyNature(n: number, r: Ref, set: GrahaSetName, nature: NaturalNature): Check {
  return check({ kind: 'grahasIn', n, r, set }, { op: 'allOfNature', nature })
}

/** Negation, folded into the test. */
export function not(c: Check): Check {
  return { fact: c.fact, test: { op: 'not', test: c.test } }
}

/** Names a check. */
export function cond(id: string, c: Check): Condition {
  return { id, check: c }
}

/** An OR group. */
export function any(group: string, ...conditions: Condition[]): Group {
  return { group, any: conditions }
}

/** The AND of groups and rules, in order. */
export function all(...parts: (Group | Rule)[]): Rule {
  return parts.flatMap((p) => (Array.isArray(p) ? (p as Rule) : [p as Group]))
}

/**
 * `hemmed(R, SET)`: the 2nd and the 12th sign from R both hold a member of SET (yogas §3.0). Durudharā and
 * Ubhayacarī are `hemmed(Mo, TARA)` and `hemmed(Su, TARA)`: conditions `second` and `twelfth`, each its own group.
 */
export function hemmed(r: Ref, set: GrahaSetName): Rule {
  return [any('second', cond('second', occupied(2, r, set))), any('twelfth', cond('twelfth', occupied(12, r, set)))]
}

// ---------------------------------------------------------------------------------------------------
// Interpreter
// ---------------------------------------------------------------------------------------------------

/** Rejects a malformed rule: an empty group, a repeated group name or condition id, or a bad fact argument. */
export function validateRule(rule: Rule, what: string): void {
  const groups = new Set<string>()
  const ids = new Set<string>()
  for (const g of rule) {
    if (g.any.length === 0) throw new Error(`yogas: ${what}: group "${g.group}" is empty`)
    if (groups.has(g.group)) throw new Error(`yogas: ${what}: group "${g.group}" appears twice`)
    groups.add(g.group)
    for (const c of g.any) {
      if (ids.has(c.id)) throw new Error(`yogas: ${what}: condition "${c.id}" appears twice`)
      ids.add(c.id)
      checkFact(c.check.fact)
    }
  }
}

/**
 * yogas §3.0's evaluation of a rule, the one walk every evaluator of a rule uses: each condition's fact read and its
 * test applied, in order and with no short-circuit, OR within a group and AND across groups. `visit` sees each
 * condition with its value, its pass and its group. Returns whether the rule holds.
 */
export function walkRule(rule: Rule, facts: YogaFacts, visit: (c: Condition, value: YogaFactValue, pass: boolean, group: Group) => void): boolean {
  let holds = true
  for (const g of rule) {
    let groupPasses = false
    for (const c of g.any) {
      const value = readFact(c.check.fact, facts)
      const pass = passes(c.check.test, value, facts)
      visit(c, value, pass, g)
      if (pass) groupPasses = true
    }
    if (!groupPasses) holds = false
  }
  return holds
}

/** Evaluates every condition of a rule (no short-circuit) and whether the rule holds. */
export function evaluateRule(rule: Rule, facts: YogaFacts): { conditions: YogaCondition[]; holds: boolean } {
  const conditions: YogaCondition[] = []
  const holds = walkRule(rule, facts, (c, value, pass, g) => {
    conditions.push({ id: c.id, group: g.group, factKey: factKey(c.check.fact), value, pass })
  })
  return { conditions, holds }
}

/** True when any fact of the rule depends on the Lagna. */
export function ruleReadsLagna(rule: Rule): boolean {
  return rule.some((g) => g.any.some((c) => readsLagna(c.check.fact)))
}

/** True when a test reads the nature of each member of its fact's graha list (natureSet "only of a nature"). */
function readsMemberNatures(t: Test): boolean {
  return t.op === 'allOfNature' || (t.op === 'not' && readsMemberNatures(t.test))
}

/**
 * yogas §4: the unknown-time keys (UT-7.2) every condition of the rule reads, its fact's keys (`factKeysRead`) and,
 * under a natureSet test, the natures of the list's members. Every condition is evaluated (no short-circuit), so
 * these are all the facts the rule's outcome and its reported values depend on.
 */
export function ruleKeysRead(rule: Rule): Set<string> {
  const out = new Set<string>()
  for (const g of rule) for (const c of g.any) for (const k of factKeysRead(c.check.fact, readsMemberNatures(c.check.test))) out.add(k)
  return out
}

// ---------------------------------------------------------------------------------------------------
// Participants
// ---------------------------------------------------------------------------------------------------

/**
 * A participant term (yogas §3 "Participants"): a fixed graha; a graha when a condition passes or fails; or the
 * graha-list value of a condition when it passes.
 */
export type ParticipantTerm =
  | { graha: PlanetId; ifPass?: string; ifFail?: string }
  | { membersOf: string }

/** The participants of a present rule, in CANON order without duplicates. */
export function participantsOf(terms: readonly ParticipantTerm[], conditions: readonly YogaCondition[]): PlanetId[] {
  const byId = new Map(conditions.map((c) => [c.id, c]))
  const get = (id: string): YogaCondition => {
    const c = byId.get(id)
    if (c === undefined) throw new Error(`yogas: participant term names an unknown condition "${id}"`)
    return c
  }
  const out: PlanetId[] = []
  for (const t of terms) {
    if ('membersOf' in t) {
      const c = get(t.membersOf)
      if (!c.pass) continue
      if (!Array.isArray(c.value)) throw new Error(`yogas: condition "${t.membersOf}" has no graha-list value`)
      out.push(...(c.value as PlanetId[]))
      continue
    }
    if (t.ifPass !== undefined && !get(t.ifPass).pass) continue
    if (t.ifFail !== undefined && get(t.ifFail).pass) continue
    out.push(t.graha)
  }
  return canonical(out)
}

// ---------------------------------------------------------------------------------------------------
// Flags
// ---------------------------------------------------------------------------------------------------

/**
 * A flag term (yogas §5.4): an `unverified:<component>` marker, always set or set when a named condition passes. A
 * flag reads the evaluated conditions only; it never changes `present`, the participants or `presentCount`.
 */
export interface FlagTerm {
  flag: YogaFlag
  ifPass?: string
}

/** The flags of an evaluated rule, in term order, each once (yogas §5.4). */
export function flagsOf(terms: readonly FlagTerm[], conditions: readonly YogaCondition[]): YogaFlag[] {
  const out: YogaFlag[] = []
  for (const t of terms) {
    if (t.ifPass !== undefined) {
      const c = conditions.find((x) => x.id === t.ifPass)
      if (c === undefined) throw new Error(`yogas: flag term names an unknown condition "${t.ifPass}"`)
      if (!c.pass) continue
    }
    if (!out.includes(t.flag)) out.push(t.flag)
  }
  return out
}
