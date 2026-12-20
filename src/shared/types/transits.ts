/**
 * Transits: ledger, Saturn cycle, gocara, kakṣyā (docs/spec/transits.md, plan E13a) and the `transits` settings unit.
 * Unit file: types/transits (W1 owner E13a).
 */
import type { JdUt, PlanetId, SignIndex } from './core'
import type { AyanamsaMode } from './positions'
import type { AvContributor } from './strength'
import type { ChartWarning } from './warnings'

/** Settings unit `transits` (src/shared/settings/transits.ts; transits §9). */
export interface TransitSettings {
  sadeSati: {
    /** DEFAULT 'sign' (12th, 1st and 2nd sign from the natal Moon, transits §4.3); 'degreeWindow' = natal Moon ± 45°. */
    basis: 'sign' | 'degreeWindow'
  }
  kantaka: {
    /** DEFAULT 'moon': Kaṇṭaka Śani in the 4th, 7th, 10th from the natal Moon sign; 'lagna': 1st, 4th, 7th, 10th from the Lagna sign (§4.4). */
    reference: 'moon' | 'lagna'
  }
  gochara: {
    /**
     * DEFAULT 'asSun': Rāhu and Ketu take the Sun's favourable houses (Phaladīpikā 26.2; SCOPE.md ruling 1, 2026-12-08);
     * 'asSaturn' Saturn's, DISPUTED (no verse located; raises UNVERIFIED_RULE when chosen) (§5.2).
     */
    nodes: 'asSun' | 'asSaturn'
  }
  vedha: {
    /** DEFAULT 'excluded': the nodes neither receive nor cause vedha (Phaladīpikā 26.3–26.8); 'included' (§5.4). */
    nodes: 'excluded' | 'included'
  }
}

/** Settings unit `transits`: its fragment of CalcSettings. */
export interface TransitSettingsUnit {
  transits: TransitSettings
}

// ---------------------------------------------------------------------------------------------------
// Ledger (transits §3)
// ---------------------------------------------------------------------------------------------------

/**
 * A change of the motion predicate `v_geo < 0` (transits §2, §3.3): the geocentric sidereal speed, also under topocentric
 * positions (vakra is the planet's own motion, not the daily parallax swing of its topocentric speed).
 */
export interface TransitStation {
  kind: 'station'
  body: PlanetId
  /** UT1 Julian Day of the first instant with the new motion (transits §3.5). */
  jdUt: JdUt
  /** The motion after the station. */
  station: 'retrograde' | 'direct'
  /** Sidereal longitude at `jdUt` from the chart's position function (topocentric when that setting is on), degrees. */
  lon: number
}

/** A sign or nakṣatra crossing (transits §3.4). A retrograde exit and the following re-entry are separate events. */
export interface TransitCrossing {
  kind: 'sign' | 'nakshatra'
  body: PlanetId
  /** UT1 Julian Day of the first instant in `to` (transits §3.5). */
  jdUt: JdUt
  /** Class left and class entered: sign 0..11 (Aries = 0) or nakṣatra 0..26 (Aśvinī = 0). */
  from: number
  to: number
  /** 'direct' when `to` is the next class in zodiacal order, 'retrograde' when it is the previous one. */
  motion: 'direct' | 'retrograde'
  /** The crossing is made against the body's mean direction (retrograde for Su–Sa, direct for Rāhu and Ketu). */
  contrary: boolean
}

export type TransitEvent = TransitStation | TransitCrossing

/** A body's state at the window start (transits §3.6), classified as the chart classifies it. */
export interface TransitBodyState {
  body: PlanetId
  sign: SignIndex
  /** 0..26 */
  nakshatra: number
  lon: number
  /**
   * The chart rule (astro-core §7.1, §3.2) on the ledger's motion predicate (transits §2, §3.6): Sun and Moon never;
   * nodes per `core.nodes.alwaysRetrograde`; otherwise the geocentric sidereal speed < 0 (the chart's own speed under
   * geocentric settings).
   */
  retrograde: boolean
}

/** The natal facts the Saturn cycle and gocara need (transits §1.1). */
export interface NatalRef {
  moonSign: SignIndex
  /** Sidereal longitude of the natal Moon (degree-window Sāṛhe Sātī). */
  moonLon: number
  lagnaSign: SignIndex
}

export interface TransitLedger {
  /** The window is [start, end), UT1 JD. */
  start: JdUt
  end: JdUt
  /** Bodies followed, graha order. */
  bodies: PlanetId[]
  /** The settings snapshot the transit positions use: the natal chart's (transits §1.2). */
  basis: { ayanamsa: AyanamsaMode; nodes: 'mean' | 'true'; nodesAlwaysRetrograde: boolean; topocentric: boolean }
  natal: NatalRef
  /** State at `start`, graha order, filtered by `bodies`. */
  initial: TransitBodyState[]
  /** Events with start < jdUt < end, sorted by jdUt, then graha order, then kind (station < sign < nakshatra). */
  events: TransitEvent[]
  /** Saturn cycle (transits §4); always computed, whatever `bodies` says. */
  saturn: SaturnCycle
  /**
   * transits §4.6: under an unknown birth time whose date holds two or more natal Moon signs (`unknownTime.moonSigns`),
   * Śani's Moon-counted zones under each of them, in that order; [] at a known time or under one Moon sign.
   */
  saturnByMoonSign: SaturnMoonSignZones[]
  warnings: ChartWarning[]
}

// ---------------------------------------------------------------------------------------------------
// Saturn cycle (transits §4)
// ---------------------------------------------------------------------------------------------------

/** A maximal interval during which Saturn's class stays one member of a zone (transits §4.2). Half-open [start, end). */
export interface SaturnRaw {
  start: JdUt
  end: JdUt
  /** Saturn was already in the zone at the search start `lo` (the start is `lo`, not a crossing). */
  openStart: boolean
  /** Saturn is still in the zone at the search end `hi` (the end is `hi`, not a crossing). */
  openEnd: boolean
  /** Saturn's sign; null under the degree-window basis. */
  sign: SignIndex | null
  /** House of `sign` from the zone's reference sign (1..12); null under the degree-window basis. */
  house: number | null
  /** Sāṛhe Sātī phase (1 rising, 2 peak, 3 setting); null for the other zones. */
  phase: 1 | 2 | 3 | null
}

/** One phase of a merged Sāṛhe Sātī span, from its first entry to the next phase's first entry (transits §4.3). */
export interface SaturnPhaseSpan {
  phase: 1 | 2 | 3
  start: JdUt
  end: JdUt
}

/** The merged span of one passage (transits §4.2). */
export interface SaturnMerged {
  start: JdUt
  end: JdUt
  /** The span may start before the search range (cut by the ephemeris limit). */
  openStart: boolean
  /** The span may end after the search range (cut by the ephemeris limit). */
  openEnd: boolean
  /** Sāṛhe Sātī only: a partition of the span in order of first entry; [] for the other zones. */
  phases: SaturnPhaseSpan[]
}

export interface SaturnZone {
  /** What the zones are counted from. */
  reference: 'moon' | 'lagna'
  referenceSign: SignIndex
  /** Raw intervals of every reported passage, sorted by start. */
  raw: SaturnRaw[]
  /** Merged spans of the passages that meet the window, sorted by start. */
  merged: SaturnMerged[]
}

export interface SaturnCycle {
  /** The Saturn search range: the window ± 3653 days, cut to the ephemeris range (transits §4.1). */
  search: { lo: JdUt; hi: JdUt; clippedLo: boolean; clippedHi: boolean }
  /** Sāṛhe Sātī: 12th, 1st, 2nd sign from the natal Moon (or the degree window). */
  sadeSati: SaturnZone & { basis: TransitSettings['sadeSati']['basis'] }
  /** Aṣṭama Śani: the 8th sign from the natal Moon. */
  ashtama: SaturnZone
  /** Kaṇṭaka Śani: the 4th, 7th and 10th sign from the natal Moon, or the 1st, 4th, 7th and 10th from the Lagna (`house` tells them apart). */
  kantaka: SaturnZone
  /** Ḍhaiyā (small panoti): the 4th and 8th sign from the natal Moon. */
  dhaiya: SaturnZone
}

/** Śani's Moon-counted zones under one natal Moon sign the birth date allows (transits §4.6). */
export interface SaturnMoonSignZones {
  /** The Moon sign the zones count from: one alternative of `unknownTime.moonSigns`, in its order. */
  moonSign: SignIndex
  /** Sāṛhe Sātī on the sign basis; null under `degreeWindow`, whose window turns on the Moon's degree. */
  sadeSati: SaturnZone | null
  /** Aṣṭama Śani: the 8th sign from `moonSign`. */
  ashtama: SaturnZone
  /** Kaṇṭaka Śani from `moonSign` (4th, 7th, 10th); null when Kaṇṭaka is counted from the Lagna. */
  kantaka: SaturnZone | null
  /** Ḍhaiyā: the 4th and 8th sign from `moonSign`. */
  dhaiya: SaturnZone
}

// ---------------------------------------------------------------------------------------------------
// Gocara (transits §5) and kakṣyā (transits §6)
// ---------------------------------------------------------------------------------------------------

/** Gocara row for one transiting graha (Phaladīpikā 26, from the natal Moon). A classification, never interpretation. */
export interface GocharaRow {
  body: PlanetId
  sign: SignIndex
  /** House of the transit sign counted from the natal Moon sign (1..12). */
  houseFromMoon: number
  /** House of the transit sign counted from the natal Lagna sign (1..12); for reference, not classified. */
  houseFromLagna: number
  /** Favourable house per the table of transits §5.2. */
  favourable: boolean
  /** The obstructing (vedha) house of a favourable house, when the body is subject to vedha; else null. */
  vedhaHouse: number | null
  /** Grahas in the vedha house that obstruct (graha order); [] when none. */
  vedhaBy: PlanetId[]
  obstructed: boolean
}

/** Kakṣyā of a longitude (transits §6.1; src/shared/astro/kakshya.ts). */
export interface KakshyaInfo {
  sign: SignIndex
  /** 0..7: partIndex(degree in sign, 8). */
  index: number
  /** Lord of the kakṣyā (`KAKSHYA_ORDER[index]`); 'As' is the Lagna's kakṣyā. */
  lord: AvContributor
}

/** Kakṣyā row of a transiting body against the natal Aṣṭakavarga (transits §6.2). */
export interface KakshyaRow extends KakshyaInfo {
  body: PlanetId
  /** Natal prastāra bindu of the body for the kakṣyā lord in the transit sign (0/1); null for Rāhu and Ketu. */
  bindu: number | null
  /** Natal BAV of the body in the transit sign (raw, never the reduced rows); null for Rāhu and Ketu. */
  bav: number | null
  /** Natal SAV of the transit sign. */
  sav: number
}

/** Warning codes owned by the transits unit (transits §1.5). */
export type TransitsWarningCode = 'TRANSIT_SEARCH_CLIPPED' | 'TRANSIT_TRUE_NODE_GRID' | 'TRANSIT_TOPOCENTRIC_STATIONS'
