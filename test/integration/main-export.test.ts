/**
 * Library backups (plan E1 item 7, D31): the backup format (src/main/backup.ts) and `exportLibrary` / `importLibrary`
 * of the chart library (src/main/storage.ts), with the dialogs replaced by a fake VaultHost and the Keychain by
 * deterministic AES-256-GCM fakes (one key per "Mac").
 */
import { constants as bufferConstants } from 'node:buffer'
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { SaveChartRequest } from '@shared/api'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import {
  BACKUP_AAD,
  BACKUP_FORMAT,
  BACKUP_MAX_BYTES,
  BACKUP_SCRYPT,
  decodeBackup,
  deriveBackupKey,
  encodeBackup,
  SCRYPT_MAXMEM,
  type BackupContents,
} from '../../src/main/backup'
import { ChartStore, CipherError, KEYCHECK_FILE, type ChartCipher, type VaultHost } from '../../src/main/storage'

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

function fakeCipher(key: Buffer = randomBytes(32), opts: { denied?: boolean } = {}): ChartCipher {
  return {
    alg: 'test-aes-gcm',
    async encrypt(plain) {
      if (opts.denied) throw new CipherError('Error while encrypting the text provided to safeStorage.encryptStringAsync.', false)
      const iv = randomBytes(12)
      const c = createCipheriv('aes-256-gcm', key, iv)
      const body = Buffer.concat([c.update(plain, 'utf8'), c.final()])
      return Buffer.concat([iv, c.getAuthTag(), body])
    },
    async decrypt(data) {
      if (opts.denied) throw new CipherError('safeStorage.decryptStringAsync is temporarily unavailable. Please try again.', true)
      const d = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12))
      d.setAuthTag(data.subarray(12, 28))
      return { plain: Buffer.concat([d.update(data.subarray(28)), d.final()]).toString('utf8'), reencrypt: false }
    },
  }
}

interface FakeHost extends VaultHost {
  destination: ReturnType<typeof vi.fn<VaultHost['chooseBackupDestination']>>
  source: ReturnType<typeof vi.fn<VaultHost['chooseBackupSource']>>
  confirm: ReturnType<typeof vi.fn<VaultHost['confirmUnencryptedExport']>>
}

/** Dialogs that answer `dest` / `src` (null = cancelled) and the unencrypted-export warning `confirm`. */
function fakeHost(answers: { dest?: string | null; src?: string | null; confirm?: boolean } = {}): FakeHost {
  const destination = vi.fn<VaultHost['chooseBackupDestination']>(async () => answers.dest ?? null)
  const source = vi.fn<VaultHost['chooseBackupSource']>(async () => answers.src ?? null)
  const confirm = vi.fn<VaultHost['confirmUnencryptedExport']>(async () => answers.confirm ?? false)
  return {
    destination,
    source,
    confirm,
    relaunch: vi.fn(),
    quit: vi.fn(),
    chooseBackupDestination: destination,
    chooseBackupSource: source,
    confirmUnencryptedExport: confirm,
  }
}

const tmp = (): string => mkdtempSync(join(tmpdir(), 'jy-backup-'))

function store(dir: string, cipher: ChartCipher, host?: VaultHost, now?: () => Date): ChartStore {
  return new ChartStore(dir, { appVersion: '9.9.9', cipher, remove: async (p) => rmSync(p, { recursive: true }), ...(host ? { host } : {}), ...(now ? { now } : {}) })
}

async function rejection(p: Promise<unknown>): Promise<{ code?: string; message: string; problem?: string }> {
  try {
    await p
  } catch (e) {
    const x = e as { code?: string; problem?: string; message: string }
    return { code: x.code, message: x.message, ...(x.problem ? { problem: x.problem } : {}) }
  }
  throw new Error('expected a rejection')
}

const CONTENTS: BackupContents = { app: { name: 'jyotish', version: '9.9.9' }, createdAtIso: '2026-12-07T10:00:00.000Z', charts: [{ id: 'a', input: { name: 'Secret Person' } }] }

describe('backup format (src/main/backup.ts)', () => {
  let encrypted: string
  beforeAll(async () => {
    encrypted = await encodeBackup(CONTENTS, 'correct horse')
  })

  it('D31 scrypt cost: N = 2^17, r = 8, p = 1 succeeds with maxmem 256 MiB and fails with Node’s default 32 MiB (plan R3)', async () => {
    expect(BACKUP_SCRYPT).toEqual({ N: 131072, r: 8, p: 1 })
    expect(SCRYPT_MAXMEM).toBe(256 * 1024 * 1024)
    const salt = randomBytes(16)
    const key = await deriveBackupKey('pass', salt, BACKUP_SCRYPT)
    expect(key).toHaveLength(32)
    await expect(deriveBackupKey('pass', salt, BACKUP_SCRYPT, 32 * 1024 * 1024)).rejects.toThrow(/memory/i)
  })

  it('the passphrase is NFC-normalised: a composed and a decomposed "é" derive the same key', async () => {
    const salt = randomBytes(16)
    const low = { N: 2 ** 14, r: 8, p: 1 }
    const composed = await deriveBackupKey('café', salt, low)
    expect(await deriveBackupKey('café', salt, low)).toEqual(composed)
    expect(await deriveBackupKey('cafe', salt, low)).not.toEqual(composed)
  })

  it('unencrypted: indented JSON marked as a backup, round-trips', async () => {
    const text = await encodeBackup(CONTENTS)
    expect(JSON.parse(text)).toEqual({ jyotishBackup: BACKUP_FORMAT, encrypted: false, ...CONTENTS })
    expect(text).toContain('\n  "charts": [')
    expect(text.endsWith('}\n')).toBe(true)
    expect(await decodeBackup(text)).toEqual(CONTENTS)
    expect(await decodeBackup(text, 'ignored for an unencrypted backup')).toEqual(CONTENTS)
  })

  it('encrypted: scrypt + AES-256-GCM with every parameter stored, nothing in clear text, round-trips', async () => {
    const file = JSON.parse(encrypted) as Record<string, Record<string, unknown>>
    expect(Object.keys(file)).toEqual(['jyotishBackup', 'encrypted', 'kdf', 'cipher', 'data'])
    expect(file['kdf']).toMatchObject({ name: 'scrypt', N: 131072, r: 8, p: 1 })
    expect(Buffer.from(String(file['kdf']?.['salt']), 'base64')).toHaveLength(16)
    expect(file['cipher']?.['name']).toBe('aes-256-gcm')
    expect(Buffer.from(String(file['cipher']?.['iv']), 'base64')).toHaveLength(12)
    expect(Buffer.from(String(file['cipher']?.['tag']), 'base64')).toHaveLength(16)
    for (const leak of ['Secret Person', '9.9.9', 'createdAtIso']) expect(encrypted).not.toContain(leak)
    expect(BACKUP_AAD).toBe('jyotish-backup-v1')
    expect(await decodeBackup(encrypted, 'correct horse')).toEqual(CONTENTS)
  })

  it('a missing passphrase and a wrong one are told apart; a damaged file reads as a wrong passphrase (GCM)', async () => {
    expect(await rejection(decodeBackup(encrypted))).toMatchObject({ code: 'INVALID_INPUT', problem: 'passphraseRequired' })
    expect(await rejection(decodeBackup(encrypted, 'wrong'))).toMatchObject({ code: 'INVALID_INPUT', problem: 'wrongPassphrase', message: 'The passphrase does not open this backup.' })
    const file = JSON.parse(encrypted) as { data: string }
    const data = Buffer.from(file.data, 'base64')
    data[0] = (data[0] ?? 0) ^ 1
    expect(await rejection(decodeBackup(JSON.stringify({ ...file, data: data.toString('base64') }), 'correct horse'))).toMatchObject({ problem: 'wrongPassphrase' })
  })

  it('refuses KDF and cipher parameters outside the accepted range before deriving anything (unsupported)', async () => {
    const file = JSON.parse(encrypted) as { kdf: Record<string, unknown>; cipher: Record<string, unknown> }
    const variants: [string, unknown][] = [
      ['N = 2^18', { ...file, kdf: { ...file.kdf, N: 2 ** 18 } }],
      ['N = 2^13', { ...file, kdf: { ...file.kdf, N: 2 ** 13 } }],
      ['N not a power of two', { ...file, kdf: { ...file.kdf, N: 100000 } }],
      ['r = 16', { ...file, kdf: { ...file.kdf, r: 16 } }],
      ['p = 5', { ...file, kdf: { ...file.kdf, p: 5 } }],
      ['p = 0', { ...file, kdf: { ...file.kdf, p: 0 } }],
      ['another KDF', { ...file, kdf: { ...file.kdf, name: 'pbkdf2' } }],
      ['short salt', { ...file, kdf: { ...file.kdf, salt: randomBytes(8).toString('base64') } }],
      ['another cipher', { ...file, cipher: { ...file.cipher, name: 'aes-128-gcm' } }],
      ['short IV', { ...file, cipher: { ...file.cipher, iv: randomBytes(8).toString('base64') } }],
      ['short tag', { ...file, cipher: { ...file.cipher, tag: randomBytes(8).toString('base64') } }],
      ['data not base64', { ...file, data: '***' }],
    ]
    for (const [name, v] of variants) {
      expect(await rejection(decodeBackup(JSON.stringify(v), 'correct horse')), name).toMatchObject({
        problem: 'unsupported',
        message: 'This backup uses encryption settings that this version of Jyotish does not read.',
      })
    }
  })

  it('a newer format asks for an update; anything else is not a backup', async () => {
    expect(await rejection(decodeBackup(JSON.stringify({ jyotishBackup: 2, encrypted: false })))).toMatchObject({
      problem: 'newerFormat',
      message: 'This backup was written by a newer version of Jyotish. Update Jyotish to import it.',
    })
    const notBackups = [
      'not json',
      '[]',
      'null',
      JSON.stringify({ schemaVersion: 1, id: 'x' }), // a chart file
      JSON.stringify({ jyotishEncrypted: 1, alg: 'x', data: '' }), // an encrypted chart file
      JSON.stringify({ jyotishBackup: '1', encrypted: false, ...CONTENTS }),
      JSON.stringify({ jyotishBackup: 1, ...CONTENTS }), // `encrypted` missing
      JSON.stringify({ jyotishBackup: 1, encrypted: false, ...CONTENTS, charts: {} }),
      JSON.stringify({ jyotishBackup: 1, encrypted: false, ...CONTENTS, app: { name: 'other', version: '1' } }),
    ]
    for (const t of notBackups) expect(await rejection(decodeBackup(t)), t).toMatchObject({ code: 'INVALID_INPUT', problem: 'notBackup', message: 'This file is not a Jyotish backup.' })
  })
})

describe('exportLibrary / importLibrary (plan E1 item 7)', () => {
  /**
   * A library under `key` of three charts: one with notes, and one from before encryption that holds a top-level key
   * this version does not know (written by a newer version, plan E1 item 6), encrypted by the store's first scan.
   */
  async function library(key: Buffer, host?: VaultHost): Promise<{ dir: string; s: ChartStore; ids: string[] }> {
    const dir = tmp()
    const plainDir = tmp()
    const third = await new ChartStore(plainDir, { appVersion: '9.9.9', allowPlaintext: true, remove: async () => undefined }).save({ ...REQ, input: { ...REQ.input, name: 'Third' } })
    const raw = JSON.parse(readFileSync(join(plainDir, `${third.id}.json`), 'utf8')) as object
    writeFileSync(join(dir, `${third.id}.json`), `${JSON.stringify({ ...raw, fromTheFuture: { kept: true } }, null, 2)}\n`)
    const s = store(dir, fakeCipher(key), host)
    const a = await s.save(REQ)
    const b = await s.save({ ...REQ, input: { ...REQ.input, name: 'Notes Person', notes: 'Born at dawn, per the family record.' } })
    expect(readFileSync(join(dir, `${third.id}.json`), 'utf8')).not.toContain('Third') // encrypted
    return { dir, s, ids: [a.id, b.id, third.id] }
  }

  it('export (passphrase), wipe, import on another Mac (another key): the same library, encrypted under the new key', async () => {
    const out = join(tmp(), 'lib.jyotishbak')
    const host = fakeHost({ dest: out })
    const { dir, s, ids } = await library(randomBytes(32), host)
    const before = await Promise.all(ids.map((id) => s.load(id)))
    const summaries = await s.list()
    const r = await s.exportLibrary({ passphrase: 'a long passphrase' })
    expect(r).toEqual({ path: out, count: 3, encrypted: true, unreadable: 0 })
    expect(host.confirm).not.toHaveBeenCalled()
    expect(host.destination).toHaveBeenCalledWith({ defaultName: expect.stringMatching(/^Jyotish backup \d{4}-\d{2}-\d{2}\.jyotishbak$/) as unknown as string, encrypted: true })
    expect(readFileSync(out, 'utf8')).not.toContain('Secret Person')
    rmSync(dir, { recursive: true })

    const dir2 = tmp()
    const host2 = fakeHost({ src: out })
    const t = store(dir2, fakeCipher(randomBytes(32)), host2)
    expect(await t.importLibrary({})).toEqual({ path: out, passphrase: 'required', imported: 0, renamed: 0, skipped: 0, invalid: 0 })
    expect(readdirSync(dir2)).toEqual([])
    expect(await t.importLibrary({ passphrase: 'a long passphrase' })).toEqual({ path: out, imported: 3, renamed: 0, skipped: 0, invalid: 0 })
    expect(host2.source).toHaveBeenCalledTimes(1) // the retry with the passphrase did not ask for the file again
    expect(await t.list()).toEqual(summaries)
    expect(await Promise.all(ids.map((id) => t.load(id)))).toEqual(before)
    expect((await t.load(ids[2] ?? '')).extensions).toEqual({ fromTheFuture: { kept: true } })
    for (const id of ids) expect(readFileSync(join(dir2, `${id}.json`), 'utf8')).not.toContain('Secret Person')
    expect(existsSync(join(dir2, KEYCHECK_FILE))).toBe(true)
    expect(await t.status()).toEqual({ vault: 'unlocked', unreadable: [], folder: dir2 })
  })

  it('a wrong passphrase keeps the chosen file for a retry; after 10 minutes the file is asked for again', async () => {
    const out = join(tmp(), 'lib.jyotishbak')
    const { s } = await library(randomBytes(32), fakeHost({ dest: out }))
    await s.exportLibrary({ passphrase: 'right' })
    let clock = Date.UTC(2026, 11, 7, 10, 0, 0)
    const host = fakeHost({ src: out })
    const t = store(tmp(), fakeCipher(), host, () => new Date(clock))
    expect(await t.importLibrary({ passphrase: 'wrong' })).toMatchObject({ path: out, passphrase: 'wrong', imported: 0 })
    clock += 9 * 60 * 1000
    expect(await t.importLibrary({ passphrase: 'still wrong' })).toMatchObject({ passphrase: 'wrong' })
    expect(host.source).toHaveBeenCalledTimes(1)
    clock += 10 * 60 * 1000 + 1
    expect(await t.importLibrary({ passphrase: 'right' })).toMatchObject({ imported: 3 })
    expect(host.source).toHaveBeenCalledTimes(2)
    // A call without a passphrase never reuses a pending file.
    host.source.mockResolvedValueOnce(null)
    expect(await t.importLibrary({})).toEqual({ path: null, imported: 0, renamed: 0, skipped: 0, invalid: 0 })
  })

  it('duplicates: an identical chart is skipped; another chart with the same id is kept under a new id, nothing is overwritten', async () => {
    const out = join(tmp(), 'lib.jyotishbak')
    const host = fakeHost({ dest: out, src: out })
    const { s, ids } = await library(randomBytes(32), host)
    await s.exportLibrary({ passphrase: 'p' })
    expect(await s.importLibrary({ passphrase: 'p' })).toMatchObject({ imported: 0, renamed: 0, skipped: 3 })
    const changed = await s.save({ ...REQ, id: ids[0], input: { ...REQ.input, name: 'Changed since the backup' } })
    const r = await s.importLibrary({ passphrase: 'p' })
    expect(r).toMatchObject({ imported: 0, renamed: 1, skipped: 2, invalid: 0 })
    expect(await s.load(ids[0] ?? '')).toEqual(changed)
    const list = await s.list()
    expect(list).toHaveLength(4)
    const copy = list.find((c) => !ids.includes(c.id))
    expect(copy?.name).toBe('Secret Person')
    expect((await s.load(copy?.id ?? '')).id).toBe(copy?.id)
  })

  it('counts backup entries that are not valid chart files, imports the rest, and keeps a settings snapshot as stored (D21)', async () => {
    const epoch0 = (JSON.parse(readFileSync(resolve('test/fixtures/settings-epoch0-defaults.json'), 'utf8')) as { calc: unknown }).calc
    const good = { id: '6f1c2a4e-3b5d-4c7e-8f90-1a2b3c4d5e6f', schemaVersion: 1, app: { name: 'jyotish', version: '0.1.0' }, createdAtIso: '2025-03-01T08:00:00.000Z', modifiedAtIso: '2025-03-01T08:00:00.000Z', input: REQ.input, resolved: REQ.resolved, settings: epoch0 }
    const text = await encodeBackup({
      app: { name: 'jyotish', version: '0.1.0' },
      createdAtIso: '2025-03-02T00:00:00.000Z',
      charts: [good, { junk: true }, { ...good, id: '6f1c2a4e-3b5d-4c7e-8f90-1a2b3c4d5e70', schemaVersion: 2 }, { ...good, id: '../escape' }, 'text'],
    })
    const src = join(tmp(), 'plain.json')
    writeFileSync(src, text)
    const dir = tmp()
    const s = store(dir, fakeCipher(), fakeHost({ src }))
    expect(await s.importLibrary({})).toEqual({ path: src, imported: 1, renamed: 0, skipped: 0, invalid: 4 })
    expect(readdirSync(dir).filter((f) => !f.startsWith('.'))).toEqual([`${good.id}.json`])
    expect((await s.load(good.id)).rawSettings).toEqual(epoch0)
  })

  it('an unencrypted export needs the warning to be confirmed; cancelling it, or the save dialog, writes nothing', async () => {
    const dest = join(tmp(), 'plain.json')
    const host = fakeHost({ dest, confirm: false })
    const { s } = await library(randomBytes(32), host)
    expect(await s.exportLibrary({})).toEqual({ path: null, count: 0, encrypted: false, unreadable: 0 })
    expect(host.confirm).toHaveBeenCalledWith(3)
    expect(host.destination).not.toHaveBeenCalled()
    host.confirm.mockResolvedValue(true)
    host.destination.mockResolvedValueOnce(null)
    expect(await s.exportLibrary({})).toEqual({ path: null, count: 0, encrypted: false, unreadable: 0 })
    expect(existsSync(dest)).toBe(false)
    expect(await s.exportLibrary({})).toEqual({ path: dest, count: 3, encrypted: false, unreadable: 0 })
    expect(host.destination).toHaveBeenLastCalledWith({ defaultName: expect.stringMatching(/^Jyotish backup \d{4}-\d{2}-\d{2} \(unencrypted\)\.json$/) as unknown as string, encrypted: false })
    const text = readFileSync(dest, 'utf8')
    expect(text).toContain('Secret Person') // by design, after the warning
    expect((await decodeBackup(text)).charts).toHaveLength(3)
  })

  it('reports the files it could not read; with nothing readable there is nothing to export (NOT_FOUND)', async () => {
    const out = join(tmp(), 'lib.jyotishbak')
    const { dir, s } = await library(randomBytes(32), fakeHost({ dest: out }))
    writeFileSync(join(dir, '00000000-0000-4000-8000-000000000001.json'), 'not json')
    expect(await s.exportLibrary({ passphrase: 'p' })).toEqual({ path: out, count: 3, encrypted: true, unreadable: 1 })
    expect(await rejection(store(tmp(), fakeCipher(), fakeHost()).exportLibrary({ passphrase: 'p' }))).toEqual({ code: 'NOT_FOUND', message: 'There are no saved charts to export.' })
    const locked = store(dir, fakeCipher(randomBytes(32), { denied: true }), fakeHost({ dest: out }))
    expect(await rejection(locked.exportLibrary({ passphrase: 'p' }))).toEqual({ code: 'NOT_FOUND', message: 'No saved chart can be read now, so there is nothing to export.' })
  })

  it('into a library whose key does not match: once the backup has opened, the old files are moved aside and kept, then imported', async () => {
    const out = join(tmp(), 'lib.jyotishbak')
    const { dir, s, ids } = await library(randomBytes(32), fakeHost({ dest: out }))
    await s.exportLibrary({ passphrase: 'p' })
    const host = fakeHost({ src: out })
    const t = store(dir, fakeCipher(), host) // this Mac's key is another one
    expect((await t.status()).vault).toBe('keyMismatch')
    // A wrong passphrase moves nothing.
    expect(await t.importLibrary({ passphrase: 'wrong' })).toMatchObject({ passphrase: 'wrong' })
    expect(readdirSync(dir).filter((f) => f.startsWith('unreadable-'))).toEqual([])
    const r = await t.importLibrary({ passphrase: 'p' })
    expect(r).toMatchObject({ path: out, imported: 3, renamed: 0, skipped: 0, invalid: 0, movedTo: expect.stringMatching(/unreadable-/) as unknown as string })
    expect(readdirSync(r.movedTo ?? '').sort()).toEqual([KEYCHECK_FILE, ...ids.map((id) => `${id}.json`)].sort())
    expect(await t.status()).toEqual({ vault: 'unlocked', unreadable: [], folder: dir, aside: [{ folder: r.movedTo, charts: 3, movedAtIso: expect.any(String) as unknown as string }] })
    expect((await t.list()).map((c) => c.id).sort()).toEqual([...ids].sort())
  })

  it('while the key is not available: nothing is imported or moved (VAULT_LOCKED)', async () => {
    const out = join(tmp(), 'lib.jyotishbak')
    const { dir, s } = await library(randomBytes(32), fakeHost({ dest: out }))
    await s.exportLibrary({ passphrase: 'p' })
    const before = readdirSync(dir).sort()
    const t = store(dir, fakeCipher(randomBytes(32), { denied: true }), fakeHost({ src: out }))
    expect((await rejection(t.importLibrary({ passphrase: 'p' }))).code).toBe('VAULT_LOCKED')
    expect(readdirSync(dir).sort()).toEqual(before)
  })

  it('refuses a file that is not a backup, or too large to be one, without reading it whole', async () => {
    const dir = tmp()
    const chartFile = join(dir, 'chart.json')
    writeFileSync(chartFile, JSON.stringify({ schemaVersion: 1 }))
    const s = store(tmp(), fakeCipher(), fakeHost({ src: chartFile }))
    expect(await rejection(s.importLibrary({}))).toEqual({ code: 'INVALID_INPUT', problem: 'notBackup', message: 'This file is not a Jyotish backup.' })
    const big = join(dir, 'big.jyotishbak')
    writeFileSync(big, '')
    truncateSync(big, BACKUP_MAX_BYTES + 1) // sparse
    const t = store(tmp(), fakeCipher(), fakeHost({ src: big }))
    expect(await rejection(t.importLibrary({}))).toEqual({ code: 'INVALID_INPUT', problem: 'notBackup', message: 'This file is too large to be a Jyotish backup.' })
    const gone = store(tmp(), fakeCipher(), fakeHost({ src: join(dir, 'missing.jyotishbak') }))
    expect(await rejection(gone.importLibrary({}))).toMatchObject({ code: 'IO_ERROR', message: expect.stringMatching(/^Cannot read the backup: /) as unknown as string })
  })

  it('the size limit is shared: a backup of exactly the limit is written and imports; one byte more is refused before any dialog', async () => {
    /** One chart whose top-level key from a newer version (exported as stored) is `pad` characters long. */
    async function oneChart(pad: number, limit: number, host: VaultHost): Promise<ChartStore> {
      const dir = tmp()
      const f = await new ChartStore(tmp(), { appVersion: '9.9.9', allowPlaintext: true, remove: async () => undefined }).save(REQ)
      writeFileSync(join(dir, `${f.id}.json`), JSON.stringify({ ...f, fromTheFuture: 'x'.repeat(pad) }))
      return new ChartStore(dir, { appVersion: '9.9.9', cipher: fakeCipher(), remove: async () => undefined, host, backupMaxBytes: limit, now: () => new Date(Date.UTC(2026, 11, 7)) })
    }
    const measure = join(tmp(), 'measure.json')
    await (await oneChart(1000, 10 ** 9, fakeHost({ dest: measure, confirm: true }))).exportLibrary({})
    const limit = statSync(measure).size // the unencrypted backup of the 1000-character chart, to the byte
    // Exactly the limit: written, and imported by a store with the same limit.
    const exact = join(tmp(), 'exact.json')
    expect(await (await oneChart(1000, limit, fakeHost({ dest: exact, confirm: true }))).exportLibrary({})).toMatchObject({ path: exact, count: 1 })
    expect(statSync(exact).size).toBe(limit)
    const t = new ChartStore(tmp(), { appVersion: '9.9.9', cipher: fakeCipher(), remove: async () => undefined, host: fakeHost({ src: exact }), backupMaxBytes: limit })
    expect(await t.importLibrary({})).toEqual({ path: exact, imported: 1, renamed: 0, skipped: 0, invalid: 0 })
    // One byte more: refused at export time, before the warning and the save dialog; nothing is written.
    const over = join(tmp(), 'over.json')
    const host = fakeHost({ dest: over, confirm: true })
    expect(await rejection((await oneChart(1001, limit, host)).exportLibrary({}))).toEqual({
      code: 'IO_ERROR',
      message: expect.stringMatching(/^The library is too large for one backup file \(more than [0-9.]+ MB\), so no backup was written\.$/) as unknown as string,
    })
    expect(host.confirm).not.toHaveBeenCalled()
    expect(host.destination).not.toHaveBeenCalled()
    expect(existsSync(over)).toBe(false)
    // …and a file one byte over the limit is refused by import, unread.
    writeFileSync(over, readFileSync(exact, 'utf8').replace(/\n$/, ' \n'))
    expect(statSync(over).size).toBe(limit + 1)
    const u = new ChartStore(tmp(), { appVersion: '9.9.9', cipher: fakeCipher(), remove: async () => undefined, host: fakeHost({ src: over }), backupMaxBytes: limit })
    expect(await rejection(u.importLibrary({}))).toEqual({ code: 'INVALID_INPUT', problem: 'notBackup', message: 'This file is too large to be a Jyotish backup.' })
    // The encrypted form is held to the same limit.
    const enc = join(tmp(), 'enc.jyotishbak')
    await (await oneChart(1000, 10 ** 9, fakeHost({ dest: enc }))).exportLibrary({ passphrase: 'p' })
    const encLimit = statSync(enc).size
    expect(await rejection((await oneChart(1003, encLimit, fakeHost({ dest: enc }))).exportLibrary({ passphrase: 'p' }))).toMatchObject({ code: 'IO_ERROR' })
    const v = new ChartStore(tmp(), { appVersion: '9.9.9', cipher: fakeCipher(), remove: async () => undefined, host: fakeHost({ src: enc }), backupMaxBytes: encLimit })
    expect(await v.importLibrary({ passphrase: 'p' })).toMatchObject({ imported: 1 })
    // The message names the limit in megabytes, as Finder counts them.
    const big = join(tmp(), 'big.json')
    expect(await rejection((await oneChart(12_000_000, 12_000_000, fakeHost({ dest: big, confirm: true }))).exportLibrary({}))).toEqual({
      code: 'IO_ERROR',
      message: 'The library is too large for one backup file (more than 12 MB), so no backup was written.',
    })
    expect(existsSync(big)).toBe(false)
  })

  it('the default limit is 250 MB, below the longest string V8 makes, so import can read every backup export writes', () => {
    expect(BACKUP_MAX_BYTES).toBe(250_000_000)
    // 536,870,888 in this Node and in Electron 45.6.1 (Node 24.23): `readFile(…, 'utf8')` fails above it.
    expect(BACKUP_MAX_BYTES).toBeLessThan(bufferConstants.MAX_STRING_LENGTH)
  })

  it('without the app (no VaultHost): NOT_IMPLEMENTED, nothing asked', async () => {
    const s = store(tmp(), fakeCipher())
    await s.save(REQ)
    expect(await rejection(s.exportLibrary({ passphrase: 'p' }))).toEqual({ code: 'NOT_IMPLEMENTED', message: 'Library export is not available yet' })
    expect(await rejection(s.importLibrary({}))).toEqual({ code: 'NOT_IMPLEMENTED', message: 'Library import is not available yet' })
  })
})
