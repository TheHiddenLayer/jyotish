/**
 * T1-07 Kāraka Ladder (S11; docs/spec/redesign/IN-karaka.md; INSTRUMENTS-PORT §6.3): the Jaimini view's instrument
 * under the Cara kāraka table, on charts made through the intake sheet (the reference Chennai chart, the same date with
 * the time unknown, the Tromsø chart). T-TRAD; T-ANG and T-COUNT against the engine; T-EQ and T-LINK with the table;
 * the keys (the rows, Enter, Show how's D, ⇧D and esc, the focus kept inside the card); the Show how step kept per tab
 * (R-Q); a scheme change; the tie chart (`under 1″` at full precision, the engine's tie under whole seconds of arc);
 * the unknown time (R-K, one treatment of a role on the table, the Kārakāṃśa card and the ladder); then the kit's audits
 * at rest and at each Show how step, Copy as text, T-IDLE, T-PERF, the cold view switch and state coverage.
 */
import { auditInstrument, checkFrames, copyEqualsSpoken, countMarks, devStrings, eqCompanion, idle, linkBothWays, perf, registry, settled, stateCoverage, traditionManifest, viewSwitch } from '../../lib/instruments.mjs'

const ID = 'karaka'
const CARD = `[data-inst="${ID}"]`
const SVG = `${CARD} svg.inst-svg`
// the showing tab's Jaimini view (a view switched away stays in the DOM, hidden by its Activity)
const VIEW = '.tab-panel:not([style*="none"]) .view-jaimini'
const COMPANION = `${VIEW} section.jm-k`
const SHEET = '.view-birthform .bf-sheet'
export const REF = 'E2E Karaka Chennai 1987'
export const UNKNOWN = 'E2E Karaka Chennai, time unknown'
export const POLAR = 'E2E Karaka Tromso 1995'
/** The reference date at 06:16:49 IST: AmK Ra and BK Mo the same to the whole second (`19°34′54″`), 0.57″ apart. */
export const TIE = 'E2E Karaka Chennai tie'

/** T-TRAD: the Cara kāraka card as the pre-port build drew it (IN-karaka §8), at 1280 × 800 and 1440 × 900. */
const HEADERS = ['Kāraka', 'Graha', 'Advanced', 'AKĀtmakāraka', 'AmKAmātyakāraka', 'BKBhrātṛkāraka', 'MKMātṛkāraka', 'PiKPitṛkāraka', 'PKPutrakāraka', 'GKJñātikāraka', 'DKDārakāraka']
const TRAD = {
  1280: { regions: ['section: Cara kāraka चरकारक', 'table: '], headers: HEADERS, segment: null, w: 460.5, visible: true },
  1440: { regions: ['section: Cara kāraka चरकारक', 'table: '], headers: HEADERS, segment: null, w: 540.5, visible: true },
}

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

/** The chart tab of a name, then its Jaimini view with the ladder audited. */
export async function toJaimini(ctx, name) {
  const page = ctx.page
  if (name) {
    await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first().click()
    await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
  }
  await ctx.openTab('Jaimini')
  await page.locator(`${VIEW} ${CARD}`).waitFor()
  await settled(ctx, ID)
}

/** The engine's kārakas for a saved chart under the settings in force. */
async function engineKarakas(ctx, name) {
  return ctx.page.evaluate(async (n) => {
    const api = window.jyotish
    const s = (await api.listCharts()).value.find((c) => c.name === n)
    const file = (await api.loadChart(s.id)).value
    const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc })
    return r.ok ? { karakas: r.value.karakas, indeterminate: r.value.indeterminate ?? null } : null
  }, name)
}

/** The card as drawn: Show how's step (from its note), the step's hit keys, the focused hit, the button. */
export async function cardState(ctx) {
  return ctx.page.evaluate((card) => {
    const el = document.querySelector(card)
    const a = document.activeElement
    const note = el?.querySelector('.inst-note')?.textContent ?? ''
    const m = /Show how · (\d) of 5/.exec(note)
    const how = el?.querySelector('button.kl-how')
    return {
      step: m ? Number(m[1]) : 0,
      note,
      hits: [...(el?.querySelectorAll('svg.inst-svg [data-hit]') ?? [])].map((h) => h.getAttribute('data-hit')),
      focus: a && el?.contains(a) ? (a.getAttribute('data-hit') ?? a.tagName) : null,
      inDrawing: !!a && !!el?.contains(a) && !!a.closest('svg.inst-svg'),
      how: how?.textContent ?? '',
      disabled: how?.getAttribute('aria-disabled') === 'true',
      height: el?.getBoundingClientRect().height ?? 0,
      rows: el?.querySelectorAll('svg.inst-svg text[data-col="k"]').length ?? 0,
    }
  }, CARD)
}

/** Show how at step `n` (0: rest) from the keyboard: rest first (esc), then D n times, each change settled. */
export async function goStep(ctx, n) {
  const page = ctx.page
  await page.locator(`${SVG} [tabindex="0"]`).first().focus()
  if ((await cardState(ctx)).step > 0) await page.keyboard.press('Escape')
  for (let i = 0; i < n; i++) await page.keyboard.press('d')
  await settled(ctx, ID)
}

/**
 * T-EQ, the ladder (in the page; self-contained, as Playwright sends its source): the kāraka order, each role's holders
 * (`g:<kāraka>`: its grahas in row order, a tie's both, else `undetermined` or `vacant` as the Graha column reads), and
 * each row's advancement text, by `kāraka:graha`.
 */
function readLadder() {
  const svg = document.querySelector('[data-inst="karaka"] svg.inst-svg')
  const out = {}
  const byRow = (a, b) => Number(a.dataset.row) - Number(b.dataset.row)
  const ks = [...(svg?.querySelectorAll('text[data-col="k"]') ?? [])].sort(byRow)
  out.order = [...new Set(ks.map((t) => t.dataset.k))].join(' ')
  const holders = {}
  for (const t of [...(svg?.querySelectorAll('text[data-col="g"]') ?? [])].sort(byRow)) (holders[t.dataset.k] ??= []).push(t.dataset.p || (t.firstChild?.nodeValue ?? '').trim())
  for (const [k, hs] of Object.entries(holders)) out[`g:${k}`] = hs.join(' ')
  for (const t of svg?.querySelectorAll('text[data-col="adv"]') ?? []) out[`${t.dataset.k}:${t.dataset.p}`] = (t.firstChild?.nodeValue ?? '').trim()
  return out
}

/**
 * T-EQ, the Cara kāraka table (in the page): the same facts from its rows (`data-k`), graha buttons (`data-graha`) and
 * Advanced cells, their screen-reader words left out. A holder the unknown time leaves open reads `undetermined` in its
 * Graha cell as the ladder's does (IN-karaka §7, one treatment of a role), its advancement keyed by its kāraka alone as
 * the ladder keys it; a vacant role reads `vacant` (its advice after it is the cell's, not the holder's).
 */
function readTable() {
  const text = (el) => {
    const c = el.cloneNode(true)
    for (const h of c.querySelectorAll('.visually-hidden, .sr-text')) h.remove()
    return c.textContent.replace(/\s+/g, ' ').trim()
  }
  const table = document.querySelector('.tab-panel:not([style*="none"]) .view-jaimini table.jm-kt')
  const trs = [...(table?.querySelectorAll('tbody tr[data-k]') ?? [])]
  const out = { order: trs.map((tr) => tr.dataset.k).join(' ') }
  for (const tr of trs) {
    const cell = tr.querySelector('td')
    const grahas = [...(cell?.querySelectorAll('button.jm-g[data-graha]') ?? [])].map((b) => b.dataset.graha)
    const open = cell?.querySelector(':scope > span.vy') ? text(cell.querySelector(':scope > span.vy')) : null
    out[`g:${tr.dataset.k}`] = grahas.length ? grahas.join(' ') : open ?? (cell?.querySelector('.vacant') ? 'vacant' : text(cell ?? tr))
    const adv = tr.querySelector('td:last-child')
    if (!adv || text(adv) === '—') continue
    for (const g of grahas.length ? grahas : open ? [''] : []) out[`${tr.dataset.k}:${g}`] = text(adv)
  }
  return out
}

/**
 * The rule line's tags and checks and the companion head's note and Unverified badge (in the page; IN-karaka §3.1):
 * one scheme wording in both, the Unverified tag and badge with one title. `spaces` are the drawn widths of each space
 * at a run boundary of a tag (a text node's first or last character beside the IAST run's element): a tag is a flex
 * box, each run a flex item of its own, and an ordinary space at an item's edge is dropped (`8kārakas`), 0 px wide.
 */
function readRule() {
  const card = document.querySelector('[data-inst="karaka"]')
  const head = document.querySelector('.tab-panel:not([style*="none"]) .view-jaimini section.jm-k .jm-head')
  const uv = head?.querySelector('.uv')
  const spaces = (el) => {
    const out = []
    for (const n of el.childNodes) {
      if (n.nodeType !== Node.TEXT_NODE) continue
      const t = n.textContent ?? ''
      const at = []
      if (n.previousSibling && /^\s/.test(t)) at.push(0)
      if (n.nextSibling && /\s$/.test(t)) at.push(t.length - 1)
      for (const i of at) {
        const r = document.createRange()
        r.setStart(n, i)
        r.setEnd(n, i + 1)
        out.push(Math.round(r.getBoundingClientRect().width * 100) / 100)
      }
    }
    return out
  }
  return {
    // a tag's no-break spaces (layout.ts tagWords) read as spaces, so its words compare with the companion head's
    tags: [...(card?.querySelectorAll('.inst-rule .inst-tag') ?? [])].map((t) => ({ text: t.textContent.replace(/\u00a0/g, ' ').trim(), kind: [...t.classList].find((c) => c.startsWith('inst-tag-'))?.slice(9) ?? '', title: t.getAttribute('title') ?? '', spaces: spaces(t) })),
    checks: card?.querySelectorAll('.inst-rule .inst-rl-chk').length ?? -1,
    note: head?.querySelector('.h-note')?.textContent.trim() ?? '',
    badge: uv ? { text: uv.textContent.trim(), title: uv.getAttribute('title') ?? '', shared: !!uv.querySelector('.badge.badge-unverified') } : null,
  }
}

/** Every space at a tag's run boundary drawn (a no-break space keeps its width in a flex tag; readRule `spaces`). */
const spacesDrawn = (rl) => rl.tags.every((t) => t.spaces.every((w) => w >= 1.5))

/**
 * How the Unverified title of each seven-kāraka scheme begins (model/jaiminiView KARAKA_SCHEME_WHY): the reason in
 * words, never the engine's message, which names the scheme by its settings id.
 */
const UNVERIFIED_WHY = {
  sevenNoPitri: 'Unverified: the seven-kāraka scheme without a Pitṛkāraka is attributed to B. V. Raman, ',
  sevenMatruPutraSame: 'Unverified: Bṛhat Parāśara Horā Śāstra 32.13–17 says that some take the Mātṛ and Putra kārakas as one; ',
}

/** T-EQ between the ladder and the table on the showing chart. */
const teq = (ctx, label) => eqCompanion(ctx, label, readLadder, readTable)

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

/** A Settings row found by its label, set to a value of its select, then back to the chart. */
async function setSetting(ctx, label, key, value) {
  const page = ctx.page
  await ctx.openSettings()
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  await find.fill(label)
  const row = page.locator(`.view-settings .st-row[data-key$="${key}"]`).filter({ visible: true }).first()
  await row.waitFor({ timeout: 10_000 })
  await row.locator('select').selectOption(value)
  await page.waitForTimeout(200)
  await find.fill('')
  await ctx.toWorkspace()
}

/** Settings → Cara kāraka scheme by its value, then back to the chart. */
export async function setScheme(ctx, value) {
  await setSetting(ctx, 'Cara kāraka scheme', 'jaimini.karaka.scheme', value)
}

/**
 * The ladder's rows as drawn (in the page): per row its kāraka, holder (`data-p`, or the Graha column's word), Margin
 * text and title, its target's name and where its words end; and the plot's start.
 */
function readRows() {
  const svg = document.querySelector('[data-inst="karaka"] svg.inst-svg')
  const rows = {}
  for (const t of svg?.querySelectorAll('text[data-row]') ?? []) {
    const r = (rows[t.dataset.row] ??= { k: t.dataset.k, g: '', d: null, dTitle: '', name: '', end: 0 })
    if (t.dataset.col === 'g') r.g = t.dataset.p || (t.firstChild?.nodeValue ?? '').trim()
    if (t.dataset.col === 'd') [r.d, r.dTitle] = [(t.firstChild?.nodeValue ?? '').trim(), t.querySelector('title')?.textContent ?? '']
    if (t.dataset.col !== 'k') r.end = Math.max(r.end, t.getBBox().x + t.getBBox().width)
  }
  for (const h of svg?.querySelectorAll('rect.inst-hit[data-hit^="r"]') ?? []) {
    const r = rows[h.getAttribute('data-hit').slice(1)]
    if (r) r.name = h.getAttribute('aria-label') ?? ''
  }
  // the plot's start: the axis's 0°, its leftmost frame line (`.inst-fr`)
  const x0 = Math.min(...[...(svg?.querySelectorAll('line.inst-fr') ?? [])].map((l) => Number(l.getAttribute('x1'))))
  return { rows: Object.values(rows), plotX0: x0 }
}

/**
 * A cold mount of the ladder: a view switch away and back by the view keys (the Activity shows the mount again), then
 * its audit settled, so the node count T-PERF reads is the new mount's.
 */
async function switchBack(ctx) {
  const page = ctx.page
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await page.keyboard.press('1')
  await page.locator('.tab-panel:not([style*="none"]) .view-overview').waitFor()
  await page.keyboard.press('7')
  await settled(ctx, ID)
  return page
}

/** Copy as text back at rest (`data-state="idle"`), so the next copy, or the idle watch, starts from a still card. */
async function copyIdle(ctx) {
  const sel = `${CARD} .inst-h button[aria-label$=" as text"]`
  await ctx.page.waitForFunction((s) => document.querySelector(s)?.getAttribute('data-state') === 'idle', sel, { timeout: 5000 })
}

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await tabs.getByRole('tab', { selected: true }).getAttribute('aria-label')
  let eng = null

  await ctx.step('Kāraka Ladder: the card under the Cara kāraka table; T-TRAD, T-ANG, T-COUNT, T-EQ', async () => {
    await newChart(ctx, { name: REF, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await toJaimini(ctx, null)
    eng = await engineKarakas(ctx, REF)
    const k = eng.karakas
    // the card stands under the first row of cards, full width, the Cara kāraka card above it
    const place = await page.evaluate(([view, card]) => {
      const v = document.querySelector(view)
      const c = v?.querySelector(card)
      const t = v?.querySelector('section.jm-k')
      const first = v?.querySelector('.jm-row')
      if (!v || !c || !t || !first) return null
      const r = c.getBoundingClientRect()
      return { after: first.nextElementSibling?.contains(c) ?? false, below: r.top - t.getBoundingClientRect().bottom, full: Math.abs(r.width - v.getBoundingClientRect().width) < 1, minW: Number(c.getAttribute('data-min-w')) }
    }, [VIEW, CARD])
    ctx.check(!!place && place.after && place.below >= 0 && place.full && place.minW === 368, `the ladder is the full-width card under the first row, below the Cara kāraka table (${JSON.stringify(place)})`)
    // T-TRAD: the table as the pre-port build drew it, open and with the card collapsed
    await traditionManifest(ctx, 'assert', { companion: COMPANION, instrument: `${VIEW} ${CARD}` }, TRAD)
    await page.locator(`${CARD} .inst-col`).click()
    await traditionManifest(ctx, 'assert', { companion: COMPANION, instrument: `${VIEW} ${CARD}` }, TRAD)
    await page.locator(`${CARD} .inst-col`).click()
    await settled(ctx, ID)
    // T-ANG from the drawn ticks: each graha at x0 + P·advancement/30, the engine's value, within 0.01°
    const values = Object.fromEntries(k.assignments.filter((a) => a.planet && a.advancement !== null).map((a) => [a.planet, a.advancement]))
    await checkFrames(ctx, ID, { kl: { values, tol: 0.01 } })
    // T-COUNT: a tick per assigned graha, a row per assignment, Rāhu's construction under the eight-kāraka scheme
    const ticks = await countMarks(ctx, ID, 'grahaTicks', 'line.inst-tk')
    const assigned = k.assignments.filter((a) => a.planet).length
    ctx.check(ticks.registered === assigned && ticks.drawn === assigned, `T-COUNT: ${ticks.drawn} ticks drawn, ${ticks.registered} registered, for ${assigned} assigned grahas`)
    const s = await cardState(ctx)
    ctx.check(s.rows === k.assignments.length, `T-COUNT: ${s.rows} rows for the engine's ${k.assignments.length} assignments (${k.scheme})`)
    const ra = await countMarks(ctx, ID, 'rahu', 'circle.kl-ra')
    const wantRa = k.assignments.some((a) => a.planet === 'Ra') ? 1 : 0
    ctx.check(ra.registered === wantRa && ra.drawn === wantRa, `T-COUNT: Rāhu's circle ${ra.drawn} (registered ${ra.registered}) for ${wantRa}`)
    const e = await registry(ctx, ID)
    ctx.check(e.nodes <= 400, `the drawing has ${e.nodes} nodes (≤ 400, INSTRUMENTS-PORT §6.3)`)
    // T-EQ: the kāraka order and each advancement as the table writes it
    await teq(ctx, 'T-EQ at rest, the reference chart')
    // the rule line: the scheme in the companion head's wording, the kārakāṃśa rule in words (its id never shown, nor a
    // section sign); no Unverified under eight; each space at a run boundary drawn
    const rl = await page.evaluate(readRule)
    ctx.check(
      rl.tags.map((t) => `${t.text}/${t.kind}`).join(' ') === '8 kārakas/variant kārakāṃśa: Narasimha Rao/variant' &&
        rl.tags[1]?.title.startsWith('The kārakāṃśa as P. V. R. Narasimha Rao defines it, following Sanjay Rath: ') &&
        !rl.tags.some((t) => `${t.text} ${t.title}`.includes(k.karakamsha.ruleId) || /§/.test(t.title)) &&
        spacesDrawn(rl) &&
        rl.note.startsWith(`${rl.tags[0]?.text} · `) &&
        !rl.badge &&
        rl.checks === 2,
      `the rule line's tags ${rl.tags.map((t) => `[${t.text}]`).join(' ')} (spaces at run boundaries ${rl.tags.map((t) => t.spaces.join('/') || '-').join(' ')} px), the companion's note "${rl.note}" in the same wording, ${rl.checks} checks`,
    )
    for (const [w, th] of [
      [1440, 'parchment-light'],
      [1280, 'parchment-dark'],
      [1440, 'parchment-dark'],
      [1280, 'parchment-light'],
    ]) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(th)
      await settled(ctx, ID)
      await ctx.shot(`karaka-card-${w}-${th}`, page.locator(CARD))
      // the table and the card together, clipped to the window (a shot of the whole view is its scroll height, the rest
      // of it blank): the card's foot at the window's, the clip from the table, whose card head the sticky tab bar covers
      await page.locator(CARD).evaluate((el) => el.scrollIntoView({ block: 'end' }))
      await ctx.shot(`karaka-view-${w}-${th}`, [page.locator(`${COMPANION} table.jm-kt`), page.locator(CARD)])
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Kāraka Ladder: T-LINK with the Cara kāraka table, the rows by the keys, and Show how by D, ⇧D and esc', async () => {
    await toJaimini(ctx, REF)
    const ak = eng.karakas.assignments[0]
    const key = (await page.locator(`${VIEW} table.jm-kt tbody tr[data-k="${ak.karaka}"] button.jm-g .gname`).first().textContent())?.trim() ?? ''
    await linkBothWays(ctx, 'T-LINK', {
      instr: `${SVG} rect.inst-hit[data-hit="r0"]`,
      companion: `${VIEW} table.jm-kt tbody tr[data-k="${ak.karaka}"] button.jm-g`,
      linked: ':is(.kl-on, .kl-on *)',
      selected: '[aria-pressed="true"]',
      inspector: 'aside.inspector',
      key,
    })
    // the rows: one Tab stop, ↑ ↓ Home End move, Tab leaves the drawing after ↓
    const n = eng.karakas.assignments.length
    await page.locator(`${SVG} [data-hit="r0"]`).focus()
    const walk = []
    for (const [press, want] of [
      ['ArrowDown', 'r1'],
      ['End', `r${n - 1}`],
      ['ArrowUp', `r${n - 2}`],
      ['Home', 'r0'],
    ]) {
      await page.keyboard.press(press)
      const st = await cardState(ctx)
      if (st.focus !== want) walk.push(`${press} to ${st.focus} for ${want}`)
    }
    ctx.check(walk.length === 0, `↑ ↓ Home End move over the ${n} rows${walk.length ? ` (${walk.join('; ')})` : ''}`)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Tab')
    ctx.check(!(await cardState(ctx)).inDrawing, 'one Tab after ↓ leaves the drawing')
    // the roving cursor follows its graha across Show how (IN-karaka §4; review round 2: ↓ to AmK, then D, landed on the
    // second participant): ↓ to the second row, then D through the steps and back to rest
    const second = eng.karakas.assignments[1].planet
    await page.locator(`${SVG} [data-hit="r0"]`).focus()
    await page.keyboard.press('ArrowDown')
    const follow = []
    for (let n = 1; n <= 6; n++) {
      await page.keyboard.press('d')
      await settled(ctx, ID)
      const st = await cardState(ctx)
      const label = await page.evaluate((svg) => document.activeElement?.closest(svg) ? (document.activeElement.getAttribute('aria-label') ?? '') : '', SVG)
      const want = st.step === 0 || st.step === 5 ? 'r1' : st.step === 2 ? null : `g:${second}`
      // at the fold the target is the run of sign rows that holds its sign: its name lists the graha
      const ok = want === null ? st.focus?.startsWith('s:') && new RegExp(`(^|[:;.] )${second}, `).test(label) : st.focus === want
      follow.push(`${st.step}:${st.focus}${ok ? '' : ' ✗'}`)
    }
    ctx.check(!follow.some((f) => f.endsWith('✗')), `the cursor follows ${second} (row r1) across Show how and back to rest: ${follow.join(' ')}`)
    // Show how: D on, ⇧D back, esc to rest, D from step 5 to rest; the focus stays in the drawing; the caption is the note
    await page.locator(`${SVG} [tabindex="0"]`).first().focus()
    const seen = []
    const bad = []
    for (const [press, want] of [
      ['d', 1],
      ['d', 2],
      ['d', 3],
      ['d', 4],
      ['d', 5],
      ['d', 0],
      ['d', 1],
      ['d', 2],
      ['Shift+D', 1],
      ['Escape', 0],
    ]) {
      await page.keyboard.press(press)
      await settled(ctx, ID)
      const st = await cardState(ctx)
      seen.push(`${press} ${st.step}`)
      if (st.step !== want) bad.push(`${press} to step ${st.step} for ${want}`)
      if (!st.inDrawing) bad.push(`${press}: focus left the drawing (${st.focus})`)
      const kind = want === 0 || want === 5 ? 'r' : want === 2 ? 's:' : 'g:'
      if (!st.hits.length || !st.hits.every((h) => h.startsWith(kind))) bad.push(`${press}: step ${want}'s targets ${st.hits.slice(0, 3).join(' ')}`)
      if (want > 0 && !(st.how === 'Next step' && st.note.startsWith(`Show how · ${want} of 5 · `))) bad.push(`${press}: note "${st.note}", button "${st.how}"`)
    }
    ctx.check(bad.length === 0, `Show how by the keys: ${seen.join(', ')}; the focus kept in the drawing, the step's targets and caption${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
    // the button: the same steps by a click
    await page.locator(`${CARD} button.kl-how`).click()
    ctx.check((await cardState(ctx)).step === 1, 'the Show how button goes on a step')
    for (let s = 1; s <= 4; s++) {
      await goStep(ctx, s)
      await ctx.shot(`karaka-show-how-${s}-1440`, page.locator(CARD))
    }
    // R-Q: the step is the tab's: kept over a view switch and a tab switch, a new tab's at rest
    await goStep(ctx, 3)
    await ctx.openTab('Overview')
    await toJaimini(ctx, null)
    const afterView = (await cardState(ctx)).step
    await newChart(ctx, { name: POLAR, date: '21 jun 1995', time: '3:30 am', place: 'Tromsø', tz: 'Europe/Oslo' })
    await toJaimini(ctx, null)
    const other = (await cardState(ctx)).step
    await toJaimini(ctx, REF)
    const back = (await cardState(ctx)).step
    ctx.check(afterView === 3 && other === 0 && back === 3, `the Show how step is the tab's: ${afterView} after a view switch, ${other} on another tab, ${back} back on this one`)
    await goStep(ctx, 0)
  })

  await ctx.step('Kāraka Ladder: a scheme change re-sorts the rows in a card of one height', async () => {
    await toJaimini(ctx, REF)
    const h0 = (await cardState(ctx)).height
    const got = []
    try {
      // the reference chart's rows under each scheme (jaimini-misc §6.1): seven kārakas, and under sevenNoPitri the
      // table's vacant Pitṛkāraka row after MK (IN-karaka §2)
      for (const [scheme, order] of [
        ['sevenNoPitri', 'AK AmK BK MK PiK PK GK DK'],
        ['sevenMatruPutraSame', 'AK AmK BK MK/PK PiK GK DK'],
      ]) {
        await setScheme(ctx, scheme)
        await toJaimini(ctx, null)
        const st = await cardState(ctx)
        const ks = await page.locator(`${SVG} text[data-col="k"]`).allTextContents()
        const vacant = await page.locator(`${SVG} text[data-col="g"]`).evaluateAll((ts) => ts.filter((t) => t.textContent === 'vacant').map((t) => t.dataset.k).join(' '))
        const ticks = await page.locator(`${SVG} line.inst-tk`).count()
        got.push(`${scheme}: ${st.rows} rows, ${st.height.toFixed(1)} px`)
        ctx.check(
          ks.join(' ') === order && vacant === (scheme === 'sevenNoPitri' ? 'PiK' : '') && ticks === 7 && Math.abs(st.height - h0) < 0.5 && !(await page.locator(`${SVG} circle.kl-ra`).count()),
          `${scheme}: rows ${ks.join(' ')} (vacant: ${vacant || 'none'}), ${ticks} ticks, no Rāhu, the card ${st.height.toFixed(1)} px as under eight (${h0.toFixed(1)})`,
        )
        await teq(ctx, `T-EQ under ${scheme}`)
        // W6 and W17: Unverified on the rule line and the companion head with one title, the scheme in one wording
        const rl = await page.evaluate(readRule)
        const uv = rl.tags.find((t) => t.kind === 'unverified')
        ctx.check(
          !!uv &&
            uv.text === 'Unverified' &&
            uv.title.startsWith(UNVERIFIED_WHY[scheme]) &&
            !/§|seven[A-Z]/.test(uv.title) &&
            rl.badge?.shared === true &&
            rl.badge.text === 'Unverified' &&
            rl.badge.title === uv.title &&
            rl.note.startsWith(`${rl.tags[0]?.text} · `) &&
            rl.tags[0]?.text.startsWith('7 kārakas, ') &&
            spacesDrawn(rl),
          `${scheme}: the rule line's tags ${rl.tags.map((t) => `[${t.text}]`).join(' ')} ("${uv?.title ?? 'no Unverified tag'}"), the companion's note "${rl.note}" with the shared Unverified badge (${JSON.stringify(rl.badge)})`,
        )
        // the Unverified title says why in words: the engine's message names the scheme by its settings id
        await ctx.verifyNoDevStrings(`karaka under ${scheme}`)
        if (scheme === 'sevenNoPitri') {
          const pik = await page.locator(`${SVG} text[data-k="PiK"]:not([data-col="k"])`).allTextContents()
          ctx.check(pik.join(' ') === 'vacant · not in this scheme', `sevenNoPitri: the PiK row reads "${pik.join(' ')}"`)
        }
        await ctx.shot(`karaka-${scheme}-1440`, page.locator(CARD))
      }
    } finally {
      await setScheme(ctx, 'eight')
      await toJaimini(ctx, null)
    }
    ctx.check((await cardState(ctx)).rows === eng.karakas.assignments.length, `back under eight: ${(await cardState(ctx)).rows} rows (${got.join('; ')})`)
  })

  await ctx.step('Kāraka Ladder: the tie chart, `under 1″` at full precision and the engine’s tie under whole seconds of arc (IN-karaka §2)', async () => {
    await newChart(ctx, { name: TIE, date: '23 aug 1987', time: '6:16:49 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await toJaimini(ctx, null)
    const full = await engineKarakas(ctx, TIE)
    const order = full.karakas.assignments.map((a) => `${a.karaka} ${a.planet}`).slice(1, 3).join(', ')
    let at = await page.evaluate(readRows)
    const amk = at.rows.find((r) => r.k === 'AmK')
    ctx.check(
      order === 'AmK Ra, BK Mo' &&
        amk?.d === 'under 1″' &&
        amk.dTitle.startsWith('The two advancements are the same to the whole second and differ by less than 1″: the engine ranks them at full precision.') &&
        amk.name.endsWith(', margin to the next under 1 second, the same to the whole second') &&
        !at.rows.some((r) => r.d === 'tie' || r.g === 'vacant') &&
        !at.rows.some((r) => r.d === '0°00′'),
      `full precision (the default): ${order}; AmK's margin "${amk?.d}" titled "${amk?.dTitle}", named "${amk?.name}"; no tie, no vacant row, no 0°00′`,
    )
    await teq(ctx, 'T-EQ on the tie chart at full precision')
    try {
      await setSetting(ctx, 'Kāraka tie precision', 'jaimini.karaka.tiePrecision', 'arcsecond')
      await toJaimini(ctx, null)
      const sec = await engineKarakas(ctx, TIE)
      const w = sec.karakas.assignments.filter((a) => a.karaka === 'AmK').map((a) => a.planet)
      at = await page.evaluate(readRows)
      const tieRow = at.rows.find((r) => r.k === 'AmK' && r.d === 'tie')
      const vac = at.rows.find((r) => r.g === 'vacant')
      ctx.check(
        w.join(' ') === 'Mo Ra' &&
          tieRow?.dTitle === 'Mo and Ra have the same advancement, 19°34′54″: both are AmK; BK has no graha. The engine warns of this tie (jaimini-misc section 6.1)' &&
          vac?.k === 'BK' &&
          vac.end <= at.plotX0 - 4,
        `whole seconds of arc: AmK held by ${w.join(' and ')}, its margin "tie" titled "${tieRow?.dTitle}"; the vacant ${vac?.k} row's words end ${(at.plotX0 - (vac?.end ?? 0)).toFixed(1)} px before the plot (≥ 4)`,
      )
      await teq(ctx, 'T-EQ on the tie chart under whole seconds of arc')
      for (const [ww, th] of [
        [1440, 'parchment-light'],
        [1280, 'parchment-dark'],
      ]) {
        await ctx.setWindow(ww, 900)
        await ctx.setTheme(th)
        await settled(ctx, ID)
        const e = await registry(ctx, ID)
        ctx.check(!!e && e.problems.length === 0 && e.overlaps === 0 && e.crossings === 0, `the tie at ${ww}: the audit ${e ? `${e.problems.length} problems${e.problems.length ? ` (${e.problems.slice(0, 3).join('; ')})` : ''}` : 'absent'}`)
        await ctx.shot(`karaka-tie-${ww}-${th}`, page.locator(CARD))
      }
    } finally {
      await setSetting(ctx, 'Kāraka tie precision', 'jaimini.karaka.tiePrecision', 'full')
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
      await toJaimini(ctx, null)
    }
    ctx.check((await page.evaluate(readRows)).rows.find((r) => r.k === 'AmK')?.d === 'under 1″', 'the tie precision back at full precision: AmK reads under 1″ again')
  })

  await ctx.step('Kāraka Ladder: an unknown birth time (R-K): no advancement at the working instant, Show how disabled', async () => {
    await newChart(ctx, { name: UNKNOWN, date: '23 aug 1987', place: 'Chennai', tz: 'Asia/Kolkata' })
    await toJaimini(ctx, null)
    const u = await engineKarakas(ctx, UNKNOWN)
    const drawn = await page.evaluate((svg) => {
      const el = document.querySelector(svg)
      const adv = [...(el?.querySelectorAll('text[data-col="adv"]') ?? [])]
      return {
        ticks: el?.querySelectorAll('line.inst-tk').length ?? -1,
        margins: el?.querySelectorAll('path.kl-mg').length ?? -1,
        deltas: el?.querySelectorAll('text[data-col="d"]').length ?? -1,
        adv: adv.map((t) => t.firstChild?.nodeValue ?? ''),
        titled: adv.every((t) => !!t.querySelector('title')?.textContent),
      }
    }, SVG)
    const listed = (u.indeterminate ?? []).filter((x) => x === 'karakas' || x.startsWith('karakas.'))
    ctx.check(
      drawn.ticks === 0 && drawn.margins === 0 && drawn.deltas === 0 && drawn.adv.length === u.karakas.assignments.filter((a) => a.planet).length && drawn.adv.every((t) => t === 'undetermined') && drawn.titled,
      `unknown time (${listed.join(' ') || 'karakas not listed'}): no tick, margin or Δ; every advancement undetermined with its title (${JSON.stringify(drawn)})`,
    )
    const cells = await page.locator(`${VIEW} table.jm-kt tbody td:last-child`).allTextContents()
    ctx.check(cells.filter((c) => c.trim() !== '—').every((c) => c.trim() === 'undetermined'), `the table's Advanced cells read undetermined too (${cells.map((c) => c.trim()).join(', ')})`)
    await teq(ctx, 'T-EQ under an unknown time')
    // one treatment of a role (IN-karaka §7): the Kārakāṃśa card's Ātmakāraka and kārakāṃśa read undetermined where
    // the ladder's AK row and kārakāṃśa row do
    const kkCard = await page.evaluate(([view, svg]) => {
      const facts = [...(document.querySelector(`${view} section.jm-kk .jm-kv`)?.querySelectorAll('dd') ?? [])].map((dd) => dd.textContent.replace(/\s+/g, ' ').trim())
      const ladder = document.querySelector(svg)
      // a text's own words (its first child), not its <title>
      const own = (t) => (t?.firstChild?.nodeValue ?? '').trim()
      return { facts, ak: own(ladder?.querySelector('text[data-row="0"][data-col="g"]')), kk: own(ladder?.querySelector('text[data-col="kk"]')) }
    }, [VIEW, SVG])
    ctx.check(
      kkCard.facts.length === 2 && (kkCard.facts[0] === 'undetermined') === (kkCard.ak === 'undetermined') && (kkCard.facts[1] === 'undetermined') === (kkCard.kk === 'undetermined'),
      `unknown time: the Kārakāṃśa card reads ${kkCard.facts.join(' / ')}, the ladder's AK row ${kkCard.ak} and kārakāṃśa ${kkCard.kk || 'its candidates'}`,
    )
    // R-K across the view (review round 2, M7): the Rāśi dṛṣṭi and Kārakāṃśa charts' Lagna lines name no degree of the
    // working instant (the centre caption is ChartView's: model/labels.ts centreLagna, requested of S13)
    const lagna = await page.evaluate((view) => [...document.querySelectorAll(`${view} :is(section.jm-d, section.jm-kk) figure.chart svg text`)].map((t) => t.textContent.replace(/\s+/g, ' ').trim()).filter((t) => /\bLagna\b/.test(t)), VIEW)
    ctx.check(lagna.length > 0 && lagna.every((t) => !/\d+°/.test(t)), `unknown time: the Rāśi dṛṣṭi and Kārakāṃśa charts' Lagna lines name no degree of the working instant (${lagna.join(' | ')}; ChartView's centre caption, requested of S13)`)
    // an undetermined holder is named nowhere in its row: its target selects nothing (IN-karaka §5)
    // the engine's per-item rule (W14, jaiminiView `recordMarks`): a role's key, or the record's key with no item key
    const keys = u.indeterminate ?? []
    const whole = keys.includes('karakas') && !keys.some((x) => x.startsWith('karakas.'))
    const und = u.karakas.assignments.filter((a) => a.planet && (whole || keys.includes(`karakas.${a.karaka}`)))
    const hits = await page.evaluate(
      ([svg, ks]) =>
        ks.map((k) => {
          const h = document.querySelector(svg)?.querySelector(`rect.inst-hit[data-k="${k}"]`)
          return { k, p: h?.getAttribute('data-p') ?? null, role: h?.getAttribute('role') ?? null, pressed: h?.getAttribute('aria-pressed') ?? null, texts: [...(document.querySelector(svg)?.querySelectorAll(`text[data-k="${k}"]`) ?? [])].map((t) => t.getAttribute('data-p')) }
        }),
      [SVG, und.map((a) => a.karaka)],
    )
    const sel0 = await page.evaluate(() => document.querySelector('aside.inspector')?.textContent ?? '')
    if (und.length) {
      await page.locator(`${SVG} rect.inst-hit[data-k="${und[0].karaka}"]`).click()
      await page.keyboard.press('Enter')
    }
    const sel1 = await page.evaluate(() => document.querySelector('aside.inspector')?.textContent ?? '')
    ctx.check(
      und.length > 0 && hits.every((h) => h.p === '' && h.role === 'img' && h.pressed === null && h.texts.every((p) => p === '')) && sel0 === sel1,
      `unknown time: the ${und.length} rows whose holder is undetermined (${und.map((a) => a.karaka).join(' ')}) name no graha in their targets or texts, and a click or Enter selects nothing (${JSON.stringify(hits)})`,
    )
    const rl = await page.evaluate(readRule)
    const ring = await page.evaluate((card) => {
      const b = document.querySelector(card)?.querySelector('button.kl-how')
      return b ? getComputedStyle(b).borderTopStyle : null
    }, CARD)
    ctx.check(rl.checks === 0 && ring === 'dashed', `unknown time: the rule line runs no check (${rl.checks}), and the disabled Show how has a dashed ring (${ring})`)
    const st = await cardState(ctx)
    await page.locator(`${SVG} [tabindex="0"]`).first().focus()
    await page.keyboard.press('d')
    // aria-disabled: the button keeps its focus and title, so Playwright's own enabled check is passed over to press it
    await page.locator(`${CARD} button.kl-how`).click({ force: true })
    ctx.check(st.disabled && (await cardState(ctx)).step === 0 && st.note === 'Birth time unknown: no advancement is drawn', `Show how needs a birth time: the button disabled, D and a click stay at rest (note "${st.note}")`)
    for (const [w, th] of [
      [1440, 'parchment-light'],
      [1280, 'parchment-dark'],
    ]) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(th)
      await settled(ctx, ID)
      await ctx.shot(`karaka-unknown-${w}-${th}`, page.locator(CARD))
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Kāraka Ladder: T-AUDIT at rest and at each Show how step, Copy as text, T-IDLE, T-PERF and the cold view switch', async () => {
    await toJaimini(ctx, REF)
    const audit = { away: () => ctx.openTab('Overview'), back: () => toJaimini(ctx, null), keys: ['ArrowDown', 'ArrowUp', 'End', 'Home'], noProbe: 'the ladder has no probe: its rows are its targets (IN-karaka §5)' }
    for (const s of [0, 1, 2, 3, 4]) {
      await goStep(ctx, s)
      await auditInstrument(ctx, ID, audit)
      await toJaimini(ctx, null)
      ctx.check((await cardState(ctx)).step === s, `T-AUDIT ran at Show how step ${s} (0: rest)`)
    }
    await goStep(ctx, 0)
    await page.locator(`${SVG} [tabindex="0"]`).first().focus()
    await copyEqualsSpoken(ctx, ID)
    await copyIdle(ctx)
    await goStep(ctx, 2)
    await copyEqualsSpoken(ctx, ID)
    await copyIdle(ctx)
    await goStep(ctx, 0)
    await idle(ctx, ID)
    const morph = async (p) => {
      await p.locator(`${SVG} [tabindex="0"]`).first().focus()
      await p.keyboard.press('d')
      await p.waitForTimeout(700)
      await p.keyboard.press('Shift+D')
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
      press: () => page.keyboard.press('7'),
      exceptions: {},
    })
    await toJaimini(ctx, null)
  })

  await ctx.step('Kāraka Ladder: state coverage (at rest and Show how step 2 under Devanagari labels, an unknown time, a polar place, reduced motion)', async () => {
    await toJaimini(ctx, REF)
    const was = await modeNow(ctx)
    let state = 'ref'
    await stateCoverage(ctx, ID, {
      modes: {
        'at rest': async () => {
          await toJaimini(ctx, null)
          await goStep(ctx, 0)
        },
        'Show how, step 2 of 5 (the fold)': async () => {
          await toJaimini(ctx, null)
          await goStep(ctx, 2)
          const st = await cardState(ctx)
          if (state === 'unknown') ctx.check(st.step === 0 && st.disabled, 'Show how under an unknown time: disabled, the ladder at rest (IN-karaka §7)')
          else ctx.check(st.step === 2, `Show how step 2 entered (${st.step})`)
        },
      },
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
          state = 'unknown'
          await toJaimini(ctx, UNKNOWN)
          return async () => {
            state = 'ref'
            await toJaimini(ctx, REF)
          }
        },
        'polar place': async () => {
          await toJaimini(ctx, POLAR)
          return async () => toJaimini(ctx, REF)
        },
        'reduced motion': async () => {
          state = 'reduced'
          await page.emulateMedia({ reducedMotion: 'reduce' })
          return async () => {
            state = 'ref'
            await page.emulateMedia({ reducedMotion: 'no-preference' })
          }
        },
      },
      audit: { away: () => ctx.openTab('Overview'), back: () => toJaimini(ctx, null), keys: ['ArrowDown', 'ArrowUp', 'End', 'Home'], noProbe: 'the ladder has no probe: its rows are its targets (IN-karaka §5)' },
      perf: { cold: () => switchBack(ctx) },
      // T1-07's scope (the card, the table, the inspector); the view's two charts are read for their unmarked Lagna line
      // in the unknown-time step: their tokens carry W14's marked working values, which this scan cannot tell apart
      noonScopes: [CARD, COMPANION, 'aside.inspector'],
    })
    await toJaimini(ctx, REF)
    await goStep(ctx, 0)
    await devStrings(ctx, ID)
    await tabs.getByRole('tab', { name: startedOn ?? '', exact: true }).click()
  })
}
