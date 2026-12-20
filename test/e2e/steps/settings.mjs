/**
 * Settings (U8a; plan-redesign §3.9, docs/spec/redesign/U8.md §2):
 * - the route opens on a vertical "Settings section" tablist; the Calculation section passes the clipping self-test;
 * - the Display section: every row has a label and help, no key path shows while the Technical disclosures are closed,
 *   and opening one shows the row's key;
 * - "Find a setting": "degrees" finds at most five settings, highlighted; Esc clears the search;
 * - the Daśā section's "Generate up to age" input allows 1 to 250;
 * - a changed setting shows the Modified mark and its reset; the reset restores the default;
 * - screenshots at 1440 × 900 and 1280 × 900 (the reference renders' sizes), light and dark.
 * U8a fix round 1:
 * - a select shows only its options' names; the chosen option's note is a line under the help, tied to the select;
 * - the Technical chevron turns down when open; flags are DESIGN tags (17 px, 600 10.5, Disputed never --negative);
 * - the section bar sticks to the canvas's top edge (no band where rows scroll by above it);
 * - a number field says its range; an out-of-range entry stays, marked invalid, with what it takes, and Esc puts the
 *   value back; a reset keeps the focus in the row; "Reset this section" stays focusable when nothing is left;
 * - "location" finds Home place, whose place field is in the result, and whose help needs no section note.
 * U8a fix round 2:
 * - "Reset every calculation setting" asks first, naming how many settings it changes; Cancel changes nothing; Reset
 *   resets, and the notice's Undo puts the values back;
 * - "Reset every display setting" (from the Keyboard section) asks the same, says the home place is kept, keeps it,
 *   and its Undo puts the display values back;
 * - Find a setting reads the ASCII spellings ("ayanamsha", "panchanga", "dasha", "shadbala", "kp"); no match says
 *   "No setting matches", never that none is named so.
 * U8a detail-QA fix 2:
 * - a switch's box ends on the control column's edge (On / Off before it), every select is 200 to 300 px wide, and the
 *   section tabs are flush with the Back button (the view's root no longer shares the status bar's `.st` class);
 * - a check-box group sits right under its label and help, Technical last;
 * - Find a setting, focused, draws the app's focus ring (2 px accent at a 2 px offset).
 */
import { viewTabStep } from '../lib/harness.mjs'

async function setWindow(ctx, w, h) {
  const { app, page } = ctx
  await app.evaluate(
    ({ BrowserWindow }, [cw, ch]) => {
      const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
      win.setContentSize(cw, ch)
    },
    [w, h],
  )
  await page.waitForFunction(({ ww, hh }) => Math.abs(innerWidth - ww) < 1.5 && Math.abs(innerHeight - hh) < 1.5, { ww: w, hh: h }, { timeout: 5_000 }).catch(() => undefined)
  await page.waitForTimeout(400)
}

/** The visible text of the Settings view (closed <details> content has no client rects and is skipped). */
function visibleText() {
  const root = document.querySelector('.view-settings')
  if (!root) return ''
  const out = []
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement
    if (el && el.getClientRects().length > 0 && !el.closest('.visually-hidden')) out.push(n.textContent)
  }
  return out.join(' ')
}

/**
 * The cited numbers of a row tied to the word before them (Settings `tieCitations`: a no-break space) and where each
 * such run lies: one line, or split over two (Wave 2A close: “Phaladīpikā” ended a line and “19.4” began the next).
 * The run may cross elements (the IAST name is its own span), so it is measured as a DOM Range over the text nodes.
 */
function tiedCitations(root) {
  const nodes = []
  let text = ''
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.parentElement?.getClientRects().length || n.parentElement.closest('select, .visually-hidden, details:not([open])')) continue
    nodes.push({ n, at: text.length })
    text += n.data
  }
  const pos = (i) => {
    let k = nodes.length - 1
    while (k > 0 && nodes[k].at > i) k -= 1
    return [nodes[k].n, i - nodes[k].at]
  }
  const runs = [...text.matchAll(/\p{L}+\u00A0\d+(?:\.\d+)+/gu)]
  const split = []
  for (const m of runs) {
    const r = document.createRange()
    r.setStart(...pos(m.index))
    r.setEnd(...pos(m.index + m[0].length))
    const tops = [...r.getClientRects()].filter((x) => x.width > 0).map((x) => x.top)
    if (Math.max(...tops) - Math.min(...tops) > 6) split.push(m[0].replace('\u00A0', ' '))
  }
  // a cited number that should be tied but is not (a plain space before it after a word)
  const loose = [...text.matchAll(/\p{L} \d+\.\d+/gu)].map((m) => m[0])
  return { n: runs.length, split, loose }
}

/**
 * Each ISO date (1942-09-01) in a row's help, and those drawn over more than one line. Chromium breaks a line after an
 * ISO date's hyphen-minus (UAX #14 class HY), and "1942-09-" over "01" reads as no date; settingsSearch `rangeRuns` keeps
 * each date one unbroken run (land pass). Measured with a Range over the date's characters, as `tiedCitations` does.
 */
function isoDatesWhole(root) {
  const split = []
  let n = 0
  for (const help of root.querySelectorAll('.st-help')) {
    const nodes = []
    let text = ''
    const walk = document.createTreeWalker(help, NodeFilter.SHOW_TEXT)
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      nodes.push({ t, at: text.length })
      text += t.data
    }
    const pos = (i) => {
      let k = nodes.length - 1
      while (k > 0 && nodes[k].at > i) k -= 1
      return [nodes[k].t, i - nodes[k].at]
    }
    for (const m of text.matchAll(/\d{4}-\d{2}-\d{2}/g)) {
      n += 1
      const r = document.createRange()
      r.setStart(...pos(m.index))
      r.setEnd(...pos(m.index + m[0].length))
      const tops = [...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))
      if (new Set(tops).size > 1) split.push(m[0])
    }
  }
  return { n, split }
}

/** Each select of the shown section: its longest option, whether an option holds a note, and its chosen option's note. */
function selectFacts() {
  return [...document.querySelectorAll('.view-settings [role="tabpanel"] .st-row[data-key] select')].map((s) => {
    const row = s.closest('.st-row')
    const note = row.querySelector('.st-note')
    const chosen = s.options[s.selectedIndex]?.text.replace(/ · default$/, '') ?? ''
    return {
      key: row.getAttribute('data-key'),
      longest: Math.max(...[...s.options].map((o) => o.text.length)),
      colon: [...s.options].some((o) => /: |—/.test(o.text)),
      note: note?.textContent ?? null,
      tied: !note || (s.getAttribute('aria-describedby') ?? '').split(' ').includes(note.id),
      // Updated (U8a cf3): "<option>: <note>" read as a double colon where a note opens with its own label ("Hindu (disc
      // centre, no refraction): Moon: app convention", QA cq2); the option and its note are now joined by a dash.
      // (the note ties a cited number to the word before it with a no-break space, Settings `tieCitations`: “Sun 6.5”)
      starts: !note || note.textContent.replace(/\u00A0/g, ' ').startsWith(`${chosen} — `),
    }
  })
}
const badSelects = (sel) => sel.filter((x) => x.longest > 48 || x.colon || !x.tied || !x.starts)

/**
 * The Settings checks are made at 100 % zoom: a step that failed at 150 % or 200 % (before its own reset) leaves the
 * window zoomed, and Playwright's pointer and capture do not follow Electron's zoom factor (the toast's Undo is then
 * missed by a click it would take). Said in the log when it happens; the step that leaked it is the one to fix.
 */
async function zoomBackTo100(ctx) {
  const was = await ctx.app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
    const f = w?.webContents.getZoomFactor() ?? 1
    if (f !== 1) w?.webContents.setZoomFactor(1)
    return f
  })
  if (was !== 1) {
    console.log(`  note: an earlier step left the window at ${Math.round(was * 100)} % zoom; the Settings steps set 100 %`)
    await ctx.page.waitForTimeout(500)
  }
}

export async function run(ctx) {
  const { page } = ctx
  const tabs = () => page.getByRole('tablist', { name: 'Settings section' })
  await zoomBackTo100(ctx)

  await viewTabStep(ctx, 'Settings', 'settings', async () => {
    const orient = await tabs().getAttribute('aria-orientation')
    ctx.check(orient === 'vertical', `the "Settings section" tablist is vertical (${orient})`)
    await tabs().getByRole('tab', { name: 'Calculation' }).click()
    // The calculation section holds the precision number inputs (ayanāṃśa epoch and value). Their values are written to
    // the step's precision, so none is wider than its field: the clipping detector's self-test gets one that is, typed
    // and not committed, and Esc puts the field back.
    const seed = page.locator('.view-settings [role="tabpanel"] .st-row[data-key="calc.core.ayanamsa.userAyanT0Deg"] input')
    const before = await seed.inputValue()
    await seed.fill('23.25022119942527')
    await ctx.selfTestNoClipping('settings calculation')
    await seed.press('Escape')
    const after = await seed.inputValue()
    ctx.check(after === before, `Esc puts a typed, uncommitted number back ("${before}" / "${after}")`)
    await seed.blur()
    // QA coh-q1: the epoch's Julian day range names the dates of its own bounds, in ISO (DESIGN §2.2): JD 2378496.6 is
    // 1800-01-01 02:24 and 2597641.4 is 2399-12-31 21:36 (Meeus ch. 7), never the birth-date bounds 1800-02-01 and
    // 2399-11-30; and the value's help dates its default in ISO, not "21 March 1956"
    const jd = await page.locator('.view-settings [role="tabpanel"]').evaluate((p) => ({
      range: p.querySelector('.st-row[data-key="calc.core.ayanamsa.userT0JdTt"] .st-range')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      help: p.querySelector('.st-row[data-key="calc.core.ayanamsa.userAyanT0Deg"] .st-help')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      words: [...p.querySelectorAll('.st-help, .st-range')].map((x) => x.textContent).filter((t) => /\b\d{1,2} (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4}\b/.test(t)),
    }))
    ctx.check(
      jd.range === 'Julian day from 2378496.6 to 2597641.4 (1800-01-01 to 2399-12-31)' && jd.help.includes('Lahiri value on 1956-03-21') && jd.words.length === 0,
      `the Calculation section's dates are ISO and true: the epoch's range "${jd.range}", the value's default "${jd.help.match(/Lahiri value on \S+/)?.[0] ?? jd.help}" (dates in words: ${jd.words.length})`,
    )
  })

  await ctx.step('Settings: Display section', async () => {
    await tabs().getByRole('tab', { name: 'Display' }).click()
    await page.locator('.view-settings [role="tabpanel"] .st-row').first().waitFor()
    const rows = await page.locator('.view-settings [role="tabpanel"] .st-row[data-key]').evaluateAll((rs) =>
      rs.map((r) => ({
        key: r.getAttribute('data-key'),
        label: r.querySelector('.st-label')?.textContent.trim() ?? '',
        help: r.querySelector('.st-help')?.textContent.trim() ?? '',
        tech: !!r.querySelector('details.st-tech'),
      })),
    )
    const bare = rows.filter((r) => !r.label || !r.help || !r.tech)
    ctx.check(rows.length >= 20 && bare.length === 0, `Display: every one of ${rows.length} rows has a label, help and a Technical disclosure (${bare.map((r) => r.key).join(', ') || 'all'})`)
    const text = await page.evaluate(visibleText)
    const keys = rows.map((r) => r.key)
    // The scoped key, and the key itself when it has a dot (`labels.chartDegrees`; a one-word key such as `theme` is a word)
    const leaked = keys.filter((k) => text.includes(k) || (k.split('.').length > 2 && text.includes(k.split('.').slice(1).join('.'))))
    ctx.check(leaked.length === 0, `Display: no key path shows while the Technical disclosures are closed (${leaked.join(', ') || 'none'})`)
    // One control edge: every control ends on the card's inner right edge (the edge "Reset this section" ends on), every
    // switch box in one column, and the label, the control and the Modified mark stand on one baseline.
    const edge = await page.evaluate(() => {
      // a text's baseline: a zero-size inline-block set on it just before the text (its own node is not touched), then removed
      const bl = (el) => {
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        let t
        while ((t = w.nextNode())) if (t.textContent.trim() && t.parentElement?.getClientRects().length && !t.parentElement.closest('.visually-hidden')) break
        if (!t || /flex|grid/.test(getComputedStyle(t.parentElement).display)) return null
        const m = document.createElement('span')
        m.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
        t.parentNode.insertBefore(m, t)
        const y = m.getBoundingClientRect().top
        m.remove()
        return y
      }
      const out = { rows: 0, offEdge: [], boxes: new Set(), off: [], selects: [] }
      const reset = document.querySelector('.view-settings .st-bar .btn')?.getBoundingClientRect().right ?? NaN
      for (const r of document.querySelectorAll('.view-settings [role="tabpanel"] .st-row[data-key]:not(.wide)')) {
        const c = r.querySelector('.st-c > *')
        if (!c) continue
        out.rows++
        const right = r.getBoundingClientRect().right - parseFloat(getComputedStyle(r).paddingRight)
        // the ink that ends the row: a switch's box (its On / Off comes before it), else the control itself
        const box = c.querySelector('input[type="checkbox"]')
        const end = (box ?? c).getBoundingClientRect().right
        if (Math.abs(c.getBoundingClientRect().right - right) > 0.5 || Math.abs(end - right) > 0.5 || Math.abs(right - reset) > 0.5) out.offEdge.push(r.getAttribute('data-key'))
        if (box) out.boxes.add(Math.round(box.getBoundingClientRect().left * 2) / 2)
        if (c.matches('select')) out.selects.push(Math.round(c.getBoundingClientRect().width))
        const label = bl(r.querySelector('.st-label'))
        const ctl = c.matches('.st-switch, .st-fixed') ? bl(c) : null
        if (ctl !== null && label !== null && Math.abs(ctl - label) > 0.5) out.off.push(`${r.getAttribute('data-key')} ${label} ${ctl}`)
      }
      return { ...out, boxes: [...out.boxes] }
    })
    ctx.check(
      edge.rows >= 20 && edge.offEdge.length === 0 && edge.boxes.length === 1 && edge.off.length === 0,
      `Display: every control ends on the card's inner edge, under "Reset this section", a switch's box too; the switch boxes are one column; label and control share a baseline (${edge.rows} rows; off edge ${edge.offEdge.join(', ') || 'none'}; boxes at ${edge.boxes.join(', ')}; baselines off ${edge.off.join('; ') || 'none'})`,
    )
    ctx.check(
      edge.selects.length >= 8 && edge.selects.every((w) => w >= 200 && w <= 300),
      `Display: every select is 200 to 300 px wide, so most share their left edge (${edge.selects.join(', ')})`,
    )
    // The tablist is flush with the route's Back button (the view's root shares no class with the status bar's items)
    const navEdge = await page.evaluate(() => ({
      back: document.querySelector('.settings-route .route-h button')?.getBoundingClientRect().left ?? NaN,
      tab: document.querySelector('.view-settings .st-tab')?.getBoundingClientRect().left ?? NaN,
      pad: getComputedStyle(document.querySelector('.view-settings')).paddingLeft,
    }))
    ctx.check(
      Math.abs(navEdge.back - navEdge.tab) < 0.5 && navEdge.pad === '0px',
      `the section tabs are flush with the Back button's left edge (${JSON.stringify(navEdge)})`,
    )
    await ctx.shot('settings-display')
    await ctx.verifyNoDevStrings('settings display')
    await ctx.verifyNoClipping('settings display')
    await ctx.verifyFonts('settings display')
    await ctx.verifyHitTargets('settings display')
    await ctx.verifyTabularNums('settings display')

    const first = page.locator('.view-settings [role="tabpanel"] .st-row[data-key]').first()
    const rot = () => first.locator('details.st-tech > summary svg').evaluate((g) => g.getAttribute('style') ?? getComputedStyle(g).transform)
    const closed = await rot()
    await first.locator('details.st-tech > summary').click()
    const code = await first.locator('details.st-tech code').textContent()
    ctx.check(code === rows[0].key, `opening Technical shows the row's key (${code})`)
    const opened = await rot()
    ctx.check(/rotate\(90deg\)/.test(opened) && !/rotate\(90deg\)/.test(closed), `the Technical chevron points right when closed and down when open (${closed} / ${opened})`)
    await ctx.shot('settings-technical-open', first)
    await first.locator('details.st-tech > summary').click()

    // A select shows its options' names only; what the chosen one means is a line under the help, read with the select.
    const sel = await page.evaluate(selectFacts)
    const badSel = badSelects(sel)
    ctx.check(
      sel.length >= 8 && badSel.length === 0,
      `Display selects show option names only (longest ${Math.max(...sel.map((x) => x.longest))} chars)${badSel.length ? `; bad: ${JSON.stringify(badSel.slice(0, 3))}` : ''}`,
    )

    // The bar sticks to the canvas's top edge: scrolled, the first thing under the canvas's top is the bar itself.
    const stick = await page.locator('.workspace').evaluate(async (ws) => {
      ws.scrollTo(0, 400)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const w = ws.getBoundingClientRect()
      const bar = document.querySelector('.view-settings .st-bar').getBoundingClientRect()
      const probes = [1, 5, 9].map((dy) => document.elementFromPoint(bar.left + 40, w.top + dy)?.closest('.st-bar') !== null)
      const out = { scrolled: ws.scrollTop, barTop: bar.top - w.top, probes }
      ws.scrollTo(0, 0)
      return out
    })
    ctx.check(
      stick.scrolled > 0 && Math.abs(stick.barTop) < 0.5 && stick.probes.every(Boolean),
      `scrolled, the section bar sits at the canvas's top edge with nothing showing above it (${JSON.stringify(stick)})`,
    )
  })

  await ctx.step('Settings: flags', async () => {
    await tabs().getByRole('tab', { name: 'Calculation' }).click()
    await page.locator('.view-settings [role="tabpanel"] .st-row').first().waitFor()
    const tags = await page.evaluate(() => {
      const probe = (v) => {
        const el = document.createElement('span')
        el.style.color = `var(${v})`
        document.querySelector('.view-settings')?.appendChild(el)
        const c = getComputedStyle(el).color
        el.remove()
        return c
      }
      const [text2, caution, negative] = ['--text-2', '--caution', '--negative'].map(probe)
      return [...document.querySelectorAll('.view-settings [role="tabpanel"] .st-lh .badge')].map((b) => {
        const cs = getComputedStyle(b)
        const want = b.classList.contains('badge-unverified') ? caution : text2
        return {
          text: b.textContent.trim(),
          ok: Math.abs(b.getBoundingClientRect().height - 17) < 0.5 && cs.fontSize === '10.5px' && cs.fontWeight === '600' && cs.color === want && cs.color !== negative,
        }
      })
    })
    const kinds = [...new Set(tags.map((t) => t.text))]
    ctx.check(
      tags.length > 0 && kinds.includes('Disputed') && tags.every((t) => t.ok),
      `Calculation flags are DESIGN tags, Disputed in --text-2 and never --negative (${tags.length}: ${kinds.join(', ')})`,
    )
    await ctx.shot('settings-flags', page.locator('.view-settings [role="tabpanel"] .st-row:has(.badge-disputed)').first())
    const sel = await page.evaluate(selectFacts)
    const badSel = badSelects(sel)
    const noted = sel.filter((x) => x.note)
    ctx.check(
      noted.length >= 1 && badSel.length === 0,
      `Calculation selects show option names only (longest ${Math.max(...sel.map((x) => x.longest))} chars); the chosen option's note is a line under the help, read with the select (${noted.map((x) => x.key).join(', ')}${badSel.length ? `; bad: ${JSON.stringify(badSel.slice(0, 3))}` : ''})`,
    )
    await ctx.shot('settings-note', page.locator('.view-settings [role="tabpanel"] .st-row:has(.st-note)').first())
  })

  await ctx.step('Settings: check-box groups under their label', async () => {
    await tabs().getByRole('tab', { name: 'Vargas' }).click()
    await page.locator('.view-settings [role="tabpanel"] .st-row.wide').first().waitFor()
    // A check-box group is the row's whole width: right under the label and help (8 px down), Technical the row's last part
    const groups = await page.locator('.view-settings [role="tabpanel"] .st-row.wide').evaluateAll((rs) =>
      rs.map((r) => {
        const parts = [...r.querySelector('.st-l').children].map((c) => c.className.split(' ')[0])
        const help = r.querySelector('.st-help')?.getBoundingClientRect()
        const group = r.querySelector('.st-c-wide')?.getBoundingClientRect()
        return {
          key: r.getAttribute('data-key'),
          parts: parts.join(' '),
          gap: help && group ? Math.round((group.top - help.bottom) * 100) / 100 : null,
          last: parts[parts.length - 1],
          outside: r.querySelectorAll(':scope > .st-c').length,
        }
      }),
    )
    const badGroups = groups.filter((g) => !/^st-lh st-help st-c /.test(`${g.parts} `) || g.last !== 'st-tech' || g.outside !== 0 || g.gap === null || Math.abs(g.gap - 8) > 0.5)
    ctx.check(
      groups.length >= 2 && badGroups.length === 0,
      `Vargas: each check-box group sits right under its label and help, Technical last (${groups.map((g) => `${g.key}: ${g.parts}, ${g.gap} px`).join('; ')})`,
    )
    await ctx.shot('settings-vargas-groups', page.locator('.view-settings [role="tabpanel"] .st-row.wide').first())
    // Wave 2A close (QA): the override replaces whatever method a varga otherwise uses (the engine lets it win for every
    // varga but D1), and its list holds the Other vargas, which have no BPHS rule; so its help names no BPHS rule, and
    // D150, a box in that list, is not "the only method".
    const helpOf = (key) =>
      page
        .locator(`.view-settings [role="tabpanel"] .st-row[data-key="${key}"] .st-help`)
        .evaluate((p) => p.textContent.replace(/\s+/g, ' ').trim())
        .catch(() => '')
    const over = await helpOf('calc.vargas.parivrittiOverride')
    const d150 = await helpOf('calc.vargas.d150.method')
    const d150Box = await page
      .locator('.view-settings [role="tabpanel"] .st-row[data-key="calc.vargas.parivrittiOverride"]')
      .getByRole('checkbox', { name: 'D150', exact: true })
      .count()
    ctx.check(
      d150Box === 1 && /instead of by the method each would otherwise use\.$/.test(over) && !/BPHS/.test(over) && /the Parivṛtti override can replace it/.test(d150) && !/only method/.test(d150),
      `Vargas: the Parivṛtti override replaces the method each varga otherwise uses, and D150 (a box there: ${d150Box}) says the override can replace it ("${over}"; "${d150}")`,
    )
  })

  await ctx.step('Settings: Find a setting', async () => {
    const find = page.getByRole('searchbox', { name: 'Find a setting' })
    // focused, the field shows the app's one focus ring (2 px accent at a 2 px offset), not a hairline of its own
    await find.focus()
    const ring = await page.locator('.view-settings .st-find').evaluate((f) => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--accent)'
      f.appendChild(probe)
      const accent = getComputedStyle(probe).color
      probe.remove()
      const cs = getComputedStyle(f)
      return { style: cs.outlineStyle, width: cs.outlineWidth, offset: cs.outlineOffset, accent: cs.outlineColor === accent, hairline: cs.boxShadow.includes(accent) }
    })
    ctx.check(
      ring.style === 'solid' && ring.width === '2px' && ring.offset === '2px' && ring.accent && !ring.hairline,
      `Find a setting, focused, draws the app's focus ring: 2 px accent at a 2 px offset (${JSON.stringify(ring)})`,
    )
    await ctx.shot('settings-find-focus', page.locator('.view-settings .st-main'))
    await find.fill('degrees')
    await page.locator('.view-settings .st-results').waitFor()
    // each row found holds the match it was found by (Port-C detail-QA intake-11: a count of marks against a count of rows
    // passed a row with none beside a row with two)
    const rows = await page.locator('.view-settings .st-results .st-row').evaluateAll((rs) => rs.map((r) => [...r.querySelectorAll('mark')].map((m) => m.textContent)))
    const found = rows.length
    const status = (await page.locator('.view-settings .st-count').textContent())?.trim()
    ctx.check(
      found >= 1 && found <= 5 && rows.every((ms) => ms.some((m) => /degrees/i.test(m ?? ''))),
      `"degrees" finds ${found} settings (1 to 5), each highlighted where it matches (marks per row: ${rows.map((ms) => `[${ms.join(', ')}]`).join(' ')}; status "${status}")`,
    )
    await ctx.shot('settings-find-degrees')
    await ctx.verifyNoDevStrings('settings find')
    await ctx.verifyHitTargets('settings find')
    await find.press('Escape')
    const cleared = await find.inputValue()
    const back = await page.locator('.view-settings [role="tabpanel"]').count()
    ctx.check(cleared === '' && back === 1, `Esc clears the search and the section shows again (value "${cleared}")`)

    // Home place is a setting of its own: "location" finds it, with its place field, and counts it
    await find.fill('location')
    await page.locator('.view-settings .st-results').waitFor()
    const home = await page.locator('.view-settings .st-results').evaluate((r) => ({
      sections: [...r.querySelectorAll('.st-sec > .st-h')].map((h) => h.textContent.trim()),
      field: !!r.querySelector('#settings-home-input'),
      status: document.querySelector('.view-settings .st-count')?.textContent.trim(),
      none: !!r.querySelector('.st-none'),
      help: r.querySelector('.st-row.home .st-help')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
    }))
    ctx.check(
      home.sections.includes('Home place') && home.field && !home.none && /^\d+ settings?$/.test(home.status ?? ''),
      `"location" finds Home place and its place field (${JSON.stringify(home)})`,
    )
    // Find shows a row without its section's note, so the help says on its own what uses the place (no "they")
    ctx.check(
      !/^Not set/.test(home.help) || (/Home’s Today panel/.test(home.help) && /Pañcāṅga view/.test(home.help) && /Transit view/.test(home.help) && !/\bthey\b/i.test(home.help)),
      `in Find, the Home place help names what uses the place, without the section's note (${home.help})`,
    )
    await ctx.shot('settings-find-location')
    await find.press('Escape')
  })

  await ctx.step('Settings: Daśā bounds, modified and reset', async () => {
    await tabs().getByRole('tab', { name: 'Daśā' }).click()
    const row = page.locator('.view-settings .st-row[data-key="calc.dasha.dasha.maxAgeYears"]')
    await row.waitFor()
    const input = row.locator('input[type="number"]')
    const b = await input.evaluate((i) => ({
      min: i.min,
      max: i.max,
      label: document.querySelector(`label[for="${i.id}"]`)?.textContent.trim(),
    }))
    ctx.check(b.min === '1' && b.max === '250', `"${b.label}" takes 1 to 250 years (min ${b.min}, max ${b.max})`)
    const before = await input.inputValue()
    const range = await row.evaluate((r) => {
      const i = r.querySelector('input[type="number"]')
      const g = r.querySelector('.st-range')
      // the gap to the line under the field: the focus ring (2 px outline, 2 px offset) must not touch it
      const gap = Math.round((g.getBoundingClientRect().top - i.getBoundingClientRect().bottom) * 10) / 10
      return { text: g?.textContent, tied: (i.getAttribute('aria-describedby') ?? '').split(' ').includes(g?.id), gap }
    })
    ctx.check(
      range.text === 'Whole number from 1 to 250' && range.tied && range.gap >= 5,
      `the field states its range, is described by it, and the range line clears the focus ring (${JSON.stringify(range)})`,
    )
    // Out of range: kept as typed, marked invalid, told what it takes; the setting does not change; Esc puts it back
    await input.fill('400')
    await input.press('Enter')
    await page.waitForTimeout(200)
    const bad = await row.evaluate((r) => {
      const i = r.querySelector('input[type="number"]')
      const e = r.querySelector('.st-err')
      return {
        value: i.value,
        invalid: i.getAttribute('aria-invalid'),
        err: e?.textContent ?? '',
        tied: (i.getAttribute('aria-describedby') ?? '').split(' ').includes(e?.id),
        mod: r.classList.contains('mod'),
      }
    })
    ctx.check(
      bad.value === '400' && bad.invalid === 'true' && bad.err === `Enter a whole number from 1 to 250; the setting stays ${before}.` && bad.tied && !bad.mod,
      `400 is refused in place: kept, marked invalid, the line says what it takes, nothing saved (${JSON.stringify(bad)})`,
    )
    // the line breaks between its two clauses only: each clause is one line, whether or not they share one (QA cq2:
    // "… the setting / stays 120.")
    const errLines = await row.evaluate((r) => {
      const cs = [...r.querySelectorAll('.st-err .st-err-c')]
      const lines = (el) => {
        const rg = document.createRange()
        rg.selectNodeContents(el)
        return new Set([...rg.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size
      }
      return { clauses: cs.map((c) => c.textContent), lines: cs.map(lines), all: lines(r.querySelector('.st-err')) }
    })
    ctx.check(
      errLines.clauses.length === 2 && errLines.lines.every((n) => n === 1) && errLines.all <= 2,
      `the refused entry's line breaks only between its clauses (${errLines.clauses.map((c, i) => `“${c}” ${errLines.lines[i]} line`).join(', ')}; ${errLines.all} in all)`,
    )
    await ctx.shot('settings-number-refused', row)
    await input.press('Escape')
    const esc = await row.evaluate((r) => {
      const i = r.querySelector('input[type="number"]')
      return { value: i.value, invalid: i.getAttribute('aria-invalid'), err: r.querySelector('.st-err')?.textContent ?? '' }
    })
    ctx.check(esc.value === before && esc.invalid === null && esc.err === '', `Esc puts the setting's value back and clears the error (${JSON.stringify(esc)})`)
    await input.fill('100')
    await input.press('Enter')
    await input.blur()
    await page.waitForTimeout(300)
    const mod = await row.evaluate((r) => ({
      cls: r.classList.contains('mod'),
      reset: r.querySelector('.st-reset')?.getAttribute('aria-label') ?? '',
    }))
    const dot = await tabs()
      .getByRole('tab', { name: /Daśā/ })
      .evaluate((t) => !!t.querySelector('.st-tab-dot'))
    ctx.check(mod.cls && /^Reset .+ to its default$/.test(mod.reset) && dot, `a changed value shows Modified, its reset, and the section's dot (${JSON.stringify({ ...mod, dot })})`)
    await ctx.shot('settings-dasha-modified', row)
    await row.locator('.st-reset').click()
    await page.waitForTimeout(300)
    const after = await input.inputValue()
    const cleared = await row.evaluate((r) => !r.classList.contains('mod'))
    ctx.check(after === before && cleared, `the reset restores the default (${before}; now ${after})`)
    const focusAfter = await page.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName)
    const inputId = await input.getAttribute('id')
    ctx.check(focusAfter === inputId, `the reset (which goes away) hands the focus to the setting's field (${focusAfter})`)

    // "Reset this section" with nothing to reset keeps the focus and says why it does nothing
    await input.fill(before === '90' ? '91' : '90')
    await input.press('Enter')
    const all = page.locator('.view-settings .st-bar').getByRole('button', { name: 'Reset this section' })
    // Updated (U8a f1): the click waited a fixed 300 ms for the typed value to be saved; a calculation setting is saved
    // (and the open charts recomputed) by the main process, which a loaded machine took longer than that for, so the
    // button was still aria-disabled when clicked (f1 run: nothing reset, value 90). It now waits for the save itself
    // (the button no longer aria-disabled), then for the reset's (aria-disabled again), each up to 5 s
    const enabled = (want) => page.waitForFunction(([w]) => (document.querySelector('.view-settings .st-bar .btn')?.getAttribute('aria-disabled') === 'true') === !w, [want], { timeout: 5_000, polling: 50 }).catch(() => undefined)
    await enabled(true)
    await all.click()
    await enabled(false)
    const sec = await all.evaluate((b) => ({ focused: b === document.activeElement, disabled: b.getAttribute('aria-disabled'), title: b.title }))
    const restored = await input.inputValue()
    ctx.check(
      restored === before && sec.focused && sec.disabled === 'true' && /default/.test(sec.title),
      `"Reset this section" resets, keeps the focus and reads as unavailable (${JSON.stringify(sec)}; value ${restored})`,
    )
  })

  await ctx.step('Settings: Find a setting reads the ASCII spellings of IAST', async () => {
    await tabs().getByRole('tab', { name: 'Calculation' }).click()
    const find = page.getByRole('searchbox', { name: 'Find a setting' })
    const found = async (q) => {
      await find.fill(q)
      await page.waitForTimeout(150)
      return page.locator('.view-settings .st-results').evaluate((r) => ({
        keys: [...r.querySelectorAll('.st-row[data-key]')].map((x) => x.getAttribute('data-key')),
        marks: [...r.querySelectorAll('mark')].map((m) => m.textContent),
        none: r.querySelector('.st-none')?.textContent.trim() ?? null,
      }))
    }
    const pairs = [
      ['ayanamsha', 'ayanamsa', 'calc.core.ayanamsa.mode'],
      ['panchanga', 'pancanga', null],
      ['dasha', 'dasa', null],
      ['vimshottari', 'vimsottari', null],
    ]
    const bad = []
    const said = []
    for (const [typed, folded, must] of pairs) {
      const a = await found(typed)
      const b = await found(folded)
      said.push(`${typed} ${a.keys.length}`)
      if (a.keys.length === 0 || a.keys.join() !== b.keys.join() || (must && !a.keys.includes(must)) || a.marks.length === 0) bad.push(typed)
    }
    const sb = await found('shadbala')
    // the Ṣaḍbala group (a keyword), and no Aṣṭakavarga item; another item may cite a source named for Shadbala
    const sbGroup = sb.keys.filter((k) => k.startsWith('calc.strength.shadbala.')).length
    said.push(`shadbala ${sbGroup} of the Ṣaḍbala group${sb.keys.length > sbGroup ? ` and ${sb.keys.length - sbGroup} citing it` : ''}`)
    if (sbGroup < 6 || sb.keys.some((k) => k.startsWith('calc.strength.ashtakavarga.'))) bad.push('shadbala')
    const kp = await found('kp')
    said.push(`kp ${kp.keys.length}`)
    if (!kp.keys.includes('calc.core.kp.enabled') || !kp.marks.includes('Krishnamurti')) bad.push('kp')
    ctx.check(bad.length === 0, `Find a setting reads the spellings readers type and marks what matched (${said.join(', ')}${bad.length ? `; wrong: ${bad.join(', ')}` : ''})`)
    await found('ayanamsha')
    await ctx.shot('settings-find-ayanamsha')
    const none = await found('zzqx')
    ctx.check(none.none === 'No setting matches “zzqx”. Try another word, or browse the sections.', `an empty search says no setting matches (${none.none})`)
    const quiet = await page.evaluate(() => ({
      well: !!document.querySelector('.view-settings .st-results > .empty-well .st-none'),
      count: [...(document.querySelector('.view-settings .st-count')?.childNodes ?? [])].map((n) => (n.nodeType === 1 && n.classList.contains('visually-hidden') ? '' : n.textContent)).join(''),
      selected: [...document.querySelectorAll('.view-settings [role="tab"][aria-selected="true"]')].map((t) => t.textContent),
    }))
    ctx.check(
      quiet.well && quiet.count === '' && quiet.selected.length === 0,
      `nothing found: an empty well, no "0 settings" count, and no section tab selected while the results show (${JSON.stringify(quiet)})`,
    )
    await ctx.shot('settings-find-none')
    await find.fill('')
  })

  await ctx.step('Settings: Reset every … setting asks first and can be undone', async () => {
    const cur = () => page.evaluate(async () => (await window.jyotish.getSettings()).value)
    // How many settings of a scope differ from the shipped defaults (the home place aside), as the main process has them
    const differ = async (scope) => (await differPaths(scope)).length
    const differPaths = (scope) =>
      page.evaluate(async (sc) => {
        const api = window.jyotish
        const d = (await api.getDefaultSettings()).value[sc]
        const c = (await api.getSettings()).value[sc]
        const leaves = (o, pre = '') => (o === null || typeof o !== 'object' || Array.isArray(o) ? [pre] : Object.entries(o).flatMap(([k, v]) => leaves(v, pre ? `${pre}.${k}` : k)))
        const get = (o, path) => path.split('.').reduce((x, k) => (x === null || x === undefined ? undefined : x[k]), o)
        return leaves(d).filter((path) => !(sc === 'display' && path === 'home.place') && JSON.stringify(get(c, path)) !== JSON.stringify(get(d, path)))
      }, scope)
    const foot = page.locator('.view-settings [role="tabpanel"] .st-foot button')
    // Updated (Wave 2A close): a change is counted only once the main process holds it. A fixed pause raced the settings
    // save under load (U8a-f1d: the Vargottama marker not yet saved, so 3 counted where the dialog said 4); polled from
    // Node as harness setTheme does (30 × 100 ms), and a change never saved fails as such.
    const savedUntil = async (holds, what) => {
      let s = await cur()
      for (let t = 0; t < 30 && !holds(s); t += 1) {
        await page.waitForTimeout(100)
        s = await cur()
      }
      if (!holds(s)) ctx.check(false, `settings not saved: ${what} 3 s after the change`)
      return s
    }
    // Calculation: one changed setting
    await tabs().getByRole('tab', { name: 'Daśā' }).click()
    const row = page.locator('.view-settings .st-row[data-key="calc.dasha.dasha.maxAgeYears"]')
    const input = row.locator('input[type="number"]')
    const def = await input.inputValue()
    const changed = def === '99' ? '98' : '99'
    await input.fill(changed)
    await input.press('Enter')
    await savedUntil((x) => String(x.calc.dasha.dasha.maxAgeYears) === changed, `calc.dasha.dasha.maxAgeYears is not ${changed}`)
    const nCalc = await differ('calc')
    await foot.click()
    let dlg = page.getByRole('dialog', { name: /^Reset \d+ changed calculation settings?\?$/ })
    const asked = await dlg
      .waitFor({ timeout: 3_000 })
      .then(() => true)
      .catch(() => false)
    const title = asked ? ((await dlg.locator('.dialog-head h2').textContent()) ?? '') : ''
    const body = asked ? (await dlg.locator('.dialog-body').textContent())?.replace(/\s+/g, ' ').trim() : ''
    ctx.check(
      asked && title === `Reset ${nCalc} changed calculation setting${nCalc === 1 ? '' : 's'}?` && nCalc >= 1 && /recomputed/.test(body ?? '') && /undo/i.test(body ?? ''),
      `"Reset every calculation setting" asks first, naming how many settings it changes ("${title}"; ${nCalc} differ: ${body})`,
    )
    await ctx.shot('settings-reset-every-calc-ask')
    await ctx.verifyHitTargets('settings reset dialog')
    await dlg.getByRole('button', { name: 'Cancel' }).click()
    await dlg.waitFor({ state: 'detached' })
    const kept = (await cur()).calc.dasha.dasha.maxAgeYears
    // the dialog hands the focus back a frame after it closes
    await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Reset every calculation setting', undefined, { timeout: 2_000 }).catch(() => undefined)
    const focusBack = await page.evaluate(() => (document.activeElement === document.body ? '<body>' : (document.activeElement?.textContent?.trim().slice(0, 60) ?? '')))
    ctx.check(String(kept) === changed && focusBack === 'Reset every calculation setting', `Cancel changes nothing (${kept}) and the focus returns to the button (${focusBack})`)
    await foot.click()
    await dlg.waitFor()
    await dlg.getByRole('button', { name: 'Reset', exact: true }).click()
    const toast = page.locator('.toast', { hasText: 'Calculation settings reset to their defaults.' })
    await toast.waitFor({ timeout: 8_000 })
    const reset = (await cur()).calc.dasha.dasha.maxAgeYears
    const left = await differ('calc')
    const undo = toast.getByRole('button', { name: 'Undo' })
    const hasUndo = (await undo.count()) === 1
    ctx.check(String(reset) === def && left === 0 && hasUndo, `Reset puts every calculation setting back to its default (${reset}; ${left} differ) and the notice offers Undo (${hasUndo})`)
    // A toast is never left under a sheet or the palette (DESIGN §2 Z order: toast 200 < scrim 290): it is held while
    // the palette is open, then shows again with its Undo.
    await page.keyboard.press('Meta+K')
    await page.locator('.palette').waitFor()
    await page.waitForTimeout(150)
    const underPalette = await page.locator('.toasts .toast').count()
    await page.keyboard.press('Escape')
    await page.locator('.palette').waitFor({ state: 'detached' })
    const backAfter = await toast.waitFor({ timeout: 2_000 }).then(
      () => true,
      () => false,
    )
    ctx.check(underPalette === 0 && backAfter, `the notice is held while the palette is open (${underPalette} toasts under it) and shows again when it closes (${backAfter})`)
    await ctx.shot('settings-reset-every-calc-undo', undefined, { toasts: true })
    if (hasUndo) await undo.click()
    await page
      .locator('.toast', { hasText: 'Calculation settings restored.' })
      .waitFor({ timeout: 8_000 })
      .catch(() => undefined)
    const undone = (await cur()).calc.dasha.dasha.maxAgeYears
    const back = await differ('calc')
    ctx.check(String(undone) === changed && back === nCalc, `Undo restores the calculation settings (${undone}; ${back} differ again)`)
    await row.locator('.st-reset').click()
    await page.waitForTimeout(400)

    // Display: a home place and one changed display setting; the reset is asked from the Keyboard section
    await tabs().getByRole('tab', { name: 'Home place' }).click()
    const field = page.locator('#settings-home-input')
    await field.click()
    await field.pressSequentially('Pune', { delay: 30 })
    const opt = page.locator('#settings-home-list [role="option"]').filter({ hasText: 'Pune' }).first()
    await opt.waitFor()
    await opt.click()
    await savedUntil((x) => x.display.home.place?.name === 'Pune', 'the home place is not Pune')
    await tabs().getByRole('tab', { name: 'Display' }).click()
    const vrow = page.locator('.view-settings .st-row[data-key="display.markers.vargottama"] input[type="checkbox"]')
    const vDef = await vrow.isChecked()
    await vrow.setChecked(!vDef)
    await savedUntil((x) => x.display.markers.vargottama === !vDef, `display.markers.vargottama is not ${!vDef}`)
    // the extra chart points (Display section) are reset with the display settings and counted with them
    const pointsOn = await page.locator('.view-settings .st-sub input[type="checkbox"]').evaluateAll((xs) => xs.filter((x) => x.checked).length)
    const pathsD = await differPaths('display')
    const nDisplay = pathsD.length + pointsOn
    await tabs().getByRole('tab', { name: 'Keyboard' }).click()
    await foot.click()
    dlg = page.getByRole('dialog', { name: /^Reset \d+ changed display settings?\?$/ })
    const askedD = await dlg
      .waitFor({ timeout: 3_000 })
      .then(() => true)
      .catch(() => false)
    const titleD = askedD ? ((await dlg.locator('.dialog-head h2').textContent()) ?? '') : ''
    const bodyD = askedD ? (await dlg.locator('.dialog-body').textContent())?.replace(/\s+/g, ' ').trim() : ''
    ctx.check(
      askedD && titleD === `Reset ${nDisplay} changed display setting${nDisplay === 1 ? '' : 's'}?` && /The home place, Pune, is kept/.test(bodyD ?? ''),
      `"Reset every display setting" asks first, naming how many it changes, and says the home place is kept ("${titleD}": ${bodyD}; ${pathsD.join(', ')}${pointsOn ? ` and ${pointsOn} extra point groups` : ''})`,
    )
    await ctx.shot('settings-reset-every-display-ask')
    // whatever happens in between, the home place and the marker are put back (the later steps expect neither)
    try {
      await dlg.getByRole('button', { name: 'Reset', exact: true }).click()
      const toastD = page.locator('.toast', { hasText: 'Display settings reset to their defaults' })
      await toastD.waitFor({ timeout: 8_000 })
      await page.waitForTimeout(600)
      const afterD = (await cur()).display
      const leftD = await differ('display')
      ctx.check(
        afterD.home.place?.name === 'Pune' && afterD.markers.vargottama === vDef && leftD === 0,
        `the display reset keeps the home place (${afterD.home.place?.name ?? 'none'}) and resets the rest (Vargottama marker ${afterD.markers.vargottama}; ${leftD} differ)`,
      )
      // What lies on the notice's Undo (a cover would keep a pointer from it), then Undo as a pointer user would
      const undoD = toastD.getByRole('button', { name: 'Undo' })
      const onUndo = await undoD
        .evaluate(async (b) => {
          const r = b.getBoundingClientRect()
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          const name = (e) => (e ? `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? `.${e.className.trim().split(/\s+/).join('.')}` : ''}` : 'nothing')
          // the box over ten frames: a click waits for it to hold still
          const boxes = new Set()
          for (let i = 0; i < 10; i += 1) {
            const q = b.getBoundingClientRect()
            boxes.add([q.left, q.top, q.width, q.height].map(Math.round).join(','))
            await new Promise((res) => requestAnimationFrame(res))
          }
          return { box: [...boxes], top: top === b || b.contains(top) ? 'Undo' : name(top), win: [innerWidth, innerHeight], disabled: b.disabled || !!b.closest('[aria-disabled="true"], [inert]') }
        })
        .catch((e) => ({ error: String(e).slice(0, 120) }))
      const clickedD = await undoD
        .click({ timeout: 4_000 })
        .then(() => true)
        .catch(() => false)
      ctx.check(clickedD, `the display notice's Undo takes a click (${JSON.stringify(onUndo)})`)
      if (!clickedD && (await undoD.count())) {
        await undoD.focus()
        await page.keyboard.press('Enter')
      }
      // Updated (U8a, w2r f3): read once at 600 ms after the click, the restore was not yet seen in one run (0 differ)
      // and was in the runs before it; the requirement is unchanged (Undo restores every one of them), now read until
      // it holds, within 5 s, with the time it took in the report
      const t0 = Date.now()
      let undoneD = (await cur()).display
      let backD = (await differ('display')) + pointsOn
      while (!(undoneD.markers.vargottama === !vDef && backD === nDisplay) && Date.now() - t0 < 5_000) {
        await page.waitForTimeout(200)
        undoneD = (await cur()).display
        backD = (await differ('display')) + pointsOn
      }
      ctx.check(
        undoneD.markers.vargottama === !vDef && undoneD.home.place?.name === 'Pune' && backD === nDisplay,
        `Undo restores the display settings (Vargottama marker ${undoneD.markers.vargottama}; ${backD} differ again; read ${Date.now() - t0} ms after the click)`,
      )
    } finally {
      // Leave the settings as they were: the marker back, no home place
      await tabs().getByRole('tab', { name: 'Display' }).click()
      await vrow.setChecked(vDef)
      await tabs().getByRole('tab', { name: 'Home place' }).click()
      const clearHome = page.getByRole('button', { name: 'Clear the home place' })
      if (await clearHome.count()) await clearHome.click()
      await page.waitForTimeout(500)
    }
    // Updated (Wave 2A close): read once after a fixed 500 ms, this raced the display-save debounce under load (U8a-f1b
    // failed it, saying nothing of what it read). Polled from Node as harness setTheme does (30 × 100 ms), the same
    // requirement, and the values read are said.
    let clean = (await cur()).display
    for (let t = 0; t < 30 && !(clean.home.place === null && clean.markers.vargottama === vDef); t += 1) {
      await page.waitForTimeout(100)
      clean = (await cur()).display
    }
    ctx.check(
      clean.home.place === null && clean.markers.vargottama === vDef,
      `the home place is cleared and the marker is back as it was (home place ${clean.home.place?.name ?? 'none'}; Vargottama marker ${clean.markers.vargottama}, was ${vDef})`,
    )
  })

  // S8 (QA f1 item 3): the keys whose readers came are shown, and each changes what its reader draws: the three chart
  // aids switch the Overview's ring, Lagna-lord rule and captions, and "Overview varga" names the third chart.
  await ctx.step('Settings: the chart aids and the Overview varga change the Overview', async () => {
    const saved = (k) => page.evaluate(async (key) => key.split('.').reduce((o, p) => o?.[p], (await window.jyotish.getSettings()).value.display), k)
    // Updated (Wave 2A close): this waited with an async predicate, which Playwright's waitForFunction does not await
    // (the Promise is truthy, so it returned at once, before the display-save debounce). Polled from Node instead, as
    // harness setTheme does (30 × 100 ms), and a change never saved fails here, not as a wrong Overview further on.
    const waitSaved = async (k, v) => {
      for (let t = 0; t < 30; t += 1) {
        if ((await saved(k)) === v) return
        await page.waitForTimeout(100)
      }
      const got = await saved(k)
      ctx.check(got === v, `display settings not saved: display.${k} is ${JSON.stringify(got)} 3 s after the change, not ${JSON.stringify(v)}`)
    }
    // the Overview's three charts: their varga and reference, the Moon ring, the Lagna-lord rule, and the captions
    const aids = () =>
      page.locator('.tab-panel:visible .view-overview').evaluate((ov) => ({
        figs: [...ov.querySelectorAll('figure.chart')].map((f) => ({
          varga: f.getAttribute('data-varga'),
          from: f.getAttribute('data-from'),
          ring: f.querySelectorAll('circle.cring').length,
          ll: f.querySelectorAll('line.ll').length,
        })),
        caps: ov.querySelectorAll('.cap').length,
      }))
    const say = (a) => `${a.figs.map((f) => `${f.varga}${f.from === 'moon' ? ' from the Moon' : ''}: ring ${f.ring}, rule ${f.ll}`).join('; ')}; captions ${a.caps}`
    const row = (k) => page.locator(`.view-settings [role="tabpanel"] .st-row[data-key="display.${k}"]`)
    const styleWas = await saved('chartStyle')
    await ctx.openTab('Overview')
    await ctx.setStyle('North')
    await page.waitForTimeout(300)
    try {
      const on = await aids()
      // the ring is a North chart's, and not the Candra Lagna chart's (its first house is the Moon's sign)
      ctx.check(
        on.figs.length === 3 && on.caps === 3 && on.figs.every((f) => f.ll >= 1) && on.figs.every((f) => f.ring === (f.from === 'moon' ? 0 : 1)),
        `with the chart aids on (the defaults), the North Overview draws the ring in the Rāśi and the third chart, a Lagna-lord rule in each, and three captions (${say(on)})`,
      )
      for (const [key, label, gone] of [
        ['chartAids.moonRing', 'Ring the Moon’s sign', (a) => a.figs.every((f) => f.ring === 0) && a.caps === on.caps && a.figs.every((f, i) => f.ll === on.figs[i]?.ll)],
        ['chartAids.lagnaLordUnderline', 'Underline the Lagna lord', (a) => a.figs.every((f) => f.ll === 0) && a.caps === on.caps && a.figs.every((f, i) => f.ring === on.figs[i]?.ring)],
        ['chartAids.caption', 'Chart captions', (a) => a.caps === 0 && a.figs.every((f, i) => f.ring === on.figs[i]?.ring && f.ll === on.figs[i]?.ll)],
      ]) {
        await ctx.openSettings()
        await tabs().getByRole('tab', { name: 'Appearance' }).click()
        const shownLabel = (await row(key).locator('.st-label').textContent())?.trim()
        await row(key).locator('input[type="checkbox"]').uncheck()
        await waitSaved(key, false)
        await ctx.toWorkspace()
        await page.waitForTimeout(300)
        const off = await aids()
        ctx.check(shownLabel === label && gone(off), `"${shownLabel}" off: only its mark goes from the Overview (${say(off)})`)
        await ctx.openSettings()
        await row(key).locator('.st-reset').click()
        await waitSaved(key, true)
      }
      await ctx.toWorkspace()
      await page.waitForTimeout(300)
      const back = await aids()
      ctx.check(say(back) === say(on), `each chart aid reset: the Overview draws them all again (${say(back)})`)

      // Overview varga: every varga but D1 (the sixteen and the eight others, D150 among them: 23), D9 first and the
      // default, named as the Vargas view names them; no Candra Lagna. Updated (IN-bhavesha §10, U8): then, last, the
      // Bhāveśa Web
      await ctx.openSettings()
      await tabs().getByRole('tab', { name: 'Display' }).click()
      const sel = row('ui.overviewSlot2').locator('select')
      const opts = await sel.evaluate((s) => [...s.options].map((o) => [o.value, o.text]))
      const vargaOpts = opts.slice(0, -1)
      ctx.check(
        vargaOpts.length === 23 &&
          vargaOpts[0]?.[0] === 'D9' &&
          vargaOpts[0]?.[1] === 'D9 Navāṃśa · default' &&
          !opts.some(([v]) => v === 'moon' || v === 'D1') &&
          vargaOpts.every(([v, t]) => t.startsWith(`${v} `)) &&
          opts.at(-1)?.join(' ') === 'bhavesha Bhāveśa Web',
        `"Overview varga" offers ${vargaOpts.length} vargas, D9 first and the default, none of them the Rāśi or the Candra Lagna (${opts.slice(0, 4).map(([, t]) => t).join(', ')} …), then “${opts.at(-1)?.[1]}”`,
      )
      await sel.selectOption('D10')
      await waitSaved('ui.overviewSlot2', 'D10')
      await ctx.toWorkspace()
      await page.waitForTimeout(300)
      const d10 = await aids()
      ctx.check(d10.figs[2]?.varga === 'D10', `"Overview varga" D10: the Overview's third chart is D10 (${d10.figs.map((f) => f.varga).join(', ')})`)
      await ctx.openSettings()
      await row('ui.overviewSlot2').locator('.st-reset').click()
      await waitSaved('ui.overviewSlot2', 'D9')
    } finally {
      await ctx.openSettings()
      for (const k of ['chartAids.moonRing', 'chartAids.lagnaLordUnderline', 'chartAids.caption', 'ui.overviewSlot2']) {
        await tabs()
          .getByRole('tab', { name: k.startsWith('ui.') ? 'Display' : 'Appearance' })
          .click()
        if (await row(k).locator('.st-reset').count()) await row(k).locator('.st-reset').click()
      }
      await ctx.toWorkspace()
      await ctx.setStyle(styleWas === 'north' ? 'North' : styleWas === 'east' ? 'East' : 'South')
      await ctx.openSettings()
    }
  })

  await ctx.step('Settings: 1440 / 1280, light and dark', async () => {
    // Cohesion round: the transit section is named as every other view names it, "Transit" (the route, the nav item,
    // the view bar), with its Sanskrit term as Gocara; and a section heading is a panel title (Inter 500 15/20, as
    // Strength's, Pañcāṅga's and Transit's are), not a 600 of its own, while its sub-headings keep 13/600.
    const names = await tabs().getByRole('tab').evaluateAll((ts) => ts.map((t) => t.textContent.trim()))
    await tabs().getByRole('tab', { name: 'Transit', exact: true }).click()
    const transit = await page.locator('.view-settings [role="tabpanel"] > .st-h').evaluate((h) => {
      const cs = getComputedStyle(h)
      return { text: h.textContent.trim(), face: `${cs.fontFamily.split(',')[0].replace(/"/g, '').trim()} ${cs.fontWeight} ${cs.fontSize}/${cs.lineHeight}` }
    })
    // Updated (QA coh-q1): the gloss in a sentence-case heading is lower case, as "Divisional charts (vargas)" and
    // "Matching (kuja doṣa, aṣṭakūṭa)" are: "Transit (gocara)"
    ctx.check(
      names.includes('Transit') && !names.some((n) => /\bTransits\b/.test(n)) && transit.text === 'Transit (gocara)' && transit.face === 'Inter 500 15px/20px',
      `the transit section is "Transit" / "Transit (gocara)", its heading Inter 500 15px/20px (tabs ${names.join(' | ')}; heading "${transit.text}" ${transit.face})`,
    )
    await tabs().getByRole('tab', { name: 'Display' }).click()
    const h3 = await page.locator('.view-settings [role="tabpanel"] .st-h3').first().evaluate((h) => {
      const cs = getComputedStyle(h)
      return `${cs.fontWeight} ${cs.fontSize}`
    })
    ctx.check(h3 === '600 13px', `a section's sub-heading keeps 13/600 (got ${h3})`)
    // The reset steps' notices ("… settings restored.") last 6 s; the reference shots are of the page, not of them.
    await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 15_000 })
    // Updated (U8a cf1): 1280 × 900, not 1280 × 800. The reference renders under design/final/shots/1280 are
    // 1280 × 900 (2560 × 1800 at 2x), so a 1280 × 800 shot could not be set beside them.
    for (const [w, h] of [
      [1440, 900],
      [1280, 900],
    ]) {
      await setWindow(ctx, w, h)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.waitForTimeout(300)
        await ctx.shot(`settings-${w}-${theme.replace('parchment-', '')}`)
        // S8: the rows that came with their readers, read in both themes at both widths: the chart aids (Appearance,
        // the section's top), "Typed dates" and "Overview varga" (their rows, scrolled into view). Wave 2A f2: and the
        // rows whose words this pass changed (strength §B11.1's joint change, the Daśā year's Disputed lines), each read
        // on the screen: a help line, typographic marks, no section sign, its Disputed lines in the options' order.
        for (const [tab, slug, key] of [
          ['Appearance', 'appearance', null],
          ['Names and formats', 'typed-dates', 'display.format.dateOrder'],
          ['Display', 'overview-varga', 'display.ui.overviewSlot2'],
          ['Strength', 'strength-moon', 'calc.strength.shadbala.paksha.moonMode'],
          ['Strength', 'strength-required', 'calc.strength.shadbala.required'],
          ['Daśā', 'dasha-year', 'calc.dasha.dasha.yearLength'],
          ['Daśā', 'dasha-chara-year', 'calc.dasha.chara.yearLength'],
          ['Matching', 'matching-gana', 'calc.matching.ashtakoota.ganaTable'],
          // land pass: its help's ISO dates, each kept on one line (settingsSearch `rangeRuns`)
          ['Calculation', 'india-historical', 'calc.core.time.indiaHistoricalWarning'],
        ]) {
          // (not exact: a tab's name ends ", has changed settings" while one differs, as Appearance's theme does here)
          await tabs().getByRole('tab', { name: tab }).click()
          await page.waitForTimeout(200)
          const r = key && page.locator(`.view-settings [role="tabpanel"] .st-row[data-key="${key}"]`)
          if (r) await r.scrollIntoViewIfNeeded()
          await ctx.shot(`settings-${slug}-${w}-${theme.replace('parchment-', '')}`, r || undefined)
          if (r && theme === 'parchment-light') {
            const tie = await r.evaluate(tiedCitations)
            ctx.check(
              tie.split.length === 0 && tie.loose.length === 0,
              `Settings ${tab} at ${w}, ${key.split('.').pop()}: each cited number stays on the line of the word before it (${tie.n} tied${tie.split.length ? `; split: ${tie.split.join(', ')}` : ''}${tie.loose.length ? `; untied: ${tie.loose.join(', ')}` : ''})`,
            )
            const iso = await r.evaluate(isoDatesWhole)
            if (iso.n > 0 || key === 'calc.core.time.indiaHistoricalWarning') {
              ctx.check(
                iso.split.length === 0 && (key !== 'calc.core.time.indiaHistoricalWarning' || iso.n === 4),
                `Settings ${tab} at ${w}, ${key.split('.').pop()}: each ISO date in the help is drawn on one line (${iso.n} dates${iso.split.length ? `; split: ${iso.split.join(', ')}` : ''})`,
              )
            }
          }
          if (r && key.startsWith('calc.') && w === 1440 && theme === 'parchment-light') {
            const row = await r.evaluate((el) => ({
              help: el.querySelector('.st-help')?.textContent.trim() ?? '',
              text: el.textContent,
              disp: [...el.querySelectorAll('ul.st-disp > li')].map((li) => li.textContent.trim()),
            }))
            const marks = row.text.match(/['"§]/g) ?? []
            ctx.check(
              /^[A-Z“(].*[.)]$/s.test(row.help) && marks.length === 0,
              `Settings ${tab}, ${key.split('.').pop()}: a help line in a sentence, typographic marks and no section sign on the screen (help "${row.help.slice(0, 90)}${row.help.length > 90 ? '…' : ''}"${marks.length ? `; found ${marks.join(' ')}` : ''})`,
            )
            if (key === 'calc.dasha.dasha.yearLength') {
              const opts = await r.locator('select option').evaluateAll((os) => os.map((o) => o.textContent.trim().replace(/ · default$/, '').replace(/ \(.*$/, '')))
              const lead = row.disp.map((d) => d.split(/[,:]/)[0])
              // each line leads with its option's name, in the options' order (the user's own Custom has no source).
              // Updated (Wave 2A close): every other option has its line (Sūrya Siddhānta had none, S8 "disputed chips
              // with sources"; it landed with E14's citation check), not only the true solar return
              const inOrder = lead.every((l, i) => i === 0 || opts.indexOf(l) > opts.indexOf(lead[i - 1])) && lead.every((l) => opts.includes(l))
              const missing = opts.filter((o) => o !== 'Custom' && !lead.includes(o))
              ctx.check(
                inOrder && missing.length === 0 && lead.length === opts.length - 1,
                `Daśā year length: one Disputed line per option but Custom, each leading with its option's name, in the options' order (${lead.join(' | ')}; options ${opts.join(' | ')}${missing.length ? `; no line for ${missing.join(', ')}` : ''})`,
              )
            }
            if (key === 'calc.dasha.chara.yearLength') {
              // Wave 2A close (QA): the same rule as the Daśā year length's list in the same section, default first; the
              // default "Same as the daśā year" stood last. Each line leads with its option's name, as the Daśā year
              // length's do (intake-13: the AIFAS line led with "Birth anniversaries", its option "Calendar years").
              const opts = await r.locator('select option').evaluateAll((os) => os.map((o) => o.textContent.trim().replace(/ · default$/, '').replace(/ \(.*$/, '')))
              const lead = row.disp.map((d) => d.split(/[,:(]/)[0].trim())
              const at = lead.map((l) => opts.indexOf(l))
              ctx.check(
                at.length === 3 && at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1])) && at[0] === 0,
                `Cara daśā year length: its Disputed lines in the options' order, the default first, each leading with its option's name, as the Daśā year length's (${lead.join(' | ')} at ${at.join(', ')})`,
              )
            }
            if (key === 'calc.strength.shadbala.required') {
              const label = await r.locator('.st-label').evaluate((l) => l.textContent.trim())
              ctx.check(label === 'Required Ṣaḍbala' && /Ṣaḍbala/.test(row.help), `Strength: the label writes Ṣaḍbala as its help does ("${label}")`)
            }
            if (key === 'calc.matching.ashtakoota.ganaTable') {
              // Wave 2A close (QA): the chosen option's note gave points as a bare trailing number ("… Deva bride 1")
              const chosen = await r.locator('.st-note').evaluate((p) => p.textContent.replace(/\s+/g, ' ').trim()).catch(() => '')
              ctx.check(chosen === 'Pītāmbarā cakra — 1 point for a Rākṣasa groom with a Deva bride', `Matching: the Gaṇa table's chosen option says its points as points ("${chosen}")`)
            }
          }
        }
        await page.locator('.workspace, .settings-route').first().evaluate((el) => el.scrollTo?.(0, 0))
        await tabs().getByRole('tab', { name: 'Display' }).click()
      }
      await ctx.verifyNoOverflow(`Settings ${w}`)
      await ctx.verifyNoClipping(`Settings ${w}`)
    }
    await ctx.setTheme('parchment-light')
    await setWindow(ctx, 1440, 900)
  })
}
