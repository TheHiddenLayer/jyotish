/**
 * The Sandhi Ladder's engine requests (IN-sandhi §3; INSTRUMENTS-PORT §6.4 Data and Performance; R-R): BT1
 * `sensitivityWindow` at the window's half-width, BT5 `wallAt` at the window's ticks, and BT5 at a probe or pin whose
 * clock the readings either side do not give. Each key carries the tab, the chart's input and settings and the window
 * (or the offsets), so nothing crosses tabs or charts. Pure: no DOM, no React.
 */
import type { JyotishApi } from '@shared/api'
import type { ChartResult, SensitivityResult, SensitivityWindow, WallAt } from '@shared/types'
import { unwrap } from '../../api'
import type { EngineRequest, Route } from '../kit/cache'
import { settingsHash } from '../kit/series'
import { CLOCK_LABEL, PROBE_CLOCK_LABEL, SHODASHA, tickOffsets, WINDOW_LABEL, WINDOW_PRESETS_MIN, type WindowMin } from './model'

type Chart = Pick<ChartResult, 'input' | 'settings'>

/** The API, or how to load it (a prefetch registered at module load has no component to take it from). */
export type ApiRef = JyotishApi | (() => Promise<JyotishApi>)
const apiOf = (a: ApiRef): Promise<JyotishApi> => (typeof a === 'function' ? a() : Promise.resolve(a))
const prefetch = (route: Route): { prefetch?: true } => (route === 'prefetch' ? { prefetch: true } : {})

/** The part of a key a chart contributes: its input and its settings. */
const chartKey = (chart: Chart): string => `${settingsHash(chart.input)}|${settingsHash(chart.settings)}`

/**
 * Whether the window needs BT1 (IN-sandhi §3): it reaches beyond ±U, or a row the ladder can show (the sixteen Lagnas,
 * the Moon's three facts, the vāra) has a chart list that is null (more than 16 changes within ±U; BT1's cap is 64).
 * Elsewhere the chart's own lists cover the window (IR-BT §2.2 (b)).
 */
export function windowNeeded(s: SensitivityResult, windowMin: WindowMin): boolean {
  return windowMin * 60 > s.uncertaintySec || s.facts.some((f) => f.changes === null && (f.fact !== 'lagna' || (f.varga !== null && SHODASHA.includes(f.varga))))
}

/** BT1 over ±W. */
export function windowRequest(api: ApiRef, tabId: string, chart: Chart, windowMin: WindowMin): EngineRequest<SensitivityWindow> {
  const windowSec = windowMin * 60
  return {
    key: `sl-bt1|${tabId}|${chartKey(chart)}|${windowSec}`,
    tabId,
    label: WINDOW_LABEL,
    years: 0,
    run: (route) =>
      apiOf(api)
        .then((a) => a.sensitivityWindow({ input: chart.input, settings: chart.settings, windowSec, ...prefetch(route) }))
        .then(unwrap),
  }
}

/** BT5 at the window's ticks. */
export function ticksRequest(api: ApiRef, tabId: string, chart: Chart, windowMin: WindowMin): EngineRequest<WallAt> {
  const ms = tickOffsets(windowMin)
  return {
    key: `sl-bt5|${tabId}|${chartKey(chart)}|${windowMin}`,
    tabId,
    label: CLOCK_LABEL,
    years: 0,
    run: (route) =>
      apiOf(api)
        .then((a) => a.wallAt({ input: chart.input, settings: chart.settings, ms, ...prefetch(route) }))
        .then(unwrap),
  }
}

/** BT5 at offsets the readings either side do not give (a probe or a pin between two ticks across a clock change). */
export function offsetsRequest(api: ApiRef, tabId: string, chart: Chart, ms: readonly number[]): EngineRequest<WallAt> {
  const list = [...ms]
  return {
    key: `sl-bt5at|${tabId}|${chartKey(chart)}|${list.join(',')}`,
    tabId,
    label: PROBE_CLOCK_LABEL,
    years: 0,
    run: (route) =>
      apiOf(api)
        .then((a) => a.wallAt({ input: chart.input, settings: chart.settings, ms: list, ...prefetch(route) }))
        .then(unwrap),
  }
}

/** A chart's window requests (a known time only: BT1 and BT5 refuse an unknown one): BT1 where needed, BT5 always. */
export function sandhiRequests(api: ApiRef, tabId: string, chart: Chart & Pick<ChartResult, 'sensitivity'>, windowMin: WindowMin): { bt1: EngineRequest<SensitivityWindow> | null; bt5: EngineRequest<WallAt> | null } {
  const s = chart.sensitivity
  if (!s) return { bt1: null, bt5: null }
  return { bt1: windowNeeded(s, windowMin) ? windowRequest(api, tabId, chart, windowMin) : null, bt5: s.birthWallMs !== null ? ticksRequest(api, tabId, chart, windowMin) : null }
}

/**
 * The prefetch for a chart's tab (R-R, IN-sandhi §3): BT1 and BT5 for the tab's window first (its stored preset, else
 * `first`), then for every other preset, so a window change and a cold switch find them landed.
 */
export function sandhiPrefetch(api: ApiRef, tabId: string, chart: Chart & Pick<ChartResult, 'sensitivity' | 'unknownTime'>, first: WindowMin): EngineRequest[] {
  if (chart.unknownTime !== undefined || !chart.sensitivity) return []
  const order = [first, ...WINDOW_PRESETS_MIN.filter((w) => w !== first)]
  return order.flatMap((w) => {
    const r = sandhiRequests(api, tabId, chart, w)
    return [r.bt1, r.bt5].filter((x): x is NonNullable<typeof x> => x !== null) as EngineRequest[]
  })
}
