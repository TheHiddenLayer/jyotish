/**
 * Clock changes and edits (U7, I2; astro-core §4.3, plan-fixes E3 items 1 and 3):
 * - an iṣṭakāla birth is its clock-time entry (ORC-T9, astro-core §4.1.1 IK-INV1): Mumbai 2025-06-22 04:00 IST entered
 *   as the count since the sunrise of 21 June resolves to the same jdUt, Lagna, D9 and UTC instant, its echo 04:00:00 IST;
 *   the instant's day word names the civil date it is read against, and the sunrise is dated in the Date echo; the count
 *   is read in full (the echo restates every decimal; the left field shows its head, never the tail);
 * - an iṣṭakāla's zone is checked as a clock time's (ruling 13): Asia/Karachi in Mumbai is flagged, Etc/GMT-5 noted; the
 *   vighaṭī field shows a count to 1e-4 whole, and the LMT row keeps its `reference only` note beside a long gap;
 * - an LMT-era fold (New York 1883-11-18 12:01, the switch from mean time to EST) is asked; after the longitude is
 *   edited, Update asks again instead of sending the old choice (which no longer names a reading) to the engine;
 * - an ambiguous (New York 2021-11-07 01:30) wall time asks how to resolve the instant (the side lists both readings,
 *   one per line, and waits); "later" is kept through a rename (Update: no prompt, the same `jdUt`), and the edit's
 *   Resolved panel shows that saved choice's instant, not the two readings;
 * - ⌘N and Clear on an edited sheet ask "Discard changes to …?"; Clear on an unchanged edit opens the new-chart sheet
 *   with its kept draft; Edit → a new name and date → Save as new chart adds a second chart and keeps the first;
 * - renaming asks Update or Save as new: Save as new chart (non-destructive: an update replaces the saved chart, and
 *   its earlier versions have no restore) is the filled primary and has the focus, so Return does what the button
 *   shows (item 10); Update is a plain button;
 * - a nonexistent wall time (2021-03-14 02:30) names the jump; the chart's choice for the 2021-11-07 fold is not a
 *   choice for this date (the offsets agree, the question does not), so no reading is labelled "saved choice" and none
 *   is focused (item 16); Esc and Cancel discard;
 * - an unknown birth time on a date the clocks change (SCOPE C164): New York 2021-11-07 and 2021-03-14 print both clocks
 *   in the Zone row, in time order under the Varies mark titled with the engine's day length, the LMT gap against each,
 *   and the time echo says the clocks change; 2021-11-08 is plain; under Devanagari numerals every figure of the rows
 *   and of the title is Devanagari;
 * - the same dates saved with the time unknown (SCOPE C170): the chart header's Born line gives the working moment's
 *   offset inside the working span, under its title (`working 12:00 EST (UTC−05:00)`), never as a field of its own, in
 *   Latin and Devanagari numerals; Home's library row, which has no clock for the offset to belong to, states none and
 *   keeps the zone id in its title (U7), where a known time's row keeps its `UTC−05:00` (2021-11-07 01:30 EST, the DST
 *   chart, and 2021-11-08 12:00 EST).
 * The step ends on the DST chart's tab, as the shell step after it expects (Home | E2E Chennai 1980 | E2E Cleared new
 * person | E2E DST ambiguity).
 */
import { lmtRowAudit } from './new-chart.mjs'

const NAME = 'E2E DST ambiguity'
const LMT = 'E2E LMT fold'
const SHEET = '.view-birthform .bf-sheet'

const tabs = (page) => page.getByRole('tablist', { name: 'Open charts' })

/** No sheet or dialog left open by an earlier step: a discard question is answered Discard, any other is dismissed. */
async function noSheet(page) {
  for (let i = 0; i < 5 && (await page.locator(SHEET).count()); i++) {
    const discard = page.getByRole('dialog', { name: /^Discard changes/ })
    if (await discard.count()) await discard.getByRole('button', { name: 'Discard', exact: true }).click()
    else if (await page.locator('.dialog-backdrop').count()) await page.keyboard.press('Escape')
    else await page.locator(SHEET).locator('.bf-foot').getByRole('button', { name: /^Cancel/ }).click()
    await page.waitForTimeout(200)
  }
}

/** A new sheet, emptied (a draft of an earlier step does not leak in). */
async function newSheet(page) {
  await page.getByRole('button', { name: 'New chart' }).first().click()
  await page.locator(SHEET).waitFor()
  const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
  if (await clear.count()) await clear.click()
}

async function pickPlace(page, query, zone) {
  const place = page.locator('#bf-place-input')
  await place.click()
  await place.pressSequentially(query, { delay: 30 })
  const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: zone }).first()
  await opt.waitFor()
  await opt.click()
}

/** The saved charts, each with its stored input and resolution. */
async function library(page) {
  return page.evaluate(async () => {
    const r = await window.jyotish.listCharts()
    if (!r.ok) throw new Error(r.error.message)
    const out = []
    for (const c of r.value) {
      const f = await window.jyotish.loadChart(c.id)
      if (!f.ok) throw new Error(f.error.message)
      const d = f.value.input.dateTime
      out.push({
        id: c.id,
        name: f.value.input.name,
        date: `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`,
        lon: f.value.input.place.lon,
        jdUt: f.value.resolved?.jdUt ?? null,
        offsetChoice: f.value.input.offsetChoice ?? null,
      })
    }
    return out
  })
}

const primary = (page) => page.locator(SHEET).locator('.bf-foot .bf-btn.primary')

/** The text of one of the sheet's parts, spaces collapsed. */
const textOf = (page, sel) => page.evaluate((s) => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim() ?? '', sel)

/** The Resolved panel's UTC instant row, each of its lines apart (`|`). */
const instantRow = (page) =>
  page.evaluate(() => {
    const dt = [...document.querySelectorAll('.view-birthform .resolved dt')].find((d) => d.textContent === 'UTC instant')
    const dd = dt?.nextElementSibling
    if (!dd) return ''
    const words = (el) => [...el.childNodes].map((n) => n.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' ')
    const lines = [...dd.querySelectorAll(':scope > .ln')]
    return lines.length ? lines.map(words).join(' | ') : words(dd)
  })

/**
 * Close a chart's tab with its ×, and delete it from the library (Home's row menu), as a user would. `label` is the
 * tab's name: the chart's, with `, birth time unknown` after it for an unknown time (Toolbar's `aria-label`).
 */
async function closeAndDelete(ctx, name, label = name) {
  const { page } = ctx
  const tab = tabs(page).getByRole('tab', { name: label, exact: true })
  if (await tab.count()) await tab.locator('.tab-x').click()
  await ctx.home()
  const row = page.locator('.view-library .chart-list li', { hasText: name })
  await row.locator('.lm').click({ button: 'right' })
  const menu = page.getByRole('menu', { name: `Actions for ${name}` })
  await menu.getByRole('menuitem', { name: 'Delete…' }).click()
  const ask = page.getByRole('dialog', { name: 'Delete saved chart?' })
  await ask.getByRole('button', { name: 'Delete', exact: true }).click()
  await row.waitFor({ state: 'detached' })
}

/** The side panel has caught up with the fields: resolved, previewed, nothing stale, the time echo matching `echo`. */
const settled = (page, echo) =>
  page.waitForFunction(
    (src) => {
      const s = document.querySelector('.view-birthform .bf-side')
      if (!s || s.querySelector('.side-sec.stale') || !s.querySelector('.resolved') || !s.querySelector('.prev .kv2')) return false
      return new RegExp(src).test(document.querySelector('#bf-time-echo')?.textContent.replace(/\s+/g, ' ') ?? '')
    },
    echo.source,
    { timeout: 20_000 },
  )

/** The Live preview's value for `key` (`Lagna`), spaces collapsed. */
const previewValue = (page, key) =>
  page.evaluate((k) => {
    const dt = [...document.querySelectorAll('.view-birthform .kv2 dt')].find((d) => d.textContent.trim() === k)
    return dt?.nextElementSibling?.textContent.replace(/\s+/g, ' ').trim() ?? ''
  }, key)

/** Settings → Numerals (display.format.numerals) by the option's value ('latin' | 'devanagari'), with no sheet open. */
async function setNumerals(ctx, value) {
  const { page } = ctx
  await ctx.openSettings()
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  await find.fill('Numerals')
  const st = page.locator('.view-settings .st-results .st-row[data-key="display.format.numerals"]')
  await st.waitFor()
  await st.locator('select').selectOption(value)
  for (let t = 0; t < 30; t += 1) {
    if ((await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.format.numerals)) === value) break
    await page.waitForTimeout(100)
  }
  await find.fill('')
  await page.locator('.settings-route .route-h .back').click()
  await page.locator('.settings-route').waitFor({ state: 'detached' })
}

/**
 * SCOPE C164's dates at New York (the gazetteer's 40.71427° N, 74.00597° W), the birth time unknown. US daylight time in
 * 2021 (15 U.S.C. §260a; tzdb northamerica, rule US 2007 onwards) ended on 7 November at 02:00 EDT, the clocks going
 * back to 01:00 EST, and began on 14 March at 02:00 EST, the clocks going on to 03:00 EDT: so 2021-11-07 ran 25 h from
 * UTC−04:00 EDT to UTC−05:00 EST, 2021-03-14 23 h from EST to EDT, and 2021-11-08 24 h on EST. Local mean time there is
 * −74.00597 × 4 min = −4:56:01.43 (derived), written `−04:56:01`, 56 min 1.43 s behind EDT and 3 min 58.57 s ahead of
 * EST: to the nearest second, `56 min 1 s behind EDT` and `3 min 59 s ahead of EST`.
 */
const C164_DAYS = [
  { date: '2021-11-07', clocks: ['UTC−04:00 EDT', 'UTC−05:00 EST'], gaps: ['56 min 1 s behind EDT', '3 min 59 s ahead of EST'], length: '25 h 0 min' },
  { date: '2021-03-14', clocks: ['UTC−05:00 EST', 'UTC−04:00 EDT'], gaps: ['3 min 59 s ahead of EST', '56 min 1 s behind EDT'], length: '23 h 0 min' },
  { date: '2021-11-08', clocks: null, plain: 'UTC−05:00 · EST', gap: '3 min 59 s ahead of EST' },
]

/**
 * The Resolved panel's Zone and LMT rows and the time echo under an unknown birth time (SCOPE C164), read in the page:
 * the zone and its offsets apart, as seen (a screen reader's words left out) and as heard (`aria-hidden` left out); the
 * Varies mark's text, title and dotted rule; how many arrows each row draws; whether each clock and each gap holds on
 * one line; the LMT row's parts; the time echo as seen.
 */
function clockRowsAudit() {
  const row = (label) => [...document.querySelectorAll('.view-birthform .resolved dt')].find((d) => d.textContent === label)?.nextElementSibling ?? null
  const squash = (t) => t.replace(/\s+/g, ' ').trim()
  const without = (el, sel) => {
    const k = el.cloneNode(true)
    for (const x of k.querySelectorAll(sel)) x.remove()
    return squash(k.textContent)
  }
  const zone = row('Zone')
  const lmt = row('LMT')
  const off = zone?.querySelector(':scope > .t3')
  const vy = zone?.querySelector('.vy') ?? null
  const echo = document.getElementById('bf-time-echo')
  return {
    tz: zone ? squash(zone.firstChild?.textContent ?? '') : null,
    off: off ? without(off, '.visually-hidden') : null,
    heard: off ? without(off, '[aria-hidden="true"]') : null,
    mark: vy && { text: without(vy, '.visually-hidden'), title: vy.getAttribute('title') ?? '', dotted: getComputedStyle(vy).backgroundImage.includes('linear-gradient') },
    zoneArrows: zone ? zone.querySelectorAll('.arw svg').length : 0,
    // the parts as seen, `·` between them, each part's pieces a word apart (the offset and its gap are two boxes)
    lmt: lmt
      ? [...lmt.querySelectorAll('.parts > .p')]
          .map((p) => [...p.children].filter((x) => !x.classList.contains('dot')).map((x) => without(x, '.visually-hidden')).join(' '))
          .join(' · ')
      : null,
    lmtArrows: lmt ? lmt.querySelectorAll('.arw svg').length : 0,
    // each clock and each gap lies on one line (its boxes share a top: the arrow's icon is a box of its own), so a
    // line breaks only before an arrow
    whole: [...(zone?.querySelectorAll('.nowrap') ?? []), ...(lmt?.querySelectorAll('.nowrap') ?? [])].every((x) => new Set([...x.getClientRects()].map((q) => Math.round(q.top))).size === 1),
    // as seen: the source's drawn value stays, its select's options (not on the screen) go
    echo: echo ? without(echo, '.visually-hidden, select') : '',
  }
}

/**
 * C164's dates saved with the time unknown (SCOPE C170): the chart's name, and its Born line's weekday, zone name and
 * working offset. Each date's noon is on one clock: 2021-11-07's on EST (the clocks went back at 02:00 EDT), 2021-03-14's
 * on EDT (they went on at 02:00 EST), 2021-11-08's on EST.
 */
const C170_DAYS = [
  { name: 'E2E Born unknown, fall back', date: '2021-11-07', weekday: 'Sun', abbr: 'EST', offset: 'UTC−05:00', minutes: -300 },
  { name: 'E2E Born unknown, spring forward', date: '2021-03-14', weekday: 'Sun', abbr: 'EDT', offset: 'UTC−04:00', minutes: -240 },
  { name: 'E2E Born unknown, one offset', date: '2021-11-08', weekday: 'Mon', abbr: 'EST', offset: 'UTC−05:00', minutes: -300 },
]

/** The known time beside them on Home (U7): 2021-11-08 12:00 at New York, on EST all day. */
const C170_KNOWN = { name: 'E2E Born at noon, one offset', date: '2021-11-08', time: '12:00:00', weekday: 'Mon' }

/** A short weekday's full name, as a library row's title writes it. */
const WEEKDAY = { Sun: 'Sunday', Mon: 'Monday' }

/**
 * Home's library row of each named chart, read in the page: whether its chart has come (the clock or `time?` drawn,
 * not held unseen), its Born · local cell's first line, its second line as seen (each `.sep` as ` · `; a screen reader's
 * words left out), that line's title, and every part of the line with a title of its own.
 */
function homeBornRows(names) {
  const t = (el) => {
    const k = el.cloneNode(true)
    for (const s of k.querySelectorAll('.sep')) s.textContent = ' · '
    for (const s of k.querySelectorAll('.visually-hidden')) s.remove()
    return k.textContent.replace(/\s+/g, ' ').trim()
  }
  return names.map((name) => {
    const li = [...document.querySelectorAll('.view-library .chart-list li')].find((x) => x.querySelector('.ci-name')?.firstChild?.textContent === name)
    const first = li?.querySelector('.born > .num')
    const line = li?.querySelector('.born > .t3')
    if (!first || !line) return { name, came: false }
    return {
      name,
      came: [...first.children].some((e) => !e.classList.contains('pend')),
      date: t(first),
      line: t(line),
      title: line.getAttribute('title') ?? '',
      fields: [...line.querySelectorAll('[title]')].map((e) => ({ text: t(e), title: e.getAttribute('title') ?? '' })),
    }
  })
}

/**
 * The chart header's Born line, read in the page: the shown chart's name, the line as seen (each `.sep`, a margin with
 * no space in the DOM, as ` · `; a screen reader's words left out), every titled part of it with its text and title,
 * and the row's form. Born is in the row, or in a folded row's disclosure right under it, open or not.
 */
function bornAudit() {
  const h = [...document.querySelectorAll('.chart-header')].find((x) => x.getClientRects().length > 0)
  const fold = h?.nextElementSibling?.matches('.id-fold') ? h.nextElementSibling : null
  const dd = (h?.querySelector('.id-meta') ?? fold?.querySelector('.id-meta'))?.querySelector('dd')
  if (!h || !dd) return null
  const t = (el) => {
    const k = el.cloneNode(true)
    for (const s of k.querySelectorAll('.sep')) s.textContent = ' · '
    for (const s of k.querySelectorAll('.visually-hidden')) s.remove()
    return k.textContent.replace(/\s+/g, ' ').trim()
  }
  return {
    name: h.querySelector('.chart-name')?.textContent ?? '',
    born: t(dd),
    titled: [...dd.querySelectorAll('[title]')].map((e) => ({ text: t(e), title: e.getAttribute('title') ?? '' })),
    form: [...h.classList].filter((c) => c !== 'idrow' && c !== 'chart-header').join(' ') || 'full',
  }
}

/** Every digit of `t` in Devanagari (display §4.4: the digits only; the units and the zone names stay Latin). */
const deva = (t) => t.replace(/[0-9]/g, (d) => '०१२३४५६७८९'[Number(d)])

/**
 * What SCOPE C164 asks of `clockRowsAudit`'s reading for one of `C164_DAYS`: the faults, none when it holds. `fig` sets
 * the expected figures in the display's numerals (`deva` under Devanagari numerals), the mark's title included.
 */
function clockRowsFaults(r, c, fig = (t) => t) {
  const f = []
  if (r.tz !== 'America/New_York') f.push(`zone ${r.tz}`)
  const changes = /the clocks change on this date/.test(r.echo)
  if (c.clocks) {
    const title = fig(`The birth time is unknown: the clock’s offset changes over the birth date. The civil day ${c.date} lasted ${c.length} at this place (clock change).`)
    if (r.heard !== fig(`${c.clocks[0]} to ${c.clocks[1]}, varies with birth time`)) f.push(`zone heard “${r.heard}”`)
    if (!r.mark || r.mark.text !== fig(`${c.clocks[0]} ${c.clocks[1]}`) || r.mark.title !== title || !r.mark.dotted) f.push(`mark ${JSON.stringify(r.mark)}`)
    if (r.zoneArrows !== 1 || r.lmtArrows !== 1) f.push(`arrows ${r.zoneArrows} and ${r.lmtArrows}`)
    if (r.lmt !== fig(`−04:56:01 ${c.gaps[0]} ${c.gaps[1]} · reference only`)) f.push(`LMT “${r.lmt}”`)
    if (!changes) f.push('the echo does not say the clocks change')
  } else {
    if (r.off !== fig(c.plain) || r.mark || /varies/.test(r.heard ?? '')) f.push(`zone “${r.off}”, heard “${r.heard}”, mark ${JSON.stringify(r.mark)}`)
    if (r.lmt !== fig(`−04:56:01 ${c.gap} · reference only`) || r.lmtArrows !== 0) f.push(`LMT “${r.lmt}”`)
    if (changes) f.push('the echo says the clocks change')
  }
  if (!r.whole) f.push('a clock or a gap is broken across lines')
  return f
}

export async function run(ctx) {
  /** ORC-T9's count, from the engine's own sunrise (the first iṣṭakāla step): the later steps enter the same birth. */
  let orcT9 = null
  const { page } = ctx

  // ORC-T9 (astro-core §4.1.1 IK-INV1): a clock time and the iṣṭakāla counted from the sunrise that starts its Vedic day
  // are one birth. The clock entry is saved first (its jdUt); the count is E₀ = (t₀ − S₀)·3600 vighaṭī under mean24min
  // (or E₀ = (t₀ − S₀)/(N − S₀)·3600 under dayFraction), S₀ (and N) the engine's own sunrise for the Vedic day,
  // entered to 1e-7 vighaṭī (2.4 µs).
  await ctx.step('an iṣṭakāla birth equals its clock-time entry (ORC-T9: Mumbai 2025-06-22 04:00 IST)', async () => {
    const CLOCK = 'E2E ORC-T9 clock'
    const IK = 'E2E ORC-T9 iṣṭakāla'
    await noSheet(page)
    await newSheet(page)
    await page.locator('#bf-name').fill(CLOCK)
    await pickPlace(page, 'Mumbai', 'Asia/Kolkata')
    await page.locator('#bf-date').fill('2025-06-22')
    await page.locator('#bf-time').fill('04:00:00')
    await settled(page, /^04:00:00 IST/)
    const clock = { lagna: await previewValue(page, 'Lagna'), d9: await previewValue(page, 'D9'), utc: await instantRow(page), checks: await textOf(page, '.view-birthform .checks') }
    await primary(page).click()
    await page.locator('.chart-header .chart-name', { hasText: CLOCK }).waitFor()
    const saved = (await library(page)).find((c) => c.name === CLOCK)
    const ref = await page.evaluate(
      async ({ id, vedicDayDate }) => {
        const f = await window.jyotish.loadChart(id)
        const s = await window.jyotish.getSettings()
        if (!f.ok || !s.ok) throw new Error('load')
        const input = { ...f.value.input, timeMode: 'ishtakala', ishtakala: { vedicDayDate, ghati: 0, vighati: 0 }, offsetChoice: null }
        delete input.pinnedResolution
        const r = await window.jyotish.resolveTime({ input, settings: s.value.calc })
        if (!r.ok) throw new Error(r.error.message)
        return { unit: s.value.calc.core.time.ishtakalaGhatiUnit, S: r.value.ishtakala.sunriseJdUt, N: r.value.ishtakala.nextSunriseJdUt, offset: f.value.resolved?.offsetMinutes ?? null }
      },
      { id: saved.id, vedicDayDate: { year: 2025, month: 6, day: 21 } },
    )
    const E = ref.unit === 'dayFraction' ? ((saved.jdUt - ref.S) / (ref.N - ref.S)) * 3600 : (saved.jdUt - ref.S) * 3600
    const ghati = Math.floor(E / 60)
    const vighati = (E - 60 * ghati).toFixed(7)
    orcT9 = { ghati, vighati }
    ctx.check(saved.jdUt > ref.S && saved.jdUt < ref.N && ghati >= 54 && ghati <= 56, `04:00 IST on 22 June falls in the Vedic day of 21 June (sunrise JD ${ref.S}): ${ghati} ghaṭī ${vighati} vighaṭī (${ref.unit})`)

    await newSheet(page)
    await page.locator('#bf-name').fill(IK)
    await pickPlace(page, 'Mumbai', 'Asia/Kolkata')
    const more = page.locator(SHEET).getByRole('button', { name: 'Coordinates, zone and clock' })
    if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click()
    await page.getByRole('radiogroup', { name: 'Clock the birth time was read in' }).getByRole('radio', { name: 'Iṣṭakāla' }).click()
    await page.locator('#bf-date').fill('2025-06-21')
    await page.locator('#bf-ghati').fill(String(ghati))
    await page.locator('#bf-vighati').fill(vighati)
    await settled(page, /^04:00:00 IST/)
    // The whole count can be read (it showed `42347 vighaṭī` for 45.6542347, the tail the caret had scrolled to): once
    // the field is left it shows the count's head, an ellipsis marking the rest, and the time echo restates the count the
    // engine resolved, every decimal (the count has no bound on decimals, so no field width holds every entry).
    await page.locator('#bf-vighati').blur()
    await settled(page, /^04:00:00 IST/)
    const vf = await page.evaluate(() => {
      const i = document.querySelector('#bf-vighati')
      return { value: i.value, scrollLeft: i.scrollLeft, over: i.scrollWidth > i.clientWidth, overflow: getComputedStyle(i).textOverflow }
    })
    const count = `${ghati} ghaṭī ${String(Number(vighati))} vighaṭī`
    const ik = {
      lagna: await previewValue(page, 'Lagna'),
      d9: await previewValue(page, 'D9'),
      utc: await instantRow(page),
      echo: await textOf(page, '#bf-time-echo'),
      date: await textOf(page, '#bf-date-echo'),
      checks: await textOf(page, '.view-birthform .checks'),
    }
    // The uncertainty chips now say `±15 min`, as the header and the strip do (item 3): beside the two iṣṭakāla fields
    // they still sit on the fields' line, each chip one line, none cut (the row may not wrap under the fields). Ruling
    // W11: a chip's figure and unit are bound by a no-break space (model/format `accuracyText`, the one source), so the
    // expected text carries U+00A0 (it was U+0020, a typed copy of the label).
    const row = await page.evaluate(() => {
      const r = document.querySelector('#bf-ghati')?.closest('.row2')
      if (!r) return null
      const kids = [...r.children].map((c) => c.getBoundingClientRect())
      const chips = [...r.querySelectorAll('.bf-seg .segmented label')]
      return {
        tops: kids.map((b) => Math.round(b.top)),
        right: Math.round(Math.max(...kids.map((b) => b.right))),
        rowRight: Math.round(r.getBoundingClientRect().right),
        chips: chips.map((l) => l.textContent.trim()),
        wrapped: chips.filter((l) => l.getClientRects().length !== 1 || l.scrollWidth > l.clientWidth + 0.5).map((l) => l.textContent.trim()),
      }
    })
    ctx.check(
      row !== null && new Set(row.tops).size === 1 && row.right <= row.rowRight && row.wrapped.length === 0 && row.chips.join(' ') === 'exact ±5\u00a0min ±15\u00a0min ±30\u00a0min ±60\u00a0min',
      `iṣṭakāla time row: fields and chips on one line (tops ${row?.tops.join(', ')}; right ${row?.right} ≤ ${row?.rowRight}), chips "${row?.chips.map((c) => c.replace(/\u00a0/g, '⍽')).join(' | ')}" (⍽ a no-break space), cut or wrapped: ${row?.wrapped.join(', ') || 'none'}`,
    )
    await ctx.shot('ishtakala-orc-t9')
    await primary(page).click()
    await page.locator('.chart-header .chart-name', { hasText: IK }).waitFor()
    const back = (await library(page)).find((c) => c.name === IK)
    const offset = await page.evaluate(async (id) => (await window.jyotish.loadChart(id)).value.resolved?.offsetMinutes ?? null, back.id)
    const dMs = back ? Math.abs(back.jdUt - saved.jdUt) * 86_400_000 : null
    ctx.check(
      back !== undefined && dMs !== null && Math.abs(back.jdUt - saved.jdUt) <= 1e-9 && offset === ref.offset && back.date === '2025-06-22',
      `the iṣṭakāla resolves to the clock entry's instant: jdUt ${back?.jdUt} vs ${saved.jdUt} (${dMs?.toFixed(3)} ms apart, IK-INV1 allows 1e-9 d = 0.086 ms), offset ${offset} = ${ref.offset} min, saved on ${back?.date}`,
    )
    // The UTC instant is the clock entry's; its day word is not. The clock entry's Date field holds the civil date
    // (22 June), so "previous day" is read against what the field shows. The iṣṭakāla's Date field holds the date of the
    // sunrise it counts from (21 June), the UTC date's own, so a bare "previous day" would contradict the field beside
    // it: the iṣṭakāla names its reference, on a line of its own (item 5). The instant itself must agree to the second.
    const [ikInstant, ikDay] = ik.utc.split(' | ')
    ctx.check(
      ik.lagna !== '' && ik.lagna === clock.lagna && ik.d9 === clock.d9 && clock.utc === '2025-06-21 22:30:00 UTC previous day' && ikInstant === '2025-06-21 22:30:00 UTC' && ikDay === 'the day before the civil date, Sun 22 Jun',
      `the same chart: Lagna ${ik.lagna} = ${clock.lagna}, D9 ${ik.d9} = ${clock.d9}, UTC instant "${ik.utc}" vs the clock entry's "${clock.utc}" (the iṣṭakāla names the civil date its day word is read against)`,
    )
    // The time echo reads the clock entry to the second on its civil date; the sunrise the count runs from is in the
    // Date echo, on 21 June, the date it belongs to (item 6), to the second, and is the engine's sunrise (UT1 within
    // 1 s of UTC; IST = UTC+05:30).
    const rise = /^Saturday, 21 June 2025 · Gregorian · sunrise (\d\d):(\d\d):(\d\d)$/.exec(ik.date)
    const riseSec = rise ? Number(rise[1]) * 3600 + Number(rise[2]) * 60 + Number(rise[3]) : null
    const sSec = (((ref.S - 2440587.5) * 86400 + 5.5 * 3600) % 86400 + 86400) % 86400
    ctx.check(
      /^04:00:00 IST · Sunday, 22 June 2025 · /.test(ik.echo) && !/sunrise/.test(ik.echo) && riseSec !== null && Math.abs(riseSec - sSec) <= 1.5,
      `the time echo "${ik.echo}" has no sunrise; the Date echo "${ik.date}" dates it (engine sunrise ${Math.floor(sSec / 3600)}:${String(Math.floor((sSec % 3600) / 60)).padStart(2, '0')}:${(sSec % 60).toFixed(2)} IST)`,
    )
    ctx.check(
      ik.echo.startsWith(`04:00:00 IST · Sunday, 22 June 2025 · ${count} · window `) && vf.value === vighati && vf.scrollLeft === 0 && vf.overflow === 'ellipsis',
      `the iṣṭakāla is readable in full: the echo restates "${count}" ("${ik.echo.slice(0, 90)}…"); the left field holds "${vf.value}", shows its head (scrollLeft ${vf.scrollLeft}${vf.over ? ', longer than the field: ellipsis' : ''}, text-overflow ${vf.overflow})`,
    )
    // Ruling 13: an iṣṭakāla whose offset comes from the zone is a zone chart, so its zone is checked as the clock entry's.
    ctx.check(/zone used by nearby places/.test(ik.checks) && /zone used by nearby places/.test(clock.checks), `both entries check the zone: clock "${clock.checks}"; iṣṭakāla "${ik.checks}"`)
    await closeAndDelete(ctx, IK)
    await closeAndDelete(ctx, CLOCK)
  })

  // Ruling 13: an iṣṭakāla's offset is its zone's, so the zone is checked against the place as for a clock time: a
  // zone no place nearby keeps is flagged, and an Etc/GMT zone's POSIX sign is explained (item 4).
  await ctx.step('an iṣṭakāla checks its zone (Mumbai with Asia/Karachi, then Etc/GMT-5)', async () => {
    await noSheet(page)
    await newSheet(page)
    await page.locator('#bf-name').fill('E2E iṣṭakāla zone check')
    await pickPlace(page, 'Mumbai', 'Asia/Kolkata')
    const more = page.locator(SHEET).getByRole('button', { name: 'Coordinates, zone and clock' })
    if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click()
    await page.getByRole('radiogroup', { name: 'Clock the birth time was read in' }).getByRole('radio', { name: 'Iṣṭakāla' }).click()
    await page.locator('#bf-date').fill('2025-06-21')
    await page.locator('#bf-ghati').fill('54')
    // The vighaṭī field takes the line the chips leave: a count to 1e-4 vighaṭī (2.4 ms) shows whole. The longest of
    // 45.6, 45.65, … that the left field shows whole is reported; the row stays one line (the ORC-T9 step checks it).
    const fit = []
    for (const v of ['45.6', '45.65', '45.654', '45.6542', '45.65423', '45.654234', '45.6542347']) {
      await page.locator('#bf-vighati').fill(v)
      await page.locator('#bf-vighati').blur()
      if (await page.locator('#bf-vighati').evaluate((i) => i.scrollWidth <= i.clientWidth)) fit.push(v)
    }
    const vgBox = await page.locator('#bf-vighati').evaluate((i) => Math.round(i.closest('.bf-input').getBoundingClientRect().width * 10) / 10)
    ctx.check(fit.includes('45.6542'), `the vighaṭī field (${vgBox} px) shows whole: ${fit.join(', ')}`)
    await page.locator('#bf-vighati').fill('45.6542')
    await page.locator('#bf-tz').fill('Asia/Karachi')
    const flagged = await page
      .waitForFunction(() => /zone not used nearby/.test(document.querySelector('.view-birthform .checks')?.textContent ?? ''), null, { timeout: 15_000 })
      .then(() => true)
      .catch(() => false)
    const side = await textOf(page, SHEET)
    ctx.check(
      flagged && /No place within 150 km keeps Asia\/Karachi’s time: the nearest, Mumbai[^)]*\([^)]*\), uses Asia\/Kolkata\./.test(side),
      `an iṣṭakāla with a zone no place nearby keeps is flagged: checks "${await textOf(page, '.view-birthform .checks')}"; callout ${/No place within[^.]*\./.exec(side)?.[0] ?? 'absent'}`,
    )
    // Mumbai's mean time is 8 min 28 s behind Karachi's +05:00: the row keeps its `reference only` note, whole, on the
    // next line where the gap leaves no room for it (it dropped out of the one-line row before).
    await page.waitForFunction(() => !document.querySelector('.view-birthform .bf-side .side-sec.stale'), null, { timeout: 15_000 })
    const lmtKarachi = await page.evaluate(lmtRowAudit)
    ctx.check(
      lmtKarachi !== null && /^\+04:51:\d\d 8 min \d+ s behind \+05:00 · reference only$/.test(lmtKarachi.text) && lmtKarachi.ref && lmtKarachi.dot && lmtKarachi.allWhole && lmtKarachi.lines <= 2,
      `Mumbai on Asia/Karachi: the LMT row keeps its note: ${JSON.stringify(lmtKarachi)}`,
    )
    await ctx.shot('ishtakala-zone-mismatch')
    // The same state in dark at 1280 (the sheet keeps its width there; Cancel keeps the draft, so reopening brings it
    // back), with ORC-T9's seven-decimal count: the field's head and its ellipsis, the echo's full count, the LMT note.
    // Updated (shell, Port-C wave 3): the count is the one the ORC-T9 step derived from the engine's sunrise, not a
    // literal: 45.6542347 was it until the sunrise moved by 6 ms (now 45.6544828), and then fell a hair before 03:30:00.
    if (!orcT9) throw new Error('the ORC-T9 step derives the count this step enters; it did not run')
    const count = `${orcT9.ghati} ghaṭī ${String(Number(orcT9.vighati))} vighaṭī`
    const vp0 = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
    const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
    const reopen = async () => {
      await page.getByRole('button', { name: 'New chart' }).first().click()
      await page.locator(SHEET).waitFor()
      const open = page.locator(SHEET).getByRole('button', { name: 'Coordinates, zone and clock' })
      if ((await open.getAttribute('aria-expanded')) !== 'true') await open.click()
    }
    await page.locator(SHEET).locator('.bf-foot').getByRole('button', { name: /^Cancel/ }).click()
    await page.locator(SHEET).waitFor({ state: 'detached' })
    await ctx.setTheme('parchment-dark')
    await ctx.setWindow(1280, 900)
    await reopen()
    await page.locator('#bf-ghati').fill(String(orcT9.ghati))
    await page.locator('#bf-vighati').fill(orcT9.vighati)
    await page.locator('#bf-vighati').blur()
    await settled(page, /^03:30:00 UTC\+05:00 · /)
    const dark = await page.evaluate(() => {
      const r = document.querySelector('#bf-ghati')?.closest('.row2')
      const kids = r ? [...r.children].map((c) => c.getBoundingClientRect()) : []
      const i = document.querySelector('#bf-vighati')
      return {
        lines: new Set(kids.map((b) => Math.round(b.top))).size,
        inside: !!r && Math.max(...kids.map((b) => b.right)) <= r.getBoundingClientRect().right + 0.5,
        head: i?.scrollLeft === 0 && i.scrollWidth > i.clientWidth,
        echo: document.querySelector('#bf-time-echo')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      }
    })
    const lmtDark = await page.evaluate(lmtRowAudit)
    ctx.check(
      dark.lines === 1 && dark.inside && dark.head && dark.echo.startsWith(`03:30:00 UTC+05:00 · Sunday, 22 June 2025 · ${count} · `) && lmtDark?.ref && lmtDark.dot && lmtDark.allWhole,
      `1280, dark: the time row is one line (${dark.lines}, inside ${dark.inside}), the field shows the count's head (${dark.head}), the echo "${dark.echo.slice(0, 80)}…", the LMT row ${JSON.stringify(lmtDark)}`,
    )
    await ctx.shot('ishtakala-1280-dark')
    await page.locator(SHEET).locator('.bf-foot').getByRole('button', { name: /^Cancel/ }).click()
    await page.locator(SHEET).waitFor({ state: 'detached' })
    // Devanagari numerals (ruling W11; display §4.4: digits only, the unit stays Latin): the iṣṭakāla row's chips write
    // the Sensitivity head's figure (`±१५ min`; they read a Latin `±15 min` beside the head's `±१५ min window`), and the
    // row still holds the two fields and five chips on one line, none cut, at 1280 and 1440, in the light and dark
    // themes (as new-chart's time-row pass is; Cancel keeps the Karachi draft, so each theme reopens the same state).
    await setNumerals(ctx, 'devanagari')
    try {
      for (const theme of ['parchment-light', 'parchment-dark']) {
        const tone = theme === 'parchment-dark' ? 'dark' : 'light'
        await ctx.setTheme(theme)
        await reopen()
        for (const w of [1280, 1440]) {
          await ctx.setWindow(w, 900)
          await page.waitForFunction(() => /^±[०-९]+\u00a0min window/.test(document.querySelector('#bf-sens-h .h-note')?.textContent ?? '') && !document.querySelector('.view-birthform .side-sec.stale'), null, { timeout: 30_000 })
          const deva = await page.evaluate(() => {
            const r = document.querySelector('#bf-ghati')?.closest('.row2')
            if (!r) return null
            const kids = [...r.children].map((c) => c.getBoundingClientRect())
            const chips = [...r.querySelectorAll('.bf-seg .segmented label')]
            return {
              tops: kids.map((b) => Math.round(b.top)),
              inside: Math.max(...kids.map((b) => b.right)) <= r.getBoundingClientRect().right + 0.5,
              chips: chips.map((l) => l.textContent.trim()),
              heights: [...new Set(chips.map((l) => Math.round(l.getBoundingClientRect().height * 100) / 100))],
              latin: chips.filter((l) => /[0-9]/.test(`${l.textContent}${l.getAttribute('title') ?? ''}`)).map((l) => l.textContent.trim()),
              wrapped: chips.filter((l) => l.getClientRects().length !== 1 || l.scrollWidth > l.clientWidth + 0.5).map((l) => l.textContent.trim()),
              on: r.querySelector('.bf-seg .segmented label.on')?.textContent.trim() ?? '',
              head: document.querySelector('#bf-sens-h .h-note')?.textContent ?? '',
            }
          })
          ctx.check(
            deva !== null &&
              deva.chips.join(' ') === 'exact ±५\u00a0min ±१५\u00a0min ±३०\u00a0min ±६०\u00a0min' &&
              deva.latin.length === 0 &&
              deva.on !== '' &&
              deva.head.startsWith(`${deva.on} window`) &&
              new Set(deva.tops).size === 1 &&
              deva.inside &&
              deva.heights.join() === '28' &&
              deva.wrapped.length === 0,
            `${w}, ${tone}, Devanagari numerals: iṣṭakāla chips "${deva?.chips.map((c) => c.replace(/\u00a0/g, '⍽')).join(' | ')}" (⍽ a no-break space; Latin digits: ${deva?.latin.join(', ') || 'none'}), the chosen "${deva?.on}" = the Sensitivity head's "${deva?.head}"; fields and chips on one line (tops ${deva?.tops.join(', ')}, inside ${deva?.inside}), chips ${deva?.heights.join('/')} px high, cut or wrapped: ${deva?.wrapped.join(', ') || 'none'}`,
          )
          await ctx.shot(`ishtakala-deva-numerals-${w}-${tone}`)
        }
        await page.locator(SHEET).locator('.bf-foot').getByRole('button', { name: /^Cancel/ }).click()
        await page.locator(SHEET).waitFor({ state: 'detached' })
      }
    } finally {
      await noSheet(page)
      await setNumerals(ctx, 'latin')
    }
    await ctx.setTheme(theme0)
    await ctx.setWindow(vp0.w, vp0.h)
    await reopen()
    await page.locator('#bf-tz').fill('Etc/GMT-5')
    const noted = await page
      .waitForFunction(() => /Etc\/GMT-5 means UTC\+05:00 \(POSIX sign\); use Fixed offset for −05:00\./.test(document.querySelector('.view-birthform .bf-sheet')?.textContent ?? ''), null, { timeout: 15_000 })
      .then(() => true)
      .catch(() => false)
    ctx.check(noted, 'an iṣṭakāla read on Etc/GMT-5 explains the POSIX sign, as a clock time does')
    await page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true }).click()
    await page.locator(SHEET).locator('.bf-foot').getByRole('button', { name: /^Cancel/ }).click()
    await page.locator(SHEET).waitFor({ state: 'detached' })
  })

  await ctx.step('LMT-era fold: a changed longitude asks again (New York 1883-11-18 12:01)', async () => {
    await noSheet(page)
    await newSheet(page)
    await page.locator('#bf-name').fill(LMT)
    await pickPlace(page, 'New York', 'America/New_York')
    await page.locator('#bf-date').fill('1883-11-18')
    await page.locator('#bf-time').fill('12:01:00')
    await primary(page).click()
    const dlg = page.getByRole('dialog', { name: 'This local time occurred twice' })
    await dlg.waitFor()
    const first = (await dlg.locator('button.choice').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim())
    ctx.check(first.length === 2 && /earlier instant/.test(first[0]) && /later instant/.test(first[1]) && !first.some((t) => /saved choice/.test(t)), `LMT-era fold offers two readings: ${first.join(' | ')}`)
    ctx.check(await dlg.evaluate((d) => d.contains(document.activeElement) && !document.activeElement.matches('button')), 'no reading is focused (Return picks nothing by accident)')
    await dlg.locator('button.choice').first().click()
    await page.locator('.chart-header .chart-name', { hasText: LMT }).waitFor()
    const saved = (await library(page)).find((c) => c.name === LMT)
    ctx.check(saved && saved.offsetChoice !== null, `the chosen reading is saved with the chart (offsetChoice ${JSON.stringify(saved?.offsetChoice)})`)

    await page.getByRole('button', { name: 'Edit birth data' }).click()
    await page.locator(SHEET).waitFor()
    const more = page.locator(SHEET).getByRole('button', { name: 'Coordinates, zone and clock' })
    if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click()
    await page.locator('#bf-lon').fill('-74.5')
    await primary(page).click()
    await dlg.waitFor()
    const again = (await dlg.locator('button.choice').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim())
    const foot = (await page.locator(SHEET).locator('.foot-err').count()) ? await page.locator(SHEET).locator('.foot-err').innerText() : ''
    ctx.check(again.length === 2 && foot === '', `a changed longitude asks again instead of sending the old reading (${again.join(' | ')})`)
    ctx.check(again[0] !== first[0] && !again.some((t) => /saved choice/.test(t)), `the old LMT reading is no longer a candidate and is not offered as the saved choice (${first[0]} before)`)
    await ctx.shot('lmt-fold-asks-again')
    await page.keyboard.press('Escape')
    await dlg.waitFor({ state: 'detached' })
    ctx.check((await page.locator(SHEET).count()) === 1 && (await page.locator('#bf-lon').inputValue()) === '-74.5', 'Esc on the question returns to the sheet with the edit')
    await page.locator(SHEET).locator('.bf-foot').getByRole('button', { name: /^Cancel/ }).click()
    const ask = page.getByRole('dialog', { name: `Discard changes to ‘${LMT}’?` })
    await ask.waitFor()
    await ask.getByRole('button', { name: 'Discard', exact: true }).click()
    await page.locator(SHEET).waitFor({ state: 'detached' })
    const kept = (await library(page)).find((c) => c.name === LMT)
    ctx.check(kept && kept.lon === saved.lon && kept.jdUt === saved.jdUt, `the saved LMT chart is unchanged (lon ${kept?.lon})`)
    await closeAndDelete(ctx, LMT)
  })

  let original = null
  await ctx.step('ambiguous DST time (New York 2021-11-07 01:30)', async () => {
    await noSheet(page)
    await newSheet(page)
    await page.locator('#bf-name').fill(NAME)
    await pickPlace(page, 'New York', 'America/New_York')
    await page.locator('#bf-date').fill('2021-11-07')
    await page.locator('#bf-time').fill('01:30:00')
    const waits = await page
      .waitForFunction(() => /This clock time occurred twice here: the chart shows once you choose which on Create\./.test(document.querySelector('.view-birthform .bf-side')?.textContent ?? ''), null, { timeout: 15_000 })
      .then(() => true, () => false)
    ctx.check(waits, 'the live preview waits for the choice instead of picking a reading, and says which kind of clock change it is')
    const both = await instantRow(page)
    const fits = await page.evaluate(() => [...document.querySelectorAll('.view-birthform .resolved .ln .num')].every((n) => n.getClientRects().length === 1))
    ctx.check(
      both === '2021-11-07 05:30:00 UTC earlier instant | 2021-11-07 06:30:00 UTC later instant | you choose on Create' && fits,
      `the Resolved panel lists both readings, each on one line in the one format (${fits ? 'none wraps' : 'a reading wraps'}): "${both}"`,
    )
    const echo = await textOf(page, '#bf-time-echo')
    ctx.check(/occurred twice here: you choose which on Create/.test(echo), `time echo: "${echo}"`)
    await primary(page).click()
    const dlg = page.getByRole('dialog', { name: 'This local time occurred twice' })
    await dlg.waitFor()
    const choices = await dlg.locator('.choice-list button').allTextContents()
    ctx.check(choices.length === 2 && /−04:00|-04:00/.test(choices[0]) && /−05:00|-05:00/.test(choices[1]), `two offsets offered: ${choices.map((c) => c.replace(/\s+/g, ' ').trim()).join(' | ')}`)
    await ctx.shot('dst-ambiguous-prompt')
    await ctx.verifyNoDevStrings('DST ambiguous prompt')
    await ctx.verifyFonts('DST ambiguous prompt')
    await ctx.verifyHitTargets('DST ambiguous prompt')
    await dlg.locator('.choice-list button').nth(1).click()
    await tabs(page).getByRole('tab', { name: NAME, exact: true }).waitFor()
    await page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor()
    const meta = await page.locator('.chart-meta').textContent()
    ctx.check(/01:30:00/.test(meta ?? '') && /05:00/.test(meta ?? ''), `later instant chosen, header shows ${meta?.slice(0, 70)}`)
    await ctx.shot('dst-resolved-chart')
    original = (await library(page)).find((c) => c.name === NAME)
    // 01:30 EST = 06:30Z on 2021-11-07: JD 2459525.770833… (UTC; the engine's jdUt is UT1, DUT1 ≈ −0.1 s that day).
    ctx.check(original && Math.abs(original.jdUt - 2459525.7708333) < 2e-5 && original.offsetChoice?.offsetMinutes === -300, `the later reading is frozen into the saved chart (jdUt ${original?.jdUt}, offsetChoice ${JSON.stringify(original?.offsetChoice)})`)
  })

  await ctx.step('fold "later" kept through a rename (Update)', async () => {
    const before = await library(page)
    for (const [from, to] of [
      [NAME, `${NAME} renamed`],
      [`${NAME} renamed`, NAME],
    ]) {
      await page.getByRole('button', { name: 'Edit birth data' }).click()
      await page.locator(SHEET).waitFor()
      ctx.check((await primary(page).innerText()).startsWith('Update chart'), 'an edited saved chart offers Update chart')
      if (from === NAME) {
        // The saved choice still applies, so Update keeps it: the side shows that instant, not the two readings.
        await page.waitForFunction(() => /saved choice/.test(document.querySelector('.view-birthform .resolved')?.textContent ?? ''), null, { timeout: 15_000 })
        const row = await instantRow(page)
        const checks = await textOf(page, '.view-birthform .checks')
        const echo = await textOf(page, '#bf-time-echo')
        ctx.check(
          row === '2021-11-07 06:30:00 UTC | saved choice: the later instant' && /clock change: saved choice used/.test(checks) && !/choose/.test(checks) && /^01:30:00 EST · occurred twice here: the saved choice is kept/.test(echo),
          `the edit's Resolved panel shows the saved choice's instant: "${row}"; checks "${checks}"; echo "${echo}"`,
        )
      }
      await page.locator('#bf-name').fill(to)
      await primary(page).click()
      const rep = page.getByRole('dialog', { name: `Update ‘${from}’ or save a new chart?` })
      await rep.waitFor()
      const roles = await rep.evaluate((d) => ({
        focused: d.contains(document.activeElement) ? document.activeElement?.textContent?.trim() : null,
        primary: [...d.querySelectorAll('button.primary')].map((b) => b.textContent.trim()),
        order: [...d.querySelectorAll('.dialog-foot button')].map((b) => b.textContent.trim()),
      }))
      ctx.check(
        roles.focused === 'Save as new chart' && roles.primary.join() === 'Save as new chart' && roles.order.join(' | ') === `Cancel | Update ‘${from}’ | Save as new chart`,
        `renaming asks Update or Save as new (${from} -> ${to}): the filled primary ${roles.primary.join() || 'none'} has the focus (${roles.focused}), so Return does what it shows; buttons ${roles.order.join(' | ')}`,
      )
      if (from === NAME) await ctx.shot('edit-update-or-save-new')
      await rep.getByRole('button', { name: `Update ‘${from}’` }).click()
      // The whole name: `NAME` is in `${NAME} renamed`, so a substring wait for the way back returned at once, before
      // the Update was computed and saved (SCOPE C106: it is computed after the question), and the library read raced it.
      await page.waitForFunction((n) => document.querySelector('.chart-header .chart-name')?.textContent?.trim() === n, to, { timeout: 30_000 })
      ctx.check((await page.getByRole('dialog', { name: 'This local time occurred twice' }).count()) === 0, 'no resolution question: the saved choice still applies')
    }
    const after = await library(page)
    const same = after.find((c) => c.id === original.id)
    ctx.check(after.length === before.length && same && same.name === NAME && same.jdUt === original.jdUt && same.offsetChoice?.offsetMinutes === -300, `renamed and back under the same id, jdUt unchanged (${same?.jdUt})`)
  })

  await ctx.step('⌘N on an edited sheet asks before discarding', async () => {
    await page.getByRole('button', { name: 'Edit birth data' }).click()
    await page.locator(SHEET).waitFor()
    await page.locator('#bf-name').fill(`${NAME} (typed)`)
    await page.keyboard.press('Meta+N')
    const ask = page.getByRole('dialog', { name: `Discard changes to ‘${NAME}’?` })
    await ask.waitFor()
    ctx.check(await ask.evaluate((d) => d.contains(document.activeElement) && document.activeElement.textContent.trim() === 'Keep editing'), '⌘N asks "Discard changes to …?", Keep editing focused')
    await ctx.shot('edit-discard-ask')
    await ask.getByRole('button', { name: 'Keep editing' }).click()
    await ask.waitFor({ state: 'detached' })
    const back = await page
      .waitForFunction(() => document.activeElement?.id === 'bf-name', null, { timeout: 3_000 })
      .then(() => true)
      .catch(() => false)
    ctx.check(back && (await page.locator('#bf-name').inputValue()) === `${NAME} (typed)`, 'Keep editing keeps what was typed, the focus back in the name field')
    await page.keyboard.press('Escape')
    const asked = await ask.waitFor({ timeout: 3_000 }).then(() => true, () => false)
    ctx.check(asked && (await ask.evaluate((d) => d.contains(document.activeElement) && document.activeElement.textContent.trim() === 'Keep editing')), 'Esc on the edited sheet asks the same, Keep editing focused')
    await ask.getByRole('button', { name: 'Discard', exact: true }).click()
    await page.locator(SHEET).waitFor({ state: 'detached' })
    const saved = (await library(page)).find((c) => c.id === original.id)
    ctx.check(saved?.name === NAME, `Discard leaves the saved chart as it was (${saved?.name})`)
  })

  await ctx.step('Clear on an edited sheet asks first, and leaves the new-chart draft alone', async () => {
    // A new-chart draft, kept on close.
    await page.getByRole('button', { name: 'New chart' }).first().click()
    await page.locator(SHEET).waitFor()
    await page.locator('#bf-name').fill('E2E kept draft')
    await page.locator(SHEET).locator('.bf-foot').getByRole('button', { name: /^Cancel/ }).click()
    await page.locator(SHEET).waitFor({ state: 'detached' })
    // An edit with a change: Clear asks, as ⌘N, Cancel and Esc do.
    await page.getByRole('button', { name: 'Edit birth data' }).click()
    await page.locator(SHEET).waitFor()
    await page.locator('#bf-name').fill(`${NAME} (typed)`)
    await page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true }).click()
    const ask = page.getByRole('dialog', { name: `Discard changes to ‘${NAME}’?` })
    const asked = await ask
      .waitFor({ timeout: 3_000 })
      .then(() => true)
      .catch(() => false)
    ctx.check(asked, 'Clear on an edited sheet with changes asks "Discard changes to …?"')
    if (asked) await ask.getByRole('button', { name: 'Keep editing' }).click()
    ctx.check((await page.locator('#bf-name').inputValue()) === `${NAME} (typed)`, 'Keep editing keeps the typed name')
    // Unchanged, Clear opens the new-chart sheet at once, and the draft kept earlier is still there.
    await page.locator('#bf-name').fill(NAME)
    await page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true }).click()
    await page.locator(SHEET).locator('h2', { hasText: 'New chart' }).waitFor()
    const draft = await page.locator('#bf-name').inputValue()
    ctx.check(draft === 'E2E kept draft', `Clear on the edit opened a new chart sheet with the kept draft ("${draft}")`)
    // End the draft (a new chart's Clear) and close.
    await page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true }).click()
    await page.locator(SHEET).locator('.bf-foot').getByRole('button', { name: /^Cancel/ }).click()
    await page.locator(SHEET).waitFor({ state: 'detached' })
    const saved = (await library(page)).find((c) => c.id === original.id)
    ctx.check(saved?.name === NAME, `the edited chart is unchanged (${saved?.name})`)
  })

  await ctx.step('Edit -> new name and date -> Save as new chart', async () => {
    const before = await library(page)
    await page.getByRole('button', { name: 'Edit birth data' }).click()
    await page.locator(SHEET).waitFor()
    await page.locator('#bf-name').fill('E2E DST copy')
    await page.locator('#bf-date').fill('2021-11-08')
    await primary(page).click()
    const rep = page.getByRole('dialog', { name: `Update ‘${NAME}’ or save a new chart?` })
    await rep.waitFor()
    const why = (await rep.innerText()).replace(/\s+/g, ' ')
    ctx.check(/name/.test(why) && /birth date/.test(why), `the question names what changed: "${why.slice(0, 160)}"`)
    await rep.getByRole('button', { name: 'Save as new chart' }).click()
    await page.locator('.chart-header .chart-name', { hasText: 'E2E DST copy' }).waitFor()
    const after = await library(page)
    const orig = after.find((c) => c.id === original.id)
    const copy = after.find((c) => c.name === 'E2E DST copy')
    ctx.check(after.length === before.length + 1 && copy && copy.id !== original.id, `Save as new adds a chart (${before.length} -> ${after.length})`)
    ctx.check(orig && orig.name === NAME && orig.date === '2021-11-07' && orig.jdUt === original.jdUt, `the edited chart "${NAME}" (2021-11-07) is unchanged`)
    // Back to the shell step's tabs: the copy goes, the DST chart shows.
    await closeAndDelete(ctx, 'E2E DST copy')
    if (!(await tabs(page).getByRole('tab', { name: NAME, exact: true }).count())) {
      await page.locator('.view-library .chart-list .chart-item', { hasText: NAME }).click()
    } else {
      await tabs(page).getByRole('tab', { name: NAME, exact: true }).click()
    }
    await page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor()
  })

  await ctx.step('nonexistent DST time (New York 2021-03-14 02:30)', async () => {
    await page.getByRole('button', { name: 'Edit birth data' }).click()
    await page.locator('#bf-date').fill('2021-03-14')
    await page.locator('#bf-time').fill('02:30:00')
    await primary(page).click()
    const dlg = page.getByRole('dialog', { name: 'This local time did not exist' })
    await dlg.waitFor()
    // Spring forward in New York: the clock went from EST (UTC−05:00, the old offset) to EDT (UTC−04:00, the new one).
    // 02:30 read on the old offset is 07:30Z, on the new offset 06:30Z.
    const choices = (await dlg.locator('button.choice').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim())
    const oldChoice = choices.find((t) => t.startsWith('UTC−05:00'))
    const newChoice = choices.find((t) => t.startsWith('UTC−04:00'))
    ctx.check(
      choices.length === 2 &&
        /= 2021-03-14 07:30:00 UTC \(old offset, before the jump\)$/.test(oldChoice ?? '') &&
        /= 2021-03-14 06:30:00 UTC \(new offset, after the jump\)$/.test(newChoice ?? ''),
      `gap offsets labelled correctly: ${choices.join(' | ')}`,
    )
    // The chart's saved reading (UTC−05:00, the later instant of the 2021-11-07 fold) was chosen for another date: it
    // says nothing about which side of this jump 02:30 was read on. An earlier version labelled it "saved choice" here
    // and focused it, so Return applied a choice the user never made for this date (item 16): no reading is labelled,
    // and the dialog itself has the focus, as for any first question.
    ctx.check(
      !choices.some((t) => /saved choice/.test(t)) && (await dlg.evaluate((d) => d.contains(document.activeElement) && !document.activeElement.matches('button'))),
      'no reading is labelled "saved choice" or focused: the choice was for another date',
    )
    const gapText = (await dlg.innerText()).replace(/\s+/g, ' ')
    ctx.check(/from 2021-03-14 02:00:00 to 2021-03-14 03:00:00/.test(gapText), 'gap dialog names the clock jump 02:00:00 to 03:00:00')
    await ctx.shot('dst-gap-prompt')
    await ctx.verifyNoDevStrings('DST gap prompt')
    await ctx.verifyFonts('DST gap prompt')
    await ctx.verifyHitTargets('DST gap prompt')
    await page.keyboard.press('Escape')
    await dlg.waitFor({ state: 'detached' })
    await page.locator(SHEET).locator('.bf-foot').getByRole('button', { name: /^Cancel/ }).click()
    const ask = page.getByRole('dialog', { name: `Discard changes to ‘${NAME}’?` })
    await ask.waitFor()
    await ask.getByRole('button', { name: 'Discard', exact: true }).click()
    await page.locator(SHEET).waitFor({ state: 'detached' })
    const meta = await page.locator('.chart-meta').textContent()
    ctx.check(/2021-11-07/.test(meta ?? '') && /01:30:00/.test(meta ?? ''), `Cancel and Discard leave the chart as it was (${meta?.slice(0, 60)})`)
  })

  // SCOPE C164 (detail-QA r2-2): with the time unknown the Resolved panel printed the working moment's offset (noon's)
  // and its LMT gap as known, `UTC−05:00 · EST` on a date that began on EDT. Each date is read in Latin numerals, then
  // in Devanagari (display §4.4; detail-QA r3: the Varies mark's title kept Latin digits beside the rows' Devanagari
  // ones). The sheet is left by Clear and Cancel, so the DST chart's tab shows again for the shell step.
  await ctx.step('an unknown birth time on a date the clocks change: the Zone and LMT rows give both clocks (C164)', async () => {
    /** Each of `C164_DAYS` entered and checked, its figures expected through `fig` (`numerals` names them). */
    const readDays = async (numerals, fig) => {
      for (const c of C164_DAYS) {
        await page.locator('#bf-date').fill(c.date)
        // the reading of this date: nothing stale, the rows drawn, the mark as this date should have it, the Zone row's
        // first clock this date's (a wrong state times out here, and the check below says what it found)
        await page
          .waitForFunction(
            ({ marked, want }) => {
              const side = document.querySelector('.view-birthform .bf-side')
              const zone = [...(side?.querySelectorAll('.resolved dt') ?? [])].find((d) => d.textContent === 'Zone')?.nextElementSibling
              return (
                !!zone &&
                !side.querySelector('.side-sec.stale') &&
                !!zone.querySelector('.vy') === marked &&
                (zone.querySelector(':scope > .t3')?.textContent ?? '').includes(want) &&
                /^Birth time unknown/.test(document.getElementById('bf-time-echo')?.textContent ?? '')
              )
            },
            { marked: c.clocks !== null, want: fig(c.clocks ? c.clocks[0] : c.plain) },
            { timeout: 20_000 },
          )
          .catch(() => undefined)
        const r = await page.evaluate(clockRowsAudit)
        const faults = clockRowsFaults(r, c, fig)
        ctx.check(
          faults.length === 0,
          `${c.date}, time unknown, ${numerals} numerals: ${c.clocks ? `the Zone row gives ${c.clocks.join(' → ')} under the Varies mark, titled with the ${c.length} day; the LMT row ${c.gaps.join(' → ')}; the echo says the clocks change` : `one offset, plain (${c.plain}; ${c.gap})`}, each figure in ${numerals} numerals (Zone “${r.tz} ${r.off}”, heard “${r.heard}”; title “${r.mark?.title ?? ''}”; LMT “${r.lmt}”; echo “${r.echo}”)${faults.length ? `; wrong: ${faults.join('; ')}` : ''}`,
        )
        const tag = numerals === 'Latin' ? '' : `-${numerals.toLowerCase()}`
        await ctx.shot(`dst-unknown-time-${c.date}${tag}`, page.locator('.view-birthform .bf-side'))
        if (c.date === '2021-11-07') await ctx.shot(`dst-unknown-time-2021-11-07${tag}-sheet`)
      }
    }
    await noSheet(page)
    await newSheet(page)
    await page.locator('#bf-name').fill('E2E unknown time, clock change')
    await pickPlace(page, 'New York', 'America/New_York')
    await page.locator('#bf-time').fill('01:30')
    await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: 'unknown', exact: true }).click()
    await readDays('Latin', (t) => t)
    // Cancel keeps the draft, so New chart reopens it under the new numerals
    await page.locator(SHEET).locator('.bf-foot').getByRole('button', { name: /^Cancel/ }).click()
    await page.locator(SHEET).waitFor({ state: 'detached' })
    await setNumerals(ctx, 'devanagari')
    try {
      await page.getByRole('button', { name: 'New chart' }).first().click()
      await page.locator(SHEET).waitFor()
      await readDays('Devanagari', deva)
      await page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true }).click()
      await page.locator(SHEET).locator('.bf-foot').getByRole('button', { name: /^Cancel/ }).click()
      await page.locator(SHEET).waitFor({ state: 'detached' })
    } finally {
      await noSheet(page)
      await setNumerals(ctx, 'latin')
    }
  })

  // SCOPE C170 (detail-QA r3): with the time unknown the header's Born line printed the working moment's offset as a
  // field of its own, titled with the zone id (`working 12:00 EST · UTC−05:00`), so on 2021-11-07, a day that began on
  // EDT, it read as the chart's one offset beside the intake's two. Each of C164's dates is saved with the time unknown
  // and its line read in Latin numerals, then in Devanagari; the offset is the engine's for the working moment. Home's
  // library row of each printed the same offset as a field of its own under `time?` (`Sun · UTC−05:00`, titled with the
  // zone id), with no clock for it to belong to: it states none (U7), beside two known times that keep theirs. The
  // charts are closed and deleted, and the DST chart's tab shows again for the shell step.
  await ctx.step('an unknown birth time: the header gives the working moment’s offset inside its span, Home’s row none (C170)', async () => {
    const made = []
    let control = false
    try {
      for (const c of C170_DAYS) {
        await noSheet(page)
        await newSheet(page)
        await page.locator('#bf-name').fill(c.name)
        await pickPlace(page, 'New York', 'America/New_York')
        await page.locator('#bf-date').fill(c.date)
        await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: 'unknown', exact: true }).click()
        await primary(page).click()
        await page.locator('.chart-header .chart-name', { hasText: c.name }).waitFor()
        made.push(c.name)
      }
      // the engine's working offset of each saved input (`ChartResult.time`, unknown-time §4.2)
      const offsets = await page.evaluate(async (names) => {
        const calc = (await window.jyotish.getSettings()).value.calc
        const out = {}
        for (const s of (await window.jyotish.listCharts()).value.filter((x) => names.includes(x.name))) {
          const r = await window.jyotish.computeChart({ input: (await window.jyotish.loadChart(s.id)).value.input, settings: calc, opts: { sensitivity: false } })
          out[s.name] = r.ok ? r.value.time.offsetMinutes : null
        }
        return out
      }, made)
      // the known time beside them, then Home's rows, read once every row's chart has come
      await noSheet(page)
      await newSheet(page)
      await page.locator('#bf-name').fill(C170_KNOWN.name)
      await pickPlace(page, 'New York', 'America/New_York')
      await page.locator('#bf-date').fill(C170_KNOWN.date)
      await page.locator('#bf-time').fill(C170_KNOWN.time)
      await settled(page, /^12:00:00 EST/)
      await primary(page).click()
      await page.locator('.chart-header .chart-name', { hasText: C170_KNOWN.name }).waitFor()
      control = true
      await ctx.home()
      const rows = [
        ...C170_DAYS.map((c) => ({ name: c.name, date: c.date, weekday: c.weekday, clock: null })),
        { name: NAME, date: '2021-11-07', weekday: 'Sun', clock: '01:30' },
        { name: C170_KNOWN.name, date: C170_KNOWN.date, weekday: C170_KNOWN.weekday, clock: '12:00' },
      ]
      let home = []
      for (let i = 0; i < 60; i += 1) {
        home = await page.evaluate(homeBornRows, rows.map((r) => r.name))
        if (home.every((h) => h.came)) break
        await page.waitForTimeout(250)
      }
      await ctx.shot('dst-unknown-time-home-rows', page.locator('.view-library .chart-list'))
      for (const [i, r] of rows.entries()) {
        const h = home[i]
        const want = r.clock
          ? {
              date: `${r.date} ${r.clock}`,
              line: `${r.weekday} · UTC−05:00`,
              title: `${WEEKDAY[r.weekday]} · UTC−05:00 (America/New_York)`,
              fields: [{ text: 'UTC−05:00', title: 'America/New_York' }],
            }
          : { date: `${r.date} time?`, line: r.weekday, title: `${WEEKDAY[r.weekday]} · America/New_York`, fields: [] }
        ctx.check(
          h.came && h.date === want.date && h.line === want.line && h.title === want.title && JSON.stringify(h.fields) === JSON.stringify(want.fields),
          r.clock
            ? `Home's row of ${r.date} ${r.clock} EST (a known time) keeps its offset: “${want.date}” over “${want.line}”, titled “${want.title}”, the offset titled with the zone id (read “${h.date}” over “${h.line}”, titled “${h.title}”; ${h.fields?.map((x) => `“${x.text}” titled “${x.title}”`).join('; ')})`
            : `Home's row of ${r.date}, time unknown, states no offset: “${want.date}” over “${want.line}”, titled “${want.title}”, no part titled (read “${h.date}” over “${h.line}”, titled “${h.title}”; ${h.fields?.map((x) => `“${x.text}” titled “${x.title}”`).join('; ') || 'no part titled'})`,
        )
      }
      for (const [numerals, fig] of [
        ['Latin', (t) => t],
        ['Devanagari', deva],
      ]) {
        if (numerals === 'Devanagari') await setNumerals(ctx, 'devanagari')
        for (const c of C170_DAYS) {
          await tabs(page).getByRole('tab', { name: `${c.name}, birth time unknown`, exact: true }).click()
          // the chart shown, its Born line in these numerals (a wrong state times out here, and the check says what it found)
          await page
            .waitForFunction(
              ({ name, digit }) =>
                [...document.querySelectorAll('.chart-header')].some(
                  (h) => h.getClientRects().length > 0 && h.querySelector('.chart-name')?.textContent === name && new RegExp(digit).test(h.parentElement?.querySelector('.id-meta dd')?.textContent ?? ''),
                ),
              { name: c.name, digit: numerals === 'Latin' ? '[0-9]' : '[०-९]' },
              { timeout: 15_000 },
            )
            .catch(() => undefined)
          const r = await page.evaluate(bornAudit)
          const want = fig(`${c.weekday} ${c.date} · time unknown · working 12:00 ${c.abbr} (${c.offset})`)
          const title = fig(`The birth time is unknown: the chart is computed for local noon, 12:00:00 ${c.abbr}, as a working assumption.`)
          const engine = offsets[c.name]
          ctx.check(
            r !== null &&
              r.name === c.name &&
              r.born === want &&
              r.titled.length === 1 &&
              r.titled[0].text === fig(`working 12:00 ${c.abbr} (${c.offset})`) &&
              r.titled[0].title === title &&
              engine === c.minutes,
            `${c.date}, time unknown, ${numerals} numerals: Born reads “${want}”, the offset inside the working span under its title and no field of its own, the engine's working offset ${c.minutes} min (read “${r?.born}”, ${r?.form} row; titled: ${r?.titled.map((x) => `“${x.text}” “${x.title}”`).join('; ')}; the engine's ${engine} min)`,
          )
          await ctx.shot(`dst-unknown-time-born-${c.date}${numerals === 'Latin' ? '' : '-devanagari'}`, page.locator('.chart-header').filter({ hasText: c.name }))
        }
      }
    } finally {
      await setNumerals(ctx, 'latin')
      for (const name of made) await closeAndDelete(ctx, name, `${name}, birth time unknown`)
      if (control) await closeAndDelete(ctx, C170_KNOWN.name)
      await tabs(page).getByRole('tab', { name: NAME, exact: true }).click()
      await page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor()
    }
  })
}
