/**
 * Special points and argalā (spec docs/spec/points.md) and the `points` settings unit. Unit file: types/points
 * (W1 owner E9). Every field is computed for every chart (no sunrise, no polar limitation; points §8).
 */
import type { HouseNumber, NakshatraIndex, PlanetId, PointId, SevenPlanetId, SignIndex } from './core'
import type { NodeType } from './positions'

/** Settings unit `points` (src/shared/settings/points.ts; spec points §0.4). */
export interface PointsSettings {
  /** DEFAULT 'plus186d40' (Avayogī point = Yogī point + 186°40′, JHora); 'sixthNakshatra' is the named variant (points §3.3). */
  avayogi: 'plus186d40' | 'sixthNakshatra'
  argala: {
    /** DEFAULT false. true: argalā at a sign holding Ketu is counted anti-zodiacally (points §7.4; PVR, JUS 1.1.10). */
    ketuReversal: boolean
    /**
     * DEFAULT false. Takes effect only with `ketuReversal`: a sign holding Rahu is reversed too (points §7.4; BPHS 31).
     * With `ketuReversal` false it changes nothing, so "Rahu only" never arises.
     */
    rahuReversal: boolean
    /** DEFAULT 'none' (the only value): counts decide and a tie is reported as a tie, strength not compared (points §7.5). */
    tieBreak: 'none'
  }
}

/** Settings unit `points`: its fragment of CalcSettings. */
export interface PointsSettingsUnit {
  points: PointsSettings
}

// ---------------------------------------------------------------------------------------------------
// Special points (points §1–§6)
// ---------------------------------------------------------------------------------------------------

/** One ninth sign of the Indu Lagna derivation (points §1.4). */
export interface InduNinth {
  /** The 9th sign (from the Lagna or from the Moon). */
  sign: SignIndex
  /** Its single Parāśarī lord (never a node). */
  lord: SevenPlanetId
  /** The lord's kalā (Su 30, Mo 16, Ma 6, Me 8, Ju 10, Ve 12, Sa 1). */
  kala: number
}

/** Indu Lagna (points §1). */
export interface InduLagna {
  /** The r-th sign from the Moon's sign, the Moon's sign counted as the 1st. */
  sign: SignIndex
  /** `30·sign + the Moon's degree in its sign`: the JHora convention (`degreeRule`); the classical rule gives a sign only. */
  lon: number
  ruleId: 'points.indu.kala'
  degreeRule: 'points.indu.moonDegree'
  derivation: {
    ninthFromLagna: InduNinth
    ninthFromMoon: InduNinth
    /** Sum of the two kalās, 2..60. */
    k: number
    /** k mod 12, with 0 counted as 12: 1..12. */
    r: number
  }
}

/** Bhṛgu Bindu (points §2). */
export interface BhriguBindu {
  sign: SignIndex
  /** norm(λRa + arc/2). */
  lon: number
  ruleId: 'points.bhriguBindu.forwardArc'
  /** Forward (zodiacal) arc from Rahu to the Moon, [0, 360). */
  arc: number
  /** The chart's Rahu (`core.nodes.type`). */
  nodeType: NodeType
}

/** Yogī point, Yogī graha and Duplicate Yogī (points §3.1, §3.2). */
export interface YogiPoint {
  sign: SignIndex
  /** norm(λSu + λMo + 93°20′). */
  lon: number
  nakshatra: NakshatraIndex
  /** Nakshatra lord of the Yogī point. */
  yogiPlanet: PlanetId
  /** Single lord of the sign holding the Yogī point (Sahayogī). */
  duplicateYogi: SevenPlanetId
  ruleId: 'points.yogi.plus93d20'
}

/** Avayogī (points §3.3). Both rules give the same graha; only `plus186d40` defines a point. */
export interface AvayogiPoint {
  /** Sign of the Avayogī point; null under `sixthNakshatra` (a nakshatra may span two signs). */
  sign: SignIndex | null
  /** norm(Yogī + 186°40′); null under `sixthNakshatra` (no point). */
  lon: number | null
  /** Nakshatra of the point (`plus186d40`), or the 6th from the Yogī nakshatra counted inclusively (`sixthNakshatra`). */
  nakshatra: NakshatraIndex
  avayogiPlanet: PlanetId
  ruleId: 'points.avayogi.plus186d40' | 'points.avayogi.sixthNakshatra'
}

/** Bīja (Su + Ve + Ju) or Kṣetra (Mo + Ma + Ju) sphuṭa (points §4). */
export interface Sphuta {
  sign: SignIndex
  lon: number
  ruleId: 'points.sphuta.beeja' | 'points.sphuta.kshetra'
}

/** A sign with its single lord. */
export interface SignWithLord {
  sign: SignIndex
  lord: SevenPlanetId
}

/** 64th navāṃśa and 22nd drekkāṇa from one reference point (points §5), on the Parāśarī D9 and D3. */
export interface KharaPoints {
  /** (D9 sign + 3) mod 12. */
  navamsa64: SignWithLord
  /** (Parāśarī D3 sign + 7) mod 12, whatever `vargas.d3.method` is. */
  drekkana22: SignWithLord
}

/** Results of `specialPoints.ts` (`ChartResult.points`, points §8). */
export interface PointsResult {
  indu: InduLagna
  bhriguBindu: BhriguBindu
  yogi: YogiPoint
  avayogi: AvayogiPoint
  beeja: Sphuta & { ruleId: 'points.sphuta.beeja' }
  kshetra: Sphuta & { ruleId: 'points.sphuta.kshetra' }
  /** From the Lagna and from the Moon only. */
  khara: { ruleId: 'points.khara.parashari'; As: KharaPoints; Mo: KharaPoints }
  /** Puṣkara navāṃśa (rule `points.pushkara.navamsa`) for the Lagna and the nine grahas, keyed in POINT_IDS order. */
  pushkara: Record<PointId, boolean>
}

// ---------------------------------------------------------------------------------------------------
// Argalā (points §7)
// ---------------------------------------------------------------------------------------------------

/** Reference of an argalā table: whole-sign house 1..12 from the Lagna, or the Ārūḍha Lagna. */
export type ArgalaReference = HouseNumber | 'AL'

export type ArgalaRuleId = 'points.argala.primary' | 'points.argala.secondary' | 'points.argala.vipareeta'

/**
 * Outcome by count (points §7.5): 'none' no giver (even with obstructors); 'argala' givers and no or fewer obstructors;
 * 'tie' equal counts (strength not compared); 'obstructed' more obstructors.
 */
export type ArgalaOutcome = 'argala' | 'obstructed' | 'tie' | 'none'

/** Effective node reversal from the two settings (points §7.4): off, Ketu's sign, or either node's sign. */
export type ArgalaReversal = 'none' | 'ketu' | 'nodes'

/** One argalā pair at a reference (points §7.2, §7.3). */
export interface ArgalaEntry {
  /** Houses counted from the reference: [argalā house, obstruction house]; [2,12] [4,10] [11,3] [5,9] [3,11] (vipareeta). */
  houses: [number, number]
  /** The signs of those houses (counted anti-zodiacally at a reversed reference). */
  signs: [SignIndex, SignIndex]
  /** Grahas in the argalā sign, PLANET_IDS order (vipareeta: the malefics in the 3rd, when there are 3 or more). */
  givers: PlanetId[]
  /**
   * Grahas in the obstruction sign, PLANET_IDS order. Under vipareeta the [11,3] entry's obstructors are the 3rd's
   * non-malefics (points §7.3, §10 D-13, DISPUTED: stated outright only by PVR §10.6); the vipareeta [3,11] entry's are
   * every graha in the 11th (points §7.3, §10 D-18, DISPUTED: North Star §2.11 alone).
   */
  obstructors: PlanetId[]
  counts: { givers: number; obstructors: number }
  rule: ArgalaRuleId
  outcome: ArgalaOutcome
  /** The 5th/9th pair. */
  secondary: boolean
}

/** The argalā entries at one reference. */
export interface ArgalaAtReference {
  reference: ArgalaReference
  /** The reference sign. */
  sign: SignIndex
  /** Every count at this reference is anti-zodiacal (points §7.4). */
  reversed: boolean
  /** The node that reversed it, or null. */
  reversedBy: 'Ke' | 'Ra' | null
  /** Five entries in the order of `houses` above. */
  entries: ArgalaEntry[]
}

/** Results of `argala.ts` (`ChartResult.argala`, points §8). */
export interface ArgalaResult {
  reversal: ArgalaReversal
  /** 13 references: houses 1..12, then 'AL'. */
  byReference: ArgalaAtReference[]
}

/** Warning codes owned by the points unit (none: points §8; the union is the extension point for this unit). */
export type PointsWarningCode = never
