/**
 * Shell (U1b; plan-final W0-U1b, PR U1 steps/shell.mjs). Runs after the DST step, so the golden path's Chennai chart and
 * the DST ambiguity chart are open, the DST chart, which carries a `warning`-tier engine warning, showing; in a full run
 * the library step's cleared new person is open between them (without the library step, the tab-state step opens a third
 * chart tab of its own; it and the identity-row step put the tabs, the library and the tab's instant back in a
 * `finally`, so a failure does not leak into the steps after). In order:
 * - window chrome (D25): the traffic lights sit where window.ts puts them, centred on the 44 px toolbar, over an empty
 *   `.traffic-space`; the toolbar's empty space drags the window and every control in it is no-drag;
 * - I8: no shell text that may be cut short is clipped vertically unless its line box is ≥ 1.35 × its font size;
 * - the status bar names the runtime's tzdata and the ayanāṃśa in words; its items and the time bar's chain fill
 *   their bar's height (the separators run edge to edge); every degree value in the header and status bar is read as
 *   words (`16 degrees 20 minutes`), its °′″ glyphs hidden from assistive technology;
 * - the Born line reads `Sun 2021-11-07 · 01:30:00 EST · UTC−05:00 · Śanivāra, before sunrise`;
 * - a `warning` chart warning shows as a banner (D22) in words (wall time, offset used, the other reading; no machine
 *   instants), dismissible for the session; dismissing it from the keyboard leaves focus on the chart name;
 * - ⌘K opens the palette, filters (underlined match, the underline painted inside the row: nothing clips it),
 *   previews a view by its blurb and a chart by a picture hidden from assistive technology, `>` keeps only commands,
 *   ⌘↵ runs and stays open, Esc closes and returns focus; a dialog opened from the palette (Help → Keyboard
 *   shortcuts) returns focus to the palette's opener; every row header of the shortcuts sheet names its keys;
 * - digits 1–8 switch sections, each the design's fixed slot (Yogas 6, Jaimini 7, Pañcāṅga 8; 9, Notes, is omitted
 *   and inert), focus the section's panel, and mark
 *   `tab:<id>`; at 1280×720, from scrolled sections, each section comes back at the offset it was left at and the
 *   focused panel always lies in the content region; with single-key shortcuts turned off from the palette (D29)
 *   digits and ? are inert, no plain-key chord is advertised (Help included), and chords still work;
 * - chart tabs carry the 16 px Moon porthole (engine phase; the lit fraction in the tab's description) and keep their
 *   own section and view state (a Pañcāṅga date, a Daśā expansion) across ⌘1 / ⌘n; a switch from focus in the content
 *   leaves focus on the chart name, not the body; × and Delete close tabs (Delete acts on the focused tab and hands
 *   focus to the tab that then shows); closing a tab under a new-chart intake keeps the form and what was typed in
 *   it; the tablist keeps one tab stop; Esc in a field stays in the field, Esc elsewhere asks "Discard changes to …?"
 *   when the form holds input (Keep editing keeps it);
 * - a chart tab shown again from Home paints its settled layout from its first frame (U1, SCOPE C147, C148): the
 *   sample chart's tab, reopened by a reload, on every section, and Transit also scrolled to its Saturn panel, at
 *   1440 × 900 and 1280 × 900, every box the content region shows lies within 1 px of where it settles in the first
 *   two frames, and the status bar draws the items it settles with, which at 1280 give way to `+n` on the chart and
 *   not on Home;
 * - the inspector is docked (320 px) at 1280 CSS px and up by default; ⌥⌘I hides it and the view bar then offers the
 *   toggle back; the time bar's → / ← focus the next / previous daśā change in it and announce it; Clear (Return)
 *   leaves focus in the inspector, not the body; the chain is a group read with elapsed shares; the focused period
 *   follows an ayanāṃśa change (re-resolved by its path) and comes back to the same dates when it is undone;
 * - the identity row measures again when the content changes: a long-named chart shown after a short one at 1280
 *   stacks instead of running past the window edge;
 * - window fit: at 1440×900, 1440×800 and 1280×720 only the content scrolls; no sideways scroll at 1280, 1440, 1728;
 *   zoomed below 1280 CSS px (1164, 1100, and 150 % / 200 % of a 1280×800 window) the identity row keeps one line,
 *   folding Born / Place behind a disclosure (or stacks) without cutting text, and the disclosure shows each value one
 *   column gap after its label; under 600 CSS px of height the chart header scrolls with the content and the banner
 *   is one line with an `n more` disclosure, so the content keeps at least half the window's height; the view bar wraps, the 24-month ticks never overprint, the status bar drops whole items behind
 *   "+n", and the inspector is a drawer: focus moves into it, the content it covers is inert, Esc closes it and
 *   returns focus;
 * - D21: a second app instance started on an epoch-0 settings file shows the changed-defaults notice once, in words
 *   (no camelCase or ALL_CAPS identifier); Keep current records it and a relaunch shows nothing;
 * - BUNDLED_FAMILY (lib/fonts.mjs) takes only the bundled families' exact names;
 * - W18: under Devanagari labels an unknown birth time's dotted varies rules (the header's and Home's `लग्न varies`, the
 *   palette preview's facts line and its positions, Saturn's `सिं` among them) run whole in one pattern from the first
 *   letter to the last, clear of the matras, one depth per line, inside their line's box, at 1440 and 1280, light and
 *   dark, and the header's at the View menu's 109.5 % and 120 %; the birth date's nakṣatras (`धनिष्ठा or शतभिषज्`) are a
 *   stated day-range, plain on every surface. The shared rule over Devanagari is proven on a fixture in the app's own
 *   sheets: inline `.vy[lang=sa-Deva]` marks of वृश्चिक, कुम्भ, तुला, मृगशिरा, बु, कुं and शतभिषज् (its ् a halant), a mark of
 *   Devanagari fragments (`राज सूर्य–मङ्गल`) and Latin marks, each whole in one pattern, clear of the matras and inside its
 *   line at 1440 and 1280, light and dark, and at the View menu's 109.5 % and 120 % (`--dpx` follows devicePixelRatio,
 *   the tile is whole device pixels, every dot and gap one width) (lib/varies.mjs reads them from device pixels);
 * - W16/W18 on a state tag: base.css's one `.tag.vy` rule greys and dots a marked tag's code whole, clear of its letters
 *   and inside its frame, its frame level with a certain tag's beside it, in both box models the views give their tags
 *   (lib/varies.mjs `tagMarks`, `readTagRule`).
 * A dark cold start without a light frame is checked by steps/theme-boot.mjs (both directions).
 */
import { _electron as electron } from 'playwright'
import { copyFileSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BUNDLED_FAMILY } from '../lib/fonts.mjs'
import { readRule, readTagRule, ruleFaults, ruleSaid, tagMarks, tagRuleFaults, tagRuleSaid, varyMarks } from '../lib/varies.mjs'

/**
 * The life ribbon's drawn keys and marks (`+n` or `•`, each with the number of MDs its tooltip names), how many MDs it
 * draws (`segs`) and how many of them a key or a mark accounts for (`shown`), and the least gap between two
 * neighbouring texts: the layout keeps 2.5 px (a text ends 0.5 px inside its segment, the next starts 2 px into its
 * own), less up to 0.1 px for x drawn to 0.1 px.
 */
function ribbonLabels() {
  const keys = [...document.querySelectorAll('.tb-ribbon g:not(.seg-more) > text.seg-t')]
  const marks = [...document.querySelectorAll('.tb-ribbon .seg-more > text')]
  const boxes = [...keys, ...marks].map((t) => t.getBBox()).sort((a, b) => a.x - b.x)
  const gaps = boxes.slice(1).map((b, i) => b.x - (boxes[i].x + boxes[i].width))
  const lines = (t) => (t.querySelector('title')?.textContent ?? '').split('\n')
  const named = (t) => lines(t).length
  return {
    keys: keys.map((t) => t.lastChild?.textContent ?? ''),
    // each mark's members by the lords its tooltip names (`Moon MD · …`)
    marks: marks.map((t) => ({ text: t.lastChild?.textContent ?? '', named: named(t), lords: lines(t).map((l) => l.split(' MD')[0]) })),
    segs: document.querySelectorAll('.tb-ribbon rect:is(.seg-a, .seg-b):not(.pin-ko)').length,
    shown: keys.length + marks.reduce((n, t) => n + named(t), 0),
    minGap: gaps.length ? Math.round(Math.min(...gaps) * 10) / 10 : null,
    fs: keys[0]?.style.fontSize ?? '',
    // Added (INT-R q1): the running MD (outlined in the accent) and its own key, which it keeps at every zoom.
    curBox: !!document.querySelector('.tb-ribbon .cur-o'),
    cur: document.querySelector('.tb-ribbon g:not(.seg-more) > text.seg-t.cur')?.lastChild?.textContent ?? null,
  }
}

/**
 * In the page: every Overview r2 caption shown (U2 §1 `caption`), its rung (`data-fit`), the rung its room calls for
 * (`want`: the whole line where it fits, else with a degree the line without it, else the tight separators), what each
 * needs (the line set apart in its row, unwrapped and out of sight, from its first letter to its last fact, separators
 * untightened), whether its drawn line passes its box (`cut`: the ellipsis shows once it passes by any fraction), and its
 * words as drawn, as spoken and as titled.
 */
function overviewCaptions() {
  const facts = (el) => [...el.children].filter((x) => !x.classList.contains('visually-hidden'))
  const drawnBox = (el) => {
    const r = document.createRange()
    r.setStart(el, 0)
    r.setEndAfter(facts(el).at(-1))
    return r.getBoundingClientRect()
  }
  const norm = (t) => (t ?? '').replace(/\s+/g, ' ').trim()
  return [...document.querySelectorAll('.tab-panel .view-overview figure.chart .chart-h .r2 .cap')]
    .filter((c) => c.getClientRects().length > 0)
    .map((c) => {
      const row = c.parentElement
      const needAt = (rung) => {
        const k = c.cloneNode(true)
        k.classList.remove('tight')
        k.removeAttribute('title')
        if (rung === 0) for (const x of k.querySelectorAll('.lg .visually-hidden')) x.replaceWith(document.createTextNode(x.textContent ?? ''))
        Object.assign(k.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'nowrap', overflow: 'visible', width: 'auto', left: '0', top: '0' })
        row.append(k)
        const w = drawnBox(k).width
        k.remove()
        return w
      }
      const room = row.getBoundingClientRect().right - c.getBoundingClientRect().left
      const deg = !!c.querySelector('.lg .visually-hidden') || /°/.test(c.querySelector('.lg')?.textContent ?? '')
      const need0 = needAt(0)
      const need1 = deg ? needAt(1) : need0
      const want = need0 <= room + 0.01 ? 0 : deg && need1 <= room + 0.01 ? 1 : 2
      // the words as drawn (the visually hidden runs, a degree out of sight and the varies words, left out) and as spoken
      const drawn = c.cloneNode(true)
      for (const x of drawn.querySelectorAll('.visually-hidden')) x.remove()
      for (const x of drawn.querySelectorAll('.sep')) x.textContent = ' · '
      const all = c.cloneNode(true)
      for (const x of all.querySelectorAll('.sep')) x.textContent = ' · '
      for (const x of all.querySelectorAll('.visually-hidden')) if (/varies with birth time/.test(x.textContent ?? '')) x.remove()
      const box = c.getBoundingClientRect()
      return {
        id: c.closest('figure.chart')?.getAttribute('data-chart-id') ?? '?',
        fit: Number(c.getAttribute('data-fit')),
        want,
        tight: c.classList.contains('tight'),
        drawn: norm(drawn.textContent),
        said: norm(all.textContent),
        title: c.getAttribute('title'),
        room,
        need0,
        need1,
        box: box.width,
        cut: c.scrollWidth > c.clientWidth || drawnBox(c).right > box.right + 0.01,
      }
    })
}

/** What is wrong with one `overviewCaptions` caption: cut, off the lowest rung its room allows, its class, its words. */
function captionFaults(c) {
  const out = []
  if (c.cut) out.push(`cut in ${c.box.toFixed(2)} px`)
  if (c.fit !== c.want) out.push(`rung ${c.fit} where ${c.want} fits (rung 0 ${c.need0.toFixed(2)}, rung 1 ${c.need1.toFixed(2)} in ${c.room.toFixed(2)})`)
  if (c.tight !== (c.fit === 2)) out.push(`tight ${c.tight} on rung ${c.fit}`)
  if (c.fit > 0 && c.title !== c.said) out.push(`title “${c.title}” for “${c.said}”`)
  if (c.fit === 0 && (c.title !== null || c.drawn !== c.said)) out.push(`whole, yet titled “${c.title}” or drawn “${c.drawn}” for “${c.said}”`)
  return out
}

async function setWindow(ctx, w, h, zoom = 1) {
  const { app, page } = ctx
  await app.evaluate(
    ({ BrowserWindow }, [cw, ch, z]) => {
      const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
      win.setContentSize(cw, ch)
      win.webContents.setZoomFactor(z)
    },
    [w, h, zoom],
  )
  const want = { w: w / zoom, h: h / zoom }
  await page.waitForFunction(({ w: ww, h: hh }) => Math.abs(innerWidth - ww) < 1.5 && Math.abs(innerHeight - hh) < 1.5, want, { timeout: 5_000 }).catch(() => undefined)
  await page.waitForTimeout(300)
  return page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
}

/**
 * U3 §3.1 (one line): the inspector hero's From Sun line reads `from the Sun` exactly where the whole line fits the
 * hero's text column, and `from Sun` only where it does not. Jupiter is focused (its Grahas row) on the Overview shown,
 * its line read once landed, and at each window size the rung is checked against the layout's own figures, measured in
 * the page as the Inspector's `useSunShort` measures them: the whole line (a clone of it with `from the Sun`, unwrapped,
 * its range's letter-spacing kept) against the room from the column's left edge to the hero's right. Review 1 of the
 * shell's Port-C lane: the overview step's check accepted either form at any width, so a rung that always shortened, or
 * never did, passed. Returns the forms read, so a caller can say which branches its cases took.
 */
async function sunRung(ctx, where) {
  const { page } = ctx
  const forms = []
  const btn = page.locator('.tab-panel:visible .view-overview button.row-btn[data-graha="Ju"]')
  // the focus the caller had, put back after (the later checks read the inspector's empty state)
  const pressed0 = (await btn.getAttribute('aria-pressed')) === 'true'
  for (const [w, h] of [
    [1440, 900],
    [1280, 800],
  ]) {
    await setWindow(ctx, w, h)
    if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click()
    const line = page.locator('aside.inspector .hero .pos-sub[data-sub="sun"]')
    await line.waitFor()
    await page.waitForFunction(() => {
      const l = document.querySelector('aside.inspector .hero .pos-sub[data-sub="sun"]')
      return !!l && !l.querySelector('[data-day="computing"]') && / from (the )?Sun/.test(l.textContent ?? '')
    })
    await page.evaluate(() => document.fonts.ready)
    const r = await page.evaluate(() => {
      const hero = document.querySelector('aside.inspector .hero')
      const l = hero.querySelector('.pos-sub[data-sub="sun"]')
      const col = l.parentElement
      const room = hero.getBoundingClientRect().right - col.getBoundingClientRect().left
      const text = (l.textContent ?? '').replace(/\s+/g, ' ').trim()
      const shown = / from the Sun/.test(text) ? 'from the Sun' : / from Sun/.test(text) ? 'from Sun' : null
      // the whole line: a clone in the same column, `from the Sun` in place of the shortened words, unwrapped
      const c = l.cloneNode(true)
      const walk = document.createTreeWalker(c, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.data === 'from Sun') n.data = 'from the Sun'
      c.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
      col.appendChild(c)
      const range = document.createRange()
      range.selectNodeContents(c)
      const whole = range.getBoundingClientRect().width
      c.remove()
      const lines = Math.round(l.getBoundingClientRect().height / parseFloat(getComputedStyle(l).lineHeight))
      return { text, shown, room, whole, lines, heroW: hero.getBoundingClientRect().width }
    })
    const want = r.whole <= r.room ? 'from the Sun' : 'from Sun'
    forms.push(r.shown)
    ctx.check(
      r.shown === want && r.lines === 1,
      `${where} at ${w}, Ju focused: the From Sun line reads “${want}” as the whole line ${r.whole <= r.room ? 'fits' : 'does not fit'} the hero's text column (whole ${r.whole.toFixed(2)} px, room ${r.room.toFixed(2)} px in a ${r.heroW.toFixed(1)} px hero), on one line: “${r.text}”, ${r.lines} line(s)`,
    )
  }
  await setWindow(ctx, 1440, 900)
  // a row's button toggles its graha's focus
  if (!pressed0) {
    await btn.click()
    await page.waitForFunction(() => document.querySelector('aside.inspector .ins-h .v')?.textContent !== 'Graha')
  }
  return forms
}

/** In the page: the rows of the shell grid and who scrolls. */
function shellFit() {
  const box = (sel) => {
    const el = document.querySelector(sel)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { top: Math.round(r.top * 100) / 100, bottom: Math.round(r.bottom * 100) / 100, h: Math.round(r.height * 100) / 100, w: Math.round(r.width * 100) / 100 }
  }
  const de = document.documentElement
  const ws = document.querySelector('.workspace')
  const scrollers = [...document.querySelectorAll('body *')]
    .filter((el) => {
      const cs = getComputedStyle(el)
      return el.getClientRects().length && /(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1 && !el.closest('.workspace, .inspector, .dialog, .palette')
    })
    .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`)
  return {
    vw: innerWidth,
    vh: innerHeight,
    docX: de.scrollWidth - de.clientWidth,
    docY: de.scrollHeight - de.clientHeight,
    toolbar: box('.app-toolbar'),
    viewbar: box('.viewbar'),
    timebar: box('.timebar'),
    status: box('.status-bar'),
    workspace: { scrollable: ws ? ws.scrollHeight > ws.clientHeight : false, client: ws?.clientHeight ?? 0, scroll: ws?.scrollHeight ?? 0 },
    otherScrollers: scrollers,
  }
}

/** In the page: the text of `sel` as the eye reads it (without the words that stand in for glyphs, `.sr-text`). */
function seenText(sel) {
  const el = document.querySelector(sel)
  if (!el) return ''
  const c = el.cloneNode(true)
  for (const n of c.querySelectorAll('.sr-text')) n.remove()
  return (c.textContent ?? '').replace(/\s+/g, ' ')
}

/**
 * In the page: degree glyphs a screen reader would read under `sel` (°′″ in a text node outside `aria-hidden`), and the
 * spoken stand-ins (`.sr-text` saying "degrees"), each with the glyph text it replaces.
 */
function degreeSpeech(sel) {
  const loud = []
  const said = []
  for (const root of document.querySelectorAll(sel)) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (/[°′″]/.test(n.textContent) && !n.parentElement.closest('[aria-hidden="true"]') && n.parentElement.getClientRects().length) loud.push(n.textContent.trim())
    }
    for (const sr of root.querySelectorAll('.sr-text')) {
      if (/degree/.test(sr.textContent)) said.push({ said: sr.textContent, seen: sr.previousElementSibling?.textContent ?? '', hidden: sr.previousElementSibling?.getAttribute('aria-hidden') === 'true' })
    }
  }
  return { loud, said }
}

/**
 * In the page (DESIGN I8): every visible element under `sel` that cuts its text short (an ellipsis, or nowrap with a
 * clip) either clips sideways only (overflow-y visible) or has a line box ≥ 1.35 × its font size, so no mark above an
 * IAST capital, no descender and no underline is shaved off.
 */
function clippedLines(sel) {
  const bad = []
  let n = 0
  // Updated (INT-R w2a f3): a text drawn nowhere cannot be cut short on screen. The check skipped only the class
  // `.visually-hidden`, so a copy-only text hidden by the same pattern under its own class (PanchangaBlock's `.copy-sep`
  // separators: aria-hidden, a 1 × 1 box clipped to nothing) read as a visible line clipped vertically. The rule is now
  // the pattern itself, on the element or an ancestor: a zero clip rectangle or a fully inset clip path (base.css
  // `.visually-hidden` is one such); a text box merely squeezed to 1 px, with no clip, is still judged.
  const ZERO_CLIP = /^rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)$/
  const undrawn = (el) => {
    for (let a = el; a; a = a.parentElement) {
      const s = getComputedStyle(a)
      if (((s.position === 'absolute' || s.position === 'fixed') && ZERO_CLIP.test(s.clip)) || s.clipPath === 'inset(50%)') return true
    }
    return false
  }
  for (const root of document.querySelectorAll(sel)) {
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (!el.getClientRects().length || el.closest('.visually-hidden') || undrawn(el) || !el.textContent.trim()) continue
      const cs = getComputedStyle(el)
      const clipsY = cs.overflowY !== 'visible'
      if (cs.textOverflow !== 'ellipsis' && !(clipsY && cs.whiteSpace === 'nowrap')) continue
      n += 1
      if (!clipsY) continue
      const fs = parseFloat(cs.fontSize)
      const lh = cs.lineHeight === 'normal' ? fs * 1.2 : parseFloat(cs.lineHeight)
      if (lh < 1.35 * fs - 0.01) bad.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} line ${lh} for ${fs} px, overflow-y ${cs.overflowY}`)
    }
  }
  return { n, bad }
}

/**
 * In the page: each palette match underline (`.pal-i u`) and where it is painted: the baseline (a zero-size inline
 * block in the run) plus `text-underline-offset` and `text-decoration-thickness`. Any ancestor up to the row that
 * clips vertically must reach below it, and so must the row.
 */
function underlineFit() {
  return [...document.querySelectorAll('.pal-i u')].map((u) => {
    const mk = document.createElement('span')
    mk.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
    u.appendChild(mk)
    const base = mk.getBoundingClientRect().bottom
    mk.remove()
    const cs = getComputedStyle(u)
    const bottom = base + parseFloat(cs.textUnderlineOffset) + parseFloat(cs.textDecorationThickness)
    const clips = []
    const row = u.closest('.pal-i')
    for (let a = u.parentElement; a && a !== row; a = a.parentElement) {
      const r = a.getBoundingClientRect()
      if (getComputedStyle(a).overflowY !== 'visible' && r.bottom < bottom - 0.01) clips.push(`${a.className} ends ${r.bottom.toFixed(1)}`)
    }
    if (row.getBoundingClientRect().bottom < bottom - 0.01) clips.push('the row')
    return { text: u.textContent, under: Math.round(bottom * 10) / 10, clips }
  })
}

/** The eight views, by their view-bar names, in their digit order. */
const VIEWS = ['Overview', 'Vargas', 'Daśās', 'Transits', 'Strength', 'Yogas', 'Jaimini', 'Pañcāṅga']

/**
 * The inspector's empty-state hint in each view (null where the view shows none) and the controls a hint can send the
 * reader to, as they stand in that view: the time bar's ← → (aria-disabled or not), and the Daśā view's own Sibling /
 * Level keys and Now (drawn or not) and seed chooser. A focus left by a view (the Daśā explorer focuses the running
 * period) is cleared first with the inspector's Clear, so each view's own empty state is read. Ends on Overview, its
 * focus cleared. W9: a hint never points at a control that is disabled or absent (`hintFaults`).
 */
async function emptyHints(ctx) {
  const { page } = ctx
  const clear = async () => {
    const x = page.locator('.inspector .ins-clear')
    if ((await x.count()) && (await x.first().isVisible())) {
      await x.first().click()
      await page.locator('.inspector .empty-well').first().waitFor({ timeout: 3_000 }).catch(() => undefined)
    }
  }
  const out = []
  for (const view of VIEWS) {
    await ctx.openTab(view)
    await clear()
    out.push(
      await page.evaluate((view) => {
        const shown = (e) => e.getClientRects().length > 0
        const well = [...document.querySelectorAll('.inspector .empty-well p')].find(shown)
        const panel = [...document.querySelectorAll('.tab-panel')].find(shown)
        return {
          view,
          t: well ? well.textContent.replace(/\s+/g, ' ').trim() : null,
          arrowsOn: [...document.querySelectorAll('.timebar .tb-nav button')].filter((b) => b.getAttribute('aria-disabled') !== 'true' && !b.disabled).length,
          keys: [...document.querySelectorAll('.dx-vb .kcap-btn, .dx-vb .dx-now')].filter(shown).length,
          chooser: !!panel?.querySelector('.dx-cands'),
        }
      }, view),
    )
  }
  await ctx.openTab('Overview')
  await clear()
  return out
}

/**
 * The hints of `emptyHints` that send the reader to a control that is disabled or absent there (W9): the time bar's
 * arrows while they step nowhere; the Daśā view's Sibling / Level keys or Now while it draws no tree (its seed chooser
 * shows instead); the chooser's “Pick a seed” while it is not shown.
 */
function hintFaults(hints) {
  return hints.filter(
    (h) =>
      h.t !== null &&
      ((/time bar’s arrows|step through daśā changes/i.test(h.t) && h.arrowsOn < 2) ||
        (/Sibling and Level keys|start from Now/.test(h.t) && h.keys < 5) ||
        (/^Pick a seed\b/.test(h.t) && !h.chooser)),
  )
}

/** A hint list as the checks print it. */
const hintList = (hints) => hints.map((h) => `${h.view}: “${h.t ?? 'no empty state'}” (arrows ${h.arrowsOn}, Daśā keys ${h.keys}${h.chooser ? ', chooser' : ''})`).join('; ')

/**
 * A chart of the steps' own, from the toolbar's New chart sheet emptied first (an earlier draft does not leak in):
 * `name`, Chennai on Asia/Kolkata, 23 Aug 1987 4:52 am. Create saves it and its tab shows; the caller closes the tab
 * and deletes the chart from the library again (`deleteCharts`).
 */
async function newChart(page, name) {
  const SHEET = '.view-birthform .bf-sheet'
  await page.getByRole('button', { name: 'New chart' }).first().click()
  await page.locator(SHEET).waitFor()
  const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
  if (await clear.count()) await clear.click()
  await page.locator('#bf-name').fill(name)
  const place = page.locator('#bf-place-input')
  await place.click()
  await place.pressSequentially('Chennai', { delay: 30 })
  const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Asia/Kolkata' }).first()
  await opt.waitFor()
  await opt.click()
  await page.locator('#bf-date').fill('23 aug 1987')
  await page.locator('#bf-time').fill('4:52 am')
  await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
  await page.locator('.chart-header .chart-name', { hasText: name }).waitFor({ timeout: 30_000 })
}

/** Delete the saved charts named `names` from the library; the number deleted. */
const deleteCharts = (page, names) =>
  page.evaluate(async (names) => {
    const r = await window.jyotish.listCharts()
    if (!r.ok) return -1
    let k = 0
    for (const c of r.value.filter((x) => names.includes(x.name))) if ((await window.jyotish.deleteChart(c.id)).ok) k += 1
    return k
  }, names)

/** Close every dialog and sheet a step left open, topmost first (an edited intake's "Discard changes to …?" is answered Discard). */
async function closeModals(page) {
  for (let i = 0; i < 6; i += 1) {
    const ask = page.getByRole('dialog', { name: /^Discard changes/ })
    if (await ask.count()) await ask.getByRole('button', { name: 'Discard', exact: true }).click()
    else if (await page.locator('[role="dialog"]:visible').count()) {
      await page.locator('[role="dialog"]:visible').last().focus().catch(() => undefined)
      await page.keyboard.press('Escape')
    } else break
    await page.waitForTimeout(200)
  }
}

/**
 * In the page: each chart tab's parts (name, sign pair, time chip, ×) that it draws, which of them meet, which stand
 * outside the tab, and whether what the strip shows of the tab runs under the + button or the search box. The strip
 * paints its tabs up to its own right edge (a scroll box clips at its padding box), so a tab it scrolls past is drawn
 * up to there and no further: that edge must not reach into the + button (review 2 of Port-C: the strip's -3 px margin
 * put its edge 1 px into the +'s box).
 */
function tabParts() {
  const box = (el) => el?.getBoundingClientRect()
  const meet = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5
  const list = box(document.querySelector('.ctab-list'))
  const after = ['.tab-new', '.cmdk'].map((s) => box(document.querySelector(s)))
  return [...document.querySelectorAll('.ctab:not(.home)')].map((t) => {
    const tr = box(t)
    const parts = ['.tab-name', '.tab-meta', '.tab-conf', '.tab-x'].map((s) => [s, box(t.querySelector(s))]).filter(([, r]) => r && r.width > 0)
    const hits = []
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (meet(parts[i][1], parts[j][1])) hits.push(`${parts[i][0]}×${parts[j][0]}`)
    const outside = parts.filter(([, r]) => r.left < tr.left - 0.5 || r.right > tr.right + 0.5).map(([s]) => s)
    // a tab the strip has scrolled out of view is not drawn over anything: only its visible part is checked
    const visible = Math.max(0, Math.min(tr.right, list.right) - Math.max(tr.left, list.left))
    const under = visible > 0 ? after.filter((r) => r && Math.min(tr.right, list.right) > r.left + 0.5).length : 0
    const name = t.querySelector('.tab-name')
    return { name: name?.textContent ?? '', nameW: Math.round(box(name).width), hits, outside, under, edge: Math.round((list.right - after[0].left) * 100) / 100, cut: name.scrollWidth > name.clientWidth }
  })
}

/** The tab list as the tab checks print it. */
const tabList = (tabs) => tabs.map((t) => `${t.name.slice(0, 12)} ${t.nameW} px${t.cut ? ' ellipsized' : ''}${t.hits.length ? ` overlap ${t.hits.join(' ')}` : ''}${t.outside.length ? ` outside ${t.outside.join(' ')}` : ''}${t.under ? ` under + / search (the strip's edge ${t.edge} px past the +'s left)` : ''}`).join('; ')

/**
 * In the page: the time bar's parts as laid out (U1 Time bar, give-way): the bar's content box, each fixed part's box
 * (chain, view instant, Now pill, ← → buttons) and whether it lies inside, the strips' state (`data-strips`), and for each
 * strip its box, the width of its drawing (0 when it draws none), its caption and whether it keeps its accessible name.
 */
function timebarFit() {
  const bar = document.querySelector('section.timebar')
  const cs = getComputedStyle(bar)
  const br = bar.getBoundingClientRect()
  const inner = { left: br.left + parseFloat(cs.paddingLeft), right: br.right - parseFloat(cs.paddingRight) }
  const parts = ['.chain', '.inst-instant', '.cursor-pill', '.tb-nav']
    .map((s) => [s, bar.querySelector(s)])
    .filter(([, el]) => el && el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none')
    .map(([s, el]) => {
      const r = el.getBoundingClientRect()
      return { part: s, left: Math.round(r.left * 100) / 100, right: Math.round(r.right * 100) / 100, inside: r.left >= inner.left - 0.5 && r.right <= inner.right + 0.5 }
    })
  const strips = ['.tb-ribbon', '.tb-events'].map((s) => {
    const el = bar.querySelector(s)
    const svg = el?.querySelector('svg')
    const r = el?.getBoundingClientRect()
    return {
      strip: s,
      w: Math.round((r?.width ?? 0) * 100) / 100,
      left: Math.round((r?.left ?? 0) * 100) / 100,
      right: Math.round((r?.right ?? 0) * 100) / 100,
      drawn: Number(svg?.getAttribute('width') ?? 0),
      caption: svg?.querySelector('text.tick-t.cap')?.textContent ?? '',
      named: el?.getAttribute('role') === 'img' && (el.getAttribute('aria-label') ?? '').length > 0,
    }
  })
  // the room no part in the bar's flow takes (a strip that gave way is out of it)
  const used = [...bar.children]
    .map((el) => [el, getComputedStyle(el)])
    .filter(([, c]) => c.display !== 'none' && c.position !== 'absolute')
    .reduce((n, [el, c]) => n + el.getBoundingClientRect().width + parseFloat(c.marginLeft) + parseFloat(c.marginRight), 0)
  const free = Math.round((inner.right - inner.left - used) * 100) / 100
  return { strips: bar.dataset.strips ?? 'both', inner: { left: Math.round(inner.left * 100) / 100, right: Math.round(inner.right * 100) / 100 }, parts, free, ribbon: strips[0], events: strips[1] }
}

/**
 * In the page (U1 Chart tabs stay mounted, SCOPE C147, C148): shows the chart tab `name` again from Home and reads, in
 * the first two frames that show its section's panel and again 1.5 s later, settled, the box of every panel, figure,
 * table and drawing in that panel (an SVG's own parts aside), the status bar's drawn items and its `+n` (U1 Zoom: its
 * items change on the switch and are fitted before the paint), and the content region's box; and Home's status bar
 * before the switch (`home`). Each frame is read in its requestAnimationFrame callback, before it paints.
 */
async function reshownFrames(name) {
  const raf = () => new Promise((res) => requestAnimationFrame(() => res()))
  const shown = () => [...document.querySelectorAll('.tab-host .tab-panel')].find((e) => e.getClientRects().length > 0) ?? null
  const read = () => {
    const panel = shown()
    if (!panel) return null
    return [...panel.querySelectorAll('section, figure, svg, table, .panel')]
      .filter((e) => !e.closest('svg') || e.tagName.toLowerCase() === 'svg')
      .map((e) => {
        const b = e.getBoundingClientRect()
        const cls = typeof e.className === 'string' ? e.className : e.className.baseVal
        return { el: `${e.tagName.toLowerCase()}${cls ? `.${cls.trim().split(/\s+/).slice(0, 2).join('.')}` : ''}`, box: [b.left, b.top, b.width, b.height] }
      })
  }
  const bar = () =>
    [...document.querySelectorAll('.status-bar [data-st]:not(.st-out), .status-bar .st-more')].map((e) => e.dataset.st ?? e.textContent).join(' ')
  const tab = [...document.querySelectorAll('[role="tablist"][aria-label="Open charts"] [role="tab"]')].find((t) => t.getAttribute('aria-label') === name)
  if (!tab) return null
  const home = bar()
  tab.click()
  const frames = []
  const bars = []
  for (let i = 0; i < 120 && frames.length < 2; i += 1) {
    await raf()
    const f = read()
    if (f || frames.length) {
      frames.push(f)
      bars.push(bar())
    }
  }
  // settled: 1.5 s on, and nothing in the panel still busy (at most 6 s)
  const t0 = performance.now()
  const busy = () => (shown()?.querySelector('[aria-busy="true"]') ?? null) !== null
  while (performance.now() - t0 < 1500 || (busy() && performance.now() - t0 < 6000)) await new Promise((res) => setTimeout(res, 100))
  const m = document.querySelector('main#main').getBoundingClientRect()
  return { home, frames, bars, settled: read(), settledBar: bar(), region: [m.left, m.top, m.right, m.bottom] }
}

/**
 * The faults of a re-shown tab's frames against its settled read (`reshownFrames`): a frame that does not show the
 * panel, or holds another number of boxes, every box that the content region shows, in the frame or settled, more
 * than 1 px away from where it settles, and a status bar that draws other items than it settles with.
 */
function reshownFaults(r) {
  if (!r?.settled) return ['no shown panel to read']
  const [l, t, rr, b] = r.region
  const shows = ([x, y, w, h]) => w > 0 && h > 0 && x < rr && x + w > l && y < b && y + h > t
  const out = []
  r.frames.forEach((f, i) => {
    if (!f) return void out.push(`frame ${i + 1} shows no panel`)
    if (f.length !== r.settled.length) return void out.push(`frame ${i + 1} holds ${f.length} boxes, settled ${r.settled.length}`)
    f.forEach((x, k) => {
      const s = r.settled[k]
      if (!shows(x.box) && !shows(s.box)) return
      const d = Math.max(...x.box.map((v, j) => Math.abs(v - s.box[j])))
      if (d > 1) out.push(`frame ${i + 1} ${s.el} ${d.toFixed(1)} px off ([${x.box.map(Math.round).join(', ')}] settled [${s.box.map(Math.round).join(', ')}])`)
    })
  })
  r.bars.forEach((x, i) => {
    if (x !== r.settledBar) out.push(`frame ${i + 1} status bar draws ${x || 'nothing'}, settled ${r.settledBar || 'nothing'}`)
  })
  if (r.frames.length < 2) out.push(`${r.frames.length} frames read`)
  return out
}

export async function run(ctx) {
  const { app, page, ROOT, APP_DIR, LAUNCH_SWITCHES } = ctx
  const sel = async (label) => (await ctx.tab(label).getAttribute('aria-selected')) === 'true'

  await ctx.step('shell: window chrome (D25: traffic lights, drag region)', async () => {
    await ctx.toWorkspace()
    // The main window: the visible one (theme-boot's probe windows are gone by now). app.evaluate runs in the main
    // process, so the lookup is written inline.
    const pos = await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows().find((w) => w.isVisible() && !w.isDestroyed())
      return win?.getWindowButtonPosition?.() ?? null
    })
    ctx.check(pos?.x === 16 && pos?.y === 15, `traffic lights positioned at x 16, y 15 (getWindowButtonPosition ${JSON.stringify(pos)})`)
    const r = await page.evaluate(() => {
      const tb = document.querySelector('.app-toolbar')
      const ts = document.querySelector('.traffic-space').getBoundingClientRect()
      const region = (el) => {
        const cs = getComputedStyle(el)
        return cs.getPropertyValue('app-region') || cs.getPropertyValue('-webkit-app-region') || cs.webkitAppRegion || ''
      }
      // Anything a pointer could hit inside the lights' rectangle (x 16–76, y 15–29), sampled every 2 px.
      const hits = new Set()
      for (let x = 16; x <= 76; x += 2)
        for (let y = 15; y <= 29; y += 2) {
          for (const el of document.elementsFromPoint(x, y)) {
            if (el.closest('button, a, input, select, textarea, [role="tab"], [role="button"], [tabindex]:not([tabindex="-1"])')) hits.add(el.closest('button, a, input, select, textarea, [role], [tabindex]').outerHTML.slice(0, 60))
          }
        }
      const controls = [...tb.querySelectorAll('button, input, a, [role="tab"]')]
      return {
        toolbarH: tb.getBoundingClientRect().height,
        space: { x: ts.x, y: ts.y, w: ts.width, h: ts.height },
        toolbarRegion: region(tb),
        dragFill: region(document.querySelector('.drag-fill') ?? tb),
        controls: controls.length,
        controlRegions: [...new Set(controls.map(region))],
        hits: [...hits],
      }
    })
    ctx.check(r.toolbarH === 44, `toolbar is 44 px high (${r.toolbarH})`)
    ctx.check(
      r.space.x === 16 && r.space.y === 15 && r.space.w === 60 && r.space.h === 14 && r.space.y + r.space.h / 2 === r.toolbarH / 2,
      `.traffic-space is the lights' 60 × 14 rectangle at x 16, y 15, centred on the toolbar (${JSON.stringify(r.space)})`,
    )
    ctx.check(r.hits.length === 0, `no control under the traffic lights${r.hits.length ? ` (found: ${r.hits.join(' | ')})` : ''}`)
    ctx.check(r.toolbarRegion === 'drag' && r.dragFill === 'drag', `the toolbar's empty space is the drag region (toolbar ${r.toolbarRegion || 'none'}, fill ${r.dragFill || 'none'})`)
    ctx.check(r.controls > 0 && r.controlRegions.length === 1 && r.controlRegions[0] === 'no-drag', `all ${r.controls} toolbar controls are no-drag (${r.controlRegions.join(', ')})`)
    const clip = await page.evaluate(clippedLines, '.app-toolbar, .chead, .timebar, .status-bar, .inspector')
    ctx.check(clip.n > 0 && clip.bad.length === 0, `I8: ${clip.n} one-line shell texts that may be cut short are cut sideways only or keep a 1.35 line box${clip.bad.length ? `; clipped vertically: ${clip.bad.join(', ')}` : ''}`)
    // Self-test of the rule above: a drawn one-line text clipped to a 1.0 line box is still caught (also when squeezed
    // to 1 px with no clip), and only texts hidden by the clip pattern (any class) are skipped.
    await page.evaluate(() => {
      const box = document.createElement('div')
      box.id = 'e2e-i8-selftest'
      box.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none'
      const line = 'white-space:nowrap;overflow:hidden;line-height:1;font-size:12px;display:inline-block'
      box.innerHTML =
        `<span style="${line}">drawn, cut</span>` +
        `<span style="${line};width:1px;height:1px">squeezed, no clip</span>` +
        `<span class="any-sep" style="${line};position:absolute;width:1px;height:1px;margin:-1px;clip:rect(0 0 0 0)"> ·</span>` +
        `<span style="${line};position:absolute;clip-path:inset(50%)"><b>hidden child</b></span>`
      document.body.appendChild(box)
    })
    const self = await page.evaluate(clippedLines, '#e2e-i8-selftest')
    await page.evaluate(() => document.getElementById('e2e-i8-selftest')?.remove())
    ctx.check(self.n === 2 && self.bad.length === 2, `I8 self-test: the two drawn lines clipped to a 1.0 line box are caught, the two hidden by the clip pattern skipped (${self.n} judged, ${self.bad.length} caught)`)
    // Texts read as one line sit on one baseline (a 0 × 0 inline-block's bottom is its line's baseline), and the
    // auto-sized tabs and chips start and end on whole pixels.
    const line = await page.evaluate(() => {
      const base = (el) => {
        const probe = document.createElement('span')
        probe.style.cssText = 'display:inline-block;width:0;height:0'
        el.appendChild(probe)
        const y = probe.getBoundingClientRect().bottom
        probe.remove()
        return Math.round(y * 100) / 100
      }
      const tabs = [...document.querySelectorAll('.ctab:not(.home)')].map((t) => [...t.querySelectorAll('.tab-name, .tab-meta, .tab-conf')].map(base))
      const row = document.querySelector('.idrow')
      const dd = row.querySelectorAll('.id-meta dd')
      const frac = (els) => els.flatMap((el) => [el.getBoundingClientRect().left, el.getBoundingClientRect().right]).filter((x) => Math.abs(x - Math.round(x)) > 0.01).map((x) => Math.round(x * 100) / 100)
      return {
        tabs,
        name: [base(row.querySelector('.chart-name')), base(dd[0])],
        sub: [base(row.querySelector('.id-name .sub')), base(dd[1])],
        fracTabs: frac([...document.querySelectorAll('.ctab')]),
        fracChips: frac([...row.querySelectorAll('.id-chips .hchip')]),
      }
    })
    ctx.check(
      line.tabs.length > 0 && line.tabs.every((t) => t.length >= 2 && t.every((y) => Math.abs(y - t[0]) < 0.01)),
      `each chart tab's name, lagna · Moon meta and ±time chip share one baseline (${line.tabs.map((t) => t.join(' / ')).join('; ')})`,
    )
    ctx.check(
      Math.abs(line.name[0] - line.name[1]) <= 0.5 && Math.abs(line.sub[0] - line.sub[1]) <= 0.5,
      `the identity row reads as two lines: the name and Born on one baseline (${line.name.join(' / ')}), the sub line and Place on another (${line.sub.join(' / ')})`,
    )
    ctx.check(line.fracTabs.length === 0 && line.fracChips.length === 0, `chart tabs and header chips start and end on whole pixels${line.fracTabs.length + line.fracChips.length ? ` (fractional: tabs ${line.fracTabs.join(', ')}; chips ${line.fracChips.join(', ')})` : ''}`)
    await ctx.shot('shell-toolbar', page.locator('.app-toolbar'))
  })

  await ctx.step('shell: status bar', async () => {
    const text = await page.evaluate(seenText, '.status-bar')
    const tz = await app.evaluate(() => process.versions.tz)
    ctx.check(text.includes(`tzdata ${tz} (ICU)`) && !/tzdb/.test(text), `status bar names the runtime tzdata (${tz}, ICU), never "tzdb": "${text}"`)
    ctx.check(/Ayanāṃśa Lahiri \d+°\d\d′\d\d″ true/.test(text) && !/LAHIRI/.test(text), 'status bar names the ayanāṃśa in words with its value')
    ctx.check(/Profile (Default|Custom) calculation/.test(text) && /(Mean|True) nodes/.test(text) && /Whole-sign rāśi · \S+ bhāva/.test(text) && /Daśā year [\d.]+ d \S+/.test(text), 'status bar lists profile, nodes, house systems and daśā year')
    const h = await page.evaluate(() => {
      const bar = document.querySelector('.status-bar')
      const tb = document.querySelector('.timebar')
      return {
        bar: bar.clientHeight,
        st: [...bar.querySelectorAll('.st:not(.st-out)')].map((e) => Math.round(e.getBoundingClientRect().height * 100) / 100),
        tb: tb.clientHeight,
        chain: Math.round(tb.querySelector('.chain').getBoundingClientRect().height * 100) / 100,
      }
    })
    ctx.check(h.st.length > 0 && h.st.every((x) => x === h.bar) && h.chain === h.tb, `status items fill the bar (${h.st.join(', ')} of ${h.bar}) and the time bar's chain fills its bar (${h.chain} of ${h.tb}), so their rules run edge to edge`)
    // DESIGN §6: degrees are spoken as words; the °′″ glyphs are hidden from assistive technology.
    const deg = await page.evaluate(degreeSpeech, '.idrow, .status-bar')
    const lagnaSaid = deg.said.find((d) => /^\d+ degrees? \d+ minutes?$/.test(d.said))
    ctx.check(
      deg.loud.length === 0 && deg.said.length >= 4 && deg.said.every((d) => d.hidden && !/[°′″]/.test(d.said) && /[°′″]/.test(d.seen)) && !!lagnaSaid && deg.said.some((d) => / north, \d+ degrees .* (east|west)$/.test(d.said)),
      `header and status degrees are read as words, their glyphs aria-hidden (${deg.said.map((d) => `${d.seen} → "${d.said}"`).join('; ')})${deg.loud.length ? `; read aloud as glyphs: ${deg.loud.join(', ')}` : ''}`,
    )
    await ctx.shot('shell-status-bar', page.locator('.status-bar'))
  })

  await ctx.step('shell: warning banner (D22)', async () => {
    await page.locator('.chart-header .chart-name', { hasText: 'E2E DST ambiguity' }).waitFor()
    const banner = page.locator('.wbanner')
    await banner.waitFor()
    const b = await banner.evaluate((el) => ({ cls: el.className, role: el.getAttribute('role'), text: el.querySelector('.wb-list')?.textContent ?? '', zoneTitle: el.querySelector('.wb-zone')?.getAttribute('title') ?? null }))
    ctx.check(
      /\bwarn\b/.test(b.cls) && b.role === 'status' && b.text.includes('01:30 New York time happened twice on 2021-11-07. UTC−05:00 was used; the other reading is UTC−04:00.') && b.zoneTitle === 'America/New_York' && !/\d{4}-\d\d-\d\dT\d/.test(b.text),
      `the DST chart's warning-tier warning shows as a banner in words, without machine instants: ${b.text.slice(0, 120)}`,
    )
    // Updated (INT-R cohesion #3): the vāra is written in the label mode's script, one script per block: the English
    // weekday in English (untagged), Śanivāra in IAST (sa-Latn), शनिवार in Devanagari (sa-Deva); never the IAST beside
    // English. It shows here because the birth is before sunrise (Saturday's vāra on a civil Sunday).
    const born = await page.locator('.id-meta dd').first().evaluate((dd) => ({ text: dd.textContent ?? '', langs: [...dd.querySelectorAll('[lang]')].map((e) => `${e.getAttribute('lang')}:${e.textContent}`).join(' ') }))
    const vara = /·([^·]+), before sunrise$/.exec(born.text)?.[1] ?? ''
    const varaOk = { Saturday: '', Śanivāra: 'sa-Latn:Śanivāra', शनिवार: 'sa-Deva:शनिवार' }
    ctx.check(
      /^Sun 2021-11-07·01:30:00 EST·UTC−05:00·[^·]+, before sunrise$/.test(born.text) && vara in varaOk && born.langs === varaOk[vara],
      `Born names the zone (EST) and the vāra in the label mode's script, not the weekday twice: "${born.text}" (${born.langs || 'untagged'})`,
    )
    const seps = await page.locator('.id-meta .sep').evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).color))])
    const text4 = await page.evaluate(() => {
      const p = document.createElement('span')
      p.style.color = 'var(--text-4)'
      document.body.appendChild(p)
      const c = getComputedStyle(p).color
      p.remove()
      return c
    })
    ctx.check(seps.length === 1 && seps[0] === text4, `header separators are text-4 (${seps.join(', ')} vs ${text4})`)
    await ctx.shot('shell-warning-banner', page.locator('.chead'))
    await ctx.verifyNoDevStrings('warning banner')
    await ctx.verifyFonts('warning banner')
    await banner.getByRole('button', { name: 'Dismiss' }).focus()
    await page.keyboard.press('Enter')
    await banner.waitFor({ state: 'detached' })
    await page.waitForTimeout(100)
    ctx.check(await page.evaluate(() => document.activeElement?.classList.contains('chart-name')), 'dismissing the banner from the keyboard leaves focus on the chart name, not the body')
    // By the tabs' names: which tab ⌘1 and ⌘3 reach depends on the steps run before (a partial run keeps the sample).
    const chartTabs = page.getByRole('tablist', { name: 'Open charts' })
    await chartTabs.getByRole('tab', { name: 'E2E Chennai 1980' }).click()
    await page.locator('.chart-header .chart-name', { hasText: 'E2E Chennai 1980' }).waitFor()
    await chartTabs.getByRole('tab', { name: 'E2E DST ambiguity' }).click()
    await page.locator('.chart-header .chart-name', { hasText: 'E2E DST ambiguity' }).waitFor()
    ctx.check((await page.locator('.wbanner').count()) === 0, 'a dismissed banner stays dismissed for the session')
  })

  // Added (INT-R w2a f2, blocker): the SUNRISE_POLAR group head was fixed text, "This Vedic day has no sunrise at this
  // place", false for a day that has its sunrise and lacks the next one (Tromsø 1990-11-23 22:00), and the grouped
  // layout had never been rendered in a run. The head is read from the notes' data; each note drops the cause it states.
  await ctx.step('shell: a polar day’s notes share one head that is true of each (SUNRISE_POLAR)', async () => {
    const SHEET = '.view-birthform .bf-sheet'
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const back = await tabs.locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')
    const size = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
    const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
    const made = []
    const open = async (name, date, time) => {
      await page.getByRole('button', { name: 'New chart' }).first().click()
      await page.locator(SHEET).waitFor()
      const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
      if (await clear.count()) await clear.click()
      await page.locator('#bf-name').fill(name)
      const place = page.locator('#bf-place-input')
      await place.click()
      await place.pressSequentially('Tromsø', { delay: 30 })
      const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Europe/Oslo' }).first()
      await opt.waitFor()
      await opt.click()
      await page.locator('#bf-date').fill(date)
      await page.locator('#bf-time').fill(time)
      await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
      await page.locator('.chart-header .chart-name', { hasText: name }).waitFor({ timeout: 30_000 })
      made.push(name)
      await page.locator('.wbanner').waitFor()
    }
    // The banner as drawn, and the engine's notes for the saved chart under the settings in force.
    const read = (name) =>
      page.evaluate(async (n) => {
        const b = document.querySelector('.wbanner')
        const r = (el) => el.getBoundingClientRect()
        const groups = [...(b?.querySelectorAll('.wb-group') ?? [])]
        const g = groups[0]
        const head = g?.querySelector('.wb-head')
        const notes = [...(g?.querySelectorAll('.wb-notes > li') ?? [])]
        const lh = notes.map((li) => parseFloat(getComputedStyle(li).lineHeight))
        const api = window.jyotish
        const id = (await api.listCharts()).value.find((c) => c.name === n)?.id
        const f = await api.loadChart(id)
        const c = await api.computeChart({ input: f.value.input, settings: (await api.getSettings()).value.calc })
        return {
          groups: groups.length,
          entries: b?.querySelectorAll('.wb-list > li').length ?? 0,
          head: (head?.firstChild?.textContent ?? '').trim(),
          count: (head?.querySelector('.wb-count')?.textContent ?? '').trim(),
          notes: notes.map((li) => li.textContent.trim()),
          // the bullets hang inside the banner, under the head's text; the notes stack on the banner's 17 px rhythm
          indent: notes.length && head ? Math.round(r(notes[0]).left - r(head).left) : null,
          inBanner: notes.every((li) => r(li).bottom <= r(b).bottom + 0.5 && r(li).right <= r(b).right + 0.5),
          stacked: notes.every((li, i) => i === 0 || r(li).top >= r(notes[i - 1]).bottom - 0.5),
          lh: [...new Set(lh)],
          engine: c.ok ? c.value.warnings.filter((w) => w.code === 'SUNRISE_POLAR').map((w) => String(w.data?.missing ?? 'sunrise')) : null,
          messages: c.ok ? c.value.warnings.filter((w) => w.code === 'SUNRISE_POLAR').map((w) => w.message) : null,
          vara: c.ok ? c.value.panchanga.vara : undefined,
          // the header's Born line as read, each `.sep` (a margin, no space in the DOM) as ` · `
          born: (() => {
            const h = [...document.querySelectorAll('.chart-header')].find((x) => x.getClientRects().length > 0)
            const fold = h?.nextElementSibling?.matches('.id-fold') ? h.nextElementSibling : null
            const dd = (h?.querySelector('.id-meta') ?? fold?.querySelector('.id-meta'))?.querySelector('dd')
            const cl = dd?.cloneNode(true)
            for (const x of cl?.querySelectorAll('.sep') ?? []) x.textContent = ' · '
            return (cl?.textContent ?? '').replace(/\s+/g, ' ').trim()
          })(),
        }
      }, name)
    const setNumerals = async (value) => {
      await ctx.openSettings()
      const find = page.getByRole('searchbox', { name: 'Find a setting' })
      await find.fill('Numerals')
      const row = page.locator('.view-settings .st-results .st-row[data-key="display.format.numerals"]')
      await row.waitFor()
      await row.locator('select').selectOption(value)
      await page.waitForTimeout(200)
      await find.fill('')
      await ctx.toWorkspace()
      await page.waitForTimeout(250)
    }
    // Updated (INT-R Wave 2A close, W4): the head and the notes are checked against the engine's own messages, not a
    // pinned copy of its wording. The cause a note states is the clause after its ': ' (before a parenthesis or the full
    // stop); the head is that clause when every note states it; each note keeps the words before its ': ' and never the
    // cause, and no note is left with an "it" that pointed at the dropped cause.
    const causesOf = (msgs) => (msgs ?? []).map((m) => m.slice(m.indexOf(': ') + 2).replace(/( \([^)]*\))?\.$/, ''))
    const headOf = (msgs) => {
      const c = causesOf(msgs)
      return c.length > 0 && c.every((x) => x === c[0]) ? c[0].charAt(0).toUpperCase() + c[0].slice(1) : null
    }
    const notesFollow = (r) =>
      r.notes.length === r.messages?.length &&
      r.notes.every((t, i) => t.startsWith(r.messages[i].slice(0, r.messages[i].indexOf(': '))) && !t.includes(causesOf(r.messages)[i]) && !/\bit\)/.test(t))
    try {
      // A polar-night noon: the birth day has no sunrise; four modules each say what they did not compute.
      await open('E2E Tromsø polar day', '2026-12-07', '12:00:00')
      const a = await read('E2E Tromsø polar day')
      ctx.check(
        a.groups === 1 && a.entries === 1 && a.notes.length === 4 && a.engine?.length === 4 && a.engine.every((m) => m === 'sunrise') && headOf(a.messages) !== null && /\bno sunrise\b/.test(a.head) && a.head === headOf(a.messages) && a.count === '· 4 notes',
        `Tromsø 2026-12-07 12:00: one SUNRISE_POLAR entry headed by the cause each of the engine's notes states (engine missing: ${a.engine?.join(', ')}; the engine's cause “${headOf(a.messages)}”): “${a.head} ${a.count}” over ${a.notes.length} notes`,
      )
      ctx.check(
        notesFollow(a) && a.messages.some((m) => /\bneeds? it\)\.$/.test(m)) && a.notes.some((t) => /\(.+ needs? the sunrise\)\.$/.test(t)),
        `each note says what its module did not compute, not the head's cause again, and the note whose “need it” meant the sunrise names it: ${a.notes.join(' | ')}`,
      )
      ctx.check(a.indent !== null && a.indent >= 10 && a.inBanner && a.stacked && a.lh.length === 1 && a.lh[0] === 17, `the notes hang ${a.indent} px in under the head, inside the banner, one under another on a ${a.lh.join('/')} px line`)
      // Added (INT-R w2a close): with no sunrise the engine has no vāra, and the Born line dropped the civil weekday with
      // it (`Born 2026-12-07 · 12:00:00 CET`, every other chart `Fri 1990-11-23 …`); 2026-12-07 is a Monday at any latitude.
      ctx.check(a.vara === null && /^Mon 2026-12-07 · 12:00:00 /.test(a.born), `a day without a vāra still starts its Born line with its civil weekday (engine vāra ${JSON.stringify(a.vara)}; “${a.born}”)`)
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ])
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await ctx.setWindow(w, h)
          const s = await read('E2E Tromsø polar day')
          ctx.check(s.groups === 1 && s.notes.length === 4 && s.inBanner && s.stacked, `${w} × ${h} ${theme}: one group of four notes, inside the banner, none overprinting another`)
          await ctx.shot(`shell-polar-banner-${w}-${theme === 'parchment-dark' ? 'dark' : 'light'}`, page.locator('.chead'))
        }
      await ctx.setTheme(theme0)
      await ctx.setWindow(1440, 900)
      await setNumerals('devanagari')
      const d = await read('E2E Tromsø polar day')
      ctx.check(d.count === '· ४ notes' && d.head === a.head, `Devanagari numerals: the count is “${d.count}”`)
      await ctx.shot('shell-polar-banner-devanagari-numerals', page.locator('.chead'))
      await setNumerals('latin')
      await ctx.verifyNoDevStrings('polar banner')
      // A night before the polar night: the day had its sunrise, not the next one; two notes, headed as such.
      await open('E2E Tromsø before the polar night', '1990-11-23', '22:00:00')
      const n = await read('E2E Tromsø before the polar night')
      ctx.check(
        n.groups === 1 && n.notes.length === 2 && n.engine?.every((m) => m === 'nextSunrise') && n.head === headOf(n.messages) && /\bno next sunrise\b/.test(n.head) && n.count === '· 2 notes' && notesFollow(n),
        `Tromsø 1990-11-23 22:00 (engine missing: ${n.engine?.join(', ')}; the engine's cause “${headOf(n.messages)}”): “${n.head} ${n.count}”, never “no sunrise”: ${n.notes.join(' | ')}`,
      )
      ctx.check(n.vara !== null && /^Fri 1990-11-23 · 22:00:00 /.test(n.born), `a day with its vāra keeps the engine's civil weekday (“${n.born}”)`)
      await ctx.shot('shell-polar-banner-next-sunrise', page.locator('.chead'))
    } finally {
      await ctx.setTheme(theme0).catch(() => undefined)
      for (const name of made) {
        const tab = tabs.getByRole('tab', { name, exact: true })
        if (await tab.count()) await tab.locator('.tab-x').click()
      }
      const removed = await page.evaluate(async (names) => {
        const r = await window.jyotish.listCharts()
        if (!r.ok) return -1
        let k = 0
        for (const c of r.value.filter((x) => names.includes(x.name))) if ((await window.jyotish.deleteChart(c.id)).ok) k += 1
        return k
      }, made)
      ctx.check(removed === made.length, `the polar charts made for this check are deleted from the library again (${removed} of ${made.length})`)
      await setWindow(ctx, size.w, size.h)
      await tabs.getByRole('tab', { name: back ?? '', exact: true }).click()
      await page.locator('.viewbar').waitFor()
    }
  })

  // One script per block, one numeral system per screen (INT-R cohesion): in the Devanagari label mode the tabs' sign
  // codes and the time bar's lords are Devanagari, tagged sa-Deva; in English the header gives the vāra as the English
  // weekday, and only when it differs from the civil day; with Devanagari numerals the header, its chips, the time bar
  // and the status bar write their figures in Devanagari digits (the versions are identifiers and keep theirs).
  await ctx.step('shell: one script per mode and one numeral system (tabs, header, time bar, status bar)', async () => {
    await ctx.openTab('Overview')
    const g = page.getByRole('radiogroup', { name: 'Label language' })
    let was = 'English'
    for (const [name, v] of [
      ['English', 'English'],
      ['IAST', 'IAST'],
      ['देवनागरी', 'hi'],
    ])
      if ((await g.count()) && (await g.getByRole('radio', { name, exact: true }).isChecked())) was = v
    const scripts = () =>
      page.evaluate(() => {
        const D = /[\u0900-\u097F]/
        const L = /[A-Za-z]/
        // An SVG text's last child is its words (its <title> comes first); an HTML span's whole text is its words.
        const read = (sel) => [...document.querySelectorAll(sel)].map((e) => ({ t: (e.tagName === 'text' ? (e.lastChild?.textContent ?? '') : e.textContent).trim(), lang: e.getAttribute('lang') }))
        const all = [...read('.ctabs .tab-meta'), ...read('.timebar .chain .lvl:not([data-pending]) .lord'), ...read('.tb-ribbon g:not(.seg-more) > text.seg-t'), ...read('.tb-events .ev-t tspan.b')]
        return { n: all.length, latin: all.filter((x) => L.test(x.t) || !D.test(x.t)).map((x) => x.t), untagged: all.filter((x) => x.lang !== 'sa-Deva').map((x) => x.t), sample: all.slice(0, 6).map((x) => x.t) }
      })
    // The header's sub line: `Lagna <sign>` with the Devanagari gloss after the term it glosses (IAST), as the panel titles
    // write `Rāśi राशि`; no gloss in English (it would name the Sanskrit sign beside the English one); the Devanagari
    // lagna alone in Devanagari mode (lead review: the gloss stood first and named Mīna beside `Pisces`).
    const subLine = () =>
      page.evaluate(() => {
        const sub = document.querySelector('.idrow .id-name .sub')
        const kids = [...(sub?.children ?? [])]
        const deva = kids.filter((k) => k.getAttribute('lang') === 'sa-Deva')
        const key = kids.findIndex((k) => k.textContent === 'Lagna')
        return { text: (sub?.textContent ?? '').replace(/\s+/g, ' ').trim(), deva: deva.map((k) => kids.indexOf(k)), key }
      })
    const subOf = {}
    for (const m of ['IAST', 'English', 'hi']) {
      await ctx.setMode(m)
      await page.waitForTimeout(150)
      subOf[m] = await subLine()
    }
    ctx.check(
      /^Lagna \S+ [\u0900-\u097F]+ लग्न \d/.test(subOf.IAST.text) && subOf.IAST.deva.length === 1 && subOf.IAST.deva[0] === subOf.IAST.key + 2,
      `IAST labels: the header's sub line reads Lagna, the sign, then its Devanagari gloss (“${subOf.IAST.text}”)`,
    )
    ctx.check(/^Lagna [A-Z][a-z]+ \d/.test(subOf.English.text) && subOf.English.deva.length === 0 && !/[\u0900-\u097F]/.test(subOf.English.text), `English labels: the sub line names the lagna in English, with no Devanagari gloss (“${subOf.English.text}”)`)
    ctx.check(/^[\u0900-\u097F]+ लग्न [\d\u0966-\u096F]/.test(subOf.hi.text) && subOf.hi.key === -1, `Devanagari labels: the sub line writes the lagna once, in Devanagari (“${subOf.hi.text}”)`)
    await ctx.setMode('hi')
    await page.waitForTimeout(250)
    const hi = await scripts()
    ctx.check(hi.n >= 8 && hi.latin.length === 0 && hi.untagged.length === 0, `Devanagari labels: the tabs' sign codes and the time bar's lords are Devanagari under lang="sa-Deva" (${hi.n}: ${hi.sample.join(' ')}${hi.latin.length ? `; Latin: ${hi.latin.join(' ')}` : ''}${hi.untagged.length ? `; untagged: ${hi.untagged.join(' ')}` : ''})`)
    await ctx.shot('shell-devanagari-tabs-timebar')
    // English: the DST chart is born before sunrise, so its vāra (Saturday) differs from the civil Sunday.
    await ctx.setMode('English')
    await page.waitForTimeout(250)
    const born = await page.locator('.id-meta dd').first().evaluate((dd) => ({ text: dd.textContent ?? '', tagged: [...dd.querySelectorAll('[lang]')].map((e) => e.getAttribute('lang')) }))
    ctx.check(/^Sun 2021-11-07·01:30:00 EST·UTC−05:00·Saturday, before sunrise$/.test(born.text) && born.tagged.length === 0, `English labels: Born gives the vāra as the English weekday, in one script ("${born.text}")`)
    // QA cohesion (major): English mode wrote `Rahu` (labels.ts POINT_NAMES.Ra.english) beside the IAST `Rāhu` the
    // daśā names and the inspector write; a point without an English name of its own is its IAST in every mode
    // (model/names.ts `pointEnglish`). The shell's chrome is checked here, its text, titles and accessible names;
    // what the rest of the window still writes is listed for its owners.
    const rahu = await page.evaluate(() => {
      const read = (root) => {
        const out = []
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        for (let t = w.nextNode(); t; t = w.nextNode()) out.push(t.textContent ?? '')
        for (const el of [root, ...root.querySelectorAll('[title], [aria-label]')]) for (const a of ['title', 'aria-label']) out.push(el.getAttribute?.(a) ?? '')
        return out.join('\n')
      }
      const chrome = [...document.querySelectorAll('.ctabs, .chart-header, .timebar, .status-bar, .inspector')].map(read).join('\n')
      const page = read(document.body)
      const where = [...document.querySelectorAll('body *')].filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && /\bRahu\b/.test(n.textContent ?? '')) || /\bRahu\b/.test(`${el.getAttribute('title') ?? ''} ${el.getAttribute('aria-label') ?? ''}`)).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`)
      return { chrome: (chrome.match(/\bRahu\b/g) ?? []).length, iast: (chrome.match(/Rāhu/g) ?? []).length, page: (page.match(/\bRahu\b/g) ?? []).length, where: [...new Set(where)].slice(0, 12) }
    })
    ctx.check(rahu.chrome === 0 && rahu.iast > 0, `English labels: the tabs, header, time bar, status bar and inspector name Rāhu as Rāhu (${rahu.iast}), never Rahu (${rahu.chrome})`)
    if (rahu.page > 0) console.log(`    English labels: elsewhere in the window \`Rahu\` is still written ${rahu.page}× (${rahu.where.join(', ')})`)
    await ctx.setMode(was)
    // Devanagari numerals over the shell (Settings → Numerals by value).
    const setNumerals = async (value) => {
      await ctx.openSettings()
      const find = page.getByRole('searchbox', { name: 'Find a setting' })
      await find.fill('Numerals')
      const row = page.locator('.view-settings .st-results .st-row[data-key="display.format.numerals"]')
      await row.waitFor()
      await row.locator('select').selectOption(value)
      await page.waitForTimeout(200)
      await find.fill('')
      await ctx.toWorkspace()
      await page.waitForTimeout(250)
    }
    await setNumerals('devanagari')
    const nums = await page.evaluate(() => {
      const latin = []
      const parts = { header: '.idrow .id-meta, .idrow .id-chips .hchip:not(.edit)', tabs: '.ctabs .tab-conf', timebar: '.timebar', status: '.status-bar .st:not(.versions), .status-bar .st-more' }
      let deva = 0
      for (const [k, sel] of Object.entries(parts))
        for (const root of document.querySelectorAll(sel)) {
          const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
          for (let t = w.nextNode(); t; t = w.nextNode()) {
            const el = t.parentElement
            if (!el || el.closest('.visually-hidden, .sr-text, kbd, title, .kbds')) continue
            if (/[0-9]/.test(t.textContent)) latin.push(`${k}: ${t.textContent.trim()}`)
            if (/[\u0966-\u096F]/.test(t.textContent)) deva++
          }
        }
      const v = document.querySelector('.status-bar .st.versions')?.textContent ?? ''
      return { latin, deva, versionsLatin: /\d/.test(v) && !/[\u0966-\u096F]/.test(v) }
    })
    ctx.check(
      nums.latin.length === 0 && nums.deva >= 10 && nums.versionsLatin,
      `Devanagari numerals: the header, its chips, the time bar and the status bar write ${nums.deva} figures in Devanagari digits, the versions keep their own${nums.latin.length ? ` (Latin digits: ${nums.latin.slice(0, 8).join(' | ')})` : ''}`,
    )
    await ctx.shot('shell-devanagari-numerals')
    await setNumerals('latin')
  })

  await ctx.step('shell: ⌘K command palette', async () => {
    const opener = page.getByRole('button', { name: 'Command palette' })
    await opener.focus()
    await page.keyboard.press('Meta+K')
    const dlg = page.getByRole('dialog', { name: 'Command palette' })
    await dlg.waitFor()
    const input = dlg.getByRole('combobox')
    ctx.check(await input.evaluate((el) => el === document.activeElement), 'the palette opens with focus in its field')
    const groups = await dlg.locator('.pal-g').allTextContents()
    ctx.check(groups.join(',') === 'Views,Charts,Commands', `groups Views, Charts, Commands (${groups.join(', ')})`)
    const viewPrev = await dlg.locator('.pal-prev').evaluate((el) => ({
      live: el.getAttribute('aria-live'),
      charts: el.querySelectorAll('figure.chart').length,
      rule: el.querySelector('.rule')?.textContent ?? '',
      detail: document.querySelector('.pal-i[aria-selected="true"] .t3')?.textContent ?? '',
      bodyH: document.querySelector('.pal-body').getBoundingClientRect().height,
    }))
    ctx.check(
      viewPrev.live === null && viewPrev.charts === 0 && viewPrev.rule.length > 40 && viewPrev.detail.length > 10 && !viewPrev.rule.includes(viewPrev.detail),
      `the first row (a view) previews what the view holds, not a chart and not the row's own detail again, and the pane is not a live region (${JSON.stringify(viewPrev)})`,
    )
    const cut = await dlg.locator('.pal-i .d > .m').evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent))
    ctx.check(cut.length === 0, `no row title is cut short; only the detail gives way (${cut.join(', ') || 'none cut'})`)
    // The clipped audit over the list: at the reference window no view row's description is ellipsized either.
    const viewCut = await dlg.locator('[role="group"][aria-label="Views"] .pal-i .t3').evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent))
    ctx.check(viewCut.length === 0, `no view row's description is cut short at ${await page.evaluate(() => innerWidth)} px (${viewCut.join(', ') || 'none cut'})`)
    // The keycap column sits 16 px from the list's divider, scrolling or not (a stable gutter its padding gives back).
    const capGap = () =>
      dlg.locator('.pal-list').evaluate((list) => {
        const cap = list.querySelector('.pal-i .kbds')
        return { gap: Math.round((list.getBoundingClientRect().right - 1 - cap.getBoundingClientRect().right) * 10) / 10, scrolls: list.scrollHeight > list.clientHeight }
      })
    const capFull = await capGap()
    // The list's scrollbar: a thin 6 px bar in the line-strong colour, the list inset 6 px on its left to match.
    const bar = await dlg.locator('.pal-list').evaluate((list) => {
      const cs = getComputedStyle(list)
      return { w: list.offsetWidth - list.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth), padL: cs.paddingLeft, padR: cs.paddingRight, scrolls: list.scrollHeight > list.clientHeight }
    })
    ctx.check(bar.scrolls && bar.w === 6 && bar.padL === '6px' && bar.padR === '0px', `the list scrolls behind a 6 px bar with 6 px on its other side (${JSON.stringify(bar)})`)
    // The field's rule stays the hairline while it has focus (no accent underline: the caret and the selection say it).
    const field = await dlg.locator('.pal-in').evaluate((el) => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--line)'
      el.appendChild(probe)
      const line = getComputedStyle(probe).color
      probe.remove()
      const cs = getComputedStyle(el)
      return { focusWithin: el.matches(':focus-within'), rule: cs.borderBottomColor, line, shadow: cs.boxShadow }
    })
    ctx.check(field.focusWithin && field.rule === field.line && field.shadow === 'none', `the focused field keeps its hairline rule, no accent underline (${JSON.stringify(field)})`)
    await ctx.shot('palette-open')
    await ctx.verifyNoDevStrings('palette')
    await ctx.verifyFonts('palette')
    await ctx.verifyHitTargets('palette')
    await ctx.verifyTypeAudit('palette')
    await input.fill('vrg')
    await page.waitForFunction(() => document.querySelector('.pal-i[aria-selected="true"] .d')?.textContent?.startsWith('Vargas'))
    const top = await dlg.locator('.pal-i[aria-selected="true"]').evaluate((el) => ({ under: [...el.querySelectorAll('u')].map((u) => u.textContent).join(''), id: el.id }))
    ctx.check(top.under === 'Vrg', `"vrg" selects Vargas with its matched letters underlined (${top.under})`)
    const capShort = await capGap()
    ctx.check(
      capFull.scrolls && !capShort.scrolls && Math.abs(capFull.gap - 16) <= 0.5 && Math.abs(capShort.gap - 16) <= 0.5,
      `the keycaps stay 16 px from the divider whether the list scrolls or not (${capFull.gap} px scrolling, ${capShort.gap} px not)`,
    )
    const lines = await page.evaluate(underlineFit)
    const cutLines = lines.filter((l) => l.clips.length)
    ctx.check(lines.length > 0 && cutLines.length === 0, `every match underline is painted inside its row, nothing clips it (${lines.length} underlines${cutLines.length ? `; clipped: ${cutLines.map((l) => `"${l.text}" at ${l.under} by ${l.clips.join(', ')}`).join('; ')}` : ''})`)
    const palClip = await page.evaluate(clippedLines, '.palette')
    ctx.check(palClip.bad.length === 0, `I8: no palette title or detail is clipped vertically (${palClip.n} checked${palClip.bad.length ? `; ${palClip.bad.join(', ')}` : ''})`)
    await ctx.shot('palette-underline', dlg)
    ctx.check((await input.getAttribute('aria-activedescendant')) === top.id, 'the field points at the selected option (aria-activedescendant)')
    await input.fill('Chennai')
    await page.waitForFunction(() => document.querySelector('.pal-i[aria-selected="true"]')?.textContent?.includes('E2E Chennai 1980'))
    await page.waitForTimeout(200)
    const pv = await dlg.locator('.pal-prev').evaluate((el) => {
      const box = el.querySelector('.pal-chart')
      const svg = box?.querySelector('svg.chart-svg')
      const lg = el.querySelector('.facts .lg')
      const frame = svg?.querySelector('.frame')
      const fb = frame?.getBoundingClientRect()
      const half = frame ? parseFloat(getComputedStyle(frame).strokeWidth) / 2 : 0
      const left = (s) => el.querySelector(s)?.getBoundingClientRect().left ?? NaN
      const probe = document.createElement('span')
      probe.style.color = 'var(--lagna)'
      el.appendChild(probe)
      const lagna = getComputedStyle(probe).color
      probe.remove()
      return {
        title: el.querySelector('.pt')?.textContent ?? '',
        rule: el.querySelector('.rule')?.textContent ?? '',
        hidden: box?.getAttribute('aria-hidden') ?? null,
        inert: !!box?.hasAttribute('inert'),
        w: box ? Math.round(box.getBoundingClientRect().width * 10) / 10 : 0,
        // The frame's outer edge against the title, the rule and the facts above and below it.
        frameW: fb ? Math.round((fb.width + 2 * half) * 10) / 10 : 0,
        inset: fb ? ['.pt', '.rule', '.facts'].map((s) => Math.round((fb.left - half - left(s)) * 10) / 10) : [],
        bodyH: document.querySelector('.pal-body').getBoundingClientRect().height,
        caption: [...(box?.querySelectorAll('.chart-caption') ?? [])].filter((c) => c.getClientRects().length).length,
        lg: lg ? getComputedStyle(lg).color : null,
        lagna,
        live: el.getAttribute('aria-live'),
      }
    })
    ctx.check(
      pv.title === 'E2E Chennai 1980' && !pv.rule.includes('E2E Chennai 1980') && /^Chennai.* · .*06:45 IST · UTC\+05:30$/.test(pv.rule),
      `a chart row previews that chart: its name once, then place and birth time with the zone ("${pv.rule}")`,
    )
    ctx.check(pv.hidden === 'true' && pv.inert && pv.live === null, 'the preview chart is a picture: aria-hidden and inert, in a pane that is not a live region')
    ctx.check(pv.w === 266 && pv.frameW === 266 && pv.inset.every((d) => Math.abs(d) <= 0.5) && pv.caption === 0, `the preview chart is 266 px, its frame flush with the title, rule and facts (frame ${pv.frameW} px, offsets ${pv.inset.join(' / ')} px), with no caption under it (${pv.caption})`)
    ctx.check(pv.bodyH === viewPrev.bodyH, `the palette keeps one height whatever the row previews (${viewPrev.bodyH} px for a view, ${pv.bodyH} px for a chart)`)
    ctx.check(pv.lg === pv.lagna, `the preview's lagna takes the lagna hue (${pv.lg} vs ${pv.lagna})`)
    await ctx.shot('palette-chart-preview')
    await input.fill('>theme')
    const onlyCommands = await dlg.locator('.pal-g').allTextContents()
    ctx.check(onlyCommands.join(',') === 'Commands', `">" keeps only commands (${onlyCommands.join(', ')})`)
    await input.fill('transit')
    await page.waitForFunction(() => document.querySelector('.pal-i[aria-selected="true"] .d')?.textContent?.startsWith('Transit'))
    const opt = await dlg.locator('.pal-i[aria-selected="true"]').evaluate((el) => ({ name: el.getAttribute('aria-label'), keys: el.getAttribute('aria-keyshortcuts') }))
    ctx.check(
      (await dlg.getByRole('option', { name: 'Transit, Current transits over the natal chart', exact: true }).count()) === 1 && opt.keys === '4',
      `an option is named "title, detail" with its digit in aria-keyshortcuts (${JSON.stringify(opt)})`,
    )
    await page.keyboard.press('Meta+Enter')
    const ran = await ctx
      .tab('Transit')
      .and(page.locator('[aria-selected="true"]'))
      .waitFor({ timeout: 2_000 })
      .then(() => true, () => false)
    await page.waitForTimeout(150)
    ctx.check(ran && (await dlg.count()) === 1, '⌘↵ runs the command (Transit shows) and keeps the palette open')
    await page.keyboard.press('Escape')
    await dlg.waitFor({ state: 'detached' })
    await page.waitForTimeout(100)
    ctx.check(await opener.evaluate((el) => el === document.activeElement), 'Esc closes the palette and returns focus to its opener')
    // A dialog opened from the palette, and one opened from that dialog, return focus to the palette's opener.
    await page.keyboard.press('Meta+K')
    await dlg.waitFor()
    await dlg.getByRole('combobox').fill('help')
    await page.waitForFunction(() => document.querySelector('.pal-i[aria-selected="true"] .d')?.textContent?.startsWith('Help'))
    await page.keyboard.press('Enter')
    const help = page.getByRole('dialog', { name: 'Help' })
    await help.waitFor()
    await help.getByRole('button', { name: 'Keyboard shortcuts' }).click()
    const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
    await sheet.waitFor()
    await page.waitForTimeout(150)
    ctx.check(await sheet.evaluate((d) => d.contains(document.activeElement)), 'palette → Help → Keyboard shortcuts: focus is inside the sheet')
    const heads = await sheet.getByRole('rowheader').count()
    const named = await sheet.getByRole('rowheader', { name: /\S/ }).count()
    const said = await sheet.locator('th[scope="row"] .sr-text').allTextContents()
    ctx.check(
      heads > 10 && named === heads && said.length === heads && said.includes('Command-K') && said.includes('1 to 8') && said.includes('Command-1 to Command-9') && !said.some((t) => /[⌘⌥⇧↵←→↑↓…]/.test(t)),
      `every row header of the shortcuts sheet names its keys in words (${named} of ${heads}: ${said.slice(0, 5).join(' | ')} …)`,
    )
    // The caps say what is bound: the view digits 1 to 8 (Updated, INT-R w2a f2, S2 §12 R5: they skipped 6 while Yogas
    // was absent; S2's view is registered now), and the minus key is one glyph (U+2212): five caps, the chart jump's and
    // the daśā zoom's, then (Updated, Port-C green item 0) the instruments' rows, the Sandhi window, the River zoom and
    // the Strands window.
    const capRows = await sheet.locator('th[scope="row"]').evaluateAll((ths) =>
      ths.map((th) => {
        const out = []
        const walk = (n) => {
          for (const c of n.childNodes) {
            if (c.nodeType === 3) out.push(c.textContent.trim())
            else if (c.tagName === 'KBD') out.push(c.textContent)
            else walk(c)
          }
        }
        const caps = th.querySelector('[aria-hidden="true"]')
        if (caps) walk(caps)
        return out.filter(Boolean).join(' ').replace(/ ,/g, ',')
      }),
    )
    const viewRow = capRows.find((t) => t.startsWith('1 …') && !t.includes('9'))
    const minus = capRows.join(' ').match(/[-−]/g) ?? []
    ctx.check(viewRow === '1 … 8' && minus.length === 5 && minus.every((c) => c === '−'), `the view-digit caps list only bound digits and every minus cap is U+2212 (${viewRow}; minus caps ${JSON.stringify(minus)})`)
    await page.keyboard.press('Escape')
    await sheet.waitFor({ state: 'detached' })
    await page.waitForTimeout(150)
    ctx.check(await opener.evaluate((el) => el === document.activeElement), 'Esc closes the sheet and focus returns to the palette’s opener, not the body')
    // The switch commits in a transition (TabContent), so the palette may detach a frame before the tab reads selected.
    await ctx.palette('overview', 'Overview')
    const t0 = Date.now()
    const switched = await ctx
      .tab('Overview')
      .and(page.locator('[aria-selected="true"]'))
      .waitFor({ timeout: 2_000 })
      .then(() => true, () => false)
    ctx.check(switched, `↵ on a view row switches to it (${Date.now() - t0} ms after the palette closed)`)
  })

  await ctx.step('shell: digits 1–8 switch sections, each its fixed slot (D29 inert when off)', async () => {
    await page.locator('.chart-header .chart-name').click() // focus out of any field
    const tabsNow = await page.getByRole('tablist', { name: 'Workspace' }).getByRole('tab').evaluateAll((ts) => ts.map((t) => ({ name: t.textContent.replace(/^\d/, ''), keys: t.getAttribute('aria-keyshortcuts'), cap: t.querySelector('kbd')?.textContent ?? '' })))
    // Each section keeps the design's fixed digit (DESIGN §5 View bar): Yogas 6, Jaimini 7, Pañcāṅga 8. Updated (INT-R
    // w2a f2, S2 §12 R5): S2's Yogas view is registered, so 6 is bound (it was unbound while Yogas was absent).
    const slots = [1, 2, 3, 4, 5, 6, 7, 8]
    ctx.check(
      tabsNow.map((l) => l.name).join(',') === 'Overview,Vargas,Daśā,Transit,Strength,Yogas,Jaimini,Pañcāṅga' && tabsNow.every((l, i) => l.keys === String(slots[i]) && l.cap === String(slots[i])),
      `view bar: ${tabsNow.map((l) => `${l.cap} ${l.name}`).join(', ')} (fixed slots; Notes omitted)`,
    )
    const labels = []
    tabsNow.forEach((l, i) => (labels[slots[i] - 1] = l))
    await page.evaluate(() => {
      window.__keyAt = []
      window.addEventListener('keydown', (e) => window.__keyAt.push(e.timeStamp), { capture: true })
      performance.clearMarks()
    })
    const order = [2, 3, 4, 5, 6, 7, 8, 1, 3]
    const ids = ['overview', 'vargas', 'dashas', 'transits', 'strength', 'yogas', 'jaimini', 'panchanga']
    const timing = []
    const missed = []
    for (const d of order) {
      // The mark comes from a passive effect, which runs after the commit that flips aria-selected: wait for both. A
      // press counts as marked only when the count of its tab's marks rose past `seen`: a digit pressed twice (3) would
      // otherwise be timed from the first press's mark, a negative time, and never be counted as missed (r2-1).
      const seen = await page.evaluate((id) => performance.getEntriesByName(`tab:${id}`).length, ids[d - 1])
      await page.keyboard.press(String(d))
      await page.waitForFunction((label) => document.querySelector('[role="tablist"][aria-label="Workspace"] [aria-selected="true"]')?.textContent?.endsWith(label), labels[d - 1].name, { timeout: 5_000 })
      await page.waitForFunction(([id, n]) => performance.getEntriesByName(`tab:${id}`).length > n, [ids[d - 1], seen], { timeout: 5_000 }).catch(() => undefined)
      const r = await page.evaluate(([id, n]) => {
        const marks = performance.getEntriesByName(`tab:${id}`)
        const key = window.__keyAt[window.__keyAt.length - 1]
        const panel = document.activeElement?.closest('.tab-panel')
        const wr = document.querySelector('.workspace').getBoundingClientRect()
        const pr = panel?.getBoundingClientRect()
        return { ms: marks.length > n ? Math.round(marks[marks.length - 1].startTime - key) : null, focused: !!panel && panel.getClientRects().length > 0 && pr.bottom > wr.top + 1 && pr.top < wr.bottom - 1 }
      }, [ids[d - 1], seen])
      timing.push(`${d} ${ids[d - 1]} ${r.ms} ms${r.focused ? '' : ' (focus not in the panel)'}`)
      if (r.ms === null || !r.focused) missed.push(`digit ${d}: tab mark ${r.ms === null ? 'missing' : 'present'}, focus in the panel ${r.focused}`)
    }
    ctx.check(missed.length === 0, `digits switch sections, focus the section and mark tab:<id> (key to mark: ${timing.join('; ')})${missed.length ? `; ${missed.join('; ')}` : ''}`)
    await page.keyboard.press('9')
    await page.waitForTimeout(200)
    ctx.check(await sel('Daśā'), 'digit 9 (Notes, omitted) does nothing')
    const panels = await page.locator('.tab-panel').evaluateAll((ps) => ({ all: ps.length, shown: ps.filter((p) => p.getClientRects().length).length }))
    ctx.check(panels.shown === 1 && panels.all >= 8, `visited sections stay mounted, one shown (${panels.all} panels, ${panels.shown} shown; P1 <Activity>)`)

    // At 1280×720 (inspector docked) the content scrolls: each section comes back at the offset it was left at, none
    // takes the offset of the section before, and the panel that takes focus lies in the content region.
    await setWindow(ctx, 1280, 720)
    const shownSec = (name) => page.waitForFunction((label) => document.querySelector('[role="tablist"][aria-label="Workspace"] [aria-selected="true"]')?.textContent?.endsWith(label), name, { timeout: 5_000 })
    const scrollTo = (share) =>
      page.locator('.workspace').evaluate(async (el, f) => {
        el.scrollTop = Math.round((el.scrollHeight - el.clientHeight) * f)
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        return { top: Math.round(el.scrollTop), max: el.scrollHeight - el.clientHeight }
      }, share)
    // Updated (INT-R): Daśā fits the content region since U4 (its tree scrolls inside its own panel), so it is no
    // longer the scrolled section the order turns on: Strength is scrolled first, then Vargas is left at its top (it
    // must not take Strength's offset), Pañcāṅga at its bottom, and Daśā, which does not scroll, comes back at 0.
    const ORDER = [5, 2, 8, 3]
    const left = {}
    for (const [d, share] of [
      [5, 0.4],
      [2, 0],
      [8, 1],
      [3, 0.6],
    ]) {
      await page.keyboard.press(String(d))
      await shownSec(labels[d - 1].name)
      await page.waitForTimeout(150)
      left[d] = await scrollTo(share)
    }
    const back = []
    for (const d of ORDER) {
      await page.keyboard.press(String(d))
      await shownSec(labels[d - 1].name)
      await page.waitForTimeout(150)
      const r = await page.evaluate(() => {
        const ws = document.querySelector('.workspace')
        const a = document.activeElement
        const wr = ws.getBoundingClientRect()
        const ar = a.getBoundingClientRect()
        return { top: Math.round(ws.scrollTop), panel: a.classList.contains('tab-panel') && a.getClientRects().length > 0, meets: ar.bottom > wr.top + 1 && ar.top < wr.bottom - 1 }
      })
      back.push({ name: labels[d - 1].name, ...r, want: left[d].top, max: left[d].max })
    }
    if (back.some((b) => !b.panel || !b.meets)) await ctx.shot('FAILED-1280x720-section-focus')
    ctx.check(
      left[5].top > 100 && left[2].max > 100 && back.every((b) => Math.abs(b.top - b.want) <= 1 && b.panel && b.meets),
      `1280×720: each section comes back where it was left, its panel focused inside the content region (${back.map((b) => `${b.name} ${b.want} of ${b.max}: back at ${b.top}${b.panel ? '' : ', focus not on the panel'}${b.meets ? '' : ', focus outside the content'}`).join('; ')})`,
    )
    // The offsets are remembered: leave these sections at the top for the steps that follow.
    for (const d of [3, 5, 8]) {
      await page.keyboard.press(String(d))
      await shownSec(labels[d - 1].name)
      await scrollTo(0)
    }
    await setWindow(ctx, 1440, 900)

    // D29 (WCAG 2.1.4): turn single-key shortcuts off from the palette (the Settings row is inactive until U8a
    // activates it); digits are inert, chords still work; turn them back on.
    await ctx.palette('single-key', 'Turn off single-key shortcuts')
    await page.locator('.chart-header .chart-name').click()
    ctx.check((await page.locator('.viewbar .sec kbd').count()) === 0, 'with single-key shortcuts off the view bar shows no digit caps')
    const keysAttr = await page.getByRole('tablist', { name: 'Workspace' }).getByRole('tab').evaluateAll((ts) => ts.filter((t) => t.hasAttribute('aria-keyshortcuts')).length)
    ctx.check(keysAttr === 0, `and no section advertises a digit in aria-keyshortcuts (${keysAttr})`)
    const before = await page.getByRole('tablist', { name: 'Workspace' }).getByRole('tab', { selected: true }).textContent()
    await page.keyboard.press('2')
    await page.keyboard.press('Shift+Slash')
    await page.waitForTimeout(250)
    const after = await page.getByRole('tablist', { name: 'Workspace' }).getByRole('tab', { selected: true }).textContent()
    ctx.check(after === before && (await page.getByRole('dialog', { name: 'Keyboard shortcuts' }).count()) === 0, `with single-key shortcuts off, digits and ? do nothing (D29; still on ${after})`)
    await page.locator('.idrow .hchip.profile').click()
    const menuKeys = await page.getByRole('menu', { name: 'Calculation' }).getByRole('menuitem').evaluateAll((els) => els.map((e) => e.getAttribute('aria-keyshortcuts') ?? ''))
    ctx.check(JSON.stringify(menuKeys) === '["Meta+,","",""]', `the calculation menu drops the ? chord while it is inert (${JSON.stringify(menuKeys)})`)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Meta+K')
    const dlg = page.getByRole('dialog', { name: 'Command palette' })
    await dlg.waitFor()
    ctx.check(await dlg.isVisible(), 'chords still work with single-key shortcuts off')
    await dlg.getByRole('combobox').fill('help')
    await page.waitForFunction(() => document.querySelector('.pal-i[aria-selected="true"] .d')?.textContent?.startsWith('Help'))
    await page.keyboard.press('Enter')
    const help = page.getByRole('dialog', { name: 'Help' })
    await help.waitFor()
    const helpText = (await help.locator('p').first().textContent()) ?? ''
    ctx.check((await help.locator('kbd', { hasText: '?' }).count()) === 0 && !/keyboard shortcuts\./.test(helpText), `Help does not advertise the inert ? (D29): "${helpText}"`)
    await page.keyboard.press('Escape')
    await help.waitFor({ state: 'detached' })
    await ctx.palette('single-key', 'Turn on single-key shortcuts')
    // Updated (INT-R w2a f2, S2 §12 R4): eight sections now carry a digit (Yogas is registered at 6).
    const caps = await page.locator('.viewbar .sec kbd').allTextContents()
    ctx.check(caps.join(' ') === '1 2 3 4 5 6 7 8', `single-key shortcuts back on: digit caps return (${caps.join(' ')})`)
    // The switch is a display patch, saved once the app has been idle 300 ms (state.tsx DISPLAY_SAVE_IDLE_MS). The step
    // ends on the saved setting, so the next step begins on it: the harness reads the saved settings as a step begins and
    // puts them back after a throw (review 1 of the shell's wave-3 fixes: the next step read the unsaved `false`, threw,
    // and the harness turned single-key shortcuts off, so the zoom step's `.` on Transit moved no instant).
    let saved = null
    for (let i = 0; i < 30 && saved !== true; i += 1) {
      if (i) await page.waitForTimeout(100)
      saved = await page.evaluate(async () => {
        const r = await window.jyotish.getSettings()
        return r.ok ? r.value.display.ui.singleKeyShortcuts : null
      })
    }
    ctx.check(saved === true, `the palette's turn-on is saved: the saved settings read single-key shortcuts on (${saved})`)
  })

  await ctx.step('shell: chart tabs keep their own view state', async () => {
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const names = async () => tabs.getByRole('tab').evaluateAll((ts) => ts.map((t) => t.getAttribute('aria-label')))
    const CHENNAI = 'E2E Chennai 1980'
    const DST = 'E2E DST ambiguity'
    // Three chart tabs: the golden path's Chennai chart first, the DST chart (the dst step's) and a chart of the step's
    // own, which × closes and the step deletes again. Whatever the steps before left open is closed first, whichever of
    // them ran: the boot step's sample (`Delhi 2000 (sample)`, before Chennai, gone only after a reload), the library
    // step's `E2E Cleared new person` (review 1 of the shell's wave-3 fixes: a run of boot, new-chart, dst and shell
    // kept the sample, so ⌘1 showed it, not Chennai, and the step threw). The keys below follow the tabs open.
    const OWN = 'E2E Tab state'
    try {
      for (const n of (await names()).slice(1)) if (n !== CHENNAI && n !== DST) await tabs.getByRole('tab', { name: n, exact: true }).locator('.tab-x').click()
      await newChart(page, OWN)
      await tabs.getByRole('tab', { name: DST, exact: true }).click()
      await page.locator('.chart-header .chart-name', { hasText: DST }).waitFor()
      const open = await names()
      const charts = open.slice(1)
      const other = charts.find((n) => n !== CHENNAI && n !== DST) ?? ''
      // ⌘n shows the n-th chart tab
      const dstAt = charts.indexOf(DST) + 1
      ctx.check(open[0] === 'Home' && charts.length === 3 && charts[0] === CHENNAI && dstAt > 1 && other === OWN, `open chart tabs: ${open.join(' | ')}`)
      // The Moon porthole: the engine's phase at birth drawn at 16 px before the name, a picture (aria-hidden); the
      // true lit fraction is in the tab's description.
      const orbs = await tabs.getByRole('tab').evaluateAll((ts) =>
        ts
          .filter((t) => t.getAttribute('aria-label') !== 'Home')
          .map((t) => {
            const o = t.querySelector('svg.orb')
            const r = o?.getBoundingClientRect()
            const nameR = t.querySelector('.tab-name').getBoundingClientRect()
            const desc = (t.getAttribute('aria-describedby') ?? '')
              .split(/\s+/)
              .map((id) => document.getElementById(id)?.textContent ?? '')
              .join(' ')
            return {
              tab: t.getAttribute('aria-label'),
              size: r ? `${r.width}×${r.height}` : 'none',
              hidden: o?.getAttribute('aria-hidden') ?? null,
              lit: o?.querySelector('path.lit')?.getAttribute('d')?.length ?? 0,
              before: !!r && r.right <= nameR.left && Math.abs((r.top + r.bottom) / 2 - (nameR.top + nameR.bottom) / 2) <= 1.5,
              said: /Moon at birth (waxing|waning), \d{1,3}\.\d percent lit\./.exec(desc)?.[0] ?? null,
            }
          }),
      )
      ctx.check(
        orbs.length === charts.length && orbs.every((o) => o.size === '16×16' && o.hidden === 'true' && o.lit > 10 && o.before && o.said),
        `every chart tab draws the 16 px Moon porthole before its name, a picture whose lit fraction the description reads (${orbs.map((o) => `${o.tab}: ${o.size}, "${o.said}"${o.before ? '' : ', not before the name'}`).join('; ')})`,
      )
      // Each chart tab keeps its section and its view state (a Pañcāṅga date, a Daśā expansion) across ⌘1 / ⌘n, and a
      // switch from focus in the content leaves focus on the chart name.
      const focusNow = () => page.evaluate(() => ({ body: document.activeElement === document.body || !document.activeElement, name: !!document.activeElement?.classList.contains('chart-name') }))
      await ctx.openTab('Vargas')
      await page.keyboard.press('Meta+1')
      await page.locator('.chart-header .chart-name', { hasText: 'E2E Chennai 1980' }).waitFor()
      await ctx.openTab('Pañcāṅga')
      const pvDate = page.locator('.tab-panel:visible #pv-date')
      await pvDate.fill('2030-01-15')
      await pvDate.press('Enter')
      await page.waitForTimeout(300)
      await pvDate.focus()
      await page.keyboard.press(`Meta+${dstAt}`)
      await page.locator('.chart-header .chart-name', { hasText: DST }).waitFor()
      const f1 = await focusNow()
      ctx.check(await sel('Vargas'), 'the DST tab kept Vargas while another tab showed Pañcāṅga')
      ctx.check(!f1.body && f1.name, `⌘${dstAt} from the Pañcāṅga date field leaves focus on the chart name, not the body (${JSON.stringify(f1)})`)
      await ctx.openTab('Daśās')
      const grid = page.locator('.tab-panel:visible [role="treegrid"]').first()
      // The first collapsed mahādaśā, by its place among the level-1 rows.
      const mdRows = grid.locator('tr[aria-level="1"]')
      const rowAt = await mdRows.evaluateAll((trs) => trs.findIndex((tr) => tr.getAttribute('aria-expanded') === 'false'))
      const opened = mdRows.nth(rowAt)
      const rowText = ((await opened.locator('td').first().textContent()) ?? '').trim()
      await opened.locator('button.twisty').click()
      ctx.check(rowAt >= 0 && (await opened.getAttribute('aria-expanded')) === 'true', `a Daśā mahādaśā row expands on the DST tab (${rowText}, MD row ${rowAt + 1})`)
      await opened.focus()
      await page.keyboard.press('Meta+1')
      await page.locator('.chart-header .chart-name', { hasText: 'E2E Chennai 1980' }).waitFor()
      const f2 = await focusNow()
      const pv = await page.evaluate(() => ({ n: document.querySelectorAll('#pv-date').length, v: document.querySelector('.tab-panel #pv-date')?.value ?? null }))
      ctx.check(await sel('Pañcāṅga'), 'the Chennai tab kept Pañcāṅga')
      ctx.check(pv.v === '2030-01-15' && pv.n === 1, `and its Pañcāṅga date (${pv.v}; ${pv.n} date field in the page: a hidden tab is kept detached)`)
      ctx.check(!f2.body && f2.name, `⌘1 from a Daśā row leaves focus on the chart name, not the body (${JSON.stringify(f2)})`)
      await page.keyboard.press(`Meta+${dstAt}`)
      await page.locator('.chart-header .chart-name', { hasText: DST }).waitFor()
      const kept = await page.locator('.tab-panel:visible [role="treegrid"]').first().locator('tr[aria-level="1"]').nth(rowAt).evaluate((tr) => ({ x: tr.getAttribute('aria-expanded'), text: tr.querySelector('td').textContent.trim() }))
      ctx.check((await sel('Daśā')) && kept.x === 'true' && kept.text === rowText, `the DST tab kept Daśā and the expanded row (${kept.text}: aria-expanded ${kept.x})`)
      await page.keyboard.press('Meta+1')
      await page.locator('.chart-header .chart-name', { hasText: 'E2E Chennai 1980' }).waitFor()
      const meta = await tabs.getByRole('tab', { name: 'E2E Chennai 1980' }).locator('.tab-meta').textContent()
      ctx.check(/^[A-Z][a-z]{1,2} · [A-Z][a-z]{1,2}$/.test(meta ?? ''), `the tab shows lagna · Moon sign (${meta})`)
      // Added (Cohesion #23): the current tab's tooltip writes the term capitalised (`Mīna Lagna, Moon in Kumbha`), as the
      // intake, the option labels and the header write it (it read `Mīna lagna`).
      const tabTitle = (await tabs.getByRole('tab', { name: 'E2E Chennai 1980' }).getAttribute('title')) ?? ''
      ctx.check(/^E2E Chennai 1980: \S+ Lagna, Moon in \S+ \(Command-\d\)\. Delete closes the tab\.$/.test(tabTitle), `the tab's tooltip names the Lagna with its capital (“${tabTitle}”)`)
      ctx.check((await tabs.locator('.tab-conf').count()) === 0, 'no ±time chip on tabs whose birth time is exact')
      await ctx.shot('shell-tabs', page.locator('.app-toolbar'))
      // Close the third tab with its ×, and the DST tab with Delete on the focused tab.
      await tabs.getByRole('tab', { name: other, exact: true }).locator('.tab-x').click()
      ctx.check((await names()).join(' | ') === `Home | ${CHENNAI} | ${DST}`, `× closes a tab (${other}): ${(await names()).join(' | ')}`)
      ctx.check((await tabs.getByRole('tab', { name: 'E2E Chennai 1980' }).getAttribute('aria-selected')) === 'true', 'closing another tab keeps the shown one')
      // The new-chart intake is a modal sheet over the chart (DESIGN §5 Intake sheet; I2). Updated (INT-R): the intake
      // was a route whose chart tabs stayed usable beside it; the sheet's scrim covers them, so a tab is closed between
      // two openings and what survives is the draft, not an open form. The chart tablist keeps one tab stop under the
      // sheet; Esc (from a field too) closes a new chart's sheet without asking and keeps the draft, which the next New
      // chart brings back; Clear ends it.
      const sheet = page.getByRole('dialog', { name: 'New chart' })
      await page.getByRole('button', { name: 'New chart' }).first().click()
      await sheet.waitFor()
      await page.locator('#bf-name').fill('E2E typed, not saved')
      const stops = await tabs.getByRole('tab').evaluateAll((ts) => ts.filter((t) => t.tabIndex === 0).length)
      ctx.check(stops === 1, `with the intake showing, the chart tablist has one tab stop (${stops})`)
      const under = await page.evaluate(() => ({ chart: document.querySelector('.chart-header .chart-name')?.textContent ?? null, route: document.querySelectorAll('#form-h, .form-wrap').length }))
      ctx.check(under.chart === 'E2E Chennai 1980' && under.route === 0, `the sheet lies over the chart it was opened from (${under.chart}), with no route heading behind the scrim (${under.route})`)
      await page.locator('#bf-name').focus()
      await page.keyboard.press('Escape')
      await sheet.waitFor({ state: 'detached', timeout: 3_000 })
      ctx.check((await page.getByRole('dialog').count()) === 0, 'Esc in a field of the new-chart intake closes it without asking (a new chart keeps its draft)')
      await tabs.getByRole('tab', { name: 'E2E DST ambiguity' }).locator('.tab-x').click()
      await page.waitForTimeout(150)
      await page.getByRole('button', { name: 'New chart' }).first().click()
      await sheet.waitFor()
      ctx.check(
        (await page.locator('#bf-name').inputValue()) === 'E2E typed, not saved' && (await names()).join(' | ') === 'Home | E2E Chennai 1980',
        `the next New chart brings the draft back, also after a tab was closed meanwhile (tabs: ${(await names()).join(' | ')})`,
      )
      await ctx.shot('shell-intake-draft')
      await sheet.getByRole('button', { name: 'Clear', exact: true }).click()
      ctx.check((await page.locator('#bf-name').inputValue()) === '', 'Clear empties the intake and ends its draft')
      await sheet.getByRole('button', { name: /^Cancel/ }).click()
      const cancelled = await sheet.waitFor({ state: 'detached', timeout: 3_000 }).then(() => true, () => false)
      const chartShown = await page.locator('.chart-header .chart-name', { hasText: 'E2E Chennai 1980' }).waitFor().then(() => true, () => false)
      ctx.check(cancelled && chartShown, `Cancel closes the intake; the chart under it shows (sheet closed ${cancelled}, chart shown ${chartShown})`)
      // An edit with changes asks before it is discarded: Esc asks "Discard changes to ‘<chart>’?" with Keep editing
      // focused; Keep editing keeps the sheet and its text; Discard closes it over the unchanged chart.
      const editSheet = page.getByRole('dialog', { name: 'Edit birth data' })
      await page.locator('.chart-header .hchip.edit').click()
      await editSheet.waitFor()
      await page.locator('#bf-name').fill('E2E Chennai 1980 edited')
      await page.locator('#bf-name').focus()
      await page.keyboard.press('Escape')
      const ask = page.getByRole('dialog', { name: 'Discard changes to ‘E2E Chennai 1980’?' })
      await ask.waitFor({ timeout: 3_000 })
      ctx.check(
        await ask.evaluate((d) => d.contains(document.activeElement) && document.activeElement.textContent.trim() === 'Keep editing'),
        'Esc in an edited intake asks "Discard changes to ‘E2E Chennai 1980’?", Keep editing focused',
      )
      await ctx.shot('shell-intake-discard')
      await ask.getByRole('button', { name: 'Keep editing' }).click()
      await ask.waitFor({ state: 'detached' })
      await page.waitForTimeout(150)
      ctx.check((await page.locator('#bf-name').inputValue()) === 'E2E Chennai 1980 edited' && (await editSheet.count()) === 1, 'Keep editing keeps the sheet and its text')
      await page.locator('#bf-name').focus()
      await page.keyboard.press('Escape')
      await ask.waitFor()
      await ask.getByRole('button', { name: 'Discard', exact: true }).click()
      await editSheet.waitFor({ state: 'detached', timeout: 3_000 })
      const after = (await page.locator('.chart-header .chart-name').textContent()) ?? ''
      ctx.check(after === 'E2E Chennai 1980' && (await page.getByRole('dialog').count()) === 0, `Discard closes the edit; the chart under it is unchanged (${after})`)
      // The DST chart again, from the library through the palette, for the Delete check.
      await ctx.palette('DST ambiguity', 'E2E DST ambiguity')
      await page.locator('.chart-header .chart-name', { hasText: 'E2E DST ambiguity' }).waitFor()
      // Delete right after the click: the click's activation is a transition, and Delete must still close the focused tab.
      await tabs.getByRole('tab', { name: 'E2E DST ambiguity' }).click()
      await tabs.getByRole('tab', { name: 'E2E DST ambiguity' }).focus()
      await page.keyboard.press('Delete')
      ctx.check((await names()).join(' | ') === 'Home | E2E Chennai 1980', `Delete on a focused tab closes it: ${(await names()).join(' | ')}`)
      await page.locator('.chart-header .chart-name', { hasText: 'E2E Chennai 1980' }).waitFor()
      await page.waitForTimeout(100)
      ctx.check(
        await tabs.getByRole('tab', { name: 'E2E Chennai 1980' }).evaluate((el) => el === document.activeElement && el.getAttribute('aria-selected') === 'true'),
        'focus moves to the tab that now shows',
      )
      // The Pañcāṅga date moved the Chennai tab's view instant (IK §10, I5: one instant per tab), which the time bar names
      // beside the chain; its Now puts the tab back at now, where the steps after read the time bar. (Review 1 rerun: left
      // at 2030, the chip took the strips' room, and the inspector step's ribbon and the zoom steps' strips read short.)
      const chip = page.locator('.timebar .inst-instant')
      const named = (await chip.count()) ? ((await chip.textContent()) ?? '').replace(/\s+/g, ' ').trim() : ''
      if (named) await chip.locator('button.linklike').click()
      await chip.waitFor({ state: 'detached', timeout: 3_000 })
      ctx.check(/^at 2030-01-1[56] /.test(named), `the Pañcāṅga date moved the tab's instant, which the time bar names (“${named}”); its Now puts the tab back at now, the chip gone`)
    } finally {
      // Whatever happened above, the steps after this one find what it leaves when it passes: Home and the Chennai tab,
      // shown, at now, on the Overview. (Review 2 of Port-C: a throw after the Pañcāṅga date left the Chennai tab at 2030
      // and the DST and third tabs open, and six checks of later steps failed on what this one left.)
      await closeModals(page)
      const chennai = tabs.getByRole('tab', { name: CHENNAI, exact: true })
      await chennai.click()
      await page.locator('.chart-header .chart-name', { hasText: CHENNAI }).waitFor()
      const chip = page.locator('.timebar .inst-instant')
      if (await chip.count()) {
        await chip.locator('button.linklike').click()
        await chip.waitFor({ state: 'detached', timeout: 3_000 })
      }
      for (const n of (await names()).slice(1)) if (n !== CHENNAI) await tabs.getByRole('tab', { name: n, exact: true }).locator('.tab-x').click()
      const removed = await deleteCharts(page, [OWN])
      ctx.check(removed === 1, `the chart this step opened for its third tab is deleted from the library again (${removed})`)
      await page.locator('.chart-header .chart-name', { hasText: CHENNAI }).waitFor()
      await ctx.openTab('Overview')
    }
  })

  await ctx.step('shell: a re-shown tab paints its settled layout from its first frame, every section of the sample chart at 1440 and 1280 (U1, SCOPE C147, C148)', async () => {
    // Each section is shown on the chart's tab until nothing in it is busy, Home is shown, and the tab is shown again:
    // the first two frames it paints hold every box the content region shows where it settles, within 1 px, and the
    // status bar's items it settles with. Before C147 the tab's host joined the document after its content had
    // measured: Daśās painted two frames without its lanes, its panels 162 px higher, Yogas' panels were 360 px tall
    // instead of 644, and Transit's legend 214 px off. After it (detail-QA round 1, G1): at 1440 × 900 the Overview's
    // slot charts painted their first frame 4 px small (322 px for 326), Transit's Saturn panel painted two frames
    // 26 px tall with its drawing and table 26 px low, and at 1280 × 900 the status bar painted a frame with every item
    // drawn. That panel lies below the fold, so Transit is read again scrolled to it: the content region puts the
    // offset back on the switch (U1), and a reader who left the ledger on the screen sees it in the first frame. That
    // read stays, but it passes on code that asks the engine again on the re-show wherever the first answer for the
    // key came within 150 ms; test/ui/swr.test.ts's re-show cases are its guard that always fails on that code (C148).
    // The chart is the sample, reopened by a reload with no last chart (SCOPE C148): its status bar gives way to `+1`
    // at 1280 on the chart and not on Home, so a bar fitted a frame late draws every item in the first frame and the
    // read fails; the Chennai chart's bar fits at both widths, where that read could not fail. The Chennai tab is
    // reopened the same way after.
    const CHENNAI = 'E2E Chennai 1980'
    const SAMPLE = 'Delhi 2000 (sample)'
    const LAST_KEY = 'jyotish.ui.lastChartId.v1'
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const chennaiId = await page.evaluate(async (n) => (await window.jyotish.listCharts()).value.find((c) => c.name === n)?.id ?? null, CHENNAI)
    if (!chennaiId) throw new Error(`${CHENNAI} is not in the library`)
    // the app reloaded on the chart it opens at boot: the last opened saved chart (`id`), else the sample
    const reopen = async (id, name) => {
      await page.evaluate(({ key, v }) => (v ? localStorage.setItem(key, v) : localStorage.removeItem(key)), { key: LAST_KEY, v: id })
      await page.reload()
      await page.locator('.chart-header .chart-name', { hasText: name }).waitFor({ timeout: 60_000 })
      await page.evaluate(() => document.fonts.ready)
    }
    const names = async () => tabs.getByRole('tab').evaluateAll((ts) => ts.map((t) => t.getAttribute('aria-label')).join(' | '))
    try {
      await reopen(null, SAMPLE)
      ctx.check((await names()) === `Home | ${SAMPLE}`, `reloaded with no last chart, the app opens the sample chart's tab (${await names()})`)
      for (const [w, h] of [
        [1440, 900],
        [1280, 900],
      ]) {
        await setWindow(ctx, w, h)
        const vp = await page.evaluate(() => `${innerWidth} × ${innerHeight}`)
        // each read's status bar on Home and settled on the chart
        const bars = []
        for (const [label, at] of [...VIEWS.map((v) => [v, null]), ['Transits', '.tr-saturn']]) {
          await ctx.openTab(label)
          await page
            .waitForFunction(() => [...document.querySelectorAll('.tab-host .tab-panel')].some((e) => e.getClientRects().length > 0 && !e.matches('[aria-busy="true"]') && !e.querySelector('[aria-busy="true"]')), null, { timeout: 10_000 })
            .catch(() => undefined)
          // `at`: the content region scrolled so the element's top is 40 px below the region's (null when it is not shown)
          if (at) await page.waitForFunction((css) => [...document.querySelectorAll(`.tab-host ${css}`)].some((e) => e.getClientRects().length > 0), at, { timeout: 10_000 }).catch(() => undefined)
          const left = at
            ? await page.evaluate((css) => {
                const m = document.querySelector('main#main')
                const el = [...document.querySelectorAll(`.tab-host ${css}`)].find((e) => e.getClientRects().length > 0)
                if (!el) return null
                m.scrollTop += el.getBoundingClientRect().top - m.getBoundingClientRect().top - 40
                return Math.round(m.scrollTop)
              }, at)
            : 0
          await page.waitForTimeout(500)
          await ctx.home()
          const r = await page.evaluate(reshownFrames, SAMPLE)
          await page.locator('.chart-header .chart-name', { hasText: SAMPLE }).waitFor()
          const back = await page.evaluate(() => Math.round(document.querySelector('main#main').scrollTop))
          // the offset is remembered per tab and section: Transit is left at its top for the reads that follow
          if (at) await page.evaluate(() => void (document.querySelector('main#main').scrollTop = 0))
          const faults = reshownFaults(r)
          const where = at ? `${label} scrolled to ${at} (${left === null ? 'not shown' : `left at ${left} px, back at ${back}`})` : label
          bars.push({ where, home: r?.home ?? '', chart: r?.settledBar ?? '' })
          ctx.check(
            faults.length === 0 && (await sel(label)) && (!at || (left > 0 && Math.abs(back - left) <= 1)),
            `${where} shown again at ${vp}: its first two frames hold its ${r?.settled?.length ?? 0} boxes where they settle, within 1 px, and the status bar's ${r?.settledBar ?? ''}${faults.length ? ` (${faults.slice(0, 4).join('; ')}${faults.length > 4 ? `; ${faults.length - 4} more` : ''})` : ''}`,
          )
        }
        if (w === 1280)
          ctx.check(
            bars.every((b) => /\+\d+$/.test(b.chart) && b.home !== '' && !/\+\d/.test(b.home)),
            `at ${vp} the sample chart's status bar gives way to +n on the chart and not on Home, in every read, so the status-bar read can fail (${bars.map((b) => `${b.where}: Home “${b.home}”, chart “${b.chart}”`).join('; ')})`,
          )
      }
    } finally {
      await closeModals(page)
      await setWindow(ctx, 1440, 900)
      await reopen(chennaiId, CHENNAI)
      ctx.check((await names()) === `Home | ${CHENNAI}`, `reloaded on the Chennai chart, the steps after find Home and its tab (${await names()})`)
      await ctx.openTab('Overview')
    }
  })

  await ctx.step('shell: inspector and time bar', async () => {
    // Docked by default at 1280 CSS px and up; while it shows the view bar has no toggle. Hidden (⌥⌘I or the
    // palette), the view bar offers the toggle back.
    const docked = await page.evaluate(() => ({ vw: innerWidth, w: document.querySelector('.inspector')?.getBoundingClientRect().width ?? 0, drawer: !!document.querySelector('.inspector.drawer'), toggle: document.querySelectorAll('.viewbar .ins-toggle').length }))
    ctx.check(docked.w === 320 && !docked.drawer && docked.toggle === 0, `at ${docked.vw} CSS px the 320 px inspector is docked by default and the view bar offers no toggle while it shows (${JSON.stringify(docked)})`)
    await page.locator('.inspector .ins-h').focus()
    await page.keyboard.press('Alt+Meta+KeyI')
    await page.locator('.inspector').waitFor({ state: 'detached' })
    const toggle = page.locator('.viewbar .ins-toggle')
    await page.waitForTimeout(100)
    const hid = await toggle.evaluate((el) => ({ shown: el.getClientRects().length > 0, pressed: el.getAttribute('aria-pressed'), name: el.getAttribute('aria-label'), focused: el === document.activeElement }))
    ctx.check(hid.shown && hid.pressed === 'false' && hid.name === 'Inspector' && hid.focused, `⌥⌘I from inside the inspector hides it; the view bar shows the Inspector toggle, the way back, and focus is on it (${JSON.stringify(hid)})`)
    await ctx.shot('shell-inspector-hidden', page.locator('.viewbar'))
    await page.keyboard.press('Enter')
    await page.locator('.inspector').waitFor()
    await page.waitForTimeout(100)
    const w = await page.locator('.inspector').evaluate((el) => el.getBoundingClientRect().width)
    const re = await page.evaluate(() => ({ toggle: document.querySelectorAll('.viewbar .ins-toggle').length, focus: document.activeElement?.className ?? '', body: document.activeElement === document.body }))
    ctx.check(w === 320 && re.toggle === 0 && re.focus === 'ins-h', `the toggle docks the 320 px inspector again and gives way; focus moves to the inspector's heading, not the body (${w} px, ${JSON.stringify(re)})`)
    // the levels drawn (a PD still pending is a slot whose lord is the AD's, laid out unseen: U1 Time bar)
    const chain = await page.locator('.timebar .chain .lvl:not([data-pending])').evaluateAll((ls) => ls.map((l) => l.querySelector('.lk')?.textContent + ' ' + l.querySelector('.lord')?.textContent))
    // The life ribbon at 1440: every MD carries its own key at 10 px. The few weeks of the Maṅgala MD left after birth
    // have no room for `Ma`, so it stands from the MD's own start, over the pre-birth hatch, on a knock-out chip; it
    // never takes Rāhu's key into a `+n`. Updated (INT-R, q3 U4-0): the birth MD was left to its tooltip (or a `+1`).
    // Updated (INT-R cohesion, SCOPE I4: data text ≥ 10 px, no exceptions): the keys were 9 px.
    const rib = await page.evaluate(ribbonLabels)
    ctx.check(
      rib.keys.join(' ') === 'Ma Ra Ju Sa Me Ke Ve Su Mo Ma' && rib.marks.length === 0 && rib.fs === '10px' && rib.minGap >= 2.4,
      `E2E Chennai 1980's life ribbon labels the birth MD over the hatch and every MD after it at ${rib.fs}, no \`+n\` (${rib.keys.join(' ')}; texts ≥ ${rib.minGap} px apart)`,
    )
    ctx.check(chain.length === 3 && chain[0].startsWith('MD ') && chain[1].startsWith('AD ') && chain[2].startsWith('PD '), `time bar chain MD › AD › PD from the engine (${chain.join(' › ')})`)
    const sr = await page.evaluate(() => {
      const c = document.querySelector('.timebar .chain')
      return { role: c.getAttribute('role'), name: c.getAttribute('aria-label'), elapsed: [...c.querySelectorAll('.lvl .visually-hidden')].map((e) => e.textContent), ribbon: document.querySelector('.tb-ribbon')?.getAttribute('aria-label') ?? '' }
    })
    ctx.check(
      // Updated (INT-R cohesion #7): the time bar names its system, so the ribbon reads "Life, Viṃśottarī mahādaśās …"
      // (the level's name lower case: ruling C46) and the chain "Running Viṃśottarī periods" (it is Viṃśottarī whichever
      // system the Daśās view shows).
      sr.role === 'group' && sr.name === 'Running Viṃśottarī periods' && sr.elapsed.length === 3 && sr.elapsed.every((t) => /^, \d{1,3}% elapsed$/.test(t ?? '')) && /^Life, Viṃśottarī mahādaśās from \d{4} to \d{4}: .+ \(running\)/.test(sr.ribbon),
      `the chain is a named group whose levels read with their elapsed share; the ribbon names the sequence and the running MD (${sr.elapsed.join(' ')}; "${sr.ribbon.slice(0, 90)}…")`,
    )
    const pill = ((await page.locator('.timebar .cursor-pill').textContent()) ?? '').replace(/\s+/g, ' ').trim()
    ctx.check(/^Now \d{4}-\d\d-\d\d \d\d:\d\d [A-Z]{2,5}$/.test(pill), `Now pill with the zone's short name: "${pill}"`)
    await page.getByRole('button', { name: 'Next daśā change' }).click()
    const said = await page
      .waitForFunction(() => /^(MD|AD|PD) .+: \d{4}-\d\d-\d\d to \d{4}-\d\d-\d\d$/.test(document.querySelector('.visually-hidden[aria-live="polite"]')?.textContent ?? ''), null, { timeout: 3_000 })
      .then(
        () => page.evaluate(() => document.querySelector('.visually-hidden[aria-live="polite"]')?.textContent),
        () => null,
      )
    ctx.check(!!said, `a step announces the period it selected ("${said}")`)
    const ins = page.locator('.inspector')
    await ins.locator('.ins-title').waitFor()
    const next = await ins.evaluate((el) => ({ kind: el.querySelector('.ins-h .v')?.textContent, title: el.querySelector('.ins-title')?.textContent, start: el.querySelector('.ins-kv dd')?.textContent }))
    // The inspector shows the period the step announced: its first row is that period's start. Updated (INT-R): this
    // required the row to be a bare date; the period inspector (U3) writes the start with its clock time and how far
    // off it is (`2027-01-18 00:31 · in 41d`), so the row is checked to begin with the announced start date instead.
    const announcedStart = /: (\d{4}-\d\d-\d\d) to /.exec(said ?? '')?.[1] ?? null
    ctx.check(
      next.kind === 'Period' && announcedStart !== null && (next.start ?? '').startsWith(announcedStart),
      `→ focuses the next daśā change in the inspector (${next.title}, starts ${next.start}; announced ${announcedStart})`,
    )
    await page.getByRole('button', { name: 'Next daśā change' }).click()
    const next2 = await ins.locator('.ins-kv dd').first().textContent()
    await page.getByRole('button', { name: 'Previous daśā change' }).click()
    const back = await ins.locator('.ins-kv dd').first().textContent()
    ctx.check((next2 ?? '') > (next.start ?? '') && back === next.start, `→ again moves later (${next2}); ← comes back (${back})`)
    await ctx.shot('shell-inspector-period')
    // The focused period follows a calculation change: re-resolved by its path in the recomputed tree (an ayanāṃśa
    // moves every boundary), and back on the original dates when the change is undone.
    const focusNow = () => ins.evaluate((el) => ({ kind: el.querySelector('.ins-h .v')?.textContent, title: el.querySelector('.ins-title')?.textContent, start: el.querySelector('.ins-kv dd')?.textContent }))
    const before = await focusNow()
    const setAyanamsa = async (mode, name) => {
      await ctx.openSettings()
      await page.getByRole('tablist', { name: 'Settings section' }).getByRole('tab', { name: 'Calculation' }).click()
      await page.getByLabel('Ayanāṃśa', { exact: true }).selectOption(mode)
      await page.waitForTimeout(300)
      await ctx.toWorkspace()
      await page.waitForFunction((n) => (document.querySelector('.status-bar')?.textContent ?? '').includes(`Ayanāṃśa ${n} `), name, { timeout: 15_000 })
    }
    await setAyanamsa('RAMAN', 'Raman')
    await page.waitForFunction((s) => document.querySelector('.inspector .ins-kv dd')?.textContent !== s, before.start, { timeout: 15_000 }).catch(() => undefined)
    const raman = await focusNow()
    await setAyanamsa('LAHIRI', 'Lahiri')
    await page.waitForFunction((s) => document.querySelector('.inspector .ins-kv dd')?.textContent === s, before.start, { timeout: 15_000 }).catch(() => undefined)
    const lahiri = await focusNow()
    ctx.check(
      raman.kind === 'Period' && raman.title === before.title && raman.start !== before.start && lahiri.title === before.title && lahiri.start === before.start,
      `the focused period follows an ayanāṃśa change by its path (${before.title} from ${before.start}; Raman ${raman.start}; Lahiri again ${lahiri.start})`,
    )
    await ctx.verifyNoDevStrings('inspector')
    await ctx.verifyFonts('inspector')
    await ctx.verifyHitTargets('inspector')
    await ctx.verifyTabularNums('inspector')
    // Clear from the keyboard: the button goes with the focus it clears, and focus stays in the inspector.
    await ins.locator('.ins-clear').focus()
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.querySelector('.inspector .ins-h .v')?.textContent === 'None', null, { timeout: 3_000 })
    const cleared = await page.evaluate(() => ({ focus: document.activeElement?.className ?? '', inIns: !!document.activeElement?.closest('.inspector'), ring: !!document.activeElement?.matches(':focus-visible') }))
    ctx.check(cleared.focus === 'ins-h' && cleared.inIns && cleared.ring, `Clear (Return) leaves focus on the inspector's heading with a visible ring, not the body (${JSON.stringify(cleared)})`)
    await page.getByRole('button', { name: 'Next daśā change' }).click()
    await ins.locator('.ins-title').waitFor()
    await page.locator('.chart-header .chart-name').click()
    await page.keyboard.press('Escape')
    ctx.check((await ins.locator('.ins-h .v').textContent()) === 'None', 'Esc clears the focus')
    // Added (INT-R Wave 2A close, W9): on a known birth time, every hint that names the time bar's arrows or the Daśā
    // view's Sibling, Level and Now finds them working in that view, and the Birth time head says where its window
    // comes from, in the engine's terms (sensitivity.uncertaintySource): this chart records no accuracy, so it is the
    // Settings window, “assumed”; the reference chart (±15 min recorded) reads “recorded” (identity-row step below).
    const known = await emptyHints(ctx)
    const named = known.filter((h) => h.t !== null && /time bar’s arrows/.test(h.t))
    ctx.check(
      named.length >= 6 && known.every((h) => h.arrowsOn === 2) && hintFaults(known).length === 0,
      `a known birth time: the hints name the time bar's arrows in ${named.length} views, and every control a hint names works there (${hintList(known)})`,
    )
    const birthHead = await page.evaluate(async () => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === 'E2E Chennai 1980')
      const file = s ? (await api.loadChart(s.id)).value : null
      const calc = (await api.getSettings()).value.calc
      const r = file ? await api.computeChart({ input: file.input, settings: calc, opts: { sensitivity: true } }) : null
      const head = [...document.querySelectorAll('.inspector [data-sec="sensitivity"] .h-note')].find((e) => e.getClientRects().length > 0)
      return { source: r?.ok ? (r.value.sensitivity?.uncertaintySource ?? null) : null, sec: r?.ok ? (r.value.sensitivity?.uncertaintySec ?? null) : null, head: head ? head.textContent.replace(/\s+/g, ' ').trim() : null }
    })
    ctx.check(
      birthHead.source === 'settings' && birthHead.sec !== null && birthHead.sec % 60 === 0 && birthHead.head === `assumed ±${birthHead.sec / 60} min`,
      `the Birth time head names the Settings window “assumed” (“${birthHead.head}”; engine uncertainty ${birthHead.sec} s from ${birthHead.source})`,
    )
  })

  await ctx.step('shell: the identity row measures again when its content changes', async () => {
    // An unstacked row's box is a fixed 44 px, so a chart switch that makes its line longer resizes nothing: the row
    // must measure again on the new content. At 1280 the short-named chart fits one line and a long-named one stacks,
    // in both directions of the switch.
    await setWindow(ctx, 1280, 800)
    const LONG = 'E2E Śrīmatī Rājalakṣmī Veṅkaṭasubramaṇyam Ayyaṅgār of Mylapore'
    const SHORT = 'E2E Chennai 1980'
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const names = async () => tabs.getByRole('tab').evaluateAll((ts) => ts.map((t) => t.getAttribute('aria-label')).filter((n) => n !== 'Home'))
    try {
      // two buttons bear that name while Home shows (the toolbar's `+` and Home's own); either opens the sheet, and every
      // step takes the first
      await page.getByRole('button', { name: 'New chart' }).first().click()
      await page.locator('#bf-name').fill(LONG)
      const place = page.locator('#bf-place-input')
      await place.click()
      await place.pressSequentially('Chennai', { delay: 20 })
      const opt = page.getByRole('option').filter({ hasText: 'Chennai' }).first()
      await opt.waitFor()
      await opt.click()
      await page.locator('#bf-date').fill('1980-03-15')
      await page.locator('#bf-time').fill('06:45:00')
      // Updated (INT-R): Create always saves (I2: the sheet has no "Save to chart library" box and its button is
      // "Create chart"), so the chart is deleted from the library again at the end of this step.
      await page.getByRole('dialog', { name: 'New chart' }).getByRole('button', { name: /^Create chart/ }).click()
      await page.locator('.chart-header .chart-name', { hasText: LONG }).waitFor()
      const rowNow = () =>
        page.evaluate(() => {
          const row = document.querySelector('.idrow')
          const rr = row.getBoundingClientRect()
          const edge = rr.right - parseFloat(getComputedStyle(row).paddingRight) + 0.5
          const cut = [...row.querySelectorAll('*')]
            .filter((el) => el.getClientRects().length && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1 && !el.closest('.chart-name, .visually-hidden'))
            .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`)
          const out = [...row.querySelectorAll('.id-name, .id-meta, .hchip')].filter((el) => el.getBoundingClientRect().right > edge).map((el) => el.textContent.replace(/\s+/g, ' ').slice(0, 24))
          const edit = row.querySelector('.hchip.edit .hchip-t')
          return { name: row.querySelector('.chart-name').textContent, stacked: row.classList.contains('stacked'), folded: row.classList.contains('folded'), over: row.scrollWidth - row.clientWidth, h: Math.round(rr.height), edit: !!edit?.getClientRects().length, cut, out }
        })
      const seen = []
      // ⌘n shows the n-th chart tab: the keys follow the tabs open (review 2 of Port-C: a step that left a tab open put
      // another chart at ⌘2)
      const open = await names()
      const keyOf = (name) => `Meta+${open.indexOf(name) + 1}`
      // The row's form at every frame from the press (U1 Zoom, Port-C wave 4): each chart's row is drawn in one form from
      // its first frame, the fit settled in layout before the paint (an observer round a frame painted each form it
      // passed through, S12's R-R report). A frame's callback runs before its paint, after every task before it.
      const sampleForms = () =>
        page.evaluate(() => {
          const log = []
          window.__rowForms = log
          const tick = () => {
            const row = document.querySelector('.idrow')
            if (row) log.push({ name: row.querySelector('.chart-name')?.textContent ?? '', form: [...row.classList].filter((c) => c !== 'idrow' && c !== 'chart-header').join(' ') || 'full' })
            if (window.__rowForms === log) requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        })
      const formsOf = (name) =>
        page.evaluate((n) => {
          const log = window.__rowForms ?? []
          window.__rowForms = null
          return [...new Set(log.filter((f) => f.name === n).map((f) => f.form))]
        }, name)
      for (const want of [SHORT, LONG, SHORT, LONG]) {
        await sampleForms()
        await page.keyboard.press(keyOf(want))
        await page.locator('.chart-header .chart-name', { hasText: want }).waitFor()
        await page.waitForTimeout(250)
        seen.push({ ...(await rowNow()), forms: await formsOf(want) })
      }
      const fits = (r) => r.over <= 1 && r.cut.length === 0 && r.out.length === 0
      // The short chart's one line has room for Edit's label at 1280 (the chips give way by fit, not by breakpoint); the
      // long name's does not, so its row folds Born / Place behind the disclosure (or stacks, were even that too wide).
      // Updated (INT-R, q3 U6-5): the row now folds before it stacks, so the long name's row is `folded`, not `stacked`.
      const narrowed = (r) => r.folded || r.stacked
      ctx.check(
        seen.every(fits) && !narrowed(seen[0]) && !narrowed(seen[2]) && narrowed(seen[1]) && narrowed(seen[3]) && seen[0].edit && seen[2].edit,
        `1280: switching short ↔ long re-measures the identity row (${seen.map((r) => `${r.name.length > 20 ? 'long' : 'short'}: ${r.stacked ? `stacked ${r.h} px` : r.folded ? `folded ${r.h} px` : `one line ${r.h} px`}${r.edit ? ', Edit labelled' : ', Edit the pencil alone'}${r.over > 1 ? `, ${r.over} px over` : ''}${r.out.length ? `, past the edge: ${r.out.join(', ')}` : ''}${r.cut.length ? `, cut: ${r.cut.join(', ')}` : ''}`).join(' → ')})`,
      )
      const clip = await page.evaluate(clippedLines, '.app-toolbar, .chead')
      const tabName = await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: LONG }).locator('.tab-name').evaluate((el) => ({ cut: el.scrollWidth > el.clientWidth, h: el.getBoundingClientRect().height }))
      ctx.check(
        seen.every((r) => r.forms.length === 1),
        `1280: each chart's row is drawn in one form from its first frame, settled before the paint (${seen.map((r) => `${r.name.length > 20 ? 'long' : 'short'}: ${r.forms.join(' → ') || 'no frame sampled'}`).join('; ')})`,
      )
      ctx.check(tabName.cut && clip.bad.length === 0, `the long name is ellipsized in its tab, cut sideways only (I8; tab name ${tabName.h} px high${clip.bad.length ? `; clipped vertically: ${clip.bad.join(', ')}` : ''})`)
      await ctx.shot('shell-1280-long-name-tab', page.locator('.app-toolbar'))
      await ctx.shot('shell-1280-long-name-header', page.locator('.chead'))
    } finally {
      // The tabs and the library as the earlier steps left them, also when a check above threw: the long-named chart was
      // saved only for this measurement.
      await closeModals(page)
      const tab = tabs.getByRole('tab', { name: LONG, exact: true })
      if (await tab.count()) await tab.locator('.tab-x').click()
      await tabs.getByRole('tab', { name: SHORT, exact: true }).click()
      await page.locator('.chart-header .chart-name', { hasText: SHORT }).waitFor()
      const removed = await deleteCharts(page, [LONG])
      ctx.check(removed === 1, `the long-named chart is deleted from the library again (${removed})`)
      await setWindow(ctx, 1440, 900)
    }
  })

  await ctx.step('shell: the Sūrya Siddhānta ayanāṃśa, in two words, fits the header chip and the status bar (W5)', async () => {
    // Added (INT-R Wave 2A close, W5): the display name is now the text's in two words, “Sūrya Siddhānta” (it was the
    // one word “Sūryasiddhānta”), longer than any other the chip has shown; the chip is nowrap (shell.css .hchip), so
    // at 1280 its row must still fit on its line, and the status bar names it whole (drawn, or given way to the “+n”).
    const setAyanamsa = async (mode, name) => {
      await ctx.openSettings()
      await page.getByRole('tablist', { name: 'Settings section' }).getByRole('tab', { name: 'Calculation' }).click()
      await page.getByLabel('Ayanāṃśa', { exact: true }).selectOption(mode)
      await page.waitForTimeout(300)
      await ctx.toWorkspace()
      await page.waitForFunction((n) => [...document.querySelectorAll('.chart-header .hchip.ayan')].some((c) => c.getClientRects().length > 0 && c.textContent.startsWith(`${n} `)), name, { timeout: 15_000 })
    }
    const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
    const rows = []
    try {
      await setAyanamsa('SURYASIDDHANTA', 'Sūrya Siddhānta')
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        await page.waitForTimeout(300)
        const r = await page.evaluate(() => {
          const shown = (e) => e.getClientRects().length > 0
          // the text as seen: a degree's spoken words (`.visually-hidden`) left out
          const seen = (el) => {
            const c = el.cloneNode(true)
            for (const x of c.querySelectorAll('.visually-hidden')) x.remove()
            return c.textContent.replace(/\s+/g, ' ').trim()
          }
          const head = [...document.querySelectorAll('.chart-header')].find(shown)
          const chip = head?.querySelector('.hchip.ayan')
          const st = document.querySelector('.status-bar [data-st="ayanamsa"]')
          return {
            chip: chip ? seen(chip) : null,
            chipH: chip ? Math.round(chip.getBoundingClientRect().height) : 0,
            chipCut: chip ? chip.scrollWidth - chip.clientWidth : 0,
            rowH: head ? Math.round(head.getBoundingClientRect().height) : 0,
            rowOver: head ? head.scrollWidth - head.clientWidth : 0,
            fit: [...(head?.classList ?? [])].filter((c) => c !== 'idrow' && c !== 'chart-header').join(' ') || 'full',
            status: st ? seen(st) : null,
            statusDrawn: !!st && !st.classList.contains('st-out'),
          }
        })
        rows.push({ w, ...r })
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await setWindow(ctx, w, h)
          await ctx.shot(`shell-ayanamsa-surya-siddhanta-${w}-${theme === 'parchment-dark' ? 'dark' : 'light'}`, [page.locator('.idrow'), page.locator('.status-bar')])
        }
      }
      await ctx.verifyNoClipping('Sūrya Siddhānta ayanāṃśa')
    } finally {
      await ctx.setTheme(theme0)
      await setAyanamsa('LAHIRI', 'Lahiri')
      await setWindow(ctx, 1440, 900)
    }
    ctx.check(
      rows.length === 2 &&
        rows.every((r) => /^Sūrya Siddhānta( \d+°\d\d′\d\d″)?$/.test(r.chip ?? '') && r.chipH === 24 && r.chipCut <= 0 && r.rowH === 44 && r.rowOver <= 1 && !/stacked/.test(r.fit) && /^Ayanāṃśa Sūrya Siddhānta \d+°\d\d′\d\d″ (mean|true)$/.test(r.status ?? '')),
      `the chip and the status bar write “Sūrya Siddhānta”, the chip whole on a 44 px row (${rows.map((r) => `${r.w}: chip “${r.chip}” ${r.chipH} px, row ${r.rowH} px ${r.fit}, ${r.rowOver} px over; status “${r.status}” ${r.statusDrawn ? 'drawn' : 'in +n'}`).join('; ')})`,
    )
  })

  await ctx.step('shell: Home and Settings share one route title (26 / 32 display)', async () => {
    // INT-R w2a item 6: Settings' title fell to base.css h1 (20 / 26) while Home's was 26 / 32 (DESIGN §5 Home).
    const title = (sel) =>
      page.locator(sel).evaluate((el) => {
        const cs = getComputedStyle(el)
        return { size: cs.fontSize, line: cs.lineHeight, weight: cs.fontWeight, family: cs.fontFamily.split(',')[0], spacing: cs.letterSpacing, color: cs.color }
      })
    await ctx.home()
    const home = await title('.view-library .route-title')
    await ctx.openSettings()
    const settings = await title('.settings-route .route-title')
    // The header shares one baseline (shell.css .settings-route .route-h: align-items baseline): a zero-size
    // inline-block appended to each text sits on its line's baseline.
    const baselines = await page.evaluate(() =>
      ['.settings-route .route-h .back-t', '.settings-route .route-title'].map((sel) => {
        const el = document.querySelector(sel)
        const probe = document.createElement('span')
        probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
        el.appendChild(probe)
        const y = probe.getBoundingClientRect().bottom
        probe.remove()
        return Math.round(y * 100) / 100
      }),
    )
    ctx.check(Math.abs(baselines[0] - baselines[1]) <= 0.5, `Settings' Back label and title share one baseline (${baselines.join(' and ')})`)
    await ctx.shot('shell-settings-route-title', page.locator('.settings-route .route-h'))
    await ctx.toWorkspace().catch(() => undefined)
    if (!(await page.locator('.viewbar').count())) await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: 'E2E Chennai 1980' }).click()
    ctx.check(
      home.size === '26px' && home.line === '32px' && JSON.stringify(settings) === JSON.stringify(home),
      `Home's and Settings' route titles are one style (Home ${JSON.stringify(home)}; Settings ${JSON.stringify(settings)})`,
    )
  })

  await ctx.step('shell: ⌘S keeps the time bar’s PD, with Daśā hidden and shown', async () => {
    // INT-R w2a item 5: ⌘S with Daśā hidden dropped the PD the time bar had focused (the saved tab's carry looked the
    // PD up in the eager tree, which stops at the AD). A chart created here (Create always saves) is made unsaved by
    // deleting its file from Home's row menu while its tab stays open (its recompute must keep the PD too), then saved
    // with ⌘S: once on Overview, once on Daśā. It is deleted from the library again at the end.
    const NAME = 'E2E Save Focus'
    const ins = page.locator('.inspector')
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    // the first of the two buttons of that name while Home shows (review 1 of the shell's Port-C lane: a strict-mode
    // violation with 2 matches)
    await page.getByRole('button', { name: 'New chart' }).first().click()
    await page.locator('#bf-name').fill(NAME)
    const place = page.locator('#bf-place-input')
    await place.click()
    await place.pressSequentially('Chennai', { delay: 20 })
    const opt = page.getByRole('option').filter({ hasText: 'Chennai' }).first()
    await opt.waitFor()
    await opt.click()
    await page.locator('#bf-date').fill('1980-03-15')
    await page.locator('#bf-time').fill('06:45:00')
    await page.getByRole('dialog', { name: 'New chart' }).getByRole('button', { name: /^Create chart/ }).click()
    await page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor()
    const focus = () =>
      ins.evaluate((el) => ({
        path: [...el.querySelectorAll('.ins-title .pp [data-k]')].map((e) => e.getAttribute('data-k')).join(' › '),
        start: el.querySelector('.ins-kv dd')?.textContent ?? '',
      }))
    const said = () => page.evaluate(() => document.querySelector('.visually-hidden[aria-live="polite"]')?.textContent ?? '')
    // Step through the changes until a PD (they come in time order; the PDs of the next 24 months are loaded).
    let pd = null
    for (let i = 0; i < 12 && !pd; i++) {
      await page.getByRole('button', { name: 'Next daśā change' }).click()
      await page.waitForFunction(() => /^(MD|AD|PD) /.test(document.querySelector('.visually-hidden[aria-live="polite"]')?.textContent ?? ''), null, { timeout: 3_000 }).catch(() => undefined)
      if ((await said()).startsWith('PD ')) pd = await focus()
    }
    ctx.check(pd !== null && pd.path.split(' › ').length === 3, `the time bar focuses a PD below the eager levels (${pd ? `${pd.path} from ${pd.start}` : 'none in 12 steps'})`)
    if (!pd) return
    const unsave = async () => {
      await ctx.home()
      const row = page.locator('.view-library .chart-list li', { hasText: NAME })
      await row.locator('.lm').click({ button: 'right' })
      await page.getByRole('menu', { name: `Actions for ${NAME}` }).getByRole('menuitem', { name: 'Delete…' }).click()
      await page.getByRole('dialog', { name: 'Delete saved chart?' }).getByRole('button', { name: 'Delete', exact: true }).click()
      await row.waitFor({ state: 'detached' })
      await tabs.getByRole('tab', { name: NAME, exact: true }).click()
      await page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor()
      // The file's tab is computed again with no file (AppShell deleteSaved); the PD is expanded in its new tree.
      await page.waitForTimeout(600)
    }
    const save = async () => {
      await page.keyboard.press('Meta+s')
      await page.waitForFunction((n) => [...document.querySelectorAll('.toasts .toast')].some((t) => (t.textContent ?? '').includes(`Saved ${n}`)), NAME, { timeout: 10_000 })
      await page.waitForTimeout(300)
    }
    const rows = []
    for (const section of ['Overview', 'Daśās']) {
      await unsave()
      await ctx.openTab(section)
      // The inspector's period view is also `.view-dashas`: the view bar's selected tab says which section shows.
      const shown = (await ctx.tab('Daśās').getAttribute('aria-selected')) === 'true'
      const unsaved = await focus()
      await save()
      const saved = await focus()
      const file = await page.evaluate(async (n) => ((await window.jyotish.listCharts()).value ?? []).filter((c) => c.name === n).length, NAME)
      rows.push({ section, shown, unsaved, saved, file })
    }
    ctx.check(
      rows.every((r) => r.unsaved.path === pd.path && r.unsaved.start === pd.start),
      `deleting the file recomputes the tab and keeps its PD (${rows.map((r) => `${r.unsaved.path || 'none'} from ${r.unsaved.start}`).join('; ')})`,
    )
    ctx.check(
      rows[0].section === 'Overview' && !rows[0].shown && rows[1].shown && rows.every((r) => r.file === 1 && r.saved.path === pd.path && r.saved.start === pd.start),
      `⌘S keeps the focused PD with Daśā hidden and shown (${rows.map((r) => `${r.shown ? 'Daśā shown' : 'Daśā hidden'}: ${r.saved.path || 'none'} from ${r.saved.start}, ${r.file} file`).join('; ')})`,
    )
    await tabs.getByRole('tab', { name: NAME, exact: true }).locator('.tab-x').click()
    const removed = await page.evaluate(async (name) => {
      const r = await window.jyotish.listCharts()
      if (!r.ok) return -1
      let n = 0
      for (const c of r.value.filter((x) => x.name === name)) if ((await window.jyotish.deleteChart(c.id)).ok) n += 1
      return n
    }, NAME)
    ctx.check(removed === 1, `the chart saved for this check is deleted from the library again (${removed})`)
    await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: 'E2E Chennai 1980' }).click()
  })

  await ctx.step('shell: the time bar moves nothing when the running PD lands after a new tab’s first paint, and its 24-month strip paints whole (U1 Time bar)', async () => {
    // Port-C wave 4 review 1 (R-R "moves nothing", SCOPE C61, C62): a new tab's time bar painted MD and AD, and its PD
    // came one engine call later (TimeBar `load`, an effect after the first paint), so a third level widened the chain
    // (`flex: none`) and the life ribbon and the change strip beside it jumped sideways (S12's Expand runs:
    // `div.tb-ribbon 241,829 448×47 → 352,829 436×47` at 1280 × 900). From the press that makes a chart until its PD and
    // the 24-month strip have each stood landed for five frames, every frame of the new tab is read in the page: the
    // chain's width, the strips' boxes, whether the PD level is drawn or pending, and the strip's state, marks and name.
    // Review 2 (R-R: a partial paint is a wrong paint): the strip's box stood still while it drew and named the MD and
    // AD changes at the first paint and the PD changes as they came (one change, then ten); each frame must now show the
    // strip pending (`data-pending`, no mark, `…: computing`) or whole (the last frame's marks and name), never a part.
    // A chart made here each time (a new tree, so its PDs are asked afresh), at 1440 × 900 and 1280 × 900; each is
    // closed and deleted again.
    const before = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
    const runs = []
    try {
      for (const [w, h] of [
        [1440, 900],
        [1280, 900],
      ]) {
        await setWindow(ctx, w, h)
        const name = `E2E PD landing ${w}`
        await page.getByRole('button', { name: 'New chart' }).first().click()
        const sheet = page.getByRole('dialog', { name: 'New chart' })
        await sheet.waitFor()
        const clear = sheet.getByRole('button', { name: 'Clear', exact: true })
        if (await clear.count()) await clear.click()
        await page.locator('#bf-name').fill(name)
        const place = page.locator('#bf-place-input')
        await place.click()
        await place.pressSequentially('Chennai', { delay: 20 })
        const opt = page.getByRole('option').filter({ hasText: 'Chennai' }).first()
        await opt.waitFor()
        await opt.click()
        await page.locator('#bf-date').fill('1980-03-15')
        await page.locator('#bf-time').fill('06:45:00')
        await page.evaluate((nm) => {
          const frames = []
          window.__pdLanding = { frames, done: false }
          const t0 = performance.now()
          const tick = () => {
            const tb = document.querySelector('.timebar')
            if (tb && (document.querySelector('.chart-header .chart-name')?.textContent ?? '').includes(nm)) {
              const box = (sel) => {
                const r = tb.querySelector(sel)?.getBoundingClientRect()
                return r ? [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 100) / 100) : null
              }
              const lv = [...tb.querySelectorAll('.chain > .lvl')]
              const pd = lv[2] ?? null
              const strip = tb.querySelector('.tb-events')
              frames.push({
                t: Math.round(performance.now() - t0),
                chain: box('.chain'),
                ribbon: box('.tb-ribbon'),
                events: box('.tb-events'),
                levels: lv.length,
                state: !pd ? 'absent' : pd.hasAttribute('data-pending') ? 'pending' : 'drawn',
                pd: pd && !pd.hasAttribute('data-pending') ? `${pd.querySelector('.lk')?.textContent ?? ''} ${pd.querySelector('.lord')?.textContent ?? ''}` : '',
                strip: strip?.getAttribute('data-pending') ?? null,
                marks: strip ? strip.querySelectorAll('.mkg').length : -1,
                said: (strip?.querySelector('.none-t')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
                label: strip?.getAttribute('aria-label') ?? '',
              })
            }
            const drawn = frames.filter((f) => f.state === 'drawn').length
            const whole = frames.filter((f) => f.strip === null && f.marks > 0).length
            if ((drawn >= 5 && whole >= 5) || performance.now() - t0 > 8000) window.__pdLanding.done = true
            else requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        }, name)
        await sheet.getByRole('button', { name: /^Create chart/ }).click()
        await page.waitForFunction(() => window.__pdLanding?.done === true, null, { timeout: 15_000 })
        const frames = await page.evaluate(() => window.__pdLanding.frames)
        runs.push({ w, frames })
        await ctx.shot(`shell-timebar-pd-${w}`, page.locator('.timebar'))
        await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name, exact: true }).locator('.tab-x').click()
        await page.evaluate(async (nm) => {
          const r = await window.jyotish.listCharts()
          for (const c of (r.ok ? r.value : []).filter((x) => x.name === nm)) await window.jyotish.deleteChart(c.id)
        }, name)
      }
    } finally {
      await setWindow(ctx, before.w, before.h)
      await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: 'E2E Chennai 1980' }).click()
    }
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
    for (const { w, frames } of runs) {
      const first = frames[0]
      const last = frames[frames.length - 1]
      const moved = frames.filter((f) => !same(f.chain, first.chain) || !same(f.ribbon, first.ribbon) || !same(f.events, first.events))
      const before = frames.filter((f) => f.state !== 'drawn').length
      ctx.check(
        frames.length > 0 && last.state === 'drawn' && /^PD \S+$/.test(last.pd) && before > 0 && moved.length === 0,
        `at ${w} × 900 a new tab's time bar keeps the chain ${first ? first.chain?.[2] : '?'} px wide and the strips where they stood from its first frame to its PD's (${before} frames before the PD landed, its level ${frames.find((f) => f.state !== 'drawn')?.state ?? 'never awaited'}; then ${last?.pd || 'no PD'}; ${moved.length ? `moved in ${moved.length} frames: ${[first, moved[0]].map((f) => `t ${f.t} ms ${f.levels} levels ${f.state}: chain ${f.chain}, ribbon ${f.ribbon}, changes ${f.events}`).join(' → ')}` : 'nothing moved'})`,
      )
      // the 24-month strip: pending (its series named, no mark, its sentence and name saying it computes) or whole (the
      // last frame's marks and name, PD changes among them), never a part; pending in some frame, so not vacuous
      const PENDING = 'Daśā changes in the next 24 months: computing'
      const pending = (f) => f.strip === 'Daśā changes' && f.marks === 0 && f.label === PENDING && /^(Daśā changes: computing|Changes: computing|Computing)$/.test(f.said)
      const whole = (f) => f.strip === null && f.marks === last.marks && f.label === last.label
      const part = frames.filter((f) => !pending(f) && !whole(f))
      const waited = frames.filter(pending).length
      const said = (f) => `t ${f.t} ms ${f.strip === null ? 'drawn' : `pending ${f.strip}`}, ${f.marks} marks, “${f.said || f.label}”`
      ctx.check(
        frames.length > 0 && last.strip === null && last.marks > 0 && / PD /.test(last.label) && waited > 0 && part.length === 0,
        `at ${w} × 900 the 24-month strip is pending or whole in every frame (${waited} frames pending, first ${first ? said(first) : 'none'}; then ${last ? `${last.marks} marks, named “${last.label}”` : 'nothing'}; ${part.length ? `a part in ${part.length} frames: ${said(part[0])}, name “${part[0].label}”` : 'never a part'})`,
      )
    }
  })

  await ctx.step('shell: the 24-month strip while its PDs are asked, and where the engine refuses them (U1 Time bar)', async () => {
    // Port-C wave 4 review 2 (R-R: a partial paint is a wrong paint): the strip drew the MD and AD changes before the
    // PDs came. Here the PD channel (`jyotish:expandDasha`) answers 8 s late, so the pending strip stands to be read and
    // shot (with the chart's `Saved` toast in place: waiting it out let the PDs land before the capture, run
    // shell-w4-b2rev2-r1), read again after the shot, then lands whole; then it refuses (TIMEOUT), so the strip draws the
    // MD and AD changes and names the ADs whose PDs it lacks, in its caption and its name. A chart made here each time,
    // closed and deleted again.
    const CH = 'jyotish:expandDasha'
    const swap = (mode) =>
      ctx.app.evaluate(
        ({ ipcMain }, [c, m]) => {
          const map = ipcMain._invokeHandlers
          if (!(map instanceof Map) || !map.has(c)) return false
          globalThis.__e2eExpandSaved = globalThis.__e2eExpandSaved ?? map.get(c)
          const real = globalThis.__e2eExpandSaved
          ipcMain.removeHandler(c)
          ipcMain.handle(c, async (e, ...a) => {
            await new Promise((r) => setTimeout(r, m === 'slow' ? 8000 : 50))
            return m === 'slow' ? real(e, ...a) : { ok: false, error: { code: 'TIMEOUT', message: 'forced by the end-to-end run' } }
          })
          return true
        },
        [CH, mode],
      )
    const restore = () =>
      ctx.app.evaluate(({ ipcMain }, c) => {
        const real = globalThis.__e2eExpandSaved
        if (!real) return false
        ipcMain.removeHandler(c)
        ipcMain._invokeHandlers.set(c, real)
        delete globalThis.__e2eExpandSaved
        return true
      }, CH)
    const make = async (name) => {
      await page.getByRole('button', { name: 'New chart' }).first().click()
      const sheet = page.getByRole('dialog', { name: 'New chart' })
      await sheet.waitFor()
      const clear = sheet.getByRole('button', { name: 'Clear', exact: true })
      if (await clear.count()) await clear.click()
      await page.locator('#bf-name').fill(name)
      const place = page.locator('#bf-place-input')
      await place.click()
      await place.pressSequentially('Chennai', { delay: 20 })
      const opt = page.getByRole('option').filter({ hasText: 'Chennai' }).first()
      await opt.waitFor()
      await opt.click()
      await page.locator('#bf-date').fill('1980-03-15')
      await page.locator('#bf-time').fill('06:45:00')
      await sheet.getByRole('button', { name: /^Create chart/ }).click()
      await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
    }
    const drop = async (name) => {
      await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name, exact: true }).locator('.tab-x').click()
      await page.evaluate(async (nm) => {
        const r = await window.jyotish.listCharts()
        for (const c of (r.ok ? r.value : []).filter((x) => x.name === nm)) await window.jyotish.deleteChart(c.id)
      }, name)
    }
    const strip = () =>
      page.evaluate(() => {
        const el = document.querySelector('.timebar .tb-events')
        const pd = document.querySelectorAll('.timebar .chain > .lvl')[2]
        const svg = el?.querySelector('svg')
        const cap = svg?.querySelector('text.tick-t.cap')
        const w = Number(svg?.getAttribute('width') ?? 0)
        const inside = (t) => {
          const b = t?.getBBox()
          return !!b && b.x >= -0.5 && b.x + b.width <= w + 0.5
        }
        return {
          pending: el?.getAttribute('data-pending') ?? null,
          label: el?.getAttribute('aria-label') ?? '',
          caption: cap?.textContent ?? '',
          said: (el?.querySelector('.none-t')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
          inside: inside(cap) && (!el?.querySelector('.none-t') || inside(el.querySelector('.none-t'))),
          marks: el ? el.querySelectorAll('.mkg').length : -1,
          pd: pd ? (pd.getAttribute('data-pending') ? pd.querySelector('.visually-hidden')?.textContent ?? '' : 'drawn') : 'absent',
        }
      })
    const before = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
    await setWindow(ctx, 1440, 900)
    try {
      ctx.check(await swap('slow'), `the PD channel can be made to answer late (${CH})`)
      await make('E2E strip pending')
      const p = await strip()
      await ctx.shot('shell-timebar-strip-pending', page.locator('.timebar'), { toasts: true })
      const shotPending = (await strip()).pending
      await page.waitForFunction(() => !document.querySelector('.timebar .tb-events')?.hasAttribute('data-pending'), null, { timeout: 20_000 }).catch(() => null)
      const q = await strip()
      ctx.check(
        p.pending === 'Daśā changes' && p.label === 'Daśā changes in the next 24 months: computing' && p.said === 'Daśā changes: computing' && p.caption === 'Next 24 months · changes' && p.inside && p.marks === 0 && p.pd === 'PD: computing' && shotPending === 'Daśā changes',
        `while the PDs are asked the strip is pending at its size, its caption and \`Daśā changes: computing\`, no mark (${p.pending ?? 'not pending'}; “${p.caption}” “${p.said}”; ${p.marks} marks; named “${p.label}”; ${p.inside ? 'inside' : 'PAST ITS EDGE'}; the chain's PD ${p.pd}; ${shotPending ? 'still pending after its shot' : 'LANDED BEFORE ITS SHOT ENDED'})`,
      )
      ctx.check(
        q.pending === null && q.marks > 0 && / PD Sa › Ma › /.test(q.label) && !/not computed/.test(q.label) && q.caption === 'Next 24 months · changes',
        `once they come the strip draws every change at once (${q.marks} marks; named “${q.label}”)`,
      )
      await drop('E2E strip pending')
      ctx.check(await swap('refuse'), `the PD channel can be made to refuse (${CH})`)
      await make('E2E strip refused')
      await page.waitForFunction(() => !document.querySelector('.timebar .tb-events')?.hasAttribute('data-pending'), null, { timeout: 15_000 }).catch(() => null)
      const r = await strip()
      await ctx.shot('shell-timebar-strip-refused', page.locator('.timebar'))
      ctx.check(
        r.pending === null &&
          r.caption === 'Next 24 months · changes · PD not computed' &&
          r.inside &&
          r.marks === 1 &&
          /^Daśā changes in the next 24 months: Viṃśottarī AD Sa › Ra · \d{4}-\d\d-\d\d; PD not computed for AD Sa › Ma, AD Sa › Ra$/.test(r.label) &&
          r.pd === 'PD: not computed',
        `where the engine refuses the PDs the strip draws the MD and AD changes and names the ADs it lacks them for (“${r.caption}”, ${r.inside ? 'inside' : 'PAST ITS EDGE'}; ${r.marks} marks; named “${r.label}”; the chain's PD ${r.pd})`,
      )
      await restore()
      await drop('E2E strip refused')
      // the refusal's notice (an error toast, 10 s) is gone before the next step
      await page.waitForFunction(() => document.querySelectorAll('.toasts .toast-error').length === 0, null, { timeout: 15_000 }).catch(() => null)
    } finally {
      await restore()
      await setWindow(ctx, before.w, before.h)
      await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: 'E2E Chennai 1980' }).click()
    }
  })

  await ctx.step('shell: the time bar and the identity row of an unknown birth time state no birth-time fact', async () => {
    // INT-R w2a item 1: the bar showed the working moment's MD › AD › PD, life ribbon and changes as the native's. It
    // now says the daśā depends on the birth time, offers the Daśā view's candidates, and its arrows step nowhere.
    // INT-R coh f1 (blockers): the header stated `Lagna Scorpio 2°44′ · Moon Āśleṣā 2`, the vāra and `12:00:00 IST` as
    // the native's, and the inspector wrote the working moment as 11:59 under the banner's 12:00:00. The date is one on
    // which UT1 ran behind UTC at local noon (UT1 − UTC = −0.456 s), so the UT1 JD read as UTC is 11:59:59.544 IST.
    const UT = 'E2E Time bar unknown time'
    const SHEET = '.view-birthform .bf-sheet'
    // the From Sun line's rung on the known-time chart shown, where Jupiter's line is one distance and fits
    await ctx.openTab('Overview')
    const knownForms = await sunRung(ctx, 'known time')
    await page.getByRole('button', { name: 'New chart' }).first().click()
    await page.locator(SHEET).waitFor()
    const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
    if (await clear.count()) await clear.click()
    await page.locator('#bf-name').fill(UT)
    await page.locator('#bf-date').fill('23 aug 1987')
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
      // The identity row, the tab and the inspector against the engine's chart of the saved input (its indeterminate
      // facts, its Moon nakṣatras over the day, its TIME_UNKNOWN banner clock).
      const eng = await page.evaluate(async (name) => {
        const s = (await window.jyotish.listCharts()).value.find((c) => c.name === name)
        const file = s ? (await window.jyotish.loadChart(s.id)).value : null
        const calc = (await window.jyotish.getSettings()).value.calc
        const r = file ? await window.jyotish.computeChart({ input: file.input, settings: calc, opts: { sensitivity: false } }) : null
        if (!r?.ok) return null
        const c = r.value
        return {
          ind: c.indeterminate ?? [],
          naks: c.unknownTime.moonNakshatras.map((a) => a.value),
          banner: /computed for local noon, (\d{2}:\d{2}:\d{2}) \(/.exec(c.warnings[0]?.message ?? '')?.[1] ?? null,
          linear: (() => {
            // the UT1 JD read as UTC, on the chart's offset: the clock the inspector wrote before
            const d = new Date(Math.round((c.time.jdUt - 2440587.5) * 86_400_000) + c.time.offsetMinutes * 60_000)
            return d.toISOString().slice(11, 19)
          })(),
        }
      }, UT)
      const NAKS = ['Aśvinī', 'Bharaṇī', 'Kṛttikā', 'Rohiṇī', 'Mṛgaśirā', 'Ārdrā', 'Punarvasu', 'Puṣya', 'Āśleṣā', 'Maghā', 'Pūrvaphalgunī', 'Uttaraphalgunī', 'Hasta', 'Citrā', 'Svātī', 'Viśākhā', 'Anurādhā', 'Jyeṣṭhā', 'Mūla', 'Pūrvāṣāḍhā', 'Uttarāṣāḍhā', 'Śravaṇa', 'Dhaniṣṭhā', 'Śatabhiṣaj', 'Pūrvabhādrapadā', 'Uttarabhādrapadā', 'Revatī']
      const readHead = () =>
        page.evaluate(() => {
          // the text as read, each `.sep` (a margin, no space in the DOM) as ` · `
          const t = (el) => {
            if (!el) return ''
            const c = el.cloneNode(true)
            for (const s of c.querySelectorAll('.sep')) s.textContent = ' · '
            return c.textContent.replace(/\s+/g, ' ').trim()
          }
          // a stated day-range (identity.ts `moonOverDayTitle`) under `root`: its words, its title, and whether it is
          // plain (no mark on it, in it or around it, and no rule drawn under it)
          const dayRange = (root) => {
            const e = root?.querySelector('span[title$=" over the birth date (birth time unknown)"]')
            if (!e) return null
            const cs = getComputedStyle(e)
            return { text: t(e), title: e.getAttribute('title') ?? '', plain: !e.closest('.vy') && !e.querySelector('.vy') && cs.backgroundImage === 'none' && cs.textDecorationLine === 'none' }
          }
          const h = [...document.querySelectorAll('.chart-header')].find((x) => x.getClientRects().length > 0)
          const sub = h?.querySelector('.id-name .sub')
          // Born / Place: in the row, or (a folded row) in the disclosure right under it, open or not
          const fold = h?.nextElementSibling?.matches('.id-fold') ? h.nextElementSibling : null
          const born = (h?.querySelector('.id-meta') ?? fold?.querySelector('.id-meta'))?.querySelector('dd')
          return {
            sub: t(sub),
            born: t(born),
            bornTitle: born?.querySelector('b + .sep + span[title]')?.getAttribute('title') ?? '',
            // each varies mark under base.css's shared rule (W18: a 2 × 1 px dotted tile of the mark's ink)
            vy: [...(sub?.querySelectorAll('.vy') ?? [])].map((e) => ({ text: t(e), dotted: getComputedStyle(e).backgroundImage.includes('linear-gradient') && getComputedStyle(e).backgroundSize === '2px 1px', title: e.getAttribute('title') ?? '' })),
            fit: [...(h?.classList ?? [])].filter((c) => c !== 'idrow' && c !== 'chart-header').join(' ') || 'full',
            // the birth date's nakṣatras (`Puṣya or Āśleṣā`), where the line states them: text, title, plain or not
            range: dayRange(sub),
            tab: t(document.querySelector('.ctab[aria-selected="true"] .tab-meta')),
            tabSaid: t(document.querySelector('.ctab[aria-selected="true"] .visually-hidden')),
            ins: t(document.querySelector('.inspector [data-unknown="time"]')),
          }
        })
      const head = await readHead()
      const want = eng ? eng.naks.map((i) => NAKS[i]) : []
      const moonOk = want.length > 1 ? head.sub.endsWith(`Moon ${want.join(' or ')}`) : head.sub.endsWith(`Moon ${want[0]}, pāda varies`)
      // Updated (INT-R residue, one rule for a stated day-range): the birth date's nakṣatras were a second mark here; they
      // are true at every birth time on the date and are stated plain (the cross-surface check below), so the marks are
      // `varies` and, where the Moon keeps one nakṣatra all day, `pāda varies`.
      ctx.check(
        !!eng && eng.ind.includes('lagna') && eng.ind.includes('bodies.Mo.nakshatra') && /^Lagna varies · Moon /.test(head.sub) && !/\d/.test(head.sub) && moonOk && head.vy.length === (want.length > 1 ? 1 : 2) && head.vy.every((v) => v.dotted && v.title.length > 0),
        `the sub line states no lagna and no degree, and names the engine's Moon nakṣatras over the birth date (${want.join(', ')}), each varying word dotted and titled (“${head.sub}”; ${head.vy.map((v) => `${v.text}${v.dotted ? ' dotted' : ''}`).join(', ')})`,
      )
      ctx.check(
        !!eng && eng.ind.includes('panchanga.vara') && eng.banner === '12:00:00' && eng.linear === '11:59:59' && / 1987-08-23 · time unknown · working 12:00 IST \(UTC\+05:30\)$/.test(head.born) && head.bornTitle === 'The birth time is unknown: the chart is computed for local noon, 12:00:00 IST, as a working assumption.' && !/vāra|वार/.test(head.born),
        `Born says the time is unknown and gives the working moment on the banner's clock (banner ${eng?.banner}; the UT1 JD read as UTC ${eng?.linear}), with no vāra the birth time decides (“${head.born}”, titled “${head.bornTitle}”)`,
      )
      ctx.check(
        /^Mo [A-Z][a-z](\/[A-Z][a-z])?$/.test(head.tab) &&
          /^Lagna varies with the birth time, Moon in .* Moon (waxing|waning) over the birth date\. /.test(head.tabSaid) &&
          !/percent/.test(head.tabSaid),
        `the chart tab names the Moon's sign alone, never a lagna, says why, and gives the phase's direction without the working moment's lit fraction (“${head.tab}”; “${head.tabSaid}”)`,
      )
      ctx.check(/computed for local noon 12:00$/.test(head.ins), `the inspector's Birth block writes the working moment on the header's and the banner's clock (“${head.ins}”)`)
      // the From Sun line's rung under the unknown time, where Jupiter's line is the day's range (U3 §3.1); the cases
      // between them read the whole words at least once (the known time's line always fits)
      const unknownForms = await sunRung(ctx, 'unknown time')
      ctx.check(knownForms.includes('from the Sun'), `the From Sun line's cases include one that fits and reads “from the Sun” (known: ${knownForms.join(', ')}; unknown: ${unknownForms.join(', ')})`)
      // The palette's preview of the same chart says what the header says (CommandPalette ChartPreview, identity.ts).
      let pvRange = null
      {
        await page.getByRole('button', { name: 'Command palette' }).click()
        const dlg = page.getByRole('dialog', { name: 'Command palette' })
        await dlg.waitFor()
        await dlg.getByRole('combobox').fill('Time bar unknown')
        await page.waitForFunction((name) => document.querySelector('.pal-i[aria-selected="true"]')?.textContent?.includes(name), UT)
        await page.locator('.pal-prev .pgrid').waitFor()
        await page.waitForTimeout(200)
        const pv = await dlg.locator('.pal-prev').evaluate((el) => {
          const t = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
          const grid = el.querySelector('.pgrid')
          const first = grid?.querySelector(':scope > span')
          const seen = (e) => {
            const k = e.cloneNode(true)
            for (const h of k.querySelectorAll('.visually-hidden')) h.remove()
            return t(k)
          }
          // base.css's shared rule (W18): a 2 × 1 px dotted tile of the mark's ink
          const ruled = (e) => getComputedStyle(e).backgroundImage.includes('linear-gradient') && getComputedStyle(e).backgroundSize === '2px 1px'
          return {
            rule: t(el.querySelector('.rule')),
            facts: t(el.querySelector('.facts')),
            // the facts line's stated day-range, as the header's is read
            range: (() => {
              const e = el.querySelector('.facts span[title$=" over the birth date (birth time unknown)"]')
              if (!e) return null
              const cs = getComputedStyle(e)
              return { text: t(e), title: e.getAttribute('title') ?? '', plain: !e.closest('.vy') && !e.querySelector('.vy') && cs.backgroundImage === 'none' && cs.textDecorationLine === 'none' }
            })(),
            // each cell as drawn (its spoken words left out), its key, and its varies marks one by one: the part each
            // holds, its rule, its title and its spoken words (W14: part by part; the cell and the grid carry none)
            cells: [...(grid?.querySelectorAll(':scope > span') ?? [])].map((c) => {
              const key = c.querySelector(':scope > b')
              return {
                text: seen(c),
                key: t(key),
                keyMarked: !key || !!key.closest('.vy') || !!key.querySelector('.vy'),
                keyAccent: !!key?.classList.contains('lg'),
                cellMark: c.classList.contains('vy') || c.hasAttribute('title'),
                marks: [...c.querySelectorAll('.vy')].map((m) => ({
                  text: seen(m),
                  ruled: ruled(m),
                  title: m.getAttribute('title') ?? '',
                  sr: [...m.querySelectorAll(':scope > .visually-hidden')].map((h) => h.textContent).join(''),
                })),
              }
            }),
            gridMark: !!grid?.classList.contains('vy') || grid?.hasAttribute('title'),
            // the lagna's cell: its words, and the title of its one mark (`varies`; the cell itself has none)
            as: { text: t(first), title: first?.querySelector(':scope > .vy')?.getAttribute('title') ?? '' },
            // `time unknown` and `working 12:00 IST` each on one line (the rule broke between `time` and `unknown`).
            lines: [...el.querySelectorAll('.rule .nw')].map((n) => `${t(n)}: ${new Set([...n.getClientRects()].map((r) => Math.round(r.top))).size}`),
          }
        })
        pvRange = pv.range
        await ctx.shot('shell-palette-unknown-time', dlg)
        await page.keyboard.press('Escape')
        await dlg.waitFor({ state: 'detached' })
        ctx.check(
          / 1987-08-23 · time unknown · working 12:00 IST \(UTC\+05:30\)$/.test(pv.rule) && /^Lagna varies · Moon /.test(pv.facts) && !/\d/.test(pv.facts),
          `the palette's preview states no birth time, lagna or pāda (“${pv.rule}”; “${pv.facts}”)`,
        )
        // Updated (INT-R residue, W14): one tag over the grid (`.pgrid.vy`, titled `they change with the birth time`)
        // marked all ten positions, Jupiter's `Ar 6°01′` and Saturn's `Sc 20°51′` too, which read the same all day (the
        // engine's arcs: Ju 6°01′ to 6°01′, Sa 20°51′ to 20°51′) and which the chart beside the grid leaves unmarked. A
        // cell is marked only where its own text can change over the birth date (identity.ts positionVaries): here the
        // Lagna's `As varies` and the seven other grahas (the Moon 16°28′ to 28°23′, the nodes 10°25′ to 10°22′), each
        // dotted, titled and read out as varying; Jupiter and Saturn are stated plain.
        // Updated (INT-R residue, QA final: the mark covered the whole run, `Su Le 6°23′`): the key never varies and is
        // never marked; a graha's sign is marked only where the engine lists `bodies.<P>.sign` as indeterminate (titled
        // as the working moment's sign), its degrees where their text changes over the date (titled as the working
        // moment's position), each part its own mark under base.css's shared rule; the cell and the grid carry none. A
        // varying Lagna's key `As` is not the saffron of a fixed one.
        const SIGN_T = 'The birth time is unknown: this is the working moment’s sign, and it changes over the birth date.'
        const POS_T = 'The birth time is unknown: this is the working moment’s position, and it changes over the birth date.'
        const LAGNA_T = 'The birth time is unknown: the Lagna changes with the birth time.'
        const wantTitles = (c) =>
          c.key === 'As' ? [LAGNA_T] : [eng?.ind.includes(`bodies.${c.key}.sign`) ? SIGN_T : null, ['Ju', 'Sa'].includes(c.key) ? null : POS_T].filter(Boolean)
        const partOk = (c) => {
          const w = wantTitles(c)
          const words = c.text.split(' ')
          return (
            !c.keyMarked &&
            !c.cellMark &&
            c.marks.length === w.length &&
            c.marks.every((m, i) => m.title === w[i] && m.ruled && (m.title === LAGNA_T ? m.text === 'varies' && m.sr === '' : m.sr === ', varies with birth time' && m.text === (m.title === SIGN_T ? words[1] : words[2])))
          )
        }
        const marked = pv.cells.filter((c) => c.marks.length).map((c) => c.key)
        const plain = pv.cells.filter((c) => !c.marks.length)
        const signMarked = pv.cells.filter((c) => c.marks.some((m) => m.title === SIGN_T)).map((c) => c.key)
        ctx.check(
          pv.cells.length === 10 &&
            !pv.gridMark &&
            marked.join(' ') === 'As Su Mo Ma Me Ve Ra Ke' &&
            plain.map((c) => c.text).join(' | ') === 'Ju Ar 6°01′ | Sa Sc 20°51′' &&
            pv.cells.every(partOk) &&
            pv.cells[0].text === 'As varies' &&
            !pv.cells[0].keyAccent,
          `the preview's positions are marked part by part, only where the text can change over the birth date: ${marked.join(', ')} (signs marked: ${signMarked.join(', ') || 'none'}, as the engine lists ${(eng?.ind ?? []).filter((k) => /^bodies\.\w+\.sign$/.test(k)).join(', ') || 'no sign'}), ${plain.map((c) => `“${c.text}”`).join(' and ')} plain, no key marked${pv.gridMark ? ' (the grid still carries a tag of its own)' : ''} (${pv.cells.map((c) => `${c.text}${c.marks.length ? ` [${c.marks.map((m) => `${m.text}: ${m.ruled ? 'ruled' : 'NOT ruled'}, ${m.title === SIGN_T ? 'sign' : m.title === POS_T ? 'position' : m.title === LAGNA_T ? 'Lagna' : `“${m.title}”`}`).join('; ')}]` : ''}${partOk(c) ? '' : ' NOT OK'}`).join('; ')})`,
        )
        // Added (INT-R w2a f2): the positions wrote `As Sc 2°44′` right under `Lagna varies`; the lagna's cell now says it
        // varies, titled as the header's word, and gives no sign or degree. Updated (Cohesion #23): the title writes
        // `the Lagna`, capitalised as the `Lagna varies` it explains.
        ctx.check(
          pv.as.text === 'As varies' && pv.as.title === 'The birth time is unknown: the Lagna changes with the birth time.',
          `the preview's positions give the lagna no sign or degree (“${pv.as.text}”, titled “${pv.as.title}”)`,
        )
        ctx.check(
          pv.lines.length === 2 && pv.lines.every((l) => l.endsWith(': 1')),
          `the preview's rule keeps “time unknown” and the working clock each on one line (${pv.lines.join('; ') || 'no item found'})`,
        )
      }
      // Added (INT-R w2a f2): under Devanagari labels the preview builds its facts as the header's sub line does: the
      // header's word order (`<sign> लग्न`, `लग्न varies`; it wrote `Lagna <sign>` and `Lagna varies`) and each
      // nakṣatra tagged and set in its own script (`nakshatraNameMode`; the split name style is covered in
      // test/ui/library-row.test.ts).
      // Added (INT-R w2a close): the positions grid kept Latin keys and signs (`As Pi 8°38′`) under a Devanagari chart
      // and facts line; it follows the label script (`ल मी 8°38′`, `ल varies`), each Devanagari run tagged sa-Deva,
      // and the 2 × 5 grid still fits the preview, at 1440 and 1280, light and dark.
      try {
        await ctx.setMode('hi')
        const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
        const facts = []
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ])
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await ctx.setWindow(w, h)
            for (const [query, name] of [
              ['Chennai 1980', 'E2E Chennai 1980'],
              ['Time bar unknown', UT],
            ]) {
              await page.getByRole('button', { name: 'Command palette' }).click()
              const dlg = page.getByRole('dialog', { name: 'Command palette' })
              await dlg.waitFor()
              await dlg.getByRole('combobox').fill(query)
              await page.waitForFunction((n) => document.querySelector('.pal-i[aria-selected="true"]')?.textContent?.includes(n), name)
              await page.locator('.pal-prev .facts').waitFor()
              await page.waitForTimeout(200)
              facts.push({
                at: `${w} ${theme === 'parchment-dark' ? 'dark' : 'light'} ${name === UT ? 'unknown time' : 'known'}`,
                unknown: name === UT,
                ...(await dlg.locator('.pal-prev').evaluate((el) => {
                  // the text as seen: a degree's spoken words (`.visually-hidden`) left out
                  const seen = (x) => {
                    const c = x.cloneNode(true)
                    for (const h of c.querySelectorAll('.visually-hidden')) h.remove()
                    return c.textContent.replace(/\s+/g, ' ').trim()
                  }
                  // Devanagari text runs whose element is not inside a `sa-Deva` tag
                  const untagged = (root) => {
                    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
                    let n = 0
                    for (let t = w.nextNode(); t; t = w.nextNode()) if (/[\u0900-\u097F]/.test(t.data) && !t.parentElement?.closest('[lang="sa-Deva"]')) n += 1
                    return n
                  }
                  const f = el.querySelector('.facts')
                  const g = el.querySelector('.pgrid')
                  const cells = [...g.querySelectorAll(':scope > span')]
                  const rs = cells.map((c) => c.getBoundingClientRect())
                  const box = el.getBoundingClientRect()
                  const apart = (a, b) => a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5
                  return {
                    text: seen(f),
                    untagged: untagged(f),
                    face: getComputedStyle(f.querySelector('[lang="sa-Deva"]') ?? f).fontFamily,
                    grid: cells.map(seen),
                    // a cell is marked where any of its parts is (its sign or its degrees, or the Lagna's `varies`)
                    marks: cells.map((c) => !!c.querySelector('.vy')),
                    gridUntagged: untagged(g),
                    gridFace: getComputedStyle(g.querySelector('[lang="sa-Deva"]') ?? g).fontFamily,
                    // two columns of five, every cell on its line inside its column, none over another, all inside the preview
                    shape: `${new Set(rs.map((r) => Math.round(r.left))).size}×${new Set(rs.map((r) => Math.round(r.top))).size}`,
                    fits: cells.every((c) => c.scrollWidth <= c.clientWidth + 1) && rs.every((r) => r.bottom <= box.bottom + 0.5 && r.right <= box.right + 0.5) && rs.every((a, i) => rs.every((b, j) => i === j || apart(a, b))),
                    pitch: Math.round((rs[1].top - rs[0].top) * 10) / 10,
                  }
                })),
              })
              await ctx.shot(`shell-palette-deva-${name === UT ? 'unknown-time' : 'known'}-${w}-${theme === 'parchment-dark' ? 'dark' : 'light'}`, dlg)
              await page.keyboard.press('Escape')
              await dlg.waitFor({ state: 'detached' })
            }
          }
        await ctx.setTheme(theme0)
        await ctx.setWindow(1440, 900)
        const k = facts.find((f) => !f.unknown)
        const u = facts.find((f) => f.unknown)
        ctx.check(
          /^[ऀ-ॿ]+ लग्न [0-9०-९]+°[0-9०-९]+′ · Moon \S/.test(k.text) && /^लग्न varies · Moon \S/.test(u.text) && facts.every((f) => f.untagged === 0 && /Devanagari/.test(f.face)),
          `under Devanagari labels the preview writes the header's “<sign> लग्न” and “लग्न varies”, every Devanagari run tagged sa-Deva in its face (“${k.text}”; “${u.text}”; ${facts.map((f) => `${f.face.split(',')[0]}, ${f.untagged} untagged`).join('; ')})`,
        )
        const POS = /^[ऀ-ॿ]+ [ऀ-ॿ]+ [0-9०-९]+°[0-9०-९]+′$/
        ctx.check(
          facts.every((f) => f.grid.length === 10 && (f.unknown ? f.grid[0] === 'ल varies' : POS.test(f.grid[0])) && f.grid.slice(1).every((x) => POS.test(x)) && f.gridUntagged === 0 && /Devanagari/.test(f.gridFace)),
          `the preview's positions follow the label script as the chart and the facts line do, the lagna “ल” (“ल varies” when the birth time decides it), every Devanagari run tagged sa-Deva in its face (known: ${k.grid.join(', ')}; unknown time: ${u.grid.join(', ')})`,
        )
        // Added (INT-R residue, W14): under Devanagari labels the same cells are marked, Jupiter's `गु मे 6°01′` and
        // Saturn's `श वृश्चि 20°51′` plain (they read the same all day), and a known time marks none. Updated (INT-R
        // residue): a cell holds its marks on its parts, never on the cell.
        const MARKS = 'ल सू चं मं बु शु रा के'
        const markedOf = (f) => f.grid.filter((_, i) => f.marks[i]).map((x) => x.split(' ')[0]).join(' ')
        ctx.check(
          facts.every((f) => (f.unknown ? markedOf(f) === MARKS : f.marks.every((m) => !m))),
          `under Devanagari labels the preview marks the same cells, cell by cell (unknown time: ${facts.filter((f) => f.unknown).map((f) => `${f.at}: ${markedOf(f) || 'none'}`).join('; ')}; known: ${facts.filter((f) => !f.unknown).map((f) => markedOf(f) || 'none').join(', ')})`,
        )
        ctx.check(
          facts.every((f) => f.shape === '2×5' && f.fits),
          `the Devanagari positions keep their 2 × 5 grid inside the preview, each on its own line, none over another (${facts.map((f) => `${f.at}: ${f.shape}${f.fits ? '' : ' (does not fit)'}, pitch ${f.pitch} px`).join('; ')})`,
        )
      } finally {
        await ctx.setMode('IAST')
      }
      // Added (INT-R residue, one rule for a stated day-range): the birth date's nakṣatras (`Puṣya or Āśleṣā`) were
      // dotted on the header, in the palette and on Home's row, and plain in the inspector and Compare. They are true at
      // every birth time on the date, so every surface states them plain, titled `Moon in … over the birth date (birth
      // time unknown)` (shell/identity.ts `moonOverDayTitle`; W8: never mark what cannot vary): the header, the
      // palette's facts line, Home's Lagna · Moon cell, the chart tab (its `Mo Le/Vi`, titled `… over the birth date`)
      // and the inspector's Birth block (its nakṣatras with their times). Updated (INT-R residue f2, QA finINT-R-q1: the
      // check covered every surface but Home's prep brief, which still dotted the same statement on the same screen,
      // `Mūla or Pūrvāṣāḍhā` and `भरणी or कृत्तिका`): the brief's Nakṣatra is read too, with the chart selected on Home,
      // and holds to the same rule (U7b, PrepBrief.tsx `nk`; INT-R Requests). Its caption's day-range signs (`मे/वृष`) are
      // read by U7b's steps/library.mjs on the charts whose Moon or Sun changes sign over the date.
      {
        const plainRange = (root) => {
          const e = root?.querySelector('span[title$=" over the birth date (birth time unknown)"]')
          if (!e) return null
          const cs = getComputedStyle(e)
          return { text: e.textContent.replace(/\s+/g, ' ').trim(), title: e.getAttribute('title') ?? '', plain: !e.closest('.vy') && !e.querySelector('.vy') && cs.backgroundImage === 'none' && cs.textDecorationLine === 'none' }
        }
        const rest = await page.evaluate(() => {
          const tab = document.querySelector('.ctab[aria-selected="true"]')
          const meta = tab?.querySelector('.tab-meta')
          const ins = document.querySelector('.inspector [data-unknown="moon-nakshatras"]')
          return {
            tab: { text: meta?.textContent.replace(/\s+/g, ' ').trim() ?? '', title: tab?.getAttribute('title') ?? '', plain: !!meta && !meta.closest('.vy') && !meta.querySelector('.vy') && getComputedStyle(meta).backgroundImage === 'none' && getComputedStyle(meta).textDecorationLine === 'none' },
            ins: { text: ins?.textContent.replace(/\s+/g, ' ').trim() ?? '', plain: !!ins && !ins.closest('.vy') && !ins.querySelector('.vy') },
          }
        })
        await ctx.home()
        const row = page.locator('.view-library .chart-list li', { hasText: UT })
        await row.locator('.lm').waitFor()
        const home = await row.evaluate(plainRange)
        // the prep brief of the chart, selected on Home: its Nakṣatra row's value (the row selected before is selected
        // again after, so the steps after this one find Home as they did)
        const sel0 = await page.evaluate(() => document.querySelector('.view-library .chart-list li.lrow.selected')?.getAttribute('data-id') ?? null)
        await row.locator('.born').click()
        await page.locator('.view-library #brief-h', { hasText: UT }).waitFor()
        await page.locator('.view-library section.brief:not(.pending) .kv2').waitFor()
        const brief = await page.evaluate(() => {
          const dt = [...document.querySelectorAll('.view-library section.brief .kv2 dt')].find((d) => d.textContent.replace(/\s+/g, ' ').trim() === 'Nakṣatra')
          const dd = dt?.nextElementSibling ?? null
          if (!dd) return null
          const e = dd.querySelector('span[title$=" over the birth date (birth time unknown)"]')
          const cs = e ? getComputedStyle(e) : null
          return {
            text: (e ?? dd).textContent.replace(/\s+/g, ' ').trim(),
            title: e?.getAttribute('title') ?? dd.getAttribute('title') ?? '',
            plain: !!e && !e.closest('.vy') && !e.querySelector('.vy') && cs.backgroundImage === 'none' && cs.textDecorationLine === 'none',
            marks: [...dd.querySelectorAll('.vy')].map((v) => v.textContent.replace(/\s+/g, ' ').trim()),
          }
        })
        if (sel0 && sel0 !== (await row.getAttribute('data-id'))) {
          await page.locator(`.view-library .chart-list li[data-id="${sel0}"] .born`).click()
          await page.locator('.view-library .chart-list li.lrow.selected').and(page.locator(`[data-id="${sel0}"]`)).waitFor()
        }
        await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: UT }).click()
        await page.locator('.chart-header .chart-name', { hasText: UT }).waitFor()
        const all = want.join(' or ')
        const title = `Moon in ${all} over the birth date (birth time unknown)`
        const same = (r) => !!r && r.text === all && r.title === title && r.plain
        const said = (r) => (r ? `“${r.text}” ${r.plain ? 'plain' : 'MARKED'}${r.title === title ? '' : `, titled “${r.title}”`}` : 'not stated')
        ctx.check(
          want.length > 1 &&
            same(head.range) &&
            same(pvRange) &&
            same(home) &&
            rest.tab.plain &&
            (!rest.tab.text.includes('/') || / over the birth date/.test(rest.tab.title)) &&
            rest.ins.plain &&
            want.every((n) => rest.ins.text.includes(n)),
          `the birth date's nakṣatras (the engine's ${all}) are one stated day-range on every surface, plain and titled “${title}”: header ${said(head.range)}; palette ${said(pvRange)}; Home ${said(home)}; tab “${rest.tab.text}” ${rest.tab.plain ? 'plain' : 'MARKED'}; inspector “${rest.ins.text}” ${rest.ins.plain ? 'plain' : 'MARKED'}`,
        )
        ctx.check(
          same(brief) && brief.marks.length === 0,
          `Home's prep brief states the birth date's nakṣatras as every other surface does, plain and titled “${title}” on the words themselves, no varies mark in the row (U7b PrepBrief.tsx; QA finINT-R-q1 shots 94 and 108): ${brief ? `“${brief.text}” ${brief.plain ? 'plain' : 'MARKED'}, titled “${brief.title}”${brief.marks.length ? `, marks ${brief.marks.map((m) => `“${m}”`).join(', ')}` : ''}` : 'no Nakṣatra row'}`,
        )
      }
      const bar = await page.evaluate(() => {
        const tb = document.querySelector('.timebar')
        const text = (sel) => [...tb.querySelectorAll(sel)].map((e) => e.textContent.replace(/\s+/g, ' ').trim())
        return {
          levels: text('.chain .lvl:not(.chain-unk)'),
          unk: text('.chain .chain-unk'),
          button: tb.querySelector('.chain button.chain-unk') !== null,
          sentences: text('.none-t'),
          ribbon: tb.querySelector('.tb-ribbon')?.getAttribute('aria-label') ?? '',
          arrows: [...tb.querySelectorAll('.tb-nav button')].map((b) => b.getAttribute('aria-disabled')),
          segs: tb.querySelectorAll('.tb-ribbon :is(.seg-t, .seg-o), .tb-events .ev-t').length,
        }
      })
      await ctx.shot('shell-timebar-unknown-time', page.locator('.timebar'))
      // Updated (INT-R w2a f2, terminology): the bar called them "candidates" where the Daśā chooser it opens calls them
      // seeds ("the Moon gives 2 seeds. Pick one", "Seed lord"), and said "pick one" of a single seed ("Pick it" there).
      const seeds = /(\d+) Viṃśottarī (seeds?) · (pick (?:one|it)) in Daśā$/.exec(bar.unk[0] ?? '')
      ctx.check(
        bar.levels.length === 0 && bar.unk.length === 1 && /^Daśā depends on the birth time/.test(bar.unk[0]) && !!seeds && (seeds[1] === '1' ? seeds[2] === 'seed' && seeds[3] === 'pick it' : seeds[2] === 'seeds' && seeds[3] === 'pick one') && bar.button,
        `the chain names no MD › AD › PD; it says the daśā depends on the birth time and offers the Daśā view's seeds in its words (“${bar.unk.join(' | ')}”)`,
      )
      // Added (INT-R w2a f2): the chain's two lines and the strips' captions and sentences share two rows (they stepped
      // down at four heights: 11, 20, 32.5 and 37 px), at both tiers. Baselines: an HTML line's by a zero-size inline
      // block on it; an SVG text's is its y in the strip's drawing.
      const rows = () =>
        page.evaluate(() => {
          const base = (el) => {
            const mk = document.createElement('span')
            mk.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
            el.appendChild(mk)
            const y = mk.getBoundingClientRect().bottom
            mk.remove()
            return y
          }
          const svgBase = (t) => t.ownerSVGElement.getBoundingClientRect().top + parseFloat(t.getAttribute('y'))
          const r1 = (x) => Math.round(x * 10) / 10
          const tb = document.querySelector('.timebar').getBoundingClientRect().top
          const at = (y) => r1(y - tb)
          return {
            chain: [...document.querySelectorAll('.timebar .chain-unk > span')].map((e) => at(base(e))),
            ribbon: [...document.querySelectorAll('.tb-ribbon text')].map((t) => at(svgBase(t))),
            events: [...document.querySelectorAll('.tb-events text')].map((t) => at(svgBase(t))),
          }
        })
      const rowsAt = []
      const headAt = []
      const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await ctx.setWindow(w, h)
        const r = await rows()
        const ok = r.chain.length === 2 && [r.ribbon, r.events].every((s) => s.length === 2 && s.every((y, i) => Math.abs(y - r.chain[i]) <= 0.5))
        rowsAt.push({ w, ok, text: `${w}: chain ${r.chain.join(' / ')}, ribbon ${r.ribbon.join(' / ')}, changes ${r.events.join(' / ')}` })
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await ctx.setWindow(w, h)
          await ctx.shot(`shell-timebar-unknown-time-${w}-${theme === 'parchment-dark' ? 'dark' : 'light'}`, page.locator('.timebar'))
          // The identity row of the same chart (Lagna varies, the Moon's nakṣatras, time unknown) and its tab.
          await ctx.shot(`shell-header-unknown-time-${w}-${theme === 'parchment-dark' ? 'dark' : 'light'}`, [page.locator('.app-toolbar'), page.locator('.idrow')])
          const hw = await readHead()
          headAt.push({ w, theme, ok: hw.sub === head.sub && hw.born === head.born && !/folded|stacked/.test(hw.fit), text: `${w} ${theme}: ${hw.fit}` })
          // The inspector's empty state beside the same bar (nothing focused yet): its hint is planetFacts
          // `NO_FOCUS_HINT`, which must not send the reader to these arrows while they step nowhere (INT-R f3 Request c1;
          // checked after this loop, in every view).
          await ctx.shot(`shell-inspector-unknown-time-${w}-${theme === 'parchment-dark' ? 'dark' : 'light'}`, page.locator('.inspector'))
        }
      }
      await ctx.setTheme(theme0)
      await ctx.setWindow(1440, 900)
      // Added (INT-R w2a f2; the comment above promised this check and nothing made it): the inspector's empty state in
      // every view sends the reader to no control that steps nowhere. With the time unknown both time-bar arrows are
      // aria-disabled (“No daśā change to step to”, checked below), so no hint may say to step through daśā changes
      // with them (planetFacts `NO_FOCUS_HINT`: it did in seven views, and in the Pañcāṅga view it was the only advice).
      // Updated (INT-R Wave 2A close, W9): the rule is now checked control by control (`hintFaults`), and covers the
      // Daśā view's hint too: over its seed chooser it is the chooser's own (“Pick a seed …”), never the tree's Sibling,
      // Level and Now, which the chooser does not draw.
      const hints = await emptyHints(ctx)
      const seen = hints.filter((h) => h.t !== null)
      const dashaHint = hints.find((h) => h.view === 'Daśās')
      ctx.check(
        ['Overview', 'Pañcāṅga'].every((v) => seen.some((h) => h.view === v)) &&
          hints.every((h) => h.arrowsOn === 0) &&
          dashaHint?.chooser === true &&
          dashaHint.t === 'Pick a seed to draw its periods; then select a period in the tree.' &&
          hintFaults(hints).length === 0,
        `the inspector's hint sends the reader to no control that is disabled or absent: no time-bar arrow while the arrows step nowhere, the seed chooser's own hint over it (${hintList(hints)})`,
      )
      // The unknown-time Born line is about as long as a known time's, so the row keeps Born / Place on its line at 1280
      // (`time unknown · computed for local noon 12:00:00 IST` folded it behind the disclosure).
      ctx.check(headAt.every((x) => x.ok), `the identity row says the same at both widths and in both themes, Born / Place on its line (${headAt.map((x) => x.text).join('; ')})`)
      ctx.check(rowsAt.every((x) => x.ok), `the chain's two lines and the strips' captions and sentences share two baselines (px from the bar's top; ${rowsAt.map((x) => x.text).join('; ')})`)
      ctx.check(
        bar.segs === 0 && bar.sentences.length === 2 && bar.sentences.every((t) => /birth time/i.test(t)) && /depend on the birth time, which is unknown/.test(bar.ribbon),
        `the life ribbon and the changes strip draw no periods; each says why (${bar.sentences.join(' | ')}; ribbon “${bar.ribbon.slice(0, 80)}”)`,
      )
      // An aria-disabled button stays focusable and clickable (its title and announcement say why); Playwright's click
      // waits for an enabled one, so the click is the element's own.
      await page.getByRole('button', { name: 'Next daśā change' }).evaluate((b) => b.click())
      const said = await page
        .waitForFunction(() => /^No daśā change to step to/.test(document.querySelector('.visually-hidden[aria-live="polite"]')?.textContent ?? ''), null, { timeout: 3_000 })
        .then(
          () => page.evaluate(() => document.querySelector('.visually-hidden[aria-live="polite"]')?.textContent),
          () => null,
        )
      const focus = await page.locator('.inspector .ins-h .v').textContent()
      ctx.check(bar.arrows.every((a) => a === 'true') && !!said && focus !== 'Period', `the arrows are aria-disabled and → announces why, selecting nothing (“${said}”; inspector ${focus})`)
      await page.locator('.timebar .chain button.chain-unk').click()
      await ctx.tab('Daśās').and(page.locator('[aria-selected="true"]')).waitFor({ timeout: 5_000 }).catch(() => undefined)
      const sel = await ctx.tab('Daśās').getAttribute('aria-selected')
      ctx.check(sel === 'true', `the candidates button opens the Daśā view (selected: ${sel})`)
      // Added (INT-R Wave 2A close, W10): the bar is always Viṃśottarī, so its chain opens the Viṃśottarī system
      // whichever system the Daśā view showed last (after the Yoginī view it landed on the Yoginī seeds).
      await page.getByRole('radiogroup', { name: 'Daśā system' }).getByRole('radio', { name: 'Yoginī' }).check()
      await page.locator('.tab-panel:visible .dx-cands[aria-label="Yoginī seeds"], .tab-panel:visible [role="treegrid"]').first().waitFor({ timeout: 5_000 })
      await ctx.openTab('Overview')
      await page.locator('.timebar .chain button.chain-unk').click()
      await ctx.tab('Daśās').and(page.locator('[aria-selected="true"]')).waitFor({ timeout: 5_000 }).catch(() => undefined)
      await page.locator('.tab-panel:visible .dx-cands').first().waitFor({ timeout: 5_000 }).catch(() => undefined)
      const back = await page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        return {
          system: [...document.querySelectorAll('[role="radiogroup"][aria-label="Daśā system"] input:checked')].find((e) => e.closest('label')?.getClientRects().length)?.closest('label')?.textContent?.trim() ?? null,
          chooser: panel?.querySelector('.dx-cands')?.getAttribute('aria-label') ?? null,
          head: (panel?.querySelector('.dx-choose h2 [lang="sa-Latn"]')?.textContent ?? '').trim(),
        }
      })
      ctx.check(
        (await ctx.tab('Daśās').getAttribute('aria-selected')) === 'true' && back.system === 'Viṃśottarī' && back.chooser === 'Viṃśottarī seeds' && back.head === 'Viṃśottarī',
        `after the Yoginī view, the chain opens the Daśā view on the Viṃśottarī seeds it counts (system ${back.system}; chooser “${back.chooser}”; head ${back.head})`,
      )
      // Added (U4 request, Wave 2A close): the chain keeps one width whether it invites a pick or names the picked seed
      // (at 1280 it was 231 px with `3 Viṃśottarī seeds · pick one in Daśā` and 212 px with `Seed Me picked · periods in
      // Daśā`, so the life ribbon, its caption and the 24-month strip jumped 19 px left on a pick). The lines it is sized
      // by are generated content: its accessible name is the words it shows, never the other state's.
      const geo = async () => {
        const g = await page.evaluate(() => {
          const r2 = (v) => Math.round(v * 100) / 100
          const left = (sel) => {
            const b = document.querySelector(sel)?.getBoundingClientRect()
            return b ? r2(b.left) : null
          }
          const unk = document.querySelector('.timebar .chain-unk')
          const l2 = unk?.querySelector('.cu-2')
          // one line: its box under one and a half of its line heights (a Devanagari key's taller line box included)
          const lh = l2 ? parseFloat(getComputedStyle(l2).lineHeight) : 0
          const lines = l2 ? (l2.getBoundingClientRect().height < 1.5 * lh ? 1 : 2) : 0
          return {
            chain: r2(document.querySelector('.timebar .chain').getBoundingClientRect().width),
            ribbon: left('.timebar .tb-ribbon'),
            events: left('.timebar .tb-events'),
            line: (l2?.textContent ?? '').replace(/\s+/g, ' ').trim(),
            key: (l2?.querySelector('.cu-key')?.textContent ?? '').trim(),
            // the second line on one line inside the column: never wrapped, never cut
            fits: !!l2 && lines === 1 && l2.scrollWidth <= Math.ceil(l2.getBoundingClientRect().width) && l2.getBoundingClientRect().right <= unk.getBoundingClientRect().right - 9.5,
            spans: unk ? unk.querySelectorAll(':scope > span').length : 0,
          }
        })
        return { ...g, aria: await page.locator('.timebar .chain button.chain-unk').ariaSnapshot() }
      }
      const widths = []
      const pickAt = async (w, h, picked) => {
        await ctx.setWindow(w, h)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.waitForTimeout(250)
          widths.push({ w, picked, theme, ...(await geo()) })
          await ctx.shot(`shell-timebar-unknown-${picked ? 'picked' : 'invite'}-${w}-${theme === 'parchment-dark' ? 'dark' : 'light'}`, page.locator('.timebar'))
        }
        await ctx.setTheme(theme0)
      }
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ])
        await pickAt(w, h, false)
      const cand = page.locator('.tab-panel:visible .dx-cand').first()
      await cand.click()
      await ctx.panel().getByRole('treegrid', { name: 'Viṃśottarī periods' }).waitFor({ timeout: 5_000 })
      await page.locator('.timebar .chain-unk .cu-key').waitFor({ timeout: 5_000 })
      for (const [w, h] of [
        [1280, 800],
        [1440, 900],
      ])
        await pickAt(w, h, true)
      // The picked line in the Devanagari label script too (its key `के`, the column sized by the Devanagari keys' lines):
      // read beside the Latin ones, not in the one-width comparison (the column is sized per script).
      const modeWas = await page.evaluate(async () => {
        const d = (await window.jyotish.getSettings()).value.display
        return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
      })
      const deva = []
      try {
        await ctx.setMode('hi')
        await page.locator('.timebar .chain-unk .cu-key[lang="sa-Deva"]').waitFor({ timeout: 5_000 })
        await page.evaluate(() => document.fonts.ready)
        for (const [w, h] of [
          [1280, 800],
          [1440, 900],
        ]) {
          await ctx.setWindow(w, h)
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await page.waitForTimeout(250)
            deva.push({ w, picked: true, theme, ...(await geo()) })
            await ctx.shot(`shell-timebar-unknown-picked-deva-${w}-${theme === 'parchment-dark' ? 'dark' : 'light'}`, page.locator('.timebar'))
          }
          await ctx.setTheme(theme0)
        }
      } finally {
        await ctx.setMode(modeWas)
      }
      const pair = (w) => [widths.find((x) => x.w === w && !x.picked), widths.find((x) => x.w === w && x.picked)]
      const same = [1440, 1280].every((w) => {
        const at = widths.filter((x) => x.w === w)
        return at.length === 4 && at.every((x) => x.chain === at[0].chain && x.ribbon === at[0].ribbon && x.events === at[0].events)
      })
      const invite = widths.filter((x) => !x.picked)
      const picked = widths.filter((x) => x.picked)
      ctx.check(
        same && invite.every((x) => /seeds? · pick (?:one|it) in Daśā$/.test(x.line)) && picked.every((x) => / · periods in Daśā$/.test(x.line)) && widths.every((x) => x.spans === 2 && x.fits),
        `the chain keeps one width before and after a seed is picked, in both themes, so the strips beside it stay put, its second line on one line inside it (${[1440, 1280].map((w) => pair(w).map((x) => `${w} ${x?.picked ? 'picked' : 'invite'}: chain ${x?.chain} px, ribbon at ${x?.ribbon}, changes at ${x?.events} (“${x?.line}”${x?.fits ? '' : ', wrapped or cut'})`).join('; ')).join('; ')})`,
      )
      // Added (INT-R residue, QA: the picked line read `Seed के picked · periods in Daśā` while the Daśā view showed
      // Aṣṭottarī with its own `Seed रा`, two seeds on one screen and nothing saying whose each was; W10): the picked line
      // names the bar's system, the seed's key set apart in it (the view bar's Seed button's key).
      ctx.check(
        picked.length === 4 && deva.length === 4 && [...picked, ...deva].every((x) => /Viṃśottarī/.test(x.line) && x.key !== '' && x.line.includes(x.key) && / · periods in Daśā$/.test(x.line) && x.fits && x.spans === 2),
        `the picked line names the seed's system and the seed, on one line inside the column, in both label scripts (${[...picked, ...deva].map((x) => `${x.w} ${x.theme.replace('parchment-', '')}: “${x.line}”, key “${x.key}”, chain ${x.chain} px${x.fits ? '' : ', wrapped or cut'}`).join('; ')})`,
      )
      const named = (x) => x.aria.replace(/\s+/g, ' ')
      ctx.check(
        invite.every((x) => named(x).includes(x.line) && !/periods in Daśā/.test(x.aria)) && picked.every((x) => named(x).includes(x.line) && !/pick (?:one|it)/.test(x.aria)),
        `the chain's accessible name is the line it shows, never the other state's (invite: ${invite[0] ? named(invite[0]) : '—'}; picked: ${picked[0] ? named(picked[0]) : '—'})`,
      )
      // Back to the seeds, as the step found the view.
      await page.locator('.dx-vb .dx-seed').click()
      await ctx.panel().locator('.view-dashas.dx-choosing').waitFor({ timeout: 5_000 })
      await ctx.setWindow(1440, 900)
      await ctx.verifyFonts('time bar, unknown time')
      await ctx.verifyNoDevStrings('time bar, unknown time')
    } finally {
      await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: UT }).locator('.tab-x').click()
      const removed = await page.evaluate(async (name) => {
        const r = await window.jyotish.listCharts()
        if (!r.ok) return -1
        let n = 0
        for (const c of r.value.filter((x) => x.name === name)) if ((await window.jyotish.deleteChart(c.id)).ok) n += 1
        return n
      }, UT)
      ctx.check(removed === 1, `the unknown-time chart is deleted from the library again (${removed})`)
      await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: 'E2E Chennai 1980' }).click()
    }
  })

  // Added (INT-R residue, W18 at the line): base.css's one depth rule, read as Chromium computes it from the app's own
  // sheets, on a fixture of its cases (no view sheet styles it, so no view's rule can stand in for base.css's). QA w2r:
  // `--vy-offset` was unregistered, so a `.vy-line`'s 0.42em was resolved again on each mark at the mark's own size, and
  // a Lords row's 11 px houses owned drew 4.62 px under the 12 px position's 5.04 (one device pixel at 2x). Now the
  // variable is a registered length (tokens.css) and the line itself takes the depth: every mark of a line, whatever its
  // size, at 0.42 of the line's; siblings outside a line at their own size (so a mark that is itself Devanagari-sized
  // beside a Latin one draws at a second height, which is tolerated only where the two share no line); a line or a
  // parent with no Devanagari mark, and a mark that is not a sibling of one, at tokens.css's 3 px.
  await ctx.step('shell: a varies line draws its Devanagari depth once, at the line’s size (W18 at the line)', async () => {
    const got = await page.evaluate(() => {
      const host = document.createElement('div')
      host.style.cssText = 'position:fixed;left:-4000px;top:0;width:600px'
      host.innerHTML = [
        // a Lords row: the position (Devanagari, the row's 12 px) and the houses owned (Latin, 11 px), not siblings
        '<div data-case="line" class="vy-line" style="font-size:12px"><span><span class="vy" data-m="pos"><span lang="hi">मे</span> 6°35′</span></span> <span style="font-size:11px"><span class="vy" data-m="owns">8</span></span></div>',
        // a line whose marks are siblings of one another at 11 px inside it: still the line's depth, never their own
        '<div data-case="line-sib" class="vy-line" style="font-size:12px"><span style="font-size:11px"><span class="vy" data-m="a"><span lang="hi">कुं</span></span> <span class="vy" data-m="b">H5</span></span></div>',
        // a line with no Devanagari mark: the Latin depth
        '<div data-case="latin-line" class="vy-line" style="font-size:12px"><span><span class="vy" data-m="a">Ar</span></span> <span style="font-size:11px"><span class="vy" data-m="b">8</span></span></div>',
        // siblings outside a line, at 12 and at 11 px; a mark one level down is not their sibling
        '<div data-case="sib12" style="font-size:12px"><span class="vy" data-m="a"><span lang="sa-Deva">धनिष्ठा</span></span> <span class="vy" data-m="b">varies</span> <span><span class="vy" data-m="c">Ar</span></span></div>',
        // a mark that is itself Devanagari-sized (`.deva` on the mark, 1.1em) beside a Latin sibling: each resolves 0.42em
        // at its own size, two heights (5.08 and 4.62 px). Tolerated only where the two share no line; a line that holds
        // both names itself `.vy-line` (the chart card's caption, ChartView `CaptionLine`), the `line` cases above.
        '<div data-case="sib11" style="font-size:11px"><span class="vy deva" data-m="a">बु</span> <span class="vy" data-m="b">12°</span></div>',
      ].join('')
      for (const vy of host.querySelectorAll('.vy')) vy.style.cssText = 'text-decoration:underline dotted 1px;text-underline-offset:var(--vy-offset)'
      document.body.appendChild(host)
      try {
        // registered: a parent's `2em` at 10 px reaches a 20 px child as the parent's 20px, not as `2em`
        const reg = (() => {
          const p = document.createElement('span')
          p.style.cssText = '--vy-offset:2em;font-size:10px'
          p.innerHTML = '<span style="font-size:20px"></span>'
          host.appendChild(p)
          return getComputedStyle(p.firstElementChild).getPropertyValue('--vy-offset').trim()
        })()
        const out = {}
        for (const c of host.querySelectorAll('[data-case]'))
          for (const m of c.querySelectorAll('[data-m]')) {
            const cs = getComputedStyle(m)
            out[`${c.dataset.case}.${m.dataset.m}`] = {
              v: cs.getPropertyValue('--vy-offset').trim(),
              u: cs.textUnderlineOffset,
              fs: cs.fontSize,
              // base.css's rule (INT-R residue, the dot-pattern restart): the comb's 1 px row at the padding's foot,
              // `--vy-offset` + 0.75 px under the trimmed baseline, so it lies on the device rows the decoration's offset
              // put it on (the underline from the row its offset falls in, a box's foot on the nearest row)
              pb: cs.paddingBottom,
              comb: cs.backgroundImage.includes('linear-gradient') && cs.backgroundSize === '2px 1px' && cs.getPropertyValue('text-box-trim') === 'trim-end',
            }
          }
        return { reg, out }
      } finally {
        host.remove()
      }
    })
    const want = {
      'line.pos': 5.04,
      'line.owns': 5.04,
      'line-sib.a': 5.04,
      'line-sib.b': 5.04,
      'latin-line.a': 3,
      'latin-line.b': 3,
      'sib12.a': 5.04,
      'sib12.b': 5.04,
      'sib12.c': 3,
      'sib11.a': 0.42 * 11 * 1.1,
      'sib11.b': 4.62,
    }
    const said = Object.entries(want).map(([k, w]) => `${k} ${got.out[k]?.v ?? '?'} / drawn ${got.out[k]?.u ?? '?'} (want ${Math.round(w * 100) / 100} px; ${got.out[k]?.fs ?? '?'})`)
    const bad = Object.entries(want).filter(([k, w]) => {
      const g = got.out[k]
      return !g || !/^-?[\d.]+px$/.test(g.v) || Math.abs(parseFloat(g.v) - w) > 0.005 || Math.abs(parseFloat(g.u) - w) > 0.005
    })
    ctx.check(got.reg === '20px', `--vy-offset is a registered length, computed to px where it is declared and inherited as px (tokens.css @property): a 10 px parent's 2em reads ${got.reg} in its 20 px child`)
    // Added (INT-R residue, the dot-pattern restart): base.css draws the rule as one background on the mark's own box,
    // at the depth above: its padding reaches the depth + 0.75 px under the trimmed baseline in every case.
    const combBad = Object.entries(want).filter(([k, w]) => {
      const g = got.out[k]
      return !g || !g.comb || Math.abs(parseFloat(g.pb) - (w + 0.75)) > 0.005
    })
    ctx.check(
      combBad.length === 0,
      `base.css's dotted rule is drawn from each mark's box at its depth: the 2 × 1 px tile at the foot of a padding of the depth + 0.75 px under the trimmed baseline (${combBad.length ? `wrong: ${combBad.map(([k]) => `${k} ${got.out[k]?.comb ? '' : 'no comb, '}padding ${got.out[k]?.pb}`).join(', ')}; ` : ''}${Object.keys(want).map((k) => `${k} ${got.out[k]?.pb}`).join('; ')})`,
    )
    ctx.check(
      bad.length === 0,
      `base.css's depth, computed in px from the app's sheets: a line's every mark at 0.42 of the line's 12 px, its 11 px marks included; a Latin line at 3 px; siblings outside a line at 0.42 of their own size, a mark one level down at 3 px (${bad.length ? `wrong: ${bad.map(([k]) => k).join(', ')}; ` : ''}${said.join('; ')})`,
    )
  })

  // Added (INT-R residue, W18): the varies mark's dotted rule over Devanagari. At the views' 3 px it ran through the
  // matras and the halant (the header's `धनिष्ठा or शतभिषज्` was cut at the ् and uneven under the ि, finU6-q2 73), and
  // skip-ink broke it around them. base.css now sets one depth for it, 0.42em, on every mark of a line that holds
  // Devanagari, and the one-line boxes that hold such a mark grow to contain the rule's foot. Read from device pixels on
  // a chart whose Moon passes Dhaniṣṭhā into Śatabhiṣaj over the birth date (15 Mar 1980, Chennai, time unknown): the
  // header, Home's Lagna · Moon cell and the palette's preview, at 1440 and 1280, light and dark.
  await ctx.step('shell: under Devanagari labels the varies rules run whole under their words, clear of the matras, inside their lines (W18)', async () => {
    const UT = 'E2E Devanagari unknown time'
    const SHEET = '.view-birthform .bf-sheet'
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    await page.getByRole('button', { name: 'New chart' }).first().click()
    await page.locator(SHEET).waitFor()
    const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
    if (await clear.count()) await clear.click()
    await page.locator('#bf-name').fill(UT)
    await page.locator('#bf-date').fill('15 mar 1980')
    const place = page.locator('#bf-place-input')
    await place.click()
    await place.pressSequentially('Chennai', { delay: 30 })
    const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Asia/Kolkata' }).first()
    await opt.waitFor()
    await opt.click()
    await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: 'unknown', exact: true }).click()
    await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
    await page.locator('.chart-header .chart-name', { hasText: UT }).waitFor()
    const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
    try {
      await ctx.openTab('Overview')
      await ctx.setMode('hi')
      const NAKS = 'धनिष्ठा or शतभिषज्'
      const states = []
      const read = async (marks, line, zoom = 1) => {
        const out = []
        for (const b of await page.evaluate(varyMarks, { marks, line })) out.push({ b, r: await readRule(page, b, { zoom }) })
        return out
      }
      // The palette's positions: each mark's rule must end above the next cell of its column (the grid runs down its
      // columns, five rows each) and the last row's inside the preview, which clips. Updated (INT-R residue, W14): the
      // cells carry the mark one by one (never `.pgrid.vy`); on this date the engine moves all ten (Saturn crosses Kanyā
      // into Siṃha, Jupiter 9°19′ to 9°12′), so all ten are marked and read here. Updated (INT-R residue, QA final: the
      // mark covered the key too): each part carries its own mark, the degrees of all nine grahas and the one sign the
      // engine lists as indeterminate (`bodies.Sa.sign`: सिं or कन्या, the grid's Devanagari mark, so the whole grid
      // draws at the 0.42em depth), beside the Lagna's `varies`.
      const gridLimits = () => {
        const all = [...document.querySelectorAll('.pal-prev .pgrid > span')]
        return [...document.querySelectorAll('.pal-prev .pgrid .vy')]
          .filter((m) => m.getClientRects().length > 0)
          .map((m) => {
            const i = all.indexOf(m.closest('.pgrid > span'))
            return i % 5 === 4 ? document.querySelector('.pal-prev').getBoundingClientRect().bottom : all[i + 1].getBoundingClientRect().top
          })
      }
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ])
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await ctx.setWindow(w, h)
          await tabs.getByRole('tab', { name: UT }).click()
          await page.locator('.chart-header .chart-name', { hasText: UT }).waitFor()
          await page.waitForTimeout(200)
          const at = `${w} ${theme.replace('parchment-', '')}`
          const head = await read('.chart-header .id-name .sub .vy', '.sub')
          const headRange = await page.evaluate(() => {
            const e = document.querySelector('.chart-header .id-name .sub span[title$=" over the birth date (birth time unknown)"]')
            return e ? { text: e.textContent.replace(/\s+/g, ' ').trim(), plain: !e.closest('.vy') && !e.querySelector('.vy') && getComputedStyle(e).backgroundImage === 'none' } : null
          })
          await ctx.shot(`shell-header-deva-unknown-time-${w}-${theme.replace('parchment-', '')}`, page.locator('.idrow'))
          // The palette's preview of the same chart: its facts line and its positions.
          await page.getByRole('button', { name: 'Command palette' }).click()
          const dlg = page.getByRole('dialog', { name: 'Command palette' })
          await dlg.waitFor()
          await dlg.getByRole('combobox').fill('Devanagari unknown')
          await page.waitForFunction((n) => document.querySelector('.pal-i[aria-selected="true"]')?.textContent?.includes(n), UT)
          await page.locator('.pal-prev .pgrid .vy').first().waitFor()
          await page.waitForTimeout(200)
          const facts = await read('.pal-prev .facts .vy', '.facts')
          const factsRange = await page.evaluate(() => {
            const e = document.querySelector('.pal-prev .facts span[title$=" over the birth date (birth time unknown)"]')
            return e ? { text: e.textContent.replace(/\s+/g, ' ').trim(), plain: !e.closest('.vy') && !e.querySelector('.vy') && getComputedStyle(e).backgroundImage === 'none' } : null
          })
          const cells = await page.evaluate(varyMarks, { marks: '.pal-prev .pgrid .vy', line: '.pgrid' })
          const limits = await page.evaluate(gridLimits)
          const grid = []
          // read to half a pixel past the next row's box (not the default 2): a mark is one part of a cell now, and under
          // Saturn's one-sign-wide `सिं` the next row's `सिं` raises its ि into the default band's 2 px, which read it as
          // the rule (a run 5 px long, its foot 7.7 px under the baseline); a rule past the box still reads its foot past
          // it, cut at the band
          for (const [i, b] of cells.entries()) grid.push({ b: { ...b, lineBottom: limits[i] }, r: await readRule(page, { ...b, lineBottom: limits[i] }, { margin: 0.5 }) })
          await ctx.shot(`shell-palette-deva-unknown-rules-${w}-${theme.replace('parchment-', '')}`, dlg.locator('.pal-prev'))
          await page.keyboard.press('Escape')
          await dlg.waitFor({ state: 'detached' })
          // Home's row of the chart: its Lagna · Moon cell.
          await ctx.home()
          const row = page.locator('.view-library .chart-list li', { hasText: UT })
          await row.locator('.lm .vy').first().waitFor()
          await row.evaluate((el) => el.scrollIntoView({ block: 'nearest' }))
          await page.mouse.move(0, 0)
          await page.waitForTimeout(200)
          const id = await row.getAttribute('data-id')
          const home = await read(`.view-library .chart-list li[data-id="${id}"] .lm .vy`, '.lm > span')
          await ctx.shot(`shell-home-deva-unknown-row-${w}-${theme.replace('parchment-', '')}`, row)
          states.push({ at, head, headRange, facts, factsRange, grid, home })
        }
      // Added (INT-R residue f2): the header's rule at the View menu's 109.5 % and 120 % (⌘+ steps the zoom level by 0.5;
      // ctx.setWindow sets the level log(z) / log(1.2)), light, once the shell's `--dpx` has followed the ratio.
      const zoomHead = []
      await ctx.setTheme('parchment-light')
      for (const level of [0.5, 1]) {
        await ctx.setWindow(1440, 900, Math.pow(1.2, level))
        await tabs.getByRole('tab', { name: UT }).click()
        await page.locator('.chart-header .chart-name', { hasText: UT }).waitFor()
        await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--dpx').trim() === `${1 / devicePixelRatio}px`, null, { timeout: 5_000 }).catch(() => undefined)
        await page.waitForTimeout(200)
        zoomHead.push({ at: `${Math.round(Math.pow(1.2, level) * 1000) / 10} %`, head: await read('.chart-header .id-name .sub .vy', '.sub', Math.pow(1.2, level)) })
      }
      await ctx.setWindow(1440, 900)
      // `continuous` (INT-R residue: the Chromium dot-pattern restart): each rule one pattern of 1 px dots 1 px apart
      // from its first letter to its last, base.css's shared rule (W18), never two dots run into a dash
      const faults = (list, inLine) => list.flatMap(({ b, r }) => ruleFaults(b, r, { inLine, continuous: true }).map((f) => `“${b.text}”: ${f}`))
      // one depth: the tops agree to the capture's half pixel (a line drawing two depths differs by 1.5 px or more)
      const oneDepth = (list) => list.every(({ r }) => r !== null) && Math.max(...list.map(({ r }) => r.top)) - Math.min(...list.map(({ r }) => r.top)) <= 0.5
      const said = (list) => list.map(({ b, r }) => ruleSaid(b, r)).join('; ')
      // Updated (INT-R residue, one rule for a stated day-range): `धनिष्ठा or शतभिषज्` is true at every birth time on the
      // date and is stated plain on the header, the palette's facts line and Home's row (the cross-surface check in the
      // time bar step), so each of those lines holds one mark, the Lagna's `varies`, its rule whole at the Latin depth;
      // the Devanagari rule is read in the positions grid, under the sign the engine lists (and the grid's every other
      // mark at its depth).
      const range = (r) => !!r && r.text === NAKS && r.plain
      ctx.check(
        states.length === 4 && states.every((s) => s.head.length === 1 && s.head[0].b.text === 'varies' && range(s.headRange) && faults(s.head, true).length === 0),
        `the header's varies rule runs whole from the first letter to the last in one pattern, its foot inside the sub line's box, and the birth date's nakṣatras “${NAKS}” are plain (${states.map((s) => `${s.at}: ${faults(s.head, true).join(', ') || said(s.head)}${range(s.headRange) ? '' : `; nakṣatras ${s.headRange ? (s.headRange.plain ? `“${s.headRange.text}”` : 'MARKED') : 'not found'}`}`).join(' ‖ ')})`,
      )
      ctx.check(
        states.every((s) => s.home.length === 1 && s.home[0].b.text === 'varies' && faults(s.home, true).length === 0),
        `Home's Lagna · Moon cell: its varies rule whole in one pattern and inside its line (${states.map((s) => `${s.at}: ${faults(s.home, true).join(', ') || said(s.home)}`).join(' ‖ ')})`,
      )
      ctx.check(
        states.every((s) => s.facts.length === 1 && s.facts[0].b.text === 'varies' && range(s.factsRange) && faults(s.facts, true).length === 0),
        `the palette preview's facts line: its varies rule whole in one pattern, inside the line, the nakṣatras plain (${states.map((s) => `${s.at}: ${faults(s.facts, true).join(', ') || said(s.facts)}${range(s.factsRange) ? '' : '; nakṣatras NOT plain'}`).join(' ‖ ')})`,
      )
      ctx.check(
        states.every((s) => s.grid.length === 11 && s.grid.filter(({ b }) => b.deva).length === 1 && faults(s.grid, true).length === 0 && oneDepth(s.grid)),
        `the palette preview's positions: the Lagna's varies, nine degrees and Saturn's sign (सिं …), each rule whole in one pattern and the sign's clear of the matras, all at the one depth the sign sets, each ending above the next row (the last inside the preview, which clips) (${states.map((s) => `${s.at}: ${s.grid.length} marks, ${s.grid.filter(({ b }) => b.deva).length} Devanagari; ${faults(s.grid, true).join(', ') || said(s.grid.filter(({ b }) => b.deva).concat(s.grid.slice(0, 2)))} …`).join(' ‖ ')})`,
      )
      ctx.check(
        zoomHead.length === 2 && zoomHead.every((z) => z.head.length === 1 && z.head[0].b.text === 'varies' && faults(z.head, true).length === 0),
        `at the View menu's 109.5 % and 120 % the header's varies rule is whole, its dots and gaps one width in device pixels, inside the sub line (${zoomHead.map((z) => `${z.at}: ${faults(z.head, true).join(', ') || said(z.head)}`).join(' ‖ ')})`,
      )
    } finally {
      await ctx.setMode('IAST')
      await ctx.setTheme(theme0)
      await ctx.setWindow(1440, 900)
      await tabs.getByRole('tab', { name: UT }).locator('.tab-x').click()
      const removed = await page.evaluate(async (name) => {
        const r = await window.jyotish.listCharts()
        if (!r.ok) return -1
        let n = 0
        for (const c of r.value.filter((x) => x.name === name)) if ((await window.jyotish.deleteChart(c.id)).ok) n += 1
        return n
      }, UT)
      ctx.check(removed === 1, `the Devanagari unknown-time chart is deleted from the library again (${removed})`)
      await tabs.getByRole('tab', { name: 'E2E Chennai 1980' }).click()
    }
  })

  // Added (INT-R residue f2, W18's pixel proof and the View menu's zoom). The header's nakṣatras are a stated day-range
  // now (plain), so the step above reads only Latin marks and one Devanagari sign (सिं), and W18's named strings and a
  // halant were read nowhere with `continuous`. Here a fixture in the app's own sheets (no view sheet styles it) holds
  // inline `.vy[lang=sa-Deva]` marks of exactly वृश्चिक, कुम्भ, तुला, मृगशिरा, बु, कुं and शतभिषज् (its ् the halant), a mark
  // of Devanagari fragments (`राज सूर्य–मङ्गल`, the Yogas list's, QA final 812) and two Latin marks, each on a 12 px line
  // of 18 px grown 2 px under it (overview.css's kv value, the box W18 grows for such a mark): each rule whole in one
  // pattern from the first letter to the last, clear of the matras, inside its line, at 1440 and 1280, light and dark.
  // Then at the View menu's 109.5 % and 120 % (⌘+ steps the zoom level by 0.5, a factor of 1.2^0.5 and 1.2), where a
  // 2 px tile was a fraction of device pixels and its dots came out 1 to 3 device px wide (QA finINT-R-q1-probe):
  // `--dpx` follows devicePixelRatio, the tile is snapped to whole device pixels (base.css), and every dot and every gap
  // under the text is one width, read from device pixels (lib/varies.mjs `ruleFaults`, one dot = the scale rounded).
  await ctx.step('shell: the shared varies rule runs whole in one pattern under वृश्चिक, कुम्भ, तुला, मृगशिरा, बु, कुं and शतभिषज्, clear of the matras and inside its line, and at the View menu’s zoom steps (W18)', async () => {
    const DEVA = ['वृश्चिक', 'कुम्भ', 'तुला', 'मृगशिरा', 'बु', 'कुं', 'शतभिषज्']
    const FRAG = 'राज सूर्य–मङ्गल'
    const LATIN = ['varies', 'Ar 5°55′ or 6°10′']
    const mount = (arg) => {
      document.getElementById('vy-fixture')?.remove()
      const host = document.createElement('div')
      host.id = 'vy-fixture'
      host.setAttribute('aria-hidden', 'true')
      host.style.cssText = 'position:fixed;left:48px;top:120px;z-index:100000;padding:8px 14px;background:var(--bg-surface);color:var(--text-3);font-family:var(--font-ui);font-size:12px'
      const line = (html) => `<div class="fx-l" style="line-height:18px;padding-bottom:2px">${html}</div>`
      host.innerHTML = [
        ...arg.deva.map((w) => line(`<span class="vy" lang="sa-Deva">${w}</span>`)),
        line(`<span class="vy">${arg.frag.split(/([ –])/).map((p) => (/^[ –]$/.test(p) ? p : `<span lang="sa-Deva">${p}</span>`)).join('')}</span>`),
        line(`<span class="vy">${arg.latin[0]}</span>`),
        line(`<span class="vy"><span>Ar</span> 5°55′ <span>or</span> 6°10′</span>`),
      ].join('')
      document.body.appendChild(host)
      return document.fonts.ready.then(() => {
        const vy = [...host.querySelectorAll('.fx-l > .vy')]
        const cs = (e) => getComputedStyle(e)
        return {
          faces: vy.filter((e) => e.matches('[lang="sa-Deva"]')).map((e) => cs(e).fontFamily.split(',')[0].replace(/["']/g, '').trim()),
          loaded: document.fonts.check(`${cs(vy[0]).fontSize} "Noto Sans Devanagari"`, arg.deva.join('')),
          dpr: devicePixelRatio,
          dpx: getComputedStyle(document.documentElement).getPropertyValue('--dpx').trim(),
          size: cs(vy[0]).backgroundSize,
          w: innerWidth,
        }
      })
    }
    const unmount = () => document.getElementById('vy-fixture')?.remove()
    // `zoom`: the window's zoom factor, by which readRule scales its clip (a screenshot's clip is in the window's
    // unzoomed pixels)
    const read = async (zoom = 1) => {
      const out = []
      for (const b of await page.evaluate(varyMarks, { marks: '#vy-fixture .fx-l > .vy', line: '.fx-l' })) out.push({ b, r: await readRule(page, b, { zoom }) })
      return out
    }
    const faults = (list) => list.flatMap(({ b, r }) => ruleFaults(b, r, { inLine: true, continuous: true }).map((f) => `“${b.text}”: ${f}`))
    const said = (list) => list.map(({ b, r }) => ruleSaid(b, r)).join('; ')
    const arg = { deva: DEVA, frag: FRAG, latin: LATIN }
    const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
    const states = []
    const zoomed = []
    try {
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ])
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await ctx.setWindow(w, h)
          const env = await page.evaluate(mount, arg)
          const marks = await read()
          const at = `${w} ${theme.replace('parchment-', '')}`
          await ctx.shot(`shell-vy-fixture-deva-${w}-${theme.replace('parchment-', '')}`, page.locator('#vy-fixture'))
          await page.evaluate(unmount)
          states.push({ at, env, marks })
        }
      // The View menu's zoom steps: the zoom level 0.5 and 1 (Electron's zoomIn role adds 0.5; factor 1.2^level), as
      // ctx.setWindow sets them (zoom level log(z) / log(1.2)), at 1440, light and dark.
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await ctx.setWindow(1440, 900)
        const base = await page.evaluate(() => devicePixelRatio)
        for (const level of [0.5, 1]) {
          await ctx.setWindow(1440, 900, Math.pow(1.2, level))
          const want = base * Math.pow(1.2, level)
          // the shell's `--dpx` follows the ratio (shell/media.ts trackDevicePixel)
          const followed = await page
            .waitForFunction((r) => Math.abs(devicePixelRatio - r) < 1e-3 && getComputedStyle(document.documentElement).getPropertyValue('--dpx').trim() === `${1 / devicePixelRatio}px`, want, { timeout: 5_000 })
            .then(() => true)
            .catch(() => false)
          const env = await page.evaluate(mount, arg)
          const marks = await read(Math.pow(1.2, level))
          const at = `${theme.replace('parchment-', '')} zoom level ${level} (${Math.round(Math.pow(1.2, level) * 1000) / 10} %)`
          // the window as drawn (an element's shot is clipped in the window's unzoomed pixels, off the fixture)
          await ctx.shot(`shell-vy-fixture-zoom-${level === 0.5 ? '109' : '120'}-${theme.replace('parchment-', '')}`, 'window')
          await page.evaluate(unmount)
          zoomed.push({ at, level, want, followed, env, marks })
        }
        await ctx.setWindow(1440, 900)
      }
    } finally {
      await page.evaluate(unmount)
      await ctx.setTheme(theme0)
      await ctx.setWindow(1440, 900)
    }
    const all = [...DEVA, FRAG, ...LATIN]
    const complete = (s) => s.marks.length === all.length && s.marks.every(({ b }, i) => b.text === all[i])
    const devaOk = (s) => s.env.loaded && s.env.faces.length === DEVA.length && s.env.faces.every((f) => f === 'Noto Sans Devanagari') && s.marks.slice(0, DEVA.length + 1).every(({ b }) => b.deva)
    ctx.check(
      states.length === 4 && states.every((s) => complete(s) && devaOk(s) && faults(s.marks).length === 0),
      `the shared rule under ${DEVA.map((x) => `“${x}”`).join(', ')} (the ् of शतभिषज् a halant), “${FRAG}” in fragments and the Latin “${LATIN.join('”, “')}”: each whole in one pattern from its first letter to its last, clear of the matras, inside its line, in the bundled Noto Sans Devanagari (${states.map((s) => `${s.at}: ${complete(s) ? '' : `marks ${s.marks.map(({ b }) => `“${b.text}”`).join(' ')}; `}${devaOk(s) ? '' : `faces ${s.env.faces.join(', ')}${s.env.loaded ? '' : ', the face NOT loaded'}; `}${faults(s.marks).join(', ') || said(s.marks.filter(({ b }) => ['शतभिषज्', 'मृगशिरा', 'कुं', FRAG].includes(b.text)))}`).join(' ‖ ')})`,
    )
    // the tile at the zoom: the whole number of device pixels nearest 2 px (one dot, one gap) and nearest 1 px
    const tile = (r) => [(Math.max(1, Math.round(r)) * 2) / r, Math.max(1, Math.round(r)) / r]
    const sized = (z) => {
      const got = z.env.size.split(' ').map((v) => parseFloat(v))
      return tile(z.env.dpr).every((v, i) => Math.abs(got[i] - v) < 1e-4)
    }
    ctx.check(
      zoomed.length === 4 && zoomed.every((z) => z.followed && Math.abs(z.env.dpr - z.want) < 1e-3 && sized(z)),
      `at the View menu's zoom steps the shell's --dpx follows devicePixelRatio and base.css's tile is whole device pixels (${zoomed.map((z) => `${z.at}: ratio ${Math.round(z.env.dpr * 10000) / 10000} (want ${Math.round(z.want * 10000) / 10000}), --dpx ${z.env.dpx}${z.followed ? '' : ' NOT FOLLOWED'}, tile ${z.env.size} (want ${tile(z.env.dpr).map((v) => `${Math.round(v * 1e5) / 1e5}px`).join(' ')})`).join('; ')})`,
    )
    ctx.check(
      zoomed.length === 4 && zoomed.every((z) => complete(z) && faults(z.marks).length === 0),
      `at the View menu's 109.5 % and 120 % every dot and every gap under the text is one width in device pixels (the scale rounded: ${[...new Set(zoomed.map((z) => Math.max(1, Math.round(z.env.dpr))))].join(', ')}), the rule whole, clear of the matras and inside its line (${zoomed.map((z) => `${z.at}: ${faults(z.marks).join(', ') || said(z.marks.filter(({ b }) => ['शतभिषज्', FRAG, 'varies'].includes(b.text)))}`).join(' ‖ ')})`,
    )
  })

  // Added (INT-R residue, W16/W18 on a state tag): one open state tag (`Vg` of a Moon the birth time decides) was drawn
  // two ways, the Overview's rule 2 px under its code with skip-ink on (it was cut round the g's tail) and the Daśā
  // inspector's interim copy at 3.5 px; base.css had no `.tag.vy`. base.css now carries the one rule and the views
  // drop their copies. Read from device pixels on a fixture in both box models the views give their tags (the
  // Overview's inline-block on the cell's baseline, the Daśā inspector's inline-flex tags in an inline-flex row), with
  // the frames written inline so that no view sheet styles them and only base.css's rule marks them, in Latin and in
  // Devanagari, light and dark, at 1440 and 1280: the marked code greyed and dotted whole, one clear device row or more
  // between its lowest ink and the rule and between the rule and the frame, and no rule on a tag certain all day; the
  // frames level (the marked tag's frame where an unmarked one's is, top and bottom) and the marked code lifted 1 px
  // inside its frame, by base.css alone, in either box model.
  // Updated (INT-R residue, QA reqU3-f3 289: the lift put the reph and the ो of वर्गो on the frame's top ring, and the
  // check read only the space under the code): a Devanagari code (व, अ, वर्गो; `lang="sa-Deva"` as PlanetTable StateTags
  // writes it) has no ink under its baseline, so it is not lifted: a marked one stays on the baseline of a certain one
  // beside it (0 px), a Latin one is lifted 1 px over a certain Latin one's. One or more clear device rows between the
  // code's highest ink and the frame's top ring, nothing on the ring (lib/varies.mjs `tagRuleFaults`). The Devanagari
  // row is the label script's own: its Yd and St stay Latin, so a marked वर्गो and a marked Yd sit side by side, and
  // their rules are drawn on one device row.
  await ctx.step('shell: a marked state tag draws the one shared rule, clear of its code and inside its level frame, in both box models (base.css .tag.vy)', async () => {
    const FRAME = 'height:17px;padding:0 4px;border-radius:var(--r-xs);background:var(--bg-sunken);box-shadow:inset 0 0 0 1px var(--line-strong);font-weight:600;font-size:10.5px;font-family:var(--font-ui);color:var(--text-2);letter-spacing:0.01em;white-space:nowrap'
    const MODEL = {
      // overview.css `.view-overview .tag` (and `.tag [lang='hi']` line-height 1) in the planet table's 12 px / 16 px cell
      ib: { tag: `display:inline-block;margin:-2px 0;vertical-align:baseline;line-height:17px;${FRAME}`, deva: ' style="line-height:1"', host: 'font-family:var(--font-ui);font-size:12px;line-height:16px;padding:8px 10px' },
      // dashas.css `.view-dashas.dx-ins .tag` in a Lords row's `.rt` (inline-flex) on the row's 24 px grid
      if: { tag: `display:inline-flex;align-items:center;justify-self:start;line-height:1;${FRAME}`, deva: '', host: 'display:grid;align-items:center;height:24px;padding:0 10px;font-family:var(--font-ui);font-size:12px;line-height:24px' },
    }
    const tag = (m, key, code, { open = false, deva = false, sub = '', first = false, badge = false } = {}) =>
      `<span class="${badge ? 'badge badge-disputed' : 'tag'}${open ? ' vy' : ''}" data-tag="${key}" style="${MODEL[m].tag}${first ? '' : ';margin-left:3px'}"><span aria-hidden="true"${deva ? ` lang="sa-Deva"${MODEL[m].deva}` : ''}>${code}${sub ? ` <span class="sub" style="font-weight:500;color:var(--text-3)">${sub}</span>` : ''}</span><span class="visually-hidden">${key}</span></span>`
    const row = (m, id, tags) => `<div data-case="${id}" style="${MODEL[m].host}">${m === 'if' ? `<span style="display:inline-flex">${tags}</span>` : tags}</div>`
    // Ma's R certain beside its open Vg and an open Yd lost (its `.sub` under the same rule), and in the inline-flex model
    // a marked badge (`.badge.vy`, the Yogas Notes column's Disputed: controls.css's badge is that model); in the
    // Devanagari script व and St certain beside an open वर्गो and an open Yd lost
    const html = ['ib', 'if']
      .flatMap((m) => [
        row(m, `${m}-en`, tag(m, 'R', 'R', { first: true }) + tag(m, 'Vg', 'Vg', { open: true }) + tag(m, 'Yd', 'Yd', { open: true, sub: 'lost' }) + (m === 'if' ? tag(m, 'Disputed', 'Disputed', { open: true, badge: true }) : '')),
        row(m, `${m}-hi`, tag(m, 'R', 'व', { first: true, deva: true }) + tag(m, 'St', 'St') + tag(m, 'Vg', 'वर्गो', { open: true, deva: true }) + tag(m, 'Yd', 'Yd', { open: true, sub: 'lost' })),
      ])
      .join('')
    const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
    const seen = []
    const wrong = []
    try {
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await ctx.setWindow(w, h)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.evaluate((h) => {
            document.querySelector('#e2e-tag-fixture')?.remove()
            const host = document.createElement('div')
            host.id = 'e2e-tag-fixture'
            host.style.cssText = 'position:fixed;left:40px;top:140px;z-index:2147483647;background:var(--bg-surface);box-shadow:0 0 0 1px var(--line);display:grid;grid-template-columns:repeat(2,auto);column-gap:24px'
            host.innerHTML = h
            document.body.appendChild(host)
          }, html)
          await page.evaluate(() => document.fonts.ready)
          const at = `${w} ${theme.replace('parchment-', '')}`
          for (const g of await page.evaluate(tagMarks, { scope: '#e2e-tag-fixture [data-case]' })) {
            const open = g.tags.filter((t) => t.open)
            const plain = g.tags.filter((t) => !t.open)
            if (open.length < 1 || plain.length < 1) wrong.push(`${at} ${g.id}: ${open.length} marked and ${plain.length} certain tags`)
            for (const t of plain) if (t.line !== 'none' || t.tagLine !== 'none' || t.grey) wrong.push(`${at} ${g.id} ${t.key}: a tag certain all day drawn ${t.line}${t.grey ? ', greyed' : ''}`)
            const r0 = plain[0]
            const rules = []
            for (const t of open) {
              const r = await readTagRule(page, t)
              const bad = tagRuleFaults(t, r)
              // the certain tag of its own script: a Latin code is lifted 1 px over it, a Devanagari one not at all
              const p0 = plain.find((x) => x.deva === t.deva)
              const want = t.deva ? 0 : 1
              const lift = p0 ? Math.round((p0.base - t.base) * 100) / 100 : null
              const tops = Math.round((t.top - r0.top) * 100) / 100
              const bottoms = Math.round((t.bottom - r0.bottom) * 100) / 100
              if (Math.abs(tops) > 0.01 || Math.abs(bottoms) > 0.01) bad.push(`its frame ${tops} px (top) and ${bottoms} px (bottom) from ${r0.text}'s`)
              if (lift === null) bad.push(`no certain ${t.deva ? 'Devanagari' : 'Latin'} tag beside it to read its lift from`)
              else if (Math.abs(lift - want) > 0.01) bad.push(`its code ${lift} px over ${p0.text}'s baseline, not ${want}`)
              if (r) rules.push(`${t.text} ${r.at}`)
              seen.push(`${at} ${g.id} ${tagRuleSaid(t, r)}; frame level with ${r0.text}'s (${tops}, ${bottoms}), code ${lift} px over ${p0?.text ?? '—'}'s baseline`)
              if (bad.length) wrong.push(`${at} ${g.id} ${t.key}: ${bad.join(', ')}`)
            }
            // every marked tag of a row draws its rule on one device row (a Devanagari code's 2.5 px from its baseline
            // where a Latin code's 3.5 px from its lifted one is)
            const ats = new Set(rules.map((x) => x.split(' ').at(-1)))
            if (ats.size > 1) wrong.push(`${at} ${g.id}: its marked tags' rules on ${ats.size} device rows (${rules.join(', ')} px from the page top)`)
            else seen.push(`${at} ${g.id}: ${rules.length} rule(s) on one device row (${[...ats][0]} px)`)
          }
          await ctx.shot(`shell-tag-vy-${w}-${theme.replace('parchment-', '')}`, page.locator('#e2e-tag-fixture'))
        }
      }
    } finally {
      await page.evaluate(() => document.querySelector('#e2e-tag-fixture')?.remove())
      await ctx.setTheme(theme0)
      await ctx.setWindow(1440, 900)
    }
    ctx.check(
      wrong.length === 0,
      `a marked tag's code is greyed and dotted whole, clear of its letters and inside its frame, its frame level with a certain tag's beside it, which keeps its ink and no rule, in both box models (${seen.join('; ')})${wrong.length ? `; wrong: ${wrong.join('; ')}` : ''}`,
    )
  })

  // Added (SCOPE C84): verifyCharts holds the South Lagna marker to its exact ends for the setting in force; the other
  // steps draw only the default corner slash, so this draws the Overview's South charts under each of the three
  // settings, set through Settings as a user sets it, and puts the setting and the chart style back.
  await ctx.step('shell: the South Lagna marker under each setting, at its exact ends (SCOPE C84)', async () => {
    const stored = () => page.evaluate(async () => (await window.jyotish.getSettings()).value.display)
    const was = await stored()
    const STYLE = { north: 'North', south: 'South', east: 'East' }
    const setMarker = async (v) => {
      await ctx.openSettings()
      const find = page.getByRole('searchbox', { name: 'Find a setting' })
      await find.fill('Lagna marker')
      const row = page.locator('.view-settings .st-results .st-row[data-key="display.south.lagnaMarker"]')
      await row.waitFor()
      await row.locator('select').selectOption(v)
      let got = (await stored()).south.lagnaMarker
      for (let t = 0; t < 30 && got !== v; t += 1) {
        await page.waitForTimeout(100)
        got = (await stored()).south.lagnaMarker
      }
      ctx.check(got === v, `the South Lagna marker set to ${v} through Settings is stored (${got} after 3 s)`)
      await find.fill('')
      await ctx.toWorkspace()
    }
    try {
      for (const v of ['full-diagonal', 'text-only', 'corner-slash']) {
        await setMarker(v)
        await ctx.openTab('Overview')
        await ctx.setStyle('South')
        await page.waitForSelector('.tab-panel:not([hidden]) figure.chart-south')
        await ctx.shot(`shell-south-marker-${v}`, page.locator('.tab-panel:not([hidden]) figure.chart[data-varga="D1"]').first())
        await ctx.verifyCharts(`South Lagna marker ${v}`)
      }
    } finally {
      if ((await stored()).south.lagnaMarker !== was.south.lagnaMarker) await setMarker(was.south.lagnaMarker)
      await ctx.openTab('Overview')
      await ctx.setStyle(STYLE[was.chartStyle])
    }
  })

  await ctx.step('shell: window fit and no sideways scroll', async () => {
    const rows = []
    const unfit = []
    for (const [w, h] of [
      [1440, 900],
      [1440, 800],
      [1280, 720],
    ]) {
      const got = await setWindow(ctx, w, h)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      const f = await page.evaluate(shellFit)
      const ok =
        got.w === w &&
        got.h === h &&
        f.docX <= 0 &&
        f.docY <= 0 &&
        f.toolbar.top === 0 &&
        f.toolbar.h === 44 &&
        f.viewbar.h === 36 &&
        f.timebar.h === 48 &&
        f.status.bottom === f.vh &&
        f.timebar.bottom === f.status.top &&
        f.otherScrollers.length === 0
      rows.push(`${w}×${h}: toolbar ${f.toolbar.top}–${f.toolbar.bottom}, view bar ${f.viewbar.h}, time bar ${f.timebar.top}–${f.timebar.bottom}, status ${f.status.top}–${f.status.bottom}; content ${f.workspace.client} of ${f.workspace.scroll} px`)
      if (!ok) unfit.push(`window fit at ${w}×${h} (page ${got.w}×${got.h}): ${JSON.stringify(f)}`)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, el.scrollHeight))
      const after = await page.evaluate(shellFit)
      if (after.toolbar.top !== 0 || after.status.bottom !== after.vh || after.timebar.top !== f.timebar.top) unfit.push(`window fit at ${w}×${h}: a fixed row moved when the content scrolled`)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      await ctx.verifyNoOverflow(`${w}×${h}`)
      // The inspector scrolls down only: a row wider than its 320 px column (a nowrap run) gives it a sideways scroll
      // and cuts the row's words at its edge (INT-R w2a, 1440 dark: `Birth time` D1 `… 10 s ho`, Flags `Ma–S`, `(Ma i`).
      const side = await page.locator('.inspector .ins-body').evaluate((el) => ({
        over: el.scrollWidth - el.clientWidth,
        rows: [...el.querySelectorAll('*')]
          .filter((x) => x.childElementCount === 0 && x.getClientRects().length && x.getBoundingClientRect().right > el.getBoundingClientRect().left + el.clientWidth + 0.5)
          .map((x) => `${x.closest('[data-sec]')?.getAttribute('data-sec') ?? x.closest('section')?.querySelector('h3, .ins-h3')?.textContent ?? '?'}: ${x.textContent.replace(/\s+/g, ' ').trim().slice(0, 40)}`)
          .slice(0, 6),
      }))
      ctx.check(side.over <= 1, `${w}×${h}: the inspector has no sideways scroll (${side.over} px over${side.rows.length ? `; past its edge: ${side.rows.join(' | ')}` : ''})`)
      if (w === 1280) await ctx.shot('shell-1280x720')
    }
    ctx.check(unfit.length === 0, `only the content scrolls; toolbar, view bar, time bar and status stay put: ${rows.join(' | ')}${unfit.length ? `; ${unfit.join('; ')}` : ''}`)
    // 1728 CSS px: the window if the display allows it, else 1440 px at 1440/1728 zoom (the same CSS viewport).
    let wide = await setWindow(ctx, 1728, 1000)
    let how = 'window 1728×1000'
    if (wide.w !== 1728) {
      wide = await setWindow(ctx, 1440, 900, 1440 / 1728)
      how = `window 1440×900 at zoom ${(1440 / 1728).toFixed(4)} (the display is narrower than 1728)`
    }
    const f = await page.evaluate(shellFit)
    ctx.check(Math.round(wide.w) === 1728 && f.docX <= 0, `no sideways scroll at 1728 CSS px (${how}: page ${wide.w.toFixed(1)} wide, overflow ${f.docX})`)
    await ctx.verifyNoOverflow('1728')
    await ctx.shot('shell-1728', how.startsWith('window 1728') ? undefined : 'window') // a zoomed page needs the native capture
    await setWindow(ctx, 1440, 900)
  })

  // Added (IK green, a9ca645): with eight chart tabs at 1440 × 900 the window grew a sideways and a vertical scroll bar,
  // every view lost 11 px and the status bar was cut at the bottom (IK-green-a3 114). The strip overflows inside itself
  // and the frame never scrolls at the document level (shell.css `.app`, `.ctab-list`: a tab's hidden words, placed
  // beyond the window by a strip too narrow for its tabs, had widened the page).
  await ctx.step('shell: eight chart tabs: the strip scrolls inside itself, the window never scrolls', async () => {
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const back = await tabs.locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')
    await setWindow(ctx, 1440, 900)
    const made = []
    const open = async (name) => {
      await newChart(page, name)
      made.push(name)
    }
    try {
      const n0 = await tabs.locator('[role="tab"]:not(.home)').count()
      for (let i = n0; i < 8; i++) await open(`E2E Eight tabs ${i + 1}`)
      // The page and the frame, and whatever reaches past the window (named, so a regression says what widened it)
      const fit = () =>
        page.evaluate(() => {
          const de = document.documentElement
          const list = document.querySelector('.ctab-list')
          const st = document.querySelector('.status-bar').getBoundingClientRect()
          const past = [...document.querySelectorAll('body *')]
            .filter((el) => {
              const r = el.getBoundingClientRect()
              return (r.width > 0 || r.height > 0) && (r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) && !el.closest('.ctab-list, .workspace, .ins-body')
            })
            .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} (${Math.round(el.getBoundingClientRect().right)}, ${Math.round(el.getBoundingClientRect().bottom)})`)
          return {
            tabs: document.querySelectorAll('.ctab:not(.home)').length,
            docX: de.scrollWidth - de.clientWidth,
            docY: de.scrollHeight - de.clientHeight,
            scrolled: { x: scrollX, y: scrollY },
            strip: { over: list.scrollWidth - list.clientWidth, client: list.clientWidth },
            status: { top: Math.round(st.top * 100) / 100, bottom: Math.round(st.bottom * 100) / 100, left: st.left, right: Math.round(st.right * 100) / 100 },
            vw: innerWidth,
            vh: innerHeight,
            past: past.slice(0, 6),
          }
        })
      for (const which of ['the last tab', 'the first chart tab']) {
        if (which === 'the first chart tab') {
          await tabs.locator('[role="tab"]:not(.home)').first().click()
          await page.waitForTimeout(300)
        }
        const f = await fit()
        const fits = f.docX <= 0 && f.docY <= 0 && f.scrolled.x === 0 && f.scrolled.y === 0 && f.status.top >= 0 && f.status.bottom === f.vh && f.status.left >= 0 && f.status.right <= f.vw
        ctx.check(
          f.tabs >= 8 && f.strip.over > 0 && fits,
          `${f.tabs} chart tabs at ${f.vw}×${f.vh}, ${which} selected: the strip scrolls inside itself (${f.strip.over} px over its ${f.strip.client} px), the page does not (${f.docX} px sideways, ${f.docY} px down, scrolled ${f.scrolled.x}, ${f.scrolled.y}), the status bar whole in the window (${f.status.top}–${f.status.bottom} of ${f.vh}, to ${f.status.right} of ${f.vw})${f.past.length ? `; past the window: ${f.past.join(', ')}` : ''}`,
        )
        // Added (review 2 of Port-C): with the first chart tab selected the strip scrolls past the last tabs, which it
        // draws up to its own edge: that edge stays out of the + button, and every tab keeps its parts apart.
        if (which === 'the first chart tab') {
          const parts = await page.evaluate(tabParts)
          ctx.check(
            parts.length >= 8 && parts.every((t) => t.hits.length === 0 && t.outside.length === 0 && t.under === 0),
            `${parts.length} chart tabs with the first selected: no tab the strip scrolls past is drawn under the + button or the search box, and each keeps its parts apart (${tabList(parts)})`,
          )
        }
      }
      await ctx.shot('shell-eight-tabs-1440')
    } finally {
      for (const name of made) {
        const tab = tabs.getByRole('tab', { name: new RegExp(`^${name}(,|$)`) })
        if (await tab.count()) await tab.locator('.tab-x').click()
      }
      const removed = await deleteCharts(page, made)
      ctx.check(removed === made.length, `the charts opened for the eight tabs are deleted from the library again (${removed} of ${made.length})`)
      await tabs.getByRole('tab', { name: back ?? '', exact: true }).click()
      await page.locator('.viewbar').waitFor()
    }
  })

  await ctx.step('shell: zoomed in (below 1280 CSS px, 150 %, 200 %): nothing cut, the inspector is a drawer', async () => {
    for (const [z, label] of [
      [1280 / 1164, '1164 CSS px'],
      [1280 / 1100, '1100 CSS px'],
      [1.5, '150 %'],
      [2, '200 %'],
    ]) {
      const css = 1280 / z
      const got = await setWindow(ctx, 1280, 800, z)
      await page.waitForTimeout(200) // the identity row and the status bar re-measure on resize
      const f = await page.evaluate(shellFit)
      ctx.check(Math.abs(got.w - css) < 1 && f.docX <= 0, `${label}: zoom ${z.toFixed(4)} at a 1280 px window is ${got.w.toFixed(1)} CSS px, no sideways scroll (${f.docX})`)
      ctx.check(
        f.docY <= 0 && f.toolbar?.top === 0 && f.timebar?.h === 48 && Math.abs(f.status.bottom - f.vh) < 1 && Math.abs(f.timebar.bottom - f.status.top) < 0.5 && f.otherScrollers.length === 0,
        `${label}: only the content scrolls (toolbar ${f.toolbar?.top}–${f.toolbar?.bottom}, time bar ${f.timebar?.top}–${f.timebar?.bottom}, status ${f.status?.top}–${f.status?.bottom} of ${f.vh}; content ${f.workspace.client} of ${f.workspace.scroll} px${f.otherScrollers.length ? `; also scrolling: ${f.otherScrollers.join(', ')}` : ''})`,
      )
      await ctx.verifyNoOverflow(label)
      // The content keeps at least half the window's height (q3 U6-5: at 200 % a stacked identity row left the views 122
      // of 400 px; INT-R q1: with a saved-chart chip and a four-line banner, 20). Updated (INT-R f3): in a window under
      // 600 CSS px high (media.ts SHORT_QUERY) the chart header (identity row, banner, view bar) is the top of the
      // content region and scrolls with it, so only the toolbar, the time bar and the status bar are pinned; above
      // that height the header stays pinned under the toolbar. The band is the content region, and in a short window
      // the header must be inside it, at its top.
      const head = await page.evaluate(() => {
        const ch = document.querySelector('.chead')
        const ws = document.querySelector('.workspace')
        return { inFlow: !!ch && !!ws && ws.contains(ch), atTop: !!ch && !!ws && Math.abs(ch.getBoundingClientRect().top - ws.getBoundingClientRect().top) < 0.5, h: ch ? Math.round(ch.getBoundingClientRect().height) : 0 }
      })
      const short = f.vh < 600
      ctx.check(
        head.inFlow === short && (!short || head.atTop),
        `${label}: the chart header ${head.inFlow ? `scrolls with the content (${head.h} px at the top of the content region)` : 'is pinned under the toolbar'} in a ${Math.round(f.vh)} px high window`,
      )
      if (z >= 1.5) ctx.check(f.workspace.client >= f.vh / 2, `${label}: the content band is ${f.workspace.client} of ${f.vh} px (at least half the window${head.inFlow ? '; the chart header scrolls with it' : ''})`)
      // The banner (the chart's ±5 min `Varga Lagna changes` warning): in a short window one line, cut at its end
      // with the disclosure when cut or when more warnings wait, which opens them all whole and closes them again.
      const bannerNow = () =>
        page.evaluate(() => {
          const b = document.querySelector('.wbanner')
          if (!b) return null
          const lis = [...b.querySelectorAll('.wb-list > li')]
          const first = lis[0]
          const more = b.querySelector('.wb-more')
          return {
            h: Math.round(b.getBoundingClientRect().height),
            shown: lis.filter((li) => li.getClientRects().length > 0).length,
            n: lis.length,
            cut: !!first && first.scrollWidth > first.clientWidth + 1,
            more: more ? { text: more.textContent.trim(), expanded: more.getAttribute('aria-expanded'), controls: more.getAttribute('aria-controls') === b.querySelector('.wb-list')?.id } : null,
          }
        })
      const bn = await bannerNow()
      if (bn && short) {
        const wantMore = bn.n > 1 || bn.cut
        ctx.check(
          bn.h <= 40 && bn.shown === 1 && wantMore === !!bn.more && (!bn.more || (bn.more.expanded === 'false' && bn.more.controls && bn.more.text === (bn.n > 1 ? `${bn.n - 1} more` : 'More'))),
          `${label}: the banner is one line (${bn.h} px; ${bn.shown} of ${bn.n} warnings shown${bn.cut ? ', the first cut at the line end' : ''}${bn.more ? `; disclosure "${bn.more.text}"` : '; nothing hidden, no disclosure'})`,
        )
        if (bn.more) {
          await page.locator('.wbanner .wb-more').click()
          await page.waitForTimeout(150)
          const opened = await bannerNow()
          ctx.check(
            opened.shown === opened.n && !opened.cut && opened.more?.expanded === 'true' && opened.more.text === 'Less',
            `${label}: the banner's disclosure shows every warning whole (${opened.shown} of ${opened.n}, ${opened.h} px; "${opened.more?.text}")`,
          )
          if (z === 2) await ctx.shot('shell-zoom-200-banner-open', 'window')
          await page.locator('.wbanner .wb-more').click()
          await page.waitForTimeout(150)
          const closed = await bannerNow()
          ctx.check(closed.shown === 1 && closed.more?.expanded === 'false', `${label}: and closes them again (${closed.shown} shown, ${closed.h} px)`)
        }
      } else if (bn) ctx.check(!bn.more && bn.shown === bn.n, `${label}: the banner shows every warning whole above 600 px of height (${bn.shown} of ${bn.n}, ${bn.h} px)`)
      // The identity row: its parts never overlap, and no birth value is cut short (it folds or stacks instead).
      const id = await page.evaluate(() => {
        const rect = (s) => document.querySelector(s)?.getBoundingClientRect()
        const parts = ['.id-name', '.id-meta', '.id-chips'].map(rect)
        const meet = (a, b) => a && b && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
        const row = document.querySelector('.idrow')
        const cut = [...document.querySelectorAll('.idrow, .idrow *')]
          // Screen-reader text (`.visually-hidden`: the degrees in words) is a 1 px clip by design.
          .filter((el) => el.getClientRects().length && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1 && !el.closest('.chart-name, .visually-hidden'))
          .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} ${el.scrollWidth}>${el.clientWidth}`)
        const ell = [...document.querySelectorAll('.id-meta dd, .id-name .sub')].filter((el) => getComputedStyle(el).textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1).length
        const rowR = row.getBoundingClientRect()
        const out = [...row.querySelectorAll('.hchip, .id-meta dd')].filter((el) => el.getBoundingClientRect().right > rowR.right + 0.5).map((el) => el.textContent.slice(0, 20))
        return { stacked: row.classList.contains('stacked'), folded: row.classList.contains('folded'), h: Math.round(rowR.height), overlap: meet(parts[0], parts[1]) || meet(parts[1], parts[2]) || meet(parts[0], parts[2]), cut, ell, out }
      })
      ctx.check(
        !id.overlap && id.cut.length === 0 && id.ell === 0 && id.out.length === 0,
        `${label}: the identity row ${id.stacked ? `stacks (${id.h} px)` : id.folded ? `folds to one line (${id.h} px), Born / Place behind its disclosure` : `fits one line (${id.h} px)`}; no overlap, no cut or ellipsized birth value, no chip past the edge${id.cut.length ? `; cut: ${id.cut.join(', ')}` : ''}${id.out.length ? `; outside: ${id.out.join(', ')}` : ''}`,
      )
      if (z === 2) ctx.check(id.folded && id.h <= 45, `${label}: the identity row is one 44 px line, folded (${id.folded ? 'folded' : id.stacked ? 'stacked' : 'unfolded'}, ${id.h} px with its rule)`)
      if (id.folded) {
        // The disclosure: `Born ⌄` opens Born and Place on lines of their own under the row, whole (wrapped, never cut),
        // and closes them again; its state is spoken (aria-expanded) and it names what it controls.
        const disc = page.locator('.idrow .id-disc')
        await disc.click()
        await page.waitForTimeout(150)
        const open = await page.evaluate(() => {
          const b = document.querySelector('.idrow .id-disc')
          const fold = document.getElementById(b.getAttribute('aria-controls') ?? '')?.closest('.id-fold')
          const dds = [...(fold?.querySelectorAll('dd') ?? [])]
          const dts = [...(fold?.querySelectorAll('dt') ?? [])]
          const vw = document.documentElement.clientWidth
          // The labels' ink (a range over the text, not the dt's box, which a wide grid track stretches) and the values'
          // start: the values stand one column gap after the longest label.
          const ink = (el) => {
            const r = document.createRange()
            r.selectNodeContents(el)
            return r.getBoundingClientRect()
          }
          const labelsEnd = Math.max(...dts.map((d) => ink(d).right))
          const gap = fold ? parseFloat(getComputedStyle(fold.querySelector('dl')).columnGap) : NaN
          return {
            expanded: b.getAttribute('aria-expanded'),
            shown: !!fold && fold.getClientRects().length > 0,
            texts: dds.map((d) => d.textContent.replace(/\s+/g, ' ').trim()),
            cut: dds.filter((d) => d.scrollWidth > d.clientWidth + 1 || d.getBoundingClientRect().right > vw + 0.5).length,
            gaps: dds.map((d) => Math.round((d.getBoundingClientRect().left - labelsEnd) * 10) / 10),
            gap,
          }
        })
        ctx.check(
          open.expanded === 'true' && open.shown && open.texts.length === 2 && open.texts.every((t) => t.length > 0) && open.cut === 0,
          `${label}: Born ⌄ opens Born and Place under the row, whole (${open.texts.join(' | ')})`,
        )
        // Added (INT-R q1): with `auto auto` tracks the full-width list shared its free width out to the labels' column
        // and the values stood ~130 px right of their labels; they follow the longest label by the column gap.
        ctx.check(
          open.gaps.length === 2 && open.gaps.every((g) => Math.abs(g - open.gap) <= 0.5),
          `${label}: Born and Place stand one column gap (${open.gap} px) after the longest label (${open.gaps.join(', ')} px)`,
        )
        if (z === 1.5) await ctx.shot('shell-zoom-150-born-open', 'window')
        if (z === 2) await ctx.shot('shell-zoom-200-born-open', 'window')
        await disc.click()
        await page.waitForTimeout(150)
        const closed = await page.evaluate(() => ({ expanded: document.querySelector('.idrow .id-disc')?.getAttribute('aria-expanded'), shown: [...document.querySelectorAll('.id-fold')].some((e) => e.getClientRects().length > 0) }))
        ctx.check(closed.expanded === 'false' && !closed.shown, `${label}: Born ⌄ again folds them away (${JSON.stringify(closed)})`)
      }
      // The tab strip (final-check, 200 %: the × sat on the sign pair and the name was gone): in every chart tab the name,
      // the sign pair, the time chip and the × keep apart inside the tab, the name keeps some letters (it is what gives
      // way), and no tab runs under the + button or the search box (the strip scrolls instead; `tabParts`).
      const tabs = await page.evaluate(tabParts)
      ctx.check(
        tabs.length > 0 && tabs.every((t) => t.hits.length === 0 && t.outside.length === 0 && t.under === 0 && t.nameW >= 20),
        `${label}: in each chart tab the name, sign pair, time chip and × keep apart, the name keeps ≥ 20 px (${tabList(tabs)})`,
      )
      // The view bar: sections and the right side never overlap (the right side wraps under the sections).
      const vb = await page.evaluate(() => {
        const secs = [...document.querySelectorAll('.viewbar .sec')].map((e) => e.getBoundingClientRect())
        const right = [...document.querySelectorAll('.viewbar .vb-end:not([hidden]) > *, .viewbar .ins-toggle')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0)
        const hit = secs.some((a) => right.some((b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5))
        return { hit, h: Math.round(document.querySelector('.viewbar').getBoundingClientRect().height) }
      })
      ctx.check(!vb.hit, `${label}: the view bar's sections and controls do not overlap (bar ${vb.h} px high)`)
      // The 24-month strip's month labels never overprint. Updated (Port-C review 2): on a drawn strip; an empty one (0 px,
      // its padding left) had passed as "0 month labels, none touching" while the → button was pushed off the window.
      const ticks = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll('.tb-events text.tick-t:not(.cap)')].map((t) => t.getBBox())
        const strip = document.querySelector('.tb-events svg')?.getBBox()
        const touch = boxes.some((a, i) => boxes.some((b, j) => i < j && a.x < b.x + b.width && b.x < a.x + a.width))
        const svgW = Number(document.querySelector('.tb-events svg')?.getAttribute('width') ?? 0)
        const outside = boxes.some((b) => b.x < -0.5 || b.x + b.width > svgW + 0.5)
        return { n: boxes.length, touch, outside, w: strip ? Math.round(svgW) : 0 }
      })
      ctx.check(ticks.w > 0 && ticks.n > 0 && !ticks.touch && !ticks.outside, `${label}: the 24-month strip (${ticks.w} px) shows ${ticks.n} month labels, none touching or past its edge`)
      // Each strip's caption at 10 px (SCOPE I4) stays inside its strip: a narrow strip shows a shorter caption, never a
      // cut or smaller one (at 200 % the full `Life · Viṃśottarī mahādaśā` ran over the rule between the strips).
      const caps = await page.evaluate(() =>
        ['.tb-ribbon', '.tb-events'].map((s) => {
          const svg = document.querySelector(`${s} svg`)
          const t = svg?.querySelector('text.tick-t.cap')
          const b = t?.getBBox()
          const w = Number(svg?.getAttribute('width') ?? 0)
          return { text: t?.textContent ?? '', fs: t ? getComputedStyle(t).fontSize : '', inside: !!b && b.x >= -0.5 && b.x + b.width <= w + 0.5, w: Math.round(w) }
        }),
      )
      ctx.check(
        caps.every((c) => c.text !== '' && c.fs === '10px' && c.inside),
        `${label}: the strips' captions ${caps.map((c) => `“${c.text}” (${c.fs}, ${c.w} px strip${c.inside ? '' : ', PAST ITS EDGE'})`).join(' and ')}`,
      )
      // The life ribbon: each MD keeps its own key where it ends inside its segment (Śukra and Candra at 150 %); a run
      // of MDs too narrow for theirs is a `+n` naming exactly those, or a dot when `+n` has no room (a lone one is a
      // dot), so no MD but a birth MD too narrow even for the dot is a blank segment; texts never touch.
      // Updated (INT-R q1): the running MD, outlined in the accent, keeps its own key at every zoom (at 200 % the saved
      // chart's ribbon was one `+10` around an empty outlined box). Updated (Port-C review 2): on a drawn ribbon (it had
      // passed at 0 of 0 MDs).
      const rib = await page.evaluate(ribbonLabels)
      ctx.check(
        rib.segs > 0 &&
          (label !== '150 %' || (rib.keys.includes('Ve') && rib.keys.includes('Mo'))) &&
          rib.marks.every((m) => m.text === `+${m.named}` || m.text === '•') &&
          rib.shown >= rib.segs - 1 &&
          (!rib.curBox || rib.cur !== null) &&
          (rib.minGap === null || rib.minGap >= 2.4),
        `${label}: the life ribbon draws ${rib.keys.join(' ')}${rib.marks.length ? ` and ${rib.marks.map((m) => `${m.text}(${m.named})`).join(' ')}` : ''} at ${rib.fs} (${rib.shown} of ${rib.segs} MDs shown; the running MD ${rib.curBox ? (rib.cur !== null ? `keyed ${rib.cur}` : 'OUTLINED WITH NO KEY') : 'none'}), texts ≥ ${rib.minGap} px apart`,
      )
      // The status bar: whole items give way behind "+n"; nothing is cut at the window edge.
      const st = await page.evaluate(() => {
        const bar = document.querySelector('.status-bar').getBoundingClientRect()
        const shown = [...document.querySelectorAll('.status-bar .st:not(.st-out)')]
        return {
          past: shown.filter((el) => el.getBoundingClientRect().right > bar.right + 0.5).map((el) => el.textContent.slice(0, 24)),
          cut: shown.filter((el) => el.firstElementChild && el.firstElementChild.scrollWidth > el.firstElementChild.clientWidth + 1).map((el) => el.textContent.slice(0, 24)),
          dropped: [...document.querySelectorAll('.status-bar .st.st-out')].map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
          more: document.querySelector('.status-bar .st-more-wrap:not(.st-out) .st-more')?.textContent ?? null,
          keys: [...document.querySelectorAll('.status-bar .st.st-out')].map((el) => el.dataset.st),
        }
      })
      // What the header restates gives way first; the provenance (the versions) last, and never while room is left.
      // Updated (INT-R q2): the order was fixed, profile first "because the header restates it", but from a folded row on
      // the calculation chip was its icon and the profile was then on no part of the screen (150 %). The header
      // restates the profile only while its chip shows the name; otherwise the profile gives way after the single
      // settings, the ayanāṃśa and (INT-R q3) the vault state (ctx.statusGiveWay).
      // Updated (INT-R q1): the provenance gives way only before what is always on the screen and only the bar says (the
      // ayanāṃśa's value and the profile, when the header does not draw them): the three do not fit a 640 CSS px bar.
      const gw = await ctx.statusGiveWay()
      ctx.check(
        gw.prefix && st.keys.join() === gw.out.join() && (!st.keys.includes('versions') || gw.order.at(-1) !== 'versions'),
        `${label}: status items give way header-restated first and the provenance stays${gw.order.at(-1) !== 'versions' ? ' or gives way only before the ayanāṃśa and the profile' : ''} (the header says ${['profile', 'ayanamsa'].filter((k) => gw.restated[k]).join(' and ') || 'neither'}; order ${gw.order.join(', ')}; gave way: ${st.keys.join(', ') || 'nothing'})`,
      )
      // Added (INT-R q2): whether the chart runs on the default or a custom calculation is always on the screen, in the
      // calculation chip or in the status bar. At 150 % the folded row (about 265 px to spare) keeps the chip's name.
      ctx.check(
        (gw.profile.header !== null || gw.profile.status !== null) && (label !== '150 %' || gw.profile.header !== null),
        `${label}: the profile's name is on the screen (${gw.profile.header !== null ? `in the calculation chip: “${gw.profile.header}”` : ''}${gw.profile.header !== null && gw.profile.status !== null ? ' and ' : ''}${gw.profile.status !== null ? `in the status bar: “${gw.profile.status}”` : ''}${gw.profile.header === null && gw.profile.status === null ? `nowhere; the chip's tooltip “${gw.profile.tooltip}”` : ''})`,
      )
      // Added (INT-R q1): so is the chart's ayanāṃśa value, in its chip or in the status bar.
      ctx.check(gw.ayanamsa.header !== null || gw.ayanamsa.status !== null, `${label}: the chart's ayanāṃśa value is drawn on the screen (${gw.ayanamsa.said})`)
      // Added (INT-R q1): a rule only between two drawn items, none before the first.
      ctx.check(!!gw.lead && !gw.lead.rule, `${label}: the status bar draws no rule before its first item (${gw.lead ? `${gw.lead.key}${gw.lead.rule ? ' AFTER A RULE' : ''}` : 'no item drawn'}; gave way: ${gw.out.join(', ') || 'nothing'})`)
      let listed = []
      if (st.dropped.length) {
        await page.locator('.status-bar .st-more').click()
        listed = await page.locator('.status-bar .st-pop li').allTextContents()
        await page.keyboard.press('Escape')
        await page.locator('.status-bar .st-pop').waitFor({ state: 'detached' })
        const back = await page.evaluate(() => {
          const el = document.activeElement
          if (!el?.classList.contains('st-more')) return { on: false }
          const r = el.getBoundingClientRect()
          const cs = getComputedStyle(el)
          // How far the focus ring reaches below the button: its outline when one is drawn, and an outer shadow of an
          // absolutely placed ::before (shell.css draws the ring on the chip, 3 px in from the 24 px button's edges).
          // Updated (INT-R): this read the outline's offset and width whatever its style, so `outline: none` counted
          // as Chromium's computed `medium` (3 px) plus the base offset, a ring that is not drawn.
          let ring = 0
          if (el.matches(':focus-visible')) {
            if (cs.outlineStyle !== 'none') ring = parseFloat(cs.outlineOffset) + parseFloat(cs.outlineWidth)
            const pre = getComputedStyle(el, '::before')
            if (pre.content !== 'none' && pre.position === 'absolute' && pre.boxShadow !== 'none') {
              const inset = parseFloat(pre.bottom) || 0
              for (const s of pre.boxShadow.split(/,(?![^(]*\))/)) {
                if (/\binset\b/.test(s)) continue
                const [, y = 0, blur = 0, spread = 0] = (s.replace(/rgba?\([^)]*\)|#[0-9a-f]+|\b[a-z]+\b/gi, '').match(/-?[\d.]+px/g) ?? []).map(parseFloat)
                ring = Math.max(ring, y + blur + spread - inset)
              }
            }
          }
          return { on: true, ring, bottom: Math.round((r.bottom + ring) * 10) / 10, h: innerHeight }
        })
        ctx.check(back.on && back.bottom <= back.h + 0.5, `${label}: Esc closes the "+n" list and focus returns to "+n", its focus ring inside the window (${JSON.stringify(back)})`)
      }
      ctx.check(
        st.past.length === 0 && st.cut.length === 0 && (st.dropped.length === 0 ? st.more === null : st.more === `+${st.dropped.length}` && listed.length === st.dropped.length),
        `${label}: no status item is cut or past the edge; ${st.dropped.length ? `${st.more} lists the ${st.dropped.length} that gave way (${listed.join(' | ')})` : 'every item fits'}${st.past.length ? `; past the edge: ${st.past.join(', ')}` : ''}${st.cut.length ? `; cut: ${st.cut.join(', ')}` : ''}`,
      )
      // Added (INT-R q2): the ⌘K placeholder is hidden whole or has room for a word (never a sliver of a letter).
      const ph = await ctx.cmdkPlaceholder()
      ctx.check(!!ph && ph.ok, `${label}: the ⌘K placeholder is ${ph?.say}`)
      if (label === '1164 CSS px') await ctx.shot('shell-1164', 'window')
      if (label === '150 %') await ctx.shot('shell-zoom-150', 'window')
      if (label === '200 %') await ctx.shot('shell-zoom-200', 'window')
      // The drawer: opened from the view bar's toggle / ⌥⌘I it takes focus; the content it covers is inert; Esc closes
      // it and focus returns to where it was.
      const mainW = await page.locator('main#main').evaluate((el) => el.getBoundingClientRect().width)
      await page.locator('.chart-header .chart-name').focus()
      ctx.check((await page.locator('.viewbar .ins-toggle').count()) === 1, `${label}: the view bar offers the drawer toggle`)
      await page.keyboard.press('Alt+Meta+KeyI')
      const drawer = page.locator('.inspector.drawer')
      await drawer.waitFor()
      await page.waitForTimeout(150)
      const d = await drawer.evaluate((el) => ({
        role: el.getAttribute('role'),
        pos: getComputedStyle(el).position,
        right: Math.round(el.getBoundingClientRect().right),
        focusIn: el.contains(document.activeElement),
        inert: ['.chead', 'main#main'].map((s) => document.querySelector(s)?.inert === true),
        // It may cover the time bar's 1px top rule (it redraws it), never the bar's content.
        clearOfTimeBar: ((tb) => el.getBoundingClientRect().bottom <= tb.getBoundingClientRect().top + tb.clientTop + 0.5)(document.querySelector('.timebar')),
      }))
      const mainW2 = await page.locator('main#main').evaluate((el) => el.getBoundingClientRect().width)
      ctx.check(
        d.role === 'dialog' && d.pos === 'fixed' && d.right === Math.round(got.w) && d.clearOfTimeBar && mainW2 === mainW && d.focusIn && d.inert.every(Boolean),
        `${label}: ⌥⌘I opens the drawer (a dialog over the content, above the time bar), focus moves into it, and the header and content under it are inert (${JSON.stringify(d)})`,
      )
      if (label === '1100 CSS px') await ctx.shot('shell-1100-drawer', 'window')
      await page.keyboard.press('Escape')
      await drawer.waitFor({ state: 'detached' })
      await page.waitForTimeout(150)
      ctx.check(
        await page.evaluate(() => document.activeElement?.classList.contains('chart-name') && !document.querySelector('.chead')?.inert),
        `${label}: one Esc closes the drawer and focus returns to the chart name; nothing stays inert`,
      )
      // Opened by stepping (the time bar's →), the drawer leaves focus on the arrow; Esc there closes the drawer only.
      if (label === '1100 CSS px') {
        const nextBtn = page.getByRole('button', { name: 'Next daśā change' })
        await nextBtn.focus()
        await page.keyboard.press('Enter')
        await drawer.waitFor()
        await page.waitForTimeout(150)
        ctx.check(await nextBtn.evaluate((el) => el === document.activeElement), `${label}: a step opens the drawer and focus stays on the arrow`)
        await page.keyboard.press('Escape')
        await drawer.waitFor({ state: 'detached' })
        await page.keyboard.press('Alt+Meta+KeyI')
        await drawer.waitFor()
        const kind = await drawer.locator('.ins-h .v').textContent()
        ctx.check(kind === 'Period', `${label}: that Esc closed the drawer only; the period focus stayed (${kind})`)
        await page.keyboard.press('Escape')
        await drawer.waitFor({ state: 'detached' })
        await page.locator('.chart-header .chart-name').focus()
        await page.keyboard.press('Escape')
      }
      // Added (Port-C review 2, U1 Time bar give-way): the bar with a view instant beside the chain. Transit's `.` moves
      // the tab's instant a day, so `at … · Now` stands after the chain. The chain, the instant and the ← → buttons lie
      // inside the bar's content box (at 200 % the strips had shrunk to their padding and pushed the → button past the
      // window's edge); no strip is drawn at 0 px: each draws its picture and caption, or has given way whole (out of
      // flow, no picture, its accessible name kept). At 150 % the 24-month strip gives way and the ribbon takes all the
      // room the fixed parts leave and keeps its rule: Śukra's key, and Candra's key or the mark of its run naming it (the
      // instant is a little wider than the strip it replaces: 209 of the 228 px the ribbon has without it); at 200 % both
      // strips give way. The instant's Now puts the tab back at now, and the view shown before shows again, in a `finally`.
      if (z >= 1.5) {
        const list = page.getByRole('tablist', { name: 'Workspace' })
        const views = list.getByRole('tab')
        const view0 = await views.evaluateAll((ts) => ts.findIndex((t) => t.getAttribute('aria-selected') === 'true'))
        const chip = page.locator('section.timebar .inst-instant')
        try {
          await list.getByRole('tab', { name: 'Transit', exact: true }).click()
          await page.locator('.view-transits.tr-root').waitFor()
          await page.keyboard.press('Period')
          await chip.waitFor({ timeout: 5_000 })
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
          const tb = await page.evaluate(timebarFit)
          const want = z === 2 ? 'none' : 'ribbon'
          const gone = (s) => s.drawn === 0 && s.w <= 1 && s.named
          const drawn = (s) => s.drawn > 0 && s.caption !== '' && s.named
          const said = (s) => `${s.strip} ${gone(s) ? 'given way, its name kept' : drawn(s) ? `${s.drawn} px, “${s.caption}”` : `${s.w} px box drawing ${s.drawn} px${s.caption ? '' : ', no caption'}${s.named ? '' : ', NO NAME'}`}`
          // The ← → buttons keep the bar's end in every state: at 200 %, with both strips gone and nothing growing, they
          // had followed the instant and ended 19.4 px short of it (review 1 of the shell's wave-3 fixes).
          const nav = tb.parts.find((x) => x.part === '.tb-nav')
          ctx.check(
            ['.chain', '.inst-instant', '.tb-nav'].every((p) => tb.parts.some((x) => x.part === p)) && tb.parts.every((x) => x.inside) && !!nav && Math.abs(nav.right - tb.inner.right) <= 0.5,
            `${label}, a view instant shown (“${((await chip.textContent()) ?? '').replace(/\s+/g, ' ').trim()}”): the chain, the instant and the ← → buttons lie inside the time bar's content box, the buttons at its end (${tb.inner.left}–${tb.inner.right}: ${tb.parts.map((x) => `${x.part} ${x.left}–${x.right}${x.inside ? '' : ' OUTSIDE'}`).join(', ')}${nav ? `; the → ends ${Math.round((tb.inner.right - nav.right) * 100) / 100} px before the end` : ''})`,
          )
          ctx.check(
            tb.strips === want && (want === 'none' ? gone(tb.ribbon) : drawn(tb.ribbon)) && gone(tb.events),
            `${label}, a view instant shown: no strip drawn at 0 px; the 24-month strip ${want === 'none' ? 'and the life ribbon give' : 'gives'} way whole (strips “${tb.strips}”, want “${want}”: ${said(tb.ribbon)}; ${said(tb.events)})`,
          )
          if (want === 'ribbon') {
            const rib = await page.evaluate(ribbonLabels)
            const moon = rib.keys.includes('Mo') ? 'keyed' : rib.marks.find((m) => m.lords.some((l) => /^(Moon|Candra)$/.test(l)))?.text
            ctx.check(
              Math.abs(tb.free) <= 0.5 &&
                rib.segs > 0 &&
                rib.keys.includes('Ve') &&
                moon !== undefined &&
                rib.marks.every((m) => m.text === `+${m.named}` || m.text === '•') &&
                rib.shown >= rib.segs - 1 &&
                (!rib.curBox || rib.cur !== null) &&
                (rib.minGap === null || rib.minGap >= 2.4),
              `${label}, a view instant shown: the life ribbon (${tb.ribbon.drawn} px) takes all the room the fixed parts leave (${tb.free} px free) and keeps its rule: ${rib.keys.join(' ')}${rib.marks.length ? ` and ${rib.marks.map((m) => `${m.text}(${m.lords.join(', ')})`).join(' ')}` : ''}, Candra ${moon ?? 'NOT NAMED'} (${rib.shown} of ${rib.segs} MDs shown; the running MD ${rib.curBox ? (rib.cur !== null ? `keyed ${rib.cur}` : 'OUTLINED WITH NO KEY') : 'none'}), texts ≥ ${rib.minGap} px apart`,
            )
          }
          await ctx.shot(`shell-zoom-${z === 2 ? '200' : '150'}-instant`, 'window')
        } finally {
          if (await chip.count()) {
            await chip.locator('button.linklike').click()
            await chip.waitFor({ state: 'detached', timeout: 3_000 })
          }
          await views.nth(view0).click()
          await page.waitForTimeout(150)
        }
        ctx.check((await page.evaluate(() => document.querySelector('section.timebar')?.dataset.strips ?? 'both')) === 'both', `${label}: back at now, the time bar draws both strips again`)
      }
    }
    await setWindow(ctx, 1440, 900)
    const s = await page.evaluate(() => JSON.parse(JSON.stringify({ w: innerWidth })))
    ctx.check(s.w === 1440, `back to 1440×900 at 100 % (${s.w})`)
  })

  // U2 §1 `caption`: the r2 caption fits its room by rungs that shorten and never cut (the Lagna's degree out of sight,
  // then tight separators), the whole caption kept in its spoken text and, once shortened, its title. Review 1 of the
  // shell's Port-C lane: the caption had no rung, and at the Sandhi slots' 216 px floor S12 read `… · Moo…`. Read on the
  // Overview at 1440 and at 1280 zoomed to 150 % and 200 %, each caption on the lowest rung its room allows; then the D1
  // caption's row narrowed in the page, as a slot at its floor narrows it, past each rung in turn and given back.
  // (Review 1 rerun: every caption sat on the last rung at 1440, its fitting line read as cut; a check of cut lines
  // alone passed it.)
  await ctx.step('shell: the Overview’s chart captions are whole at every width, shortened by their rungs, never cut', async () => {
    // the view shown before, put back after (the Workspace tab list's selected tab, by its place)
    const views = page.getByRole('tablist', { name: 'Workspace' }).getByRole('tab')
    const view0 = await views.evaluateAll((ts) => ts.findIndex((t) => t.getAttribute('aria-selected') === 'true'))
    await ctx.openTab('Overview')
    const seen = []
    const said = (c) => `${c.id} rung ${c.fit} “${c.drawn}” in ${c.room.toFixed(1)} px, the whole line ${c.need0.toFixed(1)}`
    try {
      for (const [w, h, z, label] of [
        [1440, 900, 1, '1440 × 900'],
        [1280, 800, 1.5, '150 % of 1280 × 800'],
        [1280, 800, 2, '200 % of 1280 × 800'],
      ]) {
        await setWindow(ctx, w, h, z)
        await page.evaluate(() => document.fonts.ready)
        const caps = await page.evaluate(overviewCaptions)
        const bad = caps.filter((c) => captionFaults(c).length)
        seen.push(...caps.map((c) => `${label} ${c.id} rung ${c.fit}`))
        ctx.check(
          (z !== 1 || caps.length > 0) && bad.length === 0,
          `${label}: ${caps.length} Overview captions whole, each on the lowest rung its room allows, its whole words spoken and, once shortened, titled (${caps.map(said).join('; ')})${bad.length ? `; wrong: ${bad.map((c) => `${c.id} ${captionFaults(c).join(', ')}`).join('; ')}` : ''}`,
        )
      }
    } finally {
      await setWindow(ctx, 1440, 900)
    }
    // The rungs in turn on the D1 caption: its row 4 px short of the whole line (the degree leaves), then 4 px short of
    // the line without it (the separators tighten: 8 px back), then its own width again (the whole line).
    const d1 = '.tab-panel .view-overview figure.chart[data-chart-id="ov-D1"] .chart-h .r2'
    const steps = []
    try {
      for (const [by, want] of [
        ['need0', 1],
        ['need1', 2],
        [null, 0],
      ]) {
        const before = (await page.evaluate(overviewCaptions)).find((c) => c.id === 'ov-D1')
        const width = by === null ? null : before[by] - 4
        await page.evaluate(
          ([sel, px]) =>
            new Promise((done) => {
              const row = [...document.querySelectorAll(sel)].find((r) => r.getClientRects().length > 0)
              row.style.width = px === null ? '' : `${px}px`
              // the row's observer, then each rung's measure before paint: settled a few frames on
              requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 150)))
            }),
          [d1, width],
        )
        const c = (await page.evaluate(overviewCaptions)).find((x) => x.id === 'ov-D1')
        steps.push({ width, want, c })
      }
    } finally {
      await page.evaluate((sel) => {
        for (const r of document.querySelectorAll(sel)) r.style.width = ''
      }, d1)
    }
    const off = steps.filter((x) => !x.c || x.c.fit !== x.want || captionFaults(x.c).length)
    ctx.check(
      steps.length === 3 && off.length === 0,
      `the D1 caption's row narrowed past each rung and given back: ${steps.map((x) => `${x.width === null ? 'its own width' : `${x.width.toFixed(1)} px`}: ${x.c ? said(x.c) : 'NO CAPTION'}${x.c && captionFaults(x.c).length ? ` (${captionFaults(x.c).join(', ')})` : ''}`).join('; ')}`,
    )
    if (view0 >= 0) await views.nth(view0).click()
    ctx.check(seen.length > 0, `the caption rungs read: ${seen.join(', ')}; back to the view shown before (tab ${view0 + 1})`)
  })

  await ctx.step('shell: the reference chart’s identity row is one 44 px line at 1280 × 800', async () => {
    // The design's reference chart (Ananya Rao, ±15 min, so every chip shows) in a fresh profile of its own: saved
    // through the API with its time accuracy (the intake has no such field), then opened from Home.
    const ud = realpathSync(mkdtempSync(join(tmpdir(), 'jyotish-e2e-ref-')))
    const PACKAGED = process.env['JYOTISH_APP']
    const a = await electron.launch({
      ...(PACKAGED ? { executablePath: PACKAGED } : {}),
      args: PACKAGED ? [`--user-data-dir=${ud}`, ...LAUNCH_SWITCHES] : [APP_DIR, `--user-data-dir=${ud}`, ...LAUNCH_SWITCHES],
      cwd: APP_DIR,
      env: { ...process.env, NODE_ENV: 'production', JYOTISH_E2E: '1' },
      timeout: 60_000,
    })
    try {
      const p = await a.firstWindow()
      const errors = []
      p.on('pageerror', (e) => errors.push(String(e)))
      await p.waitForSelector('.app', { timeout: 60_000 })
      const style = p.getByRole('dialog', { name: 'Choose your chart style' })
      const styleAsked = await style.waitFor({ timeout: 10_000 }).then(() => true, () => false)
      if (styleAsked) {
        await style.getByRole('button', { name: /^North Indian/ }).click()
        await style.waitFor({ state: 'detached' })
      }
      await p.evaluate(async () => {
        const api = window.jyotish
        const s = (await api.getSettings()).value
        const input = {
          name: 'Ananya Rao',
          dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
          place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata', countryCode: 'IN', admin1: 'Tamil Nadu' },
          timeMode: 'zone',
          offsetChoice: null,
          timeAccuracyMin: 15,
        }
        const r0 = await api.computeChart({ input, settings: s.calc })
        if (!r0.ok) throw new Error(JSON.stringify(r0.error))
        const t = r0.value.time
        const resolved = { zone: t.zone, offsetMinutes: t.offsetMinutes ?? 0, offsetSource: t.offsetSource ?? 'iana', tzdataVersion: t.tzdataVersion, jdUt: t.jdUt, jdTt: t.jdTt, deltaTSeconds: t.deltaTSeconds ?? 0, jdConversion: t.jdConversion }
        const r = await api.saveChart({ input, resolved, settings: r0.value.settings })
        if (!r.ok) throw new Error(JSON.stringify(r.error))
      })
      // The first boot's display save (the docked inspector, once per profile, and the style answer) is stored before
      // the reload. Port-C detail-QA frame-2: a reload that came first booted with the inspector closed, and the Birth
      // time head check below failed under load on something else than it states.
      const bootSaved = await p.evaluate(async (north) => {
        for (let i = 0; i < 100; i += 1) {
          const d = (await window.jyotish.getSettings()).value.display
          if (d.ui.inspectorOpen === true && (!north || d.chartStyle === 'north')) return true
          await new Promise((res) => setTimeout(res, 100))
        }
        return false
      }, styleAsked)
      ctx.check(bootSaved, `the first boot’s display save (the inspector docked${styleAsked ? ', the North Indian style answered' : ''}) is stored before the page reloads`)
      await p.reload()
      await p.waitForSelector('.app', { timeout: 60_000 })
      await p.evaluate(() => document.fonts.ready)
      const tabs = p.getByRole('tablist', { name: 'Open charts' })
      if (!(await p.locator('.view-library').count())) await tabs.getByRole('tab', { name: 'Home', exact: true }).click()
      await p.locator('.chart-item', { hasText: 'Ananya Rao' }).click()
      await p.locator('.chart-header .chart-name', { hasText: 'Ananya Rao' }).waitFor()
      const rows = []
      for (const [w, h] of [
        [1280, 800],
        [1440, 900],
      ]) {
        await a.evaluate(
          ({ BrowserWindow }, [cw, ch]) => {
            const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
            win.setContentSize(cw, ch)
            win.webContents.setZoomFactor(1)
          },
          [w, h],
        )
        await p.waitForFunction((ww) => Math.abs(innerWidth - ww) < 1.5, w, { timeout: 5_000 }).catch(() => undefined)
        await p.waitForTimeout(400)
        rows.push(
          await p.evaluate(() => {
            const row = document.querySelector('.idrow')
            const cs = getComputedStyle(row)
            const kids = [...row.children].filter((el) => el.getClientRects().length)
            const gaps = parseFloat(cs.columnGap) * Math.max(0, kids.length - 1)
            const content = kids.reduce((t, el) => t + el.getBoundingClientRect().width, 0) + gaps
            const edit = row.querySelector('.hchip.edit')
            return {
              w: innerWidth,
              h: Math.round(row.getBoundingClientRect().height * 10) / 10,
              stacked: row.classList.contains('stacked'),
              over: row.scrollWidth - row.clientWidth,
              content: Math.round(content * 10) / 10,
              room: row.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
              edit: { w: Math.round(edit.getBoundingClientRect().width), name: edit.getAttribute('aria-label'), keys: edit.getAttribute('aria-keyshortcuts'), text: !!edit.querySelector('.hchip-t')?.getClientRects().length, caps: !!edit.querySelector('.kbds')?.getClientRects().length },
              // A compact row is compact because the full line does not fit: undone for one synchronous measurement.
              fullOver: row.classList.contains('compact')
                ? (() => {
                    row.classList.remove('compact')
                    const last = [...row.children].reduce((m, el) => Math.max(m, el.getBoundingClientRect().right), 0)
                    row.classList.add('compact')
                    return Math.round((last - (row.getBoundingClientRect().right - parseFloat(cs.paddingRight))) * 10) / 10
                  })()
                : null,
              alias: /\(/.test(row.querySelector('.id-name .sub').textContent),
            }
          }),
        )
        if (w === 1280) await ctx.shot('shell-1280-reference-header', p.locator('.chead'))
      }
      const [r1280, r1440] = rows
      ctx.check(
        !r1280.stacked &&
          r1280.h === 44 &&
          r1280.over <= 1 &&
          r1280.content <= 1248 &&
          (r1280.edit.text ? r1280.edit.caps && r1280.fullOver === null : !r1280.edit.caps && r1280.fullOver > 0.5) &&
          r1280.edit.name === 'Edit birth data' &&
          r1280.edit.keys === 'Meta+E' &&
          !r1280.alias,
        `1280 × 800: the reference chart's identity row is one ${r1280.h} px line (content ${r1280.content} of ${r1280.room} px; ${r1280.edit.text ? 'Edit with its label and keycaps' : `Edit is the pencil alone, ${r1280.edit.w} px, because the full line would run ${r1280.fullOver} px past the row`}, named "${r1280.edit.name}"; the lagna without its alias)`,
      )
      ctx.check(!r1440.stacked && r1440.h === 44 && r1440.edit.text && r1440.edit.caps, `1440 × 900: one ${r1440.h} px line with Edit and its keycaps (content ${r1440.content} of ${r1440.room} px)`)
      // Added (INT-R Wave 2A close, W9): the chart records its window (±15 min), so the inspector's Birth time head
      // says “recorded”, never the Settings default's “assumed” (the inspector step checks that one). The section lands
      // with its engine answer, late in a fresh instance under load (hub run hubfix-r1-shell1: read once, it was not
      // there yet), so the head is waited for, up to 10 s; the check below still fails when it never shows.
      await p
        .waitForFunction(() => [...document.querySelectorAll('.inspector [data-sec="sensitivity"] .h-note')].some((e) => e.getClientRects().length > 0), null, { timeout: 10000 })
        .catch(() => undefined)
      const ins = await p.evaluate(() => {
        const head = [...document.querySelectorAll('.inspector [data-sec="sensitivity"] .h-note')].find((e) => e.getClientRects().length > 0)
        return {
          recorded: head ? head.textContent.replace(/\s+/g, ' ').trim() : null,
          focus: document.querySelector('.inspector .ins-h .v')?.textContent ?? 'no inspector',
          secs: [...document.querySelectorAll('.inspector .ins-sec')].map((s) => s.getAttribute('data-sec')).join(' '),
        }
      })
      ctx.check(ins.recorded === 'recorded ±15 min', `the reference chart's Birth time head names its recorded window (“${ins.recorded}”; focus ${ins.focus}; sections: ${ins.secs || 'none'})`)
      // Added (INT-R w2a close, W6): every default chart carries the engine's UNVERIFIED_RULE info note “D5, D6, D8, …:
      // rules from secondary sources only”, which the ⓘ popover listed as a plain fact. It ends in the shared
      // Unverified tag (WarningBanner `NoteText`), and no other note does; the tag keeps to its last word's line and the
      // popover stays inside the window, at 1440 and 1280, light and dark.
      const engineInfo = await p.evaluate(async () => {
        const api = window.jyotish
        const id = (await api.listCharts()).value.find((c) => c.name === 'Ananya Rao')?.id
        const f = await api.loadChart(id)
        const c = await api.computeChart({ input: f.value.input, settings: (await api.getSettings()).value.calc })
        return c.ok ? c.value.warnings.filter((w) => w.severity === 'info').map((w) => ({ code: w.code, message: w.message })) : null
      })
      ctx.check(
        engineInfo !== null && engineInfo.some((w) => w.code === 'UNVERIFIED_RULE' && w.message.startsWith('D5, D6, D8, D11, D81, D108, D144')),
        `the reference chart carries the engine's D5 … D144 UNVERIFIED_RULE info note (${(engineInfo ?? []).map((w) => w.code).join(', ')})`,
      )
      const palette = async (query, title) => {
        await p.getByRole('button', { name: 'Command palette' }).click()
        const dlg = p.getByRole('dialog', { name: 'Command palette' })
        await dlg.waitFor()
        await dlg.getByRole('combobox').fill(query)
        const esc = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        await dlg.getByRole('option', { name: new RegExp(`^${esc}\\s*(,|$)`) }).click()
        await dlg.waitFor({ state: 'detached' })
      }
      const accAt = []
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ])
        for (const [theme, name] of [
          ['parchment-light', 'Light'],
          ['parchment-dark', 'Dark'],
        ]) {
          await palette(`theme ${name}`, `Theme: ${name}`)
          // Updated (Port-C green, S11's request): the stored theme polled from the test and checked. An async predicate
          // hands waitForFunction a promise, which it took as true at once, and its .catch hid even the timeout.
          let saved = null
          for (const t0 = Date.now(); saved !== theme && Date.now() - t0 < 5_000; ) {
            saved = await p.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
            if (saved !== theme) await p.waitForTimeout(50)
          }
          ctx.check(saved === theme, `⌘K Theme: ${name} stores the ${theme} theme (stored: ${saved})`)
          await a.evaluate(
            ({ BrowserWindow }, [cw, ch]) => {
              const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
              win.setContentSize(cw, ch)
              win.webContents.setZoomFactor(1)
            },
            [w, h],
          )
          await p.waitForFunction((ww) => Math.abs(innerWidth - ww) < 1.5, w, { timeout: 5_000 }).catch(() => undefined)
          await p.waitForTimeout(400)
          // Added (INT-R residue, ruling W11): the time uncertainty in one form, `±15 min` with a no-break space, on the
          // tab chip, the header's Time chip and Home's row (they wrote `±15m` beside the banner's and the inspector's
          // `±15 min`, and the header's `m` is metres in its elevation). The wider chip cuts no tab name and keeps the
          // tab's one baseline; Home's date line stays one line.
          const tabAcc = await p.evaluate(() => {
            const base = (el) => {
              const probe = document.createElement('span')
              probe.style.cssText = 'display:inline-block;width:0;height:0'
              el.appendChild(probe)
              const y = probe.getBoundingClientRect().bottom
              probe.remove()
              return Math.round(y * 100) / 100
            }
            const tab = document.querySelector('.ctab[aria-selected="true"]')
            const nm = tab?.querySelector('.tab-name')
            return {
              tab: tab?.querySelector('.tab-conf')?.textContent ?? '',
              head: document.querySelector('.idrow .hchip.acc b')?.textContent ?? '',
              cut: !nm || nm.scrollWidth > nm.clientWidth,
              bases: tab ? [...tab.querySelectorAll('.tab-name, .tab-meta, .tab-conf')].map(base) : [],
            }
          })
          await ctx.shot(`shell-w11-chips-${w}-${theme === 'parchment-dark' ? 'dark' : 'light'}`, [p.locator('.app-toolbar'), p.locator('.idrow')], { page: p })
          await tabs.getByRole('tab', { name: 'Home', exact: true }).click()
          const homeRow = p.locator('.view-library .chart-list li', { hasText: 'Ananya Rao' })
          await homeRow.locator('.born .conf-c').waitFor()
          await p.mouse.move(0, 0)
          await p.waitForTimeout(200)
          const rowAcc = await homeRow.evaluate((li) => {
            const born = li.querySelector('.born')
            const t3 = born.querySelector('.t3')
            const r = t3.getBoundingClientRect()
            // what the line draws, and the weekday it reads out when it has no room to draw it (Library bornKeepsWeekday)
            const hidden = [...t3.querySelectorAll('.visually-hidden')].map((e) => e.textContent).join('')
            const shown = [...t3.childNodes].filter((n) => !n.classList?.contains('visually-hidden')).map((n) => n.textContent).join('')
            // The widest line the column must hold whole (DESIGN §896): the widest weekday, a two-digit western offset
            // (U+2212) and the widest uncertainty, in Latin and in Devanagari numerals, drawn as the row draws it (the
            // same spans, classes and `.sep` dots) in the cell, unseen, and measured.
            const probe = (wd, off, acc) => {
              const line = document.createElement('span')
              line.className = 't3'
              line.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0'
              const add = (text, cls) => {
                const e = document.createElement('span')
                if (cls) e.className = cls
                e.textContent = text
                line.appendChild(e)
              }
              add(wd)
              add('·', 'sep')
              add(off, 'num')
              add('·', 'sep')
              add(acc, 'conf-c num')
              born.appendChild(line)
              const w = line.getBoundingClientRect().width
              line.remove()
              return Math.round(w * 100) / 100
            }
            // The same line as the row's rule reads it before drawing (shell/bornLine bornKeepsWeekday over measure.ts
            // `measureText`: each run's advance in the UI family with tabular figures, the uncertainty at 500, each dot
            // 12 px of margin and its own advance), so the rule and the column agree on what fits.
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
            svg.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden'
            const tx = document.createElementNS('http://www.w3.org/2000/svg', 'text')
            tx.style.cssText = 'font-family:var(--font-ui);font-variant-numeric:tabular-nums;letter-spacing:normal;font-size:11px'
            svg.appendChild(tx)
            document.body.appendChild(svg)
            const adv = (text, weight = 400) => {
              tx.style.fontWeight = String(weight)
              tx.textContent = text
              return tx.getComputedTextLength()
            }
            const rule = (wd, off, acc) => Math.round((adv(wd) + adv(off) + adv(acc, 500) + 2 * (12 + adv('·'))) * 100) / 100
            const worst = []
            for (const wd of ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])
              for (const [off, acc] of [
                ['UTC−10:00', '±60\u00a0min'],
                ['UTC+13:45', '±60\u00a0min'],
                ['UTC−१०:००', '±६०\u00a0min'],
                ['UTC+१३:४५', '±६०\u00a0min'],
              ])
                worst.push({ line: `${wd} · ${off} · ${acc}`, w: probe(wd, off, acc), rule: rule(wd, off, acc) })
            svg.remove()
            worst.sort((a, b) => Math.max(b.w, b.rule) - Math.max(a.w, a.rule))
            return {
              acc: li.querySelector('.born .conf-c')?.textContent ?? '',
              text: shown,
              hidden,
              oneLine: r.height <= parseFloat(getComputedStyle(t3).lineHeight) + 0.5,
              cut: t3.scrollWidth > t3.clientWidth + 0.5,
              // the drawn line's own width, from its first drawn box to its last (the span itself stretches to the cell)
              drawn: (() => {
                const kids = [...t3.children].filter((e) => !e.classList.contains('visually-hidden'))
                return kids.length ? Math.round((kids.at(-1).getBoundingClientRect().right - kids[0].getBoundingClientRect().left) * 100) / 100 : 0
              })(),
              cell: born.clientWidth,
              worst: worst[0],
            }
          })
          await ctx.shot(`shell-w11-home-row-${w}-${theme === 'parchment-dark' ? 'dark' : 'light'}`, homeRow, { page: p })
          await tabs.getByRole('tab', { name: 'Ananya Rao' }).click()
          await p.locator('.chart-header .chart-name', { hasText: 'Ananya Rao' }).waitFor()
          await p.waitForTimeout(200)
          accAt.push({ at: `${w} ${theme.replace('parchment-', '')}`, ...tabAcc, row: rowAcc })
          const chip = p.locator('.chart-header .pop-anchor > button.hchip[aria-controls]')
          await chip.click()
          const pop = p.getByRole('dialog', { name: 'Notes from the engine' })
          await pop.waitFor()
          const got = await p.evaluate(() => {
            const pop = document.querySelector('.popover[aria-label="Notes from the engine"]')
            const pr = pop.getBoundingClientRect()
            return {
              dark: document.documentElement.dataset.theme === 'dark',
              inWindow: pr.left >= -0.5 && pr.top >= -0.5 && pr.right <= innerWidth + 0.5 && pr.bottom <= innerHeight + 0.5,
              notes: [...pop.querySelectorAll('.pop-list > li')].map((li) => {
                const badge = li.querySelector('.badge-unverified')
                const tail = li.querySelector('.uv-tail')
                const r = li.getBoundingClientRect()
                const b = badge?.getBoundingClientRect()
                return {
                  // the note's words without the tag's
                  text: (() => {
                    const c = li.cloneNode(true)
                    for (const x of c.querySelectorAll('.badge')) x.remove()
                    return c.textContent.trimEnd()
                  })(),
                  badge: badge ? badge.textContent : null,
                  // the tag on its last word's line, inside the note's box (no clip at the popover's edge)
                  oneLine: tail ? tail.getClientRects().length === 1 : null,
                  inside: b ? b.left >= r.left - 0.5 && b.right <= r.right + 0.5 && b.top >= r.top - 2.5 && b.bottom <= r.bottom + 2.5 : null,
                  fits: li.scrollWidth <= li.clientWidth + 1,
                }
              }),
            }
          })
          const at = `${w} × ${h} ${theme}`
          const want = engineInfo ?? []
          // Updated (INT-R Wave 2A close): the popover printed the engine's straight apostrophes (`Saturn's part`,
          // `Raman's notes`) where Compare and the Pañcāṅga notes print them typographic. A note is the engine's message
          // word for word, its quotes and apostrophes typographic: none straight is left.
          const plainQuotes = (t) => t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
          const straight = got.notes.filter((n) => /['"]/.test(n.text)).map((n) => n.text.slice(0, 40))
          const curled = want.filter((x) => /['"]/.test(x.message)).length
          ctx.check(
            got.dark === (theme === 'parchment-dark') && got.notes.length === want.length && got.notes.every((n, i) => plainQuotes(n.text) === plainQuotes(want[i]?.message ?? '')) && straight.length === 0,
            `${at}: the ⓘ popover lists the engine's ${want.length} info notes, in order and whole, with typographic apostrophes (${curled} with a straight one from the engine; straight left: ${straight.join(' | ') || 'none'}) (${got.notes.map((n) => n.text.slice(0, 32)).join(' | ')})`,
          )
          ctx.check(
            got.notes.every((n, i) => (want[i]?.code === 'UNVERIFIED_RULE') === (n.badge === 'Unverified')) && got.notes.some((n) => n.badge === 'Unverified' && n.text.startsWith('D5, D6, D8')),
            `${at}: the D5 … D144 note ends in the Unverified tag and no other note does (${got.notes.map((n) => `${n.text.slice(0, 12)}…${n.badge ? ` [${n.badge}]` : ''}`).join(' | ')})`,
          )
          ctx.check(
            got.inWindow && got.notes.every((n) => n.fits && (n.badge === null || (n.oneLine && n.inside))),
            `${at}: the popover lies inside the window, every note fits its line box, and the tag keeps to its last word's line inside the note`,
          )
          await ctx.shot(`shell-info-notes-${w}-${theme === 'parchment-dark' ? 'dark' : 'light'}`, [p.locator('.chart-header .pop-anchor:has(.popover[aria-label="Notes from the engine"])'), pop], { page: p })
          await p.keyboard.press('Escape')
          await pop.waitFor({ state: 'detached' })
        }
      const ACC = '±15\u00a0min'
      ctx.check(
        accAt.length === 4 && accAt.every((x) => x.tab === ACC && x.head === ACC && x.row.acc === ACC),
        `the time uncertainty reads “±15 min” (a no-break space between figure and unit) on the tab chip, the header's Time chip and Home's row (${accAt.map((x) => `${x.at}: ${JSON.stringify([x.tab, x.head, x.row.acc])}`).join('; ')})`,
      )
      ctx.check(
        accAt.every((x) => !x.cut && x.bases.length === 3 && x.bases.every((y) => Math.abs(y - x.bases[0]) < 0.01)),
        `with the wider chip no tab name is cut and the tab's name, signs and chip share one baseline (${accAt.map((x) => `${x.at}: tab ${x.cut ? 'name cut' : 'name whole'}, baselines ${x.bases.join(' / ')}`).join('; ')})`,
      )
      // Updated (INT-R residue, W11 knock-on): `±15 min` no longer fit the 146 px Born column, so the row dropped its
      // weekday on every chart with an uncertainty (`UTC+05:30 · ±15 min`) beside exact-time rows that keep it
      // (`Sat · UTC+05:30`): two grammars in one column, and the stale check accepted the drop. DESIGN §896 gives every
      // row one line, `date and time / weekday · UTC offset · ±15 min`, so the line is required whole, weekday first, on
      // one uncut line at 1280 and 1440, light and dark, with nothing read out in its place; the column is as wide as
      // the widest such line (any weekday, a two-digit western offset, `±60 min`, Latin or Devanagari numerals), so
      // no row of an IANA zone drops its weekday (Library bornKeepsWeekday is left to a zoomed or narrow tier).
      ctx.check(
        accAt.every((x) => x.row.text === `Sun·UTC+05:30·${ACC}` && x.row.hidden === '' && x.row.oneLine && !x.row.cut && x.row.worst.w <= x.row.cell + 0.5 && x.row.worst.rule <= x.row.cell + 0.5),
        `Home's date line reads “Sun · UTC+05:30 · ±15 min” whole on one uncut line, the weekday drawn (DESIGN §896), and the widest such line fits the Born column (${accAt.map((x) => `${x.at}: “${x.row.text}”${x.row.hidden ? ` (read out “${x.row.hidden}”)` : ''}, ${x.row.drawn} px in the ${x.row.cell} px cell, ${x.row.oneLine ? 'one line' : 'wraps'}${x.row.cut ? ', cut' : ''}; widest “${x.row.worst.line}” ${x.row.worst.w} px drawn, ${x.row.worst.rule} px by the row's rule`).join('; ')})`,
      )
      // Added (Port-C green, IN-sandhi §10, IK §10 and §14): the time bar's instant and the Sandhi state's entries
      // outside the Overview. Transit's `.` moves the tab's instant a day, so the time bar draws its instant chip; on
      // the Overview, whose view has no N of its own, N puts the instant back to now and the chip goes. Then, from
      // Transit, the header's Time chip (a button) and ⌘K `Birth-time sensitivity` each show the Overview in the
      // Sandhi state with the focus inside the card, and the palette lists the command once.
      const views = p.getByRole('tablist', { name: 'Workspace' })
      const chipShown = () => p.evaluate(() => [...document.querySelectorAll('section.timebar .inst-instant')].some((e) => e.getClientRects().length > 0))
      await views.getByRole('tab', { name: 'Transit', exact: true }).click()
      await p.locator('.view-transits.tr-root').waitFor()
      await p.keyboard.press('Period')
      const moved = await p.waitForFunction(() => [...document.querySelectorAll('section.timebar .inst-instant')].some((e) => e.getClientRects().length > 0), null, { timeout: 5_000 }).then(() => true, () => false)
      const chipText = moved ? await p.locator('section.timebar .inst-instant').first().textContent() : ''
      await views.getByRole('tab', { name: 'Overview', exact: true }).click()
      await p.locator('.view-overview.ov-canvas').waitFor()
      await p.keyboard.press('n')
      const back = await p.waitForFunction(() => ![...document.querySelectorAll('section.timebar .inst-instant')].some((e) => e.getClientRects().length > 0), null, { timeout: 5_000 }).then(() => true, () => false)
      // the live region is debounced (state.tsx announce): its words, once set
      await p.waitForFunction(() => document.querySelector('.visually-hidden[aria-live="polite"]')?.textContent === 'The time bar is back to now', null, { timeout: 3_000 }).catch(() => undefined)
      const said = await p.evaluate(() => document.querySelector('.visually-hidden[aria-live="polite"]')?.textContent ?? '')
      ctx.check(
        moved && /^at .+·\s*Now/.test((chipText ?? '').replace(/\s+/g, ' ').trim()) && back && !(await chipShown()) && said === 'The time bar is back to now',
        `Transit's . moves the instant and the time bar draws “${(chipText ?? '').replace(/\s+/g, ' ').trim()}”; on the Overview N puts it back to now (chip ${back ? 'gone' : 'still drawn'}; said “${said.slice(0, 80)}”)`,
      )
      const SANDHI = '[data-inst="sandhi"]'
      const sandhiAt = async () => {
        await p.locator(SANDHI).waitFor({ timeout: 10_000 })
        await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
        return p.evaluate((c) => {
          const a = document.activeElement
          // the selected view's name, without its digit cap (`<kbd aria-hidden>1</kbd>Overview`)
          const tab = document.querySelector('[role="tablist"][aria-label="Workspace"] [role="tab"][aria-selected="true"]')?.cloneNode(true)
          tab?.querySelectorAll('kbd').forEach((k) => k.remove())
          return {
            overview: tab?.textContent?.trim() ?? '',
            focus: a?.closest(c) ? (a.closest('label')?.textContent?.replace(/\s+/g, ' ').trim() ?? a.tagName) : `${a?.tagName} ${a?.getAttribute('aria-label') ?? ''}`,
            inCard: !!a?.closest(c),
          }
        }, SANDHI)
      }
      const closeSandhi = async () => {
        await p.locator(`${SANDHI} button[aria-label="Close Sandhi Ladder"]`).click()
        await p.locator(SANDHI).waitFor({ state: 'detached' })
      }
      await views.getByRole('tab', { name: 'Transit', exact: true }).click()
      await p.locator('.view-transits.tr-root').waitFor()
      const timeChip = p.locator('.idrow .hchip.acc')
      const chipRole = await timeChip.evaluate((el) => ({ tag: el.tagName, name: el.getAttribute('aria-label') }))
      await timeChip.click()
      const fromChip = await sandhiAt()
      await closeSandhi()
      const chipBack = await timeChip.evaluate((el) => el === document.activeElement)
      ctx.check(
        chipRole.tag === 'BUTTON' && chipRole.name === `Time ${ACC}: birth-time sensitivity` && fromChip.overview.startsWith('Overview') && fromChip.inCard && chipBack,
        `from Transit the header's Time chip (a ${chipRole.tag.toLowerCase()} named “${chipRole.name}”) shows the Overview (“${fromChip.overview}” selected) in the Sandhi state, the focus in the card (${fromChip.focus}); closing it hands the focus back to the chip (${chipBack})`,
      )
      await views.getByRole('tab', { name: 'Transit', exact: true }).click()
      await p.locator('.view-transits.tr-root').waitFor()
      await p.getByRole('button', { name: 'Command palette' }).click()
      const dlg = p.getByRole('dialog', { name: 'Command palette' })
      await dlg.waitFor()
      await dlg.getByRole('combobox').fill('birth-time sensitivity')
      const rowsSaid = await dlg.getByRole('option', { name: /^Birth-time sensitivity\s*(,|$)/ }).count()
      await dlg.getByRole('option', { name: /^Birth-time sensitivity\s*(,|$)/ }).first().click()
      await dlg.waitFor({ state: 'detached' })
      const fromPalette = await sandhiAt()
      await p.getByRole('button', { name: 'Command palette' }).click()
      await dlg.waitFor()
      await dlg.getByRole('combobox').fill('birth-time sensitivity')
      const rowsOnOverview = await dlg.getByRole('option', { name: /^Birth-time sensitivity\s*(,|$)/ }).count()
      await p.keyboard.press('Escape')
      await dlg.waitFor({ state: 'detached' })
      await closeSandhi()
      ctx.check(
        rowsSaid === 1 && rowsOnOverview === 1 && fromPalette.overview.startsWith('Overview') && fromPalette.inCard,
        `⌘K Birth-time sensitivity from Transit (${rowsSaid} row; ${rowsOnOverview} on the Overview) shows the Overview (“${fromPalette.overview}” selected) in the Sandhi state, the focus in the card (${fromPalette.focus})`,
      )
      ctx.check(errors.length === 0, `the reference instance logged no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`)
    } finally {
      await a.close().catch(() => undefined)
      rmSync(ud, { recursive: true, force: true })
    }
  })

  await ctx.step('shell: changed defaults notice (D21), shown once', async () => {
    const ud = realpathSync(mkdtempSync(join(tmpdir(), 'jyotish-e2e-d21-')))
    copyFileSync(join(ROOT, 'test', 'fixtures', 'settings-epoch0-defaults.json'), join(ud, 'settings.json'))
    const errors = []
    const open = new Set()
    const start = async () => {
      const PACKAGED = process.env['JYOTISH_APP']
      const a = await electron.launch({
        ...(PACKAGED ? { executablePath: PACKAGED } : {}),
        args: PACKAGED ? [`--user-data-dir=${ud}`, ...LAUNCH_SWITCHES] : [APP_DIR, `--user-data-dir=${ud}`, ...LAUNCH_SWITCHES],
        cwd: APP_DIR,
        env: { ...process.env, NODE_ENV: 'production', JYOTISH_E2E: '1' },
        timeout: 60_000,
      })
      open.add(a)
      const p = await a.firstWindow()
      p.on('pageerror', (e) => errors.push(String(e)))
      p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
      // The shell, not a chart: a fresh profile may boot to the sample or to Home, and the first-run style question
      // may sit over either.
      await p.waitForSelector('.app', { timeout: 60_000 })
      const style = p.getByRole('dialog', { name: 'Choose your chart style' })
      if (await style.waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
        await style.getByRole('button', { name: /^South Indian/ }).click()
        await style.waitFor({ state: 'detached' })
      }
      return { a, p }
    }
    let live = null
    try {
      const first = await start()
      live = first.p
      const notice = first.p.getByRole('region', { name: 'Changed defaults' })
      await notice.waitFor({ timeout: 30_000 })
      const text = ((await notice.textContent()) ?? '').replace(/\s+/g, ' ')
      const values = await notice.locator('.dn-v').allTextContents()
      // Raw identifiers: camelCase (ramanAshtami), SNAKE_CAPS (SE_SIDM_USER), or an all-caps word of 4+ letters (LAHIRI).
      const raw = /\b(?:[a-z]+[A-Z][A-Za-z0-9]*|[A-Z][A-Z0-9]*_[A-Z0-9_]+|[A-Z]{4,})\b/
      const rawHits = values.filter((v) => raw.test(v))
      ctx.check(
        /default settings? ha(s|ve) changed/.test(text) && /Calendar ayanāṃśa — “Same as the chart” becomes “Lahiri”\./.test(text) && !/panchanga\.|core\.|strength\.|jaimini\./.test(text) && values.length > 0 && rawHits.length === 0 && !values.includes('the default has changed.'),
        `an epoch-0 settings file shows the notice in words, every value read out (${values.length} values${rawHits.length ? `; raw: ${rawHits.join(' | ')}` : ''}): ${text.slice(0, 160)}`,
      )
      // The list is for people: no ASCII quotes, section signs, citation asides or mode ids; label and sentence are
      // joined by an em dash (a label may hold a colon of its own: `Pakṣa bala: Moon`); an option's label is quoted, a
      // number is not. The published sources sit under Technical details, closed until asked for.
      const listText = ((await notice.locator('.dn-list').textContent()) ?? '').replace(/\s+/g, ' ')
      const tech = notice.locator('details.dn-tech')
      const techOpen = await tech.evaluate((d) => d.open)
      ctx.check(
        !/['"§]|\bUSER\b|\(BPHS|textbook\)/.test(listText) && /Pakṣa bala: Moon — “[^”]+” becomes “[^”]+”\./.test(listText) && /— \d+°\d\d′[\d.]+″ becomes \d+°\d\d′[\d.]+″\./.test(listText) && !techOpen,
        `the notice list reads for people (em dash after each label, typographic quotes, no citations or ids) and Technical details starts closed: ${listText.slice(0, 160)}`,
      )
      await ctx.shot('defaults-notice', first.p.locator('.app'))
      await tech.locator('summary').click()
      const techText = ((await tech.textContent()) ?? '').replace(/\s+/g, ' ')
      const techRows = await tech.locator('dt').allTextContents()
      // Updated (INT-R): the sources are the shared DEFAULT_CHANGES data (src/shared/settings), which the engine
      // workflow revised: the Māndi change cites the Jagannātha Horā convention (its rationale no longer cites BPHS
      // 3.70), and the Pakṣa bala change cites Raman's ch. XI summary and BPHS 27.18 (no longer Raman §53 alone).
      ctx.check(
        /Bṛhat Parāśara Horā Śāstra 27\.18/.test(techText) &&
          /B\. V\. Raman, Graha and Bhava Balas, ch\. XI/.test(techText) &&
          /Jagannātha Horā convention/.test(techText) &&
          /Swiss Ephemeris Programmer’s Documentation, section 11\.1/.test(techText) &&
          !/§|\bUSER\b|\bSE-(?:PRG|GEN)\b|\bBPHS\b|astro-core|panchanga §|jaimini-misc|strength §/.test(techText) &&
          !techRows.includes('Calendar ayanāṃśa'),
        `Technical details names the published sources in full, never the project's own spec sections; a change with none has no row (${techRows.join(' | ')}): ${techText.slice(0, 200)}`,
      )
      await ctx.shot('defaults-notice-technical', first.p.locator('.defaults-notice'))
      await tech.locator('summary').click()
      await notice.getByRole('button', { name: 'Keep current' }).click()
      const closed = await notice.waitFor({ state: 'detached' }).then(() => true, () => false)
      const confirmed = await first.p.getByText('Kept your current settings.').waitFor().then(() => true, () => false)
      ctx.check(closed && confirmed, `Keep current closes the notice and confirms (notice closed ${closed}, “Kept your current settings.” shown ${confirmed})`)
      await first.a.close()
      open.delete(first.a)
      const again = await start()
      live = again.p
      await again.p.waitForTimeout(1500)
      ctx.check((await again.p.getByRole('region', { name: 'Changed defaults' }).count()) === 0, 'after Keep current a relaunch shows no notice (shown once)')
      await again.a.close()
      open.delete(again.a)
      live = null
      ctx.check(errors.length === 0, `the second instance logged no errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`)
    } catch (e) {
      // The step's own failure shot is of the main window: keep what the second instance showed.
      if (live) await ctx.shot('FAILED-d21-second-instance', live.locator('body')).catch(() => undefined)
      throw e
    } finally {
      for (const a of open) await a.close().catch(() => undefined)
      rmSync(ud, { recursive: true, force: true })
    }
  })

  await ctx.step('shell: bundled font families by exact name', async () => {
    const yes = ['Inter', '"Inter"', "'Source Serif 4'", '"Source Serif 4"', 'Noto Sans Devanagari', '"Noto Sans Devanagari"']
    const no = ['Inter Variable', '"Inter Variable"', 'InterDisplay', 'Noto Serif', 'Noto Sans', 'Source Serif Pro', 'Source Serif 4 Display']
    const bad = [...yes.filter((f) => !BUNDLED_FAMILY.test(f)).map((f) => `rejects ${f}`), ...no.filter((f) => BUNDLED_FAMILY.test(f)).map((f) => `accepts ${f}`)]
    ctx.check(bad.length === 0, `BUNDLED_FAMILY takes the three bundled families only (${bad.join('; ') || `${yes.length} accepted, ${no.length} look-alikes rejected`})`)
  })
}
