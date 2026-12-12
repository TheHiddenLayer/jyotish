/**
 * Main window size, chrome and theme (src/main/window.ts, D25; plan-redesign §1.1, §2.1; size: docs/plan/DESIGN.md §2.3):
 * - the pure parts (palette, canvas colour, window options, the `?theme=` query and the in-page script that keeps it
 *   current);
 * - the show / theme wiring (`wireMainWindow`) with a fake BrowserWindow and nativeTheme and fake timers: shown once,
 *   on ready-to-show or by the 5 s fallback, never again; background and query follow settings saves and OS changes;
 *   listeners released on close.
 * The real window is exercised by `npm run e2e`.
 */
import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DISPLAY_SETTINGS_SCHEMA } from '@shared/settings'
import { BG_CANVAS } from '@shared/theme/canvas'
import { COLOR } from '../../src/renderer/src/model/tokens'
import { themeFromQuery } from '../../src/renderer/src/model/themeChoice'
import { trustedUrlChecker } from '../../src/main/security'
import {
  canvasColour,
  mainWindowOptions,
  PALETTE_NAMES,
  paletteScheme,
  rendererDevUrl,
  rendererQuery,
  resolveWindowPalette,
  SHOW_FALLBACK_MS,
  THEME_SETTINGS,
  themeQueryScript,
  wireMainWindow,
  type NativeThemeLike,
  type ThemeSetting,
  type WindowLike,
} from '../../src/main/window'

const SYS = (dark: boolean, highContrast: boolean): { dark: boolean; highContrast: boolean } => ({ dark, highContrast })

describe('resolveWindowPalette', () => {
  it('an explicit theme is used as is, whatever the OS appearance', () => {
    for (const name of PALETTE_NAMES) {
      for (const dark of [false, true]) for (const hc of [false, true]) expect(resolveWindowPalette(name, SYS(dark, hc))).toBe(name)
    }
  })
  it('system follows the OS: dark / light, high contrast when the OS asks for more contrast', () => {
    expect(resolveWindowPalette('system', SYS(false, false))).toBe('parchment-light')
    expect(resolveWindowPalette('system', SYS(true, false))).toBe('parchment-dark')
    expect(resolveWindowPalette('system', SYS(false, true))).toBe('hc-light')
    expect(resolveWindowPalette('system', SYS(true, true))).toBe('hc-dark')
  })
  it('THEME_SETTINGS are exactly the values of display.theme; PALETTE_NAMES the non-system ones', () => {
    const leaf = DISPLAY_SETTINGS_SCHEMA.children['theme']
    if (leaf === undefined || leaf.kind !== 'enum') throw new Error('display.theme is not an enum')
    const themes = leaf.values as readonly ThemeSetting[]
    expect([...THEME_SETTINGS].sort()).toEqual([...themes].sort())
    expect([...themes].filter((t) => t !== 'system').sort()).toEqual([...PALETTE_NAMES].sort())
  })
})

describe('canvas colour', () => {
  it("is the scheme's --bg-canvas: src/shared/theme/canvas.ts = model/tokens.ts = styles/tokens.css", () => {
    const css = readFileSync(resolve('src/renderer/src/styles/tokens.css'), 'utf8')
    const m = /--bg-canvas:\s*light-dark\(\s*(#[0-9A-Fa-f]{6})\s*,\s*(#[0-9A-Fa-f]{6})\s*\)/.exec(css)
    if (m === null) throw new Error('tokens.css has no --bg-canvas: light-dark(#light, #dark)')
    expect(BG_CANVAS).toEqual({ light: m[1], dark: m[2] })
    expect(COLOR['bg-canvas']).toEqual(BG_CANVAS)
  })
  it('per palette: an opaque hex colour of its scheme', () => {
    for (const name of PALETTE_NAMES) {
      const c = canvasColour(name)
      expect(c).toMatch(/^#[0-9A-F]{6}$/i)
      expect(c).toBe(BG_CANVAS[paletteScheme(name)])
    }
    expect(paletteScheme('parchment-dark')).toBe('dark')
    expect(paletteScheme('hc-dark')).toBe('dark')
    expect(paletteScheme('parchment-light')).toBe('light')
    expect(paletteScheme('hc-light')).toBe('light')
    expect(canvasColour('parchment-dark')).not.toBe(canvasColour('parchment-light'))
  })
  it('the main process imports no renderer source (process boundary)', () => {
    for (const f of ['window.ts', 'index.ts', 'vault.ts', 'engineHost.ts', 'security.ts']) {
      const src = readFileSync(resolve('src/main', f), 'utf8')
      expect(src, f).not.toMatch(/from '[^']*renderer\//)
    }
  })
})

describe('window options (D25)', () => {
  const o = mainWindowOptions({ preload: '/x/preload/index.js', backgroundColor: '#123456' })
  it('chrome: 1440×900 (DESIGN window reference), minimum 1280×720 (DESIGN tiers stop at 1280), hiddenInset, hidden until ready-to-show, canvas background', () => {
    expect(o).toMatchObject({ width: 1440, height: 900, minWidth: 1280, minHeight: 720, titleBarStyle: 'hiddenInset', show: false, backgroundColor: '#123456' })
  })
  it('keeps every renderer security preference', () => {
    expect(o.webPreferences).toEqual({
      preload: '/x/preload/index.js',
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
    })
  })
  it('a quiet (e2e) window keeps every security preference and only adds unthrottled frames', () => {
    const q = mainWindowOptions({ preload: '/x/preload/index.js', backgroundColor: '#123456', quiet: true })
    expect(q.webPreferences).toEqual({ ...o.webPreferences, backgroundThrottling: false })
    expect(q).toMatchObject({ show: false, width: 1440, height: 900 })
  })
})

describe('?theme= query', () => {
  it('carries the saved theme setting, system included; the renderer reads every value back as that setting', () => {
    for (const t of THEME_SETTINGS) {
      expect(rendererQuery(t)).toEqual({ theme: t })
      expect(themeFromQuery(`?${new URLSearchParams(rendererQuery(t)).toString()}`)).toBe(t)
    }
    expect(rendererDevUrl('http://localhost:5173/', 'parchment-dark')).toBe('http://localhost:5173/?theme=parchment-dark')
    expect(rendererDevUrl('http://localhost:5173/?a=1', 'system')).toBe('http://localhost:5173/?a=1&theme=system')
    expect(rendererDevUrl('http://localhost:5173/?theme=hc-dark#x', 'hc-light')).toBe('http://localhost:5173/?theme=hc-light#x')
  })
  it('refuses a value that is not a display.theme', () => {
    expect(() => rendererQuery('neon' as ThemeSetting)).toThrow(RangeError)
    expect(() => themeQueryScript('x\'); alert(1); (\'' as ThemeSetting)).toThrow(RangeError)
  })
  it('the page stays trusted with the query; other pages do not', () => {
    const built = trustedUrlChecker({ devUrl: undefined, indexFile: '/app/out/renderer/index.html' })
    expect(built('file:///app/out/renderer/index.html?theme=hc-dark')).toBe(true)
    expect(built('file:///app/out/renderer/index.html?theme=system#/chart')).toBe(true)
    expect(built('file:///app/out/renderer/other.html?theme=hc-dark')).toBe(false)
    expect(built('https://example.com/app/out/renderer/index.html')).toBe(false)
    expect(built('not a url')).toBe(false)
    const dev = trustedUrlChecker({ devUrl: 'http://localhost:5173/', indexFile: '/unused' })
    expect(dev(rendererDevUrl('http://localhost:5173/', 'parchment-light'))).toBe(true)
    expect(dev('http://localhost:5174/?theme=parchment-light')).toBe(false)
  })
})

/** Runs `themeQueryScript(theme)` against a page at `href`; returns the replaceState calls. */
function runQueryScript(theme: ThemeSetting, href: string, state: unknown = null): { state: unknown; url: string }[] {
  const calls: { state: unknown; url: string }[] = []
  const history = { state, replaceState: (s: unknown, _title: string, url: string) => calls.push({ state: s, url }) }
  runInNewContext(themeQueryScript(theme), { location: { href }, history, URL })
  return calls
}

describe('themeQueryScript (keeps the loaded page query current)', () => {
  it('sets ?theme= in place, keeping the path, other parameters, the hash and the history state', () => {
    const state = { view: 'dashas' }
    expect(runQueryScript('parchment-dark', 'file:///app/out/renderer/index.html?theme=parchment-light', state)).toEqual([
      { state, url: 'file:///app/out/renderer/index.html?theme=parchment-dark' },
    ])
    expect(runQueryScript('system', 'http://localhost:5173/?a=1&theme=hc-dark#/chart/3')).toEqual([
      { state: null, url: 'http://localhost:5173/?a=1&theme=system#/chart/3' },
    ])
    expect(runQueryScript('hc-light', 'file:///app/out/renderer/index.html')).toEqual([
      { state: null, url: 'file:///app/out/renderer/index.html?theme=hc-light' },
    ])
  })
  it('does nothing when the query already matches', () => {
    expect(runQueryScript('hc-dark', 'file:///app/out/renderer/index.html?theme=hc-dark#x')).toEqual([])
  })
  it('the result is still the trusted page', () => {
    const trusted = trustedUrlChecker({ devUrl: undefined, indexFile: '/app/out/renderer/index.html' })
    const [call] = runQueryScript('parchment-dark', 'file:///app/out/renderer/index.html?theme=system')
    expect(call !== undefined && trusted(call.url)).toBe(true)
  })
})

class FakeWindow extends EventEmitter implements WindowLike {
  destroyed = false
  shows = 0
  inactiveShows = 0
  background: string[] = []
  scripts: string[] = []
  readonly webContents = Object.assign(new EventEmitter(), {
    executeJavaScript: (code: string): Promise<unknown> => {
      this.scripts.push(code)
      return Promise.resolve(undefined)
    },
  })
  isDestroyed(): boolean {
    return this.destroyed
  }
  show(): void {
    this.shows++
  }
  showInactive(): void {
    this.inactiveShows++
  }
  setBackgroundColor(c: string): void {
    this.background.push(c)
  }
  close(): void {
    this.destroyed = true
    this.emit('closed')
  }
}

class FakeNativeTheme extends EventEmitter implements NativeThemeLike {
  shouldUseDarkColors = false
  shouldUseHighContrastColors = false
}

describe('wireMainWindow (show once, theme and query wiring)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })
  const settled = async (p: Promise<boolean>): Promise<boolean | 'pending'> => Promise.race([p, Promise.resolve('pending' as const)])

  it('shows on ready-to-show, once; the fallback is cancelled, so a window hidden later is not shown again', async () => {
    const win = new FakeWindow()
    const w = wireMainWindow(win, new FakeNativeTheme(), { theme: 'system', smoke: false })
    expect(win.shows).toBe(0)
    expect(await settled(w.shown)).toBe('pending')
    win.emit('ready-to-show')
    expect(win.shows).toBe(1)
    expect(await w.shown).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(SHOW_FALLBACK_MS * 2)
    win.emit('ready-to-show')
    expect(win.shows).toBe(1)
  })

  it('shows by the 5 s fallback when the renderer never paints; a late ready-to-show does not show it again', async () => {
    const win = new FakeWindow()
    const w = wireMainWindow(win, new FakeNativeTheme(), { theme: 'system', smoke: false })
    vi.advanceTimersByTime(SHOW_FALLBACK_MS - 1)
    expect(win.shows).toBe(0)
    vi.advanceTimersByTime(1)
    expect(win.shows).toBe(1)
    expect(await w.shown).toBe(true)
    win.emit('ready-to-show')
    expect(win.shows).toBe(1)
  })

  it('a window closed before its first paint is never shown (shown → false), and releases its listeners', async () => {
    const win = new FakeWindow()
    const nt = new FakeNativeTheme()
    const w = wireMainWindow(win, nt, { theme: 'system', smoke: false })
    expect(nt.listenerCount('updated')).toBe(1)
    win.close()
    expect(await w.shown).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
    expect(nt.listenerCount('updated')).toBe(0)
    vi.advanceTimersByTime(SHOW_FALLBACK_MS * 2)
    expect(win.shows).toBe(0)
  })

  it('quiet (e2e harness) windows are shown inactive, once, so a test run never takes the focus', async () => {
    const win = new FakeWindow()
    const w = wireMainWindow(win, new FakeNativeTheme(), { theme: 'system', smoke: false, quiet: true })
    win.emit('ready-to-show')
    expect(win.inactiveShows).toBe(1)
    expect(win.shows).toBe(0)
    expect(await w.shown).toBe(true)
    win.emit('ready-to-show')
    vi.advanceTimersByTime(SHOW_FALLBACK_MS * 2)
    expect(win.inactiveShows).toBe(1)
  })

  it('a quiet window not painted after 5 s is still shown inactive', async () => {
    const win = new FakeWindow()
    const w = wireMainWindow(win, new FakeNativeTheme(), { theme: 'system', smoke: false, quiet: true })
    vi.advanceTimersByTime(SHOW_FALLBACK_MS)
    expect(win.inactiveShows).toBe(1)
    expect(win.shows).toBe(0)
    expect(await w.shown).toBe(true)
  })

  it('smoke runs are never shown and set no timer', async () => {
    const win = new FakeWindow()
    const w = wireMainWindow(win, new FakeNativeTheme(), { theme: 'parchment-dark', smoke: true })
    expect(await w.shown).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
    win.emit('ready-to-show')
    expect(win.shows).toBe(0)
  })

  it('system: the background follows OS appearance changes; the query stays "system"', () => {
    const win = new FakeWindow()
    const nt = new FakeNativeTheme()
    wireMainWindow(win, nt, { theme: 'system', smoke: false })
    nt.shouldUseDarkColors = true
    nt.emit('updated')
    nt.shouldUseHighContrastColors = true
    nt.emit('updated')
    nt.shouldUseDarkColors = false
    nt.emit('updated')
    expect(win.background).toEqual([BG_CANVAS.dark, BG_CANVAS.dark, BG_CANVAS.light])
    expect(win.scripts).toEqual([])
  })

  it('a settings save updates the background and rewrites the page query; every page load re-syncs it', () => {
    const win = new FakeWindow()
    const nt = new FakeNativeTheme()
    const w = wireMainWindow(win, nt, { theme: 'parchment-light', smoke: false })
    w.setTheme('parchment-dark')
    expect(win.background).toEqual([BG_CANVAS.dark])
    expect(win.scripts).toEqual([themeQueryScript('parchment-dark')])
    // an explicit theme ignores the OS appearance
    nt.shouldUseDarkColors = false
    nt.emit('updated')
    expect(win.background).toEqual([BG_CANVAS.dark, BG_CANVAS.dark])
    // a reload (or any navigation) of the page: the loaded page gets the current theme again
    win.webContents.emit('did-finish-load')
    expect(win.scripts).toEqual([themeQueryScript('parchment-dark'), themeQueryScript('parchment-dark')])
    w.setTheme('system')
    expect(win.background.at(-1)).toBe(BG_CANVAS.light)
    expect(win.scripts.at(-1)).toBe(themeQueryScript('system'))
  })

  it('does nothing to a destroyed window', () => {
    const win = new FakeWindow()
    const nt = new FakeNativeTheme()
    const w = wireMainWindow(win, nt, { theme: 'system', smoke: false })
    win.destroyed = true
    w.setTheme('hc-dark')
    nt.emit('updated')
    win.webContents.emit('did-finish-load')
    expect(win.background).toEqual([])
    expect(win.scripts).toEqual([])
  })

  it('a failing in-page script (page navigating away) is not an error', async () => {
    const win = new FakeWindow()
    win.webContents.executeJavaScript = (): Promise<unknown> => Promise.reject(new Error('Script failed to execute'))
    const w = wireMainWindow(win, new FakeNativeTheme(), { theme: 'system', smoke: false })
    expect(() => w.setTheme('hc-light')).not.toThrow()
    await vi.runAllTimersAsync()
  })
})
