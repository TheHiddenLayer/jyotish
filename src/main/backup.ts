/**
 * Library backups (plan E1 item 7, D31): the file `exportLibrary` writes and `importLibrary` reads. Pure Node
 * (`node:crypto` only); tested in test/integration/main-export.test.ts.
 *
 * Both forms are one JSON object marked `jyotishBackup: 1`, so a backup is never mistaken for a chart file:
 * - Unencrypted (`encrypted: false`, written only after the user confirmed a warning): `app`, `createdAtIso` and
 *   `charts` in clear text, indented for reading.
 * - Encrypted (`encrypted: true`, `.jyotishbak`): the same three fields as compact JSON, encrypted with AES-256-GCM
 *   under a key derived from the passphrase with scrypt (N = 2^17, r = 8, p = 1, 32-byte key, 16-byte random salt;
 *   12-byte random IV; 16-byte tag; the constant BACKUP_AAD as associated data). Every parameter is stored with the
 *   data, so a later version can raise them and still read this one. scrypt runs asynchronously (off the main thread)
 *   with `maxmem` 256 MiB: N·r·128 B = 128 MiB exceeds Node's default limit of 32 MiB (plan R3). The passphrase is
 *   NFC-normalised first, so the same typed passphrase opens the backup whatever the keyboard composed.
 * - `charts` holds every readable chart file as stored (decrypted JSON, unknown keys and the settings snapshot
 *   untouched): import validates each one again.
 * Reading refuses KDF parameters outside N ∈ [2^14, 2^17] (a power of two), r ∈ [1, 8], p ∈ [1, 4], so a crafted file
 * cannot ask for unbounded memory or time. Writing and reading share one size limit (BACKUP_MAX_BYTES).
 */
import { createCipheriv, createDecipheriv, randomBytes, scrypt as scryptCallback } from 'node:crypto'

/** Backup format written by this version. */
export const BACKUP_FORMAT = 1

/** D31: the scrypt cost of a new backup. */
export const BACKUP_SCRYPT = { N: 2 ** 17, r: 8, p: 1 } as const

/** D31 / plan R3: memory limit for scrypt (N = 2^17, r = 8 needs 128 MiB; Node's default limit is 32 MiB). */
export const SCRYPT_MAXMEM = 256 * 1024 * 1024

/**
 * The size limit of a backup file, shared by both sides: `exportLibrary` refuses to write a larger one and
 * `importLibrary` refuses to read one, so every backup this version writes can be imported again. 250 MB (decimal,
 * the unit Finder shows) holds about 22,000 charts unencrypted or 32,000 encrypted (measured with today's default
 * settings snapshot: 11.0 kB and 7.6 kB per chart). Import reads the file into one string, so the limit stays well
 * below V8's longest string (buffer.constants.MAX_STRING_LENGTH, 536,870,888 characters in Electron 45.6.1 / Node 24.23).
 */
export const BACKUP_MAX_BYTES = 250 * 1000 * 1000

/** Associated data of the AES-GCM encryption: binds the ciphertext to this format. */
export const BACKUP_AAD = 'jyotish-backup-v1'

const KEY_BYTES = 32
const SALT_BYTES = 16
const IV_BYTES = 12
const TAG_BYTES = 16
const KDF_LIMITS = { minLogN: 14, maxLogN: 17, maxR: 8, maxP: 4 } as const

/** What a backup holds. */
export interface BackupContents {
  app: { name: 'jyotish'; version: string }
  createdAtIso: string
  /** Chart files as stored (parsed JSON). */
  charts: unknown[]
}

export type ScryptParams = { N: number; r: number; p: number }

/** Why a backup could not be read. `passphraseRequired` and `wrongPassphrase` are answered as results, not errors. */
export type BackupProblem = 'notBackup' | 'newerFormat' | 'unsupported' | 'passphraseRequired' | 'wrongPassphrase'

/** A backup that cannot be read (IPC code INVALID_INPUT); `message` is a sentence for the user. */
export class BackupError extends Error {
  readonly code = 'INVALID_INPUT' as const
  constructor(
    readonly problem: BackupProblem,
    message: string,
  ) {
    super(message)
    this.name = 'BackupError'
  }
}

const NOT_BACKUP = 'This file is not a Jyotish backup.'

/** scrypt key derivation (async; `maxmem` as D31 unless a test overrides it). */
export function deriveBackupKey(passphrase: string, salt: Buffer, params: ScryptParams, maxmem: number = SCRYPT_MAXMEM): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(passphrase.normalize('NFC'), salt, KEY_BYTES, { ...params, maxmem }, (e, key) => (e ? reject(e) : resolve(key)))
  })
}

/** The backup file text: encrypted when a passphrase is given. */
export async function encodeBackup(contents: BackupContents, passphrase?: string): Promise<string> {
  if (passphrase === undefined) {
    return `${JSON.stringify({ jyotishBackup: BACKUP_FORMAT, encrypted: false, app: contents.app, createdAtIso: contents.createdAtIso, charts: contents.charts }, null, 2)}\n`
  }
  const salt = randomBytes(SALT_BYTES)
  const iv = randomBytes(IV_BYTES)
  const key = await deriveBackupKey(passphrase, salt, BACKUP_SCRYPT)
  const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: TAG_BYTES })
  cipher.setAAD(Buffer.from(BACKUP_AAD, 'utf8'))
  const plain = JSON.stringify({ app: contents.app, createdAtIso: contents.createdAtIso, charts: contents.charts })
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const file = {
    jyotishBackup: BACKUP_FORMAT,
    encrypted: true,
    kdf: { name: 'scrypt', ...BACKUP_SCRYPT, salt: salt.toString('base64') },
    cipher: { name: 'aes-256-gcm', iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64') },
    data: data.toString('base64'),
  }
  return `${JSON.stringify(file)}\n`
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Strict base64 of exactly `bytes` bytes (or at least `bytes` when `atLeast`). */
function base64(v: unknown, bytes: number, atLeast = false): Buffer | null {
  if (typeof v !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(v) || v.length % 4 !== 0) return null
  const b = Buffer.from(v, 'base64')
  return (atLeast ? b.length >= bytes : b.length === bytes) ? b : null
}

function kdfParams(v: unknown): (ScryptParams & { salt: Buffer }) | null {
  if (!isRecord(v) || v['name'] !== 'scrypt') return null
  const { N, r, p } = v
  if (typeof N !== 'number' || typeof r !== 'number' || typeof p !== 'number') return null
  const logN = Math.log2(N)
  if (!Number.isInteger(logN) || logN < KDF_LIMITS.minLogN || logN > KDF_LIMITS.maxLogN) return null
  if (!Number.isInteger(r) || r < 1 || r > KDF_LIMITS.maxR || !Number.isInteger(p) || p < 1 || p > KDF_LIMITS.maxP) return null
  const salt = base64(v['salt'], SALT_BYTES, true)
  return salt === null ? null : { N, r, p, salt }
}

function contentsOf(v: unknown): BackupContents {
  if (!isRecord(v) || !Array.isArray(v['charts'])) throw new BackupError('notBackup', NOT_BACKUP)
  const app = v['app']
  const version = isRecord(app) && app['name'] === 'jyotish' && typeof app['version'] === 'string' ? app['version'] : null
  if (version === null) throw new BackupError('notBackup', NOT_BACKUP)
  const createdAtIso = typeof v['createdAtIso'] === 'string' ? v['createdAtIso'] : ''
  return { app: { name: 'jyotish', version }, createdAtIso, charts: v['charts'] }
}

/**
 * Reads a backup file's text. Throws BackupError: `notBackup`, `newerFormat`, `unsupported` (KDF or cipher parameters
 * outside the accepted range), `passphraseRequired` (encrypted, no passphrase given) or `wrongPassphrase` (the
 * passphrase does not open it; a damaged file looks the same, since GCM cannot tell the two apart).
 */
export async function decodeBackup(text: string, passphrase?: string): Promise<BackupContents> {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    throw new BackupError('notBackup', NOT_BACKUP)
  }
  if (!isRecord(file)) throw new BackupError('notBackup', NOT_BACKUP)
  const format = file['jyotishBackup']
  if (typeof format === 'number' && Number.isInteger(format) && format > BACKUP_FORMAT) {
    throw new BackupError('newerFormat', 'This backup was written by a newer version of Jyotish. Update Jyotish to import it.')
  }
  if (format !== BACKUP_FORMAT) throw new BackupError('notBackup', NOT_BACKUP)
  if (file['encrypted'] === false) return contentsOf(file)
  if (file['encrypted'] !== true) throw new BackupError('notBackup', NOT_BACKUP)
  const kdf = kdfParams(file['kdf'])
  const c = file['cipher']
  const iv = isRecord(c) && c['name'] === 'aes-256-gcm' ? base64(c['iv'], IV_BYTES) : null
  const tag = isRecord(c) ? base64(c['tag'], TAG_BYTES) : null
  const data = base64(file['data'], 0, true)
  if (kdf === null || iv === null || tag === null || data === null) {
    throw new BackupError('unsupported', 'This backup uses encryption settings that this version of Jyotish does not read.')
  }
  if (passphrase === undefined) throw new BackupError('passphraseRequired', 'This backup is encrypted. Enter its passphrase to import it.')
  const key = await deriveBackupKey(passphrase, kdf.salt, kdf)
  let plain: string
  try {
    const d = createDecipheriv('aes-256-gcm', key, iv, { authTagLength: TAG_BYTES })
    d.setAAD(Buffer.from(BACKUP_AAD, 'utf8'))
    d.setAuthTag(tag)
    plain = Buffer.concat([d.update(data), d.final()]).toString('utf8')
  } catch {
    throw new BackupError('wrongPassphrase', 'The passphrase does not open this backup.')
  }
  let inner: unknown
  try {
    inner = JSON.parse(plain)
  } catch {
    throw new BackupError('notBackup', NOT_BACKUP)
  }
  return contentsOf(inner)
}
