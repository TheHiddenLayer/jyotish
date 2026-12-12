/**
 * Shared contracts between the engine (src/engine), the Electron main process, the preload bridge
 * and the renderer. Types only (plus a few literal-union helper arrays); no runtime dependencies.
 * `src/shared/types.ts` is the barrel over the unit files in this folder.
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
 *
 * Unit files (plan-final §8): each unit file is owned by one package; this file and the barrel are frozen hubs.
 * Calculation settings are composed here from the per-unit fragments (`<Unit>SettingsUnit`), so a unit can add,
 * move or remove its own keys without touching this file (src/shared/settings/<unit>.ts holds the runtime side).
 */
import type { DashaSettingsUnit } from './dashas'
import type { YuddhaSettingsUnit } from './dignity'
import type { DisplaySettings } from './display'
import type { AvasthaSettingsUnit, JaiminiSettingsUnit } from './jaimini'
import type { MatchingSettingsUnit } from './matching'
import type { PanchangaSettingsUnit } from './panchanga'
import type { PointsSettingsUnit } from './points'
import type { SkySettingsUnit } from './positions'
import type { SensitivitySettingsUnit } from './sensitivity'
import type { StrengthSettingsUnit } from './strength'
import type { TimeSettingsUnit } from './time'
import type { TransitSettingsUnit } from './transits'
import type { VargaSettingsUnit } from './vargas'
import type { YogaSettingsUnit } from './yogas'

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

/** A civil (proleptic Gregorian) calendar date at a place, without a time of day. */
export interface CivilDate {
  year: number
  /** 1..12 */
  month: number
  /** 1..31 */
  day: number
}

// ---------------------------------------------------------------------------------------------------
// Settings composition (every key named across docs/spec/*.md; defaults and schema: src/shared/settings/*)
// ---------------------------------------------------------------------------------------------------

/**
 * All calculation settings: the intersection of every settings unit's fragment (src/shared/settings/<unit>.ts).
 * Display settings are separate (display §3) and never change computed values.
 */
export type CalcSettings = {
  /** Settings schema version (bump on incompatible change; default changes use the defaults epoch instead, D21). */
  schemaVersion: 1
} & SkySettingsUnit &
  TimeSettingsUnit &
  YuddhaSettingsUnit &
  SensitivitySettingsUnit &
  VargaSettingsUnit &
  AvasthaSettingsUnit &
  JaiminiSettingsUnit &
  DashaSettingsUnit &
  PanchangaSettingsUnit &
  StrengthSettingsUnit &
  PointsSettingsUnit &
  YogaSettingsUnit &
  MatchingSettingsUnit &
  TransitSettingsUnit

/** astro-core §10 (settings summary): the `core` group, composed from the sky, time, yuddha and sensitivity units. */
export type AstroCoreSettings = CalcSettings['core']
/** jaimini-misc §0.3: the `jaimini` group, composed from the jaimini, yuddha and avastha units. */
export type JaiminiSettings = CalcSettings['jaimini']
/** strength §B11: the `strength` group, composed from the strength and yuddha units. */
export type StrengthSettings = CalcSettings['strength']

/** Recursive partial used for settings patches coming from the UI. */
export type DeepPartial<T> = T extends readonly (infer U)[]
  ? U[]
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T

/** Both settings groups as persisted by the main process. */
export interface AppSettings {
  calc: CalcSettings
  display: DisplaySettings
}
