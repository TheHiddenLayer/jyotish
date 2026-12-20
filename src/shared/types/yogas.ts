/**
 * Natural natures, functional natures and yogas (plan E10), and the `yogas` settings unit. Unit file: types/yogas
 * (W1 owner E10b; the natures and functional contracts are used by E10a).
 */
import type { PlanetId, SignIndex } from './core'

/** Settings unit `yogas` (src/shared/settings/yogas.ts). */
export interface YogaSettings {
  /** The yoga catalog in force; `core@1` is the only one (plan E10 item 3). */
  catalog: 'core@1'
  /** DEFAULT 'bphs-36.3' (D7); 'moon-kendra' is the named variant. */
  gajakesari: 'bphs-36.3' | 'moon-kendra'
  /** DEFAULT 'bphs-37.11' (D7); 'bj-13.3' (Brihat Jataka, 2nd/12th from the Moon) is the named variant. */
  kemadruma: 'bphs-37.11' | 'bj-13.3'
  functional: {
    /** DEFAULT 'bphs34-table' (D8): the BPHS ch. 34 per-Lagna table is normative; 'derived' uses the general rules. */
    basis: 'bphs34-table' | 'derived'
  }
}

/** Settings unit `yogas`: its fragment of CalcSettings. */
export interface YogaSettingsUnit {
  yogas: YogaSettings
}

/** Warning codes owned by the yogas unit. */
export type YogasWarningCode =
  | 'NATURE_TIE_BREAK' //             info, UNVERIFIED: Mercury's nature was decided by the `nearest` tie-break (D13)

export type NaturalNature = 'benefic' | 'malefic'

/** `chartNatures(lons, settings)` per graha (plan E10 item 1): always computed, polar charts included. */
export interface PlanetNature {
  nature: NaturalNature
  ruleId: string
  basis: {
    /** Grahas sharing the sign that decided the nature (Mercury), else empty. */
    coTenants: PlanetId[]
    tieBreakUsed: boolean
  }
}

export interface NaturesResult {
  byPlanet: Record<PlanetId, PlanetNature>
}

/** Graded functional verdict of BPHS ch. 34 (D8). */
export type FunctionalVerdict = 'auspicious' | 'slightlyAuspicious' | 'neutral' | 'malefic'

export interface FunctionalPlanet {
  verdict: FunctionalVerdict
  /** Verse of the per-Lagna table (e.g. "BPHS 34.33"), or the derivation rule under `basis = 'derived'`. */
  ref: string
  /** Houses (1..12) the graha rules from the Lagna. */
  housesRuled: number[]
  flags: {
    /** Derived: lord of a kendra and a trikona. */
    yogakaraka: boolean
    /** As named in the verse. */
    rajayogaKaraka: boolean
    /** As named in the verse, plus the 2nd and 7th lords. */
    maraka: boolean
    /** 11th, 9th or 7th lord for movable, fixed or dual Lagnas. */
    badhaka: boolean
    kendradhipati: boolean
  }
  /** The derivation from general principles (BPHS 34.2–7, 14; Laghu Parashari), shown as the verdict's reason. */
  trace: string[]
  /** True when the table and the derivation disagree (e.g. Venus for Taurus Lagna). */
  conflict: boolean
}

export interface FunctionalResult {
  lagnaSign: SignIndex
  basis: YogaSettings['functional']['basis']
  byPlanet: Partial<Record<PlanetId, FunctionalPlanet>>
}

/**
 * The value of one yoga fact (yogas §2): a house number 1..12 or a SignIndex, a dignity key, a nature, a PlanetId, a
 * boolean, a list of PlanetId (CANON order) or of house numbers (ascending), or `null` when the fact is not evaluable
 * (yogas §2, §3.15: a body counted from itself, or an undefined graha).
 */
export type YogaFactValue = string | number | boolean | null | string[] | number[]

/**
 * One evaluated condition of a yoga rule (yogas §3.0 normal form): conditions with the same `group` are OR-ed, groups
 * are AND-ed. Every condition is evaluated; a `null` value never passes. No score and no prose (plan E10 item 3).
 */
export interface YogaCondition {
  /** Condition id within its rule, e.g. 'kendraFromMoon' (yogas §3.3–3.16). */
  id: string
  group: string
  /** The fact read, in the yogas §2 grammar, e.g. 'houseFrom(Ju,Mo)'. */
  factKey: string
  value: YogaFactValue
  pass: boolean
  /**
   * YO1 (IR-YO §2): what the condition refers to, so a figure can draw it: the grahas, houses and signs it names, the
   * point it counts from, the count, the graha's role, and whether it is a veto. `signs` are rāśi (D1) signs for role
   * `dignity` and navāṃśa (D9) signs for role `navamsha` (IR-YO §2.2), so a D1 chart never marks a `navamsha` ref's
   * signs. YO1 and YO3 are set by the engine on every condition of every item, cancellations included; the yogas-ext
   * dump refuses a condition without them.
   */
  refs?: { grahas: PlanetId[]; houses: number[]; signs: number[]; from: PlanetId | 'As' | null; count: number | null; role: string | null; veto: boolean }
  /** YO3 (IR-YO §4.1): the condition in words (yogas §2 grammar). */
  label?: string
  /** YO3 (IR-YO §4.2): the evaluated fact in words, e.g. 'Jupiter in house 10 from the Moon'. */
  fact?: string
  /**
   * S2 R16 (IR-YO §4.4): present exactly when the item's `applicable` is 'undetermined': true when the condition's
   * `fact`, built from the working moment's fact key, differs between two alternatives of the unknown-time window
   * (IR-YO §4.4), which includes every change of `value` and is conservative where yogas §4.1's alternatives are; with
   * no window, true for every field except the two fields of a null-valued condition and the `passVaries` of a test
   * `always`. Decided over the alternatives, never by sampling.
   */
  valueVaries?: boolean
  /** S2 R16 (IR-YO §11 R5): as `valueVaries`, for `pass`. */
  passVaries?: boolean
}

/** A cancellation or modifier rule (yogas §3.0): listed separately, never folded into `present`. */
export interface YogaRuleCheck {
  ruleId: string
  /** Every group of `conditions` has a passing condition. */
  applies: boolean
  /** S2 R16 (IR-YO §11 R5): as `YogaCondition.valueVaries`, for `applies`. */
  appliesVaries?: boolean
  conditions: YogaCondition[]
}

/** yogas §4: why an item's applicability is undetermined. */
export type YogaApplicabilityReason = 'birth-time-unknown' | 'positions-vary-in-window'

/** One yoga instance of the catalog (yogas §3.1). */
export interface YogaResultItem {
  /** Unique instance key (yogas §5.2): the id, or 'raja:A-B', 'dhana:A-B', 'parivartana:A-B', 'neechabhanga:P'. */
  key: string
  /** Catalog id (yogas §3.2), e.g. 'mahapurusha.hamsa', 'parivartana.khala'. */
  id: string
  catalog: YogaSettings['catalog']
  /** The rule in force, e.g. 'bphs-36.3' (yogas §3.2; Gajakesari and Kemadruma follow the setting). */
  ruleVariant: string
  present: boolean
  /** 'undetermined' when the birth time is unknown (yogas §4). */
  applicable: boolean | 'undetermined'
  /** Absent when `applicable` is true (yogas §4). */
  applicabilityReason?: YogaApplicabilityReason
  /**
   * yogas §4.1, present exactly when `applicable` is 'undetermined': true when the item's outcome (absent, or present
   * with its `id` and whether a listed cancellation applies) differs at some instant of the unknown-time window, false
   * when it is the same at every instant. Decided per segment between consecutive changes of the facts it reads.
   */
  presenceVaries?: boolean
  /** yogas §4.1, present exactly when `applicable` is 'undetermined': true when `participants` differs at some instant. */
  participantsVary?: boolean
  /** Minor yogas (Budhāditya) are excluded from `presentCount`. */
  minor: boolean
  /** The grahas filling the rule's roles, in CANON order; `[]` when not present. */
  participants: PlanetId[]
  conditions: YogaCondition[]
  /** Always evaluated, in the order of the spec; never change `present`. */
  cancellations: YogaRuleCheck[]
  /** Always `[]` in core@1 (no grading, yogas §11 Q14). */
  modifiers: YogaRuleCheck[]
  /** What the rule implements (yogas §3.2); a project rule is named as such, with the verse that supports it in part. */
  source: { text: string; ref: string }
  /**
   * `unverified:<component>` markers (NS R34; yogas §5.4): 'unverified:yogas.dhana.pairTable' on every Dhana item,
   * 'unverified:yogas.neechabhanga.f' on a neecha-bhanga item whose condition f passes. `[]` otherwise.
   */
  flags: YogaFlag[]
  /** YO2 (IR-YO §3.1): the figure family's template id for this catalog id; set by the engine on every item. */
  figure?: { template: string }
}

/** yogas §5.4: the flags of `core@1`. */
export type YogaFlag = 'unverified:yogas.dhana.pairTable' | 'unverified:yogas.neechabhanga.f'

export interface YogasResult {
  catalog: YogaSettings['catalog']
  /**
   * Items present, applicable, not minor and with no applying cancellation (yogas §5.3). `null` when the birth time
   * is unknown: the items that read the Lagna are then 'undetermined' (yogas §4), so no count is stated.
   */
  presentCount: number | null
  /** In yogas §5.1 order. */
  yogas: YogaResultItem[]
}
