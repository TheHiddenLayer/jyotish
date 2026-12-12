/**
 * The in-process engine host (plan E18 item 3): the engine on the calling thread, exactly as before E18. It answers
 * every request (nothing queues, so nothing coalesces). Used where there is no Electron main process (vitest) and
 * under the diagnostic switch `JYOTISH_ENGINE_HOST=in-process` (scripts/bench-host.mjs compares the two hosts in one
 * runtime with it).
 *
 * src/main/engineHost.ts loads this module with a dynamic import, only on those paths: the app's main bundle
 * (out/main/index.js) does not load the engine or the Swiss Ephemeris addon at start-up, since the utility hosts
 * compute (electron.vite.config.ts puts the engine in a chunk that only this module and the engine thread require).
 */
import { initEphemeris, swissEphemerisVersion, tzdataVersion } from '@engine/index'
import { NEVER_ABORTED, runChannel } from './channels'
import { engineHostOf, type EngineCall, type EngineHost } from './hostApi'
import type { EngineChannel } from './protocol'

/**
 * One answered request of the in-process host (`JYOTISH_HOST_METRICS=1` prints it as `[engine-host:metrics] {json}`,
 * like the utility hosts' `HostMetricEvent`): `runMs` is the engine call on the calling thread, i.e. on main in the
 * app. scripts/bench-host.mjs's control run reads it.
 */
export interface InProcessMetricEvent {
  event: 'response'
  role: 'in-process'
  channel: EngineChannel
  ok: boolean
  code?: string
  runMs: number
}

export interface InProcessHostOptions {
  /** Stamped into ChartResult.meta.appVersion. */
  appVersion: string
  /** Receives one event per answered request (default: none). */
  metrics?: (e: InProcessMetricEvent) => void
}

/**
 * The engine on the calling thread. The Swiss Ephemeris must already be initialised (`startInProcessEngineHost`, or
 * `initEphemeris` in tests); this function does not touch global engine state.
 */
export function createInProcessEngineHost(opts: InProcessHostOptions): EngineHost {
  let disposed = false
  const metrics = opts.metrics
  const call: EngineCall = async (channel, req) => {
    if (disposed) throw new Error('the engine host has been disposed')
    const ctx = { appVersion: opts.appVersion, signal: NEVER_ABORTED }
    if (metrics === undefined) return runChannel(channel, req, ctx)
    const t0 = performance.now()
    try {
      const value = runChannel(channel, req, ctx)
      metrics({ event: 'response', role: 'in-process', channel, ok: true, runMs: performance.now() - t0 })
      return value
    } catch (e) {
      const code = (e as { code?: unknown }).code
      metrics({ event: 'response', role: 'in-process', channel, ok: false, ...(typeof code === 'string' ? { code } : {}), runMs: performance.now() - t0 })
      throw e
    }
  }
  return engineHostOf(
    'in-process',
    call,
    () => ({ sweVersion: swissEphemerisVersion(), tzdataVersion: tzdataVersion() }),
    async () => {
      disposed = true
    },
  )
}

/**
 * Initialises the Swiss Ephemeris on the calling thread and returns the in-process host. Throws EphemerisError
 * (`EPHEMERIS_FILE`) when the files cannot be used (astro-core §1.1, §1.3: never a Moshier fallback).
 */
export function startInProcessEngineHost(opts: InProcessHostOptions & { ephePath: string }): EngineHost {
  initEphemeris(opts.ephePath)
  return createInProcessEngineHost(opts)
}
