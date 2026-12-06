/**
 * Chart files (GOALS "Boundary": versioned JSON) and persisted settings, under app.getPath('userData').
 *
 * - Charts: `<dir>/<uuid>.json`, one `SavedChartFile` (schemaVersion 1) each. Results are never stored; they are
 *   recomputed on load. Writes are atomic (temp file + rename). Deletion goes through an injected `remove` function
 *   (the main process passes shell.trashItem, so a deleted chart lands in the OS trash).
 * - Settings: `<userData>/settings.json` = { schemaVersion: 1, calc, display }. Every load and save goes through the
 *   engine's validating merge; a file that fails validation is moved aside (settings.invalid-<time>.json) with a
 *   warning and the defaults are used. It is never patched silently.
 * Pure Node (no Electron imports); unit-tested in test/integration/main-storage.test.ts.
 */
import { randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { SaveChartRequest } from '@shared/api'
import type { AppSettings, ChartSummary, SavedChartFile } from '@shared/types'
import {
  defaultCalcSettings,
  defaultDisplaySettings,
  mergeCalcSettings,
  mergeDisplaySettings,
  validateCalcSettings,
  validateDisplaySettings,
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

/** Validate a parsed chart file (schemaVersion 1). Throws ValidationError / SettingsError. */
export function parseSavedChart(raw: unknown, expectedId?: string): SavedChartFile {
  const r = V.record(raw, 'chart file')
  if (r['schemaVersion'] !== 1) throw new V.ValidationError(`chart file: unsupported schemaVersion ${JSON.stringify(r['schemaVersion'])}`)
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
    settings: V.calcSettings(r['settings']),
  }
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

export interface ChartStoreOptions {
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
    return parseSavedChart(raw, id)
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
        out.push(summaryOf(await this.read(m[1])))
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
      await writeAtomic(this.pathOf(id), `${JSON.stringify(file, null, 2)}\n`)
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
    try {
      const raw = V.record(JSON.parse(text), 'settings file')
      if (raw['schemaVersion'] !== 1) throw new V.ValidationError(`unsupported schemaVersion ${JSON.stringify(raw['schemaVersion'])}`)
      const issues = [...validateCalcSettings(raw['calc']).map((i) => `calc.${i}`), ...validateDisplaySettings(raw['display']).map((i) => `display.${i}`)]
      if (issues.length > 0) throw new V.ValidationError(issues.join('; '))
      return { calc: mergeCalcSettings(raw['calc'] as AppSettings['calc']), display: mergeDisplaySettings(raw['display'] as AppSettings['display']) }
    } catch (e) {
      const stamp = (this.opts.now?.() ?? new Date()).toISOString().replace(/[:.]/g, '-')
      const aside = this.file.replace(/\.json$/, '') + `.invalid-${stamp}.json`
      await rename(this.file, aside).catch(() => undefined)
      this.opts.warn?.(`settings file rejected (${(e as Error).message}); moved to ${aside}; defaults in use`)
      return defaultAppSettings()
    }
  }

  /** Validating merge of a patch (SettingsError lists every invalid / unknown key); persisted atomically. */
  async save(patch: V.SettingsPatch): Promise<AppSettings> {
    const cur = await this.get()
    const next: AppSettings = {
      calc: mergeCalcSettings(patch.calc, cur.calc),
      display: mergeDisplaySettings(patch.display, cur.display),
    }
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
