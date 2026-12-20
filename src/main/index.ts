/**
 * Electron main process: wiring only. It owns the engine host (src/main/engineHost.ts; the Swiss Ephemeris is
 * initialised once, astro-core §1.1), the IPC handlers (src/main/handlers, contract src/shared/api.ts), chart and
 * settings storage under userData, the offline place database and the window (src/main/window.ts).
 *
 * Security (GOALS constraints): contextIsolation on, nodeIntegration off, sandboxed renderer, invoke-only preload
 * bridge, CSP in the renderer's index.html, IPC accepted only from the app's own top-level page, navigation and
 * new windows blocked, every permission request denied but a clipboard write from the app's own page, <webview>
 * disallowed. No network access at runtime.
 *
 * Smoke mode (JYOTISH_SMOKE=1): runs with a throw-away userData directory (the caller's `--user-data-dir`, else
 * `<tmpdir>/jyotish-smoke-<pid>`, which the next smoke run removes: src/main/smokeDir.ts, SCOPE C99) and a hidden
 * window, exercises the real bridge from inside the renderer (searchPlaces →
 * computeChart → save/list/load/delete chart), collects renderer console warnings/errors, optionally saves a
 * screenshot (JYOTISH_SMOKE_SHOT=<png path>), prints one `[smoke] {...}` JSON line (with the directory) and exits 0
 * (all good) or 1.
 *
 * Unreadable library (hotfix H4, until the vault of plan E1): src/main/vault.ts scans the chart folder once when the
 * library opens and gives one notice, attached to the main window once it has been shown. Under JYOTISH_SMOKE=1 or
 * JYOTISH_E2E=1 (the e2e harness) no native modal is shown (plan D33); the notice is printed to stdout instead.
 *
 * Quiet e2e (JYOTISH_E2E=1 without JYOTISH_E2E_VISIBLE=1): the window is shown inactive, transparent and click-through
 * and the app keeps no Dock icon, so test runs never cover the screen or take the focus (src/main/window.ts header).
 *
 * Startup order (plan C2 item 6, D25): data files (fatal if missing) → security → menu → settings (the saved theme)
 * → IPC (the vault and the engine host are promises the handlers await) → window (hidden until its first paint,
 * src/main/window.ts) → vault (src/main/vault.ts, with its H4 notice) → engine host (src/main/engineHost.ts,
 * asynchronous; a Swiss Ephemeris initialisation failure, or any other rejection, is fatal: error box, exit 1) → smoke
 * run.
 */
import { app, BrowserWindow, dialog, Menu } from 'electron'
import { writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AppInfo } from '@shared/api'
import type { AppSettings } from '@shared/types'
import { startEngineHost, type EngineHost } from './engineHost'
import { createHandlers } from './handlers'
import { registerIpc } from './ipc'
import { buildAppMenu } from './menu'
import { PlaceIndex } from './places'
import { findResourcesDir, resourceCandidates } from './resources'
import { enforceLaunchPolicy, hardenWebContents, rendererLocation, restrictPermissions, trustedUrlChecker, type RendererLocation } from './security'
import { smokeUserData } from './smokeDir'
import { type ChartStore, SettingsStore } from './storage'
import { openVault } from './vault'
import { createMainWindow, type MainWindow, type ThemeSetting } from './window'

const SMOKE = process.env['JYOTISH_SMOKE'] === '1'
/**
 * Smoke mode's throw-away userData directory (src/main/smokeDir.ts, SCOPE C99): the caller's `--user-data-dir`, which
 * the caller removes, else `<tmpdir>/jyotish-smoke-<pid>` after the dead runs' directories are swept. The `[smoke]`
 * line names it, and scripts/check-packaged.mjs checks that it is the directory it gave.
 */
const GIVEN_USER_DATA = app.commandLine.getSwitchValue('user-data-dir')
const SMOKE_DIR = SMOKE
  ? smokeUserData({
      given: GIVEN_USER_DATA === '' ? null : GIVEN_USER_DATA,
      tmp: tmpdir(),
      pid: process.pid,
      warn: (m) => console.error(`[main] ${m}`),
    })
  : null
if (SMOKE_DIR !== null) app.setPath('userData', SMOKE_DIR)
/** Set by the e2e harness: no native modal dialogs (plan D33). */
const E2E = process.env['JYOTISH_E2E'] === '1'
/** The e2e harness's window stays out of sight unless JYOTISH_E2E_VISIBLE=1 (watching a run). */
const QUIET = E2E && process.env['JYOTISH_E2E_VISIBLE'] !== '1'

/** The dev server (ELECTRON_RENDERER_URL) only in a development build and on loopback; else the built page (E2). */
const RENDERER: RendererLocation = rendererLocation({
  isPackaged: app.isPackaged,
  devServerUrl: process.env['ELECTRON_RENDERER_URL'],
  indexFile: join(__dirname, '../renderer/index.html'),
  warn: (m) => console.warn(`[security] ${m}`),
})
const PRELOAD = join(__dirname, '../preload/index.js')

/** Only the app's own page may call the bridge or be navigated to. */
const isTrustedUrl = trustedUrlChecker(RENDERER)

interface SmokeLog {
  console: { level: string; message: string; source: string }[]
  fatal: string[]
}
const smokeLog: SmokeLog = { console: [], fatal: [] }

/** Open windows, so a settings save can update their background (D25). */
const windows = new Set<MainWindow>()

function createWindow(theme: ThemeSetting): MainWindow {
  const mw = createMainWindow({ renderer: RENDERER, preload: PRELOAD, theme, smoke: SMOKE, quiet: QUIET })
  const win = mw.win
  windows.add(mw)
  win.once('closed', () => windows.delete(mw))
  win.webContents.on('console-message', (e) => {
    if (SMOKE && (e.level === 'warning' || e.level === 'error')) {
      smokeLog.console.push({ level: e.level, message: e.message, source: `${e.sourceId}:${e.lineNumber}` })
    }
  })
  win.webContents.on('render-process-gone', (_e, d) => {
    console.error(`[main] renderer process gone: ${d.reason}`)
    smokeLog.fatal.push(`renderer gone: ${d.reason}`)
  })
  win.webContents.on('preload-error', (_e, path, err) => {
    console.error(`[main] preload error in ${path}:`, err)
    smokeLog.fatal.push(`preload error: ${err.message}`)
  })
  return mw
}

/** A promise with its settle functions, for a dependency the handlers need before it exists. */
function deferred<T>(): { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void } {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  promise.catch(() => undefined) // a rejection is reported where it happens; awaiting handlers still see it
  return { promise, resolve, reject }
}

function fatal(msg: string): void {
  console.error(`[main] cannot start: ${msg}`)
  if (!SMOKE) dialog.showErrorBox('Jyotish cannot start', msg)
  app.exit(1)
}

async function runSmoke(win: BrowserWindow): Promise<void> {
  const wc = win.webContents
  if (wc.isLoading()) await new Promise<void>((res) => wc.once('did-finish-load', () => res()))
  await new Promise((r) => setTimeout(r, 2500)) // let the renderer boot (getSettings, sample chart)
  const script = `(async () => {
    const api = window.jyotish
    const out = { bridgeKeys: Object.keys(api).sort() }
    const s = await api.getSettings(); if (!s.ok) throw new Error('getSettings: ' + s.error.message)
    const places = await api.searchPlaces({ query: 'ujjain', limit: 5 }); if (!places.ok) throw new Error(places.error.message)
    out.firstPlace = places.value[0]
    const input = { name: 'Smoke', dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 },
      place: places.value[0], timeMode: 'zone' }
    const c = await api.computeChart({ input, settings: s.value.calc }); if (!c.ok) throw new Error('computeChart: ' + c.error.message)
    out.chart = { lagnaSign: c.value.lagna.sign, moonNak: c.value.bodies.Mo.nakshatra.index, warnings: c.value.warnings.length,
      error: c.value.warnings.filter((w) => w.severity === 'error').map((w) => w.message) }
    const r = c.value.time
    const saved = await api.saveChart({ input, settings: s.value.calc, resolved: { zone: r.zone, offsetMinutes: r.offsetMinutes,
      offsetSource: r.offsetSource, tzdataVersion: r.tzdataVersion, jdUt: r.jdUt, jdTt: r.jdTt, deltaTSeconds: r.deltaTSeconds,
      jdConversion: r.jdConversion } }); if (!saved.ok) throw new Error('saveChart: ' + saved.error.message)
    const list = await api.listCharts(); const loaded = await api.loadChart(saved.value.id)
    const del = await api.deleteChart(saved.value.id); const after = await api.listCharts()
    out.storage = { listed: list.ok && list.value.length, loaded: loaded.ok && loaded.value.id === saved.value.id, deleted: del.ok, after: after.ok && after.value.length }
    const bad = await api.computeChart({ input: { ...input, place: { ...input.place, lat: 123 } }, settings: s.value.calc })
    out.invalidRejected = !bad.ok && bad.error.code
    const pan = await api.dayPanchanga({ date: '2024-01-15', place: places.value[0], settings: s.value.calc })
    out.dayPanchanga = pan.ok ? pan.value.tithi.length : pan.error.message
    out.bootError = document.querySelector('.boot.error')?.textContent ?? null
    out.mockBadge = document.body.textContent.includes('MOCK ENGINE')
    return out
  })()`
  let result: unknown = null
  let error: string | null = null
  try {
    result = await wc.executeJavaScript(script, true)
  } catch (e) {
    error = e instanceof Error ? e.message : String(e)
  }
  await new Promise((r) => setTimeout(r, 1500))
  const shot = process.env['JYOTISH_SMOKE_SHOT']
  if (shot) writeFileSync(shot, (await wc.capturePage()).toPNG())
  const r = result as { invalidRejected?: unknown; chart?: { error?: unknown[] }; storage?: Record<string, unknown>; bootError?: unknown; mockBadge?: unknown } | null
  const ok =
    error === null &&
    r !== null &&
    r.invalidRejected === 'INVALID_INPUT' &&
    (r.chart?.error?.length ?? 1) === 0 &&
    r.storage?.['loaded'] === true &&
    r.storage?.['after'] === 0 &&
    r.bootError === null &&
    r.mockBadge === false &&
    smokeLog.fatal.length === 0 &&
    smokeLog.console.filter((c) => c.level === 'error').length === 0
  process.stdout.write(`[smoke] ${JSON.stringify({ ok, error, result, renderer: smokeLog, userData: SMOKE_DIR })}\n`)
  app.exit(ok ? 0 : 1)
}

async function main(): Promise<void> {
  enforceLaunchPolicy()
  await app.whenReady()
  if (QUIET) app.dock?.hide()
  let resources: string
  try {
    resources = findResourcesDir(resourceCandidates({ isPackaged: app.isPackaged, appPath: app.getAppPath(), resourcesPath: process.resourcesPath }))
  } catch (e) {
    fatal(e instanceof Error ? e.message : String(e))
    return
  }
  const ephePath = join(resources, 'ephe')

  restrictPermissions(isTrustedUrl)
  hardenWebContents(isTrustedUrl)
  Menu.setApplicationMenu(buildAppMenu({ isPackaged: app.isPackaged }))

  const userData = app.getPath('userData')
  const appVersion = app.getVersion()
  const warn = (m: string): void => console.warn(`[storage] ${m}`)
  const settings = new SettingsStore(join(userData, 'settings.json'), { warn })
  let theme: ThemeSetting = 'system'
  try {
    theme = (await settings.get()).display.theme
  } catch (e) {
    console.error(`[main] cannot read the settings for the window theme: ${e instanceof Error ? e.message : String(e)}`)
  }

  let placesPromise: Promise<PlaceIndex> | null = null
  const places = (): Promise<PlaceIndex> => {
    placesPromise ??= readFile(join(resources, 'geo', 'places.json'), 'utf8').then((t) => PlaceIndex.fromJson(t))
    placesPromise.catch(() => {
      placesPromise = null // retry on the next search
    })
    return placesPromise
  }
  void places() // warm up in the background

  const vault = deferred<ChartStore>()
  const engine = deferred<EngineHost>()
  const appInfo = async (): Promise<AppInfo> => {
    const v = (await engine.promise).versions()
    return {
      appVersion,
      sweVersion: v.sweVersion,
      tzdataVersion: v.tzdataVersion,
      electronVersion: process.versions.electron,
      nodeVersion: process.versions.node,
      ephePath,
    }
  }
  const onSettingsSaved = (s: AppSettings): void => {
    theme = s.display.theme
    for (const w of windows) w.setTheme(theme)
  }
  registerIpc(createHandlers({ appVersion, places, charts: vault.promise, settings, engine: engine.promise, appInfo, onSettingsSaved }), isTrustedUrl)

  const mw = createWindow(theme)
  const notice = {
    quietUnder: SMOKE ? ('JYOTISH_SMOKE' as const) : E2E ? ('JYOTISH_E2E' as const) : null,
    window: async (): Promise<BrowserWindow | null> => ((await mw.shown) && !mw.win.isDestroyed() ? mw.win : null),
  }
  openVault({ dir: join(userData, 'charts'), appVersion, smoke: SMOKE, warn, notice }).then(vault.resolve, (e: unknown) => {
    console.error(`[main] cannot open the chart library: ${e instanceof Error ? e.message : String(e)}`)
    vault.reject(e) // the storage channels answer with the error
  })
  // astro-core §1.1, §1.3: the Swiss Ephemeris files must be usable (a Moshier fallback is fatal).
  startEngineHost({ ephePath, appVersion }).then(engine.resolve, (e: unknown) => {
    engine.reject(e)
    fatal(e instanceof Error ? e.message : String(e))
  })
  if (SMOKE) {
    void runSmoke(mw.win)
    return
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(theme)
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

void main()
