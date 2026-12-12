/**
 * Engine-request cache, coalescing and the idle prefetcher (INSTRUMENTS-PORT §4.1, R-R; docs/spec/redesign/IK.md §13).
 *
 * - One in-flight request per key: a second asker of a key in flight gets the same promise, whichever route started it
 *   (a view's request for a key the prefetcher is fetching is never sent twice). A key carries its tab (`seriesKey`), so
 *   no request crosses tabs. A failed view request is kept failed (a mounted series asks it again once per mount); a
 *   failed prefetch is not kept, so the view that needs the key asks on its own route. Each view request sent is
 *   recorded for the e2e's view-switch timing (`recordViewRequest`, IK.md §13). The least recently used settled
 *   entries go past 256, never one a mounted series reads (pinned by `useEngineRequests`).
 * - Each host view's module registers, at load, a function from a tab's chart and bus state to its slow requests
 *   (`registerPrefetch`); a view never mounted is prefetched too. `useInstrumentTabs` (called once, by
 *   `InstrumentStatus`) calls every function when a chart opens and again when the tab's bus state changes, and the
 *   prefetcher issues the requests one at a time, only while no view request waits, through the request's `prefetch`
 *   route (engine host B, IC.md §8). A request of 120 years or more, or whose span is not a size, is never prefetched.
 *   The settings a request keys on are the chart's own (`ChartResult.settings`), so the context carries no other.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { ChartResult } from '@shared/types'
import { recordViewRequest } from './audit'
import { pruneTabs, type TabBus, useTabBus } from './bus'

/** `view`: a request a view waits for (engine host A, or B for a view's own background series). `prefetch`: host B, lowest priority. */
export type Route = 'view' | 'prefetch'

export interface EngineRequest<T = unknown> {
  /** Cache key, carrying the tab, the settings hash and the window (`seriesKey`). */
  key: string
  /** The tab the request belongs to (dropped with it). */
  tabId: string
  /** The series name the pending state speaks (`<label>: computing`). */
  label: string
  /** The span the request covers, in years: 0 for none; never prefetched at 120 or more, or when not a finite size. */
  years: number
  run: (route: Route) => Promise<T>
}

/** Never prefetched at or beyond this span (a 120-year call is a view's explicit request only). */
export const PREFETCH_MAX_YEARS = 120
/** Entries kept before the least recently used is dropped. */
export const CACHE_MAX_ENTRIES = 256

/** Whether the prefetcher may issue a request of this span (a finite size under 120 years). */
export function prefetchable(years: number): boolean {
  return Number.isFinite(years) && years >= 0 && years < PREFETCH_MAX_YEARS
}

export type Entry<T = unknown> = { status: 'pending'; route: Route; promise: Promise<T> } | { status: 'done'; value: T } | { status: 'failed'; error: unknown }

interface Slot {
  tabId: string
  entry: Entry
}

export class RequestCache {
  private slots = new Map<string, Slot>()
  /** Keys a mounted series reads, with how many read each: never evicted. */
  private pins = new Map<string, number>()
  private listeners = new Set<() => void>()
  private viewsWaiting = 0
  /** Called when the last waiting view request settles (the prefetcher's cue). */
  onIdle: (() => void) | null = null

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }

  private emit(): void {
    for (const l of [...this.listeners]) l()
  }

  /** The entry of a key (undefined when never asked or dropped). */
  entry<T>(key: string): Entry<T> | undefined {
    return this.slots.get(key)?.entry as Entry<T> | undefined
  }

  /** View requests in flight (the prefetcher waits while any does). */
  get waiting(): number {
    return this.viewsWaiting
  }

  /**
   * The value of a request: the cached value, the in-flight promise (coalesced, whichever route started it), or a new
   * request on `route`. A failed entry is asked again. A request that fails on the prefetch route leaves no entry.
   */
  request<T>(req: EngineRequest<T>, route: Route = 'view'): Promise<T> {
    const slot = this.slots.get(req.key)
    if (slot) {
      this.touch(req.key, slot)
      if (slot.entry.status === 'done') return Promise.resolve(slot.entry.value as T)
      if (slot.entry.status === 'pending') return slot.entry.promise as Promise<T>
    }
    const view = route === 'view'
    if (view) {
      this.viewsWaiting += 1
      recordViewRequest(req.label, typeof performance === 'undefined' ? 0 : performance.now())
    }
    // a run that throws before it returns a promise is a failed request, never a view left waiting for ever
    let promise: Promise<T>
    try {
      promise = req.run(route)
    } catch (error) {
      promise = Promise.reject(error instanceof Error ? error : new Error(String(error)))
    }
    const s: Slot = { tabId: req.tabId, entry: { status: 'pending', route, promise } }
    this.slots.set(req.key, s)
    this.trim()
    const settle = (entry: Entry): void => {
      if (this.slots.get(req.key) === s) {
        if (entry.status === 'failed' && !view) this.slots.delete(req.key)
        else s.entry = entry
      }
      if (view) {
        this.viewsWaiting -= 1
        if (this.viewsWaiting === 0) this.onIdle?.()
      }
      this.emit()
    }
    promise.then(
      (value) => settle({ status: 'done', value }),
      (error: unknown) => settle({ status: 'failed', error }),
    )
    this.emit()
    return promise
  }

  private touch(key: string, slot: Slot): void {
    this.slots.delete(key)
    this.slots.set(key, slot)
  }

  private trim(): void {
    for (const [k, s] of this.slots) {
      if (this.slots.size <= CACHE_MAX_ENTRIES) break
      if (s.entry.status !== 'pending' && !this.pins.has(k)) this.slots.delete(k)
    }
  }

  /** Marks keys as read by a mounted series (kept past the LRU limit until unpinned). */
  pin(keys: readonly string[]): void {
    for (const k of keys) this.pins.set(k, (this.pins.get(k) ?? 0) + 1)
  }

  unpin(keys: readonly string[]): void {
    for (const k of keys) {
      const n = (this.pins.get(k) ?? 0) - 1
      if (n > 0) this.pins.set(k, n)
      else this.pins.delete(k)
    }
    this.trim()
  }

  /** Drops the entries of tabs no longer open. */
  prune(live: ReadonlySet<string>): void {
    let dropped = false
    for (const [k, s] of this.slots) {
      if (!live.has(s.tabId)) {
        this.slots.delete(k)
        dropped = true
      }
    }
    if (dropped) this.emit()
  }
}

/** What a registered prefetch function reads (the settings are the chart's own, `chart.settings`). */
export interface PrefetchContext {
  tabId: string
  chart: ChartResult
  bus: TabBus
}

export type PrefetchFn = (ctx: PrefetchContext) => EngineRequest[]

interface Queued {
  req: EngineRequest
  /** The function and tab that produced it (a new call of the same function in the same tab replaces its queue). */
  origin: string
}

export class Prefetcher {
  private fns = new Map<string, PrefetchFn>()
  private queue: Queued[] = []
  private running: string | null = null

  constructor(readonly cache: RequestCache) {
    cache.onIdle = () => this.pump()
  }

  /** Registers a host view's function (at module load). */
  register(id: string, fn: PrefetchFn): void {
    this.fns.set(id, fn)
  }

  /** Calls every registered function for a tab and queues the keys not cached or in flight. */
  schedule(ctx: PrefetchContext): void {
    for (const [id, fn] of this.fns) {
      const origin = `${ctx.tabId}|${id}`
      const fresh = fn(ctx).filter((r) => r.tabId === ctx.tabId && prefetchable(r.years) && this.cache.entry(r.key) === undefined)
      this.queue = [...this.queue.filter((q) => q.origin !== origin), ...fresh.map((req) => ({ req, origin }))]
    }
    this.pump()
  }

  /** Drops the queued requests of tabs no longer open. */
  prune(live: ReadonlySet<string>): void {
    this.queue = this.queue.filter((q) => live.has(q.req.tabId))
  }

  private pump(): void {
    while (this.running === null && this.cache.waiting === 0 && this.queue.length > 0) {
      const { req } = this.queue.shift()!
      if (this.cache.entry(req.key) !== undefined) continue
      this.running = req.key
      const next = (): void => {
        this.running = null
        this.pump()
      }
      this.cache.request(req, 'prefetch').then(next, next)
    }
  }
}

/** The app's cache and prefetcher (one per renderer). */
export const ENGINE_CACHE = new RequestCache()
export const PREFETCHER = new Prefetcher(ENGINE_CACHE)

/** A host view module's registration, at load (never on mount). */
export function registerPrefetch(id: string, fn: PrefetchFn): void {
  PREFETCHER.register(id, fn)
}

/**
 * The kit's per-window driver of its tab-scoped machinery (IK.md §13), called once (InstrumentStatus): every registered
 * prefetch function runs for the active tab when its chart opens or is recomputed and again when its bus state
 * changes; the bus states, cache entries and queued prefetches of tabs no longer open are dropped.
 */
export function useInstrumentTabs(tabIds: readonly string[], activeId: string | null, chart: ChartResult | null, cache: RequestCache = ENGINE_CACHE, prefetcher: Prefetcher = PREFETCHER): void {
  const bus = useTabBus(activeId)
  useEffect(() => {
    if (activeId !== null && chart !== null) prefetcher.schedule({ tabId: activeId, chart, bus })
  }, [activeId, chart, bus, prefetcher])
  const open = tabIds.join('|')
  useEffect(() => {
    const live = new Set(open ? open.split('|') : [])
    pruneTabs(live)
    cache.prune(live)
    prefetcher.prune(live)
  }, [open, cache, prefetcher])
}

/** The joint state of the requests one series reads: pending while any is unresolved, never a part of them. */
export type Joint<T extends readonly unknown[]> = { status: 'pending'; labels: string[] } | { status: 'done'; values: T } | { status: 'failed'; error: unknown; label: string }

export function jointOf<T extends readonly unknown[]>(cache: RequestCache, reqs: { readonly [K in keyof T]: EngineRequest<T[K]> }): Joint<T> {
  const values: unknown[] = []
  const labels: string[] = []
  for (const r of reqs as readonly EngineRequest[]) {
    const e = cache.entry(r.key)
    if (e?.status === 'failed') return { status: 'failed', error: e.error, label: r.label }
    if (e?.status === 'done') values.push(e.value)
    else labels.push(r.label)
  }
  return labels.length > 0 ? { status: 'pending', labels: [...new Set(labels)] } : { status: 'done', values: values as unknown as T }
}

/**
 * The requests one series reads, asked on the view route (coalesced with any prefetch in flight, so a new array of the
 * same keys sends nothing), re-rendering when any settles. Its keys are pinned while it is mounted. A key the cache does
 * not hold (never asked, or a prefetch that failed) is asked at mount and whenever the cache changes; a key whose view
 * request failed is asked again once per mount (the keys this mount has asked are remembered, so a refused request is
 * not sent on every render), and a remount or a return to the view retries it. A failure is the joint state's, never
 * thrown.
 */
export function useEngineRequests<T extends readonly unknown[]>(reqs: { readonly [K in keyof T]: EngineRequest<T[K]> }, cache: RequestCache = ENGINE_CACHE): Joint<T> {
  const snap = (): string =>
    (reqs as readonly EngineRequest[])
      .map((r) => cache.entry(r.key)?.status ?? 'absent')
      .join('|')
  const status = useSyncExternalStore(cache.subscribe, snap, snap)
  // The keys this mount has asked (a new set at each mount, so a remount asks a failed key again).
  const asked = useRef<Set<string> | null>(null)
  useEffect(() => {
    asked.current = new Set()
    return () => {
      asked.current = null
    }
  }, [cache])
  useEffect(() => {
    const keys = (reqs as readonly EngineRequest[]).map((r) => r.key)
    cache.pin(keys)
    return () => cache.unpin(keys)
  }, [reqs, cache])
  useEffect(() => {
    const mine = asked.current
    if (!mine) return
    for (const r of reqs as readonly EngineRequest[]) {
      const e = cache.entry(r.key)
      if (e === undefined || (e.status === 'failed' && !mine.has(r.key))) {
        mine.add(r.key)
        cache.request(r, 'view').catch(() => undefined)
      }
    }
  }, [reqs, cache, status])
  return jointOf(cache, reqs)
}
