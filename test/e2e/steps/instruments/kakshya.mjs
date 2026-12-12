/**
 * T1-05 Kakṣyā Field (S10; docs/spec/redesign/IN-kakshya.md; INSTRUMENTS-PORT §6.2): the Aṣṭakavarga view's
 * instrument beside its tables, on the e2e's chart and on charts made through the intake sheet (Chennai 1980-03-16 with
 * the time unknown, the Tromsø chart).
 *
 * - S10-A1: the card takes what the grid leaves of the view (1100 px at 1440, 940 at 1280, less a classic scroll
 *   bar's gutter): 516 px beside the 576 px grid and 416 beside the 516 px one with overlay scroll bars, 11 px less with
 *   the e2e's classic bar; the field F is the card's body (the card less its 16 px padding a side), read from the drawn
 *   rim; Field in place at 1440, the opened F = 600 card across the row at 1280.
 * - T-TRAD: the grid and the prastāra as the pre-port build drew them (IN-kakshya §10), with the card open and
 *   collapsed; the Chart form's title above the fold at 1280 × 800 and 1440 × 900 (§1); T-COUNT and T-ANG from the
 *   drawn rings against the engine (marks per ring = its BAV total, Σ = the SAV sum, each mark at its slot's middle
 *   within 0.01°, the Lagna radial at the Lagna); T-EQ with the grid's SAV row and the prastāra; T-LINK both ways with
 *   the grid's row heads, its column heads and the prastāra's cells.
 * - T-EQ in Field: each of the seven rings with the prastāra, the prastāra's graha cycled by the grid's row heads.
 * - The title row and the rule line at 1280 and 1440 in every Śodhana step: Copy and Collapse inside the card and
 *   hittable, the stepper one width after the switch, the rule's statement shown, its tags the Settings catalogue's
 *   words (no setting code), its checks inside the line; the card at least its `data-min-w` (405 at 1280 beside a
 *   classic scroll bar).
 * - G in place at 1440 and the opened card at 1280 (G and Esc close it); Śodhana by D and ⇧D, its numerals the
 *   engine's rows and the grid's cells as drawn, one state with the grid's Śodhana; the mode and step kept by the tab
 *   over a view switch and a Strength segment switch (R-Q); a cell selects and never clears; Graha's preview goes when
 *   the focus changes, the keyboard leaves, or Esc; the unknown time (R-K: each value by its own engine key, the
 *   readout's `undetermined`, the working Lagna marked as the grid marks it, Śodhana offered, Houses marked).
 * - The kit's audits, T-DIR, Copy as text, T-IDLE, T-PERF (MORPH where it runs, at 1440; at 1280 G opens the card with
 *   no motion frame), the cold view switch and state coverage.
 */
import { PERF_BUDGET, auditInstrument, copyEqualsSpoken, countMarks, devStrings, eqCompanion, framesSince, idle, linkBothWays, noNoonValues, p95, pathVertices, perf, readingError, registry, settled, stateCoverage, tDir, traditionManifest, viewSwitch } from '../../lib/instruments.mjs'
import { newChart } from './karaka.mjs'

const ID = 'kakshya'
const CARD = `[data-inst="${ID}"]`
const SVG = `${CARD} svg.inst-svg`
// the showing tab's Aṣṭakavarga view (a view switched away stays in the DOM, hidden by its Activity)
const VIEW = '.tab-panel:not([style*="none"]) .view-ashtakavarga'
export const UNKNOWN = 'E2E Kakshya Chennai 1980-03-16, time unknown'
export const POLAR = 'E2E Kakshya Tromso 1995'
/** The kakṣyā order (BPHS 66; the prastāra's rows): slot k of a sign is this contributor's. */
const KAKSHYA = ['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo', 'As']
const GRID_ROWS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
/** The view's width with no scroll bar gutter, by window width (the workspace less its 10 px padding a side). */
const VIEW_W = { 1440: 1100, 1280: 940 }
/** The shipped grid's width, by window width (IN-kakshya §10's manifest). */
const GRID_W = { 1440: 576, 1280: 516 }

/**
 * T-TRAD: the grid and the prastāra cards as the pre-port build drew them on the e2e's chart (IN-kakshya §10, captured
 * by the pre-port step at 1280 × 800 and 1440 × 900).
 */
const GRID_HEADERS = ['Graha', 'Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi', 'Total', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'SAV']
const GRID_REGIONS = ['section: Aṣṭakavarga अष्टकवर्ग', 'radiogroup: Columns', 'radiogroup: Śodhana', 'table: Bhinnāṣṭakavarga points by sign', ...Array(8).fill('img: matches the expected total')]
const PR_HEADERS = ['Contributor', 'Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi', 'Total', 'Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo', 'As', 'BAV']
const PR_REGIONS = ['section: Prastāra प्रस्तार Su Sūrya', 'table: Prastāra of Sūrya: contributors in kakṣyā order by sign', 'img: every column equals the BAV row']
const TRAD = {
  grid: {
    1280: {
      regions: GRID_REGIONS,
      headers: GRID_HEADERS,
      segment: null,
      w: 516,
      visible: true,
    },
    1440: {
      regions: GRID_REGIONS,
      headers: GRID_HEADERS,
      segment: null,
      w: 576,
      visible: true,
    },
  },
  prastara: {
    1280: {
      regions: PR_REGIONS,
      headers: PR_HEADERS,
      segment: null,
      w: 516,
      visible: true,
    },
    1440: {
      regions: PR_REGIONS,
      headers: PR_HEADERS,
      segment: null,
      w: 576,
      visible: true,
    },
  },
}

/** The chart tab of a name (none: the one showing), then its Aṣṭakavarga view with the field audited. */
export async function toAv(ctx, name) {
  const page = ctx.page
  if (name) {
    await page
      .getByRole('tablist', { name: 'Open charts' })
      .getByRole('tab', {
        name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      })
      .first()
      .click()
    await page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
  }
  await ctx.openTab('Aṣṭakavarga')
  await page.locator(`${VIEW} ${CARD}`).waitFor()
  await settled(ctx, ID)
}

/** The engine's Aṣṭakavarga, Lagna and unknown-time keys for a saved chart under the settings in force. */
async function engineAv(ctx, name) {
  return ctx.page.evaluate(async (n) => {
    const api = window.jyotish
    const s = (await api.listCharts()).value.find((c) => c.name === n)
    const file = (await api.loadChart(s.id)).value
    const r = await api.computeChart({
      input: file.input,
      settings: (await api.getSettings()).value.calc,
    })
    return r.ok
      ? {
          av: r.value.ashtakavarga,
          lagna: r.value.lagna,
          indeterminate: r.value.indeterminate ?? [],
        }
      : null
  }, name)
}

/**
 * In the page: the field as drawn. The card's and the tables column's boxes, the workspace's scroll bar gutter (0 with
 * overlay scroll bars), the card's padding and border across (`sides`), whether the card is opened across the row, F
 * (the rim's 2r + 1), the mode and the Śodhana stepper, each ring's path (`data-g`, `data-slots`, its pieces
 * and `d`), the open strokes, the numerals by sign, the Varies rules, the Lagna radial, the hit keys and the caption
 * lines (the runs of one baseline joined by a space).
 */
export function fieldFacts() {
  const view = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga')
  const card = view?.querySelector('[data-inst="kakshya"]')
  const svg = card?.querySelector('svg.inst-svg')
  const host = card?.closest('.kx-host')
  const side = view?.querySelector('.av-side')
  const cols = view?.querySelector('.av-cols')
  const ws = view?.closest('.workspace')
  if (!card || !host || !side || !cols || !ws) return null
  const r2 = (v) => Math.round(v * 100) / 100
  const box = (el) => {
    const b = el.getBoundingClientRect()
    return { x: r2(b.left), y: r2(b.top), w: r2(b.width), h: r2(b.height) }
  }
  const pieces = (p) => (p.getAttribute('d')?.match(/M/g) ?? []).length
  // a caption line: the runs of one baseline on one side of the body (a left and a right row may share a baseline)
  const lines = new Map()
  const half = Number(svg?.getAttribute('width') ?? 0) / 2
  for (const t of svg?.querySelectorAll('text.kx-cap') ?? []) {
    const at = `${Number(t.getAttribute('x')) < half ? 'l' : 'r'} ${t.getAttribute('y')}`
    lines.set(at, [...(lines.get(at) ?? []), (t.firstChild?.nodeValue ?? '').trim()])
  }
  const shod = card.querySelector('button.kx-shod')
  const mode = card.querySelector('[role="radiogroup"][aria-label="Kakṣyā Field mode"] label.on')
  const rims = [...(svg?.querySelectorAll('circle.inst-fr') ?? [])].map((c) => Number(c.getAttribute('r')))
  const cs = getComputedStyle(card)
  return {
    card: box(card),
    side: box(side),
    cols: box(cols),
    gutter: ws.offsetWidth - ws.clientWidth,
    sides: [cs.paddingLeft, cs.paddingRight, cs.borderLeftWidth, cs.borderRightWidth].reduce((a, v) => a + parseFloat(v), 0),
    opened: host.classList.contains('kx-open'),
    collapsed: card.classList.contains('inst-collapsed'),
    F: rims.length ? r2(2 * Math.max(...rims) + 1) : null,
    mode: mode?.textContent?.trim() ?? null,
    // the hit layer's name (Latin letters, IN-kakshya §8)
    label: svg?.getAttribute('aria-label') ?? null,
    shod: shod
      ? {
          text: shod.textContent.trim(),
          pressed: shod.getAttribute('aria-pressed'),
          step: shod.getAttribute('data-step'),
          title: shod.getAttribute('title') ?? '',
        }
      : null,
    note: card.querySelector('.inst-note')?.textContent?.trim() ?? '',
    rings: [...(svg?.querySelectorAll('path.kx-rk:not([data-loupe])') ?? [])].map((p) => ({
      g: p.getAttribute('data-g'),
      slots: p.getAttribute('data-slots'),
      pieces: pieces(p),
      d: p.getAttribute('d'),
    })),
    open: [...(svg?.querySelectorAll('path.kx-rk-o:not([data-loupe])') ?? [])].map((p) => ({ g: p.getAttribute('data-g'), pieces: pieces(p) })),
    nums: Object.fromEntries([...(svg?.querySelectorAll('text[data-s]') ?? [])].filter((t) => t.hasAttribute('data-sav') || t.hasAttribute('data-shod')).map((t) => [t.getAttribute('data-s'), (t.firstChild?.nodeValue ?? '').trim()])),
    same: svg?.querySelectorAll('text.kx-same').length ?? 0,
    vy: svg?.querySelectorAll('line.kx-vy[data-sav="undetermined"]').length ?? 0,
    // the sign-band Varies rules by sign (a SAV or a Śodhana step's numeral)
    vyAt: [...(svg?.querySelectorAll('line.kx-vy[data-s]') ?? [])].map((l) => Number(l.getAttribute('data-s'))),
    loupe: svg?.querySelector('[data-loupe]')?.getAttribute('data-loupe') ?? null,
    // the loupe's fan: its eight slot lords, and its magnification in the top-left caption
    lords: svg?.querySelectorAll('text.kx-lord').length ?? 0,
    lgv: [...(svg?.querySelectorAll('line.kx-lgv') ?? [])].map((l) => l.getAttribute('data-varies')),
    lagna: [...(svg?.querySelectorAll('line.kx-lg-l') ?? [])].map((l) => [
      [Number(l.getAttribute('x1')), Number(l.getAttribute('y1'))],
      [Number(l.getAttribute('x2')), Number(l.getAttribute('y2'))],
    ]),
    hits: [...(svg?.querySelectorAll('rect.inst-hit') ?? [])].map((h) => h.getAttribute('data-hit')),
    caption: [...lines.values()].map((ws) => ws.join(' ')),
  }
}

/**
 * T-EQ, the field (in the page; self-contained): the sign band's SAV numerals (`vy` where the Varies rule stands in the
 * numeral's place: no figure is drawn) and the slots of the ring of the graha the prastāra shows (the grid's current
 * row; in Field one of seven), `o` an open slot, by key.
 */
function readField() {
  const view = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga')
  const svg = view?.querySelector('[data-inst="kakshya"] svg.inst-svg')
  const out = {}
  for (const t of svg?.querySelectorAll('text[data-sav]') ?? []) out[`SAV ${t.getAttribute('data-s')}`] = (t.firstChild?.nodeValue ?? '').trim()
  for (const l of svg?.querySelectorAll('line.kx-vy[data-sav="undetermined"]') ?? []) out[`SAV ${l.getAttribute('data-s')}`] = 'vy'
  const rows = [...(view?.querySelectorAll('table.avg tbody tr') ?? [])]
  const g = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'][rows.findIndex((tr) => tr.classList.contains('on'))]
  const ring = svg?.querySelector(`path.kx-rk[data-g="${g}"]:not([data-loupe])`)
  const slots = ring?.getAttribute('data-slots') ?? ''
  for (let s = 0; s < 12; s++) for (let k = 0; k < 8; k++) out[`${g} ${k}:${s}`] = slots[8 * s + k] ?? 'absent'
  return out
}

/** The grid's cells of a row as drawn (1-based: the seven grahas, then SAV), by sign, screen-reader words left out. */
async function gridRow(ctx, row) {
  return ctx.page.evaluate(
    ([v, r]) =>
      [...document.querySelectorAll(`${v} table.avg tbody tr:nth-child(${r}) td:not(.avg-total)`)].map((td) => {
        const c = td.cloneNode(true)
        for (const h of c.querySelectorAll('.visually-hidden, .sr-text')) h.remove()
        return c.textContent.trim()
      }),
    [VIEW, row],
  )
}

/**
 * The card's title row and rule line (in the page): the card's box and `data-min-w`; Copy as text, Collapse, the mode
 * switch and the stepper (each box, and whether a point at its centre reaches it); how far the row overflows past the
 * kit's own 6 px for Collapse (instruments.css `.inst-col`: its glyph 6 px in from the padding edge); the rule line's
 * shown statement, whether its box clips it, its tags (no-break spaces as spaces) and checks (their visible words),
 * and their right edge against the line's.
 */
function chromeFacts() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga [data-inst="kakshya"]')
  if (!card) return null
  const r2 = (v) => Math.round(v * 100) / 100
  const box = (el) => {
    if (!el) return null
    const b = el.getBoundingClientRect()
    const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
    return { x0: r2(b.left), x1: r2(b.right), w: r2(b.width), hit: !!top && (top === el || el.contains(top)) }
  }
  const head = card.querySelector('.inst-h')
  const rule = card.querySelector('.inst-rule')
  const what = rule?.querySelector('.inst-rl-what')
  const words = (el) => {
    const c = el?.cloneNode(true)
    for (const h of c?.querySelectorAll('.visually-hidden') ?? []) h.remove()
    return (c?.textContent ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim()
  }
  const col = card.querySelector('.inst-h .inst-col')
  const colMargin = col ? -parseFloat(getComputedStyle(col).marginRight) : 0
  const lastRight = Math.max(...[...(rule?.children ?? [])].map((c) => c.getBoundingClientRect().right))
  return {
    card: box(card),
    minW: Number(card.getAttribute('data-min-w')),
    copy: box(card.querySelector('.inst-h button[aria-label$=" as text"]')),
    collapse: box(col),
    seg: box(card.querySelector('.inst-h [role="radiogroup"]')),
    shod: box(card.querySelector('.inst-h button.kx-shod')),
    overflow: head ? r2(head.scrollWidth - head.clientWidth - colMargin) : null,
    shown: words(what?.querySelector('[aria-hidden="true"]')),
    clipped: what ? r2(what.scrollWidth - what.clientWidth) : null,
    tags: [...(rule?.querySelectorAll('.inst-tag') ?? [])].map(words),
    checks: [...(rule?.querySelectorAll('.inst-rl-chk') ?? [])].map(words),
    past: rule ? r2(lastRight - rule.getBoundingClientRect().right) : null,
  }
}

/**
 * The readout and the working Lagna's mark (in the page): the readout's lines (its runs by baseline, joined by a space),
 * its undetermined word's box and the Varies rule under it; the `kx-lgv` bar, its sign's label (its box, class, ink and
 * weight), that sign's SAV Varies rule, and the grid's Lagna head's ink and weight.
 */
function unknownFacts() {
  const view = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga')
  const svg = view?.querySelector('[data-inst="kakshya"] svg.inst-svg')
  if (!svg) return null
  const byY = new Map()
  for (const t of svg.querySelectorAll('text.kx-ro')) byY.set(t.getAttribute('y'), [...(byY.get(t.getAttribute('y')) ?? []), t])
  const lines = [...byY.entries()].sort((a, b) => Number(a[0]) - Number(b[0])).map(([, ts]) => ts.sort((a, b) => Number(a.getAttribute('x')) - Number(b.getAttribute('x'))).map((t) => (t.firstChild?.nodeValue ?? '').trim()).join(' '))
  const word = [...svg.querySelectorAll('text.kx-ro')].find((t) => (t.firstChild?.nodeValue ?? '').trim() === 'undetermined')
  const wb = word?.getBBox()
  const rules = [...svg.querySelectorAll('line.kx-vy[data-ro]')].map((l) => ({ ro: l.getAttribute('data-ro'), x1: Number(l.getAttribute('x1')), x2: Number(l.getAttribute('x2')), y: Number(l.getAttribute('y1')) }))
  const bar = svg.querySelector('line.kx-lgv')
  const s = bar?.getAttribute('data-varies')
  const label = svg.querySelector(`text.kx-sgn[data-sign="${s}"]`)
  const lb = label?.getBBox()
  const savRule = svg.querySelector(`line.kx-vy[data-s="${s}"]`)
  const head = view.querySelector('table.avg thead th.lg')
  const cs = label ? getComputedStyle(label) : null
  const bs = bar ? getComputedStyle(bar) : null
  const hs = head ? getComputedStyle(head) : null
  return {
    lines,
    word: wb ? { x0: wb.x, x1: wb.x + wb.width, base: Number(word.getAttribute('y')) } : null,
    rules,
    bar: bar ? { x1: Number(bar.getAttribute('x1')), x2: Number(bar.getAttribute('x2')), y: Number(bar.getAttribute('y1')), ink: bs.stroke, width: bs.strokeWidth, dash: bs.strokeDasharray } : null,
    label: lb ? { x0: lb.x, x1: lb.x + lb.width, y0: lb.y, y1: lb.y + lb.height, cls: label.getAttribute('class'), ink: cs.fill, weight: cs.fontWeight } : null,
    savRuleY: savRule ? Number(savRule.getAttribute('y1')) : null,
    head: hs ? { ink: hs.color, weight: hs.fontWeight } : null,
  }
}

/**
 * T-EQ, the tables (in the page): the grid's SAV row (`vy` a cell the birth time may change, which the field draws as
 * its Varies rule) and the prastāra's cells (`on` a point; `o` each cell of a row whose head is marked as moved by the
 * birth time), by sign, for the graha the prastāra shows (the grid's current row). Screen-reader words are left out.
 */
function readTables() {
  const view = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga')
  const text = (el) => {
    const c = el.cloneNode(true)
    for (const h of c.querySelectorAll('.visually-hidden, .sr-text')) h.remove()
    return c.textContent.replace(/\s+/g, ' ').trim()
  }
  const out = {}
  const sav = [...(view?.querySelectorAll('table.avg tbody tr.sav td:not(.avg-total)') ?? [])]
  sav.forEach((td, s) => (out[`SAV ${s}`] = td.classList.contains('vy') ? 'vy' : text(td)))
  const rows = [...(view?.querySelectorAll('table.avg tbody tr') ?? [])]
  const g = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'][rows.findIndex((tr) => tr.classList.contains('on'))]
  const pr = [...(view?.querySelectorAll('table.pr tbody tr') ?? [])].slice(0, 8)
  pr.forEach((tr, k) => {
    const open = !!tr.querySelector('th .vy')
    const cells = [...tr.querySelectorAll('td.on, td.off')].slice(0, 12)
    cells.forEach((td, s) => (out[`${g} ${k}:${s}`] = open ? 'o' : td.classList.contains('on') ? '1' : '0'))
  })
  return out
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

/** A key in the drawing (its one Tab stop focused first), the change settled. */
export async function key(ctx, k) {
  await ctx.page.locator(`${SVG} [tabindex="0"]`).first().focus()
  await ctx.page.keyboard.press(k)
  await settled(ctx, ID)
}

/** The field back at rest: Graha, no Śodhana step. */
export async function atRest(ctx) {
  for (let i = 0; i < 4; i++) {
    const f = await ctx.page.evaluate(fieldFacts)
    if (f.mode === 'Field') await key(ctx, 'g')
    else if (f.shod && f.shod.pressed === 'true') await key(ctx, 'd')
    else return
  }
}

/** A cold mount of the field: a view switch away and back by the view keys (the Activity shows the mount again), audited. */
async function switchBack(ctx) {
  const page = ctx.page
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await page.keyboard.press('1')
  await page.locator('.tab-panel:not([style*="none"]) .view-overview').waitFor()
  await page.keyboard.press('5')
  await settled(ctx, ID)
  return page
}

/** Copy as text back at rest (`data-state="idle"`), so the next copy, or the idle watch, starts from a still card. */
async function copyIdle(ctx) {
  const sel = `${VIEW} ${CARD} .inst-h button[aria-label$=" as text"]`
  await ctx.page.waitForFunction((s) => document.querySelector(s)?.getAttribute('data-state') === 'idle', sel, { timeout: 5000 })
}

/**
 * S10-A1 at a window width (the facts `f`): the grid at its shipped width, the card what the grid leaves of the view
 * (the view the workspace less its scroll bar gutter), and the field the card's body.
 */
const sized = (f, w) => f.side.w === GRID_W[w] && Math.abs(f.cols.w + f.gutter - VIEW_W[w]) < 0.5 && Math.abs(f.card.w - (f.cols.w - 8 - f.side.w)) < 0.5 && f.F === f.card.w - f.sides

/**
 * T-COUNT and T-ANG from the drawn rings against the engine: each ring's `data-slots` is the engine's prastāra in
 * kakṣyā order, its pieces the BAV row's total, each piece's two vertices at its slot's middle (30s + 3.75k + 1.875)
 * within 0.01° under the registered sky frame.
 */
async function ringsAgainstEngine(ctx, label, eng, f) {
  const def = (await registry(ctx, ID)).frameDefs.sky
  const bad = []
  let total = 0
  for (const r of f.rings) {
    const want = Array.from({ length: 96 }, (_, i) => (eng.av.prastara[r.g][KAKSHYA[i % 8]][Math.floor(i / 8)] === 1 ? '1' : '0')).join('')
    const bav = eng.av.bav[r.g].reduce((a, b) => a + b, 0)
    if (r.slots !== want) bad.push(`${r.g} data-slots differ from the prastāra`)
    total += r.pieces
    const mids = [...want].flatMap((c, i) => (c === '1' ? [30 * Math.floor(i / 8) + 3.75 * (i % 8) + 1.875] : []))
    const vs = pathVertices(r.d) ?? []
    if (vs.length !== mids.length || r.pieces !== bav) bad.push(`${r.g}: ${vs.length} pieces read, ${r.pieces} drawn, ${mids.length} points in the prastāra, BAV ${bav}`)
    let worst = 0
    vs.forEach((piece, i) => {
      for (const pt of piece) {
        const e = readingError(def, mids[i], pt)
        worst = Math.max(worst, e ? e.deg : Infinity)
      }
    })
    if (worst > 0.01) bad.push(`${r.g}: a mark ${worst.toFixed(4)}° from its slot's middle`)
  }
  const reg = await countMarks(ctx, ID, `marks:${f.rings[0]?.g}`)
  ctx.check(
    f.rings.length > 0 && bad.length === 0 && reg.registered === eng.av.bav[f.rings[0].g].reduce((a, b) => a + b, 0),
    `${label}: T-COUNT and T-ANG, ${f.rings.length} rings (${f.rings.map((r) => `${r.g} ${r.pieces}`).join(', ')}; Σ ${total}), each ring's slots the engine's prastāra, its marks its BAV total, every mark at its slot's middle within 0.01°${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`,
  )
  return total
}

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await tabs.getByRole('tab', { selected: true }).getAttribute('aria-label')
  const ref = (await page.locator('.chart-header .chart-name').first().textContent())?.trim() ?? ''
  let eng = null

  await ctx.step('Kakṣyā Field: S10-A1 sizes beside the grid; T-TRAD; T-COUNT, T-ANG and T-EQ against the engine and the tables', async () => {
    await ctx.setWindow(1440, 900)
    await toAv(ctx, null)
    await atRest(ctx)
    eng = await engineAv(ctx, ref)
    // S10-A1: the card takes what the tables leave; the field is the body's width
    const sizes = {}
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await settled(ctx, ID)
      sizes[w] = await page.evaluate(fieldFacts)
    }
    await ctx.setWindow(1440, 900)
    await settled(ctx, ID)
    const s = sizes
    const said = (w) => ({ view: s[w].cols.w, gutter: s[w].gutter, card: s[w].card.w, tables: s[w].side.w, sides: s[w].sides, F: s[w].F })
    console.log(`S10-A1 ${JSON.stringify({ 1440: said(1440), 1280: said(1280) })}`)
    // the card's title is two words (round 1 drew `KakṣyāField`), and the rule names the classical source (IN-kakshya §8)
    const words = await page.evaluate((c) => {
      const h = document.querySelector(`${c} .inst-t`)?.cloneNode(true)
      h?.querySelector('.inst-deva')?.remove()
      const rule = document.querySelector(`${c} .inst-rule .inst-rl-what .visually-hidden`)
      return { title: (h?.textContent ?? '').replace(/\u00a0/g, ' ').trim(), rule: (rule?.textContent ?? '').trim() }
    }, CARD)
    ctx.check(words.title === 'Kakṣyā Field' && words.rule.endsWith(' · Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31'), `the card's title “${words.title}” and its rule's source “${words.rule.split(' · ').pop()}”`)
    ctx.check(
      [1440, 1280].every((w) => s[w].lords === 8 && s[w].caption.some((l) => /^loupe × \d$/.test(l))),
      `the loupe's fan at both sizes (IN-kakshya §4): ${[1440, 1280].map((w) => `${w}: ${s[w].lords} lords, “${s[w].caption.find((l) => l.startsWith('loupe')) ?? 'no loupe ×'}”`).join('; ')}`,
    )
    // under Devanagari labels, with the app's fonts: the fan at both sizes (the unit test's text widths are an upper bound
    // and record none at F = 384), and the frame caption's sign or Lagna in the label script (IN-kakshya §4, §6)
    {
      const was = await modeNow(ctx)
      await ctx.setMode('hi')
      const hi = {}
      for (const w of [1440, 1280]) {
        await ctx.setWindow(w, 900)
        await toAv(ctx, null)
        hi[w] = await page.evaluate(fieldFacts)
      }
      await ctx.openTab('Overview')
      await ctx.setMode(was)
      await ctx.setWindow(1440, 900)
      await toAv(ctx, null)
      ctx.check(
        [1440, 1280].every((w) => hi[w].lords === 8 && /^Sky · [\u0900-\u097f]+ (top|east)$/.test(hi[w].caption[0] ?? '')),
        `under Devanagari labels: ${[1440, 1280].map((w) => `${w} (F = ${hi[w].F}): ${hi[w].lords} lords, “${hi[w].caption[0]}”, “${hi[w].caption.find((l) => l.startsWith('loupe')) ?? 'no loupe ×'}”`).join('; ')}`,
      )
    }
    ctx.check(
      sized(s[1440], 1440) && sized(s[1280], 1280) && s[1440].card.x < s[1440].side.x && Math.abs(s[1440].card.y - s[1440].side.y) < 0.5,
      `S10-A1: the field card beside the tables at their shipped widths, its top level with theirs, taking what they leave of the view, its field its body: ${[1440, 1280].map((w) => `${w}: view ${s[w].cols.w} + gutter ${s[w].gutter} (${VIEW_W[w]}), tables ${s[w].side.w} (${GRID_W[w]}), card ${s[w].card.w} (${VIEW_W[w] - s[w].gutter - 8 - GRID_W[w]}), F ${s[w].F} (card less ${s[w].sides})`).join('; ')}`,
    )
    // T-TRAD: the grid and the prastāra unchanged by the field, open and with the card collapsed
    for (const collapsed of [false, true]) {
      if (collapsed) await page.locator(`${CARD} .inst-col`).click()
      for (const [k, sel] of [
        ['grid', `${VIEW} section.av-main`],
        ['prastara', `${VIEW} section.av-pr`],
      ])
        await traditionManifest(ctx, 'assert', { companion: sel, instrument: `${VIEW} ${CARD}` }, TRAD[k])
    }
    await page.locator(`${CARD} .inst-col`).click()
    await settled(ctx, ID)
    // T-TRAD, the Chart form (the companion's rāśi chart): under the field card, its title above the fold at both sizes
    // (the card is as tall as its field, IN-kakshya §1)
    await traditionManifest(ctx, 'capture', { companion: `${VIEW} section.av-form`, instrument: `${VIEW} ${CARD}` })
    for (const [w, h] of [
      [1280, 800],
      [1440, 900],
    ]) {
      await ctx.setWindow(w, h)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      await settled(ctx, ID)
      const form = await page.evaluate(
        ([v, c]) => {
          const title = document.querySelector(`${v} section.av-form h3`)?.getBoundingClientRect()
          const card = document.querySelector(`${v} ${c}`)?.getBoundingClientRect()
          return title && card ? { top: Math.round(title.top), bottom: Math.round(title.bottom), card: Math.round(card.bottom), x: Math.round(title.left), cx: Math.round(card.left), vh: innerHeight } : null
        },
        [VIEW, CARD],
      )
      ctx.check(!!form && form.top > form.card && form.bottom <= form.vh && Math.abs(form.x - form.cx) < 40, `T-TRAD at ${w} × ${h}: the Chart form's title under the field card (${form?.top} > ${form?.card}) and above the fold (${form?.bottom} ≤ ${form?.vh})`)
    }
    await ctx.setWindow(1440, 900)
    await settled(ctx, ID)
    // T-COUNT, T-ANG: Graha's ring, then Field's seven; Σ marks = the SAV sum
    const graha = await page.evaluate(fieldFacts)
    await ringsAgainstEngine(ctx, 'Graha at 1440', eng, graha)
    await key(ctx, 'g')
    const field = await page.evaluate(fieldFacts)
    const sum = await ringsAgainstEngine(ctx, 'Field at 1440', eng, field)
    const sav = eng.av.sav.reduce((a, b) => a + b, 0)
    ctx.check(field.rings.length === 7 && sum === sav && sav === eng.av.expectedTotals.sav, `Field: Σ marks ${sum} = the SAV sum ${sav} = the engine's expected total ${eng.av.expectedTotals.sav}`)
    // the Lagna radial at the Lagna's longitude
    const def = (await registry(ctx, ID)).frameDefs.sky
    const lgErr = Math.max(...field.lagna.flat().map((pt) => readingError(def, eng.lagna.lon, pt)?.deg ?? Infinity))
    ctx.check(field.lagna.length > 0 && lgErr <= 0.01, `T-ANG: the Lagna radial (${field.lagna.length} pieces) at the Lagna's ${eng.lagna.lon.toFixed(4)}°, every end within 0.01° (${lgErr.toFixed(5)}°)`)
    await key(ctx, 'g')
    // T-EQ: the SAV numerals with the grid's SAV row, the ring's slots with the prastāra's cells
    await eqCompanion(ctx, 'T-EQ at rest, the e2e chart', readField, readTables)
    const nums = (await page.evaluate(fieldFacts)).nums
    ctx.check(Object.keys(nums).length === 12 && eng.av.sav.every((v, i) => nums[i] === String(v)), `the sign band's numerals are the engine's SAV (${Object.values(nums).join(' ')})`)
    // T-EQ in Field: every ring with the prastāra (§6.2 `every mark ↔ prastāra cell`), the prastāra's graha cycled
    // through the seven by the grid's row heads; then the selection as it was
    {
      const g0 = (await page.evaluate(fieldFacts)).rings[0].g
      const sel0 = (await page.locator(`${SVG} rect.inst-hit[aria-pressed="true"]`).count()) > 0
      const head = (g) => page.locator(`${VIEW} table.avg tbody tr:nth-child(${GRID_ROWS.indexOf(g) + 1}) th button.avg-row`)
      await key(ctx, 'g')
      for (const g of GRID_ROWS) {
        await head(g).click()
        await page.mouse.move(2, 2)
        await settled(ctx, ID)
        await eqCompanion(ctx, `T-EQ in Field, ${g}'s ring and the prastāra of ${g}`, readField, readTables)
      }
      await key(ctx, 'g')
      await head(g0).click()
      if (!sel0) await page.keyboard.press('Escape')
      await page.mouse.move(2, 2)
      await settled(ctx, ID)
      const back = await page.evaluate(fieldFacts)
      const sel = (await page.locator(`${SVG} rect.inst-hit[aria-pressed="true"]`).count()) > 0
      ctx.check(back.mode === 'Graha' && back.rings[0]?.g === g0 && sel === sel0, `after the Field T-EQ the field is back on ${back.rings[0]?.g} (${g0}) in ${back.mode}, selected ${sel} (${sel0})`)
    }
    for (const [w, th] of [
      [1440, 'parchment-light'],
      [1280, 'parchment-dark'],
      [1440, 'parchment-dark'],
      [1280, 'parchment-light'],
    ]) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(th)
      await settled(ctx, ID)
      await ctx.shot(`kakshya-card-${w}-${th}`, page.locator(CARD))
      await ctx.shot(`kakshya-view-${w}-${th}`, page.locator(`${VIEW} .av-cols`))
      // the card's foot (its rule line), under the window's fold at this height
      await page.locator(`${CARD} .inst-rule`).evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await ctx.shot(`kakshya-rule-${w}-${th}`, page.locator(`${CARD} .inst-rule`))
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
    await settled(ctx, ID)
  })

  await ctx.step('Kakṣyā Field: the title row and the rule line at 1280 and 1440 in every Śodhana step; data-min-w', async () => {
    await toAv(ctx, ref)
    await atRest(ctx)
    // the setting codes a tag must never print (IN-kakshya §7; ruling 14)
    const RAW = /^(bphs|varahamihira|bphsLiteralText|digit|rekha-bindu|glyph)$/
    const SHORT = 'Rule · Kakṣyā 8 × 3°45′ · stroke = a point'
    const bad = []
    const seen = []
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      await settled(ctx, ID)
      const f = await page.evaluate(fieldFacts)
      const widths = []
      for (const step of ['rest', 'bav', 'trikona', 'ekadhipatya']) {
        const c = await page.evaluate(chromeFacts)
        const at = `${w} ${step}`
        widths.push(c.shod.w)
        for (const [name, b] of [
          ['Copy as text', c.copy],
          ['Collapse', c.collapse],
          ['the stepper', c.shod],
          ['the mode switch', c.seg],
        ])
          if (!b || b.x0 < c.card.x0 - 0.5 || b.x1 > c.card.x1 + 0.5 || !b.hit) bad.push(`${at}: ${name} ${b ? `${b.x0}–${b.x1} of the card's ${c.card.x0}–${c.card.x1}, hittable ${b.hit}` : 'absent'}`)
        if (c.overflow > 0.5) bad.push(`${at}: the title row overflows by ${c.overflow} px`)
        if (!(c.seg && c.shod && c.seg.x1 <= c.shod.x0)) bad.push(`${at}: the stepper is not after the mode switch`)
        if (!c.shown.startsWith(SHORT.slice(0, 'Rule · Kakṣyā 8 × 3°45′'.length)) || c.clipped > 0.5) bad.push(`${at}: the rule shows “${c.shown}” (clipped ${c.clipped} px)`)
        if (c.tags.length === 0 || c.tags[0] !== 'BAV BPHS' || c.tags.some((t) => t.split(' ').some((x) => RAW.test(x)))) bad.push(`${at}: tags ${c.tags.join(' | ')}`)
        if (c.checks.length === 0 || c.past > 0.5) bad.push(`${at}: checks ${c.checks.join(' | ')} end ${c.past} px past the line`)
        if (step === 'rest') seen.push(`${w}: card ${c.card.w} (min ${c.minW}, gutter ${f.gutter}), “${c.shown}”, [${c.tags.join('] [')}], ${c.checks.join(' · ')}`)
        if (step === 'trikona') await ctx.shot(`kakshya-title-${w}-trikona`, page.locator(`${CARD} .inst-h`))
        await key(ctx, 'd')
      }
      if (Math.max(...widths) - Math.min(...widths) > 0.5) bad.push(`${w}: the stepper's width moves with the step (${widths.join(', ')})`)
      // the rule line's statement at both sizes: at least the short form
      const c = await page.evaluate(chromeFacts)
      if (c.shown.length < SHORT.length) bad.push(`${w}: the rule shows only “${c.shown}”`)
      // the card's least width (`data-min-w`): never wider than the card; at 1280 beside a classic bar, the card itself
      if (c.card.w < c.minW - 0.5 || (w === 1280 && f.gutter === 11 && Math.abs(c.card.w - c.minW) > 0.5)) bad.push(`${w}: card ${c.card.w} px, data-min-w ${c.minW}`)
      await ctx.shot(`kakshya-rule-line-${w}`, page.locator(`${CARD} .inst-rule`))
    }
    await ctx.setWindow(1440, 900)
    await settled(ctx, ID)
    ctx.check(
      bad.length === 0,
      `the title row and the rule line in every Śodhana step at 1440 and 1280: Copy as text and Collapse inside the card and hittable, the stepper one width after the switch, the rule's statement shown and unclipped, its tags the catalogue's words, its checks inside the line; the card at least its data-min-w (${seen.join('; ')})${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`,
    )
  })

  await ctx.step('Kakṣyā Field: T-LINK with the grid; G in place at 1440 and the opened card at 1280; Śodhana by D and ⇧D; the mode and step kept by the tab', async () => {
    await toAv(ctx, ref)
    await atRest(ctx)
    const f0 = await page.evaluate(fieldFacts)
    const g = f0.rings[0].g
    const s = eng.lagna.sign
    const row = GRID_ROWS.indexOf(g) + 1
    await linkBothWays(ctx, 'T-LINK', {
      instr: `${SVG} rect.inst-hit[data-hit="${g}:${s}"]`,
      companion: `${VIEW} table.avg tbody tr:nth-child(${row}) th button.avg-row`,
      linked: '[data-linked]',
      selected: '[aria-pressed="true"]',
      inspector: 'aside.inspector',
      key: {
        Su: 'Sūrya',
        Mo: 'Candra',
        Ma: 'Maṅgala',
        Me: 'Budha',
        Ju: 'Guru',
        Ve: 'Śukra',
        Sa: 'Śani',
      }[g],
    })
    // a slot of the prastāra's graha links its prastāra cell; the cell links the slot back
    await page.locator(`${SVG} rect.inst-hit[data-hit="${g}:${s}"]`).hover()
    const cellLinked = await page.locator(`${VIEW} table.pr td.lk`).count()
    await page.locator(`${VIEW} table.pr tbody tr:nth-child(1) td.on, ${VIEW} table.pr tbody tr:nth-child(1) td.off`).first().hover()
    const slotLinked = await page.locator(`${SVG} [class~="kx-on"]`).count()
    await page.mouse.move(2, 2)
    ctx.check(cellLinked === 1 && slotLinked === 1, `T-LINK: a slot of ${g}'s ring (the prastāra's graha) marks its one prastāra cell (${cellLinked}), a prastāra cell its slot (${slotLinked} marked)`)
    // a cell marks its sign's column head in the grid; a column head marks its sign in the field and moves the loupe
    // there (the grid's columns in sign order, so sign s is head s + 2 after the corner)
    const t = (s + 5) % 12
    await page.locator(`${SVG} rect.inst-hit[data-hit="${g}:${t}"]`).hover()
    const heads = await page.locator(`${VIEW} table.avg thead th.lk`).evaluateAll((ths) => ths.map((th) => [...th.parentElement.children].indexOf(th) - 1))
    await page.locator(`${VIEW} table.avg thead th:nth-child(${s + 2})`).hover()
    const byHead = await page.evaluate(fieldFacts)
    const linkedCells = await page.locator(`${SVG} rect.inst-hit[data-linked]`).evaluateAll((hs) => hs.map((h) => h.getAttribute('data-hit')))
    const marked = await page.locator(`${SVG} [class~="kx-on"]`).count()
    await page.mouse.move(2, 2)
    ctx.check(
      heads.length === 1 && heads[0] === t && marked === 1 && linkedCells.length === 1 && linkedCells[0] === `${g}:${s}` && byHead.loupe === String(s),
      `T-LINK, signs: the cell ${g}:${t} marks the grid's column head ${heads.join(' ')} (${t}); the column head of sign ${s} marks its sign in the field (${marked} marked, cells ${linkedCells.join(' ')}) and moves the loupe there (${byHead.loupe})`,
    )

    // a cell selects and never clears (IN-kakshya §8): in Graha every cell is the selected graha's, so a second click
    // (on the next sign) or a second Enter keeps the selection; Escape clears it
    {
      const cell = (x) => page.locator(`${SVG} rect.inst-hit[data-hit="${g}:${x}"]`)
      const pressed = () => page.locator(`${SVG} rect.inst-hit[aria-pressed="true"]`).count()
      const said = []
      await page.keyboard.press('Escape')
      await cell(s).click()
      said.push(await pressed())
      await cell((s + 1) % 12).click()
      said.push(await pressed())
      await cell((s + 2) % 12).focus()
      await page.keyboard.press('Enter')
      await page.keyboard.press('Enter')
      said.push(await pressed())
      const inspector = (await page.locator('aside.inspector').first().textContent()) ?? ''
      await page.keyboard.press('Escape')
      await page.mouse.move(2, 2)
      ctx.check(said.every((n) => n === 12) && /Sūrya|Candra|Maṅgala|Budha|Guru|Śukra|Śani/.test(inspector), `a cell selects and never clears: after a click, a click on the next sign and two Enters, ${said.join(', ')} of ${g}'s 12 cells pressed, the inspector on the graha`)
    }

    // Graha's preview (↑/↓) goes on Esc, when the keyboard leaves the field, and when the focus changes elsewhere, so
    // the field never draws a ring its companions have left (IN-kakshya §8)
    {
      const ringNow = async () => (await page.evaluate(fieldFacts)).rings[0]?.g
      const head = (x) => page.locator(`${VIEW} table.avg tbody tr:nth-child(${GRID_ROWS.indexOf(x) + 1}) th button.avg-row`)
      let move = 'ArrowDown'
      await key(ctx, move)
      if ((await ringNow()) === g) {
        move = 'ArrowUp'
        await key(ctx, move)
      }
      const pv = await ringNow()
      await key(ctx, 'Escape')
      const esc = await ringNow()
      await key(ctx, move)
      await page.evaluate(() => document.activeElement instanceof HTMLElement || document.activeElement instanceof SVGElement ? document.activeElement.blur() : null)
      await settled(ctx, ID)
      const left = await ringNow()
      const third = GRID_ROWS.find((x) => x !== g && x !== pv)
      await key(ctx, move)
      await head(third).click()
      await page.mouse.move(2, 2)
      await settled(ctx, ID)
      const moved = await ringNow()
      await head(g).click()
      await page.keyboard.press('Escape')
      await page.mouse.move(2, 2)
      await settled(ctx, ID)
      ctx.check(pv !== g && esc === g && left === g && moved === third && (await ringNow()) === g, `Graha's preview: ${move} draws ${pv}'s ring; Esc goes back to ${esc}; the keyboard leaving the field to ${left}; a new focus (${third}, the grid's row head) draws ${moved}`)
    }

    // G in place at 1440: a MORPH to the seven rings in the same card
    await ctx.setWindow(1440, 900)
    await key(ctx, 'g')
    const f1 = await page.evaluate(fieldFacts)
    ctx.check(
      f1.mode === 'Field' && !f1.opened && f1.rings.length === 7 && sized(f1, 1440) && f1.hits.length === 84,
      `G at 1440: Field in place, seven rings and 84 cells in the card beside the grid (${f1.mode}, opened ${f1.opened}, ${f1.rings.length} rings, ${f1.hits.length} cells, card ${f1.card.w} px, F ${f1.F})`,
    )
    const ENGLISH = { Su: 'Sun', Mo: 'Moon', Ma: 'Mars', Me: 'Mercury', Ju: 'Jupiter', Ve: 'Venus', Sa: 'Saturn' }
    ctx.check(f0.label === `Slot field, the ${ENGLISH[g]}’s ring` && f1.label === 'Slot field, seven rings', `the drawing's name in Latin letters, the graha by its English name: “${f0.label}” in Graha, “${f1.label}” in Field`)
    await ctx.shot('kakshya-field-1440', page.locator(CARD))
    await key(ctx, 'g')
    // at 1280 Field opens the card across the row (F = 600); Esc and G close it
    await ctx.setWindow(1280, 900)
    await settled(ctx, ID)
    await key(ctx, 'g')
    const f2 = await page.evaluate(fieldFacts)
    ctx.check(
      f2.mode === 'Field' && f2.opened && f2.F === 600 && Math.abs(f2.card.w - f2.cols.w) < 0.5 && f2.side.y > f2.card.y + f2.card.h && f2.rings.length === 7,
      `G at 1280: Field opens the card across the row, F = ${f2.F} (600), card ${f2.card.w} of ${f2.cols.w} px, the tables below it (${f2.side.y} > ${f2.card.y + f2.card.h})`,
    )
    await ctx.shot('kakshya-field-opened-1280', page.locator(CARD))
    await key(ctx, 'Escape')
    const f3 = await page.evaluate(fieldFacts)
    await key(ctx, 'g')
    await key(ctx, 'g')
    const f4 = await page.evaluate(fieldFacts)
    ctx.check(f3.mode === 'Graha' && !f3.opened && sized(f3, 1280) && f4.mode === 'Graha' && !f4.opened, `Esc closes the opened card (${f3.mode}, ${f3.card.w} px beside the grid, F ${f3.F}), and G opens and closes it (${f4.mode})`)
    await ctx.setWindow(1440, 900)
    await settled(ctx, ID)

    // Śodhana: D through raw BAV, after trikoṇa, after ekādhipatya, back to rest; ⇧D back a step
    const rowsOf = {
      bav: eng.av.bav[g],
      trikona: eng.av.trikona[g],
      ekadhipatya: eng.av.ekadhipatya[g],
    }
    const seen = []
    const bad = []
    for (const [press, step, word] of [
      ['d', 'bav', 'raw BAV'],
      ['d', 'trikona', 'after trikoṇa'],
      ['d', 'ekadhipatya', 'after ekādhipatya'],
      ['d', 'rest', null],
      ['Shift+D', 'ekadhipatya', 'after ekādhipatya'],
      ['d', 'rest', null],
    ]) {
      await key(ctx, press)
      const f = await page.evaluate(fieldFacts)
      const want = step === 'rest' ? eng.av.sav : rowsOf[step]
      const nums = want.map((_, i) => f.nums[i])
      seen.push(`${press} ${f.shod?.step}`)
      if (!want.every((v, i) => nums[i] === String(v))) bad.push(`${press}: numerals ${nums.join(' ')} for ${want.join(' ')}`)
      // the companion's cells as drawn: the grid shows the step's table (raw for rest's SAV row and for raw BAV)
      const cells = await gridRow(ctx, step === 'rest' ? GRID_ROWS.length + 1 : row)
      if (!cells.every((v, i) => v === nums[i])) bad.push(`${press}: numerals ${nums.join(' ')}, the grid's ${step === 'rest' ? 'SAV' : g} row ${cells.join(' ')}`)
      // one label in every step (its width never moves, §5): the step in aria-pressed, data-step and the title
      if (f.shod?.text !== 'Śodhana' || f.shod?.step !== step || f.shod?.pressed !== String(word !== null) || (word !== null && !f.shod.title.includes(word))) bad.push(`${press}: the stepper reads “${f.shod?.text}”, step ${f.shod?.step} (${f.shod?.pressed}), titled “${f.shod?.title}”`)
      if (word !== null && !f.caption.some((l) => l.endsWith(`· ${word}`))) bad.push(`${press}: no caption names ${word} (${f.caption.join(' | ')})`)
      if (step === 'trikona') {
        const same = rowsOf.trikona.filter((v, i) => v === rowsOf.bav[i]).length
        if (f.same !== same) bad.push(`after trikoṇa ${f.same} numerals drawn unchanged, ${same} are`)
        await ctx.shot('kakshya-shodhana-trikona-1440', page.locator(CARD))
      }
    }
    ctx.check(bad.length === 0, `Śodhana by D and ⇧D: ${seen.join(', ')}; each step's numerals the engine's ${g} row and the grid's cells as drawn, the stepper's step and the caption naming it${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)

    // one Śodhana: the grid's choice sets the field's step, the field's D sets the grid's (IN-kakshya §5)
    const grid = page.locator(`${VIEW} [role="radiogroup"][aria-label="Śodhana"]`)
    const gridOn = () => grid.locator('label.on').first().textContent().then((x) => (x ?? '').trim())
    const linked = []
    await grid.locator('label', { hasText: 'Trikoṇa' }).click()
    await settled(ctx, ID)
    linked.push([await gridOn(), (await page.evaluate(fieldFacts)).shod?.step, 'Trikoṇa', 'trikona'])
    await key(ctx, 'd')
    linked.push([await gridOn(), (await page.evaluate(fieldFacts)).shod?.step, 'Ekādhipatya', 'ekadhipatya'])
    await key(ctx, 'd')
    linked.push([await gridOn(), (await page.evaluate(fieldFacts)).shod?.step, 'Raw', 'rest'])
    await key(ctx, 'd')
    linked.push([await gridOn(), (await page.evaluate(fieldFacts)).shod?.step, 'Raw', 'bav'])
    await grid.locator('label', { hasText: 'Raw' }).click()
    await settled(ctx, ID)
    linked.push([await gridOn(), (await page.evaluate(fieldFacts)).shod?.step, 'Raw', 'bav'])
    await key(ctx, 'Shift+D')
    ctx.check(
      linked.every(([a, b, wa, wb]) => a === wa && b === wb),
      `one Śodhana with the grid's: ${linked.map(([a, b]) => `grid ${a} · field ${b}`).join(', ')}`,
    )

    // R-Q: the mode and the step are the tab's: kept over a view switch, another tab's field at rest
    await key(ctx, 'g')
    await key(ctx, 'd')
    await key(ctx, 'd')
    await ctx.openTab('Overview')
    await toAv(ctx, null)
    const kept = await page.evaluate(fieldFacts)
    await newChart(ctx, {
      name: POLAR,
      date: '21 jun 1995',
      time: '3:30 am',
      place: 'Tromsø',
      tz: 'Europe/Oslo',
    })
    await toAv(ctx, null)
    const other = await page.evaluate(fieldFacts)
    await toAv(ctx, ref)
    const back = await page.evaluate(fieldFacts)
    ctx.check(
      kept.mode === 'Field' && kept.shod?.step === 'trikona' && other.mode === 'Graha' && other.shod?.pressed === 'false' && back.mode === 'Field' && back.shod?.step === 'trikona',
      `the mode and the Śodhana step are the tab's: ${kept.mode} · ${kept.shod?.step} after a view switch, ${other.mode} · ${other.shod?.step} on another tab, ${back.mode} · ${back.shod?.step} back on this one`,
    )
    // the Strength view's segment: Ṣaḍbala and back (the Aṣṭakavarga view unmounts and mounts again)
    await ctx.openTab('Strength')
    await toAv(ctx, null)
    const segment = await page.evaluate(fieldFacts)
    ctx.check(segment.mode === 'Field' && segment.shod?.step === 'trikona', `R-Q: the mode and the Śodhana step kept over the Strength segment's switch to Ṣaḍbala and back (${segment.mode} · ${segment.shod?.step}; S16 passes the tab's idPrefix, IN-kakshya §12)`)
    await atRest(ctx)
  })

  await ctx.step('Kakṣyā Field: an unknown birth time (R-K): the open contributors dotted, each value undetermined by its own engine key, no Lagna radial, Meṣa top; Śodhana offered; Houses marked', async () => {
    await newChart(ctx, {
      name: UNKNOWN,
      date: '16 mar 1980',
      place: 'Chennai',
      tz: 'Asia/Kolkata',
    })
    await toAv(ctx, null)
    const u = await engineAv(ctx, UNKNOWN)
    const opened = KAKSHYA.filter((c) => u.indeterminate.includes(`ashtakavarga.prastara.${c}`))
    const whole = u.indeterminate.includes('ashtakavarga') && !u.indeterminate.some((k) => k.startsWith('ashtakavarga.'))
    /** Whether the engine lists a value as moved by the birth time (`ashtakavarga.<key>`, or the whole record). */
    const listed = (k) => whole || u.indeterminate.includes(`ashtakavarga.${k}`)
    const SIGNS = Array.from({ length: 12 }, (_, s) => s)
    const savVy = SIGNS.filter((s) => listed(`sav.${s}`))
    for (const fieldMode of [false, true]) {
      if (fieldMode) await key(ctx, 'g')
      const f = await page.evaluate(fieldFacts)
      const open = whole ? KAKSHYA : opened
      const bad = []
      for (const r of f.rings) {
        const sure = Array.from({ length: 12 }, (_, s) => KAKSHYA.filter((c) => !open.includes(c) && u.av.prastara[r.g][c][s] === 1).length).reduce((a, b) => a + b, 0)
        if (r.pieces !== sure) bad.push(`${r.g} draws ${r.pieces} sure marks, ${sure} are sure`)
        const o = f.open.find((x) => x.g === r.g)
        if ((o?.pieces ?? 0) !== 12 * open.length) bad.push(`${r.g} draws ${o?.pieces ?? 0} open strokes for ${12 * open.length}`)
        const slots = Array.from({ length: 96 }, (_, i) => (open.includes(KAKSHYA[i % 8]) ? 'o' : String(u.av.prastara[r.g][KAKSHYA[i % 8]][Math.floor(i / 8)]))).join('')
        if (r.slots !== slots) bad.push(`${r.g}'s data-slots hold a noon value where a slot is open`)
      }
      // each SAV numeral by its own key: the Varies rule where the engine lists it, the engine's figure elsewhere
      const shown = SIGNS.filter((s) => f.nums[s] !== undefined)
      if (JSON.stringify(f.vyAt) !== JSON.stringify(savVy) || JSON.stringify(shown) !== JSON.stringify(SIGNS.filter((s) => !savVy.includes(s)))) bad.push(`Varies rules on signs ${f.vyAt.join(' ')} (the engine lists ${savVy.join(' ')}), numerals on ${shown.join(' ')}`)
      for (const s of shown) if (f.nums[s] !== String(u.av.sav[s])) bad.push(`sign ${s} reads ${f.nums[s]}, the engine ${u.av.sav[s]}`)
      ctx.check(
        open.length > 0 && savVy.length > 0 && bad.length === 0 && f.rings.length === (fieldMode ? 7 : 1) && f.lagna.length === 0 && f.lgv.length === 1 && f.lgv[0] === String(u.lagna.sign) && f.caption[0] === 'Sky · Meṣa top' && f.shod?.text === 'Śodhana' && f.note === '',
        `unknown time, ${fieldMode ? 'Field' : 'Graha'}: the engine opens ${open.join(' and ')} (${u.indeterminate.filter((k) => k.startsWith('ashtakavarga.prastara.')).join(', ') || 'the whole record'}); their slots dotted and \`o\` in the ring's data, the rest as drawn; ${f.vy} Varies rules for the SAV (${savVy.length} listed), no Lagna radial, the working Lagna's dotted bar on sign ${f.lgv.join(' ')}, “${f.caption[0]}”, ${f.shod ? `the stepper “${f.shod.text}”` : `“${f.note}”`}${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`,
      )
      if (!fieldMode) await eqCompanion(ctx, 'T-EQ under an unknown time (the SAV numerals or their Varies rules, the ring and the prastāra, open rows as open)', readField, readTables)
      // the working Lagna as the grid's head marks it (IN-kakshya §9): its label in --lagna 600 under the dotted 2 px bar,
      // the bar ending above the label's box and centred on it, the sign's SAV Varies rule below the label
      if (!fieldMode) {
        const x = await page.evaluate(unknownFacts)
        const lb = x?.label
        const bar = x?.bar
        ctx.check(
          !!lb && !!bar && !!x.head && /\bkx-lg\b/.test(lb.cls) && lb.weight === '600' && x.head.weight === '600' && lb.ink === x.head.ink && bar.ink === x.head.ink && bar.width === '2px' && bar.dash !== 'none' && bar.y + 1 <= lb.y0 + 0.5 && Math.abs((bar.x1 + bar.x2) / 2 - (lb.x0 + lb.x1) / 2) < 0.5 && x.savRuleY !== null && x.savRuleY > lb.y1,
          `the working Lagna as the grid marks it: the label ${lb?.cls} ${lb?.weight} in ${lb?.ink} (the grid's head ${x?.head?.weight} in ${x?.head?.ink}); the bar ${bar?.width} ${bar?.dash} in ${bar?.ink}, its foot at ${bar ? (bar.y + 1).toFixed(2) : '?'} over the label's top ${lb?.y0?.toFixed(2)}, the SAV rule below at ${x?.savRuleY}`,
        )
      }
      // the field and its tables alone (state coverage scans them with the inspector too)
      await noNoonValues(ctx, ID, [`${VIEW} ${CARD}`, `${VIEW} section.av-main`, `${VIEW} section.av-pr`])
      await copyIdle(ctx)
      for (const [w, th] of [
        [1440, 'parchment-light'],
        [1280, 'parchment-dark'],
      ]) {
        await ctx.setWindow(w, 900)
        await ctx.setTheme(th)
        await settled(ctx, ID)
        await ctx.shot(`kakshya-unknown-${fieldMode ? 'field' : 'graha'}-${w}-${th}`, page.locator(CARD))
        // the readout says `undetermined` in the shared Varies mark, the word over its dotted rule, between `Ar SAV` and
        // `Ju BAV` (§4); the fan stands where the hub still holds its band beside the word: at 1440 and in the opened
        // card, and at 1280 in place as the app's fonts allow (recorded, §13)
        const fan = await page.evaluate(fieldFacts)
        const x = await page.evaluate(unknownFacts)
        const rule = x?.rules.find((r) => r.ro === 'ro2')
        const worded =
          x?.lines.length === 3 && /SAV$/.test(x.lines[0]) && x.lines[1] === 'undetermined' && /(BAV|raw)$/.test(x.lines[2]) && !!rule && x.rules.length === 1 && Math.abs(rule.x1 - x.word.x0) < 0.5 && Math.abs(rule.x2 - x.word.x1) < 0.5 && rule.y > x.word.base
        const loupeCap = fan.caption.some((l) => /^loupe × \d$/.test(l))
        ctx.check(
          worded && (fan.lords === 8) === loupeCap && (fan.lords === 8 || (w === 1280 && !fieldMode)),
          `unknown time, ${fieldMode ? 'Field' : 'Graha'} at ${w} (F = ${fan.F}${fan.opened ? ', opened' : ''}): the readout ${x?.lines.map((l) => `“${l}”`).join(' / ')}, the word's rule ${rule ? `${rule.x1.toFixed(2)}–${rule.x2.toFixed(2)}` : 'absent'}; the loupe's fan ${fan.lords === 8 ? 'drawn' : 'stands down'} (${fan.lords} lords, ${loupeCap ? '' : 'no '}loupe ×)`,
        )
      }
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
      await settled(ctx, ID)
    }
    await atRest(ctx)

    // Śodhana under an unknown time: each step's numeral undetermined by its own table's key, the engine's elsewhere
    const g = (await page.evaluate(fieldFacts)).rings[0].g
    const rows = { bav: u.av.bav[g], trikona: u.av.trikona[g], ekadhipatya: u.av.ekadhipatya[g] }
    const steps = []
    const bad = []
    for (const step of ['bav', 'trikona', 'ekadhipatya']) {
      await key(ctx, 'd')
      const f = await page.evaluate(fieldFacts)
      const vy = SIGNS.filter((s) => listed(`${step}.${g}.${s}`))
      const shown = SIGNS.filter((s) => f.nums[s] !== undefined)
      steps.push(`${step}: ${vy.length} undetermined`)
      if (JSON.stringify(f.vyAt) !== JSON.stringify(vy) || JSON.stringify(shown) !== JSON.stringify(SIGNS.filter((s) => !vy.includes(s)))) bad.push(`${step}: Varies rules on ${f.vyAt.join(' ')} (listed ${vy.join(' ')}), numerals on ${shown.join(' ')}`)
      for (const s of shown) if (f.nums[s] !== String(rows[step][s])) bad.push(`${step} sign ${s} reads ${f.nums[s]}, the engine ${rows[step][s]}`)
      if (step === 'trikona') await ctx.shot('kakshya-unknown-shodhana-trikona-1440', page.locator(CARD))
    }
    await key(ctx, 'd')
    ctx.check(bad.length === 0 && steps.length === 3, `Śodhana under an unknown time, ${g}: ${steps.join(', ')}; each listed value a Varies rule, every other the engine's${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)

    // Columns by house: each house number is the working Lagna's count, marked as moved by the birth time (W14)
    await page.locator(`${VIEW} [role="radiogroup"][aria-label="Columns"] label`, { hasText: 'Houses' }).click()
    const houses = await page.evaluate((v) => {
      const heads = (sel) => [...document.querySelectorAll(`${v} ${sel} thead th`)].filter((th) => th.querySelector('.h1'))
      const read = (ths) => ths.map((th) => ({ vy: !!th.querySelector('.h1.vy'), sr: (th.querySelector('.h1.vy .sr-text, .h1.vy .visually-hidden')?.textContent ?? '').trim(), title: th.getAttribute('title') ?? '' }))
      return { grid: read(heads('table.avg')), pr: read(heads('table.pr')) }
    }, VIEW)
    await page.locator(`${VIEW} [role="radiogroup"][aria-label="Columns"] label`, { hasText: 'Signs' }).click()
    const all = [...houses.grid, ...houses.pr]
    ctx.check(
      houses.grid.length === 12 && houses.pr.length === 12 && all.every((h) => h.vy && h.sr !== '' && /birth time/i.test(h.title)),
      `Columns by house under an unknown time: ${houses.grid.length} grid and ${houses.pr.length} prastāra heads, ${all.filter((h) => h.vy).length} marked as moved by the birth time, each with its spoken words and title`,
    )
  })

  await ctx.step('Kakṣyā Field: T-AUDIT in Graha, Field and Śodhana, T-DIR, Copy as text, T-IDLE, T-PERF and the cold view switch', async () => {
    await toAv(ctx, ref)
    await atRest(ctx)
    const audit = {
      away: () => ctx.openTab('Overview'),
      back: () => toAv(ctx, null),
      keys: ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'],
      noProbe: 'the field has no probe: its cells are its targets and the loupe follows the cursor (IN-kakshya §4, §8)',
    }
    for (const [what, keys] of [
      ['Graha', []],
      ['Field', ['g']],
      ['Śodhana after trikoṇa', ['d', 'd']],
    ]) {
      await atRest(ctx)
      for (const k of keys) await key(ctx, k)
      await auditInstrument(ctx, ID, audit)
      await toAv(ctx, null)
      ctx.pass(`T-AUDIT ran in ${what}`)
    }
    await atRest(ctx)
    await tDir(ctx, ID, { show: () => toAv(ctx, null) })
    await copyEqualsSpoken(ctx, ID)
    await copyIdle(ctx)
    await key(ctx, 'g')
    await copyEqualsSpoken(ctx, ID)
    await copyIdle(ctx)
    await atRest(ctx)
    await idle(ctx, ID)
    const focus = (p) => p.locator(`${SVG} [tabindex="0"]`).first().focus()
    const morph = async (p) => {
      await focus(p)
      await p.keyboard.press('g')
      await p.waitForTimeout(700)
      await p.keyboard.press('g')
      await p.waitForTimeout(700)
    }
    await perf(ctx, ID, {
      cold: () => switchBack(ctx),
      focus,
      scrubKey: 'ArrowRight',
    })
    // T-PERF's MORPH where there is one: Field holds in place at 1440, where G morphs (the p95 of its frames, the median
    // of 3 runs, against the kit's budget); at 1280 G opens the card across the row in one step, and the motion layer
    // takes no node (IN-kakshya §1, §3). The kit's `perf` would time a MORPH at both widths.
    {
      await ctx.setWindow(1440, 900)
      await toAv(ctx, null)
      await atRest(ctx)
      const runs = []
      const counts = []
      for (let run = 0; run < 3; run++) {
        const count0 = (await registry(ctx, ID)).frameCount
        await morph(page)
        const { n, sample } = framesSince(await registry(ctx, ID), count0)
        counts.push(n)
        if (sample && sample.length) runs.push(p95(sample))
      }
      const med = runs.length === 3 ? [...runs].sort((a, b) => a - b)[1] : null
      ctx.check(med !== null && med <= PERF_BUDGET.frameMs, `${ID}: a MORPH frame at 1440 (Field in place), the p95 of its frames, the median of 3 runs: ${med === null ? 'not read' : `${med.toFixed(2)} ms`} (≤ ${PERF_BUDGET.frameMs}; ${counts.join(', ')} frames)`)
      await ctx.setWindow(1280, 900)
      await settled(ctx, ID)
      await page.evaluate((sel) => {
        const layer = document.querySelector(sel)
        const seen = { nodes: 0, layer: !!layer }
        const mo = new MutationObserver((ms) => {
          for (const m of ms) seen.nodes += m.addedNodes.length
        })
        if (layer) mo.observe(layer, { childList: true, subtree: true })
        window.__kxMotion = { seen, mo }
      }, `${SVG} [data-layer="motion"]`)
      await focus(page)
      await page.keyboard.press('g')
      await page.waitForTimeout(700)
      const opened = await page.evaluate(fieldFacts)
      const seen = await page.evaluate(() => {
        window.__kxMotion.mo.disconnect()
        return window.__kxMotion.seen
      })
      await key(ctx, 'g')
      ctx.check(seen.layer && seen.nodes === 0 && opened.opened && opened.mode === 'Field', `${ID}: G at 1280 opens the card across the row in one step (opened ${opened.opened}, F = ${opened.F}), no MORPH: the motion layer took ${seen.nodes} nodes`)
      await ctx.setWindow(1440, 900)
      await settled(ctx, ID)
    }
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
          for (let i = 1; i <= 4; i++)
            void api.computeChart({
              input: file.input,
              settings,
              opts: { sensitivity: true, trialOffsetMs: i * 1000 },
              prefetch: true,
            })
        }, ref)
      },
      press: () => page.keyboard.press('5'),
      exceptions: {},
    })
    await toAv(ctx, null)
  })

  await ctx.step('Kakṣyā Field: state coverage (Graha, Field and Śodhana under Devanagari labels, an unknown time, a polar place, reduced motion)', async () => {
    await toAv(ctx, ref)
    const was = await modeNow(ctx)
    const enter = (keys) => async () => {
      await toAv(ctx, null)
      await atRest(ctx)
      for (const k of keys) await key(ctx, k)
    }
    await stateCoverage(ctx, ID, {
      modes: {
        Graha: enter([]),
        Field: enter(['g']),
        'Śodhana, after trikoṇa': async () => {
          await enter(['d', 'd'])()
          const f = await page.evaluate(fieldFacts)
          ctx.check(f.shod?.step === 'trikona', `Śodhana after trikoṇa entered (${f.shod?.step})`)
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
          await toAv(ctx, UNKNOWN)
          return async () => toAv(ctx, ref)
        },
        'polar place': async () => {
          await toAv(ctx, POLAR)
          return async () => toAv(ctx, ref)
        },
        'reduced motion': async () => {
          await page.emulateMedia({ reducedMotion: 'reduce' })
          return async () => page.emulateMedia({ reducedMotion: 'no-preference' })
        },
      },
      audit: {
        away: () => ctx.openTab('Overview'),
        back: () => toAv(ctx, null),
        keys: ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'],
        noProbe: 'the field has no probe: its cells are its targets and the loupe follows the cursor (IN-kakshya §4, §8)',
      },
      perf: { cold: () => switchBack(ctx) },
      noonScopes: [`${VIEW} ${CARD}`, `${VIEW} section.av-main`, `${VIEW} section.av-pr`, 'aside.inspector'],
    })
    await toAv(ctx, ref)
    await atRest(ctx)
    await devStrings(ctx, ID)
    await tabs.getByRole('tab', { name: startedOn ?? '', exact: true }).click()
  })
}
