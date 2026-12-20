/**
 * Chart warnings and engine error codes. `WarningCode` is the union of the per-unit unions, each declared in its
 * unit file, so a package adds its codes without touching this frozen hub (plan E0 item 1).
 * Severity tiers (D22): `warning` and `error` render as a persistent banner; `info` goes in the "ⓘ n" popover.
 */
import type { ChartWarningCode } from './chart'
import type { DashaWarningCode } from './dashas'
import type { DignityWarningCode } from './dignity'
import type { HousesWarningCode } from './houses'
import type { JaiminiWarningCode } from './jaimini'
import type { MatchingWarningCode } from './matching'
import type { PanchangaWarningCode } from './panchanga'
import type { PlaceWarningCode } from './place'
import type { PointsWarningCode } from './points'
import type { PositionsWarningCode } from './positions'
import type { SensitivityWarningCode } from './sensitivity'
import type { StorageWarningCode } from './storage'
import type { StrengthWarningCode } from './strength'
import type { TimeWarningCode } from './time'
import type { TransitsWarningCode } from './transits'
import type { UnknownTimeWarningCode } from './unknownTime'
import type { VargasWarningCode } from './vargas'
import type { YogasWarningCode } from './yogas'

/** Codes that belong to no single unit. */
export type GeneralWarningCode =
  | 'INVARIANT_VIOLATION' //          e.g. ashtakavarga totals (strength §A3); never silently ignored
  | 'UNVERIFIED_RULE' //              a non-default, UNVERIFIED setting is active, or a secondary-source-only varga is charted
  | 'EXPERIMENTAL' //                 experimental varga/method shown (vargas §3.2, §4)

export type WarningCode =
  | GeneralWarningCode
  | PlaceWarningCode
  | TimeWarningCode
  | SensitivityWarningCode
  | HousesWarningCode
  | PositionsWarningCode
  | DignityWarningCode
  | VargasWarningCode
  | JaiminiWarningCode
  | PanchangaWarningCode
  | StrengthWarningCode
  | DashaWarningCode
  | StorageWarningCode
  | YogasWarningCode
  | MatchingWarningCode
  | PointsWarningCode
  | TransitsWarningCode
  | UnknownTimeWarningCode
  | ChartWarningCode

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

/** Every engine / IPC error code, in declaration order (runtime list for validators and exhaustive tests). */
export const ENGINE_ERROR_CODES = [
  'EPHEMERIS_FILE', //       SE did not use the Swiss Ephemeris files (Moshier fallback is never allowed; astro-core §1.3)
  'EPHEMERIS_ERROR', //      SE returned flag < 0 or an error string
  'DATE_OUT_OF_RANGE', //    civil date outside 1800-02-01 .. 2399-11-30 or JD outside the usable file range (astro-core §1.3)
  'INVALID_INPUT', //        malformed ChartInput / place / zone
  'INVALID_SETTINGS', //     settings failed validation
  'TIME_UNRESOLVED', //      ambiguous/nonexistent local time without a valid offsetChoice (astro-core §4.3)
  'TIME_ISHTAKALA_RANGE', // ishtakala outside [sunrise, next sunrise) of its Vedic day (plan E4 item 6)
  'TIME_ISHTAKALA_POLAR', // ishtakala on a day without a sunrise or next sunrise (plan E4 item 6)
  'NOT_FOUND', //            chart file not found
  'IO_ERROR', //             storage failure
  'VAULT_LOCKED', //         the chart library is locked or its key does not match; nothing is written (plan E1)
  'NOT_IMPLEMENTED', //      a vault action without its host, or a request the browser preview cannot answer (plan C2)
  'CANCELLED', //            a long request was cancelled by a newer one or by the user (plan E18)
  'TIMEOUT', //              an engine host did not answer in time (plan E18)
  'ENGINE_UNAVAILABLE', //   the engine host crashed and its one replay failed (plan E18)
  'INTERNAL', //             invariant violated / unexpected
] as const

export type EngineErrorCode = (typeof ENGINE_ERROR_CODES)[number]

export interface EngineErrorInfo {
  code: EngineErrorCode
  message: string
  details?: Record<string, string | number | boolean | null>
}
