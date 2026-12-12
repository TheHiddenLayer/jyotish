/**
 * Engine host wire protocol (plan E18; plan-fixes §3 "RPC"). Two links:
 * - main ↔ host: the Electron main process (src/main/engineHost.ts) and an engine host, a utility process
 *   (src/engine-host/index.ts → ./utility.ts). Messages travel by structured clone over the utility process's
 *   parentPort.
 * - supervisor ↔ engine inside one host (`HOST_ENGINE_THREAD`): host B's supervisor (./server.ts,
 *   ./workerExecutor.ts) keeps the queue on the process's main thread and is never busy, so a cancel always lands at
 *   once, and its engine runs on one worker thread (./engineThread.ts); host A's engine runs on the supervisor's own
 *   thread (./inlineExecutor.ts). Either way one thread per process calls the Swiss Ephemeris (D16: its C globals are
 *   per process, so exactly one thread per process may use them).
 *
 * Results cross as one `v8.serialize` buffer, made by the thread that computed them (host B's engine thread transfers
 * it, not copies it, to the supervisor) and forwarded to main unchanged. Main decodes them once (`decodePayload`), so a
 * ChartResult (~330 KB for the natal chart) is serialised once and deserialised once on its way to main, as with a
 * single structured-clone hop (R27).
 *
 * Pure: types, constants and the error codec. No engine and no Electron imports, so main, the host and the tests share
 * it.
 */
import { deserialize } from 'node:v8'
import type {
  ComputeChartRequest,
  ComputeMatchRequest,
  DayPanchangaRequest,
  ResolveTimeRequest,
  TransitLedgerRequest,
} from '@shared/api'
import type {
  AdvancementRange,
  AdvancementRangeRequest,
  BhavaLinks,
  BhavaLinksRequest,
  CalendarYear,
  CalendarYearRequest,
  ChartResult,
  DashaBoundaryEnvelope,
  DashaBoundaryEnvelopeRequest,
  DashaPeriod,
  DayPanchanga,
  DoubleTransitSpans,
  DoubleTransitSpansRequest,
  ExpandDashaRequest,
  ExpandDashaWindowRequest,
  GocaraAspectSpans,
  GocaraAspectSpansRequest,
  KarakaDay,
  KarakaDayRequest,
  KarakaOrderStability,
  KarakaOrderStabilityRequest,
  MatchResult,
  NextKakshyaBindu,
  NextKakshyaBinduRequest,
  PanchangaCycle,
  PanchangaCycleRequest,
  SensitivityWindow,
  SensitivityWindowRequest,
  SunMoonSeries,
  SunMoonSeriesRequest,
  SynodicCycle,
  SynodicCycleRequest,
  TimeResolution,
  TransitContacts,
  TransitContactsRequest,
  TransitLedger,
  TransitSeries,
  TransitSeriesRequest,
  TransitSignSpans,
  TransitSignSpansRequest,
  WallAt,
  WallAtRequest,
} from '@shared/types'

// ---------------------------------------------------------------------------------------------------
// Channels and routing
// ---------------------------------------------------------------------------------------------------

/** The engine channels of the IPC contract (src/shared/api.ts), in contract order (the instrument channels: IC §3). */
export const ENGINE_CHANNELS = [
  'computeChart',
  'resolveTime',
  'dayPanchanga',
  'expandDasha',
  'computeMatch',
  'transitLedger',
  'transitSeries',
  'sunMoonSeries',
  'panchangaCycle',
  'calendarYear',
  'transitSignSpans',
  'gocaraAspectSpans',
  'doubleTransitSpans',
  'transitContacts',
  'synodicCycle',
  'bhavaLinks',
  'dashaBoundaryEnvelope',
  'expandDashaWindow',
  'sensitivityWindow',
  'wallAt',
  'karakaOrderStability',
  'advancementRange',
  'karakaDay',
  'nextKakshyaBindu',
] as const
export type EngineChannel = (typeof ENGINE_CHANNELS)[number]

/** The validated request of each engine channel. */
export interface EngineRequestMap {
  computeChart: ComputeChartRequest
  resolveTime: ResolveTimeRequest
  dayPanchanga: DayPanchangaRequest
  expandDasha: ExpandDashaRequest
  computeMatch: ComputeMatchRequest
  transitLedger: TransitLedgerRequest
  transitSeries: TransitSeriesRequest
  sunMoonSeries: SunMoonSeriesRequest
  panchangaCycle: PanchangaCycleRequest
  calendarYear: CalendarYearRequest
  transitSignSpans: TransitSignSpansRequest
  gocaraAspectSpans: GocaraAspectSpansRequest
  doubleTransitSpans: DoubleTransitSpansRequest
  transitContacts: TransitContactsRequest
  synodicCycle: SynodicCycleRequest
  bhavaLinks: BhavaLinksRequest
  dashaBoundaryEnvelope: DashaBoundaryEnvelopeRequest
  expandDashaWindow: ExpandDashaWindowRequest
  sensitivityWindow: SensitivityWindowRequest
  wallAt: WallAtRequest
  karakaOrderStability: KarakaOrderStabilityRequest
  advancementRange: AdvancementRangeRequest
  karakaDay: KarakaDayRequest
  nextKakshyaBindu: NextKakshyaBinduRequest
}

/** The engine's value for each engine channel. */
export interface EngineResultMap {
  computeChart: ChartResult
  resolveTime: TimeResolution
  dayPanchanga: DayPanchanga
  expandDasha: DashaPeriod[]
  computeMatch: MatchResult
  transitLedger: TransitLedger
  transitSeries: TransitSeries
  sunMoonSeries: SunMoonSeries
  panchangaCycle: PanchangaCycle
  calendarYear: CalendarYear
  transitSignSpans: TransitSignSpans
  gocaraAspectSpans: GocaraAspectSpans
  doubleTransitSpans: DoubleTransitSpans
  transitContacts: TransitContacts
  synodicCycle: SynodicCycle
  bhavaLinks: BhavaLinks
  dashaBoundaryEnvelope: DashaBoundaryEnvelope
  expandDashaWindow: DashaPeriod[]
  sensitivityWindow: SensitivityWindow
  wallAt: WallAt
  karakaOrderStability: KarakaOrderStability
  advancementRange: AdvancementRange
  karakaDay: KarakaDay
  nextKakshyaBindu: NextKakshyaBindu
}

/**
 * Host A (`interactive`) answers what the user waits for: charts, time previews, day pañcāṅga, daśā expansion and
 * matching, each tens of milliseconds, and every instrument channel (IC §8: ≤ 150 ms at its default window, ≤ 500 ms
 * for the two 120-year zooms the user asks for). Host B (`background`) runs the long computations, so a lifetime transit
 * ledger (seconds) never delays a chart, and every prefetch (`requestRole`). The split is the priority mechanism: inside
 * a host, requests run in arrival order.
 */
export type HostRole = 'interactive' | 'background'
export const HOST_ROLES: readonly HostRole[] = ['interactive', 'background']

export const CHANNEL_ROLE: Readonly<Record<EngineChannel, HostRole>> = {
  computeChart: 'interactive',
  resolveTime: 'interactive',
  dayPanchanga: 'interactive',
  expandDasha: 'interactive',
  computeMatch: 'interactive',
  transitLedger: 'background',
  transitSeries: 'interactive',
  sunMoonSeries: 'interactive',
  panchangaCycle: 'interactive',
  calendarYear: 'interactive',
  transitSignSpans: 'interactive',
  gocaraAspectSpans: 'interactive',
  doubleTransitSpans: 'interactive',
  transitContacts: 'interactive',
  synodicCycle: 'interactive',
  bhavaLinks: 'interactive',
  dashaBoundaryEnvelope: 'interactive',
  expandDashaWindow: 'interactive',
  sensitivityWindow: 'interactive',
  wallAt: 'interactive',
  karakaOrderStability: 'interactive',
  advancementRange: 'interactive',
  karakaDay: 'interactive',
  nextKakshyaBindu: 'interactive',
}

/**
 * The host of one request (R-R, IC §8): host B for a prefetch (`prefetch: true`, `CoalescedRequest`), which then never
 * delays a request the user waits for on host A and can be cancelled there; otherwise its channel's `CHANNEL_ROLE`.
 * Anything that is not an object with `prefetch === true` keeps the channel's role.
 */
export function requestRole(channel: EngineChannel, arg: unknown): HostRole {
  if (typeof arg === 'object' && arg !== null && (arg as { prefetch?: unknown }).prefetch === true) return 'background'
  return CHANNEL_ROLE[channel]
}

/**
 * The thread a host computes on.
 * - Host A: the utility process's main thread (./inlineExecutor.ts). Chromium runs that thread at the user-interactive
 *   QoS (macOS scheduling priority 47, like Electron's own main thread), while a worker thread starts at the default
 *   QoS (31) and neither Node nor Electron can raise it. On a busy machine a default-QoS thread queues for a core
 *   behind every other default-QoS process: the chart's engine p95 in host A was up to twice that of the same engine
 *   on Electron's main thread (scripts/bench-host.mjs, D36). It also takes one hop (engine thread → supervisor) off
 *   every answer. The cost: while host A computes, its supervisor reads no message, so a running interactive job is
 *   never overtaken or flagged (none of them reads the flag; they take milliseconds); a coalesced request starts one
 *   turn later, so that a newer one already waiting replaces it first (server.ts); and a host that stops answering is
 *   restarted by main (src/main/engineHost.ts: no message within the grace period after a timeout).
 * - Host B: one worker thread (./workerExecutor.ts) beside the supervisor. Its jobs take seconds and must stop when
 *   cancelled (transits §1.4), which needs a supervisor that is free while the engine runs; the default QoS is the
 *   right class for that background work.
 */
export type EngineThreadKind = 'host-main' | 'worker'
export const HOST_ENGINE_THREAD: Readonly<Record<HostRole, EngineThreadKind>> = { interactive: 'host-main', background: 'worker' }

/**
 * How long main waits for an answer (plan-fixes §3: A 5 s, B 30 s), counted from the moment `ANSWER_TIMEOUT_FROM` names
 * for the host. Then: TIMEOUT. A long transit ledger has its own (`LONG_LEDGER_TIMEOUT_MS`).
 */
export const HOST_TIMEOUT_MS: Readonly<Record<HostRole, number>> = { interactive: 5_000, background: 30_000 }

/**
 * When a request's answer timeout starts counting.
 * - `accepted`: when main accepts the request. A wait for the host to start or restart is included, and so is a wait
 *   behind the host's earlier requests.
 * - `started`: when the host starts work on the request (orchestrator ruling 10, last sentence, docs/plan/SCOPE.md,
 *   2026-12-08), so the wait behind earlier requests is not counted. A host runs one request at a time, in arrival order
 *   (server.ts), and starts the next one once the previous has finished. So main counts a request as started when it
 *   is the oldest unanswered request it has sent to the running host, which happens when the request before it answers
 *   or times out. Main can start the clock up to the grace period (`ABORT_GRACE_MS`) before the host does: an answered
 *   CANCELLED job, superseded or timed out, may still be stopping, and a job that does not stop in that time gets its
 *   host restarted (`stuck`). A request that goes back unsent (a crash, a restart) stops counting, and its count starts
 *   again from zero when it is the oldest on the new host. The wait for a host to start is bounded by the start timeout
 *   instead (main's `startTimeoutMs`, 20 s: ENGINE_UNAVAILABLE). A running request that does not finish still times
 *   out at its own limit, and the host is told to stop it, as under `accepted`.
 *
 * Host A: `accepted`. Its requests take milliseconds and no long job queues in front of them, so a chart is never
 * waited for longer than 5 s, a restart included. Host B: `started`, so a short ledger queued behind a long one (which
 * may run for up to 120 s) is not timed out by the wait.
 */
export type AnswerTimeoutStart = 'accepted' | 'started'
export const ANSWER_TIMEOUT_FROM: Readonly<Record<HostRole, AnswerTimeoutStart>> = { interactive: 'accepted', background: 'started' }

/**
 * Long transit ledgers (orchestrator ruling 10, docs/plan/SCOPE.md, 2026-12-08; transits §3.9): a `transitLedger`
 * request whose window (`endJdUt − startJdUt`) is longer than LONG_LEDGER_MIN_DAYS (two Julian years) gets its own
 * answer timeout, LONG_LEDGER_TIMEOUT_MS, in place of host B's `HOST_TIMEOUT_MS.background`. Every other request keeps
 * its role's timeout. Why: an 80-year ledger with topocentric positions took 29.3 s at a load of about 9 on 11 cores,
 * 0.7 s inside the 30 s, and the validator accepts windows up to 120 years; a two-year ledger takes under a second
 * under every setting measured. On host B every timeout counts from the start of the request's work
 * (`ANSWER_TIMEOUT_FROM`), so a short ledger queued behind a long one gets its full 30 s once it starts. The timeout
 * only bounds how long main waits: a newer request with the same `coalesceKey` still cancels a long ledger at once
 * (server.ts), and a ledger that times out is cancelled in the host as any other.
 */
export const LONG_LEDGER_MIN_DAYS = 2 * 365.25
export const LONG_LEDGER_TIMEOUT_MS = 120_000

/** A `transitLedger` request whose window is longer than LONG_LEDGER_MIN_DAYS (anything else, malformed included: no). */
export function isLongLedger(channel: EngineChannel, arg: unknown): boolean {
  if (channel !== 'transitLedger' || typeof arg !== 'object' || arg === null) return false
  const { startJdUt, endJdUt } = arg as { startJdUt?: unknown; endJdUt?: unknown }
  return typeof startJdUt === 'number' && typeof endJdUt === 'number' && endJdUt - startJdUt > LONG_LEDGER_MIN_DAYS
}

/**
 * The answer timeout of one request: `longLedgerMs` for a long ledger (`isLongLedger`), else `roleMs`, its host's
 * timeout (main passes HOST_TIMEOUT_MS and LONG_LEDGER_TIMEOUT_MS unless a test shortens them).
 */
export function answerTimeoutMs(channel: EngineChannel, arg: unknown, roleMs: number, longLedgerMs: number = LONG_LEDGER_TIMEOUT_MS): number {
  return isLongLedger(channel, arg) ? longLedgerMs : roleMs
}

/**
 * A host with no request for this long exits, and starts again on its next request (null: it keeps running). Host B
 * holds about 200 MB after a lifetime ledger (V8 keeps the heap it grew) and is needed only now and then, so it exits
 * after a minute; its restart costs 0.2–0.3 s, small beside a ledger. Host A answers every chart and stays.
 */
export const HOST_IDLE_EXIT_MS: Readonly<Record<HostRole, number | null>> = { interactive: null, background: 60_000 }

/**
 * After the running job is cancelled (superseded or timed out), the engine thread has this long to stop on its own
 * (the engine's loops read the cancel flag, transits §1.4). Past it the host reports the job `stuck` and main restarts
 * the whole host process. The thread is never terminated from inside: a worker terminated while it is in a Swiss
 * Ephemeris call aborts the process (node-addon-api cannot throw into a terminating isolate), so a kill from outside
 * is the only clean stop.
 */
export const ABORT_GRACE_MS = 1_000

/** Activity Monitor names (`serviceName`) of the two hosts. */
export const HOST_SERVICE_NAME: Readonly<Record<HostRole, string>> = {
  interactive: 'Jyotish Engine (interactive)',
  background: 'Jyotish Engine (background)',
}

/** Built file names, relative to the main bundle's directory (electron.vite.config.ts inputs). */
export const HOST_ENTRY = 'engine-host/index.js'
/** The engine thread's file, relative to the host entry's directory. */
export const ENGINE_THREAD_ENTRY = 'engine-thread.js'

/**
 * The request's latest-wins key (D35; api.ts `CoalescedRequest`): absent when the channel has none or the request does
 * not set one.
 */
export function coalesceKeyOf(arg: unknown): string | undefined {
  if (typeof arg !== 'object' || arg === null) return undefined
  const k = (arg as { coalesceKey?: unknown }).coalesceKey
  return typeof k === 'string' ? k : undefined
}

// ---------------------------------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------------------------------

/** Library versions inside a host (AppInfo). */
export interface EngineVersions {
  sweVersion: string
  tzdataVersion: string
}

/** Main → host, first message: start the engine thread on these files. */
export interface HostInit {
  type: 'init'
  role: HostRole
  /** Directory with the Swiss Ephemeris files (resources/ephe). */
  ephePath: string
  /** Stamped into ChartResult.meta.appVersion. */
  appVersion: string
  /** ABORT_GRACE_MS unless a test shortens it. */
  graceMs: number
}

/** Main → host: one validated request. `id` is unique per host for the life of the main process. */
export interface HostRequest {
  type: 'request'
  id: number
  channel: EngineChannel
  arg: unknown
}

/** Main → host: stop a request (main stopped waiting for it); unknown or finished ids are ignored. */
export interface HostCancel {
  type: 'cancel'
  id: number
}

export type MainToHost = HostInit | HostRequest | HostCancel

/** Host → main, once: the engine thread is up. */
export interface HostReady {
  type: 'ready'
  versions: EngineVersions
  /** From the init message to the engine thread's first answer. */
  startupMs: number
}

/** Host → main, once, instead of ready: the engine could not start (e.g. EPHEMERIS_FILE). */
export interface HostInitFailed {
  type: 'init-failed'
  error: WireError
}

/** Timing of one job, measured in the host. */
export interface JobMetrics {
  /** Waiting in the host's queue. */
  queuedMs: number
  /** The engine call. */
  runMs: number
  /** `v8.serialize` of the value (0 for an error). */
  serializeMs: number
  /** Serialised size of the value (0 for an error). */
  bytes: number
}

export type JobOutcome = { ok: true; payload: Uint8Array } | { ok: false; error: WireError }

/** Host → main: the answer to one request (exactly one per request id). */
export interface HostResponse {
  type: 'response'
  id: number
  outcome: JobOutcome
  metrics: JobMetrics
}

/**
 * Host → main: a cancelled job (already answered CANCELLED) did not stop within the grace period; the engine thread is
 * still busy with it, so main restarts the host (every unanswered request is sent to the new one).
 */
export interface HostStuck {
  type: 'stuck'
  id: number
  channel: EngineChannel
  graceMs: number
}

export type HostToMain = HostReady | HostInitFailed | HostResponse | HostStuck

/** A best-effort structural check of a message from a host (the host is ours, but a crash can cut a message short). */
export function isHostToMain(m: unknown): m is HostToMain {
  if (typeof m !== 'object' || m === null) return false
  const t = (m as { type?: unknown }).type
  if (t === 'ready') return typeof (m as HostReady).versions === 'object'
  if (t === 'init-failed') return typeof (m as HostInitFailed).error === 'object'
  if (t === 'response') {
    const r = m as HostResponse
    return typeof r.id === 'number' && typeof r.outcome === 'object' && r.outcome !== null
  }
  if (t === 'stuck') return typeof (m as HostStuck).id === 'number'
  return false
}

export function isMainToHost(m: unknown): m is MainToHost {
  if (typeof m !== 'object' || m === null) return false
  const t = (m as { type?: unknown }).type
  if (t === 'init') return typeof (m as HostInit).ephePath === 'string' && (HOST_ROLES as readonly unknown[]).includes((m as HostInit).role)
  if (t === 'request') {
    const r = m as HostRequest
    return typeof r.id === 'number' && (ENGINE_CHANNELS as readonly string[]).includes(r.channel)
  }
  if (t === 'cancel') return typeof (m as HostCancel).id === 'number'
  return false
}

// ---------------------------------------------------------------------------------------------------
// Values and errors on the wire
// ---------------------------------------------------------------------------------------------------

/** Decodes a result payload (`v8.serialize` of the engine's value). */
export function decodePayload<T>(payload: Uint8Array): T {
  return deserialize(payload) as T
}

/**
 * An engine error as it crosses a thread or process boundary: the fields `toErrorInfo` (src/main/handlers) reads
 * (`code`, `message`, `issues`), plus `name` and the host-side `stack` for the log.
 */
export interface WireError {
  name: string
  message: string
  code?: string
  issues?: string[]
  stack?: string
}

export function toWireError(e: unknown): WireError {
  if (!(e instanceof Error)) return { name: 'Error', message: String(e) }
  const out: WireError = { name: e.name, message: e.message }
  const code = (e as { code?: unknown }).code
  if (typeof code === 'string') out.code = code
  const issues = (e as { issues?: unknown }).issues
  if (Array.isArray(issues)) out.issues = issues.map(String)
  if (typeof e.stack === 'string') out.stack = e.stack
  return out
}

/** An error rebuilt in main from a host's WireError, or raised by the host link itself (TIMEOUT, CANCELLED, ...). */
export class EngineHostError extends Error {
  readonly code: string | undefined
  readonly issues: string[] | undefined
  constructor(w: WireError) {
    super(w.message)
    this.name = w.name
    this.code = w.code
    this.issues = w.issues
    if (w.stack !== undefined) this.stack = w.stack
  }
}

export function fromWireError(w: WireError): EngineHostError {
  return new EngineHostError(w)
}

// ---------------------------------------------------------------------------------------------------
// Supervisor ↔ engine thread (inside one host)
// ---------------------------------------------------------------------------------------------------

/** `workerData` of the engine thread. */
export interface EngineThreadData {
  ephePath: string
  appVersion: string
  /** Int32Array slot ABORT_SLOT: 1 = the running job is no longer wanted (its `signal.aborted`). */
  flag: SharedArrayBuffer
}

export const ABORT_SLOT = 0

/** Supervisor → engine thread. */
export interface ThreadJob {
  type: 'job'
  id: number
  channel: EngineChannel
  arg: unknown
}

/** Engine thread → supervisor. */
export type ThreadMessage =
  | { type: 'ready'; versions: EngineVersions }
  | { type: 'init-failed'; error: WireError }
  | { type: 'done'; id: number; ok: true; payload: Uint8Array; runMs: number; serializeMs: number }
  | { type: 'done'; id: number; ok: false; error: WireError; runMs: number }

/** The error of a request the host dropped or stopped (superseded, or cancelled by main). */
export function cancelledError(why: string): WireError {
  return { name: 'EngineHostError', code: 'CANCELLED', message: why }
}

/** Messages of the host link's own errors. */
export const HOST_MESSAGES = {
  superseded: 'A newer request replaced this one',
  cancelled: 'The request was cancelled',
  disposed: 'The engine host has shut down',
} as const
