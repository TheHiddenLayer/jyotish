/**
 * The chart library's link to Electron (plan E1 Phase 1; the library itself is src/main/storage.ts, pure Node):
 * - the cipher: Electron safeStorage, whose key lives in the macOS Keychain under "<app name> Safe Storage". Its
 *   rejections are classified here, and only here, by Electron's own wording: "temporarily unavailable" means the key
 *   was not given now (Keychain access denied, or the Keychain locked) and becomes a temporary CipherError; every
 *   other rejection is permanent. test/integration/main-vault.test.ts pins those strings in the bundled Electron
 *   binary, so an Electron upgrade that rewords them fails the tests instead of turning denials into key mismatches.
 *   Availability alone proves nothing (Electron 45 reports it even without a key); the store's canary does.
 * - the host of the vault actions: relaunch (the only retry: Chromium keeps a failed key lookup for the life of the
 *   process), quit, and the backup dialogs (save, open, and the warning before an unencrypted export).
 * - the startup notice (hotfix H4, reworded by E1): when the library opens, one scan; if it hides files or cannot save,
 *   one notice (src/main/storage.ts `libraryNotice`) names every unreadable file and the way out, instead of the
 *   library silently looking empty. The native modal is attached to the main window once that window has been shown
 *   (never before its first paint). While the key was refused, its "Quit and Reopen" button relaunches the app. Under
 *   JYOTISH_SMOKE=1 or JYOTISH_E2E=1 no modal is shown (plan D33): the notice is printed to stdout. The in-app notice
 *   reads the same state through `libraryStatus` (D32, U7b); D33 retires this modal once that ships.
 * Tested in test/integration/main-vault.test.ts and main-vault-notice.test.ts (Electron replaced by fakes).
 */
import { app, BrowserWindow, dialog, safeStorage, shell } from 'electron'
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { ChartStore, CipherError, libraryNotice, type ChartCipher, type VaultHost } from './storage'

/** Where the startup notice goes. */
export interface LibraryNoticeTarget {
  /** D33: the variable under which no native modal is shown (the notice is printed to stdout), or null to show it. */
  quietUnder: 'JYOTISH_SMOKE' | 'JYOTISH_E2E' | null
  /** The window to attach the modal to, once it has been shown; null when it closed first. */
  window: () => Promise<BrowserWindow | null>
}

export interface OpenVaultOptions {
  /** The chart folder (userData/charts). */
  dir: string
  appVersion: string
  /** Smoke runs use a temporary userData folder: deleted charts are removed directly instead of going to the trash. */
  smoke: boolean
  warn: (message: string) => void
  notice: LibraryNoticeTarget
}

/**
 * Electron 45.6.1's safeStorage rejections (src/main/vault.ts header). TEMPORARY is the one that means "the key was
 * not given now"; the others are permanent.
 */
export const SAFE_STORAGE_MESSAGES = {
  temporary: 'safeStorage.decryptStringAsync is temporarily unavailable. Please try again.',
  decryptFailed: 'Error while decrypting the ciphertext provided to safeStorage.decryptStringAsync.',
  encryptFailed: 'Error while encrypting the text provided to safeStorage.encryptStringAsync.',
} as const

/** True when a safeStorage rejection says the key is not available now (see SAFE_STORAGE_MESSAGES). */
export function isTemporaryKeyError(text: string): boolean {
  return /temporarily unavailable/i.test(text)
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function cipherError(e: unknown): CipherError {
  const m = messageOf(e)
  return new CipherError(m, isTemporaryKeyError(m))
}

/** The async safeStorage calls the cipher needs (an interface, so tests can pass a fake). */
export type AsyncSafeStorage = Pick<typeof safeStorage, 'encryptStringAsync' | 'decryptStringAsync'>

/** The chart cipher over Electron safeStorage; rejections become CipherErrors (temporary or permanent). */
export function keychainCipher(ss: AsyncSafeStorage): ChartCipher {
  return {
    alg: 'electron-safeStorage',
    async encrypt(plain) {
      try {
        return await ss.encryptStringAsync(plain)
      } catch (e) {
        throw cipherError(e)
      }
    },
    async decrypt(data) {
      try {
        const r = await ss.decryptStringAsync(data)
        return { plain: r.result, reencrypt: r.shouldReEncrypt }
      } catch (e) {
        throw cipherError(e)
      }
    },
  }
}

/** The Keychain item macOS names when it asks for access (Electron: `<app name> Safe Storage`). */
export function keychainItemName(): string {
  return `${app.getName()} Safe Storage`
}

/** The parent window for a dialog: the focused window, else the main window once shown. */
async function dialogParent(target: LibraryNoticeTarget): Promise<BrowserWindow | null> {
  const focused = BrowserWindow.getFocusedWindow()
  if (focused !== null && !focused.isDestroyed()) return focused
  const win = await target.window()
  return win !== null && !win.isDestroyed() ? win : null
}

/** Runs `f` after the current IPC reply has gone out. */
const afterReply = (f: () => void): void => {
  setTimeout(f, 50)
}

/** Relaunch, quit and the backup dialogs (VaultHost). */
export function electronVaultHost(target: LibraryNoticeTarget): VaultHost {
  return {
    relaunch: () =>
      afterReply(() => {
        app.relaunch()
        app.exit(0)
      }),
    quit: () => afterReply(() => app.quit()),
    async chooseBackupDestination({ defaultName, encrypted }) {
      const parent = await dialogParent(target)
      const options: Electron.SaveDialogOptions = {
        title: 'Export Library',
        buttonLabel: 'Export',
        defaultPath: join(app.getPath('documents'), defaultName),
        filters: encrypted ? [{ name: 'Jyotish Backup', extensions: ['jyotishbak'] }] : [{ name: 'JSON', extensions: ['json'] }],
        properties: ['createDirectory', 'showOverwriteConfirmation'],
      }
      const r = parent ? await dialog.showSaveDialog(parent, options) : await dialog.showSaveDialog(options)
      return r.canceled || r.filePath === undefined || r.filePath === '' ? null : r.filePath
    },
    async chooseBackupSource() {
      const parent = await dialogParent(target)
      const options: Electron.OpenDialogOptions = {
        title: 'Import Backup',
        buttonLabel: 'Import',
        filters: [{ name: 'Jyotish Backup', extensions: ['jyotishbak', 'json'] }],
        properties: ['openFile'],
      }
      const r = parent ? await dialog.showOpenDialog(parent, options) : await dialog.showOpenDialog(options)
      return r.canceled ? null : (r.filePaths[0] ?? null)
    },
    async confirmUnencryptedExport(count) {
      const parent = await dialogParent(target)
      const options: Electron.MessageBoxOptions = {
        type: 'warning',
        message: `Export ${count === 1 ? '1 chart' : `${count} charts`} without a passphrase?`,
        detail:
          'The backup will hold names, birth dates, birth times and places in plain text: anyone who can read the file can read them. To encrypt it, cancel and set a passphrase.',
        buttons: ['Export Unencrypted', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        noLink: true,
      }
      const r = parent ? await dialog.showMessageBox(parent, options) : await dialog.showMessageBox(options)
      return r.response === 0
    },
  }
}

/** The startup notice (see the header): one scan, then at most one modal or one stdout line. */
export async function startupLibraryNotice(store: ChartStore, target: LibraryNoticeTarget, keychainItem: string): Promise<void> {
  let scan: Awaited<ReturnType<ChartStore['scan']>>
  try {
    scan = await store.scan()
  } catch (e) {
    console.error(`[main] cannot scan the chart library: ${messageOf(e)}`)
    return
  }
  const notice = libraryNotice(scan, store.dir, keychainItem)
  if (notice === null) return
  if (target.quietUnder !== null) {
    console.log(`[main] library notice (no modal under ${target.quietUnder}): ${notice.message}. ${notice.detail.replace(/\n+/g, ' ')}`)
    return
  }
  const win = await target.window()
  if (win === null || win.isDestroyed()) return
  const reopen = scan.vault === 'accessDenied' || scan.vault === 'unavailable'
  try {
    const r = await dialog.showMessageBox(win, {
      type: 'warning',
      message: notice.message,
      detail: notice.detail,
      buttons: reopen ? ['Quit and Reopen', 'Continue'] : ['OK'],
      defaultId: 0,
      cancelId: reopen ? 1 : 0,
      noLink: true,
    })
    if (reopen && r.response === 0) {
      app.relaunch()
      app.exit(0)
    }
  } catch (e) {
    console.error(`[main] cannot show the library notice: ${messageOf(e)}`)
  }
}

/**
 * Opens the chart library. The store decides the vault state on its first scan (src/main/storage.ts header); the
 * startup notice runs on its own and never delays the library.
 */
export async function openVault(opts: OpenVaultOptions): Promise<ChartStore> {
  let available = false
  try {
    available = await safeStorage.isAsyncEncryptionAvailable()
  } catch (e) {
    opts.warn(`cannot ask whether OS encryption is available: ${messageOf(e)}`)
  }
  if (!available) opts.warn('OS encryption (Keychain) unavailable: saving is off (Jyotish never saves charts unencrypted)')
  const store = new ChartStore(opts.dir, {
    appVersion: opts.appVersion,
    ...(available ? { cipher: keychainCipher(safeStorage) } : {}),
    // Deleted charts go to the OS trash (recoverable); smoke runs use a temp dir and remove directly.
    remove: opts.smoke ? (p) => rm(p, { recursive: true }) : (p) => shell.trashItem(p),
    warn: opts.warn,
    host: electronVaultHost(opts.notice),
  })
  void startupLibraryNotice(store, opts.notice, keychainItemName())
  return store
}
