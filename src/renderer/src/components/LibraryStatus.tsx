/**
 * The chart library's vault state and its unreadable files (D32 `libraryStatus`, plan-fixes E1 items 3, 7 and 8; plan
 * D33: never a native modal in the app's own flow). The status bar shows the state in words with the lock icon
 * (`libraryStatusText`, `LibraryStatusIcon`); Home shows `LibraryNotice` above the list:
 *
 * - locked (Keychain access denied, or no Keychain): "N saved charts are locked …", Retry (relaunch and ask macOS
 *   again) and Quit;
 * - key mismatch (the vault's key, or single files under another key): "Saved charts were encrypted with a key this
 *   Mac no longer has", Import backup and "Start a new library (old files kept)";
 * - damaged or newer files: what is wrong with the file, in a sentence (main's message, said for the user: "The file is
 *   damaged and can’t be decrypted."), and on request the files by name and the folder they are in (`~` for the home
 *   folder).
 *
 * Home's "No saved charts yet" shows only once the status has come and names no unreadable file (`libraryEmpty`), so
 * it never shows while chart files exist. Import (plan E1 item 7) asks for the backup's passphrase in a dialog when
 * the backup is encrypted; the file itself is chosen in main's open dialog.
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { toNumerals } from '@shared/format'
import type { LibraryStatus as Status, UnreadableChartInfo, VaultAction } from '@shared/types'
import { errorText, unwrap } from '../api'
import { plural } from '../model/format'
import { useApp } from '../state'
import { Icon } from './Icon'
import { Dialog } from './ui'

const VAULT_TEXT: Record<Status['vault'], string> = {
  unlocked: 'Vault encrypted',
  accessDenied: 'Vault locked: Keychain access denied',
  keyMismatch: 'Vault key does not match',
  unavailable: 'Encryption unavailable',
}

/** The status of the library at `version` and whether the request has settled (answered or failed). */
export function useLibraryState(version: number): { status: Status | null; settled: boolean } {
  const { api } = useApp()
  const [got, setGot] = useState<{ version: number; status: Status | null } | null>(null)
  useEffect(() => {
    let alive = true
    api.libraryStatus().then(
      (r) => alive && setGot({ version, status: r.ok ? r.value : null }),
      () => alive && setGot({ version, status: null }),
    )
    return () => {
      alive = false
    }
  }, [api, version])
  // The last answer stays while the next is in flight (a refresh never blanks the notice).
  return { status: got?.status ?? null, settled: got !== null && got.version === version }
}

export function useLibraryStatus(version: number): Status | null {
  return useLibraryState(version).status
}

/** The vault state in words, with the unreadable-file count when there is one. */
export function libraryStatusText(status: Status): string {
  return `${VAULT_TEXT[status.vault]}${status.unreadable.length > 0 ? ` · ${status.unreadable.length} unreadable` : ''}`
}

/** The vault's lock icon, green when the Keychain key is in use, caution otherwise (the status bar puts the text after it). */
export function LibraryStatusIcon({ status }: { status: Status }): React.JSX.Element {
  return (
    <span className={status.vault === 'unlocked' ? 'vault ok' : 'vault bad'}>
      <Icon name="lock" size={12} />
    </span>
  )
}

/** Home's empty state applies: no summary, and a settled status that names no unreadable file (or no status at all). */
export function libraryEmpty(count: number, s: { status: Status | null; settled: boolean }): boolean {
  return count === 0 && s.settled && (s.status === null || (s.status.unreadable.length === 0 && s.status.vault === 'unlocked'))
}

// ---------------------------------------------------------------------------------------------------
// Notices
// ---------------------------------------------------------------------------------------------------

const savedCharts = (n: number): string => plural(n, 'saved chart')

/**
 * Main's sentence for an unreadable file, said for the user in a whole sentence: "Damaged: the encrypted file is
 * malformed." is "The file is damaged and can’t be decrypted." A message this list does not know is kept as main wrote
 * it (Requests: E1, a cause code instead of matching the words).
 */
const FILE_SENTENCE: Readonly<Record<string, string>> = {
  'Damaged: the encrypted file is malformed.': 'The file is damaged and can’t be decrypted.',
  'Damaged: it does not decrypt with the library key.': 'The file is damaged and can’t be decrypted.',
  'Damaged: the file is not valid JSON.': 'The file is damaged and can’t be read.',
  'Not a valid chart file.': 'The file is not a valid chart.',
  'Written by a newer version of Jyotish.': 'The file was written by a newer version of Jyotish.',
  'Encrypted by a newer version of Jyotish.': 'The file was encrypted by a newer version of Jyotish.',
  'Cannot be read from disk.': 'The file can’t be read from the disk.',
  'Not a chart file: its name is not a chart id.': 'The file’s name is not a chart’s.',
  'Does not open with the library key: damaged, or encrypted with another key.': 'The file doesn’t open with the library key: it is damaged, or was encrypted with another key.',
}

export function fileSentence(message: string): string {
  return FILE_SENTENCE[message] ?? message
}

/** The chart folder as the user knows it: the home folder as `~` (`~/Library/Application Support/Jyotish/charts`). */
export function folderText(folder: string): string {
  return folder.replace(/^\/Users\/[^/]+(?=\/|$)/, '~')
}

export interface NoticeModel {
  kind: 'locked' | 'mismatch' | 'damaged'
  title: string
  body: string
  files: readonly UnreadableChartInfo[]
}

/** The notices a status calls for, most serious first (none for an unlocked library that shows every file). */
export function libraryNotices(s: Status): NoticeModel[] {
  const out: NoticeModel[] = []
  const locked = s.unreadable.filter((u) => u.reason === 'accessDenied')
  const other = s.unreadable.filter((u) => u.reason === 'keyMismatch')
  const damaged = s.unreadable.filter((u) => u.reason === 'invalid')
  if (s.vault === 'accessDenied') {
    out.push({
      kind: 'locked',
      title: locked.length ? `${savedCharts(locked.length)} ${locked.length === 1 ? 'is' : 'are'} locked (Keychain access denied)` : 'Saved charts are locked (Keychain access denied)',
      body: 'macOS did not allow Jyotish to use its Keychain key. The files are untouched on disk, and saving is off until access is allowed. Retry restarts Jyotish so that macOS asks again.',
      files: locked,
    })
  } else if (s.vault === 'unavailable') {
    out.push({
      kind: 'locked',
      title: locked.length
        ? `${savedCharts(locked.length)} ${locked.length === 1 ? 'is' : 'are'} locked (the macOS Keychain is not available)`
        : 'Charts cannot be saved (the macOS Keychain is not available)',
      body: 'Jyotish never saves birth data unencrypted, so saving is off. The files are untouched on disk. Retry restarts Jyotish.',
      files: locked,
    })
  } else if (locked.length) {
    out.push({
      kind: 'locked',
      title: `${savedCharts(locked.length)} could not be decrypted just now`,
      body: 'The Keychain key was not available for a moment. The files are untouched on disk. Retry restarts Jyotish.',
      files: locked,
    })
  }
  if (s.vault === 'keyMismatch') {
    out.push({
      kind: 'mismatch',
      title: 'Saved charts were encrypted with a key this Mac no longer has',
      body: `${savedCharts(other.length)} cannot be opened, so saving is off. Import a backup, or start a new library: the old files move to a folder beside it, kept, and open again if the old key comes back.`,
      files: other,
    })
  } else if (other.length) {
    out.push({
      kind: 'mismatch',
      title: `${savedCharts(other.length)} can’t be decrypted — Keychain key missing or changed`,
      body: `${other.length === 1 ? 'It is' : 'They are'} untouched on disk and not listed. Import a backup, or start a new library: the old files move to a folder beside it, kept.`,
      files: other,
    })
  }
  if (damaged.length) {
    const one = damaged.length === 1 ? damaged[0] : undefined
    out.push({
      kind: 'damaged',
      title: `${plural(damaged.length, 'saved chart file')} can’t be read`,
      body: one ? `${fileSentence(one.message)} Your other charts are listed as usual.` : 'They are damaged, or were written by a newer version of Jyotish. Your other charts are listed as usual.',
      files: damaged,
    })
  }
  return out
}

/**
 * A notice's file list: each file by its name (what is wrong with it is the notice's sentence, or the name's title when
 * several differ), at most four, then "and N more", and the folder they are in.
 */
function FileList({ files, folder }: { files: readonly UnreadableChartInfo[]; folder: string }): React.JSX.Element | null {
  const { display } = useApp()
  const [open, setOpen] = useState(false)
  if (!files.length) return null
  // The counts in the display's numerals; the file names and the folder (identifiers) as they are on disk.
  const num = (n: number): string => toNumerals(String(n), display.format.numerals)
  const shown = files.slice(0, 4)
  return (
    <div className="ln-files">
      <button type="button" className="ln-more" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name={open ? 'chevd' : 'chevr'} size={12} />
        {open ? 'Hide files' : `Show ${files.length === 1 ? 'the file' : `the ${num(files.length)} files`}`}
      </button>
      {open && (
        <ul>
          {shown.map((f) => (
            <li key={f.id}>
              <span className="num fname" title={files.length > 1 ? fileSentence(f.message) : undefined}>
                {f.id}.json
              </span>
            </li>
          ))}
          {files.length > shown.length && <li>and {num(files.length - shown.length)} more</li>}
          <li className="ln-folder">
            In <span className="path" title={folder}>{folderText(folder)}</span>
          </li>
        </ul>
      )}
    </div>
  )
}

/**
 * The notices above the list. `onImport` runs Import backup; `onChanged` refreshes the library after a new library
 * was started.
 */
export function LibraryNotice({ status, onImport, onChanged }: { status: Status; onImport: () => void; onChanged: () => void }): React.JSX.Element | null {
  const { api, notify, display } = useApp()
  const num = (x: string): string => toNumerals(x, display.format.numerals)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const act = useCallback(
    (action: VaultAction) => {
      setBusy(true)
      api.vaultAction({ action }).then(
        (r) => {
          setBusy(false)
          if (!r.ok) {
            notify(r.error.message, 'error')
            return
          }
          if (action === 'newLibrary') {
            notify(r.value.movedTo ? `Started a new library. The old files are kept in ${r.value.movedTo}.` : 'Started a new library.', 'success')
            onChanged()
          }
        },
        (e: unknown) => {
          setBusy(false)
          notify(errorText(e), 'error')
        },
      )
    },
    [api, notify, onChanged],
  )
  const notices = libraryNotices(status)
  if (!notices.length) return null
  const actions = (n: NoticeModel): ReactNode =>
    n.kind === 'locked' ? (
      <>
        <button type="button" className="lbtn outline" disabled={busy} onClick={() => act('retry')}>
          Retry
        </button>
        <button type="button" className="lbtn ghost" disabled={busy} onClick={() => act('quit')}>
          Quit
        </button>
      </>
    ) : n.kind === 'mismatch' ? (
      <>
        <button type="button" className="lbtn outline" disabled={busy} onClick={onImport}>
          Import backup
        </button>
        <button type="button" className="lbtn ghost" disabled={busy || status.vault === 'accessDenied' || status.vault === 'unavailable'} onClick={() => setConfirm(true)}>
          Start a new library (old files kept)
        </button>
      </>
    ) : null
  return (
    <div className="lib-notices">
      {notices.map((n) => (
        <section key={n.kind} className={`lnotice ${n.kind}`} role={n.kind === 'damaged' ? 'status' : 'alert'} aria-label={n.title}>
          <Icon name={n.kind === 'damaged' ? 'warn' : 'lock'} size={14} />
          <div className="ln-text">
            {/* The counts in the display's numerals, as every figure on Home; the notice's name is read as written. */}
            <h2>{num(n.title)}</h2>
            <p>{num(n.body)}</p>
            <FileList files={n.files} folder={status.folder} />
          </div>
          <div className="ln-acts">{actions(n)}</div>
        </section>
      ))}
      {confirm &&
        createPortal(
          <Dialog
            title="Start a new library?"
            onClose={() => setConfirm(false)}
            footer={
              <>
                <button type="button" className="btn" onClick={() => setConfirm(false)} autoFocus>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    setConfirm(false)
                    act('newLibrary')
                  }}
                >
                  Start a new library
                </button>
              </>
            }
          >
            <p>The charts this Mac cannot decrypt move to a folder inside {folderText(status.folder)}. Nothing is deleted: they open again if the old Keychain key comes back.</p>
          </Dialog>,
          document.body,
        )}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------
// Import (plan E1 item 7)
// ---------------------------------------------------------------------------------------------------

/** "Imported 3 charts (1 renamed, 2 already in the library, 1 not a chart)". */
export function importSummary(r: { imported: number; renamed: number; skipped: number; invalid: number }): string {
  const n = r.imported + r.renamed
  const rest = [
    r.renamed ? `${r.renamed} under a new id` : null,
    r.skipped ? `${r.skipped} already in the library` : null,
    r.invalid ? `${r.invalid} not ${r.invalid === 1 ? 'a valid chart' : 'valid charts'}` : null,
  ].filter((x): x is string => x !== null)
  const head = n ? `Imported ${plural(n, 'chart')}` : 'Nothing new to import'
  return rest.length ? `${head} (${rest.join(', ')}).` : `${head}.`
}

/** Import backup: `start` opens main's file dialog; an encrypted backup asks for its passphrase here. */
export function useLibraryImport(onDone: () => void): { start: () => void; dialog: ReactNode } {
  const { api, notify, display } = useApp()
  const numerals = display.format.numerals
  const [ask, setAsk] = useState<null | 'required' | 'wrong'>(null)
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const run = useCallback(
    (passphrase?: string) => {
      setBusy(true)
      api.importLibrary(passphrase === undefined ? {} : { passphrase }).then(
        (r) => {
          setBusy(false)
          let v
          try {
            v = unwrap(r)
          } catch (e) {
            notify(`Import failed: ${errorText(e)}`, 'error')
            return
          }
          if (v.passphrase) {
            setAsk(v.passphrase)
            return
          }
          setAsk(null)
          setPass('')
          if (v.path === null) return // the open dialog was cancelled
          // Its counts in the display's numerals, as every figure Home writes.
          notify(toNumerals(importSummary(v), numerals), v.imported + v.renamed > 0 ? 'success' : 'info')
          onDone()
        },
        (e: unknown) => {
          setBusy(false)
          notify(`Import failed: ${errorText(e)}`, 'error')
        },
      )
    },
    [api, notify, onDone, numerals],
  )
  const close = (): void => {
    setAsk(null)
    setPass('')
  }
  // In document.body: the content region contains paint (`.workspace`), which would confine a fixed backdrop to it.
  const dialog =
    ask &&
    createPortal(
      <Dialog
        title="Backup passphrase"
        onClose={close}
        footer={
          <>
            <button type="button" className="btn" onClick={close}>
              Cancel
            </button>
            <button type="submit" form="lib-import-pass" className="btn primary" disabled={busy || pass === ''}>
              Import
            </button>
          </>
        }
      >
        <form
          id="lib-import-pass"
          className="field"
          onSubmit={(e) => {
            e.preventDefault()
            if (pass !== '') run(pass)
          }}
        >
          <p>This backup is encrypted. Enter the passphrase it was exported with.</p>
          <label htmlFor="lib-import-pass-input">Passphrase</label>
          <input
            id="lib-import-pass-input"
            type="password"
            autoComplete="off"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            autoFocus
            aria-invalid={ask === 'wrong'}
            aria-describedby={ask === 'wrong' ? 'lib-import-pass-err' : undefined}
          />
          {ask === 'wrong' && (
            <p id="lib-import-pass-err" className="error" role="alert">
              That passphrase does not open the backup.
            </p>
          )}
        </form>
      </Dialog>,
      document.body,
    )
  // Stable: Home lists it among its palette commands, which re-register whenever their array changes.
  const start = useCallback(() => run(), [run])
  return { start, dialog }
}
