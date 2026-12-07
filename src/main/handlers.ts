/**
 * Implementation of every `JyotishApi` method (src/shared/api.ts) as a function of the raw, untrusted IPC argument.
 * Every handler validates its argument first (./validate), then calls the engine or storage. `invokeHandler` wraps
 * the result in the `Result<T>` envelope: no exception crosses the bridge, and every error carries an EngineErrorCode.
 * Pure (no Electron imports): unit-tested in test/integration/main-handlers.test.ts; registered by ./ipc.ts.
 */
import type { AppInfo, IpcChannel, Result } from '@shared/api'
import { IPC } from '@shared/api'
import type { EngineErrorCode, EngineErrorInfo } from '@shared/types'
import { computeChart, dayPanchanga, expandDasha, resolveTime, seDashaEphemeris } from '@engine/index'
import type { PlaceIndex } from './places'
import { type ChartStore, defaultAppSettings, type SettingsStore } from './storage'
import * as V from './validate'

export interface HandlerDeps {
  appVersion: string
  places: () => Promise<PlaceIndex>
  charts: ChartStore
  settings: SettingsStore
  appInfo: () => AppInfo
}

export type Handler = (arg: unknown) => unknown

const ERROR_CODES: ReadonlySet<EngineErrorCode> = new Set<EngineErrorCode>([
  'EPHEMERIS_FILE',
  'EPHEMERIS_ERROR',
  'DATE_OUT_OF_RANGE',
  'INVALID_INPUT',
  'INVALID_SETTINGS',
  'TIME_UNRESOLVED',
  'NOT_FOUND',
  'IO_ERROR',
  'INTERNAL',
])

/**
 * Maps an exception to EngineErrorInfo by its `.code` (TimeError, EphemerisError, SettingsError, DashaError,
 * JaiminiError, ValidationError, StorageError all carry one). Anything else is INTERNAL.
 */
export function toErrorInfo(e: unknown): EngineErrorInfo {
  const code = typeof e === 'object' && e !== null ? (e as { code?: unknown }).code : undefined
  const message = e instanceof Error ? e.message : String(e)
  const info: EngineErrorInfo = { code: typeof code === 'string' && ERROR_CODES.has(code as EngineErrorCode) ? (code as EngineErrorCode) : 'INTERNAL', message }
  const issues = typeof e === 'object' && e !== null ? (e as { issues?: unknown }).issues : undefined
  if (Array.isArray(issues)) info.details = { issues: issues.map(String).join('; ') }
  return info
}

export function createHandlers(deps: HandlerDeps): Record<IpcChannel, Handler> {
  return {
    [IPC.computeChart]: (arg) => {
      const req = V.computeChartRequest(arg)
      return computeChart(req.input, req.settings, { appVersion: deps.appVersion })
    },
    [IPC.resolveTime]: (arg) => {
      const req = V.resolveTimeRequest(arg)
      return resolveTime(req.input, req.settings)
    },
    [IPC.searchPlaces]: async (arg) => {
      const req = V.searchPlacesRequest(arg)
      return (await deps.places()).search(req.query, req.limit)
    },
    [IPC.dayPanchanga]: (arg) => {
      const req = V.dayPanchangaRequest(arg)
      return dayPanchanga(req.date, req.place, req.settings)
    },
    [IPC.expandDasha]: (arg) => {
      const req = V.expandDashaRequest(arg)
      // dashas §1.2/§1.3: an ephemeris is needed only for trueSolarSidereal / time balance. It is built exactly as
      // computeChart builds it (chart.ts), with the chart's observer position, so lazily expanded boundaries are
      // bit-identical to eager ones; seDashaEphemeris ignores geo unless core.positions.topocentric is on.
      return expandDasha(req, seDashaEphemeris(req.settings, req.geo ?? null))
    },
    [IPC.listCharts]: (arg) => {
      V.noArgs(arg)
      return deps.charts.list()
    },
    [IPC.saveChart]: (arg) => deps.charts.save(V.saveChartRequest(arg)),
    [IPC.loadChart]: (arg) => deps.charts.load(V.chartId(arg)),
    [IPC.deleteChart]: async (arg) => {
      await deps.charts.delete(V.chartId(arg))
      return undefined
    },
    [IPC.getSettings]: (arg) => {
      V.noArgs(arg)
      return deps.settings.get()
    },
    [IPC.saveSettings]: (arg) => deps.settings.save(V.settingsPatch(arg)),
    [IPC.getDefaultSettings]: (arg) => {
      V.noArgs(arg)
      return defaultAppSettings()
    },
    [IPC.getAppInfo]: (arg) => {
      V.noArgs(arg)
      return deps.appInfo()
    },
  }
}

/** Run one handler and wrap the outcome in the Result envelope; unexpected failures are reported via `log`. */
export async function invokeHandler(h: Handler, arg: unknown, log?: (channelError: EngineErrorInfo, e: unknown) => void): Promise<Result<unknown>> {
  try {
    return { ok: true, value: await h(arg) }
  } catch (e) {
    const error = toErrorInfo(e)
    log?.(error, e)
    return { ok: false, error }
  }
}
