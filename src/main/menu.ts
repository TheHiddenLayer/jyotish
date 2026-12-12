/**
 * The application menu (plan E2 item 3, D25; plan-redesign §2.1 and §5): a menu built from Electron's roles, with no
 * custom commands, so the preload stays invoke-only and every app command lives in the renderer's keymap and ⌘K.
 *
 * - App menu (macOS): About, Services, Hide, Hide Others, Show All, Quit. File: Close Window (⌘W). Edit: undo, redo,
 *   cut, copy, paste, Paste and Match Style, delete, Select All, Speech; it is what makes ⌘C / ⌘V / ⌘A work in text
 *   fields on macOS, where AppKit routes them through the menu. Window: Minimize, Zoom, Bring All to Front.
 * - View: Actual Size (⌘0), Zoom In (⌘+), Zoom Out (⌘−) and Enter Full Screen (⌃⌘F). The zoom role's accelerator is
 *   CommandOrControl+Plus, which on most layouts needs ⇧; a hidden alias makes ⌘= zoom in as well, as it does in
 *   every browser (an accelerator works while its item is hidden on macOS: `acceleratorWorksWhenHidden`, default true).
 *   The shell is designed for zoomed windows (WCAG 1.4.4, DESIGN's narrow tiers), so zoom stays in every build.
 * - Development builds (`!app.isPackaged`; a bundled app never runs with that value, src/main/security.ts refuses an
 *   executable renamed so that Electron would report it) add Reload (⌘R), Force Reload (⇧⌘R) and Toggle Developer
 *   Tools. DevTools use ⌥⌘J, not the role's ⌥⌘I, because ⌥⌘I is the renderer's inspector toggle (shell/keymap.ts) and
 *   a key the page handles never reaches the menu. Packaged builds have none of the three: ⌘R does nothing and there
 *   is no way to DevTools (src/main/security.ts also closes DevTools should anything open them in a packaged build).
 * - Help: the macOS help menu (its search field finds menu items) with one item, the project's source repository.
 *   Opening it hands the https URL to the system browser; the app itself makes no network request.
 *
 * Nothing here talks to the renderer: a main → renderer command channel (Settings… ⌘, in the app menu, File → New
 * Chart) is deferred (plan-final §10). `appMenuTemplate` is pure and unit-tested in test/integration/main-menu.test.ts;
 * the installed menu is checked in the running app by test/e2e/steps/security.mjs.
 */
import { Menu, shell, type MenuItemConstructorOptions } from 'electron'

/** The project's source repository (README "Download"; AGPL-3.0, so the source is offered from the app). */
export const SOURCE_URL = 'https://github.com/TheHiddenLayer/jyotish'

/** The development-only roles: none of them may appear in a packaged build (D25). */
export const DEV_ONLY_ROLES = ['reload', 'forceReload', 'toggleDevTools'] as const

/** DevTools in development builds: ⌥⌘J, because the renderer owns ⌥⌘I (see the header). */
export const DEVTOOLS_ACCELERATOR = 'Alt+CommandOrControl+J'

export interface AppMenuOptions {
  isPackaged: boolean
  /** `process.platform`: the app menu exists on macOS only. */
  platform: NodeJS.Platform
  /** Opens an https URL in the system browser (`shell.openExternal` in the app). */
  openExternal: (url: string) => void
}

/** The menu template (pure; see the header). */
export function appMenuTemplate(o: AppMenuOptions): MenuItemConstructorOptions[] {
  const mac = o.platform === 'darwin'
  const view: MenuItemConstructorOptions[] = [
    { role: 'resetZoom' },
    { role: 'zoomIn' },
    { role: 'zoomIn', accelerator: 'CommandOrControl+=', visible: false, acceleratorWorksWhenHidden: true },
    { role: 'zoomOut' },
    { type: 'separator' },
    { role: 'togglefullscreen' },
  ]
  if (!o.isPackaged) {
    view.push({ type: 'separator' }, { role: 'reload' }, { role: 'forceReload' }, { role: 'toggleDevTools', accelerator: DEVTOOLS_ACCELERATOR })
  }
  return [
    ...(mac ? [{ role: 'appMenu' } as const] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { label: 'View', submenu: view },
    { role: 'windowMenu' },
    { role: 'help', submenu: [{ label: 'Jyotish on GitHub', click: () => o.openExternal(SOURCE_URL) }] },
  ]
}

/** The menu to install with Menu.setApplicationMenu (index.ts). */
export function buildAppMenu(opts: { isPackaged: boolean }): Menu {
  return Menu.buildFromTemplate(
    appMenuTemplate({
      isPackaged: opts.isPackaged,
      platform: process.platform,
      openExternal: (url) => {
        shell.openExternal(url).catch((e: unknown) => console.error(`[main] cannot open ${url}: ${e instanceof Error ? e.message : String(e)}`))
      },
    }),
  )
}
