/**
 * The startup notice of a library that hides files or cannot save (src/main/vault.ts; hotfix H4, reworded by plan E1;
 * D33): it never delays the library, prints instead of a modal under JYOTISH_SMOKE / JYOTISH_E2E, and otherwise
 * attaches its modal to the main window only once that window has been shown (never before the first paint), and not
 * at all when the window closed first. While the key was refused or no Keychain exists, its "Quit and Reopen" button
 * relaunches the app. Electron is replaced by a fake (safeStorage: AES-256-GCM under a per-test key; the dialog and
 * the relaunch are spies).
 */
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const electron = vi.hoisted(() => ({
  available: true,
  denied: false,
  key: Buffer.alloc(32),
  showMessageBox: vi.fn(async (..._a: unknown[]) => ({ response: 0, checkboxChecked: false })),
  relaunch: vi.fn(),
  exit: vi.fn(),
}))

vi.mock('electron', async () => {
  const crypto = await import('node:crypto')
  return {
    app: { getName: () => 'jyotish', getPath: () => '/tmp', relaunch: electron.relaunch, exit: electron.exit, quit: vi.fn() },
    BrowserWindow: { getFocusedWindow: () => null },
    dialog: { showMessageBox: electron.showMessageBox },
    shell: { trashItem: async () => undefined },
    safeStorage: {
      isAsyncEncryptionAvailable: async () => electron.available,
      encryptStringAsync: async (plain: string) => {
        if (electron.denied) throw new Error('Error while encrypting the text provided to safeStorage.encryptStringAsync.')
        const iv = crypto.randomBytes(12)
        const c = crypto.createCipheriv('aes-256-gcm', electron.key, iv)
        const body = Buffer.concat([c.update(plain, 'utf8'), c.final()])
        return Buffer.concat([iv, c.getAuthTag(), body])
      },
      decryptStringAsync: async (data: Buffer) => {
        if (electron.denied) throw new Error('safeStorage.decryptStringAsync is temporarily unavailable. Please try again.')
        try {
          const d = crypto.createDecipheriv('aes-256-gcm', electron.key, data.subarray(0, 12))
          d.setAuthTag(data.subarray(12, 28))
          return { shouldReEncrypt: false, result: Buffer.concat([d.update(data.subarray(28)), d.final()]).toString('utf8') }
        } catch {
          throw new Error('Error while decrypting the ciphertext provided to safeStorage.decryptStringAsync.')
        }
      },
    },
  }
})

import type { BrowserWindow } from 'electron'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import type { SaveChartRequest } from '@shared/api'
import { openVault, type LibraryNoticeTarget } from '../../src/main/vault'

const REQ: SaveChartRequest = {
  input: { name: 'A', dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 }, place: { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 494, tz: 'Asia/Kolkata' }, timeMode: 'zone' },
  resolved: { zone: 'Asia/Kolkata', offsetMinutes: 330, offsetSource: 'iana', tzdataVersion: '2026a', jdUt: 2448025.7, jdTt: 2448025.70066, deltaTSeconds: 57, jdConversion: 'utcToJd' },
  settings: DEFAULT_CALC_SETTINGS,
}

let dir: string
const warnings: string[] = []

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'jyotish-vault-notice-'))
  warnings.length = 0
  Object.assign(electron, { available: true, denied: false, key: randomBytes(32) })
  for (const f of [electron.showMessageBox, electron.relaunch, electron.exit]) f.mockClear()
})
afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
  vi.restoreAllMocks()
})

/** One chart file that is not JSON: the scan reports it unreadable, so the notice is due. */
function damagedLibrary(): void {
  writeFileSync(join(dir, '00000000-0000-4000-8000-000000000001.json'), 'not json', 'utf8')
}

const fakeWindow = (destroyed = false): BrowserWindow => ({ isDestroyed: () => destroyed }) as unknown as BrowserWindow

/** A window promise the test settles by hand, and how often the notice asked for it. */
function pendingWindow(): { target: (quietUnder: LibraryNoticeTarget['quietUnder']) => LibraryNoticeTarget; settle: (w: BrowserWindow | null) => void; asked: () => number } {
  let settle!: (w: BrowserWindow | null) => void
  const p = new Promise<BrowserWindow | null>((res) => {
    settle = res
  })
  let asked = 0
  return {
    target: (quietUnder) => ({
      quietUnder,
      window: () => {
        asked += 1
        return p
      },
    }),
    settle,
    asked: () => asked,
  }
}

const open = (notice: LibraryNoticeTarget) => openVault({ dir, appVersion: '0.0.0-test', smoke: true, warn: (m) => warnings.push(m), notice })
const shown = (win: BrowserWindow): LibraryNoticeTarget => ({ quietUnder: null, window: async () => win })

/** Lets the notice's scan (real file I/O) and its promise chain run. */
const settleIo = () => new Promise((res) => setTimeout(res, 100))

/** The one modal shown: its parent and options. */
async function theModal(): Promise<[BrowserWindow, Electron.MessageBoxOptions]> {
  await vi.waitFor(() => expect(electron.showMessageBox).toHaveBeenCalledTimes(1))
  return electron.showMessageBox.mock.calls[0] as unknown as [BrowserWindow, Electron.MessageBoxOptions]
}

describe('startup library notice (vault.ts)', () => {
  it('waits until the window has been shown, then attaches one warning modal to it', async () => {
    damagedLibrary()
    const w = pendingWindow()
    const store = await open(w.target(null))
    expect(store.dir).toBe(dir)
    // The scan is done and the window was asked for, but it has not been shown yet: no modal.
    await vi.waitFor(() => expect(w.asked()).toBe(1))
    await settleIo()
    expect(electron.showMessageBox).not.toHaveBeenCalled()
    const win = fakeWindow()
    w.settle(win)
    const [parent, options] = await theModal()
    expect(parent).toBe(win)
    expect(options).toMatchObject({ type: 'warning', message: 'Some saved charts could not be read', buttons: ['OK'], defaultId: 0, cancelId: 0 })
    expect(options.detail).toContain('Files: 00000000-0000-4000-8000-000000000001.json.')
    expect(options.detail).toContain(`Folder: ${dir}`)
    expect(options.detail).toContain('To stop this notice, move this file out of the folder and keep it.')
  })

  it('shows nothing when the window closed before it was shown, or was destroyed meanwhile', async () => {
    damagedLibrary()
    const closed = pendingWindow()
    await open(closed.target(null))
    closed.settle(null)
    const destroyed = pendingWindow()
    await open(destroyed.target(null))
    destroyed.settle(fakeWindow(true))
    await vi.waitFor(() => expect([closed.asked(), destroyed.asked()]).toEqual([1, 1]))
    await settleIo()
    expect(electron.showMessageBox).not.toHaveBeenCalled()
  })

  it.each(['JYOTISH_SMOKE', 'JYOTISH_E2E'] as const)('under %s: no modal, the notice is printed on one line (D33)', async (quietUnder) => {
    damagedLibrary()
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const w = pendingWindow()
    await open(w.target(quietUnder))
    await vi.waitFor(() => expect(log).toHaveBeenCalledTimes(1))
    expect(String(log.mock.calls[0]?.[0])).toMatch(new RegExp(`^\\[main\\] library notice \\(no modal under ${quietUnder}\\): Some saved charts could not be read\\. `))
    expect(String(log.mock.calls[0]?.[0])).not.toContain('\n')
    expect(w.asked()).toBe(0)
    expect(electron.showMessageBox).not.toHaveBeenCalled()
  })

  it('a readable library that can save gives no notice and never asks for the window', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const w = pendingWindow()
    await (await open(w.target(null))).save(REQ)
    w.settle(fakeWindow())
    await settleIo()
    expect(w.asked()).toBe(0)
    expect(log).not.toHaveBeenCalled()
    expect(electron.showMessageBox).not.toHaveBeenCalled()
  })

  it('the library is returned at once: a window that is never shown does not delay it', async () => {
    damagedLibrary()
    const w = pendingWindow() // never settled
    const store = await open(w.target(null))
    expect(await store.list()).toEqual([]) // the damaged file is not listed (it is in libraryStatus); the library works
    expect((await store.status()).unreadable.map((u) => u.id)).toEqual(['00000000-0000-4000-8000-000000000001'])
    expect(warnings).toEqual([expect.stringMatching(/^skipping chart file 00000000-0000-4000-8000-000000000001\.json: /)])
  })

  it('Keychain access denied: names the Keychain item; "Quit and Reopen" relaunches, "Continue" does not', async () => {
    const saved = await (await open({ quietUnder: 'JYOTISH_E2E', window: async () => null })).save(REQ)
    electron.denied = true
    await open(shown(fakeWindow()))
    const [, options] = await theModal()
    expect(options).toMatchObject({ message: 'Saved charts are locked', buttons: ['Quit and Reopen', 'Continue'], defaultId: 0, cancelId: 1 })
    expect(options.detail).toContain('allow access when macOS asks to use “jyotish Safe Storage”')
    expect(options.detail).toContain(`Files: ${saved.id}.json.`)
    await vi.waitFor(() => expect(electron.exit).toHaveBeenCalledWith(0))
    expect(electron.relaunch).toHaveBeenCalledTimes(1)

    electron.showMessageBox.mockClear()
    electron.relaunch.mockClear()
    electron.showMessageBox.mockResolvedValueOnce({ response: 1, checkboxChecked: false })
    await open(shown(fakeWindow()))
    await theModal()
    await settleIo()
    expect(electron.relaunch).not.toHaveBeenCalled()
  })

  it('no Keychain: "Charts cannot be saved", even for an empty library, with "Quit and Reopen"', async () => {
    electron.available = false
    electron.showMessageBox.mockResolvedValueOnce({ response: 1, checkboxChecked: false })
    await open(shown(fakeWindow()))
    const [, options] = await theModal()
    expect(options).toMatchObject({ message: 'Charts cannot be saved', buttons: ['Quit and Reopen', 'Continue'] })
    expect(options.detail).toContain('never saves birth data unencrypted')
  })

  it('a key this Mac no longer has: "Saved charts cannot be opened", the move-aside advice, OK only', async () => {
    await (await open({ quietUnder: 'JYOTISH_E2E', window: async () => null })).save(REQ)
    electron.key = randomBytes(32)
    await open(shown(fakeWindow()))
    const [, options] = await theModal()
    expect(options).toMatchObject({ message: 'Saved charts cannot be opened', buttons: ['OK'] })
    expect(options.detail).toContain('To start a new library, move this file out of the folder and keep it')
  })

  it('a modal that fails is logged, never thrown', async () => {
    damagedLibrary()
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    electron.showMessageBox.mockRejectedValueOnce(new Error('no display'))
    await open(shown(fakeWindow()))
    await vi.waitFor(() => expect(error).toHaveBeenCalledWith('[main] cannot show the library notice: no display'))
  })
})
