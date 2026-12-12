#!/usr/bin/env node
/**
 * Engine host benchmark (plan E18 item 5, D36; `npm run bench:host`). Drives the built app (out/, `npm run build`)
 * with Playwright's Electron, as the e2e does, and measures the utility hosts (src/main/engineHost.ts,
 * src/engine-host) from the renderer's side of the real bridge (`window.jyotish`).
 *
 * Default run:
 *  1. Latency per channel: the renderer's round trip (p50 / p95) and, from the hosts' own timing
 *     (JYOTISH_HOST_METRICS=1, `HostMetricEvent`), the host's latency as main sees it (request accepted → value
 *     decoded), split into the engine call and the host's overhead (queue, the computing thread's v8.serialize, the
 *     messages between main and the host (and, in host B, its engine thread), main's v8.deserialize), and the "bridge"
 *     (renderer round trip minus host latency: Electron IPC both ways, main's validation, the contextBridge copy; there
 *     before E18).
 *  2. D36: host A p95 ≤ 35 ms for the natal chart with sensitivity, ≤ 15 ms without, on the host's latency, printed as
 *     engine time plus host overhead beside the control (10).
 *  3. Main-thread work per request (the 5 ms budget of plan E18, judged per request): main's v8.deserialize of the
 *     result (measured on every response) plus main's cost of handing the value to IPC (v8.serialize of the Result in
 *     the main process, the serialiser Electron's ipcMain.handle reply uses; measured on the phase's last value, outside
 *     the measured phases). Budget: p95 decode + median serialise ≤ 5 ms per channel.
 *  4. Main-thread blocking (plan E18: "fails if main blocks for more than 5 ms"), per phase, with two instruments in
 *     the main process:
 *     - the stalls main causes itself (always judged, max ≤ 5 ms): a 1 ms timer chain on main reads main's own CPU
 *       time (process.threadCpuUsage) at every tick; a tick's stall is the CPU time main spent between two ticks, i.e.
 *       how long main kept a waiting task waiting by working. Time main spent runnable but not running (a busy
 *       machine) is not main's doing and is not counted. The control run (10) checks that the instrument sees the
 *       engine's work when the engine runs on main;
 *     - monitorEventLoopDelay (1 ms resolution; the plan's instrument), against the idle floor (5 s without requests):
 *       its max counts every stall, the scheduler's included, so it is judged (max ≤ 5 ms) when the idle floor is
 *       ≤ 5 ms and printed beside the floor otherwise (a phase max minus the floor's max would pass a real 25 ms block
 *       whenever the floor held one 25 ms outlier).
 *  5. An 80-year transit ledger on host B while host A keeps answering charts; then the 80-year ledger alone on host B
 *     under three settings snapshots, each against the < 3 s budget (docs/spec/transits.md §3.9): the default
 *     settings (judged), true nodes with their stations emitted and topocentric positions (see `RULING_7`). Each line
 *     also prints the 1-minute load average before and after its run against the core count (`ledgerLoad`; the budget
 *     assumes a load no higher than the core count; printed, never judged).
 *  6. A 60 Hz scrub for 5 s with one coalesceKey: every request answers (its chart or CANCELLED), answers arrive in
 *     request order, the last request answers with its chart.
 *  7. A running 80-year ledger overtaken by a newer request with the same coalesceKey: CANCELLED at once, and the
 *     newer request answers.
 *  8. Crash recovery: the interactive host is killed (SIGKILL) while a chart is computed; the request still answers,
 *     with the same result as before.
 *  9. Start-up (host handshake), memory per process (against plan-fixes E18's estimate of about 40 MB per host), main
 *     never loading the engine (sweph), and host B's idle exit: it stops after 60 s without a request
 *     (HOST_IDLE_EXIT_MS) and a later ledger starts it again.
 * 10. Control (skip with --no-control): the same natal chart, with and without sensitivity, with the engine on the
 *     main thread (JYOTISH_ENGINE_HOST=in-process; its `InProcessMetricEvent`s give the engine time on main), so the
 *     utility hosts are compared with the same instrument, build and session.
 * 11. The instrument budgets (docs/spec/redesign/IC.md §14, `instrumentLines`): 25 lines, each the host p95 of
 *     `--rounds` requests (lines 11 and 19: 20). A judged line fails on a miss; a line "recorded until X merges" prints
 *     its figure as REC and never fails; a line "on landing" prints `pending (NOT_IMPLEMENTED)` while its channel
 *     answers NOT_IMPLEMENTED (never a pass, never a failure) and is judged from its first value. Any other error fails
 *     the line.
 * Exit 1 when a budget or a check fails; the summary names every failed check. Nothing is waived: a miss that only a
 * contract change can remove (the 80-year ledger's main-thread work, see `STRUCTURAL`) fails like any other until the
 * contract changes. The one recorded exception is orchestrator ruling 7 (`RULING_7`): an 80-year ledger under true
 * nodes or topocentric positions that misses the < 3 s budget is printed with its figure as EXC and listed in the
 * summary as an exception, never as passed; it does not fail the run. The default-settings ledger stays judged.
 *
 * --via-host: determinism (plan E18 tests: through the host byte-identical to in-process). The app runs twice in the
 * same Electron, with JYOTISH_ENGINE_HOST=in-process and with the utility hosts. Per case it requests computeChart
 * (default options: sensitivity on), resolveTime, dayPanchanga, expandDasha (the first antardaśā of the third
 * Vimśottarī mahādaśā, one level down) and, every 5th case, transitLedger (one year from birth) and computeMatch (the
 * case with the next one). The requests rotate through SETTINGS_VARIANTS (ayanāṃśa, true or mean node, topocentric
 * positions, the true-solar daśā year), a different variant on each consecutive request, so state the Swiss
 * Ephemeris keeps between calls in a long-lived host (CAN-015) would show. Each Result envelope is written as JSON
 * (with -0, NaN, ±Infinity and undefined spelled out) and hashed (SHA-256) in the renderer; both runs must give the
 * same bytes for every request, reported per channel and per variant. Cases: an oracle/gen_cases.py file (--cases;
 * jd_ut, lat, lon, alt, tz_offset_hours; the birth time is jd_ut rounded to the second, in timeMode fixedOffset) or
 * --count cases drawn with --seed over gen_cases' random ranges.
 *
 * Usage:
 *   node scripts/bench-host.mjs [--rounds N] [--no-control] [--json out.json]
 *   node scripts/bench-host.mjs --via-host [--cases cases.json | --count 500 --seed 4242] [--json out.json]
 * The app directory is the project root, or E2E_APP_DIR (a snapshot of a finished build, as for the e2e), or --app DIR.
 * JYOTISH_APP=<.../Jyotish.app/Contents/MacOS/Jyotish> runs a packaged e2e artifact (npm run dist:e2e) instead.
 */
import { _electron as electron } from 'playwright'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { cpus, loadavg, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// ---------------------------------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------------------------------

function parseArgs(argv) {
  const o = { app: process.env['E2E_APP_DIR'] ? resolve(process.env['E2E_APP_DIR']) : ROOT, rounds: 100, control: true, json: null, viaHost: false, cases: null, count: 500, seed: 4242 }
  const value = (i, name) => {
    const v = argv[i + 1]
    if (v === undefined || v.startsWith('--')) usage(`${name} needs a value`)
    return v
  }
  const int = (v, name) => {
    const n = Number(v)
    if (!Number.isInteger(n) || n < 1) usage(`${name} must be a positive integer, got "${v}"`)
    return n
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--app') o.app = resolve(value(i++, a))
    else if (a === '--rounds') o.rounds = int(value(i++, a), a)
    else if (a === '--no-control') o.control = false
    else if (a === '--json') o.json = resolve(value(i++, a))
    else if (a === '--via-host') o.viaHost = true
    else if (a === '--cases') o.cases = resolve(value(i++, a))
    else if (a === '--count') o.count = int(value(i++, a), a)
    else if (a === '--seed') o.seed = int(value(i++, a), a)
    else if (a === '--help' || a === '-h') usage(null)
    else usage(`unknown argument "${a}"`)
  }
  if (o.rounds < 20) usage('--rounds must be at least 20 (a p95 needs them)')
  return o
}

function usage(error) {
  if (error) console.error(`bench-host: ${error}`)
  console.error('usage: node scripts/bench-host.mjs [--rounds N] [--no-control] [--json out.json] [--app DIR]')
  console.error('       node scripts/bench-host.mjs --via-host [--cases cases.json | --count N --seed S] [--json out.json] [--app DIR]')
  process.exit(error ? 2 : 0)
}

const OPTS = parseArgs(process.argv.slice(2))
const PACKAGED = process.env['JYOTISH_APP'] || null

// ---------------------------------------------------------------------------------------------------
// Statistics and reporting
// ---------------------------------------------------------------------------------------------------

/** Nearest-rank percentile of `xs` (p in 0..100). */
function pct(xs, p) {
  if (xs.length === 0) return NaN
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))]
}
const ms = (x) => (Number.isFinite(x) ? `${x.toFixed(x < 10 ? 2 : 1)} ms` : 'n/a')
const secs = (x) => (Number.isFinite(x) ? `${(x / 1000).toFixed(2)} s` : 'n/a')
const kb = (bytes) => (Number.isFinite(bytes) ? `${(bytes / 1024).toFixed(1)} KB` : 'n/a')

/**
 * Why the 80-year ledger's checks fail (printed with them; it waives nothing). The engine host cannot remove this miss:
 * main must decode the ~4.7 MB value and Electron serialises it again for the renderer, ~25 ms in two tasks. Only a
 * contract change does: a paged TransitLedger, or a MessagePort from host B to the renderer (plan-final R27, "Later").
 * Both are INT / C2 decisions, filed by E18 as a Request; plan-fixes E13's acceptance depends on it too.
 */
const STRUCTURAL = 'structural: needs a paged TransitLedger or a MessagePort from host B to the renderer (INT/C2 decision)'

/** The 80-year ledger's budget (plan-fixes E13 acceptance; docs/spec/transits.md §3.9): all nine grahas, host B. */
const LEDGER_BUDGET_MS = 3000
/**
 * docs/plan/SCOPE.md, "Orchestrator rulings after the Wave 1 engine integration" (2026-12-08), ruling 7: the 80-year
 * ledger meets its < 3 s budget on the default settings; with true nodes or topocentric positions it exceeds it, runs
 * off the main thread and the UI shows progress for it. Recorded, not hidden: the bench reports both figures.
 */
const RULING_7 = 'performance exception recorded by orchestrator ruling 7 (docs/plan/SCOPE.md, 2026-12-08)'
/**
 * The answer timeout of a transit ledger longer than two years (orchestrator ruling 10, docs/plan/SCOPE.md, 2026-12-08:
 * src/engine-host/protocol.ts `LONG_LEDGER_TIMEOUT_MS`, 120 s, in place of host B's 30 s). A TIMEOUT fails the check.
 */
const LONG_LEDGER_TIMEOUT_TEXT = '120 s for a ledger longer than two years, ruling 10'

/**
 * The machine load around one 80-year ledger budget line: the 1-minute load average before and after the run, against
 * the core count. docs/spec/transits.md §3.9: the judged default line assumes a load average no higher than the core
 * count; on a busier machine the default ledger can miss the < 3 s budget (figures by load there). Observability only:
 * it is printed beside the figure and stored in the report, and it judges nothing (the budget and which line is judged
 * do not depend on it).
 */
function ledgerLoad(before, after) {
  const cores = cpus().length
  const over = Math.max(before, after) > cores
  return {
    loadavg1: { before, after, cores, overCores: over },
    text: `load average (1 min) ${before.toFixed(1)} → ${after.toFixed(1)} on ${cores} cores${over ? ', above the core count the budget assumes (transits §3.9)' : ''}`,
  }
}

const checks = []
/** Records one check. */
function check(ok, label, detail = '') {
  const status = ok ? 'ok' : 'fail'
  checks.push({ ok: Boolean(ok), status, label, detail })
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? ` (${detail})` : ''}`)
  return ok
}
/** A measurement this run cannot judge (printed and recorded with the reason; never a failure). */
function notJudged(label, why) {
  checks.push({ ok: true, status: 'not judged', label, detail: why })
  console.log(`  --   ${label} (not judged: ${why})`)
}
/** A budget miss an orchestrator ruling records as an exception (printed with its figure and the ruling; not a failure). */
function exception(label, why) {
  checks.push({ ok: true, status: 'exception', label, detail: why })
  console.log(`  EXC  ${label} (${why})`)
}
/** A figure recorded until its owner merges (IC §14: printed as REC; never a failure). */
function recorded(label, why) {
  checks.push({ ok: true, status: 'recorded', label, detail: why })
  console.log(`  REC  ${label} (${why})`)
}
/** An instrument line whose channel answers NOT_IMPLEMENTED (IC §14 "on landing": never a pass, never a failure). */
function pending(label) {
  checks.push({ ok: true, status: 'pending', label, detail: 'NOT_IMPLEMENTED' })
  console.log(`  --   ${label}: pending (NOT_IMPLEMENTED)`)
}
const sleep = (msec) => new Promise((r) => setTimeout(r, msec))

// ---------------------------------------------------------------------------------------------------
// The app
// ---------------------------------------------------------------------------------------------------

const METRIC_LINE = /^\[engine-host:metrics\] (\{.*\})$/

/** Calls `onLine` with every complete line of a stream. */
function lines(stream, onLine) {
  if (!stream) return
  let rest = ''
  stream.on('data', (chunk) => {
    const parts = (rest + String(chunk)).split('\n')
    rest = parts.pop() ?? ''
    for (const l of parts) if (l.trim() !== '') onLine(l)
  })
}

/** Starts the app on a fresh userData folder. `env` adds to the environment. */
async function launchApp(env) {
  if (!PACKAGED) {
    for (const f of ['out/main/index.js', 'out/main/engine-host/index.js', 'out/main/engine-host/engine-thread.js']) {
      if (!existsSync(join(OPTS.app, f))) {
        console.error(`bench-host: ${join(OPTS.app, f)} not found. Run "npm run build" first (or "npm run bench:host").`)
        process.exit(2)
      }
    }
  }
  const userData = realpathSync(mkdtempSync(join(tmpdir(), 'jyotish-bench-')))
  const app = await electron.launch({
    ...(PACKAGED ? { executablePath: PACKAGED } : {}),
    args: PACKAGED ? [`--user-data-dir=${userData}`] : [OPTS.app, `--user-data-dir=${userData}`],
    cwd: PACKAGED ? ROOT : OPTS.app,
    env: { ...process.env, NODE_ENV: 'production', JYOTISH_E2E: '1', JYOTISH_HOST_METRICS: '1', ...env },
    timeout: 60_000,
  })
  const run = { app, userData, out: [], err: [], metrics: [], pageErrors: [] }
  lines(app.process().stdout, (l) => {
    run.out.push(l)
    const m = METRIC_LINE.exec(l)
    if (m) run.metrics.push(JSON.parse(m[1]))
  })
  lines(app.process().stderr, (l) => run.err.push(l))
  run.page = await app.firstWindow()
  run.page.on('pageerror', (e) => run.pageErrors.push(String(e?.stack ?? e)))
  run.page.setDefaultTimeout(120_000)
  await run.page.waitForFunction(() => typeof globalThis.jyotish?.computeChart === 'function', null, { timeout: 30_000 })
  run.close = async () => {
    await app.close().catch(() => undefined)
    rmSync(userData, { recursive: true, force: true })
  }
  return run
}

/** Waits until `run.metrics` holds `n` response events from index `from` on (stdout is asynchronous). */
async function responses(run, from, n) {
  for (let i = 0; i < 100; i++) {
    const got = run.metrics.slice(from).filter((e) => e.event === 'response')
    if (got.length >= n) return got
    await new Promise((r) => setTimeout(r, 20))
  }
  return run.metrics.slice(from).filter((e) => e.event === 'response')
}

/** The app's processes: main, renderer, the engine hosts (by their serviceName). */
async function processes(run) {
  return run.app.evaluate(({ app }) =>
    app.getAppMetrics().map((m) => ({ pid: m.pid, type: m.type, name: m.name ?? null, workingSetKB: m.memory.workingSetSize, peakKB: m.memory.peakWorkingSetSize })),
  )
}
const hostProc = (procs, role) => procs.find((p) => p.type === 'Utility' && p.name === `Jyotish Engine (${role})`)

/**
 * Main's cost of handing `value` to IPC: v8.serialize of its Result envelope in the main process, median of 7
 * (Electron serialises an ipcMain.handle reply with V8's ValueSerializer, the serialiser node:v8 uses). The value
 * reaches main through Playwright, outside every measured phase. `bytes` (≈ the host's payload size) shows it arrived
 * whole.
 */
function mainSerialize(run, value) {
  return run.app.evaluate((_electron, v) => {
    const { serialize } = process.getBuiltinModule('node:v8')
    const envelope = { ok: true, value: v }
    const t = []
    let bytes = 0
    for (let i = 0; i < 7; i++) {
      const t0 = performance.now()
      bytes = serialize(envelope).byteLength
      t.push(performance.now() - t0)
    }
    t.sort((a, b) => a - b)
    return { p50: t[3], min: t[0], bytes }
  }, value)
}

/** Whether the main process has loaded the Swiss Ephemeris module (require.cache), i.e. the engine. */
function swephInMain(run) {
  return run.app.evaluate(() => Object.keys(process.getBuiltinModule('node:module')._cache).some((k) => /[\\/]node_modules[\\/]sweph[\\/]/.test(k)))
}

/**
 * Main-thread blocking in the main process, over one phase (see the header, 4):
 * - `maxMs`, `p99Ms`, `meanMs`, `samples`: monitorEventLoopDelay (1 ms resolution), every stall whatever its cause;
 * - `busyMaxMs`: the longest stall main caused itself, i.e. the largest CPU time main spent between two ticks of a
 *   1 ms timer chain (process.threadCpuUsage of the main thread); `busyWallMs` is that stall's length (its excess over
 *   `busyMaxMs` is time main waited for a core); `busyP99Ms` over all ticks; `busyOver5` counts ticks above 5 ms;
 * - `gcCount`, `gcMaxMs`: main's garbage-collection pauses (PerformanceObserver "gc"), and `busyGcMs`, the GC time
 *   inside the longest stall and `busyGcKinds`, the kinds of those pauses (V8's young-generation GC lands in whichever
 *   task allocates when the space fills, often main's decode of a result); `heapUsedMb`, main's V8 heap in use at the
 *   phase's end (what a mark-compact walks).
 */
const eld = {
  start: (run) =>
    run.app.evaluate(() => {
      const { monitorEventLoopDelay } = process.getBuiltinModule('node:perf_hooks')
      const old = globalThis.__jyotishBenchEld
      if (old) {
        old.h.disable()
        old.obs.disconnect()
        old.stopped = true
        clearTimeout(old.timer)
      }
      const { PerformanceObserver } = process.getBuiltinModule('node:perf_hooks')
      const h = monitorEventLoopDelay({ resolution: 1 })
      h.enable()
      const gc = []
      const obs = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) gc.push({ start: e.startTime, ms: e.duration, kind: e.detail?.kind ?? 0 })
      })
      obs.observe({ entryTypes: ['gc'] })
      const cpuMs = () => {
        const u = process.threadCpuUsage()
        return (u.user + u.system) / 1000
      }
      const probe = { h, obs, gc, timer: null, stopped: false, lastAt: performance.now(), lastCpu: cpuMs(), busy: [], busyMax: 0, busyWall: 0, busyFrom: 0, busyTo: 0 }
      const tick = () => {
        if (probe.stopped) return
        const at = performance.now()
        const cpu = cpuMs()
        const busy = Math.min(cpu - probe.lastCpu, at - probe.lastAt)
        probe.busy.push(busy)
        if (busy > probe.busyMax) {
          probe.busyMax = busy
          probe.busyWall = at - probe.lastAt
          probe.busyFrom = probe.lastAt
          probe.busyTo = at
        }
        probe.lastAt = at
        probe.lastCpu = cpu
        probe.timer = setTimeout(tick, 1)
      }
      probe.timer = setTimeout(tick, 1)
      globalThis.__jyotishBenchEld = probe
    }),
  stop: (run) =>
    run.app.evaluate(() => {
      const p = globalThis.__jyotishBenchEld
      p.stopped = true
      clearTimeout(p.timer)
      p.h.disable()
      for (const e of p.obs.takeRecords()) p.gc.push({ start: e.startTime, ms: e.duration, kind: e.detail?.kind ?? 0 })
      p.obs.disconnect()
      const h = p.h
      // perf_hooks constants NODE_PERFORMANCE_GC_* (V8's GCType bits)
      const GC_KIND = { 1: 'scavenge', 2: 'minor mark-sweep', 4: 'mark-compact', 8: 'incremental marking', 16: 'weak callbacks' }
      const overlap = (e) => Math.max(0, Math.min(e.start + e.ms, p.busyTo) - Math.max(e.start, p.busyFrom))
      const busy = [...p.busy].sort((a, b) => a - b)
      const busyP99 = busy.length ? busy[Math.min(busy.length - 1, Math.ceil(0.99 * busy.length) - 1)] : 0
      return {
        maxMs: h.count > 0 ? h.max / 1e6 : 0,
        p99Ms: h.count > 0 ? h.percentile(99) / 1e6 : 0,
        meanMs: h.count > 0 ? h.mean / 1e6 : 0,
        samples: h.count,
        busyMaxMs: p.busyMax,
        busyWallMs: p.busyWall,
        busyP99Ms: busyP99,
        busyOver5: busy.filter((b) => b > 5).length,
        ticks: busy.length,
        gcCount: p.gc.length,
        gcMaxMs: p.gc.reduce((m, e) => Math.max(m, e.ms), 0),
        busyGcMs: p.gc.reduce((sum, e) => sum + overlap(e), 0),
        busyGcKinds: [...new Set(p.gc.filter((e) => overlap(e) > 0).map((e) => GC_KIND[e.kind] ?? `kind ${e.kind}`))].join(' + '),
        heapUsedMb: process.getBuiltinModule('node:v8').getHeapStatistics().used_heap_size / 1048576,
      }
    }),
}
const gcKinds = (b) => (b.busyGcKinds ? `: ${b.busyGcKinds}` : '')
/** One phase's blocking, as printed: main's own longest stall, and the event-loop delay. */
const blockText = (b) =>
  `main stalled itself at most ${ms(b.busyMaxMs)} (in a ${ms(b.busyWallMs)} stall, GC ${ms(b.busyGcMs)} of it${gcKinds(b)}), ELD max ${ms(b.maxMs)}, p99 ${ms(b.p99Ms)}; ` +
  `${b.gcCount} GC pauses on main, longest ${ms(b.gcMaxMs)}; main's V8 heap ${b.heapUsedMb.toFixed(0)} MB in use at the end`

// ---------------------------------------------------------------------------------------------------
// Renderer-side drivers (run in the page: browser globals, the bridge on globalThis.jyotish)
// ---------------------------------------------------------------------------------------------------

/**
 * `n` sequential requests on one channel; `vary` makes each request different (the minute / day) so no layer can
 * answer from a cache. Returns the round trips, the errors and the structuredClone cost of the last value, which stays
 * in the page (`lastValue` fetches it): Playwright's reply crosses the browser process's main thread, so a large value
 * returned here would block the very event loop the phase measures.
 */
function rendererLoop({ channel, req, n, vary }) {
  const api = globalThis.jyotish
  const withMinute = (input, i) => ({ ...input, dateTime: { ...input.dateTime, minute: (input.dateTime.minute + i) % 60 } })
  const variant = (i) => {
    if (vary === 'input') return { ...req, input: withMinute(req.input, i) }
    if (vary === 'match') return { ...req, groom: withMinute(req.groom, i) }
    if (vary === 'date') return { ...req, date: `2024-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}` }
    // IC §14 line 1: the BT6 trial offset cycles through −1 h, −1 ms, +1 ms, +1 h
    if (vary === 'trial') return { ...req, opts: { ...req.opts, trialOffsetMs: [-3_600_000, -1, 1, 3_600_000][i % 4] } }
    // IC §14 line 15: the synodic cycle of each star planet in turn
    if (vary === 'synodic') return { ...req, body: ['Ma', 'Me', 'Ju', 'Ve', 'Sa'][i % 5] }
    return req
  }
  return (async () => {
    const rt = []
    const errors = []
    let last = null
    for (let i = 0; i < n; i++) {
      const r0 = variant(i)
      const t0 = performance.now()
      const r = await api[channel](r0)
      rt.push(performance.now() - t0)
      if (r.ok) last = r.value
      else errors.push(`${r.error.code}: ${r.error.message}`)
      // IC §14 line 1: a trial chart that does not echo the Δ it was sent is the wrong chart, so an error of the line
      if (r.ok && vary === 'trial' && r.value.meta.trialOffsetMs !== r0.opts.trialOffsetMs) errors.push(`meta.trialOffsetMs ${r.value.meta.trialOffsetMs} for Δ ${r0.opts.trialOffsetMs}`)
    }
    const clone = []
    for (let i = 0; i < 7 && last !== null; i++) {
      const t = performance.now()
      structuredClone(last)
      clone.push(performance.now() - t)
    }
    globalThis.__benchLast = last
    return { rt, errors, clone }
  })()
}

/** The value a page driver left in `globalThis.__benchLast` (fetched after the measured phase). */
const lastValue = (run) => run.page.evaluate(() => globalThis.__benchLast ?? null)

/** The 60 Hz scrub: one computeChart per frame for `seconds`, all with one coalesceKey, never waiting for answers. */
function rendererScrub({ input, settings, hz, seconds }) {
  const api = globalThis.jyotish
  const period = 1000 / hz
  const base = Date.UTC(input.dateTime.year, input.dateTime.month - 1, input.dateTime.day, input.dateTime.hour, input.dateTime.minute)
  const at = (i) => {
    const d = new Date(base + i * 3_600_000) // one hour per frame
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: 0 }
  }
  return new Promise((done) => {
    const answers = []
    const pending = []
    const t0 = performance.now()
    let seq = 0
    const frame = () => {
      if (performance.now() - t0 >= seconds * 1000) {
        Promise.all(pending).then(() => done({ sent: seq, answers, spanMs: performance.now() - t0 }))
        return
      }
      const s = seq++
      const sentAt = performance.now()
      const req = { input: { ...input, dateTime: at(s) }, settings, opts: { sensitivity: false }, coalesceKey: 'bench-scrub' }
      pending.push(
        api.computeChart(req).then((r) => {
          answers.push({ s, ms: performance.now() - sentAt, ok: r.ok, code: r.ok ? null : r.error.code, hour: r.ok ? r.value.input.dateTime.hour : null })
        }),
      )
      setTimeout(frame, Math.max(0, t0 + seq * period - performance.now()))
    }
    frame()
  })
}

// ---------------------------------------------------------------------------------------------------
// Default run
// ---------------------------------------------------------------------------------------------------

/** The e2e's natal chart (test/e2e/steps/new-chart.mjs): Chennai, 1980-03-15 06:45, zone time, default settings. */
async function natal(run) {
  return run.page.evaluate(async () => {
    const api = globalThis.jyotish
    const s = await api.getSettings()
    if (!s.ok) throw new Error(`getSettings: ${s.error.message}`)
    const places = await api.searchPlaces({ query: 'Chennai', limit: 5 })
    if (!places.ok) throw new Error(`searchPlaces: ${places.error.message}`)
    const place = places.value.find((p) => p.name === 'Chennai')
    const input = { name: 'Bench', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place, timeMode: 'zone' }
    const r = await api.computeChart({ input, settings: s.value.calc })
    if (!r.ok) throw new Error(`computeChart: ${r.error.message}`)
    const info = await api.getAppInfo()
    const t = r.value.dashas.vimshottari
    const md = t.periods[2]
    const ad = md.children?.[0] ?? md
    const { lat, lon, elevation } = place
    const md0 = t.periods.find((p) => p.startJdUt <= r.value.time.jdUt && r.value.time.jdUt < p.endJdUt)
    if (!md0) throw new Error('computeChart: no Vimśottarī mahādaśā contains the birth')
    return {
      input,
      settings: s.value.calc,
      jdUt: r.value.time.jdUt,
      moonSign: r.value.bodies.Mo.sign,
      birthMd: { startJdUt: md0.startJdUt, endJdUt: md0.endJdUt },
      expand: { parent: ad, depth: 1, jdBirthUt: r.value.time.jdUt, settings: r.value.settings, geo: { lat, lon, elevation }, ...(t.calendarZone ? { calendarZone: t.calendarZone } : {}) },
      appInfo: info.ok ? info.value : null,
    }
  })
}

/** Main's work per request on one channel: p95 of main's decode (every response) + median of main's IPC serialise. */
function mainWorkOf(decodeMs, serialize) {
  const decodeP95 = pct(decodeMs, 95)
  return { decodeP95, decodeMax: decodeMs.length ? Math.max(...decodeMs) : NaN, serializeP50: serialize?.p50 ?? NaN, mainBytes: serialize?.bytes ?? NaN, totalMs: decodeP95 + (serialize?.p50 ?? NaN) }
}

async function latencyPhase(run, n, label, channel, req, vary) {
  const from = run.metrics.length
  await eld.start(run)
  const r = await run.page.evaluate(rendererLoop, { channel, req, n, vary })
  const block = await eld.stop(run)
  const host = (await responses(run, from, n)).filter((e) => e.channel === channel)
  const okHost = host.filter((e) => e.ok)
  const hostRt = okHost.map((e) => e.roundTripMs)
  const overhead = okHost.map((e) => e.roundTripMs - e.runMs)
  const last = await lastValue(run)
  const serialize = last === null ? null : await mainSerialize(run, last)
  const row = {
    label,
    channel,
    n,
    errors: r.errors,
    roundTrip: { p50: pct(r.rt, 50), p95: pct(r.rt, 95), max: Math.max(...r.rt) },
    host: { p50: pct(hostRt, 50), p95: pct(hostRt, 95) },
    engine: { p50: pct(okHost.map((e) => e.runMs), 50), p95: pct(okHost.map((e) => e.runMs), 95) },
    overhead: {
      p50: pct(overhead, 50),
      p95: pct(overhead, 95),
      queuedP50: pct(okHost.map((e) => e.queuedMs), 50),
      serializeP50: pct(okHost.map((e) => e.serializeMs), 50),
      messagesP50: pct(okHost.map((e) => e.roundTripMs - e.queuedMs - e.runMs - e.serializeMs - e.decodeMs), 50),
      decodeP50: pct(okHost.map((e) => e.decodeMs), 50),
    },
    transportP50: pct(okHost.map((e) => e.roundTripMs - e.queuedMs - e.runMs - e.serializeMs - e.decodeMs), 50),
    bridgeP50: pct(r.rt, 50) - pct(hostRt, 50),
    queued: { p50: pct(okHost.map((e) => e.queuedMs), 50), p95: pct(okHost.map((e) => e.queuedMs), 95) },
    clone: {
      bytes: pct(okHost.map((e) => e.bytes), 50),
      serializeP50: pct(okHost.map((e) => e.serializeMs), 50),
      mainDecodeP50: pct(okHost.map((e) => e.decodeMs), 50),
      mainDecodeMax: okHost.length ? Math.max(...okHost.map((e) => e.decodeMs)) : NaN,
      mainSerializeP50: serialize?.p50 ?? NaN,
      rendererCloneP50: pct(r.clone, 50),
    },
    mainWork: mainWorkOf(okHost.map((e) => e.decodeMs), serialize),
    hostAnswers: host.length,
    mainBlock: block,
  }
  console.log(
    `  ${label}\n` +
      `    renderer round trip p50 ${ms(row.roundTrip.p50)}, p95 ${ms(row.roundTrip.p95)} | host p50 ${ms(row.host.p50)}, p95 ${ms(row.host.p95)} ` +
      `= engine p50 ${ms(row.engine.p50)}, p95 ${ms(row.engine.p95)} + overhead p50 ${ms(row.overhead.p50)}, p95 ${ms(row.overhead.p95)} | bridge ${ms(row.bridgeP50)}\n` +
      `    ${kb(row.clone.bytes)}: host serialize ${ms(row.clone.serializeP50)}, main decode ${ms(row.clone.mainDecodeP50)} (max ${ms(row.clone.mainDecodeMax)}), ` +
      `main IPC serialise ${ms(row.clone.mainSerializeP50)}, renderer structuredClone ${ms(row.clone.rendererCloneP50)}\n` +
      `    ${blockText(block)}`,
  )
  check(r.errors.length === 0, `${label}: every request answered`, r.errors.slice(0, 2).join('; '))
  return row
}

/** The control's loop: the same requests with the engine on main; engine time from the in-process host's events. */
async function controlPhase(run, n, label, req) {
  await run.page.evaluate(rendererLoop, { channel: 'computeChart', req, n: 10, vary: 'input' }) // warm-up
  const from = run.metrics.length
  await eld.start(run)
  const r = await run.page.evaluate(rendererLoop, { channel: 'computeChart', req, n, vary: 'input' })
  const block = await eld.stop(run)
  const ev = (await responses(run, from, n)).filter((e) => e.role === 'in-process' && e.channel === 'computeChart' && e.ok)
  const engineMs = ev.map((e) => e.runMs)
  const row = { label, n, errors: r.errors, roundTrip: { p50: pct(r.rt, 50), p95: pct(r.rt, 95) }, engine: { p50: pct(engineMs, 50), p95: pct(engineMs, 95) }, events: ev.length, mainBlock: block }
  console.log(
    `  ${label} in main: round trip p50 ${ms(row.roundTrip.p50)}, p95 ${ms(row.roundTrip.p95)}; engine on main p50 ${ms(row.engine.p50)}, p95 ${ms(row.engine.p95)}\n` +
      `    ${blockText(block)}`,
  )
  check(r.errors.length === 0 && ev.length === n, `control ${label}: every request answered, with its engine time`, `${ev.length}/${n} events`)
  // The blocking instrument must see a calculation on main: one engine call is one stall of about its own length.
  check(
    block.busyMaxMs > 5 && block.busyMaxMs >= 0.8 * row.engine.p50,
    `control ${label}: main's own stalls show the engine on main (over the 5 ms budget, at least 80% of an engine call)`,
    `${ms(block.busyMaxMs)} against engine p50 ${ms(row.engine.p50)}`,
  )
  return row
}

/**
 * The settings snapshots of the 80-year ledger budget lines (docs/spec/transits.md §3.9, §12 item 10; ruling 7): the
 * app's default calculation settings (judged), true nodes with `alwaysRetrograde` off (so the node stations are
 * emitted) and topocentric positions (both recorded as the ruling's exception when over budget).
 */
function ledgerBudgetVariants(calc) {
  const core = calc.core
  return [
    { name: 'default settings', judged: true, settings: calc },
    { name: 'true nodes (stations emitted)', judged: false, settings: { ...calc, core: { ...core, nodes: { ...core.nodes, type: 'true', alwaysRetrograde: false } } } },
    { name: 'topocentric positions', judged: false, settings: { ...calc, core: { ...core, positions: { ...core.positions, topocentric: true } } } },
  ]
}

/** IC §14: "36 months" is [t₀, t₀ + 1095.75 d), and the long windows [t₀, t₀ + 120 × 365.25 d). */
const MONTHS_36_DAYS = 1095.75
const YEARS_120_DAYS = 120 * 365.25

/**
 * One instrument budget line (IC §14) on the host p95. `mode`: 'judged' fails on a miss; 'recorded' prints REC until
 * `owner` merges; 'landing' first sends one request and prints pending while the channel answers NOT_IMPLEMENTED, and
 * is judged from its first value. Any other error fails the line (`latencyPhase`: every request answered).
 */
async function budgetLine(run, { no, label, channel, req, vary = null, rounds, budgetMs, mode, owner = null }) {
  const name = `${no}. ${label}`
  if (mode === 'landing') {
    const probe = await run.page.evaluate(async ({ channel, req }) => {
      const r = await globalThis.jyotish[channel](req)
      return r.ok ? null : { code: r.error.code, message: r.error.message }
    }, { channel, req })
    if (probe?.code === 'NOT_IMPLEMENTED') {
      pending(name)
      return { no, label, status: 'pending' }
    }
    if (probe !== null) {
      check(false, `${name}: answers`, `${probe.code}: ${probe.message}`)
      return { no, label, status: 'error', error: probe }
    }
  }
  const row = await latencyPhase(run, rounds, name, channel, req, vary)
  const figure = `${name}: host p95 ${ms(row.host.p95)} against ≤ ${budgetMs} ms`
  if (mode === 'recorded') recorded(figure, `recorded until ${owner} merges`)
  else check(row.host.p95 <= budgetMs, figure)
  return { no, ...row, status: mode }
}

/** The bench's day-pañcāṅga request, the natal place on 2024-01-01: its latency phase and IC §14 line 3. */
const dayPanchangaRequest = (N) => ({ date: '2024-01-01', place: N.input.place, settings: N.settings })

/**
 * IC §14: the 25 instrument budget lines, in table order. Lines 3 and 4 send the bench's existing day-pañcāṅga and
 * daśā-expansion requests again, `--rounds` of each, so that each is one `budgetLine` whose mode INT changes to
 * 'judged' when its owner merges. Line 5 is the D36 chart without sensitivity (`L.chart`), judged with D36 above.
 */
async function instrumentLines(run, N, L, n) {
  const t0 = N.jdUt
  const chart = { input: N.input, settings: N.settings }
  const months36 = { startJdUt: t0, endJdUt: t0 + MONTHS_36_DAYS }
  const years120 = { startJdUt: t0, endJdUt: t0 + YEARS_120_DAYS }
  const nine = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
  const slow = ['Sa', 'Ju', 'Ra', 'Ke']
  const place = N.input.place
  const out = []
  const line = async (o) => out.push(await budgetLine(run, { rounds: n, budgetMs: 150, mode: 'landing', ...o }))
  await line({ no: 1, label: 'BT6 trial chart', channel: 'computeChart', req: { ...chart, opts: { sensitivity: false } }, vary: 'trial', budgetMs: 15, mode: 'judged' })
  await line({ no: 2, label: 'Strands ledger (36 months, host B)', channel: 'transitLedger', req: { ...chart, ...months36, bodies: nine }, mode: 'recorded', owner: 'S14' })
  await line({ no: 3, label: 'Day pañcāṅga', channel: 'dayPanchanga', req: dayPanchangaRequest(N), vary: 'date', mode: 'recorded', owner: 'S15' })
  await line({ no: 4, label: 'PD row, one level down (a call)', channel: 'expandDasha', req: N.expand, budgetMs: 15, mode: 'recorded', owner: 'S18' })
  console.log(`  5. Chart without sensitivity: host p95 ${ms(L.chart.host.p95)}, judged above (D36 ≤ 15 ms; listed for S16)`)
  await line({ no: 6, label: 'GO4 transitSeries', channel: 'transitSeries', req: { ...chart, bodies: nine, ...months36, elongation: true } })
  await line({ no: 7, label: 'PA1 sunMoonSeries', channel: 'sunMoonSeries', req: { place, settings: N.settings, startJdUt: t0 - 45, endJdUt: t0 + 45 } })
  await line({ no: 8, label: 'PA2 + PA4 panchangaCycle', channel: 'panchangaCycle', req: { place, settings: N.settings, jdUt: t0 } })
  await line({ no: 9, label: 'PA3 calendarYear', channel: 'calendarYear', req: { place, settings: N.settings, year: N.input.dateTime.year } })
  await line({ no: 10, label: 'GO1 transitSignSpans', channel: 'transitSignSpans', req: { ...chart, bodies: slow, ...months36 } })
  await line({ no: 11, label: 'GO1 transitSignSpans, 120 years', channel: 'transitSignSpans', req: { ...chart, bodies: ['Ma', 'Ju', 'Sa', 'Ra', 'Ke'], ...years120 }, rounds: 20, budgetMs: 500 })
  await line({ no: 12, label: 'GO2 gocaraAspectSpans', channel: 'gocaraAspectSpans', req: { ...chart, body: 'Sa', targetSign: N.moonSign, ...months36 } })
  await line({ no: 13, label: 'GO3 doubleTransitSpans', channel: 'doubleTransitSpans', req: { ...chart, x: 7, reference: 'lagna', variant: 'x', ...months36 } })
  await line({ no: 14, label: 'GO5 transitContacts', channel: 'transitContacts', req: { ...chart, bodies: slow, natalPoints: ['As', ...nine], ...months36 } })
  await line({ no: 15, label: 'SU1 synodicCycle', channel: 'synodicCycle', req: { ...chart, body: 'Ma', jdUt: t0 }, vary: 'synodic' })
  await line({ no: 16, label: 'DA1 bhavaLinks', channel: 'bhavaLinks', req: { ...chart, reference: 'lagna' } })
  const md = N.birthMd // the mahādaśā containing t₀
  await line({ no: 17, label: 'DA2 dashaBoundaryEnvelope', channel: 'dashaBoundaryEnvelope', req: { ...chart, system: 'vimshottari', uncertaintySec: 300, depth: 3, ...md } })
  await line({ no: 18, label: 'DA3 expandDashaWindow', channel: 'expandDashaWindow', req: { ...chart, system: 'vimshottari', ...md, depth: 3 } })
  await line({ no: 19, label: 'DA3 expandDashaWindow, 120 years', channel: 'expandDashaWindow', req: { ...chart, system: 'vimshottari', ...years120, depth: 3 }, rounds: 20, budgetMs: 500 })
  await line({ no: 20, label: 'BT1 sensitivityWindow', channel: 'sensitivityWindow', req: { ...chart, windowSec: 3600 } })
  await line({ no: 21, label: 'BT5 wallAt', channel: 'wallAt', req: { ...chart, ms: Array.from({ length: 241 }, (_, i) => 30_000 * (i - 120)) } })
  await line({ no: 22, label: 'JA1 karakaOrderStability', channel: 'karakaOrderStability', req: { ...chart, windowSec: 3600 } })
  await line({ no: 23, label: 'JA2 advancementRange', channel: 'advancementRange', req: { ...chart, uncertaintySec: 300 } })
  await line({ no: 24, label: 'JA4 karakaDay', channel: 'karakaDay', req: { input: { ...N.input, timeKnown: false }, settings: N.settings } })
  await line({ no: 25, label: 'AV1 nextKakshyaBindu', channel: 'nextKakshyaBindu', req: { ...chart, body: 'Sa', jdUt: t0 } })
  return out
}

/** plan-fixes E18 "Risk": memory, about 2 × 40 MB. */
const PLAN_HOST_MB = 40

async function defaultRun() {
  const report = { startedAt: new Date().toISOString(), machine: { cpus: cpus().length, model: cpus()[0]?.model, loadavgStart: loadavg() }, phases: {} }
  console.log(`bench-host: ${PACKAGED ?? OPTS.app}; ${report.machine.cpus} CPUs (${report.machine.model}); load average ${loadavg().map((x) => x.toFixed(1)).join(' ')}`)
  const run = await launchApp({})
  const L = {}
  try {
    const n = OPTS.rounds
    const N = await natal(run)
    report.appInfo = N.appInfo
    report.versions = await run.app.evaluate(() => ({ electron: process.versions.electron, node: process.versions.node, v8: process.versions.v8, tz: process.versions.tz }))
    console.log(`  app ${N.appInfo?.appVersion}; Electron ${report.versions.electron} (Node ${report.versions.node}, tz ${report.versions.tz}); Swiss Ephemeris ${N.appInfo?.sweVersion}`)
    const procs0 = await processes(run)
    check(hostProc(procs0, 'interactive') !== undefined, 'host A runs as a utility process ("Jyotish Engine (interactive)")')
    check(hostProc(procs0, 'background') === undefined, 'host B is not started before its first request')

    // Idle floor of the instrument.
    await eld.start(run)
    await sleep(5000)
    report.phases.idle = await eld.stop(run)
    console.log(`  idle main thread (5 s): ${blockText(report.phases.idle)}`)

    // Warm-up (JIT, file caches), not measured.
    await run.page.evaluate(rendererLoop, { channel: 'computeChart', req: { input: N.input, settings: N.settings }, n: 15, vary: 'input' })

    console.log('latency per channel (renderer round trip; host = engine + overhead; clone cost; main-thread blocking):')
    const groom = { ...N.input, name: 'Groom', dateTime: { ...N.input.dateTime, year: 1978, month: 11, day: 2, hour: 21 } }
    L.chartSensitivity = await latencyPhase(run, n, 'computeChart (sensitivity on)', 'computeChart', { input: N.input, settings: N.settings }, 'input')
    L.chart = await latencyPhase(run, n, 'computeChart (sensitivity off)', 'computeChart', { input: N.input, settings: N.settings, opts: { sensitivity: false } }, 'input')
    L.resolveTime = await latencyPhase(run, n, 'resolveTime', 'resolveTime', { input: N.input, settings: N.settings }, 'input')
    L.dayPanchanga = await latencyPhase(run, Math.ceil(n / 2), 'dayPanchanga', 'dayPanchanga', dayPanchangaRequest(N), 'date')
    L.expandDasha = await latencyPhase(run, Math.ceil(n / 2), 'expandDasha (antardaśā → pratyantar)', 'expandDasha', N.expand, null)
    L.computeMatch = await latencyPhase(run, Math.ceil(n / 3), 'computeMatch', 'computeMatch', { bride: N.input, groom, settings: N.settings }, 'match')
    // Host B starts on its first request: one unmeasured ledger first (its cold start is measured after the idle exit).
    const ledgerYear = { input: N.input, settings: N.settings, startJdUt: N.jdUt, endJdUt: N.jdUt + 365.25 }
    await run.page.evaluate(rendererLoop, { channel: 'transitLedger', req: ledgerYear, n: 1, vary: null })
    L.ledgerYear = await latencyPhase(run, 10, 'transitLedger (1 year, host B)', 'transitLedger', ledgerYear, null)
    report.phases.latency = L

    console.log('D36 budget (host A latency for the natal chart: main accepts the request → main holds the decoded value):')
    check(L.chartSensitivity.host.p95 <= 35, 'computeChart with sensitivity: host A p95 ≤ 35 ms', `${ms(L.chartSensitivity.host.p95)}; renderer round trip p95 ${ms(L.chartSensitivity.roundTrip.p95)}`)
    check(L.chart.host.p95 <= 15, 'computeChart without sensitivity: host A p95 ≤ 15 ms', `${ms(L.chart.host.p95)}; renderer round trip p95 ${ms(L.chart.roundTrip.p95)}`)

    console.log('instrument budgets (docs/spec/redesign/IC.md §14; host p95, main accepts the request → main holds the decoded value):')
    report.phases.instruments = await instrumentLines(run, N, L, n)

    // 80-year ledger on B while A answers charts.
    console.log('80-year transit ledger (host B) with charts on host A meanwhile:')
    {
      const from = run.metrics.length
      await eld.start(run)
      const r = await run.page.evaluate(
        async ({ input, settings, jdUt }) => {
          const api = globalThis.jyotish
          const t0 = performance.now()
          let ledgerDone = false
          const ledger = api.transitLedger({ input, settings, startJdUt: jdUt, endJdUt: jdUt + 80 * 365.25 }).then((r) => {
            ledgerDone = true
            const ms = performance.now() - t0
            let cloneMs = null
            if (r.ok) {
              const t = performance.now()
              structuredClone(r.value)
              cloneMs = performance.now() - t
            }
            globalThis.__benchLast = r.ok ? r.value : null // fetched after the phase (see rendererLoop)
            return { ms, cloneMs, ok: r.ok, code: r.ok ? null : r.error.code, message: r.ok ? null : r.error.message, events: r.ok ? r.value.events.length : null }
          })
          const charts = []
          let i = 0
          while (!ledgerDone) {
            const t = performance.now()
            const c = await api.computeChart({ input: { ...input, dateTime: { ...input.dateTime, minute: i++ % 60 } }, settings, opts: { sensitivity: false } })
            charts.push({ ms: performance.now() - t, ok: c.ok })
            await new Promise((res) => setTimeout(res, 50))
          }
          return { ledger: await ledger, charts }
        },
        { input: N.input, settings: N.settings, jdUt: N.jdUt },
      )
      const block = await eld.stop(run)
      const host = await responses(run, from, r.charts.length + 1)
      const led = host.find((e) => e.channel === 'transitLedger')
      const ledger = r.ledger
      const value = await lastValue(run)
      const serialize = value === null ? null : await mainSerialize(run, value)
      const chartMs = r.charts.map((c) => c.ms)
      const mainWork = mainWorkOf(led ? [led.decodeMs] : [], serialize)
      report.phases.ledger80 = { ledger, hostLedger: led ?? null, mainWork, charts: { n: r.charts.length, p50: pct(chartMs, 50), p95: pct(chartMs, 95), failed: r.charts.filter((c) => !c.ok).length }, mainBlock: block }
      console.log(
        `  ledger ${ledger.ok ? `${ledger.events ?? '?'} events` : `${ledger.code}: ${ledger.message}`} in ${ms(ledger.ms)}` +
          (led ? ` (engine ${ms(led.runMs)}, ${kb(led.bytes)}, host serialize ${ms(led.serializeMs)}, main decode ${ms(led.decodeMs)}, main IPC serialise ${ms(serialize?.p50)}, renderer clone ${ms(ledger.cloneMs)})` : '') +
          `; ${r.charts.length} charts on A meanwhile: p50 ${ms(pct(chartMs, 50))}, p95 ${ms(pct(chartMs, 95))} (alone: p50 ${ms(L.chart.roundTrip.p50)}, p95 ${ms(L.chart.roundTrip.p95)})\n` +
          `    ${blockText(block)}`,
      )
      check(ledger.ok, `the 80-year ledger answers within its answer timeout (${LONG_LEDGER_TIMEOUT_TEXT})`, ledger.ok ? ms(ledger.ms) : `${ledger.code}`)
      check(r.charts.length > 0 && r.charts.every((c) => c.ok), 'host A answers charts while host B computes the ledger', `${r.charts.length} charts`)
    }

    // The 80-year ledger alone on host B under each settings snapshot of its budget (transits §3.9; ruling 7).
    console.log(`80-year transit ledger alone on host B, per settings snapshot (budget < ${secs(LEDGER_BUDGET_MS)}, docs/spec/transits.md §3.9):`)
    {
      report.phases.ledger80Budget = []
      for (const v of ledgerBudgetVariants(N.settings)) {
        const from = run.metrics.length
        const loadBefore = loadavg()[0]
        const r = await run.page.evaluate(
          async ({ input, settings, jdUt }) => {
            const t0 = performance.now()
            const x = await globalThis.jyotish.transitLedger({ input, settings, startJdUt: jdUt, endJdUt: jdUt + 80 * 365.25 })
            const ms = performance.now() - t0
            // only a summary leaves the page (see rendererLoop: a 4.7 MB value would cross the measured main thread)
            return x.ok
              ? { ms, ok: true, events: x.value.events.length, basis: x.value.basis, warnings: x.value.warnings.map((w) => w.code) }
              : { ms, ok: false, code: x.error.code, message: x.error.message }
          },
          { input: N.input, settings: v.settings, jdUt: N.jdUt },
        )
        const load = ledgerLoad(loadBefore, loadavg()[0])
        const led = (await responses(run, from, 1)).find((e) => e.channel === 'transitLedger')
        const row = { name: v.name, judged: v.judged, ...r, engineMs: led?.runMs ?? null, hostMs: led?.roundTripMs ?? null, loadavg1: load.loadavg1 }
        report.phases.ledger80Budget.push(row)
        const basis = r.ok ? `nodes ${r.basis.nodes}${r.basis.nodesAlwaysRetrograde ? '' : ' (stations emitted)'}, ${r.basis.topocentric ? 'topocentric' : 'geocentric'}` : ''
        console.log(
          `  ${v.name}: ${r.ok ? `${r.events} events (${basis})` : `${r.code}: ${r.message}`} in ${secs(r.ms)} round trip ` +
            `(host B ${secs(led?.roundTripMs)}, of which the engine ${secs(led?.runMs)}); ${load.text}`,
        )
        if (!check(r.ok, `80-year ledger, ${v.name}: answers within its answer timeout (${LONG_LEDGER_TIMEOUT_TEXT})`, r.ok ? secs(r.ms) : `${r.code}`)) continue
        const label = `80-year ledger, ${v.name}: ${secs(r.ms)} against < ${secs(LEDGER_BUDGET_MS)}`
        const detail = `round trip; engine in host B ${secs(led?.runMs)}; ${load.text}`
        if (v.judged || r.ms < LEDGER_BUDGET_MS) check(r.ms < LEDGER_BUDGET_MS, label, detail)
        else exception(label, `${detail}; ${RULING_7}`)
      }
    }

    // 60 Hz scrub.
    console.log('scrub: one computeChart per frame at 60 Hz for 5 s, one coalesceKey:')
    {
      await eld.start(run)
      const r = await run.page.evaluate(rendererScrub, { input: N.input, settings: N.settings, hz: 60, seconds: 5 })
      const block = await eld.stop(run)
      const ok = r.answers.filter((a) => a.ok)
      const cancelled = r.answers.filter((a) => a.code === 'CANCELLED')
      const other = r.answers.filter((a) => !a.ok && a.code !== 'CANCELLED')
      const okOrder = ok.map((a) => a.s)
      const inOrder = okOrder.every((s, i) => i === 0 || s > okOrder[i - 1])
      const last = r.answers.find((a) => a.s === r.sent - 1)
      const okMs = ok.map((a) => a.ms)
      report.phases.scrub = { sent: r.sent, ok: ok.length, cancelled: cancelled.length, other: other.length, chartsPerSecond: ok.length / (r.spanMs / 1000), okLatency: { p50: pct(okMs, 50), p95: pct(okMs, 95) }, mainBlock: block }
      console.log(
        `  ${r.sent} requests: ${ok.length} charts, ${cancelled.length} CANCELLED (overtaken), ${other.length} other; ` +
          `${report.phases.scrub.chartsPerSecond.toFixed(1)} charts/s; answered charts p50 ${ms(pct(okMs, 50))}, p95 ${ms(pct(okMs, 95))}\n` +
          `    ${blockText(block)}`,
      )
      check(r.answers.length === r.sent && other.length === 0, 'every scrub request answers with its chart or CANCELLED')
      check(inOrder, 'scrub charts arrive in request order (no stale chart after a newer one)')
      check(last?.ok === true, 'the last scrub request answers with its chart', last ? (last.ok ? `hour ${last.hour}` : last.code) : 'missing')
      check(pct(okMs, 95) <= 4 * (1000 / 60), 'answered scrub charts arrive within four frames (p95)', ms(pct(okMs, 95)))
    }

    // Cancelling a running ledger.
    console.log('a running 80-year ledger overtaken by a newer request (same coalesceKey):')
    {
      const r = await run.page.evaluate(
        async ({ input, settings, jdUt }) => {
          const api = globalThis.jyotish
          const long = api.transitLedger({ input, settings, startJdUt: jdUt, endJdUt: jdUt + 80 * 365.25, coalesceKey: 'bench-ledger' })
          await new Promise((res) => setTimeout(res, 300))
          const t = performance.now()
          let firstMs = null
          const first = long.then((x) => ((firstMs = performance.now() - t), x))
          const second = await api.transitLedger({ input, settings, startJdUt: jdUt, endJdUt: jdUt + 365.25, coalesceKey: 'bench-ledger' })
          const secondMs = performance.now() - t
          const f = await first
          return { first: { ok: f.ok, code: f.ok ? null : f.error.code, ms: firstMs }, second: { ok: second.ok, code: second.ok ? null : second.error.code, ms: secondMs } }
        },
        { input: N.input, settings: N.settings, jdUt: N.jdUt },
      )
      const alone = L.ledgerYear.roundTrip.p50
      report.phases.ledgerCancel = { ...r, oneYearAloneMs: alone, stopMs: r.second.ms - alone }
      console.log(`  overtaken ledger: ${r.first.code ?? 'answered'} after ${ms(r.first.ms)}; newer 1-year ledger answered after ${ms(r.second.ms)} (alone: ${ms(alone)})`)
      check(r.first.code === 'CANCELLED' && r.first.ms < 50, 'the overtaken ledger answers CANCELLED at once', ms(r.first.ms))
      check(r.second.ok && r.second.ms - alone < 1000, 'the newer ledger answers; the old one stopped within the grace period', `${ms(r.second.ms - alone)} beyond a lone 1-year ledger`)
    }

    // Crash recovery.
    console.log('crash recovery: host A killed (SIGKILL) during a computeChart:')
    {
      const before = hostProc(await processes(run), 'interactive')
      const reference = await run.page.evaluate(async ({ input, settings }) => JSON.stringify(await globalThis.jyotish.computeChart({ input, settings })), { input: N.input, settings: N.settings })
      await run.page.evaluate(({ input, settings }) => {
        globalThis.__benchCrash = { t0: performance.now(), p: globalThis.jyotish.computeChart({ input, settings }) }
      }, { input: N.input, settings: N.settings })
      await sleep(5)
      process.kill(before.pid, 'SIGKILL')
      const r = await run.page.evaluate(async () => {
        const res = await globalThis.__benchCrash.p
        return { ms: performance.now() - globalThis.__benchCrash.t0, json: JSON.stringify(res), ok: res.ok, code: res.ok ? null : res.error.code }
      })
      const after = hostProc(await processes(run), 'interactive')
      const restartLog = [...run.err, ...run.out].find((l) => l.includes('the interactive calculation engine stopped unexpectedly'))
      report.phases.crash = { recoveredMs: r.ms, killedPid: before.pid, newPid: after?.pid ?? null, log: restartLog ?? null }
      console.log(`  killed pid ${before.pid}; the request answered ${r.ok ? 'with its chart' : r.code} after ${ms(r.ms)}; new host pid ${after?.pid ?? 'none'}`)
      check(r.ok && r.json === reference, 'the request in flight is replayed on a new host and answers the same chart')
      check(after !== undefined && after.pid !== before.pid, 'host A was restarted')
      check(restartLog !== undefined, 'main logged the restart', restartLog ?? '')
    }

    // Start-up, memory, the engine never in main.
    const mem = (p) => (p ? `${(p.workingSetKB / 1024).toFixed(0)} MB (peak ${(p.peakKB / 1024).toFixed(0)} MB)` : 'n/a')
    {
      const ready = run.metrics.filter((e) => e.event === 'ready')
      const procs = await processes(run)
      const main = procs.find((p) => p.type === 'Browser')
      const tab = procs.find((p) => p.type === 'Tab')
      report.startup = ready
      report.memory = procs
      console.log(`start-up: ${ready.map((e) => `${e.role} ready ${ms(e.sinceForkMs)} after fork (engine ${ms(e.startupMs)})`).join('; ')}`)
      console.log(
        `memory (working set): main ${mem(main)}, renderer ${mem(tab)}, host A ${mem(hostProc(procs, 'interactive'))}, host B ${mem(hostProc(procs, 'background'))} ` +
          `(plan-fixes E18 estimated about ${PLAN_HOST_MB} MB per host; host B holds the heap an 80-year ledger grew until its idle exit)`,
      )
      report.engineInMain = await swephInMain(run)
      check(report.engineInMain === false, 'main never loaded the engine: sweph is not in its module cache (the utility hosts compute)')
    }

    // Host B's idle exit, then a restart on demand.
    console.log('host B idle exit (60 s without a request), then a ledger on demand:')
    {
      const t0 = Date.now()
      let gone = false
      while (Date.now() - t0 < 75_000) {
        if (hostProc(await processes(run), 'background') === undefined) {
          gone = true
          break
        }
        await sleep(1000)
      }
      const idleLog = run.out.find((l) => l.includes('the background calculation engine had no request for'))
      const crashLog = [...run.err, ...run.out].find((l) => l.includes('the background calculation engine stopped unexpectedly'))
      check(gone && idleLog !== undefined, 'host B stopped after its idle time, and main logged it as an idle exit', idleLog ?? `${gone ? 'stopped' : 'still running'} after ${((Date.now() - t0) / 1000).toFixed(0)} s of polling`)
      check(crashLog === undefined, 'the idle exit was not taken for a crash', crashLog ?? '')
      const from = run.metrics.length
      const r = await run.page.evaluate(
        async ({ input, settings, jdUt }) => {
          const t = performance.now()
          const x = await globalThis.jyotish.transitLedger({ input, settings, startJdUt: jdUt, endJdUt: jdUt + 365.25 })
          return { ms: performance.now() - t, ok: x.ok, code: x.ok ? null : x.error.code }
        },
        { input: N.input, settings: N.settings, jdUt: N.jdUt },
      )
      const ready = run.metrics.slice(from).find((e) => e.event === 'ready' && e.role === 'background')
      const procs = await processes(run)
      report.phases.idleExit = { stopped: gone, coldLedgerMs: r.ms, ready: ready ?? null, hostB: hostProc(procs, 'background') ?? null }
      console.log(`  a 1-year ledger after the idle exit: ${r.ok ? 'answered' : r.code} in ${ms(r.ms)} (host B ready ${ms(ready?.sinceForkMs)} after fork; alone, warm: ${ms(L.ledgerYear.roundTrip.p50)}); host B now ${mem(hostProc(procs, 'background'))}`)
      check(r.ok && hostProc(procs, 'background') !== undefined && ready !== undefined, 'the next ledger started host B again and answered')
    }

    console.log('main-thread work per request (p95 decode + median IPC serialise, budget ≤ 5 ms):')
    for (const p of Object.values(L)) {
      const w = p.mainWork
      check(w.totalMs <= 5, `${p.label}: main works ${ms(w.totalMs)} per request`, `decode p95 ${ms(w.decodeP95)} + IPC serialise ${ms(w.serializeP50)}`)
    }
    {
      const w = report.phases.ledger80.mainWork
      const detail = `decode ${ms(w.decodeP95)} + IPC serialise ${ms(w.serializeP50)}`
      check(w.totalMs <= 5, `80-year ledger: main works ${ms(w.totalMs)} on its result`, w.totalMs <= 5 ? detail : `${detail}; ${STRUCTURAL}`)
    }

    const idle = report.phases.idle
    const phases = [
      ...Object.values(L).map((p) => [p.label, p.mainBlock, false]),
      ['80-year ledger + charts', report.phases.ledger80.mainBlock, true],
      ['60 Hz scrub', report.phases.scrub.mainBlock, false],
    ]
    console.log(`main-thread blocking: the stalls main caused itself, per phase (budget ≤ 5 ms; idle: ${ms(idle.busyMaxMs)}):`)
    for (const [label, b, structural] of phases) {
      const detail = `in a ${ms(b.busyWallMs)} stall with ${ms(b.busyGcMs)} of GC${gcKinds(b)}; ${b.busyOver5} of ${b.ticks} ticks over 5 ms; p99 ${ms(b.busyP99Ms)}`
      check(b.busyMaxMs <= 5, `${label}: main stalled itself at most ${ms(b.busyMaxMs)}`, structural && b.busyMaxMs > 5 ? `${detail}; ${STRUCTURAL}` : detail)
    }
    console.log(`main-thread blocking: event-loop delay per phase (budget ≤ 5 ms; idle floor max ${ms(idle.maxMs)}, p99 ${ms(idle.p99Ms)}):`)
    for (const [label, b, structural] of phases) {
      if (idle.maxMs <= 5) check(b.maxMs <= 5, `${label}: event-loop delay max ${ms(b.maxMs)}`, structural && b.maxMs > 5 ? `p99 ${ms(b.p99Ms)}; ${STRUCTURAL}` : `p99 ${ms(b.p99Ms)}`)
      else notJudged(`${label}: event-loop delay max ${ms(b.maxMs)}, p99 ${ms(b.p99Ms)}`, `the idle floor already holds a ${ms(idle.maxMs)} stall, the scheduler's: judged above by main's own stalls`)
    }
    report.mainErrors = run.err.filter((l) => !/stopped unexpectedly|; restarting it/.test(l) && /\[main\]|\[engine-host|\[ipc\]|Error:|:ERROR:|:FATAL:/.test(l))
    check(report.mainErrors.length === 0 && run.pageErrors.length === 0, 'no main-process or page errors', [...report.mainErrors, ...run.pageErrors].slice(0, 3).join(' | '))
  } finally {
    await run.close()
  }

  if (OPTS.control) {
    console.log('control: the same natal chart with the engine on the main thread (JYOTISH_ENGINE_HOST=in-process):')
    const c = await launchApp({ JYOTISH_ENGINE_HOST: 'in-process' })
    try {
      const N = await natal(c)
      check(c.out.some((l) => l.includes('JYOTISH_ENGINE_HOST=in-process')) && hostProc(await processes(c), 'interactive') === undefined, 'control run has no utility host')
      check((await swephInMain(c)) === true, 'control: the instrument sees the engine in main when it runs there (sweph in its module cache)')
      const m = Math.ceil(OPTS.rounds / 2)
      report.control = {
        chartSensitivity: await controlPhase(c, m, 'computeChart (sensitivity on)', { input: N.input, settings: N.settings }),
        chart: await controlPhase(c, m, 'computeChart (sensitivity off)', { input: N.input, settings: N.settings, opts: { sensitivity: false } }),
      }
    } finally {
      await c.close()
    }
    console.log('D36, host A against the control (same build and session; host = engine in host A + host overhead):')
    for (const k of ['chartSensitivity', 'chart']) {
      const h = L[k]
      const ctl = report.control[k]
      console.log(
        `  ${h.label}: host p50 ${ms(h.host.p50)}, p95 ${ms(h.host.p95)} = engine p50 ${ms(h.engine.p50)}, p95 ${ms(h.engine.p95)} + overhead p50 ${ms(h.overhead.p50)}, p95 ${ms(h.overhead.p95)} ` +
          `(queue ${ms(h.overhead.queuedP50)}, serialize ${ms(h.overhead.serializeP50)}, messages ${ms(h.overhead.messagesP50)}, decode ${ms(h.overhead.decodeP50)}); ` +
          `renderer round trip p50 ${ms(h.roundTrip.p50)}, p95 ${ms(h.roundTrip.p95)}\n` +
          `    control: engine on main p50 ${ms(ctl.engine.p50)}, p95 ${ms(ctl.engine.p95)}; renderer round trip p50 ${ms(ctl.roundTrip.p50)}, p95 ${ms(ctl.roundTrip.p95)} ` +
          `→ host − control round trip: p50 ${ms(h.roundTrip.p50 - ctl.roundTrip.p50)}, p95 ${ms(h.roundTrip.p95 - ctl.roundTrip.p95)}; engine in host − on main: p50 ${ms(h.engine.p50 - ctl.engine.p50)}`,
      )
    }
  }
  report.machine.loadavgEnd = loadavg()
  return report
}

// ---------------------------------------------------------------------------------------------------
// --via-host
// ---------------------------------------------------------------------------------------------------

/** mulberry32: a small deterministic PRNG. */
function prng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Cases in oracle/gen_cases.py's format: a file, or `count` drawn over its random ranges. */
function loadCases() {
  if (OPTS.cases) {
    const cases = JSON.parse(readFileSync(OPTS.cases, 'utf8'))
    if (!Array.isArray(cases) || cases.length === 0) usage(`${OPTS.cases} holds no cases`)
    return cases
  }
  const rnd = prng(OPTS.seed)
  const JD_1900 = 2415020.5 // 1900-01-01 00:00 UT
  const JD_2101 = 2488434.5 // 2101-01-01 00:00 UT
  return Array.from({ length: OPTS.count }, (_, i) => {
    const lon = -180 + 360 * rnd()
    return { id: `r${i}`, jd_ut: JD_1900 + (JD_2101 - JD_1900) * rnd(), lat: -60 + 126 * rnd(), lon, alt: 0, tz_offset_hours: Math.round((lon / 15) * 2) / 2 }
  })
}

/** A case as the bridge's ChartInput: jd_ut rounded to the second, at its fixed offset. */
function caseInput(c) {
  const offsetMin = Math.round(c.tz_offset_hours * 60)
  const d = new Date(Math.round((c.jd_ut - 2440587.5) * 86400) * 1000 + offsetMin * 60_000)
  return {
    name: `case ${c.id}`,
    dateTime: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds() },
    place: { name: `case ${c.id}`, lat: c.lat, lon: c.lon, elevation: c.alt ?? 0, tz: 'Etc/UTC' },
    timeMode: 'fixedOffset',
    fixedOffsetMinutes: offsetMin,
  }
}

/**
 * Settings profiles the --via-host requests rotate through (each a change to the app's default calc settings): the
 * Swiss Ephemeris state a host keeps between calls (sidereal mode, topocentric observer, node kind) differs between
 * them, so a request that inherited the previous request's state would not match the in-process run.
 */
const SETTINGS_VARIANTS = [
  { name: 'defaults', apply: () => undefined },
  {
    name: 'RAMAN, true node',
    apply: (s) => {
      s.core.ayanamsa.mode = 'RAMAN'
      s.core.nodes.type = 'true'
    },
  },
  {
    name: 'KRISHNAMURTI, topocentric',
    apply: (s) => {
      s.core.ayanamsa.mode = 'KRISHNAMURTI'
      s.core.positions.topocentric = true
    },
  },
  {
    name: 'TRUE_CITRA, true node, topocentric, true-solar daśā year',
    apply: (s) => {
      s.core.ayanamsa.mode = 'TRUE_CITRA'
      s.core.nodes.type = 'true'
      s.core.positions.topocentric = true
      s.dasha.dasha.yearLength = 'trueSolarSidereal'
    },
  },
]

/**
 * In the page: every request of a batch of cases, each Result envelope hashed. Case `v` sends its computeChart with
 * variant v, resolveTime with v+1, dayPanchanga with v+2, transitLedger with v+3 and computeMatch with v+1 (mod the
 * count), so consecutive requests on each host change settings; expandDasha uses its chart's settings.
 */
function rendererDigest({ batch, variants }) {
  const api = globalThis.jyotish
  const canon = (v) =>
    JSON.stringify(v, (_k, x) => {
      if (typeof x === 'number' && (Object.is(x, -0) || !Number.isFinite(x))) return `\u0000number:${Object.is(x, -0) ? '-0' : String(x)}`
      if (x === undefined) return '\u0000undefined'
      return x
    }) ?? '\u0000undefined'
  const digest = async (r) => {
    const s = canon(r)
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
    return { ok: r.ok, code: r.ok ? null : r.error.code, bytes: s.length, sha256: [...h].map((b) => b.toString(16).padStart(2, '0')).join('') }
  }
  return (async () => {
    const out = []
    const k = variants.length
    const tag = async (r, v) => ({ ...(await digest(r)), v })
    for (const { id, input, next, extra, v } of batch) {
      const res = {}
      const chart = await api.computeChart({ input, settings: variants[v % k] })
      res.computeChart = await tag(chart, v % k)
      res.resolveTime = await tag(await api.resolveTime({ input, settings: variants[(v + 1) % k] }), (v + 1) % k)
      const date = `${String(input.dateTime.year).padStart(4, '0')}-${String(input.dateTime.month).padStart(2, '0')}-${String(input.dateTime.day).padStart(2, '0')}`
      res.dayPanchanga = await tag(await api.dayPanchanga({ date, place: input.place, settings: variants[(v + 2) % k] }), (v + 2) % k)
      if (chart.ok) {
        const t = chart.value.dashas.vimshottari
        const md = t.periods[Math.min(2, t.periods.length - 1)]
        const parent = md.children?.[0] ?? md
        const { lat, lon, elevation } = input.place
        const req = { parent, depth: 1, jdBirthUt: chart.value.time.jdUt, settings: chart.value.settings, geo: { lat, lon, elevation }, ...(t.calendarZone ? { calendarZone: t.calendarZone } : {}) }
        res.expandDasha = await tag(await api.expandDasha(req), v % k)
        if (extra) {
          const l = await api.transitLedger({ input, settings: variants[(v + 3) % k], startJdUt: chart.value.time.jdUt, endJdUt: chart.value.time.jdUt + 365.25 })
          res.transitLedger = await tag(l, (v + 3) % k)
        }
      }
      if (extra && next) res.computeMatch = await tag(await api.computeMatch({ bride: input, groom: next, settings: variants[(v + 1) % k] }), (v + 1) % k)
      out.push({ id, res })
    }
    return out
  })()
}

async function digestRun(label, env, cases) {
  const run = await launchApp(env)
  try {
    const base = await run.page.evaluate(async () => {
      const s = await globalThis.jyotish.getSettings()
      if (!s.ok) throw new Error(s.error.message)
      return s.value.calc
    })
    const variants = SETTINGS_VARIANTS.map((x) => {
      const s = structuredClone(base)
      x.apply(s)
      return s
    })
    // Every 5th case adds a ledger and a match, so with 4 variants each one reaches host B (5 and 4 are coprime).
    const items = cases.map((c, i) => ({ id: String(c.id), input: caseInput(c), next: i + 1 < cases.length ? caseInput(cases[i + 1]) : null, extra: i % 5 === 0, v: i % SETTINGS_VARIANTS.length }))
    const t0 = performance.now()
    const out = new Map()
    for (let i = 0; i < items.length; i += 25) {
      for (const r of await run.page.evaluate(rendererDigest, { batch: items.slice(i, i + 25), variants })) out.set(r.id, r.res)
      process.stdout.write(`\r  ${label}: ${Math.min(i + 25, items.length)}/${items.length} cases`)
    }
    process.stdout.write('\n')
    const procs = await processes(run)
    const hosts = { interactive: hostProc(procs, 'interactive') !== undefined, background: hostProc(procs, 'background') !== undefined }
    const notice = run.out.some((l) => l.includes('JYOTISH_ENGINE_HOST=in-process'))
    return { out, hosts, notice, ms: performance.now() - t0, ready: run.metrics.filter((e) => e.event === 'ready'), errors: [...run.err.filter((l) => /\[main\]|\[engine-host|\[ipc\]|Error:|:FATAL:/.test(l)), ...run.pageErrors] }
  } finally {
    await run.close()
  }
}

async function viaHostRun() {
  const cases = loadCases()
  const source = OPTS.cases ? OPTS.cases : `${cases.length} cases, seed ${OPTS.seed}`
  console.log(`bench-host --via-host: ${source}; app ${PACKAGED ?? OPTS.app}`)
  const inProc = await digestRun('in-process host', { JYOTISH_ENGINE_HOST: 'in-process' }, cases)
  const viaHost = await digestRun('utility hosts  ', {}, cases)
  check(inProc.notice && !inProc.hosts.interactive && !inProc.hosts.background, 'the in-process run computed on the main thread (no utility host)')
  check(!viaHost.notice && viaHost.hosts.interactive && viaHost.hosts.background, 'the host run computed in the utility hosts (A and B)')
  const perChannel = {}
  const perVariant = SETTINGS_VARIANTS.map((x) => ({ name: x.name, requests: 0, identical: 0, ok: 0, byChannel: {} }))
  const mismatches = []
  for (const [id, a] of inProc.out) {
    const b = viaHost.out.get(id)
    for (const ch of new Set([...Object.keys(a), ...Object.keys(b ?? {})])) {
      const s = (perChannel[ch] ??= { requests: 0, identical: 0, ok: 0, errors: {}, jsonBytes: 0 })
      const x = a[ch]
      const y = b?.[ch]
      const pv = perVariant[x?.v ?? y?.v ?? 0]
      const same = Boolean(x && y && x.v === y.v && x.sha256 === y.sha256 && x.bytes === y.bytes)
      s.requests++
      pv.requests++
      pv.byChannel[ch] = (pv.byChannel[ch] ?? 0) + 1
      s.jsonBytes += x?.bytes ?? 0
      if (same) {
        s.identical++
        pv.identical++
      } else mismatches.push({ id, channel: ch, inProcess: x ?? null, viaHost: y ?? null })
      if (x?.ok) {
        s.ok++
        pv.ok++
      } else if (x) s.errors[x.code] = (s.errors[x.code] ?? 0) + 1
    }
  }
  let total = 0
  let same = 0
  for (const [ch, s] of Object.entries(perChannel)) {
    total += s.requests
    same += s.identical
    const errs = Object.entries(s.errors).map(([c, k]) => `${k} ${c}`).join(', ')
    console.log(`  ${ch.padEnd(14)} ${s.identical}/${s.requests} byte-identical (${s.ok} results${errs ? `, ${errs}` : ''}; ${kb(s.jsonBytes / s.requests)} of JSON per request)`)
  }
  for (const pv of perVariant) {
    const chans = Object.entries(pv.byChannel).map(([c, k]) => `${c} ${k}`).join(', ')
    console.log(`  variant "${pv.name}": ${pv.identical}/${pv.requests} byte-identical (${pv.ok} results; ${chans})`)
  }
  console.log(`  in-process run ${(inProc.ms / 1000).toFixed(1)} s, host run ${(viaHost.ms / 1000).toFixed(1)} s`)
  check(mismatches.length === 0 && viaHost.out.size === inProc.out.size, `every Result through the hosts is byte-identical to in-process (${same}/${total} requests, ${cases.length} cases)`, mismatches.slice(0, 3).map((m) => `${m.id}/${m.channel}`).join(', '))
  for (const pv of perVariant) {
    const reached = ['computeChart', 'resolveTime', 'dayPanchanga', 'expandDasha', 'transitLedger', 'computeMatch'].every((c) => (pv.byChannel[c] ?? 0) > 0)
    check(pv.requests > 0 && pv.identical === pv.requests && reached, `variant "${pv.name}": every channel, both hosts, byte-identical`, `${pv.identical}/${pv.requests}; ${pv.ok} results`)
  }
  check(inProc.errors.length === 0 && viaHost.errors.length === 0, 'no main-process or page errors in either run', [...inProc.errors, ...viaHost.errors].slice(0, 3).join(' | '))
  return { source, cases: cases.length, variants: SETTINGS_VARIANTS.map((x) => x.name), perChannel, perVariant, mismatches, inProcessMs: inProc.ms, viaHostMs: viaHost.ms, ready: viaHost.ready }
}

// ---------------------------------------------------------------------------------------------------

const report = OPTS.viaHost ? await viaHostRun() : await defaultRun()
report.checks = checks
const failed = checks.filter((c) => c.status === 'fail')
const judged = checks.filter((c) => !['not judged', 'exception', 'recorded', 'pending'].includes(c.status))
const unjudged = checks.filter((c) => c.status === 'not judged').length
const exceptions = checks.filter((c) => c.status === 'exception')
const recordedLines = checks.filter((c) => c.status === 'recorded')
const pendingLines = checks.filter((c) => c.status === 'pending')
report.summary = {
  judged: judged.length,
  failed: failed.map((c) => c.label),
  notJudged: unjudged,
  exceptions: exceptions.map((c) => c.label),
  recorded: recordedLines.map((c) => c.label),
  pending: pendingLines.map((c) => c.label),
}
if (OPTS.json) writeFileSync(OPTS.json, `${JSON.stringify(report, null, 2)}\n`)
const tail =
  (unjudged ? `; ${unjudged} not judged` : '') +
  (exceptions.length ? `; ${exceptions.length} recorded exception${exceptions.length === 1 ? '' : 's'}` : '') +
  (recordedLines.length ? `; ${recordedLines.length} recorded (REC)` : '') +
  (pendingLines.length ? `; ${pendingLines.length} pending (NOT_IMPLEMENTED)` : '')
if (failed.length === 0) console.log(`bench-host: ${judged.length} of ${judged.length} checks passed${tail}`)
else console.log(`bench-host: ${failed.length} of ${judged.length} checks FAILED${tail}:\n${failed.map((c) => `  - ${c.label}`).join('\n')}`)
if (exceptions.length) console.log(`bench-host: recorded exceptions (${RULING_7}):\n${exceptions.map((c) => `  - ${c.label}`).join('\n')}`)
process.exit(failed.length === 0 ? 0 : 1)
