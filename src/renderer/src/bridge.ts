/**
 * The window's IPC bridge: `window.jyotish` (src/preload), or, in a Vite dev build only (`import.meta.env.DEV`) when
 * `window.jyotish` is undefined (plain-browser development), the mock in ./mock. In production builds the branch is
 * statically false, so the mock chunk is not emitted at all.
 *
 * This is the renderer's one module that reads the browser's globals at the API seam; the typed result helpers that
 * views and models share (`unwrap`, `EngineCallError`, `errorText`) live in ./api, which stays free of DOM and Vite
 * globals so the models that import it run and type-check under Node as well (vitest, tsconfig.node.json).
 */
import type { JyotishApi } from '@shared/api'

export interface ApiHandle {
  api: JyotishApi
  mock: boolean
}

/** Every bridge method (a missing one means a stale preload); `satisfies` keeps the list complete. */
const METHODS = {
  computeChart: true, resolveTime: true, searchPlaces: true, dayPanchanga: true, expandDasha: true, listCharts: true,
  saveChart: true, loadChart: true, deleteChart: true, getSettings: true, saveSettings: true, getDefaultSettings: true,
  getAppInfo: true, libraryStatus: true, vaultAction: true, exportLibrary: true, importLibrary: true, nearestPlaces: true,
  computeMatch: true, transitLedger: true, pendingDefaultChanges: true, acceptDefaultChanges: true,
  // the instrument channels (docs/spec/redesign/IC.md §3)
  transitSeries: true, sunMoonSeries: true, panchangaCycle: true, calendarYear: true, transitSignSpans: true,
  gocaraAspectSpans: true, doubleTransitSpans: true, transitContacts: true, synodicCycle: true, bhavaLinks: true,
  dashaBoundaryEnvelope: true, expandDashaWindow: true, sensitivityWindow: true, wallAt: true, karakaOrderStability: true,
  advancementRange: true, karakaDay: true, nextKakshyaBindu: true,
} as const satisfies Record<keyof JyotishApi, true>
const REQUIRED = Object.keys(METHODS) as (keyof JyotishApi)[]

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
