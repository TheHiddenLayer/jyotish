/**
 * Engine host (plan E18; plan-fixes §3 "RPC", E18 tests):
 * - the supervisor (src/engine-host/server.ts) on an in-memory port with a scripted engine: serial queue, latest-wins
 *   coalescing, cancellation by id, the cancel flag of the running job and the `stuck` report after the grace period,
 *   the handshake, and the scheduling for an engine on the supervisor's own thread (host A);
 * - host A's executor (src/engine-host/inlineExecutor.ts, real engine) and the choice of executor per role
 *   (src/engine-host/utility.ts, protocol HOST_ENGINE_THREAD);
 * - the main-side client (src/main/engineHost.ts) talking to that supervisor through in-memory utility processes:
 *   results deep-equal to the in-process host's (real engine), timeouts (on a fake clock: a long transit ledger's own,
 *   ruling 10, and host B counting each request from its start, so a ledger queued behind a long one is not timed out
 *   by the wait, and from zero again on a new host after a crash or a restart, while host A counts from acceptance),
 *   crash restart with one replay, start-up
 *   failures, the restart of a stuck host and of a host silent after a timeout, the lazy background host and its idle
 *   exit, both hosts at once for smoke
 *   runs, output forwarding, timing events, shutdown and app quit, the choice between utility and in-process hosts,
 *   and that main's static module graph never reaches the engine (the in-process host is a dynamic import);
 * - the engine thread (src/engine-host/engineThread.ts, bundled with Vite as the app build does) on a real worker
 *   thread: start-up errors, results, a ledger stopped by the cancel flag, a thread that dies, a replacement that cannot
 *   start, a busy thread at dispose.
 * The Electron utility process itself is exercised by `npm run e2e` and `npm run bench:host` (scripts/bench-host.mjs).
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { serialize } from 'node:v8'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Result } from '@shared/api'
import { IPC } from '@shared/api'
import type { ChartInput, ChartResult, DashaPeriod, TransitLedger } from '@shared/types'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { EphemerisError, initEphemeris, isEphemerisInitialised, swissEphemerisVersion, tzdataVersion } from '@engine/index'
import {
  ABORT_GRACE_MS,
  ANSWER_TIMEOUT_FROM,
  answerTimeoutMs,
  decodePayload,
  HOST_ENGINE_THREAD,
  HOST_IDLE_EXIT_MS,
  HOST_MESSAGES,
  HOST_TIMEOUT_MS,
  CHANNEL_ROLE,
  ENGINE_CHANNELS,
  isLongLedger,
  isMainToHost,
  LONG_LEDGER_MIN_DAYS,
  LONG_LEDGER_TIMEOUT_MS,
  type EngineChannel,
  type EngineVersions,
  type HostInit,
  type HostResponse,
  type HostToMain,
} from '../../src/engine-host/protocol'
import { EngineHostServer, serveEngineHost, type ExecOutcome, type Executor } from '../../src/engine-host/server'
import { startWorkerExecutor } from '../../src/engine-host/workerExecutor'
import { createInlineExecutor } from '../../src/engine-host/inlineExecutor'
import { createHostExecutor } from '../../src/engine-host/utility'
import { createInProcessEngineHost, type InProcessMetricEvent } from '../../src/engine-host/inProcess'
import { startUtilityEngineHost, utilityHostsAvailable, type EngineHost, type HostLog, type HostMetricEvent } from '../../src/main/engineHost'
import { createHandlers, invokeHandler, toErrorInfo, type HandlerDeps } from '../../src/main/handlers'
import { ChartStore, SettingsStore } from '../../src/main/storage'
import {
  buildEngineThread,
  inlineExecutor,
  memoryFork,
  MemoryHostProcess,
  removeTempDirs,
  scriptedExecutor,
  tempDir,
  TEST_VERSIONS,
  turn,
  type ScriptedJob,
} from './engine-host-harness'

afterAll(removeTempDirs)

const EPHE = resolve('resources/ephe')
initEphemeris(EPHE)
const APP = '1.2.3'
const settings = DEFAULT_CALC_SETTINGS
const PLACE = { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 494, tz: 'Asia/Kolkata' }
const INPUT: ChartInput = { name: 'x', dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 }, place: PLACE, timeMode: 'zone' }
const NY_GAP: ChartInput = {
  name: 'gap',
  dateTime: { year: 2021, month: 3, day: 14, hour: 2, minute: 30, second: 0 },
  place: { name: 'New York', lat: 40.71, lon: -74.01, elevation: 10, tz: 'America/New_York' },
  timeMode: 'zone',
}
const J2000 = 2451545.0
const SILENT: HostLog = { info: () => undefined, error: () => undefined }

/** Settles a promise into ok / error code, for assertions on several requests at once. */
async function outcome<T>(p: Promise<T>): Promise<{ ok: true; value: T } | { ok: false; code: string | undefined; message: string }> {
  try {
    return { ok: true, value: await p }
  } catch (e) {
    return { ok: false, code: (e as { code?: string }).code, message: e instanceof Error ? e.message : String(e) }
  }
}

// ---------------------------------------------------------------------------------------------------
// Supervisor
// ---------------------------------------------------------------------------------------------------

describe('supervisor: queue, coalescing, cancellation (scripted engine)', () => {
  function harness(graceMs = 40, sharesHostThread = false) {
    const ex = scriptedExecutor({ sharesHostThread })
    const posted: HostToMain[] = []
    const logs: string[] = []
    const server = new EngineHostServer({ executor: ex, post: (m) => posted.push(m), graceMs, log: (m) => logs.push(m) })
    const send = (id: number, channel: 'computeChart' | 'resolveTime' | 'transitLedger', coalesceKey?: string): void =>
      server.receive({ type: 'request', id, channel, arg: coalesceKey === undefined ? { n: id } : { n: id, coalesceKey } })
    const responses = (): HostResponse[] => posted.filter((m): m is HostResponse => m.type === 'response')
    const answered = (): number[] => responses().map((r) => r.id)
    const codeOf = (id: number): string | undefined => {
      const r = responses().find((x) => x.id === id)
      return r === undefined ? undefined : r.outcome.ok ? 'ok' : r.outcome.error.code
    }
    const job = (i: number): ScriptedJob => ex.jobs[i] as ScriptedJob
    return { ex, posted, logs, server, send, responses, answered, codeOf, job }
  }

  it('runs one job at a time, in arrival order, and reports its timing', async () => {
    const h = harness()
    h.send(1, 'computeChart')
    h.send(2, 'resolveTime')
    h.send(3, 'computeChart')
    await turn()
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([1])
    h.job(0).resolveValue({ v: 1 })
    await turn()
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([1, 2])
    h.job(1).resolveError('TIME_UNRESOLVED', 'gap')
    await turn()
    h.job(2).resolveValue({ v: 3 })
    await turn()
    expect(h.answered()).toEqual([1, 2, 3])
    const [r1, r2, r3] = h.responses() as [HostResponse, HostResponse, HostResponse]
    expect(r1.outcome.ok && decodePayload(r1.outcome.payload)).toEqual({ v: 1 })
    expect(r2.outcome).toEqual({ ok: false, error: { name: 'TestError', code: 'TIME_UNRESOLVED', message: 'gap' } })
    expect(r3.metrics.queuedMs).toBeGreaterThan(0) // waited behind 1 and 2
    expect(r1.metrics.bytes).toBe(serialize({ v: 1 }).byteLength)
    expect(r2.metrics).toMatchObject({ serializeMs: 0, bytes: 0 })
  })

  it('an idle host starts a request in the turn that received it; behind a job, the next waits for a later turn', async () => {
    const h = harness()
    h.send(1, 'computeChart')
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([1]) // no event-loop turn in between
    h.send(2, 'computeChart')
    h.job(0).resolveValue('one')
    await Promise.resolve()
    await Promise.resolve()
    expect(h.answered()).toEqual([1])
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([1]) // 2 is picked on a later turn, after any message that overtakes it
    await turn()
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([1, 2])
    h.job(1).resolveValue('two')
    await turn()
    expect(h.answered()).toEqual([1, 2])
    expect((h.responses()[0] as HostResponse).metrics.queuedMs).toBeLessThan(0.5)
    h.send(3, 'resolveTime') // idle again: at once
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([1, 2, 3])
  })

  it('a burst on an idle host: the first request runs at once, and one overtaking it in the same turn still wins', async () => {
    const h = harness()
    h.send(1, 'transitLedger', 'ledger')
    h.send(2, 'transitLedger', 'ledger')
    h.send(3, 'transitLedger', 'ledger')
    expect(h.answered()).toEqual([1, 2]) // CANCELLED at once: 1 while running (flag raised), 2 while queued
    expect([h.codeOf(1), h.codeOf(2)]).toEqual(['CANCELLED', 'CANCELLED'])
    expect(h.ex.aborts).toEqual([1])
    h.job(0).resolveValue('stale')
    await turn()
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([1, 3])
    h.job(1).resolveValue('fresh')
    await turn()
    expect(h.answered()).toEqual([1, 2, 3])
    const r3 = h.responses()[2] as HostResponse
    expect(r3.outcome.ok && decodePayload(r3.outcome.payload)).toBe('fresh')
  })

  it('latest wins: queued requests with the same channel and key are answered CANCELLED at once; only the newest runs', async () => {
    const h = harness()
    h.send(1, 'computeChart') // running, no key
    await turn()
    h.send(2, 'computeChart', 'scrub')
    h.send(3, 'computeChart', 'scrub')
    h.send(4, 'resolveTime', 'scrub') // another channel: not coalesced
    h.send(5, 'computeChart') // no key: never coalesced
    h.send(6, 'computeChart', 'scrub')
    expect(h.answered()).toEqual([2, 3]) // at once, before anything else ran
    expect(h.codeOf(2)).toBe('CANCELLED')
    const r2 = h.responses()[0] as HostResponse
    expect(r2.outcome.ok === false && r2.outcome.error.message).toBe(HOST_MESSAGES.superseded)
    for (let i = 0; i < 4; i++) {
      await turn()
      h.ex.jobs.at(-1)?.resolveValue(i)
    }
    await turn()
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([1, 4, 5, 6])
    expect(h.answered()).toEqual([2, 3, 1, 4, 5, 6])
    expect(h.ex.aborts).toEqual([]) // the running job (no key) was never touched
  })

  it('a request that overtakes the running job: that job is answered CANCELLED at once, its flag is raised, its late result is dropped', async () => {
    const h = harness()
    h.send(1, 'transitLedger', 'ledger')
    await turn()
    h.send(2, 'transitLedger', 'ledger')
    expect(h.answered()).toEqual([1])
    expect(h.codeOf(1)).toBe('CANCELLED')
    expect(h.ex.aborts).toEqual([1])
    h.job(0).resolveValue('stale ledger') // the engine finished anyway
    await turn()
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([1, 2])
    h.job(1).resolveValue('fresh ledger')
    await turn()
    expect(h.answered()).toEqual([1, 2]) // one answer per id: the stale result was never sent
    const r2 = h.responses()[1] as HostResponse
    expect(r2.outcome.ok && decodePayload(r2.outcome.payload)).toBe('fresh ledger')
  })

  it('cancel by id: a queued request is dropped, the running one is flagged; both answer CANCELLED; unknown ids are ignored', async () => {
    const h = harness()
    h.send(1, 'computeChart')
    h.send(2, 'computeChart')
    await turn()
    h.server.receive({ type: 'cancel', id: 2 })
    h.server.receive({ type: 'cancel', id: 99 })
    expect(h.answered()).toEqual([2])
    h.server.receive({ type: 'cancel', id: 1 })
    expect(h.answered()).toEqual([2, 1])
    expect(h.ex.aborts).toEqual([1])
    const r = h.responses()[1] as HostResponse
    expect(r.outcome.ok === false && r.outcome.error).toMatchObject({ code: 'CANCELLED', message: HOST_MESSAGES.cancelled })
    h.job(0).resolveValue('late')
    await turn()
    expect(h.ex.jobs).toHaveLength(1) // 2 never ran
    expect(h.answered()).toEqual([2, 1])
  })

  it('a cancelled job that does not stop within the grace period is reported stuck, once (main restarts the host)', async () => {
    const h = harness(30)
    h.send(1, 'transitLedger', 'ledger')
    await turn()
    h.send(2, 'transitLedger', 'ledger')
    await new Promise((r) => setTimeout(r, 15))
    expect(h.posted.filter((m) => m.type === 'stuck')).toEqual([])
    await new Promise((r) => setTimeout(r, 60))
    expect(h.posted.filter((m) => m.type === 'stuck')).toEqual([{ type: 'stuck', id: 1, channel: 'transitLedger', graceMs: 30 }])
    expect(h.logs).toEqual(['transitLedger #1 did not stop within 30 ms of its cancellation'])
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([1]) // 2 waits for the engine thread
  })

  it('a job that stops within the grace period is not reported; the next one runs', async () => {
    const h = harness(30)
    h.send(1, 'transitLedger', 'ledger')
    await turn()
    h.send(2, 'transitLedger', 'ledger')
    h.job(0).resolveError('CANCELLED', 'The transit computation was cancelled')
    await new Promise((r) => setTimeout(r, 60))
    expect(h.posted.filter((m) => m.type === 'stuck')).toEqual([])
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([1, 2])
    expect(h.answered()).toEqual([1])
  })

  it('an engine on the supervisor\'s thread (host A): a coalesced request waits one turn, so a newer one already waiting replaces it; one without a key starts at once', async () => {
    const h = harness(40, true)
    h.send(1, 'computeChart', 'scrub')
    expect(h.ex.jobs).toEqual([]) // not yet: messages that arrived while the previous job ran come first
    h.send(2, 'computeChart', 'scrub')
    expect(h.answered()).toEqual([1])
    expect(h.codeOf(1)).toBe('CANCELLED')
    await turn()
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([2])
    h.job(0).resolveValue('two')
    await turn()
    expect(h.answered()).toEqual([1, 2])
    h.send(3, 'computeChart') // no key, idle host: in the turn that received it
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([2, 3])
    h.job(1).resolveValue('three')
    await turn()
    h.send(4, 'resolveTime', 'scrub') // another channel's key: its own latest-wins, also a turn later
    h.send(5, 'computeChart', 'scrub')
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([2, 3])
    await turn()
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([2, 3, 4])
    h.job(2).resolveValue('four')
    await turn()
    expect(h.ex.jobs.map((j) => j.job.id)).toEqual([2, 3, 4, 5])
    expect(h.ex.aborts).toEqual([])
  })

  it('ignores anything that is not a request or a cancel', async () => {
    const h = harness()
    for (const m of [null, 5, 'x', {}, { type: 'request', id: 'a', channel: 'computeChart' }, { type: 'request', id: 1, channel: 'saveChart' }, { type: 'init', ephePath: '/x' }]) h.server.receive(m)
    await turn()
    expect(h.ex.jobs).toEqual([])
    expect(h.posted).toEqual([])
    expect(h.logs).toHaveLength(7)
  })

  it('handshake: the first message must be init; ready carries the versions; requests sent early wait for the engine', async () => {
    const posted: HostToMain[] = []
    const listeners: ((m: unknown) => void)[] = []
    let startEngine!: (v: { executor: Executor; versions: EngineVersions }) => void
    const ex = scriptedExecutor()
    const served = serveEngineHost(
      { onMessage: (l) => listeners.push(l), post: (m) => posted.push(m) },
      { createExecutor: () => new Promise((res) => (startEngine = res)), log: () => undefined },
    )
    const send = (m: unknown): void => listeners.forEach((l) => l(m))
    send({ type: 'request', id: 1, channel: 'computeChart', arg: {} }) // before init: ignored
    send({ type: 'init', role: 'interactive', ephePath: EPHE, appVersion: APP, graceMs: 10 })
    send({ type: 'request', id: 2, channel: 'computeChart', arg: {} }) // while starting: waits
    startEngine({ executor: ex, versions: TEST_VERSIONS })
    expect(await served).toBeInstanceOf(EngineHostServer)
    expect(posted[0]).toMatchObject({ type: 'ready', versions: TEST_VERSIONS })
    expect((posted[0] as { startupMs: number }).startupMs).toBeGreaterThanOrEqual(0)
    await turn()
    expect(ex.jobs.map((j) => j.job.id)).toEqual([2])
  })

  it('handshake: init-failed carries the engine error (code, message, name), and nothing runs afterwards', async () => {
    const posted: HostToMain[] = []
    const listeners: ((m: unknown) => void)[] = []
    const served = serveEngineHost(
      { onMessage: (l) => listeners.push(l), post: (m) => posted.push(m) },
      { createExecutor: async () => Promise.reject(new EphemerisError('EPHEMERIS_FILE', 'Swiss Ephemeris files not usable at /x: sepl_18.se1 not found')), log: () => undefined },
    )
    listeners.forEach((l) => l({ type: 'init', role: 'interactive', ephePath: '/x', appVersion: APP, graceMs: 10 }))
    expect(await served).toBeNull()
    expect(posted).toHaveLength(1)
    expect(posted[0]).toMatchObject({ type: 'init-failed', error: { name: 'EphemerisError', code: 'EPHEMERIS_FILE', message: 'Swiss Ephemeris files not usable at /x: sepl_18.se1 not found' } })
    listeners.forEach((l) => l({ type: 'request', id: 1, channel: 'computeChart', arg: {} }))
    await turn()
    expect(posted).toHaveLength(1)
  })
})

// ---------------------------------------------------------------------------------------------------
// Client ↔ host, real engine
// ---------------------------------------------------------------------------------------------------

describe('client ↔ host: results equal the in-process host (in-memory utility processes, real engine)', () => {
  const inProcess = createInProcessEngineHost({ appVersion: APP })
  const forks = memoryFork(async () => ({ executor: inlineExecutor(APP), versions: { sweVersion: swissEphemerisVersion(), tzdataVersion: tzdataVersion() } }))
  let utility: EngineHost
  beforeAll(async () => {
    utility = await startUtilityEngineHost({ fork: forks.fork, ephePath: EPHE, appVersion: APP, log: SILENT })
  })
  afterAll(async () => {
    await utility.dispose()
  })

  it('a computeChart result through the host is deep-equal to the in-process one, and its JSON byte-identical', async () => {
    const inputs: ChartInput[] = [
      INPUT,
      { ...INPUT, timeMode: 'lmt' },
      { ...INPUT, timeMode: 'fixedOffset', fixedOffsetMinutes: 353 + 1 / 3 },
      { ...INPUT, dateTime: { year: 1801, month: 2, day: 1, hour: 0, minute: 0, second: 0 }, place: { ...PLACE, lat: -54.8, lon: -68.3, tz: 'America/Argentina/Ushuaia' } },
      { ...INPUT, place: { ...PLACE, lat: 69.65, lon: 18.96, tz: 'Europe/Oslo' }, dateTime: { year: 2024, month: 12, day: 21, hour: 12, minute: 0, second: 0 } },
    ]
    for (const input of inputs) {
      for (const opts of [undefined, { sensitivity: false }]) {
        const req = opts === undefined ? { input, settings } : { input, settings, opts }
        const a = await inProcess.computeChart(req)
        const b = await utility.computeChart(req)
        expect(b).toStrictEqual(a)
        expect(JSON.stringify(b)).toBe(JSON.stringify(a))
      }
    }
  })

  it('every engine channel: the Result through the IPC handlers is the same with either host (values and coded errors)', async () => {
    const dir = tempDir('host-eq')
    const deps = (engine: EngineHost): HandlerDeps => ({
      appVersion: APP,
      places: () => Promise.reject(new Error('unused')),
      charts: new ChartStore(join(dir, 'charts'), { appVersion: APP, remove: async () => undefined, allowPlaintext: true }),
      settings: new SettingsStore(join(dir, 'settings.json')),
      engine,
      appInfo: () => ({ appVersion: APP, sweVersion: '', tzdataVersion: '', electronVersion: '', nodeVersion: '', ephePath: '' }),
    })
    const hA = createHandlers(deps(inProcess))
    const hB = createHandlers(deps(utility))
    const chart = await inProcess.computeChart({ input: INPUT, settings })
    const md = chart.dashas.vimshottari.periods[2] as DashaPeriod
    const cases: [keyof typeof IPC, unknown][] = [
      ['computeChart', { input: INPUT, settings }],
      ['computeChart', { input: NY_GAP, settings }], // TIME_UNRESOLVED
      ['computeChart', { input: { ...INPUT, dateTime: { ...INPUT.dateTime, year: 1700 } }, settings }], // DATE_OUT_OF_RANGE
      ['computeChart', { input: { ...INPUT, place: { ...PLACE, lat: 123 } }, settings }], // INVALID_INPUT (validation, before any host)
      ['resolveTime', { input: INPUT, settings }],
      ['resolveTime', { input: NY_GAP, settings }],
      ['dayPanchanga', { date: '2024-01-15', place: PLACE, settings }],
      ['dayPanchanga', { date: '1750-01-15', place: PLACE, settings }],
      ['expandDasha', { parent: md, depth: 1, jdBirthUt: chart.time.jdUt, settings }],
      ['computeMatch', { bride: INPUT, groom: { ...INPUT, name: 'y', dateTime: { ...INPUT.dateTime, year: 1992 } }, settings }],
      ['computeMatch', { bride: INPUT, groom: NY_GAP, settings }],
      ['transitLedger', { input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + 2 * 365.25 }],
      // BT6, the trial chart (docs/spec/redesign/IC.md §10), and one valid request per instrument channel (IC §3, §18.7):
      // each answers its engine entry's value (instrument-contracts.test.ts asserts ok with either host)
      ['computeChart', { input: INPUT, settings, opts: { sensitivity: false, trialOffsetMs: 1 } }],
      ['transitSeries', { input: INPUT, settings, bodies: ['Sa', 'Ju'], startJdUt: J2000, endJdUt: J2000 + 30, elongation: true }],
      ['sunMoonSeries', { place: PLACE, settings, startJdUt: J2000, endJdUt: J2000 + 30 }],
      ['panchangaCycle', { place: PLACE, settings, jdUt: J2000 }],
      ['calendarYear', { place: PLACE, settings, year: 2000 }],
      ['transitSignSpans', { input: INPUT, settings, bodies: ['Sa'], startJdUt: J2000, endJdUt: J2000 + 30 }],
      ['gocaraAspectSpans', { input: INPUT, settings, body: 'Ju', targetSign: 3, startJdUt: J2000, endJdUt: J2000 + 30 }],
      ['doubleTransitSpans', { input: INPUT, settings, x: 7, reference: 'lagna', variant: 'x', startJdUt: J2000, endJdUt: J2000 + 30 }],
      ['transitContacts', { input: INPUT, settings, bodies: ['Sa'], natalPoints: ['As', 'Mo'], startJdUt: J2000, endJdUt: J2000 + 30 }],
      ['synodicCycle', { input: INPUT, settings, body: 'Ma', jdUt: J2000 }],
      ['bhavaLinks', { input: INPUT, settings, reference: 'lagna' }],
      ['dashaBoundaryEnvelope', { input: INPUT, settings, system: 'vimshottari', uncertaintySec: 300, depth: 3, startJdUt: md.startJdUt, endJdUt: md.endJdUt }],
      ['expandDashaWindow', { input: INPUT, settings, system: 'vimshottari', startJdUt: md.startJdUt, endJdUt: md.endJdUt, depth: 3 }],
      ['sensitivityWindow', { input: INPUT, settings, windowSec: 3600 }],
      ['wallAt', { input: INPUT, settings, ms: [-60_000, 0, 60_000] }],
      ['karakaOrderStability', { input: INPUT, settings, windowSec: 3600 }],
      ['advancementRange', { input: INPUT, settings, uncertaintySec: 300 }],
      ['karakaDay', { input: { ...INPUT, timeKnown: false }, settings }],
      ['nextKakshyaBindu', { input: INPUT, settings, body: 'Sa', jdUt: J2000 }],
    ]
    // every engine channel, each instrument channel included, has a case here
    expect(new Set(cases.map(([ch]) => ch))).toEqual(new Set(ENGINE_CHANNELS))
    for (const [ch, arg] of cases) {
      const a = (await invokeHandler(hA[IPC[ch]], arg)) as Result<unknown>
      const b = (await invokeHandler(hB[IPC[ch]], arg)) as Result<unknown>
      expect(b, `${ch} ${JSON.stringify(arg).slice(0, 80)}`).toStrictEqual(a)
    }
  })

  it('an engine error crosses with the fields the handler layer maps (code, message, issues)', async () => {
    const bad = { ...settings, core: { ...settings.core, ayanamsa: { ...settings.core.ayanamsa, mode: 'NOPE' } } } as unknown as typeof settings
    for (const req of [{ input: NY_GAP, settings }, { input: INPUT, settings: bad }]) {
      const a = await outcome(inProcess.computeChart(req))
      const b = await outcome(utility.computeChart(req))
      expect(a.ok).toBe(false)
      expect(b).toEqual(a)
      let ea: unknown, eb: unknown
      await inProcess.computeChart(req).catch((e: unknown) => (ea = e))
      await utility.computeChart(req).catch((e: unknown) => (eb = e))
      expect(toErrorInfo(eb)).toEqual(toErrorInfo(ea))
      expect((eb as Error).name).toBe((ea as Error).name)
      expect((eb as Error).stack).toContain((ea as Error).name) // the host's stack, for the log
    }
  })

  it('versions come from the handshake; the background host starts on its first request only', async () => {
    expect(utility.kind).toBe('utility')
    expect(utility.versions()).toEqual({ sweVersion: swissEphemerisVersion(), tzdataVersion: tzdataVersion() })
    expect(forks.of('interactive')).toHaveLength(1)
    const before = forks.of('background').length
    if (before === 0) {
      const ledger: TransitLedger = await utility.transitLedger({ input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + 30 })
      expect(ledger.start).toBe(J2000)
    }
    expect(forks.of('background')).toHaveLength(1)
    const bg = forks.of('background')[0] as MemoryHostProcess
    expect(bg.received[0]).toEqual({ type: 'init', role: 'background', ephePath: EPHE, appVersion: APP, graceMs: 1000 })
    expect(bg.received.filter((m) => m.type === 'request').every((m) => m.type === 'request' && CHANNEL_ROLE[m.channel] === 'background')).toBe(true)
    const fg = forks.of('interactive')[0] as MemoryHostProcess
    expect(fg.received.filter((m) => m.type === 'request').every((m) => m.type === 'request' && CHANNEL_ROLE[m.channel] === 'interactive')).toBe(true)
  })

  it('the in-process host reports one timing event per answered request, errors included (the bench control run)', async () => {
    const events: InProcessMetricEvent[] = []
    const host = createInProcessEngineHost({ appVersion: APP, metrics: (e) => events.push(e) })
    await host.resolveTime({ input: INPUT, settings })
    await outcome(host.computeChart({ input: NY_GAP, settings }))
    expect(events).toEqual([
      { event: 'response', role: 'in-process', channel: 'resolveTime', ok: true, runMs: expect.any(Number) },
      { event: 'response', role: 'in-process', channel: 'computeChart', ok: false, code: 'TIME_UNRESOLVED', runMs: expect.any(Number) },
    ])
    await host.dispose()
  })

  it('routing: every engine channel has a host, and the long ones run on the background host', () => {
    expect(Object.keys(CHANNEL_ROLE).sort()).toEqual([...ENGINE_CHANNELS].sort())
    expect(ENGINE_CHANNELS.filter((c) => CHANNEL_ROLE[c] === 'background')).toEqual(['transitLedger'])
    expect(HOST_TIMEOUT_MS).toEqual({ interactive: 5000, background: 30000 })
    // Ruling 10, last sentence: host B counts a request's timeout from when it starts work on it; host A from acceptance.
    expect(ANSWER_TIMEOUT_FROM).toEqual({ interactive: 'accepted', background: 'started' })
    // Orchestrator ruling 10 (docs/plan/SCOPE.md, 2026-12-08): a transit ledger longer than about two years waits 120 s;
    // everything else keeps its host's timeout.
    expect(LONG_LEDGER_TIMEOUT_MS).toBe(120_000)
    expect(LONG_LEDGER_MIN_DAYS).toBe(2 * 365.25)
    const ledger = (days: number): unknown => ({ input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + days })
    const B = HOST_TIMEOUT_MS.background
    expect([80 * 365.25, 2 * 365.25 + 1 / 86_400, 2 * 365.25, 365.25, 5].map((d) => answerTimeoutMs('transitLedger', ledger(d), B))).toEqual([120_000, 120_000, B, B, B])
    for (const arg of [null, 'x', {}, { startJdUt: J2000, endJdUt: String(J2000 + 29_220) }, { startJdUt: J2000 }]) expect(isLongLedger('transitLedger', arg)).toBe(false)
    for (const c of ENGINE_CHANNELS.filter((c) => c !== 'transitLedger')) expect(answerTimeoutMs(c, ledger(29_220), HOST_TIMEOUT_MS[CHANNEL_ROLE[c]])).toBe(HOST_TIMEOUT_MS[CHANNEL_ROLE[c]])
    expect(answerTimeoutMs('transitLedger', ledger(29_220), 40, 90)).toBe(90) // the client's test override
    // Host A computes on its main thread (user-interactive QoS); host B, whose jobs must stop when cancelled, on a worker.
    expect(HOST_ENGINE_THREAD).toEqual({ interactive: 'host-main', background: 'worker' })
    expect(isMainToHost({ type: 'init', role: 'interactive', ephePath: EPHE, appVersion: APP, graceMs: 1 })).toBe(true)
    expect(isMainToHost({ type: 'init', role: 'other', ephePath: EPHE, appVersion: APP, graceMs: 1 })).toBe(false)
    expect(isMainToHost({ type: 'init', ephePath: EPHE, appVersion: APP, graceMs: 1 })).toBe(false)
  })

  it("host A's executor runs the engine on the calling thread: same results and errors as the in-process host, its own payload buffer, nothing to abort", async () => {
    const ex = createInlineExecutor(APP)
    expect(ex.sharesHostThread).toBe(true)
    for (const [i, req] of [{ input: INPUT, settings }, { input: INPUT, settings, opts: { sensitivity: false } }].entries()) {
      const o = await ex.run({ id: i + 1, channel: 'computeChart', arg: req })
      expect(o.ok).toBe(true)
      if (!o.ok) continue
      expect(o.payload.byteOffset).toBe(0)
      expect(o.payload.buffer.byteLength).toBe(o.payload.byteLength) // not a view into a shared pool
      expect(o.serializeMs).toBeGreaterThanOrEqual(0)
      expect(o.runMs).toBeGreaterThan(0)
      const value = decodePayload<ChartResult>(o.payload)
      expect(value).toStrictEqual(await inProcess.computeChart(req))
      expect(value.meta.appVersion).toBe(APP)
    }
    ex.abort() // nothing runs between messages: a no-op
    expect(await ex.run({ id: 3, channel: 'computeChart', arg: { input: NY_GAP, settings } })).toMatchObject({ ok: false, error: { name: 'TimeError', code: 'TIME_UNRESOLVED' } })
    expect(await ex.run({ id: 4, channel: 'saveChart' as EngineChannel, arg: {} })).toMatchObject({ ok: false, error: { code: 'INTERNAL', message: 'unknown engine channel "saveChart"' } })
    await ex.dispose()
    expect(await ex.run({ id: 5, channel: 'resolveTime', arg: { input: INPUT, settings } })).toEqual({ ok: false, error: { name: 'EngineHostError', code: 'CANCELLED', message: HOST_MESSAGES.disposed }, runMs: 0 })
  })
})

// ---------------------------------------------------------------------------------------------------
// Client: timeouts, crashes, start-up, shutdown (scripted engine)
// ---------------------------------------------------------------------------------------------------

describe('client: timeouts, crash restart with one replay, start-up, shutdown (scripted engine)', () => {
  function scripted(
    opts: {
      timeoutMs?: number
      longLedgerTimeoutMs?: number
      startTimeoutMs?: number
      idleExitMs?: Partial<Record<'interactive' | 'background', number | null>>
      startBackground?: boolean
      graceMs?: number
      sharesHostThread?: boolean
      /** Awaited before a host's engine is ready (default: ready at once). */
      beforeReady?: (role: 'interactive' | 'background') => Promise<void>
    } = {},
  ) {
    const executors: ReturnType<typeof scriptedExecutor>[] = []
    const roles: ('interactive' | 'background')[] = []
    const logs: string[] = []
    const forks = memoryFork(async (role) => {
      await opts.beforeReady?.(role)
      const ex = scriptedExecutor({ sharesHostThread: opts.sharesHostThread ?? false })
      executors.push(ex)
      roles.push(role)
      return { executor: ex, versions: { sweVersion: `swe-${executors.length}`, tzdataVersion: 'tz' } }
    })
    const start = (): Promise<EngineHost> =>
      startUtilityEngineHost({
        fork: forks.fork,
        ephePath: EPHE,
        appVersion: APP,
        log: { info: (m) => logs.push(m), error: (m) => logs.push(m) },
        ...(opts.timeoutMs === undefined ? {} : { timeoutMs: { interactive: opts.timeoutMs, background: opts.timeoutMs } }),
        ...(opts.longLedgerTimeoutMs === undefined ? {} : { longLedgerTimeoutMs: opts.longLedgerTimeoutMs }),
        ...(opts.startTimeoutMs === undefined ? {} : { startTimeoutMs: opts.startTimeoutMs }),
        ...(opts.idleExitMs === undefined ? {} : { idleExitMs: opts.idleExitMs }),
        ...(opts.startBackground === undefined ? {} : { startBackground: opts.startBackground }),
        ...(opts.graceMs === undefined ? {} : { graceMs: opts.graceMs }),
      })
    const until = async (cond: () => boolean): Promise<void> => {
      for (let i = 0; i < 200 && !cond(); i++) await turn()
      expect(cond()).toBe(true)
    }
    /** Every job the engines of one role received, in order. */
    const jobsOf = (role: 'interactive' | 'background'): ScriptedJob[] => executors.filter((_, i) => roles[i] === role).flatMap((e) => e.jobs)
    /** Every job id whose cancel flag the engines of one role saw raised, in order. */
    const abortsOf = (role: 'interactive' | 'background'): number[] => executors.filter((_, i) => roles[i] === role).flatMap((e) => e.aborts)
    return { executors, forks, logs, start, until, jobsOf, abortsOf }
  }
  const req = { input: INPUT, settings }

  it('no answer in time: TIMEOUT, and the host is told to stop the request', async () => {
    const s = scripted({ timeoutMs: 40 })
    const host = await s.start()
    const r = outcome(host.computeChart(req))
    await s.until(() => (s.executors[0]?.jobs.length ?? 0) === 1)
    const res = await r
    expect(res).toEqual({ ok: false, code: 'TIMEOUT', message: 'The calculation did not finish within 0.04 s' })
    const proc = s.forks.procs[0] as MemoryHostProcess
    await s.until(() => proc.received.some((m) => m.type === 'cancel'))
    expect(proc.received.filter((m) => m.type === 'cancel')).toEqual([{ type: 'cancel', id: 1 }])
    await s.until(() => s.executors[0]?.aborts.length === 1) // the supervisor raised the running job's flag
    await host.dispose()
  })

  /** Only the timers are fake (main's answer timeouts and start timeout, the supervisor's grace period); messages still
   * cross the in-memory process one setImmediate later, so the hosts run as usual between two clock advances. */
  async function onFakeClock(body: () => Promise<void>): Promise<void> {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      await body()
    } finally {
      vi.useRealTimers()
    }
  }

  /** Transit ledgers on host B, for the fake-clock tests (`settled` names each tracked request once it has settled). */
  function ledgers(s: ReturnType<typeof scripted>) {
    const span = (years: number, coalesceKey?: string): Parameters<EngineHost['transitLedger']>[0] => ({
      input: INPUT,
      settings,
      startJdUt: J2000,
      endJdUt: J2000 + years * 365.25,
      ...(coalesceKey === undefined ? {} : { coalesceKey }),
    })
    const settled = new Set<string>()
    const track = async (name: string, p: Promise<unknown>): Promise<Awaited<ReturnType<typeof outcome>>> => {
      const o = await outcome(p)
      settled.add(name)
      return o
    }
    /** Host B's latest process. */
    const proc = (): MemoryHostProcess => s.forks.of('background').at(-1) as MemoryHostProcess
    /** Advances the fake clock, then lets the messages it caused cross. */
    const advance = async (ms: number): Promise<void> => {
      await vi.advanceTimersByTimeAsync(ms)
      await turn()
    }
    return { span, settled, track, proc, advance, jobs: (): ScriptedJob[] => s.jobsOf('background'), aborts: (): number[] => s.abortsOf('background') }
  }

  it('ruling 10: a ledger longer than two years waits 120 s and a shorter one 30 s, each counted from when host B starts it, so a ledger queued behind a long one is not timed out by the wait (fake clock)', async () => {
    // The app's own timeouts (HOST_TIMEOUT_MS, LONG_LEDGER_TIMEOUT_MS) and ANSWER_TIMEOUT_FROM.background = 'started'.
    await onFakeClock(async () => {
      const s = scripted()
      const host = await s.start()
      const l = ledgers(s)
      const long = l.track('long', host.transitLedger(l.span(80)))
      await s.until(() => l.jobs().length === 1)
      const short = l.track('short', host.transitLedger(l.span(1)))
      await s.until(() => l.proc().server?.queued === 1) // received, and waiting in host B behind the long one
      // 119 s after both were accepted, neither has timed out. Counted from acceptance, the short one would have at 30 s.
      await l.advance(LONG_LEDGER_TIMEOUT_MS - 1_000)
      expect(l.settled).toEqual(new Set())
      expect(l.jobs()).toHaveLength(1) // the short one has not started
      expect(l.aborts()).toEqual([])
      l.jobs()[0]?.resolveValue({ events: 'eighty years' })
      expect(await long).toEqual({ ok: true, value: { events: 'eighty years' } })
      // Host B starts the short one now, and its 30 s start now.
      await s.until(() => l.jobs().length === 2)
      await l.advance(HOST_TIMEOUT_MS.background - 1)
      expect(l.settled.has('short')).toBe(false)
      l.jobs()[1]?.resolveValue({ events: 'one year' })
      expect(await short).toEqual({ ok: true, value: { events: 'one year' } })
      expect(l.jobs().map((j) => j.job.id)).toEqual([1, 2])
      expect(l.aborts()).toEqual([])
      expect(s.forks.of('background')).toHaveLength(1)
      await host.dispose()
    })
  })

  it('ruling 10: a request that runs past its own limit still times out at that limit, counted from its start, and host B is told to stop it; the request behind it then gets its own full limit (fake clock)', async () => {
    await onFakeClock(async () => {
      const s = scripted()
      const host = await s.start()
      const l = ledgers(s)
      const long = l.track('long', host.transitLedger(l.span(3)))
      await s.until(() => l.jobs().length === 1)
      const short = l.track('short', host.transitLedger(l.span(1)))
      await s.until(() => l.proc().server?.queued === 1)
      await l.advance(LONG_LEDGER_TIMEOUT_MS - 1)
      expect(l.settled).toEqual(new Set())
      await l.advance(1)
      expect(await long).toEqual({ ok: false, code: 'TIMEOUT', message: 'The calculation did not finish within 120 s' })
      expect(l.settled).toEqual(new Set(['long']))
      await s.until(() => l.aborts().length === 1) // the cancel reached host B, whose supervisor raised the job's flag
      l.jobs()[0]?.resolveError('CANCELLED', 'The transit computation was cancelled') // the engine stops on it
      await s.until(() => l.jobs().length === 2)
      // The short one counts from the long one's timeout. It hangs as well: at its 30 s, TIMEOUT, and its flag is raised.
      await l.advance(HOST_TIMEOUT_MS.background - 1)
      expect(l.settled.has('short')).toBe(false)
      await l.advance(1)
      expect(await short).toEqual({ ok: false, code: 'TIMEOUT', message: 'The calculation did not finish within 30 s' })
      await s.until(() => l.aborts().length === 2)
      expect(l.proc().received.filter((m) => m.type === 'cancel')).toEqual([
        { type: 'cancel', id: 1 },
        { type: 'cancel', id: 2 },
      ])
      l.jobs()[1]?.resolveError('CANCELLED', 'The transit computation was cancelled')
      await l.advance(ABORT_GRACE_MS) // host B answered each cancel at once: nothing to restart
      expect(s.forks.of('background')).toHaveLength(1)
      expect(s.logs.filter((m) => m.includes('restarting'))).toEqual([])
      await host.dispose()
    })
  })

  it('ruling 10: a newer ledger with the same coalesceKey still cancels a long one at once, whatever its timeout; the ledger queued behind it then starts counting (fake clock)', async () => {
    await onFakeClock(async () => {
      const s = scripted()
      const host = await s.start()
      const l = ledgers(s)
      const first = l.track('first', host.transitLedger(l.span(80, 'ledger')))
      await s.until(() => l.jobs().length === 1)
      const other = l.track('other', host.transitLedger(l.span(1))) // no key: it waits behind the first
      await s.until(() => l.proc().server?.queued === 1)
      await l.advance(45_000) // past 30 s: counted from acceptance, `other` would have timed out
      expect(l.settled).toEqual(new Set())
      const second = l.track('second', host.transitLedger(l.span(40, 'ledger')))
      expect(await first).toEqual({ ok: false, code: 'CANCELLED', message: HOST_MESSAGES.superseded })
      await s.until(() => l.aborts().length === 1) // its flag is raised
      l.jobs()[0]?.resolveError('CANCELLED', 'The transit computation was cancelled')
      // Host B runs `other` next (arrival order), then `second`; each counts from its own start.
      await s.until(() => l.jobs().length === 2)
      expect(l.jobs()[1]?.job.id).toBe(2)
      await l.advance(HOST_TIMEOUT_MS.background - 1)
      expect(l.settled.has('other')).toBe(false)
      l.jobs()[1]?.resolveValue({ events: 'one year' })
      expect(await other).toEqual({ ok: true, value: { events: 'one year' } })
      await s.until(() => l.jobs().length === 3)
      expect((l.jobs()[2]?.job.arg as { endJdUt: number }).endJdUt).toBe(J2000 + 40 * 365.25)
      await l.advance(LONG_LEDGER_TIMEOUT_MS - 1) // 150 s after it was accepted: its 120 s count from its start
      expect(l.settled.has('second')).toBe(false)
      l.jobs()[2]?.resolveValue({ events: 'forty years' })
      expect(await second).toEqual({ ok: true, value: { events: 'forty years' } })
      expect(s.forks.of('background')).toHaveLength(1) // nothing was restarted (no stuck report, no silent host)
      await host.dispose()
    })
  })

  it('ruling 10 on host B: the wait for the host to start is not counted, and a request sent again after a crash counts from zero on the new host (fake clock)', async () => {
    await onFakeClock(async () => {
      const opens: (() => void)[] = [] // host B's engine is ready when the test opens its gate
      const s = scripted({ beforeReady: (role) => (role === 'background' ? new Promise<void>((r) => opens.push(r)) : Promise.resolve()) })
      const host = await s.start()
      const l = ledgers(s)
      const ledger = l.track('ledger', host.transitLedger(l.span(1)))
      await s.until(() => opens.length === 1) // host B is starting (its start timeout is 20 s)
      await l.advance(19_000)
      opens[0]?.()
      await s.until(() => l.jobs().length === 1)
      await l.advance(HOST_TIMEOUT_MS.background - 1) // 49 s after it was accepted, 1 ms short of 30 s since host B started it
      expect(l.settled).toEqual(new Set())
      l.proc().exit(139) // host B crashes while it runs: the request is sent again, once, to a new host
      await s.until(() => opens.length === 2)
      await l.advance(5_000) // the new host starting: not counted either
      opens[1]?.()
      await s.until(() => l.jobs().length === 2)
      expect(l.jobs()[1]?.job).toEqual(l.jobs()[0]?.job)
      await l.advance(HOST_TIMEOUT_MS.background - 1)
      expect(l.settled).toEqual(new Set())
      await l.advance(1) // it hangs on the new host too: 30 s after that host started it
      expect(await ledger).toEqual({ ok: false, code: 'TIMEOUT', message: 'The calculation did not finish within 30 s' })
      await s.until(() => l.aborts().length === 1)
      l.jobs()[1]?.resolveError('CANCELLED', 'The transit computation was cancelled')
      expect(s.forks.of('background')).toHaveLength(2)
      await host.dispose()
    })
  })

  // protocol ANSWER_TIMEOUT_FROM: "A request that goes back unsent (a crash, a restart) stops counting". Main restarts
  // host B when its engine does not stop a cancelled job (`stuck`, reported by host B's supervisor after the grace
  // period) or when host B sends nothing at all within the grace period after a timeout (main's own liveness timer).
  for (const cause of ['stuck', 'silent'] as const) {
    it(`ruling 10 on host B: a request held by a host restarted because ${cause === 'stuck' ? 'its engine did not stop a timed-out ledger (stuck)' : 'it sent nothing within the grace period after a timeout'} counts from zero on the new host (fake clock)`, async () => {
      await onFakeClock(async () => {
        const s = scripted()
        const host = await s.start()
        const l = ledgers(s)
        const long = l.track('long', host.transitLedger(l.span(80)))
        await s.until(() => l.jobs().length === 1)
        const short = l.track('short', host.transitLedger(l.span(1)))
        await s.until(() => l.proc().server?.queued === 1)
        const first = l.proc()
        if (cause === 'silent') first.freeze() // host B hangs whole: it reads nothing and sends nothing
        await l.advance(LONG_LEDGER_TIMEOUT_MS)
        expect(await long).toEqual({ ok: false, code: 'TIMEOUT', message: 'The calculation did not finish within 120 s' })
        // The short ledger is now the oldest request sent to host B, so main starts its count (up to the grace period
        // before host B could start it). Under `stuck` host B's supervisor raised the long job's flag and answered the
        // cancel at once; the engine ignores the flag. Under `silent` the cancel never arrives.
        if (cause === 'stuck') await s.until(() => l.aborts().length === 1)
        expect(l.aborts()).toEqual(cause === 'stuck' ? [1] : [])
        expect(first.received.filter((m) => m.type === 'cancel')).toEqual([{ type: 'cancel', id: 1 }])
        await l.advance(ABORT_GRACE_MS - 1)
        expect(s.forks.of('background')).toHaveLength(1)
        expect(l.settled.has('short')).toBe(false)
        await l.advance(1) // the `stuck` report, or main's liveness timer: host B is stopped and started again
        await s.until(() => l.jobs().length === 2)
        expect(first.alive).toBe(false)
        expect(s.forks.of('background')).toHaveLength(2)
        expect(s.logs).toContain(
          cause === 'stuck'
            ? `[engine-host] the background calculation engine did not stop a cancelled transitLedger within ${ABORT_GRACE_MS} ms; restarting it`
            : `[engine-host] the background calculation engine has not answered for ${ABORT_GRACE_MS / 1000} s since a calculation timed out; restarting it`,
        )
        // Only the request the old host held goes to the new one, with its own id and window.
        expect(l.proc().received.filter((m) => m.type === 'request').map((m) => (m.type === 'request' ? m.id : null))).toEqual([2])
        expect((l.jobs()[1]?.job.arg as { endJdUt: number }).endJdUt).toBe(J2000 + 365.25)
        // It counted ABORT_GRACE_MS on the old host; the new host gives it a full 30 s from when it starts it.
        await l.advance(HOST_TIMEOUT_MS.background - 1)
        expect(l.settled.has('short')).toBe(false)
        await l.advance(1)
        expect(await short).toEqual({ ok: false, code: 'TIMEOUT', message: 'The calculation did not finish within 30 s' })
        await s.until(() => l.aborts().length === (cause === 'stuck' ? 2 : 1)) // the new host raised its flag
        l.jobs()[1]?.resolveError('CANCELLED', 'The transit computation was cancelled')
        expect(s.forks.of('background')).toHaveLength(2)
        await host.dispose()
      })
    })
  }

  it('host A keeps counting from acceptance (ANSWER_TIMEOUT_FROM.interactive): a request queued behind a hung one times out 5 s after it was accepted (fake clock)', async () => {
    await onFakeClock(async () => {
      const s = scripted()
      const host = await s.start()
      const jobs = (): ScriptedJob[] => s.jobsOf('interactive')
      const first = outcome(host.computeChart(req))
      await s.until(() => jobs().length === 1)
      await vi.advanceTimersByTimeAsync(1_000)
      let secondSettled = false
      const second = outcome(host.resolveTime(req)).finally(() => (secondSettled = true)) // accepted at 1 s, behind the first
      await s.until(() => (s.forks.procs[0] as MemoryHostProcess).server?.queued === 1)
      await vi.advanceTimersByTimeAsync(HOST_TIMEOUT_MS.interactive - 1_000)
      expect(await first).toEqual({ ok: false, code: 'TIMEOUT', message: 'The calculation did not finish within 5 s' })
      await s.until(() => s.abortsOf('interactive').length === 1)
      jobs()[0]?.resolveError('CANCELLED', 'stopped') // the engine stops; host A starts the second, which hangs
      await s.until(() => jobs().length === 2)
      await vi.advanceTimersByTimeAsync(999)
      await turn()
      expect(secondSettled).toBe(false)
      await vi.advanceTimersByTimeAsync(1) // 6 s: 5 s after it was accepted, 1 s after host A started it
      expect(await second).toEqual({ ok: false, code: 'TIMEOUT', message: 'The calculation did not finish within 5 s' })
      await s.until(() => s.abortsOf('interactive').length === 2)
      jobs()[1]?.resolveError('CANCELLED', 'stopped')
      await host.dispose()
    })
  })

  it('a long ledger’s timeout can be shortened like the others (longLedgerTimeoutMs), and is reported in its own seconds', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const s = scripted({ timeoutMs: 40, longLedgerTimeoutMs: 90 })
      const host = await s.start()
      const long = outcome(host.transitLedger({ input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + 3 * 365.25 }))
      await s.until(() => s.jobsOf('background').length === 1)
      await vi.advanceTimersByTimeAsync(89)
      const short = outcome(host.transitLedger({ input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + 365.25 }))
      await vi.advanceTimersByTimeAsync(1)
      expect(await long).toEqual({ ok: false, code: 'TIMEOUT', message: 'The calculation did not finish within 0.09 s' })
      await vi.advanceTimersByTimeAsync(40)
      expect(await short).toEqual({ ok: false, code: 'TIMEOUT', message: 'The calculation did not finish within 0.04 s' })
      await host.dispose()
    } finally {
      vi.useRealTimers()
    }
  })

  it('after a crash, the unanswered request is replayed once on a new host and succeeds', async () => {
    const s = scripted()
    const host = await s.start()
    const r = outcome(host.resolveTime(req))
    await s.until(() => (s.executors[0]?.jobs.length ?? 0) === 1)
    ;(s.forks.procs[0] as MemoryHostProcess).exit(139) // e.g. a native crash
    await s.until(() => (s.executors[1]?.jobs.length ?? 0) === 1)
    expect(s.forks.of('interactive')).toHaveLength(2)
    expect(s.executors[1]?.jobs[0]?.job).toEqual(s.executors[0]?.jobs[0]?.job) // same id, channel and request
    s.executors[1]?.jobs[0]?.resolveValue({ status: 'ok' })
    expect(await r).toEqual({ ok: true, value: { status: 'ok' } })
    expect(host.versions().sweVersion).toBe('swe-2') // from the new handshake
    expect(s.logs.join('\n')).toMatch(/the interactive calculation engine stopped unexpectedly \(exit code 139\); restarting it/)
    await host.dispose()
  })

  it('a request in flight during a second crash fails ENGINE_UNAVAILABLE; other requests and the host carry on', async () => {
    const s = scripted()
    const host = await s.start()
    const r = outcome(host.computeChart(req))
    await s.until(() => (s.executors[0]?.jobs.length ?? 0) === 1)
    ;(s.forks.procs[0] as MemoryHostProcess).exit(1)
    await s.until(() => (s.executors[1]?.jobs.length ?? 0) === 1)
    ;(s.forks.procs[1] as MemoryHostProcess).exit(1)
    expect(await r).toEqual({ ok: false, code: 'ENGINE_UNAVAILABLE', message: 'The calculation engine stopped twice during this calculation' })
    await s.until(() => s.executors.length === 3) // restarted again, ready for the next request
    const next = outcome(host.computeChart(req))
    await s.until(() => (s.executors[2]?.jobs.length ?? 0) === 1)
    s.executors[2]?.jobs[0]?.resolveValue('chart')
    expect(await next).toEqual({ ok: true, value: 'chart' })
    await host.dispose()
  })

  it('a background host that crashes while idle is restarted on its next request only', async () => {
    const s = scripted()
    const host = await s.start()
    const first = outcome(host.transitLedger({ input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + 30 }))
    await s.until(() => s.forks.of('background').length === 1 && (s.executors[1]?.jobs.length ?? 0) === 1)
    s.executors[1]?.jobs[0]?.resolveValue('ledger')
    expect(await first).toEqual({ ok: true, value: 'ledger' })
    ;(s.forks.of('background')[0] as MemoryHostProcess).exit(1)
    await turn(10)
    expect(s.forks.of('background')).toHaveLength(1)
    expect(s.logs).toContain('[engine-host] the background calculation engine stopped unexpectedly (exit code 1); it restarts on the next request')
    const second = outcome(host.transitLedger({ input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + 30 }))
    await s.until(() => s.forks.of('background').length === 2 && (s.executors[2]?.jobs.length ?? 0) === 1)
    s.executors[2]?.jobs[0]?.resolveValue('ledger 2')
    expect(await second).toEqual({ ok: true, value: 'ledger 2' })
    await host.dispose()
  })

  it('host B exits after its idle time without a request (not a crash) and starts again on the next one; host A stays', async () => {
    expect(HOST_IDLE_EXIT_MS).toEqual({ interactive: null, background: 60_000 })
    const s = scripted({ idleExitMs: { background: 100 } })
    const host = await s.start()
    const ledger = (): Promise<unknown> => host.transitLedger({ input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + 30 })
    const bgJobs = (): ScriptedJob[] => s.jobsOf('background')
    const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
    const first = outcome(ledger())
    await s.until(() => bgJobs().length === 1)
    await sleep(150) // a request in flight keeps it alive past its idle time
    expect((s.forks.of('background')[0] as MemoryHostProcess).alive).toBe(true)
    bgJobs()[0]?.resolveValue('ledger 1')
    expect(await first).toEqual({ ok: true, value: 'ledger 1' })
    await sleep(60)
    const second = outcome(ledger()) // within the idle time: the same process, and the countdown starts over
    await s.until(() => bgJobs().length === 2)
    bgJobs()[1]?.resolveValue('ledger 2')
    expect(await second).toEqual({ ok: true, value: 'ledger 2' })
    expect(s.forks.of('background')).toHaveLength(1)
    await sleep(50)
    expect((s.forks.of('background')[0] as MemoryHostProcess).alive).toBe(true) // 110 ms since the first answer, 50 since the last
    await sleep(120)
    expect((s.forks.of('background')[0] as MemoryHostProcess).alive).toBe(false)
    await turn(10)
    expect(s.forks.of('background')).toHaveLength(1) // not restarted: an idle exit is not a crash
    expect(s.logs).toEqual(['[engine-host] the background calculation engine had no request for 0.1 s; it stops, and starts again on the next request'])
    const third = outcome(ledger())
    await s.until(() => s.forks.of('background').length === 2 && bgJobs().length === 3)
    bgJobs()[2]?.resolveValue('ledger 3')
    expect(await third).toEqual({ ok: true, value: 'ledger 3' })
    expect(s.forks.of('interactive')).toHaveLength(1)
    expect((s.forks.of('interactive')[0] as MemoryHostProcess).alive).toBe(true) // A never idles out
    await host.dispose()
    expect(s.forks.procs.every((p) => !p.alive)).toBe(true)
  })

  it('startBackground (smoke runs): both hosts start at once and the start waits for both; a failing host B fails the start', async () => {
    const s = scripted({ startBackground: true })
    const host = await s.start()
    expect(s.forks.procs.map((p) => p.role)).toEqual(['interactive', 'background'])
    expect(s.forks.procs.every((p) => p.received[0]?.type === 'init')).toBe(true)
    const ledger = outcome(host.transitLedger({ input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + 30 }))
    await s.until(() => s.jobsOf('background').length === 1)
    s.jobsOf('background')[0]?.resolveValue('ledger')
    expect(await ledger).toEqual({ ok: true, value: 'ledger' })
    expect(s.forks.procs).toHaveLength(2) // B was not started a second time
    await host.dispose()

    const forks = memoryFork(async (role) =>
      role === 'background' ? Promise.reject(new EphemerisError('EPHEMERIS_FILE', 'Swiss Ephemeris files not usable at /b')) : { executor: scriptedExecutor(), versions: TEST_VERSIONS },
    )
    const r = await outcome(startUtilityEngineHost({ fork: forks.fork, ephePath: EPHE, appVersion: APP, log: SILENT, startBackground: true }))
    expect(r).toEqual({ ok: false, code: 'EPHEMERIS_FILE', message: 'Swiss Ephemeris files not usable at /b' })
    expect(forks.procs.map((p) => [p.role, p.alive])).toEqual([
      ['interactive', false],
      ['background', false],
    ])
  })

  it('a stuck host (a cancelled job that would not stop) is restarted; the requests it held are answered by the new one', async () => {
    const s = scripted()
    const host = await s.start()
    const first = outcome(host.computeChart({ ...req, coalesceKey: 'k' }))
    await s.until(() => (s.executors[0]?.jobs.length ?? 0) === 1)
    const second = outcome(host.computeChart({ ...req, coalesceKey: 'k' })) // overtakes the first, which never stops
    const third = outcome(host.resolveTime(req)) // queued behind it
    expect(await first).toMatchObject({ ok: false, code: 'CANCELLED' })
    ;(s.forks.procs[0] as MemoryHostProcess).emit('message', { type: 'stuck', id: 1, channel: 'computeChart', graceMs: 1000 })
    await s.until(() => s.forks.procs.length === 2 && (s.executors[1]?.jobs.length ?? 0) === 1)
    expect((s.forks.procs[0] as MemoryHostProcess).alive).toBe(false)
    expect(s.logs).toContain('[engine-host] the interactive calculation engine did not stop a cancelled computeChart within 1000 ms; restarting it')
    expect(s.executors[1]?.jobs.map((j) => j.job.id)).toEqual([2])
    s.executors[1]?.jobs[0]?.resolveValue('chart 2')
    await s.until(() => (s.executors[1]?.jobs.length ?? 0) === 2)
    s.executors[1]?.jobs[1]?.resolveValue({ status: 'ok' })
    expect(await second).toEqual({ ok: true, value: 'chart 2' })
    expect(await third).toEqual({ ok: true, value: { status: 'ok' } })
    // Not charged a replay: a crash now still gives each request its one replay.
    const fourth = outcome(host.computeChart(req))
    await s.until(() => (s.executors[1]?.jobs.length ?? 0) === 3)
    ;(s.forks.procs[1] as MemoryHostProcess).exit(1)
    await s.until(() => (s.executors[2]?.jobs.length ?? 0) === 1)
    s.executors[2]?.jobs[0]?.resolveValue('chart 4')
    expect(await fourth).toEqual({ ok: true, value: 'chart 4' })
    await host.dispose()
  })

  it('a host silent after a timeout (its engine shares the supervisor\'s thread and never returns) is restarted after the grace period', async () => {
    const s = scripted({ timeoutMs: 40, graceMs: 30, sharesHostThread: true })
    const host = await s.start()
    const first = outcome(host.computeChart(req))
    await s.until(() => (s.executors[0]?.jobs.length ?? 0) === 1)
    const stuck = s.forks.procs[0] as MemoryHostProcess
    stuck.freeze() // the job never returns: the host reads and sends nothing
    expect(await first).toEqual({ ok: false, code: 'TIMEOUT', message: 'The calculation did not finish within 0.04 s' })
    expect(s.forks.procs).toHaveLength(1) // not yet: the host has the grace period to answer
    for (let i = 0; i < 400 && s.forks.procs.length < 2; i++) await new Promise((r) => setTimeout(r, 5)) // timers, not turns
    expect(s.forks.procs).toHaveLength(2)
    expect(stuck.alive).toBe(false)
    expect(stuck.received.filter((m) => m.type === 'cancel')).toEqual([{ type: 'cancel', id: 1 }])
    expect(s.logs).toContain('[engine-host] the interactive calculation engine has not answered for 0.03 s since a calculation timed out; restarting it')
    const next = outcome(host.resolveTime(req))
    await s.until(() => (s.executors[1]?.jobs.length ?? 0) === 1)
    s.executors[1]?.jobs[0]?.resolveValue({ status: 'ok' })
    expect(await next).toEqual({ ok: true, value: { status: 'ok' } })
    expect(s.forks.procs).toHaveLength(2)
    await host.dispose()
  })

  it('a host that answers within the grace period after a timeout (a late result, or CANCELLED from a free supervisor) is not restarted', async () => {
    // Host A: the engine returns late; its result is the sign of life (main drops it: the request timed out).
    const a = scripted({ timeoutMs: 40, graceMs: 60, sharesHostThread: true })
    const hostA = await a.start()
    const late = outcome(hostA.computeChart(req))
    await a.until(() => (a.executors[0]?.jobs.length ?? 0) === 1)
    const procA = a.forks.procs[0] as MemoryHostProcess
    procA.freeze()
    expect(await late).toMatchObject({ ok: false, code: 'TIMEOUT' })
    a.executors[0]?.jobs[0]?.resolveValue('late chart')
    procA.thaw()
    await new Promise((r) => setTimeout(r, 120)) // past the grace period
    expect(a.forks.procs).toHaveLength(1)
    expect(procA.alive).toBe(true)
    expect(a.logs.filter((l) => l.includes('has not answered'))).toEqual([])
    const after = outcome(hostA.resolveTime(req))
    await a.until(() => (a.executors[0]?.jobs.length ?? 0) === 2)
    a.executors[0]?.jobs[1]?.resolveValue({ status: 'ok' })
    expect(await after).toEqual({ ok: true, value: { status: 'ok' } })
    await hostA.dispose()
    // Host B: the supervisor answers the cancel at once; its engine stops within the grace period.
    const b = scripted({ timeoutMs: 40, graceMs: 60 })
    const hostB = await b.start()
    const ledger = outcome(hostB.transitLedger({ input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + 365 }))
    await b.until(() => b.jobsOf('background').length === 1)
    expect(await ledger).toMatchObject({ ok: false, code: 'TIMEOUT' })
    await b.until(() => b.executors[1]?.aborts.length === 1)
    b.jobsOf('background')[0]?.resolveError('CANCELLED', 'The transit computation was cancelled')
    await new Promise((r) => setTimeout(r, 120))
    expect(b.forks.of('background')).toHaveLength(1)
    expect(b.logs.filter((l) => l.includes('has not answered') || l.includes('did not stop'))).toEqual([])
    await hostB.dispose()
  })

  it('coalescing end to end: overtaken requests answer CANCELLED, the newest answers, nothing arrives out of order', async () => {
    const s = scripted()
    const host = await s.start()
    const scrub = (minute: number): Promise<unknown> => host.computeChart({ input: { ...INPUT, dateTime: { ...INPUT.dateTime, minute } }, settings, coalesceKey: 'transit-scrub' })
    const order: string[] = []
    const track = (name: string, p: Promise<unknown>): Promise<unknown> =>
      p.then(
        (v) => (order.push(`${name}:ok`), v),
        (e: unknown) => (order.push(`${name}:${(e as { code?: string }).code}`), undefined),
      )
    const a = track('a', scrub(1))
    await s.until(() => (s.executors[0]?.jobs.length ?? 0) === 1) // a is running
    const b = track('b', scrub(2))
    const c = track('c', scrub(3))
    await Promise.all([a, b])
    expect(order).toEqual(['a:CANCELLED', 'b:CANCELLED'])
    s.executors[0]?.jobs[0]?.resolveValue('chart a (stale)')
    await s.until(() => (s.executors[0]?.jobs.length ?? 0) === 2)
    expect((s.executors[0]?.jobs[1]?.job.arg as { input: ChartInput }).input.dateTime.minute).toBe(3)
    s.executors[0]?.jobs[1]?.resolveValue('chart c')
    expect(await c).toBe('chart c')
    expect(order).toEqual(['a:CANCELLED', 'b:CANCELLED', 'c:ok'])
    await host.dispose()
  })

  it('start-up: init-failed rejects with the engine error (EPHEMERIS_FILE) and stops the process', async () => {
    const forks = memoryFork(async () => Promise.reject(new EphemerisError('EPHEMERIS_FILE', 'Swiss Ephemeris files not usable at /gone: sepl_18.se1 not found')))
    const r = await outcome(startUtilityEngineHost({ fork: forks.fork, ephePath: '/gone', appVersion: APP, log: SILENT }))
    expect(r).toEqual({ ok: false, code: 'EPHEMERIS_FILE', message: 'Swiss Ephemeris files not usable at /gone: sepl_18.se1 not found' })
    let err: unknown
    await startUtilityEngineHost({ fork: forks.fork, ephePath: '/gone', appVersion: APP, log: SILENT }).catch((e: unknown) => (err = e))
    expect(toErrorInfo(err)).toEqual({ code: 'EPHEMERIS_FILE', message: 'Swiss Ephemeris files not usable at /gone: sepl_18.se1 not found' })
    expect(forks.procs.every((p) => !p.alive)).toBe(true)
  })

  it('start-up: a host that exits before it is ready, or never answers, is ENGINE_UNAVAILABLE', async () => {
    const never = (): Promise<{ executor: Executor; versions: EngineVersions }> => new Promise(() => undefined)
    const forks = memoryFork(never)
    const started = outcome(startUtilityEngineHost({ fork: forks.fork, ephePath: EPHE, appVersion: APP, log: SILENT }))
    await turn()
    ;(forks.procs[0] as MemoryHostProcess).exit(5)
    expect(await started).toEqual({ ok: false, code: 'ENGINE_UNAVAILABLE', message: 'The interactive calculation engine stopped (exit code 5) before it was ready' })
    const forks2 = memoryFork(never)
    const timedOut = await outcome(startUtilityEngineHost({ fork: forks2.fork, ephePath: EPHE, appVersion: APP, log: SILENT, startTimeoutMs: 30 }))
    expect(timedOut).toEqual({ ok: false, code: 'ENGINE_UNAVAILABLE', message: 'The interactive calculation engine did not start within 0.03 s' })
    expect(forks2.procs.every((p) => !p.alive)).toBe(true)
  })

  it('app quit (onQuit): the hosts shut down for good; their exits are not crashes, nothing restarts', async () => {
    const logs: string[] = []
    const quit: { stop?: () => void } = {}
    const forks = memoryFork(async () => ({ executor: scriptedExecutor(), versions: TEST_VERSIONS }))
    const host = await startUtilityEngineHost({
      fork: forks.fork,
      ephePath: EPHE,
      appVersion: APP,
      log: { info: (m) => logs.push(m), error: (m) => logs.push(m) },
      onQuit: (s) => (quit.stop = s),
    })
    const waiting = outcome(host.resolveTime({ input: INPUT, settings }))
    await turn()
    expect(quit.stop).toBeTypeOf('function')
    quit.stop?.()
    expect(await waiting).toEqual({ ok: false, code: 'CANCELLED', message: HOST_MESSAGES.disposed })
    for (const p of forks.procs) p.exit(0) // what Electron does to utility processes at quit (already stopped here)
    await turn(10)
    expect(forks.procs).toHaveLength(1)
    expect(forks.procs.every((p) => !p.alive)).toBe(true)
    expect(logs).toEqual([])
    expect(await outcome(host.computeChart({ input: INPUT, settings }))).toEqual({ ok: false, code: 'CANCELLED', message: HOST_MESSAGES.disposed })
  })

  it('app quit before host A is ready: the start stays unsettled (nothing to report) and the process is stopped', async () => {
    const quit: { stop?: () => void } = {}
    const forks = memoryFork(() => new Promise<never>(() => undefined)) // never ready
    let settled = false
    void startUtilityEngineHost({ fork: forks.fork, ephePath: EPHE, appVersion: APP, log: SILENT, onQuit: (s) => (quit.stop = s), startTimeoutMs: 40 }).then(
      () => (settled = true),
      () => (settled = true),
    )
    await turn()
    expect(quit.stop).toBeTypeOf('function')
    quit.stop?.()
    await new Promise((r) => setTimeout(r, 80)) // past the start timeout
    expect(settled).toBe(false)
    expect(forks.procs.every((p) => !p.alive)).toBe(true)
  })

  it('dispose: waiting requests answer CANCELLED, the processes stop, later requests are refused', async () => {
    const s = scripted()
    const host = await s.start()
    const r = outcome(host.computeChart(req))
    await s.until(() => (s.executors[0]?.jobs.length ?? 0) === 1)
    await host.dispose()
    expect(await r).toEqual({ ok: false, code: 'CANCELLED', message: HOST_MESSAGES.disposed })
    expect(await outcome(host.computeChart(req))).toEqual({ ok: false, code: 'CANCELLED', message: HOST_MESSAGES.disposed })
    expect(s.forks.procs.every((p) => !p.alive)).toBe(true)
    await turn(5)
    expect(s.forks.procs).toHaveLength(1) // not restarted
  })

  it("the host's output reaches main's log line by line, prefixed with its role (stderr as errors)", async () => {
    const info: string[] = []
    const errors: string[] = []
    const forks = memoryFork(async () => ({ executor: scriptedExecutor(), versions: TEST_VERSIONS }))
    const host = await startUtilityEngineHost({ fork: forks.fork, ephePath: EPHE, appVersion: APP, log: { info: (m) => info.push(m), error: (m) => errors.push(m) } })
    const p = forks.procs[0] as MemoryHostProcess
    p.stdout.write('first li')
    p.stdout.write('ne\nsecond line\n\n')
    p.stderr.write('a warning\n')
    p.stderr.end('no newline at the end')
    await turn(5)
    expect(info).toEqual(['[engine-host:interactive] first line', '[engine-host:interactive] second line'])
    expect(errors).toEqual(['[engine-host:interactive] a warning', '[engine-host:interactive] no newline at the end'])
    await host.dispose()
  })

  it('a malformed message from the host is logged and ignored', async () => {
    const s = scripted()
    const host = await s.start()
    ;(s.forks.procs[0] as MemoryHostProcess).emit('message', { type: 'response', id: 'x' })
    expect(s.logs).toContain('[engine-host] the interactive calculation engine sent an unreadable message')
    await host.dispose()
  })

  it('startEngineHost picks the utility hosts in any Electron main process, smoke runs included; in-process only outside Electron or when asked', () => {
    expect(utilityHostsAvailable()).toBe(false) // vitest: no Electron main process
    expect(utilityHostsAvailable({}, false)).toBe(false)
    expect(utilityHostsAvailable({ JYOTISH_ENGINE_HOST: 'utility' }, false)).toBe(false) // nothing to fork with
    expect(utilityHostsAvailable({}, true)).toBe(true) // the app
    expect(utilityHostsAvailable({ JYOTISH_E2E: '1' }, true)).toBe(true)
    expect(utilityHostsAvailable({ JYOTISH_E2E: '1', JYOTISH_ENGINE_HOST: 'utility' }, true)).toBe(true)
    // check:packaged's smoke run (JYOTISH_SMOKE=1) is the release gate's only launch of the fused bundle: it must run
    // the utility hosts, or a broken host would pass the gate and fail every user at start-up.
    expect(utilityHostsAvailable({ JYOTISH_SMOKE: '1' }, true)).toBe(true)
    expect(utilityHostsAvailable({ JYOTISH_SMOKE: '1', JYOTISH_ENGINE_HOST: 'utility' }, true)).toBe(true)
    expect(utilityHostsAvailable({ JYOTISH_ENGINE_HOST: 'in-process' }, true)).toBe(false)
    expect(utilityHostsAvailable({ JYOTISH_SMOKE: '1', JYOTISH_ENGINE_HOST: 'in-process' }, true)).toBe(false)
  })

  it("main's static module graph never reaches the engine: main/index.ts loads neither sweph nor src/engine beyond settings", () => {
    // The import graph of the sources, as the bundler sees it (static `import … from` / `export … from`, type-only
    // imports excluded; dynamic import() is not an edge: the in-process host is loaded on demand).
    const root = resolve('src')
    const edge = /^\s*(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/gm
    const resolveSpec = (from: string, spec: string): string | null => {
      const base = spec.startsWith('@engine/') ? join(root, 'engine', spec.slice(8)) : spec.startsWith('@shared/') ? join(root, 'shared', spec.slice(8)) : spec.startsWith('.') ? resolve(dirname(from), spec) : null
      if (base === null) return null // a package or node: builtin
      for (const f of [`${base}.ts`, join(base, 'index.ts'), base]) if (existsSync(f) && f.endsWith('.ts')) return f
      throw new Error(`unresolved import ${spec} in ${from}`)
    }
    const packages = new Set<string>()
    const seen = new Set<string>()
    const walk = (file: string): void => {
      if (seen.has(file)) return
      seen.add(file)
      for (const m of readFileSync(file, 'utf8').matchAll(edge)) {
        const spec = m[1] as string
        const target = resolveSpec(file, spec)
        if (target === null) packages.add(spec)
        else walk(target)
      }
    }
    walk(join(root, 'main/index.ts'))
    const engineFiles = [...seen].filter((f) => f.startsWith(join(root, 'engine') + '/')).map((f) => f.slice(root.length + 1))
    expect(seen.has(join(root, 'main/engineHost.ts'))).toBe(true)
    expect(packages.has('sweph')).toBe(false)
    expect(engineFiles).toEqual(['engine/settings.ts']) // validation and the settings store; no ephemeris
    expect(seen.has(join(root, 'engine-host/channels.ts'))).toBe(false)
    expect(seen.has(join(root, 'engine-host/inProcess.ts'))).toBe(false)
  })

  it('metrics: one ready event per handshake and one response event per host answer (none for TIMEOUT)', async () => {
    const events: HostMetricEvent[] = []
    const executors: ReturnType<typeof scriptedExecutor>[] = []
    const forks = memoryFork(async () => {
      const ex = scriptedExecutor()
      executors.push(ex)
      return { executor: ex, versions: TEST_VERSIONS }
    })
    const host = await startUtilityEngineHost({ fork: forks.fork, ephePath: EPHE, appVersion: APP, log: SILENT, metrics: (e) => events.push(e), timeoutMs: { interactive: 60 } })
    expect(events).toEqual([{ event: 'ready', role: 'interactive', startupMs: expect.any(Number), sinceForkMs: expect.any(Number) }])
    const until = async (cond: () => boolean): Promise<void> => {
      for (let i = 0; i < 200 && !cond(); i++) await turn()
      expect(cond()).toBe(true)
    }
    const scrub = (minute: number): Promise<unknown> =>
      outcome(host.computeChart({ input: { ...INPUT, dateTime: { ...INPUT.dateTime, minute } }, settings, coalesceKey: 'k' }))
    const a = scrub(1)
    await until(() => (executors[0]?.jobs.length ?? 0) === 1)
    const b = scrub(2) // overtakes a
    expect(await a).toMatchObject({ ok: false, code: 'CANCELLED' })
    executors[0]?.jobs[0]?.resolveValue('stale')
    await until(() => (executors[0]?.jobs.length ?? 0) === 2)
    executors[0]?.jobs[1]?.resolveValue({ chart: 'b' })
    expect(await b).toEqual({ ok: true, value: { chart: 'b' } })
    const c = outcome(host.resolveTime({ input: INPUT, settings })) // never answered: TIMEOUT
    expect(await c).toMatchObject({ ok: false, code: 'TIMEOUT' })
    const responses = events.filter((e) => e.event === 'response')
    expect(responses).toEqual([
      { event: 'response', role: 'interactive', channel: 'computeChart', id: 1, ok: false, code: 'CANCELLED', queuedMs: 0, runMs: 0, serializeMs: 0, bytes: 0, decodeMs: 0, roundTripMs: expect.any(Number) },
      {
        event: 'response',
        role: 'interactive',
        channel: 'computeChart',
        id: 2,
        ok: true,
        queuedMs: expect.any(Number),
        runMs: 1,
        serializeMs: 0,
        bytes: serialize({ chart: 'b' }).byteLength,
        decodeMs: expect.any(Number),
        roundTripMs: expect.any(Number),
      },
    ])
    for (const e of responses) expect(e.roundTripMs).toBeGreaterThanOrEqual(0)
    await host.dispose()
  })
})

// ---------------------------------------------------------------------------------------------------
// The engine thread on a real worker thread
// ---------------------------------------------------------------------------------------------------

describe('engine thread (real worker thread, engine bundled as the app build does)', () => {
  let script = ''
  beforeAll(async () => {
    script = await buildEngineThread()
  }, 60_000)

  it('cannot start without the ephemeris files: rejects EPHEMERIS_FILE (this process keeps its own ephemeris)', async () => {
    const r = await outcome(startWorkerExecutor({ script, ephePath: '/nonexistent/jyotish-ephe', appVersion: APP, log: () => undefined }))
    expect(r.ok).toBe(false)
    expect(r).toMatchObject({ code: 'EPHEMERIS_FILE', message: expect.stringContaining('/nonexistent/jyotish-ephe') })
    expect(isEphemerisInitialised()).toBe(true)
  })

  it('each host computes where protocol HOST_ENGINE_THREAD says: host A on the calling thread, host B on the engine thread', async () => {
    const init = (role: 'interactive' | 'background', ephePath = EPHE): HostInit => ({ type: 'init', role, ephePath, appVersion: APP, graceMs: 10 })
    const versions = { sweVersion: swissEphemerisVersion(), tzdataVersion: tzdataVersion() }
    const a = await createHostExecutor(init('interactive'), '/nonexistent/engine-thread.js') // never loads the thread file
    expect(a.executor.sharesHostThread).toBe(true)
    expect(a.versions).toEqual(versions)
    const b = await createHostExecutor(init('background'), script)
    expect(b.executor.sharesHostThread).toBe(false)
    expect(b.versions).toEqual(versions)
    const req = { input: INPUT, settings }
    const [oa, ob] = [await a.executor.run({ id: 1, channel: 'resolveTime', arg: req }), await b.executor.run({ id: 1, channel: 'resolveTime', arg: req })]
    expect(oa.ok && ob.ok && Buffer.from(oa.payload).equals(Buffer.from(ob.payload))).toBe(true) // the same bytes either way
    await Promise.all([a.executor.dispose(), b.executor.dispose()])
    // Host A's start-up error is the engine's (init-failed); initialising elsewhere resets this process's ephemeris.
    try {
      expect(await outcome(createHostExecutor(init('interactive', '/nonexistent/jyotish-ephe'), script))).toMatchObject({ ok: false, code: 'EPHEMERIS_FILE', message: expect.stringContaining('/nonexistent/jyotish-ephe') })
    } finally {
      initEphemeris(EPHE)
    }
    expect(isEphemerisInitialised()).toBe(true)
  })

  it('computeChart on the engine thread is deep-equal to the in-process result', async () => {
    const { executor, versions } = await startWorkerExecutor({ script, ephePath: EPHE, appVersion: APP, log: () => undefined })
    expect(versions).toEqual({ sweVersion: swissEphemerisVersion(), tzdataVersion: tzdataVersion() })
    const inProcess = createInProcessEngineHost({ appVersion: APP })
    for (const input of [INPUT, { ...INPUT, timeMode: 'lmt' as const }]) {
      const o = await executor.run({ id: 1, channel: 'computeChart', arg: { input, settings } })
      expect(o.ok).toBe(true)
      if (!o.ok) continue
      expect(decodePayload<ChartResult>(o.payload)).toStrictEqual(await inProcess.computeChart({ input, settings }))
    }
    const e = await executor.run({ id: 2, channel: 'computeChart', arg: { input: NY_GAP, settings } })
    expect(e).toMatchObject({ ok: false, error: { name: 'TimeError', code: 'TIME_UNRESOLVED' } })
    await executor.dispose()
  })

  it('cancel stops a ledger: the flag ends an 80-year ledger within milliseconds, with CANCELLED and no result', async () => {
    const { executor } = await startWorkerExecutor({ script, ephePath: EPHE, appVersion: APP, log: () => undefined })
    const running = executor.run({ id: 1, channel: 'transitLedger', arg: { input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + 80 * 365.25 } })
    await new Promise((r) => setTimeout(r, 150))
    const t0 = performance.now()
    executor.abort()
    const o: ExecOutcome = await running
    const stopMs = performance.now() - t0
    expect(o).toMatchObject({ ok: false, error: { code: 'CANCELLED', message: 'The transit computation was cancelled' } })
    expect(stopMs).toBeLessThan(250)
    // The flag is cleared for the next job, which runs to the end on the same thread.
    const next = await executor.run({ id: 2, channel: 'transitLedger', arg: { input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + 365.25 } })
    expect(next.ok).toBe(true)
    if (next.ok) expect(decodePayload<TransitLedger>(next.payload).end).toBe(J2000 + 365.25)
    await executor.dispose()
  })

  it('dispose while a ledger runs: the job is stopped by its flag first, never by terminating the thread mid-call', async () => {
    const { executor } = await startWorkerExecutor({ script, ephePath: EPHE, appVersion: APP, log: () => undefined })
    const running = executor.run({ id: 1, channel: 'transitLedger', arg: { input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + 80 * 365.25 } })
    await new Promise((r) => setTimeout(r, 100))
    const t0 = performance.now()
    await executor.dispose()
    expect(performance.now() - t0).toBeLessThan(500)
    expect(await running).toMatchObject({ ok: false, error: { code: 'CANCELLED' } })
    expect(await executor.run({ id: 2, channel: 'resolveTime', arg: { input: INPUT, settings } })).toMatchObject({ ok: false, error: { code: 'CANCELLED', message: HOST_MESSAGES.disposed } })
  })

  it('a thread that dies is replaced: its job fails ENGINE_UNAVAILABLE, the next one runs on a new thread', async () => {
    const dir = tempDir('fake-thread')
    const fake = join(dir, 'fake-thread.cjs')
    writeFileSync(
      fake,
      `const { parentPort, threadId } = require('node:worker_threads')
parentPort.postMessage({ type: 'ready', versions: { sweVersion: 'fake', tzdataVersion: 'fake' } })
parentPort.on('message', (m) => {
  if (m.arg && m.arg.die) process.exit(3)
  parentPort.postMessage({ type: 'done', id: m.id, ok: false, error: { name: 'Fake', code: 'INTERNAL', message: 'thread ' + threadId }, runMs: 0 })
})\n`,
    )
    const logs: string[] = []
    const { executor } = await startWorkerExecutor({ script: fake, ephePath: EPHE, appVersion: APP, log: (m) => logs.push(m) })
    const first = await executor.run({ id: 1, channel: 'computeChart', arg: {} })
    const died = await executor.run({ id: 2, channel: 'computeChart', arg: { die: true } })
    expect(died).toMatchObject({ ok: false, error: { code: 'ENGINE_UNAVAILABLE', message: 'The engine thread stopped unexpectedly (exit code 3)' } })
    expect(logs).toEqual(['The engine thread stopped unexpectedly (exit code 3); starting a new one'])
    const after = await executor.run({ id: 3, channel: 'computeChart', arg: {} })
    expect(after.ok).toBe(false)
    expect(!first.ok && !after.ok && first.error.message !== after.error.message).toBe(true) // another thread
    await executor.dispose()
  })

  it('a replacement thread that cannot start fails the next job with its reason; the job after that tries a new thread', async () => {
    const dir = tempDir('fake-thread')
    const fake = join(dir, 'fake-thread.cjs')
    const marker = join(dir, 'fail-start')
    writeFileSync(
      fake,
      `const { parentPort, threadId } = require('node:worker_threads')
const { existsSync } = require('node:fs')
if (existsSync(${JSON.stringify(marker)})) {
  parentPort.postMessage({ type: 'init-failed', error: { name: 'EphemerisError', code: 'EPHEMERIS_FILE', message: 'files gone' } })
} else {
  parentPort.postMessage({ type: 'ready', versions: { sweVersion: 'fake', tzdataVersion: 'fake' } })
  parentPort.on('message', (m) => {
    if (m.arg && m.arg.die) process.exit(3)
    parentPort.postMessage({ type: 'done', id: m.id, ok: false, error: { name: 'Fake', code: 'INTERNAL', message: 'ran on thread ' + threadId }, runMs: 0 })
  })
}\n`,
    )
    const { executor } = await startWorkerExecutor({ script: fake, ephePath: EPHE, appVersion: APP, log: () => undefined })
    writeFileSync(marker, '')
    expect(await executor.run({ id: 1, channel: 'computeChart', arg: { die: true } })).toMatchObject({ ok: false, error: { code: 'ENGINE_UNAVAILABLE' } })
    expect(await executor.run({ id: 2, channel: 'computeChart', arg: {} })).toMatchObject({ ok: false, error: { code: 'EPHEMERIS_FILE', message: 'files gone' } })
    rmSync(marker)
    expect(await executor.run({ id: 3, channel: 'computeChart', arg: {} })).toMatchObject({ ok: false, error: { code: 'INTERNAL', message: expect.stringMatching(/^ran on thread \d+$/) } })
    await executor.dispose()
  })

  it('dispose never terminates a thread that ignores its flag: after the grace period it is left to end with the process', async () => {
    const dir = tempDir('fake-thread')
    const fake = join(dir, 'busy-thread.cjs')
    writeFileSync(
      fake,
      `const { parentPort } = require('node:worker_threads')
parentPort.postMessage({ type: 'ready', versions: { sweVersion: 'fake', tzdataVersion: 'fake' } })
parentPort.on('message', (m) => {
  const end = Date.now() + 1500
  while (Date.now() < end) {} // busy, never reads the flag
  parentPort.postMessage({ type: 'done', id: m.id, ok: false, error: { name: 'Fake', code: 'INTERNAL', message: 'late' }, runMs: 1500 })
})\n`,
    )
    const logs: string[] = []
    const { executor } = await startWorkerExecutor({ script: fake, ephePath: EPHE, appVersion: APP, log: (m) => logs.push(m) })
    const running = executor.run({ id: 1, channel: 'transitLedger', arg: {} })
    await new Promise((r) => setTimeout(r, 50))
    const t0 = performance.now()
    await executor.dispose()
    const ms = performance.now() - t0
    expect(ms).toBeGreaterThanOrEqual(ABORT_GRACE_MS - 5)
    expect(ms).toBeLessThan(ABORT_GRACE_MS + 400)
    expect(await running).toMatchObject({ ok: false, error: { code: 'CANCELLED', message: HOST_MESSAGES.disposed } })
    expect(logs).toEqual([`the engine thread did not stop within ${ABORT_GRACE_MS} ms; it ends with the process`])
  })

  it('supervisor and engine thread together: an overtaken ledger answers CANCELLED at once and the next one starts within milliseconds', async () => {
    const posted: HostToMain[] = []
    const listeners: ((m: unknown) => void)[] = []
    const served = serveEngineHost(
      { onMessage: (l) => listeners.push(l), post: (m) => posted.push(m) },
      { createExecutor: (init) => startWorkerExecutor({ script, ephePath: init.ephePath, appVersion: init.appVersion, log: () => undefined }), log: () => undefined },
    )
    const send = (m: unknown): void => listeners.forEach((l) => l(m))
    send({ type: 'init', role: 'background', ephePath: EPHE, appVersion: APP, graceMs: 1000 })
    const server = (await served) as EngineHostServer
    const ledger = (id: number, years: number): void =>
      send({ type: 'request', id, channel: 'transitLedger', arg: { input: INPUT, settings, startJdUt: J2000, endJdUt: J2000 + years * 365.25, coalesceKey: 'ledger' } })
    ledger(1, 80)
    await new Promise((r) => setTimeout(r, 150))
    ledger(2, 1)
    const responses = (): HostResponse[] => posted.filter((m): m is HostResponse => m.type === 'response')
    expect(responses().map((r) => [r.id, r.outcome.ok ? 'ok' : r.outcome.error.code])).toEqual([[1, 'CANCELLED']])
    for (let i = 0; i < 400 && responses().length < 2; i++) await new Promise((r) => setTimeout(r, 10))
    const r2 = responses()[1] as HostResponse
    expect(r2.id).toBe(2)
    expect(r2.outcome.ok).toBe(true)
    expect(r2.metrics.queuedMs).toBeLessThan(250) // the 80-year ledger stopped on its flag, it did not run to the end
    await server.dispose()
  })
})
