/**
 * The main window (owner: C2, D25; plan-redesign §1.1, §2.1; size from docs/plan/DESIGN.md §2.3).
 *
 * - Size: 1440×900, minimum 1280×720. With `hiddenInset` the page fills the whole window, so these are also the page's
 *   CSS viewport at 100 % zoom. 1440×900 is DESIGN's "Window reference": the size its reference renders, its canvas
 *   arithmetic (a 703 px workspace canvas) and its self-checks were made at. The minimum width is 1280, not the 1100
 *   of plan-redesign §2.1 and North Star §6.3, because DESIGN's responsive tiers stop at 1280 ("Until this tier exists
 *   the app's `minWidth` is 1280"): the 900–1279 tier is not designed, and at 1100 the status bar, the view bar and
 *   the Overview canvas overflow sideways. DESIGN has no height tier (its pages are checked at 900 tall only), so the
 *   minimum height stays 720.
 * - Chrome: `titleBarStyle: 'hiddenInset'`, created hidden (`show: false`) and shown once, on `ready-to-show`, so the
 *   first frame the user sees is painted. If the renderer has not painted after 5 s it is shown anyway; whichever comes
 *   first cancels the other, so a window the user has since hidden or minimised is never shown again by this code.
 *   Smoke runs stay hidden.
 * - Quiet windows (the e2e harness, JYOTISH_E2E=1, unless JYOTISH_E2E_VISIBLE=1; src/main/index.ts): shown inactive
 *   (`showInactive`, so a test run never takes the keyboard focus from the person at the machine), fully transparent
 *   (`setOpacity(0)`) and click-through (`setIgnoreMouseEvents`); Playwright drives the page through the DevTools
 *   protocol, not OS input, and captures the page's own frames, so checks and screenshots are unchanged. Frames keep
 *   being drawn while the window is occluded (`backgroundThrottling: false`). The window still reports isVisible().
 * - Traffic lights (U1b, D25): measured on macOS 26.7 (AppKit's standard window buttons in a window styled as
 *   `hiddenInset`, rendered offscreen): each button is 14 × 14 pt, 23 pt apart, so the three span 60 × 14 pt; left
 *   where `hiddenInset` puts them they sit at x 19, y 19 (centre 26), 4 pt below the centre of the renderer's 44 px
 *   toolbar. `trafficLightPosition` { x 16, y 15 } puts the close button's top-left there (Electron's window-buttons
 *   proxy: a title-bar container `14 + 2 × 15` pt high, the buttons `y` from its top), so the lights span x 16–76,
 *   y 15–29: centred on the toolbar row (22), from the design's 16 px left inset. The toolbar keeps that 60 × 14
 *   rectangle clear (`.traffic-space`), makes its empty space the window's drag region (`-webkit-app-region: drag`)
 *   and every control `no-drag` (styles/shell.css). On macOS 11–15 the buttons are drawn 12 pt in a 14 × 16 frame,
 *   so the same position centres them within 1 pt.
 * - Theme: the window background is the `--bg-canvas` of the palette resolved from the saved display theme plus the OS
 *   appearance (`nativeTheme`: dark, high contrast), from creation on, and follows later OS appearance changes and
 *   settings saves (`setTheme`). The renderer page carries the saved theme setting itself as `?theme=<display.theme>`
 *   (`system` included: the renderer resolves it synchronously with `prefers-color-scheme`), a boot hint it applies
 *   before its first render (U1a). The query is kept current: every settings save and every page load rewrite it in
 *   place (`history.replaceState`, no navigation), so a reload (⌘R, a dev reload) boots in the saved theme, never in the
 *   one the window was created with.
 *
 * The pure parts (`resolveWindowPalette`, `canvasColour`, `mainWindowOptions`, `rendererQuery`, `rendererDevUrl`,
 * `themeQueryScript`) and the show / theme wiring (`wireMainWindow`, with fake window and nativeTheme objects) are
 * unit-tested in test/integration/main-window.test.ts.
 */
import { BrowserWindow, nativeTheme, type BrowserWindowConstructorOptions } from 'electron'
import type { DisplaySettings } from '@shared/types'
import { BG_CANVAS, type CanvasScheme } from '@shared/theme/canvas'
import type { RendererLocation } from './security'

export type ThemeSetting = DisplaySettings['theme']

/** A resolved theme: the palette whose canvas colour the window shows. */
export type PaletteName = Exclude<ThemeSetting, 'system'>

export const PALETTE_NAMES: readonly PaletteName[] = ['parchment-light', 'parchment-dark', 'hc-light', 'hc-dark']

/** Every value of `display.theme`: the only values a `?theme=` query written by main can carry. */
export const THEME_SETTINGS: readonly ThemeSetting[] = ['system', ...PALETTE_NAMES]

export interface SystemAppearance {
  dark: boolean
  highContrast: boolean
}

/** `system` follows the OS: dark or light, and the high-contrast palette when the OS asks for more contrast. */
export function resolveWindowPalette(theme: ThemeSetting, sys: SystemAppearance): PaletteName {
  if (theme !== 'system') return theme
  if (sys.highContrast) return sys.dark ? 'hc-dark' : 'hc-light'
  return sys.dark ? 'parchment-dark' : 'parchment-light'
}

/** The colour scheme of a palette (the high-contrast palettes raise contrast within the same two schemes). */
export function paletteScheme(name: PaletteName): CanvasScheme {
  return name.endsWith('dark') ? 'dark' : 'light'
}

/** The page background of a palette: `--bg-canvas` of its scheme (src/shared/theme/canvas.ts). */
export function canvasColour(name: PaletteName): string {
  return BG_CANVAS[paletteScheme(name)]
}

/** Default and minimum size (DESIGN.md §2.3: "Window reference" and "Responsive tiers"); see the header. */
export const WINDOW_SIZE = { width: 1440, height: 900, minWidth: 1280, minHeight: 720 } as const

/** The close button's top-left (pt from the window's top-left): the lights centred on the 44 px toolbar; see the header. */
export const TRAFFIC_LIGHT_POSITION = { x: 16, y: 15 } as const

export function mainWindowOptions(o: { preload: string; backgroundColor: string; quiet?: boolean }): BrowserWindowConstructorOptions {
  return {
    ...WINDOW_SIZE,
    title: 'Jyotish',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { ...TRAFFIC_LIGHT_POSITION },
    backgroundColor: o.backgroundColor,
    show: false,
    webPreferences: {
      preload: o.preload,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      ...(o.quiet === true ? { backgroundThrottling: false } : {}),
    },
  }
}

function checkTheme(theme: ThemeSetting): ThemeSetting {
  if (!THEME_SETTINGS.includes(theme)) throw new RangeError(`window: unknown theme ${JSON.stringify(theme)}`)
  return theme
}

/** The renderer page's query at load: the saved theme setting (`?theme=<display.theme>`). */
export function rendererQuery(theme: ThemeSetting): Record<string, string> {
  return { theme: checkTheme(theme) }
}

/** The dev-server URL with the renderer query (other query parameters kept). */
export function rendererDevUrl(devUrl: string, theme: ThemeSetting): string {
  const u = new URL(devUrl)
  for (const [k, v] of Object.entries(rendererQuery(theme))) u.searchParams.set(k, v)
  return u.href
}

/**
 * The script that makes the loaded page's `?theme=` equal `theme`, run in the page by main: `history.replaceState`
 * with the page's own URL (path, other query parameters, hash and history state kept), and nothing when it already
 * matches. The value is one of `THEME_SETTINGS` (checked) and JSON-encoded, so nothing else can reach the script.
 */
export function themeQueryScript(theme: ThemeSetting): string {
  const v = JSON.stringify(checkTheme(theme))
  return `(() => { const u = new URL(location.href); if (u.searchParams.get('theme') === ${v}) return; u.searchParams.set('theme', ${v}); history.replaceState(history.state, '', u.href) })()`
}

/** The parts of a BrowserWindow that `wireMainWindow` uses (a fake one in the unit tests). */
export interface WindowLike {
  isDestroyed(): boolean
  show(): void
  showInactive(): void
  setBackgroundColor(colour: string): void
  once(event: 'ready-to-show' | 'closed', listener: () => void): unknown
  readonly webContents: {
    executeJavaScript(code: string): Promise<unknown>
    on(event: 'did-finish-load', listener: () => void): unknown
  }
}

/** The parts of Electron's `nativeTheme` that `wireMainWindow` uses. */
export interface NativeThemeLike {
  readonly shouldUseDarkColors: boolean
  readonly shouldUseHighContrastColors: boolean
  on(event: 'updated', listener: () => void): unknown
  removeListener(event: 'updated', listener: () => void): unknown
}

export interface WindowWiring {
  /** The theme setting changed (settings saved): update the window background and the page's `?theme=`. */
  setTheme(theme: ThemeSetting): void
  /**
   * Settles once: true when the window has been shown (on `ready-to-show`, or by the fallback), false when it closed
   * first or never shows (smoke runs). A native dialog parented to the window waits for it (src/main/vault.ts).
   */
  readonly shown: Promise<boolean>
}

export const SHOW_FALLBACK_MS = 5000

/** Show-once, theme and query wiring of a main window (D25); see the header. */
export function wireMainWindow(win: WindowLike, nt: NativeThemeLike, o: { theme: ThemeSetting; smoke: boolean; quiet?: boolean }): WindowWiring {
  let theme = checkTheme(o.theme)
  let settleShown!: (shown: boolean) => void
  const shown = new Promise<boolean>((res) => {
    settleShown = res
  })

  if (o.smoke) settleShown(false)
  else {
    let done = false
    // `finish` runs only from the timer or an event, i.e. after `fallback` below is set.
    const finish = (wasShown: boolean): void => {
      done = true
      clearTimeout(fallback)
      settleShown(wasShown)
    }
    const show = (): void => {
      if (done) return
      if (win.isDestroyed()) {
        finish(false)
        return
      }
      if (o.quiet === true) win.showInactive()
      else win.show()
      finish(true)
    }
    const fallback = setTimeout(show, SHOW_FALLBACK_MS)
    win.once('ready-to-show', show)
    win.once('closed', () => finish(false))
  }

  const refreshBackground = (): void => {
    if (win.isDestroyed()) return
    win.setBackgroundColor(canvasColour(resolveWindowPalette(theme, { dark: nt.shouldUseDarkColors, highContrast: nt.shouldUseHighContrastColors })))
  }
  const syncQuery = (): void => {
    if (win.isDestroyed()) return
    // A page that is navigating away when this runs is synced again by its next 'did-finish-load'.
    win.webContents.executeJavaScript(themeQueryScript(theme)).catch(() => undefined)
  }
  nt.on('updated', refreshBackground)
  win.once('closed', () => nt.removeListener('updated', refreshBackground))
  win.webContents.on('did-finish-load', syncQuery)

  return {
    shown,
    setTheme(t) {
      theme = checkTheme(t)
      refreshBackground()
      syncQuery()
    },
  }
}

export interface MainWindowOptions {
  renderer: RendererLocation
  preload: string
  /** The saved display theme at creation time. */
  theme: ThemeSetting
  /** Smoke runs: the window is never shown. */
  smoke: boolean
  /** The e2e harness: shown inactive, transparent and click-through (see the header). */
  quiet?: boolean
}

export interface MainWindow extends WindowWiring {
  win: BrowserWindow
}

export function createMainWindow(o: MainWindowOptions): MainWindow {
  const palette = resolveWindowPalette(o.theme, { dark: nativeTheme.shouldUseDarkColors, highContrast: nativeTheme.shouldUseHighContrastColors })
  const quiet = o.quiet === true
  const win = new BrowserWindow(mainWindowOptions({ preload: o.preload, backgroundColor: canvasColour(palette), quiet }))
  if (quiet) {
    win.setOpacity(0)
    win.setIgnoreMouseEvents(true)
  }
  const wiring = wireMainWindow(win, nativeTheme, { theme: o.theme, smoke: o.smoke, quiet })
  if (o.renderer.devUrl !== undefined) void win.loadURL(rendererDevUrl(o.renderer.devUrl, o.theme))
  else void win.loadFile(o.renderer.indexFile, { query: rendererQuery(o.theme) })
  return { win, ...wiring }
}
