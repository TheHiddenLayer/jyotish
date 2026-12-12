/**
 * Kuja dosha and Aṣṭakūṭa matching (spec docs/spec/compatibility.md §7) and the `matching` settings unit. Unit file:
 * types/matching (W1 owner E11).
 */
import type { NakshatraIndex, PointId, SevenPlanetId, SignIndex } from './core'
import type { ChartWarning } from './warnings'

/** Kuja reference points: Lagna, Moon, Venus (compatibility §4.3). */
export type KujaReference = Extract<PointId, 'As' | 'Mo' | 'Ve'>

/** Kuja cancellation catalog values, in catalog order (compatibility §4.4). */
export type KujaCancellationValue =
  | 'houseSign'
  | 'leoAquarius'
  | 'ownExalt'
  | 'yutiJupiterMoon'
  | 'jupiterMercury'
  | 'cancerLeo'
  | 'parijata'
  | 'pisAqMc'

/** Nāḍī doṣa exceptions of MC 6.37 (compatibility §3.1). */
export type NadiExceptionValue = 'rashiAikya' | 'nakshatraAikya' | 'padaBheda'

/** Bhakūṭa doṣa exceptions of MC 6.32 and its commentary (compatibility §3.2). */
export type BhakootExceptionValue =
  | 'ekadhipatya'
  | 'rashishaMaitri'
  | 'amsheshaMaitri'
  | 'amsheshaBalaMaitri'
  | 'taraShuddhi'
  | 'rashiVashya'
  | 'mitraShadashtaka'
  | 'shubhaDvirdvadasha'

/** Gaṇa doṣa exceptions (compatibility §3.3). */
export type GanaExceptionValue = 'lordsMaitri' | 'garga' | 'rashiAikya'

/** Settings unit `matching` (src/shared/settings/matching.ts; compatibility §0.4). Arrays are sets (catalog order out). */
export interface MatchingSettings {
  kuja: {
    /**
     * House set (compatibility §4.1, D12): `lagneVyaye` {1,4,7,8,12} (DEFAULT), `dhaneVyaye` {2,4,7,8,12}, `union`
     * {1,2,4,7,8,12}. Sources: the "lagne vyaye…" / "dhane vyaye…" verses, not BPHS.
     */
    houseSet: 'lagneVyaye' | 'dhaneVyaye' | 'union'
    /** Counting basis (compatibility §4.2): DEFAULT 'wholeSign'; 'chalit' counts in the bhāva chalit. */
    houseBasis: 'wholeSign' | 'chalit'
    /** DEFAULT ['As', 'Mo', 'Ve']; at least one (compatibility §4.3). */
    references: KujaReference[]
    /** Enabled cancellations (compatibility §4.4); DEFAULT the first five of the catalog. */
    cancellations: KujaCancellationValue[]
  }
  ashtakoota: {
    /** Points for equal varṇas (compatibility §2.1): DEFAULT 'full' (1), 'half' (½; "some give half", DM). */
    varnaSame: 'full' | 'half'
    /** Tārā counting (compatibility §2.3): DEFAULT 'both' (MC 6.24), 'brideToGroom' (Kaśyapa). */
    taraDirection: 'both' | 'brideToGroom'
    /** Gaṇa table (compatibility §2.6): DEFAULT 'pitambara', 'daivajnaManohara', 'transposed'. */
    ganaTable: 'pitambara' | 'daivajnaManohara' | 'transposed'
  }
  doshas: {
    /** Enabled nāḍī exceptions (compatibility §3.1); DEFAULT all three. */
    nadiExceptions: NadiExceptionValue[]
    /** Enabled bhakūṭa exceptions (compatibility §3.2); DEFAULT all eight. */
    bhakootExceptions: BhakootExceptionValue[]
    /** Enabled gaṇa exceptions (compatibility §3.3); DEFAULT all three. */
    ganaExceptions: GanaExceptionValue[]
  }
}

/** Settings unit `matching`: its fragment of CalcSettings. */
export interface MatchingSettingsUnit {
  matching: MatchingSettings
}

/** Warning codes owned by the matching unit (compatibility §5). */
export type MatchingWarningCode =
  | 'MATCH_NEAR_BOUNDARY' //          a known-time partner's Moon within 10′ of a sign, nakṣatra or vaśya half-sign boundary (§5.1)
  | 'MATCH_TIME_UNKNOWN' //           a partner's birth time is unknown: the kūṭas use the working moment's Moon; Kuja is assessed over the day (§5.2)

/** One Kuja cancellation rule (compatibility §4.4), shown as "variant (source: …)" (VER-010). */
export interface KujaCancellation {
  ruleId: string
  /** Canonical source string, emitted verbatim. */
  source: string
  /** `references.length > 0`. */
  applies: boolean
  /**
   * The references whose `cancelledBy` lists this rule (As, Mo, Ve order): it holds whenever Mars is in the set from
   * them. With an unknown birth time that includes "whatever the house" for an unassessed reference (§4.5).
   */
  references: KujaReference[]
  /**
   * How much of the birth day the rule holds (compatibility §4.5, Wave 2A close): `'always'` = `applies` (it cancels
   * Kuja from `references` whenever Mars is in the set from them); `'never'` = it holds in no possibility with Mars in
   * the set from any reference, a certain "does not apply"; `'sometimes'` = it holds in some but cancels from no
   * reference all day. A known birth time gives `'always'` or `'never'`. Required (Wave 2A close): every producer, the
   * renderer's mock engine included, says it.
   */
  holds: KujaCancellationExtent
}

/** compatibility §4.5 `holds`. */
export type KujaCancellationExtent = 'always' | 'sometimes' | 'never'

/**
 * Mars counted from one reference point (compatibility §4.2, §4.5), over the possibilities of the birth day (§4.3):
 * one possibility for a known birth time. With the time unknown, show a `null` as "undetermined", never as "no".
 */
export interface KujaReferenceResult {
  /**
   * Mars's house from the reference, ascending: one house for a known birth time; with the time unknown, every house
   * it takes over the day (all twelve for a reference of `unavailable`).
   */
  houses: number[]
  /** In the set: true for every house of `houses`, false for none, null (undetermined) otherwise. */
  inSet: boolean | null
  /**
   * Rule IDs (catalog order) of the enabled cancellations that hold in every possibility with Mars in the set from
   * here; empty when `inSet` is false.
   */
  cancelledBy: string[]
  /**
   * In every possibility with Mars in the set from here some enabled cancellation holds (true), in none (false; also
   * when `inSet` is false), or in some (null). A known birth time gives `cancelledBy.length > 0`.
   */
  cancelled: boolean | null
}

/** Natal Kuja dosha (compatibility §4.5). There is deliberately no single yes/no "Manglik" field. */
export interface KujaResult {
  houseSet: MatchingSettings['kuja']['houseSet']
  houseBasis: MatchingSettings['kuja']['houseBasis']
  /** The house set, ascending, e.g. [1, 4, 7, 8, 12]. */
  houses: number[]
  /** Configured references, in As, Mo, Ve order. */
  references: KujaReference[]
  /**
   * Configured references that need the birth time (§4.3): the Lagna (whole sign) or every reference (bhāva chalit)
   * when it is unknown. Not assessed, never "not in set"; each still has its `byReference` entry (all twelve houses).
   */
  unavailable: KujaReference[]
  /** Every configured reference. */
  byReference: Partial<Record<KujaReference, KujaReferenceResult>>
  /** One entry per enabled cancellation, in catalog order. */
  cancellations: KujaCancellation[]
}

/** The eight kūṭas, in the 1..8 point order of MC 6.21. */
export type KootaName = 'varna' | 'vashya' | 'tara' | 'yoni' | 'grahaMaitri' | 'gana' | 'bhakoot' | 'nadi'

export type Varna = 'Brahmin' | 'Kshatriya' | 'Vaishya' | 'Shudra'
export type VashyaClass = 'Chatushpada' | 'Manava' | 'Jalachara' | 'Vanachara' | 'Keeta'
export type Yoni =
  | 'Horse'
  | 'Elephant'
  | 'Sheep'
  | 'Serpent'
  | 'Dog'
  | 'Cat'
  | 'Rat'
  | 'Cow'
  | 'Buffalo'
  | 'Tiger'
  | 'Deer'
  | 'Monkey'
  | 'Mongoose'
  | 'Lion'
export type Gana = 'Deva' | 'Manushya' | 'Rakshasa'
export type Nadi = 'Adi' | 'Madhya' | 'Antya'

/** The Moon of one partner, as every kūṭa reads it (compatibility §1). */
export interface MoonProfile {
  /** Sidereal Moon longitude, [0, 360). */
  lon: number
  sign: SignIndex
  nakshatra: NakshatraIndex
  /** 1..4 */
  pada: number
  navamsaSign: SignIndex
  /** Moon-sign lord (rāśīśa). */
  signLord: SevenPlanetId
  /** Navāṃśa lord (aṃśeśa). */
  navamsaLord: SevenPlanetId
  varna: Varna
  vashya: VashyaClass
  yoni: Yoni
  gana: Gana
  nadi: Nadi
  /**
   * compatibility §5.2.1: present exactly when this partner's birth time is unknown; each field true iff the Moon takes
   * more than one value of it during the birth day (vaśya over its 15° division of Sagittarius and Capricorn). Absent
   * for a known birth time (every field is then the birth's).
   */
  open?: MoonProfileOpen
}

/** compatibility §5.2.1 `MoonProfile.open`: which profile fields the unknown birth day changes. */
export interface MoonProfileOpen {
  sign: boolean
  nakshatra: boolean
  pada: boolean
  navamsaSign: boolean
  signLord: boolean
  navamsaLord: boolean
  varna: boolean
  vashya: boolean
  yoni: boolean
  gana: boolean
  nadi: boolean
}

/** One kūṭa of a match (`MatchResult.kootas`; compatibility §2, §5.2.1, §7). */
export interface KootaScore {
  max: number
  /** A multiple of 0.5 in [0, max]. */
  points: number
  /** Plain-ASCII basis, bride first, e.g. "Shudra/Brahmin", "3/8", "Me/Ma N/E". */
  basis: string
  ruleId: string
  /**
   * compatibility §5.2.1: some instant of an unknown birth day (of both days when both are unknown) gives other
   * `points`; false for two known birth times. Required (Wave 2A close, ruling W8): a producer that omits it does
   * not compile, so a varying score is never shown as a plain fact.
   */
  varies: boolean
}

/**
 * One kūṭa at one pair of Moons: what `ashtakoota(bride, groom, settings)` returns (compatibility §2). Whether the
 * birth day changes it is a property of the match, not of one pair (`KootaScore.varies`, §5.2.1).
 */
export type KootaPoints = Omit<KootaScore, 'varies'>

/** The three doṣas read from the two Moons (compatibility §3.1–§3.3), in `MatchResult.doshas` order. */
export type MoonDoshaId = 'DOSHA-NADI' | 'DOSHA-BHAKOOT' | 'DOSHA-GANA'

/** The two exceptions of the Kuja doṣa at the match level (compatibility §3.4). */
export type KujaExceptionId = 'KUJA-X-SAMYA' | 'KUJA-X-NATAL-CANCELLED'

/**
 * An exception of a Moon-read doṣa (compatibility §3.1–§3.3), shown as "variant (source: …)". It never changes
 * `present` or a score.
 */
export interface MoonDoshaException {
  ruleId: string
  source: string
  /** Whether the exception applies: always definite at one pair of Moons. */
  applies: boolean
  /**
   * compatibility §5.2.1: over the possibilities of the birth day(s) in which the doṣa is present, `applies` takes
   * more than one value. False for two known birth times. Required (Wave 2A close, ruling W8).
   */
  varies: boolean
}

/** An exception of the Kuja doṣa (compatibility §3.4), shown as "variant (source: …)". */
export interface KujaException {
  ruleId: KujaExceptionId
  source: string
  /**
   * Whether the exception applies. `null` = undetermined: a partner's birth time is unknown and some possibility of
   * that day (§4.3) would change the answer; a definite value wherever none would. Show null as "undetermined", never
   * as "no".
   */
  applies: boolean | null
  /** Never set: the `null` of `applies` already says what the day leaves open (§5.2.1). */
  varies?: undefined
}

/** A doṣa exception (compatibility §3, §7): a Moon-read doṣa's, or one of the two of the Kuja doṣa. */
export type MatchException = MoonDoshaException | KujaException

/** A Moon-read doṣa (compatibility §3.1–§3.3): listed separately, never folded into the total. */
export interface MoonDosha {
  ruleId: MoonDoshaId
  /** Always definite at one pair of Moons. */
  present: boolean
  /** Plain ASCII, bride first (the kūṭa's basis). */
  basis: string
  /** Every enabled exception, catalog order, when `present` is true; empty when it is false. */
  exceptions: MoonDoshaException[]
  /**
   * compatibility §5.2.1: `present` takes more than one value over the possibilities of the birth day(s). False for
   * two known birth times. Required (Wave 2A close, ruling W8).
   */
  varies: boolean
}

/** The Kuja doṣa at the match level (compatibility §3.4): listed separately, never folded into the total. */
export interface KujaDosha {
  ruleId: 'DOSHA-KUJA'
  /**
   * `null` = undetermined: neither partner certainly has the doṣa and a partner's unknown birth time leaves it open
   * (has(P) null, §3.4). Show null as "undetermined", never as "absent".
   */
  present: boolean | null
  /** Plain ASCII, bride first: per partner the references with `inSet` true, and those with `inSet` null marked "?", or "-" (§3.4). */
  basis: string
  /** KUJA-X-SAMYA and KUJA-X-NATAL-CANCELLED when `present` is true or null; empty when it is false. */
  exceptions: KujaException[]
  /** Never set: the `null` of `present` already says what the day leaves open (§5.2.1). */
  varies?: undefined
}

/** A doṣa of a match (compatibility §3, §7), discriminated by `ruleId`. */
export type MatchDosha = MoonDosha | KujaDosha

/**
 * A Moon-read doṣa at one pair of Moons: what `nadiDosha`, `bhakootDosha` and `ganaDosha` return (compatibility
 * §3.1–§3.3). Whether the birth day changes it is a property of the match (`MoonDosha.varies`, §5.2.1).
 */
export type MoonDoshaAtMoons = Omit<MoonDosha, 'varies' | 'exceptions'> & { exceptions: Omit<MoonDoshaException, 'varies'>[] }

export interface MatchResult {
  profiles: { bride: MoonProfile; groom: MoonProfile }
  /** Key order = KootaName order. */
  kootas: Record<KootaName, KootaScore>
  /** Exact sum of the eight `points`. */
  total: number
  /** compatibility §5.2.1: `total` takes more than one value over the birth day(s); false for two known times. */
  totalVaries: boolean
  max: 36
  /** True until the tables and exception lists pass VER-011: the total is then labelled partial (§2.9). */
  partial: boolean
  /**
   * 18 of 36 is a convention (§2.9); doṣas never change it. `meetsVaries` (§5.2.1): `meets` takes more than one value
   * over the birth day(s) (the total can vary while every value meets 18); false for two known times.
   */
  threshold: { value: 18; meets: boolean; meetsVaries: boolean }
  /** DOSHA-NADI, DOSHA-BHAKOOT, DOSHA-GANA, DOSHA-KUJA, in that order. */
  doshas: MatchDosha[]
  /**
   * Natal Kuja of each partner, from the same assessment as DOSHA-KUJA (§6): the chart's stored facts (longitudes,
   * Lagna, bhāvas, `unknownTime`, as computed under the chart's own settings) assessed under the match's
   * `settings.matching.kuja`. Equals the chart's `kuja` whenever the chart's `settings.matching.kuja` equals the
   * match's (always through IPC, which computes both charts under the request's settings).
   */
  kuja: { bride: KujaResult; groom: KujaResult }
  /** compatibility §5: the bride's, then the groom's; per partner TIME_UNKNOWN (birth time unknown) or else NEAR_BOUNDARY (when it fires). */
  warnings: ChartWarning[]
}
