/**
 * The Gocara Strands' engine requests (INSTRUMENTS-PORT §6.6 Performance, R-R; docs/spec/redesign/IN-strands.md §5):
 * the shipped `transitLedger`, one GO4 `transitSeries` per strand and GO5 `transitContacts`, each through the kit's
 * cache (kit/cache.ts) under a key that carries the tab, the settings hash and the fetched window. Requests of one
 * channel and tab share a coalescing key (latest wins, IC §8), so a pan past the fetched window cancels the window
 * it leaves.
 */
import type { JyotishApi } from '@shared/api'
import type { ChartResult, PlanetId, TransitContacts, TransitLedger, TransitSeries } from '@shared/types'
import { unwrap } from '../../api'
import { msToJd } from '../../model/time'
import { instrumentView } from '../kit/bus'
import { registerPrefetch, type EngineRequest } from '../kit/cache'
import { settingsHash } from '../kit/series'
import { contactPoints, defaultWindow, fetchFor, followInstant, layersOf, monthsOf, panOutWindow, shownBodies, staffLines, STRANDS_ID, type Win } from './model'

/** What every request of a tab's strands carries. */
export interface ReqCtx {
  api: JyotishApi
  chart: ChartResult
  tabId: string
  /** `settingsHash` of the chart's input and settings: a recomputed chart asks again. */
  hash: string
}

export function reqCtx(api: JyotishApi, chart: ChartResult, tabId: string): ReqCtx {
  return { api, chart, tabId, hash: settingsHash({ input: chart.input, settings: chart.settings }) }
}

const years = (w: Win): number => (w.end - w.start) / 365.25

/**
 * The ledger's bodies: every graha but the Moon, whose nakṣatra crossings are most of a ledger's events, unless its
 * strand is shown (a window of 3 months or less).
 */
export function ledgerBodies(shown: readonly PlanetId[]): PlanetId[] {
  const all: PlanetId[] = ['Su', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
  return shown.includes('Mo') ? ['Mo', ...all] : all
}

/**
 * The shipped ledger, on engine host B (`transitLedger` is the one `background` channel, IC.md §8): it says so
 * (`hostB`), so its first answer lets the kit's prefetcher send (ruling C101: no prefetch starts host B).
 */
export function ledgerReq(c: ReqCtx, w: Win, bodies: readonly PlanetId[]): EngineRequest<TransitLedger> {
  return {
    key: `strands|ledger|${c.tabId}|${c.hash}|${bodies.join('')}|${w.start}|${w.end}`,
    tabId: c.tabId,
    label: 'ledger',
    years: years(w),
    hostB: true,
    run: (route) =>
      c.api
        .transitLedger({ input: c.chart.input, settings: c.chart.settings, startJdUt: w.start, endJdUt: w.end, bodies: [...bodies], coalesceKey: `strands-ledger-${c.tabId}`, prefetch: route === 'prefetch' })
        .then(unwrap),
  }
}

/** GO4 for the shown strands, one request (INSTRUMENTS-PORT §6.6: the strands' series land together, 350 ms). */
export function seriesReq(c: ReqCtx, w: Win, bodies: readonly PlanetId[]): EngineRequest<TransitSeries> {
  return {
    key: `strands|series|${c.tabId}|${c.hash}|${bodies.join('')}|${w.start}|${w.end}`,
    tabId: c.tabId,
    label: 'strands',
    years: years(w),
    run: (route) =>
      c.api
        .transitSeries({ input: c.chart.input, settings: c.chart.settings, bodies: [...bodies], startJdUt: w.start, endJdUt: w.end, coalesceKey: `strands-series-${c.tabId}`, prefetch: route === 'prefetch' })
        .then(unwrap),
  }
}

export function contactsReq(c: ReqCtx, w: Win, bodies: readonly PlanetId[], points: readonly (PlanetId | 'As')[]): EngineRequest<TransitContacts> {
  return {
    key: `strands|contacts|${c.tabId}|${c.hash}|${bodies.join('')}|${points.join('')}|${w.start}|${w.end}`,
    tabId: c.tabId,
    label: 'contacts',
    years: years(w),
    run: (route) =>
      c.api
        .transitContacts({
          input: c.chart.input,
          settings: c.chart.settings,
          bodies: [...bodies],
          natalPoints: [...points],
          startJdUt: w.start,
          endJdUt: w.end,
          coalesceKey: `strands-contacts-${c.tabId}`,
          prefetch: route === 'prefetch',
        })
        .then(unwrap),
  }
}

/**
 * The engine bridge the prefetch asks through: the kit's prefetch context carries the tab, its chart and its bus state
 * but not the bridge, so the Transit view's mount hands it here (a request to IK: `PrefetchContext.api`).
 */
let bridge: JyotishApi | null = null
export function setStrandsBridge(api: JyotishApi): void {
  bridge = api
}

/**
 * Each tab's fetched window as its card last held it (IN-strands §5): a card mounted again starts from it, and the
 * prefetch asks what the card will.
 */
const HELD = new Map<string, Win>()
export const heldWindow = (tabId: string): Win | null => HELD.get(tabId) ?? null
export function holdWindow(tabId: string, w: Win): void {
  HELD.set(tabId, w)
}

/**
 * The strands' requests for a tab as `useStrands` issues them (IN-strands §5): the window the tab shows (`shown`), else
 * the default one about now, moved to hold the tab's instant; fetched as the card fetches it from the window it holds
 * (`held`, `fetchFor`); the tab's strands and pins (its Layers flags on the bus). Ledger, each series, then the
 * contacts; then, while the fetched window is a first one, the same for its pan-out window (`panOutWindow`), which the
 * card's first pan asks.
 */
export function firstRequests(c: ReqCtx, shown: Win | undefined, instant: number, now: number, open: Readonly<Record<string, boolean>>, held: Win | null = null): EngineRequest[] {
  const win = followInstant(shown ?? defaultWindow(now), instant)
  const fw = fetchFor(win, held)
  const { bodies, pins } = layersOf(open)
  const strands = shownBodies(bodies, monthsOf(win))
  const points = contactPoints(staffLines(c.chart, pins))
  const ask = (w: Win): EngineRequest[] => [ledgerReq(c, w, ledgerBodies(strands)), seriesReq(c, w, strands), contactsReq(c, w, strands, points)]
  const next = panOutWindow(fw, win.end - win.start)
  return [...ask(fw), ...(next ? ask(next) : [])]
}

registerPrefetch(STRANDS_ID, ({ tabId, chart, bus }) => {
  if (!bridge) return []
  const now = msToJd(Date.now())
  return firstRequests(reqCtx(bridge, chart, tabId), instrumentView(tabId, STRANDS_ID).window, bus.instant === 'now' ? now : bus.instant, now, bus.open, heldWindow(tabId))
})
