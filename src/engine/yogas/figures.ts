/**
 * What each evaluated yoga condition refers to and says (docs/spec/redesign/IR-YO.md): YO1 `refs` (the grahas, bhāvas
 * and signs a condition names, the point it counts from, the count, the role, the veto), YO2 `figure.template` (the
 * figure family of each catalog id) and YO3 `label` (the condition in words, the same on every chart) and `fact` (the
 * value found on this chart, in words). W2A owner IR-YO. Oracle: oracle/py/yogas.py `yogas_ext`.
 *
 * These describe a condition; they never change its value, its pass, the item's presence or its participants. They
 * are built for the working-moment evaluation only (IR-YO §9 D13): the unknown-time window builds none of them.
 * Everything is integer and set arithmetic on the chart's D1 signs (`YogaFacts`) and table lookups: no longitude.
 */
import type { DignityKey, PlanetId, SevenPlanetId, YogaCondition, YogaFactValue } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { DIGNITY_NAMES, EXALTATION, MOOLATRIKONA, OWN_SIGNS, POINT_NAMES, SIGN_NAMES } from '@shared/constants'
import { houseFrom } from '@shared/astro/houseFrom'
import { mod } from '../math'
import type { PairSets } from './catalog'
import type { Check, Rule, Test } from './dsl'
import { canonical, factKey, KENDRA, refSign, type Fact, type GrahaSetName, type Ref, type YogaFacts } from './facts'

/** YO1: the refs of one condition (IC §4, IR-YO §2). */
type YogaRefs = NonNullable<YogaCondition['refs']>

// ---------------------------------------------------------------------------------------------------
// YO2: the figure template of each catalog id (IR-YO §3.1)
// ---------------------------------------------------------------------------------------------------

/** IR-YO §3.1: the twelve figure templates of `core@1`. */
export type FigureTemplate =
  | 'mahapurusha'
  | 'gajakesari'
  | 'flank'
  | 'kemadruma'
  | 'adhi'
  | 'amala'
  | 'sakata'
  | 'conjunction'
  | 'lordPair'
  | 'viparita'
  | 'neechabhanga'
  | 'parivartana'

/** IR-YO §3.1: one template per catalog id, whatever the rule variant or the outcome (§9 D9). */
const TEMPLATE_OF: Readonly<Record<string, FigureTemplate>> = {
  'mahapurusha.ruchaka': 'mahapurusha',
  'mahapurusha.bhadra': 'mahapurusha',
  'mahapurusha.hamsa': 'mahapurusha',
  'mahapurusha.malavya': 'mahapurusha',
  'mahapurusha.sasa': 'mahapurusha',
  gajakesari: 'gajakesari',
  sunapha: 'flank',
  anapha: 'flank',
  durudhara: 'flank',
  vesi: 'flank',
  vasi: 'flank',
  ubhayachari: 'flank',
  kemadruma: 'kemadruma',
  adhi: 'adhi',
  amala: 'amala',
  sakata: 'sakata',
  chandraMangala: 'conjunction',
  budhaditya: 'conjunction',
  raja: 'lordPair',
  dhana: 'lordPair',
  'viparita.harsha': 'viparita',
  'viparita.sarala': 'viparita',
  'viparita.vimala': 'viparita',
  neechabhanga: 'neechabhanga',
  'parivartana.maha': 'parivartana',
  'parivartana.khala': 'parivartana',
  'parivartana.dainya': 'parivartana',
}

/** The figure template of a catalog id (IR-YO §3.1). An id without one is a programming error. */
export function figureTemplate(id: string): FigureTemplate {
  const t = TEMPLATE_OF[id]
  if (t === undefined) throw new Error(`yogas: catalog id "${id}" has no figure template (IR-YO §3.1)`)
  return t
}

// ---------------------------------------------------------------------------------------------------
// Pass tests, as IR-YO §2.1 names them
// ---------------------------------------------------------------------------------------------------

/**
 * What §2.2's refs and §4.2's facts read of a condition's pass test (IR-YO §2.1, `not` folded): `in` is `∈ H` or
 * `∈ K` and carries the required set; `none` is `= 0` (role `none`); `onlyBenefics` is Y §3.9's natureSet (role
 * `onlyBenefic`, and the nature notes of the fact); `other` is every other test §2.2 has a row for (`∉ H`, `∉ K`,
 * `≥ 1`, `= true`, `≠ true`, `= v`, `always`).
 */
type RefsTest = { k: 'in'; values: readonly (string | number)[] } | { k: 'none' | 'onlyBenefics' | 'other' }

const NONE: RefsTest = { k: 'none' }
const ONLY_BENEFICS: RefsTest = { k: 'onlyBenefics' }
const OTHER: RefsTest = { k: 'other' }

const isCount = (t: Test, cmp: 'ge' | 'eq', k: number): boolean => t.op === 'count' && t.cmp === cmp && t.k === k

/**
 * The §2.2 test of a condition. A fact and test the §2.2 table has no row for (`rasiAspect`, a negated count, …)
 * throws, as a malformed fact does: a catalog that reads one needs a spec delta first (IR-YO §2.2).
 */
function refsTestOf(f: Fact, t: Test): RefsTest {
  const negated = t.op === 'not' ? t.test : null
  switch (f.kind) {
    case 'houseFrom':
    case 'dignity':
      if (t.op === 'in') return { k: 'in', values: t.values }
      if (negated?.op === 'in') return OTHER
      break
    case 'grahasIn':
      if (t.op === 'allOfNature' && t.nature === 'benefic') return ONLY_BENEFICS
      if (isCount(t, 'ge', 1)) return OTHER
      if (isCount(t, 'eq', 0)) return NONE
      break
    case 'grahasInKendra':
      if (isCount(t, 'ge', 1)) return OTHER
      if (isCount(t, 'eq', 0)) return NONE
      break
    case 'beneficsConjunct':
    case 'beneficsFullAspect':
      if (isCount(t, 'ge', 1)) return OTHER
      break
    case 'combust':
      if ((t.op === 'eq' && t.value === true) || (negated?.op === 'eq' && negated.value === true)) return OTHER
      break
    case 'sameSign':
    case 'fullAspect':
    case 'mutualFullAspect':
    case 'exchange':
      if (t.op === 'eq' && t.value === true) return OTHER
      break
    case 'nature':
      if (t.op === 'eq') return OTHER
      break
    case 'd9Sign':
      if (t.op === 'eq' && t.value === EXALTATION[f.x].sign) return OTHER
      break
    case 'lordOf':
    case 'housesRuled':
      if (t.op === 'always') return OTHER
      break
    case 'rasiAspect':
      break
  }
  throw new Error(`yogas: no refs rule for ${factKey(f)} under the test ${JSON.stringify(t)} (IR-YO §2.2)`)
}

// ---------------------------------------------------------------------------------------------------
// YO1: refs (IR-YO §2)
// ---------------------------------------------------------------------------------------------------

/** IR-YO §2.2: the closed set of roles. */
type Role = 'none' | 'occupied' | 'onlyBenefic' | 'dignity' | 'combust' | 'nature' | 'conjunct' | 'aspect' | 'exchange' | 'navamsha' | 'lord'

/** Whether a list is already ascending without duplicates (most are: one bhāva, or `B(R, H)`). */
function isAscending(xs: readonly number[]): boolean {
  let prev = -Infinity
  for (const x of xs) {
    if (!(x > prev)) return false
    prev = x
  }
  return true
}

/** Ascending, without duplicates; a list that already is one is copied, not sorted. */
const ascending = (xs: readonly number[]): number[] => (isAscending(xs) ? xs.slice() : [...new Set(xs)].sort((a, b) => a - b))

/** IR-YO §1: `R*`, the reference as `from` names it (`As` for the Lagna). */
const refOut = (r: Ref): PlanetId | 'As' => (r === 'La' ? 'As' : r)

/** IR-YO §1 `bh(s)`: the bhāva of sign s counted from the Lagna (the shared count, IR-SKY §5.4). */
const bh = (facts: YogaFacts, s: number): number => houseFrom(s, facts.lagnaSign)

/** IR-YO §1 `nth(n, R)`: the n-th sign from R. */
const nth = (facts: YogaFacts, n: number, r: Ref): number => mod(refSign(facts, r) + n - 1, 12)

/** IR-YO §1 `B(R, H)`: the bhāvas of the signs n ∈ H counted from R. */
const housesFrom = (facts: YogaFacts, r: Ref, hs: readonly number[]): number[] => ascending(hs.map((n) => bh(facts, nth(facts, n, r))))

/** The bhāva a graha stands in. */
const bhOf = (facts: YogaFacts, p: PlanetId): number => bh(facts, facts.sign[p])

/** A graha-list value (CANON order, yogas §2). */
function grahaList(v: YogaFactValue, f: Fact): PlanetId[] {
  if (!Array.isArray(v)) throw new TypeError(`yogas: ${factKey(f)} has no graha-list value`)
  return (v as string[]).map((p) => {
    if (!(PLANET_IDS as readonly string[]).includes(p)) throw new TypeError(`yogas: ${factKey(f)} lists "${p}", not a graha`)
    return p as PlanetId
  })
}

/** A graha value (`lordOf`). */
function grahaValue(v: YogaFactValue, f: Fact): PlanetId {
  if (typeof v !== 'string' || !(PLANET_IDS as readonly string[]).includes(v)) throw new TypeError(`yogas: ${factKey(f)} has no graha value`)
  return v as PlanetId
}

/** A house-list value (`housesRuled`). */
function houseList(v: YogaFactValue, f: Fact): number[] {
  if (!Array.isArray(v) || !v.every((h) => typeof h === 'number')) throw new TypeError(`yogas: ${factKey(f)} has no house-list value`)
  return v as number[]
}

/** The relational dignity keys (jaimini-misc §2.4): no sign of their own. */
const RELATIONAL: ReadonlySet<string> = new Set<DignityKey>(['greatFriend', 'friend', 'neutral', 'enemy', 'greatEnemy'])

/** IR-YO §2.2 `S(X, K)`: the signs where X's D1 dignity label can be one of the keys K (jaimini-misc §2.4). */
function dignitySigns(x: SevenPlanetId, keys: readonly (string | number)[]): number[] {
  const out: number[] = []
  for (const k of keys) {
    if (k === 'exalted') out.push(EXALTATION[x].sign)
    else if (k === 'moolatrikona') out.push(MOOLATRIKONA[x].sign)
    else if (k === 'own') out.push(...OWN_SIGNS[x])
    else if (k === 'debilitated') out.push(EXALTATION[x].debilSign)
    else if (typeof k !== 'string' || !RELATIONAL.has(k)) throw new TypeError(`yogas: "${String(k)}" is not a dignity key`)
  }
  return ascending(out)
}

/**
 * IR-YO §2.3: the lordships of a Rāja or Dhana pair that make it, A's and B's. A on the P side (o1) takes rA ∩ P and B
 * rB ∩ Q; A on the Q side (o2) takes rA ∩ Q and B rB ∩ P; both orientations can hold (their union). An emitted pair
 * always has one.
 */
function pairLordships(sets: PairSets, rA: readonly number[], rB: readonly number[]): [number[], number[]] {
  const [p, q] = sets
  const meet = (r: readonly number[], s: readonly number[]): number[] => r.filter((h) => s.includes(h))
  const o1 = meet(rA, p).length > 0 && meet(rB, q).length > 0
  const o2 = meet(rA, q).length > 0 && meet(rB, p).length > 0
  if (!o1 && !o2) throw new Error(`yogas: houses ${rA.join(',')} and ${rB.join(',')} do not make a pair of the sets (IR-YO §2.3)`)
  return [
    ascending([...(o1 ? meet(rA, p) : []), ...(o2 ? meet(rA, q) : [])]),
    ascending([...(o1 ? meet(rB, q) : []), ...(o2 ? meet(rB, p) : [])]),
  ]
}

/** One refs record, normalised (IR-YO §2.2): grahas in CANON order, houses and signs ascending, each without duplicates. */
function refs(grahas: readonly PlanetId[], houses: readonly number[], signs: readonly number[], from: PlanetId | 'As' | null, count: number | null, role: Role | null, veto: boolean): YogaRefs {
  return { grahas: grahas.length < 2 ? [...grahas] : canonical(grahas), houses: ascending(houses), signs: ascending(signs), from, count, role, veto }
}

/** IR-YO §2.2: the refs of one evaluated condition. `ruled`: the qualifying lordships of a pair's two lords (§2.3). */
function refsOf(f: Fact, test: RefsTest, v: YogaFactValue, facts: YogaFacts, veto: boolean, ruled: ReadonlyMap<PlanetId, number[]>): YogaRefs {
  switch (f.kind) {
    case 'houseFrom': {
      // §2.2: `∈ H` names the whole required set B(R, H) (§9 D1); `∉ H` and a null value name no bhāva (§9 D2)
      const count = typeof v === 'number' ? v : null
      const houses = test.k === 'in' && count !== null ? housesFrom(facts, f.r, test.values as number[]) : []
      return refs(f.x === null ? [] : [f.x], houses, [], refOut(f.r), count, null, veto)
    }
    case 'grahasIn': {
      const role: Role | null = test.k === 'none' ? 'none' : test.k === 'onlyBenefics' ? 'onlyBenefic' : null
      return refs(grahaList(v, f), [bh(facts, nth(facts, f.n, f.r))], [], refOut(f.r), f.n, role, veto)
    }
    case 'grahasInKendra':
      return refs(grahaList(v, f), housesFrom(facts, f.r, KENDRA), [], refOut(f.r), null, test.k === 'none' ? 'none' : 'occupied', veto)
    case 'dignity':
      return refs([f.x], [], test.k === 'in' ? dignitySigns(f.x, test.values) : [], null, null, 'dignity', veto)
    case 'combust':
      return refs([f.x], [], [], null, null, 'combust', veto)
    case 'nature':
      return refs([f.x], [], [], null, null, 'nature', veto)
    case 'beneficsConjunct':
      return refs([f.x, ...grahaList(v, f)], [bhOf(facts, f.x)], [], null, null, 'conjunct', veto)
    case 'beneficsFullAspect':
      return refs([f.x, ...grahaList(v, f)], [bhOf(facts, f.x)], [], null, null, 'aspect', veto)
    case 'sameSign':
      return refs([f.a, f.b], v === true ? [bhOf(facts, f.a)] : [bhOf(facts, f.a), bhOf(facts, f.b)], [], null, null, 'conjunct', veto)
    case 'fullAspect':
      return refs([f.a, f.b], [bhOf(facts, f.b)], [], null, null, 'aspect', veto)
    case 'mutualFullAspect':
      return refs([f.a, f.b], [bhOf(facts, f.a), bhOf(facts, f.b)], [], null, null, 'aspect', veto)
    case 'exchange':
      return refs([f.a, f.b], [bhOf(facts, f.a), bhOf(facts, f.b)], [], null, null, 'exchange', veto)
    case 'd9Sign':
      return refs([f.x], [], [EXALTATION[f.x].sign], null, null, 'navamsha', veto)
    case 'lordOf':
      return refs([grahaValue(v, f)], [f.h], [], null, null, 'lord', veto)
    case 'housesRuled': {
      const houses = ruled.get(f.x)
      if (houses === undefined) throw new Error(`yogas: ${factKey(f)} outside a Rāja or Dhana pair has no refs rule (IR-YO §2.2)`)
      return refs([f.x], houses, [], null, null, 'lord', veto)
    }
    case 'rasiAspect':
      throw new Error(`yogas: ${factKey(f)} has no refs rule (IR-YO §2.2)`)
  }
}

// ---------------------------------------------------------------------------------------------------
// Words (IR-YO §1)
// ---------------------------------------------------------------------------------------------------

/** IR-YO §1 `N(p)`: the English name (labels.ts), the Sun and the Moon with their article. */
const NAMES = Object.fromEntries(PLANET_IDS.map((p) => [p, p === 'Su' || p === 'Mo' ? `the ${POINT_NAMES[p].english}` : POINT_NAMES[p].english])) as Readonly<Record<PlanetId, string>>

const name = (p: PlanetId): string => NAMES[p]

/** `N(R)` of a reference: `the Lagna` for the Lagna. */
const refName = (r: Ref): string => (r === 'La' ? 'the Lagna' : name(r))

/**
 * IR-YO §1 `Cap`: the first character upper-cased, once, on the finished string. A string whose first character is
 * ASCII but not a lower-case letter is returned as it is.
 */
function cap(s: string): string {
  const c = s.charCodeAt(0)
  if (c >= 0x61 && c <= 0x7a) return String.fromCharCode(c - 0x20) + s.slice(1)
  return c < 0x80 ? s : s.charAt(0).toUpperCase() + s.slice(1)
}

/** IR-YO §1 `ord(n)`: `1st 2nd 3rd 4th … 12th`. */
const ord = (n: number): string => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`

/** IR-YO §1 `L(list)`: names joined with ", " and a final " and ". */
function joined(words: readonly string[]): string {
  if (words.length <= 2) return words.join(' and ')
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1] ?? ''}`
}

const names = (ps: readonly PlanetId[]): string => joined(ps.map(name))

/** IR-YO §4.2 `E(SET)`: the empty set in words. */
const EMPTY: Readonly<Record<GrahaSetName, string>> = {
  TARA: 'no tārāgraha',
  ALL: 'no graha',
  SEVEN: 'none of the seven grahas',
  SEVEN_NOT_MO: 'none of the Sun, Mars, Mercury, Jupiter, Venus and Saturn',
}

/**
 * IR-YO §4.2 Dignity words: the phrase of each D1 dignity value after the graha's name, `{}` standing for display
 * §2.5's English name of the value, lower-cased (`DIGNITY_NAMES`), so a fact names a relation as the app does (W2).
 */
const DIGNITY_PHRASES: Readonly<Record<Exclude<DignityKey, 'none'>, string>> = {
  exalted: '{}',
  moolatrikona: 'in its {} sign',
  own: 'in its {}',
  greatFriend: 'in a {}’s sign',
  friend: 'in a {}’s sign',
  neutral: 'in a {} sign',
  enemy: 'in an {}’s sign',
  greatEnemy: 'in a {}’s sign',
  debilitated: '{}',
}

/** IR-YO §4.2: a D1 dignity value in words, after the graha's name; undefined for a value with no words. */
function dignityWords(v: YogaFactValue): string | undefined {
  if (typeof v !== 'string' || !Object.hasOwn(DIGNITY_PHRASES, v)) return undefined
  const k = v as Exclude<DignityKey, 'none'>
  return DIGNITY_PHRASES[k].replace('{}', DIGNITY_NAMES[k].english.toLowerCase())
}

/**
 * IR-YO §2.4 `{P}`: the key's graha (`neechabhanga:P`, yogas §5.2), named by Neecha-bhanga's b.* and c.* labels and by
 * the fact of its `none` graha.
 */
function keyGraha(key: string): SevenPlanetId {
  const p = key.startsWith('neechabhanga:') ? key.slice('neechabhanga:'.length) : ''
  if (!(SEVEN_PLANET_IDS as readonly string[]).includes(p)) throw new Error(`yogas: item "${key}" names no debilitated graha`)
  return p as SevenPlanetId
}

// ---------------------------------------------------------------------------------------------------
// YO3: label (IR-YO §2.4, §4.1)
// ---------------------------------------------------------------------------------------------------

/**
 * IR-YO §2.4: the label template of each condition, by figure template and condition id (cancellation conditions
 * included). Placeholders name the condition's own fact: `{x}` its graha, `{r}` its reference, `{a}` and `{b}` its two
 * grahas, `{h}` its house as an ordinal; `{P}` is the key's graha and `{Mo}` the Moon.
 */
const LABELS: Readonly<Record<FigureTemplate, Readonly<Record<string, string>>>> = {
  mahapurusha: {
    dignity: '{x} in own, mūlatrikoṇa or exaltation sign',
    kendraFromLagna: '{x} in a kendra from {r}',
  },
  gajakesari: {
    kendraFromLagna: '{x} in a kendra from {r}',
    kendraFromMoon: '{x} in a kendra from {r}',
    beneficConjunct: 'A benefic with {x}',
    beneficAspect: 'A benefic aspecting {x}',
    notDebilitated: '{x} not debilitated',
    notCombust: '{x} not combust',
    notEnemySign: '{x} not in an inimical sign',
  },
  flank: {
    second: 'A tārāgraha in the 2nd from {r}',
    twelfth: 'A tārāgraha in the 12th from {r}',
    secondEmpty: 'No tārāgraha in the 2nd from {r}',
    twelfthEmpty: 'No tārāgraha in the 12th from {r}',
  },
  kemadruma: {
    moonSignEmpty: 'No tārāgraha with {r}',
    secondEmpty: 'No tārāgraha in the 2nd from {r}',
    twelfthEmpty: 'No tārāgraha in the 12th from {r}',
    kendraFromLagnaEmpty: 'None of the seven grahas but {Mo} in a kendra from {r}',
    moonConjunct: 'A tārāgraha with {r}',
    kendraFromLagna: 'A tārāgraha in a kendra from {r}',
    kendraFromMoon: 'A tārāgraha in a kendra from {r}',
  },
  adhi: {
    jupiter: '{x} in the 6th, 7th or 8th from {r}',
    venus: '{x} in the 6th, 7th or 8th from {r}',
    mercuryMalefic: '{x} a malefic, so not required',
    mercury: '{x} in the 6th, 7th or 8th from {r}',
  },
  amala: {
    tenthFromLagna: 'The 10th from {r} occupied, by benefics only',
    tenthFromMoon: 'The 10th from {r} occupied, by benefics only',
  },
  sakata: {
    moonFromJupiter: '{x} in the 6th, 8th or 12th from {r}',
    moonKendraFromLagna: '{x} in a kendra from {r}',
  },
  conjunction: {
    conjunct: '{a} and {b} in one sign',
  },
  lordPair: {
    lordshipA: 'Houses {x} rules',
    lordshipB: 'Houses {x} rules',
    conjunct: '{a} and {b} in one sign',
    mutualAspect: '{a} and {b} in mutual full aspect',
    exchange: '{a} and {b} in exchange',
  },
  viparita: {
    lord: 'Lord of the {h}',
    lordInDusthana: '{x} in the 6th, 8th or 12th',
  },
  neechabhanga: {
    debilitated: '{x} debilitated',
    'a.lagna': 'Dispositor {x} in a kendra from {r}',
    'a.moon': 'Dispositor {x} in a kendra from {r}',
    'b.lagna': '{x}, lord of {P}’s exaltation sign, in a kendra from {r}',
    'b.moon': '{x}, lord of {P}’s exaltation sign, in a kendra from {r}',
    'c.lagna': '{x}, exalted in {P}’s debilitation sign, in a kendra from {r}',
    'c.moon': '{x}, exalted in {P}’s debilitation sign, in a kendra from {r}',
    d: 'Dispositor {a} aspecting {b}',
    e: '{x} in its exaltation sign in the navāṃśa',
    f: '{a} and its dispositor {b} in exchange',
  },
  parivartana: {
    exchange: '{a} and {b} exchange signs',
    dusthanaA: '{x} in the 6th, 8th or 12th',
    dusthanaB: '{x} in the 6th, 8th or 12th',
    noDusthanaA: '{x} not in the 6th, 8th or 12th',
    noDusthanaB: '{x} not in the 6th, 8th or 12th',
    thirdA: '{x} in the 3rd',
    thirdB: '{x} in the 3rd',
    mahaA: '{x} not in the 3rd, 6th, 8th or 12th',
    mahaB: '{x} not in the 3rd, 6th, 8th or 12th',
  },
}

/** IR-YO §2.4: the indefinite form of Neecha-bhanga's c.* labels, whose graha is `none` (P = Mo). */
const NONE_LABELS: Readonly<Record<string, string>> = {
  'c.lagna': 'A graha exalted in {P}’s debilitation sign, in a kendra from {r}',
  'c.moon': 'A graha exalted in {P}’s debilitation sign, in a kendra from {r}',
}

/** A label template split once into its text and its placeholders (`{x}` becomes `{ k: 'x' }`). */
type LabelPieces = readonly (string | { k: string })[]

const piecesOf = (t: string): LabelPieces =>
  t
    .split(/(\{\w+\})/)
    .filter((s) => s !== '')
    .map((s): string | { k: string } => (/^\{\w+\}$/.test(s) ? { k: s.slice(1, -1) } : s))

const piecesOfRows = (rows: Readonly<Record<string, string>>): Readonly<Record<string, LabelPieces>> =>
  Object.fromEntries(Object.entries(rows).map(([id, t]) => [id, piecesOf(t)]))

const LABEL_PIECES = Object.fromEntries(Object.entries(LABELS).map(([t, rows]) => [t, piecesOfRows(rows)])) as Readonly<Record<FigureTemplate, Readonly<Record<string, LabelPieces>>>>
const NONE_LABEL_PIECES = piecesOfRows(NONE_LABELS)

/** One placeholder of a label template, from the condition's fact (IR-YO §2.4). */
function placeholder(k: string, f: Fact, key: string): string {
  switch (k) {
    case 'x':
      if ('x' in f && f.x !== null) return name(f.x)
      break
    case 'r':
      if ('r' in f) return refName(f.r)
      break
    case 'a':
      if ('a' in f) return name(f.a)
      break
    case 'b':
      if ('b' in f) return name(f.b)
      break
    case 'h':
      if ('h' in f) return ord(f.h)
      break
    case 'P':
      return name(keyGraha(key))
    case 'Mo':
      return name('Mo')
  }
  throw new Error(`yogas: the label placeholder {${k}} does not apply to ${factKey(f)}`)
}

/** IR-YO §4.1: the label of a condition: its §2.4 template, its placeholders named, capitalised once. */
function labelOf(template: FigureTemplate, id: string, f: Fact, key: string): string {
  const pieces = f.kind === 'houseFrom' && f.x === null ? NONE_LABEL_PIECES[id] : LABEL_PIECES[template][id]
  if (pieces === undefined) throw new Error(`yogas: condition "${id}" of the ${template} figure has no label (IR-YO §2.4)`)
  let out = ''
  for (const p of pieces) out += typeof p === 'string' ? p : placeholder(p.k, f, key)
  return cap(out)
}

// ---------------------------------------------------------------------------------------------------
// YO3: fact (IR-YO §4.2)
// ---------------------------------------------------------------------------------------------------

/** IR-YO §4.2: a count of 1 from a graha reads `with N(R)` (§9 D14); from the Lagna it stays a house. */
const withRef = (n: number, r: Ref): boolean => n === 1 && r !== 'La'

/** IR-YO §4.2 `W(n, R)`: the place n counted from R. */
const counted = (n: number, r: Ref): string => (withRef(n, r) ? `with ${refName(r)}` : `in house ${n} from ${refName(r)}`)

/**
 * IR-YO §4.2 `G`: the members grouped by their house from R, the kendras in ascending order; a group in R's own sign is
 * `with N(R)` (as `W`), the others `in house n`, followed once by `from N(R)`. The groups are separated by "; ", never
 * by `L`'s ", " and " and ", which would read a group's grahas as more names of the group before it (§9 D12).
 */
function byKendra(members: readonly PlanetId[], r: Ref, facts: YogaFacts): string {
  const rs = refSign(facts, r)
  const groups = KENDRA.map((n) => [n, members.filter((m) => houseFrom(facts.sign[m], rs) === n)] as const).filter(([, ms]) => ms.length > 0)
  const phrases = groups.map(([n, ms]) => (withRef(n, r) ? `${names(ms)} with ${refName(r)}` : `${names(ms)} in house ${n}`)).join('; ')
  return groups.some(([n]) => !withRef(n, r)) ? `${phrases} from ${refName(r)}` : phrases
}

/** IR-YO §4.2: the fact of a condition, before `Cap`. */
function factWords(f: Fact, test: RefsTest, v: YogaFactValue, facts: YogaFacts, key: string): string {
  switch (f.kind) {
    case 'houseFrom':
      if (typeof v === 'number' && f.x !== null) return `${name(f.x)} ${counted(v, f.r)}`
      if (f.x === null) return `no graha of the seven exalted in ${name(keyGraha(key))}’s debilitation sign`
      return `${name(f.x)} not counted from itself`
    case 'grahasIn': {
      const list = grahaList(v, f)
      if (list.length === 0) return `${EMPTY[f.set]} ${counted(f.n, f.r)}`
      const who = test.k === 'onlyBenefics' ? joined(list.map((p) => `${name(p)} (${facts.nature[p]})`)) : names(list)
      return `${who} ${counted(f.n, f.r)}`
    }
    case 'grahasInKendra': {
      const list = grahaList(v, f)
      return list.length === 0 ? `${EMPTY[f.set]} in a kendra from ${refName(f.r)}` : byKendra(list, f.r, facts)
    }
    case 'dignity': {
      const words = dignityWords(v)
      if (words === undefined) throw new TypeError(`yogas: ${factKey(f)} = ${String(v)} has no words (IR-YO §4.2)`)
      return `${name(f.x)} ${words}`
    }
    case 'combust':
      return v === true ? `${name(f.x)} combust` : `${name(f.x)} not combust`
    case 'nature':
      if (v !== 'benefic' && v !== 'malefic') throw new TypeError(`yogas: ${factKey(f)} has no nature value`)
      return `${name(f.x)} a natural ${v}`
    case 'beneficsConjunct': {
      const list = grahaList(v, f)
      return list.length === 0 ? `no benefic with ${name(f.x)}` : `${names(list)} with ${name(f.x)}`
    }
    case 'beneficsFullAspect': {
      const list = grahaList(v, f)
      return list.length === 0 ? `no benefic aspecting ${name(f.x)}` : `${names(list)} aspecting ${name(f.x)}`
    }
    case 'sameSign':
      return `${name(f.a)} and ${name(f.b)} in ${v === true ? 'one sign' : 'different signs'}`
    case 'fullAspect':
      return `${name(f.a)} ${v === true ? 'aspecting' : 'not aspecting'} ${name(f.b)}`
    case 'mutualFullAspect':
      return `${name(f.a)} and ${name(f.b)} ${v === true ? 'in' : 'not in'} mutual full aspect`
    case 'exchange':
      return `${name(f.a)} and ${name(f.b)} ${v === true ? 'in' : 'not in'} exchange`
    case 'd9Sign': {
      const sign = typeof v === 'number' ? SIGN_NAMES[v] : undefined
      if (sign === undefined) throw new TypeError(`yogas: ${factKey(f)} has no sign value`)
      return `${name(f.x)} in ${sign.english} in the navāṃśa`
    }
    case 'lordOf':
      return `${name(grahaValue(v, f))} rules house ${f.h}`
    case 'housesRuled': {
      const hs = houseList(v, f)
      if (hs.length > 2) throw new TypeError(`yogas: ${factKey(f)} lists more than two houses`)
      return hs.length === 0 ? `${name(f.x)} rules no house` : `${name(f.x)} rules ${hs.length === 1 ? 'house' : 'houses'} ${joined(hs.map(String))}`
    }
    case 'rasiAspect':
      throw new Error(`yogas: ${factKey(f)} has no words (IR-YO §2.2)`)
  }
}

/**
 * IR-YO §4.4: what the fact of condition `c` states on `facts`, as a string, with the fact key fixed: two evaluations
 * of one condition give equal strings exactly when they give equal facts (§4.2). It is the value and, where the fact
 * reads more of the chart, that too: the nature of each graha of an `only benefics` list (the fact's notes) and the
 * house from R of each graha of a `grahasInKendra` list (the groups of `G`). It builds no words (§9 D13).
 */
export function statedValue(c: Check, v: YogaFactValue, facts: YogaFacts): string {
  const f = c.fact
  if (f.kind === 'grahasIn' && refsTestOf(f, c.test).k === 'onlyBenefics') return grahaList(v, f).map((p) => `${p} ${facts.nature[p]}`).join(',')
  if (f.kind === 'grahasInKendra') {
    const rs = refSign(facts, f.r)
    return grahaList(v, f).map((p) => `${p} ${houseFrom(facts.sign[p], rs)}`).join(',')
  }
  return Array.isArray(v) ? v.join(',') : String(v)
}

// ---------------------------------------------------------------------------------------------------
// One rule's evaluated conditions
// ---------------------------------------------------------------------------------------------------

/** The item an evaluated rule belongs to: its key (yogas §5.2), its figure template and, for a pair, its sets. */
export interface DescribedItem {
  key: string
  template: FigureTemplate
  pairSets?: PairSets
}

/**
 * IR-YO §2.3: the qualifying lordships of a Rāja or Dhana pair's two lords, by graha, read from the values of its two
 * `housesRuled` conditions (lordshipA, then lordshipB). Empty for every other rule.
 */
function lordshipsOf(checks: readonly { fact: Fact }[], conditions: readonly YogaCondition[], sets: PairSets | undefined): Map<PlanetId, number[]> {
  const ruled: { x: PlanetId; houses: number[] }[] = []
  checks.forEach((c, i) => {
    const v = conditions[i]?.value ?? null
    if (c.fact.kind === 'housesRuled') ruled.push({ x: c.fact.x, houses: houseList(v, c.fact) })
  })
  const out = new Map<PlanetId, number[]>()
  if (ruled.length === 0) return out
  const [a, b] = ruled
  if (sets === undefined || ruled.length !== 2 || a === undefined || b === undefined) throw new Error('yogas: lordship conditions outside a Rāja or Dhana pair (IR-YO §2.3)')
  const [ha, hb] = pairLordships(sets, a.houses, b.houses)
  out.set(a.x, ha)
  out.set(b.x, hb)
  return out
}

/**
 * IR-YO §2–§4: the evaluated conditions of one rule with their `refs`, `label` and `fact`, in the same order.
 * `conditions` is `evaluateRule(rule, facts).conditions`; `veto`: the rule is a cancellation (or a modifier).
 */
export function describeConditions(rule: Rule, conditions: readonly YogaCondition[], facts: YogaFacts, item: DescribedItem, veto: boolean): YogaCondition[] {
  const checks = rule.flatMap((g) => g.any)
  if (checks.length !== conditions.length) throw new Error(`yogas: ${item.key}: ${conditions.length} conditions for ${checks.length} in the rule`)
  const ruled = lordshipsOf(
    checks.map((c) => c.check),
    conditions,
    item.pairSets,
  )
  return conditions.map((c, i) => {
    const node = checks[i]
    if (node === undefined || node.id !== c.id) throw new Error(`yogas: ${item.key}: condition "${c.id}" is out of the rule's order`)
    const f = node.check.fact
    const test = refsTestOf(f, node.check.test)
    return {
      ...c,
      refs: refsOf(f, test, c.value, facts, veto, ruled),
      label: labelOf(item.template, c.id, f, item.key),
      fact: cap(factWords(f, test, c.value, facts, item.key)),
    }
  })
}
