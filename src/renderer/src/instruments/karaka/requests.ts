/**
 * The Kāraka Ladder's engine requests (INSTRUMENTS-PORT §6.3 Data and Performance; R-R; IN-karaka §13.1): JA1
 * `karakaOrderStability` over the birth ± W, JA2 `advancementRange` over the birth ± U, both on a known birth time, and
 * JA4 `karakaDay` under an unknown one. JA3 is a field of the chart (`karakas.alternates`) and asks nothing. Each key
 * carries the tab, the chart's input and settings and its W or U, so nothing crosses tabs or charts; the ladder, the
 * Cara kāraka table and the Kārakāṃśa card ask the same keys, which the kit's cache answers with one request
 * (principle 2: one fetch per surface). Pure: no DOM, no React.
 */
import type { JyotishApi } from '@shared/api'
import type { AdvancementRange, ChartResult, KarakaDay, KarakaOrderStability } from '@shared/types'
import { LADDER_WINDOW_SEC_MAX } from '@shared/types'
import { unwrap } from '../../api'
import type { EngineRequest, Route } from '../kit/cache'
import { settingsHash } from '../kit/series'

type Chart = Pick<ChartResult, 'input' | 'settings'>

/** The API, or how to load it (a prefetch registered at module load has no component to take it from). */
export type ApiRef = JyotishApi | (() => Promise<JyotishApi>)
const apiOf = (a: ApiRef): Promise<JyotishApi> => (typeof a === 'function' ? a() : Promise.resolve(a))
const prefetch = (route: Route): { prefetch?: true } => (route === 'prefetch' ? { prefetch: true } : {})

/** The part of a key a chart contributes: its input and its settings. */
const chartKey = (chart: Chart): string => `${settingsHash(chart.input)}|${settingsHash(chart.settings)}`

/**
 * JA1's window, W in seconds: the validator's bound (`LADDER_WINDOW_SEC_MAX`, 2 h, IC §6). R8 draws the birth ± 6 h; the
 * wider bound is IC's to give (IN-karaka §12), and the time line reads the record's own `windowSec`.
 */
export const JA1_WINDOW_SEC = LADDER_WINDOW_SEC_MAX

/** The series names the pending state and the card's note speak (`<label>: computing`, IN-karaka §13.1). */
export const CHANGES_LABEL = 'kāraka changes'
export const RANGES_LABEL = 'advancement ranges'
export const DAY_LABEL = 'holders over the day'

/** JA1 over the birth ± W (a known birth time only: the engine refuses an unknown one). */
export function changesRequest(api: ApiRef, tabId: string, chart: Chart, windowSec: number = JA1_WINDOW_SEC): EngineRequest<KarakaOrderStability> {
  return {
    key: `kl-ja1|${tabId}|${chartKey(chart)}|${windowSec}`,
    tabId,
    label: CHANGES_LABEL,
    years: 0,
    run: (route) =>
      apiOf(api)
        .then((a) => a.karakaOrderStability({ input: chart.input, settings: chart.settings, windowSec, ...prefetch(route) }))
        .then(unwrap),
  }
}

/** JA2 over the birth ± U, U in whole seconds (asked only where U > 0). */
export function rangesRequest(api: ApiRef, tabId: string, chart: Chart, uncertaintySec: number): EngineRequest<AdvancementRange> {
  return {
    key: `kl-ja2|${tabId}|${chartKey(chart)}|${uncertaintySec}`,
    tabId,
    label: RANGES_LABEL,
    years: 0,
    run: (route) =>
      apiOf(api)
        .then((a) => a.advancementRange({ input: chart.input, settings: chart.settings, uncertaintySec, ...prefetch(route) }))
        .then(unwrap),
  }
}

/** JA4 over the birth day (an unknown birth time only: the engine refuses a known one). */
export function dayRequest(api: ApiRef, tabId: string, chart: Chart): EngineRequest<KarakaDay> {
  return {
    key: `kl-ja4|${tabId}|${chartKey(chart)}`,
    tabId,
    label: DAY_LABEL,
    years: 0,
    run: (route) =>
      apiOf(api)
        .then((a) => a.karakaDay({ input: chart.input, settings: chart.settings, ...prefetch(route) }))
        .then(unwrap),
  }
}

/** U in whole seconds as the ladder reads it (`sensitivity.uncertaintySec`, INSTRUMENTS-PORT §4.8), 0 with none. */
export function uncertaintySecOf(chart: Pick<ChartResult, 'sensitivity'>): number {
  const u = chart.sensitivity?.uncertaintySec ?? 0
  return Number.isFinite(u) && u > 0 ? Math.round(u) : 0
}

/** A chart's requests, in R-R's order (JA4 first under an unknown time; JA1, then JA2 where U > 0 on a known one). */
export function karakaRequests(api: ApiRef, tabId: string, chart: Pick<ChartResult, 'input' | 'settings' | 'sensitivity' | 'unknownTime'>): { ja1: EngineRequest<KarakaOrderStability> | null; ja2: EngineRequest<AdvancementRange> | null; ja4: EngineRequest<KarakaDay> | null } {
  if (chart.unknownTime !== undefined) return { ja1: null, ja2: null, ja4: dayRequest(api, tabId, chart) }
  const u = uncertaintySecOf(chart)
  return { ja1: changesRequest(api, tabId, chart), ja2: u > 0 ? rangesRequest(api, tabId, chart, u) : null, ja4: null }
}
