/** Saved chart files and the chart library (GOALS "Boundary"; plan E1, E17). Unit file: types/storage (W1 owner E1). */
import type { CalcSettings, JdTt, JdUt, PlanetId, SignIndex } from './core'
import type { ChartInput } from './chart'
import type { JdConversion, OffsetSource } from './time'

/** Warning codes owned by the storage unit (opening saved charts, plan E17). */
export type StorageWarningCode =
  | 'SAVED_SETTINGS_DIFFER' //        an opened saved chart is shown with settings other than its saved snapshot
  | 'SAVED_RESOLUTION_DIFFERS' //     re-resolving a saved chart's time gave another offset / instant (astro-core §4.1)
  | 'SAVED_SETTINGS_UNREADABLE' //    a value in the saved settings snapshot is invalid (D37: only invalid values, never declared removals)
  | 'SAVED_RESULTS_CHANGED' //        info: the saved fingerprint differs from the recomputed chart (plan E17 item 6)
  | 'SAVED_BY_NEWER_APP' //           the file was written by a newer app version (plan E17 item 6)

/**
 * Key results recorded at save time (plan E17 item 6) so that a later open can say "results changed since this chart
 * was saved (vA → vB)".
 */
export interface ChartFingerprint {
  lagnaSign: SignIndex
  d9LagnaSign: SignIndex
  /** 0..26 */
  moonNakshatra: number
  /** 1..4 */
  moonPada: number
  /** Vimśottarī mahā- and antardasha lords running at birth. */
  vimshottariAtBirth: { md: PlanetId; ad: PlanetId }
  /** First three Vimśottarī MD end boundaries, rounded to the day (JD UT of the day start). */
  mdBoundaries: JdUt[]
  appVersion: string
  sweVersion: string
  tzdbVersion: string
}

/** On-disk chart file, JSON, `schemaVersion: 1`. Results are NOT stored; they are recomputed on load. */
export interface SavedChartFile {
  schemaVersion: 1
  /** Stable id (UUID v4) — also the file name stem. */
  id: string
  /** ISO-8601 UTC timestamps. */
  createdAtIso: string
  modifiedAtIso: string
  app: { name: 'jyotish'; version: string }
  input: ChartInput
  /**
   * Resolution recorded at save time (astro-core §4.1 step 5): wall time is in `input`; here the zone id,
   * resolved offset, offset source, tzdata version, jdUt1, jdTt and ΔT. On load, a different re-resolution
   * (e.g. newer tzdata) must be surfaced, not silently replaced.
   */
  resolved: {
    zone: string | null
    offsetMinutes: number
    offsetSource: OffsetSource
    tzdataVersion: string
    jdUt: JdUt
    jdTt: JdTt
    deltaTSeconds: number
    jdConversion: JdConversion
  }
  /** Calculation settings used for this chart (full snapshot, upgraded to this version's schema on load). */
  settings: CalcSettings
  /**
   * Top-level keys this version does not know, as read (plan E1 item 6). Never written under this name: an overwrite
   * writes them back at the top level, unchanged, so a file from a newer app version keeps its data.
   */
  extensions?: Record<string, unknown>
  /**
   * The settings snapshot exactly as stored, before the tolerant upgrade (plan E1 item 6). Present on load only when it
   * differs from `settings`; never written back (a snapshot is never rewritten, D21).
   */
  rawSettings?: unknown
  /**
   * Values of the stored snapshot that were not loaded as stored (D37; declared removals and keys added by an epoch
   * step are silent and never listed). Set on load only, never stored. Plan E17 turns `invalid` entries, and only
   * those, into SAVED_SETTINGS_UNREADABLE.
   */
  settingsIssues?: SettingsSnapshotIssue[]
  /** Results recorded at save time (plan E17 item 6). */
  fingerprint?: ChartFingerprint
}

/** One value of a saved settings snapshot that was not taken as stored (D37). */
export interface SettingsSnapshotIssue {
  /**
   * `invalid`: a value this version's schema refuses (its default is used); `unknown`: a key this version does not
   * know and no epoch step declared removed (dropped); `missing`: a key the snapshot lacks and no epoch step added
   * (its default is used).
   */
  kind: 'invalid' | 'unknown' | 'missing'
  /** Dotted path inside the calculation settings, e.g. "core.ayanamsa.mode". */
  path: string
  /** One technical line, e.g. `core.ayanamsa.mode: "XX" is not one of …`. */
  message: string
}

/** Lightweight listing entry for the charts sidebar. */
export interface ChartSummary {
  id: string
  name: string
  /** "YYYY-MM-DD HH:MM:SS" wall time as entered. */
  wallTime: string
  placeName: string
  /**
   * The saved place's first-level region (`input.place.admin1`, e.g. "Tamil Nadu"), when it has a non-empty one, so a
   * row can read "Chennai, Tamil Nadu" without loading the chart (U7 §10).
   */
  admin1?: string
  modifiedAtIso: string
  /** True when `input.notes` holds more than white space (plan E1 item 6). */
  hasNotes?: boolean
  /**
   * The start of the notes on one line (white space runs collapsed), at most 80 characters including a closing "…"
   * when cut; cut between grapheme clusters, at a word boundary when one is near. Present with `hasNotes`.
   */
  notesSnippet?: string
  /** `input.tags`, when there are any. */
  tags?: string[]
}

/**
 * State of the encrypted chart library (plan E1 item 1). Saving is possible only while `unlocked`; Jyotish never
 * writes a chart unencrypted.
 * - `unlocked`: the Keychain key encrypts and decrypts, and it is the key of the library (its key check opens, or no
 *   chart is encrypted yet).
 * - `accessDenied`: macOS did not give the key now (access denied in the Keychain prompt, or the Keychain is locked).
 *   Reopening the app asks again (`vaultAction` `retry`).
 * - `keyMismatch`: the key works but is not the key the library's charts were encrypted with (key check and every
 *   encrypted chart fail to open). Never concluded unless a fresh encrypt / decrypt round trip with the key succeeds.
 * - `unavailable`: the system offers no encryption key at all.
 */
export type VaultState = 'unlocked' | 'accessDenied' | 'keyMismatch' | 'unavailable'

/** A chart file the library could not read, and why (plan E1 item 2). Unreadable files are never modified. */
export interface UnreadableChartInfo {
  /** The file name without `.json` (a chart id for every file this app wrote). */
  id: string
  /**
   * `accessDenied`: an encrypted chart that cannot be opened while the key is not available (vault `accessDenied` or
   * `unavailable`); `keyMismatch`: encrypted with a key other than the library's (its key id names another key);
   * `invalid`: not JSON, a malformed or damaged envelope, a newer file format, a failed validation, a read error, or an
   * envelope without a key id (written before key ids existed) that the library key does not open: for such a file
   * damage and another key cannot be told apart, and its `message` says so.
   */
  reason: 'accessDenied' | 'keyMismatch' | 'invalid'
  /** One short sentence for the user, e.g. "Written by a newer version of Jyotish." */
  message: string
}

/** `libraryStatus` IPC result (D32): `listCharts` keeps its shape; this says what it could not show. */
export interface LibraryStatus {
  /** Sorted by id. Empty means `listCharts` shows every chart file. */
  unreadable: UnreadableChartInfo[]
  vault: VaultState
  /** The chart folder (absolute path), so a notice can say where the files are. */
  folder: string
  /** `vaultAction` `newLibrary` only: the folder the unreadable files were moved to (inside `folder`), if any moved. */
  movedTo?: string
  /**
   * Folders inside `folder` that hold charts moved aside, and kept, by an earlier `newLibrary` or by an import into a
   * library whose key did not match; newest first. Present only when there is at least one, so that an empty library
   * can say where its earlier charts are (they open again if their key comes back).
   */
  aside?: AsideFolder[]
}

/** A folder of charts moved aside (`unreadable-<time>/` inside the chart folder), kept untouched. */
export interface AsideFolder {
  /** Absolute path. */
  folder: string
  /** Chart files in it (at least 1). */
  charts: number
  /** When they were moved (from the folder name), ISO-8601 UTC. */
  movedAtIso: string
}

/** One previous version of a chart: the file an overwrite or a restore replaced, kept byte for byte (plan E1 item 5). */
export interface ChartVersion {
  /** File stem in `.versions/<id>/`, e.g. "2026-12-07T10-15-30-123Z" (UTC; sorts in time order). */
  version: string
  /** When it was replaced, ISO-8601 UTC. */
  replacedAtIso: string
}

/**
 * `vaultAction` (plan E1 item 3): `retry` relaunches the app (the only way to ask macOS for the key again: the failed
 * key lookup is cached for the life of the process); `quit` quits; `newLibrary` moves the encrypted charts the key
 * cannot open (and a key check that does not match) into `unreadable-<time>/` inside the chart folder, kept, and starts
 * a new key check. `newLibrary` is refused (VAULT_LOCKED) while the key is not available.
 */
export type VaultAction = 'retry' | 'quit' | 'newLibrary'

/** `exportLibrary` request (plan E1 item 7, D31): with a passphrase the backup is scrypt + AES-256-GCM. */
export interface ExportLibraryRequest {
  passphrase?: string
}

export interface ExportLibraryResult {
  /** Where the backup was written; null when the user cancelled (the unencrypted-export warning or the save dialog). */
  path: string | null
  /** Charts in the backup (0 when cancelled). */
  count: number
  encrypted: boolean
  /** Chart files that could not be read and are therefore not in the backup (see `libraryStatus`). */
  unreadable: number
}

/** `importLibrary` result: duplicates with different content are kept under a new id (plan E1 item 7). */
export interface ImportLibraryResult {
  /** The backup file chosen; null when the user cancelled the open dialog. */
  path: string | null
  /**
   * Set when nothing was imported because of the passphrase: `required` (the backup is encrypted and none was given)
   * or `wrong` (it does not open the backup). The next `importLibrary` call with a passphrase reuses `path` without
   * asking for the file again (for 10 minutes).
   */
  passphrase?: 'required' | 'wrong'
  /** Charts written under their own id. */
  imported: number
  /** Imported under a new id because the id existed with other content. */
  renamed: number
  /** Identical to a chart already in the library. */
  skipped: number
  /** Entries of the backup that are not valid chart files for this version (not imported). */
  invalid: number
  /**
   * Set when the library's key did not match (vault `keyMismatch`): before importing, the encrypted files it could not
   * open were moved, and kept, into this folder (as `vaultAction` `newLibrary` does).
   */
  movedTo?: string
}
