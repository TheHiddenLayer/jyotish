/**
 * Sky: ayanamsa, positions, sunrise and the Vedic day (astro-core §1–§3, §5–§7). Also the `sky` settings unit
 * (`core.{ayanamsa,nodes,positions,houses,kp,sunrise,motion,combustion,declination}`). Unit file: types/positions
 * (W1 owner E5).
 */
import type { CivilDate, JdUt, NakshatraIndex, Pada, PlanetId, SevenPlanetId, SignIndex, WeekdayIndex } from './core'
import type { BhavaSystem } from './houses'

/**
 * astro-core §2.4 (SE ids in `AYANAMSA_SE_ID`, src/shared/constants/tables.ts). Every mode is selectable
 * (`SELECTABLE_AYANAMSA_MODES`, src/shared/settings/sky.ts), `FAGAN_BRADLEY` (SE 0, the Western sidereal ayanāṃśa)
 * and `USHA_SHASHI` (SE 4) included (astro-core §2.4.2).
 */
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
  | 'FAGAN_BRADLEY'
  | 'USHA_SHASHI'
  | 'USER'

export type NodeType = 'mean' | 'true'
/** astro-core §6.1 `sunrise.definition`. */
export type SunriseDefinition = 'hinduGeometric' | 'discCentreRefracted' | 'upperLimbRefracted'

/** astro-core §10 keys of the `sky` unit (the rest of `core` comes from the time, yuddha and sensitivity units). */
export interface SkySettings {
  ayanamsa: {
    /** DEFAULT 'LAHIRI' (SE id 1), astro-core §2.3. */
    mode: AyanamsaMode
    /** Which ayanamsa value is DISPLAYED; never affects positions (astro-core §2.2). DEFAULT 'true'. */
    display: 'true' | 'mean'
    /**
     * USER ayanāṃśa (astro-core §2.4.1; SE-PRG 11.1), read wherever the USER ayanāṃśa is used: as the chart ayanāṃśa
     * and as the Pañcāṅga calendar ayanāṃśa. Reference epoch t0 as JD TT. DEFAULT 2435553.5 (1956-03-21 0h TT).
     */
    userT0JdTt: number
    /**
     * USER ayanāṃśa: its value V at t0, in degrees. DEFAULT `USER_AYANAMSA_DEFAULT_DEG` = 23.250221199425269, SE's
     * LAHIRI true value at t0, so an unedited USER mode equals LAHIRI (astro-core §2.4.1).
     */
    userAyanT0Deg: number
    /**
     * USER ayanāṃśa (D17, astro-core §2.4.1): whether V is a true (with nutation) or a mean value (the Swiss Ephemeris
     * SE_SIDM_USER convention). With 'true' the engine passes V − Δψ(t0) to SE. DEFAULT 'true' for new settings;
     * settings from before it existed keep 'mean' (D21), so their charts do not move.
     */
    userAyanT0Kind: 'true' | 'mean'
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
     * houses.bhavaSystem = placidus via `applyKpPreset` (src/shared/settings/sky.ts); each value stays overridable,
     * so the engine never re-applies the preset at compute time.
     */
    enabled: boolean
  }
  sunrise: {
    /**
     * DEFAULT 'hinduGeometric' (astro-core §6.1). Used by panchanga, vara, upagrahas, special lagnas, shadbala. It also
     * selects the moonrise and moonset definition (astro-core §6.5; the Moon's 'hinduGeometric' is an app convention,
     * §11 item 13).
     */
    definition: SunriseDefinition
    /** DEFAULT 1013.25 (refracted definitions only, Sun and Moon; astro-core §6.1, §6.5). */
    pressureHPa: number
    /** DEFAULT 15 (refracted definitions only, Sun and Moon; astro-core §6.1, §6.5). */
    temperatureC: number
    /**
     * DEFAULT false: geopos altitude 0. When true, refracted definitions (Sun and Moon) use the horizon dip of the
     * place elevation (Review log change 11, astro-core §6.5); under 'hinduGeometric' it changes only the Moon's
     * topocentric parallax (about 0.1 s at 2500 m).
     */
    useElevation: boolean
    /** DEFAULT 'none': polar case is UNDEFINED, never extrapolated (astro-core §6.2, §6.4). */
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
}

/** Settings unit `sky`: its fragment of CalcSettings. */
export interface SkySettingsUnit {
  core: SkySettings
}

/** Warning codes owned by the sky unit. */
export type PositionsWarningCode =
  | 'SUNRISE_POLAR' //                a Vedic-day event is missing; `data.missing` = VedicDay.missing joined with ',' (astro-core §6.4.3)
  | 'TOPOCENTRIC' //                  positions.topocentric = true; chart must be labelled (astro-core §2.1)

// ---------------------------------------------------------------------------------------------------
// The usable ephemeris range (astro-core §1.3.1)
// ---------------------------------------------------------------------------------------------------

/**
 * `ephemerisRange()` (astro-core §1.3.1): the range the Swiss Ephemeris files present in the ephemeris directory cover,
 * derived once by `initEphemeris`. Every engine range check reads it; the static copies in src/shared/constants/time.ts
 * equal it for the bundled files.
 */
export interface EphemerisRange {
  /** Present 600-year blocks NN (files `sepl_NN.se1` and `semo_NN.se1`) of the run containing 18, ascending. */
  blocks: readonly number[]
  /** Nominal bounds of the run, JD TT at 0h: [julday(100·NN_lo, 1, 1), julday(100·NN_hi + 600, 1, 1)]. */
  nominalJdTt: readonly [number, number]
  /** First JD UT at which every body comes from the files, rounded up to 0.001 d. */
  jdUtMin: number
  /** Last JD UT at which every body comes from the files, rounded down to 0.001 d. */
  jdUtMax: number
  /** Earliest accepted civil date: its 0h UT is ≥ jdUtMin + 30 d. */
  civilMin: Readonly<CivilDate>
  /** Latest accepted civil date: its end (0h UT + 1 d) is ≤ jdUtMax − 30 d. */
  civilMax: Readonly<CivilDate>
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

/**
 * The Moon's phase at the chart instant (astro-core §2.8): from the chart's own Sun and Moon positions, in the chart's
 * frame. Feeds the Moon porthole and the inspector ("Waning · 2.1% lit at birth"); never computed in the renderer.
 */
export interface MoonPhase {
  /** k = (1 + cos i) / 2 in [0, 1] (MEEUS 48.1). */
  illuminatedFraction: number
  /** elongationDeg < 180: the śukla pakṣa of the same frame (half-open: exact new moon waxing, exact full moon waning). */
  waxing: boolean
  /** norm(λMo − λSu) of the stored sidereal longitudes, [0, 360). */
  elongationDeg: number
  /** Phase angle Sun–Moon–observer i, [0, 180] (MEEUS 48.3, with the 3-D elongation ψ of 48.2). */
  phaseAngleDeg: number
  /** Echoes `positions.topocentric`. */
  frame: 'geocentric' | 'topocentric'
}

/** One graha at the chart instant (astro-core §2, §3, §7.1, §7.3); the planet-table fields are astro-core §2.7. */
export interface BodyPosition extends LongitudePoint {
  id: PlanetId
  /**
   * Ecliptic latitude of date, degrees, signed (north +), geocentric or topocentric with the chart (astro-core §2.7).
   * Exactly +0 for Rahu and Ketu, whatever the node type: a node lies on the ecliptic by definition.
   */
  lat: number
  /** Distance in AU as SE returns it (nodes: the value SE returns for the node; Ketu copies Rahu). */
  distanceAu: number
  /** Sidereal longitude speed, °/day, signed (astro-core §2.2: tropical speed − true-ayanāṃśa rate). Ketu = Rahu. */
  speedLon: number
  /** Latitude speed, °/day; exactly +0 for Rahu and Ketu (astro-core §2.7). */
  speedLat: number
  /** The Moon's phase (astro-core §2.8). Present on the Moon only; the other grahas have no `phase` key. */
  phase?: MoonPhase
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

/** The Moon's BodyPosition: it always carries `phase` (astro-core §2.8). */
export type MoonBodyPosition = BodyPosition & { id: 'Mo'; phase: MoonPhase }

/** The nine grahas as `bodyPositions` returns them: the Moon with its phase. */
export type BodyPositions = Record<PlanetId, BodyPosition> & { Mo: MoonBodyPosition }

export interface AyanamsaValue {
  mode: AyanamsaMode
  /** SE sidereal-mode id (astro-core §2.4). */
  seId: number
  /**
   * True ayanamsa (with nutation): get_ayanamsa_ex_ut(jdUt, SEFLG_SWIEPH) (astro-core §1.2); under TRUE_CITRA,
   * TRUE_REVATI and TRUE_PUSHYA with SEFLG_NOGDEFL added, so the reference star's light deflection is left out
   * (astro-core §2.2.1, Port-C ruling C1).
   */
  trueDeg: number
  /** Mean ayanamsa: the same call with SEFLG_NONUT added. */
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
// The Vedic day (astro-core §6.4): the single polar predicate for every sunrise-anchored quantity
// ---------------------------------------------------------------------------------------------------

/** A sunrise-anchored event that may be missing near the poles (`SUNRISE_POLAR` `data.missing`). */
export type VedicDayEvent = 'sunrise' | 'sunset' | 'nextSunrise'

/**
 * `vedicDayAt(t, geo, settings)` (astro-core §6.4.3): the Vedic day containing instant t (from its sunrise to the next
 * sunrise) and which sunrise-anchored quantities are defined. Pañcāṅga, shadbala, the special lagnas and the iṣṭakāla
 * consume these flags; nothing re-derives them. Every instant of one Vedic day gives the same events and vara.
 */
export interface VedicDay {
  /** R(n), the sunrise that starts the Vedic day n of t, or null when t lies in no Vedic day (polar). */
  sunrise: JdUt | null
  /** The first sunset after `sunrise` when it falls before the day's end (`nextSunrise ?? sunrise + 1 d`), else null. */
  sunset: JdUt | null
  /** R(n + 1), the sunrise that ends the Vedic day, or null (no further look-ahead). */
  nextSunrise: JdUt | null
  /**
   * Weekday (n + 1 + dateLineShift) mod 7, 0 = Sunday, and its lord; null exactly when `sunrise` is null. The vara is
   * the day's sunrise-to-sunrise identity and needs no sunset (astro-core §6.4.3).
   */
  vara: { index: WeekdayIndex; lord: SevenPlanetId } | null
  /** 'day' if `flags.dayParts` and t < sunset; 'night' if `flags.night` and t ≥ sunset; else null. */
  dayNight: 'day' | 'night' | null
  flags: {
    /** sunset exists (sunrise < sunset < end): Rāhu kāla, Yamagaṇḍa, Gulika kāla, Abhijit, day horās and choghaḍiyā. */
    dayParts: boolean
    /** sunrise exists (then sunrise ≤ t < end): the iṣṭakāla and the ghaṭī-based special lagnas are defined. */
    ishta: boolean
    /** sunset and nextSunrise exist: night horās and choghaḍiyā, dayNight = 'night', kṣaya and vṛddhi. */
    night: boolean
  }
  /**
   * The events an existing day lacks, as the null members of [sunset, nextSunrise] in that order; `['sunrise']` when t
   * lies in no Vedic day (the later events are then undefined, not missing). Empty for an ordinary day.
   */
  missing: VedicDayEvent[]
}

/**
 * `varaCivilShift(day, civil)` (astro-core §6.4.3, G6 in the clock frame): s with vara ≡ weekday(civil) + s (mod 7),
 * where `civil` is the clock date of the same instant (the chart's civil date at its resolved offset).
 * - +1: the Vedic day began at a sunrise before the clock midnight that starts the date it is named for (near the
 *   polar circles, or where the zone clock runs behind local mean time, e.g. Vorkuta on Moscow time).
 * - −1: the Vedic day of an earlier date still runs: the instant is before its own date's sunrise, or that date has none.
 * - 0: the vara is the civil weekday.
 * - −2 only with a clock more than 11 h 43 min ahead of local mean time (beyond the whole-day date-line shift).
 */
export type VaraCivilShift = -2 | -1 | 0 | 1

/**
 * `civilDaySunrise(civil, clock, geo, settings)` (astro-core §6.4.1, "two frames"): how the day view of a clock (civil)
 * date falls on that date's clock, so a consumer labels it instead of re-deriving it.
 */
export interface CivilDaySunrise {
  /** `sunriseOnCivilDate` of the date: the sunrise of the Vedic day named for it, or null. */
  sunrise: JdUt | null
  /**
   * The clock date `sunrise` falls on, relative to the date: 'previous' when it is before the clock midnight that starts
   * the date (a clock behind local mean time, e.g. Vorkuta on Moscow time); 'next' only with a clock more than
   * 11 h 43 min ahead of local mean time; null when `sunrise` is null.
   */
  sunriseClockDate: 'previous' | 'same' | 'next' | null
  /**
   * When `sunrise` is null although the Sun rises during the clock date: the first such sunrise and its kind, else
   * null. 'startsNextDay' (kind (a)): it starts the Vedic day named for the next date. 'beforeLocalMeanMidnight'
   * (kind (b)): it starts the date's own Vedic day but falls before local mean midnight, which the PF bound rejects.
   * Such a date has no vara, sunrise, kālas or day muhūrtas, but must not be shown as "the Sun does not rise".
   */
  clockSunrise: { at: JdUt; kind: 'startsNextDay' | 'beforeLocalMeanMidnight' } | null
}

/** `nextMoonEvent(t, geo, settings, kind)` (astro-core §6.5): moonrise or moonset, the Sun's definition family. */
export type MoonEventKind = 'rise' | 'set'

/** One moonrise or moonset (`moonEventsBetween`, astro-core §6.5). */
export interface MoonEvent {
  kind: MoonEventKind
  jdUt: JdUt
}
