/**
 * Theme boot (U1, plan-final W0-U1a "a dark cold start shows no light frame"; docs/spec/redesign/U1.md §5): no
 * compositor frame of the window is ever in the wrong colour scheme, on a reload (⌘R) or on a cold start, when the saved
 * theme is the opposite of the page's own `prefers-color-scheme`.
 *
 * Each frame the compositor delivers (webContents.beginFrameSubscription) is classified by the median luminance of a
 * 15 × 9 grid of pixels, which text and chart lines cannot move: light above 128, dark below. Both directions run:
 * saved Parchment dark with the page preferring light, and saved Parchment light with the page preferring dark.
 * - Reload: the theme is saved through the header picker (main then updates the window background and the page's
 *   `?theme=`), and the main window reloads while its frames are recorded.
 * - Cold start: a second window is created as main creates its window (hidden, the same page and preload, the window
 *   background main resolved for the saved theme, shown on `ready-to-show`; at opacity 0, so nothing appears on screen).
 *   Its empty first page is given the opposite preferred scheme (Playwright's emulation, as on the main page; the OS
 *   appearance cannot be used: Playwright emulates `light` on every page it attaches to), then it loads the app with
 *   `?theme=<saved>`. Every frame from the start of that load until the app has rendered is recorded, then the window
 *   is destroyed.
 * A check also requires that the page really preferred the opposite scheme and finished in the saved one, so a run in
 * which the condition could not occur fails instead of passing vacuously. The run ends in Parchment light with the
 * page's colour-scheme preference as it found it.
 */

const schemeOf = (luma) => (luma > 128 ? 'light' : 'dark')

function verdict(frames, want) {
  const wrong = frames.filter((f) => schemeOf(f.luma) !== want)
  const list = (fs) => fs.slice(0, 6).map((f) => `${f.t} ms ${schemeOf(f.luma)} (luma ${f.luma})`).join(', ')
  return { wrong, text: `${frames.length} frames${wrong.length ? `; WRONG: ${list(wrong)}` : `: ${list(frames)}${frames.length > 6 ? ', ...' : ''}`}` }
}

export async function run(ctx) {
  const { app, page } = ctx
  const startDark = await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)

  for (const [theme, want, prefer] of [
    ['parchment-dark', 'dark', 'light'],
    ['parchment-light', 'light', 'dark'],
  ]) {
    await ctx.step(`theme boot: saved ${theme}, page prefers ${prefer}`, async () => {
      await page.emulateMedia({ colorScheme: prefer })
      await ctx.setTheme(theme)
      await page.waitForFunction((s) => document.documentElement.dataset.theme === s, want, { timeout: 5_000 })
      await page.waitForFunction((t) => new URLSearchParams(location.search).get('theme') === t, theme, { timeout: 5_000 })
      const before = await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)

      // Reload.
      const reload = await app.evaluate(
        async ({ BrowserWindow }) => {
          // Median luminance of a frame over a 15 × 9 grid of its pixels (BGRA bitmap).
          const luma = (img) => {
            const { width, height } = img.getSize()
            const bmp = img.toBitmap()
            const l = []
            for (let gy = 1; gy < 10; gy++)
              for (let gx = 1; gx < 16; gx++) {
                const i = (Math.floor((gy / 10) * height) * width + Math.floor((gx / 16) * width)) * 4
                l.push(0.2126 * bmp[i + 2] + 0.7152 * bmp[i + 1] + 0.0722 * bmp[i])
              }
            l.sort((a, b) => a - b)
            return Math.round(l[l.length >> 1])
          }
          const wins = BrowserWindow.getAllWindows()
          if (wins.length !== 1) throw new Error(`expected one window, found ${wins.length}`)
          const w = wins[0]
          const frames = []
          const t0 = Date.now()
          w.webContents.beginFrameSubscription(false, (img) => frames.push({ t: Date.now() - t0, luma: luma(img) }))
          w.webContents.reload()
          await new Promise((r) => setTimeout(r, 2500))
          w.webContents.endFrameSubscription()
          return { frames }
        },
      )
      await page.waitForSelector('.app-header')
      await page.waitForSelector('figure.chart svg')
      const after = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, dark: matchMedia('(prefers-color-scheme: dark)').matches }))
      const rv = verdict(reload.frames, want)
      ctx.check(
        before === (prefer === 'dark') && after.dark === (prefer === 'dark') && after.theme === want && reload.frames.length > 0 && rv.wrong.length === 0 && schemeOf(reload.frames.at(-1).luma) === want,
        `reload, saved ${theme} while the page prefers ${prefer} (${after.dark ? 'dark' : 'light'} measured): no frame in the ${prefer} scheme, booted to data-theme="${after.theme}"; ${rv.text}`,
      )

      // Cold start: the window is created on an empty page, which is given the preferred scheme (Playwright's
      // emulation, as on the main page; it holds across the navigation), then it loads the app while its frames are
      // recorded.
      const opened = app.waitForEvent('window')
      await app.evaluate(async ({ BrowserWindow }) => {
        const main = BrowserWindow.getAllWindows()[0]
        const preload = decodeURIComponent(new URL('../preload/index.js', main.webContents.getURL()).pathname)
        const w = new BrowserWindow({
          show: false,
          opacity: 0,
          width: 1440,
          height: 900,
          titleBarStyle: 'hiddenInset',
          backgroundColor: main.getBackgroundColor(),
          webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: true },
        })
        globalThis.__e2eColdWindow = w
        // Playwright attaches to a window once it has a document. An empty page with a CSP, so Electron prints no
        // "Insecure Content-Security-Policy" warning for it (about:blank has none).
        await w.loadURL(`data:text/html,${encodeURIComponent('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'">')}`)
      })
      let cold
      try {
        const coldPage = await opened
        await coldPage.emulateMedia({ colorScheme: prefer })
        cold = await app.evaluate(
          async ({ BrowserWindow }, { theme: t }) => {
            // Median luminance of a frame over a 15 × 9 grid of its pixels (BGRA bitmap).
            const luma = (img) => {
              const { width, height } = img.getSize()
              const bmp = img.toBitmap()
              const l = []
              for (let gy = 1; gy < 10; gy++)
                for (let gx = 1; gx < 16; gx++) {
                  const i = (Math.floor((gy / 10) * height) * width + Math.floor((gx / 16) * width)) * 4
                  l.push(0.2126 * bmp[i + 2] + 0.7152 * bmp[i + 1] + 0.0722 * bmp[i])
                }
              l.sort((a, b) => a - b)
              return Math.round(l[l.length >> 1])
            }
            const w = globalThis.__e2eColdWindow
            delete globalThis.__e2eColdWindow
            const main = BrowserWindow.getAllWindows().find((x) => x !== w)
            const url = new URL(main.webContents.getURL())
            url.searchParams.set('theme', t)
            const background = w.getBackgroundColor()
            const frames = []
            const t0 = Date.now()
            let readyToShow = null
            const subscribe = () => w.webContents.beginFrameSubscription(false, (img) => frames.push({ t: Date.now() - t0, luma: luma(img) }))
            subscribe()
            w.webContents.on('did-navigate', () => {
              w.webContents.endFrameSubscription()
              subscribe()
            })
            w.once('ready-to-show', () => {
              readyToShow = Date.now() - t0
              w.showInactive()
            })
            let state = null
            try {
              await w.loadURL(url.href)
              for (let i = 0; i < 50; i++) {
                state = await w.webContents.executeJavaScript(
                  "({ theme: document.documentElement.dataset.theme ?? null, dark: matchMedia('(prefers-color-scheme: dark)').matches, booted: !!document.querySelector('.app-header') })",
                )
                if (state.booted) break
                await new Promise((r) => setTimeout(r, 100))
              }
              await new Promise((r) => setTimeout(r, 400))
            } finally {
              w.webContents.endFrameSubscription()
              w.destroy()
            }
            return { frames, readyToShow, state, background, query: url.search }
          },
          { theme },
        )
      } finally {
        // A failure before the window was handed over must not leave it open for the next step.
        await app.evaluate(() => {
          globalThis.__e2eColdWindow?.destroy()
          delete globalThis.__e2eColdWindow
        })
      }
      const cv = verdict(cold.frames, want)
      ctx.check(
        cold.state?.booted === true && cold.state.dark === (prefer === 'dark') && cold.state.theme === want && cold.frames.length > 0 && cv.wrong.length === 0 && schemeOf(cold.frames.at(-1).luma) === want,
        `cold start, saved ${theme} while the page prefers ${prefer} (${cold.state?.dark ? 'dark' : 'light'} measured; ${cold.query}, window background ${cold.background}; ready-to-show at ${cold.readyToShow} ms): no frame in the ${prefer} scheme, booted to data-theme="${cold.state?.theme}"; ${cv.text}`,
      )
    })
  }

  await ctx.step('theme boot: back to Parchment light', async () => {
    await page.emulateMedia({ colorScheme: startDark ? 'dark' : 'light' })
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 5_000 })
    const r = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor }))
    ctx.check(r.theme === 'light' && r.bg === 'rgb(242, 244, 248)', `Parchment light kept after the boot checks (data-theme ${r.theme}, body background ${r.bg})`)
  })
}
