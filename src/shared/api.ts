/**
 * Typed IPC contract for `window.jyotish` (preload → main). Invoke-only: every method is a request/response
 * `ipcRenderer.invoke(channel, request)` ↔ `ipcMain.handle(channel, handler)` pair. DOM-safe, types + constants only.
 *
 * Every response is a `Result<T>` envelope; the main process never lets an exception cross the bridge. Errors carry an
 * `EngineErrorCode` so the UI can react (e.g. TIME_UNRESOLVED → show the ambiguity dialog with `resolveTime`).
 */
import type {
  AppSettings,
  CalcSettings,
  ChartInput,
  ChartResult,
  ChartSummary,
  DashaPeriod,
  DayPanchanga,
  DeepPartial,
  DisplaySettings,
  EngineErrorInfo,
  ExpandDashaRequest,
  Place,
  SavedChartFile,
  TimeResolution,
} from './types'

/** Result envelope used by every IPC method. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: EngineErrorInfo }

/** IPC channel names (one per method). */
export const IPC = {
  computeChart: 'jyotish:computeChart',
  resolveTime: 'jyotish:resolveTime',
  searchPlaces: 'jyotish:searchPlaces',
  dayPanchanga: 'jyotish:dayPanchanga',
  expandDasha: 'jyotish:expandDasha',
  listCharts: 'jyotish:listCharts',
  saveChart: 'jyotish:saveChart',
  loadChart: 'jyotish:loadChart',
  deleteChart: 'jyotish:deleteChart',
  getSettings: 'jyotish:getSettings',
  saveSettings: 'jyotish:saveSettings',
  getDefaultSettings: 'jyotish:getDefaultSettings',
  getAppInfo: 'jyotish:getAppInfo',
} as const

export type IpcChannel = (typeof IPC)[keyof typeof IPC]

// ---------------------------------------------------------------------------------------------------
// Request / response payloads
// ---------------------------------------------------------------------------------------------------

export interface ComputeChartRequest {
  input: ChartInput
  /** Full settings snapshot (the renderer holds the merged settings). */
  settings: CalcSettings
}

export interface ResolveTimeRequest {
  input: ChartInput
  settings: CalcSettings
}

export interface SearchPlacesRequest {
  query: string
  /** Maximum number of results (1..100). */
  limit: number
}

export interface DayPanchangaRequest {
  /** Civil date "YYYY-MM-DD" at the place. */
  date: string
  place: Place
  settings: CalcSettings
}

export interface SaveChartRequest {
  /** Omit `id` to create a new chart file; pass an existing id to overwrite it. */
  id?: string
  input: ChartInput
  /** Resolution shown to the user when saving (stored verbatim, astro-core §4.1 step 5). */
  resolved: SavedChartFile['resolved']
  settings: CalcSettings
}

export interface AppInfo {
  appVersion: string
  sweVersion: string
  tzdataVersion: string
  electronVersion: string
  nodeVersion: string
  /** Directory that holds the SE data files. */
  ephePath: string
}

/** The API exposed on `window.jyotish` by the preload script. */
export interface JyotishApi {
  /** Full chart computation (engine chart.ts). Fails with TIME_UNRESOLVED if the local time is ambiguous/nonexistent and no offsetChoice is given. */
  computeChart(req: ComputeChartRequest): Promise<Result<ChartResult>>
  /** astro-core §4: resolve the wall time; returns status ok | ambiguous | nonexistent with candidates. */
  resolveTime(req: ResolveTimeRequest): Promise<Result<TimeResolution>>
  /** Offline place search (GeoNames-derived database). */
  searchPlaces(req: SearchPlacesRequest): Promise<Result<Place[]>>
  /** panchanga §16: panchanga for one civil day at a place. */
  dayPanchanga(req: DayPanchangaRequest): Promise<Result<DayPanchanga>>
  /** dashas §2.4: children of `parent` down to `depth` more levels. Pure, no chart recomputation. */
  expandDasha(req: ExpandDashaRequest): Promise<Result<DashaPeriod[]>>
  listCharts(): Promise<Result<ChartSummary[]>>
  /** Returns the saved file (with its id and timestamps). */
  saveChart(req: SaveChartRequest): Promise<Result<SavedChartFile>>
  loadChart(id: string): Promise<Result<SavedChartFile>>
  deleteChart(id: string): Promise<Result<void>>
  getSettings(): Promise<Result<AppSettings>>
  /** Validates and persists a patch; returns the full merged settings. Invalid keys → INVALID_SETTINGS. */
  saveSettings(patch: { calc?: DeepPartial<CalcSettings>; display?: DeepPartial<DisplaySettings> }): Promise<Result<AppSettings>>
  getDefaultSettings(): Promise<Result<AppSettings>>
  getAppInfo(): Promise<Result<AppInfo>>
}

declare global {
  interface Window {
    jyotish: JyotishApi
  }
}
