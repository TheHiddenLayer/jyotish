/**
 * Persisted settings: `<userData>/settings.json` = { schemaVersion: 1, defaultsEpoch, calc, display }.
 *
 * - Saves go through the engine's validating merge and are serialized (each save merges onto the result of the
 *   previous one), and are written atomically (temp file + rename). A read waits for every save asked before it, so a
 *   page that reloads right after a save reads it (`get`, `pendingDefaultChanges`).
 * - Loading is tolerant of other app versions: keys added since the file's `defaultsEpoch` are filled silently with
 *   their behaviour-preserving value and declared removals are dropped silently (D21, D37, src/shared/settings/epochs.ts);
 *   then known valid keys are kept, and missing / unknown / invalid keys fall back to the defaults with a warning per
 *   key, after the original file is copied to settings.pre-upgrade-<time>.json. A file that is not a settings object
 *   at all is moved aside (settings.invalid-<time>.json) and the defaults are used.
 * - Defaults epoch (D21): a default changed since the file's epoch is never applied to stored values. While the stored
 *   value still equals the old default the change is pending (`pendingDefaultChanges`) until the user adopts it or
 *   keeps the current value (`acceptDefaultChanges`, `dismissDefaultChanges`), which records CURRENT_DEFAULTS_EPOCH.
 *   With nothing pending, the epoch is recorded as current with the next write. A file without `defaultsEpoch` is
 *   epoch 0; a newer epoch (written by a newer app version) is kept as is.
 * Settings contain no personal data and stay plaintext. Pure Node (no Electron imports); unit-tested in
 * test/integration/main-storage.test.ts, test/regression/settings-store.test.ts and test/core/settings-epoch.test.ts.
 */
import { randomUUID } from 'node:crypto'
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { AppSettings, PendingDefaultChange } from '@shared/types'
import {
  applyKpPreset,
  CURRENT_DEFAULTS_EPOCH,
  defaultCalcSettings,
  defaultDisplaySettings,
  mergeCalcSettings,
  mergeDisplaySettings,
  SettingsError,
  upgradeCalcSettings,
  upgradeDisplaySettings,
  validateCalcSettings,
  validateDisplaySettings,
} from '@engine/settings'
import { adoptDefaultChanges, pendingDefaultChanges, readDefaultsEpoch } from '@shared/settings'
import * as V from './validate'

/** An I/O failure reading or writing settings.json (mapped to IPC error code IO_ERROR by its `code`). */
export class SettingsStoreError extends Error {
  readonly code = 'IO_ERROR' as const
  constructor(message: string) {
    super(message)
    this.name = 'SettingsStoreError'
  }
}

/** Top-level keys of settings.json. */
const FILE_KEYS: readonly string[] = ['schemaVersion', 'defaultsEpoch', 'calc', 'display']

export function defaultAppSettings(): AppSettings {
  return { calc: defaultCalcSettings(), display: defaultDisplaySettings() }
}

async function writeAtomic(path: string, data: string): Promise<void> {
  const tmp = `${path}.${randomUUID()}.tmp`
  await writeFile(tmp, data, { encoding: 'utf8', mode: 0o600 })
  await rename(tmp, path)
}

function isNotFound(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: unknown }).code === 'ENOENT'
}

interface Loaded {
  settings: AppSettings
  /** The defaults epoch to record with the next write (see the file comment). */
  epoch: number
}

export class SettingsStore {
  private state: Loaded | null = null
  /** Tail of the save queue: writes run one at a time, each on the result of the previous one. */
  private queue: Promise<unknown> = Promise.resolve()

  constructor(
    readonly file: string,
    private readonly opts: { warn?: (message: string) => void; now?: () => Date } = {},
  ) {}

  /** The settings as stored once every save asked before this call has finished (a read never overtakes a save). */
  async get(): Promise<AppSettings> {
    return structuredClone((await this.settled()).settings)
  }

  /** Default changes waiting for the user's answer (D21); empty once adopted or kept, and on a fresh install. */
  async pendingDefaultChanges(): Promise<PendingDefaultChange[]> {
    const cur = await this.settled()
    return pendingDefaultChanges(cur.settings, cur.epoch)
  }

  /**
   * Adopts the pending default changes named by `ids` (PendingDefaultChange.id), keeps every other value and records
   * CURRENT_DEFAULTS_EPOCH, so nothing is asked again. Ids that are not pending (a stale notice) change nothing and
   * are reported through `warn`. Persisted atomically, in the save queue.
   */
  acceptDefaultChanges(ids: readonly string[]): Promise<AppSettings> {
    return this.enqueue(() => this.acceptNow(ids))
  }

  /** "Keep current": records CURRENT_DEFAULTS_EPOCH without changing a value. */
  dismissDefaultChanges(): Promise<AppSettings> {
    return this.acceptDefaultChanges([])
  }

  /**
   * Validating merge of a patch (SettingsError lists every invalid / unknown key); persisted atomically. Saves are
   * serialized: overlapping calls each merge onto the result of the previous one, so no patch is lost.
   */
  save(patch: V.SettingsPatch): Promise<AppSettings> {
    return this.enqueue(() => this.saveNow(patch))
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task)
    this.queue = run.catch(() => undefined)
    return run
  }

  /** The state after the saves queued so far: a read waits for them, never for a save asked after it. */
  private async settled(): Promise<Loaded> {
    await this.queue
    return this.current()
  }

  private async current(): Promise<Loaded> {
    if (this.state === null) this.state = await this.load()
    return this.state
  }

  private async load(): Promise<Loaded> {
    const fresh = (): Loaded => ({ settings: defaultAppSettings(), epoch: CURRENT_DEFAULTS_EPOCH })
    let text: string
    try {
      text = await readFile(this.file, 'utf8')
    } catch (e) {
      if (isNotFound(e)) return fresh()
      throw new SettingsStoreError(`Cannot read settings: ${(e as Error).message}`)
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
      return fresh()
    }
    // Written by another app version: declared epoch steps are silent; every other difference is reported.
    const stored = readDefaultsEpoch(raw['defaultsEpoch'])
    const calc = upgradeCalcSettings(raw['calc'], undefined, stored.epoch)
    const display = upgradeDisplaySettings(raw['display'], undefined, stored.epoch)
    const issues = [...calc.issues.map((i) => `calc.${i}`), ...display.issues.map((i) => `display.${i}`)]
    if (stored.issue !== null) issues.push(stored.issue)
    for (const k of Object.keys(raw)) if (!FILE_KEYS.includes(k)) issues.push(`${k}: unknown key (dropped)`)
    if (issues.length > 0) {
      const backup = this.file.replace(/\.json$/, '') + `.pre-upgrade-${stamp()}.json`
      await copyFile(this.file, backup).catch(() => undefined)
      this.opts.warn?.(`settings file upgraded (original copied to ${backup}): ${issues.join('; ')}`)
    }
    const notes = [...calc.notes.map((n) => `calc: ${n}`), ...display.notes.map((n) => `display: ${n}`)]
    if (notes.length > 0) this.opts.warn?.(`settings file migrated (no value lost): ${notes.join('; ')}`)
    const settings: AppSettings = { calc: calc.settings, display: display.settings }
    const pending = pendingDefaultChanges(settings, stored.epoch)
    return { settings, epoch: pending.length === 0 ? Math.max(stored.epoch, CURRENT_DEFAULTS_EPOCH) : stored.epoch }
  }

  private async write(next: Loaded): Promise<void> {
    try {
      await mkdir(dirname(this.file), { recursive: true })
      const file = { schemaVersion: 1, defaultsEpoch: next.epoch, calc: next.settings.calc, display: next.settings.display }
      await writeAtomic(this.file, `${JSON.stringify(file, null, 2)}\n`)
    } catch (e) {
      throw new SettingsStoreError(`Cannot write settings: ${(e as Error).message}`)
    }
    this.state = next
  }

  private async saveNow(patch: V.SettingsPatch): Promise<AppSettings> {
    const cur = await this.current()
    let calc = mergeCalcSettings(patch.calc, cur.settings.calc)
    // astro-core §5.3: turning KP mode on applies the KP preset (KRISHNAMURTI + Placidus). Values set in the same
    // patch, and any later individual change, override it; the preset is never re-applied while KP stays on.
    if (!cur.settings.calc.core.kp.enabled && calc.core.kp.enabled) {
      const preset = applyKpPreset(calc)
      if (patch.calc?.core?.ayanamsa?.mode !== undefined) preset.core.ayanamsa.mode = calc.core.ayanamsa.mode
      if (patch.calc?.core?.houses?.bhavaSystem !== undefined) preset.core.houses.bhavaSystem = calc.core.houses.bhavaSystem
      calc = preset
    }
    const settings: AppSettings = { calc, display: mergeDisplaySettings(patch.display, cur.settings.display) }
    await this.write({ settings, epoch: cur.epoch })
    return structuredClone(settings)
  }

  private async acceptNow(ids: readonly string[]): Promise<AppSettings> {
    const cur = await this.current()
    const { settings, ignored } = adoptDefaultChanges(cur.settings, cur.epoch, ids)
    // Every DEFAULT_CHANGES `to` is a valid value (test/core/settings-epoch.test.ts); checked again before writing.
    const issues = [...validateCalcSettings(settings.calc).map((i) => `calc.${i}`), ...validateDisplaySettings(settings.display).map((i) => `display.${i}`)]
    if (issues.length > 0) throw new SettingsError(issues)
    if (ignored.length > 0) this.opts.warn?.(`default changes not pending, left unchanged: ${ignored.join(', ')}`)
    await this.write({ settings, epoch: Math.max(cur.epoch, CURRENT_DEFAULTS_EPOCH) })
    return structuredClone(settings)
  }
}
