/**
 * Expand's new chart in its opening tab (BirthForm `onOpen`; SCOPE C106, C129; U3 §1 The opening tab), DOM-free
 * (test/ui/shell.test.ts). The tab opens at once, on its Overview in the Sandhi state (`job.then`), while the chart is
 * computed and saved as the view request `the chart` through the kit's cache (CHART_REQUEST), so the e2e's view switch
 * times it and its hold holds the landing. When the request's entry settles, the tab takes the chart under its own id;
 * closed meanwhile (`forgetOpening`), nothing opens and the next launch's chart stays as it was (the chart is in the
 * library). A failure closes the tab and says why, in the sheet's words.
 */
import type { CalcSettings, ChartInput, ChartResult } from '@shared/types'
import type { RequestCache } from '../instruments/kit/cache'
import { CHART_REQUEST, nextTabId, type Action } from './workspaceModel'

/** A chart computed and saved (BirthForm `ComputedChart`): its library id, null where it was not saved. */
export interface SavedChart {
  chart: ChartResult
  id: string | null
}

/** What the sheet hands over (BirthForm `ChartJob`, which says what each field is). */
export interface OpeningJob {
  input: ChartInput
  preview: ChartResult | null
  run: () => Promise<SavedChart>
  then?: (tabId: string) => void
}

/** What the landing acts on (AppShell). */
export interface OpeningHost {
  cache: RequestCache
  /** The settings the chart is computed with: the landed tab's. */
  calc: CalcSettings
  dispatch: (a: Action) => void
  /** Records the chart the next launch opens (model/openChart `writeLast`). */
  writeLast: (id: string | null) => void
  /** Gives the landed tab its saved file's context (AppShell `attachFile`). */
  attach: (c: SavedChart) => void
  /** Says why the chart did not open (a toast). */
  fail: (e: unknown) => void
}

/** The opening tabs whose chart has not landed and which the user has not closed. */
const OPENING = new Set<string>()

/**
 * When the entry of `key` is no longer pending in `cache` (answered, failed or dropped). The e2e's hold (IK.md §13)
 * keeps a held request's entry pending after its answer, so a landing that waits for this is held with it.
 */
function settled(cache: RequestCache, key: string): Promise<void> {
  return new Promise((resolve) => {
    const check = (): boolean => {
      if (cache.entry(key)?.status === 'pending') return false
      off()
      resolve()
      return true
    }
    const off = cache.subscribe(check)
    check()
  })
}

/**
 * Opens `job`'s tab and lands its chart in it: resolves once the tab has taken the chart, or has closed on a failure,
 * or the chart has landed for a tab closed meanwhile. A failure waits for its entry to settle as an answer does, so the
 * hold holds it too.
 */
export function openPending(job: OpeningJob, host: OpeningHost): Promise<void> {
  const { cache, dispatch } = host
  const id = nextTabId()
  const key = `${id}|${CHART_REQUEST}`
  OPENING.add(id)
  dispatch({ t: 'opening', tab: { id, input: job.input, preview: job.preview } })
  job.then?.(id)
  const answer = cache.request({ key, tabId: id, label: CHART_REQUEST, years: 0, run: () => job.run() }).then(
    (c) => ({ c, e: null }),
    (e: unknown) => ({ c: null, e }),
  )
  return Promise.all([answer, settled(cache, key)]).then(([{ c, e }]) => {
    if (!c) {
      OPENING.delete(id)
      dispatch({ t: 'close', id })
      host.fail(e)
      return
    }
    dispatch({ t: 'libraryStale' })
    if (!OPENING.delete(id)) return
    dispatch({ t: 'open', chart: { chart: c.chart, savedId: c.id, calc: host.calc, saved: null, sample: false }, into: id })
    host.writeLast(c.id)
    host.attach(c)
  })
}

/** The user closed the opening tab `id`: its chart, when it lands, opens nothing. */
export function forgetOpening(id: string): void {
  OPENING.delete(id)
}
