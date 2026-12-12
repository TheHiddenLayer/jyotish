/** Dashas (dashas.md) and the `dasha` settings unit. Unit file: types/dashas (W1 owner E14). */
import type { CalcSettings, JdUt, NakshatraIndex, PlanetId, SignIndex, Twelve } from './core'
import type { GeoPosition } from './positions'
import type { BirthplaceClockSegment } from './time'
import type { ChartWarning } from './warnings'

/** dashas §1.2 year lengths. `calendarYear` and `trueSolarSidereal` are the two non-linear ones (§1.2.1, §1.2.2). */
export type DashaYearLength =
  | 'sidereal'
  | 'julian'
  | 'gregorian'
  | 'tropical'
  | 'savana'
  | 'suryaSiddhanta'
  | 'calendarYear'
  | 'trueSolarSidereal'
  | 'custom'

/** `dasha.chara.yearLength` (dashas §1.2.3): `inherit` = `dasha.yearLength`, or a year length for Chara only. */
export type CharaYearLength = 'inherit' | DashaYearLength

/**
 * The chart's calendar zone `Z` (dashas §1.2.2): the birthplace's clock when the time resolution carries one
 * (`TimeResolution.birthplaceClock`, SCOPE rulings 9 and 11: the clock the birthplace kept at each instant, read through
 * `clockSegmentAt`), else the birth place's IANA zone when the birth offset came from that zone's rules, otherwise the
 * fixed offset actually used at birth. `birthUtcMs` is the birth instant in whole UTC milliseconds whose wall reading
 * under the offset used is exactly the entered wall time (entered date and time minus round(60000 × offsetMinutes); the
 * time resolution's `utcIso` when no clock time was entered, §1.2.2 `Z.birthUtcMs`); without it the birth wall time is
 * read from `jdBirthUt` (§1.2.2 `u0`). A clock reads the offset used at birth at the birth itself (the engine's birth
 * segment: a pin or a reading chosen in a gap keeps its offset, SCOPE ruling 11), so `o0` is that offset (§1.2.2).
 */
export type DashaCalendarZone =
  | { kind: 'iana'; zone: string; birthUtcMs?: number }
  | { kind: 'fixed'; offsetMinutes: number; birthUtcMs?: number }
  | { kind: 'clock'; segments: readonly BirthplaceClockSegment[]; birthUtcMs?: number }

/**
 * Most segments a birthplace clock may have in a calendar zone (dashas §1.2.2): a territory's legal clock has under ten.
 * The IPC bound of the main validator and the engine's check; here so that the main process need not load the engine.
 */
export const MAX_CLOCK_SEGMENTS = 256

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
    /** DEFAULT 'inherit' = `dasha.yearLength`; any other value applies to Chara dasha only (dashas §1.2.3). */
    yearLength: CharaYearLength
  }
}

/** Settings unit `dasha`: its fragment of CalcSettings. */
export interface DashaSettingsUnit {
  dasha: DashaSettings
}

/** Warning codes owned by the dasha unit. */
export type DashaWarningCode =
  | 'DASHA_ZERO_LENGTH' //            chara bphs 0-year MD (dashas §5.4)
  | 'DASHA_RANGE_LIMITED' //          trueSolarSidereal MDs omitted: a boundary is outside the ephemeris (dashas §1.2 R1)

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

/**
 * `dashaSeedSensitivity` (dashas §1.8; plan E14, D24): signed days of boundary shift per minute of birth-time shift,
 * measured at the end of the first MD, from the seed speed, the true balance span of the seed and the tree's year
 * model. `null` for Chara (no balance) and when the first MD is omitted (trueSolarSidereal, R1).
 */
export interface DashaSeedSensitivity {
  system: Exclude<DashaSystem, 'chara'>
  /** `(a − edot·n·ydEff) / 1440`; negative = a later birth time moves the dates earlier. */
  daysPerMinute: number
  /** The balance span: one nakṣatra (13°20′), the Aṣṭottarī group, or the Abhijit part (`bphs28Abhijit`). */
  basis: 'nakshatra' | 'ashtottariGroup' | 'abhijitPart'
  /** `dasha.balanceMethod` actually used (the Lagna seed always uses longitude, dashas §2.6). */
  method: 'longitude' | 'time'
  seed: 'moon' | 'lagna'
  /** Span in degrees (longitude method), else null. */
  spanDeg: number | null
  /** Span in days (time method: bhabhog, times the group size for Aṣṭottarī), else null. */
  spanDays: number | null
  /** Seed speed at birth, degrees per day (Moon: SE speed; Lagna: ±60 s central difference). */
  seedSpeedDegPerDay: number
  /** Full years of the first lord, `n`. */
  firstLordYears: number
  /** Effective year length at the first-MD end, `ydEff` (days). */
  yearDaysEff: number
  /** `E`: the first-MD end (JD UT) the rate refers to. */
  measuredAt: JdUt
}

export interface DashaTree {
  system: DashaSystem
  /**
   * Days per year (dashas §1.2). Display reads it for durations: display §9.6.1 "Period durations (daśā years)".
   * Never NaN. For `trueSolarSidereal` the mean sidereal year and for `calendarYear` the mean
   * Gregorian year 365.2425: under these two it only converts fractions of a month to days and is NOT the length of a
   * daśā year, so a surface stating the year length checks `dashaYearModel(yearLength)` (src/shared/settings/dasha.ts)
   * and prints the model instead of this number.
   */
  yearDays: number
  /** The effective year length of this tree (for Chara after `chara.yearLength`; never 'inherit'). */
  yearLength: DashaYearLength
  /** The calendar zone `Z` the anniversaries were taken in; present iff `yearLength` is 'calendarYear' (dashas §1.2.2). */
  calendarZone?: DashaCalendarZone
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
  /**
   * Seed sensitivity (dashas §1.8); null for Chara, when the first MD is omitted (R1), or when the seed speed is
   * unavailable (no ephemeris given to the engine). The UI hides the line while it is null or absent (D24). The engine
   * always sets it; it is optional only for hand-built trees (renderer mock).
   */
  seedSensitivity?: DashaSeedSensitivity | null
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
  /**
   * The tree's `calendarZone`. Required when the parent's effective year length is 'calendarYear', so that lazy
   * children are bit-identical to eager ones (dashas §1.2.2, §2.4).
   */
  calendarZone?: DashaCalendarZone
}

/** dashas §2.5 `dashaAt`: which side of an exact boundary matches. */
export type DashaAtSide = 'right' | 'left'

/** dashas §2.5 `dashaAt` result: the running chain MD → AD → PD … at an instant (periods without children). */
export interface DashaAtResult {
  system: DashaSystem
  jdUt: JdUt
  side: DashaAtSide
  /** Levels requested (after clamping to 1 … tree.maxLevels). */
  depth: number
  status: 'running' | 'beforeTimeline' | 'afterTimeline' | 'noTimeline'
  /** One period per level from level 1, `depth` entries while running; empty outside the timeline. */
  chain: DashaPeriod[]
}

export interface DashasResult {
  vimshottari: DashaTree
  yogini: DashaTree
  ashtottari: DashaTree
  chara: DashaTree
}
