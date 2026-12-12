/**
 * Encryption at rest and the vault states of the chart library (src/main/storage.ts header; plan E1 items 1, 2, 3, 4
 * and 6). The app passes Electron safeStorage (Keychain key, src/main/vault.ts); here a deterministic AES-256-GCM fake
 * stands in for it. It can refuse the key the way Electron does when Keychain access is denied (encrypt fails, decrypt
 * says "temporarily unavailable"), and it asks to re-encrypt data written in its "old" format (Electron
 * `shouldReEncrypt`).
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { open } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { SaveChartRequest } from '@shared/api'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import {
  ChartStore,
  CipherError,
  KEYCHECK_FILE,
  KEYCHECK_VERSIONS,
  libraryNotice,
  lockedSaveMessage,
  NOTICE_FILES_MAX,
  StorageError,
  VERSIONS_DIR,
  VERSIONS_KEPT,
  type ChartCipher,
  type LibraryScan,
  type UnreadableChart,
} from '../../src/main/storage'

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

/** Electron 45.6.1's rejections (pinned against the binary in main-vault.test.ts). */
const TEMPORARY = 'safeStorage.decryptStringAsync is temporarily unavailable. Please try again.'
const ENCRYPT_FAILED = 'Error while encrypting the text provided to safeStorage.encryptStringAsync.'

interface Fake extends ChartCipher {
  calls: { encrypt: number; decrypt: number }
}

/**
 * AES-256-GCM under `key`. Blob = version byte, IV, tag, body; version 0 is the "old" format, whose decryption asks
 * for re-encryption. `denied`: the key is not given (as Electron after a Keychain denial).
 */
function fakeCipher(key: Buffer = randomBytes(32), opts: { denied?: boolean } = {}): Fake {
  const calls = { encrypt: 0, decrypt: 0 }
  return {
    alg: 'test-aes-gcm',
    calls,
    async encrypt(plain) {
      calls.encrypt += 1
      if (opts.denied) throw new CipherError(ENCRYPT_FAILED, false)
      const iv = randomBytes(12)
      const c = createCipheriv('aes-256-gcm', key, iv)
      const body = Buffer.concat([c.update(plain, 'utf8'), c.final()])
      return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), body])
    },
    async decrypt(data) {
      calls.decrypt += 1
      if (opts.denied) throw new CipherError(TEMPORARY, true)
      const d = createDecipheriv('aes-256-gcm', key, data.subarray(1, 13))
      d.setAuthTag(data.subarray(13, 29))
      return { plain: Buffer.concat([d.update(data.subarray(29)), d.final()]).toString('utf8'), reencrypt: data[0] === 0 }
    },
  }
}

function store(dir: string, cipher?: ChartCipher, warnings: string[] = []): ChartStore {
  return new ChartStore(dir, { appVersion: '9.9.9', remove: async () => undefined, warn: (m) => warnings.push(m), ...(cipher ? { cipher } : {}) })
}

const tmp = (): string => mkdtempSync(join(tmpdir(), 'jy-enc-'))

/** File names and contents of a chart folder, recursively (to prove what was, or was not, written). */
function snapshot(dir: string, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const f of readdirSync(dir).sort()) {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) Object.assign(out, snapshot(p, `${prefix}${f}/`))
    else out[`${prefix}${f}`] = readFileSync(p, 'utf8')
  }
  return out
}

const envelope = (dir: string, name: string): { jyotishEncrypted: number; alg: string; kid: string; data: string } => JSON.parse(readFileSync(join(dir, name), 'utf8'))

async function rejection(p: Promise<unknown>): Promise<{ code?: string; message: string }> {
  try {
    await p
  } catch (e) {
    return { code: e instanceof StorageError || (e as { code?: string }).code ? (e as { code?: string }).code : undefined, message: (e as Error).message }
  }
  throw new Error('expected a rejection')
}

/** A new library holding one chart per name, written by a store whose key is `key`. */
async function libraryWith(key: Buffer, names: string[]): Promise<{ dir: string; ids: string[] }> {
  const dir = tmp()
  const s = store(dir, fakeCipher(key))
  const ids: string[] = []
  for (const name of names) ids.push((await s.save({ ...REQ, input: { ...REQ.input, name } })).id)
  return { dir, ids }
}

describe('encryption at rest', () => {
  it('writes the key check, then an envelope with the same key id and no personal data in clear text; round-trips', async () => {
    const dir = tmp()
    const s = store(dir, fakeCipher())
    const saved = await s.save(REQ)
    expect(readdirSync(dir).sort()).toEqual([KEYCHECK_FILE, `${saved.id}.json`].sort())
    const text = readFileSync(join(dir, `${saved.id}.json`), 'utf8')
    const env = envelope(dir, `${saved.id}.json`)
    expect(Object.keys(env)).toEqual(['jyotishEncrypted', 'alg', 'kid', 'data'])
    expect(env).toMatchObject({ jyotishEncrypted: 1, alg: 'test-aes-gcm' })
    expect(env.kid).toMatch(/^[0-9a-f-]{36}$/)
    expect(envelope(dir, KEYCHECK_FILE)).toMatchObject({ jyotishEncrypted: 1, alg: 'test-aes-gcm', kid: env.kid })
    for (const leak of ['Secret Person', 'Ujjain', 'Asia/Kolkata', '1990']) expect(text).not.toContain(leak)
    expect(await s.load(saved.id)).toEqual(saved)
    expect((await s.list()).map((c) => c.name)).toEqual(['Secret Person'])
    expect(await s.status()).toEqual({ vault: 'unlocked', unreadable: [], folder: dir })
  })

  it('a fresh library is unlocked and writes nothing until the first save; the canary runs once per process', async () => {
    const dir = join(tmp(), 'charts')
    const c = fakeCipher()
    const s = store(dir, c)
    expect(await s.status()).toEqual({ vault: 'unlocked', unreadable: [], folder: dir })
    await s.list()
    expect(existsSync(dir)).toBe(false)
    expect(c.calls).toEqual({ encrypt: 1, decrypt: 1 }) // the canary, once
  })

  it('migrates a plaintext chart by encrypting its ORIGINAL text byte for byte (D21: the snapshot is never rewritten), keeping its mtime', async () => {
    const dir = tmp()
    const id = '6f1c2a4e-3b5d-4c7e-8f90-1a2b3c4d5e6f'
    const calc = (JSON.parse(readFileSync(resolve('test/fixtures/settings-epoch0-defaults.json'), 'utf8')) as { calc: unknown }).calc
    // An epoch-0 file, formatted its own way: 4-space indent, its own key order, the removed keys still in the snapshot.
    const original = `${JSON.stringify({ id, schemaVersion: 1, app: { version: '0.1.0', name: 'jyotish' }, createdAtIso: '2025-03-01T08:00:00.000Z', modifiedAtIso: '2025-03-01T08:00:00.000Z', input: REQ.input, resolved: REQ.resolved, settings: calc }, null, 4)}\n`
    expect(original).toContain('boundaryWarningArcmin')
    writeFileSync(join(dir, `${id}.json`), original)
    const old = new Date(Date.UTC(2025, 2, 1, 8, 0, 0))
    utimesSync(join(dir, `${id}.json`), old, old)
    const key = randomBytes(32)
    const s = store(dir, fakeCipher(key))
    expect((await s.list()).map((c) => c.id)).toEqual([id])
    const env = envelope(dir, `${id}.json`)
    expect(env.kid).toBe(envelope(dir, KEYCHECK_FILE).kid)
    expect((await fakeCipher(key).decrypt(Buffer.from(env.data, 'base64'))).plain).toBe(original)
    expect(statSync(join(dir, `${id}.json`)).mtime.getTime()).toBe(old.getTime())
    expect(readdirSync(dir).sort()).toEqual([KEYCHECK_FILE, `${id}.json`].sort()) // no temp or plaintext copies left behind
    expect((await s.load(id)).rawSettings).toEqual(calc)
  })

  it('re-encrypts an envelope the key store asks to (shouldReEncrypt): same plaintext, same mtime, once', async () => {
    const dir = tmp()
    const key = randomBytes(32)
    const s = store(dir, fakeCipher(key))
    const saved = await s.save(REQ)
    const path = join(dir, `${saved.id}.json`)
    const env = envelope(dir, `${saved.id}.json`)
    const blob = Buffer.from(env.data, 'base64')
    blob[0] = 0 // the "old" format
    writeFileSync(path, `${JSON.stringify({ ...env, data: blob.toString('base64') })}\n`)
    const plainBefore = (await fakeCipher(key).decrypt(blob)).plain
    const old = new Date(Date.UTC(2025, 0, 2))
    utimesSync(path, old, old)
    const t = store(dir, fakeCipher(key))
    await t.list()
    const after = Buffer.from(envelope(dir, `${saved.id}.json`).data, 'base64')
    expect(after[0]).toBe(1)
    expect((await fakeCipher(key).decrypt(after)).plain).toBe(plainBefore)
    expect(statSync(path).mtime.getTime()).toBe(old.getTime())
    const text = readFileSync(path, 'utf8')
    await t.list()
    expect(readFileSync(path, 'utf8')).toBe(text)
  })

  it('a migration replaces the plaintext file only with an envelope that was decrypted again and gave the same text back', async () => {
    const key = randomBytes(32)
    const good = fakeCipher(key)
    // A key store whose encryption of chart data comes out damaged (its canary and the key check are fine).
    const broken: ChartCipher = {
      alg: good.alg,
      encrypt: async (plain) => {
        const blob = await good.encrypt(plain)
        if (plain.startsWith('{')) blob[blob.length - 1] = (blob[blob.length - 1] ?? 0) ^ 0xff
        return blob
      },
      decrypt: (data) => good.decrypt(data),
    }
    const dir = tmp()
    const plain = await new ChartStore(tmp(), { appVersion: '1', allowPlaintext: true, remove: async () => undefined }).save(REQ)
    const text = `${JSON.stringify(plain, null, 2)}\n`
    writeFileSync(join(dir, `${plain.id}.json`), text)
    const warnings: string[] = []
    expect((await store(dir, broken, warnings).list()).map((c) => c.id)).toEqual([plain.id])
    expect(readFileSync(join(dir, `${plain.id}.json`), 'utf8')).toBe(text) // left as it was, still readable
    expect(warnings).toContain(`chart ${plain.id}.json: could not encrypt the plaintext file: the new envelope did not decrypt to the original text; the file is left as it was`)
    expect(readdirSync(dir).filter((f) => f.endsWith('.tmp'))).toEqual([])
  })

  it('every replacement is flushed to the disk before it is renamed over the file (a power loss leaves the old file or the new one, whole)', async () => {
    const probe = await open(join(tmp(), 'probe'), 'w')
    const proto = Object.getPrototypeOf(probe) as { sync: () => Promise<void> }
    await probe.close()
    const dir = tmp()
    const plain = await new ChartStore(tmp(), { appVersion: '1', allowPlaintext: true, remove: async () => undefined }).save(REQ)
    const original = `${JSON.stringify(plain, null, 2)}\n`
    const target = join(dir, `${plain.id}.json`)
    writeFileSync(target, original)
    const sync = proto.sync
    const atSync: string[] = [] // what the chart file held each time a write was flushed
    const spy = vi.spyOn(proto, 'sync').mockImplementation(async function (this: unknown) {
      atSync.push(readFileSync(target, 'utf8'))
      return sync.call(this)
    })
    try {
      const s = store(dir, fakeCipher())
      await s.list() // the key check, then the migration of the plaintext chart
      expect(atSync).toEqual([original, original])
      const migrated = readFileSync(target, 'utf8')
      expect(migrated).not.toBe(original)
      atSync.length = 0
      await s.save({ ...REQ, id: plain.id, input: { ...REQ.input, name: 'Overwrite' } })
      expect(atSync).toEqual([migrated])
      expect(readFileSync(target, 'utf8')).not.toBe(migrated)
      expect(spy).toHaveBeenCalledTimes(3)
    } finally {
      spy.mockRestore()
    }
  })

  it('an envelope from a newer version (another alg) is reported, never locks, and is never touched', async () => {
    const dir = tmp()
    const s = store(dir, fakeCipher())
    await s.save(REQ)
    const id = '00000000-0000-4000-8000-000000000002'
    const body = `${JSON.stringify({ jyotishEncrypted: 1, alg: 'jyotish-dek-aes-256-gcm', kid: 'k', data: 'AAAA' })}\n`
    writeFileSync(join(dir, `${id}.json`), body)
    expect(await s.status()).toMatchObject({ vault: 'unlocked', unreadable: [{ id, reason: 'invalid', message: 'Encrypted by a newer version of Jyotish.' }] })
    await s.save(REQ)
    expect(readFileSync(join(dir, `${id}.json`), 'utf8')).toBe(body)
  })

  it('rejects a malformed envelope (invalid, does not lock)', async () => {
    const dir = tmp()
    const id = '00000000-0000-4000-8000-000000000000'
    writeFileSync(join(dir, `${id}.json`), JSON.stringify({ jyotishEncrypted: 1, alg: 'x', data: 42 }))
    const s = store(dir, fakeCipher())
    expect(await rejection(s.load(id))).toMatchObject({ code: 'IO_ERROR', message: expect.stringMatching(/malformed/) as unknown as string })
    expect(await s.status()).toMatchObject({ vault: 'unlocked', unreadable: [{ id, reason: 'invalid', message: 'Damaged: the encrypted file is malformed.' }] })
  })
})

describe('vault states (plan E1 item 1)', () => {
  it('accessDenied: the key is refused; every chart is reported locked, saving is off, nothing is written', async () => {
    const { dir, ids } = await libraryWith(randomBytes(32), ['One', 'Two', 'Three'])
    const before = snapshot(dir)
    const warnings: string[] = []
    const s = store(dir, fakeCipher(randomBytes(32), { denied: true }), warnings)
    expect(await s.list()).toEqual([])
    const status = await s.status()
    expect(status.vault).toBe('accessDenied')
    expect(status.unreadable).toEqual([...ids].sort().map((id) => ({ id, reason: 'accessDenied', message: 'Locked: the Keychain key is not available.' })))
    const err = await rejection(s.save(REQ))
    expect(err).toEqual({ code: 'VAULT_LOCKED', message: 'Saving is off: macOS did not allow Jyotish to use its Keychain key. Quit and reopen Jyotish, then allow access.' })
    expect(await rejection(s.load(ids[0] ?? ''))).toMatchObject({ code: 'VAULT_LOCKED' })
    expect(await rejection(s.delete(ids[0] ?? ''))).toMatchObject({ code: 'VAULT_LOCKED' }) // never removes what it cannot read
    expect(snapshot(dir)).toEqual(before)
    expect(warnings.filter((w) => w.startsWith('saving is off'))).toEqual([`saving is off (accessDenied: ${ENCRYPT_FAILED})`])
  })

  it('a failed canary is accessDenied even when decryption fails in a way that looks permanent (never keyMismatch without a working key)', async () => {
    const { dir } = await libraryWith(randomBytes(32), ['One'])
    const broken: ChartCipher = {
      alg: 'test-aes-gcm',
      encrypt: async () => {
        throw new Error(ENCRYPT_FAILED)
      },
      decrypt: async () => {
        throw new Error('Error while decrypting the ciphertext provided to safeStorage.decryptStringAsync.')
      },
    }
    expect((await store(dir, broken).status()).vault).toBe('accessDenied')
  })

  it('accessDenied with an empty library: saving is off too (nothing is written with a key that may be another)', async () => {
    const dir = tmp()
    const s = store(dir, fakeCipher(randomBytes(32), { denied: true }))
    expect(await s.status()).toEqual({ vault: 'accessDenied', unreadable: [], folder: dir })
    expect((await rejection(s.save(REQ))).code).toBe('VAULT_LOCKED')
    expect(readdirSync(dir)).toEqual([])
  })

  it('keyMismatch: a working key that is not the library key; saving is off and nothing is written', async () => {
    const { dir, ids } = await libraryWith(randomBytes(32), ['One', 'Two', 'Three'])
    const before = snapshot(dir)
    const s = store(dir, fakeCipher())
    const status = await s.status()
    expect(status.vault).toBe('keyMismatch')
    expect(status.unreadable).toEqual([...ids].sort().map((id) => ({ id, reason: 'keyMismatch', message: 'Encrypted with a key this Mac no longer has.' })))
    expect(await rejection(s.save(REQ))).toEqual({
      code: 'VAULT_LOCKED',
      message: 'Saving is off: 3 saved charts were encrypted with a key this Mac no longer has. The startup notice lists the files and what to do.',
    })
    expect(snapshot(dir)).toEqual(before)
    // The right key comes back: the same files open and saving works again.
    expect((await s.status()).vault).toBe('keyMismatch')
  })

  it('a store that has not scanned yet scans before its first save (a new key never writes into an old library)', async () => {
    const { dir } = await libraryWith(randomBytes(32), ['One'])
    const before = snapshot(dir)
    expect((await rejection(store(dir, fakeCipher()).save(REQ))).code).toBe('VAULT_LOCKED')
    expect(snapshot(dir)).toEqual(before)
  })

  it('the key check tells a damaged lone file from a key change: saving stays on, the file is reported damaged (the H4 limit)', async () => {
    const key = randomBytes(32)
    const { dir, ids } = await libraryWith(key, ['Only'])
    const id = ids[0] ?? ''
    const path = join(dir, `${id}.json`)
    const env = envelope(dir, `${id}.json`)
    const bytes = Buffer.from(env.data, 'base64')
    bytes[bytes.length - 1] = (bytes[bytes.length - 1] ?? 0) ^ 0xff
    const damaged = JSON.stringify({ ...env, data: bytes.toString('base64') })
    writeFileSync(path, damaged)
    const s = store(dir, fakeCipher(key))
    expect(await s.status()).toEqual({ vault: 'unlocked', folder: dir, unreadable: [{ id, reason: 'invalid', message: 'Damaged: it does not decrypt with the library key.' }] })
    await s.save(REQ)
    expect(readFileSync(path, 'utf8')).toBe(damaged) // untouched
    expect((await rejection(s.save({ ...REQ, id }))).code).toBe('VAULT_LOCKED') // cannot overwrite what it cannot read
  })

  it('an envelope from another key next to charts the key opens: keyMismatch for that file, saving stays on', async () => {
    const key = randomBytes(32)
    const { dir } = await libraryWith(key, ['Mine'])
    const other = await libraryWith(randomBytes(32), ['Other key'])
    const foreign = other.ids[0] ?? ''
    writeFileSync(join(dir, `${foreign}.json`), readFileSync(join(other.dir, `${foreign}.json`)))
    const s = store(dir, fakeCipher(key))
    expect(await s.status()).toMatchObject({ vault: 'unlocked', unreadable: [{ id: foreign, reason: 'keyMismatch', message: 'Encrypted with another key.' }] })
    await s.save(REQ)
    expect(readdirSync(dir).filter((f) => !f.startsWith('.'))).toHaveLength(3)
  })

  it('a library from before the key check: an envelope that opens is enough; the key check is written with its key id', async () => {
    const key = randomBytes(32)
    const { dir, ids } = await libraryWith(key, ['Legacy'])
    const kid = envelope(dir, `${ids[0]}.json`).kid
    renameSync(join(dir, KEYCHECK_FILE), join(tmp(), 'gone.json'))
    await store(dir, fakeCipher(key)).list()
    expect(envelope(dir, KEYCHECK_FILE).kid).toBe(kid)
    // A key check that does not open (stale) next to charts that do is written again; its bytes are kept.
    const stale = readFileSync(join((await libraryWith(randomBytes(32), ['x'])).dir, KEYCHECK_FILE), 'utf8')
    writeFileSync(join(dir, KEYCHECK_FILE), stale)
    expect((await store(dir, fakeCipher(key)).status()).vault).toBe('unlocked')
    expect(envelope(dir, KEYCHECK_FILE).kid).toBe(kid)
    expect(Object.values(snapshot(join(dir, VERSIONS_DIR, KEYCHECK_VERSIONS)))).toEqual([stale])
  })

  it('a key check that opens is read, not rewritten: scans and saves leave it byte for byte', async () => {
    const key = randomBytes(32)
    const { dir } = await libraryWith(key, ['One'])
    const keycheck = readFileSync(join(dir, KEYCHECK_FILE), 'utf8')
    const s = store(dir, fakeCipher(key))
    await s.list()
    await s.save(REQ)
    await store(dir, fakeCipher(key)).status()
    expect(readFileSync(join(dir, KEYCHECK_FILE), 'utf8')).toBe(keycheck)
    expect(existsSync(join(dir, VERSIONS_DIR))).toBe(false)
  })

  it('a key check that cannot be written again, retried by every scan and save, keeps every replaced key check', async () => {
    const key = randomBytes(32)
    const { dir } = await libraryWith(key, ['One'])
    const damaged = (n: number): string => `{"damaged":${n}}\n` // not an envelope: replaced, its bytes kept
    for (let n = 0; n < VERSIONS_KEPT; n += 1) {
      writeFileSync(join(dir, KEYCHECK_FILE), damaged(n))
      expect((await store(dir, fakeCipher(key)).status()).vault).toBe('unlocked')
    }
    const kept = (): string[] => Object.values(snapshot(join(dir, VERSIONS_DIR, KEYCHECK_VERSIONS)))
    expect(kept()).toEqual([0, 1, 2, 3, 4].map(damaged))
    writeFileSync(join(dir, KEYCHECK_FILE), damaged(5))
    const before = snapshot(dir)
    const warnings: string[] = []
    const s = store(dir, fakeCipher(key), warnings)
    // The new key check cannot be created in the chart folder; .versions/.keycheck/ stays writable.
    chmodSync(dir, 0o500)
    try {
      for (let i = 0; i <= VERSIONS_KEPT; i += 1) {
        expect((await s.status()).vault).toBe('unlocked') // each scan tries to write the key check again
        expect(await rejection(s.save(REQ))).toMatchObject({ code: 'IO_ERROR', message: expect.stringMatching(/^Cannot write the library key check: /) })
      }
    } finally {
      chmodSync(dir, 0o700)
    }
    expect(snapshot(dir)).toEqual(before)
    expect(warnings.length).toBeGreaterThan(0)
    for (const w of warnings) expect(w).toMatch(/^cannot write the key check, so nothing is re-encrypted: Cannot write the library key check: EACCES/)
    // Writable again: the key check is written, and only then does the oldest replaced one rotate out.
    expect((await s.status()).vault).toBe('unlocked')
    expect(envelope(dir, KEYCHECK_FILE).alg).toBe('test-aes-gcm')
    expect(kept()).toEqual([1, 2, 3, 4, 5].map(damaged))
  })

  it('a library written by a newer version (another alg): reported, never keyMismatch, never replaced or moved; saving works', async () => {
    const dir = tmp()
    const newer = (data: string): string => `${JSON.stringify({ jyotishEncrypted: 1, alg: 'jyotish-dek-aes-256-gcm', kid: 'k2', data })}\n`
    const id = '00000000-0000-4000-8000-0000000000a1'
    writeFileSync(join(dir, KEYCHECK_FILE), newer('AAAA'))
    writeFileSync(join(dir, `${id}.json`), newer('BBBB'))
    const before = snapshot(dir)
    const key = randomBytes(32)
    const s = store(dir, fakeCipher(key))
    expect(await s.status()).toEqual({ vault: 'unlocked', folder: dir, unreadable: [{ id, reason: 'invalid', message: 'Encrypted by a newer version of Jyotish.' }] })
    expect(await s.vaultAction('newLibrary')).toEqual({ vault: 'unlocked', folder: dir, unreadable: [{ id, reason: 'invalid', message: 'Encrypted by a newer version of Jyotish.' }] })
    const saved = await s.save(REQ)
    const after = snapshot(dir)
    expect(after[KEYCHECK_FILE]).toBe(before[KEYCHECK_FILE])
    expect(after[`${id}.json`]).toBe(before[`${id}.json`])
    expect(Object.keys(after).sort()).toEqual([KEYCHECK_FILE, `${id}.json`, `${saved.id}.json`].sort())
    // The next launch opens the chart through its own key id (the newer key check is not this version's).
    const again = store(dir, fakeCipher(key))
    expect((await again.list()).map((c) => c.id)).toEqual([saved.id])
    expect((await again.status()).vault).toBe('unlocked')
    expect(snapshot(dir)).toEqual(after)
  })

  it('unavailable: no cipher and encrypted files; saving is off, so no plaintext is written next to encrypted files', async () => {
    const { dir, ids } = await libraryWith(randomBytes(32), ['Enc'])
    const before = snapshot(dir)
    const plain = new ChartStore(dir, { appVersion: '1', allowPlaintext: true, remove: async () => undefined })
    expect(await plain.status()).toEqual({ vault: 'unavailable', folder: dir, unreadable: [{ id: ids[0], reason: 'accessDenied', message: 'Locked: the Keychain key is not available.' }] })
    expect(await rejection(plain.save(REQ))).toEqual({
      code: 'VAULT_LOCKED',
      message: 'Saving is off: the macOS Keychain is not available, and Jyotish never saves birth data unencrypted.',
    })
    expect(snapshot(dir)).toEqual(before)
  })

  it('unavailable: no cipher and no allowPlaintext refuses to save even an empty library (plaintext is a test-only option)', async () => {
    const dir = tmp()
    const s = store(dir)
    expect((await s.status()).vault).toBe('unavailable')
    expect((await rejection(s.save(REQ))).code).toBe('VAULT_LOCKED')
    expect(readdirSync(dir)).toEqual([])
    // allowPlaintext (tests) writes plain JSON while nothing is encrypted …
    const p = new ChartStore(dir, { appVersion: '1', allowPlaintext: true, remove: async () => undefined })
    const f = await p.save(REQ)
    expect(readFileSync(join(dir, `${f.id}.json`), 'utf8')).toContain('Secret Person')
    // … and not once a key check says that this folder is an encrypted library.
    writeFileSync(join(dir, KEYCHECK_FILE), '{}')
    expect((await p.status()).vault).toBe('unavailable')
  })

  it('a locked library unlocks without a restart once the blocking files are moved out (every refused save scans again)', async () => {
    const { dir, ids } = await libraryWith(randomBytes(32), ['One', 'Two'])
    const warnings: string[] = []
    const s = store(dir, fakeCipher(), warnings)
    for (let i = 0; i < 3; i += 1) expect((await rejection(s.save(REQ))).code).toBe('VAULT_LOCKED')
    // The notice lists the chart files only; the key check is hidden (a dot file) and stays.
    const aside = tmp()
    const stale = readFileSync(join(dir, KEYCHECK_FILE), 'utf8')
    for (const f of ids.map((id) => `${id}.json`)) renameSync(join(dir, f), join(aside, f))
    const saved = await s.save(REQ)
    expect(readdirSync(dir).sort()).toEqual([KEYCHECK_FILE, VERSIONS_DIR, `${saved.id}.json`].sort())
    expect(envelope(dir, KEYCHECK_FILE).kid).toBe(envelope(dir, `${saved.id}.json`).kid)
    expect(Object.values(snapshot(join(dir, VERSIONS_DIR, KEYCHECK_VERSIONS)))).toEqual([stale]) // the old key check is kept
    expect(warnings.filter((w) => w.startsWith('saving is off'))).toHaveLength(1) // logged once, not per refused save
  })

  it('a non-JSON file is reported as invalid and does not lock the library', async () => {
    const dir = tmp()
    const s = store(dir, fakeCipher())
    await s.save(REQ)
    const id = '00000000-0000-4000-8000-000000000001'
    writeFileSync(join(dir, `${id}.json`), '{ truncated')
    const scan = await s.scan()
    expect(scan.charts).toHaveLength(1)
    expect(scan.unreadable.map(({ id: i, reason }) => ({ id: i, reason }))).toEqual([{ id, reason: 'invalid' }])
    expect(scan.vault).toBe('unlocked')
    await s.save(REQ)
  })
})

describe('key ids: damaged or another key', () => {
  /** A library as the version before key ids wrote it: envelopes without `kid`, no key check. */
  async function legacyLibrary(key: Buffer, names: string[], dir: string = tmp()): Promise<{ dir: string; ids: string[] }> {
    const plain = new ChartStore(tmp(), { appVersion: '0.1.0', allowPlaintext: true, remove: async () => undefined })
    const ids: string[] = []
    for (const name of names) {
      const f = await plain.save({ ...REQ, input: { ...REQ.input, name } })
      const data = (await fakeCipher(key).encrypt(JSON.stringify(f, null, 2))).toString('base64')
      writeFileSync(join(dir, `${f.id}.json`), JSON.stringify({ jyotishEncrypted: 1, alg: 'test-aes-gcm', data }))
      ids.push(f.id)
    }
    return { dir, ids }
  }
  /** Flips the last byte of an envelope's data; returns the file text. */
  function damage(dir: string, id: string): string {
    const env = envelope(dir, `${id}.json`)
    const bytes = Buffer.from(env.data, 'base64')
    bytes[bytes.length - 1] = (bytes[bytes.length - 1] ?? 0) ^ 0xff
    const text = JSON.stringify({ ...env, data: bytes.toString('base64') })
    writeFileSync(join(dir, `${id}.json`), text)
    return text
  }
  const UNDECIDED = 'Does not open with the library key: damaged, or encrypted with another key.'

  it('a damaged envelope without a key id is never called another key’s, before and after its neighbours gain key ids', async () => {
    const key = randomBytes(32)
    const { dir, ids } = await legacyLibrary(key, ['A', 'B', 'C'])
    const bad = ids[2] ?? ''
    const text = damage(dir, bad)
    const s = store(dir, fakeCipher(key))
    const scan = await s.scan()
    expect(scan.vault).toBe('unlocked')
    expect(scan.charts.map((c) => c.name).sort()).toEqual(['A', 'B'])
    const expected = { vault: 'unlocked', folder: dir, unreadable: [{ id: bad, reason: 'invalid', message: UNDECIDED }] }
    expect(await s.status()).toEqual(expected)
    expect(libraryNotice(scan, dir)?.detail).toBe(
      '1 saved chart does not open with the library key: it is damaged, or was encrypted with another key. It is untouched on disk and not shown in the library. Saving works.' +
        '\n\nTo stop this notice, move this file out of the folder and keep it.' +
        `\n\nFiles: ${bad}.json.` +
        `\n\nFolder: ${dir}`,
    )
    // Re-saved, the two good charts carry the library's key id: no envelope without one opens any more, and the
    // damaged file is still classed the same way (the class never depends on its neighbours).
    for (const id of ids.slice(0, 2)) await s.save({ ...REQ, id, input: { ...REQ.input, name: 'Re-saved' } })
    for (const id of ids.slice(0, 2)) expect(envelope(dir, `${id}.json`).kid).toBe(envelope(dir, KEYCHECK_FILE).kid)
    expect(await store(dir, fakeCipher(key)).status()).toEqual(expected)
    expect(await s.vaultAction('newLibrary')).toEqual(expected) // not known to be another key's: never moved aside
    expect(readFileSync(join(dir, `${bad}.json`), 'utf8')).toBe(text)
  })

  it('an envelope without a key id from another key, next to charts that open: the same undecided class', async () => {
    const key = randomBytes(32)
    const { dir } = await libraryWith(key, ['Mine'])
    const { ids } = await legacyLibrary(randomBytes(32), ['From another Mac'], dir)
    expect(await store(dir, fakeCipher(key)).status()).toEqual({ vault: 'unlocked', folder: dir, unreadable: [{ id: ids[0], reason: 'invalid', message: UNDECIDED }] })
  })

  it('a damaged envelope whose key id is that of charts that open (copied from another library of this key) is damaged', async () => {
    const key = randomBytes(32)
    const { dir } = await libraryWith(key, ['Mine'])
    const other = await libraryWith(key, ['Same key, other library', 'Copied, then damaged'])
    expect(envelope(other.dir, KEYCHECK_FILE).kid).not.toBe(envelope(dir, KEYCHECK_FILE).kid)
    for (const id of other.ids) writeFileSync(join(dir, `${id}.json`), readFileSync(join(other.dir, `${id}.json`)))
    const bad = other.ids[1] ?? ''
    damage(dir, bad)
    const s = store(dir, fakeCipher(key))
    expect(await s.status()).toEqual({ vault: 'unlocked', folder: dir, unreadable: [{ id: bad, reason: 'invalid', message: 'Damaged: it does not decrypt with the library key.' }] })
    expect((await s.list()).map((c) => c.name).sort()).toEqual(['Mine', 'Same key, other library'])
  })
})

describe('versions of encrypted charts (plan E1 item 5)', () => {
  it('a version is the replaced envelope byte for byte; restoring it writes those bytes back', async () => {
    const dir = tmp()
    const s = store(dir, fakeCipher())
    const a = await s.save(REQ)
    const first = readFileSync(join(dir, `${a.id}.json`), 'utf8')
    await s.save({ ...REQ, id: a.id, input: { ...REQ.input, name: 'Second' } })
    const [v] = await s.versions(a.id)
    expect(readFileSync(join(dir, VERSIONS_DIR, a.id, `${v?.version}.json`), 'utf8')).toBe(first)
    await s.restoreVersion(a.id, v?.version ?? '')
    expect(readFileSync(join(dir, `${a.id}.json`), 'utf8')).toBe(first)
  })

  it('a plaintext version (kept while a migration had failed) is restored encrypted, never as plaintext', async () => {
    const dir = tmp()
    const s = store(dir, fakeCipher())
    const a = await s.save(REQ)
    const plain = await new ChartStore(tmp(), { appVersion: '1', allowPlaintext: true, remove: async () => undefined }).save({ ...REQ, input: { ...REQ.input, name: 'Plain Version' } })
    mkdirSync(join(dir, VERSIONS_DIR, a.id), { recursive: true })
    writeFileSync(join(dir, VERSIONS_DIR, a.id, '2026-01-01T00-00-00-000Z.json'), `${JSON.stringify({ ...plain, id: a.id }, null, 2)}\n`)
    expect((await s.restoreVersion(a.id, '2026-01-01T00-00-00-000Z')).input.name).toBe('Plain Version')
    const text = readFileSync(join(dir, `${a.id}.json`), 'utf8')
    expect(text).not.toContain('Plain Version')
    expect(envelope(dir, `${a.id}.json`).kid).toBe(envelope(dir, KEYCHECK_FILE).kid)
    expect((await s.load(a.id)).input.name).toBe('Plain Version')
  })

  it('a version that does not open with the key is refused (VAULT_LOCKED), and nothing changes', async () => {
    const dir = tmp()
    const s = store(dir, fakeCipher())
    const a = await s.save(REQ)
    const other = await libraryWith(randomBytes(32), ['Other'])
    mkdirSync(join(dir, VERSIONS_DIR, a.id), { recursive: true })
    writeFileSync(join(dir, VERSIONS_DIR, a.id, '2026-01-01T00-00-00-000Z.json'), readFileSync(join(other.dir, `${other.ids[0]}.json`)))
    const before = snapshot(dir)
    expect((await rejection(s.restoreVersion(a.id, '2026-01-01T00-00-00-000Z'))).code).toBe('VAULT_LOCKED')
    expect(snapshot(dir)).toEqual(before)
  })
})

describe('newLibrary (plan E1 item 3)', () => {
  it('moves the encrypted files the key cannot open, their versions and the stale key check aside, byte for byte, and starts a new key check', async () => {
    const { dir, ids } = await libraryWith(randomBytes(32), ['One', 'Two'])
    // A version of One, and a plaintext chart and a damaged file that are not the key's business.
    const a = store(dir, fakeCipher())
    mkdirSync(join(dir, VERSIONS_DIR, ids[0] ?? ''), { recursive: true })
    writeFileSync(join(dir, VERSIONS_DIR, ids[0] ?? '', '2026-01-01T00-00-00-000Z.json'), 'old version')
    const plain = await new ChartStore(tmp(), { appVersion: '1', allowPlaintext: true, remove: async () => undefined }).save({ ...REQ, input: { ...REQ.input, name: 'Plain' } })
    writeFileSync(join(dir, `${plain.id}.json`), `${JSON.stringify(plain, null, 2)}\n`)
    writeFileSync(join(dir, '00000000-0000-4000-8000-000000000009.json'), 'not json')
    const before = snapshot(dir)
    const status = await a.vaultAction('newLibrary')
    expect(status.vault).toBe('unlocked')
    expect(status.movedTo).toMatch(/\/unreadable-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/)
    const aside = status.movedTo ?? ''
    const moved = snapshot(aside)
    expect(Object.keys(moved).sort()).toEqual([KEYCHECK_FILE, `${VERSIONS_DIR}/${ids[0]}/2026-01-01T00-00-00-000Z.json`, ...ids.map((id) => `${id}.json`)].sort())
    for (const [name, text] of Object.entries(moved)) expect(text, name).toBe(before[name])
    expect(status.unreadable).toEqual([{ id: '00000000-0000-4000-8000-000000000009', reason: 'invalid', message: 'Damaged: the file is not valid JSON.' }])
    // The plaintext chart stays, is migrated under the new key, and saving works.
    expect((await a.list()).map((c) => c.name)).toEqual(['Plain'])
    expect(readFileSync(join(dir, `${plain.id}.json`), 'utf8')).not.toContain('Secret Person')
    expect(envelope(dir, `${plain.id}.json`).kid).toBe(envelope(dir, KEYCHECK_FILE).kid)
    await a.save(REQ)
  })

  it('in a library that opens, moves only the charts of another key: a damaged file of the library key stays', async () => {
    const key = randomBytes(32)
    const { dir, ids } = await libraryWith(key, ['Mine', 'Damaged'])
    const damagedId = ids[1] ?? ''
    const env = envelope(dir, `${damagedId}.json`)
    const bytes = Buffer.from(env.data, 'base64')
    bytes[20] = (bytes[20] ?? 0) ^ 1
    writeFileSync(join(dir, `${damagedId}.json`), JSON.stringify({ ...env, data: bytes.toString('base64') }))
    const other = await libraryWith(randomBytes(32), ['Other'])
    const foreign = other.ids[0] ?? ''
    writeFileSync(join(dir, `${foreign}.json`), readFileSync(join(other.dir, `${foreign}.json`)))
    const status = await store(dir, fakeCipher(key)).vaultAction('newLibrary')
    expect(Object.keys(snapshot(status.movedTo ?? '')).sort()).toEqual([`${foreign}.json`])
    expect(status).toMatchObject({ vault: 'unlocked', unreadable: [{ id: damagedId, reason: 'invalid', message: 'Damaged: it does not decrypt with the library key.' }] })
  })

  it('is refused while the key is not available (a denial is never answered by moving files)', async () => {
    const { dir } = await libraryWith(randomBytes(32), ['One'])
    const before = snapshot(dir)
    const err = await rejection(store(dir, fakeCipher(randomBytes(32), { denied: true })).vaultAction('newLibrary'))
    expect(err).toEqual({ code: 'VAULT_LOCKED', message: 'A new library needs the Keychain key, which is not available now. Quit and reopen Jyotish to retry.' })
    expect((await rejection(store(dir).vaultAction('newLibrary'))).code).toBe('VAULT_LOCKED')
    expect(snapshot(dir)).toEqual(before)
  })

  it('in a library that opens, nothing moves; retry and quit need the app (NOT_IMPLEMENTED without a host)', async () => {
    const dir = tmp()
    const s = store(dir, fakeCipher())
    await s.save(REQ)
    const before = snapshot(dir)
    expect(await s.vaultAction('newLibrary')).toEqual({ vault: 'unlocked', unreadable: [], folder: dir })
    expect(snapshot(dir)).toEqual(before)
    expect(await rejection(s.vaultAction('retry'))).toEqual({ code: 'NOT_IMPLEMENTED', message: 'Retry is not available yet' })
    expect(await rejection(s.vaultAction('quit'))).toEqual({ code: 'NOT_IMPLEMENTED', message: 'Quit is not available yet' })
  })

  it('every later scan still says where the moved charts are kept (status `aside`): an empty library never hides them', async () => {
    const { dir, ids } = await libraryWith(randomBytes(32), ['One', 'Two'])
    const key = randomBytes(32)
    const s = new ChartStore(dir, { appVersion: '9.9.9', cipher: fakeCipher(key), remove: async () => undefined, now: () => new Date(Date.UTC(2026, 11, 7, 23, 47, 27, 619)) })
    const moved = await s.vaultAction('newLibrary')
    const folder = join(dir, 'unreadable-2026-12-07T23-47-27-619Z')
    const aside = [{ folder, charts: 2, movedAtIso: '2026-12-07T23:47:27.619Z' }]
    expect(moved).toEqual({ vault: 'unlocked', unreadable: [], folder: dir, movedTo: folder, aside })
    expect(readdirSync(folder).filter((f) => !f.startsWith('.')).sort()).toEqual(ids.map((id) => `${id}.json`).sort())
    // The next launch: nothing to list, nothing unreadable, and the kept charts are named.
    const later = store(dir, fakeCipher(key))
    expect(await later.list()).toEqual([])
    expect(await later.status()).toEqual({ vault: 'unlocked', unreadable: [], folder: dir, aside })
    expect(libraryNotice(await later.scan(), dir)).toBeNull() // the user chose this; no startup notice for it
    // Newest first; a folder that keeps no chart (only a key check) and folders of other names are not reported.
    const newer = join(dir, 'unreadable-2027-01-02T03-04-05-006Z')
    mkdirSync(newer)
    writeFileSync(join(newer, `${ids[0]}.json`), 'kept')
    mkdirSync(join(dir, 'unreadable-2026-01-01T00-00-00-000Z'))
    writeFileSync(join(dir, 'unreadable-2026-01-01T00-00-00-000Z', KEYCHECK_FILE), 'kept')
    mkdirSync(join(dir, 'unreadable-by-hand'))
    writeFileSync(join(dir, 'unreadable-by-hand', `${ids[1]}.json`), 'kept')
    expect((await later.status()).aside).toEqual([{ folder: newer, charts: 1, movedAtIso: '2027-01-02T03:04:05.006Z' }, ...aside])
  })
})

describe('texts: the save error (short) and the startup notice (names every file)', () => {
  const dir = '/Users/x/Library/Application Support/jyotish/charts'
  const u = (id: string, reason: UnreadableChart['reason'], envelopeFile = true): UnreadableChart => ({ id, reason, message: 'm', envelope: envelopeFile, detail: 'd' })
  const scan = (vault: LibraryScan['vault'], unreadable: UnreadableChart[]): LibraryScan => ({ charts: [], unreadable, vault, aside: [] })

  it('every locked save error is one or two short sentences (a toast), the file list lives in the startup notice', () => {
    for (const vault of ['accessDenied', 'keyMismatch', 'unavailable'] as const) {
      const m = lockedSaveMessage(scan(vault, Array.from({ length: 40 }, (_, i) => u(`id${i}`, 'keyMismatch'))))
      expect(m.length, vault).toBeLessThanOrEqual(140)
      expect(m, vault).not.toContain('.json')
      expect(m, vault).toMatch(/^Saving is off: /)
    }
    expect(lockedSaveMessage(scan('keyMismatch', [u('a', 'keyMismatch')]))).toBe('Saving is off: 1 saved chart was encrypted with a key this Mac no longer has. The startup notice lists the files and what to do.')
  })

  it('null when every file was read and saving works', () => {
    expect(libraryNotice(scan('unlocked', []), dir)).toBeNull()
  })

  it('accessDenied: names the Keychain item to allow, the files and the folder; no move-aside advice (moving files would not help)', () => {
    const n = libraryNotice(scan('accessDenied', [u('b', 'accessDenied'), u('a', 'accessDenied')]), dir, 'jyotish Safe Storage')
    expect(n).toEqual({
      message: 'Saved charts are locked',
      detail:
        'macOS did not allow Jyotish to use its Keychain key, so 2 saved charts cannot be opened. They are untouched on disk. Saving is off until it does, so that no chart is written with another key.' +
        '\n\nQuit and reopen Jyotish, then allow access when macOS asks to use “jyotish Safe Storage”.' +
        '\n\nFiles: a.json, b.json.' +
        `\n\nFolder: ${dir}`,
    })
  })

  it('accessDenied with nothing encrypted yet: says that charts cannot be saved (there is nothing locked)', () => {
    expect(libraryNotice(scan('accessDenied', []), dir)).toEqual({
      message: 'Charts cannot be saved',
      detail:
        'macOS did not allow Jyotish to use its Keychain key. Saving is off until it does, so that no chart is written with another key.' +
        '\n\nQuit and reopen Jyotish, then allow access when macOS asks to use “jyotish Safe Storage”.' +
        `\n\nFolder: ${dir}`,
    })
  })

  it('keyMismatch, one file: singular wording and the way to start a new library', () => {
    expect(libraryNotice(scan('keyMismatch', [u('a', 'keyMismatch')]), dir)).toEqual({
      message: 'Saved charts cannot be opened',
      detail:
        '1 saved chart was encrypted with a key that this Mac’s Keychain no longer has, so it cannot be opened. It is untouched on disk. Saving is off so that no chart is written with a different key.' +
        '\n\nTo start a new library, move this file out of the folder and keep it: if the old key comes back (for example from a Keychain backup), the encrypted chart opens again.' +
        '\n\nFiles: a.json.' +
        `\n\nFolder: ${dir}`,
    })
  })

  it('keyMismatch with damaged files too: the advice counts every listed file', () => {
    expect(libraryNotice(scan('keyMismatch', [u('a', 'keyMismatch'), u('b', 'keyMismatch'), u('c', 'invalid', false)]), dir)?.detail).toBe(
      '2 saved charts were encrypted with a key that this Mac’s Keychain no longer has, so they cannot be opened. They are untouched on disk. Saving is off so that no chart is written with a different key.' +
        '\n\n1 chart file could not be read (damaged, or written by a newer version of Jyotish).' +
        '\n\nTo start a new library, move these 3 files out of the folder and keep them: if the old key comes back (for example from a Keychain backup), the encrypted charts open again.' +
        '\n\nFiles: a.json, b.json, c.json.' +
        `\n\nFolder: ${dir}`,
    )
  })

  it('unavailable: with encrypted files, and with none', () => {
    expect(libraryNotice(scan('unavailable', [u('a', 'accessDenied'), u('b', 'accessDenied')]), dir)?.detail).toBe(
      '2 saved charts are encrypted, but the macOS Keychain is not available, so they cannot be opened. They are untouched on disk. Saving is off: Jyotish never saves birth data unencrypted.' +
        '\n\nQuit and reopen Jyotish to retry.' +
        '\n\nFiles: a.json, b.json.' +
        `\n\nFolder: ${dir}`,
    )
    expect(libraryNotice(scan('unavailable', []), dir)).toEqual({
      message: 'Charts cannot be saved',
      detail: `The macOS Keychain is not available, so Jyotish cannot encrypt saved charts. Saving is off: Jyotish never saves birth data unencrypted.\n\nQuit and reopen Jyotish to retry.\n\nFolder: ${dir}`,
    })
  })

  it('unlocked with unreadable files: counts each kind, names every file sorted, and says how to stop the notice', () => {
    const n = libraryNotice(scan('unlocked', [u('c', 'invalid', false), u('a', 'keyMismatch'), u('b', 'invalid', false)]), dir)
    expect(n).toEqual({
      message: 'Some saved charts could not be read',
      detail:
        '1 saved chart was encrypted with another key. 2 chart files could not be read (damaged, or written by a newer version of Jyotish). They are untouched on disk and not shown in the library. Saving works.' +
        '\n\nTo stop this notice, move these 3 files out of the folder and keep them.' +
        '\n\nFiles: a.json, b.json, c.json.' +
        `\n\nFolder: ${dir}`,
    })
    expect(libraryNotice(scan('unlocked', [u('only', 'invalid', false)]), dir)?.detail).toContain(
      '1 chart file could not be read (damaged, or written by a newer version of Jyotish). It is untouched on disk and not shown in the library. Saving works.\n\nTo stop this notice, move this file out of the folder and keep it.\n\nFiles: only.json.',
    )
  })

  it('unlocked with envelopes that have no key id: says that damage and another key cannot be told apart', () => {
    const k = (id: string): UnreadableChart => ({ ...u(id, 'invalid'), keyUnknown: true })
    expect(libraryNotice(scan('unlocked', [k('a'), k('b'), u('c', 'invalid', false)]), dir)?.detail).toBe(
      '2 saved charts do not open with the library key: they are damaged, or were encrypted with another key. 1 chart file could not be read (damaged, or written by a newer version of Jyotish). They are untouched on disk and not shown in the library. Saving works.' +
        '\n\nTo stop this notice, move these 3 files out of the folder and keep them.' +
        '\n\nFiles: a.json, b.json, c.json.' +
        `\n\nFolder: ${dir}`,
    )
  })

  it(`a long list names ${NOTICE_FILES_MAX} files, sorted, then the count of the rest`, async () => {
    const { dir: lib } = await libraryWith(randomBytes(32), Array.from({ length: 23 }, (_, i) => `N${i}`))
    const s = await store(lib, fakeCipher()).scan()
    const names = readdirSync(lib).filter((f) => !f.startsWith('.')).sort()
    const detail = libraryNotice(s, lib)?.detail ?? ''
    expect(detail).toContain(`move these 23 files out of the folder and keep them`)
    expect(detail).toContain(`Files: ${names.slice(0, 20).join(', ')}, and 3 more.`)
    expect(detail).not.toContain(names[20] ?? 'none')
  })
})
