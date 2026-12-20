/**
 * Engine-request cache, coalescing and the idle prefetcher (INSTRUMENTS-PORT §4.1, R-R; docs/spec/redesign/IK.md §13).
 *
 * - One in-flight request per key: a second asker of a key in flight gets the same promise, whichever route started it
 *   (a view's request for a key the prefetcher is fetching is never sent twice). A key carries its tab (`seriesKey`), so
 *   no request crosses tabs. A failed view request is kept failed (a mounted series asks it again once per mount); a
 *   failed prefetch is not kept, so the view that needs the key asks on its own route. Each view request sent is
 *   recorded for the e2e's view-switch timing (`recordViewRequest`, IK.md §13), and so is each series a mount reads
 *   from an entry it did not ask, with when that entry was sent (`recordViewHit`). The least recently used settled
 *   entries go past 256, never one a mounted series reads (pinned by `useEngineRequests`); an entry is used when it is
 *   asked and while a mounted series reads it, so a key its last reader lets go counts as used then.
 * - The e2e's cold start (R-R; SCOPE C59; IK.md §13): `window.__verify.cache.clear(tabId?)` drops every entry no
 *   mounted series reads (of the tab, or of all) and returns the series it kept, `pausePrefetch(on)` holds the
 *   prefetcher, and `hold(key)` keeps the entries of a key or series pending until `hold(null)`; `window.__verify.prepare`
 *   presets an instrument's state in the active tab. The kit's `viewSwitch` calls them. Beside `hold`, `fail(key)` makes
 *   every request sent from then whose key starts with `key`, or whose series is `key`, settle as failed without being
 *   sent, until `fail(null)` (SCOPE C172(d): a step checks a failed series' words in the app).
 * - Each host view's module registers, at load, a function from a tab's chart and bus state to its slow requests
 *   (`registerPrefetch`); a view never mounted is prefetched too. `useInstrumentTabs` (called once, by
 *   `InstrumentStatus`) calls every function when a chart opens and again when the tab's bus state changes, and the
 *   prefetcher issues the requests one at a time, only while no view request waits, through the request's `prefetch`
 *   route (engine host B, IC.md §8), and only once host B has answered a request the user caused (SCOPE C101: no
 *   prefetch starts host B; a view request saying `hostB`, or `markHostB` for one sent outside the cache). A request of
 *   120 years or more, or whose span is not a size, is never prefetched.
 *   The settings a request keys on are the chart's own (`ChartResult.settings`); the context carries one display
 *   setting besides, the home place, where a view computes at the observer's place (IK.md §13).
 */
import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { ChartResult, Place } from '@shared/types'
import { recordViewHit, recordViewRequest, registerCacheHook, registerPrepareHook } from './audit'
import { type InstrumentView, pruneTabs, setOpen, setTrialOffset, setView, type TabBus, useTabBus } from './bus'
import { PAGE } from './page'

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
  /**
   * True where the view route runs on engine host B: the request's channel is `background` in IC's host table (IC.md
   * §8; the transit ledger). Its first answer on the view route lets the prefetcher send (SCOPE C101).
   */
  hostB?: true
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
  /** The series the request is for (`EngineRequest.label`). */
  label: string
  /** The page-clock instant the request was sent (ms). */
  sentAt: number
  entry: Entry
}

/** The page clock (ms); 0 where there is none (the node tests). */
const clock = (): number => (typeof performance === 'undefined' ? 0 : performance.now())

export class RequestCache {
  private slots = new Map<string, Slot>()
  /** Keys a mounted series reads, with how many read each: never evicted. */
  private pins = new Map<string, number>()
  private listeners = new Set<() => void>()
  private viewsWaiting = 0
  /** The keys and series whose answers are held (the e2e's `hold`, IK.md §13), and the held answers, in order. */
  private held = new Set<string>()
  private heldAnswers: (() => void)[] = []
  /** The key prefixes and series whose requests fail unsent (the e2e's `fail`, IK.md §13). */
  private failing = new Set<string>()
  private hostBUp = false
  /** Called when the last waiting view request settles, and when host B is first known started (the prefetcher's cue). */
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
   * Whether a request the user caused has been answered by engine host B in this window (SCOPE C101): no prefetch is
   * sent before, so a prefetch never starts host B.
   */
  get hostBStarted(): boolean {
    return this.hostBUp
  }

  /**
   * Records that a request the user caused was answered by engine host B. The cache calls it for its own view requests
   * that say `hostB`; a view that asks host B outside the cache calls it at the answer. The prefetcher may send from then.
   */
  markHostB(): void {
    if (this.hostBUp) return
    this.hostBUp = true
    if (this.viewsWaiting === 0) this.onIdle?.()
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
    const sentAt = clock()
    if (view) {
      this.viewsWaiting += 1
      recordViewRequest(req.label, sentAt)
    }
    // a run that throws before it returns a promise is a failed request, never a view left waiting for ever; one the
    // e2e's `fail` names is never run
    let promise: Promise<T>
    try {
      if (this.failsByHook(req)) throw new Error(`${req.label}: failed by the e2e’s hook (window.__verify.cache.fail)`)
      promise = req.run(route)
    } catch (error) {
      promise = Promise.reject(error instanceof Error ? error : new Error(String(error)))
    }
    const s: Slot = { tabId: req.tabId, label: req.label, sentAt, entry: { status: 'pending', route, promise } }
    this.slots.set(req.key, s)
    this.trim()
    const settle = (entry: Entry): void => {
      if (this.slots.get(req.key) === s) {
        if (entry.status === 'failed' && !view) this.slots.delete(req.key)
        else s.entry = entry
      }
      if (view) {
        // host B answered a view request (it is running): the prefetcher's cue below may send
        if (req.hostB === true && entry.status === 'done') this.hostBUp = true
        this.viewsWaiting -= 1
        if (this.viewsWaiting === 0) this.onIdle?.()
      }
      this.emit()
    }
    // a held key's answer waits for `hold(null)`, its entry pending meanwhile
    const answer = (entry: Entry): void => {
      if (this.held.has(req.key) || this.held.has(req.label)) this.heldAnswers.push(() => settle(entry))
      else settle(entry)
    }
    promise.then(
      (value) => answer({ status: 'done', value }),
      (error: unknown) => answer({ status: 'failed', error }),
    )
    this.emit()
    return promise
  }

  /**
   * The e2e's hold (IK.md §13): from now, the answer of every request whose key or series label is `key` is kept and
   * its entry stays pending; `hold(null)` ends every hold and lets the kept answers go, each settling its entry in the
   * order it was answered (one whose entry was dropped meanwhile settles nothing).
   */
  hold(key: string | null): void {
    if (key !== null) {
      this.held.add(key)
      return
    }
    this.held.clear()
    const kept = this.heldAnswers
    this.heldAnswers = []
    for (const go of kept) go()
  }

  /**
   * The e2e's fail (IK.md §13, SCOPE C172(d)): from now, every request sent whose cache key starts with `key`, or whose
   * series label is `key`, is not sent and settles as failed, as a refused request does (an entry answered or in flight
   * before is kept as it is); `fail(null)` ends every one.
   */
  fail(key: string | null): void {
    if (key === null) this.failing.clear()
    else this.failing.add(key)
  }

  private failsByHook(req: EngineRequest): boolean {
    return this.failing.size > 0 && (this.failing.has(req.label) || [...this.failing].some((k) => req.key.startsWith(k)))
  }

  /** Records that a mount read the entry of `req` without asking it (a cached or coalesced series; `recordViewHit`). */
  hit(req: EngineRequest): void {
    const slot = this.slots.get(req.key)
    if (slot) recordViewHit(req.label, clock(), slot.sentAt)
  }

  /**
   * The e2e's cold start (IK.md §13): drops every entry, settled or in flight, that no mounted series reads, of the tab
   * `tabId` or of every tab; returns the series of the entries it kept (each read by a mounted series).
   */
  clear(tabId?: string): string[] {
    const kept: string[] = []
    for (const [k, s] of this.slots) {
      if (tabId !== undefined && s.tabId !== tabId) continue
      if (this.pins.has(k)) kept.push(s.label)
      else this.slots.delete(k)
    }
    this.emit()
    return kept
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

  /**
   * Lets keys go from a mounted series. A key its last reader lets go was used until now, so it moves to the recent
   * end of the LRU order: read through a long step, it would otherwise keep the place it was first asked at and be the
   * first entry a full cache drops (IK.md §13; the River's X = 10 series, evicted by the X = 7 requests).
   */
  unpin(keys: readonly string[]): void {
    for (const k of keys) {
      const n = (this.pins.get(k) ?? 0) - 1
      if (n > 0) {
        this.pins.set(k, n)
        continue
      }
      this.pins.delete(k)
      const slot = this.slots.get(k)
      if (slot) this.touch(k, slot)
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
  /** The display's home place (`display.home.place`; null for none), where an observer-place series is computed when the tab picked no place (`bus.place`). */
  home: Place | null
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
  private paused = false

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

  /** Holds the prefetcher (no request is issued; the queue is kept) or lets it go on (the e2e's cold start, IK.md §13). */
  pause(on: boolean): void {
    this.paused = on
    this.pump()
  }

  /** The prefetches queued or running (`window.__verify.cache.prefetching()`; a queue held by `pause` or by C101's gate counts). */
  get size(): number {
    return this.queue.length + (this.running === null ? 0 : 1)
  }

  private pump(): void {
    // SCOPE C101: nothing is sent before a request the user caused has started host B
    while (!this.paused && this.cache.hostBStarted && this.running === null && this.cache.waiting === 0 && this.queue.length > 0) {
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
registerCacheHook({
  clear: (tabId) => ENGINE_CACHE.clear(tabId),
  pausePrefetch: (on) => PREFETCHER.pause(on),
  hold: (key) => ENGINE_CACHE.hold(key),
  fail: (key) => ENGINE_CACHE.fail(key),
  prefetching: () => PREFETCHER.size,
})

/** How late the driver's idle call to the prefetcher may come while the page is never idle (a long pan). */
const IDLE_LATE_MS = 1000

/** The chart tab `useInstrumentTabs` was last given as active (null: none), where the e2e's `prepare` writes. */
let activeTab: string | null = null

/**
 * The e2e's `window.__verify.prepare` (IK.md §13): presets instrument `id`'s state in the active chart tab (the bus's
 * `setView`) and, with `open`, the tab's open keys (`setOpen`: the River's opt-in rows), and with `trialOffsetMs` the
 * tab's trial offset (`setTrialOffset`: the Sandhi ladder's probe off t₀; a figure the bus refuses throws its RangeError
 * before anything is preset), and returns that tab, or null when no chart tab is active.
 */
export function prepareView(id: string, view: InstrumentView, open: Readonly<Record<string, boolean>> = {}, trialOffsetMs?: number): string | null {
  if (activeTab === null) return null
  if (trialOffsetMs !== undefined) setTrialOffset(activeTab, trialOffsetMs)
  setView(activeTab, id, view)
  for (const [key, on] of Object.entries(open)) setOpen(activeTab, key, on)
  return activeTab
}
registerPrepareHook(prepareView)

/** A host view module's registration, at load (never on mount). */
export function registerPrefetch(id: string, fn: PrefetchFn): void {
  PREFETCHER.register(id, fn)
}

/**
 * The kit's per-window driver of its tab-scoped machinery (IK.md §13), called once (InstrumentStatus): every registered
 * prefetch function runs for the active tab when its chart opens or is recomputed, again when its bus state changes
 * and again when the display's home place changes, once in the next idle period with the state then in force (a burst
 * of bus writes runs them once; with no page, at once); the bus states, cache entries and queued prefetches of tabs no
 * longer open are dropped. The active tab is kept for the e2e's `prepare` (IK.md §13).
 */
export function useInstrumentTabs(tabIds: readonly string[], activeId: string | null, chart: ChartResult | null, home: Place | null, cache: RequestCache = ENGINE_CACHE, prefetcher: Prefetcher = PREFETCHER): void {
  const bus = useTabBus(activeId)
  useEffect(() => {
    activeTab = activeId
  }, [activeId])
  // once in the next idle period, with the state then in force: a burst of bus writes schedules once
  const latest = useRef<PrefetchContext | null>(null)
  const idle = useRef<number | null>(null)
  useEffect(() => {
    latest.current = activeId !== null && chart !== null ? { tabId: activeId, chart, bus, home } : null
    if (latest.current === null || idle.current !== null) return
    const run = (): void => {
      idle.current = null
      if (latest.current !== null) prefetcher.schedule(latest.current)
    }
    if (PAGE.requestIdleCallback) idle.current = PAGE.requestIdleCallback(run, { timeout: IDLE_LATE_MS })
    else run()
  }, [activeId, chart, bus, home, prefetcher])
  useEffect(
    () => () => {
      if (idle.current !== null) PAGE.cancelIdleCallback?.(idle.current)
      idle.current = null
    },
    [],
  )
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
 * not sent on every render), and a remount or a return to the view retries it. A key this mount found in the cache,
 * done or in flight, without asking it is recorded once per mount (`RequestCache.hit`). A failure is the joint
 * state's, never thrown.
 */
export function useEngineRequests<T extends readonly unknown[]>(reqs: { readonly [K in keyof T]: EngineRequest<T[K]> }, cache: RequestCache = ENGINE_CACHE): Joint<T> {
  const snap = (): string =>
    (reqs as readonly EngineRequest[])
      .map((r) => cache.entry(r.key)?.status ?? 'absent')
      .join('|')
  const status = useSyncExternalStore(cache.subscribe, snap, snap)
  // The keys this mount has asked (a new set at each mount, so a remount asks a failed key again) and those it found.
  const asked = useRef<{ asked: Set<string>; found: Set<string> } | null>(null)
  useEffect(() => {
    asked.current = { asked: new Set(), found: new Set() }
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
      if (e === undefined || (e.status === 'failed' && !mine.asked.has(r.key))) {
        mine.asked.add(r.key)
        cache.request(r, 'view').catch(() => undefined)
      } else if (e.status !== 'failed' && !mine.asked.has(r.key) && !mine.found.has(r.key)) {
        mine.found.add(r.key)
        cache.hit(r)
      }
    }
  }, [reqs, cache, status])
  return jointOf(cache, reqs)
}
