/**
 * Access to the IPC API. The real bridge is `window.jyotish` (src/preload). The mock in ./mock is loaded ONLY in a
 * Vite dev build (`import.meta.env.DEV`) when `window.jyotish` is undefined (plain-browser development). In production
 * builds the branch is statically false, so the mock chunk is not emitted at all.
 */
import type { JyotishApi, Result } from '@shared/api'

export interface ApiHandle {
  api: JyotishApi
  mock: boolean
}

const REQUIRED: readonly (keyof JyotishApi)[] = [
  'computeChart', 'resolveTime', 'searchPlaces', 'dayPanchanga', 'expandDasha', 'listCharts', 'saveChart', 'loadChart',
  'deleteChart', 'getSettings', 'saveSettings', 'getDefaultSettings', 'getAppInfo',
]

export class BridgeError extends Error {}

export async function loadApi(): Promise<ApiHandle> {
  if (typeof window.jyotish === 'undefined') {
    if (import.meta.env.DEV) {
      const { createMockApi } = await import('./mock/mockApi')
      return { api: createMockApi(), mock: true }
    }
    throw new BridgeError('The preload bridge (window.jyotish) is not available.')
  }
  const bridge = window.jyotish as Partial<JyotishApi>
  const missing = REQUIRED.filter((k) => typeof bridge[k] !== 'function')
  if (missing.length) throw new BridgeError(`The preload bridge is missing: ${missing.join(', ')}`)
  return { api: window.jyotish, mock: false }
}

/** Unwrap a Result, throwing an Error carrying the engine code. */
export class EngineCallError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

export function unwrap<T>(r: Result<T>): T {
  if (r.ok) return r.value
  throw new EngineCallError(r.error.code, r.error.message)
}

export function errorText(e: unknown): string {
  if (e instanceof EngineCallError) return `${e.code}: ${e.message}`
  if (e instanceof Error) return e.message
  return String(e)
}
