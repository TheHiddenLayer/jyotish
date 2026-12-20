/**
 * What a run leaves behind, removed on every way out of the process (IK.md §16; the lead's resource-leak request of
 * 2026-12-13): the throw-away Electron profile dir (`jyotish-e2e-*`, about 7 MB) and the app's process. `finish` removes
 * them as it always did; a step that throws is caught by the driver, which then calls `finish`; and the process's own
 * exit, SIGINT, SIGTERM and SIGHUP (a closed terminal) remove whatever is left, so a run that throws outside a step,
 * times out or is stopped leaves nothing in the system temp dir. The screenshots and the report stay: they are what
 * the run is for.
 */
import { rmSync } from 'node:fs'

const dirs = new Set()
const procs = new Set()
let armed = false

/** Kills each app process still running and removes each dir, once (a dir gone is no error). */
export function sweep() {
  for (const p of procs) if (p.exitCode === null && p.signalCode === null) p.kill('SIGKILL')
  procs.clear()
  for (const d of dirs) rmSync(d, { recursive: true, force: true, maxRetries: 3 })
  dirs.clear()
}

/** The process's exit and SIGINT, SIGTERM or SIGHUP sweep first; a signal then ends the process as the shell expects (128 + its number). */
function arm() {
  if (armed) return
  armed = true
  process.on('exit', sweep)
  for (const [signal, code] of [
    ['SIGHUP', 129],
    ['SIGINT', 130],
    ['SIGTERM', 143],
  ])
    process.on(signal, () => {
      sweep()
      process.exit(code)
    })
}

/** Removes `dir` when the process ends, however it ends, unless `sweep` has removed it first. */
export function removeAtExit(dir) {
  arm()
  dirs.add(dir)
}

/** Kills the app's `proc` (a ChildProcess) when the process ends with it still running. */
export function killAtExit(proc) {
  arm()
  procs.add(proc)
}
