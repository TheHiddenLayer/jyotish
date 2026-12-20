/**
 * Smoke mode's userData directory (src/main/smokeDir.ts; SCOPE ruling C99, after the lead's resource-leak request of
 * 2026-12-13): the caller's `--user-data-dir` when given; otherwise `<tmpdir>/jyotish-smoke-<pid>`, and each smoke run
 * removes, as it starts, every `jyotish-smoke-<pid>` directory whose process is gone. No detached waiter.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { processAlive, smokeUserData, sweepDeadSmokeDirs } from '../../src/main/smokeDir'

const ROOT = mkdtempSync(join(tmpdir(), 'jyotish-smokedir-test-'))
afterAll(() => rmSync(ROOT, { recursive: true, force: true }))

/** The pid of a process that has exited (a child that ends at once, awaited). */
async function deadPid(): Promise<number> {
  const p = spawn(process.execPath, ['-e', ''], { stdio: 'ignore' })
  await new Promise((res) => p.once('exit', res))
  return p.pid as number
}

/** A fresh temporary folder holding `names` as directories, each with a file in it. */
function folder(names: readonly string[]): string {
  const tmp = mkdtempSync(join(ROOT, 'tmp-'))
  for (const n of names) {
    mkdirSync(join(tmp, n))
    writeFileSync(join(tmp, n, 'Local State'), '{}')
  }
  return tmp
}

describe('smoke userData (src/main/smokeDir.ts, SCOPE C99)', () => {
  it('processAlive: this process is, an exited child is not', async () => {
    expect(processAlive(process.pid)).toBe(true)
    expect(processAlive(await deadPid())).toBe(false)
  })

  it('the sweep removes the directories of dead runs only, whole, and leaves every other name alone', async () => {
    const dead = await deadPid()
    const keep = ['jyotish-smoke-abc123', 'jyotish-smoke-', 'jyotish-smoke-12a', 'jyotish-e2e-artifact-1', `x-jyotish-smoke-${dead}`, `jyotish-smoke-${process.pid}`]
    const tmp = folder([`jyotish-smoke-${dead}`, ...keep])
    const warnings: string[] = []
    const alive = (pid: number): boolean => pid === process.pid
    expect(sweepDeadSmokeDirs(tmp, alive, (m) => warnings.push(m))).toEqual([`jyotish-smoke-${dead}`])
    expect(readdirSync(tmp).sort()).toEqual([...keep].sort())
    expect(readFileSync(join(tmp, `jyotish-smoke-${process.pid}`, 'Local State'), 'utf8')).toBe('{}')
    expect(warnings).toEqual([])
    // the real liveness check gives the same answer
    const again = folder([`jyotish-smoke-${dead}`, `jyotish-smoke-${process.pid}`])
    expect(sweepDeadSmokeDirs(again, processAlive, () => undefined)).toEqual([`jyotish-smoke-${dead}`])
    expect(readdirSync(again)).toEqual([`jyotish-smoke-${process.pid}`])
  })

  it('a folder that cannot be listed is reported, not thrown', () => {
    const warnings: string[] = []
    expect(sweepDeadSmokeDirs(join(ROOT, 'missing'), () => false, (m) => warnings.push(m))).toEqual([])
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toMatch(/^cannot list .*missing to remove the directories of earlier smoke runs: ENOENT/)
  })

  it('without --user-data-dir: the dead runs are swept, then a fresh jyotish-smoke-<pid> is made (emptied if an earlier process with the pid left one)', async () => {
    const dead = await deadPid()
    const tmp = folder([`jyotish-smoke-${dead}`, 'jyotish-smoke-4242'])
    const dir = smokeUserData({ given: null, tmp, pid: 4242, alive: (pid) => pid === 4242, warn: () => undefined })
    expect(dir).toBe(join(tmp, 'jyotish-smoke-4242'))
    expect(readdirSync(tmp)).toEqual(['jyotish-smoke-4242'])
    expect(readdirSync(dir)).toEqual([])
  })

  it('with --user-data-dir: that directory, resolved; nothing is made or swept in the temporary folder', async () => {
    const dead = await deadPid()
    const tmp = folder([`jyotish-smoke-${dead}`])
    const given = join(ROOT, 'caller-owned')
    expect(smokeUserData({ given, tmp, pid: 4243, warn: () => undefined })).toBe(given)
    expect(smokeUserData({ given: 'relative/ud', tmp, pid: 4243, warn: () => undefined })).toBe(resolve('relative/ud'))
    expect(readdirSync(tmp)).toEqual([`jyotish-smoke-${dead}`])
    expect(existsSync(given)).toBe(false)
  })
})
