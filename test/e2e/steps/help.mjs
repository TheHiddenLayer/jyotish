/**
 * Help and shortcuts (U1b): the calculation chip's menu (APG menu button) opens Help, which credits GeoNames
 * (CC BY 4.0) and the Swiss Ephemeris with external https links and starts focus on its title; Esc returns focus to
 * the opener. Help's Keyboard shortcuts button hands over to the sheet: focus is inside it, Esc closes it and focus
 * returns to the chip. `?` opens the keyboard shortcuts sheet, built from the keymap table.
 */

/** A dialog's heading faces (in page): its title (`h2`) and the distinct faces of its subsection headings (`h3`). */
function headingFaces(d) {
  const face = (el) => {
    const cs = getComputedStyle(el)
    return `${cs.fontFamily.split(',')[0].replace(/["']/g, '').trim()} ${cs.fontWeight} ${cs.fontSize}`
  }
  const title = d.querySelector('h2')
  return { title: title ? face(title) : 'none', subs: [...new Set([...d.querySelectorAll('h3')].map(face))] }
}

export async function run(ctx) {
  const { app, page } = ctx
  await ctx.step('help dialog credits (GeoNames CC BY 4.0, Swiss Ephemeris)', async () => {
    await ctx.toWorkspace()
    const chip = page.locator('.idrow .hchip.profile')
    await chip.click()
    const menu = page.getByRole('menu', { name: 'Calculation' })
    await menu.waitFor()
    const items = await menu.getByRole('menuitem').evaluateAll((els) => els.map((e) => `${e.firstElementChild?.textContent} [${e.getAttribute('aria-keyshortcuts') ?? ''}]`))
    ctx.check(
      items.join(' | ') === 'Calculation settings… [Meta+,] | Keyboard shortcuts [?] | Help and credits []',
      `calculation menu items and their shortcuts: ${items.join(' | ')}`,
    )
    ctx.check(await page.evaluate(() => document.activeElement?.getAttribute('role') === 'menuitem'), 'the open menu focuses its first item')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    ctx.check((await page.evaluate(() => document.activeElement?.textContent ?? '')).startsWith('Help and credits'), 'ArrowDown moves through the menu items')
    await page.keyboard.press('Enter')
    const dlg = page.getByRole('dialog', { name: 'Help' })
    await dlg.waitFor()
    ctx.check(await dlg.evaluate((d) => d.querySelector('h2') === document.activeElement), 'Help starts focus on its title')
    // Opened from the keyboard, so :focus-visible matches; the title is a landing point, not a control (no ring).
    const titleRing = await dlg.evaluate((d) => {
      const h = d.querySelector('h2')
      const cs = getComputedStyle(h)
      return { visible: h.matches(':focus-visible'), outline: cs.outlineStyle }
    })
    ctx.check(titleRing.outline === 'none', `the focused Help title draws no focus ring (${JSON.stringify(titleRing)})`)
    // Added (INT-R cohesion): the dialog's title is the display serif and its subsection heading (Credits) the app's one
    // subsection style, Inter 600 13, as the inspector's and Settings' (it fell through to the serif h3 rule).
    const faces = await dlg.evaluate(headingFaces)
    ctx.check(/^Source Serif 4 /.test(faces.title) && faces.subs.join() === 'Inter 600 13px', `Help: the title in the display face (${faces.title}), its subsection headings Inter 600 13 (${faces.subs.join(', ')})`)
    const links = await dlg.locator('a').evaluateAll((as) => as.map((a) => ({ text: a.textContent, href: a.getAttribute('href'), target: a.getAttribute('target') })))
    const geo = links.find((l) => l.text === 'GeoNames')
    ctx.check(geo?.href === 'https://www.geonames.org/', 'help dialog credits GeoNames with an https link')
    ctx.check(/CC BY 4\.0/.test((await dlg.textContent()) ?? ''), 'help dialog names the CC BY 4.0 licence')
    ctx.check(links.some((l) => l.text === 'Swiss Ephemeris'), 'help dialog credits the Swiss Ephemeris')
    ctx.check(links.every((l) => l.href?.startsWith('https://') && l.target === '_blank'), 'credit links are https and open in a new window (main process opens externally)')
    // The space before each ' · ' is a no-break space (a line never starts with the dot); compare as plain spaces.
    const nbsp = (t) => t.replace(/\u00a0/g, ' ')
    const versions = nbsp((await dlg.locator('p.muted').last().textContent()) ?? '')
    ctx.check(/tzdata \d{4}[a-z]/.test(versions) && !/tzdb/.test(versions), `help names the runtime tzdata version: "${versions}"`)
    // One versions line (StatusBar `Versions`): the status bar's item is its engine part, word for word; Help reads it
    // in full, the app's version before it and the runtime after it.
    const status = nbsp((await page.locator('.status-bar .st.versions').textContent()) ?? '').trim()
    const rt = await app.evaluate(({ app: a }) => ({ app: a.getVersion(), electron: process.versions.electron, node: process.versions.node }))
    ctx.check(
      /^Swiss Ephemeris \S+ · tzdata \d{4}[a-z] \(ICU\)$/.test(status) && versions.trim() === `Jyotish ${rt.app} · ${status} · Electron ${rt.electron} · Node ${rt.node}`,
      `Help and the status bar share one versions line: status "${status}"; Help "${versions.trim()}"`,
    )
    // A wrapped versions line breaks only between pairs: each name and its number is one line box.
    const split = await dlg.locator('p.muted').last().evaluate((p) =>
      [...p.querySelectorAll('.nowrap')].filter((el) => new Set([...el.getClientRects()].map((r) => Math.round(r.top))).size > 1).map((el) => el.textContent),
    )
    ctx.check(split.length === 0, `no version pair breaks across lines: ${JSON.stringify(split)}`)
    await ctx.shot('help-dialog')
    await ctx.verifyNoDevStrings('help dialog')
    await ctx.verifyFonts('help dialog')
    await ctx.verifyHitTargets('help dialog')
    await page.keyboard.press('Escape')
    await dlg.waitFor({ state: 'detached' })
    await page.waitForTimeout(100)
    ctx.check(await chip.evaluate((el) => el === document.activeElement), 'Esc closes Help and returns focus to the calculation chip')
    // Help → Keyboard shortcuts: the sheet takes over (focus inside it, so Esc reaches it) and closing it returns
    // focus to where Help was opened from.
    await chip.click()
    await menu.getByRole('menuitem', { name: /^Help and credits/ }).click()
    await dlg.waitFor()
    await dlg.getByRole('button', { name: 'Keyboard shortcuts' }).click()
    const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
    await sheet.waitFor()
    await page.waitForTimeout(150)
    ctx.check(await sheet.evaluate((d) => d.contains(document.activeElement)), 'Help → Keyboard shortcuts moves focus into the sheet')
    await page.keyboard.press('Escape')
    await sheet.waitFor({ state: 'detached' })
    await page.waitForTimeout(150)
    ctx.check(await chip.evaluate((el) => el === document.activeElement), 'Esc closes the sheet and focus returns to the calculation chip')
  })

  await ctx.step('keyboard shortcuts sheet (?)', async () => {
    await page.keyboard.press('Shift+Slash')
    const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
    await sheet.waitFor()
    const groups = await sheet.locator('.sc-group h3').allTextContents()
    // Updated (INT-R cohesion): the sheet lists every key a view advertises with a keycap, so Vargas (G, M, [ ]) and
    // Pañcāṅga and Transit (, . < > G N) have groups of their own and Daśā lists N and the arrows.
    // Updated (INT-R w2a f2, S2 §12 R4): the Yogas view is registered, so its list keys (keymap `yogas.move`,
    // `yogas.ends`) have a group of their own after Vargas, in the view bar's order.
    // Updated (Port-C, U1.md Instrument keys): each instrument card's keys have a group of their own, headed by the
    // card's name, after the views' groups in the view bar's order of their hosts (Overview, Vargas, Transit, Strength's
    // Aṣṭakavarga then Gati, Jaimini, Pañcāṅga; review 1: they ran in the order the cards landed).
    // Updated (S13, IN-yoga §13.4): the Yoga Figures card's Show how keys, after Strength's cards (Yogas is view 6).
    // Updated (Port-C green, IN-bhavesha §10): the Bhāveśa Web's keys after the Sandhi Ladder's (both Overview's cards),
    // and the Bhāva River's after the Varga Strata (Daśā is view 3): the sheet showed the River's group and this list,
    // stale, did not; the Web's five rows were in the table and in no group of the sheet.
    ctx.check(
      groups.join(', ') === 'General, Charts and tabs, Views, Inside a chart, Daśā, Vargas, Yogas, Pañcāṅga and Transit, Sandhi Ladder, Bhāveśa Web, Varga Strata, Bhāva River, Gocara Strands, Kakṣyā Field, Sūryāntara Dial, Yoga Figures, Kāraka Ladder, Pañcāṅga Orrery, Command palette',
      `shortcut groups: ${groups.join(', ')}`,
    )
    // Added (INT-R cohesion): the group headings are the app's subsection style (Inter 600 13), the title the display serif.
    const faces = await sheet.evaluate(headingFaces)
    ctx.check(/^Source Serif 4 /.test(faces.title) && faces.subs.join() === 'Inter 600 13px', `the shortcuts sheet: the title in the display face (${faces.title}), the group headings Inter 600 13 (${faces.subs.join(', ')})`)
    const rowCaps = async (group, label) => {
      const row = sheet.locator('.sc-group', { has: page.locator('h3', { hasText: group }) }).locator('tr', { hasText: label })
      return (await row.count()) === 1 ? (await row.locator('th kbd').allTextContents()).map((t) => t.trim()).filter(Boolean).join(' ') : null
    }
    const advertised = [
      // Added (Port-C green, IK §14): the time bar's N, outside the views that bind N themselves
      ['Views', 'instant back to now', 'N'],
      ['Daśā', 'Focus the running period', 'N'],
      ['Daśā', 'same level', null], // ← → (icon caps)
      ['Daśā', 'parent period', null], // ↑ ↓
      ['Vargas', 'Grid', 'G'],
      ['Vargas', 'Matrix', 'M'],
      ['Vargas', 'enlarged chart', '[ ]'],
      ['Vargas', 'Strata', 'S'],
      ['Sandhi Ladder', 'listed flip', '[ ]'],
      ['Sandhi Ladder', 'Pin', 'P'],
      ['Sandhi Ladder', '10 minutes later', null],
      ['Bhāveśa Web', 'Follow the chain one hop', 'F'],
      ['Kakṣyā Field', 'Graha or Field', 'G'],
      ['Kakṣyā Field', 'Śodhana', 'D D'],
      ['Yoga Figures', 'Show how: the next', 'D D'],
      ['Kāraka Ladder', 'Show how: the next', 'D D'],
      ['Pañcāṅga and Transit', 'A day earlier', ', .'],
      ['Pañcāṅga and Transit', 'A week earlier', ', .'],
      ['Pañcāṅga and Transit', 'Go to a date', 'G'],
      ['Pañcāṅga and Transit', 'Today', 'N'],
    ]
    const missing = []
    for (const [g, l, caps] of advertised) {
      const got = await rowCaps(g, l)
      if (got === null || (caps !== null && got !== caps)) missing.push(`${g} / ${l}: ${got}`)
    }
    ctx.check(missing.length === 0, `every key a view advertises with a keycap has a row in its group${missing.length ? ` (missing or wrong: ${missing.join('; ')})` : ''}`)
    // The groups flow in two balanced columns; no group is split across them and no two overlap.
    const boxes = await sheet.locator('.sc-group').evaluateAll((gs) => gs.map((g) => { const r = g.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }))
    const overlaps = []
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]
        const b = boxes[j]
        if (a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1) overlaps.push(`${i}/${j}`)
      }
    ctx.check(overlaps.length === 0 && new Set(boxes.map((b) => Math.round(b.x))).size === 2, `the shortcut groups sit in two columns without overlap (${overlaps.join(', ') || 'none'})`)
    const rows = await sheet.locator('.sc-table tr').count()
    const text = (await sheet.textContent()) ?? ''
    ctx.check(rows >= 20 && /Command palette/.test(text) && /View by number/.test(text) && /Chart tab by position/.test(text), `the sheet lists ${rows} bindings from the keymap`)
    ctx.check((await sheet.locator('.sc-table tr.off').count()) === 0, 'no row is dimmed while single-key shortcuts are on (D29)')
    // Each section keeps its fixed digit (Yogas 6, Jaimini 7, Pañcāṅga 8): the row lists the digits the view bar binds,
    // a run of three or more as `first … last`. Updated (INT-R w2a f2, S2 §12 R4): S2's Yogas view is registered, so the
    // view bar binds 1 to 8 (it was 1–5, 7, 8 while Yogas was absent); a stale check made correct, not weakened.
    const digits = await page.getByRole('tablist', { name: 'Workspace' }).getByRole('tab').evaluateAll((ts) => ts.map((t) => Number(t.getAttribute('aria-keyshortcuts'))))
    // The caps as drawn: each key, the ellipsis and the commas, in order.
    const capsText = (row) =>
      row.locator('th .chords').evaluate((root) => {
        const out = []
        const walk = (n) => {
          for (const c of n.childNodes) {
            if (c.nodeType === 3) out.push(c.textContent.trim())
            else if (c.tagName === 'KBD') out.push(c.textContent)
            else walk(c)
          }
        }
        walk(root)
        return out.filter(Boolean).join(' ').replace(/ ,/g, ',')
      })
    const viewRow = await capsText(sheet.locator('tr', { hasText: 'View by number' }))
    ctx.check(digits.join(' ') === '1 2 3 4 5 6 7 8' && viewRow === '1 … 8', `the view digits are the ones the view bar binds (${digits.join(' ')}; caps ${viewRow})`)
    const jumpRow = await capsText(sheet.locator('tr', { hasText: 'Jump to sign or house' }))
    ctx.check(jumpRow === '1 … 9, 0, −, =', `the sign-jump family shows a cap per key, the minus key as U+2212 (${jumpRow})`)
    const empty = await sheet.locator('kbd').evaluateAll((ks) => ks.filter((k) => !k.textContent?.trim() && !k.querySelector('svg')).length)
    ctx.check(empty === 0, `every key cap shows its key (${empty} empty)`)
    await ctx.shot('shortcuts-sheet')
    await ctx.verifyNoDevStrings('shortcuts sheet')
    await ctx.verifyFonts('shortcuts sheet')
    await ctx.verifyHitTargets('shortcuts sheet')
    await ctx.verifyTypeAudit('shortcuts sheet')
    await page.keyboard.press('Escape')
    await sheet.waitFor({ state: 'detached' })
  })
}
