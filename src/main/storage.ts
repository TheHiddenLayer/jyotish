/**
 * Chart files (GOALS "Boundary": versioned JSON) and persisted settings, under app.getPath('userData').
 *
 * - Charts: `<dir>/<uuid>.json`, one `SavedChartFile` (schemaVersion 1) each. Results are never stored; they are
 *   recomputed on load. Writes are atomic (temp file + rename). Deletion goes through an injected `remove` function
 *   (the main process passes shell.trashItem, so a deleted chart lands in the OS trash).
 * - Settings: `<userData>/settings.json` = { schemaVersion: 1, calc, display }. Saves go through the engine's
 *   validating merge and are serialized (each save merges onto the result of the previous one). Loading is tolerant
 *   of other app versions: known valid keys are kept, missing / unknown / invalid keys fall back to the defaults with a
 *   warning per key, and the original file is copied to settings.pre-upgrade-<time>.json first. A file that is not a
 *   settings object at all is moved aside (settings.invalid-<time>.json) and the defaults are used.
 * - Chart files are migrated to CHART_SCHEMA_VERSION (`migrateChartFile`); their settings snapshot is loaded with the
 *   same tolerant merge, so a chart saved by another app version is never hidden from the library.
 * - Encryption at rest: with a `cipher` (the main process passes Electron safeStorage, whose key lives in the macOS
 *   Keychain), chart files are written as an envelope { jyotishEncrypted: 1, alg, data: base64 } holding the encrypted
 *   SavedChartFile JSON. Plaintext chart files from earlier versions are still readable and are re-written encrypted
 *   (atomic replace) the first time the library is listed. Settings contain no personal data and stay plaintext.
 * Pure Node (no Electron imports); unit-tested in test/integration/main-storage.test.ts.
 */
import { randomUUID } from 'node:crypto'
import { copyFile, mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { SaveChartRequest } from '@shared/api'
import type { AppSettings, ChartSummary, SavedChartFile } from '@shared/types'
import {
  applyKpPreset,
  defaultCalcSettings,
  defaultDisplaySettings,
  mergeCalcSettings,
  mergeDisplaySettings,
  upgradeCalcSettings,
  upgradeDisplaySettings,
} from '@engine/settings'
import * as V from './validate'

export class StorageError extends Error {
  constructor(
    readonly code: 'NOT_FOUND' | 'IO_ERROR',
    message: string,
  ) {
    super(message)
    this.name = 'StorageError'
  }
}

async function writeAtomic(path: string, data: string): Promise<void> {
  const tmp = `${path}.${randomUUID()}.tmp`
  await writeFile(tmp, data, { encoding: 'utf8', mode: 0o600 })
  await rename(tmp, path)
}

function isNotFound(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: unknown }).code === 'ENOENT'
}

const pad2 = (n: number): string => String(n).padStart(2, '0')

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

/**
 * Validate a parsed chart file (migrated to CHART_SCHEMA_VERSION). Throws ValidationError. The settings snapshot is
 * loaded tolerantly (upgradeCalcSettings): keys added or removed by another app version are reported through
 * `onSettingsIssues`, never a reason to reject the chart.
 */
export function parseSavedChart(raw: unknown, expectedId?: string, onSettingsIssues?: (issues: string[]) => void): SavedChartFile {
  const r = migrateChartFile(raw)
  const id = V.chartId(r['id'], 'chart file.id')
  if (expectedId !== undefined && id !== expectedId) throw new V.ValidationError(`chart file: id ${id} does not match its file name`)
  const app = V.record(r['app'], 'chart file.app')
  if (app['name'] !== 'jyotish') throw new V.ValidationError('chart file: not a jyotish chart')
  return {
    schemaVersion: 1,
    id,
    createdAtIso: V.str(r['createdAtIso'], 'chart file.createdAtIso', 40),
    modifiedAtIso: V.str(r['modifiedAtIso'], 'chart file.modifiedAtIso', 40),
    app: { name: 'jyotish', version: V.str(app['version'], 'chart file.app.version', 40) },
    input: V.chartInput(r['input'], 'chart file.input'),
    resolved: V.savedResolution(r['resolved'], 'chart file.resolved'),
    settings: chartSettingsSnapshot(r['settings'], onSettingsIssues),
  }
}

function chartSettingsSnapshot(raw: unknown, onIssues?: (issues: string[]) => void): SavedChartFile['settings'] {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new V.ValidationError('chart file.settings: expected an object')
  const { settings, issues } = upgradeCalcSettings(raw)
  if (issues.length > 0) onIssues?.(issues)
  return settings
}

export function summaryOf(f: SavedChartFile): ChartSummary {
  const d = f.input.dateTime
  return {
    id: f.id,
    name: f.input.name,
    wallTime: `${String(d.year).padStart(4, '0')}-${pad2(d.month)}-${pad2(d.day)} ${pad2(d.hour)}:${pad2(d.minute)}:${pad2(d.second)}`,
    placeName: f.input.place.name,
    modifiedAtIso: f.modifiedAtIso,
  }
}

/** Symmetric encryption for chart files (Electron safeStorage in the app; a fake in tests). */
export interface ChartCipher {
  /** Algorithm label written into the envelope. */
  readonly alg: string
  encrypt(plain: string): Promise<Buffer>
  decrypt(data: Buffer): Promise<string>
}

const ENVELOPE_KEY = 'jyotishEncrypted'

function isEnvelope(raw: unknown): raw is { jyotishEncrypted: 1; alg: string; data: string } {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw) && (raw as Record<string, unknown>)[ENVELOPE_KEY] === 1
}

export interface ChartStoreOptions {
  /** When set, charts are encrypted at rest and plaintext files are migrated (see header). */
  cipher?: ChartCipher
  appVersion: string
  /** Removes a chart file (default: OS trash via the caller). */
  remove: (path: string) => Promise<void>
  /** Clock for timestamps (injectable for tests). */
  now?: () => Date
  /** Receives one line per skipped unreadable file in listCharts. */
  warn?: (message: string) => void
}

export class ChartStore {
  constructor(
    readonly dir: string,
    private readonly opts: ChartStoreOptions,
  ) {}

  private pathOf(id: string): string {
    return join(this.dir, `${V.chartId(id)}.json`)
  }

  private async read(id: string): Promise<SavedChartFile> {
    return (await this.readWithFormat(id)).file
  }

  private async readWithFormat(id: string): Promise<{ file: SavedChartFile; encrypted: boolean }> {
    let text: string
    try {
      text = await readFile(this.pathOf(id), 'utf8')
    } catch (e) {
      if (isNotFound(e)) throw new StorageError('NOT_FOUND', `Chart ${id} not found`)
      throw new StorageError('IO_ERROR', `Cannot read chart ${id}: ${(e as Error).message}`)
    }
    let raw: unknown
    try {
      raw = JSON.parse(text)
    } catch (e) {
      throw new StorageError('IO_ERROR', `Chart ${id} is not valid JSON: ${(e as Error).message}`)
    }
    const envelope = isEnvelope(raw) ? raw : null
    const encrypted = envelope !== null
    if (envelope !== null) {
      const cipher = this.opts.cipher
      if (cipher === undefined) throw new StorageError('IO_ERROR', `Chart ${id} is encrypted but no decryption key is available`)
      if (typeof envelope.data !== 'string') throw new StorageError('IO_ERROR', `Chart ${id}: malformed encrypted file`)
      try {
        raw = JSON.parse(await cipher.decrypt(Buffer.from(envelope.data, 'base64')))
      } catch (e) {
        throw new StorageError('IO_ERROR', `Chart ${id} cannot be decrypted (Keychain key missing or changed?): ${(e as Error).message}`)
      }
    }
    const file = parseSavedChart(raw, id, (issues) =>
      this.opts.warn?.(`chart ${id}: settings snapshot from another app version; defaults used for: ${issues.join('; ')}`),
    )
    return { file, encrypted }
  }

  /** Serialized file contents: an encrypted envelope when a cipher is configured, else plain JSON. */
  private async serialize(file: SavedChartFile): Promise<string> {
    const json = JSON.stringify(file, null, 2)
    const cipher = this.opts.cipher
    if (cipher === undefined) return `${json}\n`
    const env = { [ENVELOPE_KEY]: 1, alg: cipher.alg, data: (await cipher.encrypt(json)).toString('base64') }
    return `${JSON.stringify(env)}\n`
  }

  async list(): Promise<ChartSummary[]> {
    let names: string[]
    try {
      names = await readdir(this.dir)
    } catch (e) {
      if (isNotFound(e)) return []
      throw new StorageError('IO_ERROR', `Cannot list charts: ${(e as Error).message}`)
    }
    const out: ChartSummary[] = []
    for (const name of names.sort()) {
      const m = /^(.+)\.json$/.exec(name)
      if (!m || m[1] === undefined) continue
      try {
        const { file, encrypted } = await this.readWithFormat(m[1])
        if (!encrypted && this.opts.cipher !== undefined) {
          // Migrate a plaintext chart from an earlier version: atomic replace, so no plaintext copy is left behind.
          try {
            await writeAtomic(this.pathOf(file.id), await this.serialize(file))
          } catch (e) {
            this.opts.warn?.(`chart ${name}: could not encrypt existing plaintext file: ${(e as Error).message}`)
          }
        }
        out.push(summaryOf(file))
      } catch (e) {
        this.opts.warn?.(`skipping chart file ${name}: ${(e as Error).message}`)
      }
    }
    return out.sort((a, b) => (a.modifiedAtIso < b.modifiedAtIso ? 1 : a.modifiedAtIso > b.modifiedAtIso ? -1 : a.id.localeCompare(b.id)))
  }

  load(id: string): Promise<SavedChartFile> {
    return this.read(id)
  }

  /** New file without `id`; overwrite (keeping createdAtIso) with an existing id; NOT_FOUND for an unknown id. */
  async save(req: SaveChartRequest): Promise<SavedChartFile> {
    const now = (this.opts.now?.() ?? new Date()).toISOString()
    let id: string
    let created = now
    if (req.id !== undefined) {
      const existing = await this.read(req.id)
      id = existing.id
      created = existing.createdAtIso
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
    try {
      await mkdir(this.dir, { recursive: true })
      await writeAtomic(this.pathOf(id), await this.serialize(file))
    } catch (e) {
      throw new StorageError('IO_ERROR', `Cannot write chart ${id}: ${(e as Error).message}`)
    }
    return file
  }

  async delete(id: string): Promise<void> {
    await this.read(id) // NOT_FOUND for unknown ids; refuses to remove files that are not valid charts
    try {
      await this.opts.remove(this.pathOf(id))
    } catch (e) {
      throw new StorageError('IO_ERROR', `Cannot delete chart ${id}: ${(e as Error).message}`)
    }
  }
}

// ---------------------------------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------------------------------

export function defaultAppSettings(): AppSettings {
  return { calc: defaultCalcSettings(), display: defaultDisplaySettings() }
}

export class SettingsStore {
  private cache: AppSettings | null = null
  /** Tail of the save queue: saves run one at a time, each merging onto the previous result. */
  private queue: Promise<unknown> = Promise.resolve()

  constructor(
    readonly file: string,
    private readonly opts: { warn?: (message: string) => void; now?: () => Date } = {},
  ) {}

  async get(): Promise<AppSettings> {
    if (this.cache === null) this.cache = await this.load()
    return structuredClone(this.cache)
  }

  private async load(): Promise<AppSettings> {
    let text: string
    try {
      text = await readFile(this.file, 'utf8')
    } catch (e) {
      if (isNotFound(e)) return defaultAppSettings()
      throw new StorageError('IO_ERROR', `Cannot read settings: ${(e as Error).message}`)
    }
    const stamp = (): string => (this.opts.now?.() ?? new Date()).toISOString().replace(/[:.]/g, '-')
    let raw: Record<string, unknown>
    try {
      raw = V.record(JSON.parse(text), 'settings file')
      if (raw['schemaVersion'] !== 1) throw new V.ValidationError(`unsupported schemaVersion ${JSON.stringify(raw['schemaVersion'])}`)
    } catch (e) {
      const aside = this.file.replace(/\.json$/, '') + `.invalid-${stamp()}.json`
      await rename(this.file, aside).catch(() => undefined)
      this.opts.warn?.(`settings file rejected (${(e as Error).message}); moved to ${aside}; defaults in use`)
      return defaultAppSettings()
    }
    // Written by another app version: keep every known valid key; report the rest (never silently).
    const calc = upgradeCalcSettings(raw['calc'])
    const display = upgradeDisplaySettings(raw['display'])
    const issues = [...calc.issues.map((i) => `calc.${i}`), ...display.issues.map((i) => `display.${i}`)]
    for (const k of Object.keys(raw)) if (k !== 'schemaVersion' && k !== 'calc' && k !== 'display') issues.push(`${k}: unknown key (dropped)`)
    if (issues.length > 0) {
      const backup = this.file.replace(/\.json$/, '') + `.pre-upgrade-${stamp()}.json`
      await copyFile(this.file, backup).catch(() => undefined)
      this.opts.warn?.(`settings file upgraded (original copied to ${backup}): ${issues.join('; ')}`)
    }
    return { calc: calc.settings, display: display.settings }
  }

  /**
   * Validating merge of a patch (SettingsError lists every invalid / unknown key); persisted atomically. Saves are
   * serialized: overlapping calls each merge onto the result of the previous one, so no patch is lost.
   */
  save(patch: V.SettingsPatch): Promise<AppSettings> {
    const run = this.queue.then(() => this.saveNow(patch))
    this.queue = run.catch(() => undefined)
    return run
  }

  private async saveNow(patch: V.SettingsPatch): Promise<AppSettings> {
    const cur = await this.get()
    let calc = mergeCalcSettings(patch.calc, cur.calc)
    // astro-core §5.3: turning KP mode on applies the KP preset (KRISHNAMURTI + Placidus). Values set in the same
    // patch, and any later individual change, override it; the preset is never re-applied while KP stays on.
    if (!cur.calc.core.kp.enabled && calc.core.kp.enabled) {
      const preset = applyKpPreset(calc)
      if (patch.calc?.core?.ayanamsa?.mode !== undefined) preset.core.ayanamsa.mode = calc.core.ayanamsa.mode
      if (patch.calc?.core?.houses?.bhavaSystem !== undefined) preset.core.houses.bhavaSystem = calc.core.houses.bhavaSystem
      calc = preset
    }
    const next: AppSettings = { calc, display: mergeDisplaySettings(patch.display, cur.display) }
    try {
      await mkdir(dirname(this.file), { recursive: true })
      await writeAtomic(this.file, `${JSON.stringify({ schemaVersion: 1, ...next }, null, 2)}\n`)
    } catch (e) {
      throw new StorageError('IO_ERROR', `Cannot write settings: ${(e as Error).message}`)
    }
    this.cache = next
    return structuredClone(next)
  }
}
