/**
 * The facts read by the yoga predicates (docs/spec/yogas.md §1–§2): their keys in the §2 grammar and their values.
 * W1 owner E10b.
 *
 * No yoga rule reads a degree (CAN-057): every degree-dependent input arrives as an upstream fact in `YogaFacts`
 * (the D1 dignity label, combustion, the natural nature, the D9 sign, the full graha drishti). Everything here is
 * integer and set arithmetic on sign indices; there is no floating-point arithmetic.
 */
import type { DignityKey, NaturalNature, PlanetId, SevenPlanetId, SignIndex, YogaFactValue } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { houseFrom } from '@shared/astro/houseFrom'
import { rasiAspects, signLord } from '../dignity'
import { mod } from '../math'

// ---------------------------------------------------------------------------------------------------
// §1.1 Grahas, sets, houses
// ---------------------------------------------------------------------------------------------------

/** yogas §1.1: the canonical graha order (PlanetId order). Every graha list in an output is in this order. */
export const CANON: readonly PlanetId[] = PLANET_IDS

/** yogas §1.1 named graha sets. */
export type GrahaSetName = 'SEVEN' | 'TARA' | 'SEVEN_NOT_MO' | 'ALL'

/**
 * yogas §1.1: SEVEN = Su..Sa; TARA = the five tārā grahas ("Mars etc.", BPHS 38.1); SEVEN_NOT_MO = SEVEN without the
 * Moon; ALL = the nine grahas. Each in CANON order. "Occupied / empty with exclusions" (yogas §3.0) is a count over one
 * of these sets, which leave the excluded grahas out.
 */
export const GRAHA_SETS: Readonly<Record<GrahaSetName, readonly PlanetId[]>> = {
  SEVEN: SEVEN_PLANET_IDS,
  TARA: ['Ma', 'Me', 'Ju', 'Ve', 'Sa'],
  SEVEN_NOT_MO: ['Su', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'],
  ALL: PLANET_IDS,
}

/** yogas §1.1 house sets. */
export const KENDRA: readonly number[] = [1, 4, 7, 10]
export const TRIKONA: readonly number[] = [1, 5, 9]
export const DUSTHANA: readonly number[] = [6, 8, 12]

/** A reference a house is counted from: a graha or the Lagna (`La`, never a graha). */
export type Ref = PlanetId | 'La'

export function isSeven(p: PlanetId): p is SevenPlanetId {
  return p !== 'Ra' && p !== 'Ke'
}

/** The members of `list` in CANON order, without duplicates. */
export function canonical(list: Iterable<PlanetId>): PlanetId[] {
  const set = new Set(list)
  return CANON.filter((p) => set.has(p))
}

// ---------------------------------------------------------------------------------------------------
// Upstream facts of one chart
// ---------------------------------------------------------------------------------------------------

/**
 * Everything the predicates read about one chart (yogas §2 "Upstream" column). Built from a computed chart by
 * `yogaFactsFromChart` (index.ts); the rules never see longitudes.
 */
export interface YogaFacts {
  /** D1 sign of the ascendant (vargas §1.2 `splitLongitude`). */
  lagnaSign: SignIndex
  /** D1 sign of each graha (vargas §1.2, half-open). */
  sign: Readonly<Record<PlanetId, SignIndex>>
  /** `ChartResult.dignity.dignity` (jaimini-misc §2.4) of the seven grahas. */
  dignity: Readonly<Record<SevenPlanetId, DignityKey>>
  /** `ChartResult.dignity.combustion[X].combust` (astro-core §7.2) of the seven grahas. */
  combust: Readonly<Record<SevenPlanetId, boolean>>
  /** Natural nature (strength §B0.3; functional §1): all nine from `ChartResult.natures` (Ra and Ke always `malefic`). */
  nature: Readonly<Record<PlanetId, NaturalNature>>
  /** `ChartResult.vargas.charts.D9.positions[X].sign` (vargas §2) of the seven grahas. */
  d9Sign: Readonly<Record<SevenPlanetId, SignIndex>>
  /** Signs each of the seven fully aspects: `ChartResult.dignity.grahaAspects` with grade 1 (jaimini-misc §4.1). */
  fullAspectSigns: Readonly<Record<SevenPlanetId, readonly SignIndex[]>>
}

// ---------------------------------------------------------------------------------------------------
// §2 Facts: keys and values
// ---------------------------------------------------------------------------------------------------

/**
 * One fact of yogas §2. `x: null` is the undefined graha `none` (only neecha-bhanga condition c, §3.15).
 * `rasiAspect` (jaimini-misc §5 sign aspect) is defined for the DSL's rasi-aspect node; no `core@1` rule reads it.
 */
export type Fact =
  | { kind: 'houseFrom'; x: PlanetId | null; r: Ref }
  | { kind: 'grahasIn'; n: number; r: Ref; set: GrahaSetName }
  | { kind: 'grahasInKendra'; r: Ref; set: GrahaSetName }
  | { kind: 'dignity'; x: SevenPlanetId }
  | { kind: 'combust'; x: SevenPlanetId }
  | { kind: 'nature'; x: PlanetId }
  | { kind: 'beneficsConjunct'; x: PlanetId }
  | { kind: 'beneficsFullAspect'; x: PlanetId }
  | { kind: 'sameSign'; a: PlanetId; b: PlanetId }
  | { kind: 'fullAspect'; a: SevenPlanetId; b: PlanetId }
  | { kind: 'mutualFullAspect'; a: SevenPlanetId; b: SevenPlanetId }
  | { kind: 'exchange'; a: SevenPlanetId; b: SevenPlanetId }
  | { kind: 'rasiAspect'; a: PlanetId; b: PlanetId }
  | { kind: 'd9Sign'; x: SevenPlanetId }
  | { kind: 'lordOf'; h: number }
  | { kind: 'housesRuled'; x: PlanetId }

function checkHouse(h: number, what: string): void {
  if (!Number.isInteger(h) || h < 1 || h > 12) throw new RangeError(`yogas: ${what} ${h} is not a house 1..12`)
}

/** Validates a fact's integer arguments (a malformed rule is a programming error, never a silent false). */
export function checkFact(f: Fact): void {
  if (f.kind === 'grahasIn') checkHouse(f.n, 'grahasIn n')
  if (f.kind === 'lordOf') checkHouse(f.h, 'lordOf h')
}

/** yogas §2 grammar: `name(arg,arg,…)`, no spaces; `La` the Lagna; `none` the undefined graha; sets by name. */
export function factKey(f: Fact): string {
  switch (f.kind) {
    case 'houseFrom':
      return `houseFrom(${f.x ?? 'none'},${f.r})`
    case 'grahasIn':
      return `grahasIn(${f.n},${f.r},${f.set})`
    case 'grahasInKendra':
      return `grahasInKendra(${f.r},${f.set})`
    case 'dignity':
    case 'combust':
    case 'nature':
    case 'beneficsConjunct':
    case 'beneficsFullAspect':
    case 'd9Sign':
    case 'housesRuled':
      return `${f.kind}(${f.x})`
    case 'sameSign':
    case 'fullAspect':
    case 'mutualFullAspect':
    case 'exchange':
    case 'rasiAspect':
      return `${f.kind}(${f.a},${f.b})`
    case 'lordOf':
      return `lordOf(${f.h})`
  }
}

/** D1 sign of a reference. */
export function refSign(facts: YogaFacts, r: Ref): SignIndex {
  return r === 'La' ? facts.lagnaSign : facts.sign[r]
}

/** yogas §1.2: the single Parashari lord of house h counted from the Lagna sign. */
export function lordOfHouse(facts: YogaFacts, h: number): SevenPlanetId {
  checkHouse(h, 'lordOf h')
  return signLord(mod(facts.lagnaSign + h - 1, 12))
}

/** yogas §1.2: the ascending houses 1..12 that graha p rules from the Lagna (empty for nodes). */
export function housesRuledBy(facts: YogaFacts, p: PlanetId): number[] {
  const out: number[] = []
  for (let h = 1; h <= 12; h++) if (lordOfHouse(facts, h) === p) out.push(h)
  return out
}

/** jaimini-misc §4.1 full whole-sign graha drishti of a graha in SEVEN on sign s (never its own sign). */
function aspectsSignOf(facts: YogaFacts, b: SevenPlanetId, s: SignIndex): boolean {
  return facts.fullAspectSigns[b].includes(s)
}

/** yogas §2 `exchange(A,B)`: A ≠ B, sign(A) owned by B and sign(B) owned by A (single lords, §1.2). */
export function isExchange(facts: YogaFacts, a: SevenPlanetId, b: SevenPlanetId): boolean {
  return a !== b && signLord(facts.sign[a]) === b && signLord(facts.sign[b]) === a
}

/** The members of SET (CANON order) other than R itself whose house from R satisfies `inHouse`. */
function membersFrom(facts: YogaFacts, r: Ref, set: GrahaSetName, inHouse: (h: number) => boolean): PlanetId[] {
  const rs = refSign(facts, r)
  return GRAHA_SETS[set].filter((m) => m !== r && inHouse(houseFrom(facts.sign[m], rs)))
}

/** The benefic grahas B ∈ SEVEN, B ≠ X, that satisfy `rel`, in CANON order. */
function benefics(facts: YogaFacts, x: PlanetId, rel: (b: SevenPlanetId) => boolean): PlanetId[] {
  return SEVEN_PLANET_IDS.filter((b) => b !== x && facts.nature[b] === 'benefic' && rel(b))
}

/** The value of a fact (yogas §2). `null` only for `houseFrom` of `none` or of a body from itself. */
export function readFact(f: Fact, facts: YogaFacts): YogaFactValue {
  checkFact(f)
  switch (f.kind) {
    case 'houseFrom':
      // yogas §2, §3.15 [IMPL]: a body is not counted from itself; `none` is not evaluable.
      if (f.x === null || f.x === f.r) return null
      return houseFrom(facts.sign[f.x], refSign(facts, f.r))
    case 'grahasIn':
      return membersFrom(facts, f.r, f.set, (h) => h === f.n)
    case 'grahasInKendra':
      return membersFrom(facts, f.r, f.set, (h) => KENDRA.includes(h))
    case 'dignity':
      return facts.dignity[f.x]
    case 'combust':
      return facts.combust[f.x]
    case 'nature':
      return facts.nature[f.x]
    case 'beneficsConjunct':
      return benefics(facts, f.x, (b) => facts.sign[b] === facts.sign[f.x])
    case 'beneficsFullAspect':
      return benefics(facts, f.x, (b) => aspectsSignOf(facts, b, facts.sign[f.x]))
    case 'sameSign':
      return facts.sign[f.a] === facts.sign[f.b]
    case 'fullAspect':
      return aspectsSignOf(facts, f.a, facts.sign[f.b])
    case 'mutualFullAspect':
      return aspectsSignOf(facts, f.a, facts.sign[f.b]) && aspectsSignOf(facts, f.b, facts.sign[f.a])
    case 'exchange':
      return isExchange(facts, f.a, f.b)
    case 'rasiAspect':
      return rasiAspects(facts.sign[f.a]).includes(facts.sign[f.b])
    case 'd9Sign':
      return facts.d9Sign[f.x]
    case 'lordOf':
      return lordOfHouse(facts, f.h)
    case 'housesRuled':
      return housesRuledBy(facts, f.x)
  }
}

// ---------------------------------------------------------------------------------------------------
// §4 The unknown-time keys a fact reads
// ---------------------------------------------------------------------------------------------------

/** The unknown-time key (UT-7.2) of a reference's D1 sign: `lagna` for the Lagna, `bodies.<P>.sign` for a graha. */
function signKey(r: Ref): string {
  return r === 'La' ? 'lagna' : `bodies.${r}.sign`
}

/** The unknown-time key (UT-7.2) of a graha's natural nature. */
function natureKey(p: PlanetId): string {
  return `natures.${p}`
}

/**
 * yogas §4 table: the unknown-time keys (unknown-time UT-7.2) whose values decide a fact, so that a fact none of whose
 * keys is in `ChartResult.indeterminate` has one value over the birth day. `natureOfMembers`: the condition's test
 * also reads the nature of each member of the fact's graha list (§3.0 natureSet "only of a nature", §3.9 Amala).
 */
export function factKeysRead(f: Fact, natureOfMembers: boolean): string[] {
  switch (f.kind) {
    case 'houseFrom':
      // `none`, or a body counted from itself: always `null` (§2), whatever the chart
      return f.x === null || f.x === f.r ? [] : [signKey(f.x), signKey(f.r)]
    case 'grahasIn':
    case 'grahasInKendra': {
      const members = GRAHA_SETS[f.set].filter((m) => m !== f.r)
      return [signKey(f.r), ...members.map(signKey), ...(natureOfMembers ? members.map(natureKey) : [])]
    }
    case 'dignity':
      // the D1 dignity record's key covers every input of jaimini-misc §2.4: X's sign, its D1 partition class and the
      // sign of its sign lord (UT-7.2 `vargas.<K>.<P>.dignity`, K = D1)
      return [`vargas.D1.${f.x}.dignity`]
    case 'combust':
      return [`dignity.combustion.${f.x}`]
    case 'nature':
      return [natureKey(f.x)]
    case 'beneficsConjunct':
    case 'beneficsFullAspect': {
      const others = SEVEN_PLANET_IDS.filter((b) => b !== f.x)
      return [signKey(f.x), ...others.map(signKey), ...others.map(natureKey)]
    }
    case 'sameSign':
    case 'fullAspect':
    case 'mutualFullAspect':
    case 'exchange':
    case 'rasiAspect':
      return [signKey(f.a), signKey(f.b)]
    case 'd9Sign':
      // the D9 sign alone (UT-7.2 `vargas.<K>.<P>.sign`): a change of navāṃśa part that keeps the sign changes no fact
      return [`vargas.D9.${f.x}.sign`]
    case 'lordOf':
    case 'housesRuled':
      return [signKey('La')]
  }
}

/** True when the fact depends on the Lagna (yogas §4: an item reading one is `birth-time-unknown`). */
export function readsLagna(f: Fact): boolean {
  switch (f.kind) {
    case 'houseFrom':
    case 'grahasIn':
    case 'grahasInKendra':
      return f.r === 'La'
    case 'lordOf':
    case 'housesRuled':
      return true
    default:
      return false
  }
}
