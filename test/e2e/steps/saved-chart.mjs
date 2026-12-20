/**
 * Saved charts (E17): a saved chart opened under other calculation settings says so in words, in the chart header's
 * banner above every section (read on Daśās, Vargas and the Overview), and keeps saying so after a reload. The notice names each setting as Settings does, with its saved and current values,
 * never a key path, a raw value or a glyph the bundled faces lack (lib/fonts.mjs NOT_IN_CMAP: Settings writes "UTC → JD
 * conversion", the notice "UTC to JD conversion"); the time note says how far the birth moment moved and why.
 *
 * Run after the golden path (it needs the saved chart of steps/new-chart.mjs) and before any step that installs a fake
 * clock, because it changes the calculation settings and reloads; it puts back the two settings it changed, as they
 * were before it ran, and checks the notice is gone. The settings it opens the chart under are chosen against the
 * chart's own snapshot, so they differ from it whatever the run before saved. The chart header mounts the saved-chart
 * chip (`.id-chips`): its popover, the hit targets, and "Apply this chart’s saved settings" with Undo. In every form of the identity row (1440 down to 200 % of a 1280 × 800 window) the chip says
 * what it counts and the profile's name and the ayanāṃśa's value are on the screen; at 200 %, light and dark, the chart with its chip keeps a
 * one-line identity row, a one-line banner with its disclosure, and half the window for the content.
 */
import { INPUT } from './new-chart.mjs'

const LAST_KEY = 'jyotish.ui.lastChartId.v1'
const LEAD = 'This chart was saved with other calculation settings and is shown with the current ones: '
/** The two ayanāṃśas this step moves between, by their Settings names. */
const AYANAMSA_NAMES = { LAHIRI: 'Lahiri', RAMAN: 'Raman' }

/** Saves a calculation-settings patch through the app's own channel (what Settings does) and reloads on `id`. */
async function reopenWith(ctx, id, calc) {
  const { page } = ctx
  await page.evaluate(
    async ({ id, calc, key }) => {
      const r = await window.jyotish.saveSettings({ calc })
      if (!r.ok) throw new Error(r.error.message)
      localStorage.setItem(key, id)
    },
    { id, calc, key: LAST_KEY },
  )
  await page.reload()
  await page.locator('.chart-header .chart-name', { hasText: INPUT.name }).waitFor()
  await page.waitForSelector('figure.chart[data-varga="D1"] svg')
}

/** The window's content size and zoom factor, kept (harness `ctx.setWindow`: read again after a pause, set again). */
const setWindow = (ctx, w, h, zoom = 1) => ctx.setWindow(w, h, zoom)

/**
 * The saved-chart chip as the identity row draws it (in page): the row's form, the chip's visible text, its tooltip,
 * whether its sign is the banner's warning triangle, and `says`: whether it says what it counts, in its visible words
 * (`Saved with other settings 2`) or, where the row leaves it only a sign and a count, in its tooltip under a sign
 * that is not the warning triangle. INT-R q2: in the narrowest row the chip was `⚠ 2`, with no tooltip, beside the
 * notes chip `ⓘ 4` and over a banner of warnings, and read as "two warnings".
 */
function savedChipState() {
  const row = document.querySelector('.idrow')
  const chip = [...(row?.querySelectorAll('.id-chips .hchip') ?? [])].find((b) => /^Saved with other settings/.test(b.getAttribute('aria-label') ?? ''))
  if (!row || !chip) return null
  // the drawn parts, each a word group of its own (the chip's flex gap spaces them: `Saved with other settings 2`)
  const seen = [...chip.childNodes]
    .map((n) => (n.nodeType === 3 ? n.textContent : n.getClientRects().length ? n.textContent : '').trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
  const title = chip.closest('[title]')?.getAttribute('title') ?? ''
  const glyph = chip.querySelector('svg path')?.getAttribute('d') ?? null
  const warn = document.querySelector('.wbanner > svg path')?.getAttribute('d') ?? null
  const warnSign = glyph !== null && glyph === warn
  return {
    form: [...row.classList].filter((c) => c !== 'idrow' && c !== 'chart-header').join(' ') || 'full',
    seen,
    title,
    warnSign,
    says: /\bsettings?\b/i.test(seen) || (/\bsettings?\b/i.test(title) && !warnSign),
  }
}

/** The ayanāṃśa and the UTC to JD conversion of a settings object, as a patch that sets them back. */
function patchOf(calc) {
  return { core: { ayanamsa: { mode: calc.core.ayanamsa.mode }, time: { jdConversion: calc.core.time.jdConversion } } }
}

export async function run(ctx) {
  const { page } = ctx
  let id = null
  let before = null
  let savedName = null
  let nowName = null
  const banner = () => page.locator('.wbanner li', { hasText: LEAD })
  const timeItem = () => page.locator('.wbanner li', { hasText: 'Resolved with the current settings' })
  const chipOf = () => page.locator('.chart-header .id-chips button.hchip', { hasText: 'Saved with other settings' })

  await ctx.step('saved chart under other settings: the notice in words, after a reload', async () => {
    const found = await page.evaluate(async (name) => {
      const list = await window.jyotish.listCharts()
      if (!list.ok) throw new Error(list.error.message)
      const id = list.value.find((c) => c.name === name)?.id ?? null
      if (id === null) return null
      const [file, settings] = await Promise.all([window.jyotish.loadChart(id), window.jyotish.getSettings()])
      if (!file.ok) throw new Error(file.error.message)
      if (!settings.ok) throw new Error(settings.error.message)
      return { id, saved: file.value.settings, calc: settings.value.calc }
    }, INPUT.name)
    if (!ctx.check(found !== null, `the saved chart "${INPUT.name}" is in the library`)) return
    const savedMode = found.saved.core.ayanamsa.mode
    if (!ctx.check(savedMode in AYANAMSA_NAMES, `the chart was saved with Lahiri or Raman (${savedMode})`)) return
    id = found.id
    before = patchOf(found.calc)
    const mode = savedMode === 'RAMAN' ? 'LAHIRI' : 'RAMAN'
    const jdConversion = found.saved.core.time.jdConversion === 'julday' ? 'utcToJd' : 'julday'
    savedName = AYANAMSA_NAMES[savedMode]
    nowName = AYANAMSA_NAMES[mode]
    await reopenWith(ctx, id, { core: { ayanamsa: { mode }, time: { jdConversion } } })
    await banner().waitFor()
    const text = (await banner().textContent()) ?? ''
    // Each setting with both values in words (model/saved.ts `settingChangeText`: the name alone only for a value with no
    // words). Updated (INT-R): the conversion was named alone; its two options now have Settings names ("Exact (with leap
    // seconds)", "Older (clock read as universal time)"), so the notice says both, as it does the ayanāṃśa's.
    const conv = /UTC to JD conversion \(saved “([^”]+)”, now “([^”]+)”\)/.exec(text)
    ctx.check(
      text.startsWith(`${LEAD}Ayanāṃśa (saved “${savedName}”, now “${nowName}”); UTC to JD conversion (saved “`) && text.endsWith('”).') && !!conv && conv[1] !== conv[2],
      `the notice names the ayanāṃśa and the conversion, each with both values: "${text}"`,
    )
    ctx.check(!/[→←≥≤]/.test(text), 'a setting named with → in Settings is named in words (no glyph outside the bundled faces)')
    ctx.check(!/\b[a-z]\w*\.[a-z]\w*\.\w+/.test(text) && !/\b(RAMAN|LAHIRI|julday|utcToJd|swe_\w+)\b/.test(text), 'no key path or raw value in the notice')
    const time = (await timeItem().textContent()) ?? ''
    ctx.check(
      /^Resolved with the current settings, the birth moment is (\d+(\.\d+)? s|(\d+ h )?\d+ min( \d+ s)?) (earlier|later) than the one saved with this chart, at the same offset \(UTC\+05:30\): the UTC to JD conversion differs\.$/.test(time),
      `the time note says how far the birth moment moved and why: "${time}"`,
    )
    ctx.check(!/[→←≥≤]/.test(time), 'the time note has no glyph outside the bundled faces')
    await ctx.verifyNoDevStrings('saved chart under other settings')
    await ctx.verifyFonts('saved chart under other settings')
    await ctx.verifyHitTargets('saved chart under other settings')
    await ctx.shot('saved-chart-other-settings')
  })

  // The banner is the chart header's (ChartHeader `WarningBanner`), one mount above every section: three sections show it
  // stays as the section changes.
  await ctx.step('saved chart under other settings: the notice stays on Daśās, Vargas and the Overview', async () => {
    if (id === null) return
    for (const label of ['Daśās', 'Vargas', 'Overview']) {
      await ctx.openTab(label)
      ctx.check(await banner().isVisible(), `the settings notice shows on ${label}`)
    }
  })

  // Added (INT-R q2): in every form of the identity row the saved-chart chip says what it counts (savedChipState), and
  // the profile's name is on the screen, in the calculation chip or in the status bar (the chip is its icon from the
  // `lean` row on, and the status bar then keeps the profile).
  await ctx.step('saved chart under other settings: in every row form the chip says what it counts and the profile shows', async () => {
    if (id === null) return
    await ctx.openTab('Overview')
    const seen = []
    try {
      for (const theme of ['parchment-light', 'parchment-dark']) {
        const t = theme.replace('parchment-', '')
        await ctx.setTheme(theme)
        for (const [w, z] of [
          [1440, 1],
          [1280, 1],
          [1280, 1280 / 1100],
          [1280, 1.5],
          [1280, 1.75],
          [1280, 2],
        ]) {
          await setWindow(ctx, w, 800, z)
          await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
          const c = await page.evaluate(savedChipState)
          const gw = await ctx.statusGiveWay()
          const at = `${w} px at ${Math.round(z * 100)} % ${t}`
          seen.push(`${at}: ${c?.form}`)
          ctx.check(
            !!c && c.says,
            `${at} (${c?.form} row): the saved-chart chip says what it counts (“${c?.seen}”${c?.title ? `, tooltip “${c.title}”` : ', no tooltip'}${c?.warnSign ? ', under the banner’s warning sign' : ''})`,
          )
          ctx.check(
            (gw.profile.header !== null || gw.profile.status !== null) && gw.prefix,
            `${at} (${c?.form} row): the profile's name is on the screen (${gw.profile.header !== null ? `chip “${gw.profile.header}”` : `status bar “${gw.profile.status}”`}; status bar order ${gw.order.join(', ')}, gave way: ${gw.out.join(', ') || 'nothing'})`,
          )
          // Added (INT-R q1): the `bare` row draws the ayanāṃśa chip as its name (`Raman`), and the bar let the ayanāṃśa
          // go before the vault state and the versions, so at 200 % its value was on no part of the screen.
          ctx.check(
            (gw.ayanamsa.header !== null || gw.ayanamsa.status !== null) && gw.prefix,
            `${at} (${c?.form} row): the chart's ayanāṃśa value is drawn on the screen (${gw.ayanamsa.said}; status bar order ${gw.order.join(', ')}, gave way: ${gw.out.join(', ') || 'nothing'})`,
          )
          // Added (INT-R q1): with the vault state gone the profile led the bar after a rule (`| Profile …`).
          ctx.check(
            !!gw.lead && !gw.lead.rule,
            `${at} (${c?.form} row): the status bar draws no rule before its first item (${gw.lead ? `${gw.lead.key}${gw.lead.rule ? ' AFTER A RULE' : ''}` : 'no item drawn'}; gave way: ${gw.out.join(', ') || 'nothing'})`,
          )
          if (z > 1) await ctx.shot(`saved-chart-form-${Math.round(z * 100)}-${t}`, 'window')
          else await ctx.shot(`saved-chart-form-${w}-${t}`)
        }
      }
    } finally {
      await setWindow(ctx, 1440, 900)
      await ctx.setTheme('parchment-light')
    }
    console.log(`    row forms seen: ${seen.join(' | ')}`)
  })

  // INT-R q1 (blocker): at 200 % a chart with the saved-chart chip could not fold its identity row, which stacked to
  // 115 px with every chip in full, and with a four-line banner and a two-row view bar left the content 20 of 400 px.
  // Now the row folds tighter (the chip its sign and count, its words in its accessible name), the chart header
  // scrolls with the content in a window under 600 CSS px high, and the banner is one line with its disclosure.
  await ctx.step('saved chart under other settings at 200 %: a one-line identity row, a one-line banner, half the window for the content', async () => {
    if (id === null) return
    await ctx.openTab('Overview')
    try {
      for (const theme of ['parchment-light', 'parchment-dark']) {
        const t = theme.replace('parchment-', '')
        await ctx.setTheme(theme)
        await setWindow(ctx, 1280, 800, 2)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        const f = await page.evaluate(() => {
          const row = document.querySelector('.idrow')
          const rr = row.getBoundingClientRect()
          const edge = rr.right - parseFloat(getComputedStyle(row).paddingRight) + 0.5
          const chip = [...row.querySelectorAll('.id-chips .hchip')].find((b) => /^Saved with other settings/.test(b.getAttribute('aria-label') ?? ''))
          const seen = (el) => [...el.childNodes].map((n) => (n.nodeType === 3 ? n.textContent : n.getClientRects().length ? n.textContent : '')).join('').replace(/\s+/g, ' ').trim()
          const ws = document.querySelector('.workspace')
          const b = document.querySelector('.wbanner')
          const lis = b ? [...b.querySelectorAll('.wb-list > li')] : []
          // The widths the one line needs: the name block, the Born disclosure (folded) and the chips, against the room.
          const wOf = (sel) => {
            const el = row.querySelector(sel)
            return el ? Math.round(el.getBoundingClientRect().width) : 0
          }
          return {
            cls: [...row.classList].filter((c) => c !== 'idrow' && c !== 'chart-header'),
            h: Math.round(rr.height),
            widths: `name ${wOf('.id-name')}, Born ${wOf('.id-disc')}, chips ${wOf('.id-chips')} in ${Math.round(row.clientWidth)}`,
            out: [...row.querySelectorAll('.hchip, .id-name, .id-disc')].filter((el) => el.getBoundingClientRect().right > edge).map((el) => el.textContent.replace(/\s+/g, ' ').slice(0, 24)),
            chip: chip ? { name: chip.getAttribute('aria-label'), seen: seen(chip), w: Math.round(chip.getBoundingClientRect().width) } : null,
            band: ws.clientHeight,
            vh: innerHeight,
            inFlow: ws.contains(document.querySelector('.chead')),
            banner: b ? { h: Math.round(b.getBoundingClientRect().height), n: lis.length, shown: lis.filter((li) => li.getClientRects().length).length, more: b.querySelector('.wb-more')?.textContent.trim() ?? null } : null,
          }
        })
        ctx.check(
          f.cls.includes('folded') && f.cls.includes('tight') && f.h <= 45 && f.out.length === 0,
          `200 % ${t}: the identity row folds tight to one ${f.h} px line, nothing past its edge (${f.cls.join(' ')}; ${f.widths}${f.out.length ? `; past the edge: ${f.out.join(', ')}` : ''})`,
        )
        // Updated (INT-R q2): this asked for the chip's sign and count alone (`⚠ 2`), which beside `ⓘ 4` and over a
        // banner of warnings reads as "two warnings". The requirement is that it says what it counts: its words, or a
        // tooltip naming the settings under a sign other than the warning triangle (savedChipState).
        const sc = await page.evaluate(savedChipState)
        ctx.check(
          !!f.chip && f.chip.name === 'Saved with other settings: 2 settings' && !!sc && sc.says,
          `200 % ${t}: the saved-chart chip (“${f.chip?.seen}”, ${f.chip?.w} px, named “${f.chip?.name}”) says what it counts${sc?.title ? ` (tooltip “${sc.title}”)` : ' (no tooltip)'}${sc?.warnSign ? ', under the banner’s warning sign' : ''}`,
        )
        ctx.check(
          !!f.banner && f.banner.h <= 40 && f.banner.shown === 1 && f.banner.more === `${f.banner.n - 1} more`,
          `200 % ${t}: the banner is one line (${f.banner?.h} px) with the disclosure “${f.banner?.more}” for the other ${(f.banner?.n ?? 1) - 1}`,
        )
        ctx.check(f.inFlow && f.band >= f.vh / 2, `200 % ${t}: the chart header scrolls with the content, whose band is ${f.band} of ${f.vh} px (at least half the window)`)
        // Added (INT-R q1): the row's ayanāṃśa chip is its name here (`Raman`); its value is in the status bar.
        const gw = await ctx.statusGiveWay()
        ctx.check(
          (gw.ayanamsa.header !== null || gw.ayanamsa.status !== null) && (gw.profile.header !== null || gw.profile.status !== null) && gw.prefix,
          `200 % ${t}: the chart's ayanāṃśa value and the profile's name are drawn on the screen (${gw.ayanamsa.said}; profile ${gw.profile.header !== null ? `chip “${gw.profile.header}”` : `status bar “${gw.profile.status}”`}; gave way: ${gw.out.join(', ') || 'nothing'})`,
        )
        // Added (INT-R q1): the life ribbon (about 98 px here) folded all ten MDs into one `+10`, the running MD an outlined
        // box with no key. It keeps its own key, on the outlined segment (its centre inside the outline), and the texts
        // keep 2.5 px apart (less 0.1 px for x drawn to 0.1 px).
        const rib = await page.evaluate(() => {
          const svg = document.querySelector('.tb-ribbon svg')
          const o = svg?.querySelector('.cur-o')?.getBBox() ?? null
          const key = svg?.querySelector('g:not(.seg-more) > text.seg-t.cur') ?? null
          const texts = [...(svg?.querySelectorAll('text.seg-t') ?? [])].sort((a, b) => a.getBBox().x - b.getBBox().x)
          const boxes = texts.map((x) => x.getBBox()).sort((a, b) => a.x - b.x)
          const gaps = boxes.slice(1).map((b, i) => b.x - (boxes[i].x + boxes[i].width))
          const kb = key?.getBBox() ?? null
          return {
            w: Math.round(Number(svg?.getAttribute('width') ?? 0)),
            all: texts.map((x) => x.lastChild?.textContent ?? '').join(' · '),
            cur: key?.lastChild?.textContent ?? null,
            centre: o && kb ? Math.round((kb.x + kb.width / 2 - (o.x + o.width / 2)) * 10) / 10 : null,
            half: o ? Math.round((o.width / 2) * 10) / 10 : null,
            minGap: gaps.length ? Math.round(Math.min(...gaps) * 10) / 10 : null,
          }
        })
        ctx.check(
          rib.cur !== null && rib.centre !== null && rib.half !== null && Math.abs(rib.centre) <= rib.half && (rib.minGap === null || rib.minGap >= 2.4),
          `200 % ${t}: the ${rib.w} px life ribbon names the running MD with its own key (${rib.all}; the key's centre ${rib.centre} px off the outline's, whose half-width is ${rib.half} px; texts ≥ ${rib.minGap} px apart)`,
        )
        await ctx.verifyNoOverflow(`saved chart at 200 % ${t}`)
        await ctx.shot(`saved-chart-zoom-200-${t}`, 'window')
        await page.locator('.wbanner .wb-more').click()
        await page.waitForTimeout(200)
        const open = await page.evaluate(() => {
          const lis = [...document.querySelectorAll('.wbanner .wb-list > li')]
          return { n: lis.length, shown: lis.filter((li) => li.getClientRects().length).length, cut: lis.filter((li) => li.scrollWidth > li.clientWidth + 1).length, more: document.querySelector('.wbanner .wb-more')?.getAttribute('aria-expanded') }
        })
        ctx.check(open.shown === open.n && open.cut === 0 && open.more === 'true', `200 % ${t}: the disclosure shows all ${open.n} warnings whole`)
        await ctx.shot(`saved-chart-zoom-200-banner-open-${t}`, 'window')
        await page.locator('.wbanner .wb-more').click()
        await page.waitForTimeout(150)
        if (t === 'light') {
          // IAST (the reference display) writes the lagna with its Devanagari gloss, about 45 px more: the tight row
          // lets the gloss go (it names the sign the line already names) and stays one line.
          const modes = page.getByRole('radiogroup', { name: 'Label language' })
          let mode0 = 'English'
          for (const m of ['English', 'IAST', 'देवनागरी']) if (await modes.getByRole('radio', { name: m, exact: true }).isChecked()) mode0 = m
          await ctx.setMode('IAST')
          await page.waitForTimeout(600) // a new text starts the row's measuring again from its widest form
          const g = await page.evaluate(() => {
            const row = document.querySelector('.idrow')
            const rr = row.getBoundingClientRect()
            const edge = rr.right - parseFloat(getComputedStyle(row).paddingRight) + 0.5
            const sub = row.querySelector('.id-name .sub')
            // the drawn words alone: a text under a screen reader's words (`.visually-hidden`, a 1 × 1 clipped box that
            // still has a client rect) is not on screen, so the message never quotes the spoken degrees
            const walk = document.createTreeWalker(sub, NodeFilter.SHOW_TEXT)
            let seen = ''
            for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.parentElement.getClientRects().length && !n.parentElement.closest('.visually-hidden')) seen += n.textContent
            const gloss = sub.querySelector('.gloss')
            return {
              cls: [...row.classList].filter((c) => c !== 'idrow' && c !== 'chart-header'),
              h: Math.round(rr.height),
              out: [...row.querySelectorAll('.hchip, .id-name, .id-disc')].filter((el) => el.getBoundingClientRect().right > edge).length,
              gloss: gloss ? gloss.getClientRects().length > 0 : null,
              sub: seen.replace(/\s+/g, ' ').trim(),
            }
          })
          ctx.check(
            g.cls.includes('tight') && g.h <= 45 && g.out === 0 && g.gloss === false && /^Lagna \S+ \d/.test(g.sub),
            `200 % IAST: the identity row folds tight to one ${g.h} px line, nothing past its edge, the sub line without its Devanagari gloss (“${g.sub}”; ${g.cls.join(' ')})`,
          )
          await ctx.shot('saved-chart-zoom-200-iast', 'window')
          await ctx.setMode(mode0)
        }
        await setWindow(ctx, 1440, 900)
      }
    } finally {
      await setWindow(ctx, 1440, 900)
      await ctx.setTheme('parchment-light')
    }
  })

  await ctx.step('saved chart chip: popover, apply with Undo', async () => {
    if (id === null) return
    const chip = chipOf()
    if (!ctx.check((await chip.count()) === 1, 'the chart header mounts the saved-chart chip')) return
    ctx.check((await chip.getAttribute('aria-label')) === 'Saved with other settings: 2 settings', `the chip counts the settings (${await chip.getAttribute('aria-label')})`)
    await chip.click()
    const pop = page.getByRole('dialog', { name: 'Saved with other settings' })
    await pop.waitFor()
    const items = await pop.locator('.pop-list li').allTextContents()
    ctx.check(
      items.includes(`Ayanāṃśa (saved “${savedName}”, now “${nowName}”)`) && items.some((i) => /^UTC to JD conversion \(saved “[^”]+”, now “[^”]+”\)$/.test(i)),
      `the popover lists each difference: ${JSON.stringify(items)}`,
    )
    // Added (INT-R w2a f2): the chip says `2` and the popover showed three bullets, the time note styled as a third
    // setting. The bullets are exactly the counted settings; the note follows the list, unbulleted, under a rule.
    const note = await pop.evaluate((p) => {
      const n = p.querySelector('.pop-note')
      const ul = p.querySelector('.pop-list')
      if (!n) return null
      const cs = getComputedStyle(n)
      return {
        text: n.textContent.replace(/\s+/g, ' ').trim(),
        tag: n.tagName,
        inList: !!n.closest('ul, ol'),
        after: !!ul && (ul.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
        rule: parseFloat(cs.borderTopWidth) >= 1 && cs.borderTopStyle === 'solid',
        marker: cs.display === 'list-item',
      }
    })
    ctx.check(
      items.length === 2 && !!note && note.tag === 'P' && !note.inList && note.after && note.rule && !note.marker && /birth moment/.test(note.text),
      `the popover's bullets are the 2 counted settings (${items.length}), and the birth moment's note follows them unbulleted under a rule (“${note?.text.slice(0, 80) ?? 'no note'}…”)`,
    )
    const buttons = await pop.locator('.menu button.menu-i').allTextContents()
    ctx.check(buttons[0] === 'Apply this chart’s saved settings', `“Apply this chart’s saved settings” comes first: ${JSON.stringify(buttons)}`)
    await ctx.verifyNoDevStrings('saved chart chip')
    await ctx.verifyFonts('saved chart chip')
    await ctx.verifyHitTargets('saved chart chip')
    await ctx.shot('saved-chart-chip')
    await page.keyboard.press('Escape')
    await pop.waitFor({ state: 'detached' })
    ctx.check(await chip.evaluate((el) => el === document.activeElement), 'Esc closes the popover and focus returns to the chip')
    // Added (INT-R w2a f2): the popover in the dark theme too (the note's rule and its secondary text).
    {
      const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
      try {
        await ctx.setTheme('parchment-dark')
        await chipOf().click()
        await pop.waitFor()
        await ctx.shot('saved-chart-chip-dark')
        await page.keyboard.press('Escape')
        await pop.waitFor({ state: 'detached' })
      } finally {
        await ctx.setTheme(theme0)
      }
    }
    await chip.click()
    await pop.getByRole('button', { name: 'Apply this chart’s saved settings' }).click()
    await banner().waitFor({ state: 'detached' })
    ctx.check((await chipOf().count()) === 0, 'after applying the saved settings the chip and the notice are gone')
    const toast = page.locator('.toast', { hasText: 'Applied the settings saved with' })
    await toast.waitFor()
    ctx.check(((await toast.textContent()) ?? '').includes('(2 settings); they now apply to every chart.'), 'the toast says how many settings now apply to every chart')
    await toast.getByRole('button', { name: 'Undo' }).click()
    await banner().waitFor()
    ctx.check(await chipOf().isVisible(), 'Undo brings back the settings in use, and the chip with them')
  })

  await ctx.step('saved chart: with the settings of before back, no notice', async () => {
    if (id === null || before === null) return
    await reopenWith(ctx, id, before)
    const after = await page.evaluate(async () => {
      const r = await window.jyotish.getSettings()
      if (!r.ok) throw new Error(r.error.message)
      return r.value.calc
    })
    ctx.check(JSON.stringify(patchOf(after)) === JSON.stringify(before), `the ayanāṃśa and the UTC to JD conversion are as before this step (${JSON.stringify(patchOf(after))})`)
    ctx.check((await banner().count()) === 0 && (await timeItem().count()) === 0, 'the saved chart opens with no saved-settings or birth-moment notice')
  })
}
