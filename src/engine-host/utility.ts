/**
 * An engine host as an Electron utility process (plan E18; D16): binds the supervisor (./server.ts) to
 * `process.parentPort` and starts the engine where the host's role says (protocol HOST_ENGINE_THREAD): host A on this
 * process's main thread (./inlineExecutor.ts, loaded on that path only), host B on one worker thread
 * (./workerExecutor.ts → ./engine-thread.js). The entry (./index.ts) passes its own directory, where the engine
 * thread's file sits.
 */
import { join } from 'node:path'
import { ENGINE_THREAD_ENTRY, HOST_ENGINE_THREAD, type EngineVersions, type HostInit } from './protocol'
import { serveEngineHost, type Executor } from './server'
import { startWorkerExecutor } from './workerExecutor'

export function runUtilityHost(dir: string): void {
  const port = process.parentPort
  if (port === undefined) throw new Error('engine-host/index.js must be started with utilityProcess.fork')
  void serveEngineHost(
    { onMessage: (listener) => port.on('message', (e) => listener(e.data)), post: (msg) => port.postMessage(msg) },
    { createExecutor: (init) => createHostExecutor(init, join(dir, ENGINE_THREAD_ENTRY)) },
  )
}

/**
 * The engine of a host, for its `init`: on the calling thread for host A, on a worker thread running `threadScript`
 * (the built ./engine-thread.js) for host B. Rejects with the engine's error when it cannot start (EPHEMERIS_FILE).
 */
export async function createHostExecutor(init: HostInit, threadScript: string): Promise<{ executor: Executor; versions: EngineVersions }> {
  if (HOST_ENGINE_THREAD[init.role] === 'host-main') {
    const { startInlineExecutor } = await import('./inlineExecutor')
    return startInlineExecutor({ ephePath: init.ephePath, appVersion: init.appVersion })
  }
  return startWorkerExecutor({ script: threadScript, ephePath: init.ephePath, appVersion: init.appVersion })
}
