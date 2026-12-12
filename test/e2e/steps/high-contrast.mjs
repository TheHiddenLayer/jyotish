/**
 * High contrast (U1): the High contrast light and dark themes set data-contrast="more", which lifts every text token to
 * at least 7:1 (styles/tokens.css, test/ui/tokens.test.ts). The run shoots the Overview in both and reads the rendered
 * ink back from the page: body text is pure black or white, secondary text and the chart's sign numerals take the HC
 * text-2, and the chart lines take the frame ink. Then it returns to the light theme.
 *
 * Added (U2 request, Wave 2A close): under Increase Contrast --text-3 is --text-2, so an open mark's grey is the plain
 * mark's own ink and only its dotted rule says the birth time decides it (ruling W8). An unknown-time chart is opened
 * under each High contrast theme and every chart on the Overview is held to the engine's `indeterminate` keys by
 * lib/charts.mjs `verifyChartVaries` (open sign, open R / C and arrow over a dotted rule, dashed lagna marks, spoken
 * houses); the chart is deleted again whatever failed.
 */
const HC = {
  'hc-light': { scheme: 'light', text1: 'rgb(0, 0, 0)', text2: 'rgb(35, 44, 63)', frame: 'rgb(0, 0, 0)' },
  'hc-dark': { scheme: 'dark', text1: 'rgb(255, 255, 255)', text2: 'rgb(205, 216, 236)', frame: 'rgb(255, 255, 255)' },
}

export async function run(ctx) {
  const { page } = ctx
  for (const [theme, want] of Object.entries(HC)) {
    await ctx.step(`high contrast theme ${theme}`, async () => {
      await ctx.openTab('Overview')
      await ctx.setStyle('North')
      await ctx.setTheme(theme)
      await page.waitForFunction((s) => document.documentElement.dataset.theme === s && document.documentElement.dataset.contrast === 'more', want.scheme, { timeout: 5_000 })
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      await ctx.shot(`overview-north-${theme}`)
      const got = await page.evaluate(() => {
        const cs = (sel, prop) => {
          const el = document.querySelector(sel)
          return el ? getComputedStyle(el)[prop] : null
        }
        return {
          text1: getComputedStyle(document.body).color,
          // Secondary text: an unselected view-bar section, chrome set in --text-2 (shell.css `.sec`). Updated
          // (INT-R): the probe was `.muted`, which the redesigned Overview no longer has (it read null).
          text2: cs('.viewbar .sec[aria-selected="false"]', 'color'),
          signNum: cs('figure.chart[data-varga="D1"] .sign-num', 'fill'),
          line: cs('figure.chart[data-varga="D1"] .ln', 'stroke'),
        }
      })
      ctx.check(
        got.text1 === want.text1 && got.text2 === want.text2 && got.signNum === want.text2 && got.line === want.frame,
        `${theme}: data-contrast="more"; text ${got.text1}, secondary ${got.text2}, sign numerals ${got.signNum}, chart lines ${got.line}`,
      )
      await ctx.verifyNoOverflow(theme)
      await ctx.verifyTypeAudit(theme)
    })
  }
  await ctx.step('high contrast: an unknown birth time keeps its open marks by the dotted rule alone', async () => {
    const UT = 'E2E High contrast unknown time'
    const SHEET = '.view-birthform .bf-sheet'
    await page.getByRole('button', { name: 'New chart' }).first().click()
    await page.locator(SHEET).waitFor()
    const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
    if (await clear.count()) await clear.click()
    await page.locator('#bf-name').fill(UT)
    // 20 Aug 1987 at Chennai: Jupiter stations that day (retrograde at the working noon), so its R is drawn and open on a
    // fixed sign, the case where only the dotted rule can say it under Increase Contrast; the Lagna is open too.
    await page.locator('#bf-date').fill('20 aug 1987')
    const place = page.locator('#bf-place-input')
    await place.click()
    await place.pressSequentially('Chennai', { delay: 30 })
    const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Asia/Kolkata' }).first()
    await opt.waitFor()
    await opt.click()
    await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: 'unknown', exact: true }).click()
    await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
    await page.locator('.chart-header .chart-name', { hasText: UT }).waitFor()
    try {
      await ctx.openTab('Overview')
      await ctx.setStyle('North')
      // The engine's chart of the saved input, on the app's settings: its indeterminate keys are what the marks follow.
      const eng = await page.evaluate(async (name) => {
        const api = window.jyotish
        const s = (await api.listCharts()).value.find((c) => c.name === name)
        const file = s ? (await api.loadChart(s.id)).value : null
        const r = file ? await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc, opts: { sensitivity: false } }) : null
        return r?.ok ? { timeKnown: r.value.input.timeKnown, keys: r.value.indeterminate ?? [], juRetro: r.value.bodies.Ju.speedLon < 0 } : null
      }, UT)
      ctx.check(
        eng !== null && eng.timeKnown === false && eng.keys.includes('lagna') && eng.keys.includes('bodies.Ju.motion') && !eng.keys.includes('bodies.Ju.sign') && eng.juRetro,
        `the unknown-time chart is computed and the engine leaves ${eng?.keys.length ?? 0} facts open, its lagna and Jupiter's motion among them, Jupiter's sign fixed and retrograde at the working moment (${(eng?.keys ?? []).filter((k) => /^(lagna|bodies\.Ju\.)/.test(k)).join(', ')})`,
      )
      for (const [theme, want] of Object.entries(HC)) {
        await ctx.setTheme(theme)
        await page.waitForFunction((sc) => document.documentElement.dataset.theme === sc && document.documentElement.dataset.contrast === 'more', want.scheme, { timeout: 5_000 })
        await page.locator('figure.chart[data-varga="D1"] svg.chart-svg').first().waitFor()
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        // The premise: Increase Contrast takes the grey away (--text-3 is --text-2), so the rule is the only cue left.
        const ink = await page.evaluate(() => {
          const cs = getComputedStyle(document.querySelector('figure.chart[data-varga="D1"] svg.chart-svg'))
          return { t3: cs.getPropertyValue('--text-3').trim(), t2: cs.getPropertyValue('--text-2').trim() }
        })
        ctx.check(ink.t3 !== '' && ink.t3 === ink.t2, `${theme}: --text-3 is --text-2 (${ink.t3} / ${ink.t2}), so the grey cannot carry the open state`)
        await ctx.shot(`overview-unknown-time-${theme}`)
        if (eng) await ctx.verifyChartVaries(`${theme} unknown time`, eng.keys)
        // The case the rule alone carries is on screen: Jupiter's open R on the D1 has a dotted rule of its own.
        const ju = await page.evaluate(() => {
          const g = document.querySelector('figure.chart[data-varga="D1"] svg.chart-svg g.lbl[data-kind="natal"][data-id="Ju"]')
          return { mark: g?.querySelector('text.mk')?.textContent ?? '', rules: g ? [...g.querySelectorAll('line.mu')].filter((l) => getComputedStyle(l).strokeDasharray !== 'none').length : 0 }
        })
        ctx.check(ju.mark.includes('R') && ju.rules >= 1, `${theme}: Jupiter's open R on the D1 (“${ju.mark}”) carries ${ju.rules} dotted rule(s) of its own`)
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: UT }).locator('.tab-x').click()
      const removed = await page.evaluate(async (name) => {
        const r = await window.jyotish.listCharts()
        if (!r.ok) return -1
        let n = 0
        for (const c of r.value.filter((x) => x.name === name)) if ((await window.jyotish.deleteChart(c.id)).ok) n += 1
        return n
      }, UT)
      ctx.check(removed === 1, `the unknown-time chart is deleted from the library again (${removed})`)
    }
  })

  await ctx.step('back to the light theme', async () => {
    await ctx.setTheme('parchment-light')
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 5_000 })
    const r = await page.evaluate(() => ({ contrast: document.documentElement.dataset.contrast ?? null, text: getComputedStyle(document.body).color }))
    ctx.check(r.contrast === null && r.text === 'rgb(18, 23, 34)', `light theme restored: no data-contrast (${r.contrast}), text ${r.text} (--text-1 #121722)`)
  })
}
