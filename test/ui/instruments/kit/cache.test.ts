/**
 * The engine-request cache and the idle prefetcher (INSTRUMENTS-PORT §4.11 "prefetch and pending state" and
 * "registration", R-R): one request in flight per key, whichever route started it (a view's request for a key the
 * prefetcher is fetching is never sent twice); prefetches go one at a time on the `prefetch` route (engine host B),
 * only while no view request waits (a prefetch already running finishes first), never for 120 years or more, never
 * across tabs; a series reading two requests stays pending while either is unresolved; a view module registers at load,
 * so a view never mounted is prefetched and its first switch reads whole from the cache; a change of the tab state a
 * function reads prefetches the new keys. A failed prefetch leaves no entry and the mounted series asks on its own
 * route; a failed view request is kept, and asked again once per mount (a transient error never withholds the series
 * for the tab's life); the LRU never evicts a key a mounted series reads; the per-tab driver schedules once per chart
 * and bus state and drops closed tabs.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ChartResult } from '@shared/types'
import { TAB_DEFAULTS, pruneTabs, setTrialOffset, setView, tabBus, type TabBus } from '../../../../src/renderer/src/instruments/kit/bus'
import {
  CACHE_MAX_ENTRIES,
  ENGINE_CACHE,
  PREFETCHER,
  PREFETCH_MAX_YEARS,
  Prefetcher,
  RequestCache,
  jointOf,
  prefetchable,
  useEngineRequests,
  useInstrumentTabs,
  type EngineRequest,
  type PrefetchContext,
  type Route,
} from '../../../../src/renderer/src/instruments/kit/cache'
import { installDom, type Dom } from './fixtures/fakeDom'
import { FIXTURE_VIEW, calls, slowRequest } from './fixtures/prefetchView'
import { acted, renderInto } from './fixtures/render'

/** The registered functions here read only the tab and its bus (never the chart). */
const CHART = {} as ChartResult

/**
 * A request whose reply the test plants by hand; `runs` logs every engine call with its route, and `started` (when
 * given, shared by several requests) the key of each call in the order they were sent: what the prefetcher did, read
 * from the requests it started (it exposes no queue).
 */
function planted<T>(key: string, o: { tabId?: string; label?: string; years?: number; started?: string[] } = {}) {
  const runs: Route[] = []
  let resolve: (v: T) => void = () => undefined
  let reject: (e: unknown) => void = () => undefined
  const req: EngineRequest<T> = {
    key,
    tabId: o.tabId ?? 'tab-1',
    label: o.label ?? key,
    years: o.years ?? 0,
    run: (route) => {
      runs.push(route)
      o.started?.push(key)
      return new Promise<T>((res, rej) => {
        resolve = res
        reject = rej
      })
    },
  }
  return { req, runs, reply: (v: T) => resolve(v), fail: (e: unknown) => reject(e) }
}

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

describe('one request in flight per key', () => {
  it('a second view asking a key in flight gets the same promise; nothing is sent twice', async () => {
    const cache = new RequestCache()
    const a = planted<number>('k')
    const p1 = cache.request(a.req)
    const p2 = cache.request(a.req)
    expect(p1).toBe(p2)
    expect(a.runs).toEqual(['view'])
    expect(cache.waiting).toBe(1)
    a.reply(7)
    await expect(p1).resolves.toBe(7)
    await settle()
    expect(cache.waiting).toBe(0)
    expect(cache.entry('k')).toEqual({ status: 'done', value: 7 })
    await expect(cache.request(a.req)).resolves.toBe(7)
    expect(a.runs).toEqual(['view'])
  })

  it("a view's request for a key the prefetcher has in flight is coalesced with it", async () => {
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    const a = planted<string>('tab-1|s|0|1')
    pf.register('v', () => [a.req])
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS })
    // the prefetch is running: sent once, on its route
    expect(a.runs).toEqual(['prefetch'])
    expect(cache.entry('tab-1|s|0|1')).toMatchObject({ status: 'pending', route: 'prefetch' })
    const viewAsk = cache.request(a.req, 'view')
    expect(a.runs).toEqual(['prefetch'])
    a.reply('series')
    await expect(viewAsk).resolves.toBe('series')
  })

  it('a failed entry is asked again; a run that throws at once is a failure, never a view left waiting', async () => {
    const cache = new RequestCache()
    const a = planted<number>('k')
    const p = cache.request(a.req)
    a.fail(new Error('engine host down'))
    await expect(p).rejects.toThrow('engine host down')
    await settle()
    expect(cache.entry('k')?.status).toBe('failed')
    void cache.request(a.req)
    expect(a.runs).toEqual(['view', 'view'])
    const boom: EngineRequest<number> = {
      key: 'b',
      tabId: 'tab-1',
      label: 'b',
      years: 0,
      run: () => {
        throw new Error('sync')
      },
    }
    await expect(cache.request(boom)).rejects.toThrow('sync')
    await settle()
    expect(cache.entry('b')?.status).toBe('failed')
    a.reply(1)
    await settle()
    expect(cache.waiting).toBe(0)
  })
})

describe('the prefetcher', () => {
  it('issues one prefetch at a time, on the prefetch route, in order', async () => {
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    const started: string[] = []
    const r = ['a', 'b', 'c'].map((k) => planted<string>(`tab-1|${k}`, { started }))
    pf.register('v', () => r.map((x) => x.req))
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS })
    expect(r.map((x) => x.runs)).toEqual([['prefetch'], [], []])
    r[0]!.reply('A')
    await settle()
    expect(r.map((x) => x.runs)).toEqual([['prefetch'], ['prefetch'], []])
    r[1]!.reply('B')
    await settle()
    r[2]!.reply('C')
    await settle()
    // sent one at a time, in the order the function gave them, each once
    expect(started).toEqual(['tab-1|a', 'tab-1|b', 'tab-1|c'])
    expect(['tab-1|a', 'tab-1|b', 'tab-1|c'].map((k) => cache.entry(k))).toEqual([
      { status: 'done', value: 'A' },
      { status: 'done', value: 'B' },
      { status: 'done', value: 'C' },
    ])
    // nothing is running now: a new key is sent at once
    const d = planted<string>('tab-1|d', { started })
    pf.register('w', () => [d.req])
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS })
    expect(d.runs).toEqual(['prefetch'])
    expect(started).toEqual(['tab-1|a', 'tab-1|b', 'tab-1|c', 'tab-1|d'])
  })

  it('waits while a view request waits; a view request goes before every queued prefetch; a running one finishes first', async () => {
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    const view = planted<string>('tab-1|ledger')
    const p = ['a', 'b'].map((k) => planted<string>(`tab-1|${k}`))
    pf.register('v', () => p.map((x) => x.req))
    void cache.request(view.req, 'view')
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS })
    // a view waits: nothing prefetched
    expect(p.map((x) => x.runs)).toEqual([[], []])
    view.reply('ledger')
    await settle()
    // the view settled: the first prefetch starts
    expect(p.map((x) => x.runs)).toEqual([['prefetch'], []])
    // a second view request arrives while it runs: the running prefetch is not cancelled, the next one waits
    const view2 = planted<string>('tab-1|ledger-2')
    void cache.request(view2.req, 'view')
    p[0]!.reply('A')
    await settle()
    expect(cache.entry('tab-1|a')).toEqual({ status: 'done', value: 'A' })
    expect(p[1]!.runs).toEqual([])
    view2.reply('ledger 2')
    await settle()
    expect(p[1]!.runs).toEqual(['prefetch'])
  })

  it(`never prefetches ${PREFETCH_MAX_YEARS} years or more, never another tab's request, never a key already cached`, async () => {
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    const long = planted<string>('tab-1|120y', { years: PREFETCH_MAX_YEARS })
    const under = planted<string>('tab-1|119y', { years: PREFETCH_MAX_YEARS - 0.01 })
    const other = planted<string>('tab-2|x', { tabId: 'tab-2' })
    const cached = planted<string>('tab-1|cached')
    void cache.request(cached.req)
    cached.reply('done')
    await settle()
    pf.register('v', () => [long.req, other.req, cached.req, under.req])
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS })
    expect([long.runs, other.runs, cached.runs, under.runs]).toEqual([[], [], ['view'], ['prefetch']])
    // none of the three was queued behind the one that ran: when it ends, nothing else is sent
    under.reply('ok')
    await settle()
    expect([long.runs, other.runs, cached.runs, under.runs]).toEqual([[], [], ['view'], ['prefetch']])
  })

  it('never prefetches a request whose span is not a size: NaN, infinite, negative, or missing (an untyped caller)', async () => {
    expect([0, 1, PREFETCH_MAX_YEARS - 0.01].map(prefetchable)).toEqual([true, true, true])
    expect([PREFETCH_MAX_YEARS, Number.NaN, Number.POSITIVE_INFINITY, -1, undefined as unknown as number].map(prefetchable)).toEqual([false, false, false, false, false])
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    const odd = [Number.NaN, Number.POSITIVE_INFINITY, -1].map((years, i) => planted<string>(`tab-1|odd${i}`, { years }))
    const missing = planted<string>('tab-1|missing')
    const untyped = { ...missing.req, years: undefined as unknown as number }
    pf.register('v', () => [...odd.map((o) => o.req), untyped])
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS })
    expect([...odd.map((o) => o.runs), missing.runs]).toEqual([[], [], [], []])
    // none was queued: the prefetcher runs its queue whenever the cache goes idle, and a view request settling sends none
    const view = planted<string>('tab-1|view')
    void cache.request(view.req, 'view')
    view.reply('v')
    await settle()
    expect([...odd.map((o) => o.runs), missing.runs]).toEqual([[], [], [], []])
  })

  it('a failed prefetch leaves no entry (the view asks on its own route); a failed view request is kept failed', async () => {
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    const a = planted<string>('tab-1|a')
    pf.register('v', () => [a.req])
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS })
    // a view coalesced onto the prefetch shares its failure, and the key is free again
    const viewAsk = cache.request(a.req, 'view')
    a.fail(new Error('host B timed out'))
    await expect(viewAsk).rejects.toThrow('host B timed out')
    await settle()
    expect(cache.entry('tab-1|a')).toBeUndefined()
    void cache.request(a.req, 'view').catch(() => undefined)
    expect(a.runs).toEqual(['prefetch', 'view'])
    a.fail(new Error('refused'))
    await settle()
    expect(cache.entry('tab-1|a')?.status).toBe('failed')
  })

  it("a function called again in the same tab replaces its queue; another tab's queue is kept; prune drops closed tabs", async () => {
    /**
     * Queues tab-1's and tab-2's requests behind a waiting view, calls tab-1's function again for another window, then
     * (after `between`) lets the view settle and answers each prefetch as it starts: the keys in the order they were sent.
     */
    const sent = async (between: (pf: Prefetcher) => void): Promise<string[]> => {
      const cache = new RequestCache()
      const pf = new Prefetcher(cache)
      const blocker = planted<string>('tab-9|view')
      void cache.request(blocker.req, 'view')
      const started: string[] = []
      const made = new Map<string, ReturnType<typeof planted<string>>>()
      const make = (tabId: string, key: string): EngineRequest<string> => {
        const p = planted<string>(key, { tabId, started })
        made.set(key, p)
        return p.req
      }
      let win = 'w1'
      pf.register('v', ({ tabId }) => [make(tabId, `${tabId}|${win}|a`), make(tabId, `${tabId}|${win}|b`)])
      pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS })
      pf.schedule({ tabId: 'tab-2', chart: CHART, bus: TAB_DEFAULTS })
      win = 'w2'
      pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS })
      // a view waits: nothing is sent yet
      expect(started).toEqual([])
      between(pf)
      blocker.reply('view')
      await settle()
      // each prefetch answered as it starts; the next starts only then (the loop ends when none starts)
      for (let i = 0; i < started.length; i++) {
        made.get(started[i]!)!.reply('ok')
        await settle()
      }
      return started
    }
    expect(await sent(() => undefined)).toEqual(['tab-2|w1|a', 'tab-2|w1|b', 'tab-1|w2|a', 'tab-1|w2|b'])
    expect(await sent((pf) => pf.prune(new Set(['tab-1'])))).toEqual(['tab-1|w2|a', 'tab-1|w2|b'])
  })
})

describe('a series reading two requests (jointOf)', () => {
  it('stays pending while either is unresolved (a planted reply to one leaves it pending), then gives both in order', async () => {
    const cache = new RequestCache()
    const a = planted<number>('a', { label: 'Sun path' })
    const b = planted<string>('b', { label: 'Moon path' })
    const reqs = [a.req, b.req] as const
    expect(jointOf<[number, string]>(cache, reqs)).toEqual({ status: 'pending', labels: ['Sun path', 'Moon path'] })
    void cache.request(a.req)
    void cache.request(b.req)
    b.reply('moon')
    await settle()
    expect(jointOf<[number, string]>(cache, reqs)).toEqual({ status: 'pending', labels: ['Sun path'] })
    a.reply(1)
    await settle()
    expect(jointOf<[number, string]>(cache, reqs)).toEqual({ status: 'done', values: [1, 'moon'] })
  })

  it('a failure of either is the series failure, named', async () => {
    const cache = new RequestCache()
    const a = planted<number>('a', { label: 'Sun path' })
    const b = planted<number>('b', { label: 'Moon path' })
    void cache.request(a.req).catch(() => undefined)
    void cache.request(b.req)
    a.fail(new Error('refused'))
    await settle()
    const j = jointOf<[number, number]>(cache, [a.req, b.req])
    expect(j.status).toBe('failed')
    expect(j.status === 'failed' && j.label).toBe('Sun path')
  })

  it("a planted slow reply leaves the instrument's other series painted", async () => {
    const cache = new RequestCache()
    const fast = planted<number>('fast', { label: 'Daśā lanes' })
    const slow = planted<number>('slow', { label: 'Transit strands' })
    void cache.request(fast.req)
    void cache.request(slow.req)
    fast.reply(1)
    await settle()
    expect(jointOf<[number]>(cache, [fast.req]).status).toBe('done')
    expect(jointOf<[number]>(cache, [slow.req])).toEqual({ status: 'pending', labels: ['Transit strands'] })
  })

  it('useEngineRequests reads the joint state as rendered (pending, then whole from the cache)', async () => {
    const cache = new RequestCache()
    const a = planted<number>('a', { label: 'Sun path' })
    const reqs = [a.req] as const
    function Series(): ReactElement {
      const j = useEngineRequests<[number]>(reqs, cache)
      return createElement('i', null, j.status === 'done' ? `value ${j.values[0]}` : j.status === 'pending' ? `${j.labels.join(', ')}: computing` : 'failed')
    }
    expect(renderToStaticMarkup(createElement(Series))).toBe('<i>Sun path: computing</i>')
    void cache.request(a.req)
    a.reply(42)
    await settle()
    expect(renderToStaticMarkup(createElement(Series))).toBe('<i>value 42</i>')
  })
})

describe('mounted series (React on the fake document)', () => {
  let dom: Dom
  beforeEach(() => {
    dom = installDom()
  })
  afterEach(() => {
    dom.uninstall()
  })

  function Series({ reqs, cache }: { reqs: readonly EngineRequest<number>[]; cache: RequestCache }): ReactElement {
    const j = useEngineRequests<number[]>(reqs, cache)
    return createElement('i', null, j.status === 'done' ? `value ${j.values.join(',')}` : j.status === 'pending' ? `${j.labels.join(', ')}: computing` : `failed ${j.label}`)
  }

  it('a series whose key a prefetch failed for asks it on the view route and draws (never stuck computing)', async () => {
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    const a = planted<number>('tab-1|a', { label: 'Sun path' })
    pf.register('v', () => [a.req])
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS })
    const r = renderInto(dom)
    const reqs = [a.req]
    r.render(createElement(Series, { reqs, cache }))
    // mounted while the prefetch runs: coalesced, nothing sent twice
    expect(a.runs).toEqual(['prefetch'])
    expect(dom.container.textContent).toBe('Sun path: computing')
    await acted(async () => {
      a.fail(new Error('host B timed out'))
      await settle()
    })
    expect(a.runs).toEqual(['prefetch', 'view'])
    expect(dom.container.textContent).toBe('Sun path: computing')
    await acted(async () => {
      a.reply(42)
      await settle()
    })
    expect(dom.container.textContent).toBe('value 42')
    r.unmount()
  })

  it('a failed view request is drawn failed, named, and not asked again while mounted', async () => {
    const cache = new RequestCache()
    const a = planted<number>('tab-1|a', { label: 'Sun path' })
    const r = renderInto(dom)
    const reqs = [a.req]
    r.render(createElement(Series, { reqs, cache }))
    await acted(async () => {
      a.fail(new Error('refused'))
      await settle()
    })
    expect(dom.container.textContent).toBe('failed Sun path')
    expect(a.runs).toEqual(['view'])
    r.unmount()
  })

  it('a failed view request is asked again once by the next mount, which draws its reply', async () => {
    const cache = new RequestCache()
    const a = planted<number>('tab-1|a', { label: 'Sun path' })
    const reqs = [a.req]
    const first = renderInto(dom)
    first.render(createElement(Series, { reqs, cache }))
    await acted(async () => {
      a.fail(new Error('engine host restarting'))
      await settle()
    })
    expect(dom.container.textContent).toBe('failed Sun path')
    first.unmount()
    // the view switched away and back: a new mount asks the failed key again, on the view route
    const again = renderInto(dom)
    again.render(createElement(Series, { reqs, cache }))
    expect(a.runs).toEqual(['view', 'view'])
    expect(dom.container.textContent).toBe('Sun path: computing')
    await acted(async () => {
      a.reply(42)
      await settle()
    })
    expect(dom.container.textContent).toBe('value 42')
    again.unmount()
  })

  it('a mount whose second asking fails too asks no third time while mounted', async () => {
    const cache = new RequestCache()
    const a = planted<number>('tab-1|a', { label: 'Sun path' })
    const reqs = [a.req]
    const first = renderInto(dom)
    first.render(createElement(Series, { reqs, cache }))
    await acted(async () => {
      a.fail(new Error('refused'))
      await settle()
    })
    first.unmount()
    const again = renderInto(dom)
    again.render(createElement(Series, { reqs, cache }))
    await acted(async () => {
      a.fail(new Error('refused again'))
      await settle()
    })
    expect(dom.container.textContent).toBe('failed Sun path')
    // a new render of the same mount (its requests re-read) asks nothing
    again.render(createElement(Series, { reqs: [...reqs], cache }))
    await acted(async () => {
      await settle()
    })
    expect(a.runs).toEqual(['view', 'view'])
    again.unmount()
  })

  it(`past ${CACHE_MAX_ENTRIES} entries the LRU never evicts a key a mounted series reads; unmounted, it may go`, async () => {
    const cache = new RequestCache()
    const a = planted<number>('tab-1|a', { label: 'Sun path' })
    const r = renderInto(dom)
    const reqs = [a.req]
    r.render(createElement(Series, { reqs, cache }))
    await acted(async () => {
      a.reply(7)
      await settle()
    })
    expect(dom.container.textContent).toBe('value 7')
    // the series' entry is now the least recently used: fill the cache past its limit with settled entries
    const fill = Array.from({ length: CACHE_MAX_ENTRIES + 4 }, (_, i) => planted<number>(`tab-1|f${i}`))
    await acted(async () => {
      for (const f of fill) {
        void cache.request(f.req)
        f.reply(1)
        await settle()
      }
    })
    expect(cache.entry('tab-1|a')).toEqual({ status: 'done', value: 7 })
    expect(cache.entry('tab-1|f0')).toBeUndefined()
    expect(dom.container.textContent).toBe('value 7')
    expect(a.runs).toEqual(['view'])
    r.unmount()
    // unpinned and least recently used: the next entry past the limit drops it
    expect(cache.entry('tab-1|a')).toEqual({ status: 'done', value: 7 })
    void cache.request(planted<number>('tab-1|next').req)
    expect(cache.entry('tab-1|a')).toBeUndefined()
  })

  it('useInstrumentTabs schedules once per chart and bus state of the active tab, and drops closed tabs', () => {
    const scheduled: string[] = []
    const pruned: string[][] = []
    class Spy extends Prefetcher {
      override schedule(ctx: PrefetchContext): void {
        scheduled.push(`${ctx.tabId} ${ctx.bus.trialOffsetMs}`)
      }
      override prune(live: ReadonlySet<string>): void {
        pruned.push([...live])
      }
    }
    const cache = new RequestCache()
    const pf = new Spy(cache)
    const chartA = { id: 'a' } as unknown as ChartResult
    const chartB = { id: 'b' } as unknown as ChartResult
    function Driver({ tabs, active, chart }: { tabs: string[]; active: string | null; chart: ChartResult | null }): null {
      useInstrumentTabs(tabs, active, chart, cache, pf)
      return null
    }
    const r = renderInto(dom)
    r.render(createElement(Driver, { tabs: ['t1', 't2'], active: 't1', chart: chartA }))
    expect(scheduled).toEqual(['t1 0'])
    expect(pruned).toEqual([['t1', 't2']])
    // a re-render with the same tabs, chart and bus state: nothing new
    r.render(createElement(Driver, { tabs: ['t1', 't2'], active: 't1', chart: chartA }))
    expect(scheduled).toHaveLength(1)
    expect(pruned).toHaveLength(1)
    // the tab's bus state changes: scheduled again
    act(() => setTrialOffset('t1', 252000))
    expect(scheduled).toEqual(['t1 0', 't1 252000'])
    // the chart is recomputed: scheduled again
    r.render(createElement(Driver, { tabs: ['t1', 't2'], active: 't1', chart: chartB }))
    expect(scheduled).toHaveLength(3)
    // no chart open: nothing scheduled
    r.render(createElement(Driver, { tabs: ['t1', 't2'], active: 't2', chart: null }))
    expect(scheduled).toHaveLength(3)
    // a tab closes: its bus, cache entries and queued prefetches are dropped
    r.render(createElement(Driver, { tabs: ['t2'], active: 't2', chart: null }))
    expect(pruned).toEqual([['t1', 't2'], ['t2']])
    expect(tabBus('t1')).toBe(TAB_DEFAULTS)
    r.unmount()
    pruneTabs([])
  })
})

describe('registration at load (the app cache and prefetcher)', () => {
  afterEach(() => {
    pruneTabs([])
    ENGINE_CACHE.prune(new Set())
    PREFETCHER.prune(new Set())
  })

  it('a view never mounted is prefetched once per chart and window, read whole from the cache, and never across tabs', async () => {
    // the fixture module registered its function when it was imported, above; nothing has mounted it
    const bus1: TabBus = tabBus('tab-1')
    PREFETCHER.schedule({ tabId: 'tab-1', chart: CHART, bus: bus1 })
    const key1 = slowRequest('tab-1', bus1).key
    expect(calls).toEqual([{ key: key1, route: 'prefetch' }])
    await settle()
    // the view's first switch: its request is in the cache, whole
    expect(jointOf<[string]>(ENGINE_CACHE, [slowRequest('tab-1', bus1)])).toEqual({ status: 'done', values: ['series 2451545–2451910.25'] })
    // scheduled again with the same state: nothing new is sent
    PREFETCHER.schedule({ tabId: 'tab-1', chart: CHART, bus: bus1 })
    await settle()
    expect(calls).toHaveLength(1)
    // the tab's window changes: the function is called again and the new key prefetched
    setView('tab-1', FIXTURE_VIEW, { window: { start: 2452000.5, end: 2452365.75 } })
    const bus1b = tabBus('tab-1')
    PREFETCHER.schedule({ tabId: 'tab-1', chart: CHART, bus: bus1b })
    await settle()
    expect(calls.map((c) => c.key)).toEqual([key1, slowRequest('tab-1', bus1b).key])
    // another tab keeps its own keys; closing tab-1 drops its entries
    PREFETCHER.schedule({ tabId: 'tab-2', chart: CHART, bus: tabBus('tab-2') })
    await settle()
    expect(calls.at(-1)).toEqual({ key: slowRequest('tab-2', TAB_DEFAULTS).key, route: 'prefetch' })
    ENGINE_CACHE.prune(new Set(['tab-2']))
    expect(ENGINE_CACHE.entry(key1)).toBeUndefined()
    expect(ENGINE_CACHE.entry(slowRequest('tab-2', TAB_DEFAULTS).key)?.status).toBe('done')
  })
})
