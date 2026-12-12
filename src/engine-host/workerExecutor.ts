/**
 * The supervisor's side of host B's engine thread (plan E18; protocol HOST_ENGINE_THREAD; D16): starts
 * ./engine-thread.js as a worker thread, runs one job at a time on it, raises the shared cancel flag on `abort`, and
 * starts a new thread when the old one dies on its own (an uncaught error, out of memory).
 *
 * Exactly one engine thread exists per host process at any time (a replacement starts only after the old thread has
 * exited), so the Swiss Ephemeris's process-wide C state is never shared by two threads. A busy thread is never
 * terminated (protocol ABORT_GRACE_MS): a cancelled job that does not stop is the supervisor's `stuck` report, and main
 * kills and restarts the process.
 */
import { Worker } from 'node:worker_threads'
import {
  ABORT_GRACE_MS,
  ABORT_SLOT,
  HOST_MESSAGES,
  cancelledError,
  fromWireError,
  toWireError,
  type EngineThreadData,
  type EngineVersions,
  type ThreadJob,
  type ThreadMessage,
  type WireError,
} from './protocol'
import type { ExecJob, ExecOutcome, Executor } from './server'

export interface WorkerExecutorOptions {
  /** Absolute path of the built engine thread (out/main/engine-host/engine-thread.js). */
  script: string
  ephePath: string
  appVersion: string
  /** Host log (default console.error with the host prefix). */
  log?: (message: string) => void
}

interface Running {
  id: number
  resolve: (o: ExecOutcome) => void
  startedAt: number
}

interface Thread {
  worker: Worker
  /** Settles when the thread answered ready (versions) or failed to start. */
  ready: Promise<EngineVersions>
  /** Resolves when the thread has exited. */
  exited: Promise<void>
  /** Set before we stop it ourselves, so its exit is not reported as a death. */
  stopping: boolean
}

type Failure = { ok: false; error: WireError }

class WorkerExecutor implements Executor {
  readonly sharesHostThread = false
  private readonly flag = new SharedArrayBuffer(4)
  private readonly flagView = new Int32Array(this.flag)
  private thread: Thread
  private running: Running | null = null
  private disposed = false
  private readonly log: (message: string) => void

  constructor(private readonly opts: WorkerExecutorOptions) {
    this.log = opts.log ?? ((m) => console.error(`[engine-host] ${m}`))
    this.thread = this.spawn()
  }

  /** The current thread's start-up (the first one's versions are the host's). */
  get ready(): Promise<EngineVersions> {
    return this.thread.ready
  }

  async run(job: ExecJob): Promise<ExecOutcome> {
    const startedAt = performance.now()
    if (this.disposed) return { ok: false, error: cancelledError(HOST_MESSAGES.disposed), runMs: 0 }
    try {
      await this.thread.ready
    } catch (e) {
      // The thread could not start (e.g. the ephemeris files went away): this job fails with that reason, and the
      // next job tries a fresh thread, once the failed one has exited.
      await this.thread.exited
      if (!this.disposed) this.thread = this.spawn()
      return { ok: false, error: toWireError(e), runMs: performance.now() - startedAt }
    }
    return new Promise<ExecOutcome>((resolve) => {
      Atomics.store(this.flagView, ABORT_SLOT, 0)
      this.running = { id: job.id, resolve, startedAt }
      const msg: ThreadJob = { type: 'job', id: job.id, channel: job.channel, arg: job.arg }
      this.thread.worker.postMessage(msg)
    })
  }

  abort(): void {
    if (this.running !== null) Atomics.store(this.flagView, ABORT_SLOT, 1)
  }

  /**
   * Stops the thread (start-up failures and tests; in the app, main kills a host process instead). A running job is
   * asked to stop first (its flag) and given ABORT_GRACE_MS. A thread still busy after that is not terminated, since
   * terminating it inside a Swiss Ephemeris call would abort the process: it is unref'd and ends with the process.
   */
  async dispose(): Promise<void> {
    if (this.disposed) return
    this.disposed = true
    const r = this.running
    let idle = true
    if (r !== null) {
      Atomics.store(this.flagView, ABORT_SLOT, 1)
      let timer: ReturnType<typeof setTimeout> | undefined
      idle = await Promise.race([
        new Promise<boolean>((res) => {
          const prev = r.resolve
          r.resolve = (o) => (prev(o), res(true))
        }),
        new Promise<boolean>((res) => (timer = setTimeout(() => res(false), ABORT_GRACE_MS))),
      ])
      clearTimeout(timer)
      this.fail({ ok: false, error: cancelledError(HOST_MESSAGES.disposed) })
    }
    this.thread.stopping = true
    if (idle) {
      await this.thread.worker.terminate()
      return
    }
    this.log(`the engine thread did not stop within ${ABORT_GRACE_MS} ms; it ends with the process`)
    this.thread.worker.unref()
  }

  /** Settles the running job, if any, with a failure. */
  private fail(f: Failure): void {
    const r = this.running
    if (r === null) return
    this.running = null
    r.resolve({ ...f, runMs: performance.now() - r.startedAt })
  }

  private done(t: Thread, m: Extract<ThreadMessage, { type: 'done' }>): void {
    const r = this.running
    if (r === null || r.id !== m.id || this.thread !== t) return
    this.running = null
    r.resolve(m.ok ? { ok: true, payload: m.payload, serializeMs: m.serializeMs, runMs: m.runMs } : { ok: false, error: m.error, runMs: m.runMs })
  }

  private spawn(): Thread {
    const data: EngineThreadData = { ephePath: this.opts.ephePath, appVersion: this.opts.appVersion, flag: this.flag }
    const worker = new Worker(this.opts.script, { workerData: data, name: 'engine' })
    let started = false
    let settleReady!: { resolve: (v: EngineVersions) => void; reject: (e: unknown) => void }
    const ready = new Promise<EngineVersions>((resolve, reject) => (settleReady = { resolve, reject }))
    ready.catch(() => undefined) // a start-up failure is reported where it is awaited
    const exited = new Promise<void>((resolve) => worker.once('exit', () => resolve()))
    const t: Thread = { worker, ready, exited, stopping: false }
    worker.on('message', (m: ThreadMessage) => {
      if (m.type === 'ready') {
        started = true
        settleReady.resolve(m.versions)
      } else if (m.type === 'init-failed') {
        t.stopping = true
        void worker.terminate()
        settleReady.reject(fromWireError(m.error))
      } else this.done(t, m)
    })
    worker.on('error', (e) => {
      // An uncaught error in the thread; its exit follows.
      this.log(`engine thread error: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`)
      if (!started) settleReady.reject(e)
    })
    worker.on('exit', (code) => {
      if (!started) {
        settleReady.reject(Object.assign(new Error(`The engine thread exited (code ${code}) before it was ready`), { code: 'ENGINE_UNAVAILABLE' }))
        return
      }
      if (t.stopping || this.thread !== t || this.disposed) return
      const error: WireError = { name: 'EngineHostError', code: 'ENGINE_UNAVAILABLE', message: `The engine thread stopped unexpectedly (exit code ${code})` }
      this.log(`${error.message}; starting a new one`)
      this.fail({ ok: false, error })
      this.thread = this.spawn()
    })
    return t
  }
}

/**
 * Starts the engine thread; resolves once it is ready (with the library versions), rejects with the engine's error
 * when it cannot start (e.g. EPHEMERIS_FILE).
 */
export async function startWorkerExecutor(opts: WorkerExecutorOptions): Promise<{ executor: Executor; versions: EngineVersions }> {
  const executor = new WorkerExecutor(opts)
  try {
    const versions = await executor.ready
    return { executor, versions }
  } catch (e) {
    await executor.dispose()
    throw e
  }
}
