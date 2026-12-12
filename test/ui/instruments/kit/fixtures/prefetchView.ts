/**
 * A host view module as the kit expects one (INSTRUMENTS-PORT §4.11 "registration", R-R): it registers its prefetch
 * function when the module loads, never on mount, so the view is prefetched without ever being shown. Its slow request
 * reads the tab's window from the bus (a change of the window calls it again and prefetches the new key).
 */
import type { TabBus } from '../../../../../src/renderer/src/instruments/kit/bus'
import { registerPrefetch, type EngineRequest, type Route } from '../../../../../src/renderer/src/instruments/kit/cache'

export const FIXTURE_VIEW = 'fixture-view'

/** Every engine call the view's requests made: key and route. */
export const calls: { key: string; route: Route }[] = []

/** The view's slow request for a tab: a series over the tab's window (default: one year from J2000). */
export function slowRequest(tabId: string, bus: TabBus): EngineRequest<string> {
  const w = bus.views[FIXTURE_VIEW]?.window ?? { start: 2451545, end: 2451910.25 }
  const key = `${tabId}|fixture-series|${w.start}|${w.end}`
  return {
    key,
    tabId,
    label: 'Fixture series',
    years: (w.end - w.start) / 365.25,
    run: (route) => {
      calls.push({ key, route })
      return Promise.resolve(`series ${w.start}–${w.end}`)
    },
  }
}

registerPrefetch(FIXTURE_VIEW, ({ tabId, bus }) => [slowRequest(tabId, bus)])
