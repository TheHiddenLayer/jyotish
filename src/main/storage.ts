/**
 * The chart library (GOALS "Boundary": versioned JSON; plan E1 Phase 1): chart files under userData/charts, their
 * encryption at rest, the vault state, previous versions and backups. Pure Node (no Electron imports): the Keychain
 * cipher, the dialogs and the relaunch come from src/main/vault.ts. Settings (`settings.json`) live in
 * ./settingsStore.ts; `SettingsStore` and `defaultAppSettings` are re-exported here for the existing importers.
 *
 * Folder layout (`dir`):
 * - `<uuid>.json`: one SavedChartFile (schemaVersion 1) each, written atomically and durably (a temp file, mode 0600,
 *   flushed to the disk, then renamed over the old one). Results are never stored; they are recomputed on load. With a
 *   cipher every chart is written as an envelope `{ jyotishEncrypted: 1, alg, kid, data }` holding the encrypted chart
 *   JSON; `kid` names the library key (below). Envelopes written before key ids existed have no `kid`.
 * - `.keycheck.json`: the key check, an envelope of the same form whose data is `jyotish-keycheck:<kid>`. A key that
 *   opens it is the library's key. Written before the first encrypted chart, and again after `newLibrary`.
 * - `.versions/<id>/<time>.json`: the file an overwrite or a restore replaced, byte for byte (still encrypted), newest
 *   5 kept. `.versions/.keycheck/` keeps a key check that was replaced because it did not open.
 * - `unreadable-<time>/`: encrypted charts a working key cannot open (`keyMismatch`), their versions and a key check
 *   that does not open, moved there (and kept) by `newLibrary` or by an import into a library whose key does not match.
 *   Every scan reports these folders (LibraryStatus `aside`), so a library is never shown as empty without saying
 *   where its earlier charts are.
 * Names starting with "." and anything that does not end in `.json` are never chart files.
 *
 * Vault state (VaultState, src/shared/types/storage.ts), decided by every scan:
 * 1. No cipher (the system offers no key): `unavailable` as soon as anything is encrypted or a key check exists;
 *    otherwise `unavailable` too, unless `allowPlaintext` (tests only) lets the store write plain JSON.
 * 2. A canary (encrypt, then decrypt, a constant; once per process) fails: `accessDenied`. `keyMismatch` is never
 *    concluded without a working key, because a key that is not available can fail in ways that look permanent.
 * 3. The key check opens, or any encrypted chart opens: `unlocked` (a missing, damaged or stale key check is written
 *    again, with the `kid` of an encrypted chart that opened).
 * 4. Otherwise a failure the cipher calls temporary (CipherError.temporary: the Keychain refused the key just now):
 *    `accessDenied`; encrypted charts that all fail permanently: `keyMismatch`; nothing encrypted: `unlocked`.
 *    Envelopes and a key check of another `alg` (written by a newer version) are reported, never replaced or moved,
 *    and never count here.
 * Saving needs `unlocked`; otherwise `save` fails with VAULT_LOCKED and writes nothing, and the store scans again
 * before every save, so moving the blocking files out of the folder turns saving back on without a restart. No path
 * hides unreadable files: `scan` / `status` list each one with its reason, and `list` returns only what it can read.
 *
 * An envelope that does not open in an `unlocked` library is classed by its key id: the library's, or that of an
 * envelope that opened in the same scan (the same key wrote it): damaged (`invalid`); another key id: `keyMismatch`;
 * no key id (written before key ids): `invalid`, saying that damage and another key cannot be told apart.
 *
 * Writes the store makes on its own (only while `unlocked`; a failure is a warning, never fatal): the key check; a
 * plaintext chart from before encryption is encrypted; an envelope the key store asks to re-encrypt
 * (`reencrypt`, Electron `shouldReEncrypt`) is encrypted again. Both rewrite the ORIGINAL plaintext, byte for byte
 * (a settings snapshot is never rewritten, D21), only after the new envelope has been decrypted again and gave that
 * text back; atomically and durably (above); keep the file's modification time, and skip a file that changed since it
 * was read. No copy of the replaced file is kept: for a plaintext chart it would be a plaintext copy beside the
 * envelopes. A chart file the store cannot read is never modified, moved or deleted, except that
 * `newLibrary` moves the `keyMismatch` charts aside (kept, never deleted). A key check that does not open is moved aside
 * the same way, or replaced after its bytes are kept in `.versions/.keycheck`.
 *
 * Provenance (plan E1 item 6): `load` returns unknown top-level keys in `extensions` (an overwrite writes them back
 * unchanged), the stored settings snapshot in `rawSettings` when the tolerant upgrade changed it, and the values not
 * taken as stored in `settingsIssues` (D37: `invalid`, `unknown`, `missing`; declared removals and added keys are
 * silent). Overwrites keep the replaced file in `.versions` (plan E1 item 5). Backups: ./backup.ts.
 *
 * Unit-tested in test/integration/main-storage.test.ts, main-storage-encryption.test.ts and main-export.test.ts.
 */
import { randomUUID } from 'node:crypto'
import { constants as fsConstants, type Dirent } from 'node:fs'
import { copyFile, mkdir, open, readdir, readFile, rename, rm, stat, utimes } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { ImportLibraryRequest } from '@shared/api'
import type {
  AsideFolder,
  CalcSettings,
  ChartSummary,
  ChartVersion,
  ExportLibraryRequest,
  ExportLibraryResult,
  ImportLibraryResult,
  LibraryStatus,
  SavedChartFile,
  SettingsSnapshotIssue,
  UnreadableChartInfo,
  VaultAction,
  VaultState,
} from '@shared/types'
import { applyEpochUpgrades, CALC_SETTINGS_SCHEMA, DEFAULT_CALC_SETTINGS, isRecord, sameValue, type SchemaNode } from '@shared/settings'
import { mergeCalcSettings, SettingsError, upgradeCalcSettings } from '@engine/settings'
import { BACKUP_MAX_BYTES, BackupError, decodeBackup, encodeBackup } from './backup'
import * as V from './validate'

export { defaultAppSettings, SettingsStore } from './settingsStore'

export type StorageErrorCode = 'NOT_FOUND' | 'IO_ERROR' | 'VAULT_LOCKED' | 'NOT_IMPLEMENTED'

export class StorageError extends Error {
  constructor(
    readonly code: StorageErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'StorageError'
  }
}

function message(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function isNotFound(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: unknown }).code === 'ENOENT'
}

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path)
    return true
  } catch (e) {
    if (isNotFound(e)) return false
    throw e
  }
}

/**
 * Replaces `path` with `data` atomically and durably: a new temp file (mode 0600) is written and flushed to the disk
 * (FileHandle.sync: libuv issues F_FULLFSYNC on macOS) before it is renamed over `path`, so neither a crash nor a power
 * loss can leave a short or empty file: the old file or the new one, complete.
 */
async function writeAtomic(path: string, data: string): Promise<void> {
  const tmp = `${path}.${randomUUID()}.tmp`
  try {
    const fh = await open(tmp, 'wx', 0o600)
    try {
      await fh.writeFile(data, 'utf8')
      await fh.sync()
    } finally {
      await fh.close()
    }
    await rename(tmp, path)
  } catch (e) {
    await rm(tmp, { force: true }).catch(() => undefined)
    throw e
  }
}

const pad2 = (n: number): string => String(n).padStart(2, '0')

/** A byte count in decimal megabytes, as Finder shows it: "250 MB", "0.07 MB". */
function formatMegabytes(bytes: number): string {
  const mb = bytes / 1e6
  return `${mb >= 10 ? Math.round(mb) : Number(mb.toPrecision(2))} MB`
}

/** The error V8 or Node throws for a string longer than buffer.constants.MAX_STRING_LENGTH. */
function isStringTooLong(e: unknown): boolean {
  if (typeof e !== 'object' || e === null) return false
  const code = (e as { code?: unknown }).code
  return code === 'ERR_STRING_TOO_LONG' || (e instanceof RangeError && code === undefined && e.message === 'Invalid string length')
}

/** A file-name-safe UTC time stamp, e.g. "2026-12-07T10-15-30-123Z" (sorts in time order). */
function stampOf(d: Date): string {
  return d.toISOString().replace(/[:.]/g, '-')
}

/** The ISO time a stampOf() name stands for, or null. */
function isoOfStamp(stamp: string): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z$/.exec(stamp)
  return m ? `${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z` : null
}

// ---------------------------------------------------------------------------------------------------
// Chart file format
// ---------------------------------------------------------------------------------------------------

/** Current chart-file format (GOALS "Boundary"). */
export const CHART_SCHEMA_VERSION = 1

/**
 * Chart-file migrations: CHART_MIGRATIONS[v] turns a parsed schemaVersion-v file into a schemaVersion-(v+1) file.
 * Empty while version 1 is the only format; every future format change adds its step here.
 */
export const CHART_MIGRATIONS: Readonly<Record<number, (raw: Record<string, unknown>) => Record<string, unknown>>> = {}

/** Brings a parsed chart file up to CHART_SCHEMA_VERSION; a file from a newer app version is refused. */
export function migrateChartFile(raw: unknown): Record<string, unknown> {
  let r = V.record(raw, 'chart file')
  let v = r['schemaVersion']
  while (typeof v === 'number' && Number.isInteger(v) && v < CHART_SCHEMA_VERSION) {
    const step = CHART_MIGRATIONS[v]
    if (step === undefined) break
    r = step(r)
    v = r['schemaVersion']
  }
  if (v !== CHART_SCHEMA_VERSION) throw new V.ValidationError(`chart file: unsupported schemaVersion ${JSON.stringify(r['schemaVersion'])}`)
  return r
}

/** Top-level keys of a chart file this version reads; every other key is kept in `extensions`. */
const CHART_FILE_KEYS: ReadonlySet<string> = new Set(['schemaVersion', 'id', 'createdAtIso', 'modifiedAtIso', 'app', 'input', 'resolved', 'settings', 'fingerprint'])

/** The engine's own message for an invalid value at `path` (its validating merge of that one value). */
function invalidValueMessage(path: string, value: unknown): string {
  const keys = path.split('.')
  const patch: Record<string, unknown> = {}
  let node = patch
  keys.forEach((k, i) => {
    if (i === keys.length - 1) node[k] = value
    else node = node[k] = {} as Record<string, unknown>
  })
  try {
    mergeCalcSettings(patch)
  } catch (e) {
    if (e instanceof SettingsError && e.issues.length > 0) return `${e.issues.join('; ')} (default used)`
  }
  return `${path}: invalid value (default used)`
}

/**
 * D37 classes of a stored snapshot against what the tolerant upgrade kept, found from the structure (never by reading
 * message text): after the same declared epoch steps (`applyEpochUpgrades`), a schema key absent from the snapshot is
 * `missing`, a key the schema does not have is `unknown`, and a stored value that the upgrade did not keep (or a group
 * that is not an object) is `invalid`. Key presence follows the engine's own loader (`in`), so the list names exactly
 * the values upgradeCalcSettings replaced or dropped.
 */
function snapshotIssues(raw: unknown, kept: CalcSettings): SettingsSnapshotIssue[] {
  const out: SettingsSnapshotIssue[] = []
  const walk = (node: SchemaNode, r: unknown, k: unknown, path: string): void => {
    if (node.kind !== 'group') {
      if (!sameValue(r, k)) out.push({ kind: 'invalid', path, message: invalidValueMessage(path, r) })
      return
    }
    if (!isRecord(r)) {
      out.push({ kind: 'invalid', path: path || '(root)', message: `${path || '(root)'}: expected an object (defaults used)` })
      return
    }
    const keptRec = isRecord(k) ? k : {}
    for (const [key, child] of Object.entries(node.children)) {
      const p = path ? `${path}.${key}` : key
      if (!(key in r)) out.push({ kind: 'missing', path: p, message: `${p}: missing (default used)` })
      else walk(child, r[key], keptRec[key], p)
    }
    for (const key of Object.keys(r)) {
      const p = path ? `${path}.${key}` : key
      if (!(key in node.children)) out.push({ kind: 'unknown', path: p, message: `${p}: unknown key (dropped)` })
    }
  }
  walk(CALC_SETTINGS_SCHEMA, applyEpochUpgrades('calc', raw, DEFAULT_CALC_SETTINGS, 0).raw, kept, '')
  return out
}

/**
 * Validate a parsed chart file (migrated to CHART_SCHEMA_VERSION). Throws ValidationError. The settings snapshot is
 * loaded tolerantly (upgradeCalcSettings, from defaults epoch 0): a chart saved by another app version is never
 * rejected for its settings. `onSettingsIssues` receives one technical line per value not taken as stored (the same
 * values the returned `settingsIssues` classify). A malformed `fingerprint` is left out (it only informs).
 */
export function parseSavedChart(raw: unknown, expectedId?: string, onSettingsIssues?: (issues: string[]) => void): SavedChartFile {
  const r = migrateChartFile(raw)
  const id = V.chartId(r['id'], 'chart file.id')
  if (expectedId !== undefined && id !== expectedId) throw new V.ValidationError(`chart file: id ${id} does not match its file name`)
  const app = V.record(r['app'], 'chart file.app')
  if (app['name'] !== 'jyotish') throw new V.ValidationError('chart file: not a jyotish chart')
  const stored = r['settings']
  if (!isRecord(stored)) throw new V.ValidationError('chart file.settings: expected an object')
  const settings = upgradeCalcSettings(stored).settings
  const file: SavedChartFile = {
    schemaVersion: 1,
    id,
    createdAtIso: V.str(r['createdAtIso'], 'chart file.createdAtIso', 40),
    modifiedAtIso: V.str(r['modifiedAtIso'], 'chart file.modifiedAtIso', 40),
    app: { name: 'jyotish', version: V.str(app['version'], 'chart file.app.version', 40) },
    input: V.chartInput(r['input'], 'chart file.input'),
    resolved: V.savedResolution(r['resolved'], 'chart file.resolved'),
    settings,
  }
  if (r['fingerprint'] !== undefined) {
    try {
      file.fingerprint = V.chartFingerprint(r['fingerprint'], 'chart file.fingerprint')
    } catch {
      // informational only: a fingerprint this version cannot read is not shown
    }
  }
  const extensions = Object.fromEntries(Object.entries(r).filter(([k]) => !CHART_FILE_KEYS.has(k)))
  if (Object.keys(extensions).length > 0) file.extensions = extensions
  if (!sameValue(stored, settings)) file.rawSettings = structuredClone(stored)
  const issues = snapshotIssues(stored, settings)
  if (issues.length > 0) {
    file.settingsIssues = issues
    onSettingsIssues?.(issues.map((i) => i.message))
  }
  return file
}

/** Grapheme-safe start of `text` (one line) of at most `max` user-perceived characters, "…" included when cut. */
function snippet(text: string, max: number): string {
  const graphemes = Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text), (s) => s.segment)
  if (graphemes.length <= max) return text
  let cut = graphemes.slice(0, max - 1).join('')
  const space = cut.lastIndexOf(' ')
  if (space > 0 && cut.length - space <= 20) cut = cut.slice(0, space) // end at a word when one ends near the cut
  return `${cut.trimEnd()}…`
}

/** Notes snippet length (plan E1 item 6). */
export const NOTES_SNIPPET_MAX = 80

export function summaryOf(f: SavedChartFile): ChartSummary {
  const d = f.input.dateTime
  const out: ChartSummary = {
    id: f.id,
    name: f.input.name,
    wallTime: `${String(d.year).padStart(4, '0')}-${pad2(d.month)}-${pad2(d.day)} ${pad2(d.hour)}:${pad2(d.minute)}:${pad2(d.second)}`,
    placeName: f.input.place.name,
    modifiedAtIso: f.modifiedAtIso,
  }
  const admin1 = f.input.place.admin1?.trim() ?? ''
  if (admin1 !== '') out.admin1 = admin1
  const notes = (f.input.notes ?? '').replace(/\s+/g, ' ').trim()
  if (notes !== '') {
    out.hasNotes = true
    out.notesSnippet = snippet(notes, NOTES_SNIPPET_MAX)
  }
  if (f.input.tags !== undefined && f.input.tags.length > 0) out.tags = [...f.input.tags]
  return out
}

// ---------------------------------------------------------------------------------------------------
// Encryption
// ---------------------------------------------------------------------------------------------------

/** Symmetric encryption for chart files (Electron safeStorage in the app, src/main/vault.ts; a fake in tests). */
export interface ChartCipher {
  /** Algorithm label written into the envelope. */
  readonly alg: string
  encrypt(plain: string): Promise<Buffer>
  /** `reencrypt`: the key store asks for the data to be encrypted again (Electron `shouldReEncrypt`). */
  decrypt(data: Buffer): Promise<{ plain: string; reencrypt: boolean }>
}

/**
 * A cipher failure. `temporary`: the key is not available just now (e.g. macOS Keychain access was denied), as
 * opposed to a key that does not open the data. Any other error a cipher throws counts as permanent.
 */
export class CipherError extends Error {
  constructor(
    message: string,
    readonly temporary: boolean,
  ) {
    super(message)
    this.name = 'CipherError'
  }
}

const ENVELOPE_KEY = 'jyotishEncrypted'
/** The key check (see the header). */
export const KEYCHECK_FILE = '.keycheck.json'
/** Previous versions of overwritten charts (see the header). */
export const VERSIONS_DIR = '.versions'
/** The `.versions` subfolder that keeps a replaced key check. */
export const KEYCHECK_VERSIONS = '.keycheck'
/** How many previous versions of a chart are kept (plan E1 item 5). */
export const VERSIONS_KEPT = 5
const CANARY = 'jyotish-canary'
const keycheckText = (kid: string): string => `jyotish-keycheck:${kid}`
/** How long `importLibrary` remembers a chosen file while it waits for the passphrase. */
const PENDING_IMPORT_MS = 10 * 60 * 1000

interface Envelope {
  alg: string
  kid: string | null
  data: string
}

/** null: not an envelope; 'malformed': marked as one but not of the envelope form. */
function envelopeOf(raw: unknown): Envelope | 'malformed' | null {
  if (!isRecord(raw) || raw[ENVELOPE_KEY] !== 1) return null
  const { alg, kid, data } = raw
  if (typeof alg !== 'string' || typeof data !== 'string' || (kid !== undefined && typeof kid !== 'string')) return 'malformed'
  return { alg, kid: kid ?? null, data }
}

/** Why a file could not be opened (before validation). */
type OpenFailure =
  | { cause: 'io' | 'json' | 'malformed' | 'alg'; detail: string }
  | { cause: 'noKey' }
  | { cause: 'decrypt'; temporary: boolean; detail: string }

/** A file read from disk: its text, the text inside (decrypted when an envelope) or why not. */
type Unsealed = { text: string; envelope: Envelope | null } & (
  | { ok: true; outer: unknown; plain: string; reencrypt: boolean }
  | { ok: false; failure: OpenFailure }
)

/** A chart file read from disk: its text, the chart JSON (decrypted) or why not. */
type Opened = { text: string; envelope: Envelope | null } & (
  | { ok: true; raw: unknown; plain: string; reencrypt: boolean }
  | { ok: false; failure: OpenFailure }
)

/** The key check: `newer` is an envelope of another `alg` (a newer version's library): never replaced or moved. */
type KeyCheck = { state: 'absent' } | { state: 'corrupt' } | { state: 'ok'; kid: string } | { state: 'temporary' } | { state: 'failed' } | { state: 'newer' }

/** A chart file a scan could not read. */
export interface UnreadableChart extends UnreadableChartInfo {
  /** The file is an encrypted envelope (of any `alg`). */
  envelope: boolean
  /**
   * An envelope without a key id that the library key does not open (reason `invalid`): damaged, or encrypted with
   * another key; the two cannot be told apart.
   */
  keyUnknown?: true
  /** Technical detail for the log. */
  detail: string
}

export interface LibraryScan {
  /** Readable charts, newest first (what `list` returns). */
  charts: ChartSummary[]
  /** Sorted by id. */
  unreadable: UnreadableChart[]
  vault: VaultState
  /** Folders of charts moved aside and kept (`unreadable-<time>/`), newest first; see LibraryStatus `aside`. */
  aside: AsideFolder[]
}

/** Everything a scan learnt (the public LibraryScan plus what the store needs for writes). */
interface ScanState extends LibraryScan {
  keycheck: KeyCheck['state']
  /** The library key's id when known (key check opened, or adopted from an envelope that opened). */
  kid: string | null
  /** Readable charts as stored (parsed JSON of the file or of its decrypted envelope), for export. */
  stored: { id: string; raw: unknown }[]
}

// ---------------------------------------------------------------------------------------------------
// Texts (startup notice, save error)
// ---------------------------------------------------------------------------------------------------

/** The Keychain item macOS names in its access prompt (Electron: `<app name> Safe Storage`). */
export const DEFAULT_KEYCHAIN_ITEM = 'jyotish Safe Storage'

const savedCharts = (n: number): string => (n === 1 ? '1 saved chart' : `${n} saved charts`)
const chartFiles = (n: number): string => (n === 1 ? '1 chart file' : `${n} chart files`)
const itIs = (n: number): string => (n === 1 ? 'It is' : 'They are')
const they = (n: number): string => (n === 1 ? 'it' : 'they')
const them = (n: number): string => (n === 1 ? 'it' : 'them')
const were = (n: number): string => (n === 1 ? 'was' : 'were')
const these = (n: number): string => (n === 1 ? 'this file' : `these ${n} files`)

/** How many file names the startup notice lists before "and N more". */
export const NOTICE_FILES_MAX = 20

/** "Files: a.json, b.json, and 3 more." (sorted; at most NOTICE_FILES_MAX names). */
function fileList(unreadable: readonly UnreadableChart[]): string {
  const names = unreadable.map((u) => `${u.id}.json`).sort()
  const rest = names.length - NOTICE_FILES_MAX
  return `Files: ${names.slice(0, NOTICE_FILES_MAX).join(', ')}${rest > 0 ? `, and ${rest} more` : ''}.`
}

/**
 * The VAULT_LOCKED message of `save`: one or two short sentences (a toast), the file list is in the startup notice.
 * `scan.vault` is not `unlocked`.
 */
export function lockedSaveMessage(scan: Pick<LibraryScan, 'vault' | 'unreadable'>): string {
  switch (scan.vault) {
    case 'accessDenied':
      return 'Saving is off: macOS did not allow Jyotish to use its Keychain key. Quit and reopen Jyotish, then allow access.'
    case 'keyMismatch': {
      const n = scan.unreadable.filter((u) => u.reason === 'keyMismatch').length
      return `Saving is off: ${savedCharts(n)} ${were(n)} encrypted with a key this Mac no longer has. The startup notice lists the files and what to do.`
    }
    default:
      return 'Saving is off: the macOS Keychain is not available, and Jyotish never saves birth data unencrypted.'
  }
}

/**
 * The startup notice for a library that hides something or cannot save (shown once by src/main/vault.ts), or null when
 * every chart file was read and saving works. `dir` is the chart folder; `keychainItem` is the item macOS names when it
 * asks for access. Every unreadable file is named (sorted, at most NOTICE_FILES_MAX, then "and N more").
 */
export function libraryNotice(
  scan: Pick<LibraryScan, 'vault' | 'unreadable'>,
  dir: string,
  keychainItem: string = DEFAULT_KEYCHAIN_ITEM,
): { message: string; detail: string } | null {
  const unreadable = scan.unreadable
  if (scan.vault === 'unlocked' && unreadable.length === 0) return null
  const locked = unreadable.filter((u) => u.reason !== 'invalid')
  const keyUnknown = unreadable.filter((u) => u.reason === 'invalid' && u.keyUnknown === true).length
  const invalid = unreadable.length - locked.length - keyUnknown
  const n = locked.length
  const parts: string[] = []
  let title: string
  const damaged = invalid > 0 ? `${chartFiles(invalid)} could not be read (damaged, or written by a newer version of Jyotish).` : null
  const unknownKey =
    keyUnknown > 0
      ? `${savedCharts(keyUnknown)} ${keyUnknown === 1 ? 'does' : 'do'} not open with the library key: ${keyUnknown === 1 ? 'it is' : 'they are'} damaged, or ${were(keyUnknown)} encrypted with another key.`
      : null
  /** The files that are not locked: one paragraph (empty when there are none). */
  const notLocked = [unknownKey, damaged].filter((s): s is string => s !== null).join(' ')
  switch (scan.vault) {
    case 'accessDenied':
      title = n > 0 ? 'Saved charts are locked' : 'Charts cannot be saved'
      parts.push(
        `${n > 0 ? `macOS did not allow Jyotish to use its Keychain key, so ${savedCharts(n)} cannot be opened. ${itIs(n)} untouched on disk.` : 'macOS did not allow Jyotish to use its Keychain key.'} Saving is off until it does, so that no chart is written with another key.`,
        `Quit and reopen Jyotish, then allow access when macOS asks to use “${keychainItem}”.`,
      )
      if (notLocked) parts.push(notLocked)
      break
    case 'keyMismatch':
      title = 'Saved charts cannot be opened'
      parts.push(
        `${savedCharts(n)} ${were(n)} encrypted with a key that this Mac’s Keychain no longer has, so ${they(n)} cannot be opened. ${itIs(n)} untouched on disk. Saving is off so that no chart is written with a different key.`,
      )
      if (notLocked) parts.push(notLocked)
      // The count is the file list's (below), so the advice names exactly the listed files.
      parts.push(
        `To start a new library, move ${these(unreadable.length)} out of the folder and keep ${them(unreadable.length)}: if the old key comes back (for example from a Keychain backup), the encrypted ${n === 1 ? 'chart opens' : 'charts open'} again.`,
      )
      break
    case 'unavailable':
      title = n > 0 ? 'Saved charts cannot be opened' : 'Charts cannot be saved'
      parts.push(
        `${n > 0 ? `${savedCharts(n)} ${n === 1 ? 'is' : 'are'} encrypted, but the macOS Keychain is not available, so ${they(n)} cannot be opened. ${itIs(n)} untouched on disk.` : 'The macOS Keychain is not available, so Jyotish cannot encrypt saved charts.'} Saving is off: Jyotish never saves birth data unencrypted.`,
        'Quit and reopen Jyotish to retry.',
      )
      if (notLocked) parts.push(notLocked)
      break
    default: {
      title = 'Some saved charts could not be read'
      const k = unreadable.filter((u) => u.reason === 'keyMismatch').length
      const a = unreadable.filter((u) => u.reason === 'accessDenied').length
      const what = [
        k > 0 ? `${savedCharts(k)} ${were(k)} encrypted with another key.` : null,
        a > 0 ? `${savedCharts(a)} could not be decrypted just now.` : null,
        unknownKey,
        damaged,
      ].filter((s): s is string => s !== null)
      const all = unreadable.length
      parts.push(`${what.join(' ')} ${itIs(all)} untouched on disk and not shown in the library. Saving works.`)
      parts.push(`To stop this notice, move ${these(all)} out of the folder and keep ${them(all)}.`)
    }
  }
  if (unreadable.length > 0) parts.push(fileList(unreadable))
  parts.push(`Folder: ${dir}`)
  return { message: title, detail: parts.join('\n\n') }
}

/**
 * The user-facing sentence and the reason of one unreadable file. `libraryKids`: the key ids the library key is known
 * to have written (the library's own, and those of envelopes that opened in the same scan).
 */
function unreadableOf(id: string, opened: Opened | null, parseError: unknown, vault: VaultState, libraryKids: ReadonlySet<string>): UnreadableChart {
  const make = (reason: UnreadableChart['reason'], msg: string, detail: string): UnreadableChart => ({
    id,
    reason,
    message: msg,
    envelope: opened?.envelope !== null && opened?.envelope !== undefined,
    detail,
  })
  if (opened === null) return make('invalid', 'Not a chart file: its name is not a chart id.', 'file name is not a chart id')
  if (opened.ok) {
    const raw = opened.raw
    const v = isRecord(raw) ? raw['schemaVersion'] : undefined
    if (typeof v === 'number' && Number.isInteger(v) && v > CHART_SCHEMA_VERSION) return make('invalid', 'Written by a newer version of Jyotish.', message(parseError))
    return make('invalid', 'Not a valid chart file.', message(parseError))
  }
  const f = opened.failure
  switch (f.cause) {
    case 'io':
      return make('invalid', 'Cannot be read from disk.', f.detail)
    case 'json':
      return make('invalid', 'Damaged: the file is not valid JSON.', f.detail)
    case 'malformed':
      return make('invalid', 'Damaged: the encrypted file is malformed.', f.detail)
    case 'alg':
      return make('invalid', 'Encrypted by a newer version of Jyotish.', f.detail)
    case 'noKey':
      return make('accessDenied', 'Locked: the Keychain key is not available.', 'encrypted, and no decryption key is available')
    case 'decrypt': {
      if (vault === 'accessDenied' || vault === 'unavailable') return make('accessDenied', 'Locked: the Keychain key is not available.', f.detail)
      if (vault === 'keyMismatch') return make('keyMismatch', 'Encrypted with a key this Mac no longer has.', f.detail)
      if (f.temporary) return make('accessDenied', 'Locked: the Keychain key was not available just now.', f.detail)
      const fileKid = opened.envelope?.kid ?? null
      if (fileKid === null) {
        // Written before key ids: nothing on disk says which key wrote it.
        return { ...make('invalid', 'Does not open with the library key: damaged, or encrypted with another key.', f.detail), keyUnknown: true }
      }
      if (libraryKids.has(fileKid)) return make('invalid', 'Damaged: it does not decrypt with the library key.', f.detail)
      return make('keyMismatch', 'Encrypted with another key.', f.detail)
    }
  }
}

// ---------------------------------------------------------------------------------------------------
// The store
// ---------------------------------------------------------------------------------------------------

/** What the library needs from the app: relaunch, quit and the file dialogs (src/main/vault.ts). */
export interface VaultHost {
  /** Relaunch the app (after the current IPC reply has gone out). */
  relaunch(): void
  /** Quit the app (after the current IPC reply has gone out). */
  quit(): void
  /** The save dialog for a backup; null when cancelled. */
  chooseBackupDestination(opts: { defaultName: string; encrypted: boolean }): Promise<string | null>
  /** The open dialog for a backup; null when cancelled. */
  chooseBackupSource(): Promise<string | null>
  /** The blocking warning before an export without a passphrase (plan E1 item 7); true = go ahead. */
  confirmUnencryptedExport(count: number): Promise<boolean>
}

export interface ChartStoreOptions {
  /** The key store (see the header). Absent: nothing can be encrypted or decrypted. */
  cipher?: ChartCipher
  /** Tests only: without a cipher, write plain JSON instead of refusing to save. */
  allowPlaintext?: boolean
  appVersion: string
  /** Removes a chart file or its versions folder (the app passes the OS trash). */
  remove: (path: string) => Promise<void>
  /** Clock for timestamps (injectable for tests). */
  now?: () => Date
  /** Log lines (each distinct line once per process): unreadable files, the vault state, failed maintenance writes. */
  warn?: (message: string) => void
  /** Relaunch, quit and dialogs; absent (tests, smoke helpers): those actions answer NOT_IMPLEMENTED. */
  host?: VaultHost
  /** The backup size limit of export and import (default BACKUP_MAX_BYTES; tests pass a small one). */
  backupMaxBytes?: number
}

export type { ChartVersion }

const VERSION_RE = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/
/** A chart file's stem: a lower-case UUID v4 (validate/storage.ts `chartId`). */
const CHART_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
/** A move-aside folder (see the header). */
const ASIDE_RE = /^unreadable-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/

export class ChartStore {
  /** The latest scan; `save` scans first unless it says `unlocked`. */
  private last: ScanState | null = null
  /** Tail of the queue that runs every scan and write one at a time. */
  private tail: Promise<unknown> = Promise.resolve()
  private canaryRun: Promise<{ ok: true } | { ok: false; detail: string }> | null = null
  private readonly warned = new Set<string>()
  private pendingImport: { path: string; at: number } | null = null

  constructor(
    readonly dir: string,
    private readonly opts: ChartStoreOptions,
  ) {}

  private now(): Date {
    return this.opts.now?.() ?? new Date()
  }

  private warnOnce(line: string): void {
    if (this.warned.has(line)) return
    this.warned.add(line)
    this.opts.warn?.(line)
  }

  private exclusive<T>(task: () => Promise<T>): Promise<T> {
    const run = this.tail.then(task)
    this.tail = run.catch(() => undefined)
    return run
  }

  private pathOf(id: string): string {
    return join(this.dir, `${V.chartId(id)}.json`)
  }

  /** The backup size limit shared by export and import. */
  private backupLimit(): number {
    return this.opts.backupMaxBytes ?? BACKUP_MAX_BYTES
  }

  private host(what: string): VaultHost {
    if (this.opts.host === undefined) throw new StorageError('NOT_IMPLEMENTED', `${what} is not available yet`)
    return this.opts.host
  }

  // --- reading ---------------------------------------------------------------------------------------

  /** A file's text, decrypted when it is an envelope (`plain`); `outer` is the parsed file text. */
  private async unseal(text: string): Promise<Unsealed> {
    let outer: unknown
    try {
      outer = JSON.parse(text)
    } catch (e) {
      return { text, envelope: null, ok: false, failure: { cause: 'json', detail: `not valid JSON: ${message(e)}` } }
    }
    const env = envelopeOf(outer)
    if (env === null) return { text, envelope: null, ok: true, outer, plain: text, reencrypt: false }
    if (env === 'malformed') return { text, envelope: null, ok: false, failure: { cause: 'malformed', detail: 'malformed encrypted file' } }
    const cipher = this.opts.cipher
    if (cipher === undefined) return { text, envelope: env, ok: false, failure: { cause: 'noKey' } }
    if (env.alg !== cipher.alg) return { text, envelope: env, ok: false, failure: { cause: 'alg', detail: `encrypted with ${JSON.stringify(env.alg)}, not ${cipher.alg}` } }
    try {
      const { plain, reencrypt } = await cipher.decrypt(Buffer.from(env.data, 'base64'))
      return { text, envelope: env, ok: true, outer, plain, reencrypt }
    } catch (e) {
      const temporary = e instanceof CipherError && e.temporary
      return { text, envelope: env, ok: false, failure: { cause: 'decrypt', temporary, detail: `cannot be decrypted: ${message(e)}` } }
    }
  }

  /** Decrypts (when an envelope) and parses a chart file's text. */
  private async openText(text: string): Promise<Opened> {
    const u = await this.unseal(text)
    if (!u.ok) return u
    if (u.envelope === null) return { text, envelope: null, ok: true, raw: u.outer, plain: u.plain, reencrypt: false }
    try {
      return { text, envelope: u.envelope, ok: true, raw: JSON.parse(u.plain), plain: u.plain, reencrypt: u.reencrypt }
    } catch {
      // A wrong key can also "decrypt" to bytes that are not the chart: the same as a failed decryption.
      return { text, envelope: u.envelope, ok: false, failure: { cause: 'decrypt', temporary: false, detail: 'decrypted data is not JSON' } }
    }
  }

  /** The file of `id`, opened; null when it does not exist. */
  private async openFile(id: string): Promise<Opened | null> {
    let text: string
    try {
      text = await readFile(this.pathOf(id), 'utf8')
    } catch (e) {
      if (isNotFound(e)) return null
      return { text: '', envelope: null, ok: false, failure: { cause: 'io', detail: message(e) } }
    }
    return this.openText(text)
  }

  private parse(raw: unknown, id: string): SavedChartFile {
    return parseSavedChart(raw, id, (issues) => this.warnOnce(`chart ${id}: settings snapshot from another app version; defaults used for: ${issues.join('; ')}`))
  }

  /** A chart that opens and validates, or the StorageError / ValidationError that says why not. */
  private async readChart(id: string): Promise<{ file: SavedChartFile; opened: Opened & { ok: true } }> {
    const opened = await this.openFile(id)
    if (opened === null) throw new StorageError('NOT_FOUND', `Chart ${id} not found`)
    if (!opened.ok) {
      const f = opened.failure
      if (f.cause === 'noKey') throw new StorageError('VAULT_LOCKED', `Chart ${id} is encrypted, and no decryption key is available`)
      if (f.cause === 'decrypt') throw new StorageError('VAULT_LOCKED', `Chart ${id} ${f.detail}`)
      throw new StorageError('IO_ERROR', `Chart ${id}: ${f.detail}`)
    }
    return { file: this.parse(opened.raw, id), opened }
  }

  private async canary(): Promise<{ ok: true } | { ok: false; detail: string }> {
    const cipher = this.opts.cipher
    if (cipher === undefined) return { ok: false, detail: 'no cipher' }
    this.canaryRun ??= (async () => {
      try {
        const { plain } = await cipher.decrypt(await cipher.encrypt(CANARY))
        return plain === CANARY ? { ok: true as const } : { ok: false as const, detail: 'the round trip returned other text' }
      } catch (e) {
        return { ok: false as const, detail: message(e) }
      }
    })()
    return this.canaryRun
  }

  private async readKeycheck(): Promise<KeyCheck> {
    let text: string
    try {
      text = await readFile(join(this.dir, KEYCHECK_FILE), 'utf8')
    } catch (e) {
      if (isNotFound(e)) return { state: 'absent' }
      return { state: 'corrupt' }
    }
    const opened = await this.unseal(text)
    const kid = opened.envelope?.kid ?? null
    if (opened.ok) {
      if (opened.envelope === null) return { state: 'corrupt' } // not an envelope
      return kid !== null && opened.plain === keycheckText(kid) ? { state: 'ok', kid } : { state: 'failed' }
    }
    const f = opened.failure
    if (f.cause === 'decrypt') return f.temporary ? { state: 'temporary' } : { state: 'failed' }
    if (f.cause === 'noKey') return { state: 'failed' }
    if (f.cause === 'alg') return { state: 'newer' }
    return { state: 'corrupt' }
  }

  /** The folder's chart file names (see the header) and its move-aside folders, each sorted; empty when it does not exist. */
  private async listFolder(): Promise<{ charts: string[]; aside: string[] }> {
    let entries: Dirent[]
    try {
      entries = await readdir(this.dir, { withFileTypes: true })
    } catch (e) {
      if (isNotFound(e)) return { charts: [], aside: [] }
      throw new StorageError('IO_ERROR', `Cannot list charts: ${message(e)}`)
    }
    return {
      charts: entries.map((d) => d.name).filter((n) => n.endsWith('.json') && !n.startsWith('.')).sort(),
      aside: entries.filter((d) => d.isDirectory() && ASIDE_RE.test(d.name)).map((d) => d.name).sort(),
    }
  }

  /** The move-aside folders that hold at least one chart file, newest first (LibraryStatus `aside`). */
  private async asideFolders(names: readonly string[]): Promise<AsideFolder[]> {
    const out: AsideFolder[] = []
    for (const name of [...names].reverse()) {
      const folder = join(this.dir, name)
      let charts: number
      try {
        charts = (await readdir(folder)).filter((n) => n.endsWith('.json') && CHART_ID_RE.test(n.slice(0, -'.json'.length))).length
      } catch (e) {
        if (!isNotFound(e)) this.warnOnce(`cannot list ${name}: ${message(e)}`)
        continue
      }
      const movedAtIso = isoOfStamp(name.slice('unreadable-'.length))
      if (charts > 0 && movedAtIso !== null) out.push({ folder, charts, movedAtIso })
    }
    return out
  }

  /** Reads every chart file, decides the vault state (header) and, while unlocked, does the store's own writes. */
  private async scanNow(): Promise<ScanState> {
    const folder = await this.listFolder()
    const names = folder.charts
    const cipher = this.opts.cipher
    const canary = cipher ? await this.canary() : null
    const keycheck = cipher ? await this.readKeycheck() : (await exists(join(this.dir, KEYCHECK_FILE))) ? ({ state: 'failed' } as const) : ({ state: 'absent' } as const)
    type Entry = { id: string; opened: Opened | null; file?: SavedChartFile; parseError?: unknown }
    const entries: Entry[] = []
    for (const name of names) {
      const id = name.slice(0, -'.json'.length)
      if (!CHART_ID_RE.test(id)) {
        entries.push({ id, opened: null })
        continue
      }
      const opened = await this.openFile(id)
      if (opened === null) continue // deleted after readdir: not a damaged file
      const entry: Entry = { id, opened }
      if (opened.ok) {
        try {
          entry.file = this.parse(opened.raw, id)
        } catch (e) {
          entry.parseError = e
        }
      }
      entries.push(entry)
    }
    const envelopes = entries.filter((e) => e.opened?.envelope)
    // Envelopes of another alg (a newer version) say nothing about this key: reported, never a reason to lock.
    const tryable = envelopes.filter((e) => !(e.opened && !e.opened.ok && e.opened.failure.cause === 'alg'))
    const decrypted = envelopes.filter((e) => e.opened?.ok === true)
    const failures = envelopes.flatMap((e) => (e.opened && !e.opened.ok && e.opened.failure.cause === 'decrypt' ? [e.opened.failure] : []))

    let vault: VaultState
    let kid: string | null = null
    if (!cipher) {
      vault = envelopes.length === 0 && keycheck.state === 'absent' && this.opts.allowPlaintext === true ? 'unlocked' : 'unavailable'
    } else if (!canary?.ok) {
      vault = 'accessDenied'
    } else if (keycheck.state === 'ok') {
      vault = 'unlocked'
      kid = keycheck.kid
    } else if (decrypted.length > 0) {
      vault = 'unlocked'
      kid = decrypted.map((e) => e.opened?.envelope?.kid ?? null).find((k): k is string => k !== null) ?? randomUUID()
    } else if (keycheck.state === 'temporary' || failures.some((f) => f.cause === 'decrypt' && f.temporary)) {
      vault = 'accessDenied'
    } else if (tryable.length > 0) {
      vault = 'keyMismatch'
    } else {
      vault = 'unlocked' // nothing encrypted yet: the key check is (re)written with the first chart
    }

    // Key ids the library key wrote: its own, and those of envelopes that opened (a key id names one key).
    const libraryKids = new Set(decrypted.map((e) => e.opened?.envelope?.kid ?? null).filter((k): k is string => k !== null))
    if (kid !== null) libraryKids.add(kid)
    const charts: ChartSummary[] = []
    const stored: ScanState['stored'] = []
    const unreadable: UnreadableChart[] = []
    for (const e of entries) {
      if (e.file && e.opened?.ok) {
        charts.push(summaryOf(e.file))
        stored.push({ id: e.id, raw: e.opened.raw })
      } else {
        const u = unreadableOf(e.id, e.opened, e.parseError, vault, libraryKids)
        unreadable.push(u)
        this.warnOnce(`skipping chart file ${e.id}.json: ${u.detail}`)
      }
    }
    charts.sort((a, b) => (a.modifiedAtIso < b.modifiedAtIso ? 1 : a.modifiedAtIso > b.modifiedAtIso ? -1 : a.id.localeCompare(b.id)))
    unreadable.sort((a, b) => a.id.localeCompare(b.id))
    const aside = await this.asideFolders(folder.aside)
    const scan: ScanState = { charts, unreadable, vault, aside, keycheck: keycheck.state, kid, stored }
    this.last = scan
    if (vault !== 'unlocked') {
      this.warnOnce(`saving is off (${vault}${canary && !canary.ok ? `: ${canary.detail}` : ''})`)
      return scan
    }
    if (cipher) {
      // Plaintext charts from before encryption, and envelopes the key store asks to encrypt again.
      const rewrites = entries.flatMap((e) => (e.file && e.opened?.ok && (e.opened.envelope === null || e.opened.reencrypt) ? [{ id: e.id, opened: e.opened }] : []))
      if (keycheck.state !== 'ok' && (decrypted.length > 0 || rewrites.length > 0)) {
        try {
          await this.writeKeycheck()
        } catch (e) {
          this.warnOnce(`cannot write the key check, so nothing is re-encrypted: ${message(e)}`)
          return scan
        }
      }
      for (const { id, opened } of rewrites) {
        await this.rewrite(id, opened.text, opened.plain).catch((err: unknown) =>
          this.warnOnce(`chart ${id}.json: could not ${opened.envelope === null ? 'encrypt the plaintext file' : 're-encrypt'}: ${message(err)}`),
        )
      }
    }
    return scan
  }

  /**
   * Re-encrypts `plain` (the original text) over the file of `id` if the file still holds `text`, keeping its mtime.
   * The new envelope replaces the file only once it has been decrypted again and gave `plain` back.
   */
  private async rewrite(id: string, text: string, plain: string): Promise<void> {
    const path = this.pathOf(id)
    const before = await stat(path).catch(() => null)
    if (before === null || (await readFile(path, 'utf8').catch(() => null)) !== text) return // changed or gone since read
    const sealed = await this.seal(plain)
    const check = await this.unseal(sealed)
    if (!check.ok || check.plain !== plain) throw new Error('the new envelope did not decrypt to the original text; the file is left as it was')
    await writeAtomic(path, sealed)
    await utimes(path, before.atime, before.mtime)
  }

  /** The file text of a chart's JSON text: an envelope under the library key, or the JSON itself (allowPlaintext). */
  private async seal(json: string): Promise<string> {
    const cipher = this.opts.cipher
    if (cipher === undefined) return json.endsWith('\n') ? json : `${json}\n`
    const kid = this.last?.kid ?? null
    if (kid === null) throw new Error('no library key id (the key check is written first)')
    const env = { [ENVELOPE_KEY]: 1, alg: cipher.alg, kid, data: (await cipher.encrypt(json)).toString('base64') }
    return `${JSON.stringify(env)}\n`
  }

  /**
   * Writes the key check for the library key (a new key id when none is known yet), keeping the bytes of the one it
   * replaces; a newer version's key check is left as it is. IO_ERROR when it cannot.
   */
  private async writeKeycheck(): Promise<void> {
    const cipher = this.opts.cipher
    const last = this.last
    if (cipher === undefined || last === null) return
    const kid = last.kid ?? randomUUID()
    if (last.keycheck === 'newer') {
      last.kid = kid // a newer version's key check stays as it is; the charts carry the key id
      return
    }
    try {
      const env = { [ENVELOPE_KEY]: 1, alg: cipher.alg, kid, data: (await cipher.encrypt(keycheckText(kid))).toString('base64') }
      await mkdir(this.dir, { recursive: true, mode: 0o700 })
      // A key check that does not open (stale, damaged) is replaced; its bytes are kept like a chart's (.versions/.keycheck).
      await this.replaceKeeping(KEYCHECK_VERSIONS, join(this.dir, KEYCHECK_FILE), `${JSON.stringify(env)}\n`)
    } catch (e) {
      throw new StorageError('IO_ERROR', `Cannot write the library key check: ${message(e)}`)
    }
    last.kid = kid
    last.keycheck = 'ok'
  }

  private async unlockedForWrite(): Promise<ScanState> {
    const scan = this.last?.vault === 'unlocked' ? this.last : await this.scanNow()
    if (scan.vault !== 'unlocked') throw new StorageError('VAULT_LOCKED', lockedSaveMessage(scan))
    if (this.opts.cipher && scan.keycheck !== 'ok') await this.writeKeycheck()
    return scan
  }

  // --- public API ------------------------------------------------------------------------------------

  /** Reads every chart file: the readable charts (newest first), the unreadable ones (with reasons) and the vault state. */
  async scan(): Promise<LibraryScan> {
    const s = await this.exclusive(() => this.scanNow())
    return { charts: s.charts, unreadable: s.unreadable, vault: s.vault, aside: s.aside }
  }

  /** Readable charts, newest first. What could not be read is reported by `status` (D32). */
  async list(): Promise<ChartSummary[]> {
    return (await this.scan()).charts
  }

  /** D32 `libraryStatus`. */
  async status(): Promise<LibraryStatus> {
    const s = await this.scan()
    return this.statusOf(s)
  }

  private statusOf(s: LibraryScan): LibraryStatus {
    const status: LibraryStatus = { unreadable: s.unreadable.map(({ id, reason, message: m }) => ({ id, reason, message: m })), vault: s.vault, folder: this.dir }
    if (s.aside.length > 0) status.aside = s.aside.map((a) => ({ ...a }))
    return status
  }

  async load(id: string): Promise<SavedChartFile> {
    return (await this.readChart(id)).file
  }

  /**
   * New file without `id`; overwrite (keeping createdAtIso, unknown top-level keys, and the replaced file in
   * `.versions`) with an existing id; NOT_FOUND for an unknown id. VAULT_LOCKED unless the vault is unlocked.
   */
  save(req: V.SaveChartPayload): Promise<SavedChartFile> {
    return this.exclusive(async () => {
      await this.unlockedForWrite()
      const now = this.now().toISOString()
      let id: string
      let created = now
      let extensions: Record<string, unknown> = {}
      if (req.id !== undefined) {
        const { file } = await this.readChart(req.id)
        id = file.id
        created = file.createdAtIso
        extensions = file.extensions ?? {}
      } else {
        id = randomUUID()
      }
      const file: SavedChartFile = {
        schemaVersion: 1,
        id,
        createdAtIso: created,
        modifiedAtIso: now,
        app: { name: 'jyotish', version: this.opts.appVersion },
        input: req.input,
        resolved: req.resolved,
        settings: req.settings,
      }
      if (req.fingerprint !== undefined) file.fingerprint = req.fingerprint
      try {
        await mkdir(this.dir, { recursive: true, mode: 0o700 })
        const text = await this.seal(JSON.stringify({ ...file, ...extensions }, null, 2))
        await this.replaceKeeping(id, this.pathOf(id), text)
      } catch (e) {
        if (e instanceof StorageError) throw e
        throw new StorageError('IO_ERROR', `Cannot write chart ${id}: ${message(e)}`)
      }
      return Object.keys(extensions).length > 0 ? { ...file, extensions } : file
    })
  }

  /**
   * Writes `text` over `path` (atomically), first copying the file it replaces, if any, to `.versions/<id>/`. Old
   * versions rotate out only once the new file is written; a write that fails (a full disk, a read-only folder) removes
   * its copy again, so the file and every kept version stay as they were however often it is retried.
   */
  private async replaceKeeping(id: string, path: string, text: string): Promise<void> {
    const kept = (await exists(path)) ? await this.copyVersion(id, path) : null
    try {
      await writeAtomic(path, text)
    } catch (e) {
      if (kept !== null) await this.discardVersion(id, kept)
      throw e
    }
    if (kept !== null) await this.pruneVersions(id)
  }

  /** Removes a version copied for a write that then failed (the file it copied is still current). */
  private async discardVersion(id: string, copy: string): Promise<void> {
    await rm(copy, { force: true }).catch((e: unknown) => this.warnOnce(`cannot remove the unused version ${id}/${basename(copy)}: ${message(e)}`))
  }

  /** Copies the file of `id` (or `source`), byte for byte, to `.versions/<id>/<time>.json`; returns the copy's path. */
  private async copyVersion(id: string, source: string = this.pathOf(id)): Promise<string> {
    const vdir = join(this.dir, VERSIONS_DIR, id)
    await mkdir(vdir, { recursive: true, mode: 0o700 })
    let t = this.now().getTime()
    while (await exists(join(vdir, `${stampOf(new Date(t))}.json`))) t += 1
    const copy = join(vdir, `${stampOf(new Date(t))}.json`)
    await copyFile(source, copy, fsConstants.COPYFILE_EXCL)
    return copy
  }

  /** Removes all but the newest VERSIONS_KEPT versions of `id` (a failure is a warning: the versions stay). */
  private async pruneVersions(id: string): Promise<void> {
    const vdir = join(this.dir, VERSIONS_DIR, id)
    let all: string[]
    try {
      all = (await readdir(vdir)).filter((n) => n.endsWith('.json') && VERSION_RE.test(n.slice(0, -'.json'.length))).sort()
    } catch (e) {
      this.warnOnce(`cannot list the versions of ${id}: ${message(e)}`)
      return
    }
    for (const old of all.slice(0, Math.max(0, all.length - VERSIONS_KEPT))) {
      await rm(join(vdir, old)).catch((e: unknown) => this.warnOnce(`cannot remove old version ${id}/${old}: ${message(e)}`))
    }
  }

  /** Previous versions of a chart, newest first (plan E1 item 5). */
  async versions(id: string): Promise<ChartVersion[]> {
    let names: string[]
    try {
      names = await readdir(join(this.dir, VERSIONS_DIR, V.chartId(id)))
    } catch (e) {
      if (isNotFound(e)) return []
      throw new StorageError('IO_ERROR', `Cannot list versions of chart ${id}: ${message(e)}`)
    }
    return names
      .map((n) => n.slice(0, -'.json'.length))
      .filter((v) => VERSION_RE.test(v))
      .sort()
      .reverse()
      .map((version) => ({ version, replacedAtIso: isoOfStamp(version) ?? version }))
  }

  /**
   * Makes a previous version the current file again (plan E1 item 5, a UX hand-off). The file it replaces becomes a
   * version in turn, so a restore can itself be undone. VAULT_LOCKED unless unlocked; the version must open and
   * validate with this key and this app. Nothing is rotated out before the restored file is written, so a restore that
   * fails (IO_ERROR) leaves the chart and every version as they were.
   */
  restoreVersion(id: string, version: string): Promise<SavedChartFile> {
    return this.exclusive(async () => {
      await this.unlockedForWrite()
      if (!VERSION_RE.test(version)) throw new V.ValidationError(`version: expected a version name, got ${JSON.stringify(version)}`)
      const vpath = join(this.dir, VERSIONS_DIR, V.chartId(id), `${version}.json`)
      let text: string
      try {
        text = await readFile(vpath, 'utf8')
      } catch (e) {
        if (isNotFound(e)) throw new StorageError('NOT_FOUND', `Chart ${id} has no version ${version}`)
        throw new StorageError('IO_ERROR', `Cannot read version ${version} of chart ${id}: ${message(e)}`)
      }
      const opened = await this.openText(text)
      if (!opened.ok) throw new StorageError(opened.failure.cause === 'decrypt' || opened.failure.cause === 'noKey' ? 'VAULT_LOCKED' : 'IO_ERROR', `Version ${version} of chart ${id} cannot be opened`)
      const file = this.parse(opened.raw, id)
      let kept: string | null = null
      try {
        // A plaintext version (kept while a migration had failed) is written back encrypted: never plaintext beside envelopes.
        const restored = this.opts.cipher !== undefined && opened.envelope === null ? await this.seal(opened.plain) : text
        if (await exists(this.pathOf(id))) kept = await this.copyVersion(id)
        await writeAtomic(this.pathOf(id), restored)
      } catch (e) {
        if (kept !== null) await this.discardVersion(id, kept) // the chart was not replaced
        throw new StorageError('IO_ERROR', `Cannot restore chart ${id}: ${message(e)}`)
      }
      // The restored version is the current file now; only then is the rotation applied.
      await rm(vpath, { force: true }).catch((e: unknown) => this.warnOnce(`cannot remove the restored version ${id}/${version}: ${message(e)}`))
      await this.pruneVersions(id)
      return file
    })
  }

  /**
   * Moves the chart file (and its versions) to the OS trash. Refuses a file it cannot read: NOT_FOUND, VAULT_LOCKED
   * (it cannot be decrypted now) or IO_ERROR (not a valid chart), so a locked or damaged chart is never removed.
   */
  delete(id: string): Promise<void> {
    return this.exclusive(async () => {
      await this.readChart(id) // NOT_FOUND for unknown ids; refuses to remove files that are not valid charts
      try {
        await this.opts.remove(this.pathOf(id))
      } catch (e) {
        throw new StorageError('IO_ERROR', `Cannot delete chart ${id}: ${message(e)}`)
      }
      const vdir = join(this.dir, VERSIONS_DIR, id)
      if (await exists(vdir).catch(() => false)) {
        await this.opts.remove(vdir).catch((e: unknown) => this.warnOnce(`cannot remove the versions of chart ${id}: ${message(e)}`))
      }
    })
  }

  /** The moves of `newLibrary` (caller holds the queue and has scanned). Returns the folder used, or null. */
  private async moveAsideNow(scan: ScanState): Promise<string | null> {
    // Only the charts a working key cannot open (keyMismatch): damaged files, newer formats and plaintext stay.
    const move = scan.unreadable.filter((u) => u.reason === 'keyMismatch')
    const keycheckAside = scan.keycheck === 'failed' || scan.keycheck === 'corrupt'
    if (move.length === 0 && !keycheckAside) return null
    let t = this.now().getTime()
    while (await exists(join(this.dir, `unreadable-${stampOf(new Date(t))}`))) t += 1
    const aside = join(this.dir, `unreadable-${stampOf(new Date(t))}`)
    try {
      await mkdir(aside, { mode: 0o700 })
      for (const u of move) {
        await rename(join(this.dir, `${u.id}.json`), join(aside, `${u.id}.json`))
        const vdir = join(this.dir, VERSIONS_DIR, u.id)
        if (await exists(vdir)) {
          await mkdir(join(aside, VERSIONS_DIR), { recursive: true, mode: 0o700 })
          await rename(vdir, join(aside, VERSIONS_DIR, u.id))
        }
      }
      if (keycheckAside) await rename(join(this.dir, KEYCHECK_FILE), join(aside, KEYCHECK_FILE))
    } catch (e) {
      throw new StorageError('IO_ERROR', `Cannot move the unreadable charts aside: ${message(e)}`)
    }
    return aside
  }

  /** `newLibrary` (see VaultAction). */
  private async newLibraryNow(): Promise<LibraryStatus> {
    const scan = await this.scanNow()
    const canary = this.opts.cipher ? await this.canary() : null
    if (!canary?.ok || scan.vault === 'accessDenied' || scan.vault === 'unavailable') {
      throw new StorageError('VAULT_LOCKED', 'A new library needs the Keychain key, which is not available now. Quit and reopen Jyotish to retry.')
    }
    const aside = await this.moveAsideNow(scan)
    const after = await this.scanNow()
    if (after.vault === 'unlocked' && after.keycheck !== 'ok') await this.writeKeycheck()
    return aside === null ? this.statusOf(after) : { ...this.statusOf(after), movedTo: aside }
  }

  /** `vaultAction` (plan E1 item 3). */
  async vaultAction(action: VaultAction): Promise<LibraryStatus> {
    switch (action) {
      case 'retry': {
        const host = this.host('Retry')
        const s = await this.status()
        host.relaunch()
        return s
      }
      case 'quit': {
        const host = this.host('Quit')
        const s = await this.status()
        host.quit()
        return s
      }
      case 'newLibrary':
        return this.exclusive(() => this.newLibraryNow())
    }
  }

  /**
   * `exportLibrary` (plan E1 item 7, D31): every readable chart, as stored, into a backup file the user chooses; with
   * a passphrase it is encrypted, without one only after the user confirmed the warning. NOT_FOUND when no chart can
   * be read. The backup is encoded first: one larger than the size limit `importLibrary` reads (BACKUP_MAX_BYTES) is
   * refused (IO_ERROR) before any dialog, and nothing is written.
   */
  async exportLibrary(req: ExportLibraryRequest): Promise<ExportLibraryResult> {
    const host = this.host('Library export')
    const scan = await this.exclusive(() => this.scanNow())
    const encrypted = req.passphrase !== undefined
    const charts = scan.stored.map((s) => s.raw)
    if (charts.length === 0) {
      throw new StorageError(
        'NOT_FOUND',
        scan.unreadable.length > 0 ? 'No saved chart can be read now, so there is nothing to export.' : 'There are no saved charts to export.',
      )
    }
    const d = this.now()
    const limit = this.backupLimit()
    const tooLarge = (): StorageError =>
      new StorageError('IO_ERROR', `The library is too large for one backup file (more than ${formatMegabytes(limit)}), so no backup was written.`)
    let text: string
    try {
      text = await encodeBackup({ app: { name: 'jyotish', version: this.opts.appVersion }, createdAtIso: d.toISOString(), charts }, req.passphrase)
    } catch (e) {
      if (isStringTooLong(e)) throw tooLarge()
      throw new StorageError('IO_ERROR', `Cannot create the backup: ${message(e)}`)
    }
    if (Buffer.byteLength(text, 'utf8') > limit) throw tooLarge()
    const cancelled: ExportLibraryResult = { path: null, count: 0, encrypted, unreadable: scan.unreadable.length }
    if (!encrypted && !(await host.confirmUnencryptedExport(charts.length))) return cancelled
    const day = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
    const path = await host.chooseBackupDestination({
      defaultName: encrypted ? `Jyotish backup ${day}.jyotishbak` : `Jyotish backup ${day} (unencrypted).json`,
      encrypted,
    })
    if (path === null) return cancelled
    try {
      await writeAtomic(path, text)
    } catch (e) {
      throw new StorageError('IO_ERROR', `Cannot write the backup: ${message(e)}`)
    }
    return { path, count: charts.length, encrypted, unreadable: scan.unreadable.length }
  }

  /**
   * `importLibrary` (plan E1 item 7): reads a backup the user chooses (again without asking while a passphrase is
   * awaited, see ImportLibraryResult.passphrase), validates every chart, then writes them: a new id as is, an identical
   * chart is skipped, a different chart with an existing id is kept under a new id. Into a library whose key does not
   * match, the unreadable files are first moved aside (`newLibrary`), only once the backup has been read.
   */
  async importLibrary(req: ImportLibraryRequest): Promise<ImportLibraryResult> {
    const host = this.host('Library import')
    const empty = { imported: 0, renamed: 0, skipped: 0, invalid: 0 }
    const pending = this.pendingImport
    const reuse = req.passphrase !== undefined && pending !== null && this.now().getTime() - pending.at <= PENDING_IMPORT_MS
    this.pendingImport = null
    const path = reuse ? pending.path : await host.chooseBackupSource()
    if (path === null) return { path: null, ...empty }
    let text: string
    try {
      if ((await stat(path)).size > this.backupLimit()) throw new BackupError('notBackup', 'This file is too large to be a Jyotish backup.')
      text = await readFile(path, 'utf8')
    } catch (e) {
      if (e instanceof BackupError) throw e
      throw new StorageError('IO_ERROR', `Cannot read the backup: ${message(e)}`)
    }
    let contents
    try {
      contents = await decodeBackup(text, req.passphrase)
    } catch (e) {
      if (e instanceof BackupError && (e.problem === 'passphraseRequired' || e.problem === 'wrongPassphrase')) {
        this.pendingImport = { path, at: this.now().getTime() }
        return { path, passphrase: e.problem === 'passphraseRequired' ? 'required' : 'wrong', ...empty }
      }
      throw e
    }
    const valid: Record<string, unknown>[] = []
    let invalid = 0
    for (const raw of contents.charts) {
      try {
        parseSavedChart(raw)
        valid.push(raw as Record<string, unknown>)
      } catch {
        invalid += 1
      }
    }
    return this.exclusive(async () => {
      const scan = await this.scanNow()
      let movedTo: string | null = null
      if (valid.length > 0 && scan.vault === 'keyMismatch') {
        const canary = await this.canary()
        if (canary.ok) {
          movedTo = await this.moveAsideNow(scan)
          await this.scanNow()
        }
      }
      const result: ImportLibraryResult = { path, ...empty, invalid }
      if (movedTo !== null) result.movedTo = movedTo
      if (valid.length === 0) return result
      await this.unlockedForWrite()
      try {
        await mkdir(this.dir, { recursive: true, mode: 0o700 })
        for (const raw of valid) {
          const id = raw['id'] as string
          const existing = await this.openFile(id)
          if (existing === null) {
            await writeAtomic(this.pathOf(id), await this.seal(JSON.stringify(raw, null, 2)))
            result.imported += 1
          } else if (existing.ok && sameValue(existing.raw, raw)) {
            result.skipped += 1
          } else {
            const fresh = randomUUID()
            await writeAtomic(this.pathOf(fresh), await this.seal(JSON.stringify({ ...raw, id: fresh }, null, 2)))
            result.renamed += 1
          }
        }
      } catch (e) {
        throw new StorageError('IO_ERROR', `Cannot write the imported charts: ${message(e)}`)
      } finally {
        await this.scanNow().catch(() => undefined)
      }
      return result
    })
  }
}
