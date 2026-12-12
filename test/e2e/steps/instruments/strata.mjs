/**
 * T1-04 Varga Strata (S9; docs/spec/redesign/IN-strata.md; INSTRUMENTS-PORT §6.1): the Vargas view's third layout, on
 * charts made through the intake sheet (the reference Chennai chart, the same date with the time unknown, the Tromsø
 * chart). Grid stays the default (T-TRAD, the inspector the companion that stays on screen, the Viṃśopaka bala table
 * unchanged under it); Strata by the segment, the palette and ⇧S; T-EQ with the Matrix (every sign, same-sign ring,
 * arrow where the sign holds, lord and score, the node rows' too; on the reference, unknown-time and Tromsø charts) and
 * with the Viṃśopaka bala table (one set per tab, either control); T-COUNT; T-LINK with the table's graha buttons; the
 * inspector's section; the cell keys, Enter's enlarged chart and `v` with a varga's number; the set and the cell cursor
 * kept per tab (R-Q); the unknown time (R-K; the grade plain where it holds); S09-A1 (the Matrix loaded and waived);
 * then the kit's audits, Copy as text, T-IDLE, T-PERF, the cold view switch; Increase Contrast (the High contrast
 * themes and the OS setting); the Devanagari labels a column cannot hold, counted and named; and state coverage.
 */
import { auditInstrument, copyEqualsSpoken, countMarks, devStrings, eqCompanion, idle, linkBothWays, matrixWaiver, noNoonValues, perf, registry, settled, stateCoverage, traditionManifest, viewSwitch } from '../../lib/instruments.mjs'

export const ID = 'strata'
export const CARD = `[data-inst="${ID}"]`
// the showing tab's Vargas view (a view switched away stays in the DOM, hidden by its Activity)
export const VIEW = '.tab-panel:not([style*="none"]) .view-vargas.vg-root'
const SVG = `${VIEW} ${CARD} svg.inst-svg`
const TABLE = `${VIEW} .vg-vim .vg-vtable`
const INSPECTOR = 'aside.inspector'
const SHEET = '.view-birthform .bf-sheet'
export const REF = 'E2E Strata Chennai 1987'
export const UNKNOWN = 'E2E Strata Chennai, time unknown'
export const POLAR = 'E2E Strata Tromso 1995'
const SCHEMES = [
  ['Ṣaḍ', 'shadvarga'],
  ['Sapta', 'saptavarga'],
  ['Daśa', 'dasavarga'],
  ['Ṣoḍaśa', 'shodasavarga'],
]
/** Each set's full name, as the Viṃśopaka bala table's control and the inspector's section write it. */
const SET_NAMES = { shadvarga: 'Ṣaḍvarga', saptavarga: 'Saptavarga', dasavarga: 'Daśavarga', shodasavarga: 'Ṣoḍaśavarga' }
/** The card's set control and the table's (both `Varga set`, one value per tab: IN-strata §7). */
const CARD_SET = `${VIEW} ${CARD} [role="radiogroup"][aria-label="Varga set"]`
const TABLE_SET = `${VIEW} .vg-vim [role="radiogroup"][aria-label="Varga set"]`
/** The English sign names the Matrix's cell names use (model/names `signEnglish`), by sign index. */
const SIGNS_EN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
/** A graha's English word (vargaView `pointWord`), as the Matrix's row heads and the cell names say it. */
const WORD = { Su: 'Sun', Mo: 'Moon', Ma: 'Mars', Me: 'Mercury', Ju: 'Jupiter', Ve: 'Venus', Sa: 'Saturn', Ra: 'Rāhu', Ke: 'Ketu' }
const NO_PROBE = 'the strata have no probe: their cells are their targets (IN-strata §7)'

/** A chart through the intake sheet: name, date, time (none when unknown), place and its zone. */
export async function newChart(ctx, o) {
  const page = ctx.page
  await page.getByRole('button', { name: 'New chart' }).first().click()
  await page.locator(SHEET).waitFor()
  const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
  if (await clear.count()) await clear.click()
  await page.locator('#bf-name').fill(o.name)
  await page.locator('#bf-date').fill(o.date)
  if (o.time) await page.locator('#bf-time').fill(o.time)
  const place = page.locator('#bf-place-input')
  await place.click()
  await place.pressSequentially(o.place, { delay: 30 })
  const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: o.tz }).first()
  await opt.waitFor()
  await opt.click()
  if (!o.time) await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: 'unknown', exact: true }).click()
  await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
  await page.locator('.chart-header .chart-name', { hasText: o.name }).waitFor({ timeout: 30_000 })
}

/** The chart tab of a name. */
export const chartTab = (ctx, name) => ctx.page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first()

/** The Vargas view's layout segment checked now. */
async function layoutNow(ctx) {
  const g = ctx.page.getByRole('radiogroup', { name: 'Vargas view' })
  for (const name of ['Grid', 'Matrix', 'Strata']) if (await g.getByRole('radio', { name, exact: true }).isChecked()) return name
  return null
}

/** The Vargas view's layout by its segment. */
async function pickLayout(ctx, name) {
  await ctx.page.getByRole('radiogroup', { name: 'Vargas view' }).getByRole('radio', { name, exact: true }).click()
}

/** The chart tab of a name (or the showing one), then its Vargas view in the strata, audited. */
export async function toStrata(ctx, name = null) {
  const page = ctx.page
  if (name) {
    await chartTab(ctx, name).click()
    await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
  }
  await ctx.openTab('Vargas')
  await page.locator(VIEW).waitFor()
  if ((await layoutNow(ctx)) !== 'Strata') await pickLayout(ctx, 'Strata')
  await page.locator(`${VIEW} ${CARD}`).waitFor()
  await settled(ctx, ID)
}

/** A set by the card's control (`Ṣaḍ` … `Ṣoḍaśa`), the drawing settled after its MORPH. */
export async function pickScheme(ctx, short) {
  const page = ctx.page
  await page.locator(`${VIEW} ${CARD}`).getByRole('radiogroup', { name: 'Varga set' }).getByRole('radio', { name: short, exact: true }).click()
  await page.waitForFunction(([sel, s]) => document.querySelector(`${sel} label.on`)?.textContent === s, [CARD_SET, short])
  await page.waitForTimeout(400)
  await settled(ctx, ID)
}

/** The set each control shows checked: the card's short name and the table's full name. */
const setsNow = (ctx) => ctx.page.evaluate(([c, t]) => [document.querySelector(`${c} label.on`)?.textContent ?? null, document.querySelector(`${t} label.on`)?.textContent ?? null], [CARD_SET, TABLE_SET])

/** The inspector docked, or hidden with `on` false (the vargas step leaves it hidden for its comparison shots). */
async function showInspector(ctx, on = true) {
  const page = ctx.page
  if ((await page.locator(`${INSPECTOR}:visible`).count()) > 0 === on) return
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await page.keyboard.press('Alt+Meta+KeyI')
  await page.locator(INSPECTOR).first().waitFor({ state: on ? 'visible' : 'hidden' })
}

/** The engine's Viṃśopaka tables, varga signs and lords, and open keys for a saved chart under the settings in force. */
async function engine(ctx, name) {
  return ctx.page.evaluate(async (n) => {
    const api = window.jyotish
    const s = (await api.listCharts()).value.find((c) => c.name === n)
    const file = (await api.loadChart(s.id)).value
    const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc })
    if (!r.ok) return null
    const signs = {}
    const lords = {}
    for (const [k, c] of Object.entries(r.value.vargas.charts))
      for (const [p, pos] of Object.entries(c.positions)) {
        signs[`${p}:${k}`] = pos.sign
        if (pos.lord) lords[`${p}:${k}`] = pos.lord
      }
    return { vimshopaka: r.value.vargas.vimshopaka, signs, lords, indeterminate: r.value.indeterminate ?? [], d2Method: r.value.vargas.charts.D2?.method ?? null, horaSpecial: (await api.getSettings()).value.calc.vargas.vimshopaka.horaSpecial }
  }, name)
}

/** The engine's score as the app writes it: truncated to 2 decimals, never rounded up (vargaView `truncFixed`). */
const trunc2 = (x) => {
  const t = Math.trunc(x * 100 + (x >= 0 ? 1e-9 : -1e-9)) / 100
  return t.toFixed(2)
}

/**
 * The drawing as read from the page: each cell (its hit), each label and glyph label (its sign, `data-same`, and its
 * drawn ring: solid or dotted), each arrow (an open one too) and lord, each score block and grade, marks.
 */
function readStrata(svg) {
  const el = document.querySelector(svg)
  if (!el) return null
  const cells = [...el.querySelectorAll('rect.inst-hit[data-hit]')].map((h) => ({ key: h.dataset.hit, graha: h.dataset.graha, varga: h.dataset.varga, sign: Number(h.dataset.sign), name: h.getAttribute('aria-label') ?? '' }))
  const rings = {}
  for (const r of el.querySelectorAll('rect.st-ol[data-graha][data-varga]')) rings[`${r.dataset.graha}:${r.dataset.varga}`] = r.classList.contains('st-olv') ? 'dotted' : 'solid'
  const labels = {}
  for (const t of el.querySelectorAll('text.st-lab[data-graha][data-varga]')) {
    const k = `${t.dataset.graha}:${t.dataset.varga}`
    labels[k] = { text: t.firstChild?.nodeValue ?? '', sign: Number(t.dataset.sign), same: t.dataset.same === '1', ring: rings[k] ?? null }
  }
  const arrows = {}
  for (const a of el.querySelectorAll('path.st-ar[data-graha][data-varga]')) arrows[`${a.dataset.graha}:${a.dataset.varga}`] = a.dataset.dir
  const lords = {}
  for (const t of el.querySelectorAll('text.st-lord[data-graha][data-varga]')) lords[`${t.dataset.graha}:${t.dataset.varga}`] = t.firstChild?.nodeValue ?? ''
  const scores = {}
  for (const t of el.querySelectorAll('text.st-sc[data-graha]')) scores[t.dataset.graha] = t.firstChild?.nodeValue ?? ''
  const grades = {}
  for (const t of [...el.querySelectorAll('text.st-gr[data-graha]')].sort((a, b) => a.getBBox().y - b.getBBox().y)) grades[t.dataset.graha] = [grades[t.dataset.graha], t.firstChild?.nodeValue ?? ''].filter(Boolean).join(' ')
  const bands = {}
  for (const t of el.querySelectorAll('text.st-bd[data-graha]')) bands[t.dataset.graha] = t.firstChild?.nodeValue ?? ''
  const open = [...el.querySelectorAll('text.st-und[data-graha]')].map((t) => t.dataset.graha)
  const keys = [...el.querySelectorAll('text.st-hk')].map((t) => t.firstChild?.nodeValue ?? '')
  return {
    cells,
    labels,
    arrows,
    lords,
    scores,
    grades,
    bandTexts: bands,
    open,
    keys,
    fills: el.querySelectorAll('path.st-f').length,
    levels: el.querySelectorAll('path.st-lvl').length,
    bands: el.querySelectorAll('rect.st-cau').length,
    tabStop: el.querySelector('[data-hit][tabindex="0"]')?.getAttribute('data-hit') ?? null,
  }
}

/**
 * The Matrix as read from the page: each cell's sign (its English name), same-sign mark (its ring, solid or dotted:
 * `.same`, `.ovar`), drawn sign and arrow, each score.
 */
function readMatrix(view) {
  const t = document.querySelector(`${view} table.vmatrix`)
  if (!t) return null
  const cells = {}
  const scores = {}
  for (const tr of t.querySelectorAll('tbody tr')) {
    const word = tr.querySelector('th .visually-hidden')?.textContent?.trim() ?? ''
    for (const td of tr.querySelectorAll('td.vm-c[data-varga]')) {
      const label = td.getAttribute('aria-label') ?? ''
      const after = label.slice(label.indexOf(': ') + 2)
      const arrow = td.querySelector('.vm-arrow')
      cells[`${word}:${td.dataset.varga}`] = {
        english: after.split(',')[0].trim(),
        same: /same sign as D1/.test(label),
        ring: td.classList.contains('ovar') ? 'dotted' : td.classList.contains('same') ? 'solid' : null,
        text: td.querySelector('.vm-s')?.textContent ?? '',
        arrow: arrow ? (arrow.classList.contains('up') ? 'up' : 'down') : null,
      }
    }
    const vim = tr.querySelector('td.vm-vim')
    if (vim) scores[word] = (vim.querySelector('.vg-varies')?.firstChild?.nodeValue ?? vim.textContent ?? '').trim()
  }
  return { cells, scores }
}

/** T-EQ with the Viṃśopaka bala table (the tab's one set): each graha's score and grade as both write them. */
const strataScores = (svg) => {
  const el = document.querySelector(svg)
  const out = {}
  for (const t of el?.querySelectorAll('text.st-sc[data-graha]') ?? []) out[`${t.dataset.graha} score`] = t.firstChild?.nodeValue ?? ''
  for (const t of el?.querySelectorAll('text.st-und[data-graha]') ?? []) out[`${t.dataset.graha} score`] = 'undetermined'
  for (const t of [...(el?.querySelectorAll('text.st-gr[data-graha]') ?? [])].sort((a, b) => a.getBBox().y - b.getBBox().y)) out[`${t.dataset.graha} grade`] = [out[`${t.dataset.graha} grade`], t.firstChild?.nodeValue ?? ''].filter(Boolean).join(' ')
  return out
}
const tableScores = (table) => {
  const out = {}
  for (const tr of document.querySelectorAll(`${table} > tbody > tr:not(.vg-detail)`)) {
    const g = tr.querySelector('button.vg-gsel')?.getAttribute('data-graha')
    const td = tr.querySelector('td.num')
    if (g && td) out[`${g} score`] = (td.querySelector('.vg-varies, .vy')?.firstChild?.nodeValue ?? td.textContent ?? '').trim()
    // the Grade column: the third cell (after the score and its bar)
    const grade = tr.querySelectorAll('td')[2]
    if (g && grade) out[`${g} grade`] = (grade.textContent ?? '').replace(/\s+/g, ' ').trim()
  }
  return out
}

/** Whether the engine's keys leave a varga sign open (vargaView `signVaries`): the sign-only key (or, from an engine that lists none, the sign-and-part key), D1's key. */
function signOpen(vr, varga, p) {
  const signKeyed = [...vr].some((k) => /^vargas\.D\d+\.[A-Za-z]+\.sign$/.test(k))
  return varga === 'D1' ? vr.has(`vargas.D1.${p}`) : vr.has(signKeyed ? `vargas.${varga}.${p}.sign` : `vargas.${varga}.${p}`)
}

/**
 * Whether the engine's keys leave a column's viśva open (IN-strata §4): its sign open, the dignity key, or under
 * horaSpecial with a D2 method other than Parāśara's the D2 part key (under Parāśara's the D2 sign is the horā).
 */
function openByKeys(vr, eng, varga, p) {
  const hora = eng.horaSpecial && eng.d2Method !== 'parashara'
  return signOpen(vr, varga, p) || vr.has(`vargas.${varga}.${p}.dignity`) || (hora && varga === 'D2' && vr.has(`vargas.D2.${p}`))
}

/**
 * T-EQ with the Matrix on a chart (the Ṣoḍaśavarga, the Matrix's columns; IN-strata §3): every cell's sign and
 * same-sign mark; every drawn sign's text and ring (the nodes' rows too); every arrow the Matrix draws for a scored
 * graha whose sign holds, in its direction (the lord columns' too, beside the lord); every lord the engine's (Parāśara's
 * D2 and the D30), named in its cell; every score the engine does not leave open. Leaves the strata showing.
 */
async function teqMatrix(ctx, name) {
  const page = ctx.page
  await toStrata(ctx, name)
  await pickScheme(ctx, 'Ṣoḍaśa')
  const e = await engine(ctx, name)
  const vr = new Set(e.indeterminate)
  const strata = await page.evaluate(readStrata, SVG)
  await pickLayout(ctx, 'Matrix')
  await page.locator(`${VIEW} table.vmatrix`).waitFor()
  const matrix = await page.evaluate(readMatrix, VIEW)
  await toStrata(ctx, null)
  const bad = []
  for (const c of strata.cells) {
    const m = matrix.cells[`${WORD[c.graha]}:${c.varga}`]
    if (!m) bad.push(`${c.key}: no Matrix cell`)
    else {
      if (SIGNS_EN[c.sign] !== m.english) bad.push(`${c.key}: ${SIGNS_EN[c.sign]} vs ${m.english}`)
      if (/same sign as D1/.test(c.name) !== m.same) bad.push(`${c.key}: same sign as D1 ${!m.same} vs ${m.same}`)
    }
  }
  // every drawn sign, the nodes' rows too: its text, its same-sign mark and its ring (solid, dotted or none)
  let rings = 0
  for (const [k, l] of Object.entries(strata.labels)) {
    const [g, v] = k.split(':')
    const m = matrix.cells[`${WORD[g]}:${v}`]
    if (!m || m.text !== l.text) bad.push(`${k}: label “${l.text}” vs the Matrix's “${m?.text}”`)
    else {
      if (l.same !== m.same) bad.push(`${k}: same sign as D1 ${l.same} vs the Matrix's ${m.same}`)
      if (l.ring !== m.ring) bad.push(`${k}: ring ${l.ring} vs the Matrix's ${m.ring}`)
      if (l.ring) rings++
    }
  }
  // every arrow where the sign holds, and every lord: the engine's, named in the cell
  let arrows = 0
  let lords = 0
  for (const c of strata.cells) {
    const held = !signOpen(vr, c.varga, c.graha)
    const m = matrix.cells[`${WORD[c.graha]}:${c.varga}`]
    const want = held ? (m?.arrow ?? null) : null
    const a = strata.arrows[c.key] ?? null
    if (want !== a) bad.push(`${c.key}: arrow ${a} vs the Matrix's ${m?.arrow ?? null}${held ? '' : ' (its sign open)'}`)
    if (a && !c.name.includes(a === 'up' ? ', exalted' : ', debilitated')) bad.push(`${c.key}: its name “${c.name}” lacks the arrow`)
    if (a) arrows++
    const lordCol = c.varga === 'D30' || (c.varga === 'D2' && e.d2Method === 'parashara')
    const lord = lordCol && held ? (e.lords[c.key] ?? null) : null
    const drawn = strata.lords[c.key] ?? null
    if (lord !== drawn) bad.push(`${c.key}: lord ${drawn} for the engine's ${lord}`)
    if (lord && !c.name.includes(`, lord ${WORD[lord]}`)) bad.push(`${c.key}: its name “${c.name}” lacks the lord`)
    if (drawn) lords++
  }
  let scores = 0
  for (const [g, sc] of Object.entries(strata.scores)) {
    if (vr.has(`vargas.vimshopaka.shodasavarga.${g}`)) continue
    scores++
    if (matrix.scores[WORD[g]] !== sc) bad.push(`${g}: score ${sc} vs the Matrix's ${matrix.scores[WORD[g]]}`)
  }
  return { ok: Object.keys(matrix.cells).length > 0 && bad.length === 0, bad, cells: strata.cells.length, labels: Object.keys(strata.labels).length, rings, arrows, lords, scores }
}

/** The T-EQ line of a chart. */
const teqLine = (name, t) =>
  `T-EQ with the Matrix on ${name}: ${t.cells} cells' signs and same-sign marks, ${t.labels} drawn signs (the nodes' rows too) with ${t.rings} rings, ${t.arrows} arrows, ${t.lords} lords and ${t.scores} scores${t.bad.length ? ` (${t.bad.slice(0, 6).join('; ')})` : ''}`

/** The Viṃśopaka bala section as the reader meets it: its regions, headers and graha column (T-TRAD below the card). */
async function tableManifest(ctx) {
  return ctx.page.evaluate((view) => {
    const sec = document.querySelector(`${view} .vg-vim`)
    if (!sec) return null
    const t = sec.querySelector('.vg-vtable')
    return {
      head: sec.querySelector('h2')?.textContent?.trim() ?? '',
      headers: [...(t?.querySelectorAll('thead th') ?? [])].map((th) => th.textContent?.trim() ?? ''),
      rows: [...(t?.querySelectorAll(':scope > tbody > tr:not(.vg-detail)') ?? [])].map((tr) => tr.querySelector('th')?.textContent?.trim() ?? ''),
      rowH: [...(t?.querySelectorAll(':scope > tbody > tr:not(.vg-detail)') ?? [])].map((tr) => Math.round(tr.getBoundingClientRect().height * 100) / 100),
      w: Math.round(sec.getBoundingClientRect().width * 100) / 100,
    }
  }, VIEW)
}

/** The label language as the Overview's segmented control shows it. */
async function modeNow(ctx) {
  await ctx.openTab('Overview')
  const g = ctx.page.getByRole('radiogroup', { name: 'Label language' })
  for (const [name, v] of [
    ['English', 'English'],
    ['IAST', 'IAST'],
    ['देवनागरी', 'hi'],
  ])
    if (await g.getByRole('radio', { name, exact: true }).isChecked()) return v
  return 'English'
}

/** A cold mount of the strata: a view switch away and back by the view keys (the Activity shows the mount again), audited. */
async function switchBack(ctx) {
  const page = ctx.page
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await page.keyboard.press('1')
  await page.locator('.tab-panel:not([style*="none"]) .view-overview').waitFor()
  await page.keyboard.press('2')
  await settled(ctx, ID)
  return page
}

/**
 * Shots of the whole card at width `w`, no bar over it: in the tallest window the screen allows (940), its top scrolled
 * to the canvas's top; where the canvas is still shorter than the card (a chart with a banner), a second shot with its
 * foot scrolled to the canvas's bottom (`-foot`).
 */
async function shotCard(ctx, name, w) {
  await ctx.setWindow(w, 940)
  const card = ctx.page.locator(`${VIEW} ${CARD}`)
  const fits = await card.evaluate((el) => el.getBoundingClientRect().height <= (el.closest('.workspace')?.clientHeight ?? 0))
  for (const [part, block] of fits ? [['', 'start']] : [['', 'start'], ['-foot', 'end']]) {
    await card.evaluate((el, b) => el.scrollIntoView({ block: b }), block)
    await settled(ctx, ID)
    await ctx.shot(`${name}${part}`, card)
  }
}

/** Copy as text back at rest (`data-state="idle"`), so the idle watch starts from a still card. */
async function copyIdle(ctx) {
  const sel = `${VIEW} ${CARD} .inst-h button[aria-label$=" as text"]`
  await ctx.page.waitForFunction((s) => document.querySelector(s)?.getAttribute('data-state') === 'idle', sel, { timeout: 5000 })
}

/** The focused element of the drawing: its hit key, or null outside it. */
const focusedHit = (ctx) => ctx.page.evaluate(() => (document.activeElement?.closest('svg.inst-svg') ? document.activeElement.getAttribute('data-hit') : null))

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await tabs.getByRole('tab', { selected: true }).getAttribute('aria-label')
  const inspectorWas = (await page.locator(`${INSPECTOR}:visible`).count()) > 0
  let eng = null

  await ctx.step('Varga Strata: Grid stays the default; T-TRAD; Strata by the segment, the palette and ⇧S', async () => {
    await newChart(ctx, { name: REF, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await ctx.openTab('Vargas')
    await page.locator(VIEW).waitFor()
    const first = await layoutNow(ctx)
    ctx.check(first === 'Grid' && (await page.locator(`${VIEW} [data-layout-part="grid"]`).count()) > 0 && !(await page.locator(`${VIEW} ${CARD}`).count()), `a new chart's Vargas view opens on the Grid, no strata card (${first})`)
    const order = await page.getByRole('radiogroup', { name: 'Vargas view' }).getByRole('radio').evaluateAll((rs) => rs.map((r) => r.closest('label')?.textContent?.trim() ?? ''))
    ctx.check(order.join(' · ') === 'Grid · Matrix · Strata', `the view's segments read ${order.join(' · ')}`)
    // the third segment keeps the view bar on one line (U8 §1.3: the sixteen tiles fit 1440 × 900 under it), measured
    // with the inspector hidden, as there, so the bar holds the Inspector toggle too
    await showInspector(ctx, false)
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await ctx.setWindow(w, h)
      const bar = await page.locator('.viewbar:visible').evaluate((vb) => {
        const kids = [...vb.children].filter((k) => !k.classList.contains('sp') && k.getClientRects().length > 0).map((k) => k.getBoundingClientRect())
        const secs = vb.querySelector(':scope > .secs')?.getBoundingClientRect()
        const next = kids.find((k) => secs && k.left >= secs.right)
        return { wrapped: kids.filter((k) => k.top >= kids[0].bottom - 1).length, room: secs && next ? Math.round((next.left - secs.right) * 10) / 10 : null }
      })
      ctx.check(bar.wrapped === 0 && bar.room !== null && bar.room >= 0, `at ${w} × ${h} the view bar holds Grid · Matrix · Strata on its one line (${bar.wrapped} item(s) on a second line; ${bar.room} px between the sections and the right side)`)
    }
    await ctx.setWindow(1440, 900)
    // the companion that stays on screen: the inspector on Jupiter, selected from the Viṃśopaka bala table's graha
    await showInspector(ctx)
    await page.locator(`${TABLE} button.vg-gsel[data-graha="Ju"]`).click()
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    const record = await traditionManifest(ctx, 'capture', { companion: INSPECTOR, instrument: null })
    const tableGrid = await tableManifest(ctx)
    await pickLayout(ctx, 'Strata')
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await settled(ctx, ID)
    await traditionManifest(ctx, 'assert', { companion: INSPECTOR, instrument: `${VIEW} ${CARD}` }, record)
    await page.locator(`${VIEW} ${CARD} .inst-col`).click()
    await traditionManifest(ctx, 'assert', { companion: INSPECTOR, instrument: `${VIEW} ${CARD}` }, record)
    const collapsedH = await page.locator(`${VIEW} ${CARD}`).evaluate((c) => c.getBoundingClientRect().height)
    await page.locator(`${VIEW} ${CARD} .inst-col`).click()
    await settled(ctx, ID)
    const tableStrata = await tableManifest(ctx)
    ctx.check(!!tableGrid && JSON.stringify(tableGrid) === JSON.stringify(tableStrata), `T-TRAD: the Viṃśopaka bala table under the strata is the Grid's, headers, rows, 24 px rows and width (${JSON.stringify(tableStrata).slice(0, 220)})`)
    const card = await page.locator(`${VIEW} ${CARD}`).evaluate((c) => {
      const b = c.querySelector('.inst-b').getBoundingClientRect()
      return { h: Math.round(c.getBoundingClientRect().height * 100) / 100, body: Math.round(b.height * 100) / 100, w: Math.round(b.width * 100) / 100, minW: Number(c.getAttribute('data-min-w')) }
    })
    ctx.check(card.h === 683 && card.body === 607 && card.minW === 929 && collapsedH < 683, `the card is 683 px tall, its body 607 × ${card.w}, its least width ${card.minW}; collapsed it gives its height back (${collapsedH.toFixed(1)} px)`)
    // the three ways in: the segment (above), the palette command and ⇧S; G back to the Grid between them
    const way = async (label, act) => {
      await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
      await page.keyboard.press('g')
      await page.locator(`${VIEW} [data-layout-part="grid"]`).first().waitFor()
      await act()
      await page.locator(`${VIEW} ${CARD}`).waitFor()
      ctx.check((await layoutNow(ctx)) === 'Strata', `${label} shows the strata`)
    }
    await way('the palette command “Vargas: Varga Strata (Viṃśopaka)”', () => ctx.palette('strata', 'Vargas: Varga Strata (Viṃśopaka)'))
    await way('⇧S', () => page.keyboard.press('Shift+S'))
    // focus in a strata cell moves to the Matrix's cell of its varga on M, and back to the strata cell on ⇧S
    await settled(ctx, ID)
    await page.locator(`${SVG} [data-hit="Ju:D9"]`).focus()
    await page.keyboard.press('m')
    await page.locator(`${VIEW} table.vmatrix`).waitFor()
    const inMatrix = await page.evaluate(() => document.activeElement?.getAttribute('data-varga'))
    await page.keyboard.press('Shift+S')
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await settled(ctx, ID)
    await page.waitForFunction(() => !!document.activeElement?.closest('svg.inst-svg'))
    const back = await focusedHit(ctx)
    ctx.check(inMatrix === 'D9' && back === 'Ju:D9', `focus follows the layout: a strata cell's varga to the Matrix (${inMatrix}), the Matrix's cell back to the strata cell (${back})`)
  })

  await ctx.step('Varga Strata: T-COUNT and the engine; T-EQ with the Matrix and with the Viṃśopaka bala table', async () => {
    await toStrata(ctx, REF)
    eng = await engine(ctx, REF)
    const s = await page.evaluate(readStrata, SVG)
    const table = eng.vimshopaka.shodasavarga
    const scored = Object.keys(table)
    const cols = table[scored[0]].contributions
    ctx.check(s.cells.length === scored.length * cols.length && s.fills === scored.length && s.levels === scored.length && s.keys.join(' ') === cols.map((c) => c.varga).join(' '), `T-COUNT: ${s.cells.length} cells (${scored.length} grahas × ${cols.length} vargas), ${s.fills} fills, ${s.levels} level lines, header keys ${s.keys.join(' ')}`)
    const e = await registry(ctx, ID)
    ctx.check(e.nodes <= 900, `the drawing has ${e.nodes} nodes (≤ 900, INSTRUMENTS-PORT §6.1)`)
    const strataN = await countMarks(ctx, ID, 'strata', 'path.st-f')
    ctx.check(strataN.registered === scored.length && strataN.drawn === scored.length, `T-COUNT: ${strataN.registered} strata registered, ${strataN.drawn} fills drawn`)
    // every cell's sign and every score is the engine's
    const signOff = s.cells.filter((c) => eng.signs[`${c.graha}:${c.varga}`] !== c.sign).map((c) => c.key)
    const scoreOff = scored.filter((p) => s.scores[p] !== trunc2(table[p].score)).map((p) => `${p} ${s.scores[p]} for ${table[p].score}`)
    ctx.check(signOff.length === 0 && scoreOff.length === 0, `every cell's sign and every score is the engine's${signOff.length || scoreOff.length ? ` (${[...signOff, ...scoreOff].slice(0, 6).join('; ')})` : ''}`)
    // T-EQ with the Viṃśopaka bala table below, at every set: one set per tab, so the table follows the card's control
    for (const [short, id] of SCHEMES) {
      await pickScheme(ctx, short)
      const [onCard, onTable] = await setsNow(ctx)
      ctx.check(onCard === short && onTable === SET_NAMES[id], `one set per tab: the card's control reads ${onCard}, the table's ${onTable}`)
      await eqCompanion(ctx, `T-EQ with the Viṃśopaka bala table under ${short} (scores and grades)`, `(${strataScores.toString()})(${JSON.stringify(SVG)})`, `(${tableScores.toString()})(${JSON.stringify(TABLE)})`)
    }
    // and the strata follow the table's control, at once (the verb is not the instrument's: no MORPH)
    await page.locator(TABLE_SET).getByRole('radio', { name: 'Daśavarga', exact: true }).click()
    await settled(ctx, ID)
    const [cardSet, tableSet] = await setsNow(ctx)
    const snapped = await page.evaluate(readStrata, SVG)
    ctx.check(cardSet === 'Daśa' && tableSet === 'Daśavarga' && snapped.keys.join(' ') === eng.vimshopaka.dasavarga[scored[0]].contributions.map((c) => c.varga).join(' '), `the table's control sets the strata too: the card reads ${cardSet}, the table ${tableSet}, the header keys ${snapped.keys.join(' ')}`)
    await eqCompanion(ctx, 'T-EQ with the Viṃśopaka bala table after its own control', `(${strataScores.toString()})(${JSON.stringify(SVG)})`, `(${tableScores.toString()})(${JSON.stringify(TABLE)})`)
    await pickScheme(ctx, 'Ṣoḍaśa')
    // T-EQ with the Matrix (the Ṣoḍaśavarga: the Matrix's columns and score)
    const t = await teqMatrix(ctx, REF)
    ctx.check(t.ok && t.rings > 0 && t.arrows > 0 && t.lords > 0, teqLine(REF, t))
    for (const [w, th] of [
      [1440, 'parchment-light'],
      [1280, 'parchment-dark'],
      [1440, 'parchment-dark'],
      [1280, 'parchment-light'],
    ]) {
      await ctx.setTheme(th)
      await shotCard(ctx, `strata-card-${w}-${th}`, w)
      // the body the app gives the card, the inspector docked and the canvas's scroll bar taken (IN-strata §1)
      const bodyW = await page.locator(`${VIEW} ${CARD} .inst-b`).evaluate((b) => Math.round(b.getBoundingClientRect().width * 100) / 100)
      ctx.check(bodyW === { 1440: 1057, 1280: 897 }[w], `at ${w} the card's body is ${bodyW} px wide (IN-strata §1: S = ${bodyW - 192})`)
      await ctx.setWindow(w, 900)
      await settled(ctx, ID)
      await ctx.shot(`strata-view-${w}-${th}`)
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Varga Strata: T-LINK with the Viṃśopaka bala table; the cell keys, Enter and Space', async () => {
    await toStrata(ctx, REF)
    await showInspector(ctx)
    const key = (await page.locator(`${TABLE} button.vg-gsel[data-graha="Ju"] .graha-full`).first().textContent())?.trim() ?? ''
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    // nothing selected before the hovers (a hover must select nothing)
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
    await page.keyboard.press('Escape')
    await linkBothWays(ctx, 'T-LINK', {
      instr: `${SVG} rect.inst-hit[data-hit="Ju:D1"]`,
      companion: `${TABLE} button.vg-gsel[data-graha="Ju"]`,
      linked: '[data-linked]',
      selected: '[data-selected]',
      inspector: INSPECTOR,
      key,
    })
    // the inspector's section (R9, IN-strata §10): the tab's set and the focus graha's contributions, following the set
    await page.evaluate(() => document.activeElement?.blur?.())
    await page.keyboard.press('Escape')
    await page.locator(`${TABLE} button.vg-gsel[data-graha="Ju"]`).click()
    const section = () =>
      page.evaluate((ins) => {
        const s = document.querySelector(`${ins} .st-ins`)
        return s ? { set: s.getAttribute('data-scheme'), focus: s.querySelector('dl[aria-label]')?.getAttribute('aria-label') ?? null, vargas: s.querySelectorAll('dl[aria-label] dt').length } : null
      }, INSPECTOR)
    const sec1 = await section()
    await pickScheme(ctx, 'Daśa')
    const sec2 = await section()
    await pickScheme(ctx, 'Ṣoḍaśa')
    ctx.check(
      sec1?.set === 'shodasavarga' && sec1.focus === 'Jupiter: contributions in the Ṣoḍaśavarga' && sec1.vargas === 16 && sec2?.set === 'dasavarga' && sec2.focus === 'Jupiter: contributions in the Daśavarga' && sec2.vargas === 10,
      `the inspector's section shows the strata's set and Jupiter's contributions (${JSON.stringify(sec1)}; under Daśa ${JSON.stringify(sec2)})`,
    )
    // a hover washes the column across the strata; it goes with the pointer
    await page.locator(`${SVG} rect.inst-hit[data-hit="Sa:D9"]`).hover()
    const washed = await page.locator(`${SVG} rect.st-colh`).count()
    await page.mouse.move(2, 2)
    ctx.check(washed === 1 && (await page.locator(`${SVG} rect.st-colh`).count()) === 0, `a hover on a cell washes its column (${washed}), and the wash goes with the pointer`)
    // the cells: one Tab stop; ← → ↑ ↓ Home End move cell by cell and make the row's graha the focus object
    await page.keyboard.press('Escape')
    await page.locator(`${SVG} [data-hit="Su:D1"]`).focus()
    const walk = []
    for (const [press, want] of [
      ['ArrowRight', 'Su:D2'],
      ['ArrowDown', 'Mo:D2'],
      ['End', 'Mo:D60'],
      ['Home', 'Mo:D1'],
      ['ArrowUp', 'Su:D1'],
      ['ArrowUp', 'Su:D1'],
      ['ArrowLeft', 'Su:D1'],
      ['ArrowDown', 'Mo:D1'],
    ]) {
      await page.keyboard.press(press)
      const at = await focusedHit(ctx)
      const g = want.split(':')[0]
      const sel = await page.locator(`${TABLE} button.vg-gsel[data-graha="${g}"][data-selected]`).count()
      if (at !== want || sel !== 1) walk.push(`${press} to ${at} (${g} selected ${sel}) for ${want}`)
    }
    ctx.check(walk.length === 0, `← → ↑ ↓ Home End move cell by cell, clamped at the edges, and the row's graha is selected${walk.length ? ` (${walk.join('; ')})` : ''}`)
    ctx.check((await page.locator(`${SVG} [tabindex="0"]`).count()) === 1, 'one Tab stop in the drawing')
    // Enter opens the cell's varga enlarged, as the Grid's header does; Escape closes it
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    const dlg = page.getByRole('dialog').filter({ hasText: 'D2' }).first()
    await dlg.waitFor()
    const name = (await dlg.getAttribute('aria-label')) ?? (await dlg.locator('h2, .dialog-head').first().textContent())
    await page.keyboard.press('Escape')
    await dlg.waitFor({ state: 'detached' })
    ctx.check(/D2/.test(name ?? ''), `Enter opens the cell's varga enlarged (“${name?.trim()}”), Escape closes it`)
    // `v` and a varga's number open that varga enlarged from the strata, as from the Matrix (IN-strata §1)
    await page.evaluate(() => document.activeElement?.blur?.())
    for (const k of ['v', '9', 'Enter']) await page.keyboard.press(k)
    const d9 = page.getByRole('dialog').filter({ hasText: 'D9' }).first()
    const opened = await d9.waitFor({ timeout: 5000 }).then(
      () => true,
      () => false,
    )
    const d9name = opened ? ((await d9.getAttribute('aria-label')) ?? (await d9.locator('h2, .dialog-head').first().textContent()) ?? '') : ''
    if (opened) {
      await page.keyboard.press('Escape')
      await d9.waitFor({ state: 'detached' })
    }
    ctx.check(opened && /D9/.test(d9name), `v 9 Enter opens D9 enlarged from the strata (“${d9name.trim()}”)`)
    // Space selects the cell's graha after Escape cleared it
    await page.locator(`${SVG} [data-hit="Ve:D9"]`).focus()
    await page.keyboard.press('Escape')
    const cleared = await page.locator(`${TABLE} button.vg-gsel[data-selected]`).count()
    await page.keyboard.press(' ')
    const spaced = await page.locator(`${TABLE} button.vg-gsel[data-graha="Ve"][data-selected]`).count()
    ctx.check(cleared === 0 && spaced === 1, `Space selects the cell's graha (cleared ${cleared}, then Venus selected ${spaced})`)
    await page.keyboard.press('Tab')
    ctx.check((await focusedHit(ctx)) === null, 'one Tab leaves the drawing')
  })

  await ctx.step('Varga Strata: the set and the cell cursor are the tab’s (R-Q)', async () => {
    await toStrata(ctx, REF)
    await pickScheme(ctx, 'Daśa')
    await page.locator(`${SVG} [data-hit="Ju:D9"]`).focus()
    await ctx.openTab('Overview')
    await toStrata(ctx, null)
    const afterView = await page.evaluate(readStrata, SVG)
    const scheme1 = await page.locator(`${CARD_SET} label.on`).textContent()
    await newChart(ctx, { name: POLAR, date: '21 jun 1995', time: '3:30 am', place: 'Tromsø', tz: 'Europe/Oslo' })
    await ctx.openTab('Vargas')
    const otherLayout = await layoutNow(ctx)
    await toStrata(ctx, null)
    const other = await page.evaluate(readStrata, SVG)
    const scheme2 = await page.locator(`${CARD_SET} label.on`).textContent()
    await toStrata(ctx, REF)
    const back = await page.evaluate(readStrata, SVG)
    const scheme3 = await page.locator(`${CARD_SET} label.on`).textContent()
    ctx.check(
      scheme1 === 'Daśa' && afterView.tabStop === 'Ju:D9' && otherLayout === 'Grid' && scheme2 === 'Ṣoḍaśa' && other.tabStop === 'Su:D1' && scheme3 === 'Daśa' && back.tabStop === 'Ju:D9',
      `the set and cursor are the tab's: ${scheme1} at ${afterView.tabStop} after a view switch; a new tab opens on the Grid (${otherLayout}), its strata at ${scheme2}, ${other.tabStop}; back on this tab ${scheme3} at ${back.tabStop}`,
    )
    await pickScheme(ctx, 'Ṣoḍaśa')
  })

  await ctx.step('Varga Strata: an unknown birth time (R-K): undetermined scores, dotted bands, the rest as known', async () => {
    await newChart(ctx, { name: UNKNOWN, date: '23 aug 1987', place: 'Chennai', tz: 'Asia/Kolkata' })
    await toStrata(ctx, null)
    const u = await engine(ctx, UNKNOWN)
    const vr = new Set(u.indeterminate)
    const note = (await page.locator(`${VIEW} .vg-ut`).textContent())?.replace(/\s+/g, ' ').trim() ?? ''
    ctx.check(/In the strata, a score the birth time decides reads “undetermined”, and a varga whose viśva it decides is a dotted band\./.test(note), `the view's note names the strata's marks (“${note}”)`)
    const seen = []
    const bad = []
    let plain = 0
    for (const [short, id] of SCHEMES) {
      await pickScheme(ctx, short)
      const s = await page.evaluate(readStrata, SVG)
      const t = u.vimshopaka[id]
      const listed = Object.keys(t).filter((p) => vr.has(`vargas.vimshopaka.${id}.${p}`))
      const openCells = Object.keys(t).flatMap((p) => t[p].contributions.filter((c) => openByKeys(vr, u, c.varga, p)).map((c) => `${p}:${c.varga}`))
      seen.push(`${short}: ${listed.length} undetermined, ${openCells.length} open cells`)
      // the grade decided per shown fact (W8, W14, R-U): plain under `undetermined` where its own key is not listed, and
      // the table's grade; nothing where it is
      const tb = await page.evaluate(tableScores, TABLE)
      for (const p of listed) {
        if (vr.has(`vargas.vimshopaka.${id}.${p}.grade`)) {
          if (s.grades[p] || s.bandTexts[p]) bad.push(`${short} ${p}: a grade the birth time decides is shown (“${s.grades[p]}”, “${s.bandTexts[p]}”)`)
        } else if (!s.grades[p] || s.grades[p] !== tb[`${p} grade`] || !/^band \d of \d$/.test(s.bandTexts[p] ?? '')) bad.push(`${short} ${p}: the fixed grade “${s.grades[p]}”, “${s.bandTexts[p]}” vs the table's “${tb[`${p} grade`]}”`)
        else plain++
      }
      if (s.open.sort().join(' ') !== listed.sort().join(' ')) bad.push(`${short}: undetermined ${s.open.join(' ')} for ${listed.join(' ')}`)
      if (s.levels !== Object.keys(t).length - listed.length) bad.push(`${short}: ${s.levels} level lines`)
      if (s.bands !== openCells.length) bad.push(`${short}: ${s.bands} dotted bands for ${openCells.length} open cells`)
      for (const p of Object.keys(t)) if (!listed.includes(p) && s.scores[p] !== trunc2(t[p].score)) bad.push(`${short} ${p}: ${s.scores[p]}`)
      for (const c of s.cells) if (openCells.includes(c.key) !== /viśva undetermined over the birth day/.test(c.name)) bad.push(`${short} ${c.key}: “${c.name}”`)
    }
    ctx.check(bad.length === 0 && plain > 0, `unknown time: ${seen.join('; ')}; ${plain} grades fixed under an open score shown plain; the rest drawn as known${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`)
    await pickScheme(ctx, 'Ṣoḍaśa')
    // T-EQ with the Matrix under the unknown time (the marks only where the sign holds; the scores the engine does not
    // leave open) and at the polar place
    for (const name of [UNKNOWN, POLAR]) {
      const t = await teqMatrix(ctx, name)
      ctx.check(t.ok && t.lords > 0, teqLine(name, t))
    }
    await toStrata(ctx, UNKNOWN)
    // the R-K scan with nothing selected (the inspector's Birth block) and with the Moon the focus object
    await page.evaluate(() => document.activeElement?.blur?.())
    await page.keyboard.press('Escape')
    await noNoonValues(ctx, ID, [`${VIEW} ${CARD}`, `${VIEW} .vg-vim`, INSPECTOR])
    await page.locator(`${TABLE} button.vg-gsel[data-graha="Mo"]`).click()
    await noNoonValues(ctx, ID, [`${VIEW} ${CARD}`, `${VIEW} .vg-vim`, INSPECTOR])
    for (const [w, th] of [
      [1440, 'parchment-light'],
      [1280, 'parchment-dark'],
      [1440, 'parchment-dark'],
      [1280, 'parchment-light'],
    ]) {
      await ctx.setTheme(th)
      await shotCard(ctx, `strata-unknown-${w}-${th}`, w)
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Varga Strata: S09-A1, the Matrix layout loaded and waived from the instrument audits', async () => {
    await toStrata(ctx, REF)
    await pickLayout(ctx, 'Matrix')
    await page.locator(`${VIEW} table.vmatrix`).waitFor()
    await matrixWaiver(ctx, ID, 'S09-A1: the Matrix layout draws no instrument card; steps/vargas.mjs holds its own checks')
    await toStrata(ctx, null)
  })

  await ctx.step('Varga Strata: T-AUDIT, Copy as text, T-IDLE, T-PERF and the cold view switch', async () => {
    await toStrata(ctx, REF)
    const audit = { away: () => ctx.openTab('Overview'), back: () => toStrata(ctx, null), keys: ['ArrowRight', 'ArrowDown', 'End', 'Home'], noProbe: NO_PROBE }
    await auditInstrument(ctx, ID, audit)
    await toStrata(ctx, null)
    await page.locator(`${SVG} [tabindex="0"]`).first().focus()
    await copyEqualsSpoken(ctx, ID)
    await copyIdle(ctx)
    await idle(ctx, ID)
    const morph = async (p) => {
      await p.locator(`${VIEW} ${CARD}`).getByRole('radiogroup', { name: 'Varga set' }).getByRole('radio', { name: 'Ṣaḍ', exact: true }).click()
      await p.waitForTimeout(700)
      await p.locator(`${VIEW} ${CARD}`).getByRole('radiogroup', { name: 'Varga set' }).getByRole('radio', { name: 'Ṣoḍaśa', exact: true }).click()
      await p.waitForTimeout(700)
    }
    await perf(ctx, ID, { cold: () => switchBack(ctx), morph })
    await viewSwitch(ctx, ID, {
      cold: async () => {
        await ctx.openTab('Overview')
        await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
      },
      busyHostB: async () => {
        await page.evaluate(async (n) => {
          const api = window.jyotish
          const s = (await api.listCharts()).value.find((c) => c.name === n)
          const file = (await api.loadChart(s.id)).value
          const settings = (await api.getSettings()).value.calc
          for (let i = 1; i <= 4; i++) void api.computeChart({ input: file.input, settings, opts: { sensitivity: true, trialOffsetMs: i * 1000 }, prefetch: true })
        }, REF)
      },
      press: () => page.keyboard.press('2'),
      exceptions: {},
    })
    await toStrata(ctx, null)
  })

  await ctx.step('Varga Strata: Increase Contrast (I6): the band lines and leaders on the control line, the edge 2 px', async () => {
    await toStrata(ctx, REF)
    await pickScheme(ctx, 'Ṣoḍaśa')
    // the drawing's strokes as computed, and the tokens resolved beside it (a probe outside the drawing)
    const strokes = () =>
      page.evaluate((svg) => {
        const el = document.querySelector(svg)
        const of = (sel) => {
          const m = el?.querySelector(sel)
          if (!m) return null
          const cs = getComputedStyle(m)
          return { stroke: cs.stroke, width: cs.strokeWidth }
        }
        const host = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        document.body.appendChild(host)
        const probe = (v) => {
          const l = document.createElementNS('http://www.w3.org/2000/svg', 'line')
          l.style.stroke = `var(${v})`
          host.appendChild(l)
          return getComputedStyle(l).stroke
        }
        const out = { top: of('line.st-top'), base: of('line.st-base'), edge: of('path.st-e'), control: probe('--line-control'), line: probe('--chart-line'), frame: probe('--chart-frame') }
        host.remove()
        return out
      }, SVG)
    const plain = await strokes()
    ctx.check(
      plain.top?.stroke === plain.line && plain.base?.stroke === plain.line && plain.edge?.stroke === plain.frame && plain.edge?.width === '1.5px',
      `at the standard contrast the band lines take --chart-line (${plain.top?.stroke}) and the edge --chart-frame at 1.5 px (${plain.edge?.stroke}, ${plain.edge?.width})`,
    )
    const contrast = async (what, set, reset, shots) => {
      await set()
      await settled(ctx, ID)
      const s = await strokes()
      ctx.check(
        s.top?.stroke === s.control && s.base?.stroke === s.control && s.edge?.width === '2px' && s.edge?.stroke === s.frame && s.top?.stroke !== s.edge?.stroke,
        `${what}: the band top and base on --line-control (${s.top?.stroke}, ${s.base?.stroke}), the edge 2 px on --chart-frame (${s.edge?.stroke}, ${s.edge?.width}), told apart`,
      )
      for (const [name, w] of shots) await shotCard(ctx, name, w)
      await reset()
      await settled(ctx, ID)
    }
    await contrast('the High contrast light theme', () => ctx.setTheme('hc-light'), () => ctx.setTheme('parchment-light'), [['strata-contrast-1440-hc-light', 1440]])
    await contrast('the High contrast dark theme', () => ctx.setTheme('hc-dark'), () => ctx.setTheme('parchment-light'), [['strata-contrast-1280-hc-dark', 1280]])
    await contrast(
      'Increase Contrast in the OS (prefers-contrast: more) under the light theme',
      () => page.emulateMedia({ contrast: 'more' }),
      () => page.emulateMedia({ contrast: 'no-preference' }),
      [['strata-contrast-1440-os-light', 1440]],
    )
    const back = await strokes()
    ctx.check(back.top?.stroke === back.line && back.edge?.width === '1.5px', `back at the standard contrast (${back.top?.stroke}, ${back.edge?.width})`)
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Varga Strata: Devanagari labels: a sign or mark its column cannot hold is left to its cell’s name, counted', async () => {
    await toStrata(ctx, REF)
    const was = await modeNow(ctx)
    await ctx.openTab('Overview')
    await ctx.setMode('hi')
    try {
      await toStrata(ctx, null)
      const seen = []
      const bad = []
      let left = 0
      for (const w of [1440, 1280]) {
        await ctx.setWindow(w, 900)
        for (const [short] of SCHEMES) {
          await pickScheme(ctx, short)
          await settled(ctx, ID)
          const e = await registry(ctx, ID)
          const s = await page.evaluate(readStrata, SVG)
          // a sign for every graha in every column: the scored grahas' strata and the rest's glyph rows
          const drawn = Object.keys(s.labels).length
          const want = Object.keys(WORD).length * s.keys.length
          const counted = e?.counts?.labelsLeft ?? 0
          if (want - drawn !== counted) bad.push(`${w} ${short}: ${want - drawn} signs not drawn, ${counted} counted`)
          // a scored cell without its sign drawn names it, in Devanagari
          for (const c of s.cells) if (!s.labels[c.key] && !new RegExp(`^${WORD[c.graha]} in ${c.varga}: [\u0900-\u097F]`).test(c.name)) bad.push(`${c.key}: “${c.name}”`)
          seen.push(`${w} ${short}: ${counted} signs, ${e?.counts?.marksLeft ?? 0} marks left`)
          left += counted
        }
        await shotCard(ctx, `strata-hi-${w}`, w)
      }
      ctx.check(bad.length === 0 && left > 0, `Devanagari labels: ${seen.join('; ')}; each named in its cell${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`)
    } finally {
      await ctx.openTab('Overview')
      await ctx.setMode(was)
      await ctx.setWindow(1440, 900)
    }
    await toStrata(ctx, null)
    await pickScheme(ctx, 'Ṣoḍaśa')
  })

  await ctx.step('Varga Strata: state coverage (each set under Devanagari labels, an unknown time, a polar place, reduced motion)', async () => {
    await toStrata(ctx, REF)
    const was = await modeNow(ctx)
    await stateCoverage(ctx, ID, {
      modes: Object.fromEntries(
        SCHEMES.map(([short]) => [
          `the ${short} set`,
          async () => {
            await toStrata(ctx, null)
            await pickScheme(ctx, short)
          },
        ]),
      ),
      states: {
        'labels=hi': async () => {
          await ctx.openTab('Overview')
          await ctx.setMode('hi')
          return async () => {
            await ctx.openTab('Overview')
            await ctx.setMode(was)
          }
        },
        'unknown time': async () => {
          await toStrata(ctx, UNKNOWN)
          // nothing selected, so the inspector shows the Birth block, which the noon scan reads too
          await page.evaluate(() => document.activeElement?.blur?.())
          await page.keyboard.press('Escape')
          return async () => toStrata(ctx, REF)
        },
        'polar place': async () => {
          await toStrata(ctx, POLAR)
          return async () => toStrata(ctx, REF)
        },
        'reduced motion': async () => {
          await page.emulateMedia({ reducedMotion: 'reduce' })
          return async () => page.emulateMedia({ reducedMotion: 'no-preference' })
        },
      },
      audit: { away: () => ctx.openTab('Overview'), back: () => toStrata(ctx, null), keys: ['ArrowRight', 'ArrowDown', 'End', 'Home'], noProbe: NO_PROBE },
      perf: { cold: () => switchBack(ctx) },
      noonScopes: [`${VIEW} ${CARD}`, `${VIEW} .vg-vim`, INSPECTOR],
    })
    for (const name of [UNKNOWN, POLAR, REF]) {
      await toStrata(ctx, name)
      await pickScheme(ctx, 'Ṣoḍaśa')
    }
    await devStrings(ctx, ID)
    await showInspector(ctx, inspectorWas)
    await tabs.getByRole('tab', { name: startedOn ?? '', exact: true }).click()
  })
}
