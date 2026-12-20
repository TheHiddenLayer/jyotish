/**
 * The engine-request cache and the idle prefetcher (INSTRUMENTS-PORT §4.11 "prefetch and pending state" and
 * "registration", R-R): one request in flight per key, whichever route started it (a view's request for a key the
 * prefetcher is fetching is never sent twice); prefetches go one at a time on the `prefetch` route (engine host B),
 * only while no view request waits (a prefetch already running finishes first), never for 120 years or more, never
 * across tabs; a series reading two requests stays pending while either is unresolved; a view module registers at load,
 * so a view never mounted is prefetched and its first switch reads whole from the cache; a change of the tab state a
 * function reads prefetches the new keys. A failed prefetch leaves no entry and the mounted series asks on its own
 * route; a failed view request is kept, and asked again once per mount (a transient error never withholds the series
 * for the tab's life); the LRU never evicts a key a mounted series reads; the per-tab driver schedules once per chart,
 * bus state (the picked place included) and home place, and drops closed tabs. The e2e's cold start (IK.md §13, R-R):
 * `clear` drops every entry no mounted series reads (of a tab, or all; in flight too) and names those it kept,
 * `pause` holds the prefetcher, `fail` makes a key prefix's or a series' requests settle as failed unsent (SCOPE
 * C172(d)), and a mount that reads an entry it did not ask records it with the entry's sent time
 * (`window.__verify.viewHits`), once per mount, so a view switch read from the cache is seen.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ChartResult, Place } from '@shared/types'
import { TAB_DEFAULTS, instrumentView, pruneTabs, setPlace, setTrialOffset, setView, tabBus, type TabBus } from '../../../../src/renderer/src/instruments/kit/bus'
import {
  CACHE_MAX_ENTRIES,
  ENGINE_CACHE,
  PREFETCHER,
  PREFETCH_MAX_YEARS,
  Prefetcher,
  RequestCache,
  jointOf,
  prefetchable,
  prepareView,
  useEngineRequests,
  useInstrumentTabs,
  type EngineRequest,
  type PrefetchContext,
  type Route,
} from '../../../../src/renderer/src/instruments/kit/cache'
import { registerCacheHook, registerPrepareHook } from '../../../../src/renderer/src/instruments/kit/audit'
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
function planted<T>(key: string, o: { tabId?: string; label?: string; years?: number; started?: string[]; hostB?: true } = {}) {
  const runs: Route[] = []
  let resolve: (v: T) => void = () => undefined
  let reject: (e: unknown) => void = () => undefined
  const req: EngineRequest<T> = {
    key,
    tabId: o.tabId ?? 'tab-1',
    label: o.label ?? key,
    years: o.years ?? 0,
    ...(o.hostB ? { hostB: o.hostB } : {}),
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
    cache.markHostB() // host B started by a request the user caused (SCOPE C101)
    const a = planted<string>('tab-1|s|0|1')
    pf.register('v', () => [a.req])
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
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
    cache.markHostB() // host B started by a request the user caused (SCOPE C101)
    const started: string[] = []
    const r = ['a', 'b', 'c'].map((k) => planted<string>(`tab-1|${k}`, { started }))
    pf.register('v', () => r.map((x) => x.req))
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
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
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
    expect(d.runs).toEqual(['prefetch'])
    expect(started).toEqual(['tab-1|a', 'tab-1|b', 'tab-1|c', 'tab-1|d'])
  })

  it('waits while a view request waits; a view request goes before every queued prefetch; a running one finishes first', async () => {
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    cache.markHostB() // host B started by a request the user caused (SCOPE C101)
    const view = planted<string>('tab-1|ledger')
    const p = ['a', 'b'].map((k) => planted<string>(`tab-1|${k}`))
    pf.register('v', () => p.map((x) => x.req))
    void cache.request(view.req, 'view')
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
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

  it('sends nothing before a request the user caused is answered by host B, so no prefetch starts host B (SCOPE C101)', async () => {
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    const p = ['a', 'b'].map((k) => planted<string>(`tab-1|${k}`))
    pf.register('v', () => p.map((x) => x.req))
    // a chart opens: its prefetches are queued, none is sent (the bench's 'host B is not started before its first request')
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
    expect([cache.hostBStarted, pf.size, ...p.map((x) => x.runs)]).toEqual([false, 2, [], []])
    // a host A view request settling (the cache goes idle) sends none
    const chartView = planted<string>('tab-1|trial')
    void cache.request(chartView.req, 'view')
    chartView.reply('trial')
    await settle()
    expect([cache.hostBStarted, ...p.map((x) => x.runs)]).toEqual([false, [], []])
    // a host B view request that fails (refused before it reached host B) sends none
    const refused = planted<string>('tab-1|ledger-refused', { hostB: true })
    void cache.request(refused.req, 'view').catch(() => undefined)
    refused.fail(new Error('INVALID_INPUT'))
    await settle()
    expect([cache.hostBStarted, ...p.map((x) => x.runs)]).toEqual([false, [], []])
    // the ledger the user opened: none is sent while it waits, the first is sent once host B has answered it
    const ledger = planted<string>('tab-1|ledger', { hostB: true })
    void cache.request(ledger.req, 'view')
    expect([cache.hostBStarted, ...p.map((x) => x.runs)]).toEqual([false, [], []])
    ledger.reply('ledger')
    await settle()
    expect([cache.hostBStarted, ...p.map((x) => x.runs)]).toEqual([true, ['prefetch'], []])
    p[0]!.reply('A')
    await settle()
    expect(p[1]!.runs).toEqual(['prefetch'])
  })

  it('a host B answer outside the cache (markHostB) lets the queue go at once, or once the waiting view settles', async () => {
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    const a = planted<string>('tab-1|a')
    pf.register('v', () => [a.req])
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
    const view = planted<string>('tab-1|view')
    void cache.request(view.req, 'view')
    cache.markHostB()
    // a view still waits: nothing yet
    expect(a.runs).toEqual([])
    view.reply('v')
    await settle()
    expect(a.runs).toEqual(['prefetch'])
    // idle when marked: sent at once
    const cache2 = new RequestCache()
    const pf2 = new Prefetcher(cache2)
    const b = planted<string>('tab-1|b')
    pf2.register('v', () => [b.req])
    pf2.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
    expect(b.runs).toEqual([])
    cache2.markHostB()
    expect(b.runs).toEqual(['prefetch'])
  })

  it(`never prefetches ${PREFETCH_MAX_YEARS} years or more, never another tab's request, never a key already cached`, async () => {
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    cache.markHostB() // host B started by a request the user caused (SCOPE C101)
    const long = planted<string>('tab-1|120y', { years: PREFETCH_MAX_YEARS })
    const under = planted<string>('tab-1|119y', { years: PREFETCH_MAX_YEARS - 0.01 })
    const other = planted<string>('tab-2|x', { tabId: 'tab-2' })
    const cached = planted<string>('tab-1|cached')
    void cache.request(cached.req)
    cached.reply('done')
    await settle()
    pf.register('v', () => [long.req, other.req, cached.req, under.req])
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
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
    cache.markHostB() // host B started by a request the user caused (SCOPE C101)
    const odd = [Number.NaN, Number.POSITIVE_INFINITY, -1].map((years, i) => planted<string>(`tab-1|odd${i}`, { years }))
    const missing = planted<string>('tab-1|missing')
    const untyped = { ...missing.req, years: undefined as unknown as number }
    pf.register('v', () => [...odd.map((o) => o.req), untyped])
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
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
    cache.markHostB() // host B started by a request the user caused (SCOPE C101)
    const a = planted<string>('tab-1|a')
    pf.register('v', () => [a.req])
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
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
      cache.markHostB() // host B started by a request the user caused (SCOPE C101)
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
      pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
      pf.schedule({ tabId: 'tab-2', chart: CHART, bus: TAB_DEFAULTS, home: null })
      win = 'w2'
      pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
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
    cache.markHostB() // host B started by a request the user caused (SCOPE C101)
    const a = planted<number>('tab-1|a', { label: 'Sun path' })
    pf.register('v', () => [a.req])
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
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
    // let go, it was read until now: it is the most recently used, so the entries past the limit drop older ones
    // first, and it goes once CACHE_MAX_ENTRIES newer entries have come (review 2 of wave 4: it went at the next one)
    const later = Array.from({ length: CACHE_MAX_ENTRIES }, (_, i) => planted<number>(`tab-1|n${i}`))
    await acted(async () => {
      for (const [i, n] of later.entries()) {
        void cache.request(n.req)
        n.reply(1)
        await settle()
        if (i === 0) expect([cache.entry('tab-1|a'), cache.entry('tab-1|f5')]).toEqual([{ status: 'done', value: 7 }, undefined])
        if (i === CACHE_MAX_ENTRIES - 2) expect(cache.entry('tab-1|a')).toEqual({ status: 'done', value: 7 })
      }
    })
    expect(cache.entry('tab-1|a')).toBeUndefined()
  })

  it('in a full cache, a series that moves to other keys and back finds the keys it left, read until it moved (review 2 of wave 4: the River at X = 7 then X = 10 drew its gocara lanes computing)', async () => {
    const cache = new RequestCache()
    const at = (x: number) => [planted<number>(`tab-1|GO2|Ju|${x}`, { label: 'Guru in gocara' }), planted<number>(`tab-1|GO2|Sa|${x}`, { label: 'Śani in gocara' })]
    const x10 = at(10)
    const x7 = at(7)
    const r = renderInto(dom)
    const reqs10 = x10.map((p) => p.req)
    r.render(createElement(Series, { reqs: reqs10, cache }))
    await acted(async () => {
      for (const p of x10) p.reply(10)
      await settle()
    })
    // the step goes on while X = 10 is shown: the cache fills past its limit, every older entry going first, so the
    // X = 10 entries, asked first and read throughout, stand at the head of the LRU order
    const fill = Array.from({ length: CACHE_MAX_ENTRIES + 8 }, (_, i) => planted<number>(`tab-1|f${i}`))
    await acted(async () => {
      for (const f of fill) {
        void cache.request(f.req)
        f.reply(1)
        await settle()
      }
    })
    expect(x10.map((p) => cache.entry(p.req.key)?.status)).toEqual(['done', 'done'])
    // X = 7: the X = 10 keys are let go and the X = 7 requests come into a full cache
    r.render(createElement(Series, { reqs: x7.map((p) => p.req), cache }))
    await acted(async () => {
      for (const p of x7) p.reply(7)
      await settle()
    })
    expect(dom.container.textContent).toBe('value 7,7')
    expect(x10.map((p) => cache.entry(p.req.key)?.status)).toEqual(['done', 'done'])
    // back at X = 10: its first frame draws the series, and nothing is asked again
    r.render(createElement(Series, { reqs: reqs10, cache }))
    expect(dom.container.textContent).toBe('value 10,10')
    expect(x10.map((p) => p.runs)).toEqual([['view'], ['view']])
    r.unmount()
  })

  it('useInstrumentTabs schedules once per chart, bus state and home place of the active tab, in the next idle period, and drops closed tabs', () => {
    const scheduled: string[] = []
    const pruned: string[][] = []
    class Spy extends Prefetcher {
      override schedule(ctx: PrefetchContext): void {
        scheduled.push(`${ctx.tabId} ${ctx.bus.trialOffsetMs}${ctx.home ? ` at ${ctx.home.name}` : ''}${ctx.bus.place ? ` picked ${ctx.bus.place.name}` : ''}`)
      }
      override prune(live: ReadonlySet<string>): void {
        pruned.push([...live])
      }
    }
    const cache = new RequestCache()
    const pf = new Spy(cache)
    const chartA = { id: 'a' } as unknown as ChartResult
    const chartB = { id: 'b' } as unknown as ChartResult
    const pune: Place = { name: 'Pune', lat: 18.52, lon: 73.86, elevation: 560, tz: 'Asia/Kolkata' }
    function Driver({ tabs, active, chart, home = null }: { tabs: string[]; active: string | null; chart: ChartResult | null; home?: Place | null }): null {
      useInstrumentTabs(tabs, active, chart, home, cache, pf)
      return null
    }
    const r = renderInto(dom)
    r.render(createElement(Driver, { tabs: ['t1', 't2'], active: 't1', chart: chartA }))
    // nothing until the page is idle
    expect(scheduled).toEqual([])
    expect(dom.idle()).toBe(1)
    expect(scheduled).toEqual(['t1 0'])
    expect(pruned).toEqual([['t1', 't2']])
    // a re-render with the same tabs, chart and bus state: nothing new
    r.render(createElement(Driver, { tabs: ['t1', 't2'], active: 't1', chart: chartA }))
    expect(dom.idleQueued()).toBe(0)
    expect(scheduled).toHaveLength(1)
    expect(pruned).toHaveLength(1)
    // the tab's bus state changes: scheduled again
    act(() => setTrialOffset('t1', 252000))
    dom.idle()
    expect(scheduled).toEqual(['t1 0', 't1 252000'])
    // a burst of bus writes before the page is idle (a pan's window each frame): one call, with the last state
    act(() => setTrialOffset('t1', 253000))
    act(() => setTrialOffset('t1', 254000))
    act(() => setTrialOffset('t1', 255000))
    expect(dom.idleQueued()).toBe(1)
    dom.idle()
    expect(scheduled).toEqual(['t1 0', 't1 252000', 't1 255000'])
    act(() => setTrialOffset('t1', 252000))
    dom.idle()
    // the chart is recomputed: scheduled again
    r.render(createElement(Driver, { tabs: ['t1', 't2'], active: 't1', chart: chartB }))
    dom.idle()
    expect(scheduled).toHaveLength(5)
    // the display's home place is set: scheduled again with it; the same place again is nothing new
    r.render(createElement(Driver, { tabs: ['t1', 't2'], active: 't1', chart: chartB, home: pune }))
    dom.idle()
    r.render(createElement(Driver, { tabs: ['t1', 't2'], active: 't1', chart: chartB, home: pune }))
    dom.idle()
    expect(scheduled.slice(3)).toEqual(['t1 252000', 't1 252000', 't1 252000 at Pune'])
    // a place picked in the tab's Transits view is its bus state: scheduled again with it
    act(() => setPlace('t1', { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 216, tz: 'Asia/Kolkata' }))
    dom.idle()
    expect(scheduled.at(-1)).toBe('t1 252000 at Pune picked Delhi')
    expect(scheduled).toHaveLength(7)
    // no chart open: nothing scheduled; one asked before the tab lost its chart is dropped
    act(() => setTrialOffset('t1', 0))
    r.render(createElement(Driver, { tabs: ['t1', 't2'], active: 't2', chart: null }))
    dom.idle()
    expect(scheduled).toHaveLength(7)
    // a tab closes: its bus, cache entries and queued prefetches are dropped
    r.render(createElement(Driver, { tabs: ['t2'], active: 't2', chart: null }))
    expect(pruned).toEqual([['t1', 't2'], ['t2']])
    expect(tabBus('t1')).toBe(TAB_DEFAULTS)
    // unmounted with a call queued: it is cancelled
    r.render(createElement(Driver, { tabs: ['t2'], active: 't2', chart: chartA }))
    expect(dom.idleQueued()).toBe(1)
    r.unmount()
    expect(dom.idleQueued()).toBe(0)
    expect(scheduled).toHaveLength(7)
    pruneTabs([])
  })

  it('with no page to be idle (no requestIdleCallback) the driver schedules at once', () => {
    const g = globalThis as unknown as Record<string, unknown>
    const ric = Object.getOwnPropertyDescriptor(g, 'requestIdleCallback')
    delete g['requestIdleCallback']
    try {
      const scheduled: string[] = []
      class Spy extends Prefetcher {
        override schedule(ctx: PrefetchContext): void {
          scheduled.push(ctx.tabId)
        }
      }
      const pf = new Spy(new RequestCache())
      function Driver(): null {
        useInstrumentTabs(['t1'], 't1', { id: 'a' } as unknown as ChartResult, null, pf.cache, pf)
        return null
      }
      const r = renderInto(dom)
      r.render(createElement(Driver))
      expect(scheduled).toEqual(['t1'])
      r.unmount()
    } finally {
      if (ric) Object.defineProperty(g, 'requestIdleCallback', ric)
      pruneTabs([])
    }
  })
})

describe('the e2e’s cold start (IK.md §13, review 2: the view switch was never cold)', () => {
  let dom: Dom
  beforeEach(() => {
    dom = installDom()
  })
  afterEach(() => {
    dom.uninstall()
  })

  function Series({ reqs, cache }: { reqs: readonly EngineRequest<number>[]; cache: RequestCache }): ReactElement {
    const j = useEngineRequests<number[]>(reqs, cache)
    return createElement('i', null, j.status === 'done' ? `value ${j.values.join(',')}` : 'computing')
  }

  it('clear drops every entry no mounted series reads, done, failed or in flight, of one tab or all, and names those it kept', async () => {
    const cache = new RequestCache()
    const done = planted<number>('tab-1|a', { label: 'Sun path' })
    const failed = planted<number>('tab-1|b', { label: 'Moon path' })
    const flying = planted<number>('tab-1|c', { label: 'Lagna path' })
    const pinned = planted<number>('tab-1|d', { label: 'Kāraka changes' })
    const other = planted<number>('tab-2|a', { tabId: 'tab-2', label: 'Sun path' })
    for (const x of [done, failed, flying, pinned, other]) cache.request(x.req).catch(() => undefined)
    done.reply(1)
    failed.fail(new Error('refused'))
    pinned.reply(4)
    other.reply(5)
    await settle()
    cache.pin([pinned.req.key])
    expect(cache.clear('tab-1')).toEqual(['Kāraka changes'])
    expect([done, failed, flying].map((x) => cache.entry(x.req.key))).toEqual([undefined, undefined, undefined])
    expect(cache.entry(pinned.req.key)?.status).toBe('done')
    expect(cache.entry(other.req.key)?.status).toBe('done')
    // the dropped request's late reply leaves no entry: the next view asks afresh
    flying.reply(3)
    await settle()
    expect(cache.entry(flying.req.key)).toBeUndefined()
    expect(cache.waiting).toBe(0)
    // every tab
    expect(cache.clear()).toEqual(['Kāraka changes'])
    expect(cache.entry(other.req.key)).toBeUndefined()
    cache.unpin([pinned.req.key])
    expect(cache.clear()).toEqual([])
    expect(cache.entry(pinned.req.key)).toBeUndefined()
  })

  it('pause holds the prefetcher (its queue kept); let go, it issues the queue', async () => {
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    cache.markHostB() // host B started by a request the user caused (SCOPE C101)
    const a = planted<number>('tab-1|a')
    pf.register('v', () => [a.req])
    pf.pause(true)
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
    expect(a.runs).toEqual([])
    // a view request settling while held issues nothing either
    const v = planted<number>('tab-1|v')
    cache.request(v.req).catch(() => undefined)
    v.reply(1)
    await settle()
    expect(a.runs).toEqual([])
    pf.pause(false)
    expect(a.runs).toEqual(['prefetch'])
  })

  it('hold keeps the answers of a key or a series pending, the view waiting, until hold(null) lets them go in the order answered', async () => {
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    cache.markHostB() // host B started by a request the user caused (SCOPE C101)
    const order: string[] = []
    cache.subscribe(() => order.push(['tab-1|a', 'tab-1|b', 'tab-1|c'].map((k) => cache.entry(k)?.status ?? 'absent').join(' ')))
    const a = planted<number>('tab-1|a', { label: 'Sun path' })
    const b = planted<number>('tab-1|b', { label: 'Kāraka changes' })
    const c = planted<number>('tab-1|c', { label: 'Moon path' })
    const queued = planted<number>('tab-1|q')
    pf.register('v', () => [queued.req])
    // by key and by series; the third is not held
    cache.hold('tab-1|a')
    cache.hold('Kāraka changes')
    for (const x of [a, b, c]) cache.request(x.req).catch(() => undefined)
    b.reply(2)
    a.reply(1)
    c.reply(3)
    await settle()
    expect([a, b, c].map((x) => cache.entry(x.req.key)?.status)).toEqual(['pending', 'pending', 'done'])
    // a held view request still waits: the prefetcher issues nothing meanwhile
    expect(cache.waiting).toBe(2)
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
    expect(queued.runs).toEqual([])
    order.length = 0
    cache.hold(null)
    // b was answered before a, so it settles first (the prefetch the idle cache then sends emits after them)
    expect(order.slice(0, 2)).toEqual(['pending done done', 'done done done'])
    expect(cache.waiting).toBe(0)
    expect(queued.runs).toEqual(['prefetch'])
    // released, a new answer of a once-held series settles at once
    const d = planted<number>('tab-1|d', { label: 'Kāraka changes' })
    cache.request(d.req).catch(() => undefined)
    d.reply(4)
    await settle()
    expect(cache.entry(d.req.key)?.status).toBe('done')
  })

  it('a held answer whose entry clear dropped settles nothing when let go', async () => {
    const cache = new RequestCache()
    const a = planted<number>('tab-1|a', { label: 'Sun path' })
    cache.hold('Sun path')
    cache.request(a.req).catch(() => undefined)
    a.reply(1)
    await settle()
    expect(cache.clear('tab-1')).toEqual([])
    cache.hold(null)
    expect(cache.entry(a.req.key)).toBeUndefined()
    expect(cache.waiting).toBe(0)
  })

  it('fail makes every request sent from then whose key starts with a prefix, or whose series it names, settle as failed unsent, until fail(null) (SCOPE C172(d))', async () => {
    const cache = new RequestCache()
    // answered before the hook: kept as answered
    const before = planted<number>('river|tab-1|h|DA1|lagna', { label: 'Link bodies' })
    cache.request(before.req).catch(() => undefined)
    before.reply(1)
    await settle()
    cache.fail('river|tab-1|')
    cache.fail('Double transit')
    const byKey = planted<number>('river|tab-1|h|GO1|0|1', { label: 'Guru (Bṛhaspati) in gocara' })
    const bySeries = planted<number>('river|tab-2|h|GO3|10|lagna|0|1', { tabId: 'tab-2', label: 'Double transit' })
    const other = planted<number>('river|tab-2|h|DA1|lagna', { tabId: 'tab-2', label: 'Link bodies' })
    const prefetched = planted<number>('river|tab-1|h|GO2|Ju|9|0|1', { label: 'Guru (Bṛhaspati) in gocara' })
    const errors: string[] = []
    for (const x of [byKey, bySeries, other]) cache.request(x.req).catch((e: unknown) => errors.push(String(e)))
    cache.request(prefetched.req, 'prefetch').catch(() => undefined)
    await settle()
    expect(cache.entry(before.req.key)?.status).toBe('done')
    expect([byKey, bySeries, other].map((x) => cache.entry(x.req.key)?.status)).toEqual(['failed', 'failed', 'pending'])
    // the failed ones never reach the engine, and wait for nothing; a failed prefetch leaves no entry, as ever
    expect([byKey.runs, bySeries.runs, other.runs, prefetched.runs]).toEqual([[], [], ['view'], []])
    expect(cache.entry(prefetched.req.key)).toBeUndefined()
    expect(cache.waiting).toBe(1)
    expect(errors).toEqual([
      'Error: Guru (Bṛhaspati) in gocara: failed by the e2e’s hook (window.__verify.cache.fail)',
      'Error: Double transit: failed by the e2e’s hook (window.__verify.cache.fail)',
    ])
    // fail(null) ends every one: a failed key asked again is sent and lands
    cache.fail(null)
    cache.request(byKey.req).catch(() => undefined)
    byKey.reply(2)
    other.reply(3)
    await settle()
    expect([byKey.runs, cache.entry(byKey.req.key)?.status, cache.entry(other.req.key)?.status, cache.waiting]).toEqual([['view'], 'done', 'done', 0])
  })

  it('a mount that reads an entry it did not ask records it once, with the entry’s sent time; a key it asked is no such read', async () => {
    const cache = new RequestCache()
    const w = (globalThis as unknown as { window: { __verify?: { viewHits?: { at: number; label: string; sentAt: number }[] } } }).window
    const a = planted<number>('tab-1|a', { label: 'Sun path' })
    const sent = performance.now()
    cache.request(a.req, 'prefetch').catch(() => undefined)
    a.reply(7)
    await settle()
    dom.advance(40)
    const b = planted<number>('tab-1|b', { label: 'Moon path' })
    const reqs = [a.req, b.req]
    const r = renderInto(dom)
    r.render(createElement(Series, { reqs, cache }))
    await acted(async () => {
      b.reply(8)
      await settle()
    })
    expect(dom.container.textContent).toBe('value 7,8')
    expect(w.__verify?.viewHits).toEqual([{ at: sent + 40, label: 'Sun path', sentAt: sent }])
    // re-rendered: no second record; a new mount records its own read (both now cached)
    r.render(createElement(Series, { reqs, cache }))
    expect(w.__verify?.viewHits).toHaveLength(1)
    r.unmount()
    const again = renderInto(dom)
    again.render(createElement(Series, { reqs, cache }))
    await acted(() => settle())
    expect(w.__verify?.viewHits?.map((h) => h.label)).toEqual(['Sun path', 'Sun path', 'Moon path'])
    again.unmount()
  })

  it('the hook the e2e calls is put at window.__verify.cache, and counts the prefetches queued or running', async () => {
    const cache = new RequestCache()
    const pf = new Prefetcher(cache)
    registerCacheHook({ clear: (t) => cache.clear(t), pausePrefetch: (on) => pf.pause(on), hold: (k) => cache.hold(k), fail: (k) => cache.fail(k), prefetching: () => pf.size })
    type Hook = { clear: (t?: string) => string[]; hold: (k: string | null) => void; fail: (k: string | null) => void; prefetching: () => number }
    const w = (globalThis as unknown as { window: { __verify?: { cache?: Hook } } }).window
    expect(w.__verify?.cache?.clear()).toEqual([])
    expect([typeof w.__verify?.cache?.hold, typeof w.__verify?.cache?.fail]).toEqual(['function', 'function'])
    // S14's request: a step waits for the prefetch to land on this count, not on a fixed sleep
    const [a, b] = ['a', 'b'].map((k) => planted<number>(`tab-1|${k}`))
    pf.register('v', () => [a!.req, b!.req])
    pf.schedule({ tabId: 'tab-1', chart: CHART, bus: TAB_DEFAULTS, home: null })
    // held by C101's gate: queued, counted, none sent
    expect([w.__verify?.cache?.prefetching(), a!.runs, b!.runs]).toEqual([2, [], []])
    cache.markHostB()
    // one running, one queued
    expect([w.__verify?.cache?.prefetching(), a!.runs, b!.runs]).toEqual([2, ['prefetch'], []])
    a!.reply(1)
    await settle()
    expect([w.__verify?.cache?.prefetching(), b!.runs]).toEqual([1, ['prefetch']])
    b!.reply(2)
    await settle()
    expect(w.__verify?.cache?.prefetching()).toBe(0)
  })

  it('prepare presets an instrument’s state, open keys and trial offset in the tab the driver last saw active, and names it; none active, nothing', () => {
    type Prepare = (id: string, view: { segment?: string }, open?: Record<string, boolean>, trialOffsetMs?: number) => string | null
    const w = (globalThis as unknown as { window: { __verify?: { prepare?: Prepare } } }).window
    // the app's hook, registered at the module's load (the fake DOM's window is new: register it again here)
    registerPrepareHook(prepareView)
    const prepare = w.__verify?.prepare
    expect(prepare).toBeTypeOf('function')
    function Driver({ active }: { active: string | null }): null {
      useInstrumentTabs(['t1', 't2'], active, null, null)
      return null
    }
    const r = renderInto(dom)
    r.render(createElement(Driver, { active: null }))
    expect(prepare!('yoga', { segment: 'figure' })).toBeNull()
    r.render(createElement(Driver, { active: 't2' }))
    expect(prepare!('yoga', { segment: 'figure' })).toBe('t2')
    expect(instrumentView('t2', 'yoga')).toEqual({ segment: 'figure' })
    expect(instrumentView('t1', 'yoga')).toEqual({})
    // the tab's open keys with it (S18: the River's opt-in rows on at the key press), in that tab alone
    expect(tabBus('t2').open).toEqual({})
    expect(prepare!('river', { segment: 'bhava' }, { 'river.rows.yogini': true, 'river.rows.ashtottari': true })).toBe('t2')
    expect(tabBus('t2').open).toEqual({ 'river.rows.yogini': true, 'river.rows.ashtottari': true })
    expect(instrumentView('t2', 'river')).toEqual({ segment: 'bhava' })
    expect(prepare!('river', {}, { 'river.rows.yogini': false })).toBe('t2')
    expect(tabBus('t2').open).toEqual({ 'river.rows.yogini': false, 'river.rows.ashtottari': true })
    expect(tabBus('t1').open).toEqual({})
    // the tab's trial offset with it (S12: the Sandhi ladder's probe at +1:00 at the key press), in that tab alone
    expect(prepare!('sandhi', {}, { sandhi: true }, 3_600_000)).toBe('t2')
    expect([tabBus('t2').trialOffsetMs, tabBus('t2').open.sandhi, tabBus('t1').trialOffsetMs]).toEqual([3_600_000, true, 0])
    // an offset the bus refuses throws before anything is preset
    expect(() => prepare!('sandhi', { segment: 'x' }, { other: true }, Number.NaN)).toThrow(RangeError)
    expect([tabBus('t2').trialOffsetMs, tabBus('t2').open.other, instrumentView('t2', 'sandhi')]).toEqual([3_600_000, undefined, {}])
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
    PREFETCHER.schedule({ tabId: 'tab-1', chart: CHART, bus: bus1, home: null })
    const key1 = slowRequest('tab-1', bus1).key
    // the app's prefetcher starts held (SCOPE C101) until host B has answered a request the user caused
    expect([ENGINE_CACHE.hostBStarted, calls]).toEqual([false, []])
    ENGINE_CACHE.markHostB()
    expect(calls).toEqual([{ key: key1, route: 'prefetch' }])
    await settle()
    // the view's first switch: its request is in the cache, whole
    expect(jointOf<[string]>(ENGINE_CACHE, [slowRequest('tab-1', bus1)])).toEqual({ status: 'done', values: ['series 2451545–2451910.25'] })
    // scheduled again with the same state: nothing new is sent
    PREFETCHER.schedule({ tabId: 'tab-1', chart: CHART, bus: bus1, home: null })
    await settle()
    expect(calls).toHaveLength(1)
    // the tab's window changes: the function is called again and the new key prefetched
    setView('tab-1', FIXTURE_VIEW, { window: { start: 2452000.5, end: 2452365.75 } })
    const bus1b = tabBus('tab-1')
    PREFETCHER.schedule({ tabId: 'tab-1', chart: CHART, bus: bus1b, home: null })
    await settle()
    expect(calls.map((c) => c.key)).toEqual([key1, slowRequest('tab-1', bus1b).key])
    // another tab keeps its own keys; closing tab-1 drops its entries
    PREFETCHER.schedule({ tabId: 'tab-2', chart: CHART, bus: tabBus('tab-2'), home: null })
    await settle()
    expect(calls.at(-1)).toEqual({ key: slowRequest('tab-2', TAB_DEFAULTS).key, route: 'prefetch' })
    ENGINE_CACHE.prune(new Set(['tab-2']))
    expect(ENGINE_CACHE.entry(key1)).toBeUndefined()
    expect(ENGINE_CACHE.entry(slowRequest('tab-2', TAB_DEFAULTS).key)?.status).toBe('done')
  })
})
