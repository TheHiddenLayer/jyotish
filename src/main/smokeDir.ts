/**
 * Smoke mode's userData directory (index.ts, JYOTISH_SMOKE=1; SCOPE ruling C99). A caller that names one with
 * `--user-data-dir` gets it, and removes it itself (scripts/check-packaged.mjs does). Otherwise the run uses
 * `<tmpdir>/jyotish-smoke-<pid>`. Nothing removes that directory as the run ends: Chromium writes its profile files
 * (Local State, Preferences, Network Persistent State, Session Storage) into userData while the process shuts down,
 * after every hook the app can run, so a directory removed at `quit` or at the process's `exit` was written again by
 * the time the process had gone (measured on a development build, 2026-12-14). Instead each smoke run, as it starts,
 * removes every `jyotish-smoke-<pid>` directory whose process is no longer alive: what a run leaves lasts until the
 * next smoke run on the machine.
 */
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

/** A smoke run's own directory name: the prefix, then the decimal pid of the process that uses it. */
const SMOKE_DIR_RE = /^jyotish-smoke-(\d+)$/

/** Whether a process with this pid exists (signal 0 checks without signalling; EPERM: it exists under another user). */
export function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/**
 * Removes every `jyotish-smoke-<pid>` directory in `tmp` whose pid `alive` says is gone; returns the names removed, in
 * directory order. Other names, the `jyotish-smoke-` directories of other forms among them, are left alone.
 */
export function sweepDeadSmokeDirs(tmp: string, alive: (pid: number) => boolean, warn: (message: string) => void): string[] {
  let names: string[]
  try {
    names = readdirSync(tmp)
  } catch (e) {
    warn(`cannot list ${tmp} to remove the directories of earlier smoke runs: ${(e as Error).message}`)
    return []
  }
  const removed: string[] = []
  for (const name of names) {
    const m = SMOKE_DIR_RE.exec(name)
    if (m === null || alive(Number(m[1]))) continue
    try {
      rmSync(join(tmp, name), { recursive: true, force: true })
      removed.push(name)
    } catch (e) {
      warn(`cannot remove ${join(tmp, name)}, left by an earlier smoke run: ${(e as Error).message}`)
    }
  }
  return removed
}

/**
 * The smoke run's userData: `given` (the caller's `--user-data-dir`) when there is one; otherwise, after the sweep of
 * dead runs' directories, a fresh `<tmp>/jyotish-smoke-<pid>` (a directory of that name left by an earlier process that
 * had the same pid is emptied first).
 */
export function smokeUserData(o: { given: string | null; tmp: string; pid: number; alive?: (pid: number) => boolean; warn: (message: string) => void }): string {
  if (o.given !== null) return resolve(o.given)
  sweepDeadSmokeDirs(o.tmp, o.alive ?? processAlive, o.warn)
  const dir = join(o.tmp, `jyotish-smoke-${o.pid}`)
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  return dir
}
