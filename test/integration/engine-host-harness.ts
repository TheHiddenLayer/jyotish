/**
 * Test doubles for the engine host (plan E18): the real supervisor (src/engine-host/server.ts) and the real main-side
 * client (src/main/engineHost.ts) connected through an in-memory "utility process". Messages cross it by structured
 * clone, one event-loop turn later, as they do between Electron processes; the engine runs on the test's own thread
 * (`inlineExecutor`: host A's real executor, src/engine-host/inlineExecutor.ts, with the real engine) or is a scripted
 * fake (`scriptedExecutor`, which can also play an engine that shares the supervisor's thread). A process can be
 * frozen (`MemoryHostProcess.freeze`) and thawed: meanwhile messages to and from it wait, as for a host whose only
 * thread is busy in a calculation.
 *
 * `buildEngineThread` bundles the real engine thread (src/engine-host/engine-thread.ts) with Vite, as
 * electron.vite.config.ts does for the app, so `startWorkerExecutor` can be tested on a real worker thread.
 *
 * Temporary folders: `tempDir` makes one and records it; `removeTempDirs` (each test file's afterAll) deletes every one
 * recorded, the engine-thread build included. rmSync does not follow the build's node_modules symlink.
 */
import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { PassThrough } from 'node:stream'
import { serialize } from 'node:v8'
import { createInlineExecutor } from '../../src/engine-host/inlineExecutor'
import type { EngineVersions, HostInit, HostRole, MainToHost } from '../../src/engine-host/protocol'
import { serveEngineHost, type EngineHostServer, type ExecJob, type ExecOutcome, type Executor } from '../../src/engine-host/server'
import type { HostProcess } from '../../src/main/engineHost'

export const TEST_VERSIONS: EngineVersions = { sweVersion: 'test-swe', tzdataVersion: 'test-tz' }

const tempDirs: string[] = []

/** A new temporary folder (prefix `jy-<name>-`), deleted by `removeTempDirs`. */
export function tempDir(name: string): string {
  const dir = mkdtempSync(join(tmpdir(), `jy-${name}-`))
  tempDirs.push(dir)
  return dir
}

/** Deletes every folder `tempDir` made (and `buildEngineThread`'s). */
export function removeTempDirs(): void {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
}

/** Host A's executor (the real engine on the calling thread; this process initialised the Swiss Ephemeris). */
export function inlineExecutor(appVersion: string): Executor {
  return createInlineExecutor(appVersion)
}

/** One job of `scriptedExecutor`, settled by the test. */
export interface ScriptedJob {
  job: ExecJob
  resolveValue(value: unknown): void
  resolveError(code: string, message: string): void
  settled: boolean
}

/**
 * An executor whose jobs finish when the test says so; records aborts. `sharesHostThread` plays host A's engine (on the
 * supervisor's thread) for the supervisor's scheduling; the test itself keeps that thread free.
 */
export function scriptedExecutor(opts: { sharesHostThread?: boolean } = {}): Executor & { jobs: ScriptedJob[]; aborts: number[] } {
  const ex = {
    sharesHostThread: opts.sharesHostThread ?? false,
    jobs: [] as ScriptedJob[],
    aborts: [] as number[],
    current: null as ScriptedJob | null,
    run(job: ExecJob): Promise<ExecOutcome> {
      return new Promise<ExecOutcome>((res) => {
        const s: ScriptedJob = {
          job,
          settled: false,
          resolveValue(value) {
            if (s.settled) return
            s.settled = true
            ex.current = null
            res({ ok: true, payload: new Uint8Array(serialize(value)), runMs: 1, serializeMs: 0 })
          },
          resolveError(code, message) {
            if (s.settled) return
            s.settled = true
            ex.current = null
            res({ ok: false, error: { name: 'TestError', code, message }, runMs: 1 })
          },
        }
        ex.current = s
        ex.jobs.push(s)
      })
    },
    abort() {
      if (ex.current !== null) ex.aborts.push(ex.current.job.id)
    },
    async dispose() {},
  }
  return ex
}

/** Lets every pending message and timer of the current turn run (in-memory messages travel one setImmediate). */
export const turn = (n = 3): Promise<void> =>
  new Promise((res) => {
    let left = n
    const step = (): void => {
      if (--left <= 0) res()
      else setImmediate(step)
    }
    setImmediate(step)
  })

/** An in-memory utility process running the real supervisor. */
export class MemoryHostProcess extends EventEmitter implements HostProcess {
  readonly stdout = new PassThrough()
  readonly stderr = new PassThrough()
  /** Everything main sent, in order. */
  readonly received: MainToHost[] = []
  server: EngineHostServer | null = null
  alive = true
  /** Frozen: its messages wait (its only thread is busy), until `thaw`. */
  frozen = false
  private readonly held: { toMain: (() => void)[]; toHost: (() => void)[] } = { toMain: [], toHost: [] }
  private readonly toHost: ((m: unknown) => void)[] = []

  constructor(
    readonly role: HostRole,
    createExecutor: (init: HostInit) => Promise<{ executor: Executor; versions: EngineVersions }>,
    opts: { spawn?: boolean } = {},
  ) {
    super()
    void serveEngineHost(
      {
        onMessage: (l) => this.toHost.push(l),
        post: (m) => {
          const copy = structuredClone(m)
          const send = (): void => {
            setImmediate(() => {
              if (this.alive) this.emit('message', copy)
            })
          }
          if (this.frozen) this.held.toMain.push(send)
          else send()
        },
      },
      { createExecutor, log: () => undefined },
    ).then((s) => {
      this.server = s
    })
    if (opts.spawn !== false) setImmediate(() => this.emit('spawn'))
  }

  postMessage(message: MainToHost): void {
    if (!this.alive) return
    const copy = structuredClone(message)
    this.received.push(copy)
    const deliver = (): void => {
      setImmediate(() => {
        if (this.alive) for (const l of this.toHost) l(copy)
      })
    }
    if (this.frozen) this.held.toHost.push(deliver)
    else deliver()
  }

  /** From now on the host's messages wait, both ways, as while its only thread is inside a calculation. */
  freeze(): void {
    this.frozen = true
  }

  /** The thread returns: what the host posted meanwhile goes out first, then it reads what waited for it. */
  thaw(): void {
    this.frozen = false
    for (const f of this.held.toMain.splice(0)) f()
    for (const f of this.held.toHost.splice(0)) f()
  }

  kill(): boolean {
    this.exit(0)
    return true
  }

  /** The process ends (`kill`, or a crash with `code`). */
  exit(code: number): void {
    if (!this.alive) return
    this.alive = false
    void this.server?.dispose()
    setImmediate(() => this.emit('exit', code))
  }
}

/** A fork function for `startUtilityEngineHost` that records every process it starts. */
export function memoryFork(createExecutor: (role: HostRole, init: HostInit) => Promise<{ executor: Executor; versions: EngineVersions }>): {
  fork: (role: HostRole) => MemoryHostProcess
  procs: MemoryHostProcess[]
  of: (role: HostRole) => MemoryHostProcess[]
} {
  const procs: MemoryHostProcess[] = []
  return {
    procs,
    of: (role) => procs.filter((p) => p.role === role),
    fork: (role) => {
      const p = new MemoryHostProcess(role, (init) => createExecutor(role, init))
      procs.push(p)
      return p
    },
  }
}

/**
 * Bundles src/engine-host/engine-thread.ts for Node (CommonJS, sweph and luxon external), into a temporary directory
 * (`tempDir`, so `removeTempDirs` deletes it) whose `node_modules` points at the project's. Returns the script path.
 */
export async function buildEngineThread(): Promise<string> {
  const { build } = await import('vite')
  const dir = tempDir('engine-thread')
  symlinkSync(resolve('node_modules'), join(dir, 'node_modules'), 'dir')
  await build({
    configFile: false,
    logLevel: 'warn',
    resolve: { alias: { '@engine': resolve('src/engine'), '@shared': resolve('src/shared') } },
    build: {
      ssr: true,
      outDir: dir,
      emptyOutDir: false,
      target: 'node22',
      minify: false,
      reportCompressedSize: false,
      rolldownOptions: {
        input: { 'engine-thread': resolve('src/engine-host/engine-thread.ts') },
        external: ['sweph', 'luxon', 'electron', ...builtinModules.flatMap((m) => [m, `node:${m}`])],
        output: { format: 'cjs', entryFileNames: '[name].cjs', chunkFileNames: '[name].cjs' },
      },
    },
    ssr: { noExternal: true },
  })
  return join(dir, 'engine-thread.cjs')
}
