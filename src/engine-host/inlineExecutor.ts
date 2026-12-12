/**
 * The executor of host A (plan E18; protocol HOST_ENGINE_THREAD): the engine on the host process's main thread, the
 * thread its supervisor (./server.ts) runs on. That thread runs at the user-interactive QoS; a worker thread would run
 * at the default QoS, which a busy machine serves last (the D36 latency budget, scripts/bench-host.mjs).
 *
 * A job runs to its end inside `run` (the engine is synchronous) and its value is `v8.serialize`d here, so main
 * receives the same payload as from host B's engine thread (./engineThread.ts). The supervisor reads no message while a
 * job runs, so there is never a running job to flag: `abort` does nothing and the engine's signal never fires (the
 * interactive channels do not read it; the transit ledger, which does, runs on host B).
 *
 * Loaded by ./utility.ts with a dynamic import for host A only, so host B's main thread never loads the engine or the
 * Swiss Ephemeris addon (D16: one thread per process uses it, there the engine thread).
 */
import { serialize } from 'node:v8'
import { initEphemeris, swissEphemerisVersion, tzdataVersion } from '@engine/index'
import { dispatchChannel, NEVER_ABORTED } from './channels'
import { cancelledError, HOST_MESSAGES, toWireError, type EngineVersions } from './protocol'
import type { ExecJob, ExecOutcome, Executor } from './server'

export interface InlineExecutorOptions {
  /** Directory with the Swiss Ephemeris files (resources/ephe). */
  ephePath: string
  /** Stamped into ChartResult.meta.appVersion. */
  appVersion: string
}

/**
 * The engine on the calling thread as an `Executor`. The Swiss Ephemeris must be initialised on this thread
 * (`startInlineExecutor` does it; the tests initialise it themselves).
 */
export function createInlineExecutor(appVersion: string): Executor {
  const ctx = { appVersion, signal: NEVER_ABORTED }
  let disposed = false
  return {
    sharesHostThread: true,
    async run(job: ExecJob): Promise<ExecOutcome> {
      if (disposed) return { ok: false, error: cancelledError(HOST_MESSAGES.disposed), runMs: 0 }
      const t0 = performance.now()
      let value: unknown
      try {
        value = dispatchChannel(job.channel, job.arg, ctx)
      } catch (e) {
        return { ok: false, error: toWireError(e), runMs: performance.now() - t0 }
      }
      const t1 = performance.now()
      let payload: Uint8Array
      try {
        // A copy into an ArrayBuffer of its own, as the engine thread sends it (Node may back a Buffer with a pool).
        payload = new Uint8Array(serialize(value))
      } catch (e) {
        return { ok: false, error: toWireError(e), runMs: t1 - t0 }
      }
      return { ok: true, payload, runMs: t1 - t0, serializeMs: performance.now() - t1 }
    },
    abort(): void {
      // Nothing to flag: a job runs to its end before the supervisor reads the message that would cancel it.
    },
    async dispose(): Promise<void> {
      disposed = true
    },
  }
}

/**
 * Initialises the Swiss Ephemeris on this thread and returns the executor with the library versions. Throws
 * EphemerisError (`EPHEMERIS_FILE`) when the files cannot be used (astro-core §1.1, §1.3: never a Moshier fallback),
 * which the host reports as `init-failed`.
 */
export function startInlineExecutor(opts: InlineExecutorOptions): { executor: Executor; versions: EngineVersions } {
  initEphemeris(opts.ephePath)
  return { executor: createInlineExecutor(opts.appVersion), versions: { sweVersion: swissEphemerisVersion(), tzdataVersion: tzdataVersion() } }
}
