/**
 * Dignities, relationships, aspects, combustion, graha yuddha (jaimini-misc §1–5; astro-core §7.2, §7.4), varga dignity
 * (vargas §1.5) and the `yuddha` settings unit. Unit file: types/dignity (W1 owner E7a).
 */
import type { PlanetId, SevenPlanetId, SignIndex, StarPlanetId, Twelve } from './core'

/** Engine dignity keys (display §2.5 `key` column; jaimini-misc §2.4 enum in camelCase). */
export type DignityKey =
  | 'exalted'
  | 'moolatrikona'
  | 'own'
  | 'greatFriend'
  | 'friend'
  | 'neutral'
  | 'enemy'
  | 'greatEnemy'
  | 'debilitated'
  | 'none'

export type NaturalRelation = 'friend' | 'neutral' | 'enemy'
export type TemporalRelation = 'friend' | 'enemy'
export type CompoundRelation = 'greatFriend' | 'friend' | 'neutral' | 'enemy' | 'greatEnemy'

/** Warning codes owned by the dignity unit. */
export type DignityWarningCode =
  | 'COMBUSTION_KALAMSHA_FALLBACK' // kalamsha undefined, longitude used (astro-core §7.2)
  | 'YUDDHA_FALLBACK' //             a war decided by a later step of the victor chain (astro-core §7.4.6)
  | 'YUDDHA_SAMAGAMA' //             a pair inside the orb that no rule can decide: samāgama, not a war (astro-core §7.4.6)

/** astro-core §7.4.1 `core.grahaYuddha.victorRule`: the first step of the victor chain (§7.4.4). */
export type YuddhaVictorRule = 'northernLatitude' | 'lesserLongitude' | 'higherLongitude' | 'brightness'

/** The step that decided a war (astro-core §7.4.5 `YuddhaPair.rule`). */
export type YuddhaDecidingRule = YuddhaVictorRule | 'venusAlwaysWins'

/** astro-core §7.4.1: the single graha-yuddha settings group. */
export interface GrahaYuddhaSettings {
  /** DEFAULT 1.0. A pair qualifies iff its longitude difference is strictly below this; 0 disables graha yuddha (Raman, Graha and Bhava Balas §76). */
  maxSeparationDeg: number
  /** DEFAULT 'northernLatitude'. `higherLongitude` has no located primary source (UNVERIFIED, warned). */
  victorRule: YuddhaVictorRule
  /** DEFAULT false (Burgess on SS 7.23). */
  venusAlwaysWins: boolean
  /** DEFAULT false. A qualifying pair with a combust member is not a war (no primary source; UNVERIFIED, warned). */
  excludeCombust: boolean
}

/**
 * Settings unit `yuddha` (src/shared/settings/yuddha.ts): `core.grahaYuddha` (astro-core §7.4.1) and the Yuddha bala
 * amount `strength.shadbala.yuddha.method` (strength §B3.6). The epoch-0 groups `jaimini.yuddha` and
 * `strength.shadbala.yuddha.{victor, venusAlwaysWins}` are REMOVED at defaults epoch 1 (astro-core §7.4.8).
 */
export interface YuddhaSettingsUnit {
  core: {
    grahaYuddha: GrahaYuddhaSettings
  }
  strength: {
    shadbala: {
      /** strength §B3.6: only the amount of Yuddha bala; who is at war and who wins come from `core.grahaYuddha`. */
      yuddha: {
        /** DEFAULT 'bphs'. */
        method: 'bphs' | 'ramanDiameter'
      }
    }
  }
}

export interface RelationshipsResult {
  /** natural[p][q] = p's natural view of q (BPHS 3.55; jaimini-misc §3.1). Diagonal absent. */
  natural: Record<SevenPlanetId, Partial<Record<SevenPlanetId, NaturalRelation>>>
  /** D1 whole-sign temporal relation (BPHS 3.56). Symmetric. */
  temporal: Record<SevenPlanetId, Partial<Record<SevenPlanetId, TemporalRelation>>>
  /** Panchadha (BPHS 3.57–58): compound[p][q] from natural[p][q] and temporal[p][q]. */
  compound: Record<SevenPlanetId, Partial<Record<SevenPlanetId, CompoundRelation>>>
}

/** A whole-sign graha drishti (jaimini-misc §4.1; display §9.2 contract `{from, toSign, grade}`). */
export interface GrahaAspect {
  from: PlanetId
  toSign: SignIndex
  /** House counted inclusively from the aspecting graha's sign (2..12). */
  houseFromPlanet: number
  /** BPHS 26.2–5 quarter grades; 1 = full (7th for all, special aspects of Ma/Ju/Sa, node per drishti.nodes). */
  grade: 0.25 | 0.5 | 0.75 | 1
}

export interface CombustionInfo {
  combust: boolean
  /** Distance from the Sun in degrees used for the test (longitude or kalamsha, astro-core §7.2). */
  distanceDeg: number
  /** Orb applied (strict `<`), or null for bodies that are never combust. */
  orbDeg: number | null
  measure: 'longitude' | 'kalamsha'
  /** True when kalamsha was undefined (|tan φ tan δ| > 1) and longitude was used instead. */
  fellBackToLongitude: boolean
  /**
   * SU3 (IR-SU §3): the orbs for direct and retrograde motion, in the unit of `measure`; equal when `useRetrogradeOrbs`
   * is off. Null for the Sun and the nodes, which have no orb (their `orbDeg` is null too).
   */
  orbs: { direct: number; retrograde: number } | null
}

/** One planetary war (astro-core §7.4.5). */
export interface YuddhaPair {
  /** `a` before `b` in STAR order (Ma, Me, Ju, Ve, Sa). */
  a: StarPlanetId
  b: StarPlanetId
  /** |signedDiff(λa, λb)| in degrees, unrounded (astro-core §7.4.3). */
  separationDeg: number
  /** Ecliptic latitudes βa, βb (the chart's frame, as `BodyPosition.lat`). */
  latA: number
  latB: number
  /** Apparent visual magnitudes (SE pheno_ut attribute 4); null only in pure calls without them. */
  magA: number | null
  magB: number | null
  winner: StarPlanetId
  /** {winner, loser} = {a, b}. */
  loser: StarPlanetId
  /** The step that decided; differs from `victorRule` (and from `venusAlwaysWins`) when a fallback step decided. */
  rule: YuddhaDecidingRule
}

/** A pair inside the graha-yuddha orb that is not a war (astro-core §7.4.5). */
export interface YuddhaExclusion {
  a: StarPlanetId
  b: StarPlanetId
  separationDeg: number
  /** `combust`: `excludeCombust` and a combust member; `samagama`: no rule of the chain could decide (BS 17.11). */
  reason: 'combust' | 'samagama'
  /** combustion[a].combust, combustion[b].combust (always filled). */
  combustA: boolean
  combustB: boolean
}

export interface DignityResult {
  /** Dignity label per graha (jaimini-misc §2.4); 'none' for nodes outside their dignity signs. */
  dignity: Record<PlanetId, DignityKey>
  /** Natural, temporal (D1) and compound relations of every ordered pair of the seven grahas (jaimini-misc §3). */
  relationships: RelationshipsResult
  grahaAspects: GrahaAspect[]
  /** Rasi drishti: signs aspected by each sign (jaimini-misc §5). */
  rasiAspects: Twelve<SignIndex[]>
  combustion: Record<PlanetId, CombustionInfo>
  /** Planetary wars, ordered by (a, b) in STAR order (astro-core §7.4.5). The only graha-yuddha detector's output. */
  yuddha: YuddhaPair[]
  /** Qualifying pairs that are not wars, in the same order (astro-core §7.4.5). */
  yuddhaExcluded: YuddhaExclusion[]
}

/**
 * vargas §1.5.1: a graha's dignity read in one varga sign (`vargaDignity`). Sign membership is sign level in every
 * varga; `partition` (the BPHS 3.51–54 degree ranges) exists in D1 only. The relations are to the varga sign's lord:
 * naisargika from BPHS 3.55, tatkalika from the natal D1 signs in every varga (vargas §1.5.3), compound from both.
 */
export interface VargaDignity {
  /** The varga sign is the graha's exaltation sign (nodes: per `jaimini.dignity.nodeScheme`). */
  inExaltSign: boolean
  /** The varga sign is the graha's debilitation sign (7th from exaltation). */
  inDebilSign: boolean
  /** The varga sign is the graha's moolatrikona sign (the whole sign). */
  inMtSign: boolean
  /** The varga sign is one of the graha's own signs. */
  inOwnSign: boolean
  /** Parashari lord of the varga sign (Sc → Ma, Aq → Sa); never a node. */
  lord: SevenPlanetId
  /** The graha's natural relation to `lord` (BPHS 3.55); null for nodes and when `lord` is the graha itself. */
  naisargika: NaturalRelation | null
  /** Temporal relation to `lord` from the D1 signs (BPHS 3.56); null for nodes and when `lord` is the graha itself. */
  tatkalika: TemporalRelation | null
  /** Panchadha of the two (BPHS 3.57–58); null when either is null. */
  compound: CompoundRelation | null
  /**
   * D1 only, seven grahas only: the jaimini-misc §2.4 label at the natal longitude when it is exalted, moolatrikona or
   * own (e.g. the Moon in Taurus before / after 3°); null otherwise, for nodes and in every other varga.
   */
  partition: 'exalted' | 'moolatrikona' | 'own' | null
  /**
   * The label to show (vargas §1.5.2): `partition`, else debilitated, exalted, moolatrikona, own, then `none` for nodes,
   * then the relation (`compound`, or `naisargika` under `relationshipMode = naisargika`). In D1 it equals
   * `DignityResult.dignity`.
   */
  display: DignityKey
}
