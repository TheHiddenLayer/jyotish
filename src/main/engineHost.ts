/**
 * The engine behind the IPC handlers (plan C2 item 8, plan E18). `EngineHost` (src/engine-host/hostApi.ts) is the one
 * interface `handlers/engine.ts` calls; every method takes an already validated request and resolves with the engine's
 * value or rejects with the engine's coded error (TimeError, EphemerisError, SettingsError, DashaError,
 * NotImplementedError ...), which the handler layer maps to the Result envelope. Two implementations:
 *
 * - **Utility hosts** (the app, smoke runs included; plan E18, D16): the engine runs off the main thread, in two
 *   Electron utility processes (src/engine-host): host A ("interactive": charts, time previews, day pañcāṅga, daśā
 *   expansion, matching) and host B ("background": the transit ledger), routed by `requestRole`. Each loads the Swiss
 *   Ephemeris once, on one thread (host A: its main thread, at the user-interactive QoS; host B: a worker thread;
 *   protocol HOST_ENGINE_THREAD), and runs one request at a time; requests sharing a `coalesceKey` are latest-wins
 *   (D35: an overtaken request answers CANCELLED, and its result is never returned). This side gives every request an
 *   id and a timeout (A 5 s, B 30 s, and 120 s for a transit ledger longer than two years, orchestrator ruling 10,
 *   protocol `answerTimeoutMs` → TIMEOUT, and the host is told to stop it), counted on host A from when this side
 *   accepted the request and on host B from when the host starts work on it (protocol `ANSWER_TIMEOUT_FROM`; ruling
 *   10's last sentence: a request queued behind a long ledger is not timed out by the wait), restarts a host that crashed and sends
 *   its unanswered requests again once (a request that is in flight during a second crash → ENGINE_UNAVAILABLE),
 *   restarts a host whose engine did not stop a cancelled job (`stuck`, or no message at all within the grace period
 *   after a timeout), learns the library versions (AppInfo) from the start-up handshake, and shuts both hosts down when
 *   the app quits (`will-quit`, or `quit` after `app.exit()`; so their exits at quit are not crashes). Host A starts
 *   with the app and stays; host B starts on its first request and exits after a minute without one
 *   (`HOST_IDLE_EXIT_MS`). A smoke run (`JYOTISH_SMOKE=1`) starts both at once, so the release check
 *   (scripts/check-packaged.mjs) runs both under the fuses. Main never runs the engine and never loads it: per request
 *   it validates, posts, and decodes one serialised result.
 * - **In-process** (src/engine-host/inProcess.ts: vitest, where there is no Electron main process, and the diagnostic
 *   `JYOTISH_ENGINE_HOST=in-process`): the engine on the calling thread, exactly as before E18. It answers every request
 *   (nothing queues, so nothing coalesces). Loaded with a dynamic import on that path only.
 *
 * Both run the same channel table (src/engine-host/channels.ts), so a request means the same thing in either.
 * `startEngineHost` is asynchronous; its rejection (e.g. EPHEMERIS_FILE: a Moshier fallback is fatal, astro-core §1.1,
 * §1.3) is the fatal startup path in index.ts.
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { app, utilityProcess } from 'electron'
import { engineHostOf, type EngineCall, type EngineHost } from '../engine-host/hostApi'
import type { InProcessHostOptions } from '../engine-host/inProcess'
import {
  ABORT_GRACE_MS,
  ANSWER_TIMEOUT_FROM,
  answerTimeoutMs,
  decodePayload,
  EngineHostError,
  fromWireError,
  HOST_ENTRY,
  HOST_IDLE_EXIT_MS,
  HOST_MESSAGES,
  HOST_ROLES,
  HOST_SERVICE_NAME,
  HOST_TIMEOUT_MS,
  isHostToMain,
  LONG_LEDGER_TIMEOUT_MS,
  requestRole,
  type EngineChannel,
  type EngineResultMap,
  type EngineVersions,
  type HostResponse,
  type AnswerTimeoutStart,
  type HostRole,
  type HostStuck,
  type JobMetrics,
  type MainToHost,
} from '../engine-host/protocol'

export type { EngineVersions } from '../engine-host/protocol'
export type { EngineHost, EngineHostKind } from '../engine-host/hostApi'
export type { InProcessHostOptions } from '../engine-host/inProcess'

// ---------------------------------------------------------------------------------------------------
// In-process host (loaded on demand)
// ---------------------------------------------------------------------------------------------------

/**
 * The in-process host (src/engine-host/inProcess.ts) behind a dynamic import: the engine is loaded on the first request,
 * so importing this module never loads it. For callers that hold this module only (tests of other packages); new code
 * imports `createInProcessEngineHost` from src/engine-host/inProcess.ts. The Swiss Ephemeris must already be
 * initialised. `versions()` answers once the engine is loaded (after the first request) and throws before.
 */
export function createInProcessEngineHost(opts: InProcessHostOptions): EngineHost {
  let loading: Promise<EngineHost> | null = null
  let inner: EngineHost | null = null
  let disposed = false
  const load = (): Promise<EngineHost> => (loading ??= import('../engine-host/inProcess').then((m) => (inner = m.createInProcessEngineHost(opts))))
  const call: EngineCall = async (channel, req) => {
    if (disposed) throw new Error('the engine host has been disposed')
    const host = await load()
    return (host[channel] as (r: typeof req) => Promise<EngineResultMap[typeof channel]>)(req)
  }
  return engineHostOf(
    'in-process',
    call,
    () => {
      if (inner === null) throw new Error('the in-process engine host reports its versions after its first request')
      return inner.versions()
    },
    async () => {
      disposed = true
      await inner?.dispose()
    },
  )
}

// ---------------------------------------------------------------------------------------------------
// Utility hosts
// ---------------------------------------------------------------------------------------------------

/** The part of Electron's UtilityProcess this module uses (the tests pass an in-memory one). */
export interface HostProcess {
  readonly stdout: NodeJS.ReadableStream | null
  readonly stderr: NodeJS.ReadableStream | null
  postMessage(message: MainToHost): void
  kill(): boolean
  on(event: 'spawn', listener: () => void): unknown
  on(event: 'message', listener: (message: unknown) => void): unknown
  on(event: 'exit', listener: (code: number) => void): unknown
}

export interface HostLog {
  info(message: string): void
  error(message: string): void
}

const CONSOLE_LOG: HostLog = { info: (m) => console.log(m), error: (m) => console.error(m) }

/**
 * Timing of the utility hosts, for diagnostics (`JYOTISH_HOST_METRICS=1` prints one `[engine-host:metrics] {json}`
 * line per event to stdout; scripts/bench-host.mjs reads them).
 * - `ready`: a host finished its handshake. `startupMs` is the host's own (init message → engine thread ready);
 *   `sinceForkMs` is main's (fork → ready message).
 * - `response`: a host answered a request. The host's `JobMetrics` (queue wait, engine call, the engine thread's
 *   v8.serialize, payload bytes), main's `decodeMs` (v8.deserialize of the payload, on the main thread) and
 *   `roundTripMs` (request accepted by this module → answer decoded). Requests this side settles itself (TIMEOUT,
 *   ENGINE_UNAVAILABLE, disposal) have no event.
 */
export type HostMetricEvent =
  | { event: 'ready'; role: HostRole; startupMs: number; sinceForkMs: number }
  | ({ event: 'response'; role: HostRole; channel: EngineChannel; id: number; ok: boolean; code?: string; decodeMs: number; roundTripMs: number } & JobMetrics)

export interface UtilityHostOptions {
  /** Starts one host process (the app: `utilityProcess.fork` of out/main/engine-host/index.js). */
  fork: (role: HostRole) => HostProcess
  ephePath: string
  appVersion: string
  /** Per-role answer timeouts (default HOST_TIMEOUT_MS), counted from the moment protocol ANSWER_TIMEOUT_FROM names. */
  timeoutMs?: Partial<Record<HostRole, number>>
  /** Answer timeout of a transit ledger longer than two years (protocol `isLongLedger`; default LONG_LEDGER_TIMEOUT_MS). */
  longLedgerTimeoutMs?: number
  /** Per-role idle exit (default HOST_IDLE_EXIT_MS; null: never). */
  idleExitMs?: Partial<Record<HostRole, number | null>>
  /**
   * Start host B together with host A and wait for both handshakes (smoke runs: the release check then starts both
   * engines under the fuses). Default: B starts on its first request.
   */
  startBackground?: boolean
  /**
   * How long a cancelled job may run on before its host is restarted (the host's `stuck` report), and how long a host
   * may stay silent after one of its requests timed out (default ABORT_GRACE_MS).
   */
  graceMs?: number
  /** Longest wait for a host's handshake (default 20 s). */
  startTimeoutMs?: number
  log?: HostLog
  /** Receives every `HostMetricEvent` (default: none). */
  metrics?: (e: HostMetricEvent) => void
  /**
   * Called once with a function that shuts the hosts down for good (the app: on `will-quit`, and on `quit`, which
   * `app.exit()` emits without `will-quit`: smoke runs and the fatal start-up path end that way). Electron stops utility
   * processes when the app quits; without this their exits would read as crashes and host A would be forked again
   * during shutdown. A quit before host A is ready leaves `startUtilityEngineHost` unsettled: the app is going away,
   * there is nothing to report.
   */
  onQuit?: (stop: () => void) => void
}

/** Unexpected exits of a ready host within this window, beyond which it is restarted only on demand. */
const CRASH_WINDOW_MS = 60_000
const CRASHES_BEFORE_LAZY = 3
const DEFAULT_START_TIMEOUT_MS = 20_000

function hostError(code: 'TIMEOUT' | 'ENGINE_UNAVAILABLE' | 'CANCELLED' | 'INTERNAL', message: string): EngineHostError {
  return new EngineHostError({ name: 'EngineHostError', code, message })
}

interface Pending {
  id: number
  channel: EngineChannel
  arg: unknown
  resolve: (v: unknown) => void
  reject: (e: unknown) => void
  /**
   * Its answer timer, armed when its count starts (protocol ANSWER_TIMEOUT_FROM): on acceptance (host A), or once it is
   * the oldest unanswered request sent to the running host (host B; disarmed when it goes back unsent). Null: not counting.
   */
  timer: ReturnType<typeof setTimeout> | null
  /** Its answer timeout (protocol `answerTimeoutMs`). */
  timeoutMs: number
  /** When this module accepted it (performance.now). */
  acceptedAt: number
  /** The host generation it was sent to (0: not sent to the current one). */
  sentTo: number
  /** Sent again after a crash already; the next crash fails it. */
  replayed: boolean
}

/** One host process (one role): start-up handshake, requests, timeouts, crash restart with one replay. */
class HostLink {
  private proc: HostProcess | null = null
  /** Increments with every process started; messages and exits of older processes are ignored. */
  private generation = 0
  private readyGen = 0
  private starting: Promise<EngineVersions> | null = null
  private readonly pending = new Map<number, Pending>()
  private nextId = 0
  private disposed = false
  private crashes: number[] = []
  private idleTimer: ReturnType<typeof setTimeout> | null = null
  /** Armed when a request the host holds times out: the host must send any message within the grace period. */
  private livenessTimer: ReturnType<typeof setTimeout> | null = null
  /** When a request's answer timeout starts counting (protocol ANSWER_TIMEOUT_FROM). */
  private readonly timeoutFrom: AnswerTimeoutStart
  versions: EngineVersions | null = null

  constructor(
    readonly role: HostRole,
    private readonly o: Required<Omit<UtilityHostOptions, 'timeoutMs' | 'longLedgerTimeoutMs' | 'idleExitMs' | 'onQuit' | 'startBackground'>> & {
      timeoutMs: number
      longLedgerTimeoutMs: number
      idleExitMs: number | null
    },
  ) {
    this.timeoutFrom = ANSWER_TIMEOUT_FROM[role]
  }

  /** Starts the process unless it is running or starting; resolves once it is ready. */
  start(): Promise<EngineVersions> {
    if (this.disposed) return Promise.reject(hostError('CANCELLED', HOST_MESSAGES.disposed))
    if (this.starting !== null) return this.starting
    const gen = ++this.generation
    const forkedAt = performance.now()
    const proc = this.o.fork(this.role)
    this.proc = proc
    this.forwardOutput(proc)
    const starting = new Promise<EngineVersions>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (gen !== this.generation) return
        const message = `The ${this.role} calculation engine did not start within ${this.o.startTimeoutMs / 1000} s`
        this.o.log.error(`[engine-host] ${message}`)
        this.abandon(gen)
        reject(hostError('ENGINE_UNAVAILABLE', message))
      }, this.o.startTimeoutMs)
      proc.on('spawn', () => {
        if (gen === this.generation) this.post({ type: 'init', role: this.role, ephePath: this.o.ephePath, appVersion: this.o.appVersion, graceMs: this.o.graceMs })
      })
      proc.on('message', (m) => {
        if (gen !== this.generation) return
        this.clearLiveness() // any message is a sign of life
        if (!isHostToMain(m)) {
          this.o.log.error(`[engine-host] the ${this.role} calculation engine sent an unreadable message`)
          return
        }
        if (m.type === 'ready') {
          clearTimeout(timer)
          this.readyGen = gen
          this.versions = m.versions
          this.o.metrics({ event: 'ready', role: this.role, startupMs: m.startupMs, sinceForkMs: performance.now() - forkedAt })
          resolve(m.versions)
          this.flush()
          this.armIdle()
        } else if (m.type === 'init-failed') {
          clearTimeout(timer)
          this.abandon(gen)
          reject(fromWireError(m.error))
        } else if (m.type === 'stuck') this.onStuck(m)
        else this.onResponse(m)
      })
      proc.on('exit', (code) => {
        clearTimeout(timer)
        if (gen !== this.generation) return
        this.clearLiveness()
        const wasReady = this.readyGen === gen
        this.proc = null
        this.starting = null
        this.readyGen = 0
        if (!wasReady) {
          const message = `The ${this.role} calculation engine stopped (exit code ${code}) before it was ready`
          this.o.log.error(`[engine-host] ${message}`)
          reject(hostError('ENGINE_UNAVAILABLE', message))
          return
        }
        this.onCrash(code)
      })
    })
    this.starting = starting
    starting.catch((e: unknown) => {
      if (gen === this.generation) this.starting = null
      this.failUnsent(e)
    })
    return starting
  }

  request(channel: EngineChannel, arg: unknown): Promise<unknown> {
    if (this.disposed) return Promise.reject(hostError('CANCELLED', HOST_MESSAGES.disposed))
    this.clearIdle()
    return new Promise((resolve, reject) => {
      const id = ++this.nextId
      const timeoutMs = answerTimeoutMs(channel, arg, this.o.timeoutMs, this.o.longLedgerTimeoutMs)
      const p: Pending = { id, channel, arg, resolve, reject, timer: null, timeoutMs, acceptedAt: performance.now(), sentTo: 0, replayed: false }
      this.pending.set(id, p)
      if (this.timeoutFrom === 'accepted') this.arm(p)
      if (this.readyGen !== 0 && this.readyGen === this.generation) this.flush()
      else void this.start().catch(() => undefined) // failUnsent reports the reason to every waiting request
    })
  }

  async dispose(): Promise<void> {
    this.disposed = true
    this.clearIdle()
    this.clearLiveness()
    for (const p of this.pending.values()) this.settle(p, null, hostError('CANCELLED', HOST_MESSAGES.disposed))
    if (this.proc !== null) this.abandon(this.generation)
  }

  /** Sends every request not yet sent to the ready process, oldest first. */
  private flush(): void {
    const gen = this.readyGen
    if (gen === 0 || gen !== this.generation) return
    for (const p of [...this.pending.values()].sort((a, b) => a.id - b.id)) {
      if (p.sentTo === gen) continue
      p.sentTo = gen
      this.post({ type: 'request', id: p.id, channel: p.channel, arg: p.arg })
    }
    this.armStarted()
  }

  /** Starts `p`'s answer timer (once; `disarm` stops it). */
  private arm(p: Pending): void {
    if (p.timer !== null) return
    p.timer = setTimeout(() => this.onTimeout(p.id), p.timeoutMs)
  }

  private disarm(p: Pending): void {
    if (p.timer !== null) clearTimeout(p.timer)
    p.timer = null
  }

  /**
   * `started` (protocol ANSWER_TIMEOUT_FROM): the host runs the requests it was sent one at a time, in the order sent
   * (ids ascend within one host process), and starts the next when the previous one has finished. So the oldest
   * unanswered request sent to the running host is the one it is working on, and its count starts now (if it has not
   * already). The requests behind it are not counting yet. Called whenever that can change: a request sent, answered,
   * timed out or dropped.
   */
  private armStarted(): void {
    if (this.timeoutFrom !== 'started' || this.disposed) return
    const gen = this.readyGen
    if (gen === 0 || gen !== this.generation) return
    let head: Pending | null = null
    for (const p of this.pending.values()) if (p.sentTo === gen && (head === null || p.id < head.id)) head = p
    if (head !== null) this.arm(head)
  }

  /** `p` goes back unsent (its host is gone). Under `started` its count stops; it starts again from zero on the next host. */
  private unsend(p: Pending): void {
    p.sentTo = 0
    if (this.timeoutFrom === 'started') this.disarm(p)
  }

  private post(msg: MainToHost): void {
    this.proc?.postMessage(msg)
  }

  private onResponse(m: HostResponse): void {
    const p = this.pending.get(m.id)
    if (p === undefined) return // answered already (timed out)
    const report = (ok: boolean, decodeMs: number, code?: string): void =>
      this.o.metrics({
        event: 'response',
        role: this.role,
        channel: p.channel,
        id: p.id,
        ok,
        ...(code !== undefined ? { code } : {}),
        ...m.metrics,
        decodeMs,
        roundTripMs: performance.now() - p.acceptedAt,
      })
    if (!m.outcome.ok) {
      const error = fromWireError(m.outcome.error)
      this.settle(p, null, error)
      report(false, 0, error.code)
      return
    }
    const t0 = performance.now()
    let value: unknown
    try {
      value = decodePayload(m.outcome.payload)
    } catch (e) {
      this.settle(p, null, hostError('INTERNAL', `The ${p.channel} result could not be decoded: ${e instanceof Error ? e.message : String(e)}`))
      report(false, performance.now() - t0, 'INTERNAL')
      return
    }
    const decodeMs = performance.now() - t0
    this.settle(p, value, null)
    report(true, decodeMs)
  }

  private onTimeout(id: number): void {
    const p = this.pending.get(id)
    if (p === undefined) return
    const sent = p.sentTo !== 0 && p.sentTo === this.generation
    this.settle(p, null, hostError('TIMEOUT', `The calculation did not finish within ${p.timeoutMs / 1000} s`))
    if (!sent) return
    this.post({ type: 'cancel', id })
    this.expectSignOfLife(this.generation)
  }

  /**
   * After a timeout, the host must say something (any message) within the grace period. Host B's supervisor answers the
   * cancel at once (and reports `stuck` itself if its engine does not stop); host A's engine runs on its supervisor's
   * thread (protocol HOST_ENGINE_THREAD), so a host A that stays silent is still inside the timed-out calculation:
   * restart it, as for `stuck`.
   */
  private expectSignOfLife(gen: number): void {
    if (this.livenessTimer !== null) return
    this.livenessTimer = setTimeout(() => {
      this.livenessTimer = null
      if (this.disposed || gen !== this.generation) return
      this.o.log.error(
        `[engine-host] the ${this.role} calculation engine has not answered for ${this.o.graceMs / 1000} s since a calculation timed out; restarting it`,
      )
      this.restartHeld(gen)
    }, this.o.graceMs)
  }

  private clearLiveness(): void {
    if (this.livenessTimer !== null) clearTimeout(this.livenessTimer)
    this.livenessTimer = null
  }

  /** A ready host exited without being asked to: restart it and send its unanswered requests once more. */
  private onCrash(code: number): void {
    const now = Date.now()
    this.crashes = [...this.crashes.filter((t) => now - t < CRASH_WINDOW_MS), now]
    for (const p of [...this.pending.values()]) {
      if (p.sentTo === 0) continue
      if (p.replayed) {
        this.settle(p, null, hostError('ENGINE_UNAVAILABLE', 'The calculation engine stopped twice during this calculation'))
        continue
      }
      p.replayed = true
      this.unsend(p)
    }
    const wanted = this.pending.size > 0 || (this.role === 'interactive' && this.crashes.length < CRASHES_BEFORE_LAZY)
    this.o.log.error(
      `[engine-host] the ${this.role} calculation engine stopped unexpectedly (exit code ${code}); ${wanted ? 'restarting it' : 'it restarts on the next request'}`,
    )
    if (wanted) void this.start().catch(() => undefined)
  }

  /**
   * The engine did not stop a cancelled job (answered CANCELLED already) within the grace period: restart the process.
   * The requests it held are sent to the new one; that is not a replay (none of them is the stuck job).
   */
  private onStuck(m: HostStuck): void {
    this.o.log.error(`[engine-host] the ${this.role} calculation engine did not stop a cancelled ${m.channel} within ${m.graceMs} ms; restarting it`)
    this.restartHeld(this.generation)
  }

  /** Stops the process of `gen` and starts a new one; the requests it held are sent again (not a replay). */
  private restartHeld(gen: number): void {
    for (const p of this.pending.values()) if (p.sentTo === gen) this.unsend(p)
    this.abandon(gen)
    if (this.pending.size > 0 || this.role === 'interactive') void this.start().catch(() => undefined)
  }

  private failUnsent(e: unknown): void {
    for (const p of [...this.pending.values()]) {
      if (p.sentTo === 0) this.settle(p, null, e instanceof Error ? e : hostError('ENGINE_UNAVAILABLE', String(e)))
    }
  }

  private settle(p: Pending, value: unknown, error: Error | null): void {
    this.disarm(p)
    this.pending.delete(p.id)
    if (error !== null) p.reject(error)
    else p.resolve(value)
    if (this.pending.size === 0) this.armIdle()
    else this.armStarted() // the next request in the host's line starts counting
  }

  /**
   * With nothing pending on a ready process, starts the idle countdown (`HOST_IDLE_EXIT_MS`); at its end the process is
   * stopped (not a crash: `abandon` forgets it first) and the next request starts a new one.
   */
  private armIdle(): void {
    this.clearIdle()
    const ms = this.o.idleExitMs
    if (ms === null || this.disposed || this.pending.size > 0) return
    const gen = this.readyGen
    if (gen === 0 || gen !== this.generation) return
    const timer = setTimeout(() => {
      this.idleTimer = null
      if (this.disposed || this.pending.size > 0 || this.readyGen !== gen || gen !== this.generation) return
      this.o.log.info(`[engine-host] the ${this.role} calculation engine had no request for ${ms / 1000} s; it stops, and starts again on the next request`)
      this.abandon(gen)
    }, ms)
    timer.unref?.()
    this.idleTimer = timer
  }

  private clearIdle(): void {
    if (this.idleTimer !== null) clearTimeout(this.idleTimer)
    this.idleTimer = null
  }

  /** Stops the process of `gen` and forgets it (its exit is then ignored). */
  private abandon(gen: number): void {
    if (gen !== this.generation) return
    this.clearIdle()
    this.clearLiveness()
    const proc = this.proc
    this.generation++
    this.proc = null
    this.starting = null
    this.readyGen = 0
    proc?.kill()
  }

  /** The host's stdout and stderr, line by line, with its role (stderr as errors). */
  private forwardOutput(proc: HostProcess): void {
    const prefix = `[engine-host:${this.role}]`
    const pipe = (stream: NodeJS.ReadableStream | null, write: (line: string) => void): void => {
      if (stream === null) return
      let rest = ''
      stream.on('data', (chunk: Buffer | string) => {
        const lines = (rest + String(chunk)).split('\n')
        rest = lines.pop() ?? ''
        for (const l of lines) if (l.trim() !== '') write(`${prefix} ${l}`)
      })
      stream.on('end', () => {
        if (rest.trim() !== '') write(`${prefix} ${rest}`)
        rest = ''
      })
    }
    pipe(proc.stdout, (l) => this.o.log.info(l))
    pipe(proc.stderr, (l) => this.o.log.error(l))
  }
}

/**
 * Starts host A and resolves once it is ready (its handshake gives the library versions); host B starts on its first
 * request (with `startBackground`, together with A). Rejects with a host's start-up error (e.g. EPHEMERIS_FILE), after
 * stopping the hosts.
 */
export async function startUtilityEngineHost(opts: UtilityHostOptions): Promise<EngineHost> {
  const base = {
    fork: opts.fork,
    ephePath: opts.ephePath,
    appVersion: opts.appVersion,
    graceMs: opts.graceMs ?? ABORT_GRACE_MS,
    startTimeoutMs: opts.startTimeoutMs ?? DEFAULT_START_TIMEOUT_MS,
    log: opts.log ?? CONSOLE_LOG,
    metrics: opts.metrics ?? ((): void => undefined),
  }
  const links = Object.fromEntries(
    HOST_ROLES.map((role) => {
      const idle = opts.idleExitMs?.[role]
      return [
        role,
        new HostLink(role, {
          ...base,
          timeoutMs: opts.timeoutMs?.[role] ?? HOST_TIMEOUT_MS[role],
          longLedgerTimeoutMs: opts.longLedgerTimeoutMs ?? LONG_LEDGER_TIMEOUT_MS,
          idleExitMs: idle === undefined ? HOST_IDLE_EXIT_MS[role] : idle,
        }),
      ]
    }),
  ) as Record<HostRole, HostLink>
  const dispose = async (): Promise<void> => {
    await Promise.all(HOST_ROLES.map((r) => links[r].dispose()))
  }
  opts.onQuit?.(() => void dispose())
  let first: EngineVersions
  try {
    const started = await Promise.all([links.interactive.start(), ...(opts.startBackground === true ? [links.background.start()] : [])])
    first = started[0]
  } catch (e) {
    await dispose()
    throw e
  }
  // IC §8: a request goes to its channel's host, and a prefetch (`prefetch: true`) to host B
  const call: EngineCall = (channel, req) => links[requestRole(channel, req)].request(channel, req) as Promise<EngineResultMap[typeof channel]>
  return engineHostOf('utility', call, () => links.interactive.versions ?? first, dispose)
}

// ---------------------------------------------------------------------------------------------------
// Start-up
// ---------------------------------------------------------------------------------------------------

export interface StartEngineHostOptions {
  /** Directory with the Swiss Ephemeris files (resources/ephe). */
  ephePath: string
  /** Stamped into ChartResult.meta.appVersion. */
  appVersion: string
}

/**
 * The utility hosts run wherever there is an Electron main process: the app, e2e runs and smoke runs
 * (`JYOTISH_SMOKE=1`, which scripts/check-packaged.mjs uses on the release bundle, so the release gate runs the hosts
 * under the fuses). The in-process host runs where there is none (vitest) and under the diagnostic switch
 * `JYOTISH_ENGINE_HOST=in-process` (scripts/bench-host.mjs compares the two hosts in the same runtime with it).
 * `JYOTISH_ENGINE_HOST=utility` names the default.
 */
export function utilityHostsAvailable(
  env: NodeJS.ProcessEnv = process.env,
  electronMain: boolean = process.type === 'browser' && typeof utilityProcess?.fork === 'function',
): boolean {
  return electronMain && env['JYOTISH_ENGINE_HOST'] !== 'in-process'
}

const ENGINE_HOST_SWITCH_VALUES = ['utility', 'in-process']

/**
 * Starts the engine host: the utility hosts in an Electron main process, the in-process host otherwise
 * (`utilityHostsAvailable`). Resolves once the Swiss Ephemeris is initialised; rejects with EphemerisError
 * (`EPHEMERIS_FILE`) when its files cannot be used, or ENGINE_UNAVAILABLE when a host cannot start. The caller keeps
 * the fatal startup path (error box, exit 1).
 */
export async function startEngineHost(opts: StartEngineHostOptions): Promise<EngineHost> {
  const env = process.env
  const metricsOn = env['JYOTISH_HOST_METRICS'] === '1'
  const printMetric = (e: object): void => console.log(`[engine-host:metrics] ${JSON.stringify(e)}`)
  const requested = env['JYOTISH_ENGINE_HOST']
  if (requested !== undefined && !ENGINE_HOST_SWITCH_VALUES.includes(requested)) {
    console.warn(`[engine-host] JYOTISH_ENGINE_HOST=${JSON.stringify(requested)} is neither "utility" nor "in-process"; it is ignored`)
  }
  if (utilityHostsAvailable(env)) {
    // engineHost.ts is bundled into out/main/index.js (electron.vite.config.ts), so the host entry is a sibling path.
    const script = join(__dirname, HOST_ENTRY)
    if (!existsSync(script)) throw hostError('ENGINE_UNAVAILABLE', `The calculation engine is missing: ${script} not found`)
    const smoke = env['JYOTISH_SMOKE'] === '1'
    const host = await startUtilityEngineHost({
      ephePath: opts.ephePath,
      appVersion: opts.appVersion,
      fork: (role) => utilityProcess.fork(script, [], { serviceName: HOST_SERVICE_NAME[role], stdio: 'pipe' }),
      // app.exit() (smoke runs, fatal start-up) emits `quit` but not `will-quit`, before the hosts' exit events.
      onQuit: (stop) => {
        app.once('will-quit', stop)
        app.once('quit', stop)
      },
      startBackground: smoke,
      ...(metricsOn ? { metrics: printMetric } : {}),
    })
    if (smoke) console.log(`[engine-host] smoke run: the engine runs in the utility hosts; interactive and background ready (Swiss Ephemeris ${host.versions().sweVersion})`)
    return host
  }
  if (requested === 'in-process') console.log('[engine-host] JYOTISH_ENGINE_HOST=in-process: the engine runs on the main thread')
  const { startInProcessEngineHost } = await import('../engine-host/inProcess')
  return startInProcessEngineHost({ ephePath: opts.ephePath, appVersion: opts.appVersion, ...(metricsOn ? { metrics: printMetric } : {}) })
}
