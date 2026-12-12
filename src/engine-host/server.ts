/**
 * The engine host's supervisor (plan E18 item 2): transport-agnostic, so the tests drive it over an in-memory port.
 * It owns
 * - the serial queue: one job at a time on the executor (host B: its engine thread; host A: the engine on this very
 *   thread, protocol HOST_ENGINE_THREAD), in arrival order. An idle host starts a request at once, in the turn that
 *   received it; behind a running or queued job, the next job is picked on a later turn of the event loop (see
 *   `schedulePump`), and so is a coalesced request when the engine shares this thread;
 * - latest-wins coalescing (D35): a request whose `coalesceKey` matches a queued or running request of the same channel
 *   supersedes it; a superseded request is answered CANCELLED at once and its result, should it still arrive, is never
 *   sent (when the engine shares this thread, no request is read while a job runs, so only queued ones are superseded);
 * - cancellation by id (main stops waiting: timeout, shutdown);
 * - the cancel flag of the running job (host B: `Executor.abort`, read by the engine's loops) and, when the job does not
 *   stop within the grace period, a `stuck` report, on which main restarts the host process (protocol ABORT_GRACE_MS:
 *   the engine thread is never terminated from inside; a host A that cannot report, its thread being busy, is
 *   restarted by main when it stays silent after a timeout);
 * - per-job timing (`JobMetrics`).
 *
 * `serveEngineHost` adds the start-up handshake: the first message is `init`; the executor is created from it and the
 * host answers `ready` (with the library versions) or `init-failed` (e.g. EPHEMERIS_FILE). Requests that arrive before
 * the engine is ready wait in the queue.
 */
import {
  cancelledError,
  coalesceKeyOf,
  HOST_MESSAGES,
  isMainToHost,
  toWireError,
  type EngineChannel,
  type EngineVersions,
  type HostInit,
  type HostRequest,
  type HostToMain,
  type JobOutcome,
  type WireError,
} from './protocol'

/** One job for the engine thread. */
export interface ExecJob {
  id: number
  channel: EngineChannel
  arg: unknown
}

/** What the engine thread made of a job. An executor never rejects: every failure is an outcome. */
export type ExecOutcome = (
  | { ok: true; payload: Uint8Array; serializeMs: number }
  | { ok: false; error: WireError }
) & { runMs: number }

export interface Executor {
  /**
   * The engine runs on the supervisor's own thread (host A, protocol HOST_ENGINE_THREAD): while a job runs, no message
   * is read, so a running job is never overtaken, and a coalesced request waits one turn before it starts.
   */
  readonly sharesHostThread: boolean
  /** Runs one job; the supervisor never starts a second before the first has settled. */
  run(job: ExecJob): Promise<ExecOutcome>
  /** Raises the running job's cancel flag (the engine stops at its next check, transits §1.4). */
  abort(): void
  /** Stops the engine thread (when idle; a busy one is asked to stop first). */
  dispose(): Promise<void>
}

/** The supervisor's end of the link to main. */
export interface HostPort {
  onMessage(listener: (msg: unknown) => void): void
  post(msg: HostToMain): void
}

export interface ServerOptions {
  executor: Executor
  post: (msg: HostToMain) => void
  /** Grace before a cancelled running job is reported stuck (protocol ABORT_GRACE_MS). */
  graceMs: number
  /** Milliseconds, monotonic (default `performance.now`). */
  now?: () => number
  /** Host log (default console.error with the host prefix). */
  log?: (message: string) => void
}

interface Job extends ExecJob {
  coalesceKey: string | undefined
  receivedAt: number
  /** Answered already (superseded or cancelled): a late result is dropped. */
  answered: boolean
}

const EMPTY_METRICS = { queuedMs: 0, runMs: 0, serializeMs: 0, bytes: 0 }

export class EngineHostServer {
  private readonly queue: Job[] = []
  private running: Job | null = null
  private graceTimer: ReturnType<typeof setTimeout> | null = null
  private pumpScheduled = false
  private disposed = false
  private readonly now: () => number
  private readonly log: (message: string) => void

  constructor(private readonly opts: ServerOptions) {
    this.now = opts.now ?? (() => performance.now())
    this.log = opts.log ?? ((m) => console.error(`[engine-host] ${m}`))
  }

  /** A request or cancel from main (`init` is handled by `serveEngineHost`). */
  receive(msg: unknown): void {
    if (this.disposed) return
    if (!isMainToHost(msg) || msg.type === 'init') {
      this.log(`ignored an unexpected message: ${describe(msg)}`)
      return
    }
    if (msg.type === 'cancel') this.cancel(msg.id, HOST_MESSAGES.cancelled)
    else this.enqueue(msg)
  }

  /** Requests waiting (not running). */
  get queued(): number {
    return this.queue.length
  }

  async dispose(): Promise<void> {
    this.disposed = true
    this.clearGrace()
    for (const j of this.queue.splice(0)) this.answerCancelled(j, HOST_MESSAGES.disposed)
    if (this.running !== null) this.answerCancelled(this.running, HOST_MESSAGES.disposed)
    await this.opts.executor.dispose()
  }

  private enqueue(req: HostRequest): void {
    const job: Job = { id: req.id, channel: req.channel, arg: req.arg, coalesceKey: coalesceKeyOf(req.arg), receivedAt: this.now(), answered: false }
    if (job.coalesceKey !== undefined) {
      for (let i = this.queue.length - 1; i >= 0; i--) {
        const q = this.queue[i] as Job
        if (q.channel === job.channel && q.coalesceKey === job.coalesceKey) {
          this.queue.splice(i, 1)
          this.answerCancelled(q, HOST_MESSAGES.superseded)
        }
      }
      const r = this.running
      if (r !== null && !r.answered && r.channel === job.channel && r.coalesceKey === job.coalesceKey) this.stopRunning(HOST_MESSAGES.superseded)
    }
    this.queue.push(job)
    // Idle (nothing running or waiting): start now. Waiting for a later turn would only add the event loop's latency
    // to every request (measured up to ~2 ms p95 under load, scripts/bench-host.mjs). A request that overtakes this
    // one in the same burst still supersedes it as a running job: CANCELLED at once, flag raised, result dropped.
    // Except a coalesced request when the engine shares this thread: once it runs, nothing can overtake it, so it
    // waits one turn, and a newer request that is already waiting (sent while the previous job ran) replaces it first.
    const waitForNewer = job.coalesceKey !== undefined && this.opts.executor.sharesHostThread
    if (this.running === null && this.queue.length === 1 && !waitForNewer) void this.pump()
    else this.schedulePump()
  }

  private cancel(id: number, why: string): void {
    const i = this.queue.findIndex((j) => j.id === id)
    if (i >= 0) {
      const [j] = this.queue.splice(i, 1)
      this.answerCancelled(j as Job, why)
      return
    }
    if (this.running !== null && this.running.id === id && !this.running.answered) this.stopRunning(why)
  }

  /**
   * Answers the running job CANCELLED now, raises its flag and arms the grace timer: a job still running when it fires
   * is reported stuck, once.
   */
  private stopRunning(why: string): void {
    const job = this.running as Job
    this.answerCancelled(job, why)
    this.opts.executor.abort()
    this.clearGrace()
    this.graceTimer = setTimeout(() => {
      this.graceTimer = null
      if (this.running !== job) return
      this.log(`${job.channel} #${job.id} did not stop within ${this.opts.graceMs} ms of its cancellation`)
      this.opts.post({ type: 'stuck', id: job.id, channel: job.channel, graceMs: this.opts.graceMs })
    }, this.opts.graceMs)
  }

  private clearGrace(): void {
    if (this.graceTimer !== null) clearTimeout(this.graceTimer)
    this.graceTimer = null
  }

  private answerCancelled(job: Job, why: string): void {
    if (job.answered) return
    job.answered = true
    this.opts.post({ type: 'response', id: job.id, outcome: { ok: false, error: cancelledError(why) }, metrics: EMPTY_METRICS })
  }

  /**
   * Picks the next job on a later turn of the event loop (after a job, or behind one), so that every message that
   * arrived meanwhile (a superseding request, a cancel) is seen first.
   */
  private schedulePump(): void {
    if (this.pumpScheduled || this.disposed) return
    this.pumpScheduled = true
    setImmediate(() => {
      this.pumpScheduled = false
      void this.pump()
    })
  }

  private async pump(): Promise<void> {
    if (this.running !== null || this.disposed) return
    const job = this.queue.shift()
    if (job === undefined) return
    this.running = job
    const startedAt = this.now()
    const outcome = await this.opts.executor.run({ id: job.id, channel: job.channel, arg: job.arg })
    this.clearGrace()
    this.running = null
    if (!job.answered && !this.disposed) {
      job.answered = true
      const result: JobOutcome = outcome.ok ? { ok: true, payload: outcome.payload } : { ok: false, error: outcome.error }
      this.opts.post({
        type: 'response',
        id: job.id,
        outcome: result,
        metrics: {
          queuedMs: startedAt - job.receivedAt,
          runMs: outcome.runMs,
          serializeMs: outcome.ok ? outcome.serializeMs : 0,
          bytes: outcome.ok ? outcome.payload.byteLength : 0,
        },
      })
    }
    this.schedulePump()
  }
}

function describe(msg: unknown): string {
  if (typeof msg !== 'object' || msg === null) return typeof msg
  const t = (msg as { type?: unknown }).type
  return typeof t === 'string' ? `type "${t}"` : 'an object without a type'
}

export interface ServeOptions {
  /** Creates the engine thread for `init`; rejects when the engine cannot start (e.g. EPHEMERIS_FILE). */
  createExecutor: (init: HostInit) => Promise<{ executor: Executor; versions: EngineVersions }>
  now?: () => number
  log?: (message: string) => void
}

/**
 * Binds a supervisor to `port`: the handshake (init → ready | init-failed), then every request and cancel. Resolves
 * with the server once ready (null after init-failed), for tests; the host entry ignores it.
 */
export function serveEngineHost(port: HostPort, opts: ServeOptions): Promise<EngineHostServer | null> {
  const now = opts.now ?? (() => performance.now())
  const log = opts.log ?? ((m: string) => console.error(`[engine-host] ${m}`))
  const early: unknown[] = []
  let server: EngineHostServer | null = null
  let state: 'waiting' | 'starting' | 'ready' | 'failed' = 'waiting'
  return new Promise((resolve) => {
    port.onMessage((msg) => {
      if (state === 'ready') {
        ;(server as EngineHostServer).receive(msg)
        return
      }
      if (state === 'failed') return
      if (state === 'starting') {
        early.push(msg)
        return
      }
      if (!isMainToHost(msg) || msg.type !== 'init') {
        log(`expected init first, got ${describe(msg)}`)
        return
      }
      state = 'starting'
      const t0 = now()
      opts.createExecutor(msg).then(
        ({ executor, versions }) => {
          server = new EngineHostServer({ executor, post: (m) => port.post(m), graceMs: msg.graceMs, now, log })
          state = 'ready'
          port.post({ type: 'ready', versions, startupMs: now() - t0 })
          for (const m of early.splice(0)) server.receive(m)
          resolve(server)
        },
        (e: unknown) => {
          state = 'failed'
          early.length = 0
          port.post({ type: 'init-failed', error: toWireError(e) })
          resolve(null)
        },
      )
    })
  })
}
