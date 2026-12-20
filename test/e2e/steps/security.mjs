/**
 * Security (E2; plan-final D25, D30; plan-redesign U1 acceptance 6), in the source build (`npm run e2e`) and in the
 * e2e artifact (`npm run e2e:packaged`, dist-e2e):
 * - the installed application menu, read from the main process (`Menu.getApplicationMenu`, each item's live
 *   accelerator, role defaults included): the role menus, View with zoom and full screen; Reload, Force Reload and
 *   DevTools only in the source build, DevTools on ⌥⌘J (the renderer owns ⌥⌘I);
 * - keys (U1 acceptance 6): what ⌘R, ⇧⌘R, ⌥⌘I and ⌥⌘J do through the native menu is that inventory: in the artifact
 *   no item answers them, role defaults included, and Electron binds none of them itself. Synthetic key presses
 *   (Playwright's, or webContents.sendInputEvent) reach the page but never the native menu on macOS, where Electron
 *   hands the menu only real key events: even the source build's ⌘R item does not fire from here (measured with the
 *   source build and with a bare Electron app). So the key presses here check the page's own part: ⌘R and ⇧⌘R reach
 *   the page, which does not reload itself (it keeps a marker; the chart header stays).
 * - DevTools: the artifact closes DevTools whatever opens them (security.ts), here `webContents.openDevTools()`.
 * - D30: the artifact is packaged and carries `jyotishE2E`; neither build uses the user's Keychain (safeStorage
 *   encrypts with Chromium's test key, decrypted here with that key);
 * - the page: its own file:// (or dev-server) URL whatever ELECTRON_RENDERER_URL says in a packaged run, the CSP of
 *   src/renderer/index.html, no inlined font and no font that failed to load, and no Node globals in the page
 *   (contextIsolation, sandbox, nodeIntegration off, as the window's live web preferences also say);
 * - the navigation and window.open guards (security.ts `hardenWebContents`), exercised (`guardRun`): sent to a file,
 *   an http and an https address and a sibling of its own file, the page stays on its own page with its state; five
 *   window.open calls answer null and open no window; only the https one reaches the system browser (main's
 *   `shell.openExternal`, recorded for the check and put back after it).
 * Startup refusals of the release build (`--inspect`, `--remote-debugging-port`, ...) cannot be tested through
 * Playwright, which launches with both; scripts/check-packaged.mjs tests them with child processes.
 */
import { createDecipheriv, pbkdf2Sync } from 'node:crypto'

/** The CSP of src/renderer/index.html by directive (test/integration/main-security.test.ts pins the same). */
const CSP = {
  'default-src': ["'self'"],
  'script-src': ["'self'"],
  'style-src': ["'self'", "'unsafe-inline'"],
  'font-src': ["'self'"],
  'img-src': ["'self'", 'data:'],
  'object-src': ["'none'"],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
}

/** Chromium's test keychain (`--use-mock-keychain`): OSCrypt's v10 format with the key derived from "mock_password". */
function decryptWithMockKey(b64) {
  const ct = Buffer.from(b64, 'base64')
  if (ct.subarray(0, 3).toString() !== 'v10') return null
  try {
    const key = pbkdf2Sync('mock_password', 'saltysalt', 1003, 16, 'sha1')
    const d = createDecipheriv('aes-128-cbc', key, Buffer.alloc(16, 0x20))
    return Buffer.concat([d.update(ct.subarray(3)), d.final()]).toString('utf8')
  } catch {
    return null
  }
}

/** A chord as a canonical string (sorted modifiers alt, ctrl, mod, shift, then the key), as main-menu.test.ts does. */
function canonical(accel) {
  const parts = accel.split('+')
  const key = (parts.pop() ?? '').toLowerCase()
  const mods = parts.map((p) => {
    const m = p.toLowerCase()
    if (['commandorcontrol', 'cmdorctrl', 'command', 'cmd'].includes(m)) return 'mod'
    if (['control', 'ctrl'].includes(m)) return 'ctrl'
    if (['alt', 'option'].includes(m)) return 'alt'
    return m
  })
  return [...new Set(mods)].sort().concat(key === 'plus' ? '+' : key).join('+')
}

/**
 * The navigation and window.open guards, exercised from the page: main's `shell.openExternal` is replaced by a recorder
 * (its own self-test call recorded first, so a recorder that records nothing cannot pass), and put back after. Returns
 * the recorder's self-test, each navigation (`stayed`: the page's URL and a marker it holds are unchanged; a page that
 * left is sent back with `page.goto`, which the guard does not see; `input`: the page then takes a click), each
 * window.open (`nul`: it answered null) with the window count after it, the window count before, and the URLs
 * openExternal received.
 */
async function guardRun(app, page) {
  const selfTest = await app.evaluate(async ({ shell }) => {
    globalThis.__e2eOpened = []
    globalThis.__e2eOpenExternal = shell.openExternal
    shell.openExternal = (u) => {
      globalThis.__e2eOpened.push(u)
      return Promise.resolve()
    }
    await shell.openExternal('https://e2e.invalid/self-test')
    return globalThis.__e2eOpened.slice()
  })
  const windows = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)
  const url0 = page.url()
  const w0 = await windows()
  const nav = []
  const open = []
  // openExternal put back, and what it received
  const restore = () =>
    app.evaluate(({ shell }) => {
      shell.openExternal = globalThis.__e2eOpenExternal
      return globalThis.__e2eOpened.slice()
    })
  try {
    for (const target of ['file:///etc/hosts', 'http://127.0.0.1:9/', 'https://e2e.invalid/nav', url0.replace(/index\.html.*$/, 'other.html')]) {
      const m = await page.evaluate(() => (window.__e2eNavMarker = Math.random()))
      await page.evaluate((t) => (location.href = t), target).catch(() => undefined)
      await page.waitForTimeout(800)
      const kept = await page.evaluate((v) => window.__e2eNavMarker === v, m).catch(() => false)
      const stayed = page.url() === url0 && kept
      if (stayed) {
        // Playwright waits, before every action, for a navigation the page asked for, and a blocked one never ends: a
        // same-document navigation to the same URL ends that wait (every later click of the run hung on it).
        await page.evaluate(() => history.replaceState(history.state, '', location.href))
      } else await page.goto(url0).then(() => page.locator('.chart-header').first().waitFor())
      const input = await page.locator('.chart-header').first().click({ trial: true, timeout: 5_000 }).then(() => true, () => false)
      nav.push({ target, stayed, input })
    }
    for (const target of ['http://127.0.0.1:9/x', 'file:///etc/hosts', 'about:blank', 'mailto:x@e2e.invalid', 'https://e2e.invalid/open']) {
      const nul = await page.evaluate((t) => window.open(t) === null, target)
      await page.waitForTimeout(400)
      open.push({ target, nul, windows: await windows() })
    }
  } catch (e) {
    await restore()
    // end a blocked navigation's wait, as above, so the steps after this one can act
    await page.evaluate(() => history.replaceState(history.state, '', location.href)).catch(() => undefined)
    throw e
  }
  return { selfTest, w0, nav, open, opened: await restore() }
}

export async function run(ctx) {
  const { app, page } = ctx
  await ctx.step('security', async () => {
    const main = await app.evaluate(async ({ app: a, Menu, BrowserWindow, safeStorage }) => {
      const items = []
      const walk = (menu, path) => {
        for (const it of menu.items) {
          const name = it.label || it.role || it.type
          const role = typeof it.role === 'string' ? it.role.toLowerCase() : null
          const accel = it.accelerator ?? (typeof it.getDefaultRoleAccelerator === 'function' ? it.getDefaultRoleAccelerator() : null) ?? null
          items.push({ path: [...path, name].join(' > '), role, accel, visible: it.visible, type: it.type })
          if (it.submenu) walk(it.submenu, [...path, name])
        }
      }
      const menu = Menu.getApplicationMenu()
      if (menu) walk(menu, [])
      const win = BrowserWindow.getAllWindows().find((w) => w.isVisible() && !w.isDestroyed())
      const fs = process.getBuiltinModule('node:fs')
      const path = process.getBuiltinModule('node:path')
      const flag = (() => {
        try {
          return JSON.parse(fs.readFileSync(path.join(a.getAppPath(), 'package.json'), 'utf8')).jyotishE2E ?? null
        } catch {
          return 'unreadable'
        }
      })()
      const prefs = win?.webContents.getLastWebPreferences() ?? {}
      return {
        packaged: a.isPackaged,
        flag,
        mockKeychainSwitch: a.commandLine.hasSwitch('use-mock-keychain'),
        cipher: (await safeStorage.encryptStringAsync('jyotish-e2e-keychain-probe')).toString('base64'),
        top: menu ? menu.items.map((i) => (typeof i.role === 'string' ? i.role.toLowerCase() : i.label)) : null,
        items,
        url: win?.webContents.getURL() ?? null,
        prefs: { contextIsolation: prefs.contextIsolation, nodeIntegration: prefs.nodeIntegration, sandbox: prefs.sandbox, webviewTag: prefs.webviewTag, webSecurity: prefs.webSecurity },
      }
    })
    const packaged = main.packaged
    const label = packaged ? 'e2e artifact' : 'source build'
    ctx.check(packaged === (process.env['JYOTISH_APP'] !== undefined), `${label}: app.isPackaged is ${packaged}`)
    ctx.check(packaged ? main.flag === true : main.flag === null, `${label}: package.json jyotishE2E ${JSON.stringify(main.flag)} (D30: only the e2e artifact carries it)`)
    ctx.check(main.mockKeychainSwitch && decryptWithMockKey(main.cipher) === 'jyotish-e2e-keychain-probe', `${label}: safeStorage encrypts with Chromium's test key; the user's Keychain is never read`)

    // The menu.
    ctx.check(JSON.stringify(main.top) === JSON.stringify(['appmenu', 'filemenu', 'editmenu', 'View', 'windowmenu', 'help']), `menu bar: ${JSON.stringify(main.top)}`)
    const dev = main.items.filter((i) => ['reload', 'forcereload', 'toggledevtools'].includes(i.role))
    const accels = new Map(main.items.filter((i) => i.accel).map((i) => [canonical(i.accel), i.path]))
    if (packaged) {
      ctx.check(dev.length === 0, `no Reload, Force Reload or DevTools item in the packaged menu${dev.length ? `: ${dev.map((i) => i.path).join(', ')}` : ''}`)
      for (const c of ['mod+r', 'mod+shift+r', 'alt+mod+i', 'alt+mod+j']) ctx.check(!accels.has(c), `no packaged menu item answers ${c}${accels.has(c) ? ` (${accels.get(c)})` : ''}`)
    } else {
      ctx.check(
        JSON.stringify(dev.map((i) => [i.role, i.accel])) === JSON.stringify([['reload', 'CmdOrCtrl+R'], ['forcereload', 'Shift+CmdOrCtrl+R'], ['toggledevtools', 'Alt+CommandOrControl+J']]),
        `the source build's View menu has Reload, Force Reload and DevTools on ⌥⌘J: ${JSON.stringify(dev.map((i) => [i.role, i.accel]))}`,
      )
    }
    ctx.check(!accels.has('alt+mod+i'), 'no menu item takes ⌥⌘I, the inspector toggle')
    const view = main.items.filter((i) => i.path.startsWith('View > ') && i.type !== 'separator').slice(0, 5)
    ctx.check(
      JSON.stringify(view.map((i) => [i.role, canonical(i.accel ?? ''), i.visible])) ===
        JSON.stringify([['resetzoom', 'mod+0', true], ['zoomin', 'mod++', true], ['zoomin', 'mod+=', false], ['zoomout', 'mod+-', true], ['togglefullscreen', 'ctrl+mod+f', true]]),
      `View: Actual Size ⌘0, Zoom In ⌘+ (and ⌘=), Zoom Out ⌘−, Full Screen ⌃⌘F: ${JSON.stringify(view.map((i) => [i.role, i.accel, i.visible]))}`,
    )
    ctx.check(main.items.some((i) => i.path === 'Help > Jyotish on GitHub'), 'Help offers the source repository')
    ctx.check(['copy', 'paste', 'selectall', 'undo'].every((r) => main.items.some((i) => i.role === r && i.path.startsWith('Edit > '))), 'the Edit menu carries copy, paste, select all and undo for text fields')

    // The window and the page.
    ctx.check(
      main.prefs.contextIsolation === true && main.prefs.nodeIntegration === false && main.prefs.sandbox === true && main.prefs.webviewTag === false && main.prefs.webSecurity === true,
      `window web preferences: ${JSON.stringify(main.prefs)}`,
    )
    const page0 = (main.url ?? '').replace(/\?.*$/, '')
    ctx.check(page0.startsWith('file://') && page0.endsWith(packaged ? '/app.asar/out/renderer/index.html' : '/out/renderer/index.html'), `${label}: the window shows the built page (${page0})`)
    const pageInfo = await page.evaluate(() => {
      const metas = [...document.querySelectorAll('meta[http-equiv="Content-Security-Policy"]')].map((m) => m.getAttribute('content') ?? '')
      const faces = []
      for (const sheet of document.styleSheets) {
        const rules = (() => {
          try {
            return [...sheet.cssRules]
          } catch {
            return [] // a cross-origin sheet (none today) cannot be read
          }
        })()
        for (const r of rules) if (r instanceof CSSFontFaceRule) faces.push(r.style.getPropertyValue('src'))
      }
      return {
        metas,
        faces,
        failedFonts: [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family),
        globals: ['require', 'process', 'module', 'Buffer', 'global'].filter((g) => typeof globalThis[g] !== 'undefined'),
        bridge: typeof window.jyotish?.computeChart === 'function',
      }
    })
    const directives = Object.fromEntries(
      (pageInfo.metas[0] ?? '')
        .split(';')
        .map((d) => d.trim().split(/\s+/))
        .filter((d) => d[0])
        .map(([n, ...v]) => [n, v]),
    )
    ctx.check(pageInfo.metas.length === 1 && JSON.stringify(directives) === JSON.stringify(CSP), `CSP: ${pageInfo.metas[0] ?? '(none)'}`)
    ctx.check(pageInfo.faces.length > 0 && pageInfo.faces.every((s) => !/data:/i.test(s)), `${pageInfo.faces.length} @font-face rules, none inlined as data:`)
    ctx.check(pageInfo.failedFonts.length === 0, `no font failed to load under font-src 'self'${pageInfo.failedFonts.length ? `: ${pageInfo.failedFonts.join(', ')}` : ''}`)
    ctx.check(pageInfo.globals.length === 0 && pageInfo.bridge, `the page has the bridge and no Node globals${pageInfo.globals.length ? ` (found ${pageInfo.globals.join(', ')})` : ''}`)

    // Keys: the page's part (see the header; the menu's part is the accelerator inventory above). The page keeps a
    // marker across anything but a reload, and records the key events that reach it.
    const header = page.locator('.chart-header')
    await header.first().waitFor()
    await page.evaluate(() => {
      window.__e2eSecurityKeys = []
      window.__e2eSecurityOnKey = (e) => window.__e2eSecurityKeys.push(`${e.metaKey ? 'meta+' : ''}${e.shiftKey ? 'shift+' : ''}${e.key.toLowerCase()}`)
      addEventListener('keydown', window.__e2eSecurityOnKey, { capture: true })
    })
    for (const [key, seenAs] of [
      ['Meta+R', 'meta+r'],
      ['Shift+Meta+R', 'meta+shift+r'],
    ]) {
      const m = await page.evaluate(() => (window.__e2eSecurityMarker = Math.random()))
      await page.keyboard.press(key)
      await page.waitForTimeout(1500)
      const after = await page.evaluate((v) => ({ kept: window.__e2eSecurityMarker === v, keys: window.__e2eSecurityKeys ?? null }), m).catch(() => ({ kept: false, keys: null }))
      const reached = after.keys?.includes(seenAs) ?? false
      ctx.check(reached && after.kept && (await header.count()) === 1, `${key} reaches the page and the page does not reload itself (${reached ? 'seen' : 'not seen'} by the page; ${after.kept ? 'state kept' : 'state lost'})`)
    }
    await page.evaluate(() => removeEventListener('keydown', window.__e2eSecurityOnKey, { capture: true }))

    // The navigation and window.open guards (Port-C detail-QA frame-6: only their wiring's source text was tested).
    const g = await guardRun(app, page)
    ctx.check(g.selfTest.join() === 'https://e2e.invalid/self-test', `main's shell.openExternal is recorded for the guard checks (self-test: ${g.selfTest.join(', ') || 'nothing recorded'})`)
    ctx.check(
      g.nav.every((n) => n.stayed && n.input),
      `sent elsewhere, the page stays on its own page with its state and takes input after: ${g.nav.map((n) => `${n.target} ${n.stayed ? 'stayed' : 'LEFT'}${n.input ? '' : ', no input after'}`).join('; ')}`,
    )
    ctx.check(g.open.every((o) => o.nul && o.windows === g.w0), `window.open answers null and opens no window (${g.w0} before): ${g.open.map((o) => `${o.target} ${o.nul ? 'null' : 'a window'}, ${o.windows}`).join('; ')}`)
    ctx.check(
      JSON.stringify(g.opened) === JSON.stringify(['https://e2e.invalid/self-test', 'https://e2e.invalid/open']),
      `only the https address reaches the system browser (openExternal received: ${g.opened.join(', ')})`,
    )
    if (packaged) {
      const dt = await app.evaluate(async ({ BrowserWindow }) => {
        const w = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
        if (!w) return null
        let opened = false
        w.webContents.once('devtools-opened', () => (opened = true))
        w.webContents.openDevTools({ mode: 'detach' })
        await new Promise((r) => setTimeout(r, 1500))
        return { opened, openNow: w.webContents.isDevToolsOpened() }
      })
      ctx.check(dt !== null && !dt.openNow, `the packaged app closes DevTools that something opened (${dt === null ? 'no window' : dt.opened ? 'opened, then closed' : 'never opened'})`)
      await ctx.shot('security-packaged-after-meta-r')
    }
    const devtoolsOpen = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => w.webContents.isDevToolsOpened()))
    ctx.check(!devtoolsOpen, 'no DevTools window is open')
  })
}
