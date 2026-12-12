/**
 * Public entry points of the calculation engine (used by the Electron main process and the cross-check runner).
 * Module internals stay importable from their own files (`@engine/<module>`); this barrel lists only the surface the
 * app needs, so that names which exist in several modules (e.g. `rasiAspects`) cannot collide.
 */
export { computeChart, computeChartAt, computeChartForInstant, ENGINE_VERSION, resolveChartTime, wallTimeAt } from './chart'
export type { BaseChart, ChartContext, ComputeChartOptions, InstantCase, ResolvedTime } from './chart'
export { canonicalDump, dashasExtDump, dumpAshtottariForce, DASHAS_EXT_CHAIN_OFFSETS, DUMP_VARGAS, panchangaExtDump } from './dump'
export type { CanonicalDump, DumpDashasExt, DumpPanchangaExt } from './dump'
export { STRENGTH_EXT_VARGAS, strengthExtDump } from './dumpStrengthExt'
export type { DumpStrengthExt } from './dumpStrengthExt'
export { EphemerisError, initEphemeris, isEphemerisInitialised, swissEphemerisVersion, sweDeltaTSeconds } from './ephemeris'
export { resolveTime, TimeError, tzdataVersion } from './time'
export { dayPanchanga } from './panchanga'
export { vedicDayPanchanga } from './panchangaPeriods'
export { DashaError, expandDasha, seDashaEphemeris } from './dasha'
export { JaiminiError } from './jaimini'
export { NotImplementedError } from './notImplemented'
export { computeMatch } from './matching'
export { transitLedger } from './transits'
// The instrument entries (docs/spec/redesign/IC.md §3, §7.2, §9); each IR package fills in its own file.
export { sunMoonSeries, transitSeries } from './series'
export { panchangaCycle } from './panchangaCycle'
export { calendarYear } from './calendarYear'
export { doubleTransitSpans, gocaraAspectSpans, transitContacts, transitSignSpans } from './transitSpans'
export { synodicCycle } from './synodic'
export { chartBhavesha } from './bhavesha'
export { bhavaLinks } from './bhavaLinks'
export { dashaBoundaryEnvelope, expandDashaWindow } from './dasha/window'
export { sensitivityWindow, wallAt } from './sensitivityWindow'
export { advancementRange, karakaDay, karakaOrderStability } from './karakaStability'
export { nextKakshyaBindu } from './kakshyaNext'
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
