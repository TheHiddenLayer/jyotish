/**
 * The e2e run's leftovers (test/e2e/lib/cleanup.mjs; IK.md §16; the lead's resource-leak request of 2026-12-13): a
 * profile dir registered with `removeAtExit` is gone however the process ends (a normal exit, a throw no one catches,
 * SIGHUP, SIGINT, SIGTERM), a signal ends the process with 128 + its number, and an app process registered with
 * `killAtExit` and still running is killed. Each case is a child Node process of its own, as the driver is.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const CLEANUP = resolve('test/e2e/lib/cleanup.mjs')

/** A dir with a file in it, as the profile dir is when the app has run. */
function profile(): string {
  const dir = mkdtempSync(join(tmpdir(), 'jyotish-e2e-cleanup-test-'))
  writeFileSync(join(dir, 'Preferences'), '{}')
  return dir
}

/** The child's script: `dir` registered, then `then` (its own source). */
const script = (then: string): string => `import { killAtExit, removeAtExit } from ${JSON.stringify(CLEANUP)}\nremoveAtExit(process.argv[1])\n${then}`

/** Runs `then` in a child that registered `dir`; resolves its exit code and signal once it ended. */
function run(dir: string, then: string, signal?: NodeJS.Signals): Promise<{ code: number | null; signal: string | null; out: string }> {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', script(then), dir], { stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    child.stdout.on('data', (d: Buffer) => {
      out += String(d)
      if (signal && out.includes('armed')) child.kill(signal)
    })
    child.on('error', fail)
    child.on('exit', (code, sig) => done({ code, signal: sig, out }))
  })
}

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

describe('cleanup.mjs: the profile dir is removed on every way out', () => {
  it('a normal exit removes it', () => {
    const dir = profile()
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', script(''), dir])
    expect(r.status).toBe(0)
    expect(existsSync(dir)).toBe(false)
  })

  it('a throw no one catches (a step that threw before the driver caught it) removes it; the process fails', () => {
    const dir = profile()
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', script("throw new Error('a step threw')"), dir])
    expect(r.status).toBe(1)
    expect(String(r.stderr)).toContain('a step threw')
    expect(existsSync(dir)).toBe(false)
  })

  it('SIGHUP, SIGINT and SIGTERM remove it and end the process with 129, 130 and 143', async () => {
    for (const [signal, code] of [
      ['SIGHUP', 129],
      ['SIGINT', 130],
      ['SIGTERM', 143],
    ] as const) {
      const dir = profile()
      const r = await run(dir, "console.log('armed')\nsetInterval(() => undefined, 1000)", signal)
      expect(r).toMatchObject({ code, signal: null })
      expect(existsSync(dir)).toBe(false)
    }
  }, 20_000)

  it('the app process still running when the run ends is killed with it, and its dir removed', async () => {
    const dir = profile()
    const app = "import { spawn } from 'node:child_process'\nconst app = spawn(process.execPath, ['-e', 'setInterval(() => undefined, 1000)'], { stdio: 'ignore' })\nkillAtExit(app)\nconsole.log(`app ${app.pid}`)\nthrow new Error('timed out')"
    const r = await run(dir, app)
    expect(r.code).toBe(1)
    const pid = Number(/app (\d+)/.exec(r.out)?.[1])
    expect(pid).toBeGreaterThan(0)
    // SIGKILL is sent before the child exits; the app is reaped a moment later
    for (let i = 0; i < 50 && alive(pid); i++) await new Promise((r) => setTimeout(r, 20))
    expect(alive(pid)).toBe(false)
    expect(existsSync(dir)).toBe(false)
  }, 20_000)
})
