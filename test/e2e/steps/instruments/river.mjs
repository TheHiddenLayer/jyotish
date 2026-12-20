/**
 * T1-02 Bhāva River (S18; docs/spec/redesign/IN-river.md; INSTRUMENTS-PORT §6.10): the Daśā view's lanes panel on its
 * second segment (`Periods · Bhāva`, R11), over the treegrid, on charts made through the intake sheet (the reference
 * Chennai chart, the same date with the time unknown, the Tromsø chart). Periods is the default and the tree is always
 * there (T-TRAD); the river's links equal the tree's `Link to X` cells and the period inspector's Link rows (T-EQ, R-P);
 * no bare ordinal or bare `6/8/12` after a graha or a link verb anywhere the river's words are (S18-A1); the promise
 * card's mean (R-I); the relation strip in words and its n/m equal to the inspector's Between the lords (DA4); a
 * segment selects the tree's row and the inspector, and the reverse (T-LINK); the X picker sets the bhāva focus; the
 * keys (`[` `]`, `+` `−`, `A` `⇧A`, ← → ↑ ↓ N); the segment, X and the window kept per tab (R-Q); then the kit's audits,
 * Copy as text, T-IDLE, T-PERF, the cold view switch with its named exceptions (R-R), and state coverage.
 */
import { readFileSync } from 'node:fs'
import { auditInstrument, axTree, coldMount, copyEqualsSpoken, devStrings, framesSince, freshTab, hostBLoad, idle, p95, perf, PERF_BUDGET, registry, settled, stateCoverage, viewSwitch } from '../../lib/instruments.mjs'
import { newChart } from './karaka.mjs'
import { backOn, startTab } from './sandhi.mjs'

const ID = 'river'
const CARD = `[data-inst="${ID}"]`
const SVG = `${CARD} svg.inst-svg`
const VIEW = '.tab-panel:not([style*="none"]) .view-dashas'
export const REF = 'E2E River Chennai 1987'
export const UNKNOWN = 'E2E River Chennai, time unknown'
export const POLAR = 'E2E River Tromso 1995'
/** A chart whose Moon is not in the Lagna's sign (Lagna Mithuna, Moon Tulā), where the two references tell apart. */
export const DELHI = 'E2E River Delhi 2000'
/** Its intake (karaka.mjs `newChart`). */
export const DELHI_CHART = { name: DELHI, date: '1 jan 2000', time: '5:30 pm', place: 'New Delhi', tz: 'Asia/Kolkata' }

/**
 * Every word a graha is written with in a label mode (shared/constants/labels.ts POINT_NAMES, display §2.1; river.test.ts
 * builds the same list from `pointName`): the keys, the English, IAST (each word of `Guru (Bṛhaspati)`) and Devanagari
 * names, and the Devanagari keys with Guru's alternative `बृ`.
 */
const GRAHA_WORDS = [
  ...['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'],
  ...['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rāhu', 'Ketu'],
  ...['Sūrya', 'Candra', 'Maṅgala', 'Budha', 'Guru', 'Bṛhaspati', 'Śukra', 'Śani'],
  ...['सूर्य', 'चन्द्र', 'मङ्गल', 'बुध', 'गुरु', 'शुक्र', 'शनि', 'राहु', 'केतु'],
  ...['सू', 'चं', 'मं', 'बु', 'गु', 'बृ', 'शु', 'श', 'रा', 'के'],
]
/** A figure in either script (the numerals setting). */
const FIG = '[0-9०-९]'
/**
 * R-P: an ordinal or a bare `6/8/12` straight after a graha (key or name, in any label mode) or a link verb reads as the
 * graha's placement; the river writes `L8 from 10` and says `also rules the 8th from 10` (as river.test.ts's BARE). A
 * word starts where no letter, mark or figure stands before it (`\b` is ASCII's: `\bŚukra` never matched). After a link
 * verb the one house number allowed is X's, in either script (`rules 7` at X = 7), so the pattern is X's.
 */
const toDeva = (n) => String(n).replace(/[0-9]/g, (d) => '०१२३४५६७८९'[Number(d)])
const bare = (x) =>
  new RegExp(String.raw`(?<![\p{L}\p{M}\p{N}])(?:${[...GRAHA_WORDS, 'rules', 'occupies', 'aspects', 'with'].join('|')})\s+(?:${FIG}{1,2}(?:st|nd|rd|th)(?![\p{L}])|6\/8\/12|${FIG}{1,2}(?:\/${FIG}{1,2})+)|(?<!L)6\/8\/12|(?<![\p{L}\p{M}\p{N}])(?:${[...GRAHA_WORDS, 'rules', 'occupies', 'aspects', 'with'].join('|')})\s+(?!the\s)\S+\s+${FIG}{1,2}(?:st|nd|rd|th)(?![\p{L}])(?!\s+from\b)|(?<![\p{L}\p{M}\p{N}])(?:rules|occupies|aspects|with)\s+(?!(?:${x}|${toDeva(x)})(?![\p{N}/]))${FIG}{1,2}(?![\p{L}\p{N}])(?!\s+from\b)`, 'u')
const BARE = bare(10)
/** The nine Viṃśottarī lords' keys (the tree's and the inspector's key for a lord in English labels). */
const LORDS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
/** The gocara legend's rungs and an empty lane's words for X = 10 (IN-river §2), longest first. */
const LEGEND_10 = ['in 10 · aspects 10 in transit · double transit', 'in 10 · aspects 10 · double transit', 'in 10 · aspects 10 · both']
const EMPTY_10 = ['no relation to 10 in view', 'no relation to 10 in view after birth', 'none in view after birth', 'none']

/** The label language now, as `ctx.setMode` takes it, from the display settings (model/names `labelModeOf`). */
async function modeNow(ctx) {
  const d = await ctx.page.evaluate(async () => (await window.jyotish.getSettings()).value.display)
  return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
}

/** The tab of a name, then its Daśā view (Viṃśottarī) on the segment `seg` (`Periods` or `Bhāva`), the river settled. */
export async function toRiver(ctx, name, seg = 'Bhāva') {
  const page = ctx.page
  if (name) {
    await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first().click()
    await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
  }
  await ctx.openTab('Daśās')
  const sys = page.getByRole('radiogroup', { name: 'Daśā system' })
  if (!(await sys.getByRole('radio', { name: /Vi.*ttar/ }).isChecked())) await sys.getByRole('radio', { name: /Vi.*ttar/ }).check()
  // an unknown time's chooser: its first seed
  const cand = page.locator(`${VIEW} .dx-cand`).first()
  if (await cand.count()) await cand.click()
  // the lanes panel's segment is the view bar's (INSTRUMENTS A8)
  const lanes = page.locator('.viewbar .dx-vb:visible').getByRole('radiogroup', { name: 'Lanes' })
  await lanes.waitFor()
  const radio = lanes.getByRole('radio', { name: seg, exact: true })
  if (!(await radio.isChecked())) await radio.check()
  if (seg === 'Bhāva') {
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 }).catch(() => undefined)
    await settled(ctx, ID)
  }
}

/**
 * The second chart T-STATE covers (IK.md §16, ruling I7): test/fixtures/instrument-states.json `secondChart`'s input,
 * saved under a name of its own through the bridge and opened on the Overview through the app's open hook (the kit's
 * `freshTab`; the palette's list does not hold a chart saved through the API), so the active tab's chart is at the
 * fixture's instant and place (as bhavesha.mjs `secondChartTab`). Returns the tab's name.
 */
export const SECOND = 'E2E River second chart'
async function secondChartTab(ctx) {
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
  ctx.check(err === null, `river: the second chart (instrument-states.json) saved as ${SECOND} (${err ?? 'ok'})`)
  const open = await ctx.page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: new RegExp(`^${SECOND}(,|$)`) }).count()
  if (!open) await freshTab(ctx, SECOND, { section: 'overview' })
  return SECOND
}

/**
 * T-EQ in a state-coverage pass (IK.md §16 `o.eq`): the tree's `Link to X` cell = the river's segment words for every
 * period drawn and listed in both (`before birth` before it), and the period inspector's Link rows = the river's cell
 * for each lord they list, where a period is in the inspector.
 */
const latin = (t) => t.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d)))
async function eqCompanions(ctx, where) {
  const r = await ctx.page.evaluate(readRiver)
  const c = await ctx.page.evaluate(readCompanions)
  const diff = []
  let compared = 0
  for (const [id, s] of Object.entries(r.segs)) {
    const cell = c.cells[id]
    if (!cell || s.link === 'pending') continue
    compared++
    const want = s.link === 'before' ? 'before birth' : s.cell === '—' ? '—' : s.cell
    // the tree writes its figures in the numerals setting (`citedNumerals`), the segment's `data-cell` in Latin
    const got = latin(cell.text === '— none' ? '—' : cell.text)
    if (got !== want.replace('— none', '—')) diff.push(`${id}: tree “${cell.text}”, river “${want}”`)
  }
  const cellOf = {}
  for (const sg of Object.values(r.segs)) if (sg.link !== 'before' && sg.link !== 'pending' && sg.cell !== null) cellOf[sg.key] = sg.cell
  const ins = c.inspector ?? []
  for (const d of ins) {
    const k = d.dt.split(' ').pop()
    if (cellOf[k] !== undefined && d.link !== cellOf[k]) diff.push(`inspector ${d.dt}: “${d.link}”, river “${cellOf[k]}”`)
  }
  ctx.check(compared > 0 && diff.length === 0, `T-EQ ${where}: the tree's ${c.header ?? 'Link'} cells = the river's links for ${compared} periods, the inspector's ${ins.length} Link rows its cells${diff.length ? ` (${diff.slice(0, 4).join('; ')})` : ''}`)
}

/** In the page: the river's drawn facts (segments by period id with their link words, the card, the spoken list). */
function readRiver() {
  const card = document.querySelector('[data-inst="river"]')
  const svg = card?.querySelector('svg.inst-svg')
  const segs = {}
  for (const r of svg?.querySelectorAll('rect[data-id][data-link]') ?? []) segs[r.dataset.id] = { link: r.dataset.link, cell: r.dataset.cell ?? null, lvl: Number(r.dataset.lvl), key: r.dataset.key, open: r.dataset.open === '1' }
  const texts = [...(svg?.querySelectorAll('text') ?? [])].map((t) => (t.firstChild?.nodeValue ?? '').trim())
  const titles = [...(svg?.querySelectorAll('title') ?? [])].map((t) => t.textContent ?? '')
  // a text's own words, without its <title> child
  const own = (el) => (el ? [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join('').trim() : '')
  return {
    segs,
    texts,
    titles,
    legend: [...(card?.querySelectorAll('.br-leg li') ?? [])].map((l) => l.textContent.trim()),
    spoken: [...(card?.querySelectorAll('.inst-spoken li') ?? [])].map((l) => l.textContent.trim()),
    rels: [...(svg?.querySelectorAll('path[data-glyph]') ?? [])].map((p) => ({ id: p.dataset.id, n: Number(p.dataset.n), m: Number(p.dataset.m), glyph: p.dataset.glyph, open: p.dataset.open === '1' })),
    legendSvg: ['s', 'o', 'b'].map((k) => own(svg?.querySelector(`text[data-leg="${k}"]`))).join(' · '),
    empty: [...(svg?.querySelectorAll('text.br-tr-n') ?? [])].map(own),
    signIndex: Number(svg?.querySelector('text[data-sign]')?.getAttribute('data-sign') ?? NaN),
    signText: own(svg?.querySelector('text[data-sign]')),
    lord: svg?.querySelector('text[data-pc="lord"]')?.getAttribute('data-g') ?? null,
    sel: [...(svg?.querySelectorAll('rect.br-sel-bar') ?? [])].length,
    hits: [...(svg?.querySelectorAll('[data-hit]') ?? [])].map((h) => h.getAttribute('data-hit')),
    note: card?.querySelector('.inst-note')?.textContent ?? '',
    xLabel: card?.querySelector('.br-x select')?.selectedOptions?.[0]?.textContent ?? '',
    u: card?.querySelector('.br-u .br-u-v')?.textContent ?? null,
    uTitle: card?.querySelector('.br-u')?.getAttribute('title') ?? '',
    uInk: (() => {
      const v = card?.querySelector('.br-u .br-u-v')
      return v ? getComputedStyle(v).color : null
    })(),
  }
}

/**
 * In the page: the caption band's ±U key (C73; IN-river §2), or null where none is drawn: its words and form (`full`,
 * `short`), its ends in the drawing's units, its title, the wash swatch's box and title (the swatch is the one wash
 * with no band), the drawing's width, the caption's and the legend's right end, and the now pin's x.
 */
function uKeyOf(c) {
  const svg = document.querySelector(`${c} svg.inst-svg`)
  const t = svg?.querySelector('text[data-ukey]')
  if (!t) return null
  const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join('').trim()
  // a text's start and its advance (the layout's measure), not its ink
  const x = Number(t.getAttribute('x'))
  const sw = svg.querySelector('rect.br-cau-w:not([data-band])')
  const swb = sw?.getBBox() ?? null
  const ends = [...svg.querySelectorAll('text.br-cap-t:not([data-ukey])')].map((e) => Number(e.getAttribute('x')) + e.getComputedTextLength())
  const pin = svg.querySelector('[data-layer="static"] path.inst-now')?.getBBox() ?? null
  return {
    text: own(t),
    form: t.dataset.ukey ?? '',
    x0: x,
    x1: x + t.getComputedTextLength(),
    title: t.querySelector('title')?.textContent ?? '',
    sw: swb ? { x: swb.x, w: swb.width, h: swb.height, title: sw.querySelector('title')?.textContent ?? '' } : null,
    svgW: svg.width.baseVal.value,
    legEnd: ends.length ? Math.max(...ends) : null,
    pinX: pin ? pin.x + pin.width / 2 : null,
  }
}

/** In the page: the tree's Link column (header, each row's cell text by period id, whether it shows) and the inspector's Link rows. */
function readCompanions() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const text = (el) => {
    const c = el.cloneNode(true)
    for (const h of c.querySelectorAll('.visually-hidden, .sr-text')) h.remove()
    return c.textContent.replace(/\s+/g, ' ').trim()
  }
  const head = panel?.querySelector('table.dasha-tree th.c-link')
  const cells = {}
  for (const tr of panel?.querySelectorAll('table.dasha-tree tbody tr[data-id]') ?? []) {
    const td = tr.querySelector('td.c-link')
    if (td) cells[tr.dataset.id] = { text: text(td), title: td.querySelector('[title]')?.getAttribute('title') ?? '' }
  }
  const ins = document.querySelector('aside.inspector [data-sec="river-link"]')
  return {
    header: head ? head.textContent.trim() : null,
    shown: head ? head.getBoundingClientRect().width > 2 : false,
    // the header row read in DOM order, and in the order the eye meets it (left to right, the hidden ones left out)
    order: (() => {
      const ths = [...(head?.parentElement?.children ?? [])]
      const dom = ths.map((th) => th.textContent.trim())
      const seen = ths.filter((th) => th.getBoundingClientRect().width > 2).sort((p, q) => p.getBoundingClientRect().left - q.getBoundingClientRect().left).map((th) => th.textContent.trim())
      return { dom, seen }
    })(),
    cells,
    selected: panel?.querySelector('table.dasha-tree tbody tr[aria-selected="true"]')?.dataset.id ?? null,
    inspector: ins ? [...ins.querySelectorAll('dd')].map((d) => ({ link: d.dataset.link ?? null, text: text(d), dt: d.previousElementSibling?.textContent.trim() ?? '' })) : null,
    focus: document.querySelector('aside.inspector .ins-h .v')?.textContent.trim() ?? '',
    hero: document.querySelector('aside.inspector .hero .hnum')?.textContent.trim() ?? '',
    heroPos: document.querySelector('aside.inspector .hero .pos')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
    pair: (() => {
      const sec = [...document.querySelectorAll('aside.inspector .ins-sec')].find((s) => /Between the lords/.test(s.querySelector('h3')?.textContent ?? ''))
      const p = sec?.querySelector('.pair')
      // `<b>AD</b> from <b>MD</b> n/m`
      return p ? { head: p.querySelector('.pr-h b:first-of-type')?.textContent.trim() ?? '', from: p.querySelector('.pr-h b:last-of-type')?.textContent.trim() ?? '', nm: p.querySelector('.pr-nm')?.textContent.trim() ?? '' } : null
    })(),
    insTitle: ins?.querySelector('h3')?.textContent.trim() ?? null,
    between: [...document.querySelectorAll('aside.inspector .ins-sec')].find((s) => /Between the lords/.test(s.querySelector('h3')?.textContent ?? ''))?.textContent ?? '',
  }
}

/** The engine's facts for a saved chart: the SAV and the DA1 table for the reference (through the bridge). */
async function engineFacts(ctx, name, x) {
  return ctx.page.evaluate(
    async ([n, xx]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const settings = (await api.getSettings()).value.calc
      const chart = (await api.computeChart({ input: file.input, settings })).value
      const links = (await api.bhavaLinks({ input: file.input, settings, reference: 'lagna' })).value
      const sav = chart.ashtakavarga.sav
      return { sav, mean: Math.floor((sav.reduce((a, b) => a + b, 0) / 12) * 10) / 10, house: links.houses[xx - 1] }
    },
    [name, x],
  )
}

/** The words of the river everywhere they are (the drawing, its titles, the legend, the spoken list, the tree, the inspector). */
async function words(ctx) {
  const r = await ctx.page.evaluate(readRiver)
  const c = await ctx.page.evaluate(readCompanions)
  return [...r.texts, ...r.titles, ...r.legend, ...r.spoken, ...Object.values(c.cells).flatMap((v) => [v.text, v.title]), ...(c.inspector ?? []).map((d) => d.text)]
}

/**
 * Settings → Numerals (display.format.numerals) by the option's value ('latin' | 'devanagari'), then back to the chart
 * tab (as strength.mjs: the value, not the catalogue's label).
 */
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
  await ctx.toWorkspace()
}

/**
 * In the page: the river card's figures under Devanagari numerals: every text node (its SVG titles included), every
 * title attribute and the X options, the rule line's words and checks included, and source citations (`BPHS 26.2–5;
 * ch. 52–60`, `BPHS ch. 52–60`) and varga keys (`D10`), which keep Latin digits across the app (C23); and the tree's
 * Link cells with a figure.
 * `cited`: every citation in the card's texts and titles, the spoken list (Copy as text is that list) and the tree's
 * Link cells and titles, and the inspector's Link rows, with `deva` those set in Devanagari digits (none may be).
 */
function riverDigits() {
  const card = document.querySelector('[data-inst="river"]')
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const latin = new Set()
  let deva = 0
  // the text less its citations and identifiers (display §4.4, the shared citedNumerals): a figure joined to a letter
  // before it (a varga key `D9`, the lord notation `L8`) keeps its Latin digits
  const rest = (t) =>
    t
      .replace(/(?:\b(?:BPHS|PD) (?:ch\. )?|\bch\. )\d+(?:\.\d+)?(?:[–-]\d+(?:\.\d+)?)?(?:, \d+(?:\.\d+)?(?:[–-]\d+(?:\.\d+)?)?)*/g, '')
      .replace(/(?<=\p{L})\d+/gu, '')
  const see = (t, where) => {
    if (!t) return
    if (/[\u0966-\u096F]/.test(t)) deva += 1
    if (/[0-9]/.test(rest(t))) latin.add(`${where}: ${t.slice(0, 64)}`)
  }
  if (!card) return { deva: 0, latin: ['no card'], cellsDeva: 0, cellsLatin: [], cited: { n: 0, deva: [] } }
  const all = []
  const w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = (n.textContent ?? '').trim()
    see(t, n.parentElement?.tagName.toLowerCase() ?? '')
    all.push(t)
  }
  for (const e of card.querySelectorAll('[title]')) {
    see(e.getAttribute('title'), 'title')
    all.push(e.getAttribute('title') ?? '')
  }
  const cellTds = [...(panel?.querySelectorAll('table.dasha-tree tbody td.c-link') ?? [])]
  const cells = cellTds.map((td) => td.textContent ?? '')
  for (const td of cellTds) all.push(td.textContent ?? '', ...[...td.querySelectorAll('[title]')].map((e) => e.getAttribute('title') ?? ''))
  for (const e of document.querySelectorAll('aside.inspector [data-sec="river-link"] :is(dd, [title])')) all.push(e.textContent ?? '', e.getAttribute('title') ?? '')
  // a citation: BPHS or PD with its verses or chapters; an identifier: a varga key, the lord notation with any figures
  // joined to it by a slash (review 1 item 6: `L6/८/१२` was an identifier half in Devanagari, and `L6` alone read Latin)
  const cite = /(?:\b(?:BPHS|PD) (?:ch\. )?|\bch\. )[0-9\u0966-\u096F][0-9\u0966-\u096F.–, ]*|\b[DL][0-9\u0966-\u096F]{1,2}(?:\/[0-9\u0966-\u096F]{1,2})*(?![\w\u0966-\u096F])/g
  const cited = all.flatMap((t) => t.match(cite) ?? [])
  return {
    deva,
    latin: [...latin],
    cellsDeva: cells.filter((t) => /[\u0966-\u096F]/.test(t)).length,
    cellsLatin: cells.filter((t) => /[0-9]/.test(rest(t))).slice(0, 3),
    cited: { n: cited.length, deva: [...new Set(cited.filter((c) => /[\u0966-\u096F]/.test(c)))] },
  }
}

/** In the page: the tint and solid bodies' and swatches' computed ink, and whether Increase Contrast is in force. */
function riverTiers() {
  const card = document.querySelector('[data-inst="river"]')
  const cs = (e) => (e ? getComputedStyle(e) : null)
  // a body is a rect on a labelled row, a piece of its class's path on a fill row (C43)
  const t = cs(card?.querySelector('svg.inst-svg :is(rect, path).br-lt'))
  const sl = cs(card?.querySelector('svg.inst-svg :is(rect, path).br-ls'))
  const swT = cs(card?.querySelector('.br-leg .sw-tint'))
  const swS = cs(card?.querySelector('.br-leg .sw-solid'))
  return {
    more: matchMedia('(prefers-contrast: more)').matches || document.documentElement.dataset.contrast === 'more',
    tint: t ? { fill: t.fill, stroke: t.stroke } : null,
    solid: sl ? sl.fill : null,
    swTint: swT ? { bg: swT.backgroundColor, border: swT.borderLeftColor, bw: swT.borderLeftWidth } : null,
    swSolid: swS ? swS.backgroundColor : null,
  }
}

/** Focus the river's roving row target. */
const focusRow = (page) => page.locator(`${SVG} rect.inst-hit[data-hit^="row-"][tabindex="0"]`).first().focus()

/** The opt-in rows (IN-river §11.3): each toggle's name and its system. */
const OPT = [
  ['Yoginī', 'yogini'],
  ['Aṣṭottarī', 'ashtottari'],
  ['Cara', 'chara'],
]

/** The river's time frame (t0, t1 the window; x0, W the axis), or null. */
const frameOf = async (ctx) => (await registry(ctx, ID))?.frameDefs?.time?.f ?? null

/**
 * The control row's link legend against its key groups (IN-river §1, runs in the page): the legend's ink (its keys'
 * boxes) ends 16 px or more before the groups' first label and stays within the row's 32 px; `two` when the keys take
 * two lines, and then the words of each column start at one x and the qualifier keys stand under the rail key, side by
 * side where both (S18 review 2 item 11: a ring's 6 px swatch set `excepted` 7 px left of the rail key's words over it,
 * and `disputed` stood alone).
 * Returns a finding, or null.
 */
function legendClear(c) {
  const row = document.querySelector(`${c} .br-ctl`)
  const ul = row?.querySelector('.br-leg')
  const keys = row?.querySelector('.br-keys')
  if (!row || !ul || !keys) return { bad: 'no control row', two: false, gap: NaN }
  const items = [...ul.querySelectorAll(':scope > li')]
  const lis = items.map((l) => l.getBoundingClientRect())
  const r = row.getBoundingClientRect()
  const right = Math.max(...lis.map((b) => b.right))
  const gap = keys.getBoundingClientRect().left - right
  const lines = new Set(lis.map((b) => Math.round(b.top))).size
  const out = lis.filter((b) => b.top < r.top - 0.5 || b.bottom > r.bottom + 0.5).length
  // each key's words: where its text node starts; a column, the keys whose boxes start at one x
  const words = items.map((l, i) => {
    const t = [...l.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim())
    const g = document.createRange()
    if (t) g.selectNodeContents(t)
    return { leg: l.dataset.leg, col: Math.round(lis[i].left), top: Math.round(lis[i].top), x: t ? g.getBoundingClientRect().left : NaN }
  })
  const byCol = new Map()
  for (const w of words) byCol.set(w.col, [...(byCol.get(w.col) ?? []), w])
  const cols = [...byCol.values()]
  const skew = lines === 2 ? cols.filter((cw) => cw.length > 1 && Math.max(...cw.map((w) => w.x)) - Math.min(...cw.map((w) => w.x)) > 0.5) : []
  // on two lines the qualifier keys stand on the line under the rail key, the first at its x (side by side where both)
  const qs = words.filter((w) => w.leg.startsWith('q-'))
  const rail = words.find((w) => w.leg === 'rail')
  const split = lines === 2 && qs.length > 0 && !(rail && qs.every((q) => q.top > rail.top) && new Set(qs.map((q) => q.top)).size === 1 && qs[0].col === rail.col)
  const bad = gap < 16 - 0.5 ? `the legend ends ${gap.toFixed(1)} px before the key groups` : out ? `${out} legend keys outside the row` : skew.length ? `a column's words start at ${skew.map((cw) => cw.map((w) => `${w.leg} ${w.x.toFixed(1)}`).join(' / ')).join('; ')}` : split ? `the qualifier keys not under the rail key (${[rail, ...qs].map((w) => w && `${w.leg} ${w.col},${w.top}`).join('; ')})` : null
  return { bad, two: ul.classList.contains('two') && lines === 2, lines, gap: Math.round(gap * 10) / 10, room: Math.round(r.width - keys.getBoundingClientRect().width - 16), need: Math.round(right - r.left) }
}
/** The view's settled river: no pending series in the card, its scene settled. */
async function landed(ctx) {
  await ctx.page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 }).catch(() => undefined)
  await settled(ctx, ID)
}

/**
 * The window panned on (`frac` > 0) or back by `frac` of its span: a horizontal wheel over the MD row (IN-river §6, a
 * SCRUB; C74 left `]` an instant stepper, the window following only a boundary it does not hold), the pointer parked
 * after.
 */
async function panBy(ctx, frac) {
  const page = ctx.page
  const f = await frameOf(ctx)
  const box = await page.locator(`${SVG} rect.inst-hit[data-hit="row-0"]`).boundingBox()
  if (!f || !box) return
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.wheel(f.W * frac, 0)
  await page.waitForTimeout(300)
  await page.mouse.move(1, 1)
  await landed(ctx)
}

/**
 * The river's default window (IN-river §4, model.ts `defaultWindow`): the running Mahādaśā (the tree's `aria-current`
 * level-1 row) fitted with its 2 % margins. The river fits a selected period only when the window is narrower than it,
 * so the next MD is selected first (the running one is then a new selection), the window zoomed in below the running
 * MD's span, and the running MD's row selected. Returns the window and whether it is that fit.
 */
async function toDefaultWindow(ctx) {
  const page = ctx.page
  const rows = await page.evaluate((v) => [...document.querySelectorAll(`${v} table.dasha-tree tbody tr[aria-level="1"][data-id]`)].map((r) => ({ id: r.dataset.id, cur: r.getAttribute('aria-current') === 'true' })), VIEW)
  const i = rows.findIndex((r) => r.cur)
  const startOf = (id) => Number(/@([\d.]+)$/.exec(id ?? '')?.[1] ?? NaN)
  if (i < 0 || !rows[i + 1]) return { ok: false, why: `${rows.length} MD rows, the running one ${i < 0 ? 'not marked' : 'the last'}` }
  const [s, e] = [startOf(rows[i].id), startOf(rows[i + 1].id)]
  const row = (id) => page.locator(`${VIEW} table.dasha-tree tbody tr[data-id="${id}"]`)
  await row(rows[i + 1].id).click()
  await page.waitForTimeout(600)
  await landed(ctx)
  for (let k = 0; k < 12; k++) {
    const f = await frameOf(ctx)
    if (f && f.t1 - f.t0 < e - s) break
    await page.locator(CARD).getByRole('button', { name: 'Zoom in', exact: true }).click()
    await page.waitForTimeout(450)
    await landed(ctx)
  }
  await row(rows[i].id).click()
  await page.waitForTimeout(600)
  await landed(ctx)
  const f = await frameOf(ctx)
  const m = 0.02 * (e - s)
  return { ok: !!f && Math.abs(f.t0 - (s - m)) < 1e-6 && Math.abs(f.t1 - (e + m)) < 1e-6, f, md: rows[i].id, s, e }
}

/**
 * INSTRUMENTS-PORT §6.10 (2A-4), IN-river §4: the series a cold switch may paint pending, each with the time it may
 * take from the view's first request: DA1 (the link bodies, and the promise card's rows, held as that series where they
 * ask nothing of their own), the PD row (one DA3 call) and the all-three row, then GO1, GO2 (Ju, Sa), GO3 and the DA2
 * caution bands, asked once the all-three row has settled (the engine host answers in issue order, §4). A gocara lane's
 * series is named by its graha in the label mode (model.ts `laneLabel`; the reference chart's tab in IAST labels).
 */
const EXCEPTIONS = { 'Link bodies': 200, 'Pratyantardaśā row': 350, 'All three levels': 350, 'Guru (Bṛhaspati) in gocara': 650, 'Śani in gocara': 800, 'Double transit': 950, 'Caution bands': 1100 }
/**
 * `Promise card`, the card's rows as their own series (IN-river §4): only in a state whose span holds a D1 sign change,
 * where the card asks DA1 at the reads (data.ts `linksAtRequest`). On the reference chart the D1 signs hold within ±U,
 * so it asks nothing of its own and a hold on it held nothing (S18 review 2 items 3 and 8).
 */
const CARD_READS = { 'Promise card': 200 }

/**
 * R-R (SCOPE C59): the kit's `viewSwitch`, 20 runs at 1440 and 1280, cold and with engine host B busy, each run a first
 * mount: the chart's tab closed and opened again (`freshTab`: its tab at its defaults, on the Overview; the reference
 * chart unless `o.name` names another), the cache emptied and the prefetcher paused (the kit's hooks), the river's
 * segment preset to Bhāva (`prepare`) and the tab's opt-in rows to `o.open` (the kit's prepare takes the tab's open
 * keys), then the view's key. Each named exception (`o.exceptions`, EXCEPTIONS by default) must be pending at the paint
 * in a run (the kit holds its series in up to three more runs where none was), so a warm switch cannot pass.
 */
async function riverSwitch(ctx, o = {}) {
  const name = o.name ?? REF
  await viewSwitch(ctx, ID, {
    cold: () => freshTab(ctx, name),
    prepare: { segment: 'bhava' },
    ...(o.open ? { open: o.open } : {}),
    busyHostB: () => hostBLoad(ctx, name),
    press: () => ctx.page.keyboard.press('3'),
    exceptions: o.exceptions ?? EXCEPTIONS,
  })
}

/** The tab's open keys with the three opt-in rows on (IN-river §11.3: `river.rows.<system>`). */
const ROWS_ON = Object.fromEntries(OPT.map(([, sy]) => [`river.rows.${sy}`, true]))

/**
 * IN-river §4's last named exception's state (§11.3's vector): the reference place at 05:35, the time ±5 min as
 * assumed (named apart from REF, whose name a tab's pattern would also match), Aṣṭottarī's rule `rahuFromLagnaLord` (the default): it applies at the birth, and from 05:37 the Lagna is
 * Siṃha and it does not, so with the Aṣṭottarī row on its applicability word waits for the trial charts.
 */
const ASHT = 'E2E Astottari Chennai 0535'
const ASHT_CHART = { name: ASHT, date: '23 aug 1987', time: '5:35 am', place: 'Chennai', tz: 'Asia/Kolkata' }

/**
 * T-PERF's window scrub (review 1 item 16): since C74 `]` and `[` move the tab's instant, the window only where the
 * instant leaves it, so the kit's `]` scrub times instant steps. This times the window moving: from the default window,
 * `+` and `−` in turn on a row, 120 presses (each a new window, zoomed about its middle, animated), the median of 3
 * runs' p95; one `+` first, its window read to be sure it moved, and `−` back.
 */
async function windowScrub(ctx, what) {
  const page = ctx.page
  await focusRow(page)
  const f0 = await frameOf(ctx)
  await page.keyboard.press('+')
  await page.waitForTimeout(450)
  await landed(ctx)
  const f1 = await frameOf(ctx)
  await focusRow(page)
  await page.keyboard.press('-')
  await page.waitForTimeout(450)
  await landed(ctx)
  const span = (f) => (f ? (f.t1 - f.t0) / 365.25 : NaN)
  const moved = span(f1) < span(f0) * 0.6
  const runs = []
  for (let run = 0; run < 3; run++) {
    await focusRow(page)
    const count0 = (await registry(ctx, ID)).frameCount
    for (let i = 0; i < 120; i++) await page.keyboard.press(i % 2 ? '-' : '+')
    await page.waitForTimeout(450)
    await settled(ctx, ID)
    const { sample } = framesSince(await registry(ctx, ID), count0)
    if (sample?.length) runs.push({ n: sample.length, p: p95(sample) })
  }
  const p = runs.length === 3 ? [...runs.map((q) => q.p)].sort((a, b) => a - b)[1] : null
  ctx.check(
    moved && p !== null && p <= PERF_BUDGET.frameMs,
    `T-PERF window scrub, ${what}: + moves the window (${span(f0).toFixed(2)} y to ${span(f1).toFixed(2)} y); + and − in turn, 120 presses: ${runs.map((q) => `${q.n} frames`).join(', ')}; the p95 (the median of 3 runs) ${p === null ? 'not read' : `${p.toFixed(2)} ms`} (≤ ${PERF_BUDGET.frameMs}; advisory under load)`,
  )
}

/**
 * T-PERF's cold mount: the kit's `coldMount` (Collapse, the cache emptied, Expand: a new mount, never an `<Activity>`
 * showing the old one again, which `perf` names in a failed check), then the new mount settled (the entry's node count
 * is written when its audits run; read before them it is 0). Returns the page.
 */
async function coldSettled(ctx) {
  await coldMount(ctx, ID)
  await settled(ctx, ID)
  return ctx.page
}

/**
 * T-PERF's options (the kit's `perf`): `coldSettled`; the scrub 120 presses of `]` from now. Since C74 `]` sets the
 * tab's instant to the next boundary (the window following), so each run starts at now (N on the row: the Daśā view's
 * `focusNow` puts the instant back); from one instant, three runs at two widths would step past the life's last
 * boundary and record no frame.
 */
const perfOpts = (ctx) => ({
  cold: () => coldSettled(ctx),
  scrubKey: ']',
  focus: async (p) => {
    await focusRow(p)
    await p.keyboard.press('n')
    await p.waitForTimeout(450)
    await settled(ctx, ID)
    await focusRow(p)
  },
})

/** What a zoom key or cap says when it moves the window (IN-river §6, model.ts `zoomStepSay`). */
const WINDOW_SAID = /^Window \d{4}-\d{2} to \d{4}-\d{2}, (\d+\.\d years|\d+ days|the whole life)$/
/** What a boundary key or cap says when it sets the instant (C74; IN-river §6, model.ts `boundaryStepSay`): its date and time. */
const INSTANT_SAID = /^Instant (.+), where (?:.+ begins|the last mahādaśā ends)$/
/** What `[` and the Boundary `[` cap say at the tree's start (C74). */
const NO_EARLIER = 'No earlier boundary: the instant is at the first mahādaśā’s start or before it'

/**
 * The now pin (runs in the page): its stem's x in the drawing's units and its label's text (in the drawing's text
 * layer, or in the sticky top axis while the opt-in rows scroll), or null where the window does not hold the view instant.
 */
function pinAt(c) {
  const svg = document.querySelector(`${c} svg.inst-svg`)
  const pin = svg?.querySelector('[data-layer="static"] path.inst-now')
  if (!pin) return null
  const b = pin.getBBox()
  return { x: b.x + b.width / 2, label: document.querySelector(`${c} :is(svg.inst-svg, svg.br-axis-svg) text.br-now-t`)?.textContent ?? '' }
}

/** The scrolling drawing's accessible name: every key keymap river.scroll binds (IN-river §6). */
const SCROLLER_NAME = 'The drawing, scrolled: Page Up, Page Down, Space, Home and End scroll it'

/** The words a failed series ends with (the Orrery's `standInText`) and the close of the card's failure note (spoken.ts `failedNote`). */
const FAILED = ': could not be computed'
const NOTE_END = " could not be computed; the daśā tree below is the engine's output."

/**
 * In the page: the river's failed state (SCOPE C172(b)-(d); IN-river §4) in the card `c`: the series still pending, the
 * card's failure note, the series the spoken list says could not be computed and its summary line, the tree's Link
 * cells and the inspector's Link rows, and the drawing's box: whether it is a scroll box (its class, Tab stop and name),
 * its heights, and how far the lowest text of the drawing ends past what the page shows of it, read with the box
 * scrolled to its end (the box and every ancestor that clips, and the window; the scroll put back after).
 */
export function readFailed(c) {
  const t = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim()
  const card = document.querySelector(c)
  const box = card?.querySelector('.br-river')
  const spoken = [...(card?.querySelectorAll('.inst-spoken li') ?? [])].map(t)
  const end = ': could not be computed'
  let past = null
  if (box) {
    const top = box.scrollTop
    box.scrollTop = box.scrollHeight
    let foot = innerHeight
    for (let a = box; a; a = a.parentElement) {
      const cs = getComputedStyle(a)
      if (cs.overflowY !== 'visible') foot = Math.min(foot, a.getBoundingClientRect().top + a.clientTop + a.clientHeight)
    }
    const feet = [...box.querySelectorAll('svg.inst-svg text')].filter((e) => e.getClientRects().length > 0 && t(e) !== '').map((e) => e.getBoundingClientRect().bottom)
    past = feet.length ? Math.max(...feet) - foot : null
    box.scrollTop = top
  }
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  return {
    pending: [...(card?.querySelectorAll('[data-pending]') ?? [])].map((e) => e.getAttribute('data-pending')),
    note: t(card?.querySelector('.br-failed')) || null,
    failed: spoken.filter((l) => l.endsWith(end)).map((l) => l.slice(0, -end.length)),
    summary: spoken[0] ?? '',
    cells: [...(panel?.querySelectorAll('table.dasha-tree tbody td.c-link') ?? [])].map(t),
    links: [...document.querySelectorAll('aside.inspector [data-sec="river-link"] dd')].map(t),
    body: box ? { scroll: box.classList.contains('scroll'), tab: box.getAttribute('tabindex'), name: box.getAttribute('aria-label'), sh: box.scrollHeight, ch: box.clientHeight, past } : null,
  }
}

/**
 * The checks of a failed state read by `readFailed` (SCOPE C172; IN-river §4), as `[ok, what]` pairs: every series has
 * landed or failed, no hatch left; the spoken list says each series of `must` could not be computed; the note names
 * every series the spoken list says so, by the same names (the Promise card's DA1 rows as `Promise card`), in its words;
 * the summary and the tree's and the inspector's Link words say DA1 could not be computed where it failed (`links`), and
 * hold a link where it did not; and the drawing is shown whole, or scrolls with its Tab stop and name, never cut.
 */
export function failedChecks(r, { landed, must, links, where }) {
  const named = r.note?.endsWith(NOTE_END) ? r.note.slice(0, -NOTE_END.length).split(/, | and /) : null
  const same = !!named && named.length === r.failed.length && named.every((n) => r.failed.includes(n))
  const b = r.body
  const words = [...r.cells, ...r.links]
  const linkOk = links ? r.summary.includes(`${FAILED}.`) && r.cells.length > 0 && words.every((x) => x === 'could not be computed') : r.cells.length > 0 && words.every((x) => x !== '' && x !== 'computing' && x !== 'could not be computed')
  return [
    [landed && r.pending.length === 0, `${where}: every series landed or failed, no hatch left (pending ${r.pending.join(', ') || 'none'})`],
    [must.every((m) => r.failed.includes(m)), `${where}: the spoken list says ${must.join(', ')} could not be computed (${r.failed.join(', ') || 'none'})`],
    [same, `${where}: the card's note names every series the spoken list says could not be computed, by the same names, the Promise card's rows as Promise card (C172(b); note “${r.note ?? 'none'}”; spoken ${r.failed.join(', ') || 'none'})`],
    [linkOk, `${where}: the summary, the tree's ${r.cells.length} Link to 10 cells and the inspector's ${r.links.length} Link rows ${links ? 'say DA1 could not be computed' : 'hold their links'} (summary “${r.summary.slice(0, 70)}”; ${[...new Set(words)].join(' | ')})`],
    [!!b && b.past !== null && b.past <= 0.5 && (b.sh <= b.ch || (b.scroll && b.tab === '0' && b.name === SCROLLER_NAME)), `${where}: the drawing is shown whole or scrolls with its Tab stop and name, its lowest text ${b?.past?.toFixed(1) ?? '—'} px past what the page shows of it at the scroll's end (C172(c); ${b ? `${b.sh} px in a ${b.ch} px box, ${b.scroll ? `scroll, tabindex ${b.tab}, “${b.name}”` : 'no scroller'}` : 'no box'})`],
  ]
}

/** The river's source as the rule line sets it, and how many times (IN-river §1: once, at every width, rows on or off). */
const SRC = 'BPHS 26.2–5; ch. 52–60'
const ruleLine = (ctx) => ctx.page.evaluate((c) => document.querySelector(`${c} .inst-rule .inst-rl-what > [aria-hidden="true"]`)?.textContent ?? '', CARD)
const sourceCount = (rule) => rule.split(SRC).length - 1

/** In the page: the tree's selected period (its row's id), or null. */
const selectedRow = (ctx) => ctx.page.evaluate((v) => document.querySelector(`${v} table.dasha-tree tbody tr[aria-selected="true"]`)?.getAttribute('data-id') ?? null, VIEW)

/**
 * In the page: the fold cue (IN-river §11.3 Height) and, from the drawing's own rows, the opt-in rows not in view: the
 * row's key (`MD`, `AD`, capitals: its ink ends on its baseline, the drawn `y`) under the cue's top, 14 px above the
 * body's foot, or its lane (the 22 px label band) under the body's foot; in their order; `ok` where the cue names
 * exactly those rows, its count first, at that top (none where none is below).
 */
function foldRows([c, opt]) {
  const sc = document.querySelector(`${c} .br-river`)
  const svg = sc?.querySelector('svg.inst-svg')
  if (!sc || !svg) return null
  // the cue follows the scroller in the body's column, laid over its last 14 px (outside the scroll box)
  const cue = sc.parentElement?.querySelector(':scope > .br-fold') ?? null
  const top = svg.getBoundingClientRect().top
  const foot = sc.getBoundingClientRect().top + sc.clientHeight - 14 - top
  const names = Object.fromEntries(opt.map(([n, s]) => [s, n]))
  const rows = new Map()
  for (const r of svg.querySelectorAll('rect[data-sys][data-id][data-link]')) {
    // the level names in running text, lower case (C46)
    const k = `${names[r.dataset.sys]} ${['mahādaśā', 'antardaśā'][Number(r.dataset.lvl)]}`
    rows.set(k, Math.min(rows.get(k) ?? Infinity, Number(r.getAttribute('y'))))
  }
  // each row's key by its title (`Yoginī antardaśā`), its baseline
  const keys = new Map()
  // a row's key, not its row note's `±` (`data-gpm`): a key in row mode is --caution too
  for (const t of svg.querySelectorAll('text.br-k:not([data-gpm])')) {
    const k = t.querySelector('title')?.textContent ?? ''
    if (rows.has(k) && /^[A-Z]+$/.test(t.textContent.replace(k, ''))) keys.set(k, Number(t.getAttribute('y')))
  }
  const below = [...rows].filter(([k, y]) => !(keys.get(k) <= foot + 0.5) || y + 22 > foot + 14 + 0.5).sort((a, b) => a[1] - b[1]).map(([k]) => k)
  const text = cue?.textContent ?? null
  const at = cue ? cue.getBoundingClientRect().top - top : null
  // every rung counts the rows and says so: `↓ N more rows…`, or `↓ N rows: …` where only the names fit without `more`
  const unit = below.length === 1 ? 'row' : 'rows'
  const ok = below.length ? cue?.getAttribute('data-below') === below.join(', ') && (text.startsWith(`↓ ${below.length} more ${unit}`) || text.startsWith(`↓ ${below.length} ${unit}: `)) && Math.abs(at - foot) <= 0.5 : !cue
  return { ok, below, text, at, foot, rows: rows.size, keys: keys.size, scrollTop: sc.scrollTop }
}

/** IN-river §11.3 Height: the fold cue at the top of the scrolled drawing, after Page Down, and at the end (none). */
async function foldSteps(ctx, what) {
  const page = ctx.page
  const sc = page.locator(`${CARD} .br-river`)
  await sc.evaluate((el) => el.scrollTo(0, 0))
  await sc.focus()
  const out = []
  for (const k of ['top', 'PageDown', 'End']) {
    if (k !== 'top') await page.keyboard.press(k)
    await page.waitForTimeout(400)
    out.push({ k, ...(await page.evaluate(foldRows, [CARD, OPT])) })
  }
  await sc.evaluate((el) => el.scrollTo(0, 0))
  ctx.check(
    out.every((q) => q.ok && q.rows === 6 && q.keys === 6) && out[0].below.length > 0 && out[1].scrollTop > 0 && out[2].below.length === 0,
    `IN-river §11.3 Height, ${what}: the fold cue names exactly the opt-in rows below the body's foot and follows the scroll, none at the end (${out.map((q) => `${q.k} at ${q.scrollTop}: ${q.text === null ? 'no cue' : `“${q.text}”`}${q.ok ? '' : `; below: ${q.below.join(', ') || 'none'}, the cue at ${q.at} for the foot ${q.foot}`}`).join('; ')})`,
  )
}

/** Turns the opt-in rows named on or off in the river in front (a row withheld is left as it is), then waits for its calls. */
async function setRows(ctx, on, names = OPT.map(([n]) => n)) {
  const page = ctx.page
  const group = page.locator(`${CARD} [role="group"][aria-label="Rows"]`)
  for (const name of names) {
    const b = group.getByRole('button', { name, exact: true })
    if ((await b.getAttribute('aria-disabled')) === 'true') continue
    if (((await b.getAttribute('aria-pressed')) === 'true') !== on) await b.click()
  }
  await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 })
  await settled(ctx, ID)
}

/**
 * T-A11Y (INSTRUMENTS-PORT §4.12; IK.md §11): the card's accessibility tree as IQ's VoiceOver pass compares it (the kit's
 * `axTree`, logged, which checks the spoken list in the tree, a screen reader reaching each of its lines, and no
 * description cut short), and the drawing's node as Chromium computes it: a group (its role description `bhāva river`)
 * named by the summary, its details the spoken list (`aria-details` the list's id; no `aria-describedby`: a description
 * is flattened and cut after about a hundred nodes); and each row of the hit layer a button of the card's tree.
 */
async function axCheck(ctx, what) {
  const page = ctx.page
  const ax = await axTree(ctx, ID)
  console.log(`S18 axTree ${what}:\n${ax}`)
  const dom = await page.evaluate((c) => {
    const card = document.querySelector(c)
    const svg = card?.querySelector('svg.inst-svg')
    const list = card?.querySelector('.inst-spoken')
    return {
      label: svg?.getAttribute('aria-label') ?? '',
      roleDesc: svg?.getAttribute('aria-roledescription') ?? '',
      details: !!list && !!list.id && svg?.getAttribute('aria-details') === list.id,
      described: svg?.getAttribute('aria-describedby') ?? null,
      hidden: !!list?.closest('[aria-hidden="true"]'),
      rows: [...(svg?.querySelectorAll('[data-hit^="row-"]') ?? [])].map((h) => h.getAttribute('aria-label') ?? ''),
    }
  }, CARD)
  const cdp = await page.context().newCDPSession(page)
  const node = await (async () => {
    try {
      const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `${CARD} svg.inst-svg` })
      return (await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })).nodes[0] ?? null
    } finally {
      await cdp.detach().catch(() => undefined)
    }
  })()
  const role = node?.role?.value ?? null
  const name = node?.name?.value ?? ''
  // the hit layer's rows as the card's tree lists them (`button "MD row. …"`)
  const inTree = dom.rows.filter((l) => l !== '' && ax.includes(`button "${l.length > 60 ? l.slice(0, 60) : l}`))
  ctx.check(
    role === 'group' && dom.roleDesc === 'bhāva river' && name.length > 0 && name === dom.label && dom.details && dom.described === null && !dom.hidden && dom.rows.length > 0 && inTree.length === dom.rows.length,
    `T-A11Y ${what}: the drawing is a ${role} (“${dom.roleDesc}”) named by the summary (“${name.slice(0, 60)}…”), its details the spoken list (${dom.details ? 'aria-details wired' : 'aria-details not wired'}; aria-describedby ${dom.described === null ? 'none' : `“${dom.described}”`}; the list ${dom.hidden ? 'aria-hidden' : 'in the tree'}); ${inTree.length} of the hit layer's ${dom.rows.length} rows are buttons of the card's tree`,
  )
}

/** DA2's pieces of one level as the river draws them (IN-river §11.2): their union, clipped to [from, to], in order. */
function unionOf(env, level, from, to) {
  return env
    .filter((b) => b.level === level)
    .flatMap((b) => b.pieces.map(([lo, hi]) => [Math.max(b.jd + lo, from), Math.min(b.jd + hi, to)]))
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0])
    .reduce((out, [a, b]) => {
      const l = out[out.length - 1]
      if (l && a <= l[1]) l[1] = Math.max(l[1], b)
      else out.push([a, b])
      return out
    }, [])
}

/**
 * One row's washes against the engine's union (DA2): equal in number, each end within 1 s; a row in row mode draws none
 * and carries its ± note. Returns the ends compared (−1 for a row in row mode); a difference goes to `bad`.
 */
function washCheck(d, keyId, iv, bad) {
  const got = d.washes.filter((w) => w.band === keyId)
  if (d.rowNotes.includes(keyId)) {
    if (got.length) bad.push(`${keyId}: row mode with ${got.length} washes`)
    return -1
  }
  if (got.length !== iv.length) bad.push(`${keyId}: ${got.length} washes, ${iv.length} engine intervals`)
  let ends = 0
  got.forEach((w, i) => {
    const e = iv[i]
    if (!e) return
    const da = Math.abs(w.a - e[0]) * 86400
    const db = Math.abs(w.b - e[1]) * 86400
    if (da > 1 || db > 1) bad.push(`${keyId} wash ${i}: ends off by ${da.toFixed(2)} s, ${db.toFixed(2)} s`)
    ends += 2
  })
  return ends
}

/** What a row toggle moved (IN-river §11.3 Height: W is constant): the time frame, the drawing's width, each Viṃśottarī boundary's x. */
function moved(a, b) {
  const out = []
  if (a.tf.x0 !== b.tf.x0 || a.tf.W !== b.tf.W || a.tf.t0 !== b.tf.t0 || a.tf.t1 !== b.tf.t1) out.push(`frame ${a.tf.x0}+${a.tf.W} → ${b.tf.x0}+${b.tf.W}`)
  if (a.svgW !== b.svgW) out.push(`width ${a.svgW} → ${b.svgW}`)
  const xs = new Map(a.segs.filter((q) => q.sys === 'vimshottari').map((q) => [q.id, q.x]))
  const vim = b.segs.filter((q) => q.sys === 'vimshottari')
  const off = vim.filter((q) => xs.has(q.id) && Math.abs(xs.get(q.id) - q.x) > 0.01)
  if (off.length) out.push(`${off.length} boundaries moved (${off[0].id}: ${xs.get(off[0].id)} → ${off[0].x})`)
  if (vim.length !== xs.size) out.push(`${xs.size} → ${vim.length} Viṃśottarī segments`)
  return out
}

export async function run(ctx) {
  const page = ctx.page
  const startedOn = await startTab(ctx)

  await ctx.step('Bhāva River: Periods by default, the Bhāva segment, T-TRAD, T-EQ with the tree and the inspector, R-P (S18-A1), R-I', async () => {
    await newChart(ctx, { name: REF, date: '23 aug 1987', time: '4:52 am', place: 'Chennai', tz: 'Asia/Kolkata' })
    await ctx.setWindow(1440, 900)
    await toRiver(ctx, null, 'Periods')
    // R11: the lanes open on Periods; the shipped lanes and the tree are there, no river card
    const def = await page.evaluate((v) => ({ lanes: !!document.querySelector(`${v} .panel.lanes svg.tl[data-lanes]`), card: !!document.querySelector(`${v} [data-inst="river"]`), tree: !!document.querySelector(`${v} table.dasha-tree`) }), VIEW)
    ctx.check(def.lanes && !def.card && def.tree, `R11: the Daśā view opens on Periods, its lanes and the tree shown, no river (${JSON.stringify(def)})`)
    // A8: Lanes is a view-bar segment, first in the view's slot, so the system and the keys stand where they stood when
    // another system hides it
    const bar = await page.evaluate(() => {
      const vb = [...document.querySelectorAll('.viewbar .dx-vb')].find((e) => e.getClientRects().length > 0)
      const groups = [...(vb?.querySelectorAll('[role="radiogroup"]') ?? [])].map((g) => g.getAttribute('aria-label'))
      const sys = vb?.querySelector('[role="radiogroup"][aria-label="Daśā system"]')?.getBoundingClientRect().left ?? null
      return { groups, sys, inPanel: !!document.querySelector('.tab-panel:not([style*="none"]) .view-dashas .dx-head [role="radiogroup"]') }
    })
    ctx.check(bar.groups[0] === 'Lanes' && bar.groups[1] === 'Daśā system' && !bar.inPanel, `A8: the view bar holds Lanes before the system, the panel head none (${bar.groups.join(', ')})`)
    await page.getByRole('radiogroup', { name: 'Daśā system' }).getByRole('radio', { name: 'Yoginī' }).check()
    const yog = await page.evaluate(() => {
      const vb = [...document.querySelectorAll('.viewbar .dx-vb')].find((e) => e.getClientRects().length > 0)
      return { lanes: !!vb?.querySelector('[role="radiogroup"][aria-label="Lanes"]'), sys: vb?.querySelector('[role="radiogroup"][aria-label="Daśā system"]')?.getBoundingClientRect().left ?? null }
    })
    ctx.check(!yog.lanes && yog.sys !== null && bar.sys !== null && Math.abs(yog.sys - bar.sys) < 0.5, `under Yoginī no Lanes segment (the river reads Viṃśottarī), the system control where it stood (${bar.sys?.toFixed(1)} → ${yog.sys?.toFixed(1)})`)
    await toRiver(ctx, null, 'Periods')
    // the same key and the now label keep their ink across Periods · Bhāva (S18 item 65; the prototype's .row-k, .now-t)
    const inkOf = (sel) => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length > 0).map((e) => getComputedStyle(e).fill)[0] ?? null, sel)
    // …and a segment's key by its time, run, at the view instant or to come (`.tl .seg-t`, `.past`, `.cur`), the selected one
    // left out (S18: every river key was --text-1)
    const seg = (when) => (when === 'past' ? '.past' : when === 'cur' ? '.cur' : ':not(.past):not(.cur)')
    const brSeg = (when) => (when === 'past' ? '.br-past' : when === 'cur' ? '.br-cur' : ':not(.br-past):not(.br-cur)')
    const WHEN = ['past', 'cur', 'future']
    const periodsInk = { key: await inkOf(`${VIEW} svg.tl text.lane-l`), now: await inkOf(`${VIEW} svg.tl text.now-t`) }
    // (the running key may be the selected one there, the view selecting the running period: the running key and the
    // selected key are both the accent, dashas.css `.seg-t.sel`)
    for (const w of WHEN) periodsInk[w] = await inkOf(`${VIEW} svg.tl text.seg-t${seg(w)}${w === 'cur' ? '' : ':not(.sel)'}`)
    await toRiver(ctx, null, 'Bhāva')
    const riverInk = { key: await inkOf(`${CARD} svg.inst-svg text.br-k:not(.br-cau)`), now: await inkOf(`${CARD} :is(svg.inst-svg, svg.br-axis-svg) text.br-now-t`) }
    for (const w of WHEN) riverInk[w] = await inkOf(`${CARD} svg.inst-svg text.br-lab${brSeg(w)}:not(.br-lab-sel)`)
    ctx.check(periodsInk.key !== null && periodsInk.key === riverInk.key && periodsInk.now !== null && periodsInk.now === riverInk.now, `the row keys and the now label in the Periods lanes' ink on Bhāva (keys ${periodsInk.key} / ${riverInk.key}; now ${periodsInk.now} / ${riverInk.now})`)
    ctx.check(
      WHEN.every((w) => periodsInk[w] !== null && periodsInk[w] === riverInk[w]) && new Set(WHEN.map((w) => riverInk[w])).size === 3,
      `a segment's key in the Periods lanes' ink on Bhāva, by its time: run, at the view instant and to come (${WHEN.map((w) => `${w} ${periodsInk[w]} / ${riverInk[w]}`).join('; ')})`,
    )
    // a label's rail lordship (`L6 from 10`) in the keys' --text-2, apart from its date's --text-3 (S18 item 71)
    const rlInk = { rl: await inkOf(`${SVG} text.br-rl`), date: await inkOf(`${SVG} text.inst-lane-date:not(.br-rl)`), n: await page.locator(`${SVG} text.br-rl`).count() }
    ctx.check(rlInk.n === 0 || (rlInk.rl === riverInk.key && rlInk.rl !== rlInk.date), `a label's rail lordship in the keys' ink, apart from its date's (${rlInk.n} drawn: ${rlInk.rl} / date ${rlInk.date})`)
    // the caption band's rule in --line-faint (INSTRUMENTS T1-02's geometry table: `rule 1 px --line-faint`), the token
    // resolved on a probe in the card
    const capRule = await page.evaluate((s) => {
      const rules = [...document.querySelectorAll(`${s} line.br-cap-r`)].map((l) => getComputedStyle(l).stroke)
      const probe = document.createElementNS('http://www.w3.org/2000/svg', 'line')
      probe.style.stroke = 'var(--line-faint)'
      document.querySelector(s).append(probe)
      const faint = getComputedStyle(probe).stroke
      probe.remove()
      return { rules, faint }
    }, SVG)
    ctx.check(capRule.rules.length > 0 && capRule.rules.every((k) => k === capRule.faint), `the caption band's rule in --line-faint (${capRule.rules.join(', ') || 'none drawn'}; the token ${capRule.faint})`)
    // the card's title carries its Devanagari gloss, as its sister cards' do (the title row's rule: Devanagari where the
    // concept is traditional)
    const deva = await page.evaluate((c) => {
      const e = document.querySelector(`${c} .inst-deva`)
      return e ? { text: e.textContent.trim(), lang: e.getAttribute('lang') } : null
    }, CARD)
    ctx.check(deva?.text === 'भाव' && deva.lang === 'sa-Deva', `the card's title carries its Devanagari gloss (${deva ? `“${deva.text}”, lang ${deva.lang}` : 'none'})`)
    // the X picker takes the kit's head select (`.inst-h select`: 22 px line height, 24 px high) and the title row's face
    // and size (its chip's), its figure 500 and tabular (I1: a `font` shorthand on it reset the kit's line height; IK request, wave 3)
    const xSel = await page.evaluate((c) => {
      const s = document.querySelector(`${c} .br-x select`)
      const ref = s?.parentElement
      if (!s || !ref) return null
      const cs = getComputedStyle(s)
      const rs = getComputedStyle(ref)
      return { lh: cs.lineHeight, h: s.getBoundingClientRect().height, family: cs.fontFamily === rs.fontFamily, size: cs.fontSize === rs.fontSize, weight: cs.fontWeight, nums: cs.fontVariantNumeric }
    }, CARD)
    ctx.check(
      !!xSel && xSel.lh === '22px' && Math.abs(xSel.h - 24) < 0.5 && xSel.family && xSel.size && xSel.weight === '500' && xSel.nums === 'tabular-nums',
      `the X picker is the kit's head select: line height ${xSel?.lh} (22px), ${xSel?.h.toFixed(1)} px high (24), the title row's face (${xSel?.family}) and size (${xSel?.size}), weight ${xSel?.weight}, ${xSel?.nums}`,
    )
    const r = await page.evaluate(readRiver)
    const c = await page.evaluate(readCompanions)
    ctx.check(!!(await page.locator(`${VIEW} table.dasha-tree`).isVisible()), 'T-TRAD: the treegrid stays below the river, visible')
    // T-TRAD: the double transit's rule is unverified (its source book was not read, GO3's `unverified`). Its Badge stands
    // in the caption band beside its key, and the rule line carries none (S18 port-C review 2 items 4 and 14: the kit draws
    // an unverified tag as the bare word `Unverified`, which after the dashed `gocara aspects: K. N. Rao` chip read as
    // that tag's); the lane's key says the rule's state (review 1 item 3)
    const unv = await page.evaluate((c) => {
      const rule = document.querySelector(`${c} .inst-rule`)
      const keys = [...document.querySelectorAll(`${c} svg.inst-svg text.br-k`)].map((t) => t.querySelector('title')?.textContent ?? '')
      return { badges: rule ? rule.querySelectorAll('.inst-rl-badge').length : -1, both: keys.find((t) => t.startsWith('Double transit')) ?? '' }
    }, CARD)
    ctx.check(
      unv.badges === 0 && /\(K\. N\. Rao, modern; unverified: the source book was not read\)$/.test(unv.both),
      `T-TRAD: the rule line carries no Unverified Badge (${unv.badges} drawn); the double transit's Badge stands in the caption band, its drawn neighbour the double-transit key, and the lane's key ends “…${unv.both.slice(-60)}”`,
    )
    // the caption band (S18 port-C review 1 items 5, 6, 12, 13 and 18): the caption's tag in words, no bracket; the
    // Unverified Badge after the double transit's key (`b`), on its line, boxed, 6 px or more after it, in --caution,
    // titled with the lane and the book (`BOTH_UNVERIFIED`), and its drawn neighbour the key it marks (the nearest text
    // left of it on its line is the double-transit key's words)
    const band = await page.evaluate((c) => {
      const svg = document.querySelector(`${c} svg.inst-svg`)
      const cap = svg?.querySelector('text.br-cap-t:not([data-leg])')
      const both = svg?.querySelector('text.br-cap-t[data-leg="b"]')
      const ub = svg?.querySelector('text.br-ub-t[data-ub="both"]')
      const box = svg?.querySelector('rect.br-ub')
      if (!cap || !both || !ub || !box) return { cap: cap?.childNodes[0]?.textContent ?? null, both: !!both, ub: !!ub, box: !!box }
      const b = both.getBoundingClientRect()
      const u = ub.getBoundingClientRect()
      const r = box.getBoundingClientRect()
      return {
        cap: cap.childNodes[0]?.textContent ?? '',
        gap: u.left - b.right,
        line: Math.abs(Number(ub.getAttribute('y')) - Number(both.getAttribute('y'))),
        inBox: r.left <= u.left && r.right >= u.right && r.top <= u.top && r.bottom >= u.bottom,
        caution: (() => {
          const p = document.createElement('span')
          p.style.color = 'var(--caution)'
          svg.parentElement.appendChild(p)
          const v = getComputedStyle(p).color
          p.remove()
          return v
        })(),
        fill: getComputedStyle(ub).fill,
        word: ub.childNodes[0]?.textContent ?? '',
        title: ub.querySelector('title')?.textContent ?? '',
        // the text whose right edge is nearest left of the Badge's words, on the Badge's line
        neighbour: (() => {
          const on = [...svg.querySelectorAll('text')].filter((t) => t !== ub && t.getAttribute('y') === ub.getAttribute('y') && t.getBoundingClientRect().right <= u.left + 0.5)
          on.sort((a, b2) => b2.getBoundingClientRect().right - a.getBoundingClientRect().right)
          return on[0]?.dataset.leg ?? on[0]?.childNodes[0]?.textContent ?? null
        })(),
      }
    }, CARD)
    ctx.check(
      !!band.cap && !band.cap.includes('[') && band.cap.includes('gocara aspects') && band.word === 'Unverified' && band.gap >= 6 - 0.5 && band.line === 0 && band.inBox && band.fill === band.caution && /^Unverified: the double transit \(the both lane\) follows K\. N\. Rao's rule .*was not read$/.test(band.title ?? '') && band.neighbour === 'b',
      `the caption band: the caption “${band.cap}” has its tag in words, no bracket; the Unverified Badge “${band.word ?? ''}” ${band.gap?.toFixed(1) ?? '—'} px after the double transit's key (≥ 6), its drawn neighbour the key ${band.neighbour === 'b' ? 'b' : `“${band.neighbour}”`}, on its line (${band.line}), boxed (${band.inBox}), in --caution (${band.fill} against ${band.caution}), titled “${(band.title ?? '').slice(0, 70)}…”${band.both === false || band.ub === false ? ` (the key drawn ${band.both}, the Badge ${band.ub})` : ''}`,
    )
    ctx.check(c.header === 'Link to 10' && !c.shown, `the tree's Link to 10 column is read by a screen reader below 1600 px (header ${c.header}, shown ${c.shown})`)
    ctx.check(c.order.dom.indexOf('Link to 10') === c.order.dom.indexOf('Lord natal') + 1 && c.order.seen.join() === c.order.dom.filter((h) => h !== 'Link to 10').join(), `below 1600 px the Link to 10 header is read after Lord natal, as it is seen from 1600 px, and the shown columns are seen in DOM order (${c.order.dom.join(' · ')})`)
    // T-EQ: the tree's Link cell = the river's segment words for every period drawn and listed in both
    const eng = await engineFacts(ctx, REF, 10)
    const diff = []
    let compared = 0
    for (const [id, s] of Object.entries(r.segs)) {
      const cell = c.cells[id]
      if (!cell || s.link === 'pending') continue
      compared++
      const want = s.link === 'before' ? 'before birth' : s.cell === '—' ? '— none' : s.cell
      const got = cell.text === '—' ? '— none' : cell.text
      if (got.replace('— none', '—') !== want.replace('— none', '—')) diff.push(`${id}: tree “${cell.text}”, river “${want}”`)
      // the engine's DA1 flags
      const lk = eng.house.lords[s.key]
      const tier = lk && (lk.rules || lk.occupies || lk.nodeWithLord) ? 'solid' : lk && (lk.aspects || lk.conjunctLx || lk.aspectsLx) ? 'tint' : 'none'
      if (s.link !== 'before' && s.link !== tier) diff.push(`${id}: river ${s.link}, DA1 ${tier}`)
    }
    ctx.check(compared > 0 && diff.length === 0, `T-EQ: the tree's Link to 10 cells = the river's links = DA1 for ${compared} periods${diff.length ? ` (${diff.slice(0, 4).join('; ')})` : ''}`)
    // T-EQ below 1600 px: the period inspector's Link rows (the selected chain) carry the river's cell for each lord
    const cellOf = {}
    for (const sg of Object.values(r.segs)) if (sg.link !== 'before' && sg.link !== 'pending' && sg.cell !== null) cellOf[sg.key] = sg.cell
    const insDiff = []
    for (const d of c.inspector ?? []) {
      const k = d.dt.split(' ').pop()
      if (!LORDS.includes(k) || cellOf[k] === undefined) insDiff.push(`${d.dt}: no river cell`)
      else if (d.link !== cellOf[k]) insDiff.push(`${d.dt}: inspector “${d.link}”, river “${cellOf[k]}”`)
    }
    ctx.check(c.inspector !== null && c.inspector.length >= 2 && c.insTitle?.startsWith('Link to 10') && insDiff.length === 0, `T-EQ: the period inspector's Link to 10 rows equal the river's cells (${(c.inspector ?? []).map((d) => `${d.dt} ${d.link}`).join('; ')}${insDiff.length ? `; ${insDiff.join('; ')}` : ''})`)
    // C5: the 8th from 10 (Vṛścika) is Mars's, its duḥsthāna lordship excepted (BPHS 34.2–7, DA1's `dusthana` reason);
    // Jupiter in 10 rules the 12th and the 9th from it, disputed (BPHS 34.2–7 against PD 15.5): each ring is open where excepted and
    // filled where disputed and says so in words, the card's lord swatch (Mars) carries the open one, and in the tree
    // only Mars's and Jupiter's cells carry the 6 px ring, each its own
    const c5 = await page.evaluate(() => {
      const card = document.querySelector('[data-inst="river"]')
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      const rings = [...(card?.querySelectorAll('svg.inst-svg circle.br-lq') ?? [])].map((c) => ({ qual: c.getAttribute('data-qual'), pc: c.getAttribute('data-pc'), title: c.querySelector('title')?.textContent ?? '', x: c.classList.contains('br-lq-x'), d: c.classList.contains('br-lq-d') }))
      const cells = [...(panel?.querySelectorAll('table.dasha-tree tbody tr[data-id]') ?? [])].map((tr) => ({ key: /([A-Za-z]+)@/.exec(tr.dataset.id ?? '')?.[1] ?? '', q: [...tr.querySelectorAll('td.c-link .lk-q')].map((e) => e.getAttribute('data-qual')), title: tr.querySelector('td.c-link [title]')?.getAttribute('title') ?? '' })).filter((c) => c.q.length)
      const legend = card?.querySelector('[data-leg="q-disputed"]')?.getAttribute('title') ?? ''
      return { rings, cells, legend }
    })
    // C54: Jupiter is in 10, not its lord, and rules the 9th and the 12th from it: the books' words (BPHS 34.2–7 against
    // PD 15.5), never a developer id, and the reading in words (IR-DA §5's second sentence) in the ring's and the tree
    // cell's titles; the legend's key names the three readings
    const ju = 'disputed (BPHS 34.2–7 against PD 15.5)'
    const both = 'This graha is in the bhāva and, counted from it, rules both its 5th or 9th and its 6th or 12th.'
    const juCells = c5.cells.filter((q) => q.key === 'Ju')
    ctx.check(
      c5.rings.filter((q) => q.qual === 'disputed').every((q) => q.title.includes(ju) && q.title.includes(both) && !/§|IR-DA/.test(q.title)) &&
        juCells.length > 0 &&
        juCells.every((q) => q.title.includes(ju) && q.title.includes(both)) &&
        ['disputed (PD 15.1 against PD 15.5)', ju, 'disputed (lordship alone)'].every((w) => c5.legend.includes(w)),
      `C54 at X = 10: Jupiter's rings and tree cells read “${ju}” with its reading, the legend's disputed key the three readings (${c5.rings.find((q) => q.qual === 'disputed')?.title.slice(0, 90) ?? 'no ring'}; legend: ${c5.legend.slice(0, 120) || 'none'})`,
    )
    ctx.check(
      c5.rings.some((q) => q.qual === 'excepted') &&
        c5.rings.some((q) => q.qual === 'disputed') &&
        c5.rings.every((q) => (q.qual === 'excepted' ? q.x && !q.d && q.title.includes('excepted (BPHS 34.2–7)') : q.qual === 'disputed' && q.d && !q.x && q.title.includes('disputed ('))) &&
        c5.rings.some((q) => q.pc === 'lord' && q.qual === 'excepted') &&
        c5.cells.some((q) => q.key === 'Ma') &&
        c5.cells.some((q) => q.key === 'Ju') &&
        c5.cells.every((q) => (q.key === 'Ma' && q.q.join() === 'excepted') || (q.key === 'Ju' && q.q.join() === 'disputed')),
      `C5 at X = 10: Mars's rail excepted (BPHS 34.2–7), Jupiter's disputed: ${c5.rings.filter((q) => q.qual === 'excepted').length} open rings (br-lq-x; ${c5.rings.filter((q) => q.pc === 'lord').length} on the card's lord swatch), ${c5.rings.filter((q) => q.qual === 'disputed').length} filled (br-lq-d), ${c5.cells.length} tree cells ringed (${[...new Set(c5.cells.map((q) => `${q.key} ${q.q.join()}`))].join('; ')})`,
    )
    // R-I: the promise card's mean, the SAV mean truncated to one place
    const mean = `mean ${eng.mean.toFixed(1)}`
    ctx.check(r.texts.includes(mean), `R-I: the promise card reads “${mean}” (${r.texts.filter((t) => t.startsWith('mean')).join(', ') || 'none'})`)
    // S18-A1: no bare ordinal or 6/8/12 after a graha or a link verb, anywhere the river's words are
    const all = await words(ctx)
    const bad = all.filter((w) => BARE.test(w))
    ctx.check(all.length > 50 && bad.length === 0, `S18-A1: ${all.length} texts of the card, the tree, the inspector and the spoken list, none with a bare ordinal or 6/8/12 after a graha or a link verb${bad.length ? ` (${bad.slice(0, 3).join(' | ')})` : ''}`)
    // ... and in the other label modes, whose names and keys the river writes there (IAST, Devanagari)
    {
      const was = await modeNow(ctx)
      for (const [mode, script] of [
        ['IAST', /[āīūṛṅñṭḍṇśṣḥṃ]/i],
        ['hi', /[\u0900-\u097F]/],
      ]) {
        await ctx.setMode(mode)
        await page.waitForFunction((cd) => !document.querySelector(`${cd} [data-pending]`), CARD, { timeout: 30_000 }).catch(() => undefined)
        await settled(ctx, ID)
        const ws = await words(ctx)
        const b = ws.filter((w) => BARE.test(w))
        const inScript = ws.filter((w) => script.test(w)).length
        ctx.check(ws.length > 50 && inScript > 0 && b.length === 0, `S18-A1 in ${mode} labels: ${ws.length} texts (${inScript} in its script), none with a bare ordinal or 6/8/12 after a graha or a link verb${b.length ? ` (${b.slice(0, 3).join(' | ')})` : ''}`)
      }
      await ctx.setMode(was)
      await settled(ctx, ID)
    }
    ctx.check(r.legend.length === 5 && r.legend[2] === 'L6/L8/L12 from 10' && r.legend[3] === 'excepted' && r.legend[4] === 'disputed', `the legend's rail key is \`L6/L8/L12 from 10\`, then the keys of the qualifiers present at 10, \`excepted\` and \`disputed\` (C5) (${r.legend.join(' · ')})`)
    // W15: an empty value is `—` on screen, `none` to a screen reader only (the visible text, screen-reader text removed)
    const noneSeen = [...Object.entries(c.cells).map(([id, v]) => [id, v.text]), ...(c.inspector ?? []).map((d) => [d.dt, d.text])].filter(([, t]) => /\bnone\b/.test(t))
    ctx.check(noneSeen.length === 0, `W15: no Link cell or inspector row shows the word none (${noneSeen.length ? noneSeen.slice(0, 3).map(([k, t]) => `${k} “${t}”`).join('; ') : `${Object.keys(c.cells).length} cells, ${(c.inspector ?? []).length} rows`})`)
    // W9, W17: the window is said as the chip says it, `assumed` included, never `the birth-time window`
    const assumed = (r.u ?? '').startsWith('assumed ')
    // C44: the summary gives the rate within ±U, never a symmetric rate × U spread
    const within = r.spoken.find((l) => /of the birth time, (Viṃśottarī )?boundaries move [−+][\d.]+ d per \+1 min/.test(l) && !/about ±/.test(l)) ?? ''
    const vague = all.filter((t) => /the birth-time window/.test(t))
    ctx.check(new RegExp(`Within ${assumed ? 'the assumed ' : ''}±[\\d.]+\u00a0min of the birth time`).test(within) && vague.length === 0, `W9: the chip reads “${r.u}” and the summary says “${within.replace(/^.*(Within [^,]+),.*$/, '$1')}”; no surface says the birth-time window (${vague.length})`)
    // the promise card is spoken (IK.md §11: the description carries every fact the drawing shows): its head after the
    // summary, then a line per row the card sets, `Promise card, <row>: <its title>`
    const cardKeys = await page.evaluate((cd) => [...document.querySelectorAll(`${cd} svg.inst-svg text.br-pc-k`)].map((t) => t.textContent ?? ''), CARD)
    const cardSaid = r.spoken.filter((l) => l.startsWith('Promise card, '))
    // and no line says its key twice (`Promise card, D10: D10: the 10th …`, the title headed by the key)
    const twice = cardKeys.filter((k) => cardSaid.some((l) => l.startsWith(`Promise card, ${k}: ${k}`)))
    ctx.check(
      cardKeys.length > 0 && cardSaid.length === cardKeys.length && cardKeys.every((k) => cardSaid.some((l) => l.startsWith(`Promise card, ${k}: `))) && r.spoken[1]?.startsWith('Promise card: bhāva 10, ') && twice.length === 0,
      `the spoken list says the promise card: its head second (“${(r.spoken[1] ?? '').slice(0, 48)}…”), then a line per row, none saying its key twice (${cardKeys.join(', ')}: ${cardSaid.length} lines${twice.length ? `; twice: ${twice.join(', ')}` : ''})`,
    )
    // the card's titles agree in number (Guru alone holds 10 on the reference chart) and name what every ordinal counts
    // from: the matter varga's lord `stands there in the 2nd from the Lagna` (IN-river §3; S18 review 2)
    const holdsSaid = cardSaid.find((l) => l.startsWith('Promise card, holds: ')) ?? ''
    const vargaSaid = cardSaid.find((l) => /^Promise card, D\d+: /.test(l)) ?? ''
    ctx.check(
      /; its periods are drawn solid \(it occupies 10\)/.test(holdsSaid) && !/they occupy/.test(holdsSaid) && /^Promise card, (D\d+): The \d{1,2}(st|nd|rd|th) from (the Lagna|Candra) in \1; its lord .+ stands there in the \d{1,2}(st|nd|rd|th) from (the Lagna|Candra) \(/.test(vargaSaid) && !/\d{1,2}(st|nd|rd|th)(?! from )/.test(vargaSaid),
      `the card's holds title agrees with its one occupant and the matter varga's ordinals name their anchor (“${holdsSaid.replace(/^Promise card, holds: /, '').slice(0, 90)}”; “${vargaSaid.replace(/^Promise card, /, '').slice(0, 110)}”)`,
    )
    // the ±U chip (INSTRUMENTS T1-02; W9, W11): the chart's tolerance, its figure in --caution, from Settings `assumed`
    const caution = await page.evaluate(() => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--caution)'
      document.querySelector('[data-inst="river"]')?.appendChild(probe)
      const c = getComputedStyle(probe).color
      probe.remove()
      return c
    })
    ctx.check(/^(assumed )?±[\d.]+\u00a0min$/.test(r.u ?? '') && r.uInk === caution && new RegExp(`^Birth-time uncertainty U ${r.u?.startsWith('assumed ') ? 'assumed ±[\\d.]+\u00a0min, from Settings' : '±[\\d.]+\u00a0min, as recorded'}: `).test(r.uTitle), `the ±U chip reads “${r.u}” in --caution (${r.uInk}; ${caution}), titled “${r.uTitle.slice(0, 70)}”`)
    // the relation strip: spoken in Between the lords' words (no glyph in the list, W17)
    const relSaid = r.spoken.filter((l) => /on the relation strip, (in the same sign as|the \d{1,2}(st|nd|rd|th) from) the mahādaśā lord/.test(l))
    ctx.check(!r.spoken.some((l) => /[▾▵]/.test(l)) && relSaid.length > 0 && relSaid.length <= r.rels.length, `the relation strip is spoken in words, its glyphs never read out (${relSaid.length} lines for ${r.rels.length} glyphs; ${relSaid[0]?.replace(/^.*on the relation strip, /, '')})`)
    // "Between the lords" n/m = DA4: each glyph's AD selected in the tree, the inspector's pair reads the glyph's n/m
    const pairs = []
    for (const g of r.rels) {
      const tr = page.locator(`${VIEW} table.dasha-tree tbody tr[data-id="${g.id}"]`)
      if (!(await tr.count())) continue
      await tr.click()
      await page.waitForFunction((id) => document.querySelector(`.tab-panel:not([style*="none"]) table.dasha-tree tbody tr[aria-selected="true"]`)?.getAttribute('data-id') === id, g.id, { timeout: 5000 })
      const cc = await page.evaluate(readCompanions)
      pairs.push({ id: g.id, want: `${g.n}/${g.m}`, got: cc.pair?.nm ?? null, ad: r.segs[g.id]?.key, md: /^vimshottari:([A-Za-z]+)\//.exec(g.id)?.[1] ?? null, head: cc.pair?.head ?? null, from: cc.pair?.from ?? null })
    }
    // (a glyph whose AD row the tree keeps closed, under the next MD, is not counted)
    const pairBad = pairs.filter((q) => q.got !== q.want || q.head !== q.ad || q.from !== q.md)
    ctx.check(pairs.length > 0 && pairBad.length === 0, `"Between the lords" n/m = the strip's DA4 counts for ${pairs.length} of ${r.rels.length} glyphs (${pairs.map((q) => `${q.ad} ${q.got}`).join(', ')}${pairBad.length ? `; differ: ${JSON.stringify(pairBad.slice(0, 3))}` : ''})`)
    ctx.check(r.rels.every((g) => !g.open), `a recorded birth time leaves no count open: no glyph marked Varies (${r.rels.filter((g) => g.open).length})`)
    const ladder = {}
    for (const [w, th] of [
      [1440, 'parchment-light'],
      [1280, 'parchment-dark'],
      [1440, 'parchment-dark'],
      [1280, 'parchment-light'],
    ]) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(th)
      await settled(ctx, ID)
      const rw = await page.evaluate(readRiver)
      ladder[w] = { legend: rw.legendSvg, empty: rw.empty, ell: [...rw.texts, ...rw.legend].filter((t) => t.endsWith('…')), row: await page.evaluate(legendClear, CARD), W: (await frameOf(ctx))?.W ?? null, uKey: await page.evaluate(uKeyOf, CARD), u: rw.u }
      await ctx.shot(`river-card-${w}-${th}`, page.locator(CARD))
      await ctx.shot(`river-view-${w}-${th}`)
    }
    // the gocara legend and an empty lane's words are rungs of their ladders, the narrower card never on a longer rung,
    // never an ellipsis (every rung by width: river.test.ts, the layout from 904 px down)
    const rung = (w) => LEGEND_10.indexOf(ladder[w].legend)
    // IN-river §2: the page's W is the width river.test.ts lays the river out at (W1440, W1280)
    ctx.check(ladder[1440].W === 904 && ladder[1280].W === 744, `IN-river §2: W is 904 px at 1440 and 744 at 1280, the widths the unit tests lay out (${ladder[1440].W}, ${ladder[1280].W})`)
    ctx.check(
      rung(1440) >= 0 && rung(1280) >= rung(1440) && [1440, 1280].every((w) => ladder[w].empty.every((t) => EMPTY_10.includes(t)) && ladder[w].ell.length === 0),
      `the gocara legend by width: 1440 “${ladder[1440].legend}”, 1280 “${ladder[1280].legend}”; empty lanes ${JSON.stringify([...ladder[1440].empty, ...ladder[1280].empty])}; no ellipsis`,
    )
    // C73 (IN-river §2): the ±U key at the caption band's right end, its words the ±U chip's with `: where a boundary can
    // fall` (or the chip's alone, its short form), ending at the drawing's edge (4 px before a pin that would cross it),
    // the wash swatch 18 px before them under the same title, the caption and the legend 16 px or more before the swatch
    {
      const bad = [1440, 1280].flatMap((w) => {
        const k = ladder[w].uKey
        const u = ladder[w].u
        if (!k) return [`${w}: no ±U key (the chip reads ${u ?? 'nothing'})`]
        const out = []
        if (k.text !== (k.form === 'full' ? `${u}: where a boundary can fall` : u)) out.push(`${w}: “${k.text}” (${k.form}) for the chip's “${u}”`)
        const pinIn = k.pinX !== null && k.pinX > k.x0 - 18 - 4 && k.pinX < k.svgW + 4
        if (pinIn ? k.x1 > k.pinX - 4 + 0.5 : Math.abs(k.x1 - k.svgW) > 1) out.push(`${w}: its words end at ${k.x1.toFixed(1)} (the edge ${k.svgW}, the pin ${k.pinX?.toFixed(1) ?? 'none'})`)
        if (!k.sw || Math.abs(k.sw.x - (k.x0 - 17)) > 0.5 || k.sw.w !== 12 || k.sw.h !== 8) out.push(`${w}: the swatch ${JSON.stringify(k.sw)} for words at ${k.x0.toFixed(1)}`)
        if (!k.title.startsWith("The wash over a row's label band: within ") || k.sw?.title !== k.title) out.push(`${w}: the titles “${k.title.slice(0, 60)}”, “${k.sw?.title.slice(0, 60)}”`)
        if (k.legEnd === null || !k.sw || k.legEnd + 16 > k.sw.x + 0.5) out.push(`${w}: the legend ends at ${k.legEnd?.toFixed(1)}, the swatch at ${k.sw?.x.toFixed(1)}`)
        return out
      })
      ctx.check(bad.length === 0, `C73: the ±U key stands at the caption band's right end, its words ending at the drawing's edge, its swatch 18 px before them under the same title, the legend 16 px or more before it (${[1440, 1280].map((w) => `${w}: “${ladder[w].uKey?.text ?? 'none'}”`).join('; ')}${bad.length ? `; ${bad.join('; ')}` : ''})`)
    }
    // IN-river §1: the link legend never runs under the key groups (the `All three` caps left it too little room at 1280)
    const rowAt = (w) => ladder[w].row
    ctx.check(
      [1440, 1280].every((w) => rowAt(w).bad === null),
      `the link legend ends 16 px or more before the key groups and keeps within the row: ${[1440, 1280].map((w) => `${w} ${rowAt(w).bad ?? `${rowAt(w).lines} line${rowAt(w).lines > 1 ? 's' : ''}, ${rowAt(w).need} px in a room of ${rowAt(w).room}, ${rowAt(w).gap} px before the groups`}`).join('; ')}`,
    )
    // from 1600 px the Link column shows
    await ctx.setWindow(1680, 900)
    await settled(ctx, ID)
    const wide = await page.evaluate(readCompanions)
    ctx.check(wide.shown && wide.order.seen.join() === wide.order.dom.join(), `from 1600 px the tree shows its Link to 10 column, every column seen in the order a screen reader reads it (WCAG 1.3.2): ${wide.order.seen.join(' · ')}`)
    await ctx.shot('river-view-1680-parchment-light')
    // a past row's Link cell is dimmed as its other cells (S18 item 66): its ink is the row's Start date's
    const pastInk = await page.evaluate((c) => {
      const rows = [...(document.querySelector(c)?.closest('.tab-panel')?.querySelectorAll('table.dasha-tree tbody tr.past') ?? [])]
      return rows
        .map((tr) => ({ lk: tr.querySelector('td.c-link .lk'), num: tr.querySelector('td.num'), q: tr.querySelector('td.c-link .lk-q') }))
        .filter((q) => q.lk && q.num)
        .map((q) => ({ lk: getComputedStyle(q.lk).color, num: getComputedStyle(q.num).color, ring: q.q ? { border: getComputedStyle(q.q).borderTopColor, fill: getComputedStyle(q.q).backgroundColor, disputed: q.q.getAttribute('data-qual') === 'disputed' } : null }))
    }, CARD)
    ctx.check(pastInk.length > 0 && pastInk.every((q) => q.lk === q.num), `from 1600 px a past row's Link cell takes the row's dimmed ink (${pastInk.length} past rows; ${[...new Set(pastInk.map((q) => `${q.lk} / ${q.num}`))].join(', ')})`)
    // …its qualified rail's ring too (C5): its border, and a disputed ring's fill, in the row's ink, never --text-1 beside
    // grey words
    const rings = pastInk.filter((q) => q.ring)
    ctx.check(rings.length > 0 && rings.every((q) => q.ring.border === q.num && (!q.ring.disputed || q.ring.fill === q.num)), `from 1600 px a past row's ring takes the row's dimmed ink (${rings.length} rings; ${[...new Set(rings.map((q) => `${q.ring.border}${q.ring.disputed ? ` filled ${q.ring.fill}` : ''} / ${q.num}`))].join(', ')})`)
    // the column is as wide as its widest cell over both references and every X (INSTRUMENTS T1-02): no cell overflows it
    const over = []
    let cells = 0
    const quals7 = new Set()
    let rings7 = null
    for (const ref of ['Candra', 'Lagna']) {
      await page.locator(CARD).getByRole('radiogroup', { name: 'Reference' }).getByRole('radio', { name: ref }).check()
      for (let xx = 1; xx <= 12; xx++) {
        await page.locator(`${CARD} .br-x select`).selectOption(String(xx))
        await page.waitForFunction(
          (h) => {
            const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
            const cells = [...(panel?.querySelectorAll('table.dasha-tree tbody td.c-link') ?? [])]
            return panel?.querySelector('table.dasha-tree th.c-link')?.textContent.trim() === h && cells.length > 0 && cells.every((td) => td.textContent.trim() !== 'computing')
          },
          `Link to ${xx}`,
          { timeout: 15_000 },
        )
        const r = await page.evaluate(() => {
          const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
          return [...(panel?.querySelectorAll('table.dasha-tree tbody tr[data-id]') ?? [])].flatMap((tr) => {
            const td = tr.querySelector('td.c-link')
            return td ? [{ text: td.textContent.trim(), over: td.scrollWidth - td.clientWidth, key: /([A-Za-z]+)@/.exec(tr.dataset.id ?? '')?.[1] ?? '', q: td.querySelector('.lk-q')?.getAttribute('data-qual') ?? null }] : []
          })
        })
        cells += r.length
        for (const c of r) if (c.over > 0) over.push(`${ref} X ${xx}: “${c.text}” ${c.over} px over`)
        if (ref === 'Lagna' && xx === 7) {
          for (const c of r) if (c.q) quals7.add(`${c.key} ${c.q}`)
          await settled(ctx, ID)
          rings7 = await page.evaluate(() => {
            const card = document.querySelector('[data-inst="river"]')
            const rings = [...(card?.querySelectorAll('svg.inst-svg circle.br-lq') ?? [])].map((c) => {
              const cs = getComputedStyle(c)
              return { qual: c.getAttribute('data-qual'), x: c.classList.contains('br-lq-x'), d: c.classList.contains('br-lq-d'), filled: cs.fill === cs.stroke }
            })
            const keys = [...(card?.querySelectorAll('.br-leg li[data-leg^="q-"]') ?? [])].map((l) => {
              const sw = getComputedStyle(l.querySelector('.sw-q'))
              return { leg: l.dataset.leg, text: l.textContent.trim(), filled: sw.backgroundColor === sw.borderTopColor }
            })
            return { rings, keys }
          })
        }
      }
    }
    ctx.check(cells > 0 && over.length === 0, `at 1680 every Link cell fits its column over both references and X 1–12 (${cells} cells${over.length ? `; ${over.slice(0, 4).join('; ')}` : ''})`)
    // C5 at X = 7 (the engine's vector, river.test.ts): Sūrya's rail excepted, Budha's and Guru's disputed
    const q7 = [...quals7].sort()
    ctx.check(q7.join(', ') === 'Ju disputed, Me disputed, Su excepted', `C5 at X = 7: the tree's rings read ${q7.join(', ') || 'none'} (DA1: Su excepted, Me and Ju disputed)`)
    const rg = rings7?.rings ?? []
    const kq = rings7?.keys ?? []
    ctx.check(
      rg.some((q) => q.qual === 'excepted') && rg.some((q) => q.qual === 'disputed') && rg.every((q) => (q.qual === 'excepted' ? q.x && !q.d && !q.filled : q.qual === 'disputed' && q.d && !q.x && q.filled)) && kq.map((k) => `${k.text} ${k.filled ? 'filled' : 'open'}`).join(', ') === 'excepted open, disputed filled',
      `C5 at X = 7: the river's rings are open where excepted and filled where disputed (${rg.filter((q) => q.qual === 'excepted').length} excepted, ${rg.filter((q) => q.qual === 'disputed').length} disputed), the legend's keys ${kq.map((k) => `${k.text} ${k.filled ? 'filled' : 'open'}`).join(', ') || 'none'}`,
    )
    // the column holds the widest cell any chart can give (IN-river §3), and from 1600 px the tree never scrolls sideways
    const room = []
    for (const w of [1600, 1680]) {
      await ctx.setWindow(w, 900)
      await settled(ctx, ID)
      room.push(
        await page.evaluate(
          ([ww, worst]) => {
            const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
            const td = panel?.querySelector('table.dasha-tree tbody td.c-link')
            const scroll = panel?.querySelector('.tree-scroll')
            if (!td || !scroll) return { w: ww, ok: false }
            const probe = document.createElement('span')
            probe.className = 'lk'
            probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
            probe.textContent = worst
            // with the qualifier's ring (C5), which any rail can carry
            const ring = document.createElement('span')
            ring.className = 'lk-q'
            probe.appendChild(ring)
            td.appendChild(probe)
            const text = probe.getBoundingClientRect().width
            probe.remove()
            const col = td.getBoundingClientRect().width
            const side = scroll.scrollWidth - scroll.clientWidth
            return { w: ww, ok: text <= col && side <= 0, text: Math.round(text * 10) / 10, col: Math.round(col * 10) / 10, side }
          },
          [w, 'aspects L10 · L12 from 10'],
        ),
      )
    }
    ctx.check(room.every((q) => q.ok), `the Link column holds its widest possible cell \`aspects L10 · L12 from 10\` with its ring and the tree does not scroll sideways (${room.map((q) => `${q.w}: ${q.text} in ${q.col} px, sideways ${q.side} px`).join('; ')})`)
    await page.locator(`${CARD} .br-x select`).selectOption('10')
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Bhāva River: T-LINK with the tree and the inspector, the X picker, the reference, the keys, R-Q', async () => {
    await toRiver(ctx, REF)
    // the reverse: a tree row selects the river's period (its outline)
    const row = page.locator(`${VIEW} table.dasha-tree tbody tr[aria-level="2"]`).nth(3)
    const rowId = await row.getAttribute('data-id')
    await row.click()
    await settled(ctx, ID)
    const afterTree = await page.evaluate(readRiver)
    ctx.check(afterTree.sel === 1, `a tree row selects the river's period: one selection bar (${afterTree.sel}) for ${rowId}`)
    // INSTRUMENTS T1-02 Colour: the selection is the wash and the bold accent key; no other key takes the accent
    const sk = await page.evaluate(() => {
      const card = document.querySelector('[data-inst="river"]')
      const probe = document.createElement('span')
      probe.style.color = 'var(--accent)'
      card?.appendChild(probe)
      const acc = getComputedStyle(probe).color
      probe.remove()
      const sel = [...(card?.querySelectorAll('svg.inst-svg text.br-lab-sel') ?? [])]
      const cs = sel[0] ? getComputedStyle(sel[0]) : null
      // the keys of the periods at the view instant take the accent too, as the Periods lanes' `.seg-t.cur` (IN-river §2)
      const others = [...(card?.querySelectorAll('svg.inst-svg text.br-lab:not(.br-lab-sel):not(.br-cur)') ?? [])].filter((t) => getComputedStyle(t).fill === acc).length
      return { n: sel.length, id: sel[0]?.getAttribute('data-id') ?? null, fill: cs?.fill ?? null, weight: Number(cs?.fontWeight ?? 0), acc, others }
    })
    ctx.check(sk.n === 1 && sk.id === rowId && sk.fill === sk.acc && sk.weight >= 600 && sk.others === 0, `the selected period's key is the bold accent (${sk.n} key, ${sk.id === rowId ? 'the selected row' : sk.id}, fill ${sk.fill} for --accent ${sk.acc}, weight ${sk.weight}; ${sk.others} other keys in the accent but the running periods')`)
    // the two marks apart by shape (DESIGN §4.7, the Periods lanes'): the selection a wash and a 2 px accent bar on its
    // lane's bottom edge, the running period a 1 px accent outline; one running outline on each row drawn
    const marks = await page.evaluate((s) => {
      const svg = document.querySelector(s)
      const bar = svg?.querySelector('rect.br-sel-bar')
      const cur = [...(svg?.querySelectorAll('rect.br-cur-o') ?? [])]
      return { bar: bar ? { h: Number(bar.getAttribute('height')), fill: getComputedStyle(bar).fill } : null, cur: cur.map((r) => ({ y: r.getAttribute('y'), stroke: getComputedStyle(r).stroke, w: getComputedStyle(r).strokeWidth, fill: getComputedStyle(r).fill })), rows: [...(svg?.querySelectorAll('rect.inst-hit[data-hit^="row-"]') ?? [])].length }
    }, SVG)
    ctx.check(
      !!marks.bar && marks.bar.h === 2 && marks.bar.fill === sk.acc && marks.cur.length >= 1 && marks.cur.length <= marks.rows && new Set(marks.cur.map((c) => c.y)).size === marks.cur.length && marks.cur.every((c) => c.stroke === sk.acc && c.w === '1px' && c.fill === 'none'),
      `the selection is a wash and a 2 px accent bar (${JSON.stringify(marks.bar)}); the period at the view instant a 1 px accent outline, at most one on each of the ${marks.rows} rows drawn (${marks.cur.length}: ${JSON.stringify(marks.cur[0] ?? null)})`,
    )
    // a segment selects the tree's row and the inspector
    const box = await page.locator(`${SVG} rect.inst-hit[data-hit="row-0"]`).boundingBox()
    if (box) await page.mouse.click(box.x + box.width * 0.6, box.y + 6)
    await settled(ctx, ID)
    const c = await page.evaluate(readCompanions)
    ctx.check(c.selected !== null && c.selected !== rowId, `a river segment selects the tree's row (${c.selected})`)
    // the keys: ] [ the next and previous boundary (C74: they set the tab's instant, the window following where the
    // boundary is not in it), + − zoom (and =, the keymap's other zoom-in key: river.zoom `+ = -`), A ⇧A the next and
    // last all-three span (each moves the window)
    const keys = []
    for (const k of [']', '[', '+', '-', '=', 'a', 'Shift+A']) {
      const before = await frameOf(ctx)
      const pin0 = await page.evaluate(pinAt, CARD)
      // the row's hit is drawn again with the scene, so the focus goes back to it before each key
      await focusRow(page)
      await page.keyboard.press(k)
      await page.waitForTimeout(450)
      await settled(ctx, ID)
      const after = await frameOf(ctx)
      const pin = await page.evaluate(pinAt, CARD)
      // the period starts drawn (a segment's id ends `@<start>`): where `]` and `[` must set the instant
      const starts = await page.evaluate((sv) => [...document.querySelectorAll(`${sv} rect[data-id]`)].map((r) => Number(/@([\d.]+)$/.exec(r.getAttribute('data-id') ?? '')?.[1] ?? NaN)).filter(Number.isFinite), SVG)
      const live = await page.evaluate(() => document.querySelector('[role="status"][aria-live="polite"]')?.textContent?.trim() ?? '')
      const chip = await page.evaluate(() => document.querySelector('.timebar .inst-instant')?.textContent?.replace(/\s+/g, ' ').trim() ?? null)
      keys.push({ k, before, after, pin0, pin, starts, live, chip, moved: !!before && !!after && (Math.abs(after.t0 - before.t0) > 1e-6 || Math.abs(after.t1 - before.t1) > 1e-6) })
    }
    const winKeys = keys.filter((q) => !['[', ']'].includes(q.k))
    ctx.check(winKeys.length === 5 && winKeys.every((q) => q.moved), `the river's five window keys each move its window (${winKeys.map((q) => `${q.k}: ${q.moved ? 'moved' : 'did not move'}`).join(', ')})`)
    // IN-river §6: + − = say the window they moved to in the polite live region, its ends as the axis writes them
    const winSaid = keys.filter((q) => ['+', '-', '='].includes(q.k))
    ctx.check(
      winSaid.length === 3 && winSaid.every((q) => WINDOW_SAID.test(q.live)),
      `the zoom keys say the window they move to in the polite live region (${winSaid.map((q) => `${q.k}: “${q.live}”`).join('; ')})`,
    )
    // C74 (IN-river §6): ] and [ set the tab's instant to the next and the last boundary of the deepest row drawn, said
    // as `Instant <the now label's date and time>, where <path> begins`; the time bar's chip shows the instant; the pin
    // stands on a period's start; the window is kept where it holds the boundary, else centred on it at the same span
    {
      const span = (f) => f.t1 - f.t0
      const went = keys
        .filter((q) => q.k === ']' || q.k === '[')
        .map((q) => {
          if (!q.before || !q.after || !q.pin || !q.pin0) return `${q.k}: no frame or no pin (${JSON.stringify({ pin0: q.pin0, pin: q.pin })})`
          const dir = q.k === ']' ? 1 : -1
          const t = q.after.t0 + ((q.pin.x - q.after.x0) / q.after.W) * span(q.after)
          const t0 = q.before.t0 + ((q.pin0.x - q.before.x0) / q.before.W) * span(q.before)
          const px = q.after.W / span(q.after)
          const onB = q.starts.some((b) => Math.abs(b - t) * px < 1)
          const m = INSTANT_SAID.exec(q.live)
          const kept = !q.moved && q.pin.x > q.after.x0 && q.pin.x < q.after.x0 + q.after.W
          const centred = Math.abs(span(q.after) - span(q.before)) < 1e-6 && Math.abs(q.pin.x - (q.after.x0 + q.after.W / 2)) < 1
          const bad = [
            dir * (t - t0) > 0 ? null : `the instant went ${dir > 0 ? 'back' : 'on'}`,
            onB ? null : 'the pin on no period start',
            m && m[1] === q.pin.label ? null : `said “${q.live}” with the now label “${q.pin.label}”`,
            q.chip && q.chip.startsWith(`at ${m?.[1] ?? '?'}`) ? null : `the time bar's chip “${q.chip}”`,
            kept || centred ? null : `the window ${q.moved ? 'moved without centring the boundary' : 'kept with the boundary outside it'}`,
          ].filter(Boolean)
          return bad.length ? `${q.k}: ${bad.join('; ')}` : null
        })
      ctx.check(went.every((w) => w === null), `C74: ] and [ set the tab's instant to the next and the last boundary of the deepest row drawn, say it, show it in the time bar, and keep the window or centre the boundary at the same span${went.some(Boolean) ? ` (${went.filter(Boolean).join('; ')})` : ` (${keys.slice(0, 2).map((q) => `${q.k}: “${q.live}”${q.moved ? ', the window followed' : ''}`).join('; ')})`}`)
    }
    // + and = halve the span and − doubles it (ZOOM_FACTOR 2)
    {
      const span = (f) => f.t1 - f.t0
      const went = winSaid.map((q) => {
        if (!q.before || !q.after) return `${q.k}: no frame`
        const r = span(q.after) / span(q.before)
        return Math.abs(r - (q.k === '-' ? 2 : 0.5)) < 1e-6 ? null : `${q.k}: span ×${r.toFixed(4)}`
      })
      ctx.check(winSaid.length === 3 && went.every((w) => w === null), `+ and = halve the span and − doubles it${went.some(Boolean) ? ` (${went.filter(Boolean).join('; ')})` : ''}`)
    }
    // A / ⇧A: the window goes to the next / last all-three span (wrapping) after / before the span that holds the selected
    // PD while the window shows it, else the window's middle (model.ts stackStep), and that span's first PD is selected;
    // the spans read from the whole life, where every one is drawn
    const time = async () => (await registry(ctx, ID))?.frameDefs?.time?.f
    const zoomOut = page.locator(`${CARD} .kcap-btn[aria-label="Zoom out"]`)
    // the focus set once, on the PD row's field where it is drawn: zooming out takes the PD row to its midline (its
    // field goes), and the focus goes to the roving row, never to the page (S18 item 21)
    const pdHit = page.locator(`${SVG} rect.inst-hit[data-hit="row-2"]`)
    if (await pdHit.count()) await pdHit.focus()
    else await focusRow(page)
    const held = []
    for (let i = 0; i < 12 && (await zoomOut.getAttribute('aria-disabled')) !== 'true'; i++) {
      await page.keyboard.press('-')
      await page.waitForTimeout(450)
      await settled(ctx, ID)
      held.push(
        await page.evaluate((s) => {
          const a = document.activeElement
          const on = a?.closest(s) ? (a.getAttribute('data-hit') ?? 'other') : (a?.tagName ?? 'none')
          return { on, pd: !!document.querySelector(`${s} rect.inst-hit[data-hit="row-2"]`) }
        }, SVG),
      )
    }
    ctx.check(
      held.some((h) => !h.pd) && held.every((h) => /^row-[01]$/.test(h.on) || (h.pd && h.on === 'row-2')),
      `zoomed out by − alone, from the PD row's field: the focus stays on a row's field as the PD row goes to its midline (${held.map((h) => `${h.on}${h.pd ? '' : ' (PD on its midline)'}`).join(' → ')})`,
    )
    // the rest of the way to the whole life by the Zoom out cap, so a focus that fell to the page above is reported once
    // there, not again here
    for (let i = 0; i < 12 && (await zoomOut.getAttribute('aria-disabled')) !== 'true'; i++) {
      await zoomOut.focus()
      await page.keyboard.press('Enter')
      await page.waitForTimeout(450)
      await settled(ctx, ID)
    }
    await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 }).catch(() => undefined)
    await settled(ctx, ID)
    const allSpans = await page.evaluate((c) => [...document.querySelectorAll(`${c} svg.inst-svg rect[data-s][data-e]`)].filter((r) => /\bbr-stk(-u)?\b/.test(r.getAttribute('class') ?? '')).map((r) => [Number(r.dataset.s), Number(r.dataset.e)]).sort((a, b) => a[0] - b[0]), CARD)
    const whole = (await zoomOut.getAttribute('aria-disabled')) === 'true'
    // IN-river §6: at the whole life − moves nothing and says why; `[` steps the instant back boundary by boundary to the
    // first mahādaśā's start, where `[` and the Boundary [ cap move nothing and say why (C74); N then puts it back to now
    const live = () => page.evaluate(() => document.querySelector('[role="status"][aria-live="polite"]')?.textContent?.trim() ?? '')
    const noop = []
    {
      const f0 = await frameOf(ctx)
      await focusRow(page)
      await page.keyboard.press('-')
      await page.waitForTimeout(450)
      await settled(ctx, ID)
      const f1 = await frameOf(ctx)
      noop.push({ k: '-', live: await live(), still: !!f0 && !!f1 && Math.abs(f1.t0 - f0.t0) < 1e-6 && Math.abs(f1.t1 - f0.t1) < 1e-6, want: 'No zoom out: the window is the whole life' })
      // the Zoom out cap there: aria-disabled, still operable, and its press says why as − does (review 1 item 23: it had
      // no handler and said nothing); the live region watched over the press (the app clears it and sets it again, so
      // the same words as −'s are this press's only if they come back)
      await page.evaluate(() => {
        const r = document.querySelector('[role="status"][aria-live="polite"]')
        const seen = []
        const mo = new MutationObserver(() => seen.push(r?.textContent?.trim() ?? ''))
        if (r) mo.observe(r, { childList: true, subtree: true, characterData: true })
        window.__riverLive = { seen, stop: () => mo.disconnect() }
      })
      const cap = page.locator(CARD).getByRole('button', { name: 'Zoom out', exact: true })
      const dis = await cap.getAttribute('aria-disabled')
      // pressed from the keyboard, as the Boundary cap below (Playwright's click takes aria-disabled for disabled and waits)
      await cap.focus()
      await page.keyboard.press('Enter')
      await page.waitForTimeout(450)
      await settled(ctx, ID)
      const f2 = await frameOf(ctx)
      const capSaid = await page.evaluate(() => {
        window.__riverLive?.stop()
        const seen = window.__riverLive?.seen ?? []
        return seen.length ? seen[seen.length - 1] : '(nothing said)'
      })
      noop.push({ k: `cap − (aria-disabled ${dis})`, live: capSaid, still: dis === 'true' && !!f0 && !!f2 && Math.abs(f2.t0 - f0.t0) < 1e-6 && Math.abs(f2.t1 - f0.t1) < 1e-6, want: 'No zoom out: the window is the whole life' })
    }
    // each press read once the app's live region has taken its words (state.tsx `announce`: 250 ms debounced, then a frame)
    let back = 0
    for (; back < 150 && (await live()) !== NO_EARLIER; back++) {
      await focusRow(page)
      await page.keyboard.press('[')
      await page.waitForTimeout(450)
    }
    await settled(ctx, ID)
    const atStart = { tf: await frameOf(ctx), pin: await page.evaluate(pinAt, CARD) }
    noop.push({ k: `[ (after ${back - 1} steps back)`, live: await live(), still: back > 1, want: NO_EARLIER })
    {
      await page.locator(`${CARD} [role="group"][aria-label="Boundary"] .kcap-btn[aria-label="Previous boundary at the deepest drawn level"]`).focus()
      await page.keyboard.press('Enter')
      await page.waitForTimeout(450)
      await settled(ctx, ID)
      const f1 = await frameOf(ctx)
      const pin = await page.evaluate(pinAt, CARD)
      const f0 = atStart.tf
      noop.push({ k: 'cap [', live: await live(), still: !!f0 && !!f1 && Math.abs(f1.t0 - f0.t0) < 1e-6 && Math.abs(f1.t1 - f0.t1) < 1e-6 && !!pin && !!atStart.pin && pin.x === atStart.pin.x, want: NO_EARLIER })
    }
    // the pin at the first mahādaśā's start: the drawing's left edge, the window the whole life
    const pinStart = !!atStart.pin && !!atStart.tf && Math.abs(atStart.pin.x - atStart.tf.x0) < 1
    ctx.check(
      whole && pinStart && noop.every((q) => q.still && q.live === q.want),
      `at the whole life − and the Zoom out cap, and at the tree's start [ and the Boundary [ cap, move nothing and say why in the polite live region (${noop.map((q) => `${q.k}: ${q.still ? 'still' : 'moved'}, “${q.live}”`).join('; ')}; the pin ${pinStart ? 'at the first mahādaśā’s start' : `at ${atStart.pin?.x} for the drawing's left edge ${atStart.tf?.x0}`})`,
    )
    await focusRow(page)
    await page.keyboard.press('n')
    await page.waitForTimeout(450)
    await settled(ctx, ID)
    const toNowChip = await page.evaluate(() => document.querySelector('.timebar .inst-instant')?.textContent ?? null)
    const toNowPin = await page.evaluate(pinAt, CARD)
    ctx.check(toNowChip === null && !!toNowPin && toNowPin.label.startsWith('now '), `N puts the tab's instant back to now (the shell's request; Dashas.tsx focusNow): the time bar's chip gone (${toNowChip ?? 'none'}), the pin's label “${toNowPin?.label ?? 'no pin'}”`)
    // the selected PD's start (a period id is `system:MD/AD/PD@start`), null for an MD or an AD
    const pdStart = (id) => {
      const m = /^vimshottari:([^@]+)@([\d.]+)$/.exec(id ?? '')
      return m && m[1].split('/').length === 3 ? Number(m[2]) : null
    }
    const steps = []
    // the keys, then the control row's All three caps by Enter (the pointer's keyboard path, and with D29's single keys
    // off the only one; IN-river §6)
    for (const k of ['a', 'Shift+A', 'a', 'cap ⇧A', 'cap A']) {
      const f0 = await time()
      const at = pdStart((await page.evaluate(readCompanions)).selected)
      const cur = at === null ? undefined : allSpans.find(([s0, e0]) => s0 <= at && at < e0 && e0 > f0.t0 && s0 < f0.t1)
      const from = cur ? cur[0] : (f0.t0 + f0.t1) / 2
      const next = k === 'a' || k === 'cap A'
      const want = next ? (allSpans.find(([sp]) => sp > from + 1e-6) ?? allSpans[0]) : (allSpans.filter(([sp]) => sp < from - 1e-6).pop() ?? allSpans[allSpans.length - 1])
      if (k.startsWith('cap ')) {
        await page.locator(`${CARD} [role="group"][aria-label="All three"] .kcap-btn[aria-label^="${next ? 'Next' : 'Last'} span where all three levels link to "]`).focus()
        await page.keyboard.press('Enter')
      } else {
        await focusRow(page)
        await page.keyboard.press(k)
      }
      await page.waitForTimeout(600)
      await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 }).catch(() => undefined)
      await settled(ctx, ID)
      const f1 = await time()
      const sel = (await page.evaluate(readCompanions)).selected
      const pdAt = await page.evaluate(
        ([c, t, f]) => {
          for (const r of document.querySelectorAll(`${c} svg.inst-svg rect[data-lvl="2"][data-id]`)) {
            const x = Number(r.getAttribute('x'))
            const w = Number(r.getAttribute('width'))
            const a = f.t0 + ((x - f.x0) / f.W) * (f.t1 - f.t0)
            const b = f.t0 + ((x + w - f.x0) / f.W) * (f.t1 - f.t0)
            if (a <= t && t < b) return r.dataset.id
          }
          return null
        },
        [CARD, want ? want[0] + 1e-3 : 0, f1],
      )
      // a key or a cap says the period it reached in the polite live region (the host's rule, Dashas.tsx `focusPeriod`
      // `say`; WCAG 4.1.3: the keyboard stays on the row or the cap)
      const live = await page.evaluate(() => document.querySelector('[role="status"][aria-live="polite"]')?.textContent?.trim() ?? '')
      steps.push({ k, ok: !!want && f1.t0 <= want[0] + 1e-6 && want[1] <= f1.t1 + 1e-6 && pdAt !== null && sel === pdAt, from: cur ? 'span' : 'middle', span: want, sel, pdAt, live })
    }
    ctx.check(
      whole && allSpans.length > 1 && steps.every((q) => q.ok) && steps.slice(1).every((q) => q.from === 'span'),
      `A / ⇧A and the All three caps go to the next / last all-three span and select its first PD, stepping from the span reached (${allSpans.length} spans over the whole life; ${steps.map((q) => `${q.k}: ${q.ok ? `from the ${q.from}, ${q.sel}` : JSON.stringify(q)}`).join('; ')})`,
    )
    const liveBad = steps.filter((q, i) => !/^Pratyantardaśā [^:]+: .+ to .+$/.test(q.live) || (i > 0 && q.sel !== steps[i - 1].sel && q.live === steps[i - 1].live))
    ctx.check(liveBad.length === 0, `A / ⇧A and the All three caps say the PD they reach in the polite live region, each step its own (${steps.map((q) => `${q.k}: “${q.live}”`).join('; ')})`)
    // C44: where no span is in view the pointer reads DA2's own piece of the boundary its span starts at (the engine's
    // dashaBoundaryEnvelope at depth 3 over that instant, through the bridge): `±N d` where both sides round alike to
    // whole days, `−N d / +M d` where they differ; never the rate × U. The window is panned on until the pointer is drawn
    let ptr = null
    for (let i = 0; i < 24 && !ptr; i++) {
      ptr = await page.evaluate((c) => {
        const ts = [...document.querySelectorAll(`${c} svg.inst-svg text[data-ptr]`)]
        if (!ts.length || ts[0].dataset.ptr === '0') return null
        // each run's own words: its text nodes, without the <title> child every run carries (its textContent holds both)
        const own = (t) => [...t.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join('')
        return { dir: Number(ts[0].dataset.ptr), runs: ts.map(own), title: ts[0].querySelector('title')?.textContent ?? ts[0].closest('[title]')?.getAttribute('title') ?? '' }
      }, CARD)
      if (ptr) break
      await panBy(ctx, 0.5)
    }
    const f2 = await time()
    // D29: with single keys on, the pointer and the spoken list name A (⇧A for the last span) as the way there
    const saidOn = (await page.evaluate(readRiver)).spoken.find((l) => l.startsWith('All three levels linked to')) ?? ''
    ctx.check(
      !!ptr && /\(press A(?: with ⇧)?\)$/.test(ptr.title) && /\(press A(?: with Shift)?\)\.$/.test(saidOn),
      `D29, single keys on: the pointer's title ends “${ptr?.title.slice(-24) ?? 'no pointer'}” and the spoken line “${saidOn.slice(-30)}”, both naming A`,
    )
    const ptrSpan = ptr ? (ptr.dir > 0 ? allSpans.find(([sp]) => sp >= f2.t1) : allSpans.filter(([, ep]) => ep <= f2.t0).pop()) ?? null : null
    const piece = ptrSpan
      ? await page.evaluate(
          async ([n, at]) => {
            const api = window.jyotish
            const st = (await api.listCharts()).value.find((c) => c.name === n)
            const file = (await api.loadChart(st.id)).value
            const settings = (await api.getSettings()).value.calc
            const chart = (await api.computeChart({ input: file.input, settings })).value
            const env = (await api.dashaBoundaryEnvelope({ input: file.input, settings, system: 'vimshottari', uncertaintySec: chart.sensitivity.uncertaintySec, depth: 3, startJdUt: at - 1 / 86400, endJdUt: at + 1 / 86400 })).value
            const b = env.boundaries.filter((q) => Math.abs(q.jdUt - at) < 1 / 86400).sort((p, q) => p.level - q.level)[0]
            return b ? b.pieces.find(([lo, hi]) => lo <= 0 && 0 <= hi) ?? null : null
          },
          [REF, ptrSpan[0]],
        )
      : null
    const sides = piece ? [Math.max(0, Math.ceil(-piece[0] - 1e-9)), Math.max(0, Math.ceil(piece[1] - 1e-9))] : null
    const wantFig = sides ? (sides[0] === sides[1] ? `±${sides[0]}\u00a0d` : `−${sides[0]}\u00a0d / +${sides[1]}\u00a0d`) : null
    ctx.check(
      !!ptr && !!wantFig && ptr.runs.some((t) => t === wantFig),
      `C44: the all-three pointer reads DA2's own piece of its span's start boundary, “${wantFig ?? 'no piece'}” (${ptr ? `pointer ${ptr.runs.join(' | ')}` : 'no pointer drawn'}${piece ? `; piece ${piece.map((d) => d.toFixed(3)).join(' to ')} d` : ''})`,
    )
    // N ← → ↑ ↓, the explorer's, and Enter, from the river's row stop: the selection moves and the river follows
    const pathOf = (id) => /^vimshottari:([^@]+)@/.exec(id ?? '')?.[1].split('/') ?? null
    const startOf = (id) => Number(/@([\d.]+)$/.exec(id ?? '')?.[1] ?? NaN)
    /** The Viṃśottarī period drawn on row `lvl` at the view instant (now), or at the window's nearer end (IN-river §6). */
    const atInstant = (lvl) =>
      page.evaluate(
        ([c, l]) => {
          const svg = document.querySelector(`${c} svg.inst-svg`)
          const f = window.__verify?.instruments?.river?.frameDefs?.time?.f
          if (!svg || !f) return null
          const t = Math.min(Math.max(Date.now() / 86400000 + 2440587.5, f.t0), f.t1 - 1e-9)
          for (const r of svg.querySelectorAll(`rect[data-lvl="${l}"][data-id][data-link]:not([data-sys])`)) {
            const x = Number(r.getAttribute('x'))
            const w = Number(r.getAttribute('width'))
            const a = f.t0 + ((x - f.x0) / f.W) * (f.t1 - f.t0)
            const e = f.t0 + ((x + w - f.x0) / f.W) * (f.t1 - f.t0)
            if (a <= t && t < e) return r.dataset.id
          }
          return null
        },
        [CARD, lvl],
      )
    const press = async (k) => {
      await focusRow(page)
      await page.keyboard.press(k)
      await page.waitForTimeout(450)
      await settled(ctx, ID)
      return (await page.evaluate(readCompanions)).selected
    }
    const selN = await press('n')
    const lvlN = (pathOf(selN)?.length ?? 0) - 1
    const nowId = lvlN >= 0 ? await atInstant(lvlN) : null
    ctx.check(selN !== null && lvlN >= 0 && selN === nowId, `N from the river selects the period running now, the one drawn under the now pin (${selN}; drawn at now on row ${lvlN}: ${nowId})`)
    const selR = await press('ArrowRight')
    const selL = await press('ArrowLeft')
    ctx.check(
      selR !== null && selR !== selN && pathOf(selR)?.length === lvlN + 1 && startOf(selR) > startOf(selN) && selL === selN,
      `→ steps to the next period at the level and ← back (${selN} → ${selR} → ${selL})`,
    )
    // Enter on the row stop (the selected level's row) selects that row's period at the view instant, though the row
    // holds a selection (it re-selected the row's own selection)
    const selR2 = await press('ArrowRight')
    const wantEnter = await atInstant(lvlN)
    const selE = await press('Enter')
    ctx.check(selR2 !== wantEnter && wantEnter !== null && selE === wantEnter, `Enter on the row selects its period at the view instant (from ${selR2} to ${selE}; at the instant: ${wantEnter})`)
    // Space does as Enter (keymap river.select `enter space`; IN-river §6), and the row's name says both keys
    const selR3 = await press('ArrowRight')
    const selS = await press('Space')
    const rowName = (await page.locator(`${SVG} rect.inst-hit[data-hit^="row-"][tabindex="0"]`).first().getAttribute('aria-label')) ?? ''
    ctx.check(selR3 !== wantEnter && selS === wantEnter && rowName.endsWith('. Enter or Space selects the period at the view instant'), `Space on the row selects its period at the view instant as Enter does (from ${selR3} to ${selS}; at the instant: ${wantEnter}), and the row's name gives both keys (“${rowName}”)`)
    // ↑ the parent, ↓ a child (from an MD, ↓ first)
    const order = lvlN > 0 ? ['ArrowUp', 'ArrowDown'] : ['ArrowDown', 'ArrowUp']
    const lv = [selE]
    for (const k of order) lv.push(await press(k))
    const ps = lv.map(pathOf)
    const parentOf = (c, p) => !!c && !!p && c.length === p.length + 1 && c.slice(0, -1).join('/') === p.join('/')
    ctx.check(
      lvlN > 0 ? parentOf(ps[0], ps[1]) && parentOf(ps[2], ps[1]) : parentOf(ps[1], ps[0]) && parentOf(ps[1], ps[2]),
      `${lvlN > 0 ? '↑ selects the parent and ↓ a child' : '↓ selects a child and ↑ its parent'} (${lv.join(' → ')})`,
    )
    // ↓ on the PD row (the explorer's level down) selects a sūkṣmadaśā, a level the river does not draw: the PD row stands
    // for it (model.ts `vimRowOf`), so the focus stays on the PD row's field; it moved to the MD row's, which shows no
    // selection (S18 item 21); ↑ goes back to the PD
    {
      const onNow = () => page.evaluate((s) => (document.activeElement?.closest(s) ? (document.activeElement.getAttribute('data-hit') ?? 'other') : (document.activeElement?.tagName ?? 'none')), SVG)
      await page.locator(`${SVG} rect.inst-hit[data-hit="row-2"]`).focus()
      const from = await onNow()
      const pd = (await page.evaluate(readCompanions)).selected
      await page.keyboard.press('ArrowDown')
      await page.waitForTimeout(450)
      await settled(ctx, ID)
      const deep = (await page.evaluate(readCompanions)).selected
      const on = await onNow()
      await page.keyboard.press('ArrowUp')
      await page.waitForTimeout(450)
      await settled(ctx, ID)
      const back = (await page.evaluate(readCompanions)).selected
      ctx.check(
        lvlN === 2 && from === 'row-2' && pathOf(pd)?.length === 3 && pathOf(deep)?.length === 4 && parentOf(pathOf(deep), pathOf(pd)) && on === 'row-2' && back === pd,
        `↓ on the PD row selects a sūkṣmadaśā the river does not draw, and the focus stays on the PD row's field (${from} → ${on}; ${pd} → ${deep} → ${back} by ↑)`,
      )
    }
    // the card's title is a pointer target; its key is Enter on the X picker, which sets the bhāva focus of the X shown
    const insBefore = (await page.evaluate(readCompanions)).focus
    await page.locator(`${CARD} .br-x select`).focus()
    await page.keyboard.press('Enter')
    await settled(ctx, ID)
    const xc = await page.evaluate(readCompanions)
    const xShown = ((await page.evaluate(readRiver)).xLabel.split(' ')[0] ?? '').trim()
    ctx.check(insBefore !== 'Bhāva' && xc.focus === 'Bhāva' && xc.hero === xShown, `Enter on the X picker sets the bhāva focus: the inspector goes from ${insBefore} to ${xc.focus} ${xc.hero} (X ${xShown})`)
    // the X picker: the links change and the bhāva focus is set: the inspector's focus is Bhāva X, X's sign (the card's,
    // = DA1's), for X = 7 and back to 10
    for (const xx of [7, 10]) {
      await page.locator(`${CARD} .br-x select`).selectOption(String(xx))
      // the first frame after the change (IN-river §4; S18 review 2 item 16): the caution bands read neither X nor the
      // reference, so they stand, never `Caution bands: computing`; back at 10, where every series was asked before, the
      // lanes and the bracket stand too (asking what the cache holds sends nothing)
      const atChange = await page.evaluate((c) => ({ pending: [...document.querySelectorAll(`${c} [data-pending]`)].map((e) => e.getAttribute('data-pending')), said: [...document.querySelectorAll(`${c} .inst-spoken li`)].map((l) => l.textContent.trim()) }), CARD)
      const later = atChange.pending.filter((l) => l === 'Caution bands' || (xx === 10 && (/ in gocara$/.test(l) || l === 'Double transit')))
      ctx.check(
        later.length === 0 && !atChange.said.some((l) => l.includes('Caution bands: computing')),
        `X = ${xx}, the first frame after the change: the caution bands${xx === 10 ? ', the gocara lanes and the bracket' : ''} stand, none said computing (pending: ${atChange.pending.join(', ') || 'none'})`,
      )
      await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 }).catch(() => undefined)
      await settled(ctx, ID)
      const rx = await page.evaluate(readRiver)
      const cx = await page.evaluate(readCompanions)
      const eng = await engineFacts(ctx, REF, xx)
      const name = rx.signText.split(' ').slice(1).join(' ')
      ctx.check(
        rx.xLabel.startsWith(`${xx} `) && cx.header === `Link to ${xx}` && rx.legend[2] === `L6/L8/L12 from ${xx}` && rx.signIndex === eng.house.sign && cx.focus === 'Bhāva' && cx.hero === String(xx) && name.length > 0 && cx.heroPos.includes(name),
        `X = ${xx}: the picker, the tree's column and the legend follow, and the bhāva focus is Bhāva ${xx} ${name} (DA1 sign ${eng.house.sign}; inspector ${cx.focus} ${cx.hero} “${cx.heroPos.slice(0, 40)}”)`,
      )
      // S18-A1 at the X the picker set: the one house number allowed after a link verb is this X's (`rules 7`)
      const wx = await words(ctx)
      const bx = wx.filter((w) => bare(xx).test(w))
      ctx.check(wx.length > 50 && bx.length === 0 && bare(xx).test('rules 10') === (xx !== 10) && !bare(xx).test(`rules ${toDeva(xx)}`), `S18-A1 at X = ${xx}: ${wx.length} texts of the card, the tree, the inspector and the spoken list, none with a bare ordinal or 6/8/12 after a graha or a link verb, nor a house number other than ${xx} after one${bx.length ? ` (${bx.slice(0, 3).join(' | ')})` : ''}`)
    }
    await page.locator(`${CARD} .br-x select`).selectOption('7')
    await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 }).catch(() => undefined)
    await settled(ctx, ID)
    // the reference: Candra, then back
    await page.locator(`${CARD}`).getByRole('radiogroup', { name: 'Reference' }).getByRole('radio', { name: 'Candra' }).check()
    // the first frame after it (S18 review 2 item 16): the caution bands read neither X nor the reference, so they stand;
    // the lanes wait for X's sign, which DA1 under Candra gives, and no longer: the Moon is in the Lagna's sign on this
    // chart, so X = 7 is the sign whose GO1 and GO2 the cache holds, and the frame DA1 lands in paints them (GO3 names
    // the reference, so the bracket is asked afresh)
    const atRef = await page.evaluate((c) => [...document.querySelectorAll(`${c} [data-pending]`)].map((e) => e.getAttribute('data-pending')), CARD)
    const atLinks = await page
      .waitForFunction((c) => {
        const p = [...document.querySelectorAll(`${c} [data-pending]`)].map((e) => e.getAttribute('data-pending'))
        return !p.includes('Link bodies') && p
      }, CARD, { timeout: 30_000, polling: 'raf' })
      .then((h) => h.jsonValue())
      .catch(() => null)
    ctx.check(
      !atRef.includes('Caution bands') && atLinks !== null && !atLinks.some((l) => / in gocara$/.test(l)),
      `Ref Candra: the caution bands stand in the first frame after the change (pending: ${atRef.join(', ') || 'none'}), and the gocara lanes in the frame DA1 lands in (pending: ${atLinks ? atLinks.join(', ') || 'none' : 'DA1 never landed'})`,
    )
    await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 }).catch(() => undefined)
    await settled(ctx, ID)
    const moon = await page.evaluate(readRiver)
    ctx.check(moon.spoken[0]?.includes('from Candra'), `Ref Candra: the summary counts from Candra (${moon.spoken[0]?.slice(0, 60)})`)
    // from Candra the focus is X's sign counted from the Moon (the Candra lagna chart's house), never the Lagna's bhāva
    await page.locator(`${CARD} .br-x select`).selectOption('10')
    await settled(ctx, ID)
    const mx = await page.evaluate(readRiver)
    const mc = await page.evaluate(readCompanions)
    const mname = mx.signText.split(' ').slice(1).join(' ')
    const mbody = ((await page.locator('aside.inspector .ins-body').textContent()) ?? '').replace(/\s+/g, ' ')
    ctx.check(mc.focus === 'Rāśi' && mname.length > 0 && mbody.includes(mname) && /from the Moon/.test(mbody), `Ref Candra, X = 10: the focus is the Rāśi ${mname}, counted from the Moon (${mc.focus}; ${mbody.slice(0, 80)})`)
    // R-Q: each value the river keeps per tab set away from its default (Ref Candra, X = 7, the window zoomed in twice and
    // panned half its span on), read back after a view switch and after a tab switch; another tab's river shows its own
    // (the defaults: Lagna, 10, its running MD)
    await page.locator(`${CARD} .br-x select`).selectOption('7')
    for (let i = 0; i < 2; i++) {
      await page.locator(CARD).getByRole('button', { name: 'Zoom in', exact: true }).click()
      await page.waitForTimeout(450)
      await landed(ctx)
    }
    await panBy(ctx, 0.5)
    const kept = async () => ({
      seg: await page.locator('.viewbar .dx-vb:visible').getByRole('radiogroup', { name: 'Lanes' }).getByRole('radio', { name: 'Bhāva', exact: true }).isChecked(),
      moon: await page.locator(CARD).getByRole('radiogroup', { name: 'Reference' }).getByRole('radio', { name: 'Candra' }).isChecked(),
      x: (await page.evaluate(readRiver)).xLabel,
      tf: await frameOf(ctx),
    })
    const same = (a, b) => a.seg === b.seg && a.moon === b.moon && a.x === b.x && !!a.tf && !!b.tf && Math.abs(a.tf.t0 - b.tf.t0) < 1e-6 && Math.abs(a.tf.t1 - b.tf.t1) < 1e-6
    const told = (k) => `${k.seg ? 'Bhāva' : 'not Bhāva'}, ${k.moon ? 'Candra' : 'Lagna'}, X ${k.x.split(' ')[0]}, window ${k.tf ? `${k.tf.t0.toFixed(3)} to ${k.tf.t1.toFixed(3)}` : 'none'}`
    const set = await kept()
    await ctx.openTab('Overview')
    await ctx.openTab('Daśās')
    await page.locator(`${VIEW} ${CARD}`).waitFor()
    await landed(ctx)
    const afterView = await kept()
    // the reference on a chart whose Moon is not in the Lagna's sign (the reference chart has both in Karka, where a
    // swapped reference would pass): X = 10 is DA1's sign from each reference, the focus its Rāśi from the Moon or its Bhāva
    // each tab's segment read before anything turns Bhāva on (`toRiver` checks the radio): a new tab opens on Periods
    // (R11), and the reference tab, reached by its tab alone, is still on Bhāva
    const segNow = () => page.locator('.viewbar .dx-vb:visible').getByRole('radiogroup', { name: 'Lanes' }).getByRole('radio', { name: 'Bhāva', exact: true }).isChecked()
    await newChart(ctx, DELHI_CHART)
    await ctx.openTab('Daśās')
    const otherSeg = await segNow()
    await toRiver(ctx, null)
    const other = await kept()
    await page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: new RegExp(REF) }).first().click()
    await page.locator('.chart-header .chart-name', { hasText: REF }).waitFor()
    await ctx.openTab('Daśās')
    const refSeg = await segNow()
    await toRiver(ctx, REF)
    await landed(ctx)
    const afterTab = { ...(await kept()), seg: refSeg }
    ctx.check(
      set.seg && set.moon && set.x.startsWith('7 ') && same(set, afterView) && same(set, afterTab) && !otherSeg && !other.moon && other.x.startsWith('10 ') && !same(set, other),
      `R-Q: the segment, Ref, X and the window kept per tab (set: ${told(set)}; after a view switch: ${told(afterView)}; after a tab switch, read before anything checks the radio: ${told(afterTab)}; ${DELHI} opens on ${otherSeg ? 'Bhāva' : 'Periods'}, then its own: ${told(other)})`,
    )
    await page.locator(CARD).getByRole('radiogroup', { name: 'Reference' }).getByRole('radio', { name: 'Lagna' }).check()
    await page.locator(`${CARD} .br-x select`).selectOption('10')
    await settled(ctx, ID)
    await toRiver(ctx, DELHI)
    const signFrom = (reference) =>
      page.evaluate(
        async ([n, r]) => {
          const api = window.jyotish
          const s = (await api.listCharts()).value.find((c) => c.name === n)
          const file = (await api.loadChart(s.id)).value
          const settings = (await api.getSettings()).value.calc
          return (await api.bhavaLinks({ input: file.input, settings, reference: r })).value.houses[9].sign
        },
        [DELHI, reference],
      )
    const focusAt = async (ref) => {
      await page.locator(CARD).getByRole('radiogroup', { name: 'Reference' }).getByRole('radio', { name: ref }).check()
      await page.locator(`${CARD} .br-x select`).selectOption('10')
      await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 }).catch(() => undefined)
      await settled(ctx, ID)
      const rx = await page.evaluate(readRiver)
      const cx = await page.evaluate(readCompanions)
      const body = ((await page.locator('aside.inspector .ins-body').textContent()) ?? '').replace(/\s+/g, ' ')
      return { sign: rx.signIndex, name: rx.signText.split(' ').slice(1).join(' '), focus: cx.focus, pos: cx.heroPos, body, said: rx.spoken[0] ?? '' }
    }
    const dm = await focusAt('Candra')
    const dl = await focusAt('Lagna')
    const [em, el] = [await signFrom('moon'), await signFrom('lagna')]
    ctx.check(
      em !== el && dm.sign === em && dl.sign === el && dm.focus === 'Rāśi' && dm.name.length > 0 && dm.body.includes(dm.name) && /from the Moon/.test(dm.body) && dm.said.includes('from Candra') && dl.focus === 'Bhāva' && dl.pos.includes(dl.name) && dm.name !== dl.name,
      `Ref on ${DELHI}, X = 10: Candra reads sign ${dm.sign} (DA1 ${em}), the Rāśi ${dm.name} from the Moon; Lagna reads sign ${dl.sign} (DA1 ${el}), Bhāva 10 ${dl.name} (“${dl.pos.slice(0, 40)}”)`,
    )
  })

  await ctx.step('Bhāva River: T-AUDIT, Copy as text, T-IDLE, T-PERF and the cold view switch (R-R named exceptions)', async () => {
    await toRiver(ctx, REF)
    // the river as it opens: step two left an AD's window; back to the running MD fitted (IN-river §4)
    const dw = await toDefaultWindow(ctx)
    ctx.check(dw.ok, `the river back at its default window, ${dw.md ?? 'the running MD'} fitted with 2 % each side (${dw.f ? `${((dw.f.t1 - dw.f.t0) / 365.25).toFixed(2)} y` : dw.why})`)
    const audit = { away: () => ctx.openTab('Overview'), back: () => toRiver(ctx, null), keys: ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'], noProbe: 'the river has no probe: its rows are its targets and the window moves by its keys' }
    await auditInstrument(ctx, ID, audit)
    await focusRow(page)
    // the kit's check waits for the Copy button back at rest (`pressCopy`), so the idle watch sees the card at rest
    await copyEqualsSpoken(ctx, ID)
    await idle(ctx, ID)
    const e = await registry(ctx, ID)
    ctx.check(e.nodes <= 1500, `the river has ${e.nodes} nodes at its default zoom, every layer landed (≤ 1,500, INSTRUMENTS-PORT §6.10)`)
    // §6.10's budget is set at the 120-year zoom: the whole life, the layers landed
    const zoomOut = page.locator(CARD).getByRole('button', { name: 'Zoom out', exact: true })
    for (let i = 0; i < 12 && (await zoomOut.getAttribute('aria-disabled')) !== 'true'; i++) {
      await zoomOut.click()
      await page.waitForTimeout(450)
      await landed(ctx)
    }
    const whole = await frameOf(ctx)
    const e120 = await registry(ctx, ID)
    const bands120 = await page.locator(`${SVG} :is(rect.br-cau-w[data-band], text[data-gpm])`).count()
    ctx.check(
      !!whole && whole.t1 - whole.t0 > 119 * 365.25 && bands120 > 0 && e120.nodes <= 1500,
      `the river has ${e120.nodes} nodes at the 120-year zoom (${whole ? ((whole.t1 - whole.t0) / 365.25).toFixed(1) : '?'} y), the caution bands landed (${bands120} washes and row notes) (≤ 1,500, INSTRUMENTS-PORT §6.10)`,
    )
    // an instant scrub where the most is drawn: one + from the whole life, `]` and `[` in turn (each moves the tab's
    // instant, C74; the window only where the instant leaves it), 120 presses, the median of 3 runs' p95
    await page.locator(CARD).getByRole('button', { name: 'Zoom in', exact: true }).click()
    await page.waitForTimeout(450)
    await landed(ctx)
    const wide = await frameOf(ctx)
    const wideRuns = []
    for (let run = 0; run < 3; run++) {
      await focusRow(page)
      const count0 = (await registry(ctx, ID)).frameCount
      for (let i = 0; i < 120; i++) await page.keyboard.press(i % 2 ? '[' : ']')
      await settled(ctx, ID)
      const { sample } = framesSince(await registry(ctx, ID), count0)
      if (sample?.length) wideRuns.push({ n: sample.length, p: p95(sample) })
    }
    const wideP = wideRuns.length === 3 ? [...wideRuns.map((q) => q.p)].sort((a, b) => a - b)[1] : null
    ctx.check(
      wideP !== null && wideP <= PERF_BUDGET.frameMs,
      `an instant scrub at ${wide ? ((wide.t1 - wide.t0) / 365.25).toFixed(1) : '?'} y (one + from the whole life; \`]\` and \`[\` in turn): ${wideRuns.map((q) => `${q.n} frames`).join(', ')}; the p95 (the median of 3 runs) ${wideP === null ? 'not read' : `${wideP.toFixed(2)} ms`} (≤ ${PERF_BUDGET.frameMs})`,
    )
    // first paint and the scrub (`]`, 120 presses) from the default window, then the view switch there
    const dw2 = await toDefaultWindow(ctx)
    ctx.check(dw2.ok, `T-PERF from the default window (${dw2.md ?? dw2.why})`)
    await perf(ctx, ID, perfOpts(ctx))
    // the window moving, rows off (review 1 item 16)
    const dw3 = await toDefaultWindow(ctx)
    ctx.check(dw3.ok, `the window scrub from the default window (${dw3.md ?? dw3.why})`)
    await windowScrub(ctx, 'rows off')
    // the view switch from a fresh tab, at its default window (C59)
    await riverSwitch(ctx)
    await toRiver(ctx, null)
  })

  await ctx.step('Bhāva River: D29: with single-key shortcuts off, [ ] + = − A ⇧A do nothing on a row, the arrows and the caps still act', async () => {
    await toRiver(ctx, REF)
    await ctx.palette('single-key', 'Turn off single-key shortcuts')
    try {
      await toRiver(ctx, null)
      // the caps keep their glyphs (they are the buttons) and announce no shortcut while the keys are off
      const caps = await page.locator(`${CARD} .br-keys button[aria-keyshortcuts]`).count()
      await focusRow(page)
      const chip = () => page.evaluate(() => document.querySelector('.timebar .inst-instant')?.textContent?.replace(/\s+/g, ' ').trim() ?? null)
      const before = { tf: await frameOf(ctx), sel: await selectedRow(ctx), chip: await chip() }
      for (const k of [']', '[', '+', '=', '-', 'a', 'Shift+A']) {
        await page.keyboard.press(k)
        await page.waitForTimeout(150)
      }
      await page.waitForTimeout(450)
      await settled(ctx, ID)
      const after = { tf: await frameOf(ctx), sel: await selectedRow(ctx), chip: await chip() }
      const still = !!before.tf && !!after.tf && after.tf.t0 === before.tf.t0 && after.tf.t1 === before.tf.t1 && after.sel === before.sel && before.chip === null && after.chip === null
      ctx.check(still && caps === 0, `D29: with single-key shortcuts off, ] [ + = − A ⇧A on a row leave the window, the selection and the tab's instant as they were (${still ? 'unchanged' : `${JSON.stringify(before)} then ${JSON.stringify(after)}`}), and the caps announce no shortcut (aria-keyshortcuts on ${caps})`)
      // the Daśā view's arrows are not D29's (plain letters and digits only, plan-final.md): from the MD row, Enter
      // selects its period, → and ← its next sibling and back, ↓ its running or first AD and ↑ the MD again
      const md = page.locator(`${SVG} rect.inst-hit[data-hit="row-0"]`)
      const press = async (k) => {
        await md.focus()
        await page.keyboard.press(k)
        await page.waitForTimeout(300)
        await settled(ctx, ID)
        return selectedRow(ctx)
      }
      const walk = []
      for (const k of ['Enter', 'ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) walk.push(await press(k))
      const [s0, s1, s2, s3, s4] = walk
      ctx.check(
        s0 !== null && s1 !== null && s1 !== s0 && s2 === s0 && s3 !== null && s3 !== s0 && s4 === s0,
        `D29: with single-key shortcuts off the Daśā view's arrows still act: Enter, →, ←, ↓, ↑ from the MD row select ${walk.map((w) => w ?? 'none').join(', ')}`,
      )
      // the caps: Boundary, Zoom and All three act by click
      const click = async (name) => {
        await page.locator(CARD).getByRole('button', { name, exact: true }).click()
        await page.waitForTimeout(450)
        await landed(ctx)
        return { tf: await frameOf(ctx), sel: await selectedRow(ctx), chip: await chip() }
      }
      const next = await click('Next boundary at the deepest drawn level')
      const zin = await click('Zoom in')
      const allName = await page.locator(CARD).getByRole('button', { name: /^Next span where all three levels link to / }).getAttribute('aria-label')
      const all3 = allName ? await click(allName) : null
      const span = (f) => (f ? f.t1 - f.t0 : NaN)
      ctx.check(
        next.chip !== null && span(zin.tf) < span(next.tf) && !!all3 && all3.sel !== null && all3.sel !== zin.sel,
        `D29: the caps still act with single keys off: Boundary ] sets the tab's instant (the time bar's chip “${next.chip ?? 'none'}”), Zoom + narrows the window (${(span(next.tf) / 365.25).toFixed(2)} y to ${(span(zin.tf) / 365.25).toFixed(2)} y), All three A selects a span's PD (${all3?.sel ?? 'none'})`,
      )
      // the Daśā view's Now button puts the instant back to now as it selects the running period (Dashas.tsx focusNow)
      await page.locator('.dx-vb .dx-now:visible').click()
      await page.waitForTimeout(450)
      await settled(ctx, ID)
      const nowChip = await chip()
      ctx.check(nowChip === null, `the Daśā view's Now button puts the tab's instant back to now (the time bar's chip ${nowChip === null ? 'gone' : `“${nowChip}”`})`)
      // the way to the next span is said as the keys stand: the cap's button, never `press A`, in the pointer's title and
      // in the spoken list (the window panned on until no span is in view and the pointer is drawn)
      let off = null
      for (let i = 0; i < 24 && !off; i++) {
        off = await page.evaluate((c) => {
          const t = document.querySelector(`${c} svg.inst-svg text[data-ptr]`)
          if (!t || t.dataset.ptr === '0') return null
          const hit = document.querySelector(`${c} svg.inst-svg [data-hit="stk-ptr"]`)
          const said = [...document.querySelectorAll(`${c} .inst-spoken li`)].map((l) => l.textContent.trim()).find((l) => l.startsWith('All three levels linked to')) ?? ''
          return { title: t.querySelector('title')?.textContent ?? '', hit: hit?.getAttribute('aria-label') ?? '', said }
        }, CARD)
        if (!off) await panBy(ctx, 0.5)
      }
      const capWay = /\(the (?:Next|Last) span button under All three\)/
      ctx.check(
        !!off && capWay.test(off.title) && capWay.test(off.hit) && capWay.test(off.said) && ![off.title, off.hit, off.said].some((t) => /press A/.test(t)),
        `D29, single keys off: the pointer's title, its target's name and the spoken line name the All three cap's button, not A (${off ? `“${off.title.slice(-44)}”; “${off.said.slice(-44)}”` : 'no pointer drawn'})`,
      )
    } finally {
      await ctx.palette('single-key', 'Turn on single-key shortcuts')
    }
    const dw = await toDefaultWindow(ctx)
    ctx.check(dw.ok, `the river back at its default window after the D29 step (${dw.md ?? dw.why})`)
  })

  await ctx.step('Bhāva River: the 2A-4 layers: the PD row from DA3, the caution bands = DA2, the opt-in rows kept per tab (IN-river §11)', async () => {
    await ctx.setWindow(1440, 900)
    await ctx.setTheme('parchment-light')
    await toRiver(ctx, REF)
    // what the drawing holds: the window, the Viṃśottarī segments, the washes and row notes
    const drawn = () =>
      page.evaluate(() => {
        const card = document.querySelector('[data-inst="river"]')
        const svg = card?.querySelector('svg.inst-svg')
        const tf = window.__verify?.instruments?.river?.frameDefs?.time?.f ?? null
        const segs = [...(svg?.querySelectorAll('rect[data-id][data-lvl][data-link]') ?? [])].map((r) => ({ id: r.dataset.id, lvl: Number(r.dataset.lvl), sys: r.dataset.sys ?? 'vimshottari', link: r.dataset.link, key: r.dataset.key, x: Number(r.getAttribute('x')), y: Number(r.getAttribute('y')) }))
        // a band's washes (the ±U key's swatch, C73, carries no band)
        const washes = [...(svg?.querySelectorAll('rect.br-cau-w[data-band]') ?? [])].map((r) => ({ band: r.dataset.band, a: Number(r.dataset.a), b: Number(r.dataset.b) }))
        const rowNotes = [...(svg?.querySelectorAll('text[data-gpm]') ?? [])].map((t) => t.dataset.gpm)
        const mids = [...(svg?.querySelectorAll('text.inst-mid-t') ?? [])].length
        const body = card?.querySelector('.br-body')?.getBoundingClientRect()
        const river = card?.querySelector('.br-river')
        const ctl = card?.querySelector('.br-ctl')?.getBoundingClientRect()
        const pressed = Object.fromEntries([...(card?.querySelectorAll('[role="group"][aria-label="Rows"] button') ?? [])].map((b) => [b.textContent.trim(), b.getAttribute('aria-pressed')]))
        const sticky = card?.querySelector('.br-axis-sticky')?.getBoundingClientRect()
        const stuck = [...(card?.querySelectorAll('svg.br-axis-svg text') ?? [])].map((t) => t.textContent)
        const axisTexts = new Set([...(svg?.querySelectorAll('text') ?? [])].map((t) => t.textContent))
        return {
          tf,
          segs,
          washes,
          rowNotes,
          mids,
          svgW: Number(svg?.getAttribute('width') ?? NaN),
          rule: card?.querySelector('.inst-rule .inst-rl-what > [aria-hidden="true"]')?.textContent ?? '',
          axis: sticky && river ? { dy: sticky.top - river.getBoundingClientRect().top, n: stuck.length, foreign: stuck.filter((t) => !axisTexts.has(t)) } : null,
          scrollTop: river?.scrollTop ?? 0,
          viewFits: (() => {
            const ws = document.querySelector('.workspace')
            return !!ws && ws.scrollHeight <= ws.clientHeight + 1
          })(),
          svgH: Number(svg?.getAttribute('height') ?? NaN),
          bodyH: body?.height ?? NaN,
          riverH: river?.clientHeight ?? NaN,
          scroll: !!river?.classList.contains('scroll'),
          ctlAbove: !!(ctl && river && ctl.bottom <= river.getBoundingClientRect().top + 0.5),
          pressed,
          cara: [...(card?.querySelectorAll('.inst-tag-convention') ?? [])].map((t) => t.textContent.trim()),
          names: [...(svg?.querySelectorAll('text[data-opt]') ?? [])].map((t) => t.dataset.opt),
        }
      })
    // IN-river §1: the rule line sets its source once at every width, rows off here and on below (a short `what` that
    // held the source set it twice on rung 2, so the line fell to the rung without it at 1280)
    const ruleSeen = []
    const ruleBad = []
    const ruleAt = async (where) => {
      const rule = await ruleLine(ctx)
      ruleSeen.push(`${where}: “${rule}”`)
      if (sourceCount(rule) !== 1) ruleBad.push(`${where}: the source ${sourceCount(rule)} times`)
    }
    await ruleAt('1440, rows off')
    await ctx.setWindow(1280, 900)
    await settled(ctx, ID)
    await ruleAt('1280, rows off')
    await ctx.setWindow(1440, 900)
    await settled(ctx, ID)
    // the window the earlier steps left (the running MD fitted), zoomed out to at least 5,000 days (many PDs, ADs and MD
    // boundaries in view)
    for (let i = 0; i < 8; i++) {
      const f = (await drawn()).tf
      if (!f || f.t1 - f.t0 >= 5000) break
      await page.locator(CARD).getByRole('button', { name: 'Zoom out', exact: true }).click()
      await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 })
      await settled(ctx, ID)
    }
    const d = await drawn()
    // the engine: the tree, DA2 over the view with one more span each side, and each AD's PDs by the shipped expandDasha
    const eng = await page.evaluate(
      async ([n, t0, t1]) => {
        const api = window.jyotish
        const s = (await api.listCharts()).value.find((c) => c.name === n)
        const file = (await api.loadChart(s.id)).value
        const settings = (await api.getSettings()).value.calc
        const chart = (await api.computeChart({ input: file.input, settings })).value
        const U = chart.sensitivity?.uncertaintySec ?? 0
        const span = t1 - t0
        const env = (await api.dashaBoundaryEnvelope({ input: file.input, settings, system: 'vimshottari', uncertaintySec: U, depth: 3, startJdUt: Math.max(chart.dashas.vimshottari.periods[0].startJdUt, t0 - span), endJdUt: t1 + span })).value
        const id = (p) => `${p.system}:${p.path.join('/')}@${p.startJdUt}`
        const ads = []
        for (const m of chart.dashas.vimshottari.periods) for (const a of m.children ?? []) if (a.startJdUt < t1 && a.endJdUt > t0 && a.endJdUt > a.startJdUt) ads.push(a)
        const { lat, lon, elevation } = file.input.place
        const pds = []
        for (const a of ads) {
          const kids = (await api.expandDasha({ parent: a, depth: 1, jdBirthUt: chart.time.jdUt, settings, geo: { lat, lon, elevation: elevation ?? 0 } })).value
          for (const p of kids) if (p.startJdUt < t1 && p.endJdUt > t0 && p.endJdUt > p.startJdUt) pds.push(id(p))
        }
        const opt = {}
        for (const sys of ['yogini', 'ashtottari', 'chara']) {
          const rows = [[], []]
          for (const m of chart.dashas[sys].periods) {
            if (m.endJdUt > m.startJdUt && m.startJdUt < t1 && m.endJdUt > t0) rows[0].push({ id: id(m), planet: m.planet ?? null, key: m.key, e: m.endJdUt })
            for (const a of m.children ?? []) if (a.endJdUt > a.startJdUt && a.startJdUt < t1 && a.endJdUt > t0) rows[1].push({ id: id(a), planet: a.planet ?? null, key: a.key, e: a.endJdUt })
          }
          opt[sys] = rows
        }
        const links = (await api.bhavaLinks({ input: file.input, settings, reference: 'lagna' })).value
        return { U, birth: chart.dashas.vimshottari.jdBirthUt, env: env.boundaries.map((b) => ({ level: b.level, jd: b.jdUt, pieces: b.pieces })), pds, opt, links: links.houses }
      },
      [REF, d.tf.t0, d.tf.t1],
    )
    // DA3: the PD row is the engine's PDs of every AD in view (the per-parent calls the tree makes), one for one
    const pdDrawn = d.segs.filter((q) => q.sys === 'vimshottari' && q.lvl === 2).map((q) => q.id)
    const pdMissing = eng.pds.filter((i) => !pdDrawn.includes(i))
    const pdExtra = pdDrawn.filter((i) => !eng.pds.includes(i))
    ctx.check(pdDrawn.length > 9 && pdMissing.length === 0 && pdExtra.length === 0, `DA3: over ${((d.tf.t1 - d.tf.t0) / 365.25).toFixed(1)} y the PD row draws the ${eng.pds.length} PDs expandDasha gives for the ADs in view, ids equal (${pdDrawn.length} drawn${pdMissing.length ? `; missing ${pdMissing.slice(0, 2).join(', ')}` : ''}${pdExtra.length ? `; extra ${pdExtra.slice(0, 2).join(', ')}` : ''})`)
    // DA2: per row drawn, the washes are the union of the engine's pieces from birth in view, each end within 1 s; a
    // row in row mode draws none and carries its ± note
    const from = Math.max(d.tf.t0, eng.birth)
    const bandBad = []
    let ends = 0
    for (let lvl = 0; lvl < 3; lvl++) {
      if (!d.segs.some((q) => q.sys === 'vimshottari' && q.lvl === lvl)) continue
      ends += Math.max(0, washCheck(d, `key-${lvl}`, unionOf(eng.env, lvl + 1, from, d.tf.t1), bandBad))
    }
    ctx.check(eng.U > 0 && ends > 2 && bandBad.length === 0, `DA2 (U ${eng.U} s): every wash is a union of the engine's pieces from birth, ${ends} ends within 1 s; rows in row mode ${JSON.stringify(d.rowNotes)}${bandBad.length ? ` (${bandBad.slice(0, 3).join('; ')})` : ''}`)
    // the opt-in rows: each toggle adds its block with the engine's periods in view, their links DA1's on her graha /
    // the lord / the sign's lord and occupants; the three together scroll under the control row past a 483 px body
    const group = page.locator(`${CARD} [role="group"][aria-label="Rows"]`)
    const house = eng.links[9]
    const tierOf = (g) => {
      const lk = house.lords[g]
      return lk && (lk.rules || lk.occupies || lk.nodeWithLord) ? 'solid' : lk && (lk.aspects || lk.conjunctLx || lk.aspectsLx) ? 'tint' : 'none'
    }
    const rank = { solid: 2, tint: 1, none: 0 }
    const optBad = []
    // IN-river §11.3 Height: a row toggled never moves the drawing's x (the scroll gutter is kept, the body's room capped)
    const wBad = []
    for (const [name, sys] of OPT) {
      await group.getByRole('button', { name, exact: true }).click()
      await page.waitForFunction(([c, s]) => document.querySelector(`${c} svg.inst-svg rect[data-sys="${s}"]`) && !document.querySelector(`${c} [data-pending]`), [CARD, sys], { timeout: 30_000 })
      await settled(ctx, ID)
      const r = await drawn()
      for (const m of moved(d, r)) wBad.push(`1440 +${name}: ${m}`)
      if (r.pressed[name] !== 'true') optBad.push(`${name} not pressed`)
      for (const lvl of [0, 1]) {
        const segs = r.segs.filter((q) => q.sys === sys && q.lvl === lvl)
        const want = eng.opt[sys][lvl]
        if (!segs.length && !r.mids) optBad.push(`${sys} ${lvl}: no segment and no midline`)
        if (segs.length && segs.length !== want.length) optBad.push(`${sys} ${lvl}: ${segs.length} drawn, ${want.length} in the tree`)
        for (const q of segs) {
          const p = want.find((w) => w.id === q.id)
          if (!p) {
            optBad.push(`${sys} ${q.id} not in the tree`)
            continue
          }
          if (p.e <= eng.birth) continue
          const t =
            sys === 'chara'
              ? (() => {
                  const row = eng.links.find((h) => h.sign === p.key)
                  const gs = row ? [row.lord, ...row.occupants] : []
                  return gs.map(tierOf).reduce((a, b) => (rank[b] > rank[a] ? b : a), 'none')
                })()
              : tierOf(sys === 'yogini' ? p.planet : p.key)
          if (q.link !== t) optBad.push(`${sys} ${q.id}: drawn ${q.link}, DA1 ${t}`)
        }
      }
    }
    const all = await drawn()
    ctx.check(optBad.length === 0 && all.names.join() === 'yogini,ashtottari,chara', `the opt-in rows: Yoginī, Aṣṭottarī and Cara blocks in that order, each row the tree's periods in view, each link DA1's (her graha; the lord; Cara the sign's lord and occupants)${optBad.length ? ` (${optBad.slice(0, 4).join('; ')})` : ''}`)
    ctx.check(
      all.svgH === 521 && all.scroll && all.bodyH <= 483.5 && all.bodyH >= 301 - 0.5 && Math.abs(all.riverH - (all.bodyH - 32)) < 0.5 && all.ctlAbove && all.viewFits,
      `three blocks: the drawing 521 px (269 + the section's 6 + 3 × 82) scrolls under the control row in a body of at most 483 px and at least the base drawing's 301 that leaves the view unscrolled (svg ${all.svgH}, body ${all.bodyH}, river ${all.riverH}, scroll ${all.scroll}, controls above ${all.ctlAbove}, view fits ${all.viewFits})`,
    )
    ctx.check(all.cara.length === 1 && /^Cara (by lord and occupants|: lord, occupants)$/.test(all.cara[0]) && d.cara.length === 0, `the rule line tags Cara by lord and occupants (a convention) while its row is shown, and not before (${JSON.stringify(all.cara)})`)
    // ruling C45: an opt-in row's periods are selectable as the main rows' are (a drawn period never leads nowhere). A
    // click selects the period under the pointer, unsaid (the inspector shows it): the wash falls on its row, the
    // period inspector's Link rows read it (MD, and AD under it, each with her graha's link), and the Viṃśottarī tree
    // holds no row of it. On the row ← → step its system's periods, Enter selects its period at the view instant and ↑
    // goes to the row above, each said in the polite live region, the keyboard following the selection's row.
    {
      const optSel = () =>
        page.evaluate((c) => {
          const svg = document.querySelector(`${c} svg.inst-svg`)
          const wash = svg?.querySelector('rect.br-sel-w')
          const at = (e, a) => Number(e.getAttribute(a))
          const seg = wash ? [...svg.querySelectorAll('rect[data-id][data-link][data-lvl]')].find((r) => Math.abs(at(r, 'y') - at(wash, 'y')) < 0.01 && Math.abs(at(r, 'x') - at(wash, 'x')) < 0.01) : null
          const ins = document.querySelector('aside.inspector [data-sec="river-link"]')
          const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
          return {
            id: seg?.dataset.id ?? null,
            sys: seg?.dataset.sys ?? null,
            lvl: seg ? Number(seg.dataset.lvl) : null,
            ins: ins ? [...ins.querySelectorAll('dd')].map((d) => ({ dt: d.previousElementSibling?.textContent.trim() ?? '', link: d.dataset.link ?? null, title: d.querySelector('[title]')?.getAttribute('title') ?? '' })) : null,
            live: document.querySelector('[role="status"][aria-live="polite"]')?.textContent?.trim() ?? '',
            hit: document.activeElement?.getAttribute('data-hit') ?? null,
            tree: panel?.querySelector('table.dasha-tree tbody tr[aria-selected="true"]')?.dataset.id ?? null,
          }
        }, CARD)
      const target = await page.evaluate((c) => {
        const svg = document.querySelector(`${c} svg.inst-svg`)
        const segs = [...svg.querySelectorAll('rect[data-sys="yogini"][data-id][data-link]')].filter((r) => r.dataset.link !== 'before' && r.dataset.link !== 'pending')
        const lvl = segs.some((r) => r.dataset.lvl === '1') ? 1 : 0
        const pick = segs.filter((r) => Number(r.dataset.lvl) === lvl).sort((a, b) => Number(b.getAttribute('width')) - Number(a.getAttribute('width')))[0]
        const hit = svg.querySelector(`rect.inst-hit[data-hit="row-yogini-${lvl}"]`)
        if (!pick || !hit) return null
        const p = pick.getBoundingClientRect()
        const h = hit.getBoundingClientRect()
        return { id: pick.dataset.id, lvl, dx: p.left + p.width / 2 - h.left, dy: h.height / 2 }
      }, CARD)
      const steps = []
      const step = async (k, act) => {
        await act()
        await page.waitForTimeout(600)
        await settled(ctx, ID)
        steps.push({ k, ...(await optSel()) })
        return steps[steps.length - 1]
      }
      if (target) {
        const hitLoc = page.locator(`${SVG} rect.inst-hit[data-hit="row-yogini-${target.lvl}"]`)
        const live0 = (await optSel()).live
        await hitLoc.scrollIntoViewIfNeeded()
        const bb = await hitLoc.boundingBox()
        const click = await step('click', () => page.mouse.click(bb.x + target.dx, bb.y + target.dy))
        await hitLoc.focus()
        const right = await step('ArrowRight', () => page.keyboard.press('ArrowRight'))
        const left = await step('ArrowLeft', () => page.keyboard.press('ArrowLeft'))
        const enter = await step('Enter', () => page.keyboard.press('Enter'))
        const up = await step('ArrowUp', () => page.keyboard.press('ArrowUp'))
        const startOf = (id) => Number(/@([\d.]+)$/.exec(id ?? '')?.[1] ?? NaN)
        const pathOf = (id) => /^[a-z]+:([^@]+)@/.exec(id ?? '')?.[1] ?? null
        const said = /^(Mahādaśā|Antardaśā) [^:]+: .+ to .+$/
        const bad = []
        if (click.id !== target.id || click.sys !== 'yogini' || click.lvl !== target.lvl) bad.push(`the click selected ${click.id} (${click.sys} ${click.lvl}), not ${target.id}`)
        if (click.live !== live0) bad.push(`the click was said (“${click.live}”)`)
        if (click.tree !== null) bad.push(`the Viṃśottarī tree selects ${click.tree}`)
        if (!click.ins || click.ins.length !== target.lvl + 1 || !click.ins.every((r, i) => r.dt.startsWith(['MD ', 'AD '][i]) && r.link !== null && r.title.includes('her graha'))) bad.push(`the inspector's Link rows ${JSON.stringify(click.ins)}`)
        if (!(right.sys === 'yogini' && right.lvl === target.lvl && startOf(right.id) > startOf(click.id) && said.test(right.live) && right.hit === `row-yogini-${target.lvl}`)) bad.push(`→ ${JSON.stringify(right)}`)
        if (!(left.id === click.id && said.test(left.live) && left.live !== right.live)) bad.push(`← ${JSON.stringify(left)}`)
        if (!(enter.sys === 'yogini' && enter.lvl === target.lvl && said.test(enter.live) && enter.ins?.length === target.lvl + 1)) bad.push(`Enter ${JSON.stringify(enter)}`)
        const upOk =
          target.lvl === 1
            ? up.sys === 'yogini' && up.lvl === 0 && (pathOf(enter.id) ?? '').startsWith(`${pathOf(up.id)}/`) && up.hit === 'row-yogini-0' && said.test(up.live)
            : up.sys === null && up.tree !== null && /^row-[0-2]$/.test(up.hit ?? '')
        if (!upOk) bad.push(`↑ ${JSON.stringify(up)}`)
        ctx.check(bad.length === 0, `C45: a Yoginī ${['MD', 'AD'][target.lvl]} is selected by a click (unsaid; the wash on its row, the inspector's Link rows by her graha, no tree row), → ← step her periods, Enter selects hers at the view instant and ↑ goes to the row above, each said (${steps.map((q) => `${q.k}: ${q.id}`).join('; ')})${bad.length ? ` (${bad.join('; ')})` : ''}`)
        // ↓ on the last opt-in row (Cara AD) has no row to go to: it says so and selects nothing (S18 review 2 item 25:
        // it did nothing and said nothing, where the Viṃśottarī rows' steps say `No later period at this level`)
        const lastRow = page.locator(`${SVG} rect.inst-hit[data-hit="row-chara-1"]`)
        await lastRow.scrollIntoViewIfNeeded()
        await lastRow.focus()
        const before = await optSel()
        const down = await step('ArrowDown', () => page.keyboard.press('ArrowDown'))
        ctx.check(down.live === 'No row below' && down.id === before.id, `↓ on the last opt-in row (Cara AD) says “${down.live}” and selects nothing (${before.id} → ${down.id})`)
        // back to a Viṃśottarī period (N, the explorer's), as the steps below expect
        await focusRow(page)
        await page.keyboard.press('n')
        await page.waitForTimeout(450)
        await settled(ctx, ID)
      } else ctx.check(false, 'C45: no Yoginī period drawn after birth with its row a stop of the drawing')
    }
    // DA2 on the opt-in rows: each drawn row's washes are the union of its system's pieces (depth 2) from birth in view
    /** DA2 for each opt-in system over a window with one more span each side (depth 2), as the engine gives it. */
    const optEnvAt = (w0, w1) =>
      page.evaluate(
        async ([n, t0, t1]) => {
          const api = window.jyotish
          const s = (await api.listCharts()).value.find((c) => c.name === n)
          const file = (await api.loadChart(s.id)).value
          const settings = (await api.getSettings()).value.calc
          const chart = (await api.computeChart({ input: file.input, settings })).value
          const U = chart.sensitivity?.uncertaintySec ?? 0
          const span = t1 - t0
          const out = {}
          for (const system of ['yogini', 'ashtottari', 'chara']) {
            const env = (await api.dashaBoundaryEnvelope({ input: file.input, settings, system, uncertaintySec: U, depth: 2, startJdUt: Math.max(chart.dashas[system].periods[0].startJdUt, t0 - span), endJdUt: t1 + span })).value
            out[system] = env.boundaries.map((b) => ({ level: b.level, jd: b.jdUt, pieces: b.pieces }))
          }
          return out
        },
        [REF, w0, w1],
      )
    const optEnv = await optEnvAt(all.tf.t0, all.tf.t1)
    const optBandBad = []
    const optBanded = {}
    let optEnds = 0
    for (const [, sys] of OPT)
      for (const lvl of [0, 1]) {
        if (!all.segs.some((q) => q.sys === sys && q.lvl === lvl)) continue
        const n = washCheck(all, `key-${sys}-${lvl}`, unionOf(optEnv[sys], lvl + 1, Math.max(all.tf.t0, eng.birth), all.tf.t1), optBandBad)
        optEnds += Math.max(0, n)
        optBanded[sys] = [...(optBanded[sys] ?? []), n < 0 ? 'row' : `${n / 2} washes`]
      }
    ctx.check(
      optBandBad.length === 0 && OPT.every(([, sys]) => optBanded[sys]?.some((m) => m !== '0 washes')) && optEnds > 0,
      `DA2 on the opt-in rows: each drawn row's washes are the union of its system's pieces from birth, ${optEnds} ends within 1 s (${JSON.stringify(optBanded)})${optBandBad.length ? ` (${optBandBad.slice(0, 3).join('; ')})` : ''}`,
    )
    // S18-A1 over the new words (the opt-in rows' titles, the spoken list)
    const said = await words(ctx)
    const bareSaid = said.filter((w) => BARE.test(w))
    ctx.check(bareSaid.length === 0 && said.some((w) => /^(Yoginī|Aṣṭottarī|Cara) mahādaśā /.test(w)), `S18-A1 with the opt-in rows: ${said.length} texts, the opt-in periods spoken, none with a bare ordinal${bareSaid.length ? ` (${bareSaid.slice(0, 2).join(' | ')})` : ''}`)
    // a yoginī's period is named once, by her name; its path in the grahas' keys (review 1 item 20: the spoken line and
    // the row's title read `Yoginī mahādaśā Dhanyā (Guru) (Dhanyā)`)
    const yogSaid = said.filter((w) => /^Yoginī (?:mahādaśā|antardaśā) /.test(w))
    const twice = yogSaid.filter((w) => {
      const n = /^Yoginī \S+ (\S+)/.exec(w)?.[1] ?? ''
      return !n || w.indexOf(n, w.indexOf(n) + n.length) >= 0
    })
    ctx.check(yogSaid.length > 0 && twice.length === 0, `a yoginī's period names her once, its path in keys: ${yogSaid.length} lines and titles${twice.length ? `, her name again in “${twice[0]}”` : `, e.g. “${yogSaid[0]?.slice(0, 70)}”`}`)
    // a practitioner reads words, never a request's code (the Cara reading's title said `DA1's row of that sign`)
    const coded = [...said, ...(await page.locator(`${CARD} [title]`).evaluateAll((es) => es.map((e) => e.getAttribute('title') ?? '')))].filter((w) => /\b(?:DA|GO)\d\b/.test(w))
    ctx.check(coded.length === 0, `no text or title of the card with the opt-in rows names a request code (DA1, GO2, …)${coded.length ? ` (${coded.slice(0, 2).join(' | ')})` : ''}`)
    const legs = []
    const legBad = []
    // the rows at both widths in both themes (the §7.2 IQ re-run of a 2A-4 layer), the card and the view (the tree stays
    // under the taller card, T-TRAD)
    for (const [w, th] of [
      [1440, 'parchment-light'],
      [1440, 'parchment-dark'],
      [1280, 'parchment-light'],
      [1280, 'parchment-dark'],
    ]) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(th)
      await settled(ctx, ID)
      // each shot from the river's top: the fold steps before it scroll the drawing, and a focused row keeps itself in view
      const top = await page.evaluate((c) => {
        document.activeElement?.blur?.()
        const sc = document.querySelector(`${c} .br-river`)
        if (sc) sc.scrollTop = 0
        return sc ? sc.scrollTop : null
      }, CARD)
      await settled(ctx, ID)
      ctx.check(top === 0 && (await page.locator(`${CARD} .br-river`).evaluate((el) => el.scrollTop)) === 0, `the rows' shot at ${w} ${th} is taken from the river's top (scrollTop ${top})`)
      await ctx.shot(`river-card-rows-${w}-${th}`, page.locator(CARD))
      const lc = await page.evaluate(legendClear, CARD)
      legs.push(`${w} ${th}: ${lc.bad ?? `${lc.lines} line${lc.lines > 1 ? 's' : ''}, ${lc.need} px in ${lc.room}`}`)
      if (lc.bad) legBad.push(`${w} ${th}: ${lc.bad}`)
      if (th === 'parchment-light') {
        await ctx.shot(`river-view-rows-${w}`, page.locator(VIEW))
        await foldSteps(ctx, `${w} with the three rows`)
        // the tree's panel keeps its least height in view under the card (model/dasha TREE_MIN: the header, the pins and
        // five rows), read here as the header and seven rows
        const tree = await page.evaluate((v) => {
          const table = document.querySelector(`${v} table.dasha-tree`)
          // the tree's own scroll box (it scrolls inside its panel), else the table
          let box = table?.parentElement ?? null
          while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement
          const t = (box && box.contains(table) && box !== document.querySelector('.workspace') ? box : table)?.getBoundingClientRect()
          const ws = document.querySelector('.workspace')?.getBoundingClientRect()
          const head = table?.querySelector('thead')?.getBoundingClientRect().height ?? NaN
          const row = table?.querySelector('tbody tr')?.getBoundingClientRect().height ?? NaN
          return t && ws ? { shown: Math.min(t.bottom, ws.bottom) - Math.max(t.top, ws.top), need: head + 7 * row } : null
        }, VIEW)
        if (!tree || !(tree.shown >= tree.need - 1)) wBad.push(`${w}: the tree under the card shows ${tree ? `${tree.shown.toFixed(0)} px of the ${tree.need.toFixed(0)} its header and seven rows take` : 'nothing'}`)
      }
      const on = await drawn()
      if (!on.viewFits) wBad.push(`${w}: the view scrolls`)
      if (th === 'parchment-light') await ruleAt(`${w}, the three rows on`)
      if (w === 1280 && th === 'parchment-dark') {
        await setRows(ctx, false)
        for (const m of moved(on, await drawn())) wBad.push(`1280 all three off: ${m}`)
        await setRows(ctx, true)
        for (const m of moved(on, await drawn())) wBad.push(`1280 all three on again: ${m}`)
      }
    }
    ctx.check(legBad.length === 0 && legs.length === 4, `IN-river §1 with the three rows: the link legend ends 16 px or more before the key groups and keeps within the row (${legs.join('; ')})`)
    ctx.check(wBad.length === 0, `IN-river §11.3: the opt-in rows toggled one by one at 1440 and all three at 1280 move no boundary, keep W (${d.tf.W} px at 1440) and leave the view unscrolled${wBad.length ? ` (${wBad.slice(0, 4).join('; ')})` : ''}`)
    ctx.check(ruleBad.length === 0 && ruleSeen.length === 4, `IN-river §1: the rule line sets ${SRC} exactly once at 1440 and 1280, rows off and on (${ruleSeen.join('; ')})${ruleBad.length ? ` (${ruleBad.join('; ')})` : ''}`)
    // IN-river §6: the control row's groups stand one distance apart (the last control's edge to the next label)
    const gaps = await page.evaluate((c) => {
      const groups = [...document.querySelectorAll(`${c} .br-keys > .ctl`)]
      const out = []
      for (let i = 0; i + 1 < groups.length; i++) {
        const last = [...groups[i].querySelectorAll('button')].pop()
        const edge = (last?.querySelector('kbd') ?? last)?.getBoundingClientRect().right ?? NaN
        const r = document.createRange()
        r.selectNodeContents(groups[i + 1].querySelector('.lbl'))
        out.push(r.getBoundingClientRect().left - edge)
      }
      // the last group's last cap against the drawing's right edge (the lane ends under it)
      const lastCap = [...(groups[groups.length - 1]?.querySelectorAll('button kbd') ?? [])].pop()?.getBoundingClientRect().right ?? NaN
      const right = document.querySelector(`${c} svg.inst-svg`)?.getBoundingClientRect().right ?? NaN
      return { names: groups.map((g) => g.getAttribute('aria-label')), gaps: out, flush: lastCap - right }
    }, CARD)
    ctx.check(Math.abs(gaps.flush) <= 0.5, `the control row's last cap ends flush with the drawing's right edge, as the legend starts flush with its left (${gaps.flush.toFixed(1)} px)`)
    ctx.check(
      gaps.names.join() === 'Rows,Boundary,Zoom,All three' && gaps.gaps.length === 3 && Math.max(...gaps.gaps) - Math.min(...gaps.gaps) <= 0.5,
      `the control row's groups ${gaps.names.join(' · ')} stand one distance apart (${gaps.gaps.map((g) => g.toFixed(1)).join(', ')} px)`,
    )
    // IN-river §6: the scrolling drawing is a Tab stop before the rows (WCAG 2.1.1): Shift+Tab from the row stop reaches
    // it, its ring shows, and Page Down, Home and End scroll it to the rows and the axis past the body's room
    await focusRow(page)
    await page.keyboard.press('Shift+Tab')
    const scroller = page.locator(`${CARD} .br-river`)
    const kb = await scroller.evaluate((el) => {
      // the ring (dashas.css `.br-ring`: an overlay after the drawing in the body's column, outlined while the drawing
      // has the keyboard's focus) lies on or outside the drawing's edges, over no label and under no sticky axis, and
      // inside the body, which clips
      const ov = el.parentElement?.querySelector(':scope > .br-ring')
      const cs = ov ? getComputedStyle(ov) : null
      const g = ov?.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      const b = el.closest('.inst-b')?.getBoundingClientRect()
      if (!cs || !g || !b || cs.outlineStyle === 'none') return { focused: document.activeElement === el, ring: cs ? `${cs.outlineStyle}, no ring` : 'no overlay', clear: false, role: el.getAttribute('role'), name: el.getAttribute('aria-label') ?? '' }
      const off = parseFloat(cs.outlineOffset)
      const wd = parseFloat(cs.outlineWidth)
      // the ring's inner edges (the overlay's box grown by the offset) and outer edges (and by the width)
      const inner = { left: g.left - off, right: g.right + off, top: g.top - off, bottom: g.bottom + off }
      const outer = { left: inner.left - wd, right: inner.right + wd, top: inner.top - wd, bottom: inner.bottom + wd }
      const out = { left: r.left - inner.left, right: inner.right - r.right, top: r.top - inner.top, bottom: inner.bottom - r.bottom }
      const outside = Object.values(out).every((v) => v >= -0.5)
      const inBody = outer.left >= b.left - 0.5 && outer.right <= b.right + 0.5 && outer.bottom <= b.bottom + 0.5
      // the ring's inner edge 2 css px or more from every text the drawing shows (the card column's words start at its
      // edge), and its outer edge under the control row's legend and caps
      const shown = [...el.querySelectorAll('svg.inst-svg text')].map((t) => t.getBoundingClientRect()).filter((q) => q.width > 0 && q.bottom > r.top && q.top < r.bottom)
      const gap = Math.min(...shown.map((q) => q.left - inner.left))
      const ctl = [...(el.parentElement?.querySelectorAll('.br-ctl :is(button, li, .lbl)') ?? [])].map((q) => q.getBoundingClientRect().bottom)
      const above = ctl.length ? outer.top - Math.max(...ctl) : NaN
      const px = (v) => v.toFixed(1)
      return {
        focused: document.activeElement === el,
        ring: `${cs.outlineStyle} ${cs.outlineWidth} at ${cs.outlineOffset} on the overlay, its inner edge ${px(out.left)}, ${px(out.right)}, ${px(out.top)} and ${px(out.bottom)} px out past the drawing's left, right, top and bottom${outside ? '' : ' (over the drawing)'}${inBody ? ', inside the body' : ', clipped by the body'}, ${px(gap)} px from the nearest text, ${px(above)} px under the control row`,
        clear: outside && inBody && gap >= 2 && above >= 0,
        role: el.getAttribute('role'),
        name: el.getAttribute('aria-label') ?? '',
      }
    })
    const at = async (k) => {
      await page.keyboard.press(k)
      await page.waitForTimeout(400)
      return scroller.evaluate((el) => ({ top: el.scrollTop, max: el.scrollHeight - el.clientHeight }))
    }
    const [pgDn, home, end, pgUp, home2, space] = [await at('PageDown'), await at('Home'), await at('End'), await at('PageUp'), await at('Home'), await at('Space')]
    ctx.check(
      kb.focused && kb.ring.startsWith('solid') && kb.clear && kb.role === 'group' && kb.name === SCROLLER_NAME && pgDn.top > 0 && home.top === 0 && end.max > 0 && Math.abs(end.top - end.max) <= 1 && pgUp.top < end.top && home2.top === 0 && space.top > 0,
      `the scrolling drawing is a Tab stop before the rows (${kb.focused ? 'focused by Shift+Tab' : 'not focused'}, ring ${kb.ring}, ${kb.role} “${kb.name}”): Page Down scrolls it to ${pgDn.top}, Home to ${home.top}, End to ${end.top} of ${end.max}, Page Up back to ${pgUp.top}, Home to ${home2.top}, Space to ${space.top}`,
    )
    // Space on a row inside the scroller selects (as Enter) and does not scroll the drawing; then the drawing goes back
    // to where the scroller's own Space left it, for the sticky keys and the ⌘-wheel below
    await scroller.evaluate((el) => el.scrollTo(0, 0))
    await focusRow(page)
    await page.keyboard.press('Space')
    await page.waitForTimeout(400)
    const rowSpace = await scroller.evaluate((el) => ({ top: el.scrollTop, ring: getComputedStyle(el.parentElement.querySelector(':scope > .br-ring')).outlineStyle }))
    ctx.check(rowSpace.top === 0 && rowSpace.ring === 'none', `Space on a row inside the scrolled drawing does not scroll it (scrollTop ${rowSpace.top}), and the drawing's ring is off while the row has the focus (${rowSpace.ring})`)
    await scroller.evaluate((el, t) => el.scrollTo(0, t), space.top)
    await settled(ctx, ID)
    const sc = await drawn()
    ctx.check(
      sc.scrollTop > 0 && sc.axis !== null && Math.abs(sc.axis.dy) <= 0.5 && sc.axis.n > 2 && sc.axis.foreign.length === 0,
      `IN-river §11.3 sticky keys: scrolled ${sc.scrollTop} px, the top axis stays at the river's top (${sc.axis ? `${sc.axis.dy.toFixed(2)} px off, ${sc.axis.n} texts${sc.axis.foreign.length ? `, not the axis's: ${sc.axis.foreign.slice(0, 3).join(' | ')}` : ''}` : 'no sticky axis'})`,
    )
    await ctx.shot('river-card-rows-scrolled-1280-parchment-dark', page.locator(CARD))
    // IN-river §6: a ⌘-wheel over the scrolled drawing zooms about the pointer and does not scroll it (React's passive
    // wheel listener ignored preventDefault, so the rows moved under the pointer as it zoomed)
    const top0 = await scroller.evaluate((el) => el.scrollTop)
    const tf0 = await frameOf(ctx)
    const sb = await scroller.boundingBox()
    await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2)
    await page.keyboard.down('Meta')
    await page.mouse.wheel(0, -200)
    await page.keyboard.up('Meta')
    await page.waitForTimeout(450)
    await landed(ctx)
    const top1 = await scroller.evaluate((el) => el.scrollTop)
    const tf1 = await frameOf(ctx)
    const spanY = (f) => (f ? (f.t1 - f.t0) / 365.25 : NaN)
    ctx.check(
      top0 > 0 && !!tf0 && !!tf1 && spanY(tf1) < spanY(tf0) * 0.9 && top1 === top0,
      `⌘-wheel over the scrolled drawing (the three rows on, 1280): the window narrows from ${spanY(tf0).toFixed(2)} y to ${spanY(tf1).toFixed(2)} y and the drawing does not scroll (scrollTop ${top0}, then ${top1})`,
    )
    // the scrolling body audited as any card (INSTRUMENTS-PORT §4.12), all three blocks on: the widths, the themes and the
    // reduced heights with the a11y walk, Copy as text, T-IDLE and the cold view switch
    await scroller.evaluate((el) => el.scrollTo(0, 0))
    await ctx.setWindow(1440, 900)
    await ctx.setTheme('parchment-light')
    await landed(ctx)
    await auditInstrument(ctx, ID, { away: () => ctx.openTab('Overview'), back: () => toRiver(ctx, null), keys: ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'], noProbe: 'the river has no probe: its rows are its targets and the window moves by its keys' })
    await focusRow(page)
    await copyEqualsSpoken(ctx, ID)
    await axCheck(ctx, '1440, the three rows on')
    await idle(ctx, ID)
    // T-PERF with the three rows on (their marks redraw on each `]`): first paint and the scrub at 1440 and 1280 from the
    // default window (review 1 item 15: it ran at the 7.65 y window the ⌘-wheel left), then the window scrub; the
    // figures advisory under load (the lead re-measures them on a quiet machine)
    const dwRows = await toDefaultWindow(ctx)
    ctx.check(dwRows.ok, `T-PERF with the three rows on from the default window (${dwRows.md ?? dwRows.why})`)
    await perf(ctx, ID, perfOpts(ctx))
    await toDefaultWindow(ctx)
    await windowScrub(ctx, 'the three rows on')
    // R-Q: kept per tab across a view switch; another tab's river has its own (none)
    await ctx.openTab('Overview')
    await toRiver(ctx, null)
    const back = await drawn()
    await toRiver(ctx, DELHI)
    const other = await drawn()
    await toRiver(ctx, REF)
    const again = await drawn()
    ctx.check(
      ['Yoginī', 'Aṣṭottarī', 'Cara'].every((n) => back.pressed[n] === 'true' && other.pressed[n] === 'false' && again.pressed[n] === 'true') && other.names.length === 0,
      `R-Q: the rows stay on across a view switch and per tab (${DELHI}: ${JSON.stringify(other.pressed)})`,
    )
    // R-R with the three opt-in rows on (IN-river §4): the kit's prepare presets the tab's open keys with the segment,
    // so each run presses the view's key with the rows on (it waited on that hook, review 1 items 1, 8 and 12)
    await riverSwitch(ctx, { open: ROWS_ON })
    // and in `Aṣṭottarī applicability`'s state, its one named exception more: the Aṣṭottarī row on under
    // rahuFromLagnaLord where a D1 sign changes within ±U (§11.3's vector)
    await newChart(ctx, ASHT_CHART)
    await riverSwitch(ctx, { name: ASHT, open: { 'river.rows.ashtottari': true }, exceptions: { ...EXCEPTIONS, ...CARD_READS, 'Aṣṭottarī applicability': 200 } })
    await toRiver(ctx, REF)
    await setRows(ctx, false)
    const plain = await page.locator(`${CARD} .br-river`).evaluate((el) => ({ tab: el.getAttribute('tabindex'), role: el.getAttribute('role'), scroll: el.classList.contains('scroll') }))
    ctx.check(plain.tab === null && plain.role === null && !plain.scroll, `with no opt-in row the drawing does not scroll and is no Tab stop (tabindex ${plain.tab}, role ${plain.role})`)
    await ctx.setWindow(1440, 900)
    await ctx.setTheme('parchment-light')
    await settled(ctx, ID)
    await axCheck(ctx, '1440, rows off')
    // IN-river §11.2 row mode by local density: zoomed in to about three years, the AD row's bands stand each on its
    // boundary (none crowds a neighbour), each the engine's. The zoom starts at the default window with the running MD
    // selected, so `+` anchors on that MD's middle and the window it reaches is the same on every run: from wherever the
    // scrubs above left it (120 `]` presses, each from the tween's frame of the moment), the window it reached varied
    // from run to run, and one held no AD boundary and no Aṣṭottarī one
    const zFrom = await toDefaultWindow(ctx)
    for (let i = 0; i < 8; i++) {
      const f = (await drawn()).tf
      if (!f || f.t1 - f.t0 <= 1200) break
      await page.locator(CARD).getByRole('button', { name: 'Zoom in', exact: true }).click()
      await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 })
      await settled(ctx, ID)
    }
    const z = await drawn()
    const zEnv = await page.evaluate(
      async ([n, t0, t1]) => {
        const api = window.jyotish
        const s = (await api.listCharts()).value.find((c) => c.name === n)
        const file = (await api.loadChart(s.id)).value
        const settings = (await api.getSettings()).value.calc
        const chart = (await api.computeChart({ input: file.input, settings })).value
        const span = t1 - t0
        const env = (await api.dashaBoundaryEnvelope({ input: file.input, settings, system: 'vimshottari', uncertaintySec: chart.sensitivity?.uncertaintySec ?? 0, depth: 3, startJdUt: Math.max(chart.dashas.vimshottari.periods[0].startJdUt, t0 - span), endJdUt: t1 + span })).value
        return env.boundaries.map((b) => ({ level: b.level, jd: b.jdUt, pieces: b.pieces }))
      },
      [REF, z.tf.t0, z.tf.t1],
    )
    const zBad = []
    const zEnds = [0, 1, 2].map((lvl) => (z.segs.some((q) => q.sys === 'vimshottari' && q.lvl === lvl) ? washCheck(z, `key-${lvl}`, unionOf(zEnv, lvl + 1, Math.max(z.tf.t0, eng.birth), z.tf.t1), zBad) : null))
    ctx.check(
      zFrom.ok && zBad.length === 0 && (zEnds[1] ?? 0) > 0,
      `the AD zoom (${((z.tf.t1 - z.tf.t0) / 365.25).toFixed(1)} y, from the default window: ${zFrom.ok ? zFrom.md : zFrom.why ?? 'not reached'}): the AD row draws its bands each, every wash the engine's (ends compared per row MD, AD, PD: ${zEnds.map((n) => (n === null ? 'not drawn' : n < 0 ? 'row mode' : n)).join(', ')})${zBad.length ? ` (${zBad.slice(0, 3).join('; ')})` : ''}`,
    )
    await ctx.shot('river-card-ad-zoom-bands-1440-light', page.locator(CARD))
    // the opt-in rows' washes at this zoom, where Yoginī's and Aṣṭottarī's are wider than a pixel (about 1 px or less at
    // the MD zoom): each drawn row's washes the union of its system's DA2 pieces from birth, each end within 1 s
    await setRows(ctx, true)
    const zo = await drawn()
    const zoEnv = await optEnvAt(zo.tf.t0, zo.tf.t1)
    const zoBad = []
    const zoWide = {}
    for (const [, sys] of OPT)
      for (const lvl of [0, 1]) {
        if (!zo.segs.some((q) => q.sys === sys && q.lvl === lvl)) continue
        washCheck(zo, `key-${sys}-${lvl}`, unionOf(zoEnv[sys], lvl + 1, Math.max(zo.tf.t0, eng.birth), zo.tf.t1), zoBad)
        const px = zo.washes.filter((w) => w.band === `key-${sys}-${lvl}`).map((w) => ((w.b - w.a) * zo.tf.W) / (zo.tf.t1 - zo.tf.t0))
        if (px.length) zoWide[`${sys} ${lvl ? 'AD' : 'MD'}`] = Math.max(...px).toFixed(1)
      }
    ctx.check(
      zoBad.length === 0 && Number(zoWide['yogini AD'] ?? zoWide['yogini MD'] ?? 0) > 1 && Number(zoWide['ashtottari AD'] ?? zoWide['ashtottari MD'] ?? 0) > 1,
      `the opt-in rows at the AD zoom: each drawn row's washes are its system's DA2 pieces, ends within 1 s (widest wash in px: ${JSON.stringify(zoWide)})${zoBad.length ? ` (${zoBad.slice(0, 3).join('; ')})` : ''}`,
    )
    await ctx.shot('river-card-ad-zoom-rows-1440-light', page.locator(CARD))
    await setRows(ctx, false)
    await ctx.setTheme('parchment-dark')
    await settled(ctx, ID)
    await ctx.shot('river-card-ad-zoom-bands-1440-dark', page.locator(CARD))
    await ctx.setTheme('parchment-light')
    // IN-river §11.3 Nodes: the three blocks at the whole life, as drawn (INSTRUMENTS §1.11: at most 2,500 SVG nodes
    // per instrument; §6.10's 1,500 is set at the 120-year zoom); the window then goes back to the running MD
    await setRows(ctx, true)
    const zoomOutAll = page.locator(CARD).getByRole('button', { name: 'Zoom out', exact: true })
    for (let i = 0; i < 12 && (await zoomOutAll.getAttribute('aria-disabled')) !== 'true'; i++) {
      await zoomOutAll.click()
      await page.waitForTimeout(450)
      await landed(ctx)
    }
    const lifeRows = await frameOf(ctx)
    const n120 = await registry(ctx, ID)
    ctx.check(
      !!lifeRows && lifeRows.t1 - lifeRows.t0 > 119 * 365.25 && n120.nodes <= PERF_BUDGET.nodes,
      `the river with the three opt-in rows has ${n120.nodes} nodes at the whole life (${lifeRows ? ((lifeRows.t1 - lifeRows.t0) / 365.25).toFixed(1) : '?'} y) (≤ ${PERF_BUDGET.nodes}, INSTRUMENTS §1.11 and ruling C43; §6.10's 1,500 is set without the rows)`,
    )
    // C43: no segment draws a `<title>` (the row's hit lay over every one); the pointer over a row shows the period under
    // it in the plot's title, one node for the drawing (as the Sandhi Ladder's, C36): the narrowest Viṃśottarī AD of 3 px
    // or more here (a fill row) and the narrowest Yoginī AD, each its own words; off the rows, no title
    {
      const hover = async (sel) => {
        const t = await page.evaluate(
          ([c, q]) => {
            const svg = document.querySelector(`${c} svg.inst-svg`)
            const r = [...(svg?.querySelectorAll(q) ?? [])].filter((e) => e.dataset.link !== 'before' && Number(e.getAttribute('width')) >= 3).sort((x, y) => Number(x.getAttribute('width')) - Number(y.getAttribute('width')))[0]
            return r ? { id: r.dataset.id, hit: r.dataset.sys ? `row-${r.dataset.sys}-${r.dataset.lvl}` : `row-${r.dataset.lvl}`, w: Number(r.getAttribute('width')) } : null
          },
          [CARD, sel],
        )
        if (!t) return null
        // the scroll settled before the point is read (two frames), the point on the row's hit (the pointer's target,
        // not a mark or the sticky axis over it), then a move onto it from 1 px left, so a pointer already there moves;
        // the title waited for, never a fixed delay (S18 review 2 item 17: a 150 ms wait read null once under load)
        await page.locator(`${SVG} rect.inst-hit[data-hit="${t.hit}"]`).scrollIntoViewIfNeeded()
        const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
        await frames()
        const bb = await page.locator(`${SVG} rect[data-id="${t.id}"]`).boundingBox()
        const [px, py] = [bb.x + bb.width / 2, bb.y + bb.height / 2]
        const at = () => page.evaluate(([c, x, y]) => ({ hit: document.elementFromPoint(x, y)?.getAttribute('data-hit') ?? document.elementFromPoint(x, y)?.tagName ?? null, top: document.querySelector(`${c} .br-river`)?.scrollTop ?? null }), [CARD, px, py])
        const pre = await at()
        await page.mouse.move(px - 1, py)
        await page.mouse.move(px, py)
        const title = await page
          .waitForFunction((c) => document.querySelector(`${c} .br-river`)?.getAttribute('title') ?? null, CARD, { timeout: 5000 })
          .then((h) => h.jsonValue())
          .catch(() => null)
        const post = await at()
        return { ...t, title, why: `at the point ${pre.hit} (scrollTop ${pre.top}) then ${post.hit} (scrollTop ${post.top})` }
      }
      const vim = await hover('rect[data-lvl="1"][data-id][data-link]:not([data-sys])')
      const yog = await hover('rect[data-sys="yogini"][data-lvl="1"][data-id][data-link]')
      await page.mouse.move(2, 2)
      await page.waitForFunction((c) => !document.querySelector(`${c} .br-river`)?.hasAttribute('title'), CARD, { timeout: 5000 }).catch(() => undefined)
      const off = await page.locator(`${CARD} .br-river`).getAttribute('title')
      const segTitles = await page.evaluate((c) => document.querySelectorAll(`${c} svg.inst-svg rect[data-id] > title`).length, CARD)
      ctx.check(
        segTitles === 0 && !!vim && / AD · .+ to .+/.test(vim.title ?? '') && !!yog && /^Yoginī antardaśā .+ · .+ to .+/.test(yog.title ?? '') && vim.title !== yog.title && off === null,
        `C43: no segment draws a title (${segTitles}); the plot's title over a ${vim?.w.toFixed(1)} px Viṃśottarī AD reads “${vim?.title}” (${vim?.why}), over a ${yog?.w.toFixed(1)} px Yoginī AD “${yog?.title}” (${yog?.why}), and off the rows none (${off})`,
      )
    }
    await setRows(ctx, false)
    const dwEnd = await toDefaultWindow(ctx)
    ctx.check(dwEnd.ok, `the river back at its default window after the whole life (${dwEnd.md ?? dwEnd.why})`)
  })

  await ctx.step('Bhāva River: a failed series in the app (SCOPE C172): DA1 and the double transit forced to fail, the hatch gone, the words, the note naming each, the drawing scrolled rather than cut', async () => {
    // the kit's e2e hook (IK §13): every request sent from then whose key starts with the argument, or whose series it
    // names, settles as failed unsent. The river is unmounted (Periods) and the cache emptied of what nothing mounted
    // reads before the hook is set and after it is taken off, so the failure is the hook's and no later step reads it.
    const sel = `${VIEW} ${CARD}`
    const lanes = page.locator('.viewbar .dx-vb:visible').getByRole('radiogroup', { name: 'Lanes' })
    const hook = await page.evaluate(() => typeof window.__verify?.cache?.fail === 'function' && typeof window.__verify?.cache?.clear === 'function')
    ctx.check(hook, 'a failed series: the kit\'s hook is on the page (window.__verify.cache.fail and clear; IK.md §13)')
    if (!hook) return
    const remount = async (fail) => {
      await lanes.getByRole('radio', { name: 'Periods', exact: true }).check()
      await page.locator(sel).waitFor({ state: 'detached' })
      await page.evaluate((f) => {
        window.__verify.cache.fail(null)
        window.__verify.cache.clear()
        for (const k of f) window.__verify.cache.fail(k)
      }, fail)
      await lanes.getByRole('radio', { name: 'Bhāva', exact: true }).check()
      await page.locator(sel).waitFor()
      const landed = await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), sel, { timeout: 30_000 }).then(
        () => true,
        () => false,
      )
      await settled(ctx, ID)
      return landed
    }
    try {
      await toRiver(ctx, REF)
      await setRows(ctx, false)
      // DA1 (`Link bodies`): the links, the card's DA1 rows and the all-three row wait on it; the double transit's GO3
      // (`Double transit`): the bracket alone
      for (const [label, must, links, name] of [
        ['Link bodies', ['Link bodies', 'Promise card', 'All three levels'], true, 'links'],
        ['Double transit', ['Double transit'], false, 'both'],
      ]) {
        const landed = await remount([label])
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await ctx.setWindow(w, h)
          await settled(ctx, ID)
          const r = await page.evaluate(readFailed, sel)
          for (const [ok, what] of failedChecks(r, { landed, must, links, where: `a failed series, ${label} forced to fail, ${w} × ${h}` })) ctx.check(ok, what)
          await ctx.shot(`river-failed-${name}-${w}x${h}`, page.locator(sel))
        }
        await ctx.setWindow(1440, 900)
      }
    } finally {
      await page.evaluate(() => window.__verify?.cache?.fail(null))
    }
    // the hook taken off, a fresh mount asks again and lands whole: no note, nothing said failed
    const back = await remount([])
    const r = await page.evaluate(readFailed, sel)
    ctx.check(back && r.pending.length === 0 && r.note === null && r.failed.length === 0, `a failed series: with the hook off the river lands whole again, no note (“${r.note ?? 'none'}”), nothing said failed (${r.failed.join(', ') || 'none'}), nothing pending (${r.pending.join(', ') || 'none'})`)
  })

  await ctx.step('Bhāva River: state coverage with and without the opt-in rows (Devanagari labels and numerals, an unknown time, a polar place, reduced motion, Increase Contrast)', async () => {
    await newChart(ctx, { name: UNKNOWN, date: '23 aug 1987', place: 'Chennai', tz: 'Asia/Kolkata' })
    await newChart(ctx, { name: POLAR, date: '21 jun 1995', time: '3:30 am', place: 'Tromsø', tz: 'Europe/Oslo' })
    await toRiver(ctx, POLAR)
    const p = await page.evaluate(readRiver)
    const ref = await page.locator(`${CARD} .br-ref`).textContent()
    ctx.check(/Candra/.test(ref ?? '') && p.spoken[0]?.includes('from Candra'), `polar: Ref forced to Candra and says so (${ref}; ${p.spoken[0]?.slice(0, 80)})`)
    // IN-river §8: the card's SAV of X varies there (the Lagna one of its contributors, its stability not computed)
    await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 }).catch(() => undefined)
    const polarSav = await page.evaluate((s) => {
      const v = document.querySelector(`${s} text.br-pc-v[data-pc="sav"]`)
      return v ? { text: [...v.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join('').trim(), title: v.querySelector('title')?.textContent ?? '' } : null
    }, SVG)
    ctx.check(polarSav?.text === 'varies' && /^Sarvāṣṭakavarga of 10 can change with the birth time: the Lagna is one of its contributors\. /.test(polarSav.title), `polar: the card's SAV reads “${polarSav?.text ?? 'none'}”, titled “${polarSav?.title.slice(0, 110) ?? ''}”`)
    await ctx.shot('river-card-polar-1440-light', page.locator(CARD))
    {
      // IN-river §11.2: beyond the polar rule DA2 refuses a Lagna-seeded system, so Cara is not asked; its refusal never
      // holds or fails the Viṃśottarī bands, and its block says why it has none
      await setRows(ctx, true)
      const q = await page.evaluate((c) => {
        const card = document.querySelector(c)
        const svg = card?.querySelector('svg.inst-svg')
        const bands = [...(svg?.querySelectorAll('rect.br-cau-w[data-band]') ?? [])].map((r) => r.dataset.band)
        const notes = [...(svg?.querySelectorAll('text[data-gpm]') ?? [])].map((t) => t.dataset.gpm)
        return {
          vim: [...bands, ...notes].filter((b) => /^key-\d$/.test(b)).length,
          cara: [...bands, ...notes].filter((b) => b.startsWith('key-chara-')).length,
          yogini: [...bands, ...notes].filter((b) => b.startsWith('key-yogini-')).length,
          failed: card?.querySelector('.br-failed')?.textContent ?? null,
          pending: card?.querySelectorAll('[data-pending]').length ?? 0,
          caraNote: [...(svg?.querySelectorAll('text[data-optnote="chara"]') ?? [])].map((t) => [...t.childNodes].filter((k) => k.nodeType === Node.TEXT_NODE).map((k) => k.textContent).join('')),
          blocks: [...(svg?.querySelectorAll('text[data-opt]') ?? [])].map((t) => t.dataset.opt),
        }
      }, CARD)
      const said = (await page.evaluate(readRiver)).spoken.join(' ')
      ctx.check(
        q.vim > 0 && q.yogini > 0 && q.cara === 0 && q.failed === null && q.pending === 0 && q.blocks.join() === 'yogini,ashtottari,chara' && q.caraNote.includes('no caution bands') && /No caution bands: the Cara periods run from the Lagna/.test(said),
        `polar with the three rows: the Viṃśottarī bands (${q.vim}) and Yoginī's (${q.yogini}) land, Cara draws none (${q.cara}) and says no caution bands (${JSON.stringify(q.caraNote)}), no failure note (${q.failed}), nothing held (${q.pending})`,
      )
      // the shot shows the blocks it is named for: the drawing scrolled to the first block, under the sticky axis
      await page.locator(`${CARD} .br-river`).evaluate((el) => {
        const head = el.querySelector('svg.inst-svg text[data-opt]')?.getBoundingClientRect()
        const axis = el.querySelector('.br-axis-sticky')?.getBoundingClientRect().height ?? 0
        if (head) el.scrollTop += head.top - el.getBoundingClientRect().top - axis - 6
      })
      await settled(ctx, ID)
      await ctx.shot('river-card-polar-rows-1440-light', page.locator(CARD))
      await page.locator(`${CARD} .br-river`).evaluate((el) => el.scrollTo(0, 0))
      await setRows(ctx, false)
    }
    await toRiver(ctx, UNKNOWN)
    {
      // IN-river §11.3: under an unknown time no opt-in row is offered; each toggle says why, and a press draws nothing
      const rows = page.locator(`${CARD} [role="group"][aria-label="Rows"] button`)
      const why = await rows.evaluateAll((bs) => bs.map((b) => ({ name: b.textContent.trim(), disabled: b.getAttribute('aria-disabled'), pressed: b.getAttribute('aria-pressed'), title: b.getAttribute('title') ?? '', fill: getComputedStyle(b).backgroundColor })))
      // aria-disabled keeps the toggle focusable and pressable (forced past Playwright's enabled check), and a press does nothing
      await rows.first().click({ force: true })
      await settled(ctx, ID)
      const blocks = await page.locator(`${SVG} text[data-opt]`).count()
      ctx.check(
        why.length === 3 && why.every((b) => b.disabled === 'true' && b.pressed === 'false' && /^Not offered: the birth time is unknown/.test(b.title) && b.fill === 'rgba(0, 0, 0, 0)') && blocks === 0,
        `unknown time: the three toggles are withheld, drawn quiet with no fill (${[...new Set(why.map((b) => b.fill))].join(', ')}) and titled why (${why.map((b) => `${b.name} ${b.disabled}: ${b.title.slice(0, 60)}`).join('; ')}); a press draws ${blocks} blocks`,
      )
    }
    {
      // T-STATE, R-K: an unknown birth time has no Lagna; the picked seed's birth is one moment of a span the Lagna sweeps
      const u = await page.evaluate(readRiver)
      const uref = await page.locator(`${CARD} .br-ref`).textContent()
      const radios = await page.locator(`${CARD} .br-ref`).getByRole('radio').count()
      const cardText = (await page.locator(`${CARD} svg.inst-svg`).textContent()) ?? ''
      ctx.check(
        /Candra/.test(uref ?? '') && radios === 0 && u.u === null && u.spoken[0]?.includes('from Candra') && u.spoken[0]?.includes('The birth time is unknown') && !/recorded as exact/.test(u.spoken[0] ?? '') && !/from Lagna/.test(cardText),
        `S18 R-K unknown time: Ref forced to Candra and says so, no Lagna drawn or spoken, no ±U chip (${uref}; ${radios} radios; chip ${u.u}; ${u.spoken[0]?.slice(0, 160)})`,
      )
      // the tree's Link column and the river read the same reference (T-EQ under the forced Candra)
      const ruleRef = await page.locator(`${CARD} .inst-rule`).textContent().catch(() => '')
      ctx.check(!/ref Lagna/.test(ruleRef ?? ''), `S18 R-K unknown time: the rule line does not tag ref Lagna (${(ruleRef ?? '').slice(-120)})`)
      // C145 (QA dashas-40, blocker; IN-river §8): the header's rate is the picked seed's birth's. It is in the shared
      // Varies mark where the engine's least and greatest over the seed's span (unknown-time UT-6.5) print otherwise at
      // one place, truncated, titled with that range, and the summary says how it varies; plain where they print alike
      // (here the first seed's few minutes; the marked state is river.test.ts "C145: the header’s rate is drawn in the
      // Varies mark …").
      const rate = await page.evaluate(
        async ({ n, c }) => {
          const api = window.jyotish
          const s = (await api.listCharts()).value.find((x) => x.name === n)
          const file = (await api.loadChart(s.id)).value
          const settings = (await api.getSettings()).value.calc
          const chart = (await api.computeChart({ input: file.input, settings, opts: { sensitivity: false } })).value
          const m = document.querySelector(`${c} .inst-note .vy`)
          const own = (e) => [...e.childNodes].filter((x) => !x.classList?.contains('sr-text')).map((x) => x.textContent).join('')
          return {
            range: chart.unknownTime.dashaCandidates.filter((x) => x.system === 'vimshottari')[0]?.sensitivityRange ?? null,
            mark: m ? { text: own(m), title: m.getAttribute('title') ?? '', sr: m.querySelector('.sr-text')?.textContent ?? '', deco: `${getComputedStyle(m).textDecorationLine} ${getComputedStyle(m).textDecorationStyle}` } : null,
          }
        },
        { n: UNKNOWN, c: CARD },
      )
      // model.ts `rateFigure`: signed, one place, truncated (formatTruncated)
      const one = (x) => {
        const a = Math.abs(x)
        const k = Math.floor(a * 10) - (Math.floor(a * 10) / 10 > a ? 1 : 0)
        return `${x < 0 ? '−' : '+'}${Math.floor(k / 10)}.${k % 10}`
      }
      const ends = rate.range ? [one(rate.range.lo), one(rate.range.hi)] : null
      const rateOpen = !ends || ends[0] !== ends[1]
      const summary = u.spoken[0] ?? ''
      const m = rate.mark
      ctx.check(
        rateOpen
          ? !!m && /^[−+]\d+\.\d d per \+1 min$/.test(m.text) && m.sr === ', varies with birth time' && m.deco === 'underline dotted' && (ends ? m.title.endsWith(`; over that span it is between ${ends[0]} d per +1 min and ${ends[1]} d per +1 min.`) : true) && summary.includes(`At that birth boundaries move ${m.text}, varying with the birth time over the seed's span`)
          : m === null && /At that birth boundaries move [−+]\d+\.\d d per \+1 min\./.test(summary) && !/varying with the birth time/.test(summary),
        `C145 unknown time: the header's rate is the seed's birth's, ${rateOpen ? 'in the Varies mark' : 'plain'} as the engine's least and greatest over the seed's span print at one place (${ends?.join(' to ') ?? 'no range'}; mark ${m ? `“${m.text}” ${m.deco}, “${m.title}”, “${m.sr}”` : 'none'}; note “${u.note}”; summary “${summary.slice(summary.indexOf('The birth time is unknown'), summary.indexOf('The birth time is unknown') + 260)}”)`,
      )
      // W8: a link is marked Varies where the seed's span can change it and nowhere else. Per cell, the tree's mark is the
      // river's (its segment `data-open`); per lord, the marked set follows the engine's UT-6.4 keys for the picked seed
      // (the first Viṃśottarī candidate): every lord when the Moon's sign is open (X itself), else the lords whose sign
      // is open, and only those or the ones whose link reads L_X's open sign.
      const st = await page.evaluate((c) => {
        const svg = document.querySelector(`${c} svg.inst-svg`)
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const cells = {}
        for (const tr of panel?.querySelectorAll('table.dasha-tree tbody tr[data-id]') ?? []) {
          const td = tr.querySelector('td.c-link')
          if (td && !/before birth|computing/.test(td.textContent ?? '')) cells[tr.dataset.id] = !!td.querySelector('.vy')
        }
        const segs = {}
        for (const r of svg?.querySelectorAll('rect[data-id][data-link]') ?? []) if (r.dataset.link !== 'before' && r.dataset.link !== 'pending') segs[r.dataset.id] = { open: r.dataset.open === '1', key: r.dataset.key }
        return { th: panel?.querySelector('table.dasha-tree th.c-link')?.getAttribute('title') ?? '', cells, segs, lord: svg?.querySelector('text[data-pc="lord"]')?.getAttribute('data-g') ?? null }
      }, CARD)
      const keys = await page.evaluate(async (n) => {
        const api = window.jyotish
        const s = (await api.listCharts()).value.find((c) => c.name === n)
        const file = (await api.loadChart(s.id)).value
        const settings = (await api.getSettings()).value.calc
        const chart = (await api.computeChart({ input: file.input, settings })).value
        return chart.unknownTime.dashaCandidates.filter((c) => c.system === 'vimshottari')[0]?.indeterminate ?? null
      }, UNKNOWN)
      const signs = LORDS.filter((g) => (keys ?? []).includes(`bodies.${g}.sign`))
      const both = Object.keys(st.cells).filter((id) => st.segs[id])
      const cellDiff = both.filter((id) => st.cells[id] !== st.segs[id].open)
      const marked = [...new Set(both.filter((id) => st.segs[id].open).map((id) => st.segs[id].key))]
      const lords = [...new Set(both.map((id) => st.segs[id].key))]
      const want = signs.includes('Mo') ? lords : lords.filter((g) => signs.includes(g))
      const lxOpen = st.lord !== null && signs.includes(st.lord)
      const engineOk = want.every((g) => marked.includes(g)) && marked.every((g) => want.includes(g) || lxOpen)
      ctx.check(
        /from Candra/.test(st.th) && keys !== null && both.length > 0 && cellDiff.length === 0 && engineOk,
        `S18 R-K / W8 unknown time: the tree marks Varies exactly the cells the river draws dotted (${both.length} compared${cellDiff.length ? `, ${cellDiff.length} differ` : ''}), the lords the seed's keys leave open (signs open: ${signs.join(' ') || 'none'}; marked: ${marked.join(' ') || 'none'}; L_X ${st.lord}${lxOpen ? ' open' : ''})`,
      )
    }
    {
      // W15, the open case: a Varies cell with no link reads `—` on screen, `none` to a screen reader only
      const uc = await page.evaluate(readCompanions)
      const seen = Object.entries(uc.cells).filter(([, v]) => /\bnone\b/.test(v.text))
      const vyEmpty = await page.evaluate(() => [...document.querySelectorAll('.tab-panel:not([style*="none"]) table.dasha-tree tbody td.c-link')].filter((td) => td.querySelector('.vy') && /^—/.test(td.textContent.trim())).length)
      ctx.check(seen.length === 0, `W15 unknown time: no Link cell shows the word none (${seen.length ? seen.slice(0, 3).map(([k, v]) => `${k} “${v.text}”`).join('; ') : `${Object.keys(uc.cells).length} cells, ${vyEmpty} open and empty read —`})`)
    }
    // C73: no ±U key under an unknown time (no chip, no band)
    const ukUnknown = await page.evaluate(uKeyOf, CARD)
    ctx.check(ukUnknown === null, `C73 unknown time: no ±U key in the caption band (${ukUnknown ? `“${ukUnknown.text}”` : 'none'})`)
    {
      // IN-river §8 (S18 port-C review 2 item 20): the all-three pointer's date is in the Varies mark, its dotted rule
      // under the date alone; the word before it (`next`, `‹ last`) stays plain
      const ptr = await page.evaluate((c) => {
        const svg = document.querySelector(`${c} svg.inst-svg`)
        const ts = [...(svg?.querySelectorAll('text.br-stk-p[data-ptr]') ?? [])].filter((t) => t.dataset.ptr !== '0')
        const date = ts.find((t) => t.classList.contains('vy'))
        const rule = svg?.querySelector('line.br-vy[data-vy="stk-ptr"]')
        const words = ts.map((t) => t.childNodes[0]?.textContent ?? '')
        if (!date || !rule) return { words, date: !!date, rule: !!rule }
        const d = date.getBoundingClientRect()
        const r = rule.getBoundingClientRect()
        const word = ts[0]
        return { words, date: true, rule: true, x0: r.left - d.left, x1: r.right - d.right, plain: word !== date && !word.classList.contains('vy') && word.getBoundingClientRect().right < r.left }
      }, CARD)
      ctx.check(
        ptr.date && ptr.rule && Math.abs(ptr.x0) < 1 && Math.abs(ptr.x1) < 1 && ptr.plain === true && /^(next|‹ last)$/.test(ptr.words[0] ?? ''),
        `unknown time: the all-three pointer's date is marked Varies, its dotted rule under the date alone (rule's x0 − date's x0 ${ptr.x0?.toFixed(2) ?? '—'} px, x1 − x1 ${ptr.x1?.toFixed(2) ?? '—'} px) and the word before it plain (“${ptr.words.join('” “')}”)`,
      )
    }
    await ctx.shot('river-card-unknown-time-1440-light', page.locator(CARD))
    {
      // R-K for the spoken channels (S18 port-C review 2 items 3 and 12): under the picked seed `]` says the instant it
      // sets and the boundary there for the seed's birth, with the months the seed's span moves it between; A says the
      // PD it reaches with each end as the dates it can fall between (Dashas.tsx `focusPeriod`, `spokenPeriod`); no
      // boundary said to the minute as known
      const live = () => page.evaluate(() => document.querySelector('[role="status"][aria-live="polite"]')?.textContent?.trim() ?? '')
      await focusRow(page)
      await page.keyboard.press(']')
      await page.waitForTimeout(450)
      await settled(ctx, ID)
      const step = await live()
      await focusRow(page)
      await page.keyboard.press('a')
      await page.waitForTimeout(600)
      await page.waitForFunction((c) => !document.querySelector(`${c} [data-pending]`), CARD, { timeout: 30_000 }).catch(() => undefined)
      await settled(ctx, ID)
      const sel = await live()
      const range = String.raw`(between \S+ and \S+|on \S+)`
      ctx.check(
        /^Instant .+, where .+ begins for the picked seed's birth; over the seed's span it begins (between \d{4}-\d{2} and \d{4}-\d{2}|in \d{4}-\d{2})$/.test(step) &&
          new RegExp(`^Pratyantardaśā [^:]+: starting ${range}, ending ${range}$`).test(sel),
        `R-K unknown time: ] and A say the seed's boundaries as the dates they can fall between, never as known (]: “${step}”; A: “${sel}”)`,
      )
      // the tab's instant back to now for the state passes that come back to this chart
      await focusRow(page)
      await page.keyboard.press('n')
      await page.waitForTimeout(450)
      await settled(ctx, ID)
    }
    await toRiver(ctx, REF)
    // numerals: under Devanagari every figure of the card is Devanagari, as the tree's (source citations and varga keys
    // keep Latin digits across the app)
    await setNumerals(ctx, 'devanagari')
    await toRiver(ctx, REF)
    const nd = await page.evaluate(riverDigits)
    ctx.check(nd.deva > 20 && nd.latin.length === 0 && nd.cellsDeva > 0 && nd.cellsLatin.length === 0, `numerals: Devanagari: ${nd.deva} texts of the card with Devanagari figures (the rule line's included), ${nd.latin.length} with Latin ones${nd.latin.length ? ` (${nd.latin.slice(0, 4).join(' | ')})` : ''}; the tree's Link cells ${nd.cellsDeva} Devanagari${nd.cellsLatin.length ? `, Latin: ${nd.cellsLatin.join(' | ')}` : ''}`)
    // C23: a citation keeps its Latin digits in every text and title, the spoken list (Copy as text is that list), the
    // tree's Link cells and the inspector's Link rows
    await focusRow(page)
    await copyEqualsSpoken(ctx, ID)
    const spokenCited = (await page.evaluate(readRiver)).spoken.join(' ').match(/\b(?:BPHS|PD) [0-9\u0966-\u096F][0-9\u0966-\u096F.–, ]*|\b[DL][0-9\u0966-\u096F]{1,2}(?![\w\u0966-\u096F])/g) ?? []
    const devaCited = [...nd.cited.deva, ...spokenCited.filter((c) => /[\u0966-\u096F]/.test(c))]
    ctx.check(nd.cited.n > 0 && spokenCited.length > 0 && devaCited.length === 0, `C23 under Devanagari numerals: ${nd.cited.n} citations and identifiers in the card's texts and titles, the tree's Link cells and the inspector, and ${spokenCited.length} in the spoken list, every one in Latin digits${devaCited.length ? ` (in Devanagari: ${devaCited.slice(0, 4).join(' | ')})` : ''}`)
    await ctx.shot('river-card-1440-light-devanagari-numerals', page.locator(CARD))
    await setNumerals(ctx, 'latin')
    await toRiver(ctx, REF)
    // labels=hi: the graha and sign keys the river draws are Devanagari (the rows' segment keys, the lanes' Guru and
    // Śani keys, the transit signs) and so are the card's sign line and its graha values; the level keys (MD, AD, PD),
    // `all 3`, `both` and `age` are the river's notation and stay Latin (IN-river §2). The shots are read for
    // collisions, clipping and mixed script
    await ctx.openTab('Overview')
    // the label mode the run stands in, put back after (IK wave 4 problem 20: a fixed `English` left the next step's
    // shots in another mode than the one it found)
    const was = await modeNow(ctx)
    await ctx.setMode('hi')
    try {
      await toRiver(ctx, REF)
      const hi = await page.evaluate(() => {
        const svg = document.querySelector('[data-inst="river"] svg.inst-svg')
        const own = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join('').trim()
        const all = (sel) => [...(svg?.querySelectorAll(sel) ?? [])].map(own).filter((t) => t !== '')
        // the lanes' keys among the keys (the rows' MD, AD, PD, `all 3` and `both` are br-k too): titled `… in gocara to X`
        const lane = [...(svg?.querySelectorAll('text.br-k') ?? [])].filter((t) => / in gocara to /.test(t.querySelector('title')?.textContent ?? '')).map(own)
        return { seg: all('text.br-lab'), lane, tr: all('text.br-tr-t'), sign: all('text[data-sign]'), vals: all('text.br-pc-v[data-pc="lord"], text.br-pc-v[data-pc="holds"], text.br-pc-v[data-pc="drishti"]') }
      })
      const deva = (t) => /^[\u0900-\u097F]+$/.test(t)
      const latinKey = /(?<![\p{L}])(?:Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)(?![\p{L}])/u
      const laneKeys = hi.lane
      ctx.check(
        hi.seg.length > 0 &&
          hi.seg.every(deva) &&
          laneKeys.length === 2 &&
          laneKeys.every(deva) &&
          hi.tr.length > 0 &&
          hi.tr.every(deva) &&
          hi.sign.length === 1 &&
          hi.sign[0].split(/\s+/).every(deva) &&
          hi.vals.length > 0 &&
          hi.vals.every((t) => /[\u0900-\u097F]/.test(t) || t === '—') &&
          !hi.vals.some((t) => latinKey.test(t)),
        `labels=hi: ${hi.seg.length} segment keys, the lanes' keys (${laneKeys.join(' ')}), ${hi.tr.length} transit signs and the card's sign line “${hi.sign.join('')}” in Devanagari; the card's graha values ${hi.vals.join(' · ')} with no Latin key${[...hi.seg, ...laneKeys, ...hi.tr].filter((t) => !deva(t)).length ? ` (not Devanagari: ${[...hi.seg, ...laneKeys, ...hi.tr].filter((t) => !deva(t)).slice(0, 4).join(' | ')})` : ''}`,
      )
      await ctx.shot('river-card-1440-labels-hi', page.locator(CARD))
      await setRows(ctx, true)
      await ctx.shot('river-card-rows-1440-labels-hi', page.locator(CARD))
      await ctx.setWindow(1280, 900)
      await settled(ctx, ID)
      await ctx.shot('river-card-rows-1280-labels-hi', page.locator(CARD))
      await setRows(ctx, false)
      await ctx.setWindow(1440, 900)
    } finally {
      await ctx.openTab('Overview')
      await ctx.setMode(was)
    }
    await toRiver(ctx, REF)
    // Increase Contrast (I6): --link-tint is --link-solid there, so the tint body is an outline and the legend's tint
    // swatch an outlined box; the OS preference and the High contrast theme alike
    for (const [how, on, off] of [
      ['prefers-contrast: more', () => page.emulateMedia({ contrast: 'more' }), () => page.emulateMedia({ contrast: 'no-preference' })],
      ['the hc-light theme', () => ctx.setTheme('hc-light'), () => ctx.setTheme('parchment-light')],
    ]) {
      await on()
      await settled(ctx, ID)
      const hc = await page.evaluate(riverTiers)
      ctx.check(
        hc.more && hc.tint !== null && hc.tint.fill === 'none' && hc.tint.stroke === hc.solid && hc.swTint !== null && hc.swTint.bg !== hc.swSolid && hc.swTint.border === hc.swSolid && hc.swTint.bw === '1px',
        `Increase Contrast (${how}): the tint body is an outline in the link's ink and the solid stays filled (tint fill ${hc.tint?.fill}, stroke ${hc.tint?.stroke}; solid ${hc.solid}; the legend's tint ${hc.swTint?.bg} in a ${hc.swTint?.bw} ${hc.swTint?.border} border)`,
      )
      await ctx.shot(`river-card-1440-increase-contrast-${how === 'the hc-light theme' ? 'hc-light' : 'media'}`, page.locator(CARD))
      await off()
    }
    await settled(ctx, ID)
    // the rule line's source, read in every pass (IN-river §1)
    const covRules = []
    let covState = ''
    const covRule = async (mode) => {
      const rule = await ruleLine(ctx)
      const w = await page.evaluate(() => window.innerWidth)
      covRules.push({ where: `${mode} · ${covState} at ${w}`, n: sourceCount(rule), rule })
    }
    // each state's setter names the pass for covRule
    const named = (states) => Object.fromEntries(Object.entries(states).map(([k, set]) => [k, async () => ((covState = k), set())]))
    // every pass runs with the tab's instant at now and the default window holding it, so the now pin and the age at it
    // are drawn, shot and read in each (review 1 item 19: the instant a step above left was outside the window, and no
    // pin was read; a pass's own scrub of `]` moves the instant on, so each mode puts it back: the Daśā view's Now)
    const atNow = async () => {
      await page.locator('.dx-vb .dx-now:visible').click()
      await page.waitForTimeout(450)
      await settled(ctx, ID)
      return toDefaultWindow(ctx)
    }
    await toRiver(ctx, REF)
    const dwCov = await atNow()
    const pinCov = await page.evaluate(pinAt, CARD)
    ctx.check(dwCov.ok && !!pinCov && /^now /.test(pinCov.label), `state coverage starts at now, the pin drawn (${pinCov ? `“${pinCov.label}”` : 'no pin'}; ${dwCov.md ?? dwCov.why})`)
    await stateCoverage(ctx, ID, {
      modes: {
        'Bhāva, the running Mahādaśā': async () => {
          await toRiver(ctx, null)
          await atNow()
          await covRule('rows off')
        },
        // IN-river §11.3: the three opt-in rows on where they are offered (none under an unknown time)
        'Bhāva with the opt-in rows': async () => {
          await toRiver(ctx, null)
          await setRows(ctx, true)
          await atNow()
          await covRule('rows on')
        },
      },
      states: named({
        'second chart': async () => {
          await secondChartTab(ctx)
          await toRiver(ctx, SECOND)
          return async () => toRiver(ctx, REF)
        },
        'labels=hi': async () => {
          await ctx.openTab('Overview')
          const was = await modeNow(ctx)
          await ctx.setMode('hi')
          return async () => {
            await ctx.openTab('Overview')
            await ctx.setMode(was)
          }
        },
        'unknown time': async () => {
          await toRiver(ctx, UNKNOWN)
          return async () => toRiver(ctx, REF)
        },
        'polar place': async () => {
          await toRiver(ctx, POLAR)
          return async () => toRiver(ctx, REF)
        },
        'reduced motion': async () => {
          await page.emulateMedia({ reducedMotion: 'reduce' })
          return async () => page.emulateMedia({ reducedMotion: 'no-preference' })
        },
        'numerals=devanagari': async () => {
          await setNumerals(ctx, 'devanagari')
          // the now pin's label and the age at it in the setting's digits
          await toRiver(ctx, null)
          const pin = await page.evaluate(pinAt, CARD)
          // the age's own words, its <title> left out
          const age = await page.evaluate((c) => {
            const t = document.querySelector(`${c} :is(svg.inst-svg, svg.br-axis-svg) text.br-age-t`)
            return t ? [...t.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join('') : null
          }, CARD)
          const deva = (t) => !!t && /[\u0966-\u096F]/.test(t) && !/[0-9]/.test(t)
          ctx.check(!!pin && /^now /.test(pin.label) && deva(pin.label) && deva(age), `numerals=devanagari: the now pin reads “${pin?.label ?? 'none'}” and the age at it “${age ?? 'none'}”, in Devanagari digits`)
          return async () => setNumerals(ctx, 'latin')
        },
        'increase contrast': async () => {
          await page.emulateMedia({ contrast: 'more' })
          return async () => page.emulateMedia({ contrast: 'no-preference' })
        },
      }),
      audit: { away: () => ctx.openTab('Overview'), back: () => toRiver(ctx, null), keys: ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'], noProbe: 'the river has no probe: its rows are its targets' },
      perf: { cold: () => coldSettled(ctx) },
      noonScopes: [CARD, 'aside.inspector'],
      // the companion: the Daśā view's tree, scanned with the card and the inspector under the unknown time
      companion: `${VIEW} table.dasha-tree`,
      eq: (mode, state) => eqCompanions(ctx, `${mode} · ${state}`),
      // the river prints the period starts a picked seed's span moves (IN-river §8): the scan must register them
      instants: true,
      // the inspector at a focus for the noon scan: the running mahādaśā, selected in the tree (its Starts, Ends and
      // derivation the seed's span moves, IN-river §8)
      focus: async () => {
        await page.locator(`${VIEW} table.dasha-tree tbody tr[aria-level="1"][aria-current="true"]`).first().click()
        await settled(ctx, ID)
      },
      // the two states of the river's own (outside the kit's five), read as they hold: the stored numerals and the now
      // pin in Devanagari digits; the page matching (prefers-contrast: more)
      holds: {
        'numerals=devanagari': async () => {
          const stored = await page.evaluate(async () => (await window.jyotish.getSettings()).value?.display?.format?.numerals ?? null)
          const pin = await page.evaluate(pinAt, CARD)
          const deva = !!pin && /[\u0966-\u096F]/.test(pin.label) && !/[0-9]/.test(pin.label)
          return { ok: stored === 'devanagari' && deva, read: `the stored numerals ${stored ?? 'unreadable'}; the now pin reads “${pin?.label ?? 'none'}”` }
        },
        'increase contrast': async () => {
          const on = await page.evaluate(() => matchMedia('(prefers-contrast: more)').matches)
          return { ok: on, read: `(prefers-contrast: more) ${on ? 'matches' : 'does not match'}` }
        },
      },
    })
    const covBad = covRules.filter((r) => r.n !== 1)
    ctx.check(covRules.length >= 12 && covBad.length === 0, `IN-river §1 in every state-coverage pass: the rule line sets ${SRC} exactly once (${covRules.length} passes${covBad.length ? `; ${covBad.slice(0, 3).map((r) => `${r.where}: ${r.n} times, “${r.rule}”`).join('; ')}` : ''})`)
    await toRiver(ctx, POLAR)
    await setRows(ctx, false)
    await toRiver(ctx, REF)
    await setRows(ctx, false)
    await devStrings(ctx, ID)
    await backOn(ctx, startedOn)
  })
}
