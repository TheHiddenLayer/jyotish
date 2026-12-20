/**
 * T1-08 Bhāveśa Web (S17; docs/spec/redesign/IN-bhavesha.md; INSTRUMENTS-PORT §6.9): Overview's third slot when its
 * picker is on Bhāveśa, on the sample chart (Delhi 2000: the Mahā exchange of 9 and 11) and on charts made through the
 * intake sheet (the reference Chennai chart; the same date with the time unknown, every sign held over the day; Chennai
 * 16 Mar 1980 with the time unknown, the Moon changing sign; Tromsø's midnight sun). The picker; D1 and the Candra lagna
 * standing where they stood (T-TRAD); T-ANG and T-COUNT against the engine's lordship table (OV1, OV2) and its
 * parivartana items; T-EQ (each node's occupants are the companion chart's cell, in its order, or in graha order with
 * the time unknown, SCOPE C80); the readout, and the note of what the drawing left out (SCOPE C21; Chennai 13 Nov 1989,
 * a tag); the rule's
 * and the frame's words on the card at 1x; the Grahas table's Owns column equal to the engine's; T-LINK both ways (a
 * node and the D1 card's bhāva, the inspector's Bhāva) under both house mappings, and from the Candra lagna card under
 * the Moon's reference; a thread's hover marking its lord's row and REVEALing its threads; a focus change's REVEAL;
 * Follow (`F`, from the focused bhāva, a selected graha's, or bhāva 1) hop by hop along `paths[h]`, kept per tab
 * (R-Q); the states (R-N, R19, the polar frame); then the kit's audits, Copy as text, T-IDLE, T-PERF (S17-A1), the cold
 * view switch, the focus sweep (S17-A4), state coverage and the Devanagari shots.
 */
import { readFileSync } from 'node:fs'
import { SIGN_EN } from '../../lib/charts.mjs'
import { auditInstrument, axTree, checkFrames, copyEqualsSpoken, devStrings, freshTab, hostBLoad, idle, noNoonValues, perf, registry, revealProblems, revealsEnd, settled, stateCoverage, tDir, viewSwitch } from '../../lib/instruments.mjs'
import { startTab } from './sandhi.mjs'

/** T-PERF (INSTRUMENTS-PORT §6.9 Performance): the web's own node budget, under the kit's general 2500. */
const NODE_BUDGET = 300
/** The short rule as the card sets it at 1x (IN-bhavesha §3): where X's lord sits, never `X’s lord’s bhāva`. */
const SHORT_RULE = /^Rule · f\(X\) = where X’s lord is/
/** The long rule (its title, spoken line and Copy as text): the bhāva where the lord sits, as the key's thread says. */
const LONG_RULE = 'f(X) = the bhāva where X’s lord sits · whole sign · counted inclusively · nodes: no lordship'
/** The class's clause in the rule (its folded title and spoken line) where a class word is drawn: PD 6.32's, by the pair (SCOPE C91). */
const RULE_CLASS = 'an exchange classed by its two bhāvas'
/** The words that called the class a convention until wave 4, which no text of the card holds since (SCOPE C91). */
const CONVENTION = /by bhāvas|convention|classed by bhāvas \S+ and \S+ only|two bhāvas only/

const ID = 'bhavesha'
const CARD = `[data-inst="${ID}"]`
const SVG = `${CARD} svg.inst-svg`
// the showing tab's Overview (a view switched away stays in the DOM, hidden by its Activity)
const VIEW = '.tab-panel:not([style*="none"]) .view-overview'
const TABLE = `${VIEW} table.planets`
const SHEET = '.view-birthform .bf-sheet'
const SAMPLE = 'Delhi 2000 (sample)'
/** The sample chart's twin through the intake sheet, where an earlier step closed the sample's tab. */
const DELHI = 'E2E Bhavesha Delhi 2000'
/** The sample chart's input (model/sample.ts SAMPLE_INPUT): it opens unsaved, so the library has no file of it. */
const SAMPLE_INPUT = {
  name: SAMPLE,
  dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata', countryCode: 'IN', admin1: 'Delhi' },
  timeMode: 'zone',
  offsetChoice: null,
}
export const REF = 'E2E Bhavesha Chennai 1987'
const UNKNOWN = 'E2E Bhavesha Chennai, time unknown'
/** The sample's date with the time unknown: from the Candra lagna its web holds the exchange of 5 and 7. */
const DELHI_UNKNOWN = 'E2E Bhavesha Delhi 2000, time unknown'
const CHANGES = 'E2E Bhavesha Chennai 1980, time unknown'
const POLAR = 'E2E Bhavesha Tromso 1995'
/** Delhi 7 Nov 1964 10:00: a lord at home in 3, and the 4-cycle 9 → 11 → 10 → 12 that ten bhāvas lead to (IN-bhavesha §4). */
const CYCLE = 'E2E Bhavesha Delhi 1964'
/** Delhi 22 Dec 1999 11:00: a lord at home in 9, and the Dainya exchange 3 ⇄ 12 that nine bhāvas lead to. */
const LEAD = 'E2E Bhavesha Delhi 1999'
/** Chennai 13 Nov 1989 22:40: the 12th tag of house 7 (its lord in 6) has no room at the slot's edge (IN-bhavesha §4, SCOPE C21). */
const LEFT_OUT = 'E2E Bhavesha Chennai 1989'
/** INSTRUMENTS-PORT §6.9 (OV2 on CHART1, the reference chart): the readout at its first rung. */
const REF_READOUT = 'Ends: 1 ⟲ · 2 ⟲ · 11 of 12 bhāvas lead to 2'
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** A citation, kept in Latin digits under any numerals (SCOPE C23): a verse (`BPHS 4.6–4.24`, `PD 15.4, 15.20`), a section (`yogas §3.16`), a varga key (`D1`). */
const CITED = /\b(?:BPHS|PD) \d[\d.–]*(?:, \d[\d.–]*)*|§\d+(?:\.\d+)*|\bD\d{1,2}\b/g
/** The Latin figures of a text outside its citations. */
const latinFigures = (t) => (t ?? '').replace(CITED, '').match(/[0-9]+/g) ?? []
/** The grahas' English names, as the node labels say them. */
const NAME = { Su: 'Sun', Mo: 'Moon', Ma: 'Mars', Me: 'Mercury', Ju: 'Jupiter', Ve: 'Venus', Sa: 'Saturn' }
const ordinalEn = (n) => (n % 100 >= 11 && n % 100 <= 13 ? `${n}th` : `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`)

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

/** The chart tab of a name (its accessible name is the name, then `, birth time …` when one is recorded). */
export const chartTab = (ctx, name) => ctx.page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: new RegExp(`^${escapeRe(name)}(,|$)`) })

/**
 * The Delhi 2000 chart (the Mahā exchange of 9 and 11): the sample's tab where it is still open, else its twin made
 * through the intake sheet (once a run); the name of the chart to show.
 */
export async function sampleChart(ctx) {
  if (await chartTab(ctx, SAMPLE).count()) return SAMPLE
  if (!(await chartTab(ctx, DELHI).count())) await newChart(ctx, { name: DELHI, date: '1 jan 2000', time: '5:30 pm', place: 'New Delhi', tz: 'Asia/Kolkata' })
  return DELHI
}

/**
 * The second chart T-STATE covers (IK.md §16, ruling I7): test/fixtures/instrument-states.json `secondChart`'s input,
 * saved under a name of its own and opened on the Overview through the app's open hook, which reads the library afresh
 * (the palette's list does not hold a chart saved through the API), so the active tab's chart is at the fixture's
 * instant and place. The sample opens unsaved and an earlier step may close its tab, and its intake twin stands at the gazetteer's
 * New Delhi (28.62137, 77.2148), not the fixture's (28.6139, 77.209). Returns the tab's name.
 */
const SECOND = 'E2E Bhavesha second chart'
async function secondChartTab(ctx) {
  if (await chartTab(ctx, SECOND).count()) return SECOND
  const input = { ...JSON.parse(readFileSync(new URL('../../../fixtures/instrument-states.json', import.meta.url), 'utf8')).secondChart.input, name: SECOND }
  const err = await ctx.page.evaluate(async (inp) => {
    const api = window.jyotish
    if ((await api.listCharts()).value?.some((c) => c.name === inp.name)) return null
    const s = (await api.getSettings()).value
    const r = await api.computeChart({ input: inp, settings: s.calc })
    if (!r.ok) return r.error.message
    const t = r.value.time
    const resolved = { zone: t.zone, offsetMinutes: t.offsetMinutes ?? 0, offsetSource: t.offsetSource ?? 'iana', tzdataVersion: t.tzdataVersion, jdUt: t.jdUt, jdTt: t.jdTt, deltaTSeconds: t.deltaTSeconds ?? 0, jdConversion: t.jdConversion }
    const sv = await api.saveChart({ input: inp, resolved, settings: s.calc })
    return sv.ok ? null : sv.error.message
  }, input)
  ctx.check(err === null, `bhavesha: the second chart (instrument-states.json) saved as ${SECOND} (${err ?? 'ok'})`)
  await freshTab(ctx, SECOND, { section: 'overview' })
  return SECOND
}

/** The chart's tab, then its Overview with the web in the third slot, drawn and audited (or its banner shown). */
async function toWeb(ctx, name) {
  const page = ctx.page
  if (name) {
    await chartTab(ctx, name).first().click()
    await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
  }
  await ctx.openTab('Overview')
  if (!(await page.locator(`${VIEW} ${CARD}`).count())) await page.locator(`${VIEW} button.vchip-bw`).click()
  await page.locator(`${VIEW} ${CARD}`).waitFor()
  if (await page.locator(`${VIEW} ${CARD} .bw-banner`).count()) return
  await settled(ctx, ID)
}

/** Slot 3 back on the D9 (the user's default), from the web's own picker. */
async function toD9(ctx) {
  const page = ctx.page
  await ctx.openTab('Overview')
  const chip = page.locator(`${VIEW} ${CARD} button.vchip`, { hasText: /^D9$/ })
  if (await chip.count()) await chip.click()
  await page.locator(`${VIEW} ${CARD}`).waitFor({ state: 'detached' })
}

/**
 * The engine's record for a saved chart, asked as the app asks it: the lordship table (OV1, OV2), the parivartana
 * items (yogas §4.1), the reference and the unknown-time facts the states read.
 */
export async function engineOf(ctx, name) {
  return ctx.page.evaluate(async ([n, sample]) => {
    const api = window.jyotish
    const s = n === sample.name ? null : (await api.listCharts()).value.find((c) => c.name === n)
    const input = s ? (await api.loadChart(s.id)).value.input : sample
    const calc = (await api.getSettings()).value.calc
    const r = await api.computeChart({ input, settings: calc })
    if (!r.ok) return null
    const c = r.value
    return {
      b: c.bhavesha ?? null,
      unknown: c.unknownTime !== undefined,
      lagnaSign: c.lagna.sign,
      moonSign: c.bodies.Mo.sign,
      parivartana: (c.yogas?.yogas ?? []).filter((y) => /^parivartana\./.test(y.id) && y.present).map((y) => ({ id: y.id, key: y.key, participants: y.participants })),
      polar: c.warnings.find((w) => w.code === 'SENSITIVITY_LAGNA_POLAR')?.message ?? null,
      banner: c.warnings.find((w) => w.code === 'TIME_UNKNOWN')?.message ?? null,
    }
  }, [name, SAMPLE_INPUT])
}

/** The drawn threads (and loops) by their ends, the exchange strands, the chips' and tags' words, the terminal rims. */
async function drawn(ctx) {
  return ctx.page.evaluate((sel) => {
    const svg = document.querySelector(sel)
    if (!svg) return null
    const at = (q) => [...svg.querySelectorAll(q)]
    return {
      threads: at('path.bw-th[data-x]:not(.bw-fo):not(.bw-arr)').map((p) => ({ x: Number(p.dataset.x), y: Number(p.dataset.y), lord: p.dataset.lord, loop: p.classList.contains('bw-loop'), ex: p.classList.contains('bw-ex') })),
      chips: at('text.bw-chip-t').map((t) => t.firstChild?.textContent ?? ''), // the drawn word, not its <title>
      tags: at('text.bw-tag-t[data-h]').map((t) => ({ h: Number(t.dataset.h), n: Number(t.dataset.n), text: t.textContent })),
      terms: at('circle.bw-term').map((c) => Number(c.dataset.h)).sort((a, b) => a - b),
      nodes: Object.fromEntries(at('circle.bw-node').map((c) => [c.dataset.h, [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))]])),
      occupants: at('text.inst-g').map((t) => ({ h: Number(t.dataset.h), p: t.dataset.p, text: t.firstChild?.textContent ?? '', title: t.querySelector('title')?.textContent ?? null })), // the drawn graha, and its block's basis
    }
  }, SVG)
}

/** The Grahas table's Owns cells by graha (the words a reader sees), and its header's title. */
async function ownsCells(ctx) {
  return ctx.page.evaluate((sel) => {
    const t = document.querySelector(sel)
    if (!t) return null
    const col = [...t.tHead.rows[0].cells].findIndex((th) => th.textContent.startsWith('Owns'))
    const cells = {}
    for (const tr of t.tBodies[0].rows) {
      const p = tr.querySelector('[data-graha]')?.getAttribute('data-graha')
      const c = tr.cells[col].cloneNode(true)
      c.querySelectorAll('.visually-hidden').forEach((x) => x.remove())
      cells[p] = { text: c.textContent.trim(), vy: tr.cells[col].classList.contains('vy') }
    }
    const th = t.tHead.rows[0].cells[col]
    const seen = th.cloneNode(true)
    seen.querySelectorAll('.visually-hidden').forEach((x) => x.remove())
    return { title: th.getAttribute('title'), said: th.textContent, shown: seen.textContent.trim(), clipped: th.scrollWidth > th.clientWidth + 1, cells }
  }, TABLE)
}

/**
 * T-EQ (INSTRUMENTS T1-08 Tests): each node's occupants as the web draws them (`text.inst-g` by `data-h`, in document
 * order: line by line, left to right) and the natal grahas of the cells of the chart it counts from (`ov-D1`, its
 * bhāva 1 the Lagna's sign; `ov-moon`, the Moon's), As left out, in the order the cell draws them (its labels in
 * document order, any folded into a chip after them), each keyed by its bhāva.
 */
async function occupantsBoth(ctx, chartId) {
  return ctx.page.evaluate(
    ([svg, view, id]) => {
      const web = {}
      for (const t of document.querySelectorAll(`${svg} text.inst-g`)) (web[t.dataset.h] ??= []).push(t.dataset.p)
      const c = document.querySelector(`${view} [data-chart-id="${id}"]`)
      const first = Number(c?.querySelector(`g.lbl[data-point="${id === 'ov-moon' ? 'Mo' : 'As'}"]`)?.dataset.sign)
      const chart = {}
      const put = (sign, p) => {
        if (p !== 'As') (chart[((sign - first + 12) % 12) + 1] ??= []).push(p)
      }
      for (const g of c?.querySelectorAll('g.lbl[data-kind="natal"]') ?? []) put(Number(g.dataset.sign), g.dataset.point)
      for (const b of c?.querySelectorAll('g.badge-btn[data-sign][data-hidden]') ?? []) for (const x of b.dataset.hidden.split(' ').filter((y) => /^[A-Z][a-z]$/.test(y))) put(Number(b.dataset.sign), x)
      return { web, chart, first }
    },
    [SVG, VIEW, chartId],
  )
}
/** Graha order (SCOPE C80): Su Mo Ma Me Ju Ve Sa Ra Ke. */
const GRAHA_ORDER = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
async function tEq(ctx, what, chartId) {
  const { web, chart, first } = await occupantsBoth(ctx, chartId)
  const hs = [...new Set([...Object.keys(web), ...Object.keys(chart)])].sort((a, b) => a - b)
  const said = (xs) => (xs ?? []).join(' ') || 'empty'
  const set = hs.filter((h) => [...(web[h] ?? [])].sort().join() !== [...(chart[h] ?? [])].sort().join())
  const order = hs.filter((h) => (web[h] ?? []).join() !== (chart[h] ?? []).join())
  const diff = (ks) => ks.map((h) => `bhāva ${h}: web ${said(web[h])}, chart ${said(chart[h])}`).join('; ')
  ctx.check(Number.isFinite(first) && hs.length > 0 && set.length === 0, `T-EQ ${what}: each bhāva's occupants are the ${chartId} card's cell, as a set (${hs.length} occupied bhāvas${set.length ? `; ${diff(set)}` : ''})`)
  if (chartId === 'ov-moon') {
    // an unknown time (SCOPE C80): graha order, whatever the day does, each graha titled with the basis; the Candra lagna
    // chart takes the same rule (C80, C100: labels.ts `cellOrder`), so the order check against it below holds
    const d = await drawn(ctx)
    const off = hs.filter((h) => (web[h] ?? []).join() !== [...(web[h] ?? [])].sort((a, b) => GRAHA_ORDER.indexOf(a) - GRAHA_ORDER.indexOf(b)).join())
    const titles = [...new Set((d?.occupants ?? []).map((o) => o.title))]
    ctx.check(hs.length > 0 && off.length === 0 && titles.length === 1 && titles[0] === 'graha order: birth time unknown', `T-EQ ${what}: the occupants in graha order, each titled “${titles.join('”, “')}” (SCOPE C80; ${hs.map((h) => `${h}: ${said(web[h])}`).join(' · ')}${off.length ? `; not in graha order: ${off.join(', ')}` : ''})`)
  }
  ctx.check(hs.length > 0 && order.length === 0, `T-EQ ${what}: and in the ${chartId} card's order (${hs.map((h) => `${h}: ${said(web[h])}`).join(' · ')}${order.length ? `; differs: ${diff(order)}` : ''})`)
}

/**
 * IN-bhavesha §3 (wave 4, reviews 1 and 2): the frame and the key are two statements. In a corner both use, the frame's
 * rows stand KEY_ROW_GAP (20 px) from the key's, box to box; each row's box is 14 px tall, so their centres stand 34 px
 * or more apart, where the key's own rows are 15 apart (33 here: each row is read rounded, from its lines' `data-kl`, the
 * corner and the row's y as drawn). On a key row of another corner (centres within 14 px) a frame row stands
 * FRAME_ROW_GAP (40 px) or more from it, measured between the rows' drawn extents (every mark of the row: its words,
 * swatch and tags), so it never reads as the key line's next words.
 */
const FRAME_ROW_GAP = 40
async function frameApart(ctx, what) {
  const r = await ctx.page.evaluate((sv) => {
    const rows = new Map()
    for (const e of document.querySelector(sv)?.querySelectorAll('[data-kl]') ?? []) {
      const kl = e.dataset.kl
      const b = e.getBBox()
      const row = rows.get(kl) ?? { corner: kl.slice(0, 2), y: Number(kl.slice(2)), frame: false, x0: Infinity, x1: -Infinity }
      row.x0 = Math.min(row.x0, b.x)
      row.x1 = Math.max(row.x1, b.x + b.width)
      row.frame ||= e.matches('text.bw-key-fr')
      rows.set(kl, row)
    }
    const all = [...rows.values()]
    return { frame: all.filter((x) => x.frame), key: all.filter((x) => !x.frame) }
  }, SVG)
  const shared = [...new Set(r.frame.filter((f) => r.key.some((k) => k.corner === f.corner)).map((f) => f.corner))]
  const near = r.frame.flatMap((f) => r.key.filter((k) => k.corner === f.corner && Math.abs(k.y - f.y) < 33).map((k) => `${f.corner} ${f.y} against ${k.y}`))
  const rowGaps = r.frame.flatMap((f) => r.key.filter((k) => k.corner !== f.corner && Math.abs(k.y - f.y) < 14).map((k) => ({ at: `${f.corner} ${f.y} by ${k.corner} ${k.y}`, gap: Math.max(f.x0 - k.x1, k.x0 - f.x1) })))
  const close = rowGaps.filter((g) => g.gap < FRAME_ROW_GAP - 0.5)
  ctx.check(
    r.frame.length > 0 && near.length === 0 && close.length === 0,
    `${what}: the frame stands apart from the key (frame rows ${r.frame.map((f) => `${f.corner} ${f.y}`).join(', ') || 'none'}; ${shared.length ? `sharing ${shared.join(', ')}, rows 33 px or more apart` : 'a corner of its own'}${near.length ? `; too near: ${near.join(', ')}` : ''}; on a key row of another corner ${rowGaps.map((g) => `${g.at}, ${g.gap.toFixed(1)} px`).join('; ') || 'none'}${close.length ? `, under ${FRAME_ROW_GAP} px` : ''})`,
  )
}

/**
 * SCOPE C21, C64 (IN-bhavesha §4): what the drawing left out for want of room is listed. The card's note (`.bw-left`)
 * stands in r2 exactly where the layout counts something left out (`data-left` at least the items counted), its title
 * the words (`Not drawn for want of room: …`), its text one of the kit's rungs for them (the words, `N not drawn for
 * want of room`, `N not drawn`, `+N`; N in the display's numerals, `num`), drawn whole inside r2 after the readout;
 * the spoken list's last line is the words. Returns the note's text (null for none).
 */
async function noteHolds(ctx, what, num = String) {
  const c = (await registry(ctx, ID))?.counts ?? {}
  const counted = ['tagsDropped', 'chipsDropped', 'frameDropped', 'overflowChips'].reduce((a, k) => a + (c[k] ?? 0), 0) + ((c.keyShort ?? 0) || (c.keyDropped ?? 0) ? 1 : 0)
  const n = await ctx.page.evaluate((card) => {
    const r2 = document.querySelector(`${card} .chart-h .r2`)
    const el = r2?.querySelector('.bw-left')
    const ro = r2?.querySelector('.bw-ro')
    const lis = [...document.querySelectorAll(`${card} ul.inst-spoken > li`)]
    const box = (e) => e?.getBoundingClientRect()
    return el
      ? {
          text: el.textContent,
          title: el.getAttribute('title'),
          left: Number(el.dataset.left),
          rung: Number(el.dataset.rung),
          hidden: el.getAttribute('aria-hidden'),
          sr: el.nextElementSibling?.classList.contains('visually-hidden') ? el.nextElementSibling.textContent : null,
          right: box(el).right,
          r2Right: box(r2).right,
          start: box(el).left,
          roRight: ro ? box(ro).right : null,
          last: lis.at(-1)?.textContent ?? '',
        }
      : { text: null, last: lis.at(-1)?.textContent ?? '' }
  }, `${VIEW} ${CARD}`)
  if (counted === 0) {
    ctx.check(n.text === null && !/^Not drawn for want of room/.test(n.last), `${what}: nothing left out, no note (${JSON.stringify(c)})`)
    return null
  }
  const items = (n.title ?? '').replace(/^Not drawn for want of room: /, '').split('; ')
  const k = num(items.length)
  const rungs = [n.title, `${k} not drawn for want of room`, `${k} not drawn`, `+${k}`]
  ctx.check(
    n.text !== null && /^Not drawn for want of room: /.test(n.title ?? '') && n.left === items.length && items.length >= counted && rungs.includes(n.text) && n.right <= n.r2Right + 0.5 && (n.roRight === null || n.roRight <= n.start + 0.5) && n.last === `${n.title}.`,
    `${what}: the note lists what the drawing left out (${JSON.stringify(c)}): “${n.text}”, its title “${n.title}”, within r2 (${n.right?.toFixed(1)} ≤ ${n.r2Right?.toFixed(1)}), the spoken list ending “${n.last}”`,
  )
  // C86: a drawn `+N` never stands after a figure on its line (a mini node, `cycle of 4`, a focus line's `in 10`), where
  // it reads as an addend (`3 ⇄ 12 · +1` as `12 + 1`); after a word it may
  if (/^\+/.test(n.text ?? '')) {
    const before = await readoutShown(ctx)
    ctx.check(!/[0-9\u0966-\u096F]$/u.test(before), `${what}: C86, no +N after a figure (“${before} · ${n.text}”)`)
  }
  // a short note (rung > 0) is hidden from a screen reader, which reads the words beside it instead (S17 review #25):
  // a title alone is not read, and `+1` says nothing
  ctx.check(
    n.rung === rungs.indexOf(n.text) && (n.rung > 0 ? n.hidden === 'true' && n.sr === n.title : n.hidden === null && n.sr === null),
    `${what}: the note at rung ${n.rung} (“${n.text}”) is ${n.rung > 0 ? `aria-hidden (${n.hidden}), the words beside it for a screen reader (“${n.sr}”)` : `read as it stands (aria-hidden ${n.hidden}, ${n.sr === null ? 'no' : `“${n.sr}”`} beside it)`}`,
  )
  return n.text
}

/**
 * The words the card shows at 1x: the rule line's (its `Rule · …` run, as drawn) and the frame's lines in the key, and
 * whether those lines read together (one corner's column: one x, rows 15 px apart).
 */
async function cardWords(ctx) {
  return ctx.page.evaluate((card) => {
    const c = document.querySelector(card)
    // the rule's run as drawn, and its box (overflow hidden, clip): the run is clipped when the box scrolls
    const box = c?.querySelector('.inst-rule .inst-rl-what')
    const what = box?.querySelector(':scope > [aria-hidden="true"]')
    const fr = [...(c?.querySelectorAll('svg.inst-svg text.bw-key-fr') ?? [])]
    const xs = fr.map((t) => Number(t.getAttribute('x')))
    const ys = fr.map((t) => Number(t.getAttribute('y'))).sort((a, b) => a - b)
    return {
      rule: what?.textContent ?? '',
      ruleTitle: box?.getAttribute('title') ?? '',
      ruleClipped: !box || box.scrollWidth > box.clientWidth,
      together: xs.every((x) => Math.abs(x - xs[0]) <= 0.5) && ys.every((y, i) => i === 0 || Math.abs(y - ys[i - 1] - 15) <= 0.5),
      frame: fr.map((t) => t.firstChild?.textContent ?? ''),
      frameTitle: c?.querySelector('svg.inst-svg text.bw-key-fr > title')?.textContent ?? null,
      checks: [...(c?.querySelectorAll('.inst-rule .inst-rl-chk') ?? [])].map((x) => x.firstElementChild?.textContent ?? ''),
    }
  }, `${VIEW} ${CARD}`)
}

/** Slot 3's varga chips as shown, on the web's r1 (`web`) or on the chart card's. */
async function slotChips(ctx, web) {
  return ctx.page.evaluate(([s]) => [...document.querySelectorAll(s)].map((b) => b.textContent), [web ? `${VIEW} ${CARD} .chart-h .r1 .vchip-group button` : `${VIEW} .slots > .slot:nth-child(3) .chart-h .r1 .vchip-group button`])
}

/** The D9 card's chips at 1280 when it narrowed from 1440 itself (its cold row there), once the first step has read them. */
let cold1280 = null

/** The shared Varies mark's title (shell/identity.ts LAGNA_VARIES_TITLE), as the other steps spell it. */
const LAGNA_VARIES_T = 'The birth time is unknown: the Lagna changes with the birth time.'

/**
 * The key's Varies marks (W16, IN-bhavesha §3): for each frame line, its words, and the dotted rule drawn for it
 * (`line.bw-vy` of its `data-kl`): its ends and height against the drawn extent of the line's last word `undetermined`
 * (from the text's own glyph extents) and its title; null where the line has none.
 */
async function variesRules(ctx) {
  return ctx.page.evaluate((card) => {
    const c = document.querySelector(card)
    const svg = c?.querySelector('svg.inst-svg')
    const rules = [...(svg?.querySelectorAll('line.bw-vy') ?? [])]
    const lines = [...(svg?.querySelectorAll('text.bw-key-fr') ?? [])].map((t) => {
      const words = t.firstChild?.textContent ?? ''
      const r = rules.find((l) => l.getAttribute('data-kl') === t.getAttribute('data-kl'))
      if (!r) return { words, rule: null }
      const n = t.getNumberOfChars()
      const a = t.getExtentOfChar(n - 'undetermined'.length)
      const z = t.getExtentOfChar(n - 1)
      const num = (k) => Number(r.getAttribute(k))
      return { words, rule: { x1: num('x1') - a.x, x2: num('x2') - (z.x + z.width), below: num('y1') - Number(t.getAttribute('y')), level: num('y1') === num('y2'), title: r.querySelector(':scope > title')?.textContent ?? null } }
    })
    return { lines, rules: rules.length }
  }, `${VIEW} ${CARD}`)
}

/**
 * W16 (IN-bhavesha §3): the frame's `undetermined` carries the shared Varies mark, a level dotted rule under the word
 * alone (its drawn glyphs, within 1 px), 3 px under the baseline, titled as the HTML mark is; no other frame line has one.
 */
async function variesHolds(ctx, what) {
  const vr = await variesRules(ctx)
  const marked = vr.lines.filter((l) => l.words.endsWith('undetermined'))
  const fit = (r) => !!r && r.level && Math.abs(r.x1) <= 1 && Math.abs(r.x2) <= 1 && Math.abs(r.below - 3) < 1e-6 && r.title === LAGNA_VARIES_T
  ctx.check(
    marked.length === 1 && marked.every((l) => fit(l.rule)) && vr.rules === marked.length && vr.lines.every((l) => l.words.endsWith('undetermined') || l.rule === null),
    `${what}: the frame's “undetermined” carries the Varies mark (${vr.lines.map((l) => `“${l.words}”${l.rule ? ` rule ${l.rule.x1.toFixed(2)}/${l.rule.x2.toFixed(2)} px from the word's ends, ${l.rule.below.toFixed(2)} px under, title “${l.rule.title}”` : ' unmarked'}`).join('; ')}; ${vr.rules} rules)`,
  )
}

/** W16 (IN-bhavesha §9): the banner state's caption carries the Varies mark on `undetermined`, titled as everywhere. */
async function captionHolds(ctx, what) {
  const vy = await ctx.page.evaluate((c) => [...(document.querySelector(c)?.querySelectorAll('.r2 .bw-cap .vy') ?? [])].map((x) => ({ text: x.textContent, title: x.getAttribute('title') })), `${VIEW} ${CARD}`)
  ctx.check(
    vy.length === 1 && vy[0].text === 'undetermined' && vy[0].title === LAGNA_VARIES_T,
    `${what}: the caption carries the Varies mark on “undetermined” (${vy.map((x) => `“${x.text}” titled “${x.title}”`).join('; ') || 'none'})`,
  )
}

/**
 * The readout as drawn: its rung, its words, the width its ladder counted for that rung (`data-w`), the width it draws
 * (from its start to the far edge of its last mark or word; the numerals a screen reader is given are not drawn) and
 * its room.
 */
async function readoutFit(ctx) {
  return ctx.page.locator(`${VIEW} ${CARD} .bw-ro`).evaluate((el) => {
    const left = el.getBoundingClientRect().left
    let right = left
    const walk = (n) => {
      if (n.nodeType === Node.TEXT_NODE) {
        if (!n.textContent) return
        const r = document.createRange()
        r.selectNodeContents(n)
        right = Math.max(right, r.getBoundingClientRect().right)
      } else if (n.nodeType === Node.ELEMENT_NODE && !n.classList.contains('visually-hidden')) {
        if (n instanceof SVGSVGElement) right = Math.max(right, n.getBoundingClientRect().right)
        else n.childNodes.forEach(walk)
      }
    }
    el.childNodes.forEach(walk)
    return { rung: Number(el.dataset.rung), text: el.dataset.text, counted: Number(el.dataset.w), drawn: Math.round((right - left) * 10) / 10, room: el.clientWidth, scroll: el.scrollWidth }
  })
}

/** `display.sync.houseMapping` through Settings (`Same house means`), as a user sets it, then back to the chart. */
async function setHouseMapping(ctx, value) {
  const page = ctx.page
  await ctx.openSettings()
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  await find.fill('same house means')
  const row = page.locator('.view-settings .st-row[data-key$="display.sync.houseMapping"]').filter({ visible: true }).first()
  await row.waitFor({ timeout: 10_000 })
  await row.locator('select').selectOption(value)
  await find.fill('')
  await ctx.toWorkspace()
}

/** The engine's Owns by graha: the bhāvas whose lord it is, in house order (`—` for the Lagna and the nodes). */
function ownsOf(b) {
  const out = {}
  for (const p of ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']) {
    const hs = b.houses.filter((x) => x.lord === p).map((x) => x.h)
    out[p] = hs.length ? hs.join(', ') : '—'
  }
  return out
}

/**
 * Under an unknown time the Grahas table fits its panel at 1440 and 1280 in each label mode (English, IAST, Devanagari:
 * the donors' widest cells differ by mode): the day ranges and `undetermined` take the room the donor columns leave
 * (IN-bhavesha §9.1), no body cell cut to an ellipsis, the wrap not scrolling sideways. Each column's width and its
 * widest drawn cell are reported beside.
 */
async function tableFits(ctx, what) {
  const was = await modeNow(ctx)
  for (const mode of ['English', 'IAST', 'hi']) {
    await ctx.openTab('Overview')
    await ctx.setMode(mode)
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await ctx.setWindow(w, h)
      await ctx.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      const f = await ctx.page.locator(TABLE).evaluate((t) => {
        const wrap = t.parentElement
        const cut = [...t.tBodies[0].rows].flatMap((tr) =>
          [...tr.querySelectorAll('td')].filter((td) => td.scrollWidth > td.clientWidth + 1).map((td) => `${tr.querySelector('[data-graha]')?.getAttribute('data-graha')} ${td.getAttribute('data-col') ?? td.cellIndex}`),
        )
        // each column: its width and its widest drawn cell (the spoken words left out), content and padding
        const range = document.createRange()
        const ink = (el) => {
          let lo = Infinity
          let hi = -Infinity
          for (const n of el.childNodes) {
            let r = null
            if (n.nodeType === 1 && !n.classList.contains('visually-hidden')) r = n.getBoundingClientRect()
            else if (n.nodeType === 3 && n.textContent) {
              range.selectNodeContents(n)
              r = range.getBoundingClientRect()
            }
            if (r && r.width > 0) {
              lo = Math.min(lo, r.left)
              hi = Math.max(hi, r.right)
            }
          }
          return hi > lo ? hi - lo : 0
        }
        const cols = [...t.tHead.rows[0].cells].map((th, i) => {
          const head = th.cloneNode(true)
          head.querySelectorAll('.visually-hidden').forEach((x) => x.remove())
          // a column the tier drops (Motion / day under 1440: overview.css's compact tier) is named so
          if (getComputedStyle(th).display === 'none') return `${head.textContent.trim()} dropped by the tier`
          const cells = [th, ...[...t.tBodies[0].rows].map((tr) => tr.cells[i])]
          const need = Math.max(...cells.map((c) => {
            const cs = getComputedStyle(c)
            return ink(c.querySelector(':scope > .th-sort, :scope > .row-btn > .rb') ?? c) + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
          }))
          return `${head.textContent.trim()} ${Math.round(th.getBoundingClientRect().width)}/${Math.ceil(need)}`
        })
        return { sw: wrap.scrollWidth, cw: wrap.clientWidth, cut, cols }
      })
      ctx.check(f.sw <= f.cw && f.cut.length === 0, `${what}, ${mode} labels at ${w}: the Grahas table fits its panel, the ranges and undetermined whole (table ${f.sw} in ${f.cw} px; cut: ${f.cut.join(', ') || 'none'}; width/widest: ${f.cols.join(', ')})`)
    }
  }
  await ctx.setWindow(1440, 900)
  await ctx.openTab('Overview')
  await ctx.setMode(was)
}

/**
 * The bhāva the follow stands at: its ring (`data-follow`, outside the motion layer) and the drawn node under the
 * ring's centre (`h` null where none is), or null with no follow. At rest the dot is not drawn: it would stand on the
 * node's numeral (IN-bhavesha §5).
 */
async function followNode(ctx) {
  return ctx.page.evaluate((sel) => {
    const svg = document.querySelector(sel)
    const ring = [...(svg?.querySelectorAll('circle.bw-focus[data-follow]') ?? [])].find((c) => !c.closest('[data-layer="motion"]'))
    if (!ring) return null
    const at = Number(ring.dataset.follow)
    const node = svg.querySelector(`circle.bw-node[data-h="${at}"]`)
    const d = node ? Math.hypot(Number(node.getAttribute('cx')) - Number(ring.getAttribute('cx')), Number(node.getAttribute('cy')) - Number(ring.getAttribute('cy'))) : Infinity
    return { h: d <= 0.01 ? at : null, dots: svg.querySelectorAll('circle.bw-dot').length }
  }, SVG)
}

/** The label language the Overview's segmented control shows (the value `ctx.setMode` takes). */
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

/**
 * A view switch away (Vargas) and back to the Overview, the web audited: the Overview stays mounted in its `<Activity>`,
 * so the web is shown again, not laid out again (R-Q's persistence across a view switch).
 */
async function switchBack(ctx) {
  const page = ctx.page
  await page.evaluate(() => document.activeElement?.blur?.())
  await page.keyboard.press('2')
  await page.locator('.tab-panel:not([style*="none"]) .view-vargas').waitFor()
  await page.keyboard.press('1')
  await page.locator(`${VIEW} ${CARD}`).waitFor()
  await settled(ctx, ID)
  return page
}

/**
 * A cold mount of the web (T-PERF): slot 3 to the D9, so the card unmounts, then back to the web from the D9 card's
 * chips, so the mount and its layout (the fan, the words, the key) run afresh; the pointer parked and the focus let go,
 * so neither stands on the card.
 */
export async function remount(ctx) {
  const page = ctx.page
  await toD9(ctx)
  await page.locator(`${VIEW} button.vchip-bw`).click()
  await page.locator(`${VIEW} ${CARD}`).waitFor()
  await page.mouse.move(1, 1)
  await page.evaluate(() => document.activeElement?.blur?.())
  return page
}

/**
 * SCOPE C21 for the focus line: drawn in the key, or, where the key has no corner for it, said in the readout
 * (`data-focus`), never dropped. In the readout it is drawn with the graha's abbreviation and said with its name, the
 * same line (IN-bhavesha §4): a screen reader says `Sa` as a syllable.
 */
async function focusLineSaid(ctx, h, what) {
  const r = await ctx.page.evaluate(
    ([svg, card]) => {
      const ro = document.querySelector(`${card} .bw-ro`)
      const key = [...(document.querySelector(svg)?.querySelectorAll('text.bw-key-f') ?? [])].filter((t) => !t.closest('[data-layer="motion"]'))
      return { key: key.map((t) => t.firstChild?.textContent ?? ''), ro: ro?.dataset.focus ?? null, roText: ro?.dataset.text ?? '' }
    },
    [SVG, CARD],
  )
  ctx.check(
    (r.key.length === 1 && r.ro === null) || (r.key.length === 0 && r.ro === String(h) && r.roText !== ''),
    `${what}: bhāva ${h}'s focus line ${r.key.length ? `in the key (“${r.key.join(' / ')}”)` : r.ro ? `in the readout (“${r.roText}”), the key having no corner for it` : 'nowhere'}${r.key.length && r.ro ? ', and in the readout too' : ''}`,
  )
  if (r.ro === null) return
  // the drawn line's graha (`Sa`, `श` under Devanagari labels) said by its name, the rest of the line word for word
  const said = await readoutSaid(ctx)
  const cut = (t) => t.search(/,| lords /)
  const name = said.slice(0, cut(said))
  ctx.check(
    Object.values(NAME).includes(name) && cut(r.roText) > 0 && said.slice(cut(said)) === r.roText.slice(cut(r.roText)),
    `${what}: the readout's focus line is said with the graha's name (“${said}”), drawn “${r.roText}”`,
  )
}

/**
 * The readout as a screen reader hears it: its words and each mini node's numeral (visually hidden beside the drawing),
 * the drawings and anything `aria-hidden` left out, its spaces kept (word-bounded, so `lead to 312` cannot pass for
 * `lead to 3 and 12`).
 */
async function readoutSaid(ctx) {
  return ctx.page.locator(`${VIEW} ${CARD} .bw-ro`).evaluate((el) => {
    const c = el.cloneNode(true)
    c.querySelectorAll('svg, [aria-hidden="true"]').forEach((x) => x.remove())
    return c.textContent.replace(/\s+/g, ' ').trim()
  })
}

/**
 * The readout's words as drawn: its runs, each mini node's drawn numeral, the drawn marks as `→` and `⇄` (the arrow's
 * 10 px box, the exchange mark's 11), the words for a screen reader left out.
 */
async function readoutShown(ctx) {
  return ctx.page.locator(`${VIEW} ${CARD} .bw-ro`).evaluate((el) => {
    const c = el.cloneNode(true)
    c.querySelectorAll('.visually-hidden').forEach((x) => x.remove())
    c.querySelectorAll('svg').forEach((x) => x.replaceWith(x.classList.contains('bw-i') ? (x.getAttribute('width') === '11' ? ' ⇄ ' : ' → ') : ` ${x.querySelector('text')?.textContent ?? ''} `))
    return c.textContent.replace(/\s+/g, ' ').trim()
  })
}

/**
 * A class chip is drawn wherever it has a place (IN-bhavesha §3, wave 4; SCOPE C91): every one of the chart's `classed`
 * class words is on a chip or counted `chipsDropped` (no place for it) and then listed in the note's words; none is
 * held back for the readout's sake, and the readout draws no convention after it.
 */
async function chipsPlaced(ctx, what, classed) {
  const chips = await ctx.page.locator(`${SVG} text.bw-chip-t`).evaluateAll((ts) => ts.map((t) => t.firstChild?.textContent ?? ''))
  const shown = await readoutShown(ctx)
  const dropped = (await registry(ctx, ID))?.counts?.chipsDropped ?? 0
  const title = await ctx.page.evaluate((sel) => document.querySelector(sel)?.getAttribute('title') ?? '', `${VIEW} ${CARD} .bw-left`)
  const listed = [...title.matchAll(/the class word of the exchange of/g)].length
  ctx.check(
    chips.length + dropped === classed && listed === dropped && !CONVENTION.test(shown),
    `${what}: a class chip is drawn wherever it has a place (chips ${chips.join(', ') || 'none'} of ${classed}${dropped ? `, ${dropped} with no place, ${listed} listed` : ''}; readout “${shown}”)`,
  )
  return chips
}

/** The shots of the card at rest: how many were taken, and the names of any taken while Copy as text was not idle. */
const restShots = { taken: 0, copied: [] }

/**
 * A shot of the card at rest: Copy as text says `copied` for 1.2 s after a press (CopyAsText's COPIED_MS), so a shot
 * taken straight after a Copy as text check showed the copied state, not the card (S17 review #15, #17, #23). Waits up to 4 s for
 * the button's `data-state="idle"` (`failed` holds as long), records a shot taken without it, then takes the shot (the
 * whole view without a locator).
 */
async function shotAtRest(ctx, name, locator) {
  const sel = `${VIEW} ${CARD} .inst-h button[aria-label$=" as text"]`
  const idle = await ctx.page
    .waitForFunction((s) => (document.querySelector(s)?.getAttribute('data-state') ?? 'idle') === 'idle', sel, { timeout: 4000 })
    .then(() => true)
    .catch(() => false)
  restShots.taken += 1
  if (!idle) restShots.copied.push(name)
  await (locator ? ctx.shot(name, locator) : ctx.shot(name))
}

/**
 * The readout's words for where the largest basin's chains end, as a screen reader hears them: a lord at home its
 * bhāva, an exchange its two joined by `and`, a cycle its members joined by `to` (or `to the cycle`, where it is the
 * chart's one cycle, IN-bhavesha §4 rung 5); or `lead there` (all twelve), or the counts alone (`lead to one`, the last
 * rung); or, where an exchange's class word stands and the counts clause gave way to it (rung 7, SCOPE C86), the
 * terminals alone, the last an exchange's two bhāvas and its class word.
 */
function leadSaid(b) {
  const big = b.cycles.terminals.reduce((a, t) => (t.basin.length > a.basin.length ? t : a), b.cycles.terminals[0])
  const one = big.kind === 'cycle' && b.cycles.terminals.filter((t) => t.kind === 'cycle').length === 1
  const ex = b.cycles.terminals.filter((t) => t.kind === 'exchange').at(-1)
  const classed = ex ? `|\\s${ex.members.join(' and ')} (?:Mahā|Khala|Dainya)` : ''
  return new RegExp(`(?:\\s${escapeRe(big.members.join(big.kind === 'exchange' ? ' and ' : ' to '))}${one ? '| to the cycle' : ''}${classed}|lead there|lead to one)$`)
}

/**
 * T-A11Y read from the accessibility tree (the kit's `axTree`) and the drawing's attributes: a group named as the card
 * names it (`aria-label`, naming every bhāva where a chain ends), `lords' web`; twelve buttons named as the engine's rows
 * (`House 7, lord Saturn in house 5, 11th from 7`), pressed where the bhāva is focused; the live region saying the follow
 * in the readout's title's words during one, nothing at rest.
 */
async function axChecks(ctx, b, what, focused = null) {
  const tree = await axTree(ctx, ID)
  const dom = await ctx.page.evaluate(
    ([svg, card]) => {
      const s = document.querySelector(svg)
      const ro = document.querySelector(`${card} .bw-ro`)
      return { label: s?.getAttribute('aria-label') ?? '', role: s?.getAttribute('role') ?? '', rd: s?.getAttribute('aria-roledescription') ?? '', live: document.querySelector(`${card} [aria-live="polite"]`)?.textContent ?? '', title: ro?.getAttribute('title') ?? '', follow: ro?.dataset.follow ?? null }
    },
    [SVG, `${VIEW} ${CARD}`],
  )
  const want = b.houses.map((x) => `House ${x.h}, lord ${NAME[x.lord]} in house ${x.lordHouse}, ${x.ownHouse ? 'its own house' : `${ordinalEn(x.countFromHouse)} from ${x.h}`}`)
  const buttons = [...tree.matchAll(/- button "(House [^"]+)"( \[pressed\])?/g)].map((m) => ({ name: m[1], pressed: !!m[2] }))
  const named = want.filter((n) => buttons.some((x) => x.name === n)).length
  const pressed = buttons.filter((x) => x.pressed).map((x) => /^House (\d+)/.exec(x.name)?.[1])
  const ends = b.cycles.terminals.every((t) => t.members.every((h) => new RegExp(`\\b${h}\\b`).test(dom.label)))
  ctx.check(tree.includes(`- group "${dom.label}"`) && dom.role === 'group' && dom.rd === "lords' web" && /^Bhāveśa /.test(dom.label) && ends, `${what}: the accessibility tree holds the drawing as a group “${dom.label}” (${dom.rd}), naming where every chain ends`)
  ctx.check(named === 12 && buttons.length === 12, `${what}: twelve buttons, each named as the engine's row (${named} of 12 named so, ${buttons.length} House buttons; e.g. “${buttons[0]?.name}”)`)
  ctx.check(pressed.join() === (focused === null ? '' : String(focused)), `${what}: pressed ${pressed.join() || 'none'} (${focused ?? 'none'} focused)`)
  if (dom.follow !== null) ctx.check(dom.live !== '' && dom.live === dom.title, `${what}: the live region says the follow as the readout's title does (“${dom.live}”)`)
  else ctx.check(dom.live === '', `${what}: the live region is silent at rest (“${dom.live}”)`)
}

/**
 * The banner's and the reason's kept runs (`.bw-nw`: a date, each clause of the reason's parenthesis) each on one line
 * box, never parted at a hyphen or a space (IN-bhavesha §9); the date among them.
 */
async function keptWhole(ctx, what) {
  const runs = await ctx.page.locator(`${VIEW} ${CARD} .bw-banner .bw-nw`).evaluateAll((xs) =>
    xs.map((x) => {
      const r = document.createRange()
      r.selectNodeContents(x)
      const tops = new Set([...r.getClientRects()].map((q) => Math.round(q.top)))
      return { t: x.textContent ?? '', lines: tops.size }
    }),
  )
  const split = runs.filter((r) => r.lines !== 1)
  const date = runs.find((r) => /^[0-9०-९]{4}-[0-9०-९]{2}-[0-9०-९]{2}$/.test(r.t))
  ctx.check(runs.length >= 3 && !!date && split.length === 0, `${what}: the banner's date (“${date?.t ?? 'none'}”) and the reason's clauses each on one line (${runs.map((r) => `“${r.t}” ${r.lines}`).join(', ')})`)
}

/**
 * T-PERF's MORPH: a follow's hop (`F` on the drawing's Tab stop), until the web is audited again (the audits wait while
 * motion is on screen), so every DERIVE frame of the hop is timed; a follow it started is ended (Esc), so the next
 * cold mounts are of the state the step set.
 */
async function hop(page) {
  const was = await page.locator(`${CARD} .bw-ro`).evaluate((el) => el.dataset.follow ?? null)
  await page.locator(`${SVG} [tabindex="0"]`).first().focus()
  await page.keyboard.press('f')
  await page.waitForFunction((k) => window.__verify?.instruments?.[k]?.pending === false, ID)
  if (was === null) {
    await page.keyboard.press('Escape')
    await page.waitForFunction((k) => window.__verify?.instruments?.[k]?.pending === false, ID)
  }
}

/**
 * A follow of two hops on the chart shown: along the first chain whose first two hops each move to another bhāva (a lord
 * at home's hop would end the chain), started from its bhāva, focused; then the check that the ring and the readout
 * stand there.
 */
async function twoHops(ctx, name, what) {
  const page = ctx.page
  const b = (await engineOf(ctx, name))?.b
  const path = b?.cycles.paths.find((p) => p.length >= 3 && p[1] !== p[0] && p[2] !== p[1]) ?? null
  if (path) {
    await page.locator(`${SVG} [data-hit="h${path[0]}"]`).click()
    await page.keyboard.press('f')
    await page.keyboard.press('f')
    await page.waitForFunction(([s, h]) => [...(document.querySelector(s)?.querySelectorAll('circle.bw-focus[data-follow]') ?? [])].some((c) => !c.closest('[data-layer="motion"]') && c.dataset.follow === String(h)), [SVG, path[2]])
  }
  const at = (await followNode(ctx))?.h ?? null
  const from = await page.locator(`${CARD} .bw-ro`).evaluate((el) => el.dataset.follow ?? null)
  ctx.check(path !== null && at === path[2] && from === String(path[0]), `${what}: a follow of two hops along paths[${path?.[0] ?? '?'}] (${path ? path.slice(0, 3).join(' → ') : 'no chain of two hops'}; its ring at ${at}, the readout from ${from})`)
}

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await startTab(ctx)
  let eng = null

  await ctx.step('Bhāveśa Web: the slot picker offers Bhāveśa; the D1 and the Candra lagna stay where they stood (T-TRAD, R4)', async () => {
    await newChart(ctx, { name: REF, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    // each varga chip's width and the chip row's gap, as the D9 card draws them (a chip it folds keeps its width from a
    // wider row): what the web's row would need to show a chip it folded
    const chipW = {}
    let chipGap
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await ctx.setWindow(w, h)
      await ctx.openTab('Overview')
      if (await page.locator(`${VIEW} ${CARD}`).count()) await toD9(ctx)
      const boxes = () =>
        page.evaluate((v) => {
          const r = (e) => (e ? [...['x', 'y', 'width', 'height'].map((k) => Math.round(e.getBoundingClientRect()[k] * 100) / 100)] : null)
          const slots = [...document.querySelectorAll(`${v} .slots > .slot`)]
          return { d1: r(slots[0]), moon: r(slots[1]), third: r(slots[2]), legend: r(document.querySelector(`${v} .ov-mid`)), table: r(document.querySelector(`${v} section.lower`)), d1Id: slots[0]?.querySelector('[data-chart-id]')?.getAttribute('data-chart-id') ?? null, moonId: slots[1]?.querySelector('[data-chart-id]')?.getAttribute('data-chart-id') ?? null }
        }, VIEW)
      const chip = page.locator(`${VIEW} button.vchip-bw`)
      ctx.check((await chip.count()) === 1 && (await chip.textContent()) === 'Bhāveśa' && (await chip.getAttribute('role')) === 'radio', `at ${w}: slot 3's picker offers Bhāveśa, a radio of its chip row (“${await chip.textContent().catch(() => '')}”)`)
      // the D9 card's heading row stays in its card: where the chips and the name do not fit, the last unchecked varga
      // chips fold into ⌄ (which lists them), never Bhāveśa (the menu does not list it), never the name
      const head = await page.evaluate((v) => {
        const fig = document.querySelector(`${v} .slots > .slot:nth-child(3) .chart`)
        const r1 = fig?.querySelector('.chart-h .r1')
        const name = [...(r1?.querySelectorAll('.vn [lang="sa-Latn"]') ?? [])].find((e) => e.getClientRects().length)
        const fb = fig?.getBoundingClientRect()
        const nb = name?.getBoundingClientRect()
        const group = r1?.querySelector('.vchip-group')
        return {
          chips: [...(r1?.querySelectorAll('.vchip-group button') ?? [])].map((b) => b.textContent),
          widths: [...(r1?.querySelectorAll('.vchip-group button') ?? [])].map((b) => [b.textContent, b.getBoundingClientRect().width]),
          gap: group ? parseFloat(getComputedStyle(group).columnGap) || 0 : 0,
          over: fig ? fig.scrollWidth - fig.clientWidth : null,
          name: name?.textContent ?? null,
          inside: !!fb && !!nb && nb.right <= fb.right + 0.5 && nb.left >= fb.left - 0.5,
        }
      }, VIEW)
      ctx.check(
        head.over !== null && head.over <= 1 && head.inside && head.name === 'Navāṃśa' && head.chips[0] === 'D9' && head.chips[head.chips.length - 1] === 'Bhāveśa',
        `at ${w}: the D9 card's heading stays in its card (overflow ${head.over} px; “${head.name}” ${head.inside ? 'inside' : 'past the edge'}; chips ${head.chips.join(' ')} ⌄)`,
      )
      for (const [k, x] of head.widths) chipW[k] = x
      chipGap = head.gap
      const before = await boxes()
      await chip.click()
      await page.locator(`${VIEW} ${CARD}`).waitFor()
      await settled(ctx, ID)
      const after = await boxes()
      const same = (k) => JSON.stringify(before[k]) === JSON.stringify(after[k])
      ctx.check(
        after.d1Id === 'ov-D1' && after.moonId === 'ov-moon' && same('d1') && same('moon') && same('legend') && same('table'),
        `at ${w}: with the web in slot 3 the D1 stays in slot 1 and the Candra lagna in slot 2, each where it stood, and the legend and the Grahas table move nothing (D1 ${JSON.stringify(after.d1)}, Candra ${JSON.stringify(after.moon)}, legend ${same('legend') ? 'unmoved' : `${JSON.stringify(before.legend)} → ${JSON.stringify(after.legend)}`}, table ${same('table') ? 'unmoved' : `${JSON.stringify(before.table)} → ${JSON.stringify(after.table)}`})`,
      )
      const card = await page.locator(`${VIEW} ${CARD}`).boundingBox()
      ctx.check(!!card && !!before.third && Math.abs(card.height - before.third[3]) <= 0.5 && Math.abs(card.width - before.third[2]) <= 0.5, `at ${w}: the web's card is the chart card's size (${card ? `${card.width} × ${card.height}` : 'none'} against ${before.third ? `${before.third[2]} × ${before.third[3]}` : 'none'})`)
      // r1 is the chips-mode slot's (IN-bhavesha §1): the picker, then `Bhāveśa` with its Devanagari gloss, which the
      // compact tier (≤ 1439) drops as it drops the D9 card's; the chips' gap to the name the D9 card's (8 px or more).
      // Where the row is short, the gloss and then the name go before a chip folds (`data-shed`), so the chips are the
      // D9 card's
      const wh = await page.evaluate((c) => {
        const r1 = document.querySelector(`${c} .chart-h .r1`)
        const nm = r1?.querySelector('.vname > .vn > [lang="sa-Latn"]')
        const deva = r1?.querySelector('.vname > .vn > .deva')
        const chips = r1?.querySelector('.vname > .vchips')
        const vname = r1?.querySelector(':scope > .vname')
        const copy = r1?.querySelector(':scope > .inst-btn:last-child')
        // the name's last ink: the gloss where it is drawn, else the IAST name (each text's own box), else (both shed)
        // the chip row's end
        const range = document.createRange()
        const last = deva && deva.getClientRects().length ? deva : nm
        if (last) range.selectNodeContents(last)
        const nameRight = last ? range.getBoundingClientRect().right : chips ? chips.getBoundingClientRect().right : null
        // the Copy glyph's ink: its strokes' outer edge (each mark's box and half its stroke, in CSS px)
        const glyph = copy?.querySelector('svg')
        const scale = glyph ? glyph.getBoundingClientRect().width / (glyph.viewBox.baseVal?.width || glyph.getBoundingClientRect().width) : 1
        const inkRight = glyph
          ? Math.max(...[...glyph.querySelectorAll('path, rect, circle, line, polyline')].map((e) => {
              const cs = getComputedStyle(e)
              return e.getBoundingClientRect().right + (cs.stroke !== 'none' ? (parseFloat(cs.strokeWidth) * scale) / 2 : 0)
            }))
          : null
        // the body frame's right edge: the frame's ink, its rect's box (which leaves the stroke out) and half its stroke
        const bg = document.querySelector(`${c} svg.inst-svg .bw-bg`)
        const svg = bg?.ownerSVGElement
        const bgScale = svg ? svg.getBoundingClientRect().width / (svg.viewBox.baseVal?.width || svg.getBoundingClientRect().width) : 1
        const frameInk = bg ? bg.getBoundingClientRect().right + (parseFloat(getComputedStyle(bg).strokeWidth) * bgScale) / 2 : null
        return {
          name: nm?.textContent ?? null,
          shed: Number(vname?.getAttribute('data-shed') ?? -1),
          deva: deva && deva.getClientRects().length ? deva.textContent : null,
          gap: nm && chips ? Math.round((nm.getBoundingClientRect().left - chips.getBoundingClientRect().right) * 100) / 100 : null,
          over: r1 ? r1.scrollWidth - r1.clientWidth : null,
          vover: vname ? vname.scrollWidth - vname.clientWidth : null,
          toCopy: nameRight !== null && copy ? Math.round((copy.getBoundingClientRect().left - nameRight) * 100) / 100 : null,
          rowGap: r1 ? parseFloat(getComputedStyle(r1).columnGap) || 0 : 0,
          chips: [...(r1?.querySelectorAll('.vchip-group button') ?? [])].map((b) => b.textContent),
          slack: r1?.querySelector('.vname > .vn-grow')?.getBoundingClientRect().width ?? null,
          ink: inkRight !== null && frameInk !== null ? Math.round((inkRight - frameInk) * 100) / 100 : null,
        }
      }, `${VIEW} ${CARD}`)
      ctx.check(
        (wh.shed >= 2 ? wh.name === null : wh.name === 'Bhāveśa' && wh.gap !== null && wh.gap >= 8 - 0.5) && wh.deva === (w >= 1440 && wh.shed === 0 ? 'भावेश' : null) && wh.over !== null && wh.over <= 0,
        `at ${w}: the web's r1 reads as the D9 card's: the picker, then ${wh.name ? `“${wh.name}”${wh.deva ? ` “${wh.deva}”` : ''}, ${wh.gap} px after the chips` : 'no name (shed: the checked chip names the card)'} (the gloss ${wh.deva ? 'shown' : w >= 1440 ? 'shed' : 'dropped in the compact tier'}; ${wh.shed} part${wh.shed === 1 ? '' : 's'} shed), the row in its box (overflow ${wh.over} px)`,
      )
      // picking Bhāveśa leaves the chip row under the pointer: the web shows the D9 card's chips (IN-bhavesha §1)
      ctx.check(JSON.stringify(wh.chips) === JSON.stringify(head.chips), `at ${w}: the web's chips are the D9 card's across the swap (D9 card ${head.chips.join(' ')} ⌄; web ${wh.chips.join(' ')} ⌄)`)
      // the chips fold only as far as the row needs (IN-bhavesha §1): the fold is the slot's, so the web folds what the
      // D9 card folded and no more, unless its row still overflows with its name's parts shed (then the row's spare
      // room, the spacer before the name, is less than the first chip it folded past the D9 card's and the chips' gap
      // would take); a box past the row (Copy as text's glyph set past its button once) folded every chip at 1440
      const folded = ['D9', 'D10', 'D7', 'D60'].filter((v) => !wh.chips.includes(v))
      const past = folded.filter((v) => head.chips.includes(v))
      const need = past.length ? (chipW[past[0]] ?? null) : 0
      ctx.check(
        wh.slack !== null && need !== null && (past.length === 0 || (wh.slack < need + chipGap - 0.5 && wh.shed === 2)),
        `at ${w}: the web's chips fold only as far as the D9 card's, and past it only with its name's parts shed and no room (shown ${wh.chips.join(' ')}; folded ${folded.join(' ') || 'none'}, past the D9 card's ${past.join(' ') || 'none'}; ${wh.shed} part${wh.shed === 1 ? '' : 's'} shed; spare ${wh.slack === null ? 'none' : Math.round(wh.slack * 100) / 100} px against ${past.length ? `${past[0]}'s ${need === null ? '?' : Math.round(need * 100) / 100} + ${chipGap}` : 'nothing'} px)`,
      )
      // the name group in its own box too (its overflow stays inside r1, IN-bhavesha §1), its last ink the row's gap or
      // more before Copy as text's target
      ctx.check(
        wh.vover !== null && wh.vover <= 0 && wh.toCopy !== null && wh.toCopy >= wh.rowGap - 0.5,
        `at ${w}: the name group stays in its box (overflow ${wh.vover} px) and ${wh.deva ? 'the gloss' : wh.name ? 'the name' : 'the chip row'} ends ${wh.toCopy} px before Copy as text's target (the row's gap ${wh.rowGap} px)`,
      )
      // Copy as text's glyph ends the row on the body frame's edge, as the D1 card's note does (IN-bhavesha §1)
      ctx.check(wh.ink !== null && Math.abs(wh.ink) <= 0.5, `at ${w}: Copy as text's glyph ink ends on the body frame's ink, its right edge (${wh.ink} px off)`)
      // the web's frame stands where the D1 card's stands (IN-bhavesha §1, DESIGN §4.1): its left, top and width in its
      // card those of the D1 frame in its card, to the device pixel (review 2: a device pixel higher, 1 px further left
      // at 1280 and 3 device px wider, its right edge between two device pixels); its height is the drawing's, s − 22
      const fr = await page.evaluate((v) => {
        const dpr = window.devicePixelRatio || 1
        const slots = [...document.querySelectorAll(`${v} .slots > .slot`)]
        const at = (slot, sel) => {
          const f = slot?.querySelector(sel)
          if (!slot || !f) return null
          const a = slot.getBoundingClientRect()
          const b = f.getBoundingClientRect()
          return [b.left - a.left, b.top - a.top, b.width].map((x) => Math.round(x * dpr * 100) / 100)
        }
        return { dpr, d1: at(slots[0], '[data-chart-id="ov-D1"] svg.chart-svg rect.frame'), web: at(slots[2], 'svg.inst-svg rect.bw-bg') }
      }, VIEW)
      ctx.check(
        !!fr.d1 && !!fr.web && fr.d1.every((x, i) => Math.abs(x - fr.web[i]) < 0.01),
        `at ${w}: the web's frame stands on the D1 frame's device pixels (left, top and width in its card, device px at ${fr.dpr}x: the web ${fr.web?.join(', ')}, the D1 ${fr.d1?.join(', ')})`,
      )
      await shotAtRest(ctx, `bhavesha-overview-${w}`)
      // and back: the D9 card's chips are the ones the web showed
      await toD9(ctx)
      const back = await page.evaluate((v) => [...(document.querySelectorAll(`${v} .slots > .slot:nth-child(3) .chart-h .r1 .vchip-group button`) ?? [])].map((b) => b.textContent), VIEW)
      ctx.check(JSON.stringify(back) === JSON.stringify(wh.chips), `at ${w}: back on the D9 card, its chips are the web's (web ${wh.chips.join(' ')} ⌄; D9 card ${back.join(' ')} ⌄)`)
      await page.locator(`${VIEW} button.vchip-bw`).click()
      await page.locator(`${VIEW} ${CARD}`).waitFor()
      await settled(ctx, ID)
    }
    // the fold is a function of the row's width, never of the path to it (IN-bhavesha §1; S17 review #9, #14): the D9
    // card narrowed from 1440 to 1280 itself (its cold row there) and the web opened at 1440 and narrowed to 1280 show
    // the same chips, and D9 picked from that web keeps them
    await toD9(ctx)
    await ctx.setWindow(1440, 900)
    await ctx.setWindow(1280, 800)
    const cold = await slotChips(ctx, false)
    cold1280 = cold
    await ctx.setWindow(1440, 900)
    await page.locator(`${VIEW} button.vchip-bw`).click()
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await settled(ctx, ID)
    const wide = await slotChips(ctx, true)
    await ctx.setWindow(1280, 800)
    await settled(ctx, ID)
    const webFirst = await slotChips(ctx, true)
    await toD9(ctx)
    const d9After = await slotChips(ctx, false)
    ctx.check(
      cold.length > 0 && JSON.stringify(webFirst) === JSON.stringify(cold) && JSON.stringify(d9After) === JSON.stringify(cold),
      `the web opened at 1440 (chips ${wide.join(' ')} ⌄) and narrowed to 1280 shows the D9 card's cold 1280 chips, and D9 picked from it keeps them (cold ${cold.join(' ')} ⌄; web ${webFirst.join(' ')} ⌄; D9 after ${d9After.join(' ')} ⌄)`,
    )
    await page.locator(`${VIEW} button.vchip-bw`).click()
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await settled(ctx, ID)
    await ctx.setWindow(1440, 900)
    // the slot's radio group keeps the keyboard across the card swap (IN-bhavesha §1): → off Bhāveśa (round to D9) and
    // ← back onto it, each landing on the checked chip of the card now shown; a varga picked from the web's ⌄ menu
    // leaves the focus on the new card's ⌄
    const active = () =>
      page.evaluate((v) => {
        const a = document.activeElement
        const slot3 = document.querySelector(`${v} .slots > .slot:nth-child(3)`)
        return { inSlot3: !!slot3 && slot3.contains(a), text: a?.textContent ?? '', checked: a?.getAttribute('aria-checked') ?? null, menu: a?.matches('button.vchip.more') ?? false, web: !!a?.closest('[data-inst="bhavesha"]') }
      }, VIEW)
    await page.locator(`${VIEW} ${CARD} button.vchip-bw`).focus()
    await page.keyboard.press('ArrowRight')
    await page.locator(`${VIEW} ${CARD}`).waitFor({ state: 'detached' })
    const offWeb = await active()
    await page.keyboard.press('ArrowLeft')
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    const onWeb = await active()
    ctx.check(
      offWeb.inSlot3 && !offWeb.web && offWeb.text === 'D9' && offWeb.checked === 'true' && onWeb.web && onWeb.text === 'Bhāveśa' && onWeb.checked === 'true',
      `the slot's chips keep the keyboard across the swap: → from Bhāveśa lands on ${offWeb.inSlot3 ? `the D9 card's “${offWeb.text}” (checked ${offWeb.checked})` : 'nothing in the slot'}; ← back on ${onWeb.web ? `the web's “${onWeb.text}” (checked ${onWeb.checked})` : 'nothing in the web'}`,
    )
    // the heading's widgets keep their own keys (IN-bhavesha §6): `f` typed on the web's chip, or in its open ⌄ menu, is
    // theirs, never a Follow hop behind them
    await page.locator(`${VIEW} ${CARD} button.vchip-bw`).focus()
    await page.keyboard.press('f')
    await page.locator(`${VIEW} ${CARD} button.vchip.more`).click()
    await page.waitForFunction((v) => !!document.activeElement?.closest(`${v} .vmenu-list`), `${VIEW} ${CARD}`)
    await page.keyboard.press('f')
    const typed = await page.evaluate(
      ([svg, card]) => ({
        follow: document.querySelectorAll(`${svg} circle.bw-focus[data-follow]`).length,
        ro: document.querySelector(`${card} .bw-ro`)?.dataset.follow ?? null,
        live: document.querySelector(`${card} [aria-live="polite"]`)?.textContent ?? '',
        open: !!document.querySelector(`${card} .vmenu-list`),
        inMenu: !!document.activeElement?.closest(`${card} .vmenu-list`),
      }),
      [`${VIEW} ${SVG}`, `${VIEW} ${CARD}`],
    )
    ctx.check(
      typed.follow === 0 && typed.ro === null && typed.live === '' && typed.open && typed.inMenu,
      `F typed on the web's chip and in its open ⌄ menu is theirs: no follow (${typed.follow} follow rings, the readout ${typed.ro === null ? 'at rest' : `following from ${typed.ro}`}), the live region silent (“${typed.live}”), the menu ${typed.open ? 'open' : 'closed'} with the focus ${typed.inMenu ? 'in it' : 'elsewhere'}`,
    )
    await page.keyboard.press('Escape')
    await page.locator(`${VIEW} ${CARD} button.vchip.more`).click()
    await page.locator(`${VIEW} .vmenu-item`).filter({ has: page.locator('.k', { hasText: /^D10$/ }) }).click()
    await page.locator(`${VIEW} ${CARD}`).waitFor({ state: 'detached' })
    const menuPick = await active()
    ctx.check(menuPick.inSlot3 && menuPick.menu && !menuPick.web, `a varga picked from the web's ⌄ leaves the focus on the D10 card's ⌄ (${menuPick.menu ? '⌄' : `“${menuPick.text}”`}${menuPick.inSlot3 ? '' : ', outside the slot'})`)
    await page.locator(`${VIEW} button.vchip-bw`).click()
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await settled(ctx, ID)
  })

  await ctx.step('Bhāveśa Web: T-ANG and T-COUNT against the engine (the reference chart; the sample chart’s Mahā exchange)', async () => {
    const delhi = await sampleChart(ctx)
    for (const [name, shotName] of [
      [REF, 'ref'],
      [delhi, 'sample'],
    ]) {
      await toWeb(ctx, name)
      eng = await engineOf(ctx, name)
      const b = eng?.b
      ctx.check(!!b && b.reference === 'lagna' && b.houses.length === 12, `${name}: the engine's lordship table, from the Lagna (${b ? `${b.reference}, ${b.houses.length} houses` : 'none'})`)
      if (!b) continue
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await ctx.setWindow(w, h)
        await settled(ctx, ID)
        // T-ANG: each node at countTheta(k) about the registered count frame, within 0.01°
        await checkFrames(ctx, ID, { count: { values: Object.fromEntries(b.houses.map((x) => [`n${x.h}`, x.h])), tol: 0.01 } })
        const d = await drawn(ctx)
        const want = b.houses.map((x) => `${x.h}→${x.lordHouse} ${x.lord}${x.ownHouse ? ' loop' : ''}`).sort()
        const got = (d?.threads ?? []).map((t) => `${t.x}→${t.y} ${t.lord}${t.loop ? ' loop' : ''}`).sort()
        ctx.check(JSON.stringify(got) === JSON.stringify(want), `${name} at ${w}: 12 threads, each from bhāva h to the bhāva its lord occupies, a loop where the lord is at home (${got.length}${JSON.stringify(got) === JSON.stringify(want) ? '' : `; drawn ${got.join(', ')}; engine ${want.join(', ')}`})`)
        const exPairs = (d?.threads ?? []).filter((t) => t.ex).map((t) => `${Math.min(t.x, t.y)}-${Math.max(t.x, t.y)}`)
        const engPairs = b.exchanges.flatMap((e) => [`${e.a}-${e.b}`, `${e.a}-${e.b}`])
        const yogaPairs = eng.parivartana.length
        ctx.check(
          JSON.stringify(exPairs.sort()) === JSON.stringify(engPairs.sort()) && yogaPairs === b.exchanges.length && b.exchanges.every((e) => e.yogaKey === null || eng.parivartana.some((y) => y.key === e.yogaKey)),
          `${name} at ${w}: the exchange strands are the engine's exchanges and its parivartana items (${exPairs.length / 2} drawn: ${[...new Set(exPairs)].join(', ') || 'none'}; ${yogaPairs} yoga items)`,
        )
        const terms = b.cycles.terminals.flatMap((t) => t.members).sort((a, c) => a - c)
        ctx.check(JSON.stringify(d?.terms) === JSON.stringify(terms), `${name} at ${w}: the inked rims are where the chains end (OV2: ${terms.join(', ')}; drawn ${d?.terms?.join(', ')})`)
        const tagWant = b.houses.filter((x) => x.dusthanaFrom !== null).map((x) => `${x.h}:${x.countFromHouse}`).sort()
        const tagGot = (d?.tags ?? []).map((t) => `${t.h}:${t.n}`).sort()
        const e = await registry(ctx, ID)
        ctx.check(
          tagGot.every((t) => tagWant.includes(t)) && tagGot.length + (e?.counts?.tagsDropped ?? 0) === tagWant.length && (e?.counts?.tagsDropped ?? 0) === 0,
          `${name} at ${w}: a count tag where the lord sits 6th, 8th or 12th from its bhāva, its count the engine's countFromHouse (${tagGot.join(', ') || 'none'}; engine ${tagWant.join(', ') || 'none'})`,
        )
        if (name === delhi) {
          const word = (d?.chips ?? []).join(', ')
          const ro = await page.locator(`${CARD} .bw-ro`).getAttribute('data-text')
          ctx.check((w === 1440 && word === 'Mahā') || (w === 1280 && (word === 'Mahā' || (word === '' && /9 ⇄ 11 Mahā/.test(ro ?? '')))), `${name} at ${w}: the exchange's class word on its chip, or (the narrow slot) in the readout (chip “${word}”; readout “${ro}”)`)
        }
        const ro = await readoutFit(ctx)
        ctx.check(ro.scroll <= ro.room + 0.5 && ro.drawn <= ro.room + 0.5 && (name !== REF || ro.rung > 0 || ro.text === REF_READOUT), `${name} at ${w}: the readout at rung ${ro.rung} fits its line (${ro.drawn} in ${ro.room} px): “${ro.text}”`)
        ctx.check(Math.abs(ro.drawn - ro.counted) <= 1, `${name} at ${w}: the readout's ladder counts the width it draws, separators and marks with their margins (counted ${ro.counted} px, drawn ${ro.drawn} px)`)
        await tEq(ctx, `${name} at ${w}`, 'ov-D1')
        // T1-08's rule and frame words at 1x: `f(X) = where X’s lord is` on the rule line, its title the long form
        // (`the bhāva where X’s lord sits`, never `bhāva of X’s lord`, read as the bhāva the lord rules), whole sign from
        // the Lagna in the key: in its lines, or (the third wording, `from Lagna` alone, where the two-line wording has
        // no corner clear of the occupants' rows: IN-bhavesha §3, wave 3 review 1) in the line's title, exactly
        const cw = await cardWords(ctx)
        const fr = cw.frame.join(' ')
        const whole = /\bwhole sign\b/.test(fr) || (fr === 'from Lagna' && cw.frameTitle === 'from Lagna · whole sign')
        ctx.check(
          SHORT_RULE.test(cw.rule) && !cw.ruleClipped && cw.ruleTitle.includes(LONG_RULE) && !/bhāva of X’s lord|X’s lord’s bhāva/.test(cw.ruleTitle) && /\bfrom Lagna\b/.test(fr) && whole && cw.together,
          `${name} at ${w}: the rule's words and the frame's stand on the card at 1x, the frame's lines together (rule “${cw.rule}”${cw.ruleClipped ? ' clipped' : ''}, its title “${cw.ruleTitle}”, checks “${cw.checks.join(' · ')}”; key “${cw.frame.join(' / ')}”${cw.together ? '' : ', apart'}${/\bwhole sign\b/.test(fr) ? '' : `, its title “${cw.frameTitle}”`})`,
        )
        // the readout is said with every bhāva it draws (each mini node's numeral, visually hidden beside it), word by
        // word: an exchange's two joined by `and`, a cycle's by `to`
        const said = await readoutSaid(ctx)
        ctx.check(leadSaid(b).test(said), `${name} at ${w}: the readout is said with its bhāvas, each a word (“${said}”)`)
        if (name === delhi) {
          // the class is PD 6.32's, from the two exchanged bhāvas (SCOPE C91), and the chip's title and the rule name it so,
          // with no convention qualifier (IN-bhavesha §3)
          const chipTitle = await page.locator(`${SVG} text.bw-chip-t > title`).first().textContent().catch(() => '')
          ctx.check(
            cw.ruleTitle.includes(RULE_CLASS) &&
              !CONVENTION.test(cw.ruleTitle) &&
              (w === 1280 || chipTitle === 'Mahā parivartana between bhāvas 9 and 11: Saturn ⇄ Mars. Class from the two exchanged bhāvas (PD 6.32); Saturn also lords 8, Mars also lords 6: not considered.'),
            `${name} at ${w}: the exchange's class is named from its two bhāvas, naming the book (chip title “${chipTitle}”; rule title “${cw.ruleTitle}”)`,
          )
          // no developer string on the card with the chip drawn, its title included (SCOPE C31, C46: no `§`)
          if (w === 1440) await devStrings(ctx, ID)
          // and on the card's face at the designed widths: the readout draws the class word with its bhāvas, no qualifier
          // (a separator is a drawn mark with its margins, not text, so `·` stands with no space in the shown text)
          const shown = await readoutShown(ctx)
          ctx.check(/9 ⇄ 11 Mahā( exchange)?(·|$)/.test(shown) && !CONVENTION.test(shown), `${name} at ${w}: the class word is drawn with its bhāvas on the card (readout “${shown}”)`)
          await chipsPlaced(ctx, `${name} at ${w}`, 1)
        }
        await shotAtRest(ctx, `bhavesha-${shotName}-${w}`, page.locator(`${VIEW} ${CARD}`))
      }
      await ctx.setWindow(1440, 900)
      // the Grahas table's Owns column is the engine's table (§6.9: no derivation)
      const owns = await ownsCells(ctx)
      const wantOwns = ownsOf(b)
      const bad = Object.entries(wantOwns).filter(([p, t]) => owns?.cells[p]?.text !== t)
      ctx.check(!!owns && bad.length === 0, `${name}: the Grahas table's Owns column is the engine's lordship table${bad.length ? ` (${bad.map(([p, t]) => `${p} “${owns?.cells[p]?.text}” for ${t}`).join('; ')})` : ''}`)
    }
  })

  await ctx.step('Bhāveśa Web: T-LINK both ways (a node and the D1 card’s bhāva; the inspector’s Bhāva); a thread’s hover marks its lord’s row', async () => {
    await toWeb(ctx, REF)
    eng = await engineOf(ctx, REF)
    const b = eng.b
    const pressed = () =>
      page.evaluate(
        ([svg, v]) => ({
          web: [...document.querySelectorAll(`${svg} [data-hit][aria-pressed="true"]`)].map((e) => e.getAttribute('data-hit')),
          d1: [...document.querySelectorAll(`${v} [data-chart-id="ov-D1"] polygon.cell-hit[aria-pressed="true"]`)].map((e) => Number(e.getAttribute('data-hit'))),
        }),
        [SVG, VIEW],
      )
    // the inspector's focus: its header's kind and the hero's `house N` (Inspector HouseBody)
    const inspector = async () =>
      page.evaluate(() => {
        const ins = document.querySelector('aside.inspector')
        return `${ins?.querySelector('.ins-h .v')?.textContent?.trim() ?? ''}: ${ins?.querySelector('.hero .nm .en')?.textContent?.trim() ?? ''}`
      })
    // a click on node 5: the D1 card fills bhāva 5 (its sign the Lagna's + 4) and the inspector opens Bhāva 5; the
    // focus's marks REVEAL, opacity only, in at --dur-fast and out at --dur-quick (INSTRUMENTS §1.6, IN-bhavesha §5).
    // The pointer's hover REVEALs first: it is run to its end before the click, so the click's own animations are
    // counted apart (detail-QA round 1, overview-15: a hover alone gave 2, which passed `> 0`)
    const node5 = page.locator(`${SVG} [data-hit="h5"]`)
    await node5.hover()
    await page.waitForFunction((s) => !!document.querySelector(`${s} .bw-hv`), SVG, { timeout: 2000 }).catch(() => undefined)
    const hovered = await revealsEnd(ctx, ID)
    await node5.click()
    const revealed = await revealsEnd(ctx, ID)
    const unrevealed = revealProblems({ ...revealed, anims: [...hovered.anims, ...revealed.anims] })
    ctx.check(
      revealed.anims.length > 0 && unrevealed.length === 0,
      `a focus change REVEALs the focus's marks: the click's ${revealed.anims.length} animations after the hover's ${hovered.anims.length}, each opacity alone, in over --dur-fast (${revealed.fast} ms) and out over --dur-quick (${revealed.quick} ms)${unrevealed.length ? ` (${unrevealed.slice(0, 4).join('; ')})` : ''}`,
    )
    let st = await pressed()
    const sign5 = ((eng.lagnaSign + 4) % 12) + 1
    ctx.check(st.web.join() === 'h5' && st.d1.join() === String(sign5) && (await inspector()) === 'Bhāva: house 5', `a click on node 5 focuses bhāva 5: the node pressed (${st.web.join() || 'none'}), the D1 card's sign ${sign5} pressed (${st.d1.join() || 'none'}), the inspector on Bhāva 5 (“${await inspector()}”)`)
    // Enter on node 9
    await page.locator(`${SVG} [data-hit="h5"]`).focus()
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    st = await pressed()
    const sign9 = ((eng.lagnaSign + 8) % 12) + 1
    ctx.check(st.web.join() === 'h9' && st.d1.join() === String(sign9) && (await inspector()) === 'Bhāva: house 9', `→ four times and Enter focus bhāva 9 in both (${st.web.join()}, D1 sign ${st.d1.join()}; “${await inspector()}”)`)
    await page.keyboard.press('Escape')
    // each key lands where §6 says: → and ↓ the next bhāva, ← and ↑ the one before (round the ring), End 12, Home 1
    const onHit = () => page.evaluate(() => document.activeElement?.getAttribute('data-hit') ?? null)
    await page.locator(`${SVG} [data-hit="h5"]`).focus()
    const landed = []
    for (const [key, want] of [
      ['ArrowRight', 'h6'],
      ['ArrowDown', 'h7'],
      ['ArrowLeft', 'h6'],
      ['ArrowUp', 'h5'],
      ['End', 'h12'],
      ['ArrowRight', 'h1'],
      ['ArrowLeft', 'h12'],
      ['Home', 'h1'],
    ]) {
      await page.keyboard.press(key)
      landed.push([key, want, await onHit()])
    }
    ctx.check(landed.every(([, w, g]) => w === g), `the keys land where §6 says (${landed.map(([k, w, g]) => `${k} ${g}${g === w ? '' : `, want ${w}`}`).join('; ')})`)
    // Space focuses the bhāva as Enter does, and a second Space clears it
    await page.keyboard.press(' ')
    const sp1 = await pressed()
    await page.keyboard.press(' ')
    const sp2 = await pressed()
    ctx.check(
      sp1.web.join() === 'h1' && sp1.d1.join() === String(eng.lagnaSign + 1) && sp2.web.length === 0 && sp2.d1.length === 0,
      `Space on node 1 focuses bhāva 1 as Enter does (${sp1.web.join() || 'none'}; D1 sign ${sp1.d1.join() || 'none'}), and a second Space clears it (${sp2.web.join() || 'none'}; D1 ${sp2.d1.join() || 'none'})`,
    )
    // the other way: a bhāva chosen in the D1 card focuses its node
    await page.locator(`${VIEW} [data-chart-id="ov-D1"] polygon.cell-hit[data-hit="${((eng.lagnaSign + 2) % 12) + 1}"]`).focus()
    await page.keyboard.press('Enter')
    st = await pressed()
    ctx.check(st.web.join() === 'h3', `Enter on the D1 card's bhāva 3 focuses node 3 (${st.web.join() || 'none'})`)
    // the drawing's Tab stop follows a focus made elsewhere, so Tab returns to the focused bhāva (IN-bhavesha §6)
    const stop = await page.locator(`${SVG} [tabindex="0"]`).evaluateAll((xs) => xs.map((x) => x.getAttribute('data-hit')))
    ctx.check(stop.join() === 'h3', `the drawing's one Tab stop moves to the bhāva focused in the D1 card (${stop.join() || 'none'})`)
    // and from the Candra lagna card: under the default house mapping (each chart's own Lagna) its bhāva 1 is the web's 1,
    // as the D1 card fills its own bhāva 1 (the sample below holds the Moon off the Lagna, where the mappings differ)
    const moonCell = ((eng.moonSign + 0) % 12) + 1
    await page.keyboard.press('Escape')
    await page.locator(`${VIEW} [data-chart-id="ov-moon"] polygon.cell-hit[data-hit="${moonCell}"]`).focus()
    await page.keyboard.press('Enter')
    st = await pressed()
    ctx.check(st.web.join() === 'h1' && st.d1.join() === String(eng.lagnaSign + 1), `Enter on the Candra lagna card's first bhāva focuses the web's bhāva 1, as the D1 card fills its own (${st.web.join() || 'none'}; D1 sign ${st.d1.join() || 'none'})`)
    await page.keyboard.press('Escape')
    await page.mouse.move(2, 2)
    // a thread's hover marks its lord's row in the Grahas table and selects nothing
    const row = (p) => `${TABLE} tbody tr:has(button.row-btn[data-graha="${p}"])`
    const x = b.houses.find((h) => !h.ownHouse)
    const mid = await page.locator(`${SVG} path.bw-band[data-x="${x.h}"]`).evaluate((p) => {
      const pt = p.getPointAtLength(p.getTotalLength() / 2)
      const m = p.getScreenCTM()
      return [m.a * pt.x + m.c * pt.y + m.e, m.b * pt.x + m.d * pt.y + m.f]
    })
    await page.mouse.move(mid[0], mid[1])
    const hov = await page.locator(`${TABLE} tbody tr.hov`).evaluateAll((trs) => trs.map((tr) => tr.querySelector('[data-graha]')?.getAttribute('data-graha')))
    // and the web REVEALs the lord's threads: one for each bhāva it lords
    await revealsEnd(ctx, ID)
    const lit = await page.locator(`${SVG} path.bw-th.bw-hv`).evaluateAll((ps) => ps.map((p) => Number(p.dataset.x)).sort((a, c) => a - c))
    const lords = b.houses.filter((h) => h.lord === x.lord).map((h) => h.h)
    ctx.check(JSON.stringify(lit) === JSON.stringify(lords), `the hover REVEALs ${x.lord}'s threads in the web, from the bhāvas it lords (${lit.join(', ') || 'none'}; engine ${lords.join(', ')})`)
    const bg = await page.locator(row(x.lord)).locator('td').first().evaluate((td) => getComputedStyle(td).backgroundColor)
    const plain = await page.locator(`${TABLE} tbody tr:not(.hov):not(.sel) td`).first().evaluate((td) => getComputedStyle(td).backgroundColor)
    const sel = await pressed()
    ctx.check(hov.join() === x.lord && bg !== plain && sel.web.length === 0, `a hover on bhāva ${x.h}'s thread marks its lord ${x.lord}'s row (rows marked: ${hov.join() || 'none'}; ${bg} against ${plain}) and selects nothing`)
    await page.mouse.move(2, 2)
    await revealsEnd(ctx, ID)
    const gone = await page.locator(`${TABLE} tbody tr.hov`).count()
    const unlit = await page.locator(`${SVG} path.bw-th.bw-hv`).count()
    ctx.check(gone === 0 && unlit === 0, `the mark leaves with the pointer (${gone} rows marked, ${unlit} threads lit)`)

    // T-LINK on the sample chart, whose Moon is off the Lagna (in bhāva 5): a bhāva chosen in the Candra lagna card focuses
    // the node the D1 card fills for it, under each house mapping (display.sync.houseMapping)
    const delhi = await sampleChart(ctx)
    const se = await engineOf(ctx, delhi)
    const moonFromLagna = ((se.moonSign - se.lagnaSign + 12) % 12) + 1
    ctx.check(moonFromLagna !== 1, `the sample's Moon stands off its Lagna, in bhāva ${moonFromLagna}, so the two mappings name different bhāvas`)
    for (const [mapping, want] of [
      ['own-lagna', 1],
      ['same-sign', moonFromLagna],
    ]) {
      await setHouseMapping(ctx, mapping)
      await toWeb(ctx, delhi)
      await page.locator(`${VIEW} [data-chart-id="ov-moon"] polygon.cell-hit[data-hit="${se.moonSign + 1}"]`).focus()
      await page.keyboard.press('Enter')
      st = await pressed()
      ctx.check(st.web.join() === `h${want}` && st.d1.join() === String(((se.lagnaSign + want - 1) % 12) + 1), `${mapping}: Enter on the Candra lagna card's bhāva 1 focuses the web's node ${want}, the bhāva the D1 card fills (${st.web.join() || 'none'}; D1 sign ${st.d1.join() || 'none'})`)
      await page.keyboard.press('Escape')
    }
    await setHouseMapping(ctx, 'own-lagna')
  })

  await ctx.step('Bhāveśa Web: Follow (F) hop by hop along the engine’s chain, from bhāva 1, a selected graha’s bhāva or the focused bhāva; kept per tab (R-Q)', async () => {
    await toWeb(ctx, REF)
    const eng0 = await engineOf(ctx, REF)
    const b = eng0.b
    await page.emulateMedia({ reducedMotion: 'reduce' })
    try {
      const walk = async (start, what) => {
        const path = b.cycles.paths[start - 1]
        const got = []
        let dots = 0
        for (let i = 1; i < path.length; i++) {
          await page.keyboard.press('f')
          await page.waitForFunction((s) => !!document.querySelector(`${s} circle.bw-focus[data-follow]`), SVG)
          const at = await followNode(ctx)
          got.push(at?.h ?? null)
          dots += at?.dots ?? 0
        }
        const said = await page.locator(`${CARD} [aria-live="polite"]`).textContent()
        ctx.check(JSON.stringify(got) === JSON.stringify(path.slice(1)) && dots === 0, `${what}: F moves the follow one hop a press along paths[${start}] (${path.join(' → ')}; its ring at ${got.join(' → ')}; ${dots} dots drawn at rest, none standing on a numeral); said “${said}”`)
        // the readout shows the follow on screen, and at the chain's end what it ends in (T1-08 Motion)
        const ro = await page.locator(`${CARD} .bw-ro`).evaluate((el) => ({ follow: el.dataset.follow ?? null, text: el.dataset.text, title: el.getAttribute('title') }))
        const t = b.cycles.terminals[b.cycles.terminalOf[start - 1]]
        const endWord = t.kind === 'own' ? `${t.members[0]} ⟲` : t.kind === 'exchange' ? `${t.members[0]} ⇄ ${t.members[1]}` : t.members.join(' → ')
        ctx.check(ro.follow === String(start) && ro.text.includes(` · `) && ro.text.includes(endWord) && ro.title === said, `${what}: the readout shows the follow and where it ends (“${ro.text}”; its title the live region's words)`)
        const rf = await readoutFit(ctx)
        ctx.check(Math.abs(rf.drawn - rf.counted) <= 1 && rf.drawn <= rf.room + 0.5, `${what}: the follow's readout at rung ${rf.rung} counts the width it draws (counted ${rf.counted} px, drawn ${rf.drawn} px, in ${rf.room} px)`)
        await page.keyboard.press('Escape')
        const back = await page.locator(`${CARD} .bw-ro`).evaluate((el) => ({ follow: el.dataset.follow ?? null, text: el.dataset.text }))
        ctx.check(back.follow === null && !/^(Follow: |at )/.test(back.text ?? ''), `${what}: Esc returns the readout to where the chains end (“${back.text}”)`)
        ctx.check((await page.locator(`${SVG} circle.bw-focus[data-follow]`).count()) === 0, `${what}: Esc ends the follow`)
      }
      await page.locator(`${SVG} [data-hit="h6"]`).click()
      const rv = await revealsEnd(ctx, ID)
      ctx.check(rv.anims.length === 0, `under reduced motion a focus change REVEALs at once (${rv.anims.length} animations)`)
      await page.keyboard.press('Escape')
      await page.locator(`${SVG} [data-hit="h1"]`).focus()
      await walk(1, 'from bhāva 1 (nothing focused)')
      // a graha selected in the table: the follow starts at its bhāva (counted from the web's reference)
      const lord = b.houses[6].lord
      await page.locator(`${TABLE} button.row-btn[data-graha="${lord}"]`).click()
      const gh = b.houses.find((x) => x.occupants.includes(lord)).h
      await page.locator(`${SVG} [data-hit="h1"]`).focus()
      await walk(gh, `from ${lord}'s bhāva ${gh} (selected in the table; S17-A3)`)
      await page.locator(`${TABLE} button.row-btn[data-graha="${lord}"]`).click()
      // the focused bhāva first
      await page.locator(`${SVG} [data-hit="h4"]`).click()
      await walk(4, 'from the focused bhāva 4')
      await page.keyboard.press('Escape')
      // R-Q: a follow hop is the tab's; another tab and back keep it. A follow of two hops from the focused bhāva 6
      // (paths[6]: 6 → 10 → 2), so the hop and the start it is kept with are both read back
      const p6 = b.cycles.paths[5]
      await page.locator(`${SVG} [data-hit="h6"]`).click()
      await page.keyboard.press('f')
      await page.keyboard.press('f')
      const kept = (await followNode(ctx))?.h
      const roFollow = () => page.locator(`${CARD} .bw-ro`).evaluate((el) => `${el.dataset.follow ?? 'rest'}: ${el.dataset.text}`)
      const before = await roFollow()
      await chartTab(ctx, await sampleChart(ctx)).first().click()
      await toWeb(ctx, null)
      const other = await page.locator(`${SVG} circle.bw-focus[data-follow]`).count()
      await chartTab(ctx, REF).first().click()
      await toWeb(ctx, null)
      const back = (await followNode(ctx))?.h
      const tabBack = await roFollow()
      ctx.check(
        p6.length >= 3 && kept === p6[2] && back === kept && other === 0 && tabBack === before && before.startsWith('6: '),
        `R-Q: a follow of two hops is kept per tab (along ${p6.slice(0, 3).join(' → ')}: at bhāva ${kept}; the other tab ${other ? 'shows a follow' : 'shows none'}; back at ${back}, readout “${tabBack}”, was “${before}”)`,
      )
      // R-Q: and across a view switch (Vargas and back): the follow, its readout, and then a focus
      await switchBack(ctx)
      const viewBack = (await followNode(ctx))?.h
      const after = await roFollow()
      ctx.check(viewBack === kept && after === before, `R-Q: the follow is kept across a view switch (at bhāva ${viewBack}, was ${kept}; readout “${after}”, was “${before}”)`)
      await page.locator(`${SVG} [data-hit="h5"]`).click()
      await switchBack(ctx)
      const focusBack = await page.locator(`${SVG} [data-hit][aria-pressed="true"]`).evaluateAll((xs) => xs.map((x) => x.getAttribute('data-hit')))
      ctx.check(focusBack.join() === 'h5' && (await followNode(ctx)) === null, `R-Q: a focus is kept across a view switch (${focusBack.join() || 'none'} pressed, no follow ring)`)
      await page.locator(`${SVG} [data-hit="h5"]`).focus()
      await page.keyboard.press('Escape')
      // and the follow again for the selection check below
      await page.locator(`${SVG} [data-hit="h1"]`).focus()
      await page.keyboard.press('f')
      await page.keyboard.press('f')
      // a selection during a follow ends it (T1-08 Interaction): a click on node 7 focuses it (its ring, no follow
      // ring), and the next F starts from bhāva 7
      await page.locator(`${SVG} [data-hit="h7"]`).click()
      const sel = await page.evaluate((sel) => {
        const svg = document.querySelector(sel)
        const live = (c) => !c.closest('[data-layer="motion"]')
        const rings = [...(svg?.querySelectorAll('circle.bw-focus') ?? [])].filter(live)
        const n7 = svg?.querySelector('circle.bw-node[data-h="7"]')
        return {
          follow: rings.filter((c) => c.hasAttribute('data-follow')).length,
          on7: rings.some((c) => !c.hasAttribute('data-follow') && n7 && Math.hypot(Number(c.getAttribute('cx')) - Number(n7.getAttribute('cx')), Number(c.getAttribute('cy')) - Number(n7.getAttribute('cy'))) <= 0.01),
          ro: document.querySelector(`${sel.replace(' svg.inst-svg', '')} .bw-ro`)?.dataset.follow ?? null,
        }
      }, SVG)
      await page.keyboard.press('f')
      await page.waitForFunction((s) => !!document.querySelector(`${s} circle.bw-focus[data-follow]`), SVG)
      const from7 = await page.locator(`${CARD} .bw-ro`).evaluate((el) => el.dataset.follow ?? null)
      ctx.check(sel.follow === 0 && sel.on7 && sel.ro === null && from7 === '7' && (await followNode(ctx))?.h === b.cycles.paths[6][1], `a click on node 7 during a follow ends it: the ring on 7 (${sel.on7 ? 'drawn' : 'missing'}), ${sel.follow} follow rings, the readout at rest (${sel.ro ?? 'rest'}); the next F starts from 7 (readout from ${from7})`)
      // the follow's end, said: a lord at home is said once at the end, as a screen reader hears the readout (its
      // words and the mini nodes' hidden numerals, the aria-hidden drawing left out)
      for (let i = 2; i < b.cycles.paths[6].length; i++) await page.keyboard.press('f')
      const endSaid = await readoutSaid(ctx)
      const endRung = await page.locator(`${CARD} .bw-ro`).getAttribute('data-rung')
      ctx.check(endSaid.split('lord at home').length - 1 === 1, `the follow's readout says “lord at home” once at its end (“${endSaid}”, rung ${endRung})`)
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await page.locator(`${SVG} [data-hit="h1"]`).focus()
      await page.keyboard.press('Escape')
      // D29: with single-key shortcuts off, F on the drawing does nothing; the arrows and Enter still act, and Follow is
      // the palette's command, by its keyboard (⌘K) and by pointer (the toolbar's palette button), IN-bhavesha §5, §6
      await ctx.palette('single-key', 'Turn off single-key shortcuts')
      try {
        await toWeb(ctx, null)
        await page.locator(`${SVG} [data-hit="h1"]`).focus()
        await page.keyboard.press('f')
        await page.keyboard.press('ArrowRight')
        const gated = { follow: await page.locator(`${SVG} circle.bw-focus[data-follow]`).count(), ro: await page.locator(`${CARD} .bw-ro`).evaluate((el) => el.dataset.follow ?? null), on: await page.evaluate(() => document.activeElement?.getAttribute('data-hit') ?? null) }
        ctx.check(gated.follow === 0 && gated.ro === null && gated.on === 'h2', `D29: with single-key shortcuts off, F starts no follow (${gated.follow} follow rings, the readout ${gated.ro === null ? 'at rest' : `following from ${gated.ro}`}); → still moves to node 2 (${gated.on})`)
        // Enter after the arrow focuses bhāva 2: pressed here, its sign selected in the D1 card
        await page.keyboard.press('Enter')
        const sign2 = ((eng0.lagnaSign + 1) % 12) + 1
        const entered = await page.evaluate(
          ([svg, v]) => ({
            pressed: [...(document.querySelector(svg)?.querySelectorAll('[data-hit][aria-pressed="true"]') ?? [])].map((x) => x.getAttribute('data-hit')),
            d1: [...document.querySelectorAll(`${v} [data-chart-id="ov-D1"] polygon.cell-hit[aria-pressed="true"]`)].map((x) => Number(x.getAttribute('data-hit'))),
          }),
          [SVG, VIEW],
        )
        ctx.check(entered.pressed.join() === 'h2' && entered.d1.join() === String(sign2), `D29: Enter after → focuses bhāva 2 (pressed ${entered.pressed.join() || 'none'}) and the D1 card selects its sign ${sign2} (${entered.d1.join() || 'none'})`)
        // the palette's Follow, by keyboard: from the focused bhāva 7, one hop
        const p7 = b.cycles.paths[6]
        await page.locator(`${SVG} [data-hit="h7"]`).click()
        await page.keyboard.press('Meta+K')
        const dlg = page.getByRole('dialog', { name: 'Command palette' })
        await dlg.waitFor()
        await dlg.getByRole('combobox').fill('Follow the lords')
        // Enter runs the selected row of the list ranked for the words typed, which the palette ranks a render later
        // (React's deferred value): pressed before that, it runs the last list's top row (review 2, run
        // `S17-w3-b2rev1-r2`), so the step waits for the command to be the selected row, as a reader sees it
        await page.waitForFunction(() => document.querySelector('.pal-i[aria-selected="true"] .d .m')?.textContent === 'Follow the lords’ chain')
        await page.keyboard.press('Enter')
        await dlg.waitFor({ state: 'detached' })
        await page.waitForFunction((s) => !!document.querySelector(`${s} circle.bw-focus[data-follow]`), SVG)
        const byKeys = { at: (await followNode(ctx))?.h ?? null, ro: await page.locator(`${CARD} .bw-ro`).evaluate((el) => el.dataset.follow ?? null) }
        ctx.check(byKeys.at === p7[1] && byKeys.ro === '7', `D29: the palette's “Follow the lords’ chain” (⌘K, typed, Enter) starts a follow from the focused bhāva 7 (its ring at ${byKeys.at}, ${p7[1]} on paths[7]; the readout from ${byKeys.ro})`)
        // and by pointer: the toolbar's palette button, then the command, the next hop
        await ctx.palette('next hop', 'Follow the lords’ chain: the next hop')
        const byPointer = { at: (await followNode(ctx))?.h ?? null, ro: await page.locator(`${CARD} .bw-ro`).evaluate((el) => el.dataset.follow ?? null) }
        ctx.check(byPointer.at === p7[2] && byPointer.ro === '7', `D29: by pointer, the toolbar's palette and “Follow the lords’ chain: the next hop” move it one hop (its ring at ${byPointer.at}, ${p7[2]} on paths[7])`)
        await axChecks(ctx, b, 'during a follow from the palette', 7)
        // Esc twice: the first ends the follow and keeps the focus, the second clears it
        await page.locator(`${SVG} [data-hit="h7"]`).focus()
        await page.keyboard.press('Escape')
        const esc1 = { follow: await page.locator(`${SVG} circle.bw-focus[data-follow]`).count(), pressed: await page.locator(`${SVG} [data-hit][aria-pressed="true"]`).evaluateAll((xs) => xs.map((x) => x.getAttribute('data-hit'))) }
        await page.keyboard.press('Escape')
        const esc2 = { follow: await page.locator(`${SVG} circle.bw-focus[data-follow]`).count(), pressed: await page.locator(`${SVG} [data-hit][aria-pressed="true"]`).evaluateAll((xs) => xs.map((x) => x.getAttribute('data-hit'))) }
        ctx.check(esc1.follow === 0 && esc1.pressed.join() === 'h7' && esc2.follow === 0 && esc2.pressed.length === 0, `Esc ends the follow and keeps the focus (${esc1.follow} follow rings, pressed ${esc1.pressed.join() || 'none'}), then clears the focus (pressed ${esc2.pressed.join() || 'none'})`)
        // the keyboard's ring, left on bhāva 7 once Esc has cleared the focus, never reads as the selection (IN-bhavesha
        // §6): the cursor ring 3 px outside the heads and a loop's apex (ν + 14.5), the selection's ring the rim (ν); no
        // selection ring drawn. In light, dark and Increase Contrast
        for (const [what, set, unset] of [
          ['light', async () => undefined, async () => undefined],
          ['dark', async () => ctx.setTheme('parchment-dark'), async () => ctx.setTheme('parchment-light')],
          ['Increase Contrast', async () => page.emulateMedia({ contrast: 'more', reducedMotion: 'reduce' }), async () => page.emulateMedia({ contrast: 'no-preference', reducedMotion: 'reduce' })],
        ]) {
          await set()
          // back to bhāva 7 by the keyboard (→ from 6, which moves the cursor and selects nothing): the theme is set by
          // a pointer press in the palette, after which a programmatic focus is not :focus-visible
          await page.locator(`${SVG} [data-hit="h6"]`).focus()
          await page.keyboard.press('ArrowRight')
          const kr = await page.evaluate((sv) => {
            const svg = document.querySelector(sv)
            const hit = svg?.querySelector('[data-hit="h7"]')
            const ring = hit?.nextElementSibling?.classList.contains('inst-hit-ring') ? hit.nextElementSibling : null
            const node = svg?.querySelector('circle.bw-node[data-h="7"]')
            const cs = ring ? getComputedStyle(ring) : null
            const rb = ring?.getBoundingClientRect()
            const nb = node?.getBoundingClientRect()
            return {
              visible: document.activeElement === hit && !!hit?.matches(':focus-visible') && !!cs && cs.stroke !== 'none' && parseFloat(cs.strokeWidth) >= 2,
              ringR: rb ? Math.round((Math.max(rb.width, rb.height) / 2) * 100) / 100 : null,
              nodeR: nb ? Math.round((nb.width / 2) * 100) / 100 : null,
              sel: [...(svg?.querySelectorAll('circle.bw-focus') ?? [])].filter((c) => !c.closest('[data-layer="motion"]')).length,
            }
          }, SVG)
          ctx.check(
            kr.visible && kr.ringR !== null && kr.nodeR !== null && kr.ringR - kr.nodeR >= 10 && kr.sel === 0,
            `${what}: after Esc clears the focus, the keyboard's ring on bhāva 7 is the cursor ring, not the selection's (${kr.visible ? 'drawn' : 'not drawn'}; radius ${kr.ringR} px against the rim's ${kr.nodeR}; ${kr.sel} selection rings)`,
          )
          await unset()
        }
      } finally {
        await ctx.palette('single-key', 'Turn on single-key shortcuts')
      }
      await toWeb(ctx, null)
    } finally {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
    }
  })

  await ctx.step('Bhāveśa Web: the readout on a cycle and on an exchange the chains converge on (Delhi 1964, 1999): said word by word, never cut; a follow into each', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    try {
      for (const [name, date, time] of [
        [CYCLE, '7 nov 1964', '10:00 am'],
        [LEAD, '22 dec 1999', '11:00 am'],
      ]) {
        if (!(await chartTab(ctx, name).count())) await newChart(ctx, { name, date, time, place: 'New Delhi', tz: 'Asia/Kolkata' })
        await toWeb(ctx, name)
        const b = (await engineOf(ctx, name))?.b
        const t = b?.cycles.terminals.find((x) => x.kind !== 'own') ?? null
        ctx.check(!!t && (name === CYCLE ? t.kind === 'cycle' && t.members.length === 4 : t.kind === 'exchange'), `${name}: the engine ends chains in ${t ? `the ${t.kind} ${t.members.join(', ')} (${t.basin.length} bhāvas)` : 'no cycle or exchange'}`)
        if (!b || !t) continue
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await ctx.setWindow(w, h)
          await settled(ctx, ID)
          const ro = await readoutFit(ctx)
          ctx.check(
            ro.rung >= 0 && ro.text !== '' && ro.scroll <= ro.room + 0.5 && ro.drawn <= ro.room + 0.5 && Math.abs(ro.drawn - ro.counted) <= 1,
            `${name} at ${w}: the readout at rung ${ro.rung} fits its line, never cut (${ro.drawn} in ${ro.room} px, counted ${ro.counted}): “${ro.text}”`,
          )
          const said = await readoutSaid(ctx)
          ctx.check(leadSaid(b).test(said), `${name} at ${w}: the readout is said word by word (“${said}”)`)
          const chips = await chipsPlaced(ctx, `${name} at ${w}`, name === LEAD ? 1 : 0)
          if (name === LEAD && w === 1280) {
            // C86 (option b), C91: the chip is drawn, so no note stands and no `+1` follows a figure (wave 3 drew `9 of 12 →
            // 3 ⇄ 12 · +1` here); the readout names the terminals with the class word first, and a counts clause only after
            // them where the room holds it (where it does not, rung 7 drops the counts clause, never the class word: the
            // unit `S17 review #21, C86` sweeps those rooms)
            const left = await page.locator(`${VIEW} ${CARD} .bw-left`).count()
            ctx.check(
              /^(Ends: )?9 ⟲ · 3 ⇄ 12 Dainya( · |$)/.test(ro.text) && chips.join() === 'Dainya' && left === 0,
              `${name} at ${w}: C86, the readout keeps its terminals and class word ahead of any counts clause (rung ${ro.rung}: “${ro.text}”), the chip drawn (${chips.join(', ') || 'none'}), ${left ? 'a note beside it' : 'no note'}`,
            )
          }
          // nothing the drawing should hold is lost: the key whole (its thread's line and its tags' rows; IN-bhavesha §3,
          // SCOPE C21), the frame, every count tag and every occupant
          const reg = await registry(ctx, ID)
          const lost = Object.fromEntries(['keyDropped', 'keyShort', 'frameDropped', 'tagsDropped', 'overflowChips'].map((k) => [k, reg?.counts?.[k] ?? 0]))
          const keyed = await page.evaluate((sv) => {
            const svg = document.querySelector(sv)
            return { thread: svg?.querySelectorAll('line.bw-key-l').length ?? 0, tags: [...(svg?.querySelectorAll('text.bw-tag-t[data-kl]') ?? [])].map((t) => t.textContent), words: [...(svg?.querySelectorAll('text.bw-key:not(.bw-key-fr):not(.bw-key-f)') ?? [])].map((t) => t.firstChild?.textContent ?? '') }
          }, SVG)
          const tagNs = [...new Set(b.houses.filter((x) => x.dusthanaFrom !== null).map((x) => x.countFromHouse))]
          ctx.check(
            Object.values(lost).every((n) => n === 0) && keyed.thread === 1 && keyed.tags.length === tagNs.length && keyed.words.some((x) => /from its bhāva$/.test(x)),
            `${name} at ${w}: the key, the frame, every tag and occupant drawn (${JSON.stringify(lost)}; key “${keyed.words.join(' / ')}”, its tags ${keyed.tags.join(' ')})`,
          )
          await frameApart(ctx, `${name} at ${w}`)
          await noteHolds(ctx, `${name} at ${w}`)
          for (const t of ['parchment-light', 'parchment-dark']) {
            await ctx.setTheme(t)
            await settled(ctx, ID)
            await shotAtRest(ctx, `bhavesha-${name === CYCLE ? 'cycle' : 'lead'}-${w}-${t.replace('parchment-', '')}`, page.locator(`${VIEW} ${CARD}`))
          }
          await ctx.setTheme('parchment-light')
        }
        await ctx.setWindow(1440, 900)
        await settled(ctx, ID)
        // a follow from a bhāva whose chain runs two hops or more into the chart's cycle or exchange, to its end
        const ti = b.cycles.terminals.indexOf(t)
        const start = b.cycles.paths.findIndex((p, i) => b.cycles.terminalOf[i] === ti && p.length >= 3) + 1
        const path = b.cycles.paths[start - 1] ?? []
        await page.locator(`${SVG} [data-hit="h${start}"]`).click()
        for (let i = 1; i < path.length; i++) await page.keyboard.press('f')
        await page.waitForFunction(([s, at]) => [...(document.querySelector(s)?.querySelectorAll('circle.bw-focus[data-follow]') ?? [])].some((c) => !c.closest('[data-layer="motion"]') && c.dataset.follow === String(at)), [SVG, path[path.length - 1]])
        const live = (await page.locator(`${CARD} [aria-live="polite"]`).textContent()) ?? ''
        const fit = await readoutFit(ctx)
        const endWords = t.kind === 'cycle' ? `the chain ends in the cycle of houses ${t.members.join(', ')}` : `the chain ends in the Dainya exchange of houses ${t.members.join(' and ')}`
        const drawnEnd = t.kind === 'cycle' ? new RegExp(`${escapeRe([...t.members, t.members[0]].join(' → '))}|cycle of ${t.members.length}`) : new RegExp(`${escapeRe(t.members.join(' ⇄ '))} Dainya`)
        ctx.check(
          live.endsWith(endWords) && drawnEnd.test(fit.text) && fit.drawn <= fit.room + 0.5 && Math.abs(fit.drawn - fit.counted) <= 1,
          `${name}: a follow from bhāva ${start} (${path.join(' → ')}) ends in its ${t.kind}, said with its houses (“${live}”) and drawn (rung ${fit.rung}: “${fit.text}”, ${fit.drawn} in ${fit.room} px)`,
        )
        await copyEqualsSpoken(ctx, ID)
        await page.locator(`${SVG} [data-hit="h${start}"]`).focus()
        await page.keyboard.press('Escape')
        await page.keyboard.press('Escape')
      }
    } finally {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await ctx.setWindow(1440, 900)
    }
  })

  await ctx.step('Bhāveśa Web: what the drawing leaves out for want of room is listed (Chennai 13 Nov 1989 22:40, a tag; SCOPE C21, C64, C66)', async () => {
    if (!(await chartTab(ctx, LEFT_OUT).count())) await newChart(ctx, { name: LEFT_OUT, date: '13 nov 1989', time: '10:40 pm', place: 'Chennai', tz: 'Asia/Kolkata' })
    await toWeb(ctx, LEFT_OUT)
    const b = (await engineOf(ctx, LEFT_OUT))?.b
    const seen = []
    let noted = 0
    try {
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await ctx.setWindow(w, h)
        await settled(ctx, ID)
        const text = await noteHolds(ctx, `${LEFT_OUT} at ${w}`)
        const title = text === null ? '' : ((await page.locator(`${VIEW} ${CARD} .bw-left`).getAttribute('title')) ?? '')
        // each tag the note names is the engine's: the count from its bhāva, the bhāva, the bhāva its lord sits in
        const tags = [...title.matchAll(/the (\d+)(?:st|nd|rd|th) tag of house (\d+) \(its lord in (\d+)\)/g)].map((x) => x.slice(1).map(Number))
        ctx.check(
          !!b && tags.every(([n, hh, l]) => b.houses.some((x) => x.h === hh && x.countFromHouse === n && x.lordHouse === l)),
          `${LEFT_OUT} at ${w}: each tag the note names is the engine's (${tags.map(([n, hh, l]) => `${ordinalEn(n)} of ${hh}, lord in ${l}`).join('; ') || 'none named'})`,
        )
        const ro = await readoutFit(ctx)
        ctx.check(ro.rung >= 0 && ro.text !== '' && ro.scroll <= ro.room + 0.5 && ro.drawn <= ro.room + 0.5, `${LEFT_OUT} at ${w}: the readout beside the note fits its line, never cut (rung ${ro.rung}, ${ro.drawn} in ${ro.room} px): “${ro.text}”`)
        await copyEqualsSpoken(ctx, ID)
        seen.push(`${w} “${text ?? 'no note'}”${title ? ` (${title})` : ''}`)
        if (text !== null) noted += 1
        for (const t of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(t)
          await settled(ctx, ID)
          await shotAtRest(ctx, `bhavesha-left-out-${w}-${t.replace('parchment-', '')}`, page.locator(`${VIEW} ${CARD}`))
        }
        await ctx.setTheme('parchment-light')
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
    }
    ctx.check(noted > 0, `${LEFT_OUT}: the drawing leaves a label out at a width at least, and the note lists it (${seen.join('; ')})`)
  })

  await ctx.step('Bhāveśa Web: the unknown time (R-N: from the Candra lagna; R19: a sign that changes, the banner) and the polar place (S17-A2)', async () => {
    await newChart(ctx, { name: UNKNOWN, date: '23 aug 1987', place: 'Chennai', tz: 'Asia/Kolkata' })
    await toWeb(ctx, UNKNOWN)
    let e = await engineOf(ctx, UNKNOWN)
    ctx.check(e.unknown && e.b?.reference === 'moon', `the unknown time with every sign held: the engine counts from the Moon (${e.b?.reference ?? 'no table'})`)
    if (e.b) {
      const d = await drawn(ctx)
      const want = e.b.houses.map((x) => `${x.h}→${x.lordHouse}`).sort()
      const got = (d?.threads ?? []).map((t) => `${t.x}→${t.y}`).sort()
      const reg = await registry(ctx, ID)
      ctx.check(JSON.stringify(got) === JSON.stringify(want) && reg?.frameDefs?.count?.f?.reference === 'Candra', `unknown time: the 12 threads are the engine's from the Candra lagna, the frame read from Candra (${got.length}; ${reg?.frameDefs?.count?.f?.reference})`)
      // the frame's words on the card at 1x (T1-08 States): counted from the Candra lagna, the Lagna undetermined; the rule's own
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await ctx.setWindow(w, h)
        await settled(ctx, ID)
        const cw = await cardWords(ctx)
        ctx.check(
          /Candra lagna/.test(cw.frame.join(' ')) && cw.frame.includes('Lagna undetermined') && cw.together && SHORT_RULE.test(cw.rule) && !cw.ruleClipped,
          `unknown time at ${w}: the key reads the frame together (“${cw.frame.join(' / ')}”${cw.together ? '' : ', apart'}) and the rule line its rule (“${cw.rule}”, checks “${cw.checks.join(' · ')}”)`,
        )
        await variesHolds(ctx, `unknown time at ${w}`)
        await tEq(ctx, `unknown time at ${w}`, 'ov-moon')
      }
      await ctx.setWindow(1440, 900)
      await settled(ctx, ID)
      ctx.check((d?.chips ?? []).length === 0, `unknown time: an exchange is drawn without its class word (${(d?.chips ?? []).join(', ') || 'none'})`)
      const occ = (d?.occupants ?? []).filter((o) => /[0-9°′]/.test(o.text))
      ctx.check((d?.occupants ?? []).length > 0 && occ.length === 0, `unknown time: the occupants are a listing only, no degree (${(d?.occupants ?? []).map((o) => o.text).join(' ')})`)
      const owns = await ownsCells(ctx)
      const wantOwns = ownsOf(e.b)
      const bad = Object.entries(wantOwns).filter(([p, t]) => owns?.cells[p]?.text !== t || owns?.cells[p]?.vy)
      ctx.check(
        !!owns && bad.length === 0 && /Candra lagna/.test(owns.title ?? '') && /counted from the Candra lagna/.test(owns.said ?? '') && owns.shown === 'Owns (Candra)' && !owns.clipped,
        `unknown time: the Owns column is the engine's table from the Candra lagna, certain all day, and its header says so at 1x (“${owns?.shown}”${owns?.clipped ? ', clipped' : ''}; title “${owns?.title}”)${bad.length ? `; wrong: ${bad.map(([p, t]) => `${p} “${owns?.cells[p]?.text}”${owns?.cells[p]?.vy ? ' marked' : ''} for ${t}`).join('; ')}` : ''}`,
      )
      // with mean nodes (the default), a node's daily motion holds all day and reads as with the time known; a graha's varies
      const mot = await page.locator(TABLE).evaluate((t) => {
        const col = [...t.tHead.rows[0].cells].findIndex((th) => th.textContent.startsWith('Motion'))
        const out = {}
        for (const tr of t.tBodies[0].rows) {
          const c = tr.cells[col].cloneNode(true)
          c.querySelectorAll('.visually-hidden').forEach((x) => x.remove())
          out[tr.querySelector('[data-graha]')?.getAttribute('data-graha')] = { text: c.textContent.trim(), vy: tr.cells[col].classList.contains('vy') }
        }
        return out
      })
      const nodes = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.core.nodes.type)
      ctx.check(
        nodes === 'mean' && ['Ra', 'Ke'].every((p) => /°/.test(mot[p]?.text ?? '') && !mot[p]?.vy) && mot.Mo?.text === 'undetermined' && mot.Mo?.vy,
        `unknown time, ${nodes} nodes: Rāhu's and Ketu's Motion / day read as with the time known (${mot.Ra?.text}, ${mot.Ke?.text}), the Moon's undetermined in the Varies mark (${mot.Mo?.text})`,
      )
      // T-LINK under the Moon's reference: a node selects the bhāva in the Candra lagna card, and the inspector opens
      // it, as a sign (Rāśi: the Candra lagna chart's houses are signs, Inspector `focusKind`)
      await page.locator(`${SVG} [data-hit="h3"]`).click()
      // the hero's name in any label mode: the sign's name in the mode shown, with its English name beside it in the
      // others (Inspector RasiFocus), so the check reads the whole `.nm`, whatever mode an earlier step left set
      const link = await page.evaluate((v) => {
        const ins = document.querySelector('aside.inspector')
        return {
          moon: [...document.querySelectorAll(`${v} [data-chart-id="ov-moon"] polygon.cell-hit[aria-pressed="true"]`)].map((x) => Number(x.getAttribute('data-hit'))),
          kind: ins?.querySelector('.ins-h .v')?.textContent?.trim() ?? '',
          name: ins?.querySelector('.hero .nm')?.textContent?.trim() ?? '',
          d9: ins?.querySelectorAll('[data-linked="D9"]').length ?? 0,
        }
      }, VIEW)
      const sign3 = ((e.moonSign + 2) % 12) + 1
      ctx.check(
        link.moon.join() === String(sign3) && link.kind === 'Rāśi' && link.name.includes(SIGN_EN[sign3 - 1]),
        `unknown time: a click on node 3 selects bhāva 3 in the Candra lagna card (its sign ${sign3}; pressed ${link.moon.join() || 'none'}) and the inspector opens its sign (“${link.kind}: ${link.name}”, ${SIGN_EN[sign3 - 1]})`,
      )
      // with the web in slot 3 no D9 chart is drawn, so the companion names no D9 cell (Inspector's `linked`: INT, IN-bhavesha §10)
      ctx.check(link.d9 === 0, `unknown time, the web in slot 3: the inspector's linked cells name no D9 cell, no D9 chart being on screen (${link.d9} named)`)
      await page.keyboard.press('Escape')
      await noNoonValues(ctx, ID, [CARD, TABLE, 'aside.inspector'])
      await copyEqualsSpoken(ctx, ID)
      await axChecks(ctx, e.b, 'unknown time at rest')
      await tableFits(ctx, 'unknown time')
      await shotAtRest(ctx, 'bhavesha-unknown-1440', page.locator(`${VIEW} ${CARD}`))
    }
    await newChart(ctx, { name: CHANGES, date: '16 mar 1980', place: 'Chennai', tz: 'Asia/Kolkata' })
    await toWeb(ctx, CHANGES)
    e = await engineOf(ctx, CHANGES)
    const banner = (await page.locator(`${VIEW} ${CARD} .bw-banner:not(.bw-why)`).textContent().catch(() => null)) ?? ''
    const svgs = await page.locator(SVG).count()
    ctx.check(e.unknown && e.b === null && banner === e.banner && svgs === 0, `unknown time with the Moon changing sign: no lordship table, the card shows the unknown-time banner's words in place of the web (“${banner.slice(0, 80)}”; ${svgs} drawings)`)
    // fails closed in the DESIGN empty state (T-STATE): the sunken well with its ring and icon, centred in the body box
    const well = await page.evaluate((c) => {
      const w = document.querySelector(`${c} .bw-body .empty-well`)
      const body = document.querySelector(`${c} .bw-body`)
      if (!w || !body) return null
      const a = w.getBoundingClientRect()
      const b = body.getBoundingClientRect()
      const cs = getComputedStyle(w)
      return { icon: !!w.querySelector(':scope > svg.ico'), bg: cs.backgroundColor, ring: cs.boxShadow, dx: Math.round((a.left + a.width / 2 - (b.left + b.width / 2)) * 10) / 10, dy: Math.round((a.top + a.height / 2 - (b.top + b.height / 2)) * 10) / 10, inside: a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5 }
    }, `${VIEW} ${CARD}`)
    ctx.check(!!well && well.icon && well.ring !== 'none' && Math.abs(well.dx) <= 1 && Math.abs(well.dy) <= 1 && well.inside, `the banner state is the DESIGN empty state: a sunken well (${well?.bg}, ring ${well?.ring}) with its icon, centred in the body box (${well?.dx}, ${well?.dy} px off), inside it`)
    // and why, from the engine's Moon signs on the birth day's clock, as the inspector's Moon sign row writes them
    const why = (await page.locator(`${VIEW} ${CARD} .bw-why`).textContent().catch(() => null)) ?? ''
    const moonRow = await page.evaluate(() => document.querySelector('aside.inspector [data-unknown="moon-signs"]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '')
    const until = /until (\d\d:\d\d)/.exec(moonRow)?.[1]
    ctx.check(
      /^No lordship web: the Moon changes sign during the day \(Aq until \d\d:\d\d, Pi after\), so neither the Lagna nor the Candra lagna holds\.$/.test(why) && (!until || why.includes(`until ${until}`)),
      `unknown time with the Moon changing sign: the card says why there is no web (“${why}”; the inspector's Moon sign “${moonRow}”)`,
    )
    const owns = await ownsCells(ctx)
    const und = Object.entries(owns?.cells ?? {}).filter(([p]) => !['As', 'Ra', 'Ke'].includes(p))
    ctx.check(und.length === 7 && und.every(([, c]) => c.text === 'undetermined' && c.vy), `R-U: with no table the seven grahas' Owns read undetermined in the Varies mark (${und.map(([p, c]) => `${p} ${c.text}${c.vy ? '' : ' unmarked'}`).join(', ')})`)
    await tableFits(ctx, 'unknown time, no lordship table')
    await toWeb(ctx, CHANGES)
    const bannerLines = await page.locator(`${VIEW} ${CARD} .inst-spoken li`).allTextContents()
    ctx.check(bannerLines.length === 2 && bannerLines[1] === why, `the banner state's spoken list is its two lines (${bannerLines.length})`)
    // the frame the card states with no table: the prototype's caption `Lagna undetermined` in r2 and in the name's title,
    // never `from Lagna`, which the banner says does not hold (IN-bhavesha §9); the well in one ink (text-3, as every
    // empty well)
    const head = await page.evaluate((c) => {
      const card = document.querySelector(c)
      const ps = [...(card?.querySelectorAll('.bw-banner') ?? [])].map((p) => getComputedStyle(p).color)
      return { cap: card?.querySelector('.r2 .bw-cap')?.textContent ?? null, title: card?.querySelector('.r1 .bw-vn')?.getAttribute('title') ?? null, inks: ps, well: card ? getComputedStyle(card.querySelector('.empty-well') ?? card).color : null }
    }, `${VIEW} ${CARD}`)
    ctx.check(
      head.cap === 'Lagna undetermined' && (head.title === null || (head.title.endsWith('· Lagna undetermined') && !/from Lagna/.test(head.title))) && head.inks.length === 2 && head.inks.every((x) => x === head.well),
      `the banner state names its frame: r2 “${head.cap}”, the name's title “${head.title}”; its two paragraphs in the well's ink (${head.inks.join(', ')}; well ${head.well})`,
    )
    await captionHolds(ctx, 'the banner state at 1440 light')
    // shot at rest, before Copy as text's “copied” window
    await keptWhole(ctx, 'the banner at 1440 light')
    await shotAtRest(ctx, 'bhavesha-banner-1440', page.locator(`${VIEW} ${CARD}`))
    // T-A11Y's Copy as text on a card with no drawing: the kit's check waits for no registry entry there (it notes the
    // banner) and reads and presses the first Bhāveśa card in the document by a strict click, so the banner card must be
    // the only one (an Activity-hidden view's card stays in the document; an inactive chart tab's is detached)
    const cards = await page.locator(CARD).count()
    ctx.check(cards === 1, `the banner: the Bhāveśa card is the only one in the document (${cards}), so Copy as text is checked on it`)
    await copyEqualsSpoken(ctx, ID)
    // the sample's date with the time unknown: from the Candra lagna its web holds the exchange of 5 and 7, drawn without
    // its class word (the engine's noon item classes it by the Lagna-counted houses, which the day does not hold)
    await newChart(ctx, { name: DELHI_UNKNOWN, date: '1 jan 2000', place: 'New Delhi', tz: 'Asia/Kolkata' })
    await toWeb(ctx, DELHI_UNKNOWN)
    e = await engineOf(ctx, DELHI_UNKNOWN)
    const dx = e.b?.exchanges ?? []
    const dd = await drawn(ctx)
    const dro = await page.locator(`${CARD} .bw-ro`).getAttribute('data-text')
    const row5 = await page.locator(`${CARD} .inst-spoken li`).nth(5).textContent()
    ctx.check(
      e.b?.reference === 'moon' && dx.length === 1 && dx[0].a === 5 && dx[0].b === 7 && e.parivartana.length === 1 && (dd?.chips ?? []).length === 0 && /5 ⇄ 7 exchange/.test(dro ?? '') && !/Mahā|Khala|Dainya/.test(dro ?? '') && /exchange with house 7 \(its class reads the Lagna, which is undetermined\)/.test(row5 ?? ''),
      `unknown time, an exchange from the Candra lagna: drawn without its class word, though the engine's noon item is ${e.parivartana[0]?.id ?? 'none'} (exchanges ${dx.map((x) => `${x.a}-${x.b}`).join(', ') || 'none'}; chips ${(dd?.chips ?? []).join(', ') || 'none'}; readout “${dro}”; row 5 “${row5}”)`,
    )
    await shotAtRest(ctx, 'bhavesha-unknown-exchange-1440', page.locator(`${VIEW} ${CARD}`))
    await newChart(ctx, { name: POLAR, date: '21 jun 1995', time: '3:30 am', place: 'Tromsø', tz: 'Europe/Oslo' })
    await toWeb(ctx, POLAR)
    e = await engineOf(ctx, POLAR)
    const pw = await cardWords(ctx)
    ctx.check(
      e.b?.reference === 'lagna' && /\bpolar Lagna\b/.test(pw.frame.join(' ')) && (e.polar === null || pw.frameTitle === e.polar),
      `polar: the web counts from the engine's D1 Lagna, the key's frame reading the polar Lagna (“${pw.frame.join(' / ')}”) in the engine's words (${pw.frameTitle})`,
    )
    await copyEqualsSpoken(ctx, ID)
    await axChecks(ctx, e.b, 'polar at rest')
    await shotAtRest(ctx, 'bhavesha-polar-1440', page.locator(`${VIEW} ${CARD}`))
    // the three states shot at 1280 as well, and dark at both widths (the narrow slot's key, frame and tags), each
    // drawing's key, frame and tags placed; at 1280 every state's card the D1 card's width (its slot's), and the page's
    // scrollbars reported where they differ
    const widths = []
    try {
      for (const [name, shot] of [
        [UNKNOWN, 'unknown'],
        [CHANGES, 'banner'],
        [POLAR, 'polar'],
      ])
        for (const t of ['parchment-light', 'parchment-dark'])
          for (const [w, h] of [
            [1440, 900],
            [1280, 800],
          ]) {
            if (w === 1440 && t === 'parchment-light') continue
            await ctx.setTheme(t)
            await ctx.setWindow(w, h)
            await toWeb(ctx, name)
            if (shot !== 'banner') {
              const c = (await registry(ctx, ID))?.counts ?? {}
              const lost = ['frameDropped', 'keyDropped', 'tagsDropped', 'overflowChips'].filter((k) => (c[k] ?? 0) > 0)
              ctx.check(lost.length === 0, `${shot} at ${w} ${t}: the key, the frame, the tags and every graha placed${lost.length ? ` (${lost.map((k) => `${k} ${c[k]}`).join(', ')})` : ''}`)
              await frameApart(ctx, `${shot} at ${w} ${t}`)
              await noteHolds(ctx, `${shot} at ${w} ${t}`)
              // the rule's words stand at both widths in either scheme (the kit's RuleLine fits them at 1280: IK.md §11)
              const cw = await cardWords(ctx)
              ctx.check(SHORT_RULE.test(cw.rule) && !cw.ruleClipped, `${shot} at ${w} ${t}: the rule's words stand on the card (“${cw.rule}”${cw.ruleClipped ? ' clipped' : ''}; checks “${cw.checks.join(' · ')}”)`)
            }
            if (shot === 'banner') await keptWhole(ctx, `the banner at ${w} ${t}`)
            if (shot === 'banner') await captionHolds(ctx, `the banner state at ${w} ${t}`)
            if (shot === 'unknown') await variesHolds(ctx, `unknown time at ${w} ${t}`)
            const size = await page.evaluate(
              ([v, c]) => {
                const card = document.querySelector(`${v} ${c}`)?.getBoundingClientRect()
                const d1 = document.querySelector(`${v} .slots > .slot:nth-child(1)`)?.getBoundingClientRect()
                const sc = [...document.querySelectorAll('.tab-panel:not([style*="none"]), .tab-panel:not([style*="none"]) *')].filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => `${e.className || e.tagName} ${e.offsetWidth - e.clientWidth}px`)
                // the workspace's scroll and the canvas's hold (Overview.tsx): a held bar is reported with the canvas's
                // fill and its height, so a width lost to the bar says why
                const cv = document.querySelector(`${v}.ov-canvas`)
                const ws = cv?.closest('.workspace')
                const bar = ws ? ws.offsetWidth - ws.clientWidth : null
                const held = cv?.hasAttribute('data-bar-hold') ? `held ${cv.style.getPropertyValue('--bar-hold')}` : 'not held'
                const why = ws && bar ? `workspace bar ${bar}px, ${held}, over ${ws.scrollHeight - ws.clientHeight}px, fill ${cv?.style.getPropertyValue('--fill')}, canvas ${Math.round((cv?.getBoundingClientRect().height ?? 0) * 100) / 100}px` : ''
                return { w: card ? Math.round(card.width * 100) / 100 : null, d1: d1 ? Math.round(d1.width * 100) / 100 : null, page: document.documentElement.clientWidth, scroll: [why, ...sc.slice(0, 3)].filter(Boolean).join('; ') }
              },
              [VIEW, CARD],
            )
            if (w === 1280) widths.push({ what: `${shot} ${t.replace('parchment-', '')}`, ...size })
            // a web reached first at 1280 (its chart's tab shown again at the new width) shows the D9 card's cold row
            // there (IN-bhavesha §1; S17 review #14)
            if (w === 1280) {
              const chips = await slotChips(ctx, true)
              ctx.check(cold1280 !== null && JSON.stringify(chips) === JSON.stringify(cold1280), `${shot} at 1280 ${t}: the web's chips are the D9 card's cold 1280 row (web ${chips.join(' ')} ⌄; cold ${cold1280?.join(' ') ?? 'not read'} ⌄)`)
            }
            await shotAtRest(ctx, `bhavesha-${shot}-${w}-${t.replace('parchment-', '')}`, page.locator(`${VIEW} ${CARD}`))
          }
    } finally {
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
    }
    const w0 = widths[0]?.w ?? null
    ctx.check(
      widths.length === 6 && widths.every((x) => x.w !== null && x.w === w0 && x.d1 !== null && Math.abs(x.d1 - x.w) <= 0.05),
      `at 1280 every state's card is one width, the D1 card's (${widths.map((x) => `${x.what} ${x.w} (D1 ${x.d1}; page ${x.page}${x.scroll ? `; scrolling ${x.scroll}` : ''})`).join(', ')})`,
    )
  })

  await ctx.step('Bhāveśa Web: the kit’s audits, Copy as text, T-IDLE, T-PERF (S17-A1), the cold view switch, the focus sweep (S17-A4)', async () => {
    const delhi = await sampleChart(ctx)
    await toWeb(ctx, REF)
    const keys = ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'End', 'Home', 'Enter', 'ArrowRight']
    const audit = { away: () => ctx.openTab('Vargas'), back: () => toWeb(ctx, null), keys, noProbe: 'the web has no probe: its twelve bhāvas are its targets (IN-bhavesha §6)' }
    await auditInstrument(ctx, ID, audit)
    // T-A11Y under Increase Contrast (INSTRUMENTS §1.13, I6): the kit's whole audit under the OS's prefers-contrast: more,
    // at rest, with a bhāva focused and during a follow
    await page.emulateMedia({ contrast: 'more' })
    try {
      for (const [what, shot, set] of [
        ['at rest', 'rest', async () => undefined],
        ['bhāva 9 focused', 'focus', async () => page.locator(`${SVG} [data-hit="h9"]`).click()],
        ['a follow, two hops', 'follow', async () => twoHops(ctx, REF, 'Increase Contrast')],
      ]) {
        await toWeb(ctx, REF)
        await set()
        await settled(ctx, ID)
        const on = await page.evaluate(() => matchMedia('(prefers-contrast: more)').matches)
        ctx.check(on, `Increase Contrast ${what}: prefers-contrast: more in force`)
        // shot in the state set, before the audit's keys move the focus and end a follow
        await shotAtRest(ctx, `bhavesha-contrast-more-${shot}-1440`, page.locator(`${VIEW} ${CARD}`))
        await auditInstrument(ctx, ID, audit)
        await toWeb(ctx, REF)
        await page.locator(`${SVG} [data-hit="h1"]`).focus()
        await page.keyboard.press('Escape')
        await page.keyboard.press('Escape')
      }
    } finally {
      await page.emulateMedia({ contrast: 'no-preference' })
    }
    // the state inks on the chart fill (IN-bhavesha §5), light and dark, with and without Increase Contrast: the arrivals
    // and a hovered lord's threads 3:1 or more on the fill; the arrivals an ink of their own (--text-1), never the plain
    // threads'; the hover 1 px solid accent. Each read from the stylesheet on a probe path in the drawing, then removed.
    try {
      for (const t of ['parchment-light', 'parchment-dark'])
        for (const contrast of ['no-preference', 'more']) {
          await ctx.setTheme(t)
          await page.emulateMedia({ contrast })
          await toWeb(ctx, REF)
          const ink = await page.evaluate((sel) => {
            const svg = document.querySelector(sel)
            if (!svg) return null
            const rgba = (c) => {
              const m = /rgba?\(([^)]+)\)/.exec(c)
              const v = m ? m[1].split(/[ ,/]+/).filter(Boolean).map(Number) : [0, 0, 0, 1]
              return [v[0], v[1], v[2], v[3] ?? 1]
            }
            const lum = ([r, g, b]) => {
              const f = (x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
              return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
            }
            const over = (c, bg) => [0, 1, 2].map((i) => c[i] * c[3] + bg[i] * (1 - c[3]))
            const ratio = (a, b) => {
              const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
              return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100
            }
            const fill = rgba(getComputedStyle(svg.querySelector('.bw-bg')).fill)
            const probe = (cls) => {
              const el = document.createElementNS('http://www.w3.org/2000/svg', 'path')
              el.setAttribute('class', cls)
              svg.appendChild(el)
              const cs = getComputedStyle(el)
              const out = { c: over(rgba(cs.stroke), fill), w: parseFloat(cs.strokeWidth), raw: cs.stroke }
              el.remove()
              return out
            }
            const plain = probe('bw-th')
            const arr = probe('bw-th bw-arr')
            const hv = probe('bw-th bw-hv')
            return { arrFill: ratio(arr.c, fill), hvFill: ratio(hv.c, fill), plainFill: ratio(plain.c, fill), arrPlain: ratio(arr.c, plain.c), arr: arr.raw, plain: plain.raw, hv: hv.raw, hvW: hv.w }
          }, SVG)
          ctx.check(
            !!ink && ink.arrFill >= 3 && ink.hvFill >= 3 && ink.arr !== ink.plain && ink.hvW === 1,
            `${t}, contrast ${contrast}: the arrivals ${ink?.arrFill}:1 and a hover ${ink?.hvFill}:1 on the chart fill (the plain threads ${ink?.plainFill}:1); the arrivals' ink (${ink?.arr}) is not the plain threads' (${ink?.plain}), ${ink?.arrPlain}:1 apart; the hover ${ink?.hv} at ${ink?.hvW} px`,
          )
        }
    } finally {
      await page.emulateMedia({ contrast: 'no-preference' })
      await ctx.setTheme('parchment-light')
    }
    // T-DIR (I2): the web turns on screen the way the chart style says (South clockwise, North and East
    // anticlockwise, an explicit direction over the style), read from its numerals' signs
    await tDir(ctx, ID, { show: () => toWeb(ctx, null) })
    for (const t of ['parchment-light', 'parchment-dark'])
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await ctx.setTheme(t)
        await ctx.setWindow(w, h)
        await toWeb(ctx, delhi)
        await shotAtRest(ctx, `bhavesha-sample-${w}-${t.replace('parchment-', '')}`, page.locator(`${VIEW} ${CARD}`))
        await page.locator(`${SVG} [data-hit="h9"]`).click()
        await settled(ctx, ID)
        await focusLineSaid(ctx, 9, `the sample at ${w} ${t}`)
        await shotAtRest(ctx, `bhavesha-sample-focus-${w}-${t.replace('parchment-', '')}`, page.locator(`${VIEW} ${CARD}`))
        await page.keyboard.press('Escape')
        await shotAtRest(ctx, `bhavesha-overview-sample-${w}-${t.replace('parchment-', '')}`)
      }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
    await toWeb(ctx, delhi)
    await copyEqualsSpoken(ctx, ID)
    await axChecks(ctx, (await engineOf(ctx, delhi)).b, 'the sample at rest')
    await toWeb(ctx, REF)
    const refB = (await engineOf(ctx, REF)).b
    await copyEqualsSpoken(ctx, ID)
    await axChecks(ctx, refB, 'the reference chart at rest')
    await page.locator(`${SVG} [data-hit="h9"]`).click()
    await settled(ctx, ID)
    await axChecks(ctx, refB, 'the reference chart, bhāva 9 focused', 9)
    await page.keyboard.press('Escape')
    await page.locator(`${SVG} [data-hit="h1"]`).focus()
    await page.keyboard.press('f')
    await copyEqualsSpoken(ctx, ID)
    await page.keyboard.press('Escape')
    await page.evaluate(() => document.activeElement?.blur?.())
    await page.waitForFunction((s) => document.querySelector(s)?.getAttribute('data-state') === 'idle', `${CARD} .inst-h button[aria-label$=" as text"]`, { timeout: 6000 }).catch(() => undefined)
    await idle(ctx, ID)
    // T-PERF's node budget is the web's own (≤ 300, §6.9), under the kit's 2500, at 1440 and 1280
    await perf(ctx, ID, { cold: () => remount(ctx), morph: hop, nodes: NODE_BUDGET })
    await ctx.setWindow(1440, 900)
    await viewSwitch(ctx, ID, {
      // a first mount (SCOPE C59, C81): the reference chart's tab closed and opened afresh on the Vargas view (the kit's
      // `section` option, which fails where an Overview panel is mounted in the new tab, and parks the pointer and lets
      // the focus go), so the press of 1 mounts the Overview and the web in it
      cold: () => freshTab(ctx, REF, { section: 'vargas' }),
      // the kit sends the requests to host B and holds the busy half to host B busy at the key press (IK.md §14, §16)
      busyHostB: () => hostBLoad(ctx, REF),
      press: () => page.keyboard.press('1'),
      // the web reads no engine series: its lordship table is the chart's own (`chart.bhavesha`), so no view request
      // precedes its paint (SCOPE C59)
      asks: false,
    })
    await toWeb(ctx, null)
  })

  await ctx.step('Bhāveśa Web: Devanagari labels shot at rest and with bhāva 5 focused (1440 and 1280, light and dark)', async () => {
    await toWeb(ctx, REF)
    const was = await modeNow(ctx)
    await ctx.setMode('hi')
    try {
      for (const t of ['parchment-light', 'parchment-dark'])
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await ctx.setTheme(t)
          await ctx.setWindow(w, h)
          await toWeb(ctx, REF)
          await page.locator(`${SVG} [data-hit="h1"]`).focus()
          await page.keyboard.press('Escape')
          await page.evaluate(() => document.activeElement?.blur?.())
          await settled(ctx, ID)
          const deva = await page.locator(`${SVG} text.inst-g`).evaluateAll((ts) => ts.filter((x) => /[\u0900-\u097F]/.test(x.textContent ?? '')).length)
          ctx.check(deva > 0, `labels=hi at ${w} ${t}: the occupants are drawn in Devanagari (${deva})`)
          if (w === 1440 && t === 'parchment-light') await copyEqualsSpoken(ctx, ID)
          await shotAtRest(ctx, `bhavesha-hi-${w}-${t.replace('parchment-', '')}`, page.locator(`${VIEW} ${CARD}`))
          await page.locator(`${SVG} [data-hit="h5"]`).click()
          await revealsEnd(ctx, ID)
          await settled(ctx, ID)
          await focusLineSaid(ctx, 5, `labels=hi at ${w} ${t}`)
          await shotAtRest(ctx, `bhavesha-hi-focus-${w}-${t.replace('parchment-', '')}`, page.locator(`${VIEW} ${CARD}`))
          await page.keyboard.press('Escape')
        }
      // the sample chart's Mahā exchange under Devanagari labels: its class word is the Yogas list's own (SCOPE W1: the
      // class part of `महा परिवर्तन`, tagged sa-Deva) on its chip, in the readout and in the spoken row, as the Yogas list
      // and the inspector's Flags name the item beside it
      const delhi = await sampleChart(ctx)
      await ctx.setTheme('parchment-light')
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await ctx.setWindow(w, h)
        await toWeb(ctx, delhi)
        const hiw = await page.evaluate(
          ([c, sv]) => {
            const card = document.querySelector(c)
            const chip = document.querySelector(`${sv} text.bw-chip-t`)
            const ro = card?.querySelector('.bw-ro [lang="sa-Deva"]')
            return {
              chip: chip ? (chip.firstChild?.textContent ?? '') : null,
              chipLang: chip?.getAttribute('lang') ?? null,
              chipTitle: chip?.querySelector('title')?.textContent ?? null,
              ro: ro?.textContent ?? null,
              latin: /\b(?:Mahā|Khala|Dainya)\b/.test(card?.querySelector('.bw-ro')?.textContent ?? ''),
              row: [...(card?.querySelectorAll('.inst-spoken li') ?? [])].map((li) => li.textContent ?? '').find((x) => /exchange with house 11/.test(x)) ?? null,
            }
          },
          [`${VIEW} ${CARD}`, SVG],
        )
        const reg = await registry(ctx, ID)
        ctx.check(
          ((w === 1280 && hiw.chip === null) || (hiw.chip === 'महा' && hiw.chipLang === 'sa-Deva' && /^महा परिवर्तन between bhāvas 9 and 11: /.test(hiw.chipTitle ?? ''))) && hiw.ro === 'महा' && !hiw.latin && /exchange with house 11 \(महा\);/.test(hiw.row ?? '') && (reg?.problems ?? ['no registry']).length === 0,
          `labels=hi at ${w}, the sample chart: the class word in the label script, the Yogas list's (chip “${hiw.chip}” ${hiw.chipLang}, its title “${hiw.chipTitle}”; readout “${hiw.ro}”${hiw.latin ? ', an IAST class word too' : ''}; spoken “${hiw.row}”; audit ${(reg?.problems ?? ['no registry']).join('; ') || 'clean'})`,
        )
        await shotAtRest(ctx, `bhavesha-hi-sample-${w}`, page.locator(`${VIEW} ${CARD}`))
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
      await ctx.openTab('Overview')
      await ctx.setMode(was)
    }
  })

  await ctx.step('Bhāveśa Web: Devanagari numerals at 1440 and 1280: every figure the card writes in them, its citations as printed (INSTRUMENTS §1.10, SCOPE C23)', async () => {
    const delhi = await sampleChart(ctx)
    await ctx.setNumerals('devanagari')
    try {
      for (const name of [REF, delhi])
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await ctx.setWindow(w, h)
          await toWeb(ctx, name)
          await page.locator(`${SVG} [data-hit="h1"]`).focus()
          await page.keyboard.press('Escape')
          await page.keyboard.press('Escape')
          await settled(ctx, ID)
          const ro = await readoutFit(ctx)
          ctx.check(ro.rung >= 0 && /[०-९]/.test(ro.text ?? '') && ro.drawn <= ro.room + 0.5 && Math.abs(ro.drawn - ro.counted) <= 1, `${name} at ${w}, Devanagari numerals: the readout at rung ${ro.rung} in them, its counted width the drawn (counted ${ro.counted}, drawn ${ro.drawn}, in ${ro.room} px): “${ro.text}”`)
          // the key explains the count tags drawn and no other (IN-bhavesha §3): the ordinal in words (`twelfth`) is
          // wider than `12th`, and a tag with no place is the note's, never a key row's (review 2: the reference chart at
          // 1280 drew the key's `twelfth` row with its tag left out)
          const tg = await page.evaluate((sv) => {
            const svg = document.querySelector(sv)
            const at = (q) => [...new Set([...(svg?.querySelectorAll(q) ?? [])].map((t) => t.textContent))].sort()
            return { drawn: at('text.bw-tag-t[data-h]'), keyed: at('text.bw-tag-t[data-kl]') }
          }, SVG)
          const dropped = (await registry(ctx, ID))?.counts?.tagsDropped ?? 0
          ctx.check(tg.keyed.join() === tg.drawn.join(), `${name} at ${w}, Devanagari numerals: the key's tag rows are the tags drawn (drawn ${tg.drawn.join(' ') || 'none'}; the key's ${tg.keyed.join(' ') || 'none'}; ${dropped} left out)`)
          await noteHolds(ctx, `${name} at ${w}, Devanagari numerals`, (n) => String(n).replace(/[0-9]/g, (d) => '०१२३४५६७८९'[Number(d)]))
          await copyEqualsSpoken(ctx, ID)
          // with a bhāva focused too (its focus line in the key or the readout, and in the spoken list where unplaced)
          await page.locator(`${SVG} [data-hit="h9"]`).click()
          await settled(ctx, ID)
          const texts = await page.evaluate(
            ([card, svg]) => {
              const c = document.querySelector(card)
              const sv = document.querySelector(svg)
              const ro = c?.querySelector('.bw-ro')
              const rw = c?.querySelector('.inst-rule .inst-rl-what')
              return [
                ['readout', ro?.dataset.text ?? ''],
                ['readout title', ro?.getAttribute('title') ?? ''],
                ...[...(c?.querySelectorAll('.inst-spoken li') ?? [])].map((x) => ['spoken', x.textContent ?? '']),
                ['drawing', sv?.getAttribute('aria-label') ?? ''],
                ...[...(sv?.querySelectorAll('[data-hit]') ?? [])].map((x) => ['node', x.getAttribute('aria-label') ?? '']),
                ...[...(sv?.querySelectorAll('text') ?? [])].map((x) => ['drawn', x.firstChild?.textContent ?? '']),
                ...[...(sv?.querySelectorAll('title') ?? [])].map((x) => ['title', x.textContent ?? '']),
                ...[...(c?.querySelectorAll('.inst-rule .inst-rl-chk') ?? [])].map((x) => ['check', `${x.textContent ?? ''} ${x.getAttribute('title') ?? ''}`]),
                ['rule', rw?.textContent ?? ''],
                ['rule title', rw?.getAttribute('title') ?? ''],
              ]
            },
            [`${VIEW} ${CARD}`, SVG],
          )
          const bad = texts.filter(([, t]) => latinFigures(t).length > 0)
          const cited = texts.find(([k]) => k === 'rule title')?.[1] ?? ''
          ctx.check(
            bad.length === 0 && texts.filter(([, t]) => /[०-९]/.test(t)).length > 20 && /BPHS 24/.test(cited),
            `${name} at ${w}, Devanagari numerals: no Latin figure outside a citation in ${texts.length} texts (the rule's title “${cited.slice(0, 120)}”)${bad.length ? `; Latin in ${bad.slice(0, 4).map(([k, t]) => `${k} “${t.slice(0, 90)}”`).join('; ')}` : ''}`,
          )
          await shotAtRest(ctx, `bhavesha-numerals-${name === REF ? 'ref' : 'sample'}-${w}`, page.locator(`${VIEW} ${CARD}`))
          await page.keyboard.press('Escape')
        }
    } finally {
      await ctx.setNumerals('latin')
      await ctx.setWindow(1440, 900)
    }
  })

  await ctx.step('Bhāveśa Web: state coverage (S17-A2: at rest, a focused bhāva and a follow under the second chart, Devanagari labels, an unknown time, a polar place, reduced motion; each held to T-EQ)', async () => {
    await toWeb(ctx, REF)
    const was = await modeNow(ctx)
    let current = REF
    const at = async () => toWeb(ctx, current)
    // each mode entered, then held to the web's own node budget (≤ 300, §6.9) in the state it is covered under
    const budget = (mode, enter) => async () => {
      await enter()
      await settled(ctx, ID)
      const n = (await registry(ctx, ID))?.nodes ?? 0
      const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
      ctx.check(n > 0 && n <= NODE_BUDGET, `bhavesha: ${mode} on ${current}${reduced ? ', reduced motion' : ''}: the drawing has ${n} nodes (≤ ${NODE_BUDGET}, its own budget)`)
    }
    await stateCoverage(ctx, ID, {
      modes: {
        'at rest': budget('at rest', async () => {
          await at()
          await page.locator(`${SVG} [data-hit="h1"]`).focus()
          await page.keyboard.press('Escape')
          await page.keyboard.press('Escape')
        }),
        'bhāva 5 focused': budget('bhāva 5 focused', async () => {
          await at()
          // from rest: the tab keeps its focus (R-Q), and a click on the focused bhāva lets it go
          await page.locator(`${SVG} [data-hit="h1"]`).focus()
          await page.keyboard.press('Escape')
          await page.keyboard.press('Escape')
          await page.locator(`${SVG} [data-hit="h5"]`).click()
          await settled(ctx, ID)
          await focusLineSaid(ctx, 5, `state coverage on ${current}`)
        }),
        'a follow, two hops': budget('a follow, two hops', async () => {
          await at()
          await page.locator(`${SVG} [data-hit="h1"]`).focus()
          await page.keyboard.press('Escape')
          await page.keyboard.press('Escape')
          await twoHops(ctx, current, `state coverage on ${current}`)
        }),
      },
      states: {
        'second chart': async () => {
          current = await secondChartTab(ctx)
          await toWeb(ctx, current)
          return async () => {
            current = REF
            await toWeb(ctx, REF)
          }
        },
        'labels=hi': async () => {
          await ctx.openTab('Overview')
          await ctx.setMode('hi')
          return async () => {
            await ctx.openTab('Overview')
            await ctx.setMode(was)
          }
        },
        'unknown time': async () => {
          current = UNKNOWN
          await toWeb(ctx, UNKNOWN)
          return async () => {
            current = REF
            await toWeb(ctx, REF)
          }
        },
        'polar place': async () => {
          current = POLAR
          await toWeb(ctx, POLAR)
          return async () => {
            current = REF
            await toWeb(ctx, REF)
          }
        },
        'reduced motion': async () => {
          await page.emulateMedia({ reducedMotion: 'reduce' })
          return async () => page.emulateMedia({ reducedMotion: 'no-preference' })
        },
      },
      audit: { away: () => ctx.openTab('Vargas'), back: () => toWeb(ctx, null), keys: ['ArrowRight', 'ArrowLeft', 'End', 'Home'], noProbe: 'the web has no probe: its twelve bhāvas are its targets (IN-bhavesha §6)' },
      // T-PERF from a real mount, and the follow's hop (DERIVE) timed frame by frame
      perf: { cold: () => remount(ctx), morph: hop, nodes: NODE_BUDGET },
      // the card, the Grahas table and the inspector
      noonScopes: [CARD, TABLE, 'aside.inspector'],
      // T-EQ's companion (§2): the chart the web counts from, the Candra lagna chart under an unknown time (the only
      // state the noon scan runs in), so the kit scans it too
      companion: `${VIEW} [data-chart-id="ov-moon"]`,
      eq: (mode, state) => tEq(ctx, `state coverage, ${mode} · ${state} on ${current}`, current === UNKNOWN ? 'ov-moon' : 'ov-D1'),
      // the inspector at a focus for the noon scan (IK.md §16: its rows are scanned, never its empty panel): Mars
      // selected in the Grahas table, its hero the rows the birth time moves (Latitude, Motion, From Sun, and its war
      // with Venus on OV-D-02's day, IN-bhavesha §9.1), unless it is selected already (a press would let it go)
      focus: async () => {
        const ma = page.locator(`${TABLE} button.row-btn[data-graha="Ma"]`).first()
        if ((await ma.getAttribute('aria-pressed')) !== 'true') await ma.click()
        await settled(ctx, ID)
        const pressed = await ma.getAttribute('aria-pressed')
        ctx.check(pressed === 'true', `bhavesha: the noon scan's inspector focus, Mars selected in the Grahas table (aria-pressed ${pressed})`)
        // R-K, read here because the kit's scan registers no war's separation yet (IN-bhavesha §10, IK): Mars loses to
        // Venus all day while their separation runs from 0°58′ to 0°22′, so the hero's Yuddha row says it
        // `undetermined`, in the Varies mark, and prints no figure of one moment (§9.1; U3's row, wave 5)
        const yd = await page.evaluate(() => {
          const dd = [...document.querySelectorAll('aside.inspector dt')].find((e) => e.textContent?.trim() === 'Yuddha')?.nextElementSibling
          return dd ? { text: (dd.textContent ?? '').replace(/\s+/g, ' ').trim(), vy: [...dd.querySelectorAll('span.vy')].map((s) => s.textContent) } : null
        })
        ctx.check(
          yd !== null && yd.text.startsWith('lost to') && yd.vy.includes('undetermined') && yd.text.includes('undetermined apart') && !/[0-9०-९]°/.test(yd.text),
          `bhavesha: under an unknown time the inspector's Yuddha row for Mars states no separation of one moment (“${yd?.text ?? 'no Yuddha row'}”)`,
        )
      },
    })
    await toWeb(ctx, REF)
    await page.locator(`${SVG} [data-hit="h1"]`).focus()
    await page.keyboard.press('Escape')
    await devStrings(ctx, ID)
    ctx.check(restShots.taken > 0 && restShots.copied.length === 0, `bhavesha: no shot of the card at rest shows Copy as text copied (${restShots.taken} shots${restShots.copied.length ? `; not idle: ${restShots.copied.join(', ')}` : ''})`)
    await toD9(ctx)
    // a chart tab activates in a transition (AppShell's activate): the step ends once the tab it began on is selected,
    // so the next step reads its own start from the tab strip, not the tab this one left last
    const back = { name: startedOn ?? '', exact: true }
    await tabs.getByRole('tab', back).click()
    await tabs.getByRole('tab', { ...back, selected: true }).waitFor()
  })
}
