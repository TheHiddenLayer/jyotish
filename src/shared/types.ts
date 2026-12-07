/**
 * Shared contracts between the engine (src/engine), the Electron main process, the preload bridge
 * and the renderer. Types only (plus a few literal-union helper arrays); no runtime dependencies.
 *
 * Conventions (normative for every module that implements these types):
 * - Longitudes are SIDEREAL degrees in [0, 360) unless the field name says otherwise (astro-core §1.4, §2.2).
 * - `SignIndex` is 0..11 with Aries = 0 (astro-core §1.4, vargas §1.1). Display converts to 1..12 (display §1).
 * - `NakshatraIndex` is 0..26 with Ashvini = 0; pada is 1..4 (jaimini-misc §10.1, display §1).
 * - Every interval is half-open [start, end): a value exactly on a boundary belongs to the LATER segment
 *   (astro-core §1.4, jaimini-misc §0.2, panchanga conventions, dashas §0.2).
 * - Instants are Julian Days in UT1 (`jdUt`) unless named `jdTt` (astro-core §4.1).
 * - Planet codes follow display §1: `Su Mo Ma Me Ju Ve Sa Ra Ke`, lagna `As`. Specs that write `SU`/`La`
 *   (dashas, jaimini-misc, strength) map 1:1 onto these codes.
 * - `null` means "undefined for this chart" (e.g. polar day/night, display §6.2 / astro-core §6.2) and is always
 *   accompanied by a `ChartWarning` explaining why. The engine never silently substitutes a value.
 */

// ---------------------------------------------------------------------------------------------------
// Primitive identifiers
// ---------------------------------------------------------------------------------------------------

/** Nine grahas in canonical display order (display §1, §2.1). */
export type PlanetId = 'Su' | 'Mo' | 'Ma' | 'Me' | 'Ju' | 'Ve' | 'Sa' | 'Ra' | 'Ke'
/** The seven visible grahas Sun..Saturn (BPHS 3.55 relationships, shadbala, ashtakavarga targets). */
export type SevenPlanetId = 'Su' | 'Mo' | 'Ma' | 'Me' | 'Ju' | 'Ve' | 'Sa'
/** The five star-planets (tara grahas) that can take part in graha yuddha (astro-core §7.4). */
export type StarPlanetId = 'Ma' | 'Me' | 'Ju' | 'Ve' | 'Sa'
/** A graha or the Lagna (display §1 code `As`). */
export type PointId = PlanetId | 'As'

export const PLANET_IDS: readonly PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
export const SEVEN_PLANET_IDS: readonly SevenPlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
export const STAR_PLANET_IDS: readonly StarPlanetId[] = ['Ma', 'Me', 'Ju', 'Ve', 'Sa']
export const POINT_IDS: readonly PointId[] = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']

/** 0 = Aries … 11 = Pisces. */
export type SignIndex = number
/** 0 = Ashvini … 26 = Revati (Abhijit never appears here; display §2.3). */
export type NakshatraIndex = number
/** 1..4. */
export type Pada = number
/** 1..12, house 1 = lagna sign (whole sign) unless the field says bhava/chalit. */
export type HouseNumber = number
/** Julian Day, UT1. */
export type JdUt = number
/** Julian Day, Terrestrial Time. */
export type JdTt = number
/** 0 = Sunday … 6 = Saturday (astro-core §6.2; NOT SE `day_of_week`, which uses 0 = Monday). */
export type WeekdayIndex = number

/** A 12-element array indexed by SignIndex (or by house − 1 where stated). */
export type Twelve<T> = T[]

// ---------------------------------------------------------------------------------------------------
// Chart input
// ---------------------------------------------------------------------------------------------------

/** A geographic place. East longitude and north latitude are positive (SE-PRG 14.2, astro-core §5.1). */
export interface Place {
  name: string
  /** Degrees, north positive, [-90, 90]. */
  lat: number
  /** Degrees, east positive, [-180, 180]. */
  lon: number
  /** Metres above sea level. Used only if `sunrise.useElevation` / topocentric positions are enabled. */
  elevation: number
  /** IANA zone id, e.g. "Asia/Kolkata" (astro-core §4.2). */
  tz: string
  /** Optional descriptive fields from the GeoNames-derived place database. */
  countryCode?: string
  admin1?: string
  geonameId?: number
}

/**
 * How the civil wall time is turned into UT (astro-core §4.1 `time.mode`).
 * - `zone`: IANA zone history via luxon (DEFAULT; the task brief calls this "iana").
 * - `fixedOffset`: the user supplies the UTC offset (e.g. +5:53:20 Calcutta Time).
 * - `lmt`: Local Mean Time of the birthplace, offset = lon × 4 min.
 */
export type TimeMode = 'zone' | 'fixedOffset' | 'lmt'

/** Civil (wall-clock) date and time as written on the birth record. Seconds are integers 0..59 (astro-core §4.1). */
export interface LocalDateTime {
  year: number
  /** 1..12 */
  month: number
  /** 1..31 */
  day: number
  /** 0..23 */
  hour: number
  /** 0..59 */
  minute: number
  /** 0..59 (integer) */
  second: number
}

/**
 * The user's explicit choice for an ambiguous (overlap) or nonexistent (gap) local time
 * (astro-core §4.3). It names one of the candidate offsets returned by `resolveTime`; the engine
 * verifies that it is one of the candidates and never picks one silently.
 */
export interface OffsetChoice {
  /** Minutes east of UTC; must equal (to 1e-9) one of `TimeResolution.candidates[].offsetMinutes`. */
  offsetMinutes: number
}

export interface ChartInput {
  /** Name of the native / event. */
  name: string
  dateTime: LocalDateTime
  place: Place
  timeMode: TimeMode
  /** Required when `timeMode === 'fixedOffset'`: minutes east of UTC, may be fractional (astro-core §4.1). */
  fixedOffsetMinutes?: number
  /** Required when the wall time is ambiguous or nonexistent in `place.tz` and `time.ambiguityResolution = 'ask'`. */
  offsetChoice?: OffsetChoice | null
  /** Free text, not used in computation. */
  notes?: string
}

// ---------------------------------------------------------------------------------------------------
// Time resolution (astro-core §4)
// ---------------------------------------------------------------------------------------------------

export type TimeStatus = 'ok' | 'ambiguous' | 'nonexistent'

/** Where the UTC offset came from (stored in the chart file, astro-core §4.1 step 5). */
export type OffsetSource =
  | 'iana' //               single self-consistent IANA offset
  | 'iana-choice' //        user chose one of several IANA candidates (gap/overlap)
  | 'iana-zoneLmt' //       IANA LMT line kept (time.lmtPolicy = zoneLmt), astro-core §4.4
  | 'birthplaceLmt' //      IANA LMT era replaced by lon × 4 min (time.lmtPolicy = birthplaceLongitude), astro-core §4.4
  | 'lmt' //                timeMode = lmt
  | 'fixedOffset' //        timeMode = fixedOffset

export interface TimeCandidate {
  /** Minutes east of UTC (may be fractional for LMT/HMT/MMT). */
  offsetMinutes: number
  /** UTC instant as ISO-8601 with milliseconds, e.g. "1942-05-14T17:00:00.000Z". */
  utcIso: string
  jdUt: JdUt
  jdTt: JdTt
}

/** Gap details for a nonexistent local time: clocks jumped from `wallBefore` to `wallAfter` (astro-core §4.3). */
export interface TimeGapInfo {
  offsetBefore: number
  offsetAfter: number
  /** Transition instant (UTC ISO). */
  transitionUtcIso: string
  /** Clock reading at the transition under the old offset ("A", e.g. 02:00:00), "YYYY-MM-DDTHH:MM:SS". */
  wallBefore: string
  /** Clock reading at the transition under the new offset ("B", e.g. 03:00:00). */
  wallAfter: string
}

/** One-click fixed-offset alternatives for Indian places before 1956 (astro-core §4.5). */
export interface HistoricalOffsetAlternative {
  label: 'Calcutta' | 'Bombay' | 'Madras' | 'IST' | 'WarTime' | 'LMT'
  offsetMinutes: number
}

export interface TimeResolution {
  status: TimeStatus
  /** Resolved instant; null when status is not 'ok'. */
  jdUt: JdUt | null
  jdTt: JdTt | null
  utcIso: string | null
  /** Offset actually used, minutes east of UTC; null when unresolved. */
  offsetMinutes: number | null
  offsetSource: OffsetSource | null
  /** ΔT = (jdTt − jdUt) × 86400 s, SE internal model (astro-core §4.1). */
  deltaTSeconds: number | null
  /** All interpretations of the wall time, earlier UTC instant first (astro-core §4.2: offsets sorted descending). */
  candidates: TimeCandidate[]
  /** Present when status = 'nonexistent' (or a gap was resolved by the user's choice). */
  gap: TimeGapInfo | null
  /** IANA zone used (input zone), or null for lmt/fixedOffset modes. */
  zone: string | null
  /** True if the IANA zone was in its LMT era at this instant (astro-core §4.4 `isLmtEra`). */
  lmtEra: boolean
  /** `process.versions.tz` of the runtime that resolved the time (astro-core §4.2). */
  tzdataVersion: string
  /** Which JD conversion was used (`time.jdConversion`). */
  jdConversion: JdConversion
  /** Populated for Indian-subcontinent zones before 1956 when `time.indiaHistoricalWarning` (astro-core §4.5). */
  historicalAlternatives: HistoricalOffsetAlternative[]
  warnings: ChartWarning[]
}

// ---------------------------------------------------------------------------------------------------
// Warnings and errors
// ---------------------------------------------------------------------------------------------------

export type WarningCode =
  | 'TIME_AMBIGUOUS' //               overlap; the user chose (or must choose) an offset (astro-core §4.3)
  | 'TIME_NONEXISTENT' //             gap; the user chose (or must choose) an offset (astro-core §4.3)
  | 'TIME_LMT_BIRTHPLACE' //          "Local Mean Time of birthplace used" (astro-core §4.4)
  | 'TIME_LMT_ZONE' //                IANA zone LMT kept (time.lmtPolicy = zoneLmt)
  | 'TIME_INDIA_HISTORICAL' //        Indian civil-time history beyond IANA (astro-core §4.5)
  | 'TIME_FIXED_OFFSET' //            user-supplied offset
  | 'TIME_JULDAY_LEGACY' //           time.jdConversion = julday
  | 'BOUNDARY_SIGN' //                Lagna/Moon within boundaryWarningArcmin of a sign boundary (astro-core §1.4)
  | 'BOUNDARY_NAKSHATRA' //           Lagna/Moon within boundaryWarningArcmin of a nakshatra/pada boundary
  | 'BOUNDARY_VARGA' //               a longitude within 1e-6° of a varga boundary (vargas §1.3)
  | 'HOUSES_POLAR_FALLBACK' //        SE switched to Porphyry beyond the polar circle (astro-core §5.4)
  | 'SUNRISE_POLAR' //                no sunrise/sunset (circumpolar); dependent quantities UNDEFINED (astro-core §6.2)
  | 'COMBUSTION_KALAMSHA_FALLBACK' // kalamsha undefined, longitude used (astro-core §7.2)
  | 'TOPOCENTRIC' //                  positions.topocentric = true; chart must be labelled (astro-core §2.1)
  | 'PANCHANGA_NEAR_BOUNDARY' //      element transition within nearBoundarySeconds of sunrise (panchanga §9.4)
  | 'MASA_NEAR_BOUNDARY' //           sankranti within 60 s of new moon (panchanga §12.2)
  | 'DASHA_ZERO_LENGTH' //            chara bphs 0-year MD (dashas §5.4)
  | 'DASHA_RANGE_LIMITED' //          trueSolarSidereal MDs omitted: a boundary is outside the ephemeris (dashas §1.2 R1)
  | 'SAVED_SETTINGS_DIFFER' //        an opened saved chart is shown with settings other than its saved snapshot
  | 'SAVED_RESOLUTION_DIFFERS' //     re-resolving a saved chart's time gave another offset / instant (astro-core §4.1)
  | 'INVARIANT_VIOLATION' //          e.g. ashtakavarga totals (strength §A3); never silently ignored
  | 'UNVERIFIED_RULE' //              a non-default, UNVERIFIED setting is active, or a secondary-source-only varga is charted
  | 'EXPERIMENTAL' //                 experimental varga/method shown (vargas §3.2, §4)

export type WarningSeverity = 'info' | 'warning' | 'error'

export interface ChartWarning {
  code: WarningCode
  severity: WarningSeverity
  /** Human-readable English text, safe to show in the UI. */
  message: string
  /** Spec reference, e.g. "astro-core §4.3". */
  source: string
  /** Optional machine-readable details (e.g. `{ body: 'Mo', arcminFromBoundary: 0.8 }`). */
  data?: Record<string, string | number | boolean | null>
}

export type EngineErrorCode =
  | 'EPHEMERIS_FILE' //       SE did not use the Swiss Ephemeris files (Moshier fallback is never allowed; astro-core §1.3)
  | 'EPHEMERIS_ERROR' //      SE returned flag < 0 or an error string
  | 'DATE_OUT_OF_RANGE' //    civil date outside 1800-02-01 .. 2399-11-30 or JD outside the usable file range (astro-core §1.3)
  | 'INVALID_INPUT' //        malformed ChartInput / place / zone
  | 'INVALID_SETTINGS' //     settings failed validation
  | 'TIME_UNRESOLVED' //      ambiguous/nonexistent local time without a valid offsetChoice (astro-core §4.3)
  | 'NOT_FOUND' //            chart file not found
  | 'IO_ERROR' //             storage failure
  | 'INTERNAL' //             invariant violated / unexpected

export interface EngineErrorInfo {
  code: EngineErrorCode
  message: string
  details?: Record<string, string | number | boolean | null>
}

// ---------------------------------------------------------------------------------------------------
// Settings (every key named across docs/spec/*.md, grouped by spec). Defaults: src/engine/settings.ts.
// ---------------------------------------------------------------------------------------------------

/** astro-core §2.4 (SE ids in `AYANAMSA_SE_ID`, src/shared/constants.ts). */
export type AyanamsaMode =
  | 'LAHIRI'
  | 'LAHIRI_ICRC'
  | 'LAHIRI_1940'
  | 'LAHIRI_VP285'
  | 'TRUE_CITRA'
  | 'KRISHNAMURTI'
  | 'KRISHNAMURTI_VP291'
  | 'RAMAN'
  | 'YUKTESHWAR'
  | 'TRUE_PUSHYA'
  | 'TRUE_REVATI'
  | 'SURYASIDDHANTA'
  | 'SS_CITRA'
  | 'USER'

export type NodeType = 'mean' | 'true'
export type JdConversion = 'utcToJd' | 'julday'
export type LmtPolicy = 'birthplaceLongitude' | 'zoneLmt'
export type AmbiguityResolution = 'ask' | 'earlier' | 'later'
/** astro-core §5.3 `houses.bhavaSystem`. */
export type BhavaSystem = 'sripati' | 'equalMadhya' | 'placidus' | 'porphyry'
/** astro-core §6.1 `sunrise.definition`. */
export type SunriseDefinition = 'hinduGeometric' | 'discCentreRefracted' | 'upperLimbRefracted'

/** astro-core §10 (settings summary) — all keys. */
export interface AstroCoreSettings {
  ayanamsa: {
    /** DEFAULT 'LAHIRI' (SE id 1), astro-core §2.3. */
    mode: AyanamsaMode
    /** Which ayanamsa value is DISPLAYED; never affects positions (astro-core §2.2). DEFAULT 'true'. */
    display: 'true' | 'mean'
    /** Only for mode 'USER' (SE-PRG 11.1): reference epoch t0 as JD TT. */
    userT0JdTt: number
    /** Only for mode 'USER': ayanamsa at t0 in degrees. */
    userAyanT0Deg: number
  }
  nodes: {
    /** DEFAULT 'mean' (astro-core §3.2). */
    type: NodeType
    /** DEFAULT true: Rahu/Ketu reported retrograde regardless of speed sign (astro-core §3.2). */
    alwaysRetrograde: boolean
  }
  positions: {
    /** DEFAULT false (geocentric; astro-core §2.1). */
    topocentric: boolean
  }
  time: {
    /** Default time mode offered for NEW charts; a saved chart carries its own `ChartInput.timeMode`. */
    mode: TimeMode
    /** DEFAULT 'birthplaceLongitude' (astro-core §4.4). */
    lmtPolicy: LmtPolicy
    /** Fixed to 'ask' in the UI; batch/CLI may pass 'earlier' | 'later' (astro-core §4.3). */
    ambiguityResolution: AmbiguityResolution
    /** DEFAULT 'utcToJd' (astro-core §4.1). */
    jdConversion: JdConversion
    /** DEFAULT true (astro-core §4.5). */
    indiaHistoricalWarning: boolean
  }
  houses: {
    /** Fixed: rasi chart houses are whole-sign (astro-core §5.2). */
    rasiChart: 'wholeSign'
    /** DEFAULT 'sripati' (astro-core §5.3). */
    bhavaSystem: BhavaSystem
    /** DEFAULT = houses.bhavaSystem (astro-core §5.3); 'sameAsBhavaSystem' encodes that default. */
    chalitSystem: BhavaSystem | 'sameAsBhavaSystem'
  }
  kp: {
    /**
     * DEFAULT false. A PRESET (astro-core §5.3): enabling it sets ayanamsa.mode = KRISHNAMURTI and
     * houses.bhavaSystem = placidus via `applyKpPreset` (src/engine/settings.ts); each value stays overridable,
     * so the engine never re-applies the preset at compute time.
     */
    enabled: boolean
  }
  sunrise: {
    /** DEFAULT 'hinduGeometric' (astro-core §6.1). Used by panchanga, vara, upagrahas, special lagnas, shadbala. */
    definition: SunriseDefinition
    /** DEFAULT 1013.25 (refracted variants only). */
    pressureHPa: number
    /** DEFAULT 15 (refracted variants only). */
    temperatureC: number
    /** DEFAULT false: geopos altitude 0. */
    useElevation: boolean
    /** DEFAULT 'none': polar case is UNDEFINED, never extrapolated (astro-core §6.2). */
    polarFallback: 'none'
  }
  motion: {
    /** DEFAULT 0.05: |speed| < fraction × meanSpeed ⇒ "stationary" (astro-core §7.1, app convention). */
    stationaryFraction: number
  }
  combustion: {
    /** DEFAULT 'longitude' (astro-core §7.2). */
    measure: 'longitude' | 'kalamsha'
    /** DEFAULT true: use the retrograde column for Me/Ve when retrograde. */
    useRetrogradeOrbs: boolean
    /** DEFAULT 15 (SS 9.6); 16 = possible Santhanam reading (UNVERIFIED). Applies to both Saturn columns. */
    saturnOrb: 15 | 16
    /** DEFAULT table of astro-core §7.2 (Saturn via `saturnOrb`; Sun/Rahu/Ketu are never combust). */
    orbs: Record<'Mo' | 'Ma' | 'Me' | 'Ju' | 'Ve', { direct: number; retrograde: number }>
  }
  declination: {
    /** DEFAULT 'true' (includes ecliptic latitude); 'eclipticPoint' = asin(sin ε sin λ_trop) (astro-core §7.3). */
    mode: 'true' | 'eclipticPoint'
  }
  /**
   * astro-core §7.4. NOTE: jaimini-misc §12 defines an overlapping group `yuddha.*` (see `JaiminiSettings.yuddha`).
   * Both are exposed because both specs name them; their defaults agree (1.0°, strict <, northern latitude wins).
   */
  grahaYuddha: {
    /** DEFAULT 1.0 (SS 7.19), strict `<`. */
    maxSeparationDeg: number
    /** DEFAULT 'northernLatitude'. `lesserLongitude` is decided zodiacally via signedDiff < 0 (review change 5). */
    victorRule: 'northernLatitude' | 'lesserLongitude'
    /** DEFAULT false (Burgess on SS 7.23). */
    venusAlwaysWins: boolean
  }
  /** DEFAULT 2: warn when Lagna or Moon is within this many arcminutes of a sign/nakshatra boundary (astro-core §1.4). */
  boundaryWarningArcmin: number
}

/** vargas.md keys. */
export type VargaKey =
  | 'D1'
  | 'D2'
  | 'D3'
  | 'D4'
  | 'D7'
  | 'D9'
  | 'D10'
  | 'D12'
  | 'D16'
  | 'D20'
  | 'D24'
  | 'D27'
  | 'D30'
  | 'D40'
  | 'D45'
  | 'D60'
  | 'D5'
  | 'D6'
  | 'D8'
  | 'D11'
  | 'D81'
  | 'D108'
  | 'D144'
  | 'D150'

/** BPHS ch. 6 vv. 2–4 Shodashavarga (vargas §2). */
export const SHODASHAVARGA_KEYS: readonly VargaKey[] = [
  'D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60',
]
/** Optional extras, not in BPHS ch. 6 (vargas §4). D150 is experimental. */
export const EXTRA_VARGA_KEYS: readonly VargaKey[] = ['D5', 'D6', 'D8', 'D11', 'D81', 'D108', 'D144', 'D150']
/**
 * Extras whose rules rest on secondary sources only (vargas §4, §12 items 4–5): PVR-VA for D5/D6/D8/D11, PyJHora or a
 * secondary citation for D81/D108/D144. Charted by default, but flagged UNVERIFIED (D150 is flagged EXPERIMENTAL instead).
 */
export const SECONDARY_SOURCE_VARGA_KEYS: readonly VargaKey[] = ['D5', 'D6', 'D8', 'D11', 'D81', 'D108', 'D144']

export type D2Method = 'parashara' | 'parivritti' | 'pvrEvenReverse' | 'kashinatha' | 'suprajarama'
export type D3Method = 'parashara' | 'jagannatha' | 'parivritti' | 'somanatha'
export type VimshopakaScheme = 'shadvarga' | 'saptavarga' | 'dasavarga' | 'shodasavarga'

export interface VargaSettings {
  /** DEFAULT 'parashara' (vargas §3.1). */
  d2: { method: D2Method }
  /** DEFAULT 'parashara' (vargas §3.2). 'somanatha' is UNVERIFIED and only shown when `experimental`. */
  d3: { method: D3Method }
  /**
   * `vargas.dN.method = "parivritti"` (vargas §3.3): the generic cyclic method `(N·s + p) mod 12` applied to the
   * listed vargas (UNVERIFIED generalisation). DEFAULT [] (BPHS rules for all).
   */
  parivrittiOverride: VargaKey[]
  /** DEFAULT 'sign' (vargas §3.6). */
  d60: { countFrom: 'sign' | 'aries' }
  /** DEFAULT 'd9ThenD12' (vargas §4, UNVERIFIED). */
  d108: { method: 'd9ThenD12' | 'd12ThenD9' | 'parivritti' }
  /** DEFAULT 'd12ThenD12' (vargas §4, UNVERIFIED). */
  d144: { method: 'd12ThenD12' | 'parivritti' }
  /** DEFAULT 'ownSignForward' (vargas §4, UNVERIFIED, experimental). */
  d150: { method: 'ownSignForward' }
  /** Gate for UNVERIFIED "experimental" methods/vargas (D150, Somanatha D3), vargas §3.2/§4. DEFAULT false. */
  experimental: boolean
  /** DEFAULT ['D9'] (vargas §6). Other vargas = modern extension, UNVERIFIED. */
  vargottama: { charts: VargaKey[] }
  vimshopaka: {
    /** DISPUTED. DEFAULT 'santhanamTable' (vargas §7.1). */
    saptavargaWeights: 'santhanamTable' | 'chapter6Order'
    /** DEFAULT 'ownOrRelationship' (vargas §7.2). */
    dignityMode: 'ownOrRelationship' | 'exaltMtOwnFull'
    /** DEFAULT false (vargas §7.2). */
    includeNodes: boolean
    /** DEFAULT false (vargas §7.2, UNVERIFIED). */
    horaSpecial: boolean
    /** DEFAULT 'bphs4' (vargas §7.3), display only. */
    grading: 'bphs4' | 'santhanam8'
  }
  /** DEFAULT 'ownExaltMt' (vargas §8). */
  amsa: { goodVarga: 'ownExaltMt' | 'bphsWithArudha' }
  /** DEFAULT 'santhanam' (vargas §5.1); 'phaladeepika' = PD 3.5 list (UNVERIFIED OCR). */
  shashtiamsa: { natureSource: 'santhanam' | 'phaladeepika' }
}

/** jaimini-misc §0.3 — all keys (node type is consumed from AstroCoreSettings.nodes.type). */
export interface JaiminiSettings {
  dignity: {
    /** DEFAULT 'bphsSplit' (jaimini-misc §2.4). */
    exaltationScope: 'bphsSplit' | 'wholeSign'
    /** DEFAULT 'bphs47' (jaimini-misc §2.3). */
    nodeScheme: 'bphs47' | 'bphs47AltOwn' | 'pvr' | 'none'
    /** DEFAULT 'panchadha' (jaimini-misc §2.4). */
    relationshipMode: 'panchadha' | 'naisargika'
  }
  /** DEFAULT 'seventhOnly' (jaimini-misc §4.1). */
  drishti: { nodes: 'seventhOnly' | 'none' | 'jupiterLike' }
  karaka: {
    /** DEFAULT 'eight' (jaimini-misc §6.1). */
    scheme: 'eight' | 'sevenNoPitri' | 'sevenMatruPutraSame'
    /** DEFAULT 'full' (jaimini-misc §6.1). */
    tiePrecision: 'full' | 'arcsecond'
  }
  arudha: {
    /** DEFAULT 'bphs' (jaimini-misc §7.1). */
    exceptions: 'bphs' | 'none'
    /** DEFAULT 'pvrStrength' (jaimini-misc §7.3). */
    coLord: 'pvrStrength' | 'parashariSingle'
    /** DEFAULT 'twelfth' (jaimini-misc §7). */
    upapadaHouse: 'twelfth' | 'byLagnaParity'
  }
  /** DEFAULT 'civil24min' (jaimini-misc §8). */
  specialLagna: { ghatiUnit: 'civil24min' | 'vedicDay' }
  varnada: {
    /** DEFAULT 'signParity' (jaimini-misc §8.4). */
    addSubBy: 'signParity' | 'countParity'
    /** DISPUTED. DEFAULT 'lagnaParity' (jaimini-misc §8.4 / review change 3). */
    finalCountBy: 'lagnaParity' | 'resultParity'
  }
  /** DEFAULT 'birth' (jaimini-misc §8.6). */
  pranapada: { sunAt: 'birth' | 'sunrise' }
  upagraha: {
    /** DEFAULT 'bphsEighth' (jaimini-misc §9.2). */
    portionLordless: 'bphsEighth' | 'afterSaturn'
    /** DEFAULT 'start' (BPHS 3.70). */
    gulikaPoint: 'start' | 'middle' | 'end'
    /** DEFAULT 'start' (PVR §4.3). */
    mandiPoint: 'start' | 'middle' | 'end'
    /** DEFAULT 'middle' (PVR §4.3) — Kaala, Mrityu, Ardhaprahara, Yamaghantaka. */
    kalaVelaPoint: 'middle' | 'start' | 'end'
  }
  /** jaimini-misc §12 (overlaps astro-core `grahaYuddha`, see note there). */
  yuddha: {
    /** DEFAULT 1.0, strict. */
    maxSeparationDeg: number
    /** DEFAULT 'northernLatitude'. */
    winnerRule: 'northernLatitude' | 'brightness' | 'latitudeVenusAlwaysWins'
  }
}

export type DashaYearLength =
  | 'sidereal'
  | 'julian'
  | 'gregorian'
  | 'tropical'
  | 'savana'
  | 'trueSolarSidereal'
  | 'custom'

/** dashas §0.3 — all keys. */
export interface DashaSettings {
  dasha: {
    /** DEFAULT 'sidereal' = 365.256363004 d (dashas §1.2). */
    yearLength: DashaYearLength
    /** DEFAULT 365.256363004; used only with 'custom'. */
    customYearDays: number
    /** DEFAULT 'longitude' (dashas §1.3). */
    balanceMethod: 'longitude' | 'time'
    /** DEFAULT 'birthPlace' (dashas §1.6). */
    displayTimeZone: 'birthPlace' | 'system' | 'utc'
    /** DEFAULT 120 (dashas §1.5). */
    maxAgeYears: number
  }
  vimshottari: {
    /** DEFAULT 5 (MD..Prana), 1..6 (6 = Deha) (dashas §2.4). */
    levels: number
    /** DEFAULT 'moon' (dashas §2.6). */
    seed: 'moon' | 'lagna'
    /** DEFAULT 1 (dashas §2.6). */
    startStar: 1 | 4 | 5 | 8
  }
  yogini: {
    /** DEFAULT 3, 1..5. */
    levels: number
    /** DEFAULT 'proportional' (dashas §3). */
    subdivision: 'proportional' | 'equal'
  }
  ashtottari: {
    /** DEFAULT 'rahuFromLagnaLord' (dashas §4.4); a flag only, never hides data. */
    applicability: 'rahuFromLagnaLord' | 'pakshaDayNight' | 'always'
    /** DEFAULT 'arc27' (dashas §4.2). */
    nakshatraScheme: 'arc27' | 'bphs28Abhijit'
    /** DEFAULT 'dashaLord' (dashas §4.3). */
    antardashaStart: 'dashaLord' | 'nextLord'
    /** DEFAULT 3, 1..5. */
    levels: number
  }
  chara: {
    /** DEFAULT 'knrao' (dashas §5.1). */
    variant: 'knrao' | 'bphs'
    /** DEFAULT 'twelveMinusFirst' (dashas §5.5). */
    secondCycle: 'twelveMinusFirst' | 'repeatSame'
    /** DEFAULT false (dashas §5.9, UNVERIFIED). */
    ketuInSeedReverses: boolean
    /** DEFAULT 2, 1..3. */
    levels: number
  }
}

/** panchanga §2.1 — keys under `panchanga.` (sunrise/ayanamsa are shared astro-core keys). */
export interface PanchangaSettings {
  /** DEFAULT 'shakuniChatushpadaNaga' (panchanga §6). */
  karana: { fixedOrder: 'shakuniChatushpadaNaga' | 'suryaSiddhanta' }
  /** DEFAULT 'both' (panchanga §12). */
  masa: { display: 'both' | 'amanta' | 'purnimanta' }
  /** DEFAULT true (panchanga §13.1). */
  year: { startsAtAdhikaChaitra: boolean }
  /** DEFAULT 'jovianAtMeshaSankranti' (panchanga §13.4). */
  samvatsara: { north: 'jovianAtMeshaSankranti' | 'fixedOffset' }
  /** DEFAULT 'lunar' (panchanga §14.2). */
  ritu: { system: 'lunar' | 'solarSidereal' | 'solarTropical' }
  /** DEFAULT 'sidereal' (panchanga §14.1). */
  ayana: { system: 'sidereal' | 'tropical' }
  /** DEFAULT 'unequal' (panchanga §15.4). */
  hora: { system: 'unequal' | 'equal60' }
  /** DEFAULT 'none' (panchanga §15.3). */
  abhijit: { wednesday: 'none' | 'show' }
  /** DEFAULT true (panchanga §15.5). */
  choghadiya: { enabled: boolean }
  /** DEFAULT 60 (panchanga §9.4). */
  nearBoundarySeconds: number
}

/** strength §B11 — all keys (DEFAULT first in the spec). */
export interface StrengthSettings {
  ashtakavarga: {
    /** DEFAULT 'bphs' (strength §A2). */
    bavVariant: 'bphs' | 'varahamihira' | 'bphsLiteralText'
    /** DEFAULT false; `true` is reserved/unspecified (strength §A2.3). */
    savIncludesLagna: boolean
    ekadhipatya: {
      /** DEFAULT 'makeEqual' (strength §A5). */
      emptyGreaterRule: 'makeEqual' | 'subtractOccupied'
      /** DEFAULT 'emptyToZero'. */
      equalOneOccupied: 'emptyToZero' | 'noChange'
      /** DEFAULT 'planetsLagnaNodes'. */
      occupants: 'planetsLagnaNodes' | 'planetsLagna' | 'planetsNodes' | 'planetsOnly'
    }
    /** DEFAULT 5 / 5 (strength §A6). */
    rasiMultiplier: { virgo: 5 | 6; capricorn: 5 | 6 }
    /** DEFAULT 'table' (strength §A6). */
    grahaMultiplierSet: 'table' | 'verseText'
    /** DEFAULT 'noChange' (strength §A4). */
    trikona: { twoZerosRule: 'noChange' | 'zeroThird' }
  }
  common: {
    /** DEFAULT 'bphsDefault' (strength §B0.1). */
    moolatrikonaRanges: 'bphsDefault'
    /** DEFAULT 'majority' (strength §B0.3). */
    mercuryRule: 'majority' | 'anyMalefic'
    /** DEFAULT 'nearest'. */
    mercuryTieRule: 'nearest' | 'benefic' | 'malefic'
    /** DEFAULT true. */
    nodesCountForMercury: boolean
  }
  /** DISPUTED. DEFAULT 'bphsAdditive' (strength §B0.4). */
  drishti: { specialModel: 'bphsAdditive' | 'bphsVerse' | 'pvrOverride' }
  shadbala: {
    saptavargaja: {
      /** DEFAULT 'bphs'. */
      points: 'bphs' | 'raman'
      /** DEFAULT 'd1Degrees'. */
      moolatrikonaScope: 'd1Degrees' | 'd1Sign' | 'allVargasSign'
      /** DEFAULT 'd1'. */
      temporalBasis: 'd1' | 'eachVarga'
    }
    /** DEFAULT 'rasi'. */
    kendradi: { houseBasis: 'rasi' | 'bhava' }
    /** DEFAULT 'bphs'. */
    drekkanaOrder: 'bphs' | 'raman'
    /** DEFAULT 'cusps'. */
    dig: { reference: 'cusps' | 'equalHouse' }
    /** DEFAULT 'apparent'. */
    natonnata: { timeBasis: 'apparent' | 'localMean' }
    /** DEFAULT 'bphs'. */
    sunMoonCheshta: 'bphs' | 'raman'
    /** DISPUTED. DEFAULT 'byNature'. */
    paksha: { moonMode: 'byNature' | 'alwaysBenefic' }
    /** DISPUTED. DEFAULT 'elapsed'. */
    abdaMasa: { aharganaCount: 'elapsed' | 'inclusive' }
    /** DEFAULT 'equal'. */
    hora: { mode: 'equal' | 'unequal' }
    /** DEFAULT 'ramanTable24'. */
    ayana: { method: 'ramanTable24' | 'bphsKhanda' | 'trueDeclination' }
    yuddha: {
      /** DEFAULT 'northernLatitude'. */
      victor: 'northernLatitude' | 'higherLongitude'
      /** DEFAULT false (modifier). */
      venusAlwaysWins: boolean
      /** DEFAULT 'bphs'. */
      method: 'bphs' | 'ramanDiameter'
    }
    cheshta: {
      /** DEFAULT 'meeus' ('suryaSiddhanta' reserved). */
      meanModel: 'meeus' | 'suryaSiddhanta'
      /** DEFAULT 'kendra' ('motionState' reserved). */
      method: 'kendra' | 'motionState'
    }
    /** DEFAULT true. */
    drik: { jupiterMercuryFull: boolean }
    /** DEFAULT 'bphs'. */
    required: 'bphs' | 'sun5'
  }
  /** DEFAULT 'geometric' (strength §B8). */
  ishtaKashta: { method: 'geometric' | 'bphsRashmi' }
  bhavaBala: {
    /** DEFAULT 'sripati' (strength §B9.1). */
    bhavaSystem: 'sripati' | 'equalFromLagna' | 'wholeSign'
    /** DEFAULT 'dual'. */
    twilightSigns: 'dual' | 'ubhayodaya'
    /** DEFAULT 24. */
    twilightMinutes: number
  }
}

/** All calculation settings. Display settings are separate (display §3) and never change computed values. */
export interface CalcSettings {
  /** Settings schema version (bump on incompatible change). */
  schemaVersion: 1
  core: AstroCoreSettings
  vargas: VargaSettings
  jaimini: JaiminiSettings
  dasha: DashaSettings
  panchanga: PanchangaSettings
  strength: StrengthSettings
}

/** Recursive partial used for settings patches coming from the UI. */
export type DeepPartial<T> = T extends readonly (infer U)[]
  ? U[]
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T

/** display §3 — every `display.*` key. Persisted separately from CalcSettings. */
export interface DisplaySettings {
  schemaVersion: 1
  chartStyle: 'north' | 'south' | 'east'
  south: { variant: 'regular' | 'mirrored'; lagnaMarker: 'corner-slash' | 'full-diagonal' | 'text-only' }
  fixedSign: { showSignLabels: boolean }
  north: { signNumberPosition: 'inner' | 'outer' }
  east: { frame: boolean }
  labels: {
    script: 'en' | 'hi'
    hiJupiter: 'गु' | 'बृ'
    planetStyle: 'abbr' | 'full'
    chartDegrees: 'none' | 'deg' | 'dm' | 'dms'
    order: 'longitude' | 'canonical'
  }
  markers: {
    retrograde: boolean
    combust: boolean
    exaltDebil: boolean
    vargottama: boolean
    ownMt: boolean
    nodesDignity: boolean
    nodesRetro: boolean
  }
  format: {
    longitude: 'sign-dms' | 'jh' | 'absolute-dms' | 'decimal'
    angleRounding: 'truncate' | 'round-sec-keep-sign'
    secondsDecimals: 0 | 1 | 2
    clock: '24h' | '12h'
    pastMidnight: 'next-day-date' | 'extended-24h'
    date: 'iso' | 'dmy' | 'mdy'
    timeZone: 'chart' | 'system'
    numerals: 'latin' | 'devanagari'
    // display.format.durationYear has no own value: it is read from the dasha settings (DashaTree.yearDays), display §3.
  }
  theme: 'system' | 'parchment-light' | 'parchment-dark' | 'hc-light' | 'hc-dark'
  aspects: { mode: 'off' | 'hover' | 'always'; kind: 'graha' | 'rasi'; grades: 'full-only' | 'all' }
  sync: { selection: boolean; houseMapping: 'own-lagna' | 'same-sign' }
  transit: { overlay: boolean }
  wheel: { orientation: 'aries-top' | 'lagna-left'; direction: 'anticlockwise' | 'clockwise' }
  av: { pointGlyph: 'digit' | 'rekha-bindu'; savBands: boolean }
  a11y: { chartArrowMode: 'sequential' | 'spatial'; reducedMotion: 'system' | 'on' | 'off' }
  /** 'deeptadi' MUST be hidden until an engine spec defines it (display §2.5 review change 8). */
  avastha: { kind: 'baladi' | 'jagradadi' | 'deeptadi' }
  nakshatra: { nameStyle: 'iast' | 'simple' | 'devanagari' | 'short' }
  table: { showKpSubLord: boolean }
}

/** Both settings groups as persisted by the main process. */
export interface AppSettings {
  calc: CalcSettings
  display: DisplaySettings
}

// ---------------------------------------------------------------------------------------------------
// Positions (astro-core §2, §3, §7)
// ---------------------------------------------------------------------------------------------------

export interface GeoPosition {
  lat: number
  lon: number
  /** metres */
  elevation: number
  /**
   * Date-line shift k (astro-core §6.2 Review log 10): whole days by which the civil date at the place is ahead of
   * its local-mean-time date. Used only for vara / civil-date sunrise selection; absent = 0 (almost every place).
   */
  dateLineShift?: number
}

/** Nakshatra/pada of a longitude, computed multiply-first (jaimini-misc §0.2, §10.1; dashas §0.2). */
export interface NakshatraPosition {
  /** 0..26 */
  index: NakshatraIndex
  /** 1..4 */
  pada: Pada
  /** Global pada index 0..107 = floor(λ·108/360). */
  padaIndex: number
  /** Vimshottari lord of the nakshatra (BPHS 46.12–14). */
  lord: PlanetId
  /** Elapsed fraction of the nakshatra in [0,1): λ·27/360 − index (dashas §0.2). */
  fraction: number
}

/** Common fields for anything with a sidereal longitude. */
export interface LongitudePoint {
  /** Sidereal longitude, [0, 360). */
  lon: number
  /** floor(lon / 30). */
  sign: SignIndex
  /** lon − 30·sign, [0, 30). */
  degInSign: number
  nakshatra: NakshatraPosition
}

/** One graha at the chart instant (astro-core §2, §3, §7.1, §7.3). */
export interface BodyPosition extends LongitudePoint {
  id: PlanetId
  /** Geocentric ecliptic latitude, degrees (0 for Ketu by definition; Rahu as returned by SE). */
  lat: number
  /** Distance in AU (0 for nodes as returned by SE; Ketu copies Rahu). */
  distanceAu: number
  /** Sidereal longitude speed, °/day (astro-core §2.2: tropical speed − ayanamsa rate). */
  speedLon: number
  /** Latitude speed, °/day. */
  speedLat: number
  /** Vakri flag (astro-core §7.1; nodes per `nodes.alwaysRetrograde`, §3.2). */
  retrograde: boolean
  /** |speed| < stationaryFraction × meanSpeed (Me..Sa only; astro-core §7.1, app convention). */
  stationary: boolean
  /** Declination (true equator of date), degrees, per `declination.mode` (astro-core §7.3). */
  declination: number
  /** Right ascension (true equator and equinox of date), degrees [0,360). */
  rightAscension: number
  /** Tropical (sayana) longitude — internal/debug only (GOALS: no Western features). */
  tropicalLon: number
}

export interface AyanamsaValue {
  mode: AyanamsaMode
  /** SE sidereal-mode id (astro-core §2.4). */
  seId: number
  /** True ayanamsa (with nutation): get_ayanamsa_ex_ut(jdUt, SEFLG_SWIEPH) (astro-core §1.2). */
  trueDeg: number
  /** Mean ayanamsa (SEFLG_NONUT). */
  meanDeg: number
  /** The one to show (= trueDeg or meanDeg per `ayanamsa.display`); never used for positions. */
  displayDeg: number
}

export interface LagnaPosition extends LongitudePoint {
  id: 'As'
  /** Sidereal MC (astro-core §5.1). */
  mc: number
  /** Sidereal ARMC is not sidereal-dependent: right ascension of the MC, degrees. */
  armc: number
}

// ---------------------------------------------------------------------------------------------------
// Houses (astro-core §5)
// ---------------------------------------------------------------------------------------------------

export interface WholeSignHouses {
  lagnaSign: SignIndex
  /** cuspSigns[h−1] = sign of house h. */
  cuspSigns: Twelve<SignIndex>
}

export interface BhavaHouses {
  system: BhavaSystem
  /** Start (sandhi) of bhava 1..12 at indices 0..11; for placidus/porphyry the SE cusps (cusp = start). */
  sandhis: Twelve<number>
  /** Bhava madhyas (centres) for sripati / equalMadhya; null for placidus/porphyry. */
  madhyas: Twelve<number> | null
  /** True when SE could not compute the requested system and returned Porphyry (astro-core §5.4). */
  fallbackToPorphyry: boolean
  /** SE error text when flag < 0 ("within polar circle, switched to Porphyry"), else null. */
  warning: string | null
}

export interface HousesResult {
  wholeSign: WholeSignHouses
  /** Whole-sign house of each point (astro-core §5.2). */
  houseOf: Record<PointId, HouseNumber>
  /** `houses.bhavaSystem` cusps. */
  bhava: BhavaHouses
  /** Bhava chalit placement under `houses.chalitSystem` (astro-core §5.3). */
  chalit: { system: BhavaSystem; bhavaOf: Record<PointId, HouseNumber> }
}

// ---------------------------------------------------------------------------------------------------
// Vargas (vargas.md)
// ---------------------------------------------------------------------------------------------------

/** Points that are mapped into vargas (vargas §1.4: planets, lagna, upagrahas, special lagnas). */
export type VargaPointId = PointId | SpecialPointCode

/** vargas §1.4 output record. */
export interface VargaPosition {
  varga: VargaKey
  /** Method in use, e.g. "parashara", "parivritti" (must be shown in the chart header, vargas §10). */
  method: string
  sign: SignIndex
  /** 0-based part index p. For D30 the segment index 0..4. */
  part: number
  /** N (5 segments for D30). */
  partCount: number
  /** Deity / amsa name where BPHS ch. 6 gives one (vargas §5). */
  deity?: string
  /** D30 segment lord, D2 hora lord (vargas §2.1, §2). */
  lord?: PlanetId
  /** App-convention position inside the varga sign, [0,30) (vargas §1.4; display sort key, never used in rules). */
  vargaDeg?: number
}

/** D60 Shashtiamsa (vargas §5.1). */
export interface ShashtiamsaInfo {
  /** 1..60 (number in the odd-sign list). */
  number: number
  name: string
  nature: 'benefic' | 'malefic'
}

export interface VargaChart {
  key: VargaKey
  method: string
  /** True for UNVERIFIED experimental vargas/methods (vargas §3.2, §4). */
  experimental: boolean
  /** True for extras with secondary sources only (`SECONDARY_SOURCE_VARGA_KEYS`, vargas §4, §12). */
  unverified: boolean
  positions: Partial<Record<VargaPointId, VargaPosition>>
  /** Lagna sign of this varga (= positions.As.sign). */
  lagnaSign: SignIndex
}

export interface VimshopakaContribution {
  varga: VargaKey
  weight: number
  sign: SignIndex
  signLord: PlanetId
  /** Varga vishwa points 5..20 (vargas §7.2). */
  vishwa: number
  /** weight × vishwa / 20 (vargas §7.3). */
  points: number
}

export interface VimshopakaPlanet {
  /** Score in [5, 20] (vargas §7.3). */
  score: number
  /** 'bphs4' grade names or 'santhanam8' names per `vargas.vimshopaka.grading`. */
  grade: string
  contributions: VimshopakaContribution[]
}

export interface AmsaGroupPlanet {
  goodCount: number
  /** Name from vargas §8 for that count, or null for counts 0..1 / beyond the table. */
  name: string | null
  goodVargas: VargaKey[]
}

export interface VargasResult {
  charts: Partial<Record<VargaKey, VargaChart>>
  /** Vargottama per point for each varga in `vargas.vargottama.charts` (D1 sign == Dn sign; vargas §6). */
  vargottama: Partial<Record<VargaKey, Partial<Record<PointId, boolean>>>>
  shashtiamsa: Partial<Record<PointId, ShashtiamsaInfo>>
  vimshopaka: Record<VimshopakaScheme, Partial<Record<PlanetId, VimshopakaPlanet>>>
  amsaGroups: Record<VimshopakaScheme, Partial<Record<SevenPlanetId, AmsaGroupPlanet>>>
}

// ---------------------------------------------------------------------------------------------------
// Dignities, relationships, aspects, combustion, yuddha (jaimini-misc §1–5, §12; astro-core §7)
// ---------------------------------------------------------------------------------------------------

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

export interface RelationshipsResult {
  /** natural[p][q] = p's natural view of q (BPHS 3.55; jaimini-misc §3.1). Diagonal absent. */
  natural: Record<SevenPlanetId, Partial<Record<SevenPlanetId, NaturalRelation>>>
  /** D1 whole-sign temporal relation (BPHS 3.56). */
  temporal: Record<SevenPlanetId, Partial<Record<SevenPlanetId, TemporalRelation>>>
  /** Panchadha (BPHS 3.57–58). */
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
}

export interface YuddhaPair {
  a: StarPlanetId
  b: StarPlanetId
  /** |signedDiff(λa, λb)| (astro-core §7.4). */
  separationDeg: number
  latA: number
  latB: number
  /** Apparent visual magnitudes (SE pheno_ut attr[4]) — needed for the `brightness` rule (jaimini-misc §12). */
  magA: number | null
  magB: number | null
  winner: StarPlanetId
  /** Rule that decided: e.g. 'northernLatitude', 'lesserLongitude', 'brightness', 'venusAlwaysWins'. */
  rule: string
}

export interface DignityResult {
  /** Dignity label per graha (jaimini-misc §2.4); 'none' for nodes outside their dignity signs. */
  dignity: Record<PlanetId, DignityKey>
  relationships: RelationshipsResult
  grahaAspects: GrahaAspect[]
  /** Rasi drishti: signs aspected by each sign (jaimini-misc §5). */
  rasiAspects: Twelve<SignIndex[]>
  combustion: Record<PlanetId, CombustionInfo>
  yuddha: YuddhaPair[]
}

// ---------------------------------------------------------------------------------------------------
// Jaimini: karakas, arudhas, special lagnas, upagrahas, tara, avasthas (jaimini-misc §6–11)
// ---------------------------------------------------------------------------------------------------

export type KarakaCode = 'AK' | 'AmK' | 'BK' | 'MK' | 'PiK' | 'PK' | 'GK' | 'DK' | 'MK/PK'

export interface KarakaAssignment {
  karaka: KarakaCode
  /** null = vacant ("use sthira karaka", jaimini-misc §6.1). */
  planet: PlanetId | null
  /** Advancement used (degInSign; Rahu 30 − degInSign). */
  advancement: number | null
}

export interface KarakasResult {
  scheme: JaiminiSettings['karaka']['scheme']
  assignments: KarakaAssignment[]
  byPlanet: Partial<Record<PlanetId, KarakaCode>>
}

export interface ArudhaPada {
  /** 1..12 (A1 = AL, A12 = UL under 'twelfth'). */
  house: number
  sign: SignIndex
  /** Lord used for the house sign (after co-lord resolution, jaimini-misc §7.3). */
  lordUsed: PlanetId
  /** True if the BPHS 29.4–5 "10th from" exception was applied. */
  exceptionApplied: boolean
}

/** Lord chosen for Scorpio (7) / Aquarius (10) in arudha computation (jaimini-misc §7.3). */
export interface CoLordResolution {
  sign: 7 | 10
  lord: PlanetId
  /** [Parashari single lord, co-lord]: [Ma, Ke] for Sc, [Sa, Ra] for Aq. */
  candidates: [PlanetId, PlanetId]
  /** Deciding PVR §15.5.1 rule 0..5, 'fallback' ([IMPL] single lord), or 'parashariSingle' (setting). */
  rule: 0 | 1 | 2 | 3 | 4 | 5 | 'fallback' | 'parashariSingle'
}

export interface ArudhasResult {
  padas: ArudhaPada[]
  /** Arudha Lagna sign (A1). */
  al: SignIndex
  /** Upapada sign per `arudha.upapadaHouse`. */
  ul: SignIndex
  /** Which pada is the Upapada: 12 (A12) or 2 (A2, `byLagnaParity` with an even lagna). */
  ulHouse: 2 | 12
  /** Co-lord resolution for Scorpio and Aquarius (jaimini-misc §7.3). */
  coLords: { scorpio: CoLordResolution; aquarius: CoLordResolution }
}

/** Chart-label codes for special points (display §2.5). */
export type SpecialPointCode =
  | 'HL'
  | 'GL'
  | 'BL'
  | 'SL'
  | 'PP'
  | 'Md'
  | 'Gk'
  | 'Dh'
  | 'Vy'
  | 'Pv'
  | 'IC'
  | 'UK'
  | 'Kl'
  | 'Mr'
  | 'Ap'
  | 'Yg'

export interface SpecialLagnasResult {
  /** Sunrise that starts the Vedic day of birth (jaimini-misc §8), or null (polar). */
  sunriseJdUt: JdUt | null
  /** Elapsed minutes since that sunrise. */
  elapsedMinutes: number | null
  /** Ghatis elapsed under `specialLagna.ghatiUnit`. */
  ghatis: number | null
  bhava: number | null
  hora: number | null
  ghati: number | null
  /** Varnada lagna — sign only (jaimini-misc §8.4). */
  varnadaSign: SignIndex | null
  /** Sree lagna (PVR §5.7; UNVERIFIED classically). */
  sree: number | null
  /** Pranapada (BPHS 3.71–74). */
  pranapada: number | null
}

export interface TimeUpagraha {
  lon: number
  /** Instant whose ascendant gives the longitude. */
  instantJdUt: JdUt
  /** Portion number 1..8 within the day/night. */
  portion: number
  night: boolean
}

export interface UpagrahasResult {
  /** Sun-based aprakasha grahas (BPHS 3.61–64). */
  dhuma: number
  vyatipata: number
  parivesha: number
  indrachapa: number
  upaketu: number
  /** Time-based (BPHS 3.66–70; PVR §4.3). null when sunrise/sunset undefined (polar). */
  gulika: TimeUpagraha | null
  mandi: TimeUpagraha | null
  kaala: TimeUpagraha | null
  mrityu: TimeUpagraha | null
  ardhaprahara: TimeUpagraha | null
  yamaghantaka: TimeUpagraha | null
}

export type TaraName =
  | 'Janma'
  | 'Sampat'
  | 'Vipat'
  | 'Kshema'
  | 'Pratyari'
  | 'Sadhana'
  | 'Naidhana'
  | 'Mitra'
  | 'ParamaMitra'

export interface TaraInfo {
  /** Inclusive count from the janma nakshatra, 1..27 (jaimini-misc §10.2). */
  count: number
  /** 1..9 */
  tara: number
  name: TaraName
}

export type BaladiAvastha = 'BALA' | 'KUMARA' | 'YUVA' | 'VRIDDHA' | 'MRITA'
export type JagradadiAvastha = 'JAGRAT' | 'SWAPNA' | 'SUSHUPTI' | 'UNDEFINED'

export interface AvasthasResult {
  baladi: Record<PlanetId, BaladiAvastha>
  jagradadi: Record<PlanetId, JagradadiAvastha>
}

// ---------------------------------------------------------------------------------------------------
// Dashas (dashas.md)
// ---------------------------------------------------------------------------------------------------

export type DashaSystem = 'vimshottari' | 'yogini' | 'ashtottari' | 'chara'
export type YoginiName =
  | 'Mangala'
  | 'Pingala'
  | 'Dhanya'
  | 'Bhramari'
  | 'Bhadrika'
  | 'Ulka'
  | 'Siddha'
  | 'Sankata'

/** Ruler of a period: a graha (vimshottari/ashtottari), a yogini name, or a sign index (chara). */
export type DashaKey = PlanetId | YoginiName | SignIndex

/** dashas §0.5 output record. */
export interface DashaPeriod {
  system: DashaSystem
  /** 1 = MD … 6 = Deha (dashas §0.4). */
  level: number
  key: DashaKey
  /** Keys from level 1 down to this level. */
  path: DashaKey[]
  startJdUt: JdUt
  /** Exactly equals the next sibling's startJdUt (dashas §0.5, §1.1). */
  endJdUt: JdUt
  /** endJdUt <= jdBirthUt (dashas §1.4). */
  beforeBirth: boolean
  /** Chara cycle (1 or 2) / repeated nakshatra-dasha cycle number. */
  cycle?: number
  /** Chara 0-year MD (bphs cycle 1, or cycle 2 of 12 − 12) and its zero-length descendants (dashas §5.4); the UI hides them. */
  zeroLength?: boolean
  /** Yogini dasha only: the graha born from this yogini (BPHS 46.195-199, dashas §3). */
  planet?: PlanetId
  /**
   * Offsets of the boundaries in years from birth under the linear year model (dashas §1.2); needed to map
   * boundaries through the true solar return for `trueSolarSidereal` and for lazy expansion.
   */
  startYearsFromBirth: number
  endYearsFromBirth: number
  /** Children, present only down to `DashaTree.levelsComputed`; deeper levels via `expandDasha`. */
  children?: DashaPeriod[]
}

export interface DashaTree {
  system: DashaSystem
  /** Days per year actually used (dashas §1.2; display §9.6 reads it). NaN never; for trueSolarSidereal the mean value. */
  yearDays: number
  yearLength: DashaYearLength
  /** Levels present in `periods` (eagerly computed: 2 for vimshottari; the rest lazily). */
  levelsComputed: number
  /** Configured maximum levels for this system (e.g. vimshottari.levels). */
  maxLevels: number
  /** Seed longitude used (Moon, or Lagna for vimshottari.seed = lagna). */
  seedLon: number
  /** Elapsed fraction at birth used for the balance (dashas §1.3). */
  elapsedAtBirth: number
  /** Balance of the first MD at birth in years (dashas §2.2). */
  balanceYears: number
  /** Level-1 periods (with children down to levelsComputed). */
  periods: DashaPeriod[]
  /**
   * Ashtottari applicability flag (dashas §4.4); never used to hide data. `null` = undefined for this chart
   * (e.g. `pakshaDayNight` with polar day/night), always with a warning.
   */
  applicable?: boolean | null
  /** Rule that produced `applicable`. */
  applicabilityRule?: string
  /** Birth instant the tree was built for (needed by lazy expansion / running-period lookup). */
  jdBirthUt: JdUt
  /** Nakshatra (0..26) of the seed longitude (nakshatra dashas only). */
  seedNakshatra?: NakshatraIndex
  /** Chara dasha details (dashas §5): MD direction, years per sign for cycles 1 and 2, lord counted to. */
  chara?: CharaDetails
  /** Warnings specific to this dasha (zero-length periods, UNVERIFIED settings, ignored settings). */
  warnings: ChartWarning[]
}

/** dashas §5.2-5.5 intermediate results, exposed for display and cross-checking. */
export interface CharaDetails {
  variant: 'knrao' | 'bphs'
  /** MD direction actually used (after `chara.ketuInSeedReverses`). */
  forward: boolean
  /** The 12 MD signs of one cycle in order (first = Lagna sign). */
  sequence: SignIndex[]
  /** First-cycle years indexed by sign (dashas §5.3). */
  years1: Twelve<number>
  /** Second-cycle years indexed by sign (dashas §5.5). */
  years2: Twelve<number>
  /** Lord counted to, indexed by sign; 'both' = both co-lords in the sign (12 years). */
  lordUsed: Twelve<PlanetId | 'both'>
}

/** Request for lazy expansion of deeper dasha levels (dashas §2.4). Pure: needs no chart recomputation. */
export interface ExpandDashaRequest {
  parent: DashaPeriod
  /** Number of levels to generate below the parent (≥ 1, bounded by the system's max levels). */
  depth: number
  jdBirthUt: JdUt
  settings: CalcSettings
  /**
   * The chart's observer position. Required when `core.positions.topocentric` is on, so that true-solar / time-balance
   * boundaries use the same (topocentric) Sun and Moon as the eager levels (astro-core §2.1, dashas §1.2).
   */
  geo?: GeoPosition
}

export interface DashasResult {
  vimshottari: DashaTree
  yogini: DashaTree
  ashtottari: DashaTree
  chara: DashaTree
}

// ---------------------------------------------------------------------------------------------------
// Panchanga (panchanga.md, astro-core §6)
// ---------------------------------------------------------------------------------------------------

/** One occurrence of a panchanga element. Indices are 0-based (panchanga conventions). */
export interface ElementSpan {
  /** 0-based index (tithi 0..29, nakshatra 0..26, yoga 0..26, karana 0..59, rashi 0..11). */
  index: number
  start: JdUt
  end: JdUt
}

export interface TithiSpan extends ElementSpan {
  paksha: 'shukla' | 'krishna'
  /** 1..15 within the paksha. */
  numberInPaksha: number
}

export interface DayElementSpan extends ElementSpan {
  /** end >= next sunrise (panchanga §9.2). */
  pastNextSunrise: boolean
  /** start > sr0 and end <= sr1 (panchanga §9.3). */
  kshaya: boolean
}

/**
 * Karana name (panchanga §6). The name of karana k = 57/58 depends on `panchanga.karana.fixedOrder`, so the engine
 * resolves it and the UI must display this field rather than re-deriving it from the index.
 */
export type KaranaName =
  | 'Kimstughna'
  | 'Bava'
  | 'Balava'
  | 'Kaulava'
  | 'Taitila'
  | 'Gara'
  | 'Vanija'
  | 'Vishti'
  | 'Shakuni'
  | 'Chatushpada'
  | 'Naga'

export interface MasaInfo {
  /** 0 = Chaitra … 11 = Phalguna. */
  name: number
  adhika: boolean
  /** Amanta only: the following month name is kshaya (panchanga §12.2). */
  kshayaFollows?: boolean
  /** New/full moon bounds of the month. */
  start?: JdUt
  end?: JdUt
}

export interface YearInfo {
  shaka: number
  vsChaitradi: number
  vsKartikadi: number
  kali: number
  /** 0..59 (panchanga §13.3) */
  samvatsaraSouth: number
  /** 0..59 per `panchanga.samvatsara.north` (panchanga §13.4) */
  samvatsaraNorth: number
  /** 0..59, Kartikadi (Gujarati) VS name = (vsKartikadi + 8) mod 60 (panchanga §13.3). */
  samvatsaraKartikadi: number
  /** Running Jovian year index at the instant (approximate, panchanga §13.4). */
  jovianRunning: number
}

export type Ritu = 'Vasanta' | 'Grishma' | 'Varsha' | 'Sharad' | 'Hemanta' | 'Shishira'

export interface SunTimes {
  /** null = circumpolar (astro-core §6.2 flag −2). */
  sunrise: JdUt | null
  sunset: JdUt | null
  nextSunrise: JdUt | null
  definition: SunriseDefinition
}

/** Panchanga at the birth instant (panchanga §8). */
export interface BirthPanchanga {
  sun: SunTimes
  /** null when sunrise is undefined (polar). */
  vara: { index: WeekdayIndex; lord: SevenPlanetId; civilWeekday: WeekdayIndex; differsFromCivil: boolean } | null
  tithi: TithiSpan & { elapsedFraction: number }
  nakshatra: ElementSpan & { pada: Pada; lord: PlanetId; elapsedFraction: number }
  yoga: ElementSpan & { elapsedFraction: number }
  karana: ElementSpan & { name: KaranaName; elapsedFraction: number }
  moonSign: SignIndex
  sunSign: SignIndex
  paksha: 'shukla' | 'krishna'
  masa: { amanta: MasaInfo; purnimanta: MasaInfo }
  year: YearInfo
  ayana: 'uttarayana' | 'dakshinayana'
  ritu: Ritu
  /** Day/night/twilight class of the birth (used by ashtottari pakshaDayNight, bhava bala). null if polar. */
  dayNight: 'day' | 'night' | null
}

export interface TimeSpan {
  start: JdUt
  end: JdUt
}

export interface HoraSpan extends TimeSpan {
  lord: SevenPlanetId
}

export interface ChoghadiyaSpan extends TimeSpan {
  lord: SevenPlanetId
  name: 'Udveg' | 'Amrit' | 'Rog' | 'Labh' | 'Shubh' | 'Chal' | 'Kaal'
}

/** panchanga §16 output record (per civil day). */
export interface DayPanchanga {
  /** Civil date "YYYY-MM-DD" at the place. */
  date: string
  place: Place
  /**
   * Wall-clock UTC offset at local noon of `date` under `time.lmtPolicy` (astro-core §4.4) and whether it is the
   * birthplace LMT (lon × 4 min) rather than an offset of the IANA zone. Times are displayed with this clock.
   */
  civilOffset: { minutes: number; birthplaceLmt: boolean }
  sunriseDefinition: SunriseDefinition
  ayanamsaMode: AyanamsaMode
  sun: SunTimes
  moonSignAtSunrise: SignIndex | null
  sunSignAtSunrise: SignIndex | null
  vara: { index: WeekdayIndex; lord: SevenPlanetId } | null
  tithi: (DayElementSpan & { paksha: 'shukla' | 'krishna'; numberInPaksha: number })[]
  udayaTithi: number | null
  tithiVriddhi: boolean
  nakshatra: (DayElementSpan & { lord: PlanetId; padaEnds: JdUt[] })[]
  udayaNakshatra: number | null
  nakshatraVriddhi: boolean
  yoga: DayElementSpan[]
  udayaYoga: number | null
  karana: (DayElementSpan & { name: KaranaName })[]
  moonRashi: { index: SignIndex; end: JdUt }[]
  sunRashi: { index: SignIndex; sankrantiToday: JdUt | null }
  masa: { amanta: MasaInfo; purnimanta: MasaInfo } | null
  paksha: 'shukla' | 'krishna' | null
  year: YearInfo | null
  ayana: 'uttarayana' | 'dakshinayana' | null
  ritu: Ritu | null
  rahuKalam: TimeSpan | null
  yamaganda: TimeSpan | null
  gulikaKalam: TimeSpan | null
  /** null on Wednesday under `abhijit.wednesday = none`, or polar. */
  abhijit: TimeSpan | null
  /** 15 day muhurtas of D/15 and 15 night muhurtas of N/15 (panchanga §15.2); null if polar. */
  muhurtas: { day: TimeSpan[]; night: TimeSpan[] } | null
  /** 24 horas (panchanga §15.4); empty if polar. */
  horas: HoraSpan[]
  choghadiya: { day: ChoghadiyaSpan[]; night: ChoghadiyaSpan[] } | null
  flags: { nearBoundary: string[]; polarUndefined: boolean }
  warnings: ChartWarning[]
}

// ---------------------------------------------------------------------------------------------------
// Strength (strength.md)
// ---------------------------------------------------------------------------------------------------

/** Ashtakavarga contributor: the seven grahas and the Lagna (strength §A1; spec writes `La`). */
export type AvContributor = SevenPlanetId | 'As'

export interface AshtakavargaResult {
  /** BAV per target planet, indexed by sign (0..8 each). */
  bav: Record<SevenPlanetId, Twelve<number>>
  /** SAV = Σ BAV (0..56 per sign, total 337). */
  sav: Twelve<number>
  /** prastara[target][contributor][sign] ∈ {0,1}. */
  prastara: Record<SevenPlanetId, Record<AvContributor, Twelve<number>>>
  /** After Trikona shodhana (strength §A4). */
  trikona: Record<SevenPlanetId, Twelve<number>>
  /** After Ekadhipatya shodhana (strength §A5). */
  ekadhipatya: Record<SevenPlanetId, Twelve<number>>
  /** Shodhya pinda (strength §A6). */
  pinda: Record<SevenPlanetId, { rasi: number; graha: number; shodhya: number }>
  /** Invariant check results (strength §A3); false raises an INVARIANT_VIOLATION warning. */
  invariantsOk: boolean
  /**
   * Row totals the BAV table in force must give (strength §A2.2): BPHS 48/49/39/54/56/52/39 = SAV 337, or Ju 54 =
   * SAV 335 under `bavVariant = bphsLiteralText`. The display asserts against these (display §8.4a).
   */
  expectedTotals: { bav: Record<SevenPlanetId, number>; sav: number }
}

/** Shadbala components in virupas (strength §B1–B7). */
export interface ShadbalaPlanet {
  uchcha: number
  saptavargaja: number
  /** Per-varga points in the order D1, D2, D3, D7, D9, D12, D30. */
  saptavargajaByVarga: number[]
  ojayugma: number
  kendradi: number
  drekkana: number
  sthana: number
  dig: number
  natonnata: number
  paksha: number
  tribhaga: number
  abda: number
  masa: number
  vara: number
  hora: number
  ayana: number
  yuddha: number
  kala: number
  cheshta: number
  naisargika: number
  drik: number
  total: number
  rupas: number
  /** Required total (virupas) per `strength.shadbala.required`. */
  required: number
  /** total / required. */
  ratio: number
  ishta: number
  kashta: number
  /** Cheshta kendra in degrees (Ma..Sa), else null. */
  cheshtaKendra: number | null
}

export interface BhavaBalaRow {
  bhava: number
  madhya: number
  sign: SignIndex
  digClass: 'nara' | 'chatushpada' | 'keeta' | 'jalachara'
  adhipati: number
  dig: number
  drishti: number
  occupation: number
  dayNight: number
  total: number
}

export interface StrengthResult {
  /** null when sunrise-dependent inputs are undefined (polar). */
  shadbala: Record<SevenPlanetId, ShadbalaPlanet> | null
  bhavaBala: BhavaBalaRow[] | null
  /** Context values used (strength §B12 "Derived" rows). */
  context: {
    abdaLord: SevenPlanetId | null
    masaLord: SevenPlanetId | null
    varaLord: SevenPlanetId | null
    horaLord: SevenPlanetId | null
    birthTimeClass: 'day' | 'night' | 'twilight' | null
    /** Creation ahargana A (strength §B3.4, "elapsed" count) of the civil date at the place. */
    ahargana?: number
    /** Benefic (+1) / malefic (−1) nature used by Paksha and Drik bala (strength §B0.3). */
    nature?: Record<SevenPlanetId, 1 | -1>
    /** Tribhaga period and part index 0..2 (strength §B3.3). */
    tribhaga?: { period: 'day' | 'night'; part: number } | null
    /** Hora index k counted from the Vedic-day sunrise (strength §B3.4). */
    horaIndex?: number | null
    /** Planetary wars (strength §B3.6): victor, loser, amount Δ (virupas) transferred. */
    yuddha?: { victor: SevenPlanetId; loser: SevenPlanetId; amount: number }[]
  } | null
}

// ---------------------------------------------------------------------------------------------------
// Chart result
// ---------------------------------------------------------------------------------------------------

export interface ChartMeta {
  /** App version string. */
  appVersion: string
  /** Swiss Ephemeris library version (`sweph.version()`), e.g. "2.10.04". */
  sweVersion: string
  /** `process.versions.tz` of the computing runtime. */
  tzdataVersion: string
  /** Ephemeris flag used for planets (always contains SEFLG_SWIEPH; astro-core §1.3). */
  ephemerisFlag: number
  /** True if positions are topocentric (chart must be labelled, astro-core §2.1). */
  topocentric: boolean
}

export interface ChartResult {
  input: ChartInput
  /** Effective calculation settings used (snapshot). */
  settings: CalcSettings
  time: TimeResolution & { status: 'ok'; jdUt: JdUt; jdTt: JdTt }
  meta: ChartMeta
  ayanamsa: AyanamsaValue
  bodies: Record<PlanetId, BodyPosition>
  lagna: LagnaPosition
  houses: HousesResult
  vargas: VargasResult
  dignity: DignityResult
  karakas: KarakasResult
  arudhas: ArudhasResult
  specialLagnas: SpecialLagnasResult
  upagrahas: UpagrahasResult
  /** Tara of each graha's nakshatra counted from the janma (Moon) nakshatra (jaimini-misc §10.2). */
  tara: Record<PlanetId, TaraInfo>
  avasthas: AvasthasResult
  dashas: DashasResult
  panchanga: BirthPanchanga
  ashtakavarga: AshtakavargaResult
  strength: StrengthResult
  warnings: ChartWarning[]
}

// ---------------------------------------------------------------------------------------------------
// Saved chart file (GOALS "Boundary": versioned JSON)
// ---------------------------------------------------------------------------------------------------

/** On-disk chart file, JSON, `schemaVersion: 1`. Results are NOT stored; they are recomputed on load. */
export interface SavedChartFile {
  schemaVersion: 1
  /** Stable id (UUID v4) — also the file name stem. */
  id: string
  /** ISO-8601 UTC timestamps. */
  createdAtIso: string
  modifiedAtIso: string
  app: { name: 'jyotish'; version: string }
  input: ChartInput
  /**
   * Resolution recorded at save time (astro-core §4.1 step 5): wall time is in `input`; here the zone id,
   * resolved offset, offset source, tzdata version, jdUt1, jdTt and ΔT. On load, a different re-resolution
   * (e.g. newer tzdata) must be surfaced, not silently replaced.
   */
  resolved: {
    zone: string | null
    offsetMinutes: number
    offsetSource: OffsetSource
    tzdataVersion: string
    jdUt: JdUt
    jdTt: JdTt
    deltaTSeconds: number
    jdConversion: JdConversion
  }
  /** Calculation settings used for this chart (full snapshot). */
  settings: CalcSettings
}

/** Lightweight listing entry for the charts sidebar. */
export interface ChartSummary {
  id: string
  name: string
  /** "YYYY-MM-DD HH:MM:SS" wall time as entered. */
  wallTime: string
  placeName: string
  modifiedAtIso: string
}
