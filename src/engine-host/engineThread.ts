/**
 * The engine thread of host B (plan E18; protocol HOST_ENGINE_THREAD; D16): the one thread of that utility process that
 * loads the Swiss Ephemeris and runs the engine. It initialises the ephemeris once, answers `ready` with the library
 * versions (or `init-failed`), then runs one job at a time and answers each with its value, `v8.serialize`d here and
 * transferred to the supervisor (protocol.ts), or with the engine's coded error.
 *
 * Cancellation: the supervisor writes 1 into the shared flag when the running job is no longer wanted; the job's
 * `signal.aborted` reads it, so the engine's long loops (transits §1.4) stop within one check interval, while this
 * thread is still busy. The supervisor clears the flag before it sends the next job.
 */
import { serialize } from 'node:v8'
import { initEphemeris, swissEphemerisVersion, tzdataVersion } from '@engine/index'
import { dispatchChannel, type HostSignal } from './channels'
import { ABORT_SLOT, toWireError, type EngineThreadData, type ThreadJob, type ThreadMessage } from './protocol'

/** The engine thread's end of its port (worker_threads `parentPort`). */
export interface ThreadPort {
  on(event: 'message', listener: (msg: ThreadJob) => void): unknown
  postMessage(msg: ThreadMessage, transfer: ArrayBuffer[]): void
}

/** The cancel flag as the engine reads it. */
export function sharedSignal(flag: SharedArrayBuffer): HostSignal {
  const view = new Int32Array(flag)
  return {
    get aborted(): boolean {
      return Atomics.load(view, ABORT_SLOT) === 1
    },
  }
}

/** Runs the engine thread on `port` (the entry, ./engine-thread.ts, passes worker_threads' parentPort and workerData). */
export function runEngineThread(port: ThreadPort, data: EngineThreadData): void {
  try {
    initEphemeris(data.ephePath)
    port.postMessage({ type: 'ready', versions: { sweVersion: swissEphemerisVersion(), tzdataVersion: tzdataVersion() } }, [])
  } catch (e) {
    port.postMessage({ type: 'init-failed', error: toWireError(e) }, [])
    return
  }
  const ctx = { appVersion: data.appVersion, signal: sharedSignal(data.flag) }
  port.on('message', (job) => {
    const t0 = performance.now()
    let value: unknown
    try {
      value = dispatchChannel(job.channel, job.arg, ctx)
    } catch (e) {
      port.postMessage({ type: 'done', id: job.id, ok: false, error: toWireError(e), runMs: performance.now() - t0 }, [])
      return
    }
    const t1 = performance.now()
    let payload: Uint8Array<ArrayBuffer>
    try {
      // A copy into an ArrayBuffer of its own, so it can be transferred (Node may back a Buffer with a shared pool).
      payload = new Uint8Array(serialize(value))
    } catch (e) {
      port.postMessage({ type: 'done', id: job.id, ok: false, error: toWireError(e), runMs: t1 - t0 }, [])
      return
    }
    const t2 = performance.now()
    port.postMessage({ type: 'done', id: job.id, ok: true, payload, runMs: t1 - t0, serializeMs: t2 - t1 }, [payload.buffer])
  })
}
