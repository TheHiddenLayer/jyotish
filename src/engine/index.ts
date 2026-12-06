/**
 * Public entry points of the calculation engine (used by the Electron main process and the cross-check runner).
 * Module internals stay importable from their own files (`@engine/<module>`); this barrel lists only the surface the
 * app needs, so that names which exist in several modules (e.g. `rasiAspects`) cannot collide.
 */
export { computeChart, computeChartAt, computeChartForInstant, ENGINE_VERSION, wallTimeAt } from './chart'
export type { ComputeChartOptions, InstantCase, ResolvedTime } from './chart'
export { canonicalDump, DUMP_VARGAS } from './dump'
export type { CanonicalDump } from './dump'
export { EphemerisError, initEphemeris, isEphemerisInitialised, swissEphemerisVersion, sweDeltaTSeconds } from './ephemeris'
export { resolveTime, TimeError, tzdataVersion } from './time'
export { dayPanchanga } from './panchanga'
export { DashaError, expandDasha, seDashaEphemeris } from './dasha'
export { JaiminiError } from './jaimini'
export {
  assertCalcSettings,
  DEFAULT_CALC_SETTINGS,
  DEFAULT_DISPLAY_SETTINGS,
  defaultCalcSettings,
  defaultDisplaySettings,
  mergeCalcSettings,
  mergeDisplaySettings,
  SettingsError,
  validateCalcSettings,
  validateDisplaySettings,
} from './settings'
