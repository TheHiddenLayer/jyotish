/**
 * Entry of a host's engine thread (built to out/main/engine-host/engine-thread.js, electron.vite.config.ts). The logic
 * is in ./engineThread.ts.
 */
import { parentPort, workerData } from 'node:worker_threads'
import { runEngineThread } from './engineThread'
import type { EngineThreadData } from './protocol'

if (parentPort === null) throw new Error('engine-thread.js must run as a worker thread of an engine host')
runEngineThread(parentPort, workerData as EngineThreadData)
