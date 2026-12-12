/**
 * The chart library's link to Electron (src/main/vault.ts, plan E1): the pins that keep the Keychain error
 * classification and the Keychain item name stable, the safeStorage cipher, the vault host (relaunch, quit, backup
 * dialogs), `openVault`, and the storage IPC channels. Electron is replaced by a fake whose safeStorage is AES-256-GCM
 * under a per-test key and can refuse the key the way Electron 45.6.1 does after a Keychain denial.
 */
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const TEMPORARY = 'safeStorage.decryptStringAsync is temporarily unavailable. Please try again.'
const DECRYPT_FAILED = 'Error while decrypting the ciphertext provided to safeStorage.decryptStringAsync.'
const ENCRYPT_FAILED = 'Error while encrypting the text provided to safeStorage.encryptStringAsync.'

const fake = vi.hoisted(() => ({
  /** isAsyncEncryptionAvailable: a value, or 'throw'. */
  available: true as boolean | 'throw',
  /** The Keychain refused the key (Electron: encrypt fails, decrypt is "temporarily unavailable"). */
  denied: false,
  key: Buffer.alloc(32),
  reencrypt: false,
  focused: null as unknown,
  relaunch: vi.fn(),
  exit: vi.fn(),
  quit: vi.fn(),
  trashItem: vi.fn(async (_p: string) => undefined),
  showSaveDialog: vi.fn(async (..._a: unknown[]) => ({ canceled: false, filePath: '/chosen/backup.jyotishbak' as string | undefined })),
  showOpenDialog: vi.fn(async (..._a: unknown[]) => ({ canceled: false, filePaths: ['/chosen/in.jyotishbak'] })),
  showMessageBox: vi.fn(async (..._a: unknown[]) => ({ response: 0, checkboxChecked: false })),
}))

vi.mock('electron', async () => {
  const crypto = await import('node:crypto')
  return {
    app: {
      getName: () => 'jyotish',
      getPath: (name: string) => `/Users/x/${name === 'documents' ? 'Documents' : name}`,
      relaunch: fake.relaunch,
      exit: fake.exit,
      quit: fake.quit,
    },
    BrowserWindow: { getFocusedWindow: () => fake.focused },
    dialog: { showSaveDialog: fake.showSaveDialog, showOpenDialog: fake.showOpenDialog, showMessageBox: fake.showMessageBox },
    shell: { trashItem: fake.trashItem },
    safeStorage: {
      isAsyncEncryptionAvailable: async () => {
        if (fake.available === 'throw') throw new Error('not ready')
        return fake.available
      },
      encryptStringAsync: async (plain: string) => {
        if (fake.denied) throw new Error('Error while encrypting the text provided to safeStorage.encryptStringAsync.')
        const iv = crypto.randomBytes(12)
        const c = crypto.createCipheriv('aes-256-gcm', fake.key, iv)
        const body = Buffer.concat([c.update(plain, 'utf8'), c.final()])
        return Buffer.concat([iv, c.getAuthTag(), body])
      },
      decryptStringAsync: async (data: Buffer) => {
        if (fake.denied) throw new Error('safeStorage.decryptStringAsync is temporarily unavailable. Please try again.')
        try {
          const d = crypto.createDecipheriv('aes-256-gcm', fake.key, data.subarray(0, 12))
          d.setAuthTag(data.subarray(12, 28))
          return { shouldReEncrypt: fake.reencrypt, result: Buffer.concat([d.update(data.subarray(28)), d.final()]).toString('utf8') }
        } catch {
          throw new Error('Error while decrypting the ciphertext provided to safeStorage.decryptStringAsync.')
        }
      },
    },
  }
})

import type { BrowserWindow } from 'electron'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { IPC, type SaveChartRequest } from '@shared/api'
import { invokeHandler } from '../../src/main/handlers'
import { storageHandlers } from '../../src/main/handlers/storage'
import { ChartStore, CipherError, KEYCHECK_FILE } from '../../src/main/storage'
import {
  electronVaultHost,
  isTemporaryKeyError,
  keychainCipher,
  keychainItemName,
  openVault,
  SAFE_STORAGE_MESSAGES,
  type AsyncSafeStorage,
  type LibraryNoticeTarget,
} from '../../src/main/vault'

const REQ: SaveChartRequest = {
  input: {
    name: 'Secret Person',
    dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 },
    place: { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 494, tz: 'Asia/Kolkata' },
    timeMode: 'zone',
  },
  resolved: { zone: 'Asia/Kolkata', offsetMinutes: 330, offsetSource: 'iana', tzdataVersion: '2026a', jdUt: 2448025.7, jdTt: 2448025.70066, deltaTSeconds: 57, jdConversion: 'utcToJd' },
  settings: DEFAULT_CALC_SETTINGS,
}

const tmp = (): string => mkdtempSync(join(tmpdir(), 'jy-vault-'))
const quiet: LibraryNoticeTarget = { quietUnder: 'JYOTISH_E2E', window: async () => null }
const fakeWindow = (destroyed = false): BrowserWindow => ({ isDestroyed: () => destroyed, id: destroyed ? 2 : 1 }) as unknown as BrowserWindow

beforeEach(() => {
  Object.assign(fake, { available: true, denied: false, key: randomBytes(32), reencrypt: false, focused: null })
  for (const f of [fake.relaunch, fake.exit, fake.quit, fake.trashItem, fake.showSaveDialog, fake.showOpenDialog, fake.showMessageBox]) f.mockClear()
  vi.spyOn(console, 'log').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

async function rejection(p: Promise<unknown>): Promise<{ code?: string; message: string }> {
  try {
    await p
  } catch (e) {
    return { code: (e as { code?: string }).code, message: (e as Error).message }
  }
  throw new Error('expected a rejection')
}

describe('pins: what the classification and the Keychain item depend on', () => {
  it('Electron is 45.6.1, and its framework binary holds the safeStorage messages vault.ts classifies by', () => {
    // An Electron upgrade must re-check these strings: a reworded "temporarily unavailable" would turn a Keychain
    // denial into a key mismatch.
    const pkg = JSON.parse(readFileSync(resolve('node_modules/electron/package.json'), 'utf8')) as { version: string }
    expect(pkg.version).toBe('45.6.1')
    const framework = readFileSync(resolve('node_modules/electron/dist/Electron.app/Contents/Frameworks/Electron Framework.framework/Versions/A/Electron Framework'))
    expect(SAFE_STORAGE_MESSAGES).toEqual({ temporary: TEMPORARY, decryptFailed: DECRYPT_FAILED, encryptFailed: ENCRYPT_FAILED })
    for (const m of Object.values(SAFE_STORAGE_MESSAGES)) expect(framework.includes(Buffer.from(m, 'utf8')), m).toBe(true)
  })

  it('the Keychain item is "jyotish Safe Storage": package.json is named jyotish with no productName, and no builder config renames it', () => {
    // Electron names the item `<app name> Safe Storage`, the app name being package.json productName, else name. A
    // rename would orphan every user's library key (a new item, a new key: keyMismatch).
    const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as Record<string, unknown>
    expect(pkg['name']).toBe('jyotish')
    expect('productName' in pkg).toBe(false)
    expect(keychainItemName()).toBe('jyotish Safe Storage')
    const configs = readdirSync(resolve('.')).filter((f) => /^electron-builder.*\.ya?ml$/.test(f))
    expect(configs.sort()).toEqual(['electron-builder.e2e.yml', 'electron-builder.yml'])
    for (const f of configs) {
      // `extraMetadata` is merged into the packaged package.json; the top-level `productName` only names the bundle.
      const lines = readFileSync(resolve(f), 'utf8').split('\n')
      const start = lines.findIndex((l) => /^extraMetadata\s*:/.test(l))
      if (start === -1) continue
      const end = lines.findIndex((l, i) => i > start && /^\S/.test(l))
      const block = lines.slice(start + 1, end === -1 ? undefined : end)
      expect(block.filter((l) => /^\s+(name|productName)\s*:/.test(l)), f).toEqual([])
      expect(lines[start], f).not.toMatch(/\{/) // a flow mapping would hide keys from this check
    }
  })
})

describe('keychainCipher: Electron safeStorage as a ChartCipher', () => {
  it('"temporarily unavailable" is temporary; every other rejection is permanent', () => {
    expect(isTemporaryKeyError(TEMPORARY)).toBe(true)
    expect(isTemporaryKeyError(DECRYPT_FAILED)).toBe(false)
    expect(isTemporaryKeyError(ENCRYPT_FAILED)).toBe(false)
    expect(isTemporaryKeyError('')).toBe(false)
  })

  it('maps results and rejections (CipherError, temporary or not; non-Error rejections too)', async () => {
    const ss: AsyncSafeStorage = {
      encryptStringAsync: async (p: string) => Buffer.from(`enc:${p}`),
      decryptStringAsync: async (b: Buffer) => ({ shouldReEncrypt: true, result: b.toString('utf8').slice(4) }),
    }
    const c = keychainCipher(ss)
    expect(c.alg).toBe('electron-safeStorage')
    expect(await c.decrypt(await c.encrypt('x'))).toEqual({ plain: 'x', reencrypt: true })
    for (const [thrown, temporary] of [
      [new Error(TEMPORARY), true],
      [new Error(DECRYPT_FAILED), false],
      [TEMPORARY, true],
      [42, false],
    ] as const) {
      const failing = keychainCipher({
        encryptStringAsync: async () => Promise.reject(thrown),
        decryptStringAsync: async () => Promise.reject(thrown),
      })
      for (const op of [failing.encrypt('x'), failing.decrypt(Buffer.from('x'))]) {
        const e = await op.catch((x: unknown) => x)
        expect(e).toBeInstanceOf(CipherError)
        expect((e as CipherError).temporary).toBe(temporary)
        expect((e as CipherError).message).toBe(String(thrown instanceof Error ? thrown.message : thrown))
      }
    }
  })
})

describe('openVault', () => {
  const open = (dir: string, smoke = true, warnings: string[] = []) => openVault({ dir, appVersion: '1.0.0', smoke, warn: (m) => warnings.push(m), notice: quiet })

  it('with the Keychain: charts are envelopes of alg electron-safeStorage behind a key check; the next launch reads them', async () => {
    const dir = tmp()
    const s = await open(dir)
    const saved = await s.save(REQ)
    const env = JSON.parse(readFileSync(join(dir, `${saved.id}.json`), 'utf8')) as Record<string, unknown>
    expect(env).toMatchObject({ jyotishEncrypted: 1, alg: 'electron-safeStorage' })
    expect(existsSync(join(dir, KEYCHECK_FILE))).toBe(true)
    expect(await (await open(dir)).load(saved.id)).toEqual(saved)
  })

  it('Deny in the Keychain prompt: accessDenied, every chart reported, saving off; never keyMismatch, never an empty library', async () => {
    const dir = tmp()
    const saved = await (await open(dir)).save(REQ)
    fake.denied = true
    const s = await open(dir)
    expect(await s.status()).toEqual({ vault: 'accessDenied', folder: dir, unreadable: [{ id: saved.id, reason: 'accessDenied', message: 'Locked: the Keychain key is not available.' }] })
    expect((await rejection(s.save(REQ))).code).toBe('VAULT_LOCKED')
    // Allowed on the next launch: everything opens again.
    fake.denied = false
    expect((await (await open(dir)).list()).map((c) => c.id)).toEqual([saved.id])
  })

  it('a new Keychain key (the item was deleted or the Mac changed): keyMismatch, saving off', async () => {
    const dir = tmp()
    await (await open(dir)).save(REQ)
    fake.key = randomBytes(32)
    const s = await open(dir)
    expect((await s.status()).vault).toBe('keyMismatch')
    expect((await rejection(s.save(REQ))).code).toBe('VAULT_LOCKED')
  })

  it('shouldReEncrypt: the chart is encrypted again on open', async () => {
    const dir = tmp()
    const saved = await (await open(dir)).save(REQ)
    const before = readFileSync(join(dir, `${saved.id}.json`), 'utf8')
    fake.reencrypt = true
    await (await open(dir)).list()
    expect(readFileSync(join(dir, `${saved.id}.json`), 'utf8')).not.toBe(before)
  })

  it.each([
    [false, ['OS encryption (Keychain) unavailable: saving is off (Jyotish never saves charts unencrypted)']],
    ['throw', ['cannot ask whether OS encryption is available: not ready', 'OS encryption (Keychain) unavailable: saving is off (Jyotish never saves charts unencrypted)']],
  ] as const)('no Keychain (isAsyncEncryptionAvailable %s): warned, unavailable, and no plaintext is ever written', async (available, expected) => {
    fake.available = available
    const dir = tmp()
    const warnings: string[] = []
    const s = await open(dir, true, warnings)
    expect(warnings).toEqual(expected)
    expect(await s.status()).toEqual({ vault: 'unavailable', unreadable: [], folder: dir })
    expect(await rejection(s.save(REQ))).toEqual({ code: 'VAULT_LOCKED', message: 'Saving is off: the macOS Keychain is not available, and Jyotish never saves birth data unencrypted.' })
    expect(existsSync(dir) ? readdirSync(dir) : []).toEqual([])
  })

  it('delete: to the OS trash, except in smoke runs (removed directly)', async () => {
    const dir = tmp()
    const s = await open(dir, false)
    const saved = await s.save(REQ)
    await s.delete(saved.id)
    expect(fake.trashItem).toHaveBeenCalledWith(join(dir, `${saved.id}.json`))
    const smoke = await open(dir, true)
    const other = await smoke.save(REQ)
    await smoke.delete(other.id)
    expect(existsSync(join(dir, `${other.id}.json`))).toBe(false)
    expect(fake.trashItem).toHaveBeenCalledTimes(1)
  })
})

describe('electronVaultHost', () => {
  const target = (win: BrowserWindow | null): LibraryNoticeTarget => ({ quietUnder: null, window: async () => win })

  it('relaunch and quit run after the IPC reply has gone out', () => {
    vi.useFakeTimers()
    const h = electronVaultHost(target(null))
    h.relaunch()
    h.quit()
    expect([fake.relaunch, fake.exit, fake.quit].map((f) => f.mock.calls.length)).toEqual([0, 0, 0])
    vi.advanceTimersByTime(50)
    expect(fake.relaunch).toHaveBeenCalledTimes(1)
    expect(fake.exit).toHaveBeenCalledWith(0)
    expect(fake.quit).toHaveBeenCalledTimes(1)
  })

  it('the save dialog: parent is the focused window, else the main window; filters by kind; cancel is null', async () => {
    const main = fakeWindow()
    const h = electronVaultHost(target(main))
    expect(await h.chooseBackupDestination({ defaultName: 'Jyotish backup 2026-12-07.jyotishbak', encrypted: true })).toBe('/chosen/backup.jyotishbak')
    expect(fake.showSaveDialog).toHaveBeenLastCalledWith(main, {
      title: 'Export Library',
      buttonLabel: 'Export',
      defaultPath: '/Users/x/Documents/Jyotish backup 2026-12-07.jyotishbak',
      filters: [{ name: 'Jyotish Backup', extensions: ['jyotishbak'] }],
      properties: ['createDirectory', 'showOverwriteConfirmation'],
    })
    const focused = fakeWindow()
    fake.focused = focused
    await h.chooseBackupDestination({ defaultName: 'b.json', encrypted: false })
    expect(fake.showSaveDialog.mock.lastCall?.[0]).toBe(focused)
    expect((fake.showSaveDialog.mock.lastCall?.[1] as Electron.SaveDialogOptions).filters).toEqual([{ name: 'JSON', extensions: ['json'] }])
    for (const r of [{ canceled: true, filePath: '/x' }, { canceled: false, filePath: '' }, { canceled: false, filePath: undefined }]) {
      fake.showSaveDialog.mockResolvedValueOnce(r)
      expect(await h.chooseBackupDestination({ defaultName: 'b', encrypted: true })).toBeNull()
    }
    // No window at all (closed, or destroyed): an app-modal dialog.
    fake.focused = fakeWindow(true)
    await electronVaultHost(target(null)).chooseBackupDestination({ defaultName: 'b', encrypted: true })
    expect(fake.showSaveDialog.mock.lastCall).toHaveLength(1)
  })

  it('the open dialog: backups (.jyotishbak, .json), one file; cancel is null', async () => {
    const main = fakeWindow()
    const h = electronVaultHost(target(main))
    expect(await h.chooseBackupSource()).toBe('/chosen/in.jyotishbak')
    expect(fake.showOpenDialog).toHaveBeenLastCalledWith(main, {
      title: 'Import Backup',
      buttonLabel: 'Import',
      filters: [{ name: 'Jyotish Backup', extensions: ['jyotishbak', 'json'] }],
      properties: ['openFile'],
    })
    fake.showOpenDialog.mockResolvedValueOnce({ canceled: true, filePaths: [] })
    expect(await h.chooseBackupSource()).toBeNull()
    fake.showOpenDialog.mockResolvedValueOnce({ canceled: false, filePaths: [] })
    expect(await h.chooseBackupSource()).toBeNull()
  })

  it('the unencrypted-export warning: Cancel is the default; only "Export Unencrypted" goes ahead', async () => {
    const main = fakeWindow()
    const h = electronVaultHost(target(main))
    fake.showMessageBox.mockResolvedValueOnce({ response: 1, checkboxChecked: false })
    expect(await h.confirmUnencryptedExport(1)).toBe(false)
    const [parent, options] = fake.showMessageBox.mock.lastCall as [BrowserWindow, Electron.MessageBoxOptions]
    expect(parent).toBe(main)
    expect(options).toMatchObject({ type: 'warning', message: 'Export 1 chart without a passphrase?', buttons: ['Export Unencrypted', 'Cancel'], defaultId: 1, cancelId: 1 })
    expect(options.detail).toMatch(/plain text/)
    expect(await h.confirmUnencryptedExport(12)).toBe(true)
    expect((fake.showMessageBox.mock.lastCall?.[1] as Electron.MessageBoxOptions).message).toBe('Export 12 charts without a passphrase?')
  })
})

describe('storage IPC channels (src/main/handlers/storage.ts)', () => {
  const handlers = (charts: ChartStore) => storageHandlers({ charts })
  const call = (h: ReturnType<typeof handlers>, ch: keyof typeof IPC, arg?: unknown) => invokeHandler(h[IPC[ch]] as (a: unknown) => unknown, arg)

  it('libraryStatus, vaultAction (retry relaunches, quit quits, newLibrary moves aside), with validation first', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    const dir = tmp()
    await (await openVault({ dir, appVersion: '1', smoke: true, warn: () => undefined, notice: quiet })).save(REQ)
    fake.key = randomBytes(32)
    const s = await openVault({ dir, appVersion: '1', smoke: true, warn: () => undefined, notice: quiet })
    const h = handlers(s)
    const status = await call(h, 'libraryStatus')
    expect(status).toMatchObject({ ok: true, value: { vault: 'keyMismatch', folder: dir } })
    expect(await call(h, 'libraryStatus', { extra: 1 })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
    expect(await call(h, 'vaultAction', { action: 'retry' })).toEqual(status)
    expect(await call(h, 'vaultAction', { action: 'quit' })).toEqual(status)
    vi.advanceTimersByTime(50)
    expect([fake.relaunch.mock.calls.length, fake.exit.mock.calls.length, fake.quit.mock.calls.length]).toEqual([1, 1, 1])
    expect(await call(h, 'vaultAction', { action: 'delete everything' })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
    const r = await call(h, 'vaultAction', { action: 'newLibrary' })
    expect(r).toMatchObject({ ok: true, value: { vault: 'unlocked', unreadable: [], folder: dir, movedTo: expect.stringMatching(/unreadable-/) as unknown as string } })
    expect(await call(h, 'saveChart', REQ)).toMatchObject({ ok: true })
  })

  it('a locked save answers VAULT_LOCKED with the short message; export and import validate the passphrase first', async () => {
    const dir = tmp()
    await (await openVault({ dir, appVersion: '1', smoke: true, warn: () => undefined, notice: quiet })).save(REQ)
    fake.denied = true
    const h = handlers(await openVault({ dir, appVersion: '1', smoke: true, warn: () => undefined, notice: quiet }))
    expect(await call(h, 'saveChart', REQ)).toEqual({
      ok: false,
      error: { code: 'VAULT_LOCKED', message: 'Saving is off: macOS did not allow Jyotish to use its Keychain key. Quit and reopen Jyotish, then allow access.' },
    })
    for (const ch of ['exportLibrary', 'importLibrary'] as const) {
      expect(await call(h, ch, { passphrase: '' }), ch).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
      expect(await call(h, ch, { passphrase: 'x'.repeat(1025) }), ch).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
    }
    expect(fake.showSaveDialog).not.toHaveBeenCalled()
    expect(fake.showOpenDialog).not.toHaveBeenCalled()
  })
})
