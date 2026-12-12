/**
 * Boot (U1b): the real engine bridge on a throw-away userData, the first-run chart-style dialog (display §3) over the
 * sample chart (it stays until answered, and only the answer is recorded), which opens in its own chart tab (plan-redesign §2.2: the last chart, else the sample), and the bundled
 * Inter's proportional hyphen under tabular figures (DESIGN §2.2 hyphenAudit).
 */
export async function run(ctx) {
  const { app, page, userData } = ctx
  await ctx.step('boot', async () => {
    await page.waitForSelector('.app-header')
    const ud = await app.evaluate(({ app: a }) => a.getPath('userData'))
    ctx.check(ud === userData, `userData is the temporary directory (${ud})`)
    await page.waitForSelector('figure.chart svg', { timeout: 30_000 })
    ctx.check((await page.locator('.badge-mock').count()) === 0, 'real engine bridge (no MOCK ENGINE badge)')
    await page.evaluate(() => document.fonts.ready)
    // display §3: a first-run dialog MUST ask for the chart style (fresh userData = first run).
    const dlg = page.getByRole('dialog', { name: 'Choose your chart style' })
    await dlg.waitFor()
    ctx.check((await dlg.locator('.choice-list button').count()) === 3, 'first-run dialog offers North / South / East')
    // It stays until the user answers: nothing closes it on its own, and only an answer records that it was asked.
    const asked = () => page.evaluate(() => localStorage.getItem('jyotish.ui.chartStyleAsked.v1'))
    await page.waitForTimeout(600)
    const still = await dlg.evaluate((d) => ({ shown: d.isConnected && d.getClientRects().length > 0, focusIn: d.contains(document.activeElement), on: document.activeElement?.textContent?.slice(0, 12) ?? '' }))
    ctx.check(still.shown && still.focusIn && (await asked()) === null, `600 ms later the dialog is still up, focus inside it (${still.on}…), and nothing is recorded yet`)
    await ctx.shot('first-run-chart-style')
    await ctx.verifyNoDevStrings('first-run dialog')
    await ctx.verifyFonts('first-run dialog')
    await ctx.verifyHitTargets('first-run dialog')
    await dlg.getByRole('button', { name: /^South Indian/ }).click()
    await dlg.waitFor({ state: 'detached' })
    // The answer is recorded; focus does not land on the chart name (no ring on the h1 at boot).
    const after = await page.evaluate(() => {
      const h1 = document.querySelector('.chart-header .chart-name')
      const cs = h1 ? getComputedStyle(h1) : null
      return { h1Focused: document.activeElement === h1, ring: !!h1 && h1.matches(':focus-visible') && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 }
    })
    ctx.check((await asked()) === '1' && !after.h1Focused && !after.ring, `the choice is recorded; the chart name is not focused and draws no ring (${JSON.stringify(after)})`)
    const tabs = await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab').evaluateAll((ts) => ts.map((t) => ({ name: t.getAttribute('aria-label'), selected: t.getAttribute('aria-selected') })))
    ctx.check(
      tabs.length === 2 && tabs[0].name === 'Home' && tabs[1].name === 'Delhi 2000 (sample)' && tabs[1].selected === 'true',
      `the sample chart opens in its own chart tab after Home: ${JSON.stringify(tabs)}`,
    )
    ctx.check((await page.locator('.chart-header .chart-name').textContent()) === 'Delhi 2000 (sample)', 'the chart header names the sample chart')
    ctx.check((await ctx.tab('Overview').getAttribute('aria-selected')) === 'true', 'a new chart tab opens on Overview')
    // The sample is born eight months before its Rāhu MD ends: with no room after the birth line, Rāhu's key stands
    // from the MD's own start over the pre-birth hatch; Guru and every MD after it keep their own keys. Updated (INT-R,
    // q3 U4-0): the birth MD's stub was left to its tooltip (or a `+1`).
    const rib = await page.evaluate(() => [...document.querySelectorAll('.tb-ribbon g:not(.seg-more) > text.seg-t')].map((t) => t.lastChild?.textContent ?? ''))
    const marks = await page.locator('.tb-ribbon .seg-more').count()
    ctx.check(rib.join(' ') === 'Ra Ju Sa Me Ke Ve Su Mo Ma Ra' && marks === 0, `the sample's life ribbon labels the birth MD over the hatch and every MD after it, no \`+n\` (${rib.join(' ')})`)
    await ctx.shot('boot-sample-chart')
    await ctx.verifyNoDevStrings('sample chart')
    await ctx.selfTestDevStrings('sample chart')
    await ctx.verifyTabularNums('sample chart')
    await ctx.verifyTypeAudit('sample chart')
    await ctx.verifyHyphens('sample chart')
  })

  // The status bar on the sample chart (its save state, "Sample chart, not saved", is the longest): at 1440 every item
  // fits; at 1280 what the header restates gives way first (profile, ayanāṃśa), and the provenance (Swiss Ephemeris,
  // tzdata) never hides behind "+n" (INT-R cohesion: it did at 1280).
  await ctx.step('boot: the sample chart’s status bar at 1440 and 1280 keeps its provenance', async () => {
    const seen = []
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await app.evaluate(
        ({ BrowserWindow }, [cw, ch]) => {
          const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
          win.setContentSize(cw, ch)
        },
        [w, h],
      )
      await page.waitForFunction((ww) => Math.abs(innerWidth - ww) < 1.5, w, { timeout: 5_000 }).catch(() => undefined)
      await page.waitForTimeout(300)
      const gw = await ctx.statusGiveWay()
      const st = await page.evaluate(() => {
        const bar = document.querySelector('.status-bar')
        const r = bar.getBoundingClientRect()
        const shown = [...bar.querySelectorAll('.st:not(.st-out)')]
        return {
          w: innerWidth,
          out: [...bar.querySelectorAll('.st.st-out')].map((el) => el.dataset.st),
          past: shown.filter((el) => el.getBoundingClientRect().right > r.right + 0.5).map((el) => el.dataset.st),
          versions: bar.querySelector('.st.versions:not(.st-out)')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
          store: bar.querySelector('[data-st="store"]')?.textContent.trim() ?? null,
        }
      })
      seen.push({ ...st, prefix: gw.prefix && gw.out.join() === st.out.join(), order: gw.order })
      if (w === 1280) await ctx.shot('boot-sample-status-1280', page.locator('.status-bar'))
    }
    const [wide, narrow] = seen
    // Updated (INT-R q2): the order is what the header on screen says again first (ctx.statusGiveWay), no longer a fixed
    // list that let the profile go first even when the calculation chip did not show its name.
    ctx.check(
      seen.every((s) => /^Swiss Ephemeris \S+ · tzdata \S+ \(ICU\)$/.test(s.versions ?? '') && s.past.length === 0 && s.prefix) && wide.out.length === 0 && /Sample chart, not saved/i.test(narrow.store ?? ''),
      `the sample chart's status bar shows its provenance at ${seen.map((s) => `${s.w} ("${s.versions}"; order ${s.order.join(', ')}; gave way: ${s.out.join(', ') || 'nothing'})`).join(' and ')}`,
    )
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed()).setContentSize(1440, 900))
    await page.waitForFunction(() => Math.abs(innerWidth - 1440) < 1.5, undefined, { timeout: 5_000 }).catch(() => undefined)
    await page.waitForTimeout(300)
  })
}
