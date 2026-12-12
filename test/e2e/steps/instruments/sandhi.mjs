/**
 * T1-06 Sandhi Ladder (S12; docs/spec/redesign/IN-sandhi.md; INSTRUMENTS-PORT §6.4): the Overview's Sandhi state on
 * charts made through the intake sheet: the reference Chennai chart at ±15 min, the Tromsø chart beyond the polar
 * limit, and the Chennai date with the time unknown. The card's plan size and its default rows; T-TIME read from the
 * drawn edges; the keys; the trial off the bus on another view; T-EQ through the trial chart (BT6) on the default rows
 * at t₀, at the flips either side of it, 10 s before one and at ±U, and over the sixteen; T-LINK both ways, a press in
 * a lane included; the Esc chain and the saved chart untouched; S12-A2 (a drag in whole seconds) and S12-A3 at every
 * height where the body scrolls; then the kit's audits, Copy as text, T-TRAD, the collapsed control row, T-IDLE,
 * T-PERF with T1-06's own budgets, the cold view switch off t₀, the polar and unknown-time layouts with the day
 * ladder's T-STATE, the other clocks of a Bombay birth before 1956, Devanagari numerals and state coverage. (The
 * intake's Expand waits for the sheet to pass its `onExpand`, a request to S7; the header chip, a request to INT.)
 *
 * One Sandhi card is open at a time: a chart tab's panels stay in the DOM while hidden, and the kit's helpers read the
 * first `[data-inst="sandhi"]`, so a step closes the card before it shows another chart tab. The chart and card helpers
 * are exported for sandhi.motion.mjs.
 */
import {
  REDUCED_HEIGHTS,
  auditInstrument,
  copyEqualsSpoken,
  devStrings,
  idle,
  perf,
  registry,
  scanNoon,
  settled,
  stateCoverage,
  traditionManifest,
  valueOf,
  viewSwitch,
} from '../../lib/instruments.mjs'

export const ID = 'sandhi'
export const CARD = `[data-inst="${ID}"]`
const PROBE = `${CARD} svg.inst-svg [data-hit="probe"]`
const CLOSE = `${CARD} button[aria-label="Close Sandhi Ladder"]`
const SHEET = '.view-birthform .bf-sheet'
const REF = 'E2E Sandhi Chennai 1987'
const POLAR = 'E2E Sandhi Tromsø 1995'
const UNKNOWN = 'E2E Sandhi Chennai, time unknown'
const BOMBAY = 'E2E Sandhi Bombay 1950'
const MIN = 60_000
const U = 15 * MIN
/** The ṣoḍaśavarga in chart varga order (IN-sandhi §2: slot 3's ties). */
const SHODASHA = ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']
/** The label language's three radios (the view bar's segmented control on the Overview). */
const LABEL_RADIOS = ['English', 'IAST', 'देवनागरी']

/**
 * sandhi/model.ts `offsetSec`, the words a trial offset is written in on the card and the slots (`+2:33`): truncated
 * toward t₀ to the second, under a second before t₀ `−0:00` (IN-sandhi §5).
 */
function offsetSec(ms) {
  const t = Math.trunc(ms / 1000) * 1000
  if (t === 0 && ms < 0) return '−0:00'
  const sign = t < 0 ? '−' : '+'
  const a = Math.abs(t)
  const h = Math.floor(a / 3_600_000)
  const m = Math.floor((a % 3_600_000) / 60_000)
  const s = String(Math.floor((a % 60_000) / 1000)).padStart(2, '0')
  return h ? `${sign}${h}:${String(m).padStart(2, '0')}:${s}` : `${sign}${m}:${s}`
}
const trialMark = (ms) => (ms === 0 ? null : `Trial ${offsetSec(ms)}`)
/** The Sandhi card's plan size at the reference viewports (IN-sandhi §2): the reference chart's four default Lagna rows. */
const PLAN = { 1440: { w: 1100, h: 306, body: 230 }, 1280: { w: 940, h: 306, body: 230 } }
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The chart tab of a name (its accessible name is the name, then `, birth time …` when one is recorded). */
export const chartTab = (ctx, name) => ctx.page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: new RegExp(`^${escapeRe(name)}(,|$)`) })

/**
 * A chart through the intake sheet: name, date, time (none when unknown), place and its zone, the uncertainty; with
 * `keepZone`, the historical dialog an Indian birth before 1956 raises (astro-core §4.5) keeps the zone's offset.
 */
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
  const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: o.place }).filter({ hasText: o.tz }).first()
  await opt.waitFor()
  await opt.click()
  await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: o.acc, exact: true }).click()
  await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
  if (o.keepZone) await page.getByRole('button', { name: /^Keep / }).click()
  await page.locator('.chart-header .chart-name', { hasText: o.name }).waitFor()
}

/** Closes the Sandhi card where one is open (its × sets the trial to t₀ and clears the selection). */
export async function closeCard(ctx) {
  if (await ctx.page.locator(CLOSE).count()) {
    await ctx.page.locator(CLOSE).click()
    await ctx.page.locator(CARD).waitFor({ state: 'detached' })
  }
}

/** Shows a chart tab by its name, the Sandhi card of the tab shown before closed first. */
export async function toChart(ctx, name) {
  await closeCard(ctx)
  await chartTab(ctx, name).click()
  await ctx.page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
}

/** The Sandhi state from ⌘K on the Overview, audited once. */
export async function openSandhi(ctx) {
  await ctx.openTab('Overview')
  if (!(await ctx.page.locator(CARD).count())) await ctx.palette('birth-time sensitivity', 'Birth-time sensitivity')
  await ctx.page.locator(CARD).waitFor()
  await settled(ctx, ID)
}

/**
 * A cold mount of the card for T-PERF: closed, then opened by ⌘K, then its audit settled, so the node count T-PERF
 * reads is the new mount's (the entry's count is written when its audits run).
 */
async function coldMount(ctx) {
  await closeCard(ctx)
  await ctx.palette('birth-time sensitivity', 'Birth-time sensitivity')
  await settled(ctx, ID)
  return ctx.page
}

/** The saved chart as the app reads it back: the ladder never changes the recorded input. */
async function savedChart(ctx, name) {
  return ctx.page.evaluate(async (n) => {
    const s = (await window.jyotish.listCharts()).value.find((c) => c.name === n)
    return s ? JSON.stringify((await window.jyotish.loadChart(s.id)).value) : null
  }, name)
}

/**
 * The engine's chart of the saved input: the recorded chart with its stability windows (`ms` null), or the trial chart
 * at t₀ + ms (BT6, `sensitivity: false`). Each varga's Lagna sign 0..11, the Moon's sign 0..11, the trial offset it
 * echoes, the windows.
 */
async function engineAt(ctx, name, ms) {
  return ctx.page.evaluate(
    async ([n, t]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const settings = (await api.getSettings()).value.calc
      const r = await api.computeChart({ input: file.input, settings, opts: t === null ? {} : { sensitivity: false, trialOffsetMs: t } })
      if (!r.ok) return null
      const lag = { D1: r.value.lagna.sign }
      for (const [k, c] of Object.entries(r.value.vargas.charts)) if (k !== 'D1') lag[k] = c.lagnaSign
      return { lag, moon: r.value.bodies.Mo.sign, s: r.value.sensitivity ?? null, trial: r.value.meta.trialOffsetMs ?? 0 }
    },
    [name, ms],
  )
}

/** The probe's offset in whole seconds (its aria-valuenow). */
const probeSec = async (ctx) => Number(await ctx.page.locator(PROBE).getAttribute('aria-valuenow'))

/**
 * What the page shows at the probe: each slot chart's id, varga, drawn Lagna and Moon (`g.lbl[data-point="As"]`,
 * `[data-point="Mo"]`, signs 1..12, returned 0..11) and trial mark; and each row's value under the probe as drawn: the stretch `[x, x + w)` that holds
 * the x of the probe's stem, the one that begins there at a shared edge (`[from, to)`); null where it is `not listed`.
 */
async function shown(ctx) {
  return ctx.page.evaluate((card) => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    const slots = [...panel.querySelectorAll('.view-overview .slots figure.chart')].map((f) => ({
      id: f.getAttribute('data-chart-id'),
      varga: f.getAttribute('data-varga'),
      lagna: Number(f.querySelector('g.lbl[data-point="As"]')?.getAttribute('data-sign') ?? NaN) - 1,
      moon: Number(f.querySelector('g.lbl[data-point="Mo"]')?.getAttribute('data-sign') ?? NaN) - 1,
      trial: f.closest('.slot')?.querySelector('.ov-trial')?.textContent ?? null,
    }))
    const stem = document.querySelector(`${card} svg.inst-svg path.sl-probe`)
    const m = /M\s*(-?[\d.]+(?:e-?\d+)?)/.exec(stem?.getAttribute('d') ?? '')
    const px = m ? Number(m[1]) : null
    const at = {}
    if (px !== null)
      for (const r of document.querySelectorAll(`${card} svg.inst-svg rect[data-row]:is(.inst-seg-a, .inst-seg-b, .sl-unl)`)) {
        const x = Number(r.getAttribute('x'))
        const w = Number(r.getAttribute('width'))
        if (!(x <= px + 1e-6 && px < x + w - 1e-6)) continue
        const id = r.getAttribute('data-row')
        if (!at[id] || x > at[id].x) at[id] = { x, value: r.hasAttribute('data-value') ? Number(r.getAttribute('data-value')) : null }
      }
    return { slots, px, rows: Object.fromEntries(Object.entries(at).map(([k, v]) => [k, v.value])) }
  }, CARD)
}

/** Waits until every slot draws the chart of the probe's offset: its `Trial …` mark, or none at t₀. */
async function slotsAt(ctx, mark) {
  await ctx.page.waitForFunction((t) => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    const marks = [...panel.querySelectorAll('.view-overview .slots .slot')].map((s) => s.querySelector('.ov-trial')?.textContent ?? null)
    return marks.length === 3 && marks.every((m) => m === t)
  }, mark)
}

/** The shown rows' ids, in order. */
const rowIds = (ctx) => ctx.page.locator(`${CARD} .sl-row`).evaluateAll((els) => els.map((x) => x.getAttribute('data-row')))

/**
 * The card's box, its body's height, whether the body scrolls or folds rows under its footer, and whether the bracket
 * line (the time ladder's 3-second read) is drawn whole in the body's view.
 */
async function cardFit(ctx) {
  return ctx.page.evaluate((card) => {
    const c = document.querySelector(card).getBoundingClientRect()
    const sc = document.querySelector(`${card} .sl-scroll`)
    const v = sc.getBoundingClientRect()
    // the bracket row's lead (`Shown rows hold as recorded`; the key line's `All 16 Lagnas hold …` is another)
    const lead = [...document.querySelectorAll(`${card} svg.inst-svg text`)].find((t) => /^(Shown|Moon) rows hold as recorded$/.test(t.textContent ?? ''))
    const br = lead?.getBoundingClientRect() ?? null
    return { w: c.width, h: c.height, body: sc.clientHeight, scrolls: sc.scrollHeight > sc.clientHeight + 0.5, fold: (document.querySelector(`${card} .sl-fold`)?.textContent ?? '') !== '', bracket: br === null ? null : br.top >= v.top - 0.5 && br.bottom <= v.bottom + 0.5 }
  }, CARD)
}

/**
 * Settings → Numerals (display.format.numerals) by the option's value ('latin' | 'devanagari'), then back to the chart
 * tab (the pattern of ashtakavarga.mjs: the value, not the catalogue's label).
 */
async function setNumerals(ctx, value) {
  const page = ctx.page
  await ctx.openSettings()
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  await find.fill('Numerals')
  const row = page.locator('.view-settings .st-results .st-row[data-key="display.format.numerals"]')
  await row.waitFor()
  await row.locator('select').selectOption(value)
  await page.waitForTimeout(200)
  await find.fill('')
  await ctx.toWorkspace()
}

/** The ladder body's scroll box, its view down to the footer's top, and the rows S12-A2 reads (viewport px). */
async function bodyBoxes(ctx) {
  return ctx.page.evaluate((card) => {
    const sc = document.querySelector(`${card} .sl-scroll`)
    const r = sc.getBoundingClientRect()
    const foot = document.querySelector(`${card} .sl-fold`)?.getBoundingClientRect().top ?? r.top + sc.clientHeight
    const box = (sel) => {
      const b = document.querySelector(sel)?.getBoundingClientRect()
      return b ? [b.top, b.bottom] : null
    }
    return { top: sc.scrollTop, scrolls: sc.scrollHeight > sc.clientHeight + 0.5, view: [r.top, foot], bar: box(`${card} .sl-cellb`), axis: box(`${card} svg.inst-svg text.sl-t0-t`) }
  }, CARD)
}

/** A pointer drag of the probe by `dx` px, from a point of its hit target inside the scrolled view. */
async function dragProbe(ctx, dx) {
  const page = ctx.page
  const hit = await page.locator(PROBE).boundingBox()
  const b0 = await bodyBoxes(ctx)
  const x = hit.x + hit.width / 2
  const y = Math.max(hit.y + 4, b0.view[0] + 4)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y, { steps: 4 })
  await page.mouse.up()
  return b0
}

/**
 * Marks the showing Overview's slots, and its Grahas table where it is shown (the card takes its place unless collapsed),
 * for the noon scan: a hidden tab's Overview and a hidden table stay in the DOM, and neither is drawn nor said.
 */
async function markNoonScope(ctx) {
  await ctx.page.evaluate(() => {
    for (const e of document.querySelectorAll('[data-sl-noon]')) e.removeAttribute('data-sl-noon')
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    for (const e of panel?.querySelectorAll('.view-overview .slots, .view-overview .panel.lower') ?? []) if (e.getClientRects().length > 0) e.setAttribute('data-sl-noon', '')
  })
}

export async function run(ctx) {
  const page = ctx.page
  let before = null
  const startedOn = await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { selected: true }).getAttribute('aria-label')

  await ctx.step('Sandhi Ladder: ⌘K Birth-time sensitivity opens it on the Overview of a chart made at ±15 min; T-TIME', async () => {
    await newChart(ctx, { name: REF, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata', acc: '±15 min' })
    before = await savedChart(ctx, REF)
    await ctx.setWindow(1440, 900)
    await openSandhi(ctx)
    const e = await engineAt(ctx, REF, null)
    // slot 3: among the sixteen, D1 and D9 excluded, the nearest listed edge to t₀, ties in chart varga order
    let best = null
    for (const v of SHODASHA) {
      if (v === 'D1' || v === 'D9') continue
      const f = e.s.facts.find((x) => x.fact === 'lagna' && x.varga === v)
      for (const at of [f.prevMs, f.nextMs]) if (at !== null && (best === null || Math.abs(at) < Math.abs(best.at))) best = { v, at }
    }
    const s = await shown(ctx)
    ctx.check(s.slots.map((x) => x.id).join(' ') === `ov-D1 ov-D9 ov-${best.v}`, `the Sandhi state's slots are D1, D9 and ${best.v}, the varga whose edge is nearest t₀ (${best.at} ms): ${s.slots.map((x) => x.id).join(', ')}`)
    // the default Lagna rows are D1, D9, D10 and slot 3's varga, in chart varga order (IN-sandhi §3)
    const ids = await rowIds(ctx)
    const want = [...SHODASHA.filter((v) => ['D1', 'D9', 'D10', best.v].includes(v)).map((v) => `lagna-${v}`), 'moonSign', 'moonNakshatra', 'moonPada', 'vara']
    ctx.check(ids.join(' ') === want.join(' '), `eight rows: the D1, D9, D10 and slot 3's ${best.v} Lagnas, the Moon's rāśi, nakṣatra and pāda, the vāra (${ids.join(', ')})`)
    // T-TIME from the drawn edges: every engine edge of the rows inside ±W is drawn within 1 s of its instant
    const def = (await registry(ctx, ID)).frameDefs.sl
    const jd0 = (def.f.t0 + def.f.t1) / 2
    const edges = await page.evaluate((card) => [...document.querySelectorAll(`${card} svg.inst-svg rect[data-row]:is(.inst-seg-a, .inst-seg-b, .sl-unl)`)].map((r) => ({ row: r.getAttribute('data-row'), x: Number(r.getAttribute('x')) })), CARD)
    const wMs = 30 * MIN
    const bad = []
    let n = 0
    for (const f of e.s.facts) {
      const row = f.fact === 'lagna' ? `lagna-${f.varga}` : f.fact
      if (!ids.includes(row)) continue
      const read = edges.filter((r) => r.row === row).map((r) => (valueOf(def, [r.x, 0]) - jd0) * 86_400_000)
      for (const at of new Set([...(f.changes ?? []).map((c) => c.atMs), f.prevMs, f.nextMs].filter((x) => x !== null && x > -wMs && x < wMs))) {
        n++
        const off = Math.min(...read.map((t) => Math.abs(t - at)))
        if (!(off <= 1000)) bad.push(`${row} at ${at} ms: the nearest drawn edge is ${off.toFixed(1)} ms away`)
      }
    }
    ctx.check(n > 0 && bad.length === 0, `T-TIME: ${n} engine edges of the ${ids.length} rows, each drawn within 1 s of its instant, read through the frame sl${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
    // the Daśā chip names its system and, in its title, what it measures (IN-sandhi §5)
    const chip = page.locator(`${CARD} .sl-chip`)
    const chipText = (await chip.textContent()) ?? ''
    const chipTitle = (await chip.getAttribute('title')) ?? ''
    ctx.check(/^Viṃśottarī [−+]?\d+\.\d d per \+1 min/.test(chipText) && chipTitle.startsWith("Viṃśottarī: the first mahādaśā's end "), `the Daśā chip names Viṃśottarī (“${chipText}”; its title “${chipTitle}”)`)
    for (const [w, th] of [
      [1440, 'parchment-light'],
      [1280, 'parchment-dark'],
      [1440, 'parchment-dark'],
      [1280, 'parchment-light'],
    ]) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(th)
      await settled(ctx, ID)
      // the plan's size (T1-06 Placement): the slots yield, so every default row and the bracket show, nothing folded
      const fit = await cardFit(ctx)
      const p = PLAN[w]
      ctx.check(
        Math.abs(fit.w - p.w) <= 1 && Math.abs(fit.h - p.h) <= 1 && fit.body === p.body && !fit.scrolls && !fit.fold && fit.bracket === true,
        `at ${w} × 900 (${th}) the card is ${fit.w.toFixed(1)} × ${fit.h.toFixed(1)} with a ${fit.body} px body (the plan's ${p.w} × ${p.h}, ${p.body}): the body ${fit.scrolls ? 'scrolls' : 'does not scroll'}, ${fit.fold ? 'rows fold under its footer' : 'no row folds'}, the bracket ${fit.bracket ? 'shows whole' : 'is out of view'}`,
      )
      // the rule line's tags (IN-sandhi §5, R22): U and where it comes from in one tag, the ayanāṃśa, the sunrise; its
      // `Rule` key whole in its box at both widths
      const rl = await page.evaluate((card) => {
        const k = document.querySelector(`${card} .inst-rule .inst-rl-k`)
        const box = document.querySelector(`${card} .inst-rule .inst-rl-what`)
        return { tags: [...document.querySelectorAll(`${card} .inst-rule .inst-tag`)].map((t) => t.textContent), k: k?.getBoundingClientRect().width ?? 0, room: box?.getBoundingClientRect().width ?? 0 }
      }, CARD)
      ctx.check(rl.tags.join(' | ') === 'U recorded ±15\u00a0min | Lahiri | sunrise: Hindu geometric' && rl.k > 0 && rl.room >= rl.k, `at ${w} × 900 the rule line's tags “${rl.tags.join('”, “')}”; its Rule key ${rl.k.toFixed(1)} px in a ${rl.room.toFixed(1)} px box`)
      await ctx.shot(`sandhi-overview-${w}-${th}`, page.locator('.tab-panel:visible .view-overview.ov-canvas'))
      await ctx.shot(`sandhi-card-${w}-${th}`, page.locator(CARD))
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Sandhi Ladder: the keys and the trial chart; T-EQ at t₀, at the flips either side of it, 10 s before one, and at ±U', async () => {
    await openSandhi(ctx)
    await page.locator(PROBE).focus()
    for (const [key, want, what] of [
      ['ArrowRight', 60, '→ +1 min'],
      ['Shift+ArrowRight', 70, '⇧→ +10 s'],
      ['ArrowUp', 130, '↑ on the probe +1 min'],
      ['PageDown', -470, 'PageDown on the probe −10 min'],
    ]) {
      await page.keyboard.press(key)
      const got = await probeSec(ctx)
      ctx.check(got === want, `${what}: the probe at ${got} s (${want})`)
    }
    await slotsAt(ctx, 'Trial −7:50')
    const status = (await page.locator('.inst-status').textContent()) ?? ''
    ctx.check(status.includes('Trial −7:50 · not the recorded time'), `the status bar reads the trial (“${status}”)`)
    await ctx.shot('sandhi-trial-1440', page.locator('.tab-panel:visible .view-overview.ov-canvas'))
    // the trial lives while the Overview shows (IN-sandhi §2): on another view the status bar and the header say
    // nothing of it; back on the Overview it is on the bus again and the slots draw it
    await ctx.openTab('Vargas')
    const away = { status: await page.locator('.inst-status').count(), chip: await page.locator('.chart-header .inst-trial').count() }
    ctx.check(away.status === 0 && away.chip === 0, `on the Vargas view no trial is shown (status bar ${away.status}, header chip ${away.chip})`)
    await ctx.openTab('Overview')
    await slotsAt(ctx, 'Trial −7:50')
    const back = (await page.locator('.inst-status').textContent()) ?? ''
    ctx.check((await probeSec(ctx)) === -470 && back.includes('Trial −7:50 · not the recorded time'), `back on the Overview the probe holds −470 s and the status bar reads the trial again (“${back}”)`)
    await page.locator(PROBE).focus()
    await page.keyboard.press('Home')
    ctx.check((await probeSec(ctx)) === 0, 'Home returns the probe to t₀')
    await slotsAt(ctx, null)
    // T-EQ on the default rows: slot 3's varga is one of them
    const shownRows = await rowIds(ctx)
    const e = await engineAt(ctx, REF, null)
    const wMs = 30 * MIN
    const listed = e.s.facts.filter((f) => shownRows.includes(f.fact === 'lagna' ? `lagna-${f.varga}` : f.fact))
    const flips = [...new Set(listed.flatMap((f) => [...(f.changes ?? []).map((c) => c.atMs), f.prevMs, f.nextMs]).filter((x) => x !== null && x > -wMs && x < wMs))].sort((a, b) => a - b)
    const next = flips.find((x) => x > 0)
    const prev = [...flips].reverse().find((x) => x < 0)
    const teq = async (label, ms) => {
      await slotsAt(ctx, trialMark(ms))
      await settled(ctx, ID)
      const sec = await probeSec(ctx)
      const v = await shown(ctx)
      const eng = await engineAt(ctx, REF, ms === 0 ? null : ms)
      const bad = []
      let rows = 0
      if (sec !== Math.trunc(ms / 1000)) bad.push(`the probe reads ${sec} s, not ${Math.trunc(ms / 1000)} s`)
      if (ms !== 0 && eng.trial !== ms) bad.push(`the engine's trial chart echoes ${eng.trial} ms`)
      // the D1 slot's Moon is the Moon rāśi row's value at the probe (T-EQ on the MOON group too)
      const d1 = v.slots.find((x) => x.varga === 'D1')
      if (!d1 || d1.moon !== v.rows.moonSign) bad.push(`the D1 slot draws the Moon in sign ${d1?.moon}, the Moon rāśi row shows ${v.rows.moonSign} at the probe`)
      if (d1 && d1.moon !== eng.moon) bad.push(`the D1 slot draws the Moon in sign ${d1.moon}, the engine ${eng.moon}`)
      for (const sl of v.slots) {
        if (sl.id === 'ov-moon') continue
        if (sl.lagna !== eng.lag[sl.varga]) bad.push(`the ${sl.varga} slot draws sign ${sl.lagna}, the engine ${eng.lag[sl.varga]}`)
        const row = v.rows[`lagna-${sl.varga}`]
        if (row === undefined || row === null) bad.push(`the ${sl.varga} row shows ${row === null ? 'not listed' : 'nothing'} at the probe`)
        else {
          rows++
          if (row !== sl.lagna) bad.push(`the ${sl.varga} row shows ${row}, its slot ${sl.lagna}`)
        }
      }
      ctx.check(bad.length === 0 && rows === 3, `T-EQ at ${label} (${ms} ms): the three slots draw the trial chart's Lagnas (${v.slots.map((x) => `${x.varga} ${x.lagna}`).join(', ')}) and their ${rows} rows show the same at the probe; the D1 slot's Moon (sign ${d1?.moon}) is the Moon rāśi row's${bad.length ? ` (${bad.join('; ')})` : ''}`)
    }
    await teq('t₀', 0)
    await page.keyboard.press(']')
    ctx.check((await probeSec(ctx)) === Math.trunc(next / 1000), `] steps to the next listed flip, ${next} ms (${await probeSec(ctx)} s)`)
    await teq('the next flip', next)
    await page.keyboard.press('Shift+ArrowLeft')
    await teq('10 s before it', next - 10_000)
    await page.keyboard.press('Home')
    await page.keyboard.press('[')
    await teq('the flip before t₀', prev)
    await page.keyboard.press('Home')
    for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowLeft')
    await teq('−U', -U)
    await page.keyboard.press('Home')
    for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowRight')
    await teq('+U', U)
    // the sixteen, and T-EQ again over them
    await page.keyboard.press('e')
    await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor()
    const n16 = await page.locator(`${CARD} .sl-row`).count()
    ctx.check(n16 === 20, `E shows the sixteen Lagnas: 20 rows (${n16})`)
    await teq('+U with the sixteen shown', U)
    await ctx.shot('sandhi-all16-at-plus-U-1440', page.locator(CARD))
    await page.keyboard.press('Home')
    await page.keyboard.press('e')
    await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor({ state: 'detached' })
  })

  await ctx.step('Sandhi Ladder: T-LINK both ways between the D9 row and the D9 slot chart', async () => {
    await openSandhi(ctx)
    const fig = 'figure.chart[data-chart-id="ov-D9"]'
    const chartState = async () =>
      page.evaluate((f) => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const el = panel.querySelector(f)
        return {
          lagna: Number(el.querySelector('g.lbl[data-point="As"]')?.getAttribute('data-sign')),
          hover: el.querySelector('svg[data-hover-sign]')?.getAttribute('data-hover-sign') ?? null,
          pressed: [...el.querySelectorAll('polygon.cell-hit[aria-pressed="true"]')].map((p) => Number(p.getAttribute('data-hit'))),
        }
      }, fig)
    // the selected rows, and the values (signs 0..11) of the D9 row's outlined stretches
    const ladder = async () => ({
      selected: await page.locator(`${CARD} .sl-row[aria-selected="true"]`).evaluateAll((els) => els.map((x) => x.getAttribute('data-row'))),
      linked: await page.locator(`${CARD} svg.inst-svg rect.sl-linked[data-row="lagna-D9"]`).evaluateAll((els) => els.map((x) => Number(x.getAttribute('data-value')))),
    })
    // the point of the Lagna house farthest from every token (the chart's hit test gives a token the pointer before its
    // house, and a token's hit reaches past its glyphs), at least 8 px inside the house, with the chart's own drawing
    // topmost there (its marks pass the pointer through; the drawing's hit test finds the house)
    const houseSpot = async (sign) =>
      page.evaluate(
        ([f, s]) => {
          const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
          const poly = panel.querySelector(`${f} polygon.cell-hit[data-hit="${s}"]`)
          const svg = poly.ownerSVGElement
          const bb = poly.getBBox()
          const ctm = poly.getScreenCTM()
          const toks = [...panel.querySelectorAll(`${f} g.lbl`)].map((g) => g.getBoundingClientRect())
          const inside = (x, y) => {
            const pt = svg.createSVGPoint()
            pt.x = x
            pt.y = y
            return poly.isPointInFill(pt)
          }
          const k = ctm.a
          let best = null
          // why no point qualifies, when none does: the grid points inside, those where another element is topmost
          const why = { inside: 0, covered: {}, best: null }
          for (let i = 1; i < 24; i++)
            for (let j = 1; j < 24; j++) {
              const x = bb.x + (bb.width * i) / 24
              const y = bb.y + (bb.height * j) / 24
              const m = 8 / k
              if (![[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].every(([dx, dy]) => inside(x + dx, y + dy))) continue
              why.inside += 1
              const pt = svg.createSVGPoint()
              pt.x = x
              pt.y = y
              const q = pt.matrixTransform(ctm)
              const top = document.elementFromPoint(q.x, q.y)
              if (top !== svg) {
                const name = top ? `${top.tagName.toLowerCase()}${top.getAttribute('class') ? `.${top.getAttribute('class').split(/\s+/).join('.')}` : ''}` : 'nothing'
                why.covered[name] = (why.covered[name] ?? 0) + 1
                continue
              }
              const d = Math.min(...toks.map((r) => Math.hypot(Math.max(0, r.left - q.x, q.x - r.right), Math.max(0, r.top - q.y, q.y - r.bottom))))
              if (best === null || d > best.d) best = { x: q.x, y: q.y, d }
            }
          why.best = best && Math.round(best.d * 10) / 10
          return best && best.d >= 8 ? { spot: best, why: null } : { spot: null, why: JSON.stringify(why) }
        },
        [fig, sign],
      )
    const row = page.locator(`${CARD} .sl-row[data-row="lagna-D9"]`)
    const lagnaCell = (L) => page.locator(`.tab-panel:visible ${fig} polygon.cell-hit[data-hit="${L}"]`)
    const clear = async () => {
      if ((await ladder()).selected.length) {
        await row.focus()
        await page.keyboard.press('Escape')
      }
      await page.mouse.move(2, 2)
    }
    const L = (await chartState()).lagna
    const found = await houseSpot(L)
    ctx.check(found.spot !== null, `the D9 chart's Lagna house (sign ${L}) has a point 8 px inside it, 8 px clear of its tokens, where it is topmost${found.why ? ` (${found.why})` : ''}`)
    await row.hover()
    const h1 = await chartState()
    const l1 = await ladder()
    const here = (await houseSpot(L)).spot
    await page.mouse.move(here.x, here.y)
    await settled(ctx, ID)
    const l2 = await ladder()
    const h2 = await chartState()
    ctx.check(
      h1.hover === String(L) && l2.linked.length > 0 && l2.linked.every((v) => v === L - 1) && l1.selected.length === 0 && l2.selected.length === 0 && h1.pressed.length === 0 && h2.pressed.length === 0,
      `T-LINK hover: the D9 row lights the D9 chart's Lagna sign ${L} (${h1.hover}); the chart's Lagna house outlines ${l2.linked.length} stretches of the D9 row, each holding sign ${L} (${l2.linked.map((v) => v + 1).join(', ') || 'none'}); nothing is selected`,
    )
    await page.mouse.move(2, 2)
    for (const [what, act] of [
      ['a click on the D9 row', () => row.click()],
      ['Enter on the D9 row', () => row.focus().then(() => page.keyboard.press('Enter'))],
      // the spot is read again here: focusing a row scrolls the Overview, so the chart may stand elsewhere by now
      [
        'a click in the D9 chart’s Lagna house',
        async () => {
          const at = (await houseSpot(L)).spot
          await page.mouse.click(at.x, at.y)
        },
      ],
      ['Enter on the D9 chart’s Lagna house', () => lagnaCell(L).focus().then(() => page.keyboard.press('Enter'))],
    ]) {
      await clear()
      await act()
      await settled(ctx, ID)
      const c = await chartState()
      const l = await ladder()
      ctx.check(c.pressed.includes(L) && l.selected.includes('lagna-D9'), `T-LINK: ${what} selects the D9 Lagna in both: the chart presses sign ${c.pressed.join(', ') || 'none'}, the ladder selects ${l.selected.join(', ') || 'no row'}`)
    }
    await clear()
    ctx.check((await chartState()).pressed.length === 0 && (await ladder()).selected.length === 0, 'T-LINK: the ladder’s second Esc clears the selection in both')
    // a press in a stretch of the D9 lane the recorded chart does not hold (IN-sandhi §6): the probe moves there and the
    // row is selected in the ladder only. The inspector reads the recorded chart, so the D9 slot (now the trial chart)
    // presses no sign, and the sign selected there at t₀ just before is cleared: no description of the trial slot's
    // sign against the recorded Lagna. The widest such stretch, at a point 16 px or more clear of the probe's stem
    await row.click()
    await settled(ctx, ID)
    const pre = await chartState()
    const spot = await page.evaluate(
      ([card, rec]) => {
        const svg = document.querySelector(`${card} svg.inst-svg`)
        const px = svg.querySelector('[data-hit="probe"]').getBoundingClientRect()
        const stem = px.left + px.width / 2
        const segs = [...svg.querySelectorAll('rect[data-row="lagna-D9"][data-value]:is(.inst-seg-a, .inst-seg-b)')]
          .map((r) => ({ b: r.getBoundingClientRect(), v: Number(r.getAttribute('data-value')) }))
          .filter((x) => x.v !== rec)
          .sort((a, b) => b.b.width - a.b.width)
        for (const s of segs)
          for (const f of [0.5, 0.25, 0.75]) {
            const x = s.b.left + s.b.width * f
            if (Math.abs(x - stem) >= 16) return { x, y: s.b.top + s.b.height / 2, v: s.v }
          }
        return null
      },
      [CARD, L - 1],
    )
    ctx.check(spot !== null, 'the D9 lane has a listed stretch the recorded chart does not hold, with a point 16 px clear of the probe')
    if (spot) {
      await page.mouse.click(spot.x, spot.y)
      await settled(ctx, ID)
      await slotsAt(ctx, trialMark((await probeSec(ctx)) * 1000))
      const c = await chartState()
      const l = await ladder()
      const sec = await probeSec(ctx)
      const ins = ((await page.locator('aside.inspector .hero .pos-sub').first().textContent().catch(() => null)) ?? '').trim()
      ctx.check(
        pre.pressed.includes(L) && sec !== 0 && l.selected.includes('lagna-D9') && c.pressed.length === 0 && c.lagna === spot.v + 1 && !/\bD9\b/.test(ins),
        `T-LINK off t₀: a press in the D9 lane's ${spot.v + 1} stretch (not the recorded ${L}) moves the probe to ${sec} s and selects the row in the ladder (${l.selected.join(', ') || 'none'}) only: the D9 slot draws the trial Lagna ${c.lagna} and presses ${c.pressed.join(', ') || 'no sign'} (sign ${pre.pressed.join(', ') || 'none'} pressed at t₀ before, now cleared), the inspector names no D9 sign (“${ins}”)`,
      )
      await page.keyboard.press('Home')
      await clear()
    }
  })

  await ctx.step('Sandhi Ladder: pins, the window, the row list and the Esc chain; the saved chart is untouched', async () => {
    await openSandhi(ctx)
    const card = page.locator(CARD)
    await page.locator(PROBE).focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('p')
    await settled(ctx, ID)
    const tag = (await card.locator('svg.inst-svg text.sl-pin-t').allTextContents()).join(' ')
    ctx.check(/^P1( \+1:00)?$/.test(tag), `P pins the probe: its tag reads “${tag}”`)
    await page.keyboard.press('+')
    ctx.check((await card.getByRole('button', { name: '±60 min', exact: true }).getAttribute('aria-pressed')) === 'true', '+ widens the window to ±60 min')
    await page.keyboard.press('-')
    ctx.check((await card.getByRole('button', { name: '±30 min', exact: true }).getAttribute('aria-pressed')) === 'true', '− narrows it back to ±30 min')
    await card.locator('.sl-row').first().focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-row'))
    ctx.check(focused === 'lagna-D10', `↓ ↓ in the row list reach the D10 row (${focused})`)
    await page.keyboard.press('Enter')
    ctx.check((await card.locator('.sl-row[aria-selected="true"]').getAttribute('data-row')) === 'lagna-D10', 'Enter selects the row')
    await settled(ctx, ID)
    ctx.check((await card.locator('svg.inst-svg rect.sl-selrow').count()) === 1, 'the selected row is outlined in the drawing')
    await page.keyboard.press('Escape')
    ctx.check((await probeSec(ctx)) === 0 && (await card.locator('.sl-row[aria-selected="true"]').count()) === 1, 'the first Esc returns the probe to t₀ and keeps the selection')
    await page.keyboard.press('Escape')
    ctx.check((await card.locator('.sl-row[aria-selected="true"]').count()) === 0, 'the second Esc clears the selection')
    await page.keyboard.press('Escape')
    await page.locator(CARD).waitFor({ state: 'detached' })
    const ids = await page.evaluate(() => [...[...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0).querySelectorAll('.view-overview .slots figure.chart')].map((f) => f.getAttribute('data-chart-id')).join(' '))
    ctx.check(ids === 'ov-D1 ov-moon ov-D9', `the third Esc closes it and the user's slots return (${ids})`)
    ctx.check((await page.locator('.inst-status').count()) === 0, 'the status bar holds no trial once it is closed')
    ctx.check((await savedChart(ctx, REF)) === before, 'the saved chart reads back identical after the session: the recorded time was never changed')
  })

  await ctx.step('S12-A2 probe drag does not scroll the body', async () => {
    await ctx.setWindow(1280, 720)
    await openSandhi(ctx)
    // the body keeps its least height in a window this short and the workspace scrolls: the card is brought into view
    await page.locator(CARD).scrollIntoViewIfNeeded()
    const b0 = await bodyBoxes(ctx)
    ctx.check(b0.scrolls, `S12-A2: at 1280 × 720 the ladder's body scrolls (scrollTop ${b0.top})`)
    const hit = await page.locator(PROBE).boundingBox()
    const x = hit.x + hit.width / 2
    const y = Math.max(hit.y + 4, b0.view[0] + 4)
    await page.mouse.move(x, y)
    await page.mouse.down()
    const tops = [(await bodyBoxes(ctx)).top]
    for (let i = 1; i <= 5; i++) {
      await page.mouse.move(x + 16 * i, y)
      tops.push((await bodyBoxes(ctx)).top)
    }
    await page.mouse.up()
    await settled(ctx, ID)
    const b1 = await bodyBoxes(ctx)
    tops.push(b1.top)
    const inView = (r) => r !== null && r[0] >= b1.view[0] - 0.5 && r[1] <= b1.view[1] + 0.5
    ctx.check(tops.every((t) => t === b0.top), `S12-A2: the drag never scrolls the body (scrollTop ${tops.join(', ')})`)
    ctx.check(inView(b1.bar) && inView(b1.axis), `S12-A2: the Varga Lagnas row and the axis row stay in view (bar ${JSON.stringify(b1.bar)}, axis ${JSON.stringify(b1.axis)}, view ${JSON.stringify(b1.view)})`)
    const dragged = await probeSec(ctx)
    ctx.check(dragged > 0, `S12-A2: the drag scrubbed the probe to ${dragged} s`)
    // a drag moves in whole seconds (IN-sandhi §5): the bus holds whole seconds, so the status bar's trial (the kit
    // writes milliseconds where there are any) and the slots' marks read the same `+m:ss`
    await slotsAt(ctx, trialMark(dragged * 1000))
    const st = (await page.locator('.inst-status').textContent()) ?? ''
    ctx.check(st.includes(`${trialMark(dragged * 1000)} · not the recorded time`), `S12-A2: the dragged trial is whole seconds: the slots read ${trialMark(dragged * 1000)} and the status bar “${st}”`)
    ctx.check(await page.evaluate((p) => document.activeElement === document.querySelector(p), PROBE), 'S12-A2: the probe holds the focus after the grab')
    await ctx.shot('sandhi-S12-A2-1280x720', page.locator(CARD))
    await page.keyboard.press('Home')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('S12-A3 the T-A11Y walk of a scrolling body: every focus whole above the footer, the body at a snap point', async () => {
    await openSandhi(ctx)
    const all = page.locator(CARD).getByRole('button', { name: 'All 16' })
    const walked = []
    // the reduced heights with the default rows, and the reference heights with the sixteen (where the body scrolls)
    for (const [w, h, sixteen] of [...REDUCED_HEIGHTS.map(([x, y]) => [x, y, false]), [1440, 900, true], [1280, 900, true]]) {
      await ctx.setWindow(w, h)
      if (((await all.getAttribute('aria-pressed')) === 'true') !== sixteen) await all.click()
      await settled(ctx, ID)
      const at = `${w} × ${h}${sixteen ? ' with the sixteen' : ''} (body ${(await cardFit(ctx)).body} px)`
      if (!(await bodyBoxes(ctx)).scrolls) {
        ctx.pass(`S12-A3: at ${at} the body does not scroll (no walk to make)`)
        continue
      }
      walked.push(at)
      await page.locator(`${CARD} .sl-scroll`).evaluate((el) => el.scrollTo(0, 0))
      const bad = []
      let steps = 0
      // two frames after each key: the focus, its box against the scrolled view (the footer lies below it), its ring,
      // and whether the body rests at a snap point or the end of the scroll
      const look = async (what, want) => {
        steps++
        const r = await page.evaluate(
          (card) =>
            new Promise((res) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                  const a = document.activeElement
                  const sc = document.querySelector(`${card} .sl-scroll`)
                  const v = sc.getBoundingClientRect()
                  const foot = document.querySelector(`${card} .sl-fold`)?.getBoundingClientRect().top ?? v.top + sc.clientHeight
                  const b = a.getBoundingClientRect()
                  const cs = getComputedStyle(a)
                  const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.stroke !== 'none' && parseFloat(cs.strokeWidth) >= 2)
                  const end = sc.scrollHeight - sc.clientHeight
                  const stops = [...sc.querySelectorAll('.sl-snap')].map((e) => parseFloat(e.style.top))
                  const kind = a.getAttribute('data-hit') === 'probe' ? 'probe' : a.classList.contains('sl-row') ? 'row' : a.classList.contains('sl-cellb') ? 'bar' : a.tagName
                  // a row option is a 24 px target over its 18 px row: the row (and its ring) is the box inset 3 px
                  const inset = kind === 'row' ? 3 : 0
                  res({ kind, row: a.getAttribute('data-row'), top: b.top + inset - v.top, bottom: b.bottom - inset - foot, view: foot - v.top, ring, st: sc.scrollTop, atSnap: [...stops, end].some((y) => Math.abs(y - sc.scrollTop) < 0.75) })
                }),
              ),
            ),
          CARD,
        )
        // the probe spans every lane: its head (the hit's top) lies in view; any other focus is whole in view
        const whole = r.kind === 'probe' ? r.top >= -0.5 && r.top < r.view : r.top >= -0.5 && r.bottom <= 0.5
        if (r.kind !== want || !r.ring || !whole || !r.atSnap) bad.push(`${what}: ${r.kind}${r.row ? ` ${r.row}` : ''} top ${r.top.toFixed(1)}, bottom ${r.bottom.toFixed(1)}, ring ${r.ring}, scrollTop ${r.st}${r.atSnap ? '' : ' (not at a snap point)'}`)
      }
      // to the bar by the keyboard (a ring shows for keyboard focus): the row list, then ⇧Tab
      await page.locator(`${CARD} .sl-row`).first().focus()
      await page.keyboard.press('Shift+Tab')
      await look('the bar', 'bar')
      await page.keyboard.press('Tab')
      await look('Tab to the row list', 'row')
      const n = await page.locator(`${CARD} .sl-row`).count()
      for (let i = 1; i < n; i++) {
        await page.keyboard.press('ArrowDown')
        await look(`↓ ${i}`, 'row')
      }
      for (let i = 1; i < n; i++) {
        await page.keyboard.press('ArrowUp')
        await look(`↑ ${i}`, 'row')
      }
      await page.keyboard.press('End')
      await look('End', 'row')
      await page.keyboard.press('Home')
      await look('Home', 'row')
      await page.keyboard.press('Tab')
      await look('Tab to the probe', 'probe')
      await page.keyboard.press('ArrowRight')
      await look('→ on the probe', 'probe')
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Shift+Tab')
      await look('⇧Tab ⇧Tab to a bar cell', 'bar')
      await page.keyboard.press('Tab')
      await look('Tab to the first row again', 'row')
      await page.keyboard.press('Escape')
      ctx.check(bad.length === 0, `S12-A3: at ${at}, ${steps} focus steps (the bar, the ${n} rows down and back, End, Home, the probe and a move of it, a bar cell, the first row): each ring in the body above the footer, its row whole, the body at a snap point${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
      await ctx.shot(`sandhi-S12-A3-${w}x${h}${sixteen ? '-all16' : ''}`, page.locator(CARD))
    }
    ctx.check(walked.length >= 2 && walked.some((x) => x.startsWith('1440 × 900 with the sixteen')) && walked.some((x) => x.startsWith('1280 × 900 with the sixteen')), `S12-A3: the walk ran at every body height that scrolls, the 900 heights with the sixteen among them (${walked.join('; ')})`)
    if ((await all.getAttribute('aria-pressed')) === 'true') await all.click()
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Sandhi Ladder: T-AUDIT, Copy as text, T-TRAD, T-IDLE, T-PERF and the cold view switch', async () => {
    await openSandhi(ctx)
    const drag = async () => {
      const b0 = await dragProbe(ctx, 40)
      ctx.check((await bodyBoxes(ctx)).top === b0.top, `the probe drag left the body where it was (scrollTop ${b0.top})`)
      await page.keyboard.press('Home')
    }
    await auditInstrument(ctx, ID, { away: () => ctx.openTab('Vargas'), back: () => ctx.openTab('Overview'), keys: ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'Home'], drag })
    await page.locator(PROBE).focus()
    await page.keyboard.press('Home')
    await copyEqualsSpoken(ctx, ID)
    // T-TRAD: the slot charts (the companion) as they stand in the Sandhi state, unchanged by collapsing the card
    await page.evaluate(() => [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0).querySelector('.view-overview .slots').setAttribute('data-trad', 'slots'))
    const rec = await traditionManifest(ctx, 'capture', { companion: '[data-trad="slots"]' })
    await traditionManifest(ctx, 'assert', { companion: '[data-trad="slots"]', instrument: CARD }, rec)
    await page.locator(`${CARD} .inst-col`).click()
    await traditionManifest(ctx, 'assert', { companion: '[data-trad="slots"]', instrument: CARD }, rec)
    // collapsed (IN-sandhi §2), the card is one 28 px control row under the Grahas table, and the table has the full
    // width again: no cell of it is cut (a box that clips holds more than it shows)
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      const col = await page.evaluate((card) => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const table = panel.querySelector('.view-overview .ov-sl-row > .panel.lower')
        const c = document.querySelector(card).getBoundingClientRect()
        const t = table?.getBoundingClientRect() ?? null
        const mid = panel.querySelector('.view-overview .ov-mid').getBoundingClientRect()
        const cut = []
        for (const e of table?.querySelectorAll('th, td, th *, td *') ?? []) {
          if (e.closest('.visually-hidden') || e.getClientRects().length === 0 || e.clientWidth === 0) continue
          if (getComputedStyle(e).overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 0.5) cut.push((e.textContent ?? '').trim())
        }
        return { card: { top: c.top, h: c.height, w: c.width }, table: t && { bottom: t.bottom, w: t.width }, mid: mid.width, cut }
      }, CARD)
      ctx.check(
        col.table !== null && col.card.h <= 30 && col.card.top >= col.table.bottom - 0.5 && Math.abs(col.table.w - col.mid) <= 1 && Math.abs(col.card.w - col.mid) <= 1 && col.cut.length === 0,
        `collapsed at ${w} × 900: the card is a ${col.card.w.toFixed(1)} × ${col.card.h.toFixed(1)} control row ${col.table && col.card.top >= col.table.bottom - 0.5 ? 'under' : 'not under'} the Grahas table, the table ${col.table ? col.table.w.toFixed(1) : 'absent'} px wide (the canvas's ${col.mid.toFixed(1)}), ${col.cut.length} cells cut${col.cut.length ? ` (${col.cut.slice(0, 4).join(', ')})` : ''}`,
      )
      await ctx.shot(`sandhi-collapsed-${w}`, page.locator('.tab-panel:visible .view-overview.ov-canvas'))
    }
    await ctx.setWindow(1440, 900)
    await page.locator(`${CARD} .inst-col`).click()
    await settled(ctx, ID)
    await idle(ctx, ID)
    const cold = () => coldMount(ctx)
    const pr = await perf(ctx, ID, { cold, focus: async (p) => p.locator(PROBE).focus(), scrubKey: 'Shift+ArrowRight' })
    // T1-06's own budgets (INSTRUMENTS-PORT §6.4 Performance): at most 800 nodes, the sixteen shown too
    for (const [w, r] of Object.entries(pr ?? {})) ctx.check(r.nodes <= 800, `${ID}: the drawing at ${w} has ${r.nodes} nodes (≤ 800, T1-06)`)
    await page.locator(PROBE).focus()
    await page.keyboard.press('Home')
    await page.keyboard.press('e')
    await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor()
    await settled(ctx, ID)
    const n16 = (await registry(ctx, ID)).nodes
    ctx.check(n16 > 0 && n16 <= 800, `${ID}: with the sixteen shown the drawing at 1440 has ${n16} nodes (≤ 800, T1-06)`)
    await page.keyboard.press('e')
    await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor({ state: 'detached' })
    // the trial chart's own budget (≤ 15 ms in the engine) is held where the engine's time can be read alone:
    // `npm run bench:host`, instrument line 1 (`BT6 trial chart`, judged)
    // the cold view switch with the probe off t₀ (T-PERF): the trial goes off the bus on the Vargas view and back on
    // the Overview, so BT6's trial chart is on the timed path; back on the Overview the slots draw it
    await page.locator(PROBE).focus()
    await page.keyboard.press('ArrowRight')
    await slotsAt(ctx, 'Trial +1:00')
    await viewSwitch(ctx, ID, {
      cold: () => ctx.openTab('Vargas'),
      busyHostB: async () => {
        await page.evaluate(async (n) => {
          const api = window.jyotish
          const s = (await api.listCharts()).value.find((c) => c.name === n)
          const file = (await api.loadChart(s.id)).value
          const settings = (await api.getSettings()).value.calc
          for (let i = 1; i <= 4; i++) void api.computeChart({ input: file.input, settings, opts: { sensitivity: false, trialOffsetMs: i * 1000 }, prefetch: true })
        }, REF)
      },
      press: () => page.keyboard.press('1'),
      exceptions: {},
    })
    await slotsAt(ctx, 'Trial +1:00')
    ctx.check((await probeSec(ctx)) === 60, `after the view switches the probe still holds +60 s and the slots draw its trial chart (${await probeSec(ctx)} s)`)
    await page.locator(PROBE).focus()
    await page.keyboard.press('Home')
    await devStrings(ctx, ID)
  })

  await ctx.step('Sandhi Ladder: the polar and unknown-time charts', async () => {
    await closeCard(ctx)
    await newChart(ctx, { name: POLAR, date: '21 jun 1995', time: '3:30 am', place: 'Tromsø', tz: 'Europe/Oslo', acc: '±15 min' })
    await openSandhi(ctx)
    const words = (await page.locator(`${CARD} svg.inst-svg`).textContent()) ?? ''
    // the engine's own words (W4, W17): the message of its SENSITIVITY_LAGNA_POLAR warning
    const note = await page.evaluate(async (n) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc, opts: {} })
      return r.ok ? (r.value.warnings.find((w) => w.code === 'SENSITIVITY_LAGNA_POLAR')?.message ?? null) : null
    }, POLAR)
    ctx.check(note !== null && words.includes(note), `polar: the one Lagna row says the engine's own words (“${note}”)`)
    ctx.check((await page.locator(`${CARD} .sl-cellb`).count()) === 0 && (await page.locator(CARD).getByRole('button', { name: 'All 16' }).count()) === 0, 'polar: no Varga Lagnas bar and no All 16')
    const ids = await page.evaluate(() => [...[...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0).querySelectorAll('.view-overview .slots figure.chart')].map((f) => f.getAttribute('data-chart-id')).join(' '))
    ctx.check(ids === 'ov-D1 ov-D9 ov-moon', `polar: slot 3 is the Candra lagna (${ids})`)
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await settled(ctx, ID)
      const fit = await cardFit(ctx)
      const n = (await rowIds(ctx)).length
      ctx.check(n === 5 && !fit.scrolls && !fit.fold && fit.bracket === true, `polar at ${w} × 900: the card is ${fit.w.toFixed(1)} × ${fit.h.toFixed(1)}, its ${n} rows and the bracket shown whole, nothing folded (body ${fit.body} px${fit.scrolls ? ', scrolls' : ''})`)
      // the drawn bracket names its unit (IN-sandhi §5): its ends are hours from t₀, keyed h:mm:ss between them
      const bra = await page.evaluate((card) => {
        const own = (t) => [...t.childNodes].filter((n) => n.nodeName !== 'title').map((n) => n.textContent).join('')
        const texts = [...document.querySelectorAll(`${card} svg.inst-svg text`)].map((t) => ({ text: own(t), r: t.getBoundingClientRect() }))
        const lead = texts.find((t) => t.text === 'Moon rows hold as recorded')
        return lead ? texts.filter((t) => Math.abs(t.r.top - lead.r.top) < 1 && t !== lead).sort((a, b) => a.r.left - b.r.left).map((t) => t.text) : []
      }, CARD)
      ctx.check(bra.length === 3 && /^Nakṣatra −\d:\d\d:\d\d$/.test(bra[0]) && bra[1] === 'h:mm:ss' && /^\+\d:\d\d:\d\d Pāda$/.test(bra[2]), `polar at ${w} × 900: the bracket row reads “${bra.join('”, “')}”, its unit key between its ends`)
    }
    await ctx.setWindow(1440, 900)
    await ctx.shot('sandhi-polar-1440', page.locator(CARD))
    await closeCard(ctx)
    await newChart(ctx, { name: UNKNOWN, date: '23 aug 1987', place: 'Chennai', tz: 'Asia/Kolkata', acc: 'unknown' })
    await openSandhi(ctx)
    const u = (await page.locator(`${CARD} svg.inst-svg`).textContent()) ?? ''
    ctx.check(u.includes('undetermined: the birth time is unknown') && u.includes('not computed: its seed is the Lagna, undetermined'), 'unknown time: the day ladder says the Lagna is undetermined and the Cara seed not computed')
    ctx.check((await page.locator(PROBE).count()) === 0 && (await page.locator('.inst-status').count()) === 0, 'unknown time: no probe and no trial')
    // the layout (IN-sandhi §7): the Candra lagna keeps the first slot and the card the slots' other two columns, every
    // row shown; the Grahas table stays under the legend at the full width
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await settled(ctx, ID)
      const fit = await cardFit(ctx)
      const lay = await page.evaluate((card) => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const fig = panel.querySelector('.view-overview .slots.ov-sl-day figure.chart[data-chart-id="ov-moon"]')?.closest('.slot')?.getBoundingClientRect() ?? null
        const c = document.querySelector(card).getBoundingClientRect()
        const t = panel.querySelector('.view-overview > .panel.lower')?.getBoundingClientRect() ?? null
        const mid = panel.querySelector('.view-overview .ov-mid').getBoundingClientRect()
        const figs = panel.querySelectorAll('.view-overview .slots figure.chart').length
        return { fig: fig && { left: fig.left, top: fig.top, right: fig.right }, card: { left: c.left, top: c.top, right: c.right, bottom: c.bottom }, table: t && { top: t.top, w: t.width }, mid: { w: mid.width, right: mid.right }, figs, inSlots: !!document.querySelector(card).closest('.slots.ov-sl-day') }
      }, CARD)
      const ok = lay.fig !== null && lay.figs === 1 && lay.inSlots && lay.card.left > lay.fig.right && Math.abs(lay.card.top - lay.fig.top) <= 1 && Math.abs(lay.card.right - lay.mid.right) <= 1 && lay.table !== null && lay.table.top >= lay.card.bottom && Math.abs(lay.table.w - lay.mid.w) <= 1
      ctx.check(ok && !fit.scrolls && !fit.fold, `unknown time at ${w} × 900: the Candra lagna in the first slot (${lay.figs} chart), the card beside it in the slots' row (${(lay.card.right - lay.card.left).toFixed(1)} px, top ${lay.fig ? (lay.card.top - lay.fig.top).toFixed(1) : '?'} px from the slot's), every row whole (body ${fit.body} px${fit.scrolls ? ', scrolls' : ''}${fit.fold ? ', rows folded' : ''}); the Grahas table under them ${lay.table ? `${lay.table.w.toFixed(1)} px wide (the canvas's ${lay.mid.w.toFixed(1)})` : 'absent'}`)
    }
    await ctx.setWindow(1440, 900)
    // T-STATE (unknown-time UT-5, UT-6): the day ladder's stretches are the engine's day ranges, each edge within 1 s
    // through the frame day; the Moon's rāśi stretches are the signs the Grahas table's day arc runs between
    const eng = await page.evaluate(async (n) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const settings = (await api.getSettings()).value.calc
      const r = await api.computeChart({ input: file.input, settings, opts: {} })
      const ut = r.ok ? r.value.unknownTime : null
      if (!ut) return null
      const edges = (xs) => xs.slice(1).map((a) => a.start)
      const bySys = (sys) => edges(ut.dashaCandidates.filter((c) => c.system === sys).map((c) => ({ start: c.utWindow.start })).sort((a, b) => a.start - b.start))
      return {
        edges: { moonSign: edges(ut.moonSigns), moonNakshatra: edges(ut.moonNakshatras), 'dasha-vimshottari': bySys('vimshottari'), 'dasha-yogini': bySys('yogini'), 'dasha-ashtottari': bySys('ashtottari') },
        signs: ut.moonSigns.map((a) => a.value),
        arc: { from: Math.floor((((ut.arcs.Mo.startLon % 360) + 360) % 360) / 30), to: Math.floor((((ut.arcs.Mo.endLon % 360) + 360) % 360) / 30) },
      }
    }, UNKNOWN)
    const dayDef = (await registry(ctx, ID)).frameDefs.day
    const drawn = await page.evaluate((card) => {
      const out = {}
      for (const r of document.querySelectorAll(`${card} svg.inst-svg rect[data-row]:is(.inst-seg-a, .inst-seg-b)`)) (out[r.getAttribute('data-row')] ??= []).push(Number(r.getAttribute('x')))
      return out
    }, CARD)
    const dayBad = []
    let dayN = 0
    for (const [row, want] of Object.entries(eng?.edges ?? {})) {
      const xs = (drawn[row] ?? []).sort((a, b) => a - b)
      const got = xs.slice(1).map((x) => valueOf(dayDef, [x, 0]))
      if (got.length !== want.length) dayBad.push(`${row}: ${got.length} drawn edges, the engine ${want.length}`)
      else
        want.forEach((jd, i) => {
          dayN++
          const off = Math.abs(got[i] - jd) * 86_400
          if (!(off <= 1)) dayBad.push(`${row} edge ${i + 1}: ${off.toFixed(2)} s off`)
        })
    }
    ctx.check(eng !== null && dayN > 0 && dayBad.length === 0, `unknown time T-STATE: ${dayN} edges of the day ladder's Moon and daśā rows, each the engine's day range edge within 1 s through the frame day${dayBad.length ? ` (${dayBad.slice(0, 4).join('; ')})` : ''}`)
    const moTitle = await page.locator('.tab-panel:visible .view-overview > .panel.lower button.row-btn[data-graha="Mo"]').locator('xpath=ancestor::tr').locator('.lon').getAttribute('title')
    const nMoon = (drawn.moonSign ?? []).length
    ctx.check(
      eng !== null && nMoon === eng.signs.length && eng.signs[0] === eng.arc.from && eng.signs[eng.signs.length - 1] === eng.arc.to && (moTitle ?? '').includes('over the birth day'),
      `unknown time T-STATE: the ${nMoon} Moon rāśi stretches drawn run from the sign the Grahas table's day arc starts in to the one it ends in (engine signs ${eng ? eng.signs.join(', ') : '?'}, arc ${eng ? `${eng.arc.from} → ${eng.arc.to}` : '?'}; the table: “${moTitle}”)`,
    )
    // T-STATE by place (R-K): the kit's scan (state coverage) reads the card, the slots, the Grahas table and the
    // inspector whole; here each element's own words, title and accessible name, so a noon value is named where it stands
    await settled(ctx, ID)
    await markNoonScope(ctx)
    const scan = (await registry(ctx, ID)).noon
    const pieces = await page.evaluate((sels) => {
      const out = []
      for (const sel of sels)
        for (const root of document.querySelectorAll(sel))
          for (const el of [root, ...root.querySelectorAll('*')]) {
            const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('')
            const text = `${own} ${el.getAttribute('title') ?? ''} ${el.getAttribute('aria-label') ?? ''}`
            if (/\d/.test(text)) out.push({ where: `${sel} ${el.tagName.toLowerCase()}${el.classList.length ? `.${[...el.classList].join('.')}` : ''}${el.closest('[data-chart-id]') ? ` in ${el.closest('[data-chart-id]').getAttribute('data-chart-id')}` : ''}`, text })
          }
      return out
    }, [CARD, '[data-sl-noon]', 'aside.inspector'])
    // and the card's Copy as text, a place of its own
    const copyButton = `${CARD} .inst-h button[aria-label$=" as text"]`
    await page.locator(copyButton).click()
    await page.waitForFunction((sel) => document.querySelector(sel)?.getAttribute('data-state') === 'copied', copyButton, { timeout: 2000 })
    pieces.push({ where: 'the card’s Copy as text', text: await ctx.app.evaluate(({ clipboard }) => clipboard.readText()) })
    // every place that shows a noon value, once, with the values found there
    const byPlace = new Map()
    for (const p of pieces) for (const f of scanNoon(p.text, scan)) byPlace.set(p.where, new Set([...(byPlace.get(p.where) ?? []), `${f.graha} ${f.found}`]))
    const at = [...byPlace].map(([where, found]) => `${where}: ${[...found].join(', ')}`)
    ctx.check(!!scan && at.length === 0, `unknown time: no noon value of a moving graha in the card, its Copy as text, the slots, the Grahas table or the inspector, element by element${at.length ? ` (${at.length} places: ${at.join('; ')})` : ''}`)
    await ctx.shot('sandhi-unknown-1440', page.locator(CARD))
    await closeCard(ctx)
  })

  await ctx.step('Sandhi Ladder: the other clocks of a Bombay birth before 1956 (IN-sandhi §4)', async () => {
    await closeCard(ctx)
    await newChart(ctx, { name: BOMBAY, date: '10 mar 1950', time: '10:30 am', place: 'Mumbai', tz: 'Asia/Kolkata', acc: '±15 min', keepZone: true })
    await openSandhi(ctx)
    // the engine's offsets: the same clock reading on clock a is offsetMinutes − a.offsetMinutes from t₀
    const eng = await page.evaluate(async (n) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc, opts: {} })
      return r.ok ? { off: r.value.time.offsetMinutes, alts: r.value.time.historicalAlternatives } : null
    }, BOMBAY)
    const clocks = (eng?.alts ?? []).map((a) => ({ label: a.label, ms: Math.round((eng.off - a.offsetMinutes) * MIN) })).filter((a) => a.ms !== 0)
    ctx.check(eng !== null && eng.off === 330 && clocks.length === 5, `the Bombay chart reads IST (UTC+05:30, ${eng?.off} min) and offers ${clocks.length} other clocks (${clocks.map((c) => `${c.label} ${offsetSec(c.ms)}`).join(', ')})`)
    // the tags and edge chips each window draws at 1440 × 900 (model words; their offsets are the engine's, read back
    // below): at ±30 the War time chip would cover the Calcutta line and is left out; at ±60 the LMT and Bombay lines,
    // 3.7 px apart, share one tag
    const WANT = {
      30: { tags: ['Calcutta time −23:20', 'Madras time +8:50'], edges: ['LMT +38:28 · Bombay time +39:00'] },
      60: { tags: ['Calcutta time −23:20', 'Madras time +8:50', 'LMT +38:28 · Bombay time +39:00'], edges: ['War time −1:00:00'] },
    }
    for (const W of [30, 60]) {
      await page.locator(CARD).getByRole('button', { name: `±${W} min`, exact: true }).click()
      await settled(ctx, ID)
      const def = (await registry(ctx, ID)).frameDefs.sl
      const jd0 = (def.f.t0 + def.f.t1) / 2
      const got = await page.evaluate((card) => {
        const svg = document.querySelector(`${card} svg.inst-svg`)
        const xOf = (p) => Number(/M\s*(-?[\d.]+(?:e-?\d+)?)/.exec(p.getAttribute('d') ?? '')?.[1] ?? NaN)
        const yMax = (p) => Math.max(...[...(p.getAttribute('d') ?? '').matchAll(/[ML]\s*-?[\d.]+(?:e-?\d+)?[\s,]+(-?[\d.]+(?:e-?\d+)?)/g)].map((m) => Number(m[1])))
        const box = (t) => t.getBBox()
        // a text's own words, without its <title>
        const own = (t) => [...t.childNodes].filter((n) => n.nodeName !== 'title').map((n) => n.textContent).join('')
        const k = svg.querySelector('text.sl-alt-k')
        return {
          lines: [...svg.querySelectorAll('path.sl-alt')].map((p) => ({ clock: p.getAttribute('data-clock'), x: xOf(p), yMax: yMax(p) })),
          tags: [...svg.querySelectorAll('text.sl-alt-t')].map((t) => ({ text: own(t), x0: box(t).x, x1: box(t).x + box(t).width })),
          arrows: svg.querySelectorAll('path.sl-alt-arw').length,
          key: [...svg.querySelectorAll('text.sl-alt-k')].map(own),
          rowMid: k ? box(k).y + box(k).height / 2 : NaN,
        }
      }, CARD)
      const inside = clocks.filter((c) => Math.abs(c.ms) < W * MIN)
      const bad = []
      for (const c of inside) {
        const near = got.lines.map((l) => Math.abs((valueOf(def, [l.x, 0]) - jd0) * 86_400_000 - c.ms))
        if (!(Math.min(...near) <= 1000)) bad.push(`${c.label} at ${offsetSec(c.ms)}: the nearest line reads ${Math.min(...near).toFixed(0)} ms off`)
      }
      // each line runs whole into the clocks row; no tag or chip comes within 3 px of a line it does not name
      for (const l of got.lines) {
        if (!(l.yMax > got.rowMid)) bad.push(`the ${l.clock} line stops at y ${l.yMax.toFixed(1)}, above the clocks row's middle ${got.rowMid.toFixed(1)}`)
        for (const t of got.tags) if (!t.text.split(' · ').some((p) => p.startsWith(`${l.clock} `)) && Math.max(t.x0 - l.x, l.x - t.x1) < 3 - 0.5) bad.push(`“${t.text}” covers the ${l.clock} line`)
      }
      const words = got.tags.map((t) => t.text)
      const want = WANT[W]
      ctx.check(
        got.lines.length === inside.length && bad.length === 0 && got.key.join() === 'Other clocks' && want.tags.every((t) => words.includes(t)) && want.edges.every((t) => words.includes(t)) && words.length === want.tags.length + want.edges.length && got.arrows === want.edges.length,
        `other clocks at ±${W} min: ${got.lines.length} dashed lines inside the window, each at its clock's instant within 1 s through the frame sl and whole into the clocks row, none under a tag or chip that does not name it${bad.length ? ` (${bad.join('; ')})` : ''}; tags and edge chips “${words.join('”, “')}” with ${got.arrows} arrows; the row's key “${got.key.join()}”`,
      )
      // the slots yield the card its whole stack, clocks row included (IN-sandhi §2), unless they stand at the 216
      // floor: then the body scrolls, and scrolled to its end it shows the bracket and the clocks row whole
      const fit = await cardFit(ctx)
      const lay = await page.evaluate((card) => {
        const canvas = [...document.querySelectorAll('.view-overview.ov-canvas')].find((c) => c.offsetParent !== null)
        const sc = document.querySelector(`${card} .sl-scroll`)
        sc.scrollTop = sc.scrollHeight
        const v = sc.getBoundingClientRect()
        const inView = (t) => { const r = t.getBoundingClientRect(); return r.height > 0 && r.top >= v.top - 0.5 && r.bottom <= v.bottom + 0.5 }
        const texts = [...document.querySelectorAll(`${card} svg.inst-svg text`)]
        // the clocks row's words and the bracket row's lead (`Shown rows hold as recorded`)
        const row = texts.filter((t) => t.matches('.sl-alt-k, .sl-alt-t') || /^(Shown|Moon) rows hold as recorded$/.test(t.textContent ?? ''))
        // no text runs under the scroll box's scrollbar: the drawing is narrower by its width (IN-sandhi §4)
        const right = v.left + sc.clientLeft + sc.clientWidth
        const under = texts.filter((t) => t.getBoundingClientRect().right > right + 0.5).map((t) => t.textContent)
        return { s: Number(canvas?.querySelector(':scope > .slots figure.chart')?.dataset.s), end: row.length > 1 && row.every(inView), under, gutter: sc.offsetWidth - sc.clientWidth }
      }, CARD)
      ctx.check(
        (lay.s > 216 ? !fit.scrolls && !fit.fold && fit.bracket === true : fit.scrolls && lay.end) && lay.under.length === 0,
        `other clocks at ±${W} min: the slots at edge ${lay.s}, the card ${fit.w.toFixed(1)} × ${fit.h.toFixed(1)} (body ${fit.body} px${fit.scrolls ? ', scrolls' : ''}${fit.fold ? ', rows folded' : ''}): ${lay.s > 216 ? 'its rows, the bracket and the clocks row whole' : `at the floor the body scrolls, and at its end the bracket and the clocks row are ${lay.end ? 'whole' : 'not whole'}`}; the scrollbar takes ${lay.gutter} px and ${lay.under.length ? `“${lay.under.join('”, “')}” run under it` : 'no text runs under it'}`,
      )
      // the shot at the scroll's end, where the clocks row is; then back to the top
      await ctx.shot(`sandhi-other-clocks-${W}-1440`, page.locator(CARD))
      await page.evaluate((card) => (document.querySelector(`${card} .sl-scroll`).scrollTop = 0), CARD)
      if (W === 30) await ctx.shot('sandhi-other-clocks-overview-1440', page.locator('.tab-panel:visible .view-overview.ov-canvas'))
    }
    // the spoken list names every clock, nearest first
    const copyButton = `${CARD} .inst-h button[aria-label$=" as text"]`
    await page.locator(copyButton).click()
    await page.waitForFunction((sel) => document.querySelector(sel)?.getAttribute('data-state') === 'copied', copyButton, { timeout: 2000 })
    const text = await ctx.app.evaluate(({ clipboard }) => clipboard.readText())
    const line = 'Other clocks, the recorded clock reading on each: Madras time +8:50; Calcutta time −23:20; Local Mean Time of birthplace +38:28; Bombay time +39:00; War time (IST + 1 h) −1:00:00'
    ctx.check(text.includes(line), `Copy as text names every other clock (“${text.split('\n').find((l) => l.startsWith('Other clocks')) ?? 'no line'}”)`)
    await page.locator(CARD).getByRole('button', { name: '±30 min', exact: true }).click()
    await closeCard(ctx)
  })

  await ctx.step('Sandhi Ladder: Devanagari labels and numerals: every figure the card draws or says in Devanagari digits', async () => {
    await toChart(ctx, REF)
    await ctx.openTab('Overview')
    const group = page.getByRole('radiogroup', { name: 'Label language' })
    let was = null
    for (const n of LABEL_RADIOS) if (await group.getByRole('radio', { name: n, exact: true }).isChecked()) was = n
    await ctx.setMode('hi')
    await setNumerals(ctx, 'devanagari')
    await openSandhi(ctx)
    // a trial, a pin and the sixteen, so the trial note, a pin tag and every bar count are drawn
    await page.locator(PROBE).focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('p')
    await page.keyboard.press('e')
    await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor()
    await settled(ctx, ID)
    const r = await page.evaluate((card) => {
      const root = document.querySelector(card)
      const latin = new Set()
      let deva = 0
      // the varga keys (`D9`) keep Latin digits across the app, as a source citation does (`astro-core section 1.4`)
      const look = (t) => {
        if (/[\u0966-\u096F]/.test(t)) deva += 1
        if (/[0-9]/.test(t.replace(/\bD\d{1,2}\b/g, '').replace(/\bastro-core section \d+(?:\.\d+)*/g, ''))) latin.add(t.trim().slice(0, 60))
      }
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = w.nextNode(); n; n = w.nextNode()) if ((n.textContent ?? '').trim()) look(n.textContent)
      for (const el of [root, ...root.querySelectorAll('*')]) for (const a of ['title', 'aria-label', 'aria-valuetext']) if (el.getAttribute(a)) look(el.getAttribute(a))
      return { deva, latin: [...latin] }
    }, CARD)
    const marks = await page.locator('.tab-panel:visible .view-overview .slots .ov-trial').allTextContents()
    ctx.check(r.deva > 0 && r.latin.length === 0 && marks.length === 3 && marks.every((m) => /[\u0966-\u096F]/.test(m) && !/[0-9]/.test(m)), `under Devanagari numerals the card's ${r.deva} texts with figures and the slots' trial marks (${marks.join(', ')}) carry no Latin digit but the varga keys${r.latin.length ? ` (${r.latin.length}: ${r.latin.slice(0, 6).join(' | ')})` : ''}`)
    await ctx.shot('sandhi-devanagari-1440', page.locator(CARD))
    await page.keyboard.press('e')
    await page.locator(`${CARD} .sl-row[data-row="lagna-D60"]`).waitFor({ state: 'detached' })
    await closeCard(ctx)
    await setNumerals(ctx, 'latin')
    await ctx.openTab('Overview')
    if (was) await group.getByRole('radio', { name: was, exact: true }).click()
  })

  await ctx.step('Sandhi Ladder: state coverage (three and sixteen Lagnas under Devanagari labels, an unknown time, a polar place, reduced motion)', async () => {
    await toChart(ctx, REF)
    let state = 'ref'
    const audit = {
      away: () => ctx.openTab('Vargas'),
      back: () => ctx.openTab('Overview'),
      get keys() {
        return state === 'unknown' ? ['ArrowDown', 'ArrowUp', 'End', 'Home'] : ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'Home']
      },
      get drag() {
        return state === 'unknown'
          ? undefined
          : async () => {
              await dragProbe(ctx, -30)
              await page.keyboard.press('Home')
            }
      },
      get noProbe() {
        return state === 'unknown' ? 'the birth time is unknown: the day ladder has no probe and no trial time (IN-sandhi §7)' : undefined
      },
    }
    const measure = {
      cold: () => coldMount(ctx),
      focus: async (p) => p.locator(PROBE).focus(),
      get scrubKey() {
        return state === 'unknown' ? undefined : 'Shift+ArrowRight'
      },
    }
    // a mode: the Sandhi state with the sixteen shown or not (no All 16 beyond the polar limit or with the time unknown)
    const sixteen = (on) => async () => {
      await openSandhi(ctx)
      const all = page.locator(CARD).getByRole('button', { name: 'All 16' })
      if ((await all.count()) && ((await all.getAttribute('aria-pressed')) === 'true') !== on) await all.click()
      await settled(ctx, ID)
      await markNoonScope(ctx)
    }
    const onChart = (name, key) => async () => {
      state = key
      await toChart(ctx, name)
      return async () => {
        state = 'ref'
        await toChart(ctx, REF)
      }
    }
    await stateCoverage(ctx, ID, {
      modes: { 'three Lagnas': sixteen(false), 'all sixteen Lagnas': sixteen(true) },
      states: {
        'labels=hi': async () => {
          await ctx.openTab('Overview')
          const group = page.getByRole('radiogroup', { name: 'Label language' })
          let was = null
          for (const n of LABEL_RADIOS) if (await group.getByRole('radio', { name: n, exact: true }).isChecked()) was = n
          await ctx.setMode('hi')
          return async () => {
            await ctx.openTab('Overview')
            if (was) await group.getByRole('radio', { name: was, exact: true }).click()
          }
        },
        'unknown time': onChart(UNKNOWN, 'unknown'),
        'polar place': onChart(POLAR, 'polar'),
        'reduced motion': async () => {
          await page.emulateMedia({ reducedMotion: 'reduce' })
          return async () => page.emulateMedia({ reducedMotion: 'no-preference' })
        },
      },
      audit,
      perf: measure,
      noonScopes: [CARD, '[data-sl-noon]', 'aside.inspector'],
    })
    await closeCard(ctx)
  })

  await ctx.step('Sandhi Ladder: the four charts it made are closed and the chart it began on shows again', async () => {
    for (const name of [BOMBAY, UNKNOWN, POLAR, REF]) {
      if (!(await chartTab(ctx, name).count())) continue
      await toChart(ctx, name)
      await ctx.palette('close chart tab', 'Close chart tab')
      await chartTab(ctx, name).waitFor({ state: 'detached' })
    }
    if (startedOn) await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: startedOn, exact: true }).click()
    ctx.check((await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { selected: true }).getAttribute('aria-label')) === startedOn, `back on ${startedOn}`)
  })
}
