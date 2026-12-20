/**
 * Library and Home (U7, U7b; DESIGN §5 Home, reference 01-home; docs/spec/redesign/U7.md):
 * - the computed chart is saved encrypted and reopens from the library; Clear while editing a saved chart starts a NEW
 *   chart and never overwrites the edited one on Create (H1, data loss). The `.chart-list` contract is unchanged.
 * - a damaged chart file (an envelope that is not of the envelope form) shows the "can’t be read" notice with main's
 *   message, the other charts stay listed and "No saved charts yet" never shows while chart files exist (E1); the
 *   one `[storage]` line the file provokes is checked and consumed here;
 * - each row's meta line (place · tags · notes) is one line, cut with an ellipsis, its full text in the title;
 * - Home: the engine columns of each row (MD › AD of the engine's tree at now), the prep brief of the selected chart
 *   (its D1 against the engine, the MD / AD / PD lines with elapsed meters, two next changes), the Daśā activity lanes
 *   (one per chart, the key inside the panel, no touching markers, no label on a diamond or the now line), Coming up;
 * - search and filter (`ujjain`, `md:<key>`), the rows' keys (↑ ↓, ↑ at the top to the search; a key that leaves the
 *   selection where it is leaves focus there: Home on the first row, then the search takes every keystroke; ↓ on the
 *   last row, then ⇧F10 focuses the menu), pin and unpin from the context menu and the palette in the Pinned view
 *   (focus moves to the next row, then to Show all charts, never to the page);
 * - screenshots at 1440 × 900 and 1280 × 900 (the references' sizes), light and dark, and 1280 × 800 light, with the
 *   clipping, overflow, hit-target, dev-string, font and tabular-figure checks; a list that does not scroll keeps no
 *   scrollbar gutter, so the selected row's highlight reaches the table's right edge;
 * - a larger library (U7b fix round 1; `largeLibrary`): eight more charts saved through the bridge (an unknown birth
 *   time, a Moon in Uttarabhādrapadā, a polar night, a birth whose computed Viṃśottarī timeline ended, one with notes, a
 *   long name, one the engine refuses). At 1440 × 900 the column fits its budget (Coming up in view, the list scrolling
 *   inside the table, every heading over its cells, the States row one line); an unknown time shows no clock, lagna,
 *   pāda or daśā chain and has no lane, Coming-up entry or md: / lagna: match; With notes; an error row and its
 *   Delete; then 1164 and 1100 CSS px, 150 % and 200 % of a 1280 × 800 window (window captures) with nothing cut. The
 *   charts are deleted from their rows' menus again, so the next steps find the library as it was;
 * - U7b fix round 2: a chart whose computed timeline ends within months ("Periods computed to <date>" in place of a
 *   second change, never an empty row), and Home under Viṃśottarī levels 1 and 2 (the MD alone, MD › AD; no line
 *   for a level the tree does not have, no placeholder left).
 * - U7b detail QA 1: the reference shots under IAST and the North chart (set from a chart tab, put back at the end) at
 *   100 %; `home-iast` and `home-hi`; the empty states (no charts, no pinned chart, no match); the list resting on
 *   whole rows; one scroller at most from the list up; the column never scrolling at 1440 × 900, 1280 × 900 or
 *   1280 × 800 (two charts and ten); one brief height in every state, the picture's box the same with or without a
 *   drawing; Coming up's dates and countdowns in columns; a lane's cap where its computed timeline ends; ṃ and no
 *   `a .. b` range in any string Home shows.
 * - U7b detail QA 2: the damaged-file notice in the user's words (the file by name, the folder); the empty library's
 *   centred block (one New chart, Import a backup…); a search that matches nothing drops the headings (and, since cf1,
 *   the brief, the lanes and Coming up); Coming up's level diamonds 14 px from the names; side by
 *   side, both panels end on one line and each diamond sits on its first line's centre; the selected row's wash across
 *   the scrollbar's gutter; the brief's time left in y · mo · d; Devanagari pañcāṅga values on their labels' baseline
 *   and the lagna said once; the refused row's rule centred; the key's levels under levels 1 and 2; the pointer off the
 *   rows before each window capture.
 * - U7b fix round cf1: every MD and AD marker carries its own label (`data-of` = its `data-at`), whole (`Ma AD`), beside
 *   it or set above it, and none is left unlabelled (`data-wedged`), at every size the shots take; the key right under
 *   the lanes' month axis, "stacked = several" only when a stacked marker is drawn; fades over the list's edges where
 *   rows lie beyond them; Coming up's head saying "N of M shown" when it leaves changes out, and its soonest change's
 *   chart among the lanes; the refused chart's saved clock in its Born cell and its Delete dialog; no chart in view
 *   (no match, nothing pinned): the reason once, in the table filling the column, no brief, lanes or Coming up; an
 *   empty Coming up boxed one entry high.
 * - U7b cohesion fixes (the cross-screen review): every lane label is the key and its marker's level (`Ju PD`), beside
 *   its own marker on the markers' line, never above or below it (between two lanes it read as the other lane's); a
 *   marker with no room on either side is left to its tooltip (`data-bare`), and the page checks that it had none. The
 *   brief's time left and Home's countdowns are the Daśā view's own strings (`1m 10d left`, `in 41 d`, `in 1y 3m`),
 *   checked against the calendar from today's date, not by their form alone; a seed candidate's length is the tree's
 *   (`7y 0m 0d`). In Devanagari mode the library row says `मीन लग्न` and the States row the planet table's marks.
 * - U7b final check #2: every lane marker has one label anchored to it, right of it on the markers' line or under it on
 *   its own lane's callout line hung from a leader (never left of it: `Ma AD` after a ◇ and `Su PD` between two ◇ read
 *   as their neighbours'; never bare as an MD or AD: the Rāhu MD was); one rule for the panel's labels (`data-form`);
 *   no stroke knock-out on a label (the stroke cut into Devanagari glyphs); the key names the timeline's end
 *   (`not computed`) when a lane draws one; lanes 34 px apart (two lines), 51 at most.
 * - U7b QA round 1: every MD and AD label in every shot is `<key> MD` or `<key> AD` (the panel's third form, every key
 *   alone, had written the Rāhu MD `Ra` like an AD in the ten-chart library and the 1280 × 800 split); a marker left to
 *   its tooltip is only ever a PD, under the PDs'-key-alone form; a label crosses the now line only as an MD or AD
 *   (`data-cross`), the now line broken around it; no month gridline and no piece of the now line crosses any label's
 *   box (a gridline ran between `Ma` and `AD`, in the word space a halo around the glyphs' ink left open). These label
 *   rules are read in the state each Home shot with lanes is taken in (`lanesInShot`), not only where the size checks
 *   run: the ten-chart shot follows a selection that redraws the lanes.
 * The step ends on a chart tab (the next step's New chart is the toolbar's).
 */
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { INPUT } from './new-chart.mjs'

const CLEARED = {
  name: 'E2E Cleared new person',
  date: '1990-05-14',
  time: '10:30:00',
}
const DAMAGED_ID = '00000000-0000-4000-8000-0000000000e2'
/** The renderer's record of the chart to reopen at boot (model/openChart.ts LAST_KEY). */
const LAST_KEY = 'jyotish.ui.lastChartId.v1'

/**
 * The window's content size and zoom factor, kept (harness `ctx.setWindow`: the viewport read again after a pause and
 * set again when a theme switch brought an earlier zoom back; INT-R f3: the Home 1440 dark shot laid out at 960 CSS px
 * after the 1440 light one, and that size's checks read the zoomed page).
 */
const setWindow = (ctx, w, h, zoom = 1) => ctx.setWindow(w, h, zoom)

/** Days since 1970-01-01 of an ISO date (proleptic Gregorian). */
const dayNo = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 86_400_000
}

/** display §9.6.2 `calDiff` (java.time Period.between) of two ISO dates, a ≤ b: written out again here, not imported. */
function calDiffIso(a, b) {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  let total = by * 12 + bm - 1 - (ay * 12 + am - 1)
  let days = bd - ad
  if (total > 0 && days < 0) {
    total -= 1
    const t = ay * 12 + am - 1 + total
    const cy = Math.floor(t / 12)
    const cm = t - cy * 12 + 1
    const cd = Math.min(ad, new Date(Date.UTC(cy, cm, 0)).getUTCDate())
    days = dayNo(b) - Date.UTC(cy, cm - 1, cd) / 86_400_000
  }
  const years = Math.floor(total / 12)
  return { years, months: total - years * 12, days }
}

/** Today's date in a zone (ISO), as the app reads "now" there. */
const todayIn = (zone) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

/**
 * What the Daśā view writes for a change on `date` seen on `today` (DESIGN §2.2 "Countdowns", display §9.6.3 with
 * `yearsMonths`, as its Status column and Next changes count down): the clock form under 24 h of elapsed time (SCOPE
 * ruling 12: `in 13h 42m`, also when the change falls after midnight), else `in 41 d` under a calendar year and
 * `in 1y 3m` from one on. `exact` is the countdown's title (`0d 13h 42m 05s from now`), whose whole days say which side
 * of 24 h it is; without it, a change on the next date may read either way.
 * Updated (INT-R): the clock form was asked for on the same date only, and `in 1 d` for a change 31 minutes away after
 * midnight (ruling 12 replaced that rule).
 */
const CLOCK = /^in (?:\d+h \d\dm|\d+m|<1m)$/
function countdownFor(today, date, exact) {
  const c = dayNo(date) - dayNo(today)
  const whole = exact ? Number(/^(\d+)d /.exec(exact)?.[1] ?? NaN) : NaN
  if (c === 0 || whole === 0) return CLOCK
  const d = calDiffIso(today, date)
  const dated = d.years >= 1 ? `in ${d.years}y ${d.months}m` : `in ${c} d`
  if (c === 1 && Number.isNaN(whole)) return new RegExp(`${CLOCK.source}|^${dated}$`)
  return dated
}

/**
 * What the Daśā view's Remaining writes for a period ending on `date` (DESIGN §2.2 "Calendar remaining"), `left` after:
 * the clock form under 24 h (SCOPE ruling 12, after midnight too; `exact`, the title, says so), else the calendar.
 */
function leftFor(today, date, exact) {
  const whole = exact ? Number(/^(\d+)d /.exec(exact)?.[1] ?? NaN) : NaN
  if (date === today || whole === 0) return /^(?:\d+h \d\dm|\d+m|<1m) left$/
  const d = calDiffIso(today, date)
  return `${d.years > 0 ? `${d.years}y ${d.months}m ${d.days}d` : d.months > 0 ? `${d.months}m ${d.days}d` : `${d.days}d`} left`
}

/**
 * Whether `got` is what `want` (a string, or a pattern for the clock form) says, for either of the days given; `exact`
 * is the countdown's title, when the check has it.
 */
const isFor = (fn, days, date, got, exact) =>
  days.some((t) => {
    const want = fn(t, date, exact)
    return want instanceof RegExp ? want.test(got) : want === got
  })

/**
 * In the page: every row has its engine columns (the MD › AD path, or the note saying why there is none, or the
 * engine's refusal), and the brief (its picture, or the note of an unknown time), the lanes and Coming up have come
 * (its changes, or its settled empty state: with MDs alone none may fall in the next 180 days).
 */
function homeSettled() {
  const rows = [...document.querySelectorAll('.view-library .chart-list li')]
  return (
    rows.length > 0 &&
    rows.every((r) => r.querySelector('.lerr') || (r.querySelector('.das .dpath, .das .dnote') && r.querySelector('.orb-c svg, .orb-c .orb-ph.varies'))) &&
    !!document.querySelector('.view-library .brief:not(.pending) .bpic, .view-library .brief.refused .bfail') &&
    [...document.querySelectorAll('.view-library .brief .bline')].every((l) => !l.hasAttribute('aria-hidden')) &&
    !!document.querySelector('.view-library .act-lanes svg, .view-library .act-lanes.empty .act-none') &&
    !!document.querySelector('.view-library :is(.act-list li.act:not(.up-x), .up-none)') &&
    !/Looking ahead/.test(document.querySelector('.view-library .up-sec')?.textContent ?? '')
  )
}

/** The label language and chart style the view bar shows (its controls are on Overview and Vargas). */
async function displayNow(ctx) {
  const { page } = ctx
  const pick = async (group, opts) => {
    const g = page.getByRole('radiogroup', { name: group })
    for (const [name, v] of opts) if (await g.getByRole('radio', { name, exact: true }).isChecked()) return v
    return null
  }
  return {
    mode: await pick('Label language', [
      ['English', 'English'],
      ['IAST', 'IAST'],
      ['देवनागरी', 'hi'],
    ]),
    style: await pick('Chart style', [
      ['North', 'North'],
      ['South', 'South'],
      ['East', 'East'],
    ]),
  }
}

/** The first chart tab's Overview, once its view bar (label language, chart style) shows. */
async function toOverview(ctx) {
  const { page } = ctx
  const route = page.locator('.settings-route .route-h .back')
  if (await route.count()) await route.click()
  await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab').nth(1).click()
  await page.locator('.viewbar').first().waitFor({ timeout: 15_000 })
  await ctx.tab('Overview').click()
  await page.getByRole('radiogroup', { name: 'Label language' }).waitFor({ timeout: 15_000 })
}

/**
 * The label language and the chart style (display settings, one for every chart), set from a chart tab's Overview,
 * where the view bar carries both, as a user would; Home is shown again after. Returns what they were.
 */
async function setDisplay(ctx, want) {
  const { page } = ctx
  await toOverview(ctx)
  const was = await displayNow(ctx)
  const stored0 = await storedDisplay(page)
  // The view bar shows the display in memory; the shots after a reload show the stored one. When they differ (or the
  // wanted value already shows), going through another value and back stores the wanted one.
  if (want.mode && (want.mode !== was.mode || stored0.mode !== want.mode)) {
    if (want.mode === was.mode) await ctx.setMode(want.mode === 'English' ? 'IAST' : 'English')
    await ctx.setMode(want.mode)
  }
  if (want.style && (want.style !== was.style || stored0.style !== want.style)) {
    if (want.style === was.style) await ctx.setStyle(want.style === 'North' ? 'South' : 'North')
    await ctx.setStyle(want.style)
  }
  await waitStored(page, want)
  await ctx.home()
  return { ...was, stored: stored0 }
}

/** Display patches are stored after 300 ms idle: wait for the store, so a reload keeps them. */
async function waitStored(page, want) {
  for (let i = 0; i < 40; i++) {
    const st = await storedDisplay(page)
    if ((!want.mode || st.mode === want.mode) && (!want.style || st.style === want.style)) return
    await page.waitForTimeout(100)
  }
}

/** Toasts dismiss themselves (6 s, errors 10 s): a Home shot waits them out, so none covers the Today panel. */
async function noToasts(page) {
  await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 15_000 }).catch(() => undefined)
}

/** The label language and chart style as stored (what a reload shows). */
function storedDisplay(page) {
  return page.evaluate(async () => {
    const d = (await window.jyotish.getSettings()).value.display
    const style = { north: 'North', south: 'South', east: 'East' }[d.chartStyle] ?? null
    return { mode: d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST', style }
  })
}

/** In the page: every string Home shows or says (its text, titles, accessible names, placeholders). */
function homeStrings() {
  const root = document.querySelector('.view-library')
  const out = []
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) if ((n.textContent ?? '').trim()) out.push(n.textContent.trim())
  for (const el of root.querySelectorAll('[title], [aria-label], [placeholder]'))
    for (const a of ['title', 'aria-label', 'placeholder']) {
      const v = el.getAttribute(a)
      if (v) out.push(v)
    }
  return out
}

/**
 * In the page: Home's figures (run under Devanagari numerals). `text`: the shown text nodes that still hold a Latin
 * digit; `titles`: the tooltips (title attributes and SVG titles) that do, of `nTitles` with a figure; `deva`: the shown
 * texts with a Devanagari digit. Names are not figures and are left out: chart names (the row's, the brief's, Coming
 * up's, the lanes', and inside tooltips), tags, keycaps and varga ids (`D1`); so is spoken text (visually hidden, aria
 * labels: the words a screen reader says). The brief's picture is inert (no tooltip can show); its text is counted.
 */
function homeFigures() {
  const root = document.querySelector('.view-library')
  const own = [...root.querySelectorAll('.chart-list .ci-name'), ...root.querySelectorAll('.sidebar .sb-tags .sb-t')].map((e) => e.textContent?.trim() ?? '').filter(Boolean)
  // The lanes write a chart's name without the sample's "(sample)" (model/library `laneName`); the longest first.
  const names = [...new Set(own.flatMap((n) => [n, n.replace(/\s*\(sample\)$/i, '')]))].sort((a, b) => b.length - a.length)
  const strip = (s) => names.reduce((t, n) => t.split(n).join(' '), s).replace(/\bD\d{1,2}\b/g, ' ')
  const SKIP = '.ci-name, .bname, .act-n, .lane-n, .sb-tags .sb-t, kbd, .kbds, .visually-hidden, .sr-text, title'
  const where = (el) => `${el.tagName.toLowerCase()}${el.classList.length ? `.${[...el.classList].join('.')}` : ''}`
  const text = []
  let deva = 0
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const el = n.parentElement
    const v = n.textContent ?? ''
    if (!el || !v.trim() || el.closest(SKIP) || el.getClientRects().length === 0) continue
    if (/[०-९]/.test(v)) deva++
    if (/[0-9]/.test(strip(v))) text.push(`${where(el)}: ${v.trim()}`)
  }
  const tips = [...[...root.querySelectorAll('[title]')].map((el) => [el, el.getAttribute('title') ?? '']), ...[...root.querySelectorAll('title')].map((el) => [el, el.textContent ?? ''])]
  const titles = []
  let nTitles = 0
  for (const [el, v] of tips) {
    if (el.closest('.bpic')) continue
    if (/[0-9०-९]/.test(strip(v))) nTitles++
    if (/[0-9]/.test(strip(v))) titles.push(`${where(el)}: ${v.trim()}`)
  }
  return { text, titles, nTitles, deva }
}

/** Settings › Numerals (by value, as a user sets it in the Settings route), then Home again. */
async function setNumerals(ctx, value) {
  const { page } = ctx
  await ctx.openSettings()
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  await find.fill('Numerals')
  const row = page.locator('.view-settings .st-results .st-row[data-key="display.format.numerals"]')
  await row.waitFor()
  await row.locator('select').selectOption(value)
  await page.waitForTimeout(200)
  await find.fill('')
  await page.locator('.settings-route .route-h .back').click()
  await page.locator('.settings-route').waitFor({ state: 'detached' })
  await ctx.home()
}

/**
 * Home's strings: the anusvāra is ṃ (never ṁ, nor m with a combining dot above), no range is a developer's `a .. b`
 * (the engine's range message; the brief and the row say it in words), and the nakṣatra's quarter is `pāda`, never
 * `pada` (the ārūḍha's word; cohesion review: the row's and the brief's titles wrote `Moon in Dhaniṣṭhā, pada 4`,
 * `(pada unknown: …)`). Under IAST some string carries ṃ.
 */
async function verifyHomeStrings(ctx, context, { iast = true } = {}) {
  const s = await ctx.page.evaluate(homeStrings)
  const dot = s.filter((t) => /[\u1E40\u1E41]|[mM]\u0307/.test(t))
  const range = s.filter((t) => /\d\s*\.\.\s*\d/.test(t))
  const withM = s.filter((t) => t.includes('ṃ')).length
  ctx.check(
    dot.length === 0 && (!iast || withM > 0),
    `${context}: the anusvāra is ṃ in all ${s.length} strings Home shows (${withM} carry it)${dot.length ? `; ṁ in: ${dot.slice(0, 4).join(' | ')}` : ''}`,
  )
  ctx.check(range.length === 0, `${context}: no range is written "a .. b"${range.length ? `: ${range.slice(0, 4).join(' | ')}` : ''}`)
  // `pada` as a word of its own: `Catuṣpada` and `Uttarabhādrapadā` are not it.
  const pada = s.filter((t) => /(?<!\p{L})pada(?!\p{L})/iu.test(t))
  ctx.check(pada.length === 0, `${context}: the nakṣatra's quarter is written pāda, never pada${pada.length ? `: ${pada.slice(0, 4).join(' | ')}` : ''}`)
}

/** In the page: what scrolls from the chart list up (one at most: never a scroller inside a scroller). */
function scrollers() {
  const out = []
  for (let el = document.querySelector('.view-library .chart-list'); el && el !== document.body; el = el.parentElement) {
    const oy = getComputedStyle(el).overflowY
    if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1)
      out.push(typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : el.tagName.toLowerCase())
  }
  return out
}

/** In the page: where the list rests (whole rows: its scroll offset and its height are multiples of a row's). */
function listRest() {
  const ul = document.querySelector('.view-library .chart-list')
  const rowH = ul?.firstElementChild?.getBoundingClientRect().height ?? 0
  const frac = (v) => Math.abs(v / rowH - Math.round(v / rowH))
  return {
    top: ul.scrollTop,
    h: ul.clientHeight,
    rowH,
    whole: rowH > 0 && frac(ul.scrollTop) * rowH <= 0.5 && frac(ul.clientHeight) * rowH <= 0.5,
  }
}

/** In the page: Coming up's columns (each date's left edge, each countdown's right edge) and its countdowns. */
function upColumns() {
  const rows = [...document.querySelectorAll('.view-library .act-list li.act:not(.up-x)')]
  const r = (e) => e.getBoundingClientRect()
  const spread = (xs) => (xs.length ? Math.max(...xs) - Math.min(...xs) : 0)
  const d = rows.map((li) => r(li.querySelector('.when-d')))
  const c = rows.map((li) => r(li.querySelector('.when-c')))
  return {
    n: rows.length,
    dateSpread: spread(d.map((x) => x.left)),
    cdSpread: spread(c.map((x) => x.right)),
    apart: rows.every((_, i) => c[i].left - d[i].right >= 8 || c[i].top >= d[i].bottom - 0.5 || d[i].top >= c[i].bottom - 0.5),
    tnum: rows.every((li) => ['.when-d', '.when-c'].every((s) => getComputedStyle(li.querySelector(s)).fontVariantNumeric.includes('tabular-nums'))),
    texts: rows.map((li) => li.querySelector('.when-c').textContent ?? ''),
    exact: rows.map((li) => li.querySelector('.when-c').getAttribute('title') ?? ''),
    dates: rows.map((li) => li.querySelector('.when-d').textContent ?? ''),
    // The level's diamond 14 px before the name; its class the row's level (◆ MD, ◆ AD, ◇ PD).
    gaps: rows.map((li) => r(li.querySelector('.act-t')).left - r(li.querySelector('.lvl-mk')).right),
    marks: rows.map((li) => {
      const lvl = (li.querySelector('.act-t .t3')?.textContent ?? '').replace(/[^A-Z]/g, '')
      return `${lvl}:${li.querySelector('.lvl-mk path')?.getAttribute('class') ?? 'none'}`
    }),
  }
}

/**
 * In the page: the lower row side by side or not; side by side, where the two panels end (the lanes' box and Coming up's
 * last box) and each Coming-up diamond's centre against its first line's.
 */
function lowerFacts() {
  const col = document.querySelector('.view-library .library')
  const r = (e) => e.getBoundingClientRect()
  const lanes = col.querySelector('.act-lanes')
  const up = col.querySelector('.up-sec > :last-child')
  const rows = [...col.querySelectorAll('.act-list li.act:not(.up-x)')]
  return {
    split: col.hasAttribute('data-split'),
    lanesBottom: lanes ? r(lanes).bottom : null,
    upBottom: up ? r(up).bottom : null,
    // Against the first line (the name's box: a long name sends the path to a line of its own).
    centres: rows.map((li) => {
      const m = r(li.querySelector('.lvl-mk'))
      const t = r(li.querySelector('.act-t .act-n') ?? li.querySelector('.act-t'))
      return m.top + m.height / 2 - (t.top + t.height / 2)
    }),
    // An entry whose path went to a line of its own shows no separator at that line's start (it is clipped).
    sepShown: rows.map((li) => {
      const t = r(li.querySelector('.act-t'))
      const p = li.querySelector('.act-t .act-p')
      const sep = li.querySelector('.act-t .act-p > .sep')
      if (!p || !sep) return 'none'
      const wrapped = r(p).top >= r(li.querySelector('.act-t .act-n')).bottom - 0.5
      return `${wrapped ? 'wrapped' : 'inline'}:${r(sep).right <= t.left + 0.5 ? 'clipped' : 'shown'}`
    }),
    plotTop: lanes?.querySelector('svg.act-plot') ? r(lanes.querySelector('svg.act-plot')).top - r(lanes).top : null,
    // The key right under the plot (its month axis), and the room under the key.
    keyGap: lanes?.querySelector('svg.act-keys') && lanes.querySelector('svg.act-plot') ? r(lanes.querySelector('svg.act-keys')).top - r(lanes.querySelector('svg.act-plot')).bottom : null,
    keyFoot: lanes?.querySelector('svg.act-keys') ? r(lanes).bottom - r(lanes.querySelector('svg.act-keys')).bottom : null,
    // The lanes drawn, their pitch, and the panel's height over the drawings' own (its min-height): the spare height.
    nLanes: Number(lanes?.getAttribute('data-lanes') ?? 0),
    pitch: Number(lanes?.getAttribute('data-pitch') ?? 0),
    spare: lanes && lanes.style.minHeight ? lanes.clientHeight - parseFloat(lanes.style.minHeight) : null,
    // The lane rules: each lane's own rule, one pitch apart.
    rules: [...(lanes?.querySelectorAll('svg.act-plot .row-l') ?? [])].map((l) => Number(l.getAttribute('y1'))),
    // Where the lower row ends against the column's content box and the Today panel's foot (the column not scrolling).
    colScrolls: col.scrollHeight > col.clientHeight + 1,
    column: getComputedStyle(col).overflowY !== 'visible',
    lowerEnd: Math.max(lanes ? r(lanes).bottom : -Infinity, up ? r(up).bottom : -Infinity),
    colEnd: r(col).bottom - parseFloat(getComputedStyle(col).paddingBottom),
    // The Today panel's line: its content's foot (the panel, like the column, keeps a bottom padding over the status bar).
    todayEnd: (() => {
      const t = document.querySelector('.view-library .today')
      return t && r(t).left >= r(col).right - 0.5 ? r(t).bottom - parseFloat(getComputedStyle(t).paddingBottom) : null
    })(),
  }
}

/**
 * Coming up's level diamonds and their 14 px to the names; side by side, both panels ending on one line, each diamond on
 * its first line's centre; the lanes' key right under the plot's month axis, and a panel's spare height (beside a taller
 * Coming up) spread into the lanes' pitch (51 px at most) and what is left shared above and below the drawings. (U7b
 * fix round cf1, item 9: the key at the panel's foot left it 55–83 px under the axis it explains; cf2, item 2: the
 * spare height then collected under the key, 54 px at 1280 × 800 and 68–73 px in the levels shots, and the previous
 * check asked for the plot at the top with the spare under the key, which is what it found.) Stacked or side by side,
 * the lower row ends on the column's foot, the Today panel's line (cf2, item 3: an empty Coming up stacked under the
 * lanes ended 78 px short of it). Every PD of a change Coming up lists is labelled (cf2, item 1), or reported.
 */
async function checkLower(ctx, label) {
  const { page } = ctx
  // Every marker of the lanes one label, anchored to it: right of it on the markers' line, or under it on its own lane's
  // callout line hung from a leader (U7b final check #2: a bare Rāhu MD, `Su PD` between two ◇ and `Ma AD` set left of
  // its ◆ after a ◇ read as their neighbours'; the previous check here allowed a label left of its marker, and a bare
  // marker wherever neither side had room). Every MD and AD label `<key> MD|AD` (QA round 1: the old key-alone form wrote
  // the Rāhu MD `Ra`; that check allowed it); a marker left to its tooltip only a PD under the PDs'-key-alone form, as
  // the panel reports; a label across the now line only an MD's or AD's, the line broken around it; no month gridline
  // through any label (QA round 1: one ran between `Ma` and `AD`; nothing checked the word space).
  const ll = await page.evaluate(laneLabels)
  const same = ll.bare.length === ll.listed.length && ll.bare.every((x) => ll.listed.includes(x))
  ctx.check(
    ll.bad.length === 0 && same,
    `${label}: each of the lanes' ${ll.marks} markers has one label anchored to it (form ${ll.form}: ${ll.right} right of their markers, ${ll.below} under them on leaders), none left of its marker or between two lanes; the MD and AD labels whole (${ll.whole.join(', ') || 'none drawn'}); ${ll.cross.length ? `across the now line, broken around it: ${ll.cross.join(', ')}` : 'none across the now line'}; no month gridline (${ll.ticks} pieces) through a label; ${ll.bare.length} PD(s) left to their tooltips${ll.bare.length ? ` (${ll.bare.join('; ')})` : ''}${same ? '' : `; the panel reports ${ll.listed.join('; ') || 'none'}`}${ll.bad.length ? `: ${ll.bad.join('; ')}` : ''}`,
  )
  const cols = await page.evaluate(upColumns)
  if (cols.n)
    ctx.check(
      cols.gaps.every((g) => Math.abs(g - 14) <= 0.5) &&
        cols.marks.every((m) => {
          const [lvl, cls] = m.split(':')
          return cls === `mk-${lvl.toLowerCase()}`
        }),
      `${label}: each Coming-up entry marked with its level's diamond (${cols.marks.join(', ')}), 14 px before the name (${cols.gaps.map((g) => g.toFixed(1)).join(', ')} px)`,
    )
  const lf = await page.evaluate(lowerFacts)
  if (lf.split) {
    ctx.check(
      lf.lanesBottom !== null && lf.upBottom !== null && Math.abs(lf.lanesBottom - lf.upBottom) <= 0.5,
      `${label}, side by side: both panels end on one line (the lanes ${lf.lanesBottom?.toFixed(1)}, Coming up ${lf.upBottom?.toFixed(1)})`,
    )
    ctx.check(lf.centres.every((d) => Math.abs(d) <= 0.5), `${label}, side by side: each diamond on its first line's centre (${lf.centres.map((d) => d.toFixed(2)).join(', ')} px)`)
    ctx.check(
      lf.sepShown.every((x) => x === 'inline:shown' || x === 'wrapped:clipped'),
      `${label}, side by side: an entry too long for its line breaks between the name and the path, the separator only between them (${lf.sepShown.join(', ')})`,
    )
  }
  if (lf.nLanes > 0 && lf.spare !== null && lf.plotTop !== null && lf.keyFoot !== null) {
    // Library model `actPitch`: the whole pixels spare go into the pitch (34 px, two lines a lane; 51 at most), the rest
    // above and below.
    const spare = Math.max(0, Math.floor(lf.spare))
    const pitch = Math.min(51, 34 + Math.floor(spare / lf.nLanes))
    const above = lf.plotTop - 8
    const below = lf.keyFoot - 6
    ctx.check(
      lf.pitch === pitch &&
        lf.rules.every((y, i) => i === 0 || Math.abs(y - lf.rules[i - 1] - pitch) <= 0.01) &&
        lf.keyGap !== null &&
        Math.abs(lf.keyGap) <= 0.5 &&
        above >= -0.5 &&
        below >= -0.5 &&
        Math.abs(above - below) <= 1.5 &&
        (pitch === 51 || above + below <= lf.nLanes + 0.5),
      `${label}: the lanes' panel ${lf.spare.toFixed(1)} px over its drawings' height, spread into the pitch (${lf.pitch} px for ${lf.nLanes} lanes; rules at ${lf.rules.join(', ')}) and ${above.toFixed(1)} px above, ${below.toFixed(1)} px below the drawings; the key ${lf.keyGap?.toFixed(1)} px under the month axis`,
    )
  }
  // Every PD of a change Coming up lists carries a label, unless its label has room on neither side (then it is among
  // the bare markers checked above; the unit tests require a listed PD labelled whenever its label fits beside it among
  // the MD and AD labels).
  ctx.check(
    ll.soonBare.every((x) => ll.bare.includes(x)),
    `${label}: every PD of a change Coming up lists carries a label${ll.soonBare.length ? `, but ${ll.soonBare.join('; ')} (no room on either side)` : ''}`,
  )
  if (lf.column && !lf.colScrolls)
    ctx.check(
      Math.abs(lf.lowerEnd - lf.colEnd) <= 0.5 && (lf.todayEnd === null || Math.abs(lf.lowerEnd - lf.todayEnd) <= 0.5),
      `${label}: the lower row ends on the column's foot (${lf.lowerEnd.toFixed(1)} against ${lf.colEnd.toFixed(1)}; the Today panel's foot ${lf.todayEnd?.toFixed(1) ?? 'not beside it'})`,
    )
  return lf
}

/**
 * The lanes as a shot shows them, for a shot no `checkLower` has just read (another selection, script, zoom or chart
 * set): the same `laneLabels` rules, every MD and AD label `<key> MD|AD`, no month gridline through a label. (QA round 1:
 * the ten-chart shot is taken after a long name is selected, which widens the gutter and redraws the lanes; the label
 * checks had read the lanes before that, so the lanes in the shot were never checked.) No lanes drawn, nothing to check.
 */
async function lanesInShot(ctx, label) {
  const ll = await ctx.page.evaluate(laneLabels)
  if (!ll.marks) return
  // Added (QA U7b f2): a lane name of up to 22 characters is never cut, beside Coming up too (at 1440 × 900 a third of
  // the 452 px panel capped the gutter at 150 px and cut `E2E Cleared new person` in the timeline-end shot, which only
  // the ten-chart step checked).
  const cut22 = ll.cutNames.filter((n) => [...n].length <= 22)
  ctx.check(
    cut22.length === 0,
    `${label}, as shot: no lane name of 22 characters or fewer cut (${ll.split ? 'beside Coming up' : 'full width'}, ${ll.panelW} px, gutter ${ll.gutter} px; ${ll.names.join(', ')}${ll.cutNames.length ? `; cut: ${ll.cutNames.join(', ')}` : ''})`,
  )
  const same = ll.bare.length === ll.listed.length && ll.bare.every((x) => ll.listed.includes(x))
  ctx.check(
    ll.bad.length === 0 && same,
    `${label}, as shot: the lanes' ${ll.marks} markers each one label (form ${ll.form}), the MD and AD labels whole (${ll.whole.join(', ') || 'none drawn'}); ${ll.cross.length ? `across the now line: ${ll.cross.join(', ')}` : 'none across the now line'}; no month gridline (${ll.ticks} pieces) through a label; ${ll.bare.length} PD(s) left to their tooltips${ll.bare.length ? ` (${ll.bare.join('; ')})` : ''}${same ? '' : `; the panel reports ${ll.listed.join('; ') || 'none'}`}${ll.bad.length ? `: ${ll.bad.join('; ')}` : ''}`,
  )
}

/** In the page: the column with no chart in view (how often `re` is said, what is drawn, where the table ends). */
function noneFacts(src) {
  const col = document.querySelector('.view-library .library')
  const ll = col.querySelector('.lib-list').getBoundingClientRect()
  const said = (col.innerText.match(new RegExp(src, 'g')) ?? []).length
  return {
    said,
    flag: col.hasAttribute('data-none'),
    drawn: ['.brief', '.home-lower', '.act-lanes', '.up-sec', '.lhead'].filter((q) => col.querySelector(q)),
    // The table's foot against the column's content box (its bottom padding off).
    foot: col.getBoundingClientRect().bottom - parseFloat(getComputedStyle(col).paddingBottom) - ll.bottom,
    msg: (() => {
      const m = col.querySelector('.lib-none p').getBoundingClientRect()
      return { dx: m.left + m.width / 2 - (ll.left + ll.width / 2), dy: m.top + m.height / 2 - (ll.top + ll.height / 2) }
    })(),
  }
}

/**
 * No chart in view (a search that matches nothing, an empty view): the list says why, once, centred in the table, which
 * fills the column; the brief, the lanes and Coming up have nothing to show and are not drawn, nor are the headings.
 * (U7b fix round cf1, item 7: the previous requirement, the brief keeping its place as an empty frame and the lanes and
 * Coming up each repeating the list's sentence, said one thing three times and drew a brief no chart could fill.)
 */
async function checkNone(ctx, label, re) {
  const f = await ctx.page.evaluate(noneFacts, re.source)
  ctx.check(
    f.said === 1 && f.flag && f.drawn.length === 0,
    `${label}: the reason said once (${f.said}×), in the list; no brief, lanes, Coming up or headings drawn${f.drawn.length ? ` (drawn: ${f.drawn.join(', ')})` : ''}`,
  )
  ctx.check(
    Math.abs(f.foot) <= 0.5 && Math.abs(f.msg.dx) <= 1 && Math.abs(f.msg.dy) <= 40,
    `${label}: the table fills the column (its foot ${f.foot.toFixed(1)} px from the column's), the reason at its centre (${f.msg.dx.toFixed(1)}, ${f.msg.dy.toFixed(1)} px off)`,
  )
}

/**
 * The pointer parked off every row before a capture: at the foot of the sidebar (blank at every size, never in the
 * scrolling pane), its hover let go.
 */
async function parkPointer(ctx) {
  const { page } = ctx
  const sb = await page.locator('.view-library .sidebar').boundingBox()
  if (sb) await page.mouse.move(sb.x + 2, sb.y + sb.height - 12)
  await page.waitForTimeout(250)
}

/** In the page: the brief's box and its picture's (and the frame's, drawn or empty), relative to the brief. */
function briefBox() {
  const b = document.querySelector('.view-library .brief')
  const pic = b?.querySelector('.bpic')
  const frame = pic?.querySelector('rect.frame, .bframe path')
  const br = b.getBoundingClientRect()
  const rel = (e) => {
    const x = e.getBoundingClientRect()
    return { x: x.left - br.left, y: x.top - br.top, w: x.width, h: x.height }
  }
  return {
    cls: b.className,
    h: br.height,
    pic: pic ? rel(pic) : null,
    frame: frame ? rel(frame) : null,
  }
}

/**
 * In the page: the brief's chart as ChartView's registry reports it (its drawn edge, its fit at that edge, whether it is
 * whole, the device scale and style) and the boxes that follow its edge: the drawing, the picture's box, the picture
 * column and its insets (above the box, to the caption, under the caption), the brief, the caption's gap under the box;
 * and what lies under the brief: the lower row's top, Coming up's entries shown and its note.
 */
function briefFit() {
  const b = document.querySelector('.view-library .brief')
  const regs = Object.values(window.__chartVerify?.charts ?? {}).filter((c) => c.chartId === 'home-brief')
  const reg = regs[0]
  const pic = b?.querySelector('.bpic')
  const r = (e) => e?.getBoundingClientRect()
  const px = (v) => (v === undefined ? null : Math.round(v * 1000) / 1000)
  const col = b?.querySelector('.bchart')
  const cs = col ? getComputedStyle(col) : null
  const lib = document.querySelector('.view-library .library')
  return {
    name: b?.querySelector('.bname')?.textContent ?? null,
    pt: cs ? parseFloat(cs.paddingTop) : null,
    gap: cs ? parseFloat(cs.rowGap) : null,
    pb: cs ? parseFloat(cs.paddingBottom) : null,
    capH: px(r(b?.querySelector('.bcap'))?.height),
    lowerTop: px(r(lib?.querySelector('.home-lower'))?.top),
    upShown: lib?.querySelectorAll('.act-list li.act:not(.up-x)').length ?? null,
    upNote: lib?.querySelector('.up-sec .act-h .h-note')?.textContent ?? null,
    n: regs.length,
    s: reg?.s ?? null,
    fit: reg?.fit ?? null,
    whole: reg?.whole ?? null,
    dpr: reg?.dpr ?? null,
    style: reg?.style ?? null,
    problems: reg?.problems ?? [],
    svgW: px(r(pic?.querySelector('svg.chart-svg'))?.width),
    picW: px(r(pic)?.width),
    picH: px(r(pic)?.height),
    colW: px(r(b?.querySelector('.bchart'))?.width),
    h: px(r(b)?.height),
    capGap: px(r(b?.querySelector('.bcap'))?.top - r(pic)?.bottom),
  }
}

/**
 * The Home steps measure a library of this step's two charts: a chart an earlier step saved and failed to delete (its
 * own step reports that failure) is closed and deleted from its row's menu first, and said here.
 */
async function dropLeftovers(ctx) {
  const { page } = ctx
  const names = (await page.locator('.view-library .chart-list .ci-name').allInnerTexts()).map((n) => n.trim())
  const extra = names.filter((n) => n !== INPUT.name && n !== CLEARED.name)
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  for (const name of extra) {
    const tab = tabs.getByRole('tab', { name, exact: true })
    if (await tab.count()) {
      await tab.locator('.tab-x').click()
      await tab.waitFor({ state: 'detached' })
    }
    const row = page.locator('.view-library .chart-list li', {
      has: page.locator('.ci-name', { hasText: name }),
    })
    await row.locator('.born').click({ button: 'right' })
    await page
      .getByRole('menu', { name: `Actions for ${name}` })
      .getByRole('menuitem', { name: 'Delete…' })
      .click()
    await page.getByRole('dialog', { name: 'Delete saved chart?' }).getByRole('button', { name: 'Delete', exact: true }).click()
    await row.waitFor({ state: 'detached' })
    console.log(`  note removed "${name}", left in the library by an earlier step`)
  }
}

/** In the page: the lanes' own audit, and every label clear of every diamond and every piece of the now line (by their boxes). */
function laneFacts() {
  const box = document.querySelector('.view-library .act-lanes')
  const svg = box?.querySelector('svg')
  if (!box || !svg) return null
  const hit = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
  const over = []
  for (const lane of svg.querySelectorAll('g.lane')) {
    const marks = [...lane.querySelectorAll('.mkg path')].map((p) => p.getBBox())
    for (const t of lane.querySelectorAll('text.ev-t')) {
      const tb = t.getBBox()
      if (marks.some((m) => hit(tb, m))) over.push(`${t.textContent} on a diamond`)
    }
  }
  // The now line, in its pieces (it breaks around an MD or AD label that crosses it): none on a label.
  const nows = [...svg.querySelectorAll('line.now')].map((l) => l.getBBox())
  for (const t of svg.querySelectorAll('text.ev-t')) if (nows.some((now) => hit(t.getBBox(), { ...now, x: now.x - 1, width: now.width + 2 }))) over.push(`${t.textContent} on the now line`)
  const sb = svg.getBoundingClientRect()
  const outside = [...svg.querySelectorAll('text')].filter((t) => {
    const r = t.getBoundingClientRect()
    return r.left < sb.left - 0.5 || r.right > sb.right + 0.5
  })
  return {
    lanes: Number(box.getAttribute('data-lanes')),
    keyOverrun: Number(box.getAttribute('data-key-overrun')),
    touching: box.getAttribute('data-touching'),
    over,
    outside: outside.map((t) => t.textContent),
    names: [...svg.querySelectorAll('text.lane-n')].map((t) =>
      [...t.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent)
        .join(''),
    ),
    labels: svg.querySelectorAll('text.ev-t').length,
    marks: svg.querySelectorAll('.mkg').length,
    svgW: sb.width,
    boxW: box.clientWidth,
  }
}

export async function run(ctx) {
  const { page, userData } = ctx
  const lib = page.locator('.view-library')
  const chartDir = join(userData, 'charts')
  const damaged = join(chartDir, `${DAMAGED_ID}.json`)

  let display0 = null
  await ctx.step('Home: the reference display (IAST, North Indian) at 1440 × 900, 100 %', async () => {
    await setWindow(ctx, 1440, 900, 1)
    display0 = await setDisplay(ctx, { mode: 'IAST', style: 'North' })
    await toOverview(ctx)
    const now = await displayNow(ctx)
    const st = await storedDisplay(page)
    ctx.check(
      now.mode === 'IAST' && now.style === 'North' && st.mode === 'IAST' && st.style === 'North',
      `the label language IAST and the North chart for Home's shots, shown and stored (were ${display0.mode}, ${display0.style}; stored ${display0.stored.mode}, ${display0.stored.style})`,
    )
    await ctx.home()
  })

  await ctx.step('save + reload from the library', async () => {
    await setWindow(ctx, 1440, 900, 1)
    await ctx.home()
    const item = page.locator('.chart-list .chart-item', {
      hasText: INPUT.name,
    })
    ctx.check((await item.count()) === 1, 'computed chart was saved to the library')
    // Encryption at rest (src/main/storage.ts): the file on disk is a Keychain-encrypted envelope, no clear-text data.
    const files = existsSync(chartDir) ? readdirSync(chartDir).filter((f) => f.endsWith('.json')) : []
    const texts = files.map((f) => readFileSync(join(chartDir, f), 'utf8'))
    ctx.check(texts.length > 0 && texts.every((t) => JSON.parse(t).jyotishEncrypted === 1), `saved chart files are encrypted envelopes (${texts.length} file(s))`)
    ctx.check(
      texts.every((t) => !t.includes(INPUT.name) && !t.includes('Chennai')),
      'saved chart files contain no clear-text name or place',
    )
    // Home's own New chart opens the birth form over Home; Cancel comes back.
    await lib.getByRole('button', { name: /^New chart/ }).click()
    await page.getByRole('dialog', { name: 'New chart' }).waitFor()
    await page.getByRole('button', { name: 'Cancel' }).click()
    await lib.waitFor()
    // A damaged file in the library folder (E1): it is reported, never hidden behind "No saved charts yet".
    writeFileSync(damaged, '{"jyotishEncrypted":1,"v":1,"garbage":true}\n')
    const errs0 = ctx.log.mainErr.length
    await page.reload()
    await page.waitForSelector('figure.chart[data-varga="D1"] svg')
    await ctx.home()
    const notice = lib.locator('section.lnotice')
    await notice.first().waitFor()
    const nt = (await notice.allInnerTexts()).join(' | ').replace(/\s+/g, ' ')
    ctx.check(
      (await notice.count()) === 1 &&
        /1 saved chart file can’t be read/.test(nt) &&
        /The file is damaged and can’t be decrypted\. Your other charts are listed as usual\./.test(nt) &&
        !/malformed|Damaged:/.test(nt),
      `a damaged file shows its notice in the user's words, once: "${nt.slice(0, 160)}"`,
    )
    ctx.check((await page.locator('.chart-list .chart-item', { hasText: INPUT.name }).count()) === 1, 'the readable chart stays listed beside the damaged file')
    ctx.check((await lib.getByText('No saved charts yet', { exact: false }).count()) === 0, '"No saved charts yet" does not show while chart files exist')
    const status = (await page.locator('.status-bar').innerText()).replace(/\s+/g, ' ')
    ctx.check(/1 unreadable/.test(status), `the status bar counts the unreadable file (${status.slice(0, 120)})`)
    await notice.getByRole('button', { name: /^Show the file/ }).click()
    const listed = await notice.locator('.ln-files li').allInnerTexts()
    ctx.check(
      listed.length === 2 && listed[0].trim() === `${DAMAGED_ID}.json` && /^In \S/.test(listed[1].trim()) && !(await notice.innerText()).includes('malformed'),
      `the notice lists the damaged file by its name alone, then its folder: ${listed.map((f) => `"${f.trim()}"`).join(', ')}`,
    )
    ctx.check(await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(true)))), 'the renderer stays responsive')
    await ctx.shot('library-damaged-file')
    await ctx.verifyNoDevStrings('library damaged-file notice')
    rmSync(damaged)
    // The damaged file's one [storage] line on main's stderr is this check's, consumed here (any other stays a failure).
    await page.waitForTimeout(200)
    const mine = (l) => l.includes(`[storage] skipping chart file ${DAMAGED_ID}.json: malformed encrypted file`)
    const extra = ctx.log.mainErr.slice(errs0).filter(mine)
    ctx.check(extra.length === 1, `main reported the damaged file once on stderr (${extra.length} line(s))`)
    ctx.log.mainErr = ctx.log.mainErr.filter((l, i) => i < errs0 || !mine(l))
    // Reopen the saved chart from the library on Home.
    await page.locator('.chart-list .chart-item', { hasText: INPUT.name }).click()
    await page.locator('.chart-header .chart-name', { hasText: INPUT.name }).waitFor()
    await page.waitForSelector('figure.chart[data-varga="D1"] svg')
    await ctx.shot('reloaded-from-library')
    await ctx.home()
    ctx.check((await page.locator('.chart-list li.active .ci-name').textContent()) === INPUT.name, 'the library marks the reloaded chart active')
    await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: INPUT.name, exact: true }).click()
    await page.locator('.chart-header .chart-name', { hasText: INPUT.name }).waitFor()
    await ctx.verifyCharts('reloaded chart')
    await ctx.verifyTable('reloaded table')
    // verifyTable reads the table in English: the reference IAST goes back (stored, so the shots after a reload keep it).
    await ctx.setMode('IAST')
    await waitStored(page, { mode: 'IAST' })
    await ctx.verifyNoDevStrings('reloaded chart')
  })

  await ctx.step('edit -> Clear -> new person keeps the edited chart', async () => {
    await setWindow(ctx, 1440, 900, 1)
    const before = await page.evaluate(async () => (await window.jyotish.listCharts()).value?.length ?? 0)
    await page.getByRole('button', { name: 'Edit birth data' }).click()
    await page.getByRole('dialog', { name: 'Edit birth data' }).waitFor()
    ctx.check((await page.locator('#bf-name').inputValue()) === INPUT.name, `edit form opens with "${INPUT.name}"`)
    await page.getByRole('button', { name: 'Clear', exact: true }).click()
    await page.getByRole('dialog', { name: 'New chart' }).waitFor()
    ctx.check((await page.locator('#bf-name').inputValue()) === '' && (await page.locator('#bf-date').inputValue()) === '', 'Clear while editing opens an empty New chart form')
    ctx.check((await page.locator('#bf-place-input').inputValue()) === '', 'Clear while editing empties the place search')
    await page.locator('#bf-name').fill(CLEARED.name)
    const place = page.locator('#bf-place-input')
    await place.click()
    await place.pressSequentially('Ujjain', { delay: 30 })
    const opt = page.getByRole('option').filter({ hasText: 'Ujjain' }).first()
    await opt.waitFor()
    await opt.click()
    await page.locator('#bf-date').fill(CLEARED.date)
    await page.locator('#bf-time').fill(CLEARED.time)
    await page.getByRole('button', { name: /^Create chart/ }).click()
    await page.locator('.chart-header .chart-name', { hasText: CLEARED.name }).waitFor()
    const saved = await page.evaluate(async () => {
      const r = await window.jyotish.listCharts()
      if (!r.ok) throw new Error(r.error.message)
      const out = []
      for (const c of r.value) {
        const f = await window.jyotish.loadChart(c.id)
        if (!f.ok) throw new Error(f.error.message)
        const d = f.value.input.dateTime
        out.push({
          name: c.name,
          date: `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`,
        })
      }
      return out
    })
    ctx.check(saved.length === before + 1, `the library holds one chart more after Edit -> Clear -> Create (${before} then ${saved.length}: ${JSON.stringify(saved)})`)
    ctx.check(
      saved.some((c) => c.name === INPUT.name && c.date === INPUT.date),
      `the edited chart "${INPUT.name}" (${INPUT.date}) is unchanged`,
    )
    ctx.check(
      saved.some((c) => c.name === CLEARED.name && c.date === CLEARED.date),
      `the new person "${CLEARED.name}" is a separate chart`,
    )
    await ctx.home()
    const listed = await page.locator('.chart-list .ci-name').allInnerTexts()
    ctx.check(listed.length === saved.length && listed.includes(INPUT.name) && listed.includes(CLEARED.name), `the library lists every saved chart, both of these among them (${listed.join(', ')})`)
    ctx.check((await lib.locator('section.lnotice').count()) === 0, 'the damaged-file notice is gone once the file is (the library refreshed on Create)')
    // The meta line under the name: the place (and tags, notes) on ONE line, cut with an ellipsis, the whole in its title.
    const metas = await page.locator('.chart-list .ci-meta').evaluateAll((els) =>
      els.map((e) => {
        const cs = getComputedStyle(e)
        return {
          text: e.textContent ?? '',
          title: e.getAttribute('title') ?? '',
          lines: Math.round(e.getBoundingClientRect().height / parseFloat(cs.lineHeight)),
          cut: cs.whiteSpace === 'nowrap' && cs.textOverflow === 'ellipsis' && cs.overflowX !== 'visible',
        }
      }),
    )
    ctx.check(
      metas.length >= 2 && metas.every((m) => m.lines === 1 && m.cut && m.title === m.text) && metas.some((m) => /^Chennai\b/.test(m.text)) && metas.some((m) => /^Ujjain\b/.test(m.text)),
      `library rows: the place on one line, cut with an ellipsis, the whole in the title: ${metas.map((m) => `"${m.text}" (${m.lines} line${m.lines === 1 ? '' : 's'}${m.cut ? '' : ', NOT cut'})`).join(', ')}`,
    )
    const born = await page.locator('.chart-list li', { hasText: INPUT.name }).locator('.born').innerText()
    ctx.check(/1980/.test(born) && /0?6:45/.test(born) && /UTC\+05:30/.test(born), `the born column shows the date, local time and offset (${born.replace(/\s+/g, ' ')})`)
    await ctx.verifyNoClipping('library')
    await ctx.shot('edit-clear-new-chart')
  })

  await ctx.step('Home: rows, prep brief, Daśā activity, Coming up', async () => {
    await setWindow(ctx, 1440, 900)
    await dropLeftovers(ctx)
    await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
    // D24: each row's MD › AD is the engine tree's running pair (start ≤ now < end).
    const expect = await page.evaluate(async (name) => {
      const api = window.jyotish
      const s = await api.getSettings()
      const list = (await api.listCharts()).value
      const id = list.find((c) => c.name === name).id
      const file = (await api.loadChart(id)).value
      const r = await api.computeChart({
        input: file.input,
        settings: s.value.calc,
      })
      if (!r.ok) throw new Error(r.error.message)
      const now = Date.now() / 86_400_000 + 2440587.5
      const md = r.value.dashas.vimshottari.periods.find((p) => p.startJdUt <= now && now < p.endJdUt)
      const ad = md.children.find((p) => p.startJdUt <= now && now < p.endJdUt)
      return { md: String(md.key), ad: String(ad.key) }
    }, INPUT.name)
    const row = page.locator('.chart-list li', { hasText: INPUT.name })
    const path = (await row.locator('.dpath b').allInnerTexts()).map((t) => t.trim())
    ctx.check(path[0] === expect.md && path[1] === expect.ad, `the row's Daśā now is the engine's ${expect.md} › ${expect.ad} (${path.join(' › ')})`)
    // The AD's end in the countdown's word (U7b final check: `AD to <date>` against `until` everywhere else on Home).
    const until = (await row.locator('.das').innerText()).replace(/\s+/g, ' ')
    ctx.check(/\bAD until \d{4}-\d{2}-\d{2}\b/.test(until) && !/\b(?:AD|MD) to\b/.test(until), `the row's Daśā now says "AD until <date>": "${until}"`)
    // Select the Chennai row from its date cell (the name opens the chart; the rest of the row selects).
    await row.locator('.born').click()
    await page.locator('#brief-h', { hasText: INPUT.name }).waitFor()
    ctx.check((await row.getAttribute('class')).includes('selected'), 'clicking the row outside its name selects it for the prep brief')
    await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
    const brief = lib.locator('section.brief')
    const lines = await brief.locator('.bline:not(.nx)').evaluateAll((els) =>
      els.map((e) => ({
        tag: e.querySelector('.tag')?.textContent,
        key: e.querySelector('b')?.textContent,
        meter: e.querySelector('[role="meter"]')?.getAttribute('aria-valuenow'),
      })),
    )
    ctx.check(
      lines.length === 3 && lines.map((l) => l.tag).join() === 'MD,AD,PD' && lines[0].key === expect.md && lines[1].key === expect.ad && lines.every((l) => l.meter !== null && l.meter !== undefined),
      `the brief's Viṃśottarī now: ${lines.map((l) => `${l.tag} ${l.key} ${l.meter}%`).join(', ')}`,
    )
    // The time left and the countdowns are the Daśā view's own strings (U7b cohesion fixes: Home wrote `6 y 4 mo 14 d
    // left` and `in 1 mo 10 d` where the Daśā view says `6y 4m 14d` and `in 41 d` for the same instants; the previous
    // check here asked for Home's own `y · mo · d`). Checked against the calendar from today's date in the charts' zone
    // (both e2e charts are cast in Asia/Kolkata), not by their form alone; the exact countdown in the title.
    const days0 = todayIn('Asia/Kolkata')
    const lefts = await brief.locator('.bline:not(.nx)').evaluateAll((els) =>
      els.map((e) => ({ date: e.querySelector('.num.t1')?.textContent?.trim() ?? '', text: e.querySelector('.num.t3')?.textContent?.trim() ?? '', title: e.querySelector('.num.t3')?.getAttribute('title') ?? '' })),
    )
    const next = await brief.locator('.bline.nx').evaluateAll((els) =>
      els.map((e) => ({ all: e.innerText.replace(/\s+/g, ' ').trim(), date: e.querySelector('.num.t1')?.textContent?.trim() ?? '', text: e.querySelector('.num.t3')?.textContent?.trim() ?? '', title: e.querySelector('.num.t3')?.getAttribute('title') ?? '' })),
    )
    const days = [days0, todayIn('Asia/Kolkata')]
    ctx.check(
      lefts.length === 3 && lefts.every((l) => isFor(leftFor, days, l.date, l.text, l.title) && /^\d+d \d+h \d\dm \d\ds from now$/.test(l.title)),
      `the brief's time left as the Daśā view's Remaining writes it (from ${days0}): ${lefts.map((l) => `${l.date} "${l.text}" (${l.title})`).join(', ')}`,
    )
    ctx.check(
      next.length === 2 && next.every((x) => isFor(countdownFor, days, x.date, x.text, x.title)) && !/^PD/.test(next[1].all),
      `next changes, counted down as the Daśā view's Next changes count (from ${days0}): ${next.map((x) => x.all).join(' | ')}`,
    )
    await ctx.verifyCharts('home prep brief')
    const lanes = await page.evaluate(laneFacts)
    ctx.check(
      lanes !== null && lanes.lanes === 2 && lanes.keyOverrun === 0 && lanes.touching === '' && lanes.over.length === 0 && lanes.outside.length === 0 && lanes.marks > 0 && lanes.labels > 0,
      `Daśā activity: ${lanes?.lanes} lanes (${lanes?.names.join(', ')}), ${lanes?.marks} markers, ${lanes?.labels} labels; key overrun ${lanes?.keyOverrun}; touching "${lanes?.touching}"; on marks: ${lanes?.over.join(', ') || 'none'}; outside: ${lanes?.outside.join(', ') || 'none'}`,
    )
    const up = await lib.locator('.act-list li.act:not(.up-x)').allInnerTexts()
    ctx.check(up.length === 3 && up.every((t) => /\bin \d/.test(t)), `Coming up: ${up.map((t) => t.replace(/\s+/g, ' ')).join(' | ')}`)
    const cols = await page.evaluate(upColumns)
    ctx.check(
      cols.n === 3 && cols.dateSpread <= 0.5 && cols.cdSpread <= 0.5 && cols.apart && cols.tnum,
      `Coming up in columns: the dates start on one line (spread ${cols.dateSpread.toFixed(1)} px), the countdowns end on one (${cols.cdSpread.toFixed(1)} px), apart, tabular figures`,
    )
    // As the Daśā view counts down (U7b cohesion fixes; the previous check asked for Home's own `in 1 mo 10 d`).
    ctx.check(
      cols.dates.every((d, i) => isFor(countdownFor, [days0, todayIn('Asia/Kolkata')], d, cols.texts[i], cols.exact[i])),
      `Coming up counts down as the Daśā view does (from ${days0}): ${cols.dates.map((d, i) => `${d} ${cols.texts[i]}`).join(', ')}`,
    )
    await verifyHomeStrings(ctx, 'Home')
    await ctx.verifyNoDevStrings('home')
    await ctx.verifyFonts('home')
    await ctx.verifyTypeAudit('home')
    await ctx.verifyTabularNums('home')
    await ctx.verifyIast('home')
    // A saved chart open in no tab is computed by Home itself (through the bridge, its sensitivity analysis off) and
    // reads as it did when borrowed from its tab; reopened from its row it comes back as the second tab.
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const tabNames = () => tabs.getByRole('tab').evaluateAll((ts) => ts.map((t) => t.getAttribute('aria-label')))
    const cleared = lib.locator('.chart-list li', { hasText: CLEARED.name })
    const cells = () =>
      cleared.evaluate((li) => ({
        lm: li.querySelector('.lm')?.textContent ?? '',
        das: li.querySelector('.das .dline')?.textContent ?? '',
        err: li.querySelector('.lerr')?.textContent ?? '',
      }))
    const fromTab = await cells()
    await tabs.getByRole('tab', { name: CLEARED.name, exact: true }).locator('.tab-x').click()
    await tabs.getByRole('tab', { name: CLEARED.name, exact: true }).waitFor({ state: 'detached' })
    // Until it has come (or failed): the row's PD comes after its chart, from the daśā cache.
    await page
      .waitForFunction(
        ({ name, want }) => {
          const li = [...document.querySelectorAll('.view-library .chart-list li')].find((r) => r.querySelector('.ci-name')?.textContent === name)
          return (
            !!li && (!!li.querySelector('.lerr') || (li.querySelector('.das .dline')?.textContent === want.das && li.querySelector('.lm')?.textContent === want.lm && !!li.querySelector('.orb-c svg')))
          )
        },
        { name: CLEARED.name, want: fromTab },
        { timeout: 30_000 },
      )
      .catch(() => undefined)
    const ownOnHome = await cells()
    ctx.check(
      ownOnHome.err === '' && fromTab.lm !== '' && ownOnHome.lm === fromTab.lm && ownOnHome.das === fromTab.das,
      `a saved chart open in no tab computes on Home: "${ownOnHome.lm}", "${ownOnHome.das}"${ownOnHome.err ? ` (${ownOnHome.err})` : ''} (from its tab: "${fromTab.lm}", "${fromTab.das}")`,
    )
    await cleared.locator('.chart-item').click()
    await page.locator('.chart-header .chart-name', { hasText: CLEARED.name }).waitFor()
    const reopened = (await tabNames()).join(' | ')
    // Reopened, it comes back as a new tab after the ones still open (the boot's sample may still be one of them).
    const open = await tabNames()
    ctx.check(
      open[0] === 'Home' && open.at(-1) === CLEARED.name && open.at(-2) === INPUT.name && open.filter((n) => n === CLEARED.name).length === 1,
      `reopened from the library as a new tab after the open ones: ${reopened}`,
    )
    await ctx.home()
    await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
  })

  await ctx.step('Home: search, keys, pin', async () => {
    await setWindow(ctx, 1440, 900, 1)
    const search = lib.getByRole('searchbox', { name: 'Search the library' })
    await search.fill('ujjain')
    await page.waitForFunction(() => document.querySelectorAll('.view-library .chart-list li').length === 1)
    ctx.check(
      (await lib.locator('.chart-list li .ci-name').innerText()) === CLEARED.name && /1 of 2 charts/.test(await lib.locator('.lib-top .count').innerText()),
      'searching "ujjain" lists the Ujjain chart, "1 of 2 charts"',
    )
    await search.press('Escape')
    await page.waitForFunction(() => document.querySelectorAll('.view-library .chart-list li').length === 2)
    ctx.check((await search.inputValue()) === '', 'Esc clears the search')
    const md = (await lib.locator('.chart-list li', { hasText: INPUT.name }).locator('.dpath b').first().innerText()).trim().toLowerCase()
    await search.fill(`md:${md}`)
    await page.waitForTimeout(150)
    const hits = await lib.locator('.chart-list li .ci-name').allInnerTexts()
    ctx.check(hits.includes(INPUT.name), `filter md:${md} keeps ${INPUT.name} (${hits.join(', ')})`)
    await search.fill('md:zz')
    await lib.locator('.lib-none').waitFor()
    ctx.check(/No chart matches/.test(await lib.locator('.lib-none').innerText()), 'a filter nothing matches says so, with a way back')
    await checkNone(ctx, 'a search that matches nothing', /No chart matches “md:zz”/g)
    await noToasts(page)
    await ctx.shot('home-no-match')
    await lib.locator('.lib-none').getByRole('button', { name: 'Clear the search' }).click()
    await page.waitForFunction(() => document.querySelectorAll('.view-library .chart-list li').length === 2)
    // Keys: one Tab stop on the selected row; ↓ ↑ move the selection and focus with it; ↑ at the top goes to the search.
    const first = lib.locator('.chart-list li').first()
    await first.locator('.born').click()
    await first.locator('.chart-item').focus()
    await page.keyboard.press('ArrowDown')
    const sel1 = await page.evaluate(() => ({
      sel: document.querySelector('.view-library .chart-list li.selected')?.getAttribute('data-id'),
      foc: document.activeElement?.closest('li')?.getAttribute('data-id'),
      idx: [...document.querySelectorAll('.view-library .chart-list li')].findIndex((l) => l.classList.contains('selected')),
    }))
    ctx.check(sel1.idx === 1 && sel1.sel === sel1.foc, `↓ selects the next row and focus follows (row ${sel1.idx + 1})`)
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowUp')
    ctx.check(await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Search the library'), '↑ at the top row moves to the search field')
    ctx.check((await lib.locator('.chart-list .chart-item[tabindex="0"]').count()) === 1, 'the rows hold one Tab stop')
    // A key that leaves the selection where it is leaves focus there and nothing pending: Home on the first row, then
    // the search takes every keystroke; ↓ on the last row, then ⇧F10 puts focus in the menu, and Esc closes it again.
    const active = () =>
      page.evaluate(() => {
        const a = document.activeElement
        const li = a?.closest('.view-library .chart-list li')
        return {
          row: li?.querySelector('.ci-name')?.textContent ?? null,
          rowItem: !!a?.classList.contains('chart-item') && !!li?.classList.contains('selected'),
          label: a?.getAttribute('aria-label') ?? null,
          text: (a?.textContent ?? '').trim(),
          role: a?.getAttribute('role') ?? null,
          inMenu: !!a?.closest('[role="menu"]'),
          tag: a?.tagName ?? '',
        }
      })
    await first.locator('.born').click()
    await first.locator('.chart-item').focus()
    await page.keyboard.press('Home')
    await search.click()
    await page.keyboard.type('ch')
    await page.waitForTimeout(200)
    const typed = await active()
    const typedValue = await search.inputValue()
    ctx.check(
      typed.label === 'Search the library' && typedValue === 'ch',
      `Home on the first row, then typing "ch" in the search: every key reaches the search ("${typedValue}", focus ${typed.label ?? typed.tag})`,
    )
    await search.press('Escape')
    await page.waitForFunction(() => document.querySelectorAll('.view-library .chart-list li').length === 2)
    const lastRow = lib.locator('.chart-list li').last()
    const lastName = (await lastRow.locator('.ci-name').innerText()).trim()
    await lastRow.locator('.born').click()
    await lastRow.locator('.chart-item').focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Shift+F10')
    const kmenu = page.getByRole('menu', { name: `Actions for ${lastName}` })
    await kmenu.waitFor()
    await page.waitForTimeout(100)
    const inMenu = await active()
    await page.keyboard.press('Escape')
    await kmenu.waitFor({ state: 'detached', timeout: 3_000 }).catch(() => undefined)
    const backTo = await active()
    ctx.check(
      inMenu.inMenu && inMenu.role === 'menuitem' && (await kmenu.count()) === 0 && backTo.row === lastName && backTo.rowItem,
      `↓ on the last row, then ⇧F10: focus is in the menu (${inMenu.role} "${inMenu.text}"), and Esc closes it, back to the row (${backTo.row})`,
    )
    // Pin both charts from their rows' menus (focus comes back to the row); the Pinned view lists them.
    for (const name of [CLEARED.name, INPUT.name]) {
      const row = lib.locator('.chart-list li', { hasText: name })
      await row.locator('.lm').click({ button: 'right' })
      const menu = page.getByRole('menu', { name: `Actions for ${name}` })
      await menu.waitFor()
      if (name === CLEARED.name) ctx.check((await menu.getByRole('menuitem').allInnerTexts()).join(',') === 'Show chart,Pin,Delete…', 'the row menu: Show chart, Pin, Delete…')
      await menu.getByRole('menuitem', { name: 'Pin' }).click()
      await menu.waitFor({ state: 'detached' })
      const f = await active()
      ctx.check(f.row === name && f.rowItem, `Pin from the menu: focus back on the row (${f.row ?? f.tag})`)
    }
    const nav = page.getByRole('navigation', { name: 'Library views' })
    await nav.getByRole('button', { name: /^Pinned/ }).click()
    await page.waitForFunction(() => document.querySelectorAll('.view-library .chart-list li').length === 2)
    ctx.check((await nav.getByRole('button', { name: /^Pinned/ }).innerText()).includes('2'), 'Pinned lists the two pinned charts, count 2')
    // Unpinned in the Pinned view the row leaves the list: from the palette, focus moves to the remaining row ...
    await lib.locator('.chart-list li', { hasText: INPUT.name }).locator('.born').click()
    await ctx.palette('Unpin', `Unpin ${INPUT.name}`)
    await page.waitForFunction(() => document.querySelectorAll('.view-library .chart-list li').length === 1)
    await page.waitForTimeout(150)
    const f1 = await active()
    ctx.check(f1.row === CLEARED.name && f1.rowItem, `Unpin ${INPUT.name} from the palette in the Pinned view: the selection and focus move to the next row (${f1.row ?? f1.tag})`)
    // ... and from the keyboard menu (⇧F10, ↓, Return) on the last one, to Show all charts, never to the page.
    await page.keyboard.press('Shift+F10')
    const menu = page.getByRole('menu', {
      name: `Actions for ${CLEARED.name}`,
    })
    await menu.waitFor()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await lib.locator('.lib-none').waitFor()
    await page.waitForTimeout(150)
    const f2 = await active()
    ctx.check(
      /No pinned charts/.test(await lib.locator('.lib-none').innerText()) && f2.text === 'Show all charts' && f2.tag === 'BUTTON',
      `unpinned from the keyboard menu (⇧F10): Pinned is empty, says how to pin, and focus is on "${f2.text || f2.tag}"`,
    )
    await checkNone(ctx, 'the Pinned view with no pinned chart', /No pinned charts/g)
    await noToasts(page)
    await ctx.shot('home-no-pinned')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.querySelectorAll('.view-library .chart-list li').length === 2)
    await page.waitForTimeout(150)
    const f3 = await active()
    ctx.check(f3.rowItem && f3.row === CLEARED.name, `Show all charts (Return): All charts, focus on the selected row (${f3.row ?? f3.tag})`)
    await lib.locator('.chart-list li', { hasText: INPUT.name }).locator('.born').click()
  })

  await ctx.step('Home: 1440 / 1280, light and dark', async () => {
    const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
    // The references are 1440 × 900 and 1280 × 900 (light and dark); 1280 × 800, the shortest compact window, scrolls the
    // library column (light only). Toasts of earlier steps are let go first, so the Today column is whole.
    await page
      .locator('.toasts .toast')
      .first()
      .waitFor({ state: 'detached', timeout: 15_000 })
      .catch(() => undefined)
    for (const [w, h, themes] of [
      [1440, 900, ['parchment-light', 'parchment-dark']],
      [1280, 900, ['parchment-light', 'parchment-dark']],
      [1280, 800, ['parchment-light']],
    ]) {
      await setWindow(ctx, w, h)
      for (const theme of themes) {
        await ctx.setTheme(theme)
        // These checks are about w × h at 100 %. A theme switch has brought back a zoom an earlier step left behind
        // (seen: the 1440 dark shot laid out at 960 CSS px, 150 %, after the help step threw, while Electron reported
        // 100 %), so the window is set to w × h at 100 % again, and the log says when it was not.
        const vw = await page.evaluate(() => innerWidth)
        if (Math.abs(vw - w) >= 1.5) console.log(`  note: after the theme switch the page was ${vw} CSS px wide in a ${w} px window; set back to 100 %`)
        await setWindow(ctx, w, h)
        await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
        await page.waitForTimeout(300)
        await noToasts(page)
        await lanesInShot(ctx, `Home ${w} × ${h} ${theme}`)
        await ctx.shot(`home-${w}x${h}-${theme.replace('parchment-', '')}`)
      }
      // INT-R f3: the zoom came back after the dark shot's setWindow had checked the size, and this size's checks read a
      // page laid out at 960 CSS px (tab names and the search field cut). The checks are about w × h at 100 %.
      const vw2 = await page.evaluate(() => innerWidth)
      if (Math.abs(vw2 - w) >= 1.5) {
        console.log(`  note: before the ${w} × ${h} checks the page was ${vw2} CSS px wide; set back to 100 %`)
        await setWindow(ctx, w, h)
        await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
      }
      const lanes = await page.evaluate(laneFacts)
      ctx.check(
        lanes !== null && lanes.keyOverrun === 0 && lanes.touching === '' && lanes.over.length === 0 && lanes.outside.length === 0,
        `Home ${w} × ${h}: lanes key inside the panel, no touching markers, no label on a mark, the now line or outside${lanes?.over.length ? `: ${lanes.over.join('; ')}` : ''}${lanes?.outside.length ? `; outside: ${lanes.outside.join(', ')}` : ''}`,
      )
      // Two charts: the list does not scroll, keeps no scrollbar gutter, and the selection runs to the table's edge.
      const al = await page.evaluate(headAlign)
      ctx.check(
        !al.scrolls && al.gutter === 0 && al.selPainted && al.selGap !== null && Math.abs(al.selGap) <= 0.5 && al.off.length === 0,
        `Home ${w} × ${h}: the list (${al.scrolls ? 'scrolling' : 'not scrolling'}) keeps no gutter (${al.gutter} px); the selected row's highlight reaches the table's right edge (gap ${al.selGap?.toFixed(1)} px); every heading over its cells${al.off.length ? `: ${al.off.join('; ')}` : ''}`,
      )
      const b = await page.evaluate(budgetFacts)
      const sc = await page.evaluate(scrollers)
      ctx.check(
        !b.colScrolls && b.upInView && sc.length === 0,
        `Home ${w} × ${h}: the column does not scroll, Coming up ends in view (${b.upBottom} ≤ ${b.colBottom}), nothing scrolls${sc.length ? ` (${sc.join(', ')})` : ''}`,
      )
      await checkLower(ctx, `Home ${w} × ${h}`)
      await ctx.verifyNoOverflow(`Home ${w} × ${h}`)
      await ctx.verifyNoClipping(`Home ${w} × ${h}`)
      await ctx.verifyHitTargets(`Home ${w} × ${h}`)
    }
    await ctx.setTheme(theme0)
    await setWindow(ctx, 1440, 900)
  })

  // Added (INT-R cohesion): on Home the status bar read `Ayanāṃśa Lahiri` with no value and dropped the daśā year, so
  // its items changed by screen and the bare name read as cut short. Away from a chart it states the profile's values:
  // today's ayanāṃśa (the engine's, for noon of today's date) and the profile's daśā year.
  await ctx.step('Home: the status bar states today’s ayanāṃśa with its value and the profile’s daśā year', async () => {
    await setWindow(ctx, 1440, 900, 1)
    await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
    await page.waitForFunction(() => !!document.querySelector('.status-bar .st[data-st="ayanamsa"]'), null, { timeout: 15_000 }).catch(() => undefined)
    const st = await page.evaluate(async () => {
      // the item as drawn: its words for assistive technology (`23 degrees 26 minutes …`) are not on the screen
      const drawn = (el) => {
        const out = []
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        for (let t = w.nextNode(); t; t = w.nextNode()) if (!t.parentElement?.closest('.visually-hidden')) out.push(t.textContent)
        return out.join('').replace(/\s+/g, ' ').trim()
      }
      const item = (k) => {
        const el = document.querySelector(`.status-bar .st[data-st="${k}"]`)
        return el ? { text: drawn(el), title: el.getAttribute('title') ?? '' } : null
      }
      // Updated (INT-R q1): the bar asked for noon of this computer's date (PST, the 8th) and its tooltip said `Ayanāṃśa
      // today, 2026-12-08 at noon` beside the Today panel's Wednesday 9 December at Ujjain (IST). It asks for noon of
      // the Today panel's date at the panel's place, on that place's clock, and its tooltip names the clock and the
      // place. The date, the clock and the place are read here from the panel; the instant from the offset the tooltip
      // states, checked against the home place's zone when one is set; the value from the engine at that instant.
      const all = await window.jyotish.getSettings()
      const settings = all.value.calc
      const home = all.value.display.home.place
      const ay0 = item('ayanamsa')
      const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
      const m = /^Ayanāṃśa today, (\d{4})-(\d{2})-(\d{2}) 12:00 (?:([A-Z]{2,5}) \()?UTC([+−])(\d{2}):(\d{2})\)? at (.+), (true \(with nutation\)|mean)$/.exec(ay0?.title ?? '')
      const today = document.querySelector('.today')
      const panel = {
        date: today?.querySelector('.date')?.textContent.trim() ?? null,
        note: today?.querySelector('.hday')?.textContent.trim() ?? null,
        // the place's own text, without the line's `·` separator before it (aria-hidden)
        place: (() => {
          const el = today?.querySelector('.vara .place')
          if (!el) return null
          const c = el.cloneNode(true)
          for (const x of c.querySelectorAll('[aria-hidden="true"]')) x.remove()
          return c.textContent.replace(/\s+/g, ' ').trim()
        })(),
      }
      let r = null
      let said = null
      let zoneOk = null
      if (m) {
        const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
        const off = (m[5] === '+' ? 1 : -1) * (Number(m[6]) * 60 + Number(m[7]))
        const noon = new Date(Date.UTC(y, mo - 1, d, 12, 0, 0) - off * 60_000)
        said = { date: `${d} ${MONTHS[mo - 1]}`, year: y, place: m[8], abbr: m[4] ?? null, off }
        if (home) {
          // the offset the home place's zone has at that noon (Intl, `longOffset`: `GMT+05:30`)
          const g = /^GMT(?:([+\-\u2212])(\d{2}):(\d{2}))?$/.exec(new Intl.DateTimeFormat('en-US', { timeZone: home.tz, timeZoneName: 'longOffset' }).formatToParts(noon).find((p) => p.type === 'timeZoneName')?.value ?? '')
          zoneOk = !!g && (g[1] ? (g[1] === '+' ? 1 : -1) * (Number(g[2]) * 60 + Number(g[3])) : 0) === off && home.name === m[8]
        }
        r = await window.jyotish.computeChart({
          input: {
            name: 'Today',
            dateTime: { year: noon.getUTCFullYear(), month: noon.getUTCMonth() + 1, day: noon.getUTCDate(), hour: noon.getUTCHours(), minute: noon.getUTCMinutes(), second: 0 },
            place: { name: 'UTC', lat: 0, lon: 0, elevation: 0, tz: 'UTC' },
            timeMode: 'fixedOffset',
            fixedOffsetMinutes: 0,
            offsetChoice: null,
          },
          settings,
          opts: { sensitivity: false },
        })
      }
      const deg = r?.ok ? r.value.ayanamsa.displayDeg : null
      // degMinSec, truncated as the app's angles are (shared/format.ts `splitAbsolute`, step by step)
      const dms = (x) => {
        const d = Math.trunc(x)
        const m = Math.trunc((x - d) * 60)
        const s = Math.trunc((x - d - m / 60) * 3600)
        return `${d}°${String(m).padStart(2, '0')}′${String(s).padStart(2, '0')}″`
      }
      const defaults = (await window.jyotish.getDefaultSettings()).value.calc
      const same = (a, b) => (a && b && typeof a === 'object' && typeof b === 'object' ? Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => same(a[k], b[k])) : a === b)
      const kind = settings.core.ayanamsa.display === 'true' ? 'true' : 'mean'
      // The panel's civil date: its heading's, or before sunrise (the heading then names the Hindu day before) its note's.
      const civil = panel.note !== null ? (/^Before sunrise on (\d{1,2} [A-Z][a-z]+)/.exec(panel.note)?.[1] ?? null) : (/^\w+, (\d{1,2} [A-Z][a-z]+) \d{4}$/.exec(panel.date ?? '')?.[1] ?? null)
      return {
        ay: item('ayanamsa'),
        dasha: item('dasha'),
        profile: item('profile'),
        want: deg === null ? null : dms(deg),
        kind,
        said,
        panel,
        civil,
        zoneOk,
        home: home ? `${home.name} (${home.tz})` : null,
        kindOk: !!m && m[9] === (kind === 'true' ? 'true (with nutation)' : 'mean'),
        year: settings.dasha.dasha.yearLength,
        custom: !same(settings, defaults),
      }
    })
    ctx.check(
      !!st.ay && !!st.want && new RegExp(`^Ayanāṃśa \\S+ ${st.want} ${st.kind}$`).test(st.ay.text) && st.kindOk && st.zoneOk !== false,
      `Home: the status bar's ayanāṃśa is today's from the engine at the instant its tooltip names, with its value (“${st.ay?.text}”, tooltip “${st.ay?.title}”; engine ${st.want} ${st.kind}${st.home ? `; the home place ${st.home} ${st.zoneOk ? 'has that offset at that noon' : 'HAS ANOTHER OFFSET OR NAME'}` : '; no home place: the chart shown last'})`,
    )
    // Added (INT-R q1): one "today" on Home. The tooltip names the Today panel's civil date and place.
    ctx.check(
      !!st.said && st.civil !== null && st.said.date === st.civil && st.said.place === st.panel.place,
      `Home: the ayanāṃśa's tooltip names the Today panel's date and place (tooltip ${st.said ? `${st.said.date} ${st.said.year} at ${st.said.place}, ${st.said.abbr ?? ''} UTC offset ${st.said.off} min` : 'unparsed'}; panel “${st.panel.date}”${st.panel.note ? `, “${st.panel.note}”` : ''} at ${st.panel.place})`,
    )
    ctx.check(
      st.year === 'sidereal' ? st.dasha?.text === 'Daśā year 365.256363 d sidereal' : /^Daśā year \S/.test(st.dasha?.text ?? ''),
      `Home: the status bar states the profile's daśā year (“${st.dasha?.text}”, setting ${st.year})`,
    )
    ctx.check(
      st.profile?.text === `Profile ${st.custom ? 'Custom' : 'Default'} calculation`,
      `Home: the profile names the app's own calculation (“${st.profile?.text}”; settings ${st.custom ? 'differ from' : 'equal'} the defaults)`,
    )
    await ctx.shot('home-status-bar', page.locator('.status-bar'))
  })

  // W2A (U7b; converge-2, U2 item 3): the brief is a picture with no grid to double in. Where its D1 is not whole at the
  // tile floor 202 (ChartView `onFit` false: at DPR 1 the e2e chart's East D1 folds Ma and Sa into a "+2" chip at 202
  // and 204, U2 probe D-brief-q4), it is drawn at the first rung of BRIEF_EDGES where it is whole, its picture column as
  // wide as its box. The e2e window is DPR 2, where that chart is whole at 202 (the North brief checked above): DPR 1 is
  // emulated over CDP at the same CSS size, so the grown path runs in the real app.
  // U7b f2 (QA major): the grown brief was 264 + what the drawing grew, and at 1440 × 900 and 1280 × 900 (no slack in
  // the column) selecting it trimmed Coming up from three changes to two and moved the lower row down. The brief is one
  // height for every XS picture now (the picture column's insets give the room: model/library `briefColumn`), so the
  // lower row's top and Coming up are checked against the brief of the other chart, at the floor, in the same window.
  await ctx.step('Home: a brief D1 not whole at the 202 floor is drawn at a larger edge, every graha whole, nothing under the brief moved (East, DPR 1)', async () => {
    await setWindow(ctx, 1440, 900, 1)
    await setDisplay(ctx, { style: 'East' })
    /** Select a row for the brief (its date cell: selects, does not open) and wait for its brief at DPR `dpr`. */
    const select = async (name, dpr) => {
      await page.locator('.chart-list li', { hasText: name }).locator('.born').click()
      await page.locator('#brief-h', { hasText: name }).waitFor()
      await page.waitForFunction((d) => Object.values(window.__chartVerify?.charts ?? {}).some((c) => c.chartId === 'home-brief' && c.dpr === d), dpr, { timeout: 10_000 })
      await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
      await page.waitForTimeout(300)
      return page.evaluate(briefFit)
    }
    await select(INPUT.name, 2)
    const cdp = await page.context().newCDPSession(page)
    try {
      for (const [w, h] of [
        [1440, 900],
        [1280, 900],
      ]) {
        await setWindow(ctx, w, h, 1)
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
        await page.waitForFunction(() => window.devicePixelRatio === 1 && Object.values(window.__chartVerify?.charts ?? {}).some((c) => c.chartId === 'home-brief' && c.dpr === 1), null, { timeout: 10_000 })
        await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
        // The floor: the other chart's brief, drawn at 202, in the same window.
        const ref = await select(CLEARED.name, 1)
        const f = await select(INPUT.name, 1)
        const tag = `Home ${w} × ${h}, East, DPR 1`
        ctx.check(
          f.n === 1 && f.dpr === 1 && f.style === 'east' && f.fit === true && f.whole === true && f.problems.length === 0 && f.s > 202,
          `${tag}: the brief's D1 (not whole at the 202 floor at DPR 1) is drawn at s = ${f.s}, judged there (fit ${f.fit}) and whole (${f.whole}), every graha at its class's own type${f.problems.length ? `: ${f.problems.join('; ')}` : ''} (${f.n} brief chart(s) in the registry)`,
        )
        // The picture's box is the drawing's (s + 2: ChartView's 1 px pad) and the column 24 px wider; the column's insets
        // give the box its room (never under 7 above, 3 to the caption, 5 below), so an XS picture (to 215) keeps the
        // brief's one height, 264; the caption keeps its two lines, its gap under the box the column's.
        const box = f.s + 2
        const insetsOk = f.pt >= 7 && f.pt <= 12 && f.gap >= 3 && f.gap <= 6 && f.pb >= 5 && f.pb <= 10
        const sum = f.pt + box + f.gap + f.capH + f.pb
        ctx.check(
          Math.abs(f.svgW - box) <= 0.01 && Math.abs(f.picW - box) <= 0.01 && Math.abs(f.picH - box) <= 0.01 && Math.abs(f.colW - (box + 24)) <= 0.01 && Math.abs(f.capH - 32) <= 0.01 && Math.abs(f.capGap - f.gap) <= 0.01 && insetsOk && Math.abs(f.h - sum) <= 0.01 && (f.s > 215 || Math.abs(f.h - 264) <= 0.01),
          `${tag}: the picture's box ${f.picW}×${f.picH} is the drawing's ${f.svgW}, the column ${f.colW} (box + 24); insets ${f.pt} · ${f.gap} · ${f.pb} (12 · 6 · 10 at the floor, 7 · 3 · 5 at least), the caption ${f.capH} px, ${f.capGap} px under the box; the brief ${f.h} px high (${f.pt} + ${box} + ${f.gap} + ${f.capH} + ${f.pb}${f.s <= 215 ? '; 264 for an XS picture' : ''})`,
        )
        ctx.check(
          ref.name === CLEARED.name && ref.s === 202 && Math.abs(ref.h - 264) <= 0.01 && ref.pt === 12 && ref.gap === 6 && ref.pb === 10,
          `${tag}: the floor, ${ref.name}'s brief: drawn at s = ${ref.s}, insets ${ref.pt} · ${ref.gap} · ${ref.pb}, ${ref.h} px high`,
        )
        ctx.check(
          f.s > 215 || (Math.abs(f.h - ref.h) <= 0.01 && Math.abs(f.lowerTop - ref.lowerTop) <= 0.01 && f.upShown === ref.upShown && f.upNote === ref.upNote),
          `${tag}: selecting the grown chart moves nothing under the brief: brief ${f.h} against ${ref.h} at the floor, the lower row's top ${f.lowerTop} against ${ref.lowerTop}, Coming up ${f.upShown} shown (“${f.upNote}”) against ${ref.upShown} (“${ref.upNote}”)`,
        )
        await ctx.verifyCharts(`home prep brief, ${tag}`)
        await ctx.verifyNoOverflow(tag)
        await ctx.verifyNoClipping(tag)
        await noToasts(page)
        // Updated (INT-R w2a f2): the DPR 1 render itself (captured through the session that holds the override), one
        // PNG pixel per CSS pixel, not the 2x raster of Playwright's own capture.
        const png = await ctx.shot(`home-brief-east-dpr1-${w}x${h}`, undefined, { cdp })
        ctx.check(png.width === w && png.height === h, `${tag}: the shot is a 1x render, ${png.width} × ${png.height} px for the ${w} × ${h} CSS px window`)
        await cdp.send('Emulation.clearDeviceMetricsOverride')
      }
    } finally {
      await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => undefined)
      await cdp.detach().catch(() => undefined)
      await setWindow(ctx, 1440, 900, 1)
      await setDisplay(ctx, { style: 'North' })
    }
    // Back at DPR 2 in North: a chart whole at the floor is drawn at the floor again, and the brief is its one height.
    await page.waitForFunction(() => Object.values(window.__chartVerify?.charts ?? {}).some((c) => c.chartId === 'home-brief' && c.dpr === 2 && c.style === 'north'), null, { timeout: 10_000 })
    await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
    const back = await page.evaluate(briefFit)
    ctx.check(
      back.n === 1 && back.dpr === 2 && back.style === 'north' && back.s === 202 && back.whole === true && Math.abs(back.picW - 204) <= 0.01 && Math.abs(back.colW - 228) <= 0.01 && Math.abs(back.h - 264) <= 0.01,
      `back at DPR 2 in North the brief's D1 is drawn at the floor again: s = ${back.s}, whole ${back.whole}, box ${back.picW}, column ${back.colW}, brief ${back.h} px high`,
    )
  })

  await ctx.step('Home in the label languages: IAST and Devanagari (1440 × 900)', async () => {
    await setWindow(ctx, 1440, 900, 1)
    await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
    await noToasts(page)
    await lanesInShot(ctx, 'Home, IAST')
    await ctx.shot('home-iast')
    await verifyHomeStrings(ctx, 'Home, IAST')
    // The brief's caption names the term as the row does (`lagnaWord`): `Lagna Pi 8°38′` under IAST, tagged sa-Latn.
    const capIast = await page.evaluate(briefCaption)
    ctx.check(
      /^Lagna \S+ \d+°\d\d′ · Moon /.test(capIast.text) && capIast.term === 'Lagna' && capIast.lang === 'sa-Latn' && Math.abs(capIast.h - 32) <= 0.01,
      `IAST: the brief's caption "${capIast.text}", its term "${capIast.term}" (${capIast.lang}), ${capIast.h} px high (two 16 px lines)`,
    )
    try {
      await setDisplay(ctx, { mode: 'hi' })
      await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
      await page.waitForTimeout(300)
      const deva = await page.evaluate(() => /[\u0900-\u097F]/.test(document.querySelector('.view-library')?.textContent ?? ''))
      ctx.check(deva, 'Home under Devanagari labels shows Devanagari')
      // The pañcāṅga values on their labels' baseline, every row on one pitch; the lagna's name said once.
      const kv = await page.evaluate(() => {
        const dl = document.querySelector('.view-library .brief .kv2')
        const base = (el) => {
          const range = document.createRange()
          range.selectNodeContents(el)
          const probe = document.createElement('span')
          probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
          el.appendChild(probe)
          const y = probe.getBoundingClientRect().top
          probe.remove()
          return y
        }
        const dts = [...(dl?.querySelectorAll('dt') ?? [])]
        const dds = [...(dl?.querySelectorAll('dd') ?? [])]
        const tops = dts.map((d) => d.getBoundingClientRect().top)
        return {
          drift: dts.map((dt, i) => (dds[i] ? base(dds[i]) - base(dt) : 99)),
          pitch: tops.slice(1).map((t, i) => t - tops[i]),
        }
      })
      ctx.check(
        kv.drift.length === 5 && kv.drift.every((d) => Math.abs(d) <= 0.5) && kv.pitch.every((p) => Math.abs(p - 20) <= 0.5),
        `the Devanagari pañcāṅga values sit on their labels' baseline (${kv.drift.map((d) => d.toFixed(1)).join(', ')} px) at a 20 px pitch (${kv.pitch.map((p) => p.toFixed(1)).join(', ')})`,
      )
      const lg = await page.evaluate(() => [...document.querySelectorAll('.view-library .chart-list .lm > span:first-child')].map((e) => e.textContent?.replace(/\s+/g, ' ').trim() ?? ''))
      ctx.check(
        lg.length > 0 && lg.every((t) => !/^(\S+) \1/.test(t)),
        `the lagna's key and name are not the same word twice: ${lg.join(' | ')}`,
      )
      // No Latin word inside a Devanagari label (U7b cohesion fixes: `मीन lagna` in the row against `मीन लग्न` in the
      // chart's header; the States row's `R मं, बु` and `AK श` against the planet table's व and आत्म).
      ctx.check(
        lg.every((t) => /^[\u0900-\u097F]+(?: [\u0900-\u097F]+)? लग्न$/.test(t)),
        `each row's lagna in Devanagari, as the chart header writes it (\`मीन लग्न\`): ${lg.join(' | ')}`,
      )
      // Its title in the label mode too (U7b final check: hard-coded to the IAST name, `Mīna lagna` over `मीन लग्न`).
      const lgTitles = await page.evaluate(() => [...document.querySelectorAll('.view-library .chart-list .lm > span:first-child')].map((e) => e.getAttribute('title') ?? ''))
      ctx.check(
        lgTitles.length === lg.length && lgTitles.every((t) => /^[\u0900-\u097F]+ लग्न$/.test(t)),
        `each row's lagna titled in the label mode: ${lgTitles.join(' | ')}`,
      )
      // The brief's caption writes the row's word, in the row's face (Wave 2A close, U7b: it hard-coded the Latin term,
      // `Lagna मी 8°38′`, some 300 px under the row's `मीन लग्न`): `लग्न <key> <degree>`, no Latin `Lagna` beside a
      // Devanagari key; the term on the caption's 16 px line, so the caption keeps its two lines and the brief the height
      // it has under IAST.
      const capHi = await page.evaluate(briefCaption)
      ctx.check(
        /^लग्न [\u0900-\u097F]+ \d+°\d\d′ · Moon [\u0900-\u097F]+ /.test(capHi.text) &&
          !/lagna/i.test(capHi.text) &&
          capHi.term === 'लग्न' &&
          capHi.lang === 'sa-Deva' &&
          /^"?Noto Sans Devanagari/.test(capHi.face) &&
          Math.abs(capHi.h - 32) <= 0.01 &&
          Math.abs(capHi.brief - capIast.brief) <= 0.01,
        `Devanagari: the brief's caption "${capHi.text}", its term "${capHi.term}" (${capHi.lang}, ${capHi.face.split(',')[0]}) as the rows write it; the caption ${capHi.h} px high, the brief ${capHi.brief} px (${capIast.brief} under IAST)`,
      )
      // Added (w2r #29: the caption, the row and the palette's preview write the same words in each mode): every
      // Devanagari word Home draws is tagged sa-Deva and set in its face, as the palette's positions tag theirs (DESIGN I8;
      // the caption's sign keys `मी`, `कुं` and the row's key were untagged text in the UI face at 1 em, beside the
      // tagged `लग्न` at 1.1 em). The Today panel (U5) and the chart drawing (U2) are checked by their own steps.
      const devaUntagged = await page.evaluate(() => {
        const root = document.querySelector('.view-library')
        const bad = new Set()
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          const t = (n.textContent ?? '').trim()
          const el = n.parentElement
          if (!t || !el || el.closest('.today, figure.chart, .visually-hidden') || !el.getClientRects().length) continue
          // Devanagari letters (the digits are figures, drawn in their own face whatever the tag: base.css)
          if (!/[ऀ-॥॰-ॿ]/.test(t)) continue
          const tagged = el.closest('[lang]')
          if (tagged?.getAttribute('lang') !== 'sa-Deva' || !/Noto Sans Devanagari/.test(getComputedStyle(el).fontFamily.split(',')[0])) bad.add(`"${t.slice(0, 24)}" (${tagged?.getAttribute('lang') || 'no lang'}, ${getComputedStyle(el).fontFamily.split(',')[0]})`)
        }
        return [...bad]
      })
      ctx.check(devaUntagged.length === 0, `Devanagari: every Devanagari word on Home is tagged sa-Deva in its face${devaUntagged.length ? ` (untagged: ${devaUntagged.slice(0, 8).join('; ')})` : ''}`)
      const st = await page.evaluate(() => {
        const items = [...document.querySelectorAll('.view-library .brief .states .st-i')]
        return {
          marks: items.map((i) => i.querySelector('.tag')?.textContent?.trim() ?? ''),
          tops: items.map((i) => Math.round(i.getBoundingClientRect().top)),
          text: document.querySelector('.view-library .brief .states')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
        }
      })
      ctx.check(
        st.marks.length > 0 && st.marks.every((m) => ['व', 'अ', 'आत्म', 'Yd', ''].includes(m)) && st.marks.includes('आत्म') && new Set(st.tops).size === 1,
        `the States row's marks are the planet table's (व retrograde, अ combust, आत्म ātmakāraka; Yd in every script), on one line: ${st.marks.filter(Boolean).join(', ')} ("${st.text}")`,
      )
      await noToasts(page)
      await lanesInShot(ctx, 'Home, Devanagari')
      await ctx.shot('home-hi')
      await verifyHomeStrings(ctx, 'Home, Devanagari', { iast: false })
      await ctx.verifyNoClipping('Home, Devanagari')
      // The other theme and the 1280 tier under Devanagari labels (Wave 2A close, U7b: the caption is read at 2x in both
      // themes at 1440 and 1280): at each, the caption's term in Devanagari on its two lines, the brief its height.
      const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
      try {
        for (const [w, h, theme] of [
          [1440, 900, 'parchment-dark'],
          [1280, 900, 'parchment-light'],
          [1280, 900, 'parchment-dark'],
        ]) {
          await ctx.setTheme(theme)
          await setWindow(ctx, w, h, 1)
          await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
          await parkPointer(ctx)
          await page.waitForTimeout(300)
          await noToasts(page)
          const c = await page.evaluate(briefCaption)
          ctx.check(
            c.term === 'लग्न' && c.lang === 'sa-Deva' && !/lagna/i.test(c.text) && Math.abs(c.h - 32) <= 0.01 && Math.abs(c.brief - capIast.brief) <= 0.01,
            `Devanagari, ${w} × ${h} ${theme}: the brief's caption "${c.text}" (its term "${c.term}"), ${c.h} px high; the brief ${c.brief} px`,
          )
          await ctx.shot(`home-hi-${w}x${h}-${theme.replace('parchment-', '')}`)
          await ctx.verifyNoClipping(`Home, Devanagari, ${w} × ${h} ${theme}`)
        }
      } finally {
        await ctx.setTheme(theme0)
        await setWindow(ctx, 1440, 900, 1)
      }
    } finally {
      await setDisplay(ctx, { mode: 'IAST' })
    }
  })

  // U7b f2 (QA minor; SCOPE I7 "gates cover Devanagari labels"): the brief's ladder was sized, and its fit checked at DPR 1,
  // on Latin labels alone (test/ui/briefFit.test.ts has Inter's advances only). In the real app, at DPR 1 (emulated over
  // CDP at the same CSS size), each chart's brief in North, South and East under IAST and Devanagari labels: drawn where
  // it is whole (ChartView judges it at the edge it is drawn at), the edge recorded, and the brief its one height for
  // every XS picture.
  await ctx.step('Home at DPR 1 in the label languages: each brief D1 whole where drawn, North, South and East, IAST and Devanagari', async () => {
    await setWindow(ctx, 1440, 900, 1)
    const edges = []
    const cdp = await page.context().newCDPSession(page)
    try {
      for (const mode of ['IAST', 'hi']) {
        for (const style of ['North', 'South', 'East']) {
          await cdp.send('Emulation.clearDeviceMetricsOverride')
          await setDisplay(ctx, { mode, style })
          await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
          // The e2e chart last: verifyCharts reads the brief against the shown chart's engine cells.
          for (const name of [CLEARED.name, INPUT.name]) {
            await page.locator('.chart-list li', { hasText: name }).locator('.born').click()
            await page.locator('#brief-h', { hasText: name }).waitFor()
            await page.waitForFunction(
              (st) => window.devicePixelRatio === 1 && Object.values(window.__chartVerify?.charts ?? {}).some((c) => c.chartId === 'home-brief' && c.dpr === 1 && c.style === st),
              style.toLowerCase(),
              { timeout: 10_000 },
            )
            await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
            await page.waitForTimeout(300)
            const f = await page.evaluate(briefFit)
            const deva = await page.evaluate(() => /[ऀ-ॿ]/.test(document.querySelector('.view-library .brief .bpic')?.textContent ?? ''))
            const tag = `${name}, ${style}, ${mode === 'hi' ? 'Devanagari' : 'IAST'}, DPR 1`
            edges.push(`${tag}: ${f.s}`)
            ctx.check(
              f.n === 1 && f.dpr === 1 && f.style === style.toLowerCase() && f.fit === true && f.whole === true && f.problems.length === 0 && deva === (mode === 'hi'),
              `${tag}: the brief's D1 is drawn at s = ${f.s}, judged there (fit ${f.fit}) and whole (${f.whole}), every graha at its class's own type${f.problems.length ? `: ${f.problems.join('; ')}` : ''}; its labels ${deva ? 'Devanagari' : 'Latin'}`,
            )
            // QA f2: under Devanagari labels the other chart's brief was 265.8 px (a dignity word, `स्वक्षेत्र`, on base.css's
            // 1.5 Devanagari line in the 18 px States row).
            ctx.check(
              f.s > 215 || Math.abs(f.h - 264) <= 0.01,
              `${tag}: the brief ${f.h} px high (insets ${f.pt} · ${f.gap} · ${f.pb}, the box ${f.picW}): ${f.s > 215 ? 'an S picture, taller' : 'its one height, 264'}`,
            )
            // The caption's term in the label mode's script, on its two 16 px lines (Wave 2A close: `Lagna कर्क 5°40′`
            // under the row's `कर्क लग्न`, East, Devanagari).
            const cap = await page.evaluate(briefCaption)
            ctx.check(
              (mode === 'hi' ? cap.term === 'लग्न' && cap.lang === 'sa-Deva' && !/lagna/i.test(cap.text) : cap.term === 'Lagna' && cap.lang === 'sa-Latn') && cap.text.startsWith(`${cap.term} `) && Math.abs(cap.h - 32) <= 0.01,
              `${tag}: the caption "${cap.text}" (its term "${cap.term}", ${cap.lang}), ${cap.h} px high`,
            )
          }
          await ctx.verifyCharts(`home prep brief, ${style}, ${mode}, DPR 1`)
        }
      }
      ctx.check(edges.length === 12, `the brief's edges at DPR 1: ${edges.join('; ')}`)
      // The shot: the other chart's brief (its States row names dignities in Devanagari), East, Devanagari, DPR 1, captured
      // through the session that holds the override (a 1x render; INT-R w2a f2).
      await page.locator('.chart-list li', { hasText: CLEARED.name }).locator('.born').click()
      await page.locator('#brief-h', { hasText: CLEARED.name }).waitFor()
      await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
      const png = await ctx.shot('home-brief-east-hi-dpr1', undefined, { cdp })
      ctx.check(png.width === 1440 && png.height === 900, `East, Devanagari, DPR 1: the shot is a 1x render, ${png.width} × ${png.height} px for the 1440 × 900 CSS px window`)
    } finally {
      await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => undefined)
      await cdp.detach().catch(() => undefined)
      await setWindow(ctx, 1440, 900, 1)
      await setDisplay(ctx, { mode: 'IAST', style: 'North' })
      await page.locator('.chart-list li', { hasText: INPUT.name }).locator('.born').click()
      await page.locator('#brief-h', { hasText: INPUT.name }).waitFor()
    }
  })

  await ctx.step('Home with no saved charts: the empty library (the chart folder set aside, then put back)', async () => {
    await setWindow(ctx, 1440, 900, 1)
    const aside = `${chartDir}.e2e-aside`
    const last = await page.evaluate((k) => localStorage.getItem(k), LAST_KEY)
    // Nothing to reopen at boot (the sample opens instead, as on a first run).
    await page.evaluate((k) => localStorage.removeItem(k), LAST_KEY)
    renameSync(chartDir, aside)
    try {
      await page.reload()
      await page.waitForSelector('figure.chart[data-varga="D1"] svg', {
        timeout: 30_000,
      })
      await ctx.home()
      const empty = lib.locator('.lib-empty')
      await empty.waitFor({ timeout: 15_000 })
      const t = (await empty.locator('.le-t').innerText()).replace(/\s+/g, ' ').trim()
      const acts = await empty.getByRole('button').allInnerTexts()
      const centred = await page.evaluate(() => {
        const col = document.querySelector('.view-library .library').getBoundingClientRect()
        const b = document.querySelector('.view-library .lib-empty .le-acts').getBoundingClientRect()
        return Math.abs(b.left + b.width / 2 - (col.left + col.width / 2))
      })
      ctx.check(
        t === 'No saved charts yet Charts you create are computed and saved here, encrypted on this Mac.' &&
          acts.length === 2 &&
          /^New chart/.test(acts[0].trim()) &&
          acts[1].trim() === 'Import a backup…' &&
          (await lib.getByRole('button', { name: /^New chart/ }).count()) === 1 &&
          (await lib.locator('.lib-top .lib-acts').count()) === 0,
        `the empty library: "${t}", ${acts.map((a) => `"${a.replace(/\s+/g, ' ').trim()}"`).join(' and ')}; one New chart on Home (the head's actions give way)`,
      )
      ctx.check(centred <= 1, `its block centred in the column (${centred.toFixed(1)} px off)`)
      await page.waitForTimeout(300)
      await noToasts(page)
      await ctx.shot('home-no-charts')
      await verifyHomeStrings(ctx, 'Home, no charts', { iast: false })
      await ctx.verifyNoClipping('Home, no charts')
      await ctx.verifyNoDevStrings('Home, no charts')
    } finally {
      if (existsSync(chartDir)) {
        const made = readdirSync(chartDir)
        ctx.check(!made.some((n) => n.endsWith('.json')), `nothing was saved while the library was empty (${made.join(', ') || 'an empty folder'})`)
        rmSync(chartDir, { recursive: true, force: true })
      }
      renameSync(aside, chartDir)
      if (last) await page.evaluate(([k, v]) => localStorage.setItem(k, v), [LAST_KEY, last])
    }
    const tabs = await reopenTabs(ctx)
    ctx.check(tabs === `Home | ${INPUT.name} | ${CLEARED.name}`, `the library is back, and the chart tabs: ${tabs}`)
    await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
  })

  await largeLibrary(ctx)

  // The label language and chart style the earlier steps left set.
  await ctx.step('Home: the display put back as the earlier steps left it', async () => {
    if (display0) {
      await setDisplay(ctx, display0)
      const st = await storedDisplay(page)
      ctx.check(st.mode === display0.mode && st.style === display0.style, `the display is back as the earlier steps left it, stored: ${st.mode}, ${st.style}`)
    }
    await setWindow(ctx, 1440, 900, 1)
  })

  // Leave Home on a chart tab: the next step's New chart is the toolbar's.
  await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: CLEARED.name, exact: true }).click()
  await page.locator('.chart-header .chart-name', { hasText: CLEARED.name }).waitFor()
}

// ---------------------------------------------------------------------------------------------------
// A larger library (U7b fix round 1)
// ---------------------------------------------------------------------------------------------------

/** The charts of the larger library: saved through the bridge, deleted again at the end. Each name fits its cell. */
const SEED = {
  unknown: 'Unknown time Wed',
  uttara: 'Kathmandu Bhādra',
  polar: 'Tromsø polar night',
  ended: 'Varanasi 1880',
  notes: 'Meera with notes',
  long: 'Meenakshi Sundaram',
  ravi: 'Ravi Varanasi',
  bad: 'Old chart 1650',
}
/** Short, as every seeded meta line is: the harness fails any ellipsis, and the meta line's is by design (its title holds it). */
const NOTE = 'Career question'
const SIGN_ABBR = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']

/**
 * In the page: compute and save the seeds through the bridge (as the app saves a computed chart). The Uttarabhādrapadā
 * chart is the first day from 1995-03-01 whose 03:03 Moon is there; the 1650 chart is saved without the engine (it
 * refuses the date) under another chart's resolution. Returns what each save said and the facts the checks need.
 */
async function seedCharts({ SEED, NOTE }) {
  const api = window.jyotish
  const s = (await api.getSettings()).value
  const P = {
    london: {
      name: 'London',
      lat: 51.5074,
      lon: -0.1278,
      elevation: 11,
      tz: 'Europe/London',
      countryCode: 'GB',
      admin1: 'England',
    },
    kathmandu: {
      name: 'Kathmandu',
      lat: 27.7172,
      lon: 85.324,
      elevation: 1400,
      tz: 'Asia/Kathmandu',
      countryCode: 'NP',
      admin1: 'Bagmati',
    },
    tromso: {
      name: 'Tromsø',
      lat: 69.6492,
      lon: 18.9553,
      elevation: 10,
      tz: 'Europe/Oslo',
      countryCode: 'NO',
      admin1: 'Troms',
    },
    varanasi: {
      name: 'Varanasi',
      lat: 25.3176,
      lon: 82.9739,
      elevation: 80,
      tz: 'Asia/Kolkata',
      countryCode: 'IN',
      admin1: 'Uttar Pradesh',
    },
    pune: {
      name: 'Pune',
      lat: 18.5204,
      lon: 73.8567,
      elevation: 560,
      tz: 'Asia/Kolkata',
      countryCode: 'IN',
    },
    mumbai: {
      name: 'Mumbai',
      lat: 19.076,
      lon: 72.8777,
      elevation: 14,
      tz: 'Asia/Kolkata',
      countryCode: 'IN',
      admin1: 'Maharashtra',
    },
  }
  const mk = (name, place, y, mo, d, h, mi, extra = {}) => ({
    name,
    dateTime: { year: y, month: mo, day: d, hour: h, minute: mi, second: 0 },
    place: P[place],
    timeMode: 'zone',
    offsetChoice: null,
    ...extra,
  })
  let uttara = null
  for (let d = 1; d <= 31 && !uttara; d++) {
    const input = mk(SEED.uttara, 'kathmandu', 1995, 3, d, 3, 3, {
      timeAccuracyMin: 60,
    })
    const r = await api.computeChart({ input, settings: s.calc })
    if (r.ok && r.value.bodies.Mo.nakshatra.index === 25) uttara = input
  }
  const inputs = [
    mk(SEED.unknown, 'london', 1975, 4, 2, 12, 0, { timeKnown: false }),
    ...(uttara ? [uttara] : []),
    mk(SEED.polar, 'tromso', 1990, 12, 15, 12, 0),
    mk(SEED.ended, 'varanasi', 1880, 1, 1, 5, 20),
    mk(SEED.notes, 'pune', 1990, 7, 4, 8, 15, { notes: NOTE }),
    mk(SEED.long, 'mumbai', 1972, 11, 20, 18, 40),
    mk(SEED.ravi, 'varanasi', 1968, 2, 14, 6, 10),
  ]
  const saved = []
  const facts = {
    uttara: uttara ? `${uttara.dateTime.year}-03-${uttara.dateTime.day}` : null,
  }
  let resolvedOf = null
  for (const input of inputs) {
    const r = await api.computeChart({ input, settings: s.calc })
    if (!r.ok) {
      saved.push({ name: input.name, ok: false, err: r.error.message })
      continue
    }
    const c = r.value
    if (input.name === SEED.unknown) {
      facts.unknownFlags = c.indeterminate ?? []
      facts.unknownCandidates = (c.unknownTime?.dashaCandidates ?? []).filter((x) => x.system === 'vimshottari').length
      // Each seed's lord years and the engine's range for its first MD's end (UT-6.3), as UTC dates.
      const day = (jd) => (jd === null ? null : new Date((jd - 2440587.5) * 86400000).toISOString().slice(0, 10))
      facts.unknownSeeds = (c.unknownTime?.dashaCandidates ?? []).filter((x) => x.system === 'vimshottari').map((x) => ({ years: x.years, from: day(x.md1EndEarliest), to: day(x.md1EndLatest) }))
      facts.unknownLagna = c.lagna.sign
    }
    if (input.name === SEED.polar) {
      facts.polarVaraNull = c.panchanga.vara === null
      // The birth pañcāṅga's own SUNRISE_POLAR note (panchanga §7): the words the brief's Vāra must read (W4).
      facts.polarNote = c.warnings.find((w) => w.code === 'SUNRISE_POLAR' && w.source.startsWith('panchanga §7'))?.message ?? null
    }
    if (input.name === SEED.ended) facts.endedJd = c.dashas.vimshottari.periods.at(-1).endJdUt
    const t = c.time
    const resolved = {
      zone: t.zone,
      offsetMinutes: t.offsetMinutes ?? 0,
      offsetSource: t.offsetSource ?? 'iana',
      tzdataVersion: t.tzdataVersion,
      jdUt: t.jdUt,
      jdTt: t.jdTt,
      deltaTSeconds: t.deltaTSeconds ?? 0,
      jdConversion: t.jdConversion,
    }
    resolvedOf = resolved
    const sv = await api.saveChart({ input, resolved, settings: c.settings })
    saved.push({
      name: input.name,
      ok: sv.ok,
      err: sv.ok ? null : sv.error.message,
    })
  }
  const bad = mk(SEED.bad, 'varanasi', 1650, 6, 12, 5, 20)
  const rb = await api.computeChart({ input: bad, settings: s.calc })
  facts.badRefused = rb.ok ? null : rb.error.message
  const sv = await api.saveChart({
    input: bad,
    resolved: {
      ...resolvedOf,
      zone: 'Asia/Kolkata',
      offsetMinutes: 330,
      jdUt: 2323800.5,
      jdTt: 2323800.6,
      deltaTSeconds: 60,
    },
    settings: s.calc,
  })
  saved.push({
    name: bad.name,
    ok: sv.ok,
    err: sv.ok ? null : sv.error.message,
  })
  return { saved, facts }
}

/**
 * In the page: save a chart whose computed Viṃśottarī timeline ends 20–200 days from now inside the last AD of its last
 * MD, so no MD or AD change comes before the end (the brief's second "Next changes" row has nothing to show). The end
 * moves about 18 years per day of birth (a day of Moon motion is one nakṣatra's balance), so the birth time is searched,
 * hour by hour around 1905-01-01 and then by bisection, against the engine's own tree. Returns the facts the checks need.
 */
async function seedTimelineEnd(name) {
  const api = window.jyotish
  const s = (await api.getSettings()).value
  const place = {
    name: 'Varanasi',
    lat: 25.3176,
    lon: 82.9739,
    elevation: 80,
    tz: 'Asia/Kolkata',
    countryCode: 'IN',
    admin1: 'Uttar Pradesh',
  }
  const now = Date.now() / 86_400_000 + 2440587.5
  const target = now + 90
  const inputAt = (ms) => {
    const d = new Date(ms)
    return {
      name,
      dateTime: {
        year: d.getUTCFullYear(),
        month: d.getUTCMonth() + 1,
        day: d.getUTCDate(),
        hour: d.getUTCHours(),
        minute: d.getUTCMinutes(),
        second: 0,
      },
      place,
      timeMode: 'zone',
      offsetChoice: null,
    }
  }
  const at = async (ms) => {
    const r = await api.computeChart({
      input: inputAt(ms),
      settings: s.calc,
      opts: { sensitivity: false },
    })
    if (!r.ok) throw new Error(r.error.message)
    const t = r.value.dashas.vimshottari
    return { c: r.value, end: t.periods.at(-1).endJdUt }
  }
  const H = 3_600_000
  const t0 = Date.UTC(1905, 0, 1, 0, 0)
  let bracket = null
  // Hour by hour from 1905-01-01 00:00 (wall time) for ten days: within one nakṣatra the end falls as the birth moves
  // later, so an hour whose end is past the target and the next one's before it bracket the birth.
  let a = await at(t0)
  for (let h = 0; h < 24 * 10 && !bracket; h += 1) {
    const b = await at(t0 + (h + 1) * H)
    if (a.end >= target && b.end < target && a.end - b.end < 366) bracket = [t0 + h * H, t0 + (h + 1) * H]
    a = b
  }
  if (!bracket)
    return {
      ok: false,
      why: 'no birth time found whose timeline ends near now',
    }
  let [lo, hi] = bracket
  for (let i = 0; i < 8; i++) {
    const mid = Math.round((lo + hi) / 2 / 60_000) * 60_000
    if ((await at(mid)).end >= target) lo = mid
    else hi = mid
  }
  const { c, end } = await at(lo)
  const tree = c.dashas.vimshottari
  const lastMd = tree.periods.at(-1)
  const lastAd = lastMd.children.at(-1)
  const ok = end - now > 20 && end - now < 200 && lastAd.startJdUt <= now && lastAd.endJdUt === end
  const input = inputAt(lo)
  const t = c.time
  const resolved = {
    zone: t.zone,
    offsetMinutes: t.offsetMinutes ?? 0,
    offsetSource: t.offsetSource ?? 'iana',
    tzdataVersion: t.tzdataVersion,
    jdUt: t.jdUt,
    jdTt: t.jdTt,
    deltaTSeconds: t.deltaTSeconds ?? 0,
    jdConversion: t.jdConversion,
  }
  const sv = ok ? await api.saveChart({ input, resolved, settings: c.settings }) : null
  return {
    ok: ok && !!sv?.ok,
    why: ok ? (sv?.ok ? '' : sv?.error.message) : `end in ${(end - now).toFixed(1)} d, last AD from ${(lastAd.startJdUt - now).toFixed(1)} d`,
    birth: `${input.dateTime.year}-${String(input.dateTime.month).padStart(2, '0')}-${String(input.dateTime.day).padStart(2, '0')} ${String(input.dateTime.hour).padStart(2, '0')}:${String(input.dateTime.minute).padStart(2, '0')}, Varanasi`,
    days: end - now,
    path: `${lastMd.key} › ${lastAd.key}`,
  }
}

/**
 * In the page: save two charts of an unknown birth time in London, on the first days from 1975-04-03 whose Moon gives two
 * and three Viṃśottarī seeds (the common day, and a fast Moon over the day). Returns what was saved, the engine's seeds
 * (lord years, first-MD end range as UTC dates) and why not, if no such day was found within 400 days.
 */
async function seedUnknownSeeds(names) {
  const api = window.jyotish
  const s = (await api.getSettings()).value
  const place = { name: 'London', lat: 51.5074, lon: -0.1278, elevation: 11, tz: 'Europe/London', countryCode: 'GB', admin1: 'England' }
  const day = (jd) => (jd === null ? null : new Date((jd - 2440587.5) * 86400000).toISOString().slice(0, 10))
  const out = {}
  const t0 = Date.UTC(1975, 3, 3)
  const save = async (key, input, c, d, extra) => {
    const t = c.time
    const resolved = {
      zone: t.zone,
      offsetMinutes: t.offsetMinutes ?? 0,
      offsetSource: t.offsetSource ?? 'iana',
      tzdataVersion: t.tzdataVersion,
      jdUt: t.jdUt,
      jdTt: t.jdTt,
      deltaTSeconds: t.deltaTSeconds ?? 0,
      jdConversion: t.jdConversion,
    }
    const sv = await api.saveChart({ input: { ...input, name: names[key] }, resolved, settings: c.settings })
    // What the caption states (W8): the Moon's signs over the birth date as the engine lists them (UT-5) when it flags
    // the sign; the Sun's, on a saṃkrānti (the engine flags `bodies.Su.sign`), from the known-time charts of the day
    // before and the day after at noon, in that order (independent of the day's arc); else each its one sign.
    const flags = c.indeterminate ?? []
    const moonSigns = flags.includes('bodies.Mo.sign') ? [...new Set((c.unknownTime?.moonSigns ?? []).map((a) => a.value))] : [c.bodies.Mo.sign]
    let sunSigns = [c.bodies.Su.sign]
    if (flags.includes('bodies.Su.sign')) {
      const at = async (dd) => {
        const x = new Date(d.getTime() + dd * 86400000)
        const dateTime = { ...input.dateTime, year: x.getUTCFullYear(), month: x.getUTCMonth() + 1, day: x.getUTCDate() }
        const rr = await api.computeChart({ input: { ...input, timeKnown: true, dateTime }, settings: s.calc, opts: { sensitivity: false } })
        return rr.ok ? rr.value.bodies.Su.sign : null
      }
      sunSigns = [await at(-1), await at(1)]
    }
    out[key] = { name: names[key], date: d.toISOString().slice(0, 10), ok: sv.ok, why: sv.ok ? '' : sv.error.message, moonSigns, sunSigns, sunFlag: flags.includes('bodies.Su.sign'), ...extra }
  }
  for (let k = 0; k < 400 && !(out[2] && out[3] && (out.sun || !names.sun)); k++) {
    const d = new Date(t0 + k * 86400000)
    const input = {
      name: '',
      dateTime: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: 12, minute: 0, second: 0 },
      place,
      timeMode: 'zone',
      offsetChoice: null,
      timeKnown: false,
    }
    const r = await api.computeChart({ input, settings: s.calc, opts: { sensitivity: false } })
    if (!r.ok) continue
    const c = r.value
    // Added (QA U7b f2, W8): a saṃkrānti on the birth date (the engine flags `bodies.Su.sign`).
    if (names.sun && !out.sun && (c.indeterminate ?? []).includes('bodies.Su.sign')) await save('sun', input, c, d, {})
    const seeds = (c.unknownTime?.dashaCandidates ?? []).filter((x) => x.system === 'vimshottari')
    const n = seeds.length
    if ((n !== 2 && n !== 3) || out[n]) continue
    await save(n, input, c, d, { seeds: seeds.map((x) => ({ years: x.years, from: day(x.md1EndEarliest), to: day(x.md1EndLatest) })) })
  }
  return out
}

/**
 * In the page: the prep brief caption as drawn (screen-reader-only words left out, its two lines joined by ` | `, spaces
 * collapsed), the lagna term's
 * own text, language and face, the caption's height and the brief's.
 */
function briefCaption() {
  const el = document.querySelector('.view-library .brief .bcap')
  const copy = el?.cloneNode(true)
  for (const h of copy?.querySelectorAll('.visually-hidden') ?? []) h.remove()
  // its two lines are blocks (`.bl`, W18; they were one block parted by a `<br>`)
  for (const bl of [...(copy?.querySelectorAll(':scope > .bl') ?? [])].slice(0, -1)) bl.append(' | ')
  const term = el?.querySelector(':scope > .bl:first-child > .nw:first-child > [lang]')
  return {
    text: (copy?.textContent ?? '').replace(/·/g, ' · ').replace(/\s+/g, ' ').trim(),
    term: term?.textContent ?? '',
    lang: term?.getAttribute('lang') ?? '',
    face: term ? getComputedStyle(term).fontFamily : '',
    h: el?.getBoundingClientRect().height ?? 0,
    brief: document.querySelector('.view-library .brief')?.getBoundingClientRect().height ?? 0,
  }
}

/**
 * In the page: the prep brief caption's Moon and Sun (W8), each its key word, its value, whether the value carries the
 * varies mark (`.vy`, dotted and in the grey the row's and the Nakṣatra cell's use) and its title, and any title left on
 * the line around it.
 */
function captionFacts() {
  const el = document.querySelector('.view-library .brief .bcap')
  const probe = document.createElement('span')
  probe.style.color = 'var(--text-3)'
  el.appendChild(probe)
  const grey = getComputedStyle(probe).color
  probe.remove()
  const read = (word) => {
    const sp = [...el.querySelectorAll(':scope > .bl > .nw')].find((x) => x.textContent.trim().startsWith(`${word} `))
    const b = sp?.querySelector('b')
    if (!b) return null
    const cs = getComputedStyle(b)
    const box = el.getBoundingClientRect()
    const r = b.getBoundingClientRect()
    return {
      text: b.textContent.replace(/\s+/g, ' ').trim(),
      vy: b.classList.contains('vy'),
      marked: cs.textDecorationStyle === 'dotted' && cs.textDecorationLine.includes('underline') && cs.color === grey,
      title: b.getAttribute('title') ?? '',
      lineTitle: sp.getAttribute('title') ?? '',
      inside: r.left >= box.left - 0.5 && r.right <= box.right + 0.5,
    }
  }
  return { moon: read('Moon'), sun: read('Sun') }
}

/**
 * In the page: each varies mark in the prep brief's caption and pañcāṅga (`.bcap .vy`, `.kv2 .vy`), with the foot of its
 * dotted rule (baseline + offset + thickness) against the bottom of the box its line lives in: the pañcāṅga row's box
 * (its 20 px pitch), the caption's line (its block, `.bl`). A mark holding Devanagari is measured at the shared
 * Devanagari offset (W18: 0.42 em of the mark's own size, as strength.css sets it), or at the offset in force where that
 * is deeper, so the check holds the requirement whether or not the shared rule has landed (`now`: the offset in force).
 */
function varyFeet() {
  const r1 = (x) => Math.round(x * 100) / 100
  const out = []
  for (const vy of document.querySelectorAll('.view-library .brief :is(.bcap, .kv2) .vy')) {
    if (!vy.getClientRects().length) continue
    const text = vy.textContent.replace(/\s+/g, ' ').trim()
    const deva = !!vy.querySelector(':is([lang="sa-Deva"], [lang="hi"])') && /[ऀ-ॿ]/.test(text)
    const cs = getComputedStyle(vy)
    const fs = parseFloat(cs.fontSize)
    const now = parseFloat(cs.textUnderlineOffset)
    const off = deva ? Math.max(Number.isFinite(now) ? now : 0, 0.42 * fs) : now
    const th = parseFloat(cs.textDecorationThickness)
    const probe = document.createElement('span')
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
    vy.appendChild(probe)
    const base = probe.getBoundingClientRect().top
    probe.remove()
    const cap = vy.closest('.bcap')
    // the caption's line is its block (`.bl`); the pañcāṅga's, the row's box
    const bottom = (cap ? vy.closest('.bl') : vy.closest('dd')).getBoundingClientRect().bottom
    out.push({ where: cap ? 'caption' : 'pañcāṅga', text, deva, now: cs.textUnderlineOffset, off: r1(off), th, room: r1(bottom - (base + off + th)) })
  }
  return out
}

/**
 * In the page: the prep brief's States row as seen, its items' visible words (screen-reader-only words left out) joined
 * by ` · `, how many lines its items take and how many are cut.
 */
function briefStatesRow() {
  const row = document.querySelector('.view-library .brief .states')
  const items = [...(row?.children ?? [])].filter((e) => e.getClientRects().length)
  // an item's parts (its mark, its grahas, its word) are flex items with no space between them in the text
  const seen = (n) => {
    if (n.nodeType !== Node.ELEMENT_NODE) return n.textContent
    const copy = n.cloneNode(true)
    for (const h of copy.querySelectorAll('.visually-hidden')) h.remove()
    return n.classList.contains('visually-hidden') ? '' : copy.textContent
  }
  const words = (e) =>
    [...e.childNodes]
      .map((n) => seen(n).replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join(' ')
  return {
    text: items.map(words).join(' · '),
    lines: new Set(items.map((e) => Math.round(e.getBoundingClientRect().top))).size,
    cut: items.filter((e) => e.getBoundingClientRect().right > row.getBoundingClientRect().right + 0.5 || e.scrollWidth > e.clientWidth + 0.5).length,
  }
}

/** After a reload: the chart tabs as the steps after this one expect them (Home | E2E Chennai 1980 | E2E Cleared new person). */
async function reopenTabs(ctx) {
  const { page } = ctx
  await page.reload()
  // The boot reopens the last chart (or the sample): wait for it before closing what is open.
  await page.waitForSelector('figure.chart[data-varga="D1"] svg', {
    timeout: 30_000,
  })
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  for (let i = 0; i < 12 && (await tabs.locator('.tab-x').count()); i++) {
    await tabs.locator('.tab-x').first().click()
    await page.waitForTimeout(150)
  }
  await ctx.home()
  for (const name of [INPUT.name, CLEARED.name]) {
    await page
      .locator('.view-library .chart-list .chart-item', {
        has: page.locator('.ci-name', { hasText: name }),
      })
      .click()
    await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
    await ctx.home()
  }
  return (await tabs.getByRole('tab').evaluateAll((ts) => ts.map((t) => t.getAttribute('aria-label')))).join(' | ')
}

/** In the page: the column's budget at this size. */
function budgetFacts() {
  const col = document.querySelector('.view-library .library')
  const ul = col.querySelector('.chart-list')
  const last = [...col.querySelectorAll('.act-list li.act:not(.up-x)')].at(-1) ?? col.querySelector('.act-list')
  const cr = col.getBoundingClientRect()
  const pb = parseFloat(getComputedStyle(col).paddingBottom)
  const tops = [...col.querySelectorAll('.brief .states > *')].map((e) => Math.round(e.getBoundingClientRect().top))
  const rowH = ul.firstElementChild?.getBoundingClientRect().height ?? 52
  return {
    colScrolls: col.scrollHeight > col.clientHeight + 1,
    listScrolls: ul.scrollHeight > ul.clientHeight + 1 && col.querySelector('.lib-list').hasAttribute('data-scrolls'),
    rowsShown: Math.round(ul.clientHeight / rowH),
    rows: ul.children.length,
    upBottom: Math.round(last.getBoundingClientRect().bottom),
    colBottom: Math.round(cr.bottom - pb),
    upInView: last.getBoundingClientRect().bottom <= cr.bottom - pb + 0.5,
    lanes: Number(col.querySelector('.act-lanes')?.getAttribute('data-lanes')),
    gutter: Number(col.querySelector('.act-lanes')?.getAttribute('data-gutter')),
    more: col.querySelector('.h-more')?.textContent ?? '',
    statesLines: new Set(tops).size,
    statesH: Math.round(col.querySelector('.brief .states')?.getBoundingClientRect().height ?? 0),
  }
}

/**
 * In the page: the list's two edge shades (shown, height, inside the list's box, a gradient under the rows, letting
 * clicks through) and what of the rows' data lies under each: every glyph box and every drawn mark (the orb, the meter
 * and its bar) of the rows it covers. And the selection's band: opaque, so no shade tints it.
 */
function fadeFacts() {
  const box = document.querySelector('.view-library .lib-list')
  const ul = box.querySelector('.chart-list').getBoundingClientRect()
  const rows = [...box.querySelectorAll('.chart-list > li')]
  const inks = (li) => {
    const out = []
    const w = document.createTreeWalker(li, NodeFilter.SHOW_TEXT)
    while (w.nextNode()) {
      const t = w.currentNode
      if (!t.textContent.trim()) continue
      const rg = document.createRange()
      rg.selectNodeContents(t)
      for (const k of rg.getClientRects()) if (k.width > 0) out.push({ k, what: t.textContent.trim().slice(0, 20) })
    }
    for (const e of li.querySelectorAll('svg, .mbar, [role="meter"]')) {
      const k = e.getBoundingClientRect()
      if (k.width > 0 && k.height > 0) out.push({ k, what: e.getAttribute('class') ?? e.tagName })
    }
    return out
  }
  const one = (q) => {
    const el = box.querySelector(q)
    const cs = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    const shown = cs.display !== 'none' && r.height > 0
    const over = shown
      ? rows
          .flatMap(inks)
          .filter(({ k }) => k.bottom > r.top + 0.25 && k.top < r.bottom - 0.25 && k.right > r.left && k.left < r.right)
          .map(({ k, what }) => `${what} ${k.top.toFixed(1)}–${k.bottom.toFixed(1)}`)
      : []
    return {
      shown,
      h: Math.round(r.height * 10) / 10,
      inList: r.left >= ul.left - 0.5 && r.right <= ul.right + 0.5 && r.top >= ul.top - 0.5 && r.bottom <= ul.bottom + 0.5,
      shade: cs.display === 'none' || cs.backgroundImage.includes('linear-gradient'),
      under: Number(cs.zIndex) < 0,
      clicksThrough: cs.pointerEvents === 'none',
      over,
    }
  }
  const band = getComputedStyle(box.querySelector('.sel-band'))
  return { top: one('.lfade.top'), bot: one('.lfade.bot'), bandOpaque: band.backgroundImage.includes('linear-gradient') && !/rgba\(0, 0, 0, 0\)|transparent/.test(band.backgroundColor) }
}

/** In the page: Coming up's head note, its entries shown and in all (drawn for `fit`), its first chart, the lanes' charts. */
function upFacts() {
  const col = document.querySelector('.view-library .library')
  const note = col.querySelector('.up-sec .act-h .h-note')
  return {
    note: note?.textContent ?? '',
    title: note?.getAttribute('title') ?? '',
    shown: col.querySelectorAll('.act-list li.act:not(.up-x)').length,
    // Every entry drawn (those `fit` may trim as well): at most Coming up's three.
    listed: col.querySelectorAll('.act-list li.act').length,
    first: col.querySelector('.act-list li.act:not(.up-x) .act-n')?.textContent ?? null,
    lanes: [...col.querySelectorAll('.act-lanes text.lane-n')].map((t) => t.querySelector('title')?.textContent ?? t.textContent),
  }
}

/** In the page: each heading of the table against its column's cells in a computed row (left edges; the Daśā column's right edge too). */
function headAlign() {
  const head = [...document.querySelectorAll('.view-library .lhead > span')].map((e) => e.getBoundingClientRect())
  const li = [...document.querySelectorAll('.view-library .chart-list li')].find((r) => r.querySelector('.das .dpath'))
  const ul = document.querySelector('.view-library .chart-list')
  const cells = ['.orb-c', '.chart-item', '.born', '.lm', '.das'].map((s) => li?.querySelector(s)?.getBoundingClientRect())
  const off = []
  head.forEach((h, i) => {
    const c = cells[i]
    if (!c || Math.abs(h.left - c.left) > 0.5) off.push(`column ${i + 1}: heading ${h.left.toFixed(1)}, cell ${c?.left.toFixed(1)}`)
  })
  if (cells[4] && head[4] && Math.abs(head[4].right - cells[4].right) > 0.5) off.push(`Daśā right: heading ${head[4].right.toFixed(1)}, cell ${cells[4].right.toFixed(1)}`)
  // The selected row's highlight against the table's right edge: the row's own while the list does not scroll, the band
  // under the list while it does (across the scrollbar's gutter), lying on the row.
  const sl = document.querySelector('.view-library .chart-list li.selected')
  const ll = document.querySelector('.view-library .lib-list')?.getBoundingClientRect()
  const band = document.querySelector('.view-library .lib-list .sel-band')
  const bandOn = !!band && getComputedStyle(band).display !== 'none'
  const paint = bandOn ? band : sl
  const bg = paint ? getComputedStyle(paint).backgroundColor : ''
  const pr = paint?.getBoundingClientRect()
  const sr = sl?.getBoundingClientRect()
  return {
    off,
    gutter: ul.offsetWidth - ul.clientWidth,
    scrolls: ul.scrollHeight > ul.clientHeight + 1,
    band: bandOn,
    selGap: pr && ll ? ll.right - pr.right : null,
    selOnRow: !!pr && !!sr && Math.abs(pr.top - sr.top) <= 0.5 && Math.abs(pr.bottom - sr.bottom) <= 0.5 && Math.abs(pr.left - sr.left) <= 0.5,
    selPainted: bg !== '' && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent',
  }
}

/**
 * In the page: every label of the lanes against its own marker (`data-of` = the marker's `data-at`), and every marker
 * left without one (U7b final check #2: a bare Rāhu MD, `Su PD` set between two ◇, `Ma AD` left of its ◆ after a ◇;
 * the cohesion fixes before it: labels above their diamonds, between two lanes, read as the lane above's).
 * - A label is its marker's key, with the level by the panel's one rule (`data-form`: `all` every label `Ju PD`; `md-ad`
 *   MDs and ADs `Ra MD`, PDs `Ju`); an MD's or an AD's label is always `<key> MD` / `<key> AD` (QA round 1: the old
 *   third form, every key alone, wrote a Rāhu MD `Ra`).
 * - `data-side="right"`: on its lane's markers' line (its box spans the diamond's centre), starting ≤ 8 px right of
 *   its diamond, ending ≥ 4 px before the next marker; no leader.
 * - `data-side="below"`: under its own diamond, inside its own lane (over the next lane's top), hung from one
 *   `line.leader` with its `data-of`: from ≤ 3 px under the diamond's lower point, on the diamond's centre, to ≤ 4 px
 *   right of the label's start, over its capitals, leaning 12.5 px at most, on the diamond's side of the now line.
 * - Two labels on one line 3 px apart at least (their ink boxes); no stroke on the text, nothing left of the old `.up`,
 *   `.up-ko`, `.lead`, `.knock` or `.ev-halo` drawings.
 * - Off the now line, but for an MD or AD label marked `data-cross` (the now line alone left it no room): its box spans
 *   the now line's x, which no piece of the now line crosses; no other label's box reaches within 1.5 px of it.
 * - No month gridline (`line.tick`, drawn in pieces) crosses any label's box, nor a "through" line's (QA round 1: a
 *   gridline ran between `Ma` and `AD`).
 * - A marker with no label is marked `data-bare`, titled with what changes there, a PD, under the `md-ad` form.
 * Returns the problems (`bad`), the counts, the form, the bare markers as `<lane>: <level> <x>` and the panel's own
 * lists (`listed`, `soonBare`).
 */
function laneLabels() {
  const box = document.querySelector('.view-library .act-lanes')
  const svg = box?.querySelector('svg.act-plot')
  const list = (a) => (box?.getAttribute(a) ?? '').split('; ').filter(Boolean)
  const form = box?.getAttribute('data-form') ?? ''
  const out = {
    bad: [],
    bare: [],
    whole: [],
    cross: [],
    ticks: 0,
    labels: 0,
    marks: 0,
    right: 0,
    below: 0,
    form,
    listed: list('data-bare'),
    soonBare: list('data-soon-bare'),
    // the gutter, whether the lanes sit beside Coming up, and every lane name drawn cut (its whole name in its title)
    gutter: Number(box?.getAttribute('data-gutter') ?? 0),
    panelW: svg ? Math.round(svg.getBoundingClientRect().width * 10) / 10 : 0,
    split: !!document.querySelector('.view-library .library[data-split]'),
    names: [],
    cutNames: [],
  }
  if (!svg) return out
  for (const n of svg.querySelectorAll('text.lane-n')) {
    const full = n.querySelector('title')?.textContent ?? null
    out.names.push(full ?? n.textContent)
    if (full !== null) out.cutNames.push(full)
  }
  if (!['all', 'md-ad'].includes(form)) out.bad.push(`the panel's form "${form}"`)
  if (svg.querySelector('.up, .up-ko, .lead, .knock, .ev-halo')) out.bad.push('an old drawing (.up, .up-ko, .lead, .knock or .ev-halo)')
  const nowPieces = [...svg.querySelectorAll('line.now')].map((l) => l.getBBox())
  const nowX = nowPieces.length ? Number(svg.querySelector('line.now').getAttribute('x1')) : null
  if (new Set([...svg.querySelectorAll('line.now')].map((l) => l.getAttribute('x1'))).size > 1) out.bad.push('the now line in pieces at two x')
  // A vertical line (1 px wide at its x) crossing a box: its piece overlaps the box's height where its x is inside it.
  const crosses = (ln, b) => ln.x + 1 > b.x && ln.x < b.x + b.width && ln.y < b.y + b.height && ln.y + ln.height > b.y
  const ticks = [...svg.querySelectorAll('line.tick')].map((l) => ({ x: Number(l.getAttribute('x1')) - 0.5, y: Math.min(Number(l.getAttribute('y1')), Number(l.getAttribute('y2'))), height: Math.abs(Number(l.getAttribute('y2')) - Number(l.getAttribute('y1'))) }))
  out.ticks = ticks.length
  for (const t of svg.querySelectorAll('text.ev-t, .lane-thru text')) {
    const b = t.getBBox()
    const on = ticks.filter((ln) => crosses(ln, b))
    if (on.length) out.bad.push(`a month gridline at ${on.map((ln) => ln.x + 0.5).join(', ')} crosses "${(t.textContent ?? '').replace(/\s+/g, ' ').trim()}" (${b.x.toFixed(1)}…${(b.x + b.width).toFixed(1)}, ${b.y.toFixed(1)}…${(b.y + b.height).toFixed(1)})`)
  }
  const lanes = [...svg.querySelectorAll('g.lane')]
  for (const [li, lane] of lanes.entries()) {
    const n = lane.querySelector('.lane-n')
    const name =
      n?.querySelector('title')?.textContent ??
      [...(n?.childNodes ?? [])]
        .filter((c) => c.nodeType === 3)
        .map((c) => c.textContent)
        .join('')
    const marks = [...lane.querySelectorAll('.mkg')].map((g) => {
      const top = g.querySelector('path:last-of-type')
      const b = top.getBBox()
      return { g, at: g.getAttribute('data-at'), lvl: (/mk-(md|ad|pd)/.exec(top.getAttribute('class') ?? '')?.[1] ?? '?').toUpperCase(), b, cx: b.x + b.width / 2, cy: b.y + b.height / 2 }
    })
    // The next lane's top: over its markers' line by an MD's half-height and its labels' boxes (a callout never reaches
    // the lane under it).
    const nextTop = (() => {
      const nm = lanes[li + 1]?.querySelector('.mkg path:last-of-type')
      const tops = [...(lanes[li + 1]?.querySelectorAll('text.ev-t') ?? [])].map((t) => t.getBBox().y)
      if (nm) {
        const b = nm.getBBox()
        return Math.min(b.y + b.height / 2 - 5, ...tops)
      }
      return tops.length ? Math.min(...tops) : Infinity
    })()
    const texts = [...lane.querySelectorAll('text.ev-t')]
    const leaders = [...lane.querySelectorAll('line.leader')]
    out.marks += marks.length
    out.labels += texts.length
    const boxes = []
    for (const t of texts) {
      const text = (t.textContent ?? '').replace(/\s+/g, ' ').trim()
      const m = marks.find((k) => k.at === t.getAttribute('data-of'))
      if (!m) {
        out.bad.push(`${name}: "${text}" names no marker`)
        continue
      }
      const l = t.getBBox()
      const side = t.getAttribute('data-side')
      boxes.push({ side, a: l.x, b: l.x + l.width, text })
      const where = `${name}: "${text}" (${m.lvl} at ${m.at}) at ${l.x.toFixed(1)}…${(l.x + l.width).toFixed(1)}`
      const whole = form === 'all' || m.lvl !== 'PD'
      if (!new RegExp(whole ? `^\\S+ ${m.lvl}$` : '^\\S+$').test(text)) out.bad.push(`${where}: not "<key>${whole ? ` ${m.lvl}` : ''}" (form ${form})`)
      if (m.lvl !== 'PD') out.whole.push(text)
      // Off the now line, but for an MD or AD label the now line alone left no room: it crosses it, which breaks around it.
      const onNow = nowX !== null && l.x < nowX + 1.5 && l.x + l.width > nowX - 1.5
      if (onNow && !t.hasAttribute('data-cross')) out.bad.push(`${where}: on the now line, not marked data-cross`)
      if (t.hasAttribute('data-cross')) {
        out.cross.push(text)
        if (m.lvl === 'PD') out.bad.push(`${where}: a PD's label across the now line`)
        const cut = nowPieces.filter((ln) => ln.y < l.y + l.height && ln.y + ln.height > l.y)
        if (cut.length) out.bad.push(`${where}: the now line runs through it (${cut.map((ln) => `${ln.y.toFixed(1)}…${(ln.y + ln.height).toFixed(1)}`).join(', ')})`)
      }
      const lead = leaders.filter((d) => d.getAttribute('data-of') === m.at)
      if (side === 'right') {
        out.right += 1
        if (!(l.y < m.cy && m.cy < l.y + l.height)) out.bad.push(`${where}: off its marker's line (${l.y.toFixed(1)}…${(l.y + l.height).toFixed(1)}, the diamond's centre ${m.cy.toFixed(1)})`)
        if (!(l.x >= m.b.x + m.b.width - 0.5 && l.x <= m.b.x + m.b.width + 8)) out.bad.push(`${where}: not right beside its diamond (${m.b.x.toFixed(1)}…${(m.b.x + m.b.width).toFixed(1)})`)
        const next = marks.filter((o) => o.b.x > m.b.x + m.b.width).sort((p, q) => p.b.x - q.b.x)[0]
        if (next && l.x + l.width > next.b.x - 4 + 0.5) out.bad.push(`${where}: ends ${(next.b.x - l.x - l.width).toFixed(1)} px before the next marker`)
        if (lead.length) out.bad.push(`${where}: a leader on a label beside its marker`)
      } else if (side === 'below') {
        out.below += 1
        if (!(l.y > m.b.y + m.b.height)) out.bad.push(`${where}: not under its diamond (its top ${l.y.toFixed(1)}, the diamond's foot ${(m.b.y + m.b.height).toFixed(1)})`)
        if (!(l.y + l.height < nextTop)) out.bad.push(`${where}: reaches the next lane (${(l.y + l.height).toFixed(1)} against ${nextTop.toFixed(1)})`)
        if (lead.length !== 1) out.bad.push(`${where}: ${lead.length} leaders`)
        else {
          const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((k) => Number(lead[0].getAttribute(k)))
          const base = Number(t.getAttribute('y'))
          const foot = m.b.y + m.b.height
          // The leader on the half-pixel nearest its marker's x (drawn sharp), 0.5 px from it at most; the diamond's
          // points are drawn to 0.1 px (`r1`), so its drawn centre may lie 0.05 px further, and the box adds float noise.
          // (QA round 1, the 200 % shot: a leader at 255.5 under a diamond drawn at 256.0, its nearest half-pixel, failed
          // the 0.5 bound this check had.)
          const ok =
            Math.abs(x1 - m.cx) <= 0.56 &&
            y1 >= foot - 0.01 &&
            y1 <= foot + 3 &&
            x2 >= l.x - 0.5 &&
            x2 <= l.x + 4 &&
            y2 <= base - 7.7 &&
            y2 - y1 >= 4 &&
            Math.abs(x2 - x1) <= 12.5 &&
            // never across the now line: neither end on its far side; a leader whose marker stands in the line's pixel
            // starts on it and leans away (U7, ruling C69)
            (nowX === null || (x1 - nowX) * (x2 - nowX) >= 0)
          if (!ok) out.bad.push(`${where}: its leader ${x1},${y1} → ${x2},${y2} (the diamond ${m.cx.toFixed(1)}, foot ${foot.toFixed(1)}; the baseline ${base})`)
        }
      } else out.bad.push(`${where}: side "${side}"`)
      // No stroke on the label itself (the gridlines and the now line stop at its knock-out instead).
      const sw = parseFloat(getComputedStyle(t).strokeWidth)
      if (getComputedStyle(t).stroke !== 'none' && sw > 0) out.bad.push(`${where}: stroked (${sw} px)`)
    }
    for (const sd of ['right', 'below']) {
      const on = boxes.filter((x) => x.side === sd).sort((p, q) => p.a - q.a)
      for (let i = 1; i < on.length; i++) if (on[i].a < on[i - 1].b + 3 - 0.5) out.bad.push(`${name}: "${on[i - 1].text}" and "${on[i].text}" ${(on[i].a - on[i - 1].b).toFixed(1)} px apart`)
    }
    if (leaders.length !== boxes.filter((x) => x.side === 'below').length) out.bad.push(`${name}: ${leaders.length} leaders for ${boxes.filter((x) => x.side === 'below').length} labels under their markers`)
    for (const m of marks) {
      const own = texts.filter((t) => t.getAttribute('data-of') === m.at)
      const where = `${name}: ${m.lvl} at ${m.at}`
      if (own.length > 1) out.bad.push(`${where}: ${own.length} labels`)
      const bare = m.g.hasAttribute('data-bare')
      if (bare !== (own.length === 0)) out.bad.push(`${where}: ${bare ? 'marked bare, with a label' : 'no label, not marked bare'}`)
      if (own.length) continue
      out.bare.push(`${name}: ${m.lvl} ${m.at}`)
      if (m.lvl !== 'PD') out.bad.push(`${where}: an ${m.lvl} left bare`)
      if (form !== 'md-ad') out.bad.push(`${where}: bare under the form "${form}" (only the PDs' key alone leaves a PD bare)`)
      // Its tooltip names the change (`MD Ra · 2026-11-23`, `AD Sa › Ma · …`).
      const line = (m.g.querySelector('title')?.textContent ?? '').split('\n').find((x) => x.startsWith(`${m.lvl} `))
      if (!line) out.bad.push(`${where}: bare, and its tooltip does not name it`)
    }
  }
  return out
}

/**
 * In the page: ctx.verifyNoClipping's measure (harness collectClipped) over Home's own elements: every visible field
 * shows its whole value and no one-line text is cut to an ellipsis. Zoomed in, the toolbar's chart tabs shorten their
 * names with an ellipsis by design of the tab strip (U1, not Home), so the page-wide check cannot speak for Home there.
 */
function homeClipped() {
  const out = []
  let n = 0
  const root = document.querySelector('.view-library')
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
  const name = (el) => `<${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : ''}>`
  for (const el of root.querySelectorAll('input, textarea')) {
    if (!shown(el) || ['checkbox', 'radio', 'hidden', 'range', 'color', 'file'].includes(el.type)) continue
    n += 1
    if (el.scrollWidth > el.clientWidth + 1) out.push(`${name(el)} "${el.value}" ${el.scrollWidth}>${el.clientWidth}`)
  }
  for (const el of root.querySelectorAll('*')) {
    if (getComputedStyle(el).textOverflow !== 'ellipsis' || !shown(el)) continue
    n += 1
    if (el.scrollWidth > el.clientWidth + 1) out.push(`${name(el)} cut to an ellipsis: "${(el.textContent ?? '').trim().slice(0, 60)}"`)
  }
  return { n, out }
}

/** In the page: the zoomed layout (one pane, Today under the library, nothing overlapping or of no width). */
function zoomFacts() {
  const q = (s) => document.querySelector(s)
  const r = (e) => e.getBoundingClientRect()
  const main = q('.view-library .home-main')
  const col = q('.view-library .library')
  const today = q('.view-library .today')
  const rows = [...document.querySelectorAll('.view-library .chart-list li')]
  const meet = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
  const overlaps = []
  for (const li of rows) {
    const cells = ['.orb-c', '.chart-item', '.born', '.lm', '.das', '.lerr'].map((s) => li.querySelector(s)).filter((e) => e && e.getClientRects().length)
    for (let i = 0; i < cells.length; i++)
      for (let j = i + 1; j < cells.length; j++) if (meet(r(cells[i]), r(cells[j]))) overlaps.push(`${li.querySelector('.ci-name')?.textContent}: ${cells[i].className} × ${cells[j].className}`)
    for (const c of cells) if (r(c).right > r(li).right + 0.5) overlaps.push(`${li.querySelector('.ci-name')?.textContent}: ${c.className} past the row`)
  }
  const brief = q('.view-library .brief')
  const bc = brief?.querySelector('.bchart')
  const bb = brief?.querySelector('.bbody')
  if (bc && bb && meet(r(bc), r(bb))) overlaps.push('brief: picture × body')
  const head = q('.view-library .lhead')
  return {
    vw: Math.round(innerWidth),
    libW: Math.round(col.clientWidth),
    todayBelow: !!today && r(today).top >= r(col).bottom - 1,
    libScrolls: getComputedStyle(col).overflowY !== 'visible',
    pane: getComputedStyle(main).overflowY,
    names: rows.map((li) => Math.round(r(li.querySelector('.ci-name')).width)),
    stacked: !head || head.getClientRects().length === 0,
    overlaps,
  }
}

export async function largeLibrary(ctx) {
  const { page } = ctx
  const lib = page.locator('.view-library')
  const rowOf = (name) =>
    lib.locator('.chart-list li', {
      has: page.locator('.ci-name', { hasText: name }),
    })
  const select = async (name) => {
    await rowOf(name).locator('.born').click()
    await page
      .locator('#brief-h', { hasText: name })
      .or(lib.locator('section.brief.pending', { hasText: name }))
      .first()
      .waitFor()
    await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
    await page.waitForTimeout(200)
  }
  const names = () => lib.locator('.chart-list .ci-name').allInnerTexts()
  const search = lib.getByRole('searchbox', { name: 'Search the library' })
  const searchNames = async (text) => {
    await search.fill(text)
    await page.waitForTimeout(250)
    return lib.locator('.chart-list .ci-name').allInnerTexts()
  }
  let facts = {}
  /** The brief's box in each state (its height is one, its picture's box one, drawn or not). */
  const boxes = {}
  const reset = () => setWindow(ctx, 1440, 900, 1)

  await ctx.step('Home, a larger library: eight more charts saved through the bridge', async () => {
    await setWindow(ctx, 1440, 900)
    const r = await page.evaluate(seedCharts, { SEED, NOTE })
    facts = r.facts
    ctx.check(r.saved.length === 8 && r.saved.every((x) => x.ok), `eight charts saved: ${r.saved.map((x) => `${x.name}${x.ok ? '' : ` (${x.err})`}`).join(', ')}`)
    ctx.check(
      facts.uttara !== null && facts.polarVaraNull === true && facts.unknownCandidates > 0 && facts.badRefused !== null,
      `the cases are what they claim: Moon in Uttarabhādrapadā on ${facts.uttara}; Tromsø vāra null ${facts.polarVaraNull}; ${facts.unknownCandidates} Viṃśottarī candidates for the unknown time; 1650 refused: "${facts.badRefused}"`,
    )
    // Added (QA U7b f2): a row's place line read the summary's bare `Varanasi` until its chart computed, then widened to
    // `Varanasi, Uttar Pradesh` (and so did the Delete dialog). The summary now carries the admin area (E1
    // `ChartSummary.admin1`); read the rows the moment Home lists them after a reload, while charts are still computing,
    // and every place line is already whole.
    {
      await page.reload()
      await page.waitForSelector('figure.chart[data-varga="D1"] svg', { timeout: 30_000 })
      await ctx.home()
      await page.waitForFunction(() => document.querySelectorAll('.view-library .chart-list li').length === 10, null, { timeout: 30_000 })
      const first = await page.evaluate(async () => {
        const rows = [...document.querySelectorAll('.view-library .chart-list li')].map((li) => ({
          name: li.querySelector('.ci-name')?.textContent ?? '',
          place: li.querySelector('.ci-meta')?.firstChild?.textContent ?? '',
          computing: !li.querySelector('.lerr') && !li.querySelector('.lm > span'),
        }))
        const sums = (await window.jyotish.listCharts()).value ?? []
        return { rows, sums: sums.map((x) => ({ name: x.name, placeName: x.placeName, admin1: x.admin1 ?? null })) }
      })
      const want = (x) => (x.admin1 && !x.placeName.split(/,\s*/).includes(x.admin1) ? `${x.placeName}, ${x.admin1}` : x.placeName)
      const bad = first.rows.filter((r) => {
        const x = first.sums.find((y) => y.name === r.name)
        return !x || r.place !== want(x)
      })
      const varanasi = first.sums.filter((x) => x.placeName === 'Varanasi')
      ctx.check(
        first.rows.length === 10 && bad.length === 0 && varanasi.length > 0 && varanasi.every((x) => x.admin1 === 'Uttar Pradesh'),
        `every row's place line is whole from the first paint, ${first.rows.filter((r) => r.computing).length} of ${first.rows.length} rows still computing when read: ${first.rows.map((r) => `${r.name}: “${r.place}”${r.computing ? ' (computing)' : ''}`).join('; ')}${bad.length ? `; NOT whole: ${bad.map((r) => r.name).join(', ')}` : ''}`,
      )
    }
    const tabs = await reopenTabs(ctx)
    ctx.check(tabs === `Home | ${INPUT.name} | ${CLEARED.name}`, `after the reload the chart tabs are as before: ${tabs}`)
    await page.waitForFunction(() => document.querySelectorAll('.view-library .chart-list li').length === 10, null, { timeout: 30_000 })
    await select(INPUT.name)
  })

  await ctx.step('Home, ten charts at 1440 × 900: the budget, every heading over its cells, Coming up in view', async () => {
    await reset()
    boxes.computed = await page.evaluate(briefBox)
    const b = await page.evaluate(budgetFacts)
    ctx.check(
      !b.colScrolls && b.upInView && b.listScrolls && b.rowsShown >= 2 && b.rowsShown < b.rows,
      `the column fits the window: ${b.rowsShown} of ${b.rows} rows shown (the rest scroll inside the table), ${b.lanes} lanes, Coming up ends at ${b.upBottom} ≤ ${b.colBottom}; the column itself does not scroll`,
    )
    const left = 7 - b.lanes
    ctx.check(
      b.lanes >= 2 && b.more === `${left} more ${left === 1 ? 'chart' : 'charts'} not shown`,
      `the lanes left out are counted in the panel's head: "${b.more}" (${b.lanes} drawn of 7 with a running Viṃśottarī)`,
    )
    ctx.check(b.statesLines === 1 && b.statesH <= 19, `the brief's States row is one line (${b.statesH} px)`)
    // The lower row side by side (or Coming up trimmed) before rows are taken away: about four rows in view.
    const low = await checkLower(ctx, 'ten charts at 1440 × 900')
    ctx.check(b.rowsShown >= 4, `ten charts at 1440 × 900: ${b.rowsShown} rows in view${low.split ? ', Daśā activity and Coming up side by side' : ''}`)
    const a = await page.evaluate(headAlign)
    ctx.check(
      a.scrolls && a.off.length === 0 && a.band && a.selPainted && a.selOnRow && a.selGap !== null && Math.abs(a.selGap) <= 0.5,
      `every heading over its cells while the list scrolls (its ${a.gutter} px gutter taken from the rows' padding); the selection's wash lies on its row and runs across the gutter to the table's edge (${a.selGap?.toFixed(1)} px from it)${a.off.length ? `: ${a.off.join('; ')}` : ''}`,
    )
    await page.evaluate(() => {
      const ul = document.querySelector('.view-library .chart-list')
      ul.scrollTop = ul.scrollHeight
    })
    const a2 = await page.evaluate(headAlign)
    ctx.check(a2.off.length === 0, `and scrolled to the end${a2.off.length ? `: ${a2.off.join('; ')}` : ''}`)
    await page.waitForTimeout(100)
    const fEnd = await page.evaluate(fadeFacts)
    await page.evaluate(() => {
      const ul = document.querySelector('.view-library .chart-list')
      ul.scrollTop = Math.round(ul.scrollHeight / 2 / 52) * 52
    })
    await page.waitForTimeout(100)
    const fMid = await page.evaluate(fadeFacts)
    await page.evaluate(() => (document.querySelector('.view-library .chart-list').scrollTop = 0))
    await page.waitForTimeout(100)
    const fTop = await page.evaluate(fadeFacts)
    // A list in part says so: a shade at the edge rows lie beyond (U7b fix round cf1, item 4), on the list's own box;
    // none at an edge with nothing beyond it. 8 px under the rows, over none of their data (cf2, item 8: a 20 px fade of
    // the panel colour over the rows washed the last row's AD bar, #5983DB for #2C62D1, and tinted the selected row; the
    // previous check asked for 16 to 24 px of the panel colour); the selection's band opaque over it.
    const fadeOk = (f, above, below) =>
      f.top.shown === above &&
      f.bot.shown === below &&
      f.bandOpaque &&
      [f.top, f.bot].filter((x) => x.shown).every((x) => x.h >= 6 && x.h <= 10 && x.inList && x.shade && x.under && x.clicksThrough && x.over.length === 0)
    ctx.check(
      fadeOk(fTop, false, true) && fadeOk(fMid, true, true) && fadeOk(fEnd, true, false),
      `the list scrolling, a fade where rows lie beyond its edge: at the top ${JSON.stringify(fTop)}; mid ${JSON.stringify(fMid)}; at the end ${JSON.stringify(fEnd)}`,
    )
    // Coming up says how many of the window's changes it shows; its first (the soonest of all) has a lane.
    const up = await page.evaluate(upFacts)
    const m = /^next 180 days · (?:all charts|(\d+) of (\d+) shown)$/.exec(up.note)
    ctx.check(
      !!m &&
        (m[1] === undefined
          ? up.listed === up.shown
          : Number(m[1]) === up.shown && Number(m[2]) > up.shown && Number(m[2]) >= up.listed && up.title.includes(`${up.shown} soonest of the ${m[2]}`)),
      `Coming up's head says what it leaves out: "${up.note}" (${up.shown} entries shown; title "${up.title}")`,
    )
    ctx.check(
      up.first !== null && up.lanes.includes(up.first),
      `the soonest change in Coming up (${up.first}) has a lane: the lanes are the charts whose next change comes soonest (${up.lanes.join(', ')})`,
    )
    // Selected below the rows in view (the seventh of ten, with four in view), the list rests on whole rows (no row cut
    // at its top or bottom edge) ...
    const below = await page.evaluate((name) => {
      const ul = document.querySelector('.view-library .chart-list')
      const li = [...ul.children].find((x) => x.querySelector('.ci-name')?.textContent === name)
      return li ? li.getBoundingClientRect().top >= ul.getBoundingClientRect().bottom - 0.5 : null
    }, SEED.ravi)
    await select(SEED.ravi)
    await page.waitForTimeout(400)
    const r1 = await page.evaluate(listRest)
    ctx.check(below === true && r1.whole && r1.top > 0, `selected out of view (${SEED.ravi}), the list scrolls to whole rows: offset ${r1.top} px, height ${r1.h} px, a row ${r1.rowH} px`)
    // ... and comes to rest on whole rows after a wheel turn of a part of a row.
    const ulBox = await lib.locator('.chart-list').boundingBox()
    await page.mouse.move(ulBox.x + ulBox.width / 2, ulBox.y + ulBox.height / 2)
    await page.mouse.wheel(0, -30)
    await page.waitForTimeout(700)
    const r2 = await page.evaluate(listRest)
    ctx.check(r2.whole, `after a 30 px wheel turn the list rests on whole rows again (offset ${r2.top} px)`)
    const sc = await page.evaluate(scrollers)
    ctx.check(sc.length === 1 && sc[0] === '.chart-list', `one scroller from the list up: ${sc.join(', ') || 'none'}`)
    // A selected chart always has its lane; a long name widens the gutter and is drawn whole (side by side too).
    await select(SEED.long)
    const lf = await page.evaluate(laneFacts)
    const g = await page.evaluate(() => Number(document.querySelector('.view-library .act-lanes')?.getAttribute('data-gutter')))
    const cut = await page.evaluate(() => [...document.querySelectorAll('.view-library .act-lanes text.lane-n')].filter((t) => t.querySelector('title')).length)
    ctx.check(lf.names.includes(SEED.long) && g > 84 && g <= 160 && cut === 0, `the selected chart has its lane; the gutter is ${g} px for ${lf.names.join(', ')}, no name cut`)
    // For the shot: the selected row back in view (the wheel turned it out), the pointer off the rows (no hover wash).
    await rowOf(SEED.long).evaluate((el) => el.scrollIntoView({ block: 'nearest' }))
    const h1 = await page.locator('#lib-h').boundingBox()
    await page.mouse.move(h1.x + h1.width / 2, h1.y + h1.height / 2)
    await page.waitForTimeout(700)
    const r3 = await page.evaluate(listRest)
    ctx.check(r3.whole, `brought back into view, the selected row rests on whole rows (offset ${r3.top} px)`)
    await noToasts(page)
    await lanesInShot(ctx, `ten charts at 1440 × 900, ${SEED.long} selected`)
    await ctx.shot('home-ten-charts-1440x900')
    await ctx.verifyNoOverflow('Home, ten charts')
    await ctx.verifyNoClipping('Home, ten charts')
    await ctx.verifyHitTargets('Home, ten charts')
    await ctx.verifyNoDevStrings('Home, ten charts')
    await verifyHomeStrings(ctx, 'Home, ten charts')
  })

  await ctx.step('Home, ten charts at 1280 × 900 and 1280 × 800: the column never scrolls, Coming up in view', async () => {
    for (const [w, h] of [
      [1280, 900],
      [1280, 800],
    ]) {
      await setWindow(ctx, w, h, 1)
      await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
      // The selected row in view, the pointer off the rows (as at 1440 × 900).
      await rowOf(SEED.long).evaluate((el) => el.scrollIntoView({ block: 'nearest' }))
      const h1 = await page.locator('#lib-h').boundingBox()
      await page.mouse.move(h1.x + h1.width / 2, h1.y + h1.height / 2)
      await page.waitForTimeout(700)
      const b = await page.evaluate(budgetFacts)
      const sc = await page.evaluate(scrollers)
      const split = await page.evaluate(() => document.querySelector('.view-library .library')?.hasAttribute('data-split') ?? false)
      ctx.check(
        !b.colScrolls && b.upInView && b.rowsShown >= 2 && b.lanes >= 2 && sc.length <= 1 && (await page.evaluate(listRest)).whole,
        `${w} × ${h}: ${b.rowsShown} of ${b.rows} rows, ${b.lanes} lanes${split ? ', Daśā activity and Coming up side by side' : ''}; Coming up ends at ${b.upBottom} ≤ ${b.colBottom}; the column does not scroll (scrolling: ${sc.join(', ') || 'nothing'})`,
      )
      const cols = await page.evaluate(upColumns)
      ctx.check(cols.n > 0 && cols.dateSpread <= 0.5 && cols.cdSpread <= 0.5 && cols.apart, `${w} × ${h}: Coming up's dates and countdowns in columns (${cols.n} entries)`)
      const lanes = await page.evaluate(laneFacts)
      ctx.check(
        lanes !== null && lanes.keyOverrun === 0 && lanes.touching === '' && lanes.over.length === 0 && lanes.outside.length === 0,
        `${w} × ${h}: the lanes clean (key inside, nothing touching, no label on a mark, the now line or outside${lanes?.over.length ? `: ${lanes.over.join('; ')}` : ''})`,
      )
      await checkLower(ctx, `ten charts at ${w} × ${h}`)
      const sa = await page.evaluate(headAlign)
      ctx.check(
        !sa.scrolls || (sa.band && sa.selOnRow && sa.selGap !== null && Math.abs(sa.selGap) <= 0.5),
        `${w} × ${h}: the selection's wash reaches the table's edge (${sa.scrolls ? `the list scrolls; ${sa.selGap?.toFixed(1)} px` : 'the list does not scroll'})`,
      )
      await noToasts(page)
      await ctx.shot(`home-ten-charts-${w}x${h}`)
      await ctx.verifyNoOverflow(`Home, ten charts, ${w} × ${h}`)
      await ctx.verifyNoClipping(`Home, ten charts, ${w} × ${h}`)
    }
    await reset()
  })

  // QA round (major): under Settings › Numerals = Devanagari, Home converted its dates, clocks, countdowns and degrees
  // but wrote the row's pāda (`Moon Dhaniṣṭhā 4`) and UTC offset (`UTC+05:30`), the brief's pāda, the lanes' year
  // (`2027`), the panels' head notes (`90 days back · 180 ahead`, `next 180 days`), the sidebar counts and `1 chart` in
  // Latin digits beside them, where the chart shell writes every such figure in Devanagari (shell.mjs, "Devanagari
  // numerals over the shell"). Every figure Home shows (its text and its tooltips) follows the setting; chart names,
  // tags, keycaps and varga ids (`D1`) are names, not figures, and spoken text keeps the words a screen reader says.
  await ctx.step('Home under Devanagari numerals: every figure in Devanagari digits (ten charts, 1440 and 1280, light and dark)', async () => {
    const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
    await reset()
    await setNumerals(ctx, 'devanagari')
    try {
      await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
      // The states a figure can be in: the running chart, an unknown birth time (its seed candidates), a timeline that
      // ended (the age it was computed to), a refused chart (the supported years); rows of each are in the list.
      for (const name of [SEED.unknown, SEED.ended, SEED.bad, INPUT.name]) {
        await select(name)
        const f = await page.evaluate(homeFigures)
        ctx.check(
          f.deva >= 20 && f.text.length === 0,
          `Devanagari numerals, ${name} selected: Home writes ${f.deva} texts in Devanagari digits and none in Latin${f.text.length ? ` (Latin: ${f.text.slice(0, 10).join(' | ')})` : ''}`,
        )
        ctx.check(f.titles.length === 0, `Devanagari numerals, ${name} selected: no tooltip of Home writes a figure in Latin digits (${f.nTitles} with figures)${f.titles.length ? `: ${f.titles.slice(0, 8).join(' | ')}` : ''}`)
      }
      // The row and the brief carry the figures the QA named, each in Devanagari.
      const named = await page.evaluate(() => {
        const row = document.querySelector('.view-library .chart-list li.selected')
        const t = (el) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
        return {
          pada: t(row?.querySelector('.lm > span:last-child .num')),
          offset: t(row?.querySelector('.born .t3 .num')),
          briefPada: t(document.querySelector('.view-library .brief .kv2 dd:nth-of-type(3) .num')),
          years: [...document.querySelectorAll('.view-library .act-plot .tick-t')].map(t).filter((s) => /\d|[०-९]{4}/.test(s)),
          notes: [...document.querySelectorAll('.view-library .h-note')].map(t),
          counts: [...document.querySelectorAll('.view-library .sidebar .count, .view-library .lib-top .count')].map(t),
        }
      })
      const deva = (s) => /^[^0-9]*[०-९][^0-9]*$/.test(s)
      ctx.check(
        deva(named.pada) && deva(named.offset) && deva(named.briefPada) && named.years.every(deva) && named.notes.length >= 2 && named.notes.every(deva) && named.counts.length >= 5 && named.counts.every(deva),
        `the figures QA named, in Devanagari: the row's pāda "${named.pada}" and offset "${named.offset}", the brief's pāda "${named.briefPada}", the lanes' year ${named.years.join(', ') || '(none in the window)'}, the head notes ${named.notes.join(' | ')}, the counts ${named.counts.join(', ')}`,
      )
      for (const [w, h] of [
        [1440, 900],
        [1280, 900],
      ]) {
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await setWindow(ctx, w, h, 1)
          await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
          await rowOf(INPUT.name).evaluate((el) => el.scrollIntoView({ block: 'nearest' }))
          await parkPointer(ctx)
          await page.waitForTimeout(300)
          await noToasts(page)
          await lanesInShot(ctx, `Home, Devanagari numerals, ${w} × ${h} ${theme}`)
          await ctx.shot(`home-deva-numerals-${w}x${h}-${theme.replace('parchment-', '')}`)
        }
        // The Lagna · Moon column is measured with the pāda as drawn (`४`): no heading off its cells, nothing cut.
        const al = await page.evaluate(headAlign)
        ctx.check(al.off.length === 0, `Devanagari numerals, ${w} × ${h}: every heading over its cells${al.off.length ? `: ${al.off.join('; ')}` : ''}`)
        await ctx.verifyNoOverflow(`Home, Devanagari numerals, ${w} × ${h}`)
        await ctx.verifyNoClipping(`Home, Devanagari numerals, ${w} × ${h}`)
      }
    } finally {
      await ctx.setTheme(theme0)
      await setNumerals(ctx, 'latin')
      await reset()
      await select(INPUT.name)
    }
  })

  await ctx.step('Home: an unknown birth time shows no clock, lagna, pāda or daśā chain, and has no lane, Coming-up entry or engine match', async () => {
    await reset()
    const u = rowOf(SEED.unknown)
    const cells = await u.evaluate((li) => {
      // the shared varies rule (base.css `.vy`, W18): a 2 × 1 px dotted tile of the mark's ink, drawn by base.css alone
      const dotted = (e) => {
        const cs = getComputedStyle(e)
        return cs.backgroundImage.includes('linear-gradient') && cs.backgroundSize === '2px 1px'
      }
      // a stated day-range: no mark on it, in it or around it, and no rule drawn under it
      const plain = (e) => !!e && !e.closest('.vy') && !e.querySelector('.vy') && getComputedStyle(e).backgroundImage === 'none' && getComputedStyle(e).textDecorationLine === 'none'
      const orb = li.querySelector('.orb-c')
      return {
        date: li.querySelector('.born > span:first-child')?.textContent ?? '',
        q: li.querySelector('.born .conf-c')?.textContent ?? '',
        qTitle: li.querySelector('.born .conf-c')?.getAttribute('title') ?? '',
        lm: li.querySelector('.lm')?.innerText.replace(/\s+/g, ' ') ?? '',
        moon: li.querySelector('.lm > span:last-child')?.textContent ?? '',
        // the whole names: the line's title (one nakṣatra), or its names' own title (the birth date's nakṣatras)
        moonTitle: (() => {
          const sp = li.querySelector('.lm > span:last-child')
          return sp?.getAttribute('title') || sp?.querySelector('span[title]')?.getAttribute('title') || ''
        })(),
        // the birth date's nakṣatras (`Puṣya or Āśleṣā`): their text, whether they are stated plain
        range: (() => {
          const e = li.querySelector('.lm > span:last-child > span[title$=" over the birth date (birth time unknown)"]')
          return e ? { text: e.textContent.replace(/\s+/g, ' '), title: e.getAttribute('title') ?? '', plain: plain(e) } : null
        })(),
        vy: [...li.querySelectorAll('.lm .vy')].map((e) => ({ text: e.textContent.replace(/\s+/g, ' '), title: e.getAttribute('title') ?? '', dotted: dotted(e), grey: getComputedStyle(e).color })),
        grey: (() => {
          const p = document.createElement('span')
          p.style.color = 'var(--text-3)'
          li.appendChild(p)
          const c = getComputedStyle(p).color
          p.remove()
          return c
        })(),
        // the porthole's accessible name: on the element with role img (the row's span, or MoonDisc's svg)
        orb: [...(orb ? [orb, ...orb.querySelectorAll('[role="img"]')] : [])].filter((e) => e.getAttribute('role') === 'img').map((e) => e.getAttribute('aria-label') ?? ''),
        orbHidden: orb?.querySelector('svg')?.getAttribute('aria-hidden') ?? null,
        chain: !!li.querySelector('.das .dpath, .das .mbar'),
        note: li.querySelector('.das .dnote')?.innerText.replace(/\s+/g, ' ') ?? '',
        noteLines: [...li.querySelectorAll('.das .dnote > span')].map((e) => e.textContent.replace(/\s+/g, ' ')),
        noteCut: [...li.querySelectorAll('.das .dnote > span')].filter((e) => e.scrollWidth > e.clientWidth + 0.5).length,
      }
    })
    ctx.check(cells.q === 'time?' && cells.qTitle === 'Birth time unknown' && !/\d:\d\d/.test(cells.date), `born: "${cells.date}" ("time?", titled "${cells.qTitle}"; no clock)`)
    // Updated (INT-R w2a f2, one vocabulary for indeterminate facts across Home, header, tab and palette): the cell wrote
    // `Lagna unknown`, the nakṣatras `Puṣya/Āśleṣā` and titled the Moon `(pāda unknown: birth time unknown)`, in plain grey,
    // where the header writes `Lagna varies`, `Puṣya or Āśleṣā` and `pāda varies`, each varying word grey, dotted and
    // titled (shell/identity.ts). The cell now writes the header's words with its mark.
    // Updated (cohesion #23, with shell/identity.ts LAGNA_VARIES_TITLE): the title wrote `the lagna changes`; the term
    // is capitalised in prose on every surface, `the Lagna changes`.
    // Updated (INT-R residue, one rule for a stated day-range): the birth date's nakṣatras (`Puṣya or Āśleṣā`) were
    // dotted here, on the header and in the palette, and plain in the inspector and Compare. They are true at every birth
    // time on the date, so they are stated plain, titled `… over the birth date (birth time unknown)` (shell/identity.ts
    // `moonOverDayTitle`); `Lagna varies` and `pāda varies` keep the mark. The rule is base.css's shared one (W18).
    const vyOk = (t, title) => cells.vy.some((v) => v.text === t && v.title === title && v.dotted && v.grey === cells.grey)
    const multi = cells.range !== null
    ctx.check(
      /^Lagna varies (Moon )?\S/.test(cells.lm) &&
        !/\d|\/|unknown/.test(cells.lm) &&
        vyOk('varies', 'The birth time is unknown: the Lagna changes with the birth time.') &&
        cells.vy.length === (multi ? 1 : 2) &&
        (multi
          ? / or /.test(cells.range.text) && cells.range.plain && cells.range.title === `Moon in ${cells.range.text} over the birth date (birth time unknown)`
          : /, pāda varies$/.test(cells.moon) && vyOk('pāda varies', 'The birth time is unknown: the Moon’s pāda changes over the birth date.')),
      `Lagna · Moon: "${cells.lm}", the header's words, each varying word dotted, grey and titled (${cells.vy.map((v) => `“${v.text}”${v.dotted ? ' dotted' : ''}: ${v.title}`).join('; ')})${multi ? `, the birth date's nakṣatras “${cells.range.text}” ${cells.range.plain ? 'plain' : 'MARKED'}, titled “${cells.range.title}”` : ''}`,
    )
    // Added (INT-R w2a f2): the porthole draws the working moment's phase; its name gives the direction over the birth
    // date, as the chart tab's does, never the lit fraction MoonDisc names (`Moon at birth: waning, 63.4 percent lit`),
    // which changes by up to about 13 points over the day.
    ctx.check(
      cells.orb.length === 1 && (/^Moon (waxing|waning) over the birth date$/.test(cells.orb[0]) ? cells.orbHidden === 'true' : cells.orb[0] === 'Moon phase depends on the birth time') && !/percent/.test(cells.orb[0]),
      `the porthole's name states no birth-time fact (“${cells.orb.join(' | ')}”${cells.orbHidden === 'true' ? ', the disc decorative' : ''})`,
    )
    // Updated (INT-R w2a f2, terminology): "seeds", the Daśā view's word (and the time bar's), not "candidates".
    // Updated (QA U7b f2): the lines read `1 Viṃśottarī seed` over `depends on the birth time`, one sentence that said the
    // seed depends on the time, against the brief under it ("the same all day"), and with two seeds `2 Viṃśottarī seeds
    // depends on …`. Now the time bar's two lines, one vocabulary: what the birth time decides, then the seeds.
    ctx.check(
      !cells.chain && cells.noteLines.length === 2 && cells.noteLines[0] === 'Daśā depends on the birth time' && cells.noteLines[1] === `${facts.unknownCandidates} Viṃśottarī ${facts.unknownCandidates === 1 ? 'seed' : 'seeds'}` && cells.noteCut === 0,
      `Daśā now: "${cells.noteLines.join(' | ')}" (the time bar's lines, each whole), no MD › AD › PD`,
    )
    await select(SEED.unknown)
    const lf = await page.evaluate(laneFacts)
    const up = await lib.locator('.act-list li.act:not(.up-x)').allInnerTexts()
    const out = [SEED.unknown, SEED.ended, SEED.bad]
    ctx.check(
      !lf.names.some((n) => out.includes(n)) && !up.some((t) => out.some((n) => t.includes(n))),
      `selected, it still has no lane (${lf.names.join(', ')}), nor a Coming-up entry (nor have the ended and refused charts)`,
    )
    const brief = await lib.locator('section.brief').evaluate((b) => ({
      pic: !!b.querySelector('.bpic:not(.none)'),
      none: b.querySelector('.bpic.none')?.innerText.replace(/\s+/g, ' ').trim() ?? '',
      clockOff: (b.querySelector('.bpic.none .bwhy svg path')?.getAttribute('d') ?? '').includes('l11 11'),
      lines: b.querySelectorAll('.bline').length,
      cands: [...b.querySelectorAll('.bcands li')].map((li) => li.innerText.replace(/\s+/g, ' ').trim()),
      candTitles: [...b.querySelectorAll('.bcands li')].map((li) => li.getAttribute('title') ?? ''),
      rangeCut: [...b.querySelectorAll('.bcands .brange')].filter((e) => e.scrollWidth > e.clientWidth + 0.5).length,
      cap: b.querySelector('.bcap')?.innerText.replace(/\s+/g, ' ') ?? '',
      kv: [...b.querySelectorAll('.kv2 dd')].map((d) => d.innerText.replace(/\s+/g, ' ')),
      nkTitle: b.querySelectorAll('.kv2 dd')[2]?.getAttribute('title') ?? '',
    }))
    // Updated (cohesion #23): the frame said `no lagna or houses to draw`; the term is capitalised in prose, `no Lagna`.
    ctx.check(
      !brief.pic && brief.none === 'Birth time unknown no Lagna or houses to draw' && brief.clockOff && !/Lagna/.test(brief.cap),
      `the brief draws no D1 (its lagna would be the noon anchor's), a struck clock and "${brief.none}" in the frame's place; caption "${brief.cap}"`,
    )
    boxes.unknown = await page.evaluate(briefBox)
    // Under Devanagari labels too (U7b f2: a Devanagari label on base.css's 1.5 line grew the computed brief's States
    // row; the seed candidates name their nakṣatras the same way): the brief keeps its one height.
    try {
      await setDisplay(ctx, { mode: 'hi' })
      await select(SEED.unknown)
      const hi = await page.evaluate(briefBox)
      const deva = await page.evaluate(() => /[\u0900-\u097F]/.test(document.querySelector('.view-library .brief .bcands')?.textContent ?? ''))
      ctx.check(deva && Math.abs(hi.h - boxes.unknown.h) <= 0.01 && Math.abs(hi.h - 264) <= 0.01, `the unknown time's brief under Devanagari labels (its candidates' nakṣatras ${deva ? 'in Devanagari' : 'NOT in Devanagari'}) is ${hi.h} px high, as under IAST (${boxes.unknown.h})`)
    } finally {
      await setDisplay(ctx, { mode: 'IAST' })
      await select(SEED.unknown)
    }
    const note = (await lib.locator('section.brief .bnote').first().innerText()).replace(/\s+/g, ' ')
    ctx.check(/^Birth time unknown, so no running periods\. The seed/.test(note) && !/choose|chooser|pick|later|will /i.test(note), `the unknown time's Viṃśottarī note states what is: "${note}"`)
    // Updated (QA U7b f2): a seed wrote its lord's years as `7y 0m 0d`, the known time's balance format (`6y 4m 13d
    // left`), read as the balance at birth, which the engine says is unknown; and left out the one fact a practitioner
    // needs, the range in which the first MD ends. Now the Daśā view's chooser's years (`7 y`) and, under them, the
    // engine's range (`first MD ends 1975-08-13 – 1982-03-29`: md1EndEarliest, md1EndLatest), whole, the whole in the title.
    const near = (shown, utc) => !!utc && Math.abs(Date.parse(shown) - Date.parse(utc)) <= 86400000
    const seedOk = brief.cands.length === facts.unknownSeeds.length && brief.cands.every((c, i) => {
      const m = /^MD \S+ (\d+) y from \S.*? (first MD ends|ends) (\d{4}-\d{2}-\d{2}) – (\d{4}-\d{2}-\d{2})$/.exec(c)
      const e = facts.unknownSeeds[i]
      return !!m && Number(m[1]) === e.years && near(m[3], e.from) && near(m[4], e.to) && !/\dy \dm|\dm \dd/.test(c)
    })
    ctx.check(
      brief.lines === 0 && brief.cands.length === facts.unknownCandidates && seedOk && brief.rangeCut === 0 && brief.candTitles.every((t) => / MD, \d+ years, from \S.*: the first MD ends between \d{4}-\d{2}-\d{2} and \d{4}-\d{2}-\d{2}, depending on the birth time$/.test(t)),
      `Viṃśottarī names the ${facts.unknownCandidates} seed candidates instead of a chain, each with its lord's years and the engine's first-MD end range (${facts.unknownSeeds.map((x) => `${x.years} y, ${x.from} – ${x.to}`).join('; ')}), whole: ${brief.cands.join(' | ')} (titles: ${brief.candTitles.join(' | ')})`,
    )
    // Updated (W16, QA U7b r1q1): a flagged limb read `depends on the birth time` in plain grey, the Daśā's wording, with
    // no dotted rule and no title, where the intake preview writes the same flagged Tithi `varies over the day` under
    // the shared varies mark and the Nakṣatra beside it in this card is marked. Now the preview's words and mark: the
    // limb's value is `varies over the day`, one `.vy` dotted in the varies grey, titled `The birth time is unknown: the
    // <limb> changes over the birth date.`; a limb the engine does not flag carries no mark.
    const limbs = { vara: [0, 'vāra'], tithi: [1, 'tithi'], yoga: [3, 'yoga'], karana: [4, 'karaṇa'] }
    const flagged = Object.keys(limbs).filter((k) => facts.unknownFlags.includes(`panchanga.${k}`))
    const limbVy = await lib.locator('section.brief .kv2 dd').evaluateAll((dds) => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--text-3)'
      dds[0].appendChild(probe)
      const grey = getComputedStyle(probe).color
      probe.remove()
      return dds.map((dd) =>
        [...dd.querySelectorAll('.vy')].map((e) => ({
          text: e.textContent.replace(/\s+/g, ' '),
          title: e.getAttribute('title') ?? '',
          ok: getComputedStyle(e).textDecorationStyle === 'dotted' && getComputedStyle(e).textDecorationLine.includes('underline') && getComputedStyle(e).color === grey,
        })),
      )
    })
    const limbOk = (k) => {
      const [i, limb] = limbs[k]
      const vy = limbVy[i] ?? []
      if (!flagged.includes(k)) return vy.length === 0
      return brief.kv[i] === 'varies over the day' && vy.length === 1 && vy[0].ok && vy[0].text === 'varies over the day' && vy[0].title === `The birth time is unknown: the ${limb} changes over the birth date.`
    }
    ctx.check(
      flagged.length > 0 && Object.keys(limbs).every(limbOk),
      `the pañcāṅga limbs the engine flags (${flagged.join(', ') || 'none flagged'}) read “varies over the day” under the shared varies mark, titled with the limb; the others unmarked: ${Object.entries(limbs)
        .map(([k, [i]]) => `“${brief.kv[i]}”${(limbVy[i] ?? []).map((v) => `${v.ok ? ' dotted grey' : ' NOT dotted grey'}, titled “${v.title}”`).join('')}${limbOk(k) ? '' : ' NOT OK'}`)
        .join(' | ')}`,
    )
    // The brief's Nakṣatra: no pāda figure; its title names the day's nakṣatras, or the one with why its pāda is not
    // given (`Mūla, pāda varies (birth time unknown), lord Ketu`). Updated (INT-R R3): the title wrote `(pāda unknown:
    // birth time unknown)` where the header, Home's row and the palette write `pāda varies`; one varies vocabulary.
    // Updated (QA U7b f2, W8): the cell itself dropped the pāda unmarked (`Mūla · lord Ke`); it now writes the row's
    // `Mūla, pāda varies`, the varying words dotted grey and titled as the row's (or the day's nakṣatras, dotted).
    const nkVy = await lib.locator('section.brief .kv2 dd').nth(2).evaluate((dd) => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--text-3)'
      dd.appendChild(probe)
      const grey = getComputedStyle(probe).color
      probe.remove()
      return [...dd.querySelectorAll('.vy')].map((e) => ({
        text: e.textContent.replace(/\s+/g, ' '),
        title: e.getAttribute('title') ?? '',
        ok: getComputedStyle(e).textDecorationStyle === 'dotted' && getComputedStyle(e).textDecorationLine.includes('underline') && getComputedStyle(e).color === grey,
      }))
    })
    const oneNk = / pāda varies/.test(brief.nkTitle)
    ctx.check(
      !/\d/.test(brief.kv[2] ?? '0') &&
        /^(\S.* over the birth date \(birth time unknown\)|[^,(]+, pāda varies \(birth time unknown\), lord \S+)$/.test(brief.nkTitle) &&
        nkVy.length === 1 &&
        nkVy[0].ok &&
        (oneNk
          ? /^[^,]+, pāda varies( · lord \S+)?$/.test(brief.kv[2] ?? '') && nkVy[0].text === 'pāda varies' && nkVy[0].title === 'The birth time is unknown: the Moon’s pāda changes over the birth date.'
          : / or /.test(nkVy[0].text)),
      `the brief's Nakṣatra: "${brief.kv[2]}" (no pāda figure; its varying words ${nkVy.map((v) => `“${v.text}”${v.ok ? ' dotted grey' : ' NOT marked'}${v.title ? `, titled “${v.title}”` : ''}`).join('; ') || 'NOT marked'}; title "${brief.nkTitle}")`,
    )
    await verifyHomeStrings(ctx, 'Home, an unknown birth time selected', { iast: false })
    await noToasts(page)
    await lanesInShot(ctx, 'Home, an unknown birth time')
    await ctx.shot('home-unknown-time')
    // Added (INT-R w2a f2): the row's varying words at both tiers and in both themes, dotted in the grey the header uses
    // and whole (the Moon line drops its word or takes the short names rather than lose `pāda varies` to an ellipsis).
    {
      const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
      const seenAt = []
      const briefAt = []
      try {
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await setWindow(ctx, w, h, 1)
            await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
            await rowOf(SEED.unknown).evaluate((el) => el.scrollIntoView({ block: 'nearest' }))
            await parkPointer(ctx)
            await page.waitForTimeout(200)
            const r = await rowOf(SEED.unknown).evaluate((li) => {
              const probe = document.createElement('span')
              probe.style.color = 'var(--text-3)'
              li.appendChild(probe)
              const grey = getComputedStyle(probe).color
              probe.remove()
              const lines = [...li.querySelectorAll('.lm > span')]
              // The Daśā now cell's two lines (QA U7b f2: the time bar's words, each whole in the 204 px cell).
              const das = [...li.querySelectorAll('.das .dnote > span')]
              return {
                text: lines.map((e) => e.textContent.replace(/\s+/g, ' ')).join(' | '),
                cut: lines.filter((e) => e.scrollWidth > e.clientWidth + 0.5).length,
                // each varies mark greyed under base.css's shared rule (W18: a 2 × 1 px dotted tile), and the
                // birth date's nakṣatras, when the line states them, plain (INT-R residue: one rule for a day-range)
                vy: [...li.querySelectorAll('.lm .vy')].map((e) => getComputedStyle(e).backgroundImage.includes('linear-gradient') && getComputedStyle(e).backgroundSize === '2px 1px' && getComputedStyle(e).color === grey),
                range: [...li.querySelectorAll('.lm span[title$=" over the birth date (birth time unknown)"]')].map((e) => !e.closest('.vy') && !e.querySelector('.vy') && getComputedStyle(e).backgroundImage === 'none'),
                das: das.map((e) => e.textContent.replace(/\s+/g, ' ')).join(' | '),
                dasCut: das.length === 2 ? das.filter((e) => e.scrollWidth > e.clientWidth + 0.5).length : -1,
              }
            })
            seenAt.push({
              at: `${w} ${theme.replace('parchment-', '')}`,
              ok: r.cut === 0 && r.vy.length === (r.range.length ? 1 : 2) && r.vy.every(Boolean) && r.range.every(Boolean) && /^Lagna varies \| /.test(r.text) && r.dasCut === 0 && /^Daśā depends on the birth time \| \d+ Viṃśottarī seeds?$/.test(r.das),
              text: `${r.text} ‖ ${r.das} (${r.vy.length} marks${r.vy.every(Boolean) ? '' : ', not all ruled grey'}${r.range.length ? `; the day's nakṣatras ${r.range.every(Boolean) ? 'plain' : 'MARKED'}` : ''})`,
            })
            await ctx.shot(`home-unknown-row-${w}-${theme.replace('parchment-', '')}`, rowOf(SEED.unknown))
            // Added (QA U7b f2): the brief at both tiers and in both themes: its one height, each seed's first-MD range
            // whole in its longest form, and the Nakṣatra's `pāda varies` dotted grey.
            const b = await lib.locator('section.brief').evaluate((el) => {
              const probe = document.createElement('span')
              probe.style.color = 'var(--text-3)'
              el.appendChild(probe)
              const grey = getComputedStyle(probe).color
              probe.remove()
              const vy = el.querySelector('.kv2 .vy')
              return {
                h: el.getBoundingClientRect().height,
                ranges: [...el.querySelectorAll('.bcands .brange')].map((e) => ({ text: e.textContent.replace(/\s+/g, ' '), cut: e.scrollWidth > e.clientWidth + 0.5 })),
                nk: el.querySelectorAll('.kv2 dd')[2]?.innerText.replace(/\s+/g, ' ') ?? '',
                vy: !!vy && getComputedStyle(vy).textDecorationStyle === 'dotted' && getComputedStyle(vy).color === grey,
              }
            })
            briefAt.push({
              at: `${w} ${theme.replace('parchment-', '')}`,
              ok:
                Math.abs(b.h - 264) <= 0.01 &&
                b.ranges.length === facts.unknownCandidates &&
                b.ranges.every((r) => !r.cut && /^first MD ends \d{4}-\d{2}-\d{2} – \d{4}-\d{2}-\d{2}$/.test(r.text)) &&
                b.vy &&
                /pāda varies/.test(b.nk),
              text: `${b.h} px; ${b.ranges.map((r) => `“${r.text}”${r.cut ? ' CUT' : ''}`).join(', ')}; Nakṣatra “${b.nk}”${b.vy ? ' (dotted grey)' : ' NOT marked'}`,
            })
            await ctx.shot(`home-unknown-brief-${w}-${theme.replace('parchment-', '')}`, lib.locator('section.brief'))
          }
        }
      } finally {
        await ctx.setTheme(theme0)
        await setWindow(ctx, 1440, 900, 1)
        await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
      }
      ctx.check(seenAt.every((x) => x.ok), `the unknown time's Lagna · Moon cell is whole and its varying words dotted grey, and its Daśā now cell's two lines whole, at both tiers and in both themes (${seenAt.map((x) => `${x.at}: “${x.text}”${x.ok ? '' : ' NOT OK'}`).join('; ')})`)
      ctx.check(briefAt.length === 4 && briefAt.every((x) => x.ok), `the unknown time's brief at both tiers and in both themes: ${briefAt.map((x) => `${x.at}: ${x.text}${x.ok ? '' : ' NOT OK'}`).join('; ')}`)
    }
    // Engine filters never match what the engine does not know.
    const hits = []
    for (const k of ['su', 'mo', 'ma', 'me', 'ju', 've', 'sa', 'ra', 'ke']) if ((await searchNames(`md:${k}`)).includes(SEED.unknown)) hits.push(`md:${k}`)
    const lg = `lagna:${SIGN_ABBR[facts.unknownLagna].toLowerCase()}`
    if ((await searchNames(lg)).includes(SEED.unknown)) hits.push(lg)
    const moonName = cells.moonTitle.replace(/^Moon in /, '').split(/ or |,| \(/)[0]
    const byMoon = await searchNames(`moon:${moonName}`)
    ctx.check(
      hits.length === 0 && byMoon.includes(SEED.unknown),
      `no md: or lagna: filter finds it (the noon anchor's ${lg} included)${hits.length ? `; found by ${hits.join(', ')}` : ''}; moon:${moonName} does`,
    )
    await searchNames('')
    // Added (cohesion #23): a Viṃśottarī seeded from the Lagna (dasha.vimshottari.seed `lagna`, saved through the app's
    // own channel as Settings saves it) has no seed on an unknown birth time. The row's Daśā now cell says why in the time
    // bar's two lines and the brief in its note, the term capitalised (`seeded from the Lagna`, `no Lagna or houses to
    // draw`), each line whole at both tiers and in both themes: the capital widens the row's second line, so its fit is
    // measured, not assumed.
    {
      const seed0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.dasha.vimshottari.seed)
      const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
      const saveSeed = (seed) =>
        page.evaluate(async (v) => {
          const r = await window.jyotish.saveSettings({ calc: { dasha: { vimshottari: { seed: v } } } })
          if (!r.ok) throw new Error(r.error.message)
        }, seed)
      const at = []
      try {
        await saveSeed('lagna')
        await reopenTabs(ctx)
        await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
        await select(SEED.unknown)
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await setWindow(ctx, w, h, 1)
            await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
            await rowOf(SEED.unknown).evaluate((el) => el.scrollIntoView({ block: 'nearest' }))
            await parkPointer(ctx)
            await page.waitForTimeout(200)
            const row = await rowOf(SEED.unknown).evaluate((li) => {
              const das = [...li.querySelectorAll('.das .dnote > span')]
              return {
                lines: das.map((e) => e.textContent.replace(/\s+/g, ' ')),
                cut: das.filter((e) => e.scrollWidth > e.clientWidth + 0.5).length,
                widths: das.map((e) => `${e.scrollWidth}/${e.clientWidth}`),
                title: li.querySelector('.das .dnote')?.getAttribute('title') ?? '',
              }
            })
            const b = await lib.locator('section.brief').evaluate((el) => {
              const n = el.querySelector('.bnote')
              const lines = n ? Math.round(n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight)) : 0
              return {
                note: n?.innerText.replace(/\s+/g, ' ').trim() ?? '',
                lines,
                cut: !n || n.scrollWidth > n.clientWidth + 0.5 || n.getBoundingClientRect().bottom > el.getBoundingClientRect().bottom,
                cands: el.querySelectorAll('.bcands li').length,
                none: el.querySelector('.bpic.none .bwhy')?.innerText.replace(/\s+/g, ' ').trim() ?? '',
                whyCut: [...el.querySelectorAll('.bpic.none .bwhy > *')].filter((e) => e.getBoundingClientRect().right > el.querySelector('.bpic.none').getBoundingClientRect().right + 0.5).length,
                h: el.getBoundingClientRect().height,
              }
            })
            at.push({
              at: `${w} ${theme.replace('parchment-', '')}`,
              ok:
                row.lines.join(' | ') === 'Daśā depends on the birth time | Viṃśottarī seeded from the Lagna' &&
                row.cut === 0 &&
                row.title === 'The Viṃśottarī is seeded from the Lagna, which depends on the birth time; the birth time is unknown' &&
                b.note === 'No Viṃśottarī: it is seeded from the Lagna, which depends on the birth time.' &&
                !b.cut &&
                b.cands === 0 &&
                b.none === 'Birth time unknown no Lagna or houses to draw' &&
                b.whyCut === 0 &&
                Math.abs(b.h - 264) <= 0.01,
              text: `row “${row.lines.join(' | ')}” (${row.widths.join(', ')} px)${row.cut ? ' CUT' : ''}; brief “${b.note}” (${b.lines} line(s))${b.cut ? ' CUT' : ''}, frame “${b.none}”, ${b.h} px`,
            })
            await ctx.shot(`home-lagna-seed-row-${w}-${theme.replace('parchment-', '')}`, rowOf(SEED.unknown))
            await ctx.shot(`home-lagna-seed-brief-${w}-${theme.replace('parchment-', '')}`, lib.locator('section.brief'))
          }
        }
      } finally {
        await ctx.setTheme(theme0)
        await setWindow(ctx, 1440, 900, 1)
        await saveSeed(seed0)
        await reopenTabs(ctx)
        await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
      }
      ctx.check(
        at.length === 4 && at.every((x) => x.ok),
        `a Viṃśottarī seeded from the Lagna, on the unknown time: ${at.map((x) => `${x.at}: ${x.text}${x.ok ? '' : ' NOT OK'}`).join('; ')}`,
      )
    }
  })

  await ctx.step('Home: the Moon’s pāda stays visible, a polar night keeps its civil weekday, a timeline past its end says to which age it was computed', async () => {
    await reset()
    const m = await rowOf(SEED.uttara).evaluate((li) => {
      const sp = li.querySelector('.lm > span:last-child')
      return {
        text: sp?.textContent ?? '',
        title: sp?.getAttribute('title') ?? '',
        cut: !sp || sp.scrollWidth > sp.clientWidth + 0.5,
      }
    })
    // The name follows the label language an earlier step left set (IAST, simple or Devanagari): any of its full forms.
    const UBHA = '(Uttarabhādrapadā|Uttara Bhadrapada|उत्तरभाद्रपदा)'
    // The title's quarter is `pāda`, as the Pañcāṅga, the Grahas table and the inspector write it (cohesion review: it
    // wrote `pada`, the ārūḍha's word).
    ctx.check(/ [1-4]$/.test(m.text) && new RegExp(`^Moon in ${UBHA}, pāda [1-4]$`).test(m.title) && !m.cut, `the Moon line keeps its pāda: "${m.text}" (title "${m.title}")`)
    // The column is as wide as the longest nakṣatra with its word and pāda in the names shown, so the line keeps its
    // word (U7b fix round cf2, item 9: the previous check let the word go, `Uttarabhādrapadā 1`, while the Name column
    // had room to give).
    ctx.check(new RegExp(`^Moon ${UBHA} [1-4]$`).test(m.text), `the Moon line keeps its word and the whole name: "${m.text}"`)
    await select(SEED.uttara)
    const nk = await lib
      .locator('section.brief .kv2 dd')
      .nth(2)
      .evaluate((d) => ({
        text: d.innerText.replace(/\s+/g, ' '),
        title: d.getAttribute('title') ?? '',
        cut: d.scrollWidth > d.clientWidth + 0.5,
      }))
    // The lord goes first when the value does not fit; the pāda never (the whole in the title).
    ctx.check(
      / [1-4]( · lord \S+)?$/.test(nk.text) && new RegExp(`^${UBHA}, pāda [1-4], lord \\S+$`).test(nk.title) && !nk.cut,
      `the brief's Nakṣatra keeps its pāda: "${nk.text}" (title "${nk.title}")`,
    )
    // The label language is whichever an earlier step left, so no ṃ is required here.
    await verifyHomeStrings(ctx, 'Home, Uttarabhādrapadā selected', { iast: false })
    const cut = await page.evaluate(() =>
      [...document.querySelectorAll('.view-library .lrow .two > span, .view-library .kv2 dd')]
        .filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 0.5)
        .map((e) => e.textContent),
    )
    ctx.check(cut.length === 0, `no row cell line and no pañcāṅga value is cut${cut.length ? `: ${cut.join(' | ')}` : ''}`)
    await noToasts(page)
    await lanesInShot(ctx, 'Home, Uttarabhādrapadā')
    await ctx.shot('home-uttarabhadrapada')
    const wd = await rowOf(SEED.polar).locator('.born > span:last-child').textContent()
    await select(SEED.polar)
    // Updated (W4, no fixed renderer copy of the polar text): the Vāra wrote its own `Sat · civil, no sunrise`, titled `No
    // sunrise at this latitude on the birth date, so no vāra; …`, a second wording of the engine's SUNRISE_POLAR note
    // (the Overview reads `no sunrise at this place`). It now reads the engine's clause (planetFacts `polarEventText`):
    // `Sat · civil · no sunrise at this place` where the line has room, else the Overview's `— no sunrise at this place`;
    // the title is the note's sentence and the civil weekday. Whole at both tiers and at DESIGN's widest, 1728 CSS px
    // (where the line has room for the weekday; the display may be narrower, so 1440 × 900 at zoom 1440/1728, as the
    // shell step reaches it), in both themes; the longer line is drawn exactly when it fits (measured in the page in the
    // value's own font).
    // Updated (QA U7b f2): at 1440 and 1280 the narrow form left the civil weekday to the title alone, under a step that
    // says the polar night keeps it. Now the narrow form is two lines, the Overview's over `Sat · civil`, the weekday in
    // view at every width: whole inside the value's box, its label on the first line's baseline, the next limb on the
    // list's pitch two rows down, and the brief at its one height, 264.
    // Updated (W15, a value never starts with `—` followed by words; `—` is the empty value): the narrow form's first
    // line is the engine's clause in words, `no sunrise at this place`, with no leading dash, over `Sat · civil`.
    const clause = 'no sunrise at this place'
    const longLine = `Sat · civil · ${clause}`
    const twoLines = `${clause} Sat · civil`
    const polarAt = []
    {
      const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
      try {
        for (const [w, h, zoom] of [
          [1440, 900, 1],
          [1280, 800, 1],
          [1728, 1080, 1440 / 1728],
        ]) {
          for (const theme of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(theme)
            await setWindow(ctx, Math.round(w * zoom), Math.round(h * zoom), zoom)
            await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
            await parkPointer(ctx)
            await page.waitForTimeout(200)
            const vara = await lib
              .locator('section.brief .kv2 dd')
              .first()
              .evaluate((d, long) => {
                const probe = document.createElement('span')
                probe.textContent = long
                probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
                d.appendChild(probe)
                const longW = probe.getBoundingClientRect().width
                probe.remove()
                // The civil weekday's glyphs in view: the text node that holds `Sat`, inside the value's box.
                const box = d.getBoundingClientRect()
                const walker = document.createTreeWalker(d, NodeFilter.SHOW_TEXT)
                let wdNode = null
                for (let n = walker.nextNode(); n; n = walker.nextNode()) if (/\bSat\b/.test(n.textContent)) wdNode = n
                const r = wdNode ? document.createRange() : null
                if (r) r.selectNodeContents(wdNode)
                const wr = r?.getBoundingClientRect()
                const base = (el) => {
                  const probe = document.createElement('span')
                  probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
                  el.appendChild(probe)
                  const y = probe.getBoundingClientRect().top
                  probe.remove()
                  return y
                }
                const dt = d.previousElementSibling
                const first = d.querySelector('[data-polar]')?.firstElementChild ?? d
                const dts = [...d.parentElement.querySelectorAll('dt')].map((e) => e.getBoundingClientRect().top)
                return {
                  text: d.innerText.replace(/\s+/g, ' ').trim(),
                  title: d.querySelector('[data-polar]')?.getAttribute('title') ?? '',
                  cut: d.scrollWidth > d.clientWidth + 0.5,
                  width: d.clientWidth,
                  longFits: longW <= d.clientWidth + 0.5,
                  longW: Math.round(longW * 10) / 10,
                  weekdayIn: !!wr && wr.width > 0 && wr.left >= box.left - 0.5 && wr.right <= box.right + 0.5 && wr.top >= box.top - 0.5 && wr.bottom <= box.bottom + 0.5,
                  drift: Math.round((base(first) - base(dt)) * 10) / 10,
                  pitch: dts.slice(1).map((t, i) => Math.round((t - dts[i]) * 10) / 10),
                  h: d.closest('.brief').getBoundingClientRect().height,
                }
              }, longLine)
            polarAt.push({ at: `${w} ${theme.replace('parchment-', '')}`, ...vara })
            // a zoomed page needs the native capture (as the shell step's 1728 shot)
            await ctx.shot(`home-polar-vara-${w}-${theme.replace('parchment-', '')}`, zoom === 1 ? lib.locator('section.brief') : 'window')
          }
        }
      } finally {
        await ctx.setTheme(theme0)
        await setWindow(ctx, 1440, 900, 1)
        await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
      }
    }
    ctx.check(
      /^Sat\b/.test(wd ?? '') &&
        typeof facts.polarNote === 'string' &&
        facts.polarNote.includes(clause) &&
        polarAt.length === 6 &&
        polarAt.some((v) => v.text === longLine) &&
        polarAt.every((v) => v.text === (v.longFits ? longLine : twoLines) && v.title === `${facts.polarNote} The civil weekday is Saturday.` && !v.cut && !/latitude/.test(v.title)),
      `Tromsø, 15 Dec 1990 (no sunrise): the row says "${wd}"; the brief's Vāra in the engine's words (note: "${facts.polarNote}"): ${polarAt.map((v) => `${v.at}: “${v.text}” in ${v.width} px (the weekday's line ${v.longW} px)${v.cut ? ' CUT' : ''}, titled “${v.title}”`).join('; ')}`,
    )
    // The weekday in view at the two design tiers (two lines there) and at 1728 (one), the label on the value's first
    // baseline, the limbs on the list's pitch (two rows for a two-line Vāra), the brief at its one height.
    ctx.check(
      polarAt.filter((v) => /^(1440|1280) /.test(v.at)).length === 4 &&
        polarAt.every(
          (v) =>
            v.weekdayIn &&
            Math.abs(v.drift) <= 0.5 &&
            v.pitch.length === 4 &&
            v.pitch.every((p, i) => Math.abs(p - (i === 0 && !v.longFits ? 40 : 20)) <= 0.5) &&
            Math.abs(v.h - 264) <= 0.01,
        ),
      `the polar Vāra keeps its civil weekday in view: ${polarAt.map((v) => `${v.at}: ${v.longFits ? 'one line' : 'two lines'}, the weekday ${v.weekdayIn ? 'in view' : 'NOT in view'}, label ${v.drift} px off its baseline, limbs ${v.pitch.join(' · ')} px apart, the brief ${v.h} px`).join('; ')}`,
    )
    // What ended is the timeline the engine computed (to age dasha.maxAgeYears, 120 here), never "a 120-year cycle".
    const ended = await rowOf(SEED.ended)
      .locator('.das .dnote')
      .evaluate((d) => ({
        text: d.innerText.replace(/\s+/g, ' ').trim(),
        title: d.getAttribute('title') ?? '',
      }))
    await select(SEED.ended)
    const bnote = (await lib.locator('section.brief .bnote').innerText()).replace(/\s+/g, ' ').trim()
    const blanks = await lib.locator('section.brief .bline').count()
    boxes.ended = await page.evaluate(briefBox)
    const date = ended.text.replace(/^Viṃśottarī timeline ended /, '')
    ctx.check(
      /^Viṃśottarī timeline ended \S/.test(ended.text) &&
        ended.title === `The Viṃśottarī periods are computed through age 120 (Settings › Daśā systems › Generate up to age); the last one ended on ${date}` &&
        bnote === `The Viṃśottarī periods are computed through age 120; the last one ended on ${date}. Set by Generate up to age, in Settings › Daśā systems.` &&
        !/cycle|120-year/.test(`${ended.text} ${ended.title} ${bnote}`) &&
        blanks === 0,
      `past the computed timeline: the row "${ended.text}" (title "${ended.title}"), the brief "${bnote}" (no blank period rows)`,
    )
  })

  await ctx.step('Home: With notes, and a chart the engine refuses (its row, its brief, Delete)', async () => {
    await reset()
    const nav = page.getByRole('navigation', { name: 'Library views' })
    const notesBtn = nav.getByRole('button', { name: /^With notes/ })
    await notesBtn.click()
    await page.waitForFunction(() => document.querySelectorAll('.view-library .chart-list li').length === 1)
    const meta = await lib.locator('.chart-list li .ci-meta').innerText()
    ctx.check((await names()).join() === SEED.notes && (await notesBtn.innerText()).includes('1') && meta.includes(NOTE.slice(0, 20)), `With notes lists the one chart with notes ("${meta}")`)
    await nav.getByRole('button', { name: /^All charts/ }).click()
    await page.waitForFunction(() => document.querySelectorAll('.view-library .chart-list li').length === 10)
    const bad = rowOf(SEED.bad)
    const e = await bad.evaluate((li) => ({
      text: li.querySelector('.lerr')?.textContent ?? '',
      title: (li.querySelector('.lerr')?.getAttribute('title') ?? '').replace(/\s+/g, ' '),
      orb: li.querySelector('.orb-c .orb-none')?.getAttribute('aria-label') ?? '',
      orbText: li.querySelector('.orb-c .orb-none')?.textContent ?? '',
      disc: !!li.querySelector('.orb-c svg, .orb-c .orb-ph'),
      // The rule's centre against the cell's, and its size.
      rule: (() => {
        const o = li.querySelector('.orb-c .orb-none')?.getBoundingClientRect()
        const c = li.querySelector('.orb-c')?.getBoundingClientRect()
        return o && c ? { w: o.width, h: o.height, dx: o.left + o.width / 2 - (c.left + c.width / 2), dy: o.top + o.height / 2 - (c.top + c.height / 2) } : null
      })(),
      // The refusal's style: the red glyph and lead, the rest in the body colour.
      lead: getComputedStyle(li.querySelector('.lerr b')).color,
      glyph: getComputedStyle(li.querySelector('.lerr > .ico')).color,
      body: getComputedStyle(li.querySelector('.lerr p')).color,
      wrap: getComputedStyle(li.querySelector('.lerr p')).textWrap ?? getComputedStyle(li.querySelector('.lerr p')).textWrapStyle,
      clamped: (() => {
        const p = li.querySelector('.lerr p')
        return p.scrollHeight > p.clientHeight + 0.5
      })(),
      // The Born cell: the saved clock is the user's entry, shown though the engine refused the chart.
      born: li.querySelector('.born .num')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      pend: li.querySelectorAll('.born .pend').length,
      // The meta line's place, and a computed row's with the same saved place (both P.varanasi, admin1 Uttar Pradesh).
      place: li.querySelector('.ci-meta')?.firstChild?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    }))
    const raviPlace = await rowOf(SEED.ravi).evaluate((li) => li.querySelector('.ci-meta')?.firstChild?.textContent?.replace(/\s+/g, ' ').trim() ?? '')
    // Added (QA U7b f2): the refused row wrote the summary's bare `Varanasi` two rows above a computed chart's `Varanasi,
    // Uttar Pradesh`, one place in two forms; it now writes the place line of its saved input, as every computed row does.
    ctx.check(
      e.place === 'Varanasi, Uttar Pradesh' && e.place === raviPlace,
      `the refused chart's place is its saved place's line, as a computed row writes the same place: "${e.place}" (${SEED.ravi}: "${raviPlace}")`,
    )
    // U7b fix round cf1, item 6: the clock was held unseen (`.pend`) for good, as if the chart were still on its way.
    ctx.check(
      /1650\S* 0?5:20( AM)?$/.test(e.born) && e.pend === 0,
      `the refused chart's Born cell shows its saved clock: "${e.born}" (${e.pend} held unseen)`,
    )
    const RANGE = 'The birth date is outside the ephemeris. Dates from 1 February 1800 to 30 November 2399 are supported.'
    const ACTION = 'Delete it, or re-enter a date from 1800.'
    ctx.check(
      e.text === `Couldn’t compute this chart. The birth date is outside the ephemeris. ${ACTION}` && e.title === `Couldn’t compute this chart: ${RANGE}` && !e.clamped,
      `the refused chart's row says why and what to do, in words, without the error code or a dev range, nothing cut: "${e.text}" (title "${e.title}")`,
    )
    ctx.check(
      e.lead === e.glyph && e.lead !== e.body && /pretty/.test(e.wrap ?? ''),
      `the refusal's glyph and lead in one red (${e.lead}), the rest in the body colour (${e.body}), wrapped pretty (${e.wrap})`,
    )
    ctx.check(
      e.orb === 'Moon not computed' && e.orbText === '' && !e.disc && !!e.rule && Math.abs(e.rule.w - 10) <= 0.01 && Math.abs(e.rule.h - 1.5) <= 0.01 && Math.abs(e.rule.dx) <= 0.25 && Math.abs(e.rule.dy) <= 0.25,
      `its Moon cell is a 10 × 1.5 px rule, centred (${e.rule ? `${e.rule.w}×${e.rule.h}, off ${e.rule.dx.toFixed(2)}, ${e.rule.dy.toFixed(2)}` : 'none'}), never a disc ("${e.orb}")`,
    )
    await select(SEED.bad)
    const refused = lib.locator('section.brief.refused')
    const rb = await refused.evaluate((b) => ({
      head: [...b.querySelectorAll('.bhead button')].map((x) => x.textContent?.trim()),
      why: b.querySelector('.bbody .bfail')?.innerText.replace(/\s+/g, ' ').trim() ?? '',
      frame: b.querySelector('.bpic.none')?.innerText.replace(/\s+/g, ' ').trim() ?? '',
    }))
    ctx.check(
      rb.head.join() === 'Delete…' && rb.why === `Couldn’t compute this chart. ${RANGE} ${ACTION}` && rb.frame === 'Not computed no D1 to draw',
      `its brief: the frame says "${rb.frame}", the body "${rb.why}", the head's action ${rb.head.join(', ')}`,
    )
    boxes.refused = await page.evaluate(briefBox)
    await verifyHomeStrings(ctx, 'Home, a refused chart')
    await ctx.verifyNoDevStrings('Home, a refused chart')
    await noToasts(page)
    await lanesInShot(ctx, 'Home, a refused chart')
    await ctx.shot('home-refused-chart')
    await refused.locator('.bhead').getByRole('button', { name: 'Delete…' }).click()
    const dlg = page.getByRole('dialog', { name: 'Delete saved chart?' })
    await dlg.waitFor()
    const dt = (await dlg.innerText()).replace(/\s+/g, ' ')
    // Updated (QA U7b f2): the place is the saved input's line (`Varanasi, Uttar Pradesh`), as the row writes it, not the
    // summary's bare name.
    ctx.check(
      dt.includes(`“${SEED.bad}” (`) && /1650\S* 0?5:20( AM)?, Varanasi, Uttar Pradesh\)/.test(dt),
      `the Delete dialog says the chart's date, its saved clock (the user's entry; the chart never computed) and its place: "${dt.slice(0, 120)}"`,
    )
    await dlg.getByRole('button', { name: 'Delete', exact: true }).click()
    await bad.waitFor({ state: 'detached' })
    await page.waitForTimeout(300)
    const foc = await page.evaluate(() => ({
      item: document.activeElement?.classList.contains('chart-item') ?? false,
      sel: document.activeElement?.closest('li')?.classList.contains('selected') ?? false,
      name: document.activeElement?.closest('li')?.querySelector('.ci-name')?.textContent ?? document.activeElement?.tagName,
    }))
    ctx.check(foc.item && foc.sel && foc.name === SEED.ravi, `after Delete the next row is selected and focused (${foc.name})`)
  })

  await ctx.step('Home, nine charts zoomed in: 1164 and 1100 CSS px, 150 % and 200 % of a 1280 × 800 window', async () => {
    await reset()
    await select(INPUT.name)
    try {
      for (const [z, label, slug] of [
        [1280 / 1164, '1164 CSS px', '1164'],
        [1280 / 1100, '1100 CSS px', '1100'],
        [1.5, '150 %', '150pc'],
        [2, '200 %', '200pc'],
      ]) {
        await setWindow(ctx, 1280, 800, z)
        await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
        await page.waitForTimeout(300)
        const f = await page.evaluate(zoomFacts)
        ctx.check(
          f.vw < 1280 && f.todayBelow && !f.libScrolls && f.pane === 'auto' && f.names.every((w) => w > 0) && f.overlaps.length === 0,
          `${label} (${f.vw} CSS px, library ${f.libW}): Today under the library, one scrolling pane, ${f.stacked ? 'rows stacked' : 'the table whole'}, every name shown (${Math.min(...f.names)} px at least), nothing overlapping${f.overlaps.length ? `: ${f.overlaps.slice(0, 4).join('; ')}` : ''}`,
        )
        if (!f.stacked) {
          const a = await page.evaluate(headAlign)
          ctx.check(a.off.length === 0, `${label}: every heading over its cells${a.off.length ? `: ${a.off.join('; ')}` : ''}`)
        }
        await ctx.verifyNoOverflow(`Home ${label}`)
        const c = await page.evaluate(homeClipped)
        ctx.check(c.n > 0 && c.out.length === 0, `Home ${label}: ${c.n} of Home's fields and one-line texts show their whole value${c.out.length ? ` (clipped: ${c.out.slice(0, 6).join('; ')})` : ''}`)
        const sc = await page.evaluate(scrollers)
        ctx.check(sc.length === 1 && sc[0] === '.home-main', `Home ${label}: one scroller, the pane (${sc.join(', ') || 'none'}); the list inside it does not scroll`)
        // The pointer off the rows (on the library's title) and its hover gone before the capture: no wash, no underline.
        await parkPointer(ctx)
        const hovered = await page.evaluate(() => document.querySelectorAll('.view-library .lrow:hover, .view-library .chart-item:hover').length)
        ctx.check(hovered === 0, `Home ${label}: nothing under the pointer in the capture (${hovered} hovered)`)
        await noToasts(page)
        await lanesInShot(ctx, `Home ${label}`)
        await ctx.shot(`home-zoom-${slug}`, 'window')
      }
    } finally {
      await reset()
    }
  })

  await ctx.step('Home, the larger library: the seeded charts deleted from their rows’ menus', async () => {
    await reset()
    const said = {}
    for (const name of [SEED.unknown, SEED.uttara, SEED.polar, SEED.ended, SEED.notes, SEED.long, SEED.ravi]) {
      const row = rowOf(name)
      if (!(await row.count())) continue
      await row.locator('.born').click({ button: 'right' })
      const menu = page.getByRole('menu', { name: `Actions for ${name}` })
      await menu.waitFor()
      await menu.getByRole('menuitem', { name: 'Delete…' }).click()
      const dlg = page.getByRole('dialog', { name: 'Delete saved chart?' })
      await dlg.waitFor()
      said[name] = (await dlg.innerText()).replace(/\s+/g, ' ')
      await dlg.getByRole('button', { name: 'Delete', exact: true }).click()
      await row.waitFor({ state: 'detached' })
    }
    const k = said[SEED.uttara] ?? ''
    const u = said[SEED.unknown] ?? ''
    ctx.check(
      / 03:03, Kathmandu, Bagmati\) will be removed/.test(k) && !/\d\d:\d\d:\d\d/.test(k) && /\(\S+, London, England\) will be removed/.test(u) && !/\d:\d\d/.test(u),
      `the Delete dialog: the date and clock as the settings write them, the place line; no clock for an unknown time ("${k.match(/\(.*?\)/)?.[0]}", "${u.match(/\(.*?\)/)?.[0]}")`,
    )
    await page.waitForFunction(() => document.querySelectorAll('.view-library .chart-list li').length === 2)
    const left = await names()
    ctx.check(left.length === 2 && left.includes(INPUT.name) && left.includes(CLEARED.name), `the library is as it was: ${left.join(', ')}`)
    await select(INPUT.name)
  })

  await ctx.step('Home: a chart at the end of its computed timeline says where the periods stop, never an empty row', async () => {
    await reset()
    const END = 'Timeline end 1905'
    const r = await page.evaluate(seedTimelineEnd, END)
    ctx.check(r.ok, `a birth whose Viṃśottarī timeline (to age 120) ends in ${r.days?.toFixed(0)} days, inside its last MD's last AD ${r.path}: ${r.birth}${r.why ? ` (${r.why})` : ''}`)
    try {
      if (!r.ok) return
      // Saved through the bridge: the library lists it after a reload (as after the larger library's seeds).
      await reopenTabs(ctx)
      await page.waitForFunction((n) => [...document.querySelectorAll('.view-library .chart-list .ci-name')].some((e) => e.textContent === n), END, { timeout: 30_000 })
      await select(END)
      const b = await lib.locator('section.brief').evaluate((el) => ({
        lines: [...el.querySelectorAll('.bline:not(.nx)')].map((l) => ({
          tag: l.querySelector('.tag')?.textContent ?? '',
          date: l.querySelector('.num.t1')?.textContent ?? '',
        })),
        next: [...el.querySelectorAll('.bline.nx')].map((l) => ({
          text: l.innerText.replace(/\s+/g, ' ').trim(),
          hidden: l.hasAttribute('aria-hidden'),
        })),
        ends: [...el.querySelectorAll('.nx-end')].map((l) => ({
          text: l.textContent?.replace(/\s+/g, ' ').trim() ?? '',
          title: l.getAttribute('title') ?? '',
          last: l === l.parentElement?.lastElementChild || !l.nextElementSibling?.matches('.bline'),
        })),
      }))
      const md = b.lines.find((l) => l.tag === 'MD')
      const endRow = b.ends[0]
      ctx.check(
        b.next.length <= 1 && b.next.every((n) => !n.hidden) && b.ends.length === 1 && endRow.last,
        `Next changes: ${b.next.map((n) => n.text).join(' | ') || 'none'}, then the footer "${endRow?.text}" (no placeholder; the end stands in for the change the timeline does not reach)`,
      )
      ctx.check(
        !!md &&
          new RegExp(`^Periods computed to ${md.date.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}·in (?:\\d+ d|\\d+y \\d+m|\\d+h \\d\\dm|\\d+m|<1m)$`).test(endRow?.text ?? '') &&
          endRow.title.includes('computed through age 120 (Settings › Daśā systems › Generate up to age)'),
        `the footer is the last MD's end (${md?.date}): "${endRow?.text}" (title "${endRow?.title}")`,
      )
      const cap = await page.evaluate((name) => {
        const lane = [...document.querySelectorAll('.view-library .act-lanes g.lane')].find((g) => g.querySelector('.lane-n')?.textContent?.startsWith(name))
        return {
          cap: !!lane?.querySelector('.lane-end .end-cap'),
          title: lane?.querySelector('.lane-end title')?.textContent ?? '',
        }
      }, END)
      ctx.check(cap.cap && /^Viṃśottarī computed to \S.*: no period is computed after it/.test(cap.title), `its lane ends in a cap where the computed timeline does: "${cap.title}"`)
      // The cap and the dashed run after it are keyed, last (U7b final check: two marks the key did not name).
      const ek = await page.evaluate(() => {
        const keys = document.querySelector('.view-library .act-keys')
        return {
          key: [...(keys?.querySelectorAll('.legend-t') ?? [])].map((t) => t.textContent),
          cap: !!keys?.querySelector('.end-cap'),
          run: getComputedStyle(keys?.querySelector('.end-run') ?? document.body).strokeDasharray,
          laneRun: getComputedStyle(document.querySelector('.view-library .act-plot .lane-end .end-run') ?? document.body).strokeDasharray,
        }
      })
      ctx.check(
        ek.key.at(-1) === 'not computed' && ek.cap && ek.run !== 'none' && ek.run === ek.laneRun,
        `the lanes' key names the cap and its dashed run, last: ${ek.key.join(', ')} (the key's cap ${ek.cap ? 'drawn' : 'missing'}, its run dashed ${ek.run}, the lane's ${ek.laneRun})`,
      )
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll('.view-library .brief .bline > *')].filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 0.5).map((e) => e.textContent),
      )
      ctx.check(cut.length === 0, `no brief line is cut${cut.length ? `: ${cut.join(' | ')}` : ''}`)
      await noToasts(page)
      await lanesInShot(ctx, 'Home, a timeline at its end')
      await ctx.shot('home-timeline-end')
      await rowOf(END).locator('.born').click({ button: 'right' })
      const menu = page.getByRole('menu', { name: `Actions for ${END}` })
      await menu.waitFor()
      await menu.getByRole('menuitem', { name: 'Delete…' }).click()
      const dlg = page.getByRole('dialog', { name: 'Delete saved chart?' })
      await dlg.waitFor()
      await dlg.getByRole('button', { name: 'Delete', exact: true }).click()
      await rowOf(END).waitFor({ state: 'detached' })
      await select(INPUT.name)
    } finally {
      // Never leave it for the steps after this one, whatever failed above.
      const left = await page.evaluate(async (n) => {
        const api = window.jyotish
        const ids = ((await api.listCharts()).value ?? []).filter((c) => c.name === n).map((c) => c.id)
        for (const id of ids) await api.deleteChart(id)
        return ids.length
      }, END)
      if (left) await reopenTabs(ctx)
    }
  })

  // Added (QA U7b f2): the seeded unknown time has one seed (a slow Moon); most days give two, a fast Moon over a long
  // day three. Each seed's first-MD range is whole under it, or (three seeds, where the lines would grow the brief past
  // its one height) in its row's title only; the row's Daśā now cell writes the time bar's two lines.
  await ctx.step('Home: an unknown birth time with two and with three Viṃśottarī seeds: each seed’s first-MD range, the brief at its one height', async () => {
    await reset()
    // Added (QA U7b f2, W8): a third unknown-time chart, on a saṃkrānti (the engine flags the Sun's sign), for the brief
    // caption's Sun; the Moon's day signs come from the seed charts (three seeds: a fast Moon, `Cn/Le` on its date).
    const NAMES = { 2: 'Unknown time two seeds', 3: 'Unknown time three seeds', sun: 'Unknown time saṃkrānti' }
    const r = await page.evaluate(seedUnknownSeeds, NAMES)
    ctx.check(
      !!r[2]?.ok && !!r[3]?.ok && !!r.sun?.ok,
      `unknown-time charts saved with two seeds (${r[2]?.date ?? 'none found'}${r[2]?.why ? `: ${r[2].why}` : ''}), three (${r[3]?.date ?? 'none found'}${r[3]?.why ? `: ${r[3].why}` : ''}) and on a saṃkrānti (${r.sun?.date ?? 'none found'}${r.sun?.why ? `: ${r.sun.why}` : ''})`,
    )
    const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
    const script = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.labels.script)
    // The caption's Moon and Sun (W8): a sign the engine flags is the birth date's signs in time order (`Cn/Le`), dotted
    // in the varies grey and titled `<Body> in <sign> or <sign> over the birth date (birth time unknown)` on the value
    // itself; a sign it does not flag is plain and untitled (a fact that cannot vary is never marked). Inside the
    // caption, no title left on the line around the value.
    const abbr = (xs) => xs.map((x) => SIGN_ABBR[x]).join('/')
    const capOne = (got, signs, word) => {
      if (!got || !got.inside || got.lineTitle !== '') return false
      const latin = script !== 'hi'
      if (signs.length > 1)
        return (
          got.vy &&
          got.marked &&
          new RegExp(`^${word} in \\S+( or \\S+){${signs.length - 1}} over the birth date \\(birth time unknown\\)$`).test(got.title) &&
          got.text.split('/').length === signs.length &&
          (!latin || got.text === abbr(signs))
        )
      return !got.vy && !got.marked && got.title === '' && (!latin || got.text === abbr(signs))
    }
    const capSaid = (got) => (got ? `“${got.text}”${got.vy ? (got.marked ? ' dotted grey' : ' NOT dotted grey') : ''}${got.title ? `, titled “${got.title}”` : ''}${got.lineTitle ? `, the line titled “${got.lineTitle}”` : ''}${got.inside ? '' : ' OUTSIDE'}` : 'NONE')
    const capAt = []
    // Added (W14, QA U7b r1q1): the States row decides each state by its own engine key (model/library `briefStates`),
    // never the whole `dignity` record, which the Moon's or the Sun's sign change raises: on these dates it dropped every
    // state and wrote `They depend on the birth time` over the Sun's exaltation in Aries, Jupiter's and Venus's own signs
    // and a combustion that hold all day. Hand-worked from the noon positions (Lahiri, London; test/ui/library.test.ts):
    // 3 Apr Jupiter combust (9.3° from the Sun), Mercury debilitated in Pisces, Jupiter own, Mars leaving its exaltation
    // (Cp → Aq) left out; 14 Apr (the saṃkrānti) Mercury combust and debilitated, Jupiter and Venus own, the Sun and the
    // Moon changing sign; 20 Apr Mercury combust (1.8°), the Sun exalted in Aries, Jupiter and Venus own, the Moon
    // (Cn → Le) left out. The ātmakāraka is left out on every date (`karakas`), so each row ends with the clause; on
    // one line at both tiers.
    const STATES = {
      '1975-04-03': 'C Ju · Me Nīca · Ju Svakṣetra · others depend on the birth time',
      '1975-04-14': 'C Me · Me Nīca · Ju Svakṣetra · Ve Svakṣetra · others depend on the birth time',
      '1975-04-20': 'C Me · Su Ucca · Ju Svakṣetra · Ve Svakṣetra · others depend on the birth time',
    }
    const statesAt = []
    try {
      if (!r[2]?.ok || !r[3]?.ok || !r.sun?.ok) return
      await reopenTabs(ctx)
      for (const n of [2, 3, 'sun']) await page.waitForFunction((x) => [...document.querySelectorAll('.view-library .chart-list .ci-name')].some((e) => e.textContent === x), NAMES[n], { timeout: 30_000 })
      const near = (shown, utc) => !!utc && Math.abs(Date.parse(shown) - Date.parse(utc)) <= 86400000
      // Updated (QA U7b f2): both tiers in both themes (they ran 1440 light and 1280 dark), for the caption's marks.
      for (const [w, h, theme] of [
        [1440, 900, 'parchment-light'],
        [1440, 900, 'parchment-dark'],
        [1280, 800, 'parchment-light'],
        [1280, 800, 'parchment-dark'],
      ]) {
        await ctx.setTheme(theme)
        await setWindow(ctx, w, h, 1)
        for (const n of [2, 3, 'sun']) {
          const name = NAMES[n]
          await select(name)
          await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
          await rowOf(name).evaluate((el) => el.scrollIntoView({ block: 'nearest' }))
          await parkPointer(ctx)
          await page.waitForTimeout(200)
          const cap = await page.evaluate(captionFacts)
          capAt.push({ at: `${w} ${theme.replace('parchment-', '')}, ${name}`, ok: capOne(cap.moon, r[n].moonSigns, 'Moon') && capOne(cap.sun, r[n].sunSigns, 'Sun'), said: `Moon ${capSaid(cap.moon)}, Sun ${capSaid(cap.sun)}` })
          statesAt.push({ at: `${w} ${theme.replace('parchment-', '')}, ${name} (${r[n].date})`, date: r[n].date, ...(await page.evaluate(briefStatesRow)) })
          if (n === 'sun') {
            await ctx.shot(`home-unknown-samkranti-${w}-${theme.replace('parchment-', '')}`, lib.locator('section.brief'))
            continue
          }
          const b = await lib.locator('section.brief').evaluate((el) => ({
            h: el.getBoundingClientRect().height,
            note: el.querySelector('.bnote')?.textContent.replace(/\s+/g, ' ') ?? '',
            cands: [...el.querySelectorAll('.bcands li')].map((li) => ({
              head: [...li.children].filter((c) => !c.classList.contains('brange')).map((c) => c.textContent.replace(/\s+/g, ' ').trim()).join(' '),
              range: li.querySelector('.brange')?.textContent.replace(/\s+/g, ' ') ?? null,
              cut: [...li.children].filter((c) => c.scrollWidth > c.clientWidth + 0.5).length,
              title: li.getAttribute('title') ?? '',
            })),
            states: (() => {
              const st = el.querySelector('.states-sec')?.getBoundingClientRect()
              return st ? el.getBoundingClientRect().bottom - st.bottom : -1
            })(),
          }))
          const row = await rowOf(name).evaluate((li) => [...li.querySelectorAll('.das .dnote > span')].map((e) => ({ t: e.textContent.replace(/\s+/g, ' '), cut: e.scrollWidth > e.clientWidth + 0.5 })))
          const seeds = r[n].seeds
          const ok =
            Math.abs(b.h - 264) <= 0.01 &&
            b.states >= 0 &&
            new RegExp(`one of ${n} over the birth date:$`).test(b.note) &&
            b.cands.length === n &&
            b.cands.every((c, i) => {
              const s0 = seeds[i]
              const head = new RegExp(`^MD \\S+ ${s0.years} y from \\S`).test(c.head)
              const t = new RegExp(` MD, ${s0.years} years, from \\S.*: the first MD ends between (\\S+) and (\\S+), depending on the birth time$`).exec(c.title)
              const m = c.range === null ? null : /^(?:first MD ends|ends) (\d{4}-\d{2}-\d{2}) – (\d{4}-\d{2}-\d{2})$/.exec(c.range)
              return head && c.cut === 0 && !!t && near(t[1], s0.from) && near(t[2], s0.to) && (c.range === null || (!!m && near(m[1], s0.from) && near(m[2], s0.to)))
            }) &&
            // two seeds: every range drawn; three: all or none (never some)
            (n === 2 ? b.cands.every((c) => c.range !== null) : b.cands.every((c) => c.range !== null) || b.cands.every((c) => c.range === null)) &&
            row.length === 2 &&
            row[0].t === 'Daśā depends on the birth time' &&
            row[1].t === `${n} Viṃśottarī seeds` &&
            row.every((x) => !x.cut)
          ctx.check(
            ok,
            `${w} × ${h} ${theme.replace('parchment-', '')}, ${n} seeds (${r[n].date}): the brief ${b.h} px (States ${b.states.toFixed(1)} px above its foot), ${b.cands.map((c) => `“${c.head}”${c.range ? ` over “${c.range}”` : ' (range in the title)'}${c.cut ? ' CUT' : ''}`).join('; ')}; the row “${row.map((x) => x.t).join(' | ')}”`,
          )
          await ctx.shot(`home-unknown-${n}-seeds-${w}-${theme.replace('parchment-', '')}`, lib.locator('section.brief'))
        }
      }
      // Each case is what it claims: the Moon changes sign on one of the dates, the Sun on the saṃkrānti's (its two signs
      // from the days around it), and holds its sign on another date (the plain form is seen too).
      const all = [r[2], r[3], r.sun]
      ctx.check(
        capAt.length === 12 &&
          capAt.every((x) => x.ok) &&
          all.some((x) => x.moonSigns.length > 1) &&
          r.sun.sunFlag === true &&
          r.sun.sunSigns.length === 2 &&
          r.sun.sunSigns[0] !== r.sun.sunSigns[1] &&
          all.some((x) => !x.sunFlag),
        `the brief caption's Moon and Sun signs, marked where the engine flags them and plain where they hold (Moon ${all.map((x) => abbr(x.moonSigns)).join(', ')}; Sun ${all.map((x) => abbr(x.sunSigns)).join(', ')}): ${capAt.map((x) => `${x.at}: ${x.said}${x.ok ? '' : ' NOT OK'}`).join('; ')}`,
      )
      ctx.check(
        statesAt.length === 12 && r[3].date === '1975-04-20' && statesAt.every((x) => x.text === STATES[x.date] && x.lines === 1 && x.cut === 0),
        `the unknown times' States rows state what holds all day, each state by its own key, on one line: ${statesAt.map((x) => `${x.at}: “${x.text}”${x.lines === 1 ? '' : ` on ${x.lines} lines`}${x.cut ? ' CUT' : ''}${x.text === STATES[x.date] ? '' : ` NOT “${STATES[x.date] ?? 'no hand-worked row for this date'}”`}`).join('; ')}`,
      )
      // Added (W18, owners' follow-up): under Devanagari labels the caption's `कुं/मी` carries the varies mark over
      // Devanagari, whose dotted rule sits deeper (the shared offset, 0.42 em, clear of the ु / ृ the 3 px rule ran
      // through). Its foot stays inside the line that holds it: the caption's line, and the pañcāṅga row's box for the
      // marks there; at both tiers in both themes, for the three unknown-time charts. The Nakṣatra cell's day nakṣatras
      // are a stated day-range, written plain (shell/identity.ts; lead review 2026-12-10, shell.mjs's brief check), so
      // no Devanagari mark is left in the pañcāṅga and none is required there.
      const feetAt = []
      const heightsAt = []
      const mode0 = (await storedDisplay(page)).mode
      try {
        await setDisplay(ctx, { mode: 'hi' })
        for (const [w, h, theme] of [
          [1440, 900, 'parchment-light'],
          [1440, 900, 'parchment-dark'],
          [1280, 800, 'parchment-light'],
          [1280, 800, 'parchment-dark'],
        ]) {
          await ctx.setTheme(theme)
          await setWindow(ctx, w, h, 1)
          for (const n of [2, 3, 'sun']) {
            const name = NAMES[n]
            await select(name)
            await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
            await rowOf(name).evaluate((el) => el.scrollIntoView({ block: 'nearest' }))
            await parkPointer(ctx)
            await page.waitForTimeout(200)
            for (const f of await page.evaluate(varyFeet)) feetAt.push({ at: `${w} ${theme.replace('parchment-', '')}, ${name}`, ...f })
            // the brief at its one height whatever its caption gave its lines (library.css `.bcap .bl`)
            const bx = await page.evaluate(briefBox)
            const cap = await page.evaluate(briefCaption)
            heightsAt.push({ at: `${w} ${theme.replace('parchment-', '')}, ${name}`, h: bx.h, cap: cap.h, text: cap.text, states: await page.evaluate(briefStatesRow) })
            await ctx.shot(`home-unknown-hi-${n === 'sun' ? 'samkranti' : `${n}-seeds`}-${w}-${theme.replace('parchment-', '')}`, lib.locator('section.brief'))
          }
        }
      } finally {
        await setDisplay(ctx, { mode: mode0 })
      }
      const devaFeet = feetAt.filter((f) => f.deva)
      ctx.check(
        devaFeet.some((f) => f.where === 'caption') && feetAt.every((f) => f.room >= -0.01),
        `Devanagari: each varies rule's foot inside its line (Devanagari marks at ${[...new Set(devaFeet.map((f) => f.off))].join('/')} px, the offset in force ${[...new Set(feetAt.map((f) => f.now))].join('/')}): ${feetAt.map((f) => `${f.at}, ${f.where} “${f.text}”${f.deva ? ' (Devanagari)' : ''}: ${f.room} px to spare${f.room >= -0.01 ? '' : ' OUT'}`).join('; ')}`,
      )
      // A caption whose mark holds Devanagari has two 18 px lines (36), any other two 16 px lines (32); the brief is 264
      // either way (the inset under the caption gives the 4 px).
      const devaCap = new Set(devaFeet.filter((f) => f.where === 'caption').map((f) => f.at))
      ctx.check(
        heightsAt.length === 12 && heightsAt.every((x) => Math.abs(x.h - 264) <= 0.01 && Math.abs(x.cap - (devaCap.has(x.at) ? 36 : 32)) <= 0.01 && x.states.lines === 1 && x.states.cut === 0) && devaCap.size > 0,
        `Devanagari, the unknown times' briefs at their one height, the States row on one line: ${heightsAt.map((x) => `${x.at}: “${x.text}” ${x.cap} px, the brief ${x.h} px, States “${x.states.text}”${x.states.lines === 1 ? '' : ` on ${x.states.lines} lines`}`).join('; ')}`,
      )
    } finally {
      await ctx.setTheme(theme0)
      await setWindow(ctx, 1440, 900, 1)
      const left = await page.evaluate(async (ns) => {
        const api = window.jyotish
        const ids = ((await api.listCharts()).value ?? []).filter((c) => ns.includes(c.name)).map((c) => c.id)
        for (const id of ids) await api.deleteChart(id)
        return ids.length
      }, Object.values(NAMES))
      if (left) await reopenTabs(ctx)
      await select(INPUT.name)
    }
  })

  await ctx.step('Home under Viṃśottarī levels 1 and 2: each row and the brief show the levels the tree has, no placeholder', async () => {
    const levels0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.dasha.vimshottari.levels)
    /** Saves the levels through the app's own channel (what Settings does) and reloads; returns the chart tabs. */
    const setLevels = async (n) => {
      await page.evaluate(async (levels) => {
        const r = await window.jyotish.saveSettings({
          calc: { dasha: { vimshottari: { levels } } },
        })
        if (!r.ok) throw new Error(r.error.message)
      }, n)
      return reopenTabs(ctx)
    }
    let tabs = null
    try {
      for (const n of [1, 2]) {
        await setLevels(n)
        await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
        await select(INPUT.name)
        const rows = await lib.locator('.chart-list li').evaluateAll((lis) =>
          lis.map((li) => ({
            name: li.querySelector('.ci-name')?.textContent ?? '',
            keys: li.querySelectorAll('.das .dpath b').length,
            pd: li.querySelectorAll('.das .dpath .t3').length,
            to: li.querySelector('.das .dline > .t3')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
            meter: li.querySelector('.das [role="meter"]')?.getAttribute('aria-label') ?? '',
          })),
        )
        const head = (await lib.locator('.lhead > span').last().innerText()).trim()
        const lvl = n === 1 ? 'MD' : 'AD'
        ctx.check(
          rows.length === 2 &&
            rows.every((r) => r.keys === n && r.pd === 0 && r.to.startsWith(`${lvl} until `) && r.meter === (n === 1 ? 'Mahādaśā elapsed' : 'Antardaśā elapsed')) &&
            head === `Daśā now · ${lvl} progress`,
          `levels ${n}: heading "${head}"; rows ${rows.map((r) => `${r.name}: ${r.keys} key(s), "${r.to}", meter "${r.meter}"`).join('; ')}`,
        )
        const b = await lib.locator('section.brief').evaluate((el) => ({
          tags: [...el.querySelectorAll('.bline:not(.nx) .tag')].map((t) => t.textContent),
          next: [...el.querySelectorAll('.bline.nx')].map((l) => ({
            text: l.innerText.replace(/\s+/g, ' ').trim(),
            hidden: l.hasAttribute('aria-hidden'),
          })),
          hidden: el.querySelectorAll('[aria-hidden="true"].bline').length,
        }))
        ctx.check(
          b.tags.join() === (n === 1 ? 'MD' : 'MD,AD') && b.hidden === 0 && b.next.length === 2 && b.next.every((x) => !x.hidden && /\bin \d/.test(x.text) && (n === 2 || /^MD /.test(x.text))),
          `levels ${n}: the brief's lines ${b.tags.join(', ')}; next changes ${b.next.map((x) => x.text).join(' | ')} (no placeholder)`,
        )
        // A countdown of a year or more in years and months (`in 1y 3m`), under a year in days, under 24 h the clock form
        // (`in 13h 42m`, SCOPE ruling 12): the Daśā view's rule (the U7b cohesion fixes; the previous check asked for
        // Home's own months from two months on). Updated (INT-R): the clock form was not allowed (ruling 12).
        ctx.check(
          b.next.every((x) => /\bin (?:\d{1,3} d|\d+y \d+m|\d+h \d\dm|\d+m|<1m)$/.test(x.text) && (!/\bin (\d+) d$/.test(x.text) || Number(/\bin (\d+) d$/.exec(x.text)[1]) <= 365)),
          `levels ${n}: countdowns in days under a year, else years and months, the clock form under 24 h (${b.next.map((x) => x.text.replace(/^.* in /, 'in ')).join(', ')})`,
        )
        // The lanes' key lists the levels the tree has, and "stacked = several" only when a stacked marker is drawn (U7b
        // fix round cf1, item 10: it was listed at levels 2, where no two changes come close enough to stack); a lane with
        // no change in the window says its running period.
        const lk = await page.evaluate(() => ({
          key: [...document.querySelectorAll('.view-library .act-keys .legend-t')].map((t) => t.textContent),
          stacks: document.querySelectorAll('.view-library .act-plot .mk-stack').length,
          ends: document.querySelectorAll('.view-library .act-plot .end-cap').length,
          thru: [...document.querySelectorAll('.view-library .act-lanes .lane-thru')].map((t) => t.textContent ?? ''),
          quiet: [...document.querySelectorAll('.view-library .act-lanes g.lane')].filter((g) => !g.querySelector('.mkg')).length,
          // each quiet lane's chart (its full name: the title of a shortened one) and the rest of its line after the key
          quietLanes: [...document.querySelectorAll('.view-library .act-lanes g.lane')]
            .filter((g) => g.querySelector('.lane-thru'))
            .map((g) => {
              const n = g.querySelector('.lane-n')
              const t = g.querySelector('.lane-thru text')
              return {
                name: n?.querySelector('title')?.textContent ?? [...(n?.childNodes ?? [])].filter((c) => c.nodeType === 3).map((c) => c.textContent).join(''),
                rest: (t?.textContent ?? '').replace(t?.querySelector('tspan.b')?.textContent ?? '', '').replace(/\s+/g, ' ').trim(),
              }
            }),
        }))
        ctx.check(
          lk.key.join() === [...(n === 1 ? ['MD'] : ['MD', 'AD']), ...(lk.stacks ? ['stacked = several'] : []), 'faded = passed', ...(lk.ends ? ['not computed'] : [])].join(),
          `levels ${n}: the lanes' key ${lk.key.join(', ')} (${lk.stacks} stacked markers, ${lk.ends} timeline ends drawn)`,
        )
        // Coming up with no change in the window: a box one entry high saying so, as its entries are boxed.
        const un = await page.evaluate(() => {
          const el = document.querySelector('.view-library .up-none')
          if (!el) return null
          const cs = getComputedStyle(el)
          return { text: el.textContent?.trim() ?? '', h: el.getBoundingClientRect().height, bg: cs.backgroundColor, ring: cs.boxShadow, radius: cs.borderTopLeftRadius }
        })
        if (un)
          ctx.check(
            un.text === 'No daśā changes in the next 180 days' && un.h >= 33.5 && un.bg !== 'rgba(0, 0, 0, 0)' && /1px/.test(un.ring) && un.radius !== '0px',
            `levels ${n}: Coming up with nothing ahead says so in a box (${un.h.toFixed(1)} px, ${un.bg}, ring ${un.ring}, radius ${un.radius}): "${un.text}"`,
          )
        // Updated (Wave 2A close, U7b): `<key> MD through <date>`; the lane writes the library row's `until` (the row's
        // `MD until 2033-04-22` over the lane's `Sa MD through 2033-04-22` on one screen, where the next MD begins on that
        // date): one wording per screen, so after its key a quiet lane writes exactly its chart's row (`MD until <date>`).
        const sameAsRow = lk.quietLanes.map((q) => ({ ...q, row: rows.find((r) => r.name === q.name)?.to ?? null }))
        ctx.check(
          lk.thru.length === lk.quiet &&
            lk.thru.every((t) => new RegExp(`^\\S+ ${n === 1 ? 'MD' : 'AD'} until \\S`).test(t) && !/through/.test(t)) &&
            sameAsRow.length === lk.quiet &&
            sameAsRow.every((q) => q.row !== null && q.rest === q.row),
          `levels ${n}: ${lk.quiet} lane(s) with no change in the window, each saying its running period's end in its row's words (${sameAsRow.map((q) => `${q.name}: lane "${q.rest}", row "${q.row}"`).join(' | ') || 'none'})`,
        )
        if (n === 1) boxes.levels1 = await page.evaluate(briefBox)
        // The lanes' spare height spread into their pitch, the lower row (an empty Coming up's box too) ending on the
        // column's foot (U7b fix round cf2, items 2 and 3).
        await checkLower(ctx, `Home, levels ${n}`)
        await noToasts(page)
        await ctx.shot(`home-levels-${n}`)
        await ctx.verifyNoClipping(`Home, levels ${n}`)
        if (n === 1 && lk.quiet > 0) {
          // The quiet lane's line in the other theme and at the 1280 tier (Wave 2A close, U7b: read at 2x in both themes
          // at 1440 and 1280): still its row's words, whole, no gridline through it.
          const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
          const [w0, h0] = await page.evaluate(() => [window.innerWidth, window.innerHeight])
          try {
            for (const [w, h, theme] of [
              [1440, 900, 'parchment-dark'],
              [1280, 900, 'parchment-light'],
              [1280, 900, 'parchment-dark'],
            ]) {
              await ctx.setTheme(theme)
              await setWindow(ctx, w, h, 1)
              await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
              await parkPointer(ctx)
              await page.waitForTimeout(300)
              await noToasts(page)
              const thru = await page.evaluate(() => [...document.querySelectorAll('.view-library .act-lanes .lane-thru')].map((t) => t.textContent ?? ''))
              ctx.check(
                thru.length === lk.quiet && thru.every((t, i) => t === lk.thru[i]),
                `levels 1, ${w} × ${h} ${theme}: the quiet lane says "${thru.join(' | ')}", as at 1440 light`,
              )
              await lanesInShot(ctx, `Home, levels 1, ${w} × ${h} ${theme}`)
              await ctx.shot(`home-levels-1-${w}x${h}-${theme.replace('parchment-', '')}`)
              await ctx.verifyNoClipping(`Home, levels 1, ${w} × ${h} ${theme}`)
            }
          } finally {
            await ctx.setTheme(theme0)
            await setWindow(ctx, w0, h0, 1)
            await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
          }
        }
      }
    } finally {
      // The steps after this one run under the levels they started with, whatever failed above.
      const cur = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.dasha.vimshottari.levels)
      if (cur !== levels0) tabs = await setLevels(levels0)
    }
    tabs ??= await reopenTabs(ctx)
    await page.waitForFunction(homeSettled, null, { timeout: 30_000 })
    await select(INPUT.name)
    const back = await lib.locator('section.brief .bline:not(.nx) .tag').allInnerTexts()
    ctx.check(tabs === `Home | ${INPUT.name} | ${CLEARED.name}` && back.join() === 'MD,AD,PD', `levels back to ${levels0}: the brief's lines ${back.join(', ')}; tabs ${tabs}`)
  })

  await ctx.step('Home: one brief height and one picture box in every state (computed, unknown time, ended, refused, levels 1)', async () => {
    const all = Object.entries(boxes)
    const ref = boxes.computed
    // Exact: half a CSS pixel is a whole device pixel at 2x.
    const same = (a, b) => !!a && !!b && Math.abs(a.x - b.x) <= 0.01 && Math.abs(a.y - b.y) <= 0.01 && Math.abs(a.w - b.w) <= 0.01 && Math.abs(a.h - b.h) <= 0.01
    ctx.check(!!ref && all.length === 5 && all.every(([, b]) => Math.abs(b.h - ref.h) <= 0.01), `the brief is one height in every state: ${all.map(([k, b]) => `${k} ${b.h.toFixed(1)}`).join(', ')}`)
    ctx.check(
      !!ref && all.every(([, b]) => same(b.pic, ref.pic)),
      `the picture's box is the drawing's with or without one: ${all.map(([k, b]) => `${k} ${b.pic ? `${b.pic.w}×${b.pic.h} at ${b.pic.x},${b.pic.y}` : 'none'}`).join('; ')}`,
    )
    ctx.check(
      !!ref && all.every(([, b]) => same(b.frame, ref.frame)),
      `the empty frame lies where the drawn one does: ${all.map(([k, b]) => `${k} ${b.frame ? `${b.frame.w.toFixed(1)} at ${b.frame.x.toFixed(1)},${b.frame.y.toFixed(1)}` : 'none'}`).join('; ')}`,
    )
  })
}
