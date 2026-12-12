/**
 * Functional natures of the seven planets for the D1 Lagna (docs/spec/functional.md §2; plan E10 item 2, D8).
 * W1 owner E10a.
 *
 * - The BPHS 34.19–44 per-Lagna table is normative (basis `bphs34-table`, the default); a cell the verse does not grade
 *   takes the derivation's verdict.
 * - The derivation from the general rules (BPHS 34.2–14, Laghu Pārāśarī) is always computed and recorded as the trace;
 *   under basis `derived` it gives the verdict.
 * - Flags, trace and the table-vs-derivation `conflict` do not depend on the basis.
 * - A record that rests on a disputed choice of the spec says so in its trace (`disputed Q4|Q6|Q14|Q15`, §2.7).
 * - A grade the verse itself qualifies by a condition on placement keeps its verdict and says so in its trace
 *   (`qualified 34.21 dependence`, Aries Jupiter; §2.4.3, Q16).
 *
 * The result depends on the Lagna sign and the basis only. Rahu and Ketu are not classified (BPHS 34.16).
 */
import type { FunctionalPlanet, FunctionalResult, FunctionalVerdict, PlanetId, SevenPlanetId, SignIndex, YogaSettings } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { SIGN_LORD } from '@shared/constants'
import { houseFrom } from '@shared/astro/houseFrom'
import { norm } from './math'
import type { BaseChart, ChartContext } from './chart'

/** `yogas.functional.basis` (D8). */
export type FunctionalBasis = YogaSettings['functional']['basis']

// ---------------------------------------------------------------------------------------------------
// §0 / §2.2 Houses ruled and house classes
// ---------------------------------------------------------------------------------------------------

/**
 * functional §2.2: the houses p rules from Lagna sign L (one lord per sign, §0), ascending; the house of sign s from L
 * is the shared GO6 count `houseFrom(s, L)` (functional §0; IR-SKY §5.4).
 */
export function housesRuled(L: SignIndex, p: SevenPlanetId): number[] {
  const out: number[] = []
  for (let s = 0; s < 12; s++) if (SIGN_LORD[s] === p) out.push(houseFrom(s, L))
  return out.sort((a, b) => a - b)
}

/** functional §2.2 static natural-benefic set of the kendrādhipatya rule (BPHS 34.10: Moon, Mercury, Jupiter, Venus). */
const KENDRA_BENEFICS: ReadonlySet<SevenPlanetId> = new Set<SevenPlanetId>(['Mo', 'Me', 'Ju', 'Ve'])

export type HouseClass = 'kona' | 'kendra-benefic' | 'kendra-malefic' | 'trishadaya' | 'sahacarya' | 'randhra'

/** functional §2.2 class token of house h (1..12) ruled by p. */
export function houseClass(h: number, p: SevenPlanetId): HouseClass {
  switch (h) {
    case 1:
    case 5:
    case 9:
      return 'kona'
    case 4:
    case 7:
    case 10:
      return KENDRA_BENEFICS.has(p) ? 'kendra-benefic' : 'kendra-malefic'
    case 3:
    case 6:
    case 11:
      return 'trishadaya'
    case 2:
    case 12:
      return 'sahacarya'
    case 8:
      return 'randhra'
    default:
      throw new RangeError(`functional §2.2: house ${h} is not 1..12`)
  }
}

// ---------------------------------------------------------------------------------------------------
// §2.3 Derivation rules
// ---------------------------------------------------------------------------------------------------

export type FunctionalRuleId =
  | '34.7-luminary-randhra'
  | '34.13-kendra-kona'
  | '34.6-randhra-kona'
  | '34.6-randhra-trimadaya'
  | '34.2-kona'
  | '34.4-trishadaya'
  | '34.10-kendradhipatya'
  | '34.2-kendra-krura'
  | '34.5-sahacarya'

/** The derivation's verdict is never `slightlyAuspicious` (§4 invariants). */
export type DerivedVerdict = Exclude<FunctionalVerdict, 'slightlyAuspicious'>

export interface Derivation {
  ruleId: FunctionalRuleId
  verdict: DerivedVerdict
}

const anyOf = (H: readonly number[], set: readonly number[]): boolean => H.some((h) => set.includes(h))

/** functional §2.3: rules R1–R9 in order; the first that matches decides. */
export function deriveFunctional(p: SevenPlanetId, H: readonly number[]): Derivation {
  const kendra = anyOf(H, [4, 7, 10])
  // R1: the Sun and Moon carry no 8th-lord blemish (34.7).
  if ((p === 'Su' || p === 'Mo') && H.length === 1 && H[0] === 8) return { ruleId: '34.7-luminary-randhra', verdict: 'neutral' }
  // R2: lord of a kendra and a trikoṇa (34.13); house 1 counts as neither here.
  if (kendra && anyOf(H, [5, 9])) return { ruleId: '34.13-kendra-kona', verdict: 'auspicious' }
  // R3 / R4: the 8th lord with a trikoṇa, or with the 3rd, 7th or 11th (34.6).
  if (H.includes(8) && anyOf(H, [1, 5, 9])) return { ruleId: '34.6-randhra-kona', verdict: 'auspicious' }
  if (H.includes(8) && anyOf(H, [3, 7, 11])) return { ruleId: '34.6-randhra-trimadaya', verdict: 'malefic' }
  // R5: trikoṇa lordship prevails (34.2–3).
  if (anyOf(H, [1, 5, 9])) return { ruleId: '34.2-kona', verdict: 'auspicious' }
  // R6: lords of 3, 6, 11 (34.4).
  if (anyOf(H, [3, 6, 11])) return { ruleId: '34.4-trishadaya', verdict: 'malefic' }
  // R7 / R8: kendra lordship of a natural benefic (34.10) or of a natural malefic (34.2, 34.14).
  if (kendra && KENDRA_BENEFICS.has(p)) return { ruleId: '34.10-kendradhipatya', verdict: 'malefic' }
  if (kendra) return { ruleId: '34.2-kendra-krura', verdict: 'neutral' }
  // R9: lord of the 2nd and/or 12th only: results by association (34.5).
  if (H.length > 0 && H.every((h) => h === 2 || h === 12)) return { ruleId: '34.5-sahacarya', verdict: 'neutral' }
  throw new Error(`functional §2.3: no derivation rule matched ${p} ruling houses ${H.join(',')} (internal error)`)
}

// ---------------------------------------------------------------------------------------------------
// §2.4 The normative table (BPHS 34.19–44) and the planets the verses name
// ---------------------------------------------------------------------------------------------------

export type TableCellKind = 'graded' | 'association' | 'yoga-named' | 'excluded' | 'silent'

/** One cell of §2.4.2: a graded verdict with the verse that grades it, or silent. */
export type TableCell =
  | { kind: Exclude<TableCellKind, 'silent'>; verdict: FunctionalVerdict; verse: number }
  | { kind: 'silent'; verdict: null; verse: null }

const pos = (verse: number): TableCell => ({ kind: 'graded', verdict: 'auspicious', verse })
const slight = (verse: number): TableCell => ({ kind: 'graded', verdict: 'slightlyAuspicious', verse })
const neu = (verse: number): TableCell => ({ kind: 'graded', verdict: 'neutral', verse })
const neg = (verse: number): TableCell => ({ kind: 'graded', verdict: 'malefic', verse })
const assoc = (verse: number): TableCell => ({ kind: 'association', verdict: 'neutral', verse })
const yoga = (verse: number): TableCell => ({ kind: 'yoga-named', verdict: 'auspicious', verse })
/** §2.4.1 / Q14: outside the list a verse closes with "eka eva" (Venus alone) and in neither of its lists: neutral. */
const excl = (verse: number): TableCell => ({ kind: 'excluded', verdict: 'neutral', verse })
const SILENT: TableCell = { kind: 'silent', verdict: null, verse: null }

type Row<T> = Readonly<Record<SevenPlanetId, T>>
const row = <T>(Su: T, Mo: T, Ma: T, Me: T, Ju: T, Ve: T, Sa: T): Row<T> => ({ Su, Mo, Ma, Me, Ju, Ve, Sa })

/** functional §2.4.2, index = Lagna sign (0 = Aries); columns Su..Sa. */
export const BPHS34_TABLE: readonly Row<TableCell>[] = [
  /* Ar 19–22 */ row(pos(20), SILENT, slight(19), neg(20), pos(20), neg(20), neg(20)),
  /* Ta 23–24 */ row(pos(23), neg(23), SILENT, slight(23), neg(23), neg(23), pos(23)),
  /* Ge 25–26 */ row(neg(25), assoc(26), neg(25), excl(25), neg(25), pos(25), excl(25)),
  /* Cn 27–28 */ row(assoc(28), pos(27), pos(27), neg(27), pos(27), neg(27), assoc(28)),
  /* Le 29–30 */ row(pos(29), assoc(30), pos(29), neg(29), pos(29), neg(29), neg(29)),
  /* Vi 31–32 */ row(assoc(32), neg(31), neg(31), pos(31), neg(31), pos(31), SILENT),
  /* Li 33–34 */ row(neg(33), yoga(33), neg(33), pos(33), neg(33), neu(34), pos(33)),
  /* Sc 35–36 */ row(yoga(35), pos(35), neu(36), neg(35), pos(35), neg(35), neg(35)),
  /* Sg 37–38 */ row(pos(37), excl(37), pos(37), yoga(37), neu(38), neg(37), excl(37)),
  /* Cp 39–40 */ row(neu(40), neg(39), neg(39), pos(39), neg(39), pos(39), SILENT),
  /* Aq 41–42 */ row(SILENT, neg(41), neg(41), neu(42), neg(41), pos(41), pos(41)),
  /* Pi 43–44 */ row(neg(43), pos(43), pos(43), neg(43), yoga(43), neg(43), neg(43)),
]

/** functional §2.7 line 4: the verses of each Lagna's passage, index = Lagna sign. */
export const BPHS34_VERSES: readonly (readonly [number, number])[] = [
  [19, 22], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32], [33, 34], [35, 36], [37, 38], [39, 40], [41, 42], [43, 44],
]

/** functional §2.4.3: rājayoga-/yoga-kārakas named in the verses (planet → verse), index = Lagna sign. */
export const RAJAYOGA_NAMED: readonly Readonly<Partial<Record<SevenPlanetId, number>>>[] = [
  /* Ar */ {},
  /* Ta */ { Sa: 23 },
  /* Ge */ {},
  /* Cn */ { Ma: 27 },
  /* Le */ {},
  /* Vi */ { Me: 31, Ve: 31 },
  /* Li */ { Mo: 33, Me: 33 },
  /* Sc */ { Su: 35, Mo: 35 },
  /* Sg */ { Su: 37, Me: 37 },
  /* Cp */ { Ve: 40 },
  /* Aq */ { Ve: 41 },
  /* Pi */ { Ma: 43, Ju: 43 },
]

/**
 * functional §2.7 / §5 Q14: the `excluded` cells that a recorded reading other than the derivation grades otherwise
 * (Ge Sa: Santhanam's notes 4 and 8, favourable; Sg Sa: PVR Table 30 and Raman, malefic); index = Lagna sign.
 */
export const EXCLUSION_DISPUTED: readonly (readonly SevenPlanetId[])[] = [[], [], ['Sa'], [], [], [], [], [], ['Sa'], [], [], []]

/** functional §2.4.3 qualifier of a named killer. */
export type KillerQualifier = 'stated' | 'conditional' | 'notIndependent'

export interface KillerNamed {
  verse: number
  qualifier: KillerQualifier
}

const killer = (verse: number, qualifier: KillerQualifier): KillerNamed => ({ verse, qualifier })

/** functional §2.4.3: killers (mārakas) named in the verses, with the verse's qualifier; index = Lagna sign. */
export const KILLERS_NAMED: readonly Readonly<Partial<Record<SevenPlanetId, KillerNamed>>>[] = [
  /* Ar */ { Me: killer(22, 'conditional'), Ve: killer(21, 'stated'), Sa: killer(22, 'conditional') },
  /* Ta */ { Mo: killer(24, 'stated'), Ma: killer(24, 'stated'), Ju: killer(24, 'stated'), Ve: killer(24, 'stated') },
  /* Ge */ { Mo: killer(26, 'conditional') },
  /* Cn */ { Su: killer(28, 'conditional'), Sa: killer(28, 'conditional') },
  /* Le */ { Mo: killer(30, 'conditional'), Sa: killer(30, 'conditional') },
  /* Vi */ { Ve: killer(32, 'stated') },
  /* Li */ { Su: killer(34, 'stated'), Ma: killer(34, 'stated'), Ju: killer(34, 'stated') },
  /* Sc */ { Me: killer(36, 'stated'), Ve: killer(36, 'stated'), Sa: killer(36, 'stated') },
  /* Sg */ { Ve: killer(38, 'stated'), Sa: killer(37, 'stated') },
  /* Cp */ { Mo: killer(39, 'stated'), Ma: killer(39, 'stated'), Ju: killer(39, 'stated'), Sa: killer(39, 'notIndependent') },
  /* Aq */ { Su: killer(42, 'stated'), Ma: killer(42, 'stated'), Ju: killer(42, 'stated') },
  /* Pi */ { Ma: killer(44, 'notIndependent'), Me: killer(44, 'stated'), Sa: killer(44, 'stated') },
]

/** functional §2.4.3 condition token of a graded planet whose grade the verse qualifies. */
export type GradeCondition = 'dependence'

export interface QualifiedNamed {
  verse: number
  condition: GradeCondition
}

/**
 * functional §2.4.3 / §5 Q16: graded planets whose grade the verse itself qualifies by a condition on placement, which
 * this spec does not test (the verdict is unchanged; the trace says so). Ar Ju, 34.21 "pāratantryeṇa jīvasya
 * pāpakarmāpi niścitam": with Jupiter dependent on (at the disposal of) a malefic, evil results too are certain.
 * Index = Lagna sign.
 */
export const QUALIFIED_NAMED: readonly Readonly<Partial<Record<SevenPlanetId, QualifiedNamed>>>[] = [
  /* Ar */ { Ju: { verse: 21, condition: 'dependence' } },
  /* Ta */ {},
  /* Ge */ {},
  /* Cn */ {},
  /* Le */ {},
  /* Vi */ {},
  /* Li */ {},
  /* Sc */ {},
  /* Sg */ {},
  /* Cp */ {},
  /* Aq */ {},
  /* Pi */ {},
]

// ---------------------------------------------------------------------------------------------------
// §2.5–2.7 Verdict, flags, trace
// ---------------------------------------------------------------------------------------------------

function checkLagna(L: SignIndex): void {
  if (!Number.isInteger(L) || L < 0 || L > 11) throw new RangeError(`functional: Lagna sign ${L} is not 0..11`)
}

function lagnaEntry<T>(table: readonly T[], L: SignIndex): T {
  const e = table[L]
  if (e === undefined) throw new RangeError(`functional: Lagna sign ${L} is not 0..11`)
  return e
}

/** functional §2.6: the bādhaka house of Lagna sign L (movable 11, fixed 9, dual 7). */
export function badhakaHouse(L: SignIndex): 11 | 9 | 7 {
  const q = L % 3
  return q === 0 ? 11 : q === 1 ? 9 : 7
}

/** functional §2.5–2.7: one planet's record for Lagna sign L under `basis`. */
export function functionalPlanet(L: SignIndex, p: SevenPlanetId, basis: FunctionalBasis): FunctionalPlanet {
  checkLagna(L)
  const H = housesRuled(L, p)
  const derived = deriveFunctional(p, H)
  const cell = lagnaEntry(BPHS34_TABLE, L)[p]
  const raja = lagnaEntry(RAJAYOGA_NAMED, L)[p]
  const named = lagnaEntry(KILLERS_NAMED, L)[p]
  const kendraHouses = H.filter((h) => h === 4 || h === 7 || h === 10)
  const badhaka = badhakaHouse(L)

  // §2.5
  const fromTable = basis === 'bphs34-table' && cell.kind !== 'silent'
  const verdict: FunctionalVerdict = fromTable ? cell.verdict : derived.verdict
  const ref = fromTable ? `BPHS 34.${cell.verse}` : `derived:${derived.ruleId}`
  const conflict = cell.kind !== 'silent' && cell.verdict !== derived.verdict

  // §2.6
  const flags: FunctionalPlanet['flags'] = {
    yogakaraka: kendraHouses.length > 0 && anyOf(H, [5, 9]),
    rajayogaKaraka: raja !== undefined,
    maraka: named !== undefined || H.includes(2) || H.includes(7),
    badhaka: H.includes(badhaka),
    kendradhipati: KENDRA_BENEFICS.has(p) && kendraHouses.length > 0 && !anyOf(H, [1, 5, 9]),
  }

  // §2.7
  const [v0, v1] = lagnaEntry(BPHS34_VERSES, L)
  const trace = [`houses ${H.join(',')}`, ...H.map((h) => `H${h} ${houseClass(h, p)}`), `derived ${derived.ruleId} ${derived.verdict}`]
  trace.push(cell.kind === 'silent' ? `table 34.${v0}-${v1} silent` : `table 34.${cell.verse} ${cell.kind} ${cell.verdict}`)
  // the verse's own condition on its grade (§2.4.3, Q16): first optional line; not a dispute line
  const qualified = lagnaEntry(QUALIFIED_NAMED, L)[p]
  if (qualified !== undefined) trace.push(`qualified 34.${qualified.verse} ${qualified.condition}`)
  if (flags.yogakaraka) trace.push(`yogakaraka ${H.join(',')}`)
  if (flags.kendradhipati) trace.push(`kendradhipati ${kendraHouses.join(',')}`)
  if (raja !== undefined) trace.push(`rajayoga 34.${raja}`)
  if (H.includes(2)) trace.push('maraka lord 2')
  if (H.includes(7)) trace.push('maraka lord 7')
  if (named !== undefined) trace.push(`maraka named 34.${named.verse} ${named.qualifier}`)
  if (flags.badhaka) trace.push(`badhaka ${badhaka}`)
  // §2.7 dispute lines, last, in Q order: a default that rests on a choice of the spec that a recorded reading contests.
  // Q4: the table's "auspicious" for a planet the verse names only as a yoga-giver (§5 Q4).
  if (cell.kind === 'yoga-named') trace.push('disputed Q4')
  // Q6: a Moon ruling a kendra. Its class, R7 and the kendradhipati flag rest on the static Moon of 34.10, which
  // the sources dispute (§5 Q6: PVR and Santhanam's note take a waning or weak Moon owning a kendra as neutral).
  const q6 = p === 'Mo' && kendraHouses.length > 0
  if (q6) trace.push('disputed Q6')
  // Q14: an `excluded` cell that a recorded reading grades otherwise (§5 Q14).
  if (cell.kind === 'excluded' && lagnaEntry(EXCLUSION_DISPUTED, L).includes(p)) trace.push('disputed Q14')
  // Q15: a silent cell (default = the derivation) whose other readings are not already under Q6 (§5 Q15).
  if (cell.kind === 'silent' && !q6) trace.push('disputed Q15')

  return { verdict, ref, housesRuled: H, flags, trace, conflict }
}

/** functional §2.1: the seven planets' records for Lagna sign L (0..11) under `basis`. */
export function functionalFor(L: SignIndex, basis: FunctionalBasis): FunctionalResult {
  checkLagna(L)
  const byPlanet: Partial<Record<PlanetId, FunctionalPlanet>> = {}
  for (const p of SEVEN_PLANET_IDS) byPlanet[p] = functionalPlanet(L, p, basis)
  return { lagnaSign: L, basis, byPlanet }
}

/**
 * `ChartResult.functional` (functional §2.1): always computed, from the D1 Lagna sign L = floor(norm360(λAsc) / 30)
 * and `yogas.functional.basis`.
 */
export function chartFunctional(ctx: ChartContext, _chart: BaseChart): FunctionalResult {
  return functionalFor(Math.floor(norm(ctx.lagna.lon) / 30), ctx.settings.yogas.functional.basis)
}
