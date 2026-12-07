/**
 * Electron main process: owns the engine (Swiss Ephemeris is initialised once here, astro-core §1.1), the IPC
 * handlers (src/shared/api.ts), chart and settings storage under userData, and the offline place database.
 *
 * Security (GOALS constraints): contextIsolation on, nodeIntegration off, sandboxed renderer, invoke-only preload
 * bridge, CSP in the renderer's index.html, IPC accepted only from the app's own top-level page, navigation and
 * new windows blocked, every permission request denied, <webview> disallowed. No network access at runtime.
 *
 * Smoke mode (JYOTISH_SMOKE=1): runs with a throw-away userData directory and a hidden window, exercises the real
 * bridge from inside the renderer (searchPlaces → computeChart → save/list/load/delete chart), collects renderer
 * console warnings/errors, optionally saves a screenshot (JYOTISH_SMOKE_SHOT=<png path>), prints one
 * `[smoke] {...}` JSON line and exits 0 (all good) or 1.
 */
import { app, BrowserWindow, dialog, safeStorage, session, shell } from 'electron'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { AppInfo } from '@shared/api'
import { initEphemeris, swissEphemerisVersion, tzdataVersion } from '@engine/index'
import { createHandlers } from './handlers'
import { registerIpc } from './ipc'
import { PlaceIndex } from './places'
import { findResourcesDir, resourceCandidates } from './resources'
import { ChartStore, SettingsStore, type ChartCipher } from './storage'

const SMOKE = process.env['JYOTISH_SMOKE'] === '1'
if (SMOKE) app.setPath('userData', mkdtempSync(join(tmpdir(), 'jyotish-smoke-')))

const RENDERER_DEV_URL = process.env['ELECTRON_RENDERER_URL']
const RENDERER_INDEX = join(__dirname, '../renderer/index.html')

/** Only the app's own page may call the bridge or be navigated to. */
function isTrustedUrl(url: string): boolean {
  try {
    const u = new URL(url)
    if (RENDERER_DEV_URL !== undefined) return u.origin === new URL(RENDERER_DEV_URL).origin
    return u.protocol === 'file:' && u.pathname === new URL(pathToFileURL(RENDERER_INDEX).href).pathname
  } catch {
    return false
  }
}

interface SmokeLog {
  console: { level: string; message: string; source: string }[]
  fatal: string[]
}
const smokeLog: SmokeLog = { console: [], fatal: [] }

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 720,
    title: 'Jyotish',
    backgroundColor: '#f6efe0',
    show: !SMOKE,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
    },
  })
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
  if (RENDERER_DEV_URL !== undefined) void win.loadURL(RENDERER_DEV_URL)
  else void win.loadFile(RENDERER_INDEX)
  return win
}

function hardenWebContents(): void {
  app.on('web-contents-created', (_e, contents) => {
    contents.on('will-navigate', (ev, url) => {
      if (!isTrustedUrl(url)) ev.preventDefault()
    })
    contents.on('will-attach-webview', (ev) => ev.preventDefault())
    contents.setWindowOpenHandler(({ url }) => {
      // Only https links (e.g. GeoNames / source citations) open, and only in the system browser.
      if (url.startsWith('https://')) void shell.openExternal(url)
      return { action: 'deny' }
    })
  })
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
  process.stdout.write(`[smoke] ${JSON.stringify({ ok, error, result, renderer: smokeLog })}\n`)
  app.exit(ok ? 0 : 1)
}

async function main(): Promise<void> {
  await app.whenReady()
  let resources: string
  try {
    resources = findResourcesDir(resourceCandidates({ isPackaged: app.isPackaged, appPath: app.getAppPath(), resourcesPath: process.resourcesPath }))
    initEphemeris(join(resources, 'ephe')) // astro-core §1.1, §1.3 (Moshier fallback is fatal)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error(`[main] cannot start: ${msg}`)
    if (!SMOKE) dialog.showErrorBox('Jyotish cannot start', msg)
    app.exit(1)
    return
  }

  // Deny every permission request (camera, geolocation, notifications, ...): the app needs none.
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
  hardenWebContents()

  const userData = app.getPath('userData')
  let placesPromise: Promise<PlaceIndex> | null = null
  const places = (): Promise<PlaceIndex> => {
    placesPromise ??= readFile(join(resources, 'geo', 'places.json'), 'utf8').then((t) => PlaceIndex.fromJson(t))
    placesPromise.catch(() => {
      placesPromise = null // retry on the next search
    })
    return placesPromise
  }
  void places() // warm up in the background
  const appVersion = app.getVersion()
  const appInfo = (): AppInfo => ({
    appVersion,
    sweVersion: swissEphemerisVersion(),
    tzdataVersion: tzdataVersion(),
    electronVersion: process.versions.electron,
    nodeVersion: process.versions.node,
    ephePath: join(resources, 'ephe'),
  })
  const warn = (m: string): void => console.warn(`[storage] ${m}`)
  // Chart files hold names, birth data and places: encrypt them at rest with a key kept in the macOS Keychain
  // (Electron safeStorage). If the OS store is unavailable, files stay plaintext and this is logged.
  const cipher: ChartCipher | undefined = (await safeStorage.isAsyncEncryptionAvailable())
    ? {
        alg: 'electron-safeStorage',
        encrypt: (s) => safeStorage.encryptStringAsync(s),
        decrypt: async (b) => (await safeStorage.decryptStringAsync(b)).result,
      }
    : undefined
  if (cipher === undefined) warn('OS encryption (Keychain) unavailable: saved charts will be stored unencrypted')
  const charts = new ChartStore(join(userData, 'charts'), {
    appVersion,
    ...(cipher ? { cipher } : {}),
    // Deleted charts go to the OS trash (recoverable); smoke runs use a temp dir and remove directly.
    remove: SMOKE ? (p) => rm(p) : (p) => shell.trashItem(p),
    warn,
  })
  const settings = new SettingsStore(join(userData, 'settings.json'), { warn })
  registerIpc(createHandlers({ appVersion, places, charts, settings, appInfo }), isTrustedUrl)

  const win = createWindow()
  if (SMOKE) {
    void runSmoke(win)
    return
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

void main()
