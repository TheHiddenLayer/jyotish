/**
 * Implementation of every `JyotishApi` method (src/shared/api.ts) as a function of the raw, untrusted IPC argument.
 * Every handler validates its argument first (../validate), then calls the engine host, storage, places or settings.
 * `invokeHandler` wraps the result in the `Result<T>` envelope: no exception crosses the bridge, and every error
 * carries an EngineErrorCode. A channel whose package has not landed yet validates its request and then answers
 * NOT_IMPLEMENTED (plan C2).
 *
 * One file per unit (plan C2 item 8, ownership plan-final §8): ./engine (engine host), ./storage (chart library),
 * ./places (gazetteer), ./settings (settings.json, D21). Pure (no Electron imports): unit-tested in
 * test/integration/main-handlers.test.ts; registered by ../ipc.ts.
 */
import type { AppInfo, IpcChannel, Result } from '@shared/api'
import { IPC } from '@shared/api'
import { ENGINE_ERROR_CODES, type AppSettings, type EngineErrorCode, type EngineErrorInfo } from '@shared/types'
import type { EngineHost } from '../engineHost'
import type { PlaceIndex } from '../places'
import type { ChartStore, SettingsStore } from '../storage'
import * as V from '../validate'
import { engineHandlers } from './engine'
import { placeHandlers } from './places'
import { settingsHandlers } from './settings'
import { storageHandlers } from './storage'

export interface HandlerDeps {
  /** Stamped into ChartResult.meta.appVersion by the default in-process engine host. */
  appVersion: string
  places: () => Promise<PlaceIndex>
  /** The chart library; a promise while the vault is still opening (main order: settings, window, vault). */
  charts: ChartStore | Promise<ChartStore>
  settings: SettingsStore
  /** The engine host; a promise while it starts. Absent: an in-process host on the already initialised ephemeris. */
  engine?: EngineHost | Promise<EngineHost>
  appInfo: () => AppInfo | Promise<AppInfo>
  /** Called with the new settings after every successful settings write (window background, plan D25). */
  onSettingsSaved?: (settings: AppSettings) => void
}

export type Handler = (arg: unknown) => unknown

/** The handlers of one unit: a subset of the channels. */
export type HandlerMap = Partial<Record<IpcChannel, Handler>>

const ERROR_CODES: ReadonlySet<string> = new Set<string>(ENGINE_ERROR_CODES)

/**
 * Maps an exception to EngineErrorInfo by its `.code` (TimeError, EphemerisError, SettingsError, DashaError,
 * JaiminiError, ValidationError, StorageError, NotImplementedError all carry one). Anything else is INTERNAL.
 */
export function toErrorInfo(e: unknown): EngineErrorInfo {
  const code = typeof e === 'object' && e !== null ? (e as { code?: unknown }).code : undefined
  const message = e instanceof Error ? e.message : String(e)
  const info: EngineErrorInfo = { code: typeof code === 'string' && ERROR_CODES.has(code) ? (code as EngineErrorCode) : 'INTERNAL', message }
  const issues = typeof e === 'object' && e !== null ? (e as { issues?: unknown }).issues : undefined
  if (Array.isArray(issues)) info.details = { issues: issues.map(String).join('; ') }
  return info
}

function appInfoHandlers(deps: HandlerDeps): HandlerMap {
  return {
    [IPC.getAppInfo]: (arg) => {
      V.noArgs(arg)
      return deps.appInfo()
    },
  }
}

export function createHandlers(deps: HandlerDeps): Record<IpcChannel, Handler> {
  const all: HandlerMap = {
    ...engineHandlers(deps),
    ...placeHandlers(deps),
    ...storageHandlers(deps),
    ...settingsHandlers(deps),
    ...appInfoHandlers(deps),
  }
  const out = {} as Record<IpcChannel, Handler>
  for (const channel of Object.values(IPC)) {
    const h = all[channel]
    if (h === undefined) throw new Error(`no handler for IPC channel ${channel}`)
    out[channel] = h
  }
  return out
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
