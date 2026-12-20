/**
 * T1-05 Kakṣyā Field (S10; docs/spec/redesign/IN-kakshya.md; INSTRUMENTS-PORT §6.2): the Aṣṭakavarga view's
 * instrument beside its tables, on the e2e's chart and on charts made through the intake sheet (Chennai 1980-03-16 with
 * the time unknown, the Tromsø chart).
 *
 * - S10-A1: the card takes what the grid leaves of the view (1100 px at 1440, 940 at 1280, less a classic scroll
 *   bar's gutter): 516 px beside the 576 px grid and 416 beside the 516 px one with overlay scroll bars, 11 px less with
 *   the e2e's classic bar; the field F is the card's body (the card less its side inset, the host's 14 px rail, SCOPE
 *   C12: 488 and 388, 477 and 377 beside the classic bar), read from the drawn rim; Field in place at 1440, the opened
 *   F = 600 card across the row at 1280.
 * - T-TRAD: the grid and the prastāra as the pre-port build drew them (IN-kakshya §10), with the card open and
 *   collapsed; the Chart form's title under the field card at 1280 × 800 and 1440 × 900, measured against the time
 *   bar's top as the fold: under it at the workspace's top (the fold given up, accepted and recorded: SCOPE C57, §1),
 *   whole above the bar after a scroll, its manifest read there and again with the card collapsed; T-COUNT and T-ANG from the drawn rings against the engine (marks per ring = its BAV total, Σ = the SAV sum, each mark at its slot's middle
 *   within 0.01°, the Lagna radial at the Lagna); T-EQ with the grid's SAV row and the prastāra; T-LINK both ways with
 *   the grid's row heads, its column heads and the prastāra's cells.
 * - T-EQ in Field: each of the seven rings with the prastāra, the prastāra's graha cycled by the grid's row heads.
 * - The title row and the rule line at 1280 and 1440 in every Śodhana step: Copy and Collapse inside the card and
 *   hittable, the stepper one width after the switch, the rule's statement shown whole or short, every tag drawn or in
 *   its title as the kit's ladder fits the line (SCOPE C72), the tags the Settings catalogue's words (no setting code),
 *   no Unverified Badge on the line (SCOPE C102), its checks inside the line; the card at least its `data-min-w` (405 at 1280 beside a classic
 *   scroll bar); the title, the rule line and every caption row on the card's rail, one left edge (C12); the title's
 *   baseline level with the Aṣṭakavarga lead card's beside it (SCOPE C58); the Devanagari gloss at 1440, and at 1280
 *   listed where it gives way (the note `+1` titled with it, the spoken list and Copy as text; SCOPE C57, C21, C64). The
 *   drawing a grid: a row per ring, its cells in sign order.
 * - G in place at 1440 and the opened card at 1280 (G and Esc close it); Śodhana by D and ⇧D, its numerals the
 *   engine's rows and the grid's cells as drawn, one state with the grid's Śodhana; the mode and step kept by the tab
 *   over a view switch and a Strength segment switch (R-Q), the Field ring and the cursor's sign (its cell's and the
 *   loupe's) with them; Esc closes the opened card from its controls too; a cell selects (its name ends
 *   `; selected`) and never clears; Graha's preview goes when the focus changes, the keyboard leaves, or Esc; the
 *   unknown time (R-K: each value by its own engine key, the readout's `undetermined`, the working Lagna marked as the
 *   grid marks it, Śodhana offered, Houses marked).
 * - The keys as a keyboard user presses them, one after another with no refocus, at 1440 and 1280: → and ← sign by sign
 *   (Pi to Ar), ↑/↓ ring by ring with the ends said, Space, G, D and ⇧D, and Esc closing the opened card, the keyboard
 *   on a cell throughout and each change said. A sweep over the grid's row heads sends no next-point search, a rest of
 *   600 ms on one sends one (`ASK_MS`).
 * - Contrast: Increase Contrast (prefers-contrast: more) audited in Graha, Field and Śodhana; the High contrast themes
 *   read; the Śodhana numerals told apart by weight and the dotted marks kept dotted.
 * - The kit's audits, T-DIR, Copy as text (in Field every ring's cells), T-A11Y's accessibility tree in Graha and Field,
 *   T-IDLE, T-PERF (cold mounts by the Strength
 *   segment, which mounts the view fresh; MORPH where it runs, at 1440; at 1280 G opens the card with no motion frame;
 *   a Field scrub at both sizes; the drawing's nodes ≤ 1,200 in every mode and state), the cold view switch and state
 *   coverage (Graha, Field, Śodhana and the Stamp under the second chart, Devanagari labels, an unknown time, a polar
 *   place and reduced motion, each held to T-EQ against the grid, the prastāra and the engine).
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from '../../lib/harness.mjs'
import { PERF_BUDGET, angleOf, auditInstrument, axTree, copyEqualsSpoken, countMarks, devStrings, eqCompanion, framesSince, freshTab, hostBLoad, idle, linkBothWays, noNoonValues, p95, pathVertices, perf, readingError, registry, ruleRoom, settled, stateCoverage, tDir, thetaOf, traditionManifest, viewSwitch } from '../../lib/instruments.mjs'
import { decodePng } from '../../lib/varies.mjs'
import { newChart } from './karaka.mjs'
import { startTab } from './sandhi.mjs'
import { CARD as SY_CARD, SVG as SY_SVG, VIEW as SY_VIEW, settledFull, toGati } from './suryantara.mjs'

const ID = 'kakshya'
const CARD = `[data-inst="${ID}"]`
const SVG = `${CARD} svg.inst-svg`
// the showing tab's Aṣṭakavarga view (a view switched away stays in the DOM, hidden by its Activity)
const VIEW = '.tab-panel:not([style*="none"]) .view-ashtakavarga'
export const UNKNOWN = 'E2E Kakshya Chennai 1980-03-16, time unknown'
export const POLAR = 'E2E Kakshya Tromso 1995'
/** The kakṣyā order (BPHS 66; the prastāra's rows): slot k of a sign is this contributor's. */
const KAKSHYA = ['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo', 'As']
/** No slot open (the birth time known): the `open(g, c, s)` of the engine checks below. */
const NONE_OPEN = () => false
const GRID_ROWS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
/** The field's rings outer to inner (geometry.ts RINGS; ↑ outward, ↓ inward). */
const RINGS = ['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo']
const ENGLISH = { Su: 'Sun', Mo: 'Moon', Ma: 'Mars', Me: 'Mercury', Ju: 'Jupiter', Ve: 'Venus', Sa: 'Saturn' }
/** A graha or the Lagna named in a sentence, with the article English gives it (IN-kakshya §8: `the Sun`, `Jupiter`). */
const THE = (c) => (c === 'Su' || c === 'Mo' || c === 'As' ? `the ${c === 'As' ? 'Lagna' : ENGLISH[c]}` : ENGLISH[c])
/** The kakṣyā order as the rule line says it to a screen reader (IN-kakshya §7: the lords' English names). */
const HEARD_ORDER = KAKSHYA.map((c) => (c === 'As' ? 'Lagna' : ENGLISH[c])).join(', ')
/** The kakṣyā order as the rule line draws it under Devanagari labels: the lords' names, as the captions write them (§7, §8). */
const DEVA_ORDER = 'शनि गुरु मङ्गल सूर्य शुक्र बुध चन्द्र लग्न'
const THE_CAP = (c) => THE(c).charAt(0).toUpperCase() + THE(c).slice(1)
/** A selected cell: its name ends `; selected` (model.ts CELL_SELECTED; a cell only selects, so no aria-pressed). */
const SELECTED = '[aria-label$="; selected"]'
/** The field's own node budget (INSTRUMENTS-PORT §6.2 S10: one path per ring for the marks and for the ticks). */
const NODES = 1200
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

/**
 * The engine's Aṣṭakavarga, Lagna and unknown-time keys for a saved chart (by name) or a chart input under the settings
 * in force.
 */
async function engineAv(ctx, chart) {
  return ctx.page.evaluate(async (c) => {
    const api = window.jyotish
    const s = typeof c === 'string' ? (await api.listCharts()).value.find((x) => x.name === c) : null
    const r = await api.computeChart({
      input: s ? (await api.loadChart(s.id)).value.input : c,
      settings: (await api.getSettings()).value.calc,
    })
    return r.ok
      ? {
          av: r.value.ashtakavarga,
          lagna: r.value.lagna,
          indeterminate: r.value.indeterminate ?? [],
          moonSigns: r.value.unknownTime?.moonSigns.map((a) => a.value) ?? null,
        }
      : null
  }, chart)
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
  // the corner rows (the hub's lines, `data-hub`, and the bottom rows, `data-foot`, are read on their own below)
  for (const t of svg?.querySelectorAll('text.kx-cap:not([data-hub]):not([data-foot])') ?? []) {
    const at = `${Number(t.getAttribute('x')) < half ? 'l' : 'r'} ${t.getAttribute('y')}`
    lines.set(at, [...(lines.get(at) ?? []), (t.firstChild?.nodeValue ?? '').trim()])
  }
  /**
   * Texts grouped by a data attribute and their line (`data-line`), each line's runs left to right joined by a space; the
   * hub's drawn arrows (`path.kx-arw`, no text: W3) read as `→` in their place.
   */
  const byLine = (sel) => {
    const runs = {}
    for (const t of svg?.querySelectorAll(sel) ?? []) {
      const k = `${t.getAttribute('data-foot') ?? t.getAttribute('data-hub')}${t.getAttribute('data-line')}`
      const x = t.matches('path') ? Number((/^M([-\d.]+)/.exec(t.getAttribute('d') ?? '') ?? [])[1]) : Number(t.getAttribute('x'))
      ;(runs[k] ??= []).push([x, t.matches('path') ? '→' : (t.firstChild?.nodeValue ?? '').trim()])
    }
    return Object.fromEntries(Object.entries(runs).map(([k, rs]) => [k, rs.sort((a, b) => a[0] - b[0]).map((r) => r[1]).filter(Boolean).join(' ')]))
  }
  const num = (el, a) => (el.hasAttribute(a) ? Number(el.getAttribute(a)) : null)
  const stamp = card.querySelector('button.kx-stamp')
  const shod = card.querySelector('button.kx-shod')
  // a stepper's name as the tree reads it: its text but the visible word it hides (aria-hidden) from the tree (§8)
  const named = (b) =>
    [...b.childNodes]
      .filter((n) => !(n instanceof Element && n.getAttribute('aria-hidden') === 'true'))
      .map((n) => n.textContent)
      .join('')
      .replace(/\s+/g, ' ')
      .trim()
  const mode = card.querySelector('[role="radiogroup"][aria-label="Slot field mode"] label.on')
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
    // the stepper: its visible word, its name (the word and its screen-reader words: the step it is on), its step
    shod: shod
      ? {
          text: [...shod.childNodes]
            .filter((n) => !(n instanceof Element && n.matches('.visually-hidden, .sr-text')))
            .map((n) => n.textContent)
            .join('')
            .trim(),
          name: named(shod),
          step: shod.getAttribute('data-step'),
          title: shod.getAttribute('title') ?? '',
        }
      : null,
    note: card.querySelector('.inst-note')?.textContent?.trim() ?? '',
    // a ring's marks; the Stamp's drop (its contributor's strokes falling from the hub, `data-drop`) is drawn as marks too
    rings: [...(svg?.querySelectorAll('path.kx-rk:not([data-loupe])') ?? [])].map((p) => ({
      g: p.getAttribute('data-g'),
      slots: p.getAttribute('data-slots'),
      pieces: pieces(p),
      d: p.getAttribute('d'),
      drop: p.hasAttribute('data-drop'),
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
    // the transit pins (IN-kakshya §14): each its graha, GO4's longitude, its slot, lord and point, the strokes it
    // stands for (`data-cover`), its path and title
    pins: [...(svg?.querySelectorAll('path.kx-pin[data-tr]') ?? [])].map((p) => ({
      g: p.getAttribute('data-tr'),
      lon: num(p, 'data-lon'),
      sign: num(p, 'data-sign'),
      index: num(p, 'data-index'),
      lord: p.getAttribute('data-lord'),
      point: p.getAttribute('data-point'),
      cover: (p.getAttribute('data-cover') ?? '').split(' ').filter(Boolean),
      d: p.getAttribute('d'),
      cls: p.getAttribute('class'),
      title: p.querySelector('title')?.textContent ?? '',
    })),
    nx: [...(svg?.querySelectorAll('path.kx-nx[data-next]') ?? [])].map((p) => ({ g: p.getAttribute('data-next'), sign: num(p, 'data-sign'), index: num(p, 'data-index'), lord: p.getAttribute('data-lord'), d: p.getAttribute('d') })),
    foot: byLine('text[data-foot]'),
    hub: byLine('text[data-hub], path.kx-arw[data-hub]'),
    // the hub's texts that carry U+2192 (none: the arrow is drawn, W3), and its drawn arrows
    hubGlyph: [...(svg?.querySelectorAll('text[data-hub]') ?? [])].filter((t) => (t.textContent ?? '').includes('\u2192')).length,
    hubArrows: svg?.querySelectorAll('path.kx-arw').length ?? 0,
    // the account's lines' titles (its head and step lines, 0 and 1, have none)
    hubTitles: [...(svg?.querySelectorAll('text[data-hub="shod"]') ?? [])].filter((t) => Number(t.getAttribute('data-line')) >= 2).map((t) => t.querySelector('title')?.textContent ?? ''),
    pat: [...(svg?.querySelectorAll('path[data-pat]:not([data-pat="rims"])') ?? [])].filter((p) => p.matches('.kx-pat')).map((p) => ({ h: num(p, 'data-pat'), on: p.classList.contains('kx-pat-on'), open: p.classList.contains('kx-pat-o') })),
    // the Stamp ring's house numerals, and the titles of its hub's lines (the `varies` mark's)
    patNums: [...(svg?.querySelectorAll('text[data-pat]') ?? [])].map((t) => t.textContent ?? ''),
    stampTitles: [...(svg?.querySelectorAll('text[data-hub="stamp"] title') ?? [])].map((t) => t.textContent ?? ''),
    drop: [...(svg?.querySelectorAll('path[data-drop]') ?? [])].map((p) => ({ c: p.getAttribute('data-drop'), signs: (p.getAttribute('data-signs') ?? '').split(' ').filter(Boolean).map(Number), pieces: pieces(p), cls: p.getAttribute('class') })),
    stamp: stamp ? { step: stamp.getAttribute('data-step'), on: stamp.classList.contains('on'), disabled: stamp.disabled, title: stamp.getAttribute('title') ?? '', name: named(stamp) } : null,
  }
}

/**
 * In the page: the Unverified Badges in the hub's Śodhana account (IN-kakshya §15, SCOPE C102), each its drawn word, its
 * line (`data-line`), its title, the run left of it on its line (its words, class, title and right edge), the chip
 * (`.kx-ub`) whose box holds its words, and the background between the chip's outline (1 px wide, centred on the rect's
 * edge) and the em box of the hub line above it as getBBox reports it (`above`: the least over that line's texts; null
 * on the first line); and how many chips the drawing has.
 */
function hubBadgeFacts() {
  const svg = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga [data-inst="kakshya"] svg.inst-svg')
  const r2 = (v) => Math.round(v * 100) / 100
  const word = (t) => (t.firstChild?.nodeValue ?? '').trim()
  const title = (t) => t.querySelector('title')?.textContent ?? ''
  const chips = [...(svg?.querySelectorAll('.kx-ub') ?? [])].map((c) => c.getBBox())
  return {
    chips: chips.length,
    badges: [...(svg?.querySelectorAll('text.kx-ub-t[data-hub="shod"]') ?? [])].map((t) => {
      const b = t.getBBox()
      const line = t.getAttribute('data-line')
      const left = [...svg.querySelectorAll(`text[data-hub="shod"][data-line="${line}"]`)].filter((u) => u !== t && u.getBBox().x < b.x).sort((u, v) => v.getBBox().x - u.getBBox().x)[0]
      const chip = chips.find((c) => c.x <= b.x && c.x + c.width >= b.x + b.width)
      const prev = [...svg.querySelectorAll(`text[data-hub="shod"][data-line="${Number(line) - 1}"]`)].map((u) => u.getBBox())
      return {
        word: word(t),
        line,
        title: title(t),
        left: left ? { text: word(left), cls: left.getAttribute('class'), title: title(left), x1: r2(left.getBBox().x + left.getBBox().width) } : null,
        chip: chip ? { x0: r2(chip.x), x1: r2(chip.x + chip.width) } : null,
        above: chip && prev.length ? { gap: r2(chip.y - 0.5 - Math.max(...prev.map((u) => u.y + u.height))), words: [...svg.querySelectorAll(`text[data-hub="shod"][data-line="${Number(line) - 1}"]`)].map(word).join(' ') } : null,
      }
    }),
  }
}

/**
 * In the page: the Unverified Badges among the top-left caption rows (IN-kakshya §6, §15: after ekādhipatya without a
 * trace), each its drawn word, its title, the run left of it on its row (words, class, title, left and right edges), its
 * chip's left edge, and the background between the chip's outline and the em box of the left row above it (`above`),
 * as getBBox reports it, with that row's words.
 */
function tlBadgeFacts() {
  const svg = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga [data-inst="kakshya"] svg.inst-svg')
  const r2 = (v) => Math.round(v * 100) / 100
  const word = (t) => (t.firstChild?.nodeValue ?? '').trim()
  const title = (t) => t.querySelector('title')?.textContent ?? ''
  const half = Number(svg?.getAttribute('width') ?? 0) / 2
  const caps = [...(svg?.querySelectorAll('text.kx-cap:not([data-hub]):not([data-foot])') ?? [])].filter((t) => Number(t.getAttribute('x')) < half)
  const chips = [...(svg?.querySelectorAll('.kx-ub') ?? [])].map((c) => c.getBBox())
  return caps
    .filter((t) => t.classList.contains('kx-ub-t'))
    .map((t) => {
      const b = t.getBBox()
      const y = Number(t.getAttribute('y'))
      const row = caps.filter((u) => Number(u.getAttribute('y')) === y && u !== t)
      const left = row.filter((u) => u.getBBox().x < b.x).sort((u, v) => v.getBBox().x - u.getBBox().x)[0]
      const chip = chips.find((c) => c.x <= b.x && c.x + c.width >= b.x + b.width)
      const ys = caps.map((u) => Number(u.getAttribute('y'))).filter((v) => v < y)
      const prevY = ys.length ? Math.max(...ys) : null
      const prev = prevY === null ? [] : caps.filter((u) => Number(u.getAttribute('y')) === prevY)
      return {
        word: word(t),
        title: title(t),
        row: row.length + 1,
        left: left ? { text: word(left), cls: left.getAttribute('class'), title: title(left), x0: r2(left.getBBox().x), x1: r2(left.getBBox().x + left.getBBox().width) } : null,
        chip: chip ? { x0: r2(chip.x - 0.5) } : null,
        above: chip && prev.length ? { gap: r2(chip.y - 0.5 - Math.max(...prev.map((u) => u.getBBox().y + u.getBBox().height))), words: prev.map(word).join(' ') } : null,
      }
    })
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

/**
 * In the page: the loupe's fan as drawn. Its sign, its eight slot lords, and per ring (`data-g`) the contributor of each
 * mark and each open stroke: the lord whose label stands at the piece's angle about the field's centre (the fan draws
 * a slot's mark and its lord at the same magnified angle), with the angle between them.
 */
function fanFacts() {
  const svg = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga [data-inst="kakshya"] svg.inst-svg')
  const rim = svg?.querySelector('circle.inst-fr')
  if (!svg || !rim) return null
  const cx = Number(rim.getAttribute('cx'))
  const cy = Number(rim.getAttribute('cy'))
  const angle = (x, y) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI
  const lords = [...svg.querySelectorAll('text.kx-lord')].map((t) => {
    const b = t.getBBox()
    return { c: t.getAttribute('data-lord'), a: angle(b.x + b.width / 2, b.y + b.height / 2) }
  })
  const nearest = (a) => lords.reduce((best, l) => {
    const d = Math.abs(((((a - l.a + 180) % 360) + 360) % 360) - 180)
    return d < best.d ? { c: l.c, d } : best
  }, { c: null, d: Infinity })
  const read = (sel) =>
    Object.fromEntries(
      [...svg.querySelectorAll(sel)].map((p) => [
        p.getAttribute('data-g'),
        [...(p.getAttribute('d') ?? '').matchAll(/M([\d.-]+) ([\d.-]+)L([\d.-]+) ([\d.-]+)/g)].map((m) => nearest(angle((Number(m[1]) + Number(m[3])) / 2, (Number(m[2]) + Number(m[4])) / 2))),
      ]),
    )
  return { sign: Number(svg.querySelector('path[data-loupe]')?.getAttribute('data-loupe')), lords: lords.length, marks: read('path.kx-rk[data-loupe]'), open: read('path.kx-rk-o[data-loupe]') }
}

/**
 * T-EQ, the loupe's fan against the engine (INSTRUMENTS-PORT §6.2 `every mark ↔ prastāra cell`): on each ring the fan
 * draws (`rings`), its marks are exactly the contributors whose prastāra bindu is 1 in the loupe's sign and whose cell is
 * not open, its open strokes exactly the open cells (`open(g, c, s)`, the engine's `ashtakavarga.prastara.<g>.<c>.<s>`,
 * ruling C9), each piece within 0.5° of its lord's label. Run at `signs` loupe signs, the cursor moved there by →.
 */
async function fanAgainstEngine(ctx, label, eng, rings, open, signs = 3) {
  const bad = []
  const seen = []
  // the pointer off the field, so the loupe follows the cursor
  await ctx.page.mouse.move(2, 2)
  for (let i = 0; i < signs; i++) {
    if (i > 0) await key(ctx, 'ArrowRight')
    const f = await ctx.page.evaluate(fanFacts)
    if (!f || f.lords !== 8) {
      bad.push(`no fan (${f?.lords ?? 0} lords)`)
      continue
    }
    seen.push(f.sign)
    for (const g of rings) {
      for (const [what, got, want] of [
        ['marks', f.marks[g] ?? [], KAKSHYA.filter((c) => !open(g, c, f.sign) && eng.av.prastara[g][c][f.sign] === 1)],
        ['open strokes', f.open[g] ?? [], KAKSHYA.filter((c) => open(g, c, f.sign))],
      ]) {
        const cs = got.map((m) => m.c).sort()
        if (JSON.stringify(cs) !== JSON.stringify([...want].sort())) bad.push(`${g} in sign ${f.sign}: ${what} ${cs.join(' ') || 'none'}, the engine ${want.join(' ') || 'none'}`)
        const far = got.find((m) => m.d > 0.5)
        if (far) bad.push(`${g} in sign ${f.sign}: a piece ${far.d.toFixed(3)}° from ${far.c}'s label`)
      }
    }
  }
  // the cursor back where it was
  for (let i = 1; i < signs; i++) await key(ctx, 'ArrowLeft')
  const opened = rings.flatMap((g) => seen.flatMap((s) => KAKSHYA.filter((c) => open(g, c, s)).map((c) => `${g}.${c}.${s}`)))
  ctx.check(seen.length === signs && bad.length === 0, `${label}: the loupe's fan in signs ${seen.join(', ')} marks exactly the contributors whose prastāra bindu is 1 on ${rings.length === 1 ? `${rings[0]}'s ring` : 'each of the seven rings'}${opened.length ? `, its open strokes exactly the ${opened.length} listed cells (${opened.slice(0, 6).join(', ')}${opened.length > 6 ? ', …' : ''})` : ', no open stroke'}, each at its lord's angle${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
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
 * switch and the two steppers, Śodhana and the Stamp (each box and height, and whether a point at its centre reaches it); how far the row overflows past the
 * kit's own 6 px for Collapse (instruments.css `.inst-col`: its glyph 6 px in from the padding edge); the rule line's
 * shown statement, whether its box clips it, its title (where the kit's ladder moves the tags there, `; tags: …`), its
 * tags and Unverified badges (no-break spaces as spaces) and checks (their visible words), and their right edge against
 * the line's.
 */
function chromeFacts() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga [data-inst="kakshya"]')
  if (!card) return null
  const r2 = (v) => Math.round(v * 100) / 100
  const box = (el) => {
    if (!el) return null
    const b = el.getBoundingClientRect()
    const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
    return { x0: r2(b.left), x1: r2(b.right), w: r2(b.width), h: r2(b.height), hit: !!top && (top === el || el.contains(top)) }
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
    stamp: box(card.querySelector('.inst-h button.kx-stamp')),
    // each control's inset, its outer edge to its first word (IN-kakshya §16: one inset at 1280)
    inset: Object.fromEntries(
      [
        ['seg', '.inst-h [role="radiogroup"]'],
        ['shod', '.inst-h button.kx-shod'],
        ['stamp', '.inst-h button.kx-stamp'],
      ].map(([k, sel]) => {
        const el = card.querySelector(sel)
        const walk = el ? document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() && !n.parentElement?.closest('.visually-hidden') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) }) : null
        const t = walk?.nextNode()
        if (!el || !t) return [k, null]
        const r = document.createRange()
        r.selectNodeContents(t)
        return [k, r2(r.getBoundingClientRect().left - el.getBoundingClientRect().left)]
      }),
    ),
    overflow: head ? r2(head.scrollWidth - head.clientWidth - colMargin) : null,
    shown: words(what?.querySelector('[aria-hidden="true"]')),
    clipped: what ? r2(what.scrollWidth - what.clientWidth) : null,
    title: what?.getAttribute('title') ?? null,
    tags: [...(rule?.querySelectorAll('.inst-tag') ?? [])].map(words),
    badges: [...(rule?.querySelectorAll('.inst-rl-badge') ?? [])].map(words),
    // what each Unverified badge is heard as after its word (the kit's hidden `: <words>`), and its title
    badgeSaid: [...(rule?.querySelectorAll('.inst-rl-badge') ?? [])].map((b) => (b.nextElementSibling?.matches('.visually-hidden') ? (b.nextElementSibling.textContent ?? '') : '')),
    badgeTitles: [...(rule?.querySelectorAll('.inst-rl-badge') ?? [])].map((b) => b.getAttribute('title') ?? ''),
    checks: [...(rule?.querySelectorAll('.inst-rl-chk') ?? [])].map(words),
    past: rule ? r2(lastRight - rule.getBoundingClientRect().right) : null,
  }
}

/**
 * The card's one left edge (in the page; IN-kakshya §6, §12, SCOPE C12): the drawing's left and right (the card's 14 px
 * rail each side), the title's and the rule line's first words' left, and each caption row's drawn ends: the texts and
 * key swatches outside the field's rim, grouped by line, a left row's least x and a right row's greatest (their drawn
 * boxes, the advance, not the ink).
 */
function edgeFacts() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga [data-inst="kakshya"]')
  const svg = card?.querySelector('svg.inst-svg')
  if (!card || !svg) return null
  const r2 = (v) => Math.round(v * 100) / 100
  const firstLeft = (el) => {
    const walk = el ? document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() && !n.parentElement?.closest('.visually-hidden') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) }) : null
    const t = walk?.nextNode()
    if (!t) return null
    const r = document.createRange()
    r.selectNodeContents(t)
    return r.getClientRects()[0]?.left ?? null
  }
  const sb = svg.getBoundingClientRect()
  const W = Number(svg.getAttribute('width'))
  const rim = Math.max(...[...svg.querySelectorAll('circle.inst-fr')].map((c) => Number(c.getAttribute('r'))))
  const rimC = svg.querySelector('circle.inst-fr')
  const [cx, cy] = [Number(rimC?.getAttribute('cx')), Number(rimC?.getAttribute('cy'))]
  // outside the rim: a caption's (the sign band, the hub and the readout stand inside it)
  const outside = (b) => b.width > 0 && Math.hypot(Math.max(b.x - cx, 0, cx - b.x - b.width), Math.max(b.y - cy, 0, cy - b.y - b.height)) > rim
  // a line: the texts on one baseline, and each key swatch whose middle their box holds
  const byY = new Map()
  for (const t of svg.querySelectorAll('text')) {
    const b = t.getBBox()
    if (!outside(b)) continue
    const line = byY.get(t.getAttribute('y')) ?? { y0: Infinity, y1: -Infinity, xs: [] }
    byY.set(t.getAttribute('y'), { y0: Math.min(line.y0, b.y), y1: Math.max(line.y1, b.y + b.height), xs: [...line.xs, [b.x, b.x + b.width]] })
  }
  for (const el of svg.querySelectorAll('path[data-key], line.kx-sw, line.kx-mean, line.kx-band, rect.kx-lane')) {
    const b = el.getBBox()
    const mid = b.y + b.height / 2
    const line = [...byY.values()].find((l) => l.y0 <= mid && mid <= l.y1)
    // (an SVGRect's fields are its prototype's getters, so they are copied by name: a spread would drop them)
    if (line && outside({ x: b.x, y: b.y, width: Math.max(b.width, 1e-9), height: b.height })) line.xs.push([b.x, b.x + b.width])
  }
  // a line's rows: its runs a word space or a swatch's gap apart, split where a left and a right row stand 16 px apart;
  // a row nearer the left edge is a left row (its start read), else a right row (its end read)
  const lines = [...byY.entries()]
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .flatMap(([y, l]) => {
      const rows = []
      for (const [x0, x1] of l.xs.sort((a, b) => a[0] - b[0])) {
        const last = rows[rows.length - 1]
        if (last && x0 - last[1] <= 10) last[1] = Math.max(last[1], x1)
        else rows.push([x0, x1])
      }
      return rows.map(([x0, x1]) => (x0 <= W - x1 ? { y: Number(y), left: r2(x0), right: null } : { y: Number(y), left: null, right: r2(W - x1) }))
    })
  const title = firstLeft(card.querySelector('.inst-t'))
  const rule = firstLeft(card.querySelector('.inst-rule'))
  return { title: title === null ? null : r2(title - sb.left), rule: rule === null ? null : r2(rule - sb.left), lines }
}

/**
 * In the page: the baselines (a zero-size inline block's bottom, as `leadTitle` reads one) of the field card's title and
 * of the Aṣṭakavarga lead card's beside it (SCOPE C58: one title baseline for every card in a row), in the viewport.
 */
function titleBaselines() {
  const view = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga')
  const at = (el) => {
    if (!el) return null
    const m = document.createElement('span')
    m.style.cssText = 'display:inline-block;width:0;height:0'
    el.appendChild(m)
    const y = m.getBoundingClientRect().bottom
    m.remove()
    return Math.round(y * 100) / 100
  }
  return { field: at(view?.querySelector('[data-inst="kakshya"] .inst-t > span:first-child')), lead: at(view?.querySelector('.av-head h2 [lang="sa-Latn"]')) }
}

/**
 * In the page: the field card's Devanagari gloss as the title row draws it or lists it (IN-kakshya §16; SCOPE C57, C21,
 * C64): the gloss in the title; the note's words, title, width, whether it stands inside the card and how far its note
 * clips it; and the spoken list's last line.
 */
function glossFacts() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga [data-inst="kakshya"]')
  if (!card) return null
  const r2 = (v) => Math.round(v * 100) / 100
  const left = card.querySelector('.inst-note .kx-gloss-left')
  const note = left?.closest('.inst-note')
  const b = left?.getBoundingClientRect()
  const cb = card.getBoundingClientRect()
  return {
    deva: card.querySelector('.inst-t .inst-deva')?.textContent ?? null,
    left: left ? { text: left.textContent, title: left.getAttribute('title'), w: r2(b.width), inside: b.width > 0 && b.left >= cb.left - 0.5 && b.right <= cb.right + 0.5, clip: r2(note.scrollWidth - note.clientWidth) } : null,
    said: [...card.querySelectorAll('.inst-spoken li')].at(-1)?.textContent ?? null,
  }
}
/** What the title row leaves out where the gloss gives way, in words (model `glossLine`, kit `leftOutRungs`). */
const GLOSS_WORDS = 'Not drawn for want of room: the name in Devanagari'
const GLOSS_RUNGS = [GLOSS_WORDS, '1 not drawn for want of room', '1 not drawn', '+1']

/** The tags the kit's ladder moved to the rule's title (`chromeFacts`; SCOPE C72): its words after `; tags: `, or empty. */
const movedOf = (c) => {
  const i = (c.title ?? '').indexOf('; tags: ')
  return i < 0 ? '' : c.title.slice(i + '; tags: '.length)
}
/**
 * The tags the kit's ladder moved to the rule's title (`movedOf`), each by its words: the title holds `its words (its
 * title)` for each, parted by `; ` (no tag's title holds one), and `Śodhana rules (3)` keeps its count.
 */
const movedNames = (c) => (movedOf(c) === '' ? [] : movedOf(c).split('; ').map((x) => /^(Śodhana rules \([^)]+\)|[^(]+?)(?: \(|$)/.exec(x)?.[1] ?? x))
/** A rule tag in its short form (model `shodRuleTags`: `Śodhana rules (3)` is `rules (3)`; the card's other tags have none). */
const tagShort = (t) => t.replace(/^Śodhana (rules \()/, '$1')
/**
 * In the page: the room the rule line under `sel` gives up to draw `words` as tag chips after its statement, as the
 * ladder's rung before the one that moved them draws them: each chip's width and margins, a gap each, and the margin a
 * drawn tag or badge after them takes (`.inst-tag ~ .inst-tag`). The chips are laid in the line and taken out in the
 * same task, so no frame paints them and no observer sees them.
 */
function chipsRoom([sel, words]) {
  const line = document.querySelector(`${sel} .inst-rule`)
  const what = line?.querySelector(':scope > .inst-rl-what')
  if (!line || !what) return null
  const px = (v) => parseFloat(v) || 0
  // what the line's items other than the statement take: their widths and margins (the checks' auto left margin is
  // free space, not taken) and the gaps between all the items, as `ruleRoom` reckons them
  const taken = () => {
    const items = [...line.children].filter((e) => !e.classList.contains('visually-hidden'))
    const gaps = px(getComputedStyle(line).columnGap) * Math.max(0, items.length - 1)
    return items.filter((e) => e !== what).reduce((a, e) => a + (e.classList.contains('inst-rl-checks') ? 0 : px(getComputedStyle(e).marginLeft)) + px(getComputedStyle(e).marginRight) + e.getBoundingClientRect().width, gaps)
  }
  const before = taken()
  const chips = words.map((w) => {
    const chip = document.createElement('span')
    chip.className = 'inst-tag inst-tag-variant'
    chip.appendChild(document.createElement('span')).textContent = w
    return chip
  })
  what.after(...chips)
  const after = taken()
  for (const chip of chips) chip.remove()
  return after - before
}
/**
 * Whether the rule line carries a tag that starts `head` (IN-kakshya §7): drawn (a tag, or an Unverified badge), or moved
 * to the statement's title by the kit's ladder, where each moved tag is `its words (its title)` after `; tags: ` or `; `.
 */
const ruleHas = (c, head) => c.tags.some((t) => t.startsWith(head)) || c.badges.some((t) => t.startsWith(head)) || movedOf(c).startsWith(head) || movedOf(c).includes(`; ${head}`)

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
    // the readout's runs' titles (where the fan stands down, its graha's run names the cell and the slots' lords)
    titles: [...svg.querySelectorAll('text.kx-ro')].map((t) => t.querySelector('title')?.textContent ?? '').filter(Boolean),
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
  // a prastāra cell the engine lists is undetermined (`td.ud`, ruling C9), read as the field's open slot `o`
  const pr = [...(view?.querySelectorAll('table.pr tbody tr') ?? [])].slice(0, 8)
  pr.forEach((tr, k) => {
    const cells = [...tr.querySelectorAll('td.on, td.off, td.ud')].slice(0, 12)
    cells.forEach((td, s) => (out[`${g} ${k}:${s}`] = td.classList.contains('ud') ? 'o' : td.classList.contains('on') ? '1' : '0'))
  })
  return out
}

/**
 * T-EQ in a Śodhana step, the field (in the page; self-contained): the sign band's numerals, the focus graha's row at the
 * step (`vy` where the Varies rule stands in a numeral's place), and the slots of the ring of the graha the prastāra
 * shows (the grid's current row), `o` an open slot, by key.
 */
function readShodField() {
  const view = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga')
  const svg = view?.querySelector('[data-inst="kakshya"] svg.inst-svg')
  const out = {}
  for (const t of svg?.querySelectorAll('text[data-shod]') ?? []) out[`row ${t.getAttribute('data-s')}`] = (t.firstChild?.nodeValue ?? '').trim()
  for (const l of svg?.querySelectorAll('line.kx-vy[data-shod="undetermined"]') ?? []) out[`row ${l.getAttribute('data-s')}`] = 'vy'
  const rows = [...(view?.querySelectorAll('table.avg tbody tr') ?? [])]
  const g = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'][rows.findIndex((tr) => tr.classList.contains('on'))]
  const slots = svg?.querySelector(`path.kx-rk[data-g="${g}"]:not([data-loupe])`)?.getAttribute('data-slots') ?? ''
  for (let s = 0; s < 12; s++) for (let k = 0; k < 8; k++) out[`${g} ${k}:${s}`] = slots[8 * s + k] ?? 'absent'
  return out
}

/**
 * T-EQ in a Śodhana step, the tables (in the page): the grid's current row as drawn at the step its Śodhana shows (`vy`
 * a cell the birth time may change), and the prastāra's cells (`on` a point, `o` an undetermined cell, ruling C9), by
 * sign, for the graha the prastāra shows. Screen-reader words are left out.
 */
function readShodTables() {
  const view = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga')
  const text = (el) => {
    const c = el.cloneNode(true)
    for (const h of c.querySelectorAll('.visually-hidden, .sr-text')) h.remove()
    return c.textContent.replace(/\s+/g, ' ').trim()
  }
  const out = {}
  const rows = [...(view?.querySelectorAll('table.avg tbody tr') ?? [])]
  const on = rows.findIndex((tr) => tr.classList.contains('on'))
  const g = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'][on]
  ;[...(rows[on]?.querySelectorAll('td:not(.avg-total)') ?? [])].forEach((td, s) => (out[`row ${s}`] = td.classList.contains('vy') ? 'vy' : text(td)))
  const pr = [...(view?.querySelectorAll('table.pr tbody tr') ?? [])].slice(0, 8)
  pr.forEach((tr, k) => {
    const cells = [...tr.querySelectorAll('td.on, td.off, td.ud')].slice(0, 12)
    cells.forEach((td, s) => (out[`${g} ${k}:${s}`] = td.classList.contains('ud') ? 'o' : td.classList.contains('on') ? '1' : '0'))
  })
  return out
}

/** The Stamp's step 21 (IN-kakshya §16): the Moon's drop, the seventh contributor in kakṣyā order (`KAKSHYA`). */
const STAMP_DROP_MO = KAKSHYA.indexOf('Mo')

/**
 * T-EQ under a covered state (T-STATE, IK.md §16; review 1 of wave 4: no covered state held the field to its
 * companion, and the second chart was never opened): the field against the grid and the prastāra as drawn, then
 * against the engine's Aṣṭakavarga for the chart the tab shows (`chart`, by name), each figure by its own key (an
 * undetermined value the Varies rule, an open slot `o`: ruling C9). Graha and Field: the SAV numerals and the
 * prastāra's graha's ring (in Field each of the seven rings against the engine). After trikoṇa: the numerals the
 * grid's row of the focus graha shows at that step, and its ring. The Stamp at step 21: the numerals, the ring holding
 * the contributors stamped before the Moon (its slots and the Lagna's `-`, the Moon's falling from the hub), and the
 * Moon's strokes into exactly the signs its prastāra column marks or the engine lists open.
 */
async function stateEq(ctx, mode, state, chart) {
  const page = ctx.page
  const label = `T-EQ, ${mode} · ${state} on ${chart}`
  const e = await engineAv(ctx, chart)
  if (!e) {
    ctx.check(false, `${label}: the engine computed no Aṣṭakavarga for ${chart}`)
    return
  }
  const whole = e.indeterminate.includes('ashtakavarga') && !e.indeterminate.some((k) => k.startsWith('ashtakavarga.'))
  const listed = (k) => whole || e.indeterminate.includes(`ashtakavarga.${k}`)
  const open = (g, c, s) => listed(`prastara.${g}.${c}.${s}`)
  const stamp = mode.startsWith('Stamp')
  const shod = mode.startsWith('Śodhana')
  // the companion as drawn: the Stamp's ring holds some contributors only, so its unstamped slots (`-`) are set aside
  // and must be exactly the Moon's and the Lagna's
  if (shod) await eqCompanion(ctx, `${label}: the field and the grid's row and prastāra`, readShodField, readShodTables)
  else if (!stamp) await eqCompanion(ctx, `${label}: the field and the grid's SAV row and prastāra`, readField, readTables)
  else {
    const a = await page.evaluate(readField)
    const b = await page.evaluate(readTables)
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()
    const off = keys.filter((k) => a[k] !== '-' && a[k] !== b[k]).map((k) => `${k}: “${a[k] ?? 'absent'}” vs “${b[k] ?? 'absent'}”`)
    const unstamped = keys.filter((k) => a[k] === '-')
    const wantUnstamped = keys.filter((k) => / \d:\d+$/.test(k) && Number(k.split(' ')[1].split(':')[0]) >= STAMP_DROP_MO)
    ctx.check(
      off.length === 0 && unstamped.length === 24 && unstamped.join() === wantUnstamped.join(),
      `${label}: the field and the grid's SAV row and prastāra agree on ${keys.length - unstamped.length} facts, the ${unstamped.length} slots of the Moon and the Lagna not yet stamped (${wantUnstamped.length})${off.length ? ` (${off.slice(0, 6).join('; ')})` : ''}`,
    )
  }
  // and the engine for the chart shown: the rings drawn, the Stamp's drop (read below with its signs) set aside
  const f = await page.evaluate(fieldFacts)
  const drawnRings = f.rings.filter((r) => !r.drop)
  const num = (t) => t.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d)))
  const bad = []
  const focus = drawnRings[0]?.g
  const SIGNS = Array.from({ length: 12 }, (_, s) => s)
  const rowOf = (s) => (shod ? e.av.trikona[focus]?.[s] : e.av.sav[s])
  const keyOf = (s) => (shod ? `trikona.${focus}.${s}` : `sav.${s}`)
  for (const s of SIGNS) {
    if (listed(keyOf(s))) {
      if (f.nums[s] !== undefined || !f.vyAt.includes(s)) bad.push(`sign ${s}: the engine lists ${keyOf(s)}, the field draws ${f.nums[s] ?? 'no numeral'}${f.vyAt.includes(s) ? ' and' : ' and no'} Varies rule`)
    } else if (f.nums[s] === undefined || num(f.nums[s]) !== String(rowOf(s))) bad.push(`sign ${s}: ${f.nums[s] ?? 'no numeral'}, the engine's ${keyOf(s)} ${rowOf(s)}`)
  }
  for (const r of drawnRings) {
    const want = Array.from({ length: 96 }, (_, i) => {
      const c = KAKSHYA[i % 8]
      const s = Math.floor(i / 8)
      if (stamp && r.g === focus && i % 8 >= STAMP_DROP_MO) return '-'
      return open(r.g, c, s) ? 'o' : String(e.av.prastara[r.g][c][s])
    }).join('')
    if (r.slots !== want) bad.push(`${r.g}'s ring: its data-slots differ from the engine's prastāra (open where listed)`)
  }
  if (stamp) {
    if (f.stamp?.step !== '21') bad.push(`the Stamp at step ${f.stamp?.step ?? 'none'}, not 21`)
    const signs = f.drop.filter((x) => x.c === 'Mo').flatMap((x) => x.signs).sort((x, y) => x - y)
    const wantSigns = SIGNS.filter((s) => open(focus, 'Mo', s) || e.av.prastara[focus].Mo[s] === 1)
    if (signs.join() !== wantSigns.join()) bad.push(`the Moon's strokes into signs ${signs.join(' ')}, the engine's ${wantSigns.join(' ')}`)
  }
  const rings = mode === 'Field' ? 7 : 1
  ctx.check(
    drawnRings.length === rings && !!focus && bad.length === 0,
    `${label}: against the engine's Aṣṭakavarga for ${chart}: ${shod ? `${focus}'s row after trikoṇa` : 'the SAV'} by sign (${SIGNS.map((s) => f.nums[s] ?? 'vy').join(' ')}), ${drawnRings.length} ring${drawnRings.length === 1 ? '' : 's'} slot by slot${stamp ? ", the Moon's strokes" : ''}${whole ? ' (the whole record listed)' : ''}${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`,
  )
  if (state === 'labels=hi') await ruleUnderHi(ctx, label, mode === 'Field')
}

/** In the page: the rule line's drawn words, their Devanagari runs (`lang="sa-Deva"`), its title and its heard words (IN-kakshya §7). */
function ruleWords() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-ashtakavarga [data-inst="kakshya"]')
  const what = card?.querySelector('.inst-rule .inst-rl-what')
  const drawn = what?.querySelector('[aria-hidden="true"]')
  const flat = (t) => (t ?? '').replace(/\s+/g, ' ').trim()
  return {
    shown: flat(drawn?.textContent),
    deva: [...(drawn?.querySelectorAll('[lang="sa-Deva"]') ?? [])].map((x) => x.textContent ?? ''),
    title: what?.getAttribute('title') ?? null,
    said: flat(what?.querySelector(':scope > .visually-hidden')?.textContent),
    opened: !!card?.closest('.kx-host')?.classList.contains('kx-open'),
  }
}

/**
 * The kakṣyā order as Field's `outer to inner:` caption row draws the seven ring lords (`fieldFacts` `caption`), then
 * the Lagna, which no caption row names (`लग्न`, the last word of `DEVA_ORDER`); null where no such row is drawn (Graha
 * draws `BAV of <lord>` there).
 */
export function captionOrder(caption) {
  const row = caption.find((l) => l.startsWith('outer to inner: '))
  return row === undefined ? null : `${row.slice('outer to inner: '.length)} ${DEVA_ORDER.split(' ').at(-1)}`
}

/**
 * Where the rule line's kakṣyā order (`drawn`, `titled`: as the line draws it and as its title holds it, null where
 * it does not) differs from the captions' (`captioned`, `captionOrder`; in Field, `field`) and from `DEVA_ORDER`, the
 * spelling IN-kakshya §7 gives, each worded; Field with no order caption fails.
 */
export function orderProblems({ drawn, titled, captioned, field }) {
  const bad = []
  if (drawn === null && titled === null) bad.push('no order drawn or titled')
  if (field && captioned === null) bad.push('no “outer to inner” caption row drawn')
  if (captioned !== null && captioned !== DEVA_ORDER) bad.push(`the captions' order “${captioned}”, not ${DEVA_ORDER}`)
  for (const [where, o] of [
    ['drawn', drawn],
    ['in the title', titled],
  ]) {
    if (o === null) continue
    if (o !== DEVA_ORDER) bad.push(`the order ${where} “${o}”`)
    if (captioned !== null && o !== captioned) bad.push(`the order ${where} “${o}”, the captions' “${captioned}”`)
  }
  return bad
}

/**
 * The rule line under Devanagari labels (IN-kakshya §7, §8; review 2 of wave 4): its kakṣyā order, wherever the line
 * draws it or its title holds it, is the lords' names as IN-kakshya §7 spells them (`DEVA_ORDER`) and, in Field, as
 * the `outer to inner:` caption row draws them (`captionOrder`; detail-QA round 1, strength-60: the check compared the
 * line with the constant alone, and said it agreed with the captions), never the Latin codes, drawn as one sa-Deva run;
 * it is heard with their English names. Read at the width the state leaves, and in Field at 1280 too, where the card
 * opens across the row and the line draws the statement; there it is shot.
 */
async function ruleUnderHi(ctx, label, field) {
  const page = ctx.page
  const num = (t) => (t ?? '').replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d)))
  const read = async (at) => {
    const r = await page.evaluate(ruleWords)
    const order = (t) => /in the order (.+?) · ring/.exec(num(t))?.[1] ?? null
    const drawn = order(r.shown)
    const titled = order(r.title)
    const captioned = captionOrder((await page.evaluate(fieldFacts))?.caption ?? [])
    const bad = orderProblems({ drawn, titled, captioned, field })
    if (drawn !== null && !r.deva.includes(DEVA_ORDER)) bad.push(`the drawn order not one sa-Deva run (${r.deva.join(' | ') || 'none'})`)
    if (!r.said.includes(`in the order ${HEARD_ORDER} ·`)) bad.push(`heard “${r.said}”`)
    return { ok: bad.length === 0, words: `${at}: “${r.shown}”${drawn === null ? ` (the order in its title: “${titled ?? 'none'}”)` : ''}${r.opened ? ', the card opened' : ''}${bad.length ? ` (${bad.join('; ')})` : ''}`, opened: r.opened }
  }
  const here = await read(`at ${await page.evaluate(() => window.innerWidth)}`)
  const out = [here]
  if (field) {
    await ctx.setWindow(1280, 900)
    await settled(ctx, ID)
    const opened = await read('in Field at 1280')
    out.push({ ...opened, ok: opened.ok && opened.opened })
    await cardShot(ctx, 'kakshya-field-opened-1280-devanagari')
    await ctx.setWindow(1440, 900)
    await settled(ctx, ID)
  }
  ctx.check(
    out.every((r) => r.ok),
    `${label}: the rule line names the kakṣyā order's lords, ${DEVA_ORDER}${field ? `, as Field's “outer to inner” caption row draws the seven rings (then लग्न)` : ''}, and is heard with their English names: ${out.map((r) => r.words).join('; ')}`,
  )
}

/**
 * The second chart T-STATE covers (IK.md §16, ruling I7): test/fixtures/instrument-states.json `secondChart`'s input,
 * saved under a name of its own through the API once a run and opened afresh on Strength · Aṣṭakavarga through the
 * app's open hook (`freshTab`; the palette's list does not hold a chart saved through the API), so the active tab's
 * chart is at the fixture's instant and place. Returns its name.
 */
const SECOND = 'E2E Kakshya second chart'
async function secondChartTab(ctx) {
  const input = { ...JSON.parse(readFileSync(join(ROOT, 'test', 'fixtures', 'instrument-states.json'), 'utf8')).secondChart.input, name: SECOND }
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
  ctx.check(err === null, `kakshya: the second chart (instrument-states.json) saved as ${SECOND} (${err ?? 'ok'})`)
  await freshTab(ctx, SECOND, { section: 'strength', sub: 'ashtakavarga' })
  return SECOND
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

/** The field back at rest: Graha, no Stamp running (its D would step the Stamp), no Śodhana step. */
export async function atRest(ctx) {
  for (let i = 0; i < 5; i++) {
    const f = await ctx.page.evaluate(fieldFacts)
    if (f.mode === 'Field') await key(ctx, 'g')
    else if (f.stamp?.on) await key(ctx, 'Escape')
    else if (f.shod && f.shod.step !== 'rest') await key(ctx, 'd')
    else return
  }
}

/** In the page: the showing Strength view's segment set by a click on its radio (`name` its label); whether it was found. */
function pickSegment(name) {
  const group = [...document.querySelectorAll('[role="radiogroup"][aria-label="Strength view"]')].find((g) => g.offsetParent !== null)
  const input = [...(group?.querySelectorAll('label') ?? [])].find((l) => l.textContent.trim() === name)?.querySelector('input')
  input?.click()
  return !!input
}

/** The Strength segment on Ṣaḍbala, which unmounts the Aṣṭakavarga view and the field's registry entry with it. */
async function segmentAway(ctx) {
  const page = ctx.page
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await page.evaluate(pickSegment, 'Ṣaḍbala')
  await page.waitForFunction((k) => !window.__verify?.instruments?.[k], ID)
}

/**
 * A cold mount of the field (T-PERF, R-R): the segment away to Ṣaḍbala and back, which mounts the view fresh as a tab's
 * first visit does (a view switch away and back by the view keys only shows the kept mount again: TabContent's Activity),
 * the request cache emptied between (SCOPE C59, as the kit's `coldMount`).
 */
async function segmentMount(ctx) {
  await segmentAway(ctx)
  await ctx.page.evaluate(() => window.__verify?.cache?.clear())
  await ctx.page.evaluate(pickSegment, 'Aṣṭakavarga')
  await settled(ctx, ID)
  return ctx.page
}

/** The tab's focus graha set to `x` by its grid row head, the selection then cleared (Esc), the pointer away. */
export async function focusGraha(ctx, x) {
  await ctx.page.locator(`${VIEW} table.avg tbody tr:nth-child(${GRID_ROWS.indexOf(x) + 1}) th button.avg-row`).click()
  await ctx.page.keyboard.press('Escape')
  await ctx.page.mouse.move(2, 2)
  await settled(ctx, ID)
}

/**
 * What the app's live region says once it has changed from `was` to words starting `want` (it is debounced 250 ms and
 * cleared a frame before it is set: state.tsx announce), or what it says after 3 s.
 */
async function liveSaid(ctx, was, want) {
  const read = () => document.querySelector('.visually-hidden[aria-live="polite"][role="status"]')?.textContent?.trim() ?? ''
  await ctx.page
    .waitForFunction(
      ([w, x]) => {
        const t = document.querySelector('.visually-hidden[aria-live="polite"][role="status"]')?.textContent?.trim() ?? ''
        return t !== w && t.startsWith(x)
      },
      [was, want],
      { timeout: 3000 },
    )
    .catch(() => null)
  return ctx.page.evaluate(read)
}

/**
 * In the page: the drawing's grid (IN-kakshya §8, the kit's `grid`): its role, each row's `data-row` and its cells'
 * keys in order, the cells outside a row, and any target still a flat `role="button"`.
 */
function gridFacts(svgSel) {
  const svg = document.querySelector(svgSel)
  const rows = [...(svg?.querySelectorAll('[data-layer="hit"] > [role="row"]') ?? [])]
  const inRows = rows.reduce((a, r) => a + r.querySelectorAll('[role="gridcell"]').length, 0)
  return {
    role: svg?.getAttribute('role') ?? null,
    rows: rows.map((r) => [r.getAttribute('data-row'), [...r.children].filter((c) => c.matches('rect.inst-hit')).map((c) => `${c.getAttribute('role')} ${c.getAttribute('data-hit')}`)]),
    loose: (svg?.querySelectorAll('rect.inst-hit').length ?? 0) - inRows,
    buttons: svg?.querySelectorAll('[role="button"]').length ?? 0,
  }
}
/** Whether the grid's rows are `want`'s rings in order, each its twelve cells in sign order. */
const gridIs = (x, want) =>
  x.role === 'grid' && x.loose === 0 && x.buttons === 0 && x.rows.map(([r]) => r).join() === want.join() && x.rows.every(([r, cs]) => cs.join() === Array.from({ length: 12 }, (_, s) => `gridcell ${r}:${s}`).join())

/** In the page: the keyboard's cell (null when the focus is not on one), the Tab stop's cell, the loupe's sign, and what the live region last said. */
function keyFacts(svgSel) {
  const svg = document.querySelector(svgSel)
  const a = document.activeElement
  return {
    key: svg?.contains(a) && a?.hasAttribute('data-key') ? a.getAttribute('data-key') : null,
    tab: svg?.querySelector('[tabindex="0"]')?.getAttribute('data-key') ?? null,
    loupe: svg?.querySelector('[data-loupe]')?.getAttribute('data-loupe') ?? null,
    selected: [...(svg?.querySelectorAll('[aria-label$="; selected"]') ?? [])].map((h) => h.getAttribute('data-key')),
    live: document.querySelector('.visually-hidden[aria-live="polite"][role="status"]')?.textContent?.trim() ?? '',
  }
}

/**
 * A shot of the card; when it is the opened card, also its foot: the opened card at 1280 × 900 is taller than the
 * window, and the app's time bar covers its foot in the first shot, so its rule line (IN-kakshya §7) is scrolled into
 * view and shot on its own, then the workspace back at its top.
 */
async function cardShot(ctx, name) {
  const page = ctx.page
  await ctx.shot(name, page.locator(CARD))
  if (!(await page.evaluate(fieldFacts))?.opened) return
  await page.locator(`${CARD} .inst-rule`).evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await ctx.shot(`${name}-rule`, page.locator(`${CARD} .inst-rule`))
  await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
}

/** The field's size by window width with overlay scroll bars (IN-kakshya §1: the card less its 14 px rail a side, SCOPE C12). */
const FIELD_F = { 1440: 488, 1280: 388 }

/**
 * S10-A1 at a window width (the facts `f`): the grid at its shipped width, the card what the grid leaves of the view
 * (the view the workspace less its scroll bar gutter, none or the classic bar's 11 px), its side inset the host's 14 px
 * rail (SCOPE C12), and the field the card's body: 488 / 388, 11 px less beside the classic bar.
 */
const sized = (f, w) =>
  f.side.w === GRID_W[w] && [0, 11].includes(f.gutter) && Math.abs(f.cols.w + f.gutter - VIEW_W[w]) < 0.5 && Math.abs(f.card.w - (f.cols.w - 8 - f.side.w)) < 0.5 && f.sides === 28 && f.F === f.card.w - f.sides && f.F === FIELD_F[w] - f.gutter

/** The distance from point q to segment [a, b]. */
const segPt = (q, a, b) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const L = dx * dx + dy * dy
  const t = L ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L)) : 0
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy)
}
/** Whether segments [a, b] and [c, d] cross. */
const crosses = (a, b, c, d) => {
  const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
}
/** Whether q is inside polygon P (even-odd). */
const insidePoly = (q, P) => {
  let c = false
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > q[1] !== P[j][1] > q[1] && q[0] < ((P[j][0] - P[i][0]) * (q[1] - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c
  return c
}
/** A polygon's edges (a two-point polygon is its one segment). */
const edgesOf = (P) => (P.length === 2 ? [[P[0], P[1]]] : P.map((a, i) => [a, P[(i + 1) % P.length]]))
/** The distance between polygons A and B (0 where they meet). */
const polyPoly = (A, B) => {
  if ((B.length > 2 && A.some((q) => insidePoly(q, B))) || (A.length > 2 && B.some((q) => insidePoly(q, A)))) return 0
  if (edgesOf(A).some(([a, b]) => edgesOf(B).some(([c, d]) => crosses(a, b, c, d)))) return 0
  return Math.min(...A.flatMap((q) => edgesOf(B).map(([a, b]) => segPt(q, a, b))), ...B.flatMap((q) => edgesOf(A).map(([a, b]) => segPt(q, a, b))))
}
/** A pin's triangle from its path (`tip, base, base`; the open chevron's two sides from its tip). */
const pinTri = (d) => {
  const pcs = pathVertices(d ?? '') ?? []
  return pcs.length === 2 ? [pcs[0][0], pcs[0][1], pcs[1][1]] : (pcs[0] ?? []).slice(0, 3)
}
/**
 * A drawn pin's outline half width: in Graha (`.kx-g`, 1.5 px) 0.75, in Field (`.kx-f`, 1 px) 0.5; none for the solid
 * pin (wave-3 review 2: 0.75 in Field too).
 */
const pinOw = (cls) => (/\bkx-(pin-off|pin-unk|nx)\b/.test(cls) ? (/\bkx-f\b/.test(cls) ? 0.5 : 0.75) : 0)
/**
 * A pin's own ink (IN-kakshya §8, `pinInk`), each piece a polygon and the width it reaches past it: the solid pin its
 * triangle; the closed outline its edges moved out by the half width, each corner where two moved edges meet (the
 * miter join); the open chevron its two sides as round-capped strokes and the miter kite at its tip.
 */
function pinInkOf(d, cls) {
  const P = pinTri(d)
  const ow = pinOw(cls)
  if (P.length < 3 || ow === 0) return [{ P, pad: 0 }]
  const c = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3]
  const moved = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1])
    let n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]
    if (n[0] * (c[0] - a[0]) + n[1] * (c[1] - a[1]) > 0) n = [-n[0], -n[1]]
    return [[a[0] + ow * n[0], a[1] + ow * n[1]], [b[0] - a[0], b[1] - a[1]]]
  }
  const meet = ([p, u], [q, v]) => {
    const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / (u[0] * v[1] - u[1] * v[0])
    return [p[0] + t * u[0], p[1] + t * u[1]]
  }
  const E = [moved(P[0], P[1]), moved(P[1], P[2]), moved(P[2], P[0])]
  const grown = [meet(E[2], E[0]), meet(E[0], E[1]), meet(E[1], E[2])]
  if (!cls.includes('kx-pin-unk')) return [{ P: grown, pad: 0 }]
  const kite = [P[0], E[0][0], grown[0], [P[0][0] + (E[2][0][0] - P[2][0]), P[0][1] + (E[2][0][1] - P[2][1])]]
  return [
    { P: [P[0], P[1]], pad: ow },
    { P: [P[0], P[2]], pad: ow },
    { P: kite, pad: 0 },
  ]
}
/** The distance from point q to a pin's ink. */
const toInk = (q, ink) => Math.min(...ink.map((k) => Math.max(0, (k.P.length > 2 && insidePoly(q, k.P) ? 0 : Math.min(...edgesOf(k.P).map(([a, b]) => segPt(q, a, b)))) - k.pad)))
/**
 * In the page: the focused cell's keyboard ring (its path data, whether it shows, its stroke) and the open pin drawn in
 * the field (`kx-pin-unk`: its path data and class), with the pin's user-to-viewport matrix.
 */
function openRingFacts(sv) {
  const el = document.activeElement
  const r = el?.nextElementSibling
  const pin = document.querySelector(sv)?.querySelector('path.kx-pin-unk[data-tr]')
  const m = pin?.getScreenCTM()
  return {
    key: el?.getAttribute('data-hit') ?? null,
    visible: el?.matches(':focus-visible') ?? false,
    d: r?.matches('path.inst-hit-ring') ? r.getAttribute('d') : null,
    stroke: r ? getComputedStyle(r).stroke : null,
    pin: pin?.getAttribute('d') ?? null,
    cls: pin?.getAttribute('class') ?? '',
    ctm: m ? [m.a, m.b, m.c, m.d, m.e, m.f] : null,
  }
}
/**
 * The focused cell's ring against the open chevron in it (IN-kakshya §8; wave-3 review 1, shot 211: a 6 px piece of ring
 * stood across the chevron's opening, about 1.7 px outside its missing base, so the open pin read as a closed one with an
 * accent base). From the path data (full precision): every vertex of the ring 2 px or more from that base, a
 * round-capped stroke of the outline's half width between the chevron's two ends, as from its ink. From device pixels:
 * none of the ring's colour across the opening (the band between the ends, from the base out to where a ring nearer
 * than 2 px would paint, 3 px + the half width), and some beside it (the ring's ends past the chevron's, so the colour is
 * read at all).
 */
async function ringAcrossOpening(ctx, label) {
  const f = await ctx.page.evaluate(openRingFacts, SVG)
  const P = f.pin ? pinTri(f.pin) : []
  const ow = pinOw(f.cls)
  const rp = f.d && !f.d.includes('A') ? pathVertices(f.d) : null
  if (P.length < 3 || !rp || !f.ctm || !f.stroke || !f.visible) {
    ctx.check(false, `${label}: the focused cell ${f.key} (focus-visible ${f.visible}) holds a broken ring and an open pin (ring ${f.d ? (f.d.includes('A') ? 'whole' : 'broken') : 'absent'}, pin ${f.pin ? f.cls : 'absent'})`)
    return
  }
  const [tip, a, b] = P
  const least = Math.min(...rp.flat().map((q) => segPt(q, a, b) - ow))
  // the base's direction u (a to b, length L) and its normal n away from the tip
  const L = Math.hypot(b[0] - a[0], b[1] - a[1])
  const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]
  const n = u[1] * (tip[0] - a[0]) - u[0] * (tip[1] - a[1]) > 0 ? [-u[1], u[0]] : [u[1], -u[0]]
  const OUT = 3 + ow
  const SIDE = 4
  const [ma, mb, mc, md, me, mf] = f.ctm
  const toView = ([x, y]) => [ma * x + mc * y + me, mb * x + md * y + mf]
  const det = ma * md - mb * mc
  const toUser = ([X, Y]) => [(md * (X - me) - mc * (Y - mf)) / det, (-mb * (X - me) + ma * (Y - mf)) / det]
  const at = (t, s) => [a[0] + u[0] * t + n[0] * s, a[1] + u[1] * t + n[1] * s]
  const corners = [at(-SIDE, 0), at(L + SIDE, 0), at(L + SIDE, OUT), at(-SIDE, OUT)].map(toView)
  const x0 = Math.floor(Math.min(...corners.map((q) => q[0]))) - 1
  const y0 = Math.floor(Math.min(...corners.map((q) => q[1]))) - 1
  const clip = { x: x0, y: y0, width: Math.ceil(Math.max(...corners.map((q) => q[0]))) + 1 - x0, height: Math.ceil(Math.max(...corners.map((q) => q[1]))) + 1 - y0 }
  const img = decodePng(await ctx.page.screenshot({ clip }))
  const k = img.w / clip.width
  const ink = (f.stroke.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
  let across = 0
  let beside = 0
  let read = 0
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      const q = toUser([clip.x + (x + 0.5) / k, clip.y + (y + 0.5) / k])
      const t = (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1]
      const s = (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]
      if (s < 0 || s > OUT || t < -SIDE || t > L + SIDE) continue
      const hue = img.px(x, y).reduce((m, v, i) => m + Math.abs(v - ink[i]), 0) <= 96
      if (t >= 0 && t <= L) {
        read++
        if (hue) across++
      } else if (hue) beside++
    }
  ctx.check(
    least >= 2 - 1e-3 && read > 0 && across === 0 && beside > 0,
    `${label}: the focused cell's ring (${f.key}) breaks across the open chevron's opening (${L.toFixed(2)} px between its ends): its centreline ${least.toFixed(3)} px from the missing base (≥ 2, as from the pin's ink); ${across} device px of the ring's colour (${f.stroke}) across the opening of ${read} read, ${beside} beside it`,
  )
}
/**
 * In the page: the i-th open chevron drawn (`kx-pin-unk`), scrolled to the middle of the window (the opened card at
 * 1280 is taller than it), its path data, class and user-to-viewport matrix; with i null, how many there are.
 */
function openPinFacts([sv, i]) {
  const all = [...(document.querySelector(sv)?.querySelectorAll('path.kx-pin-unk[data-tr]') ?? [])]
  if (i === null) return all.length
  const p = all[i]
  p.scrollIntoView({ block: 'center', inline: 'center' })
  const m = p.getScreenCTM()
  return { g: p.getAttribute('data-tr'), d: p.getAttribute('d'), cls: p.getAttribute('class') ?? '', ctm: m ? [m.a, m.b, m.c, m.d, m.e, m.f] : null }
}
/**
 * In the page: the drawing's ink hidden (`off`: every mark but the fills under the marks, the bands' and the signs', the
 * washes and the loupe's ground) or shown again; the keyboard ring hidden either way (`ringAcrossOpening` reads it), or,
 * with `gone`, the style removed.
 */
function inkShown([sv, off, gone]) {
  document.getElementById('e2e-kx-ink')?.remove()
  if (gone) return
  const st = document.createElement('style')
  st.id = 'e2e-kx-ink'
  st.textContent = `${sv} .inst-hit-ring { visibility: hidden !important; }${off ? ` ${sv} :is(path, line, circle, polyline, polygon, ellipse, text):not(.inst-bf-a, .inst-bf-b, .kx-lpw, .kx-on, .kx-lp-bg) { visibility: hidden !important; }` : ''}`
  document.head.append(st)
}
/**
 * In the page: the T-FAIL control of `inkAcrossOpening` (SCOPE C85). `a` and `b` given (user units of the open pin `i`),
 * a 1 px edge line (`inst-fu`, the band edges' class) is drawn from one end of that chevron to the other, beside it: the
 * base the open pin leaves out, as wave-3 review 2 found the band's whole edge circle drawing it. Without them, every
 * line planted so is removed.
 */
function plantBase([sv, i, a, b]) {
  const svg = document.querySelector(sv)
  if (i === null) {
    for (const l of svg?.querySelectorAll('line[data-e2e-base]') ?? []) l.remove()
    return
  }
  const p = [...(svg?.querySelectorAll('path.kx-pin-unk[data-tr]') ?? [])][i]
  const l = document.createElementNS('http://www.w3.org/2000/svg', 'line')
  for (const [k, v] of [['x1', a[0]], ['y1', a[1]], ['x2', b[0]], ['y2', b[1]], ['class', 'inst-fu'], ['data-e2e-base', '1']]) l.setAttribute(k, String(v))
  p?.after(l)
}
/**
 * Every open chevron's opening against all the drawing's other ink (IN-kakshya §14; wave-3 review 2: the band's edge
 * circle ran 0.2 px from the missing base at F = 477 in Field, and the rim's slot ticks crossed it, so the open pin
 * read as a closed one, where `ringAcrossOpening` read the keyboard ring's colour alone). Two shots of the band about
 * each opening, the drawing as drawn and with its ink hidden (the fills under it kept): no device pixel differs across
 * the opening (between the chevron's ends, from 1 half width inside the missing base to 3 px and a half width out)
 * farther than 1 device pixel from the pin's own ink; the control: the pin's own ink differs. With `control`, the check
 * is shown failing too (SCOPE C85): the missing base drawn back as an edge line (`plantBase`), the same reading finds
 * ink across every opening.
 */
async function inkAcrossOpening(ctx, label, control = false) {
  const r = await openingInk(ctx)
  ctx.check(r.ok, `${label}: every open chevron's opening clear of the drawing's other ink (edges, ticks, spokes, rings; the keyboard ring read on its own), as drawn against its ink hidden: ${r.out.join('; ') || 'no open pin drawn'}`)
  if (!control) return
  const page = ctx.page
  const n = await page.evaluate(openPinFacts, [SVG, null])
  let planted
  try {
    for (let i = 0; i < n; i++) {
      const P = pinTri((await page.evaluate(openPinFacts, [SVG, i])).d)
      if (P.length === 3) await page.evaluate(plantBase, [SVG, i, P[1], P[2]])
    }
    planted = await openingInk(ctx)
  } finally {
    await page.evaluate(plantBase, [SVG, null, null, null])
  }
  ctx.check(
    n > 0 && !planted.ok && planted.across.length === n && planted.across.every((x) => x > 0),
    `${label}, the check's T-FAIL control (SCOPE C85): with each chevron's missing base drawn back as a 1 px edge line, the same reading finds ink across every opening: ${planted.out.join('; ') || 'no open pin drawn'}`,
  )
}
/** `inkAcrossOpening`'s reading: whether every opening is clear, its words, and the differing pixels across each. */
async function openingInk(ctx) {
  const page = ctx.page
  const count = await page.evaluate(openPinFacts, [SVG, null])
  const top = await page.locator('.workspace').evaluate((el) => el.scrollTop)
  const out = []
  const acrossAll = []
  let ok = count > 0
  try {
    for (let i = 0; i < count; i++) {
      const f = await page.evaluate(openPinFacts, [SVG, i])
      const P = pinTri(f.d)
      if (P.length < 3 || !f.ctm) {
        ok = false
        out.push(`${f.g}: no chevron read`)
        continue
      }
      const ow = pinOw(f.cls)
      const ink = pinInkOf(f.d, f.cls)
      const [tip, a, b] = P
      const L = Math.hypot(b[0] - a[0], b[1] - a[1])
      const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]
      const n = u[1] * (tip[0] - a[0]) - u[0] * (tip[1] - a[1]) > 0 ? [-u[1], u[0]] : [u[1], -u[0]]
      const OUT = 3 + ow
      const [ma, mb, mc, md, me, mf] = f.ctm
      const toView = ([x, y]) => [ma * x + mc * y + me, mb * x + md * y + mf]
      const det = ma * md - mb * mc
      const toUser = ([X, Y]) => [(md * (X - me) - mc * (Y - mf)) / det, (-mb * (X - me) + ma * (Y - mf)) / det]
      const at = (t, s) => [a[0] + u[0] * t + n[0] * s, a[1] + u[1] * t + n[1] * s]
      // the clip holds the opening and the whole chevron (its ink is the control)
      const corners = [at(-ow - 1, -ow - 1), at(L + ow + 1, -ow - 1), at(L + ow + 1, OUT), at(-ow - 1, OUT), tip].map(toView)
      const x0 = Math.floor(Math.min(...corners.map((q) => q[0]))) - 2
      const y0 = Math.floor(Math.min(...corners.map((q) => q[1]))) - 2
      const clip = { x: x0, y: y0, width: Math.ceil(Math.max(...corners.map((q) => q[0]))) + 2 - x0, height: Math.ceil(Math.max(...corners.map((q) => q[1]))) + 2 - y0 }
      await page.evaluate(inkShown, [SVG, false, false])
      const drawn = decodePng(await page.screenshot({ clip }))
      await page.evaluate(inkShown, [SVG, true, false])
      const bare = decodePng(await page.screenshot({ clip }))
      const k = drawn.w / clip.width
      let across = 0
      let read = 0
      let own = 0
      for (let y = 0; y < drawn.h; y++)
        for (let x = 0; x < drawn.w; x++) {
          const q = toUser([clip.x + (x + 0.5) / k, clip.y + (y + 0.5) / k])
          const differs = drawn.px(x, y).reduce((m, v, i) => m + Math.abs(v - bare.px(x, y)[i]), 0) > 12
          const d = toInk(q, ink)
          if (d === 0 && differs) own++
          const t = (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1]
          const s = (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]
          if (t < 0 || t > L || s < -ow || s > OUT || d * k < 1) continue
          read++
          if (differs) across++
        }
      ok &&= read > 0 && across === 0 && own > 0
      acrossAll.push(across)
      out.push(`${f.g} (${L.toFixed(2)} px open): ${across} of ${read} device px across the opening differ, ${own} of its own ink`)
    }
  } finally {
    await page.evaluate(inkShown, [SVG, false, true])
    await page.locator('.workspace').evaluate((el, y) => el.scrollTo(0, y), top)
  }
  return { ok, out, across: acrossAll }
}
/**
 * Whether the next point's dashed pin stands down beside the graha's own pin (IN-kakshya §14): the graha's triangle
 * turned about the field's centre (the sky frame's) from the graha's longitude to the slot's middle, where the dashed
 * pin stands at the same inset and size, comes within 1.5 px of it past both outlines.
 */
function nxBesidePin(def, pin, mid) {
  const P = pinTri(pin.d)
  const { cx, cy } = def.f
  const turn = thetaOf(def.f, mid) - thetaOf(def.f, pin.lon)
  const Q = P.map(([x, y]) => {
    const r = Math.hypot(x - cx, y - cy)
    const a = ((angleOf(cx, cy, x, y) + turn) * Math.PI) / 180
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  })
  return polyPoly(Q, P) < 1.5 + 0.75 + pinOw(pin.cls)
}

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
    // the strokes the ring's transit pin stands for (IN-kakshya §14: `g|c|s|p`, the pin is that slot's mark)
    const covered = new Set(f.pins.filter((p) => p.g === r.g).flatMap((p) => p.cover.filter((c) => c.endsWith('|p')).map((c) => 8 * Number(c.split('|')[2]) + KAKSHYA.indexOf(c.split('|')[1]))))
    total += r.pieces + covered.size
    const mids = [...want].flatMap((c, i) => (c === '1' && !covered.has(i) ? [30 * Math.floor(i / 8) + 3.75 * (i % 8) + 1.875] : []))
    const vs = pathVertices(r.d) ?? []
    if (vs.length !== mids.length || r.pieces + covered.size !== bav || [...covered].some((i) => want[i] !== '1')) bad.push(`${r.g}: ${vs.length} pieces read, ${r.pieces} drawn and ${covered.size} under its pin, ${mids.length} points in the prastāra left drawn, BAV ${bav}`)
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
    `${label}: T-COUNT and T-ANG, ${f.rings.length} rings (${f.rings.map((r) => `${r.g} ${r.pieces}${f.pins.some((p) => p.g === r.g && p.cover.length) ? ` + ${f.pins.find((p) => p.g === r.g).cover.length} under its pin` : ''}`).join(', ')}; Σ ${total}), each ring's slots the engine's prastāra, its marks (with those its transit pin stands for) its BAV total, every mark at its slot's middle within 0.01°${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`,
  )
  return total
}

/**
 * The instant every Kakṣyā step and shot runs at (I5: tests run under a frozen clock, INSTRUMENTS-PORT §9.1): the field's
 * transit pins, the next point and the time bar's `Now` are those of this instant, whenever the run happens.
 */
export const FROZEN = '2026-12-12T12:00:00Z'

/**
 * The app's clock fixed at an instant, by the page's own Date: `Date.now()` and `new Date()` read the instant, every
 * other use is the real Date's, and performance and the timers stay real. Not Playwright's clock: once installed in a
 * page it stays for the run, and its performance fakes `mark` and `getEntriesByName` (playwright-core's
 * `fakePerformance`), so the kit's view-switch timing would start after the press, in this step and in every
 * instrument step after it (e2e.mjs runs the fake clock in the motion steps alone). The app reads now again at once
 * (its NowProvider on a visibility change).
 */
export async function freezeAt(ctx, iso) {
  await ctx.page.evaluate((ms) => {
    const real = window.__e2eRealDate ?? Date
    window.__e2eRealDate = real
    window.Date = class extends real {
      constructor(...a) {
        super(...(a.length ? a : [ms]))
      }
      static now() {
        return ms
      }
    }
    document.dispatchEvent(new Event('visibilitychange'))
  }, Date.parse(iso))
}

/** The page's real Date again, and now read again at once. */
export async function unfreeze(ctx) {
  await ctx.page.evaluate(() => {
    if (window.__e2eRealDate) window.Date = window.__e2eRealDate
    delete window.__e2eRealDate
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

/**
 * The Sūryāntara dial's `Dial instant` (Strength · Gati): in Transit its → and ← move the tab's view instant a day and
 * its N returns it to now (kit/bus), the app's own driver of the instant the field reads (IN-kakshya §14).
 */
async function dialInstant(ctx, label) {
  const radio = ctx.page.locator(`${SY_VIEW} ${SY_CARD} [role="radiogroup"][aria-label="Dial instant"]`).getByRole('radio', { name: label, exact: true })
  if (!(await radio.isChecked())) await radio.check()
  await settledFull(ctx)
}

/** The dial's mode caption as drawn (`Transit · <date time>` in the chart's zone), its own text nodes. */
const dialMode = (ctx) =>
  ctx.page.evaluate((sv) => {
    const t = document.querySelector(`${sv} text[data-cap="cap-mode"]`)
    return t ? [...t.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('') : null
  }, SY_SVG)

/** The showing time bar's text and whether it carries the view instant's chip (I5: `at … · Now`). */
const timeBar = (ctx) =>
  ctx.page.evaluate(() => {
    const bar = [...document.querySelectorAll('section.timebar')].find((e) => e.getClientRects().length > 0)
    return { text: bar?.textContent.replace(/\s+/g, ' ').trim() ?? '', chip: !!bar?.querySelector('.inst-instant') }
  })

/** Waits until the field's sky has landed (R-R): its bottom rows drawn and none of them `computing`; then the audits. */
async function skyLanded(ctx) {
  await ctx.page.waitForFunction(
    (s) => {
      const t = [...(document.querySelector(s)?.querySelectorAll('text[data-foot]') ?? [])].map((x) => x.firstChild?.nodeValue ?? '').join(' ')
      return t !== '' && !t.includes('computing')
    },
    SVG,
    { timeout: 30000 },
  )
  await settled(ctx, ID)
}

/**
 * T-A11Y's record for IQ's VoiceOver pass (INSTRUMENTS-PORT §4.12): the card's accessibility tree (`axTree`), logged,
 * and held to its roles (IN-kakshya §8): one named drawing (the grid `Slot field, …`: the focus graha's ring in Graha,
 * `seven rings` in Field), the `Slot field mode` radiogroup, the Śodhana and Stamp buttons named with their step words
 * (at rest `off`), and no unnamed group. Green-up review 2 found the step without it.
 */
async function axCheck(ctx, what, field) {
  const ax = await axTree(ctx, ID)
  console.log(`S10 axTree ${what}:\n${ax}`)
  // the snapshot quotes a node whose name holds `: ` (`- 'button "Śodhana, off: the numerals are the SAV"'`)
  const grids = ax.match(/- '?grid "[^"]*"/g) ?? []
  const named = grids.length === 1 && (field ? grids[0].endsWith('"Slot field, seven rings"') : /"Slot field, [^"]+’s ring"$/.test(grids[0]))
  const parts = {
    'the mode radiogroup': /- '?radiogroup "Slot field mode"/.test(ax),
    'Śodhana with its step': /- '?button "Śodhana, off: the numerals are the SAV"/.test(ax),
    'the Stamp with its step': /- '?button "Stamp, off"/.test(ax),
    'no unnamed group': !/^\s*- group:?\s*$/m.test(ax),
    // the rule heard with the lords' English names (the kit's `whatSaid`, IN-kakshya §7; review 2 of wave 4 heard the
    // drawn `Sa Ju Ma …`, `As`, `Me` and `Ma` read as words)
    'the rule heard with the lords’ names': ax.includes(`in the order ${HEARD_ORDER} ·`) && !ax.includes('in the order Sa Ju'),
  }
  ctx.check(named && Object.values(parts).every(Boolean), `T-A11Y ${what}: one named drawing (${grids.join(', ') || 'none'}); ${Object.entries(parts).map(([k, v]) => `${k} ${v ? 'yes' : 'NO'}`).join(', ')}`)
}

/** Waits for the Stamp's step i (0…23; null off) to commit (its motion ends with the commit: `data-step`, 1-based, on its button), then the audits. */
async function stampStep(ctx, i) {
  await ctx.page.waitForFunction(([c, v]) => document.querySelector(`${c} button.kx-stamp`)?.getAttribute('data-step') === v, [CARD, i === null ? 'rest' : String(i + 1)], { timeout: 10000 })
  await settled(ctx, ID)
}

/** The sign abbreviations and English names in sign order (the slot lords are named by `THE`). */
const SIGN_AB = GRID_HEADERS.slice(1, 13)
const SIGN_EN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']

/**
 * The engine at an instant for a saved chart (IN-kakshya §14): each graha's longitude in the chart at the instant at a
 * place (the birthplace unless given; the card's transit input: UTC, `sensitivity: false`), and AV1's answer for a
 * graha on the natal input, observed from that place where one is given (IR-AV §2.2; the engine reads the observer
 * under topocentric positions only), with the entry's date in the chart's zone (`day`) where the display prints ISO.
 */
async function skyEngine(ctx, name, iso, body, place = null) {
  return ctx.page.evaluate(
    async ([n, at, g, pl]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const settings = (await api.getSettings()).value.calc
      const d = new Date(at)
      const p = pl ?? file.input.place
      const input = {
        name: 'Transit',
        dateTime: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds() },
        place: { name: p.name, lat: p.lat, lon: p.lon, elevation: p.elevation, tz: p.tz },
        timeMode: 'fixedOffset',
        fixedOffsetMinutes: 0,
        offsetChoice: null,
      }
      const tc = await api.computeChart({ input, settings, opts: { sensitivity: false } })
      const nx = await api.nextKakshyaBindu({ input: file.input, settings, body: g, jdUt: d.getTime() / 86400000 + 2440587.5, ...(pl ? { observer: pl } : {}) })
      // the next point's row as the card must print it (IN-kakshya §14): the entry's date in the chart's zone (fmtDate,
      // ISO), and the civil days from the instant's date there (formatCountdown's day form, from 24 h on); null where
      // the display asks another date style, zone or numerals, or the clock form applies
      const fmt = (await api.getSettings()).value.display.format
      const entry = nx.ok && nx.value.next ? nx.value.next : null
      let row0 = null
      let day = null
      if (entry && fmt.date === 'iso' && fmt.timeZone !== 'system' && fmt.numerals === 'latin') {
        const ms = Math.round((entry.jdUt - 2440587.5) * 86400000)
        const ymd = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: file.input.place.tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t))
        const dayNo = (x) => Date.UTC(Number(x.slice(0, 4)), Number(x.slice(5, 7)) - 1, Number(x.slice(8, 10))) / 86400000
        const days = dayNo(ymd(ms)) - dayNo(ymd(d.getTime()))
        day = ymd(ms)
        if (ms - d.getTime() >= 86400000 && days > 0) row0 = `${g} next point ${ymd(ms)} · in ${days} d`
      }
      return {
        lon: tc.ok ? Object.fromEntries(['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo'].map((b) => [b, tc.value.bodies[b].lon])) : null,
        next: nx.ok ? nx.value : null,
        row0,
        day,
        tz: file.input.place.tz,
      }
    },
    [name, iso, body, place],
  )
}

/**
 * T-EQ and T-ANG of the drawn pins against the engine at the instant (IN-kakshya §14): each pin's longitude within 0.01°
 * of the chart's (GO4's Hermite error), its tip at its longitude within 0.01° under the sky frame, its sign, slot, lord
 * and point the kakṣyā of the chart's longitude (transits §6.1: floor(deg · 8 / 30)) and the engine's prastāra there, its
 * title in words. In an open slot (the birth time unknown, R-K: `open(g, c, s)`, the engine's cell key, ruling C9) the
 * point is `o`, the title `may hold a point` and the pin the open --caution chevron: two open arms from the tip, no base.
 * Returns the problems.
 */
async function pinsAgainstEngine(ctx, eng, sky, f, open = NONE_OPEN) {
  const def = (await registry(ctx, ID)).frameDefs.sky
  const bad = []
  for (const p of f.pins) {
    const lon = sky.lon[p.g]
    const sign = Math.floor(lon / 30)
    const index = Math.min(7, Math.floor(((lon - 30 * sign) * 8) / 30))
    const lord = KAKSHYA[index]
    const unk = open(p.g, lord, sign)
    const point = unk ? 'o' : eng.av.prastara[p.g][lord][sign]
    const tip = pathVertices(p.d)?.[0]?.[0]
    const e = tip ? readingError(def, p.lon, tip) : null
    const d = Math.abs(((p.lon - lon + 540) % 360) - 180)
    if (d > 0.01) bad.push(`${p.g}: drawn at ${p.lon}°, the chart's ${lon.toFixed(4)}° (${d.toFixed(4)}°)`)
    if (!e || e.deg > 0.01) bad.push(`${p.g}: its tip ${e ? e.deg.toFixed(4) : '?'}° from its longitude`)
    if (p.sign !== sign || p.index !== index || p.lord !== lord || p.point !== String(point)) bad.push(`${p.g}: ${p.sign}/${p.index}/${p.lord}/${p.point}, the engine's ${sign}/${index}/${lord}/${point}`)
    const words = `Transit ${ENGLISH[p.g]} in ${SIGN_EN[sign]}, in ${THE(lord)}’s slot: ${unk ? 'may hold a point' : point ? 'a point' : 'no point'}`
    if (p.title !== words) bad.push(`${p.g}: titled “${p.title}”, not “${words}”`)
    if (unk) {
      const arms = pathVertices(p.d) ?? []
      const chevron = /\bkx-pin-unk\b/.test(p.cls) && !/z/i.test(p.d) && arms.length === 2 && arms.every((a) => a.length === 2) && arms[0][0][0] === arms[1][0][0] && arms[0][0][1] === arms[1][0][1]
      if (!chevron) bad.push(`${p.g}: in an open slot drawn “${p.cls}” as ${arms.length} pieces, not the open chevron`)
    }
  }
  return bad
}

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await startTab(ctx)
  const ref = (await page.locator('.chart-header .chart-name').first().textContent())?.trim() ?? ''
  // I5: every step and shot at one instant (the time bar's `Now`, the pins, the next point), the clock let go at the end
  await freezeAt(ctx, FROZEN)
  try {
    await steps(ctx, { page, tabs, startedOn, ref })
  } finally {
    await unfreeze(ctx)
  }
}

/** The step file's steps, under the frozen clock (`run`). */
async function steps(ctx, { page, tabs, startedOn, ref }) {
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
      return { title: (h?.textContent ?? '').trim(), rule: (rule?.textContent ?? '').trim() }
    }, CARD)
    // S10-AV4 T-EQ: the rule's source is the engine's `kakshyaSource`, no constant of the renderer's; the rule's words
    // (the `what` box's first hidden run, the kit's `ruleText` alone: tags the ladder moves are heard in a run of their
    // own, IK) end with it
    ctx.check(
      words.title === 'Kakṣyā Field' && eng.av.kakshyaSource === 'Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31' && words.rule.endsWith(` · ${eng.av.kakshyaSource}`),
      `S10-AV4: the card's title “${words.title}” and its rule's source “${words.rule.split(' · ').pop()}” (the engine's kakshyaSource “${eng.av.kakshyaSource}”)`,
    )
    ctx.check(
      [1440, 1280].every((w) => s[w].lords === 8 && s[w].caption.some((l) => /^loupe × \d$/.test(l))),
      `the loupe's fan at both sizes (IN-kakshya §4): ${[1440, 1280].map((w) => `${w}: ${s[w].lords} lords, “${s[w].caption.find((l) => l.startsWith('loupe')) ?? 'no loupe ×'}”`).join('; ')}`,
    )
    // under Devanagari labels, with the app's fonts: the fan at both sizes (the unit test's text widths are an upper bound
    // and stand the fan down at F = 388 and 377), and the frame caption's sign or Lagna in the label script (IN-kakshya
    // §4, §6)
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
      `S10-A1: the field card beside the tables at their shipped widths, its top level with theirs, taking what they leave of the view, its side inset the host's 14 px rail, its field its body: ${[1440, 1280].map((w) => `${w}: view ${s[w].cols.w} + gutter ${s[w].gutter} (${VIEW_W[w]}), tables ${s[w].side.w} (${GRID_W[w]}), card ${s[w].card.w} (${VIEW_W[w] - s[w].gutter - 8 - GRID_W[w]}), F ${s[w].F} (${FIELD_F[w] - s[w].gutter}; card less ${s[w].sides}, 28)`).join('; ')}`,
    )
    // T-TRAD: the grid and the prastāra unchanged by the field, open and with the card collapsed, under the IAST labels
    // the record was captured in (`Su Sūrya`), whatever language the steps before left: the Overview step ends on
    // English, so a targeted run with it read `Su Sun` (detail-QA round 1)
    const tradMode = await modeNow(ctx)
    await ctx.setMode('IAST')
    await toAv(ctx, null)
    for (const collapsed of [false, true]) {
      if (collapsed) await page.locator(`${CARD} .inst-col`).click()
      for (const [k, sel] of [
        ['grid', `${VIEW} section.av-main`],
        ['prastara', `${VIEW} section.av-pr`],
      ])
        await traditionManifest(ctx, 'assert', { companion: sel, instrument: `${VIEW} ${CARD}` }, TRAD[k])
    }
    await page.locator(`${CARD} .inst-col`).click()
    await ctx.openTab('Overview')
    await ctx.setMode(tradMode)
    await toAv(ctx, null)
    await settled(ctx, ID)
    // T-TRAD, the Chart form (the companion's rāśi chart): under the field card. The fold is the time bar's top, where
    // the shell's grid ends the workspace (green-up review 1: the check read `innerHeight`, which takes in the time bar
    // and the status bar, and called a title under the bar above the fold). At the workspace's top the title stands
    // under the bar at both sizes (IN-kakshya §1: the fold given up, accepted and recorded, SCOPE C57); the check says by how much and holds the
    // title whole above the bar once the workspace scrolls to it.
    // The Chart form's manifest is read where the reader meets it (IN-kakshya §1, §10): the fold is given up for it at the
    // workspace's top (SCOPE C57), so the workspace first scrolls its title whole above the time bar at 1280 × 800, the
    // longest scroll, and the kit reads the form there at both sizes, the scroll kept across the resize (review 1 of wave
    // 4: read at the workspace's top it stood 0 px in view at 1280 and failed the kit's in-view rule, IK.md §16, and the
    // record was thrown away); then again with the card collapsed at the workspace's top: the form unchanged by the card
    {
      const FORM = { companion: `${VIEW} section.av-form`, instrument: `${VIEW} ${CARD}` }
      await ctx.setWindow(1280, 800)
      await settled(ctx, ID)
      const by = await page.locator(`${VIEW} section.av-form h3`).evaluate((h) => {
        h.scrollIntoView({ block: 'nearest' })
        return Math.round(h.closest('.workspace')?.scrollTop ?? 0)
      })
      const rec = await traditionManifest(ctx, 'capture', FORM)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      await page.locator(`${CARD} .inst-col`).click()
      await traditionManifest(ctx, 'assert', FORM, rec)
      await page.locator(`${CARD} .inst-col`).click()
      await settled(ctx, ID)
      ctx.check(by > 0 && !!rec[1280] && !!rec[1440], `T-TRAD, the Chart form: read with the workspace scrolled ${by} px at 1280 × 800, its title above the time bar (SCOPE C57), then with the card collapsed at the workspace's top, as recorded (${JSON.stringify(rec[1280])?.slice(0, 160)})`)
    }
    for (const [w, h] of [
      [1280, 800],
      [1440, 900],
    ]) {
      await ctx.setWindow(w, h)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      await settled(ctx, ID)
      const form = await page.evaluate(
        ([v, c]) => {
          const h3 = document.querySelector(`${v} section.av-form h3`)
          const card = document.querySelector(`${v} ${c}`)?.getBoundingClientRect()
          const bar = [...document.querySelectorAll('section.timebar')].find((e) => e.getClientRects().length > 0)?.getBoundingClientRect()
          const ws = h3?.closest('.workspace')
          if (!h3 || !card || !bar || !ws) return null
          const t = h3.getBoundingClientRect()
          const at = { top: Math.round(t.top), bottom: Math.round(t.bottom), card: Math.round(card.bottom), x: Math.round(t.left), cx: Math.round(card.left), fold: Math.round(bar.top), wsBottom: Math.round(ws.getBoundingClientRect().bottom) }
          h3.scrollIntoView({ block: 'nearest' })
          const s = h3.getBoundingClientRect()
          const out = { ...at, by: Math.round(ws.scrollTop), seen: { top: Math.round(s.top), bottom: Math.round(s.bottom) } }
          ws.scrollTo(0, 0)
          return out
        },
        [VIEW, CARD],
      )
      ctx.check(
        !!form && form.top > form.card && Math.abs(form.x - form.cx) < 40 && form.wsBottom <= form.fold && form.seen.top >= form.card - form.by && form.seen.bottom <= form.fold,
        `T-TRAD at ${w} × ${h}: the Chart form's title under the field card (${form?.top} > ${form?.card}); the fold is the time bar's top, ${form?.fold} (the workspace ends at ${form?.wsBottom}); at the workspace's top the title stands ${form ? (form.bottom <= form.fold ? 'above it' : `${form.bottom - form.fold} px under it (${form.top}–${form.bottom}), the fold given up, accepted and recorded (SCOPE C57, IN-kakshya §1)`) : '?'}; a scroll of ${form?.by} px brings it whole above the bar (${form?.seen.top}–${form?.seen.bottom} ≤ ${form?.fold})`,
      )
    }
    await ctx.setWindow(1440, 900)
    await settled(ctx, ID)
    // T-COUNT, T-ANG: Graha's ring, then Field's seven; Σ marks = the SAV sum
    const graha = await page.evaluate(fieldFacts)
    await ringsAgainstEngine(ctx, 'Graha at 1440', eng, graha)
    await fanAgainstEngine(ctx, 'Graha at 1440', eng, [graha.rings[0].g], NONE_OPEN)
    await key(ctx, 'g')
    const field = await page.evaluate(fieldFacts)
    const sum = await ringsAgainstEngine(ctx, 'Field at 1440', eng, field)
    await fanAgainstEngine(ctx, 'Field at 1440', eng, RINGS, NONE_OPEN)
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
      const sel0 = (await page.locator(`${SVG} rect.inst-hit${SELECTED}`).count()) > 0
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
      const sel = (await page.locator(`${SVG} rect.inst-hit${SELECTED}`).count()) > 0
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
      // the view as the window shows it: the field beside the tables, the Chart form under them (the workspace's one box)
      await ctx.shot(`kakshya-view-${w}-${th}`, page.locator('.workspace'))
      // the card's foot (its rule line), under the window's fold at this height
      await page.locator(`${CARD} .inst-rule`).evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await ctx.shot(`kakshya-rule-${w}-${th}`, page.locator(`${CARD} .inst-rule`))
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
    await settled(ctx, ID)
  })

  await ctx.step('Kakṣyā Field: S10 the layers at a fixed instant: the transit pins against the engine (GO4: T-EQ, T-ANG, T-COUNT with the strokes they stand for) and a scrub a day on; the next point (AV1); Śodhana’s account in the hub (AV2); the Stamp step by step (AV3)', async () => {
    const ISO = FROZEN
    const NEXT_DAY = '2026-12-13T12:00:00Z'
    await ctx.setWindow(1440, 900)
    await toAv(ctx, null)
    await atRest(ctx)
    await freezeAt(ctx, ISO)
    await skyLanded(ctx)
    const graha = await page.evaluate(fieldFacts)
    const g = graha.rings[0].g
    const sky = await skyEngine(ctx, ref, ISO, g)
    // S10-GO4 in Graha: the drawn graha's pin alone; T-EQ, T-ANG; T-COUNT with the strokes it stands for
    const gBad = await pinsAgainstEngine(ctx, eng, sky, graha)
    ctx.check(!!sky.lon && graha.pins.length === 1 && graha.pins[0].g === g && gBad.length === 0, `S10-GO4 Graha at ${ISO}: ${graha.pins.map((p) => `${p.g} ${p.lon}° ${SIGN_AB[p.sign]} ${p.lord} ${p.point}${p.cover.length ? ` covers ${p.cover.join(' ')}` : ''}`).join('; ')} against the engine's chart at the instant${gBad.length ? ` (${gBad.join('; ')})` : ''}`)
    await ringsAgainstEngine(ctx, `Graha at ${ISO}, the pin drawn`, eng, graha)
    const pin = graha.pins[0]
    const bl0 = `${g} in ${SIGN_AB[pin.sign]} · kakṣyā of ${pin.lord} · ${pin.point === '1' ? 'point' : 'no point'}`
    ctx.check(graha.foot.bl0 === bl0 && /^point · no point( · next point)?$/.test(graha.foot.bl1 ?? ''), `the bottom-left caption “${graha.foot.bl0}” (“${bl0}”) over the key “${graha.foot.bl1}”, its items “ · ” apart`)
    // S10-AV1: the next point's caption and its dashed pin
    const nx = sky.next?.next
    // the entry is to a kakṣyā (a slot), never a sign ingress (review 2: `enters Sg` read as the Sun's saṅkrānti)
    const br1 = nx ? `${graha.pins[0].sign === nx.sign && graha.pins[0].index === nx.slot ? 're-enters' : 'enters'} the kakṣyā of ${nx.lord} in ${SIGN_AB[nx.sign]}${nx.motion === 'retrograde' ? ' · from its end' : ''}` : null
    // the date and the countdown exactly as the engine's JD reads in the chart's zone (IN-kakshya §14; review 1 compared the year alone)
    // exactly one dashed pin at the entry's slot, none where the graha re-enters the slot it stands in or where the pin
    // there would come within 1.5 px of the graha's own (§14; review 1 of the layers found the check passing with none drawn)
    const same = !!nx && graha.pins[0].sign === nx.sign && graha.pins[0].index === nx.slot
    const beside = !!nx && !same && nxBesidePin((await registry(ctx, ID)).frameDefs.sky, graha.pins[0], 30 * nx.sign + 3.75 * nx.slot + 1.875)
    const nxWant = !nx || same || beside ? 0 : 1
    const nxOk = nx && sky.row0 !== null && graha.foot.br0 === sky.row0 && graha.foot.br1 === br1 && graha.nx.length === nxWant && graha.nx.every((q) => q.g === g && q.sign === nx.sign && q.index === nx.slot && q.lord === nx.lord)
    ctx.check(!!nxOk, `S10-AV1: “${graha.foot.br0}” over “${graha.foot.br1}” (the engine's next point ${nx ? `${SIGN_AB[nx.sign]} ${nx.lord} at JD ${nx.jdUt.toFixed(4)} (${sky.tz}): “${sky.row0}” over “${br1}”` : 'none'}); ${graha.nx.length} dashed pin${graha.nx.length === 1 ? '' : 's'} ${graha.nx.length ? `at ${SIGN_AB[graha.nx[0].sign]} ${graha.nx[0].lord}` : ''} (${nxWant}${same ? ': it re-enters the slot it stands in' : beside ? ': beside its own pin' : ''})`)
    await ctx.shot('kakshya-layers-graha-1440', page.locator(CARD))
    // the keyboard on the transit's cell (the keys' first cell, §14): its ring breaks around the pin, its ink 1 px clear
    // of the pin's own ink and no more where it is cut for the pin (IN-kakshya §8; review 1 found the pin's base inside
    // the ring's ink, both --accent; review 2 found the break reckoned from the pin's box, wider on one side)
    await page.locator(`${SVG} rect.inst-hit[data-hit="${g}:${pin.sign}"]`).focus()
    for (const k of ['ArrowRight', 'ArrowLeft']) {
      await page.keyboard.press(k)
      await settled(ctx, ID)
    }
    const ring = await page.evaluate((sv) => {
      const el = document.activeElement
      const r = el?.nextElementSibling
      return { key: el?.getAttribute('data-hit') ?? null, visible: el?.matches(':focus-visible') ?? false, d: r?.matches('path.inst-hit-ring') ? r.getAttribute('d') : null, stroke: r ? getComputedStyle(r).stroke : null, pin: document.querySelector(sv)?.querySelector('path.kx-pin[data-tr]')?.getAttribute('d') ?? null, cls: document.querySelector(sv)?.querySelector('path.kx-pin[data-tr]')?.getAttribute('class') ?? '' }
    }, SVG)
    const rp = ring.d && !ring.d.includes('A') ? pathVertices(ring.d) : null
    const ink = ring.pin ? pinInkOf(ring.pin, ring.cls) : null
    // the ring's centreline (vertices 0.5 px apart, the cut ends between) 1 px (its half width) + 1 px from the pin's
    // ink at every vertex, and each end within 3 px of it (the break's, not a mark's) 2 to 2.01 px from it: the path
    // data is at full precision
    const least = rp && ink ? Math.min(...rp.flat().map((q) => toInk(q, ink))) : null
    const ends = rp && ink ? rp.flatMap((pc) => [pc[0], pc[pc.length - 1]]).map((q) => toInk(q, ink)).filter((d) => d < 3) : []
    ctx.check(
      ring.key === `${g}:${pin.sign}` && ring.visible && ring.stroke !== 'none' && least !== null && least >= 2 - 1e-3 && ends.length >= 1 && ends.every((d) => d >= 2 - 1e-3 && d <= 2.01),
      `the focused transit cell's ring (${ring.key}, focus-visible ${ring.visible}) broken around the pin (${ring.cls}) in ${rp ? rp.length : 0} pieces, its centreline ${least === null ? '?' : least.toFixed(3)} px from the pin's mitred ink (≥ 2: 1 px of background past its 1 px half width), the break's ends ${ends.map((d) => d.toFixed(3)).join(', ') || 'none'} px from it (2 to 2.01)`,
    )
    await ctx.shot('kakshya-layers-ring-pin-1440', page.locator(CARD))
    // Field: seven pins
    await key(ctx, 'g')
    const field = await page.evaluate(fieldFacts)
    const fBad = await pinsAgainstEngine(ctx, eng, sky, field)
    ctx.check(field.pins.length === 7 && RINGS.every((x) => field.pins.some((p) => p.g === x)) && fBad.length === 0 && field.nx.length === 0, `S10-GO4 Field: seven pins (${field.pins.map((p) => `${p.g} ${SIGN_AB[p.sign]} ${p.lord} ${p.point}${p.cover.length ? ` ⊃${p.cover.length}` : ''}`).join(', ')}), each against the engine; no next-point pin in Field${fBad.length ? ` (${fBad.slice(0, 4).join('; ')})` : ''}`)
    const sum = await ringsAgainstEngine(ctx, `Field at ${ISO}, the pins drawn`, eng, field)
    ctx.check(sum === eng.av.expectedTotals.sav, `T-COUNT with the pins: Σ ${sum} (drawn and stood for) = ${eng.av.expectedTotals.sav}`)
    await ctx.shot('kakshya-layers-field-1440', page.locator(CARD))
    // SCRUB (I5): the tab's view instant a day on, moved in the app by the Sūryāntara dial on Strength · Gati in Transit
    // (its →: the tab's instant, kit/bus `setInstant`; the time bar has no scrub of its own), the clock still at ISO. The
    // field reads that instant: its pins at the engine's longitudes then (the Moon about 13° on); the time bar names it
    // (`at <date time> · Now`); the dial's N returns it to now and the pins with it.
    await toGati(ctx)
    await dialInstant(ctx, 'Transit')
    await page.locator(`${SY_SVG} rect.inst-hit[tabindex="0"]`).focus()
    await page.keyboard.press('ArrowRight')
    await settledFull(ctx)
    const mode1 = await dialMode(ctx)
    const bar1 = await timeBar(ctx)
    await toAv(ctx, null)
    await page.waitForFunction(([sv, lon]) => Number(document.querySelector(sv)?.querySelector('path.kx-pin[data-tr="Mo"]')?.getAttribute('data-lon')) !== lon, [`${VIEW} ${SVG}`, field.pins.find((p) => p.g === 'Mo').lon], { timeout: 30000 })
    await skyLanded(ctx)
    const day = await page.evaluate(fieldFacts)
    const sky2 = await skyEngine(ctx, ref, NEXT_DAY, g)
    const dBad = await pinsAgainstEngine(ctx, eng, sky2, day)
    const moved = day.pins.find((p) => p.g === 'Mo').lon - field.pins.find((p) => p.g === 'Mo').lon
    ctx.check(day.pins.length === 7 && dBad.length === 0 && (moved + 360) % 360 > 10, `SCRUB: the dial's → moves the tab's instant a day on (${NEXT_DAY}) and the field's pins to the engine's longitudes then, the clock still at ${ISO}: the Moon ${((moved + 360) % 360).toFixed(2)}° on${dBad.length ? ` (${dBad.slice(0, 4).join('; ')})` : ''}`)
    // the dial's caption prints the instant in the chart's zone as the chip must (`Transit · <date time>`)
    const at1 = (mode1 ?? '').replace(/^Transit · /, '')
    ctx.check(at1 !== '' && bar1.chip && bar1.text.includes(`at ${at1}`) && /Now/.test(bar1.text), `I5: the time bar names the view instant “at ${at1} · Now” while the field shows it (chip ${bar1.chip}; “${bar1.text.slice(0, 120)}”; the chip is kit's InstantChip, mounted by the time bar's owner: IK.md, INSTRUMENTS-PORT §4.8)`)
    await ctx.shot('kakshya-layers-scrub-field-1440', page.locator(CARD))
    // the loupe at that instant, in Graha: the Sun in the Lagna's kakṣyā of Vṛścika, its slot ticked at its two edges
    // on both rims (never a fill), and the As lord set 600 in --lagna still (IN-kakshya §14)
    await key(ctx, 'g')
    const tw = await page.evaluate((sv) => {
      const svg = document.querySelector(sv)
      const lord = svg?.querySelector('text.kx-lord.kx-tw-l')
      const lagna = svg?.querySelector('text.kx-sgn.kx-lg')
      const ticks = svg?.querySelector('path.kx-tw')
      return {
        lord: lord?.getAttribute('data-lord') ?? null,
        cls: lord?.getAttribute('class') ?? '',
        fill: lord ? getComputedStyle(lord).fill : null,
        lagna: lagna ? getComputedStyle(lagna).fill : null,
        ticks: ticks ? { fill: getComputedStyle(ticks).fill, stroke: getComputedStyle(ticks).stroke, width: getComputedStyle(ticks).strokeWidth, pieces: (ticks.getAttribute('d')?.match(/M/g) ?? []).length } : null,
        marked: svg?.querySelectorAll('.kx-tw').length ?? 0,
      }
    }, `${VIEW} ${SVG}`)
    ctx.check(
      tw.lord === 'As' && /\bkx-lg\b/.test(tw.cls) && tw.fill === tw.lagna && !!tw.ticks && tw.ticks.fill === 'none' && tw.ticks.stroke !== 'none' && tw.ticks.width === '1px' && tw.ticks.pieces === 4 && tw.marked === 1,
      `the loupe at ${NEXT_DAY}: the transit's slot (${tw.lord}'s) ticked, ${tw.ticks ? `${tw.ticks.pieces} ticks ${tw.ticks.width} in ${tw.ticks.stroke}, fill ${tw.ticks.fill}` : 'no ticks'} (${tw.marked} .kx-tw drawn, no washed sector); its lord “${tw.cls}” in ${tw.fill}, the Lagna's ink ${tw.lagna}`,
    )
    await ctx.shot('kakshya-layers-scrub-loupe-1440', page.locator(CARD))
    await toGati(ctx)
    await page.locator(`${SY_SVG} rect.inst-hit[tabindex="0"]`).focus()
    await page.keyboard.press('n')
    await settledFull(ctx)
    const bar2 = await timeBar(ctx)
    await dialInstant(ctx, 'Birth')
    await toAv(ctx, null)
    await page.waitForFunction(([sv, lon]) => Number(document.querySelector(sv)?.querySelector('path.kx-pin[data-tr]')?.getAttribute('data-lon')) === lon, [`${VIEW} ${SVG}`, graha.pins[0].lon], { timeout: 30000 })
    await skyLanded(ctx)
    const back = await page.evaluate(fieldFacts)
    const nBad = await pinsAgainstEngine(ctx, eng, sky, back)
    ctx.check(!bar2.chip && back.pins.length === 1 && back.pins[0].lon === graha.pins[0].lon && nBad.length === 0, `N (the dial's) returns the tab's instant to now: the time bar without its chip (${bar2.chip}), the field's pin back at ${ISO} (${back.pins.map((p) => `${p.g} ${p.lon}°`).join(', ')})${nBad.length ? ` (${nBad.join('; ')})` : ''}`)
    // S10-AV2: D to trikoṇa and ekādhipatya, the hub holds Śodhana's account (no loupe), then back to rest
    const said = []
    let hubOk = true
    for (const [step, row] of [
      ['bav', null],
      ['trikona', eng.av.trikona[g]],
      ['ekadhipatya', eng.av.ekadhipatya[g]],
      ['rest', null],
    ]) {
      await key(ctx, 'd')
      const f = await page.evaluate(fieldFacts)
      const total = row ? row.reduce((a, b) => a + b, 0) : null
      // ekādhipatya's changes joined by the drawn arrow, one per changed sign where the long form stands (W3)
      const changed = step === 'ekadhipatya' ? eng.av.trikona[g].filter((v, s) => v !== row[s]).length : 0
      const arrowsOk = f.hubGlyph === 0 && (step === 'ekadhipatya' ? [0, changed].includes(f.hubArrows) : f.hubArrows === 0)
      const ok = row ? f.hub.shod0 === `Śodhana · ${g}` && new RegExp(`· Σ ${total}$`).test(f.hub.shod1 ?? '') && f.loupe === null && f.lords === 0 && f.hubTitles.length > 0 && f.hubTitles.every((t) => t.length > 0) && arrowsOk : f.hub.shod0 === undefined && f.loupe !== null
      hubOk &&= ok && f.shod?.step === step
      said.push(`${step}: ${row ? `${Object.values(f.hub).join(' / ')}${step === 'ekadhipatya' ? ` (${f.hubArrows} arrows drawn for ${changed} changed signs, ${f.hubGlyph} texts with U+2192)` : ''}` : `loupe ${f.loupe}`}`)
      if (step === 'ekadhipatya') await ctx.shot('kakshya-layers-shodhana-1440', page.locator(CARD))
    }
    ctx.check(hubOk, `S10-AV2: the hub at each step (${said.join('; ')})`)
    // S10-AV3: the Stamp, 24 steps by D, each drop the prastāra column's signs; D past the last ends it, the ring whole
    await page.locator(`${CARD} button.kx-stamp`).click()
    const stampBad = []
    // the button one width at every step and at rest (its seen label one word, the step said to a screen reader alone)
    const stampW = []
    for (let i = 0; i < 24; i++) {
      if (i > 0) await key(ctx, 'd')
      await stampStep(ctx, i)
      const f = await page.evaluate(fieldFacts)
      stampW.push(await page.locator(`${CARD} button.kx-stamp`).evaluate((b) => b.getBoundingClientRect().width))
      const c = KAKSHYA[Math.floor(i / 3)]
      const ph = ['appear', 'rotate', 'drop'][i % 3]
      if (f.stamp?.step !== String(i + 1) || !f.stamp.on) stampBad.push(`step ${i}: the button at ${f.stamp?.step}`)
      if (f.pat.length !== 12 || f.pins.length !== 0) stampBad.push(`step ${i}: ${f.pat.length} houses, ${f.pins.length} pins`)
      if (f.hub.stamp0 !== `Stamp · ${g}`) stampBad.push(`step ${i}: the hub “${f.hub.stamp0}”`)
      const want = Array.from({ length: 12 }, (_, s) => s).filter((s) => eng.av.prastara[g][c][s] === 1)
      const drop = f.drop.find((x) => x.c === c)
      if (ph === 'drop' && (!drop || [...drop.signs].sort((a, b) => a - b).join() !== want.join() || drop.pieces !== want.length)) stampBad.push(`step ${i} (${c}): dropped into ${drop?.signs.join(',')}, the prastāra ${want.join(',')}`)
      if (ph !== 'drop' && drop) stampBad.push(`step ${i}: a drop before its step`)
      if (i === 4) await ctx.shot('kakshya-layers-stamp-rotate-1440', page.locator(CARD))
      if (i === 11) await ctx.shot('kakshya-layers-stamp-drop-1440', page.locator(CARD))
    }
    await key(ctx, 'd')
    await stampStep(ctx, null)
    stampW.push(await page.locator(`${CARD} button.kx-stamp`).evaluate((b) => b.getBoundingClientRect().width))
    if (Math.max(...stampW) - Math.min(...stampW) > 0.5) stampBad.push(`the button's width moves over its steps (${[...new Set(stampW.map((x) => x.toFixed(2)))].join(', ')} px)`)
    const end = await page.evaluate(fieldFacts)
    await ringsAgainstEngine(ctx, 'Graha after the Stamp', eng, end)
    ctx.check(stampBad.length === 0 && end.stamp && !end.stamp.on && end.pat.length === 0 && end.pins.length === 1, `S10-AV3: 24 steps by D, each drop the prastāra's column, no pins while it runs, the button one width (${Math.min(...stampW).toFixed(2)}–${Math.max(...stampW).toFixed(2)} px); D past the last ends it (${end.stamp?.on ? 'still on' : 'off'}, ${end.pat.length} houses, ${end.pins.length} pin)${stampBad.length ? ` (${stampBad.slice(0, 4).join('; ')})` : ''}`)
    // Esc ends the Stamp; it is not offered in Field
    await page.locator(`${CARD} button.kx-stamp`).click()
    await stampStep(ctx, 0)
    await key(ctx, 'd')
    await stampStep(ctx, 1)
    await key(ctx, 'Escape')
    await stampStep(ctx, null)
    const esc = await page.evaluate(fieldFacts)
    await key(ctx, 'g')
    const inField = await page.evaluate(fieldFacts)
    await key(ctx, 'g')
    ctx.check(!esc.stamp.on && esc.pat.length === 0 && inField.stamp?.disabled === true, `Esc ends the Stamp (${esc.stamp.on ? 'on' : 'off'}); in Field its button is disabled (${inField.stamp?.disabled})`)
    // D, ⇧D and Esc from the card's own controls (IN-kakshya §8; review 2: the buttons' titles named them and they did
    // nothing there): the Stamp's button, the Śodhana stepper and the mode switch step the drawing, the keyboard kept on
    // the control
    const onControl = (sel) => page.evaluate((q) => document.activeElement?.matches(q) ?? false, sel)
    const ctl = []
    const shodTitle = () => page.locator(`${CARD} button.kx-shod`).getAttribute('title')
    const restTitle = await shodTitle()
    await page.locator(`${CARD} button.kx-stamp`).click()
    await stampStep(ctx, 0)
    // while the Stamp runs D steps it, so Śodhana's title names no key (IN-kakshya §8; wave-3 review 2 found `(D; ⇧D
    // back)` there while the Stamp took D)
    const stampingTitle = await shodTitle()
    // each press said (IN-kakshya §16: `Stamp, step n of 24: …`, `Stamp ended: the ring is whole`; layers review 1 found
    // the Stamp's keys and their words pressed only from the drawing)
    let saidOk = true
    for (const [k, want] of [
      ['d', 1],
      ['d', 2],
      ['Shift+D', 1],
      ['Escape', null],
    ]) {
      const was = (await page.evaluate(keyFacts, SVG)).live
      await page.keyboard.press(k)
      await stampStep(ctx, want)
      const live = await liveSaid(ctx, was, want === null ? 'Stamp ended: the ring is whole' : `Stamp, step ${want + 1} of 24: `)
      const words = want === null ? live === 'Stamp ended: the ring is whole' : live.startsWith(`Stamp, step ${want + 1} of 24: `)
      saidOk &&= words
      ctl.push(`Stamp ${k} ${want === null ? 'ended' : `step ${want + 1}`}, “${live}”${(await onControl(`${CARD} button.kx-stamp`)) ? '' : ' (the keyboard left the button)'}`)
    }
    const stEnd = await page.evaluate(fieldFacts)
    const endTitle = await shodTitle()
    const WHAT = 'Reductions: step the numerals through the focus graha’s raw BAV and its two reductions'
    const titlesOk = restTitle === `${WHAT} (D; ⇧D back)` && stampingTitle === `${WHAT}; a press ends the Stamp` && endTitle === restTitle
    ctl.push(`Śodhana's title at rest “${restTitle}”, while the Stamp runs “${stampingTitle}”, after it “${endTitle}”`)
    let ctlOk = saidOk && titlesOk && !stEnd.stamp.on && stEnd.pat.length === 0 && ctl.every((x) => !x.includes('left'))
    await page.locator(`${CARD} button.kx-shod`).click()
    await settled(ctx, ID)
    for (const [k, want] of [
      ['d', 'trikona'],
      ['Shift+D', 'bav'],
      ['Shift+D', 'rest'],
    ]) {
      await page.keyboard.press(k)
      await settled(ctx, ID)
      const at = (await page.evaluate(fieldFacts)).shod?.step
      const kept = await onControl(`${CARD} button.kx-shod`)
      ctlOk &&= at === want && kept
      ctl.push(`Śodhana ${k} ${at}${kept ? '' : ' (the keyboard left the button)'}`)
    }
    const radio = page.locator(`${CARD} [role="radiogroup"][aria-label="Slot field mode"] input:checked`)
    await radio.focus()
    await page.keyboard.press('d')
    await settled(ctx, ID)
    const viaRadio = (await page.evaluate(fieldFacts)).shod?.step
    const radioKept = await page.evaluate(() => document.activeElement?.matches('input[type="radio"]') ?? false)
    await page.keyboard.press('Shift+D')
    await settled(ctx, ID)
    const radioBack = (await page.evaluate(fieldFacts)).shod?.step
    ctlOk &&= viaRadio === 'bav' && radioKept && radioBack === 'rest'
    ctl.push(`the mode switch d ${viaRadio}, ⇧D ${radioBack}${radioKept ? '' : ' (the keyboard left the switch)'}`)
    // G from the mode switch, whose options' titles name it (IN-kakshya §8; wave-3 review 2: the switch did not hear
    // it): the mode switched and said, the keyboard on the option now checked
    const viaG = []
    for (const [k, want, words] of [
      ['g', 'Field', 'Field: seven rings'],
      ['Shift+G', 'Graha', 'Graha: '],
    ]) {
      const was = (await page.evaluate(keyFacts, SVG)).live
      await page.keyboard.press(k)
      await settled(ctx, ID)
      const live = await liveSaid(ctx, was, words)
      const f = await page.evaluate(fieldFacts)
      const on = await page.evaluate(() => {
        const a = document.activeElement
        return a?.matches('input[type="radio"]') ? `${a.checked ? 'checked' : 'unchecked'} ${a.closest('label')?.textContent?.trim() ?? '?'}` : (a?.tagName ?? 'none')
      })
      ctlOk &&= f.mode === want && live.startsWith(words) && on === `checked ${want}`
      viaG.push(`${k} ${f.mode}, “${live}”, the keyboard on the ${on} option`)
    }
    ctl.push(`the mode switch ${viaG.join('; ')}`)
    ctx.check(ctlOk, `D, ⇧D and Esc from the card's controls step the drawing, the keyboard kept on the control: ${ctl.join('; ')}`)
    for (const [w, th] of [
      [1280, 'parchment-dark'],
      [1440, 'parchment-dark'],
    ]) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(th)
      await skyLanded(ctx)
      await ctx.shot(`kakshya-layers-graha-${w}-${th}`, page.locator(CARD))
    }
    // the 1280 card in both parchment themes after ekādhipatya and at the Stamp's rotate and drop steps (5 and 12, as at
    // 1440 above): a layout of its own (`kx-tight`, the gloss left out, F = 377 beside a classic bar), shot for review
    // (review 2 of wave 4 found neither shot at 1280 nor in the dark theme)
    const shot1280 = []
    for (const th of ['parchment-light', 'parchment-dark']) {
      await ctx.setWindow(1280, 900)
      await ctx.setTheme(th)
      await atRest(ctx)
      for (let i = 0; i < 3; i++) await key(ctx, 'd')
      await skyLanded(ctx)
      const fs = await page.evaluate(fieldFacts)
      await ctx.shot(`kakshya-layers-shodhana-1280-${th}`, page.locator(CARD))
      await key(ctx, 'd')
      await page.locator(`${CARD} button.kx-stamp`).click()
      await stampStep(ctx, 0)
      const at = []
      for (let i = 1; i <= 11; i++) {
        await key(ctx, 'd')
        await stampStep(ctx, i)
        if (i !== 4 && i !== 11) continue
        const f = await page.evaluate(fieldFacts)
        at.push(`step ${f.stamp?.step} “${f.hub.stamp0} / ${f.hub.stamp1}”`)
        await ctx.shot(`kakshya-layers-stamp-${i === 4 ? 'rotate' : 'drop'}-1280-${th}`, page.locator(CARD))
      }
      await key(ctx, 'Escape')
      await stampStep(ctx, null)
      shot1280.push(`${th}: Śodhana at ${fs.shod?.step} (F = ${fs.F}), the Stamp at ${at.join(', ')}`)
    }
    ctx.check(shot1280.every((x) => x.includes('Śodhana at ekadhipatya') && x.includes('step 5 ') && x.includes('step 12 ')), `the 1280 shots in both parchment themes: ${shot1280.join('; ')}`)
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
    const WHOLE = 'Rule · Kakṣyā 8 × 3°45′ in the order Sa Ju Ma Su Ve Me Mo As · ring = whose BAV · stroke = a point from the kakṣyā’s lord'
    const bad = []
    const seen = []
    const forms = []
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      await settled(ctx, ID)
      const f = await page.evaluate(fieldFacts)
      const widths = []
      const stampWs = []
      for (const step of ['rest', 'bav', 'trikona', 'ekadhipatya']) {
        const c = await page.evaluate(chromeFacts)
        const at = `${w} ${step}`
        widths.push(c.shod.w)
        stampWs.push(c.stamp?.w ?? NaN)
        for (const [name, b] of [
          ['Copy as text', c.copy],
          ['Collapse', c.collapse],
          ['the stepper', c.shod],
          ['the Stamp', c.stamp],
          ['the mode switch', c.seg],
        ])
          if (!b || b.x0 < c.card.x0 - 0.5 || b.x1 > c.card.x1 + 0.5 || !b.hit) bad.push(`${at}: ${name} ${b ? `${b.x0}–${b.x1} of the card's ${c.card.x0}–${c.card.x1}, hittable ${b.hit}` : 'absent'}`)
        if (c.overflow > 0.5) bad.push(`${at}: the title row overflows by ${c.overflow} px`)
        if (!(c.seg && c.shod && c.seg.x1 <= c.shod.x0)) bad.push(`${at}: the stepper is not after the mode switch`)
        // the Stamp after Śodhana, clear of Copy as text, one line as tall as Śodhana's (no wrap; IN-kakshya §16)
        if (!(c.shod && c.stamp && c.copy && c.shod.x1 <= c.stamp.x0 + 0.5 && c.stamp.x1 <= c.copy.x0 + 0.5 && Math.abs(c.stamp.h - c.shod.h) < 0.5)) bad.push(`${at}: the Stamp ${c.stamp ? `${c.stamp.x0}–${c.stamp.x1}, ${c.stamp.h} px tall` : 'absent'} (Śodhana ${c.shod?.x0}–${c.shod?.x1}, ${c.shod?.h} px; Copy from ${c.copy?.x0})`)
        // the kit's ladder alone fits the line (IN-kakshya §7, SCOPE C72): the statement whole or in its short form, never
        // the terse words nor `Rule` alone (layers review 1: a check that took any form beginning with the terse words
        // passed them all); every tag drawn or moved to the statement's title, no Unverified Badge on the line (SCOPE C102)
        if (!(c.shown === SHORT || c.shown.startsWith(WHOLE)) || c.clipped > 0.5) bad.push(`${at}: the rule shows “${c.shown}” (clipped ${c.clipped} px)`)
        const moved = movedOf(c)
        const movedT = movedNames(c)
        // and the ladder's first rung that fits (IK.md §11): it moves the tags to the title one at a time from the last,
        // so the rung before one that moves some draws one more, the first it moves, in its short form; the room beside
        // the statement is less than that chip takes with its gap and margin (wave-3 review 1: at 1440 the line moved
        // both tags with about 218 px empty beside the statement, and this check passed it; wave-3 review 2: the ladder
        // moved every tag at once, so after trikoṇa and ekādhipatya the two that fit left with the step's own). 1 px for
        // the kit's fit, which measures in its SVG probe (kit/measure)
        const rr = await page.evaluate(ruleRoom, `${VIEW} ${CARD}`)
        const need = movedT.length ? await page.evaluate(chipsRoom, [`${VIEW} ${CARD}`, [tagShort(movedT[0])]]) : null
        if (!rr || (movedT.length > 0 && (need === null || rr.spare >= need + 1))) bad.push(`${at}: the tags ${movedT.join(', ')} moved to the title with ${rr ? rr.spare.toFixed(1) : '?'} px spare beside the statement, ${need === null ? '?' : need.toFixed(1)} px for the first of them in its short form`)
        // at 1440 the short statement with the BAV tables drawn in every step (the first tag, which the ladder moves last:
        // IK.md §11), and at rest and in raw BAV both setting tags drawn in their words, none moved (wave-3 review 2)
        if (w === 1440 && !(c.shown === SHORT && c.tags[0] === 'BAV BPHS' && ((step !== 'rest' && step !== 'bav') || (c.tags.join('|') === 'BAV BPHS|empty = blank' && movedT.length === 0))))
          bad.push(`${at}: the line sets “${c.shown}” [${c.tags.join('] [')}]${movedT.length ? ` (in the title: ${movedT.join(', ')})` : ''}, not the short statement with the BAV tables drawn (and both setting tags at rest and in raw BAV)`)
        forms.push(
          `${w} ${step}: “${c.shown}”${c.tags.length ? ` [${c.tags.join('] [')}]` : ''}${c.badges.length ? ` badge [${c.badges.map((b, i) => `${b}${c.badgeSaid[i]}`).join('] [')}]` : ''}${movedT.length ? ` (tags in the title: ${movedT.join(', ')}; the first needs ${need === null ? '?' : need.toFixed(1)} px, ${need === null || !rr ? '?' : (need - rr.spare).toFixed(1)} px more than the line has)` : ''}, ${c.checks.join(' · ')}, ${rr ? rr.spare.toFixed(1) : '?'} px spare`,
        )
        const named = [...c.tags, ...c.badges, ...movedT]
        if (!ruleHas(c, 'BAV BPHS') || !ruleHas(c, 'empty = blank') || named.some((t) => t.split(' ').some((x) => RAW.test(x)))) bad.push(`${at}: tags ${c.tags.join(' | ')}; badges ${c.badges.join(' | ')}; in the title ${moved || 'none'}`)
        // Śodhana's tags per step (IN-kakshya §15): none at rest and raw; after trikoṇa the two-zeros rule alone (no
        // occupancy rule, no nodes tag); after ekādhipatya the three rules (or `rules (3)`) and `nodes count`, which the
        // reference settings count (`planetsLagnaNodes`), a setting tag drawn or in the title. No step draws an
        // Unverified Badge on the line (SCOPE C102: the close-out wave found it after `rules (3)` at 1440 and after the
        // statement at 1280; its place is the hub's `nodes count`, read below)
        const heads = ['two zeros: ', 'empty greater: ', 'equal, one occupied: ', 'Śodhana rules (3)', 'rules (3)', 'nodes count']
        const shodT = heads.filter((h) => ruleHas(c, h))
        const wantT =
          c.badges.length === 0 &&
          (step === 'trikona'
            ? shodT.join() === 'two zeros: '
            : step === 'ekadhipatya'
              ? (shodT.includes('rules (3)') || shodT.includes('Śodhana rules (3)') || shodT.includes('empty greater: ')) && shodT.includes('nodes count')
              : shodT.length === 0)
        if (!wantT) bad.push(`${at}: Śodhana's tags ${shodT.join(' | ') || 'none'}, badges ${c.badges.join(' | ') || 'none'}`)
        if (step === 'trikona') seen.push(`${w} trikoṇa tags [${shodT.join('] [')}]`)
        // one inset for the row's three controls at 1280 (layers review 3: the steppers 5 px to their words, the switch 11)
        if (w === 1280 && c.inset.seg !== null && c.inset.shod !== null && c.inset.stamp !== null && Math.max(c.inset.seg, c.inset.shod, c.inset.stamp) - Math.min(c.inset.seg, c.inset.shod, c.inset.stamp) > 1) bad.push(`${at}: the controls' insets ${c.inset.seg} / ${c.inset.shod} / ${c.inset.stamp} px`)
        // and that inset is §16's 7 px from each control's outer edge to its words (green-up review 1: agreement alone
        // passed at 4 / 4 / 4 or 10 / 10 / 10)
        if (w === 1280) for (const [k, v] of Object.entries(c.inset)) if (v === null || Math.abs(v - 7) > 0.5) bad.push(`${at}: the ${k} control's inset ${v} px, not 7 ± 0.5`)
        if (w === 1280 && step === 'rest') seen.push(`1280 insets ${c.inset.seg} / ${c.inset.shod} / ${c.inset.stamp} px`)
        if (c.checks.length === 0 || c.past > 0.5) bad.push(`${at}: checks ${c.checks.join(' | ')} end ${c.past} px past the line`)
        if (step === 'rest') seen.push(`${w}: card ${c.card.w} (min ${c.minW}, gutter ${f.gutter}), “${c.shown}”, [${c.tags.join('] [')}], ${c.checks.join(' · ')}`)
        if (step === 'trikona') await ctx.shot(`kakshya-title-${w}-trikona`, page.locator(`${CARD} .inst-h`))
        await key(ctx, 'd')
      }
      if (Math.max(...widths) - Math.min(...widths) > 0.5) bad.push(`${w}: the stepper's width moves with the step (${widths.join(', ')})`)
      if (!stampWs.every(Number.isFinite) || Math.max(...stampWs) - Math.min(...stampWs) > 0.5) bad.push(`${w}: the Stamp's width moves with Śodhana's step (${stampWs.join(', ')})`)
      const c = await page.evaluate(chromeFacts)
      // the card's least width (`data-min-w`): never wider than the card; at 1280 beside a classic bar, the card itself
      if (c.card.w < c.minW - 0.5 || (w === 1280 && f.gutter === 11 && Math.abs(c.card.w - c.minW) > 0.5)) bad.push(`${w}: card ${c.card.w} px, data-min-w ${c.minW}`)
      // SCOPE C58: the field's title on the Aṣṭakavarga lead card's baseline beside it (green-up review 1 found it 1.5 px low)
      const base = await page.evaluate(titleBaselines)
      if (base.field === null || base.lead === null || Math.abs(base.field - base.lead) > 0.5) bad.push(`${w}: the title's baseline ${base.field}, the lead card's ${base.lead}`)
      seen.push(`${w} title baselines: the field's ${base.field}, the lead card's ${base.lead}`)
      // SCOPE C57, C21, C64: the gloss drawn at 1440; at 1280 listed where it gives way: the note, a rung of the kit's
      // ladder (its words its title wherever a shorter form stands), whole inside the card; the spoken list's last line
      // and Copy as text saying it with the gloss
      const gl = await page.evaluate(glossFacts)
      const said = `${GLOSS_WORDS}, कक्ष्या`
      const glossOk =
        w === 1440
          ? gl.deva === 'कक्ष्या' && gl.left === null && gl.said !== said
          : gl.deva === null && !!gl.left && GLOSS_RUNGS.includes(gl.left.text) && gl.left.title === (gl.left.text === GLOSS_WORDS ? null : GLOSS_WORDS) && gl.left.inside && gl.left.clip <= 0.5 && gl.said === said
      if (!glossOk) bad.push(`${w}: the gloss ${gl.deva ?? 'not in the title'}; the note ${gl.left ? `“${gl.left.text}” (title ${gl.left.title}, ${gl.left.w} px, inside ${gl.left.inside}, clipped ${gl.left.clip} px)` : 'none'}; the spoken list's last line “${gl.said}”`)
      seen.push(`${w} gloss: ${gl.deva ? `“${gl.deva}” in the title` : `the note “${gl.left?.text}” (${gl.left?.w} px, titled “${gl.left?.title}”), the spoken list's last line “${gl.said}”`}`)
      if (w === 1280) {
        await copyEqualsSpoken(ctx, ID)
      }
      await ctx.shot(`kakshya-rule-line-${w}`, page.locator(`${CARD} .inst-rule`))
      // one left edge (§6, C12): the title, the rule line and every left caption row start on the rail, the drawing's left
      // (x = 0), and every right row ends at its right (green-up review 2 found the rows 1 px in), Graha and Field
      for (const mode of ['Graha', 'Field']) {
        if (mode === 'Field') await key(ctx, 'g')
        await settled(ctx, ID)
        const e = await page.evaluate(edgeFacts)
        const off = e ? [...(e.title === null || Math.abs(e.title) > 0.5 ? [`title ${e.title}`] : []), ...(e.rule === null || Math.abs(e.rule) > 0.5 ? [`rule ${e.rule}`] : []), ...e.lines.flatMap((l) => [...(l.left !== null && Math.abs(l.left) > 0.5 ? [`row y ${l.y} starts ${l.left}`] : []), ...(l.right !== null && Math.abs(l.right) > 0.5 ? [`row y ${l.y} ends ${l.right} short`] : [])])] : ['no card']
        if (off.length) bad.push(`${w} ${mode}: off the rail: ${off.join(', ')}`)
        seen.push(`${w} ${mode} edges: title ${e?.title}, rule ${e?.rule}, ${e?.lines.filter((l) => l.left !== null).length} left and ${e?.lines.filter((l) => l.right !== null).length} right caption rows (${e?.lines.map((l) => `${l.left ?? '·'}/${l.right ?? '·'}`).join(' ')})`)
        if (mode === 'Field') await atRest(ctx)
      }
    }
    await ctx.setWindow(1440, 900)
    await settled(ctx, ID)
    ctx.check(
      bad.length === 0,
      `the title row and the rule line in every Śodhana step at 1440 and 1280: Copy as text and Collapse inside the card and hittable, the stepper one width after the switch, the Stamp after it on one line clear of Copy as text, the rule's statement shown whole or short and unclipped, every tag drawn or in its title, as the kit's ladder fits it (${forms.join('; ')}), its tags the catalogue's words, its checks inside the line; the card at least its data-min-w; the title's baseline level with the lead card's (SCOPE C58); the gloss in the title at 1440 and listed at 1280 (SCOPE C57, C21, C64); the title, the rule line and every caption row on the card's rail (${seen.join('; ')})${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`,
    )
  })

  await ctx.step('Kakṣyā Field: the Unverified Badge after ekādhipatya stands in the hub beside `nodes count` where the nodes change a pair, none where they change none, none on the rule line (SCOPE C102), the second chart at 1440 and 1280', async () => {
    // the reference chart's nodes change no pair of any graha's; the second chart's change some (IN-kakshya §15)
    const name = await secondChartTab(ctx)
    await toAv(ctx, null)
    const e2 = await engineAv(ctx, name)
    const counted = (x) => (e2?.av.shodhanaTrace?.[x] ?? []).filter((r) => r.ekadhipatya.nodes?.counted?.length).map((r) => `${SIGN_EN[r.sign]} by ${r.ekadhipatya.nodes.counted.join(' and ')}`)
    const withN = GRID_ROWS.find((x) => counted(x).length > 0)
    const without = GRID_ROWS.find((x) => counted(x).length === 0)
    const bad = []
    const seen = []
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      for (const x of [withN, without]) {
        if (!x) continue
        const at = `${w} ${x}`
        await atRest(ctx)
        await focusGraha(ctx, x)
        for (let i = 0; i < 3; i++) await key(ctx, 'd')
        const f = await page.evaluate(fieldFacts)
        const hb = await page.evaluate(hubBadgeFacts)
        const c = await page.evaluate(chromeFacts)
        if (f.shod?.step !== 'ekadhipatya' || f.hub.shod0 !== `Śodhana · ${x}`) bad.push(`${at}: the stepper at ${f.shod?.step}, the hub's head “${f.hub.shod0}”`)
        // the rule line: `nodes count` a setting tag in the hub's words (W17), drawn or in the title, and no Badge (SCOPE C102)
        if (c.badges.length !== 0 || !ruleHas(c, 'nodes count')) bad.push(`${at}: the rule line's badges [${c.badges.join('] [')}], nodes count ${ruleHas(c, 'nodes count') ? 'set' : 'absent'}`)
        const nodeLines = Object.entries(f.hub).filter(([k, v]) => k.startsWith('shod') && /^nodes\b/.test(v))
        if (x === withN) {
          // one Badge, its word the shared Badge's, after `nodes count` (or `nodes`) a word space before its chip, both
          // titled with the account, which says the nodes were counted (unverified); the line holds these two alone
          const b = hb.badges[0]
          const gap = b?.chip && b.left ? b.chip.x0 - b.left.x1 : NaN
          const ok =
            hb.badges.length === 1 &&
            hb.chips === 1 &&
            b.word === 'Unverified' &&
            !!b.chip &&
            /^nodes( count)?$/.test(b.left?.text ?? '') &&
            b.left.cls === 'kx-cap' &&
            b.left.title === b.title &&
            /counted as (an occupant|occupants) \(unverified\)/.test(b.title) &&
            gap > 0 &&
            gap < 6 &&
            nodeLines.length === 1 &&
            nodeLines[0][1] === `${b.left.text} Unverified`
          if (!ok) bad.push(`${at}: the hub's badges ${JSON.stringify(hb)}, its nodes lines ${JSON.stringify(nodeLines)}`)
          // the chip's outline keeps 1 px of background from the em box of the line above (IN-kakshya §15, CHIP_EDGE; the
          // fix after verify 2 found the outline on the descenders of `every sign kept`), as getBBox reports the em box
          if (!b?.above || b.above.gap < 1) bad.push(`${at}: the Badge's outline ${b?.above?.gap ?? '?'} px under “${b?.above?.words ?? '?'}”`)
          seen.push(`${at} (the engine's nodes change ${counted(x).join(', ')}): “${nodeLines[0]?.[1]}” on line ${b?.line}, the chip ${b?.chip?.x0}–${b?.chip?.x1}, ${Number.isFinite(gap) ? gap.toFixed(2) : '?'} px after “${b?.left?.text}”, its outline ${b?.above?.gap ?? '?'} px under the em box of “${b?.above?.words ?? '?'}”, titled “…${(/[^;]*\(unverified\)[^;]*/.exec(b?.title ?? '') ?? [''])[0].trim()}”; the rule line no badge, [${c.tags.join('] [')}]${movedOf(c) ? `, in the title: ${movedOf(c)}` : ''}`)
          await ctx.shot(`kakshya-shodhana-nodes-${w}`, page.locator(CARD))
          // and in the dark theme (shots only: the chip's sunken fill, strong outline and --caution word on the hub's dark ground)
          await ctx.setTheme('parchment-dark')
          await settled(ctx, ID)
          await ctx.shot(`kakshya-shodhana-nodes-${w}-dark`, page.locator(CARD))
          await ctx.setTheme('parchment-light')
          await settled(ctx, ID)
        } else {
          if (hb.badges.length !== 0 || hb.chips !== 0 || nodeLines.length !== 0) bad.push(`${at}: the hub's badges ${JSON.stringify(hb)}, its nodes lines ${JSON.stringify(nodeLines)} where the nodes change no pair`)
          seen.push(`${at} (no pair changed by the nodes): no Badge, no nodes line, the rule line no badge`)
        }
        await atRest(ctx)
      }
    }
    await ctx.setWindow(1440, 900)
    await toAv(ctx, ref)
    await settled(ctx, ID)
    ctx.check(!!withN && !!without && bad.length === 0, `the second chart after ekādhipatya: ${seen.join('; ')}${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`)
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
      // the field's cells say `; selected` in their names, the grid's row heads are pressed
      selected: ':is([aria-pressed="true"], [aria-label$="; selected"])',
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
    // the sign band (a SAV numeral) marks its sign's column head and moves the loupe there; in Field a cell of another
    // graha's ring marks that graha's row head and the sign's column head
    {
      const colHeads = () => page.locator(`${VIEW} table.avg thead th.lk`).evaluateAll((ths) => ths.map((th) => [...th.parentElement.children].indexOf(th) - 1))
      const rowHeads = () => page.locator(`${VIEW} table.avg tbody button.avg-row[data-linked]`).evaluateAll((bs) => bs.map((b) => [...b.closest('tbody').children].indexOf(b.closest('tr'))))
      const centre = async (sel) => {
        const b = await page.locator(sel).boundingBox()
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
      }
      await centre(`${SVG} text[data-sav][data-s="${t}"]`)
      const band = { cols: await colHeads(), rows: await rowHeads(), loupe: (await page.evaluate(fieldFacts)).loupe }
      await page.mouse.move(2, 2)
      const other = RINGS.find((x) => x !== g)
      await key(ctx, 'g')
      await centre(`${SVG} rect.inst-hit[data-hit="${other}:${t}"]`)
      const ring = { cols: await colHeads(), rows: await rowHeads() }
      await page.mouse.move(2, 2)
      await key(ctx, 'g')
      ctx.check(
        band.cols.join() === String(t) && band.rows.length === 0 && band.loupe === String(t) && ring.cols.join() === String(t) && ring.rows.join() === String(GRID_ROWS.indexOf(other)),
        `T-LINK, the sign band and Field's rings: the SAV numeral of sign ${t} marks the column head ${band.cols.join(' ')} (no row ${band.rows.join(' ')}) and moves the loupe to ${band.loupe}; in Field ${other}'s cell in sign ${t} marks the row head ${ring.rows.map((r) => GRID_ROWS[r]).join(' ')} and the column head ${ring.cols.join(' ')}`,
      )
    }

    // a cell selects and never clears (IN-kakshya §8): in Graha every cell is the selected graha's, so a second click
    // (on the next sign) or a second Enter keeps the selection; Escape clears it
    {
      const cell = (x) => page.locator(`${SVG} rect.inst-hit[data-hit="${g}:${x}"]`)
      const pressed = () => page.locator(`${SVG} rect.inst-hit${SELECTED}`).count()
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
      ctx.check(said.every((n) => n === 12) && /Sūrya|Candra|Maṅgala|Budha|Guru|Śukra|Śani/.test(inspector), `a cell selects and never clears: after a click, a click on the next sign and two Enters, ${said.join(', ')} of ${g}'s 12 cells named selected, the inspector on the graha`)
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

    // a row head's hover redraws Graha's ring under other keys (IN-kakshya §8): the keyboard stays on a cell, the hovered
    // graha's in the same sign, → still moves it, and when the pointer leaves it is on the focus ring's cell (round 1:
    // the focused cell unmounted and the keyboard fell to <body>)
    {
      const head = (x) => page.locator(`${VIEW} table.avg tbody tr:nth-child(${GRID_ROWS.indexOf(x) + 1}) th button.avg-row`)
      await page.mouse.move(2, 2)
      await settled(ctx, ID)
      await page.locator(`${SVG} [tabindex="0"]`).first().focus()
      const k0 = await page.evaluate(keyFacts, SVG)
      const at = Number(k0.key?.split(':')[1])
      const other = GRID_ROWS.find((x) => x !== g)
      await head(other).hover()
      await settled(ctx, ID)
      const k1 = await page.evaluate(keyFacts, SVG)
      await page.keyboard.press('ArrowRight')
      await settled(ctx, ID)
      const k2 = await page.evaluate(keyFacts, SVG)
      await page.mouse.move(2, 2)
      await settled(ctx, ID)
      const k3 = await page.evaluate(keyFacts, SVG)
      await page.keyboard.press('ArrowLeft')
      await settled(ctx, ID)
      const next = (at + 1) % 12
      ctx.check(
        k0.key === `${g}:${at}` && k1.key === `${other}:${at}` && k2.key === `${other}:${next}` && k3.key === `${g}:${next}`,
        `the keyboard on ${k0.key}; hovering ${other}'s row head it is on ${k1.key} (${other}:${at}), → moves it to ${k2.key} (${other}:${next}), and the pointer gone it is on ${k3.key} (${g}:${next})`,
      )
      await page.evaluate(() => (document.activeElement instanceof HTMLElement || document.activeElement instanceof SVGElement ? document.activeElement.blur() : null))
    }

    // AV1 is asked for a graha a row head's hover draws only once it has stood 300 ms (IN-kakshya §14, `ASK_MS`): a sweep
    // over the other six row heads, well under 300 ms on each, sends no search; a rest of 600 ms on one sends exactly one.
    // At an instant no step asks (FROZEN + 41.5 d), so no answer is cached and every search would be a view request
    // (`__verify.viewRequests`, labelled `next point`). Green-up review 2 found the rule untested.
    {
      const heads = GRID_ROWS.filter((x) => x !== g)
      const head = (x) => page.locator(`${VIEW} table.avg tbody tr:nth-child(${GRID_ROWS.indexOf(x) + 1}) th button.avg-row`)
      await page.mouse.move(2, 2)
      await freezeAt(ctx, new Date(Date.parse(FROZEN) + 41.5 * 86400000).toISOString())
      await skyLanded(ctx)
      const centres = []
      for (const x of heads) {
        const b = await head(x).boundingBox()
        centres.push(b ? [b.x + b.width / 2, b.y + b.height / 2] : null)
      }
      const asked = (t) => page.evaluate((t0) => (window.__verify?.viewRequests ?? []).filter((r) => r.label === 'next point' && r.at >= t0).length, t)
      const t0 = await page.evaluate(() => performance.now())
      // the time each head held the pointer, from its move's return to the next move's (an upper bound on the page's own)
      const entered = []
      for (const c of centres.filter(Boolean)) {
        await page.mouse.move(c[0], c[1])
        entered.push(Date.now())
        await page.waitForTimeout(80)
      }
      await page.mouse.move(2, 2)
      entered.push(Date.now())
      const dwell = entered.slice(1).map((t, i) => t - entered[i])
      // the timers a sweep cancelled would have fired by now
      await page.waitForTimeout(500)
      const swept = await asked(t0)
      // a rest on the last head swept: its graha's search, once
      const rest = heads[heads.length - 1]
      const t1 = await page.evaluate(() => performance.now())
      await head(rest).hover()
      await page.waitForTimeout(600)
      for (let i = 0; i < 20 && (await asked(t1)) === 0; i++) await page.waitForTimeout(100)
      await page.waitForTimeout(300)
      const rested = await asked(t1)
      await page.mouse.move(2, 2)
      ctx.check(
        centres.every(Boolean) && swept === 0 && dwell.every((d) => d < 300) && rested === 1,
        `S10-AV1 (ASK_MS): a sweep over the row heads ${heads.join(' ')} (each held ${Math.min(...dwell)}–${Math.max(...dwell)} ms) sends ${swept} next-point searches; a rest of 600 ms on ${rest}'s sends ${rested}`,
      )
      await freezeAt(ctx, FROZEN)
      await skyLanded(ctx)
    }

    // G in place at 1440: a MORPH to the seven rings in the same card
    await ctx.setWindow(1440, 900)
    await key(ctx, 'g')
    const f1 = await page.evaluate(fieldFacts)
    ctx.check(
      f1.mode === 'Field' && !f1.opened && f1.rings.length === 7 && sized(f1, 1440) && f1.hits.length === 84,
      `G at 1440: Field in place, seven rings and 84 cells in the card beside the grid (${f1.mode}, opened ${f1.opened}, ${f1.rings.length} rings, ${f1.hits.length} cells, card ${f1.card.w} px, F ${f1.F})`,
    )
    ctx.check(f0.label === `Slot field, ${THE(g)}’s ring` && f1.label === 'Slot field, seven rings', `the drawing's name in Latin letters, the graha by its English name with its article: “${f0.label}” in Graha, “${f1.label}” in Field`)
    // the drawing is a grid (IN-kakshya §8): a row per ring, its cells in sign order, no flat buttons (layers review 1
    // found 84 flat role="button" cells in Field)
    {
      const field = await page.evaluate(gridFacts, SVG)
      await key(ctx, 'g')
      const graha = await page.evaluate(gridFacts, SVG)
      await key(ctx, 'g')
      ctx.check(
        gridIs(graha, [g]) && gridIs(field, RINGS),
        `the drawing a grid: Graha ${graha.role}, rows ${graha.rows.map(([r, cs]) => `${r} × ${cs.length}`).join(', ')}; Field ${field.role}, rows ${field.rows.map(([r, cs]) => `${r} × ${cs.length}`).join(', ')}; ${graha.loose + field.loose} cells outside a row, ${graha.buttons + field.buttons} role="button"`,
      )
    }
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
    await cardShot(ctx, 'kakshya-field-opened-1280')
    await key(ctx, 'Escape')
    const f3 = await page.evaluate(fieldFacts)
    await key(ctx, 'g')
    await key(ctx, 'g')
    const f4 = await page.evaluate(fieldFacts)
    ctx.check(f3.mode === 'Graha' && !f3.opened && sized(f3, 1280) && f4.mode === 'Graha' && !f4.opened, `Esc closes the opened card (${f3.mode}, ${f3.card.w} px beside the grid, F ${f3.F}), and G opens and closes it (${f4.mode})`)
    // Esc closes the opened card from its controls too (IN-kakshya §8; round 4 bound it on the drawing alone, and lane
    // review 1 found it never pressed there): from the Śodhana stepper and from the mode switch's checked option, the
    // selection kept, the keyboard on the control, the closing said
    {
      const seen = []
      let ok = true
      // the control the keyboard stays on: the stepper; the mode switch (its Field option, no longer the checked one
      // once the card closes)
      for (const [name, sel, on] of [
        ['the Śodhana stepper', `${CARD} button.kx-shod`, `${CARD} button.kx-shod`],
        ['the mode switch', `${CARD} [role="radiogroup"][aria-label="Slot field mode"] input:checked`, `${CARD} [role="radiogroup"][aria-label="Slot field mode"] input`],
      ]) {
        await key(ctx, 'g')
        await page.locator(`${SVG} rect.inst-hit[data-hit="${g}:${s}"]`).click()
        await page.mouse.move(2, 2)
        await settled(ctx, ID)
        const before = await page.evaluate(keyFacts, SVG)
        const opened = (await page.evaluate(fieldFacts)).opened
        await page.locator(sel).focus()
        await page.keyboard.press('Escape')
        await settled(ctx, ID)
        const live = `Graha: ${THE(g)}’s ring, the opened rings closed`
        const said = await liveSaid(ctx, before.live, live)
        const f = await page.evaluate(fieldFacts)
        const k = await page.evaluate(keyFacts, SVG)
        const kept = await page.evaluate((q) => document.activeElement?.matches(q) ?? false, on)
        const one = opened && f.mode === 'Graha' && !f.opened && before.selected.length > 0 && k.selected.join() === before.selected.filter((x) => x.startsWith(`${g}:`)).join() && kept && said === live
        ok &&= one
        seen.push(`${name}: ${opened ? 'opened' : 'not opened'}, then ${f.mode}${f.opened ? ' opened' : ''}, ${k.selected.length} of ${g}'s cells selected (${before.selected.length} before), the keyboard ${kept ? 'on it' : 'gone'}, “${said}”`)
      }
      ctx.check(ok, `Esc from the opened card's controls closes it at 1280: ${seen.join('; ')}`)
      await page.keyboard.press('Escape')
      await page.mouse.move(2, 2)
      await settled(ctx, ID)
    }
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
    // the caption's drawn words (IAST, tagged) and the title's (Latin letters, IN-kakshya §5 and §8: a title cannot tag
    // an IAST run; green-up review 1 found `Śodhana 1 of 2: after trikoṇa` there)
    const titled = { bav: 'Reductions: raw BAV, before the reductions', trikona: 'Reductions 1 of 2: after the trine reduction', ekadhipatya: 'Reductions 2 of 2: after the same-lord reduction' }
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
      // one word in every step (its width never moves, §5): the step in its name (not a toggle: no aria-pressed), its
      // data-step and its title
      // two reductions (BPHS's śodhana), raw BAV their input (IN-kakshya §5)
      const name = { rest: 'Śodhana, off: the numerals are the SAV', bav: 'Śodhana, raw BAV, before the reductions', trikona: 'Śodhana, step 1 of 2: ', ekadhipatya: 'Śodhana, step 2 of 2: ' }[step]
      const title = step === 'rest' ? 'Reductions: step the numerals through the focus graha’s raw BAV and its two reductions (D; ⇧D back)' : `${titled[step]} (D next; ⇧D back)`
      if (f.shod?.text !== 'Śodhana' || f.shod?.step !== step || !(step === 'rest' || step === 'bav' ? f.shod?.name === name : f.shod?.name.startsWith(name)) || f.shod?.title !== title) bad.push(`${press}: the stepper reads “${f.shod?.text}”, named “${f.shod?.name}”, step ${f.shod?.step}, titled “${f.shod?.title}”`)
      if (word !== null && !f.caption.some((l) => l.endsWith(`· ${word}`))) bad.push(`${press}: no caption names ${word} (${f.caption.join(' | ')})`)
      if (step === 'trikona') {
        const same = rowsOf.trikona.filter((v, i) => v === rowsOf.bav[i]).length
        if (f.same !== same) bad.push(`after trikoṇa ${f.same} numerals drawn unchanged, ${same} are`)
        await ctx.shot('kakshya-shodhana-trikona-1440', page.locator(CARD))
      }
    }
    ctx.check(bad.length === 0, `Śodhana by D and ⇧D: ${seen.join(', ')}; each step's numerals the engine's ${g} row and the grid's cells as drawn, the stepper's step in its name and the caption naming it${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)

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

    // R-Q: the mode, the step, the Field ring and the cursor's sign are the tab's: kept over a view switch, another tab's
    // field at rest (the cursor: the Tab stop's cell, its ring and sign, and the loupe's sign, the pointer away). The
    // step is raw BAV, where the loupe stands in the hub (under a reduction Śodhana's account takes its place, and
    // layers reviews 1 to 3 found the loupe's half reading null against null)
    await key(ctx, 'g')
    await key(ctx, 'd')
    await key(ctx, 'ArrowRight')
    await key(ctx, 'ArrowRight')
    // a ring other than the focus's (↓ inward, or ↑ from the innermost)
    const ring0 = (await page.evaluate(keyFacts, SVG)).tab?.split(':')[0]
    await key(ctx, ring0 === RINGS[RINGS.length - 1] ? 'ArrowUp' : 'ArrowDown')
    await page.mouse.move(2, 2)
    const cursor = async () => {
      const k = await page.evaluate(keyFacts, SVG)
      return k.tab !== null && k.loupe !== null ? `${k.tab} · ${k.loupe}` : `no cursor (${k.tab} · ${k.loupe})`
    }
    const x0 = await cursor()
    await ctx.openTab('Overview')
    await toAv(ctx, null)
    const kept = await page.evaluate(fieldFacts)
    const x1 = await cursor()
    await newChart(ctx, {
      name: POLAR,
      date: '21 jun 1995',
      time: '3:30 am',
      place: 'Tromsø',
      tz: 'Europe/Oslo',
    })
    // T-TRAD: a new tab's 5 opens Strength on Ṣaḍbala, as the pre-port build did (the field is one segment away)
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
    await page.keyboard.press('5')
    await page.waitForFunction(() => [...document.querySelectorAll('[role="radiogroup"][aria-label="Strength view"]')].some((g) => g.offsetParent !== null))
    const sub = await page.evaluate(() => [...document.querySelectorAll('[role="radiogroup"][aria-label="Strength view"]')].find((g) => g.offsetParent !== null)?.querySelector('label.on')?.textContent?.trim() ?? null)
    ctx.check(sub === 'Ṣaḍbala', `T-TRAD: a new tab's 5 opens Strength on its Ṣaḍbala segment (${sub}), the field one segment away`)
    await toAv(ctx, null)
    const other = await page.evaluate(fieldFacts)
    await toAv(ctx, ref)
    await page.mouse.move(2, 2)
    const back = await page.evaluate(fieldFacts)
    const x2 = await cursor()
    ctx.check(
      !x0.startsWith('no ') && !x0.startsWith(`${ring0}:`) && kept.mode === 'Field' && kept.shod?.step === 'bav' && x1 === x0 && other.mode === 'Graha' && other.shod?.step === 'rest' && back.mode === 'Field' && back.shod?.step === 'bav' && x2 === x0,
      `the mode, the Śodhana step, the Field ring and the cursor's sign (its cell, ring:sign · the loupe's sign) are the tab's: ${kept.mode} · ${kept.shod?.step} · ${x1} after a view switch (${x0} before), ${other.mode} · ${other.shod?.step} on another tab, ${back.mode} · ${back.shod?.step} · ${x2} back on this one`,
    )
    // the Strength view's segment: Ṣaḍbala and back (the Aṣṭakavarga view unmounts and mounts again: only the tab's bus
    // can give the state back, so the view must be given the tab's id)
    await ctx.openTab('Strength')
    await toAv(ctx, null)
    await page.mouse.move(2, 2)
    const segment = await page.evaluate(fieldFacts)
    const x3 = await cursor()
    ctx.check(segment.mode === 'Field' && segment.shod?.step === 'bav' && x3 === x0, `R-Q: the mode, the Śodhana step, the Field ring and the cursor's sign kept over the Strength segment's switch to Ṣaḍbala and back (${segment.mode} · ${segment.shod?.step} · ${x3}, ${x0} before; S16 passes the tab's idPrefix to the view, IN-kakshya §12)`)
    // a new focus graha forgets the ring set under the last: back on this graha, Field's keyboard ring is its own
    // (IN-kakshya §1)
    const away = GRID_ROWS.find((x) => x !== g)
    await focusGraha(ctx, away)
    const onAway = (await page.evaluate(keyFacts, SVG)).tab
    await focusGraha(ctx, g)
    const onBack = (await page.evaluate(keyFacts, SVG)).tab
    ctx.check(onAway?.startsWith(`${away}:`) && onBack?.startsWith(`${g}:`), `a new focus graha moves Field's ring to its own and forgets the last: ${away} focused, the Tab stop on ${onAway}; ${g} again, on ${onBack} (${x0.split(' · ')[0]} before)`)
    // R-Q with a focus graha other than the Sun, pressed and released (green-up review 1: the host kept that graha in its
    // own state, so the segment switch, which unmounts the view, brought the Sun back and cleared the tab's ring): the
    // focus graha (the grid's current row, the prastāra's graha), the Field ring set under it and the cursor's sign kept
    // over Ṣaḍbala and back
    const focusNow = () =>
      page.evaluate(
        ([v, rows]) => ({
          grid: rows[[...document.querySelectorAll(`${v} table.avg tbody tr`)].findIndex((tr) => tr.classList.contains('on'))] ?? null,
          pr: document.querySelector(`${v} section.av-pr table.pr`)?.getAttribute('aria-label')?.replace(/^Prastāra of ([^:]+):.*$/, '$1') ?? null,
        }),
        [VIEW, GRID_ROWS],
      )
    const fg = g === 'Mo' ? 'Ju' : 'Mo'
    await focusGraha(ctx, fg)
    const fgTab = (await page.evaluate(keyFacts, SVG)).tab
    await key(ctx, fg === RINGS[RINGS.length - 1] ? 'ArrowUp' : 'ArrowDown')
    await page.mouse.move(2, 2)
    const x5 = await cursor()
    const f5 = await focusNow()
    await ctx.openTab('Strength')
    await toAv(ctx, null)
    await page.mouse.move(2, 2)
    const x6 = await cursor()
    const f6 = await focusNow()
    const m6 = await page.evaluate(fieldFacts)
    ctx.check(
      fgTab?.startsWith(`${fg}:`) && !x5.startsWith('no ') && !x5.startsWith(`${fg}:`) && f5.grid === fg && m6.mode === 'Field' && x6 === x5 && f6.grid === fg && f6.pr === f5.pr,
      `R-Q with ${fg} the focus graha (pressed, then Esc): the focus graha, its Field ring and the cursor's sign kept over Ṣaḍbala and back: before ${f5.grid} (the prastāra of ${f5.pr}) · ${x5}, after ${f6.grid} (the prastāra of ${f6.pr}) · ${m6.mode} · ${x6} (the Tab stop on ${fgTab} when ${fg} was focused)`,
    )
    await focusGraha(ctx, g)
    await atRest(ctx)
  })

  await ctx.step('Kakṣyā Field: the keys one after another as a keyboard user presses them (no refocus) at 1440 and 1280, each change said', async () => {
    const bad = []
    const seen = []
    // a key, the change settled; where the key says something (`said`: the words, or their start), its words read once
    // they stand (the app's live region is debounced 250 ms and cleared a frame before it is set: state.tsx announce)
    const press = async (k, said = null) => {
      const before = (await page.evaluate(keyFacts, SVG)).live
      await page.keyboard.press(k)
      await settled(ctx, ID)
      if (said !== null)
        await page
          .waitForFunction(
            ([was, want]) => {
              const t = document.querySelector('.visually-hidden[aria-live="polite"][role="status"]')?.textContent?.trim() ?? ''
              return t !== was && t.startsWith(want)
            },
            [before, said],
            { timeout: 3000 },
          )
          .catch(() => null)
      return page.evaluate(keyFacts, SVG)
    }
    const parts = (k) => (k ? k.split(':') : [null, null])
    await toAv(ctx, ref)
    await atRest(ctx)
    const g0 = (await page.evaluate(fieldFacts)).rings[0].g
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await toAv(ctx, ref)
      await atRest(ctx)
      await page.mouse.move(2, 2)
      const g = (await page.evaluate(fieldFacts)).rings[0].g
      await page.locator(`${SVG} [tabindex="0"]`).first().focus()
      // → twelve times: sign by sign in sky order, Pi to Ar included; the keyboard's cell, the Tab stop and the loupe one
      let k = await page.evaluate(keyFacts, SVG)
      let wrapped = false
      for (let i = 0; i < 12; i++) {
        const was = Number(parts(k.key)[1])
        k = await press('ArrowRight')
        const [kg, ks] = parts(k.key)
        if (kg !== g || Number(ks) !== (was + 1) % 12 || k.tab !== k.key || k.loupe !== ks) bad.push(`${w} →: ${k.key} (tab ${k.tab}, loupe ${k.loupe}) after ${g}:${was}`)
        if (was === 11) wrapped = true
      }
      const s0 = Number(parts(k.key)[1])
      k = await press('ArrowLeft')
      if (k.key !== `${g}:${(s0 + 11) % 12}` || k.loupe !== String((s0 + 11) % 12)) bad.push(`${w} ←: ${k.key}, loupe ${k.loupe}`)
      if (!wrapped) bad.push(`${w}: → never went from Pi to Ar`)
      const s = Number(parts(k.key)[1])
      // Space selects the ring's graha (its 12 cells named selected)
      k = await press(' ')
      if (k.selected.length !== 12 || !k.selected.every((x) => x.startsWith(`${g}:`)) || k.key !== `${g}:${s}`) bad.push(`${w} Space: ${k.selected.length} cells selected (${k.selected[0]}), the keyboard on ${k.key}`)
      // G: Field, the keyboard on the focus ring's cell in the same sign, said
      const field = w === 1440 ? 'Field: seven rings' : 'Field: seven rings, opened across the row'
      k = await press('g', field)
      const f = await page.evaluate(fieldFacts)
      if (f.mode !== 'Field' || f.opened !== (w === 1280) || k.key !== `${g}:${s}` || k.live !== field) bad.push(`${w} G: ${f.mode}, opened ${f.opened}, the keyboard on ${k.key}, said “${k.live}”`)
      // ↑ out to Saturn's ring, one ring a press, then the end said; ↓ in to the Moon's, the same
      for (const [arrow, by, end, word] of [
        ['ArrowUp', -1, 'Sa', 'outermost'],
        ['ArrowDown', 1, 'Mo', 'innermost'],
      ]) {
        for (let guard = 0; guard < 8 && parts(k.key)[0] !== end; guard++) {
          const was = RINGS.indexOf(parts(k.key)[0])
          k = await press(arrow)
          if (k.key !== `${RINGS[was + by]}:${s}`) bad.push(`${w} ${arrow}: ${k.key} after ${RINGS[was]}:${s}`)
        }
        k = await press(arrow, `${THE_CAP(end)}’s ring is the ${word}`)
        if (k.key !== `${end}:${s}` || k.live !== `${THE_CAP(end)}’s ring is the ${word}`) bad.push(`${w} ${arrow} at ${end}: the keyboard on ${k.key}, said “${k.live}”`)
      }
      // Space in Field selects the Moon (the ring under the keyboard)
      k = await press(' ')
      if (k.selected.length !== 12 || !k.selected.every((x) => x.startsWith('Mo:'))) bad.push(`${w} Space in Field: ${k.selected.length} cells selected (${k.selected[0]})`)
      // D and ⇧D where Śodhana is offered (Field in place at 1440 and the opened card at 1280), each step said
      const offered = (await page.evaluate(fieldFacts)).shod !== null
      if (offered) {
        k = await press('d', 'Numerals: ')
        const d1 = await page.evaluate(fieldFacts)
        if (d1.shod?.step !== 'bav' || !k.live.startsWith('Numerals: ') || k.key === null) bad.push(`${w} D: step ${d1.shod?.step}, said “${k.live}”, the keyboard on ${k.key}`)
        k = await press('Shift+D', 'Numerals: ')
        const d0 = await page.evaluate(fieldFacts)
        if (d0.shod?.step !== 'rest' || !k.live.startsWith('Numerals: ') || k.key === null) bad.push(`${w} ⇧D: step ${d0.shod?.step}, said “${k.live}”, the keyboard on ${k.key}`)
      } else bad.push(`${w}: no Śodhana in Field`)
      // back to Graha: G at 1440, Esc at 1280 (the opened card closes), the keyboard on the focus ring's cell
      k = await press(w === 1440 ? 'g' : 'Escape', 'Graha: ')
      const back = await page.evaluate(fieldFacts)
      const focus = back.rings[0]?.g
      const said = w === 1440 ? `Graha: ${THE(focus)}’s ring` : `Graha: ${THE(focus)}’s ring, the opened rings closed`
      if (back.mode !== 'Graha' || back.opened || k.key !== `${focus}:${s}` || k.live !== said) bad.push(`${w} ${w === 1440 ? 'G' : 'Esc'}: ${back.mode}, opened ${back.opened}, the keyboard on ${k.key}, said “${k.live}”`)
      seen.push(`${w}: ${g} → ×12 to ${g}:${s0}, ← ${g}:${s}, Space, G, ↑/↓ ${RINGS.join(' ')}, Space on Mo, ${offered ? 'D ⇧D, ' : ''}${w === 1440 ? 'G' : 'Esc'} to Graha on ${focus}`)
      await page.keyboard.press('Escape')
      await page.mouse.move(2, 2)
    }
    // the focus graha as the step found it (Space on the Moon's ring made the Moon the focus)
    await ctx.setWindow(1440, 900)
    await toAv(ctx, ref)
    await atRest(ctx)
    await focusGraha(ctx, g0)
    ctx.check(bad.length === 0, `the keys one after another with no refocus, the keyboard on a cell throughout: ${seen.join('; ')}${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`)
  })

  // D29 (IN-kakshya §8): wave-3 review 2 found no step that pressed the keys with single-key shortcuts off, where the
  // peers' cards have one (Bhāveśa Web, Bhāva River)
  await ctx.step('Kakṣyā Field: D29: with single-key shortcuts off, G, D and ⇧D do nothing in the drawing or from the card’s controls; the arrows, Esc and the controls’ clicks still act; no title and not the spoken keys line names G or D', async () => {
    await ctx.setWindow(1440, 900)
    await toAv(ctx, ref)
    await atRest(ctx)
    const g0 = (await page.evaluate(fieldFacts)).rings[0].g
    await ctx.palette('single-key', 'Turn off single-key shortcuts')
    try {
      await settled(ctx, ID)
      const state = async () => {
        const f = await page.evaluate(fieldFacts)
        return `${f.mode}, Śodhana ${f.shod?.step ?? 'absent'}, Stamp ${f.stamp?.on ? 'on' : 'off'}`
      }
      const AT_REST = 'Graha, Śodhana rest, Stamp off'
      const bad = []
      // the gated keys say nothing either (review 1 of wave 4): every change of the live region's text while they are
      // pressed is recorded, a repeat of the words it holds included (state.tsx `announce` clears it a frame before it
      // sets it, 250 ms after the call), and read 450 ms after the last key
      const press = async (where, sel, keys) => {
        await page.locator(sel).first().focus()
        await page.evaluate(() => {
          const el = document.querySelector('.visually-hidden[aria-live="polite"][role="status"]')
          const seen = []
          const mo = new MutationObserver(() => seen.push(el?.textContent?.trim() ?? ''))
          if (el) mo.observe(el, { childList: true, characterData: true, subtree: true })
          window.__kxLive = { found: !!el, seen, stop: () => mo.disconnect() }
        })
        for (const k of keys) {
          await page.keyboard.press(k)
          await page.waitForTimeout(150)
        }
        await page.waitForTimeout(450)
        await settled(ctx, ID)
        const live = await page.evaluate(() => {
          const w = window.__kxLive
          w?.stop()
          delete window.__kxLive
          return w ? { found: w.found, seen: w.seen } : { found: false, seen: [] }
        })
        const now = await state()
        if (now !== AT_REST) bad.push(`${where}: ${keys.join(' ')} left it at ${now}`)
        if (!live.found || live.seen.length) bad.push(`${where}: ${keys.join(' ')} ${live.found ? `said “${live.seen.filter(Boolean).join('” | “')}”` : 'with no live region to read'}`)
        return `${now}, nothing said`
      }
      const said = []
      said.push(`the drawing: g G d ⇧D, ${await press('the drawing', `${SVG} [tabindex="0"]`, ['g', 'G', 'd', 'Shift+D'])}`)
      said.push(`the mode switch: g d ⇧D, ${await press('the mode switch', `${CARD} [role="radiogroup"][aria-label="Slot field mode"] input:checked`, ['g', 'd', 'Shift+D'])}`)
      said.push(`Śodhana: d ⇧D g, ${await press('Śodhana', `${CARD} button.kx-shod`, ['d', 'Shift+D', 'g'])}`)
      said.push(`Stamp: d g, ${await press('the Stamp', `${CARD} button.kx-stamp`, ['d', 'g'])}`)
      // the arrows still move the keyboard sign by sign
      await page.locator(`${SVG} [tabindex="0"]`).first().focus()
      const k0 = (await page.evaluate(keyFacts, SVG)).key
      await page.keyboard.press('ArrowRight')
      await settled(ctx, ID)
      const k1 = (await page.evaluate(keyFacts, SVG)).key
      const moved = !!k0 && !!k1 && k0.split(':')[0] === k1.split(':')[0] && Number(k1.split(':')[1]) === (Number(k0.split(':')[1]) + 1) % 12
      if (!moved) bad.push(`→ moved the keyboard from ${k0} to ${k1}`)
      // Space and Enter, never gated (the drawing's own keys), still select (review 1 of wave 4: only → was pressed): an
      // arrow along the rings previews the next graha's ring, Space selects that graha (its twelve cells named selected);
      // the next ring, Enter the same
      const selects = []
      for (const [k, name] of [
        [' ', 'Space'],
        ['Enter', 'Enter'],
      ]) {
        const at = (await page.evaluate(keyFacts, SVG)).key?.split(':')[0] ?? null
        await page.keyboard.press(RINGS.indexOf(at) < RINGS.length - 1 ? 'ArrowDown' : 'ArrowUp')
        await settled(ctx, ID)
        const want = (await page.evaluate(keyFacts, SVG)).key?.split(':')[0] ?? null
        await page.keyboard.press(k)
        await settled(ctx, ID)
        const kf = await page.evaluate(keyFacts, SVG)
        selects.push(`${name} on ${want}'s ring: ${kf.selected.length} cells selected (${kf.selected[0] ?? 'none'})`)
        if (!want || want === at || kf.selected.length !== 12 || !kf.selected.every((x) => x.startsWith(`${want}:`))) bad.push(`${name} from ${at} to ${want}: ${kf.selected.length} cells selected (${kf.selected.join(' ')})`)
      }
      // the titles and the spoken keys line name no G or D (Esc, never gated, stays)
      const titles = await page.evaluate((card) => [...document.querySelectorAll(`${card} [role="radiogroup"][aria-label="Slot field mode"] label, ${card} button.kx-shod, ${card} button.kx-stamp`)].map((e) => e.getAttribute('title') ?? ''), CARD)
      const keysLine = (await page.locator(`${CARD} .inst-spoken li`).allTextContents()).find((l) => l.startsWith('Keys: ')) ?? ''
      for (const t of [...titles, keysLine]) if (/\b[GD]\b/.test(t)) bad.push(`“${t}” names G or D`)
      // the controls' clicks still act, and Esc (never gated) ends the Stamp from its button
      await page.locator(`${CARD} button.kx-shod`).click()
      await settled(ctx, ID)
      const byClick = await state()
      await page.locator(`${CARD} button.kx-shod`).click({ modifiers: ['Shift'] })
      await settled(ctx, ID)
      await page.locator(`${CARD} button.kx-stamp`).click()
      await stampStep(ctx, 0)
      const stampTitle = (await page.locator(`${CARD} button.kx-stamp`).getAttribute('title')) ?? ''
      await page.keyboard.press('Escape')
      await stampStep(ctx, null)
      const ended = await state()
      if (byClick !== 'Graha, Śodhana bav, Stamp off' || ended !== AT_REST || !stampTitle.endsWith('(Esc ends)') || /\b[GD]\b/.test(stampTitle)) bad.push(`a click on Śodhana: ${byClick}; the Stamp's title “${stampTitle}”; Esc from it: ${ended}`)
      ctx.check(
        bad.length === 0,
        `D29: with single-key shortcuts off: ${said.join('; ')}; → ${k0} to ${k1}; ${selects.join('; ')}; the titles “${titles.join('” | “')}”; the keys line “${keysLine}”; a click on Śodhana ${byClick}, the Stamp by click titled “${stampTitle}”, Esc ${ended}${bad.length ? ` (${bad.join('; ')})` : ''}`,
      )
    } finally {
      await ctx.palette('single-key', 'Turn on single-key shortcuts')
      await atRest(ctx)
      // the focus graha as it was, the selection Space and Enter made cleared
      await focusGraha(ctx, g0)
    }
  })

  await ctx.step('Kakṣyā Field: an unknown birth time (R-K): the listed cells’ slots dotted (ruling C9), each value undetermined by its own engine key, no Lagna radial, Meṣa top; Śodhana offered; Houses marked', async () => {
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
    // ruling C9: a slot is open exactly where the engine lists its prastāra cell, `ashtakavarga.prastara.<g>.<c>.<s>`
    const cellKeys = u.indeterminate.filter((k) => /^ashtakavarga\.prastara\.\w\w\.\w\w\.\d+$/.test(k))
    const cellOpen = (g, c, s) => listed(`prastara.${g}.${c}.${s}`)
    const listedOn = (g) => (whole ? 96 : cellKeys.filter((k) => k.startsWith(`ashtakavarga.prastara.${g}.`)).length)
    // S10-AV6 T-STATE: the engine opens exactly the contributors whose sign the day moves, per contributor (not the
    // whole record): Chennai 1980-03-16 the Moon's (it leaves Kumbha that day) and the Lagna's; the instrument states'
    // reference chart with its time unknown (`unknownTime`, the unit test's) the Lagna's alone (layers review 3 found the
    // e2e asking only for some open slot). The contributor's key is the union of its cell keys, and a cell the day fixes
    // is not listed: the Sun's ring's Sagittarius slot from the Moon holds a point all day (Su←Mo gives houses 3, 6, 10
    // and 11; Sg is the 11th from Aq and the 10th from Pi)
    {
      const states = JSON.parse(readFileSync(join(ROOT, 'test', 'fixtures', 'instrument-states.json'), 'utf8'))
      const refUnknown = states.unknownTime.input
      const r = await engineAv(ctx, refUnknown)
      const refOpened = KAKSHYA.filter((c) => r.indeterminate.includes(`ashtakavarga.prastara.${c}`))
      const refWhole = r.indeterminate.includes('ashtakavarga') && !r.indeterminate.some((k) => k.startsWith('ashtakavarga.'))
      const union = KAKSHYA.filter((c) => cellKeys.some((k) => k.split('.')[3] === c))
      const perC = opened.map((c) => `${c} ${cellKeys.filter((k) => k.split('.')[3] === c).length} of 84`)
      ctx.check(
        !whole && opened.join() === 'Mo,As' && !refWhole && refOpened.join() === 'As' && union.join() === opened.join() && !cellOpen('Su', 'Mo', 8) && u.av.prastara.Su.Mo[8] === 1,
        `S10-AV6 T-STATE: the engine opens ${whole ? 'the whole record' : opened.join(' and ')} for ${UNKNOWN} (Mo and As), ${refWhole ? 'the whole record' : refOpened.join(' and ')} for ${refUnknown.name} (As); its cell keys per contributor ${perC.join(', ')}, their union ${union.join(' and ')}; Su.Mo.8 ${cellOpen('Su', 'Mo', 8) ? 'listed' : 'not listed'}, its bindu ${u.av.prastara.Su.Mo[8]} (a point all day); the drawing below opens exactly the cells it lists`,
      )
    }
    for (const fieldMode of [false, true]) {
      if (fieldMode) await key(ctx, 'g')
      const f = await page.evaluate(fieldFacts)
      const bad = []
      const said = []
      for (const r of f.rings) {
        const sure = Array.from({ length: 12 }, (_, s) => KAKSHYA.filter((c) => !cellOpen(r.g, c, s) && u.av.prastara[r.g][c][s] === 1).length).reduce((a, b) => a + b, 0)
        // with the strokes the ring's transit pin stands for (IN-kakshya §14: `…|p` a point, `…|o` an open stroke)
        const under = (kind) => f.pins.filter((p) => p.g === r.g).flatMap((p) => p.cover.filter((c) => c.endsWith(`|${kind}`))).length
        if (r.pieces + under('p') !== sure) bad.push(`${r.g} draws ${r.pieces} sure marks and its pin stands for ${under('p')}, ${sure} are sure`)
        const o = f.open.find((x) => x.g === r.g)
        if ((o?.pieces ?? 0) + under('o') !== listedOn(r.g)) bad.push(`${r.g} draws ${o?.pieces ?? 0} open strokes and its pin stands for ${under('o')}, for the engine's ${listedOn(r.g)} cell keys`)
        const slots = Array.from({ length: 96 }, (_, i) => (cellOpen(r.g, KAKSHYA[i % 8], Math.floor(i / 8)) ? 'o' : String(u.av.prastara[r.g][KAKSHYA[i % 8]][Math.floor(i / 8)]))).join('')
        if (r.slots !== slots) bad.push(`${r.g}'s data-slots differ from the engine's per cell (open where listed, the prastāra elsewhere)`)
        said.push(`${r.g} ${listedOn(r.g)} open`)
      }
      // each SAV numeral by its own key: the Varies rule where the engine lists it, the engine's figure elsewhere
      const shown = SIGNS.filter((s) => f.nums[s] !== undefined)
      if (JSON.stringify(f.vyAt) !== JSON.stringify(savVy) || JSON.stringify(shown) !== JSON.stringify(SIGNS.filter((s) => !savVy.includes(s)))) bad.push(`Varies rules on signs ${f.vyAt.join(' ')} (the engine lists ${savVy.join(' ')}), numerals on ${shown.join(' ')}`)
      for (const s of shown) if (f.nums[s] !== String(u.av.sav[s])) bad.push(`sign ${s} reads ${f.nums[s]}, the engine ${u.av.sav[s]}`)
      ctx.check(
        cellKeys.length > 0 && savVy.length > 0 && bad.length === 0 && f.rings.length === (fieldMode ? 7 : 1) && f.lagna.length === 0 && f.lgv.length === 1 && f.lgv[0] === String(u.lagna.sign) && f.caption[0] === 'Sky · Meṣa top' && f.shod?.text === 'Śodhana' && f.note === '',
        `unknown time, ${fieldMode ? 'Field' : 'Graha'}: the engine lists ${whole ? 'the whole record' : `${cellKeys.length} prastāra cells of ${opened.join(' and ')}`}; the slots of exactly those cells dotted and \`o\` in the ring's data (${said.join(', ')}), every other slot the prastāra's; ${f.vy} Varies rules for the SAV (${savVy.length} listed), no Lagna radial, the working Lagna's dotted bar on sign ${f.lgv.join(' ')}, “${f.caption[0]}”, ${f.shod ? `the stepper “${f.shod.text}”` : `“${f.note}”`}${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`,
      )
      // the transit pins against the engine under the unknown time (review 2: never run there): a pin in an open
      // contributor's slot `o`, `may hold a point`, drawn as the open chevron; Graha's drawn pin and Field's seven
      await skyLanded(ctx)
      const fu = await page.evaluate(fieldFacts)
      const uSky = await skyEngine(ctx, UNKNOWN, FROZEN, fu.rings[0].g)
      const uBad = await pinsAgainstEngine(ctx, u, uSky, fu, cellOpen)
      const unkPins = fu.pins.filter((p) => p.point === 'o')
      ctx.check(
        fu.pins.length === (fieldMode ? 7 : 1) && uBad.length === 0 && (fieldMode ? unkPins.length > 0 : true),
        `S10-GO4 under an unknown time, ${fieldMode ? 'Field' : 'Graha'} at ${FROZEN}: ${fu.pins.map((p) => `${p.g} ${SIGN_AB[p.sign]} ${p.lord} ${p.point}`).join(', ')} against the engine, ${unkPins.length} in an open slot drawn as the open chevron${uBad.length ? ` (${uBad.slice(0, 4).join('; ')})` : ''}`,
      )
      if (fieldMode) {
        await inkAcrossOpening(ctx, 'unknown time, Field at 1440', true)
        await ctx.shot('kakshya-unknown-pins-field-1440', page.locator(CARD))
      }
      if (!fieldMode) await eqCompanion(ctx, 'T-EQ under an unknown time (the SAV numerals or their Varies rules, the ring and the prastāra, an open slot and an undetermined cell alike, ruling C9)', readField, readTables)
      // the loupe's fan: the sure marks and, in the listed cells, the open strokes, against the engine
      await fanAgainstEngine(ctx, `unknown time, ${fieldMode ? 'Field' : 'Graha'} at 1440`, u, fieldMode ? RINGS : [f.rings[0].g], cellOpen)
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
      // the field, its tables and the Chart form alone (state coverage scans them with the inspector too)
      await noNoonValues(ctx, ID, [`${VIEW} ${CARD}`, `${VIEW} section.av-main`, `${VIEW} section.av-pr`, `${VIEW} section.av-form`])
      for (const [w, th] of [
        [1440, 'parchment-light'],
        [1280, 'parchment-dark'],
      ]) {
        await ctx.setWindow(w, 900)
        await ctx.setTheme(th)
        await settled(ctx, ID)
        await cardShot(ctx, `kakshya-unknown-${fieldMode ? 'field' : 'graha'}-${w}-${th}`)
        // the readout says `undetermined` in the shared Varies mark, the word over its dotted rule, between `Ar SAV` and
        // `Ju BAV` (§4); the fan stands where the hub still holds its band beside the word: at 1440 and in the opened
        // card, and at 1280 in place as the app's fonts allow (recorded, §13)
        const fan = await page.evaluate(fieldFacts)
        const x = await page.evaluate(unknownFacts)
        const rule = x?.rules.find((r) => r.ro === 'ro2')
        const worded =
          x?.lines.length === 3 && /SAV$/.test(x.lines[0]) && x.lines[1] === 'undetermined' && /(BAV|raw)$/.test(x.lines[2]) && !!rule && x.rules.length === 1 && Math.abs(rule.x1 - x.word.x0) < 0.5 && Math.abs(rule.x2 - x.word.x1) < 0.5 && rule.y > x.word.base
        const loupeCap = fan.caption.some((l) => /^loupe × \d$/.test(l))
        // SCOPE C11 (3): where the fan stands down, the readout's graha is titled with the cell and the slots' lords
        const SLOTS = 'The slots in order: Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, Lagna'
        const lordsSaid = x?.titles.filter((t) => t.endsWith(`. ${SLOTS}`)) ?? []
        ctx.check(
          worded && (fan.lords === 8) === loupeCap && (fan.lords === 8 || (w === 1280 && !fieldMode)) && lordsSaid.length === (fan.lords === 8 ? 0 : 1),
          `unknown time, ${fieldMode ? 'Field' : 'Graha'} at ${w} (F = ${fan.F}${fan.opened ? ', opened' : ''}): the readout ${x?.lines.map((l) => `“${l}”`).join(' / ')}, the word's rule ${rule ? `${rule.x1.toFixed(2)}–${rule.x2.toFixed(2)}` : 'absent'}; the loupe's fan ${fan.lords === 8 ? 'drawn' : 'stands down'} (${fan.lords} lords, ${loupeCap ? '' : 'no '}loupe ×)${lordsSaid.length ? `, the readout's graha titled “${lordsSaid[0]}”` : ''}`,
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
      // the rule line keeps its statement with Śodhana's tags added (§7: the step starts the form ladder again)
      const c = await page.evaluate(chromeFacts)
      if (!c.shown.startsWith('Rule · Kakṣyā 8 × 3°45′') || c.clipped > 0.5) bad.push(`${step}: the rule shows “${c.shown}” (clipped ${c.clipped} px)`)
      // without a trace, after ekādhipatya where the settings count the nodes (the default), the top-left rows end with
      // `nodes` and the shared Unverified Badge, titled with what is unverified, its outline 1 px of background at least
      // from the em box of the row above (CHIP_DROP; 1.89 px in the layout's); the line said in the spoken list; no Badge at the other steps or on the rule line (IN-kakshya
      // §6, §15; SCOPE C102; the fix after verify 2 found no Badge anywhere here)
      const tb = await page.evaluate(tlBadgeFacts)
      const nodesSaid = async () => (await page.locator(`${CARD} .inst-spoken li`).allTextContents()).includes('The north and south nodes count as occupants of a pair (unverified).')
      if (step === 'ekadhipatya') {
        // read at 1440 in the light theme, then at 1280 in the dark (S10's verify of the freeze pass: seen at 1440 light
        // alone); the layout's own test holds every size, this the app's drawing in both themes
        const nodesRow = async (at, top, rule) => {
          const said = await nodesSaid()
          const b = top[0]
          const gap = b?.chip && b.left ? b.chip.x0 - b.left.x1 : NaN
          const ok =
            top.length === 1 &&
            b.word === 'Unverified' &&
            b.row === 2 &&
            b.left?.text === 'nodes' &&
            b.left.cls === 'kx-cap' &&
            b.left.title === b.title &&
            /No published chart decides it \(unverified\)\..*the birth time is unknown/.test(b.title) &&
            gap > 0 &&
            gap < 6 &&
            !!b.above &&
            b.above.gap >= 1 &&
            rule.badges.length === 0 &&
            said
          if (!ok) bad.push(`ekādhipatya at ${at}: the top-left Badges ${JSON.stringify(top)}, the rule line's badges [${rule.badges.join('] [')}], the spoken line ${said ? 'said' : 'absent'}`)
          steps.push(`after ekādhipatya at ${at} the top-left row “${b?.left?.text} ${b?.word}”, the chip ${Number.isFinite(gap) ? gap.toFixed(2) : '?'} px after “${b?.left?.text}”, its outline ${b?.above?.gap ?? '?'} px under the em box of “${b?.above?.words ?? '?'}”, titled “${b?.title ?? ''}”, said`)
        }
        await nodesRow('1440 light', tb, c)
        await ctx.shot('kakshya-unknown-shodhana-nodes-1440', page.locator(CARD))
        await ctx.setWindow(1280, 900)
        await ctx.setTheme('parchment-dark')
        await settled(ctx, ID)
        await nodesRow('1280 dark', await page.evaluate(tlBadgeFacts), await page.evaluate(chromeFacts))
        await ctx.shot('kakshya-unknown-shodhana-nodes-1280-parchment-dark', page.locator(CARD))
        await ctx.setTheme('parchment-light')
        await ctx.setWindow(1440, 900)
        await settled(ctx, ID)
      } else if (tb.length || (await nodesSaid())) bad.push(`${step}: the top-left Badges ${JSON.stringify(tb)}, the nodes line ${(await nodesSaid()) ? 'said' : 'not said'}`)
      if (step === 'trikona') {
        await ctx.shot('kakshya-unknown-shodhana-trikona-1440', page.locator(CARD))
        // the keys' first cell, the transit's: its ring broken around the open chevron, never across its opening (§8)
        await ringAcrossOpening(ctx, `unknown time, Graha at 1440 after trikoṇa, ${g}'s pin open`)
        await inkAcrossOpening(ctx, `unknown time, Graha at 1440 after trikoṇa, ${g}'s pin open`)
      }
    }
    await key(ctx, 'd')
    ctx.check(bad.length === 0 && steps.length === 5, `Śodhana under an unknown time, ${g}: ${steps.join(', ')}; each listed value a Varies rule, every other the engine's; the rule's statement shown${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)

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

  await ctx.step('Kakṣyā Field: contrast: Increase Contrast (prefers-contrast: more) audited in Graha, Field and Śodhana; the High contrast themes read; Śodhana told by weight and the dotted marks kept', async () => {
    const audit = {
      away: () => ctx.openTab('Overview'),
      back: () => toAv(ctx, null),
      keys: ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'],
      // a cell's focus ring is its sector's outline (the kit's `hitOutlined`, IN-kakshya §8)
      ring: '.inst-hit-ring',
      noProbe: 'the field has no probe: its cells are its targets and the loupe follows the cursor (IN-kakshya §4, §8)',
    }
    const MODES = [
      ['Graha', []],
      ['Field', ['g']],
      ['Śodhana after trikoṇa', ['d', 'd']],
    ]
    const enter = async (name, keys) => {
      await toAv(ctx, name)
      await atRest(ctx)
      for (const k of keys) await key(ctx, k)
      await page.mouse.move(2, 2)
      await settled(ctx, ID)
    }
    // the marks whose meaning the contrast must keep (in the page): Śodhana's unchanged and changed numerals by weight
    // (--text-3 becomes --text-2 under more contrast, so the weight alone tells them), and the dotted marks' dashes
    const kept = () =>
      page.evaluate((svg) => {
        const el = document.querySelector(svg)
        const one = (sel, p) => {
          const m = el?.querySelector(sel)
          return m ? getComputedStyle(m)[p] : null
        }
        return { same: one('text.kx-same', 'fontWeight'), chg: one('text.kx-chg', 'fontWeight'), open: one('path.kx-rk-o', 'strokeDasharray'), vy: one('line.kx-vy', 'strokeDasharray'), lgv: one('line.kx-lgv', 'strokeDasharray') }
      }, SVG)
    // Śodhana on a graha whose trikoṇa row keeps some raw values and changes others, so both weights are drawn
    await toAv(ctx, ref)
    await atRest(ctx)
    const g0 = (await page.evaluate(fieldFacts)).rings[0].g
    const both = (x) => eng.av.trikona[x].some((v, i) => v === eng.av.bav[x][i]) && eng.av.trikona[x].some((v, i) => v !== eng.av.bav[x][i])
    const shodG = both(g0) ? g0 : GRID_ROWS.find(both)
    if (shodG !== g0) await focusGraha(ctx, shodG)
    const bad = []
    const seen = [`Śodhana on ${shodG}`]
    const weights = (where, k) => {
      if (k.same !== '400' || k.chg !== '600') bad.push(`${where}: unchanged numerals ${k.same}, changed ${k.chg}`)
    }
    const dotted = (where, k) => {
      for (const m of ['open', 'vy', 'lgv']) if (!k[m] || k[m] === 'none') bad.push(`${where}: ${m} drawn ${k[m]}`)
    }
    // Increase Contrast in the OS under the parchment themes: the kit's whole audit in each mode
    await page.emulateMedia({ contrast: 'more' })
    try {
      for (const [what, keys] of MODES) {
        await enter(ref, keys)
        await auditInstrument(ctx, ID, audit)
        await toAv(ctx, null)
        await settled(ctx, ID)
        if (keys.length === 2) weights(`more contrast, ${what}`, await kept())
        await ctx.shot(`kakshya-contrast-more-${keys.length === 2 ? 'shodhana' : what.toLowerCase()}-1440`, page.locator(CARD))
        console.log(`  note: T-AUDIT under prefers-contrast: more ran in ${what} (its checks are the kit's)`)
      }
      await enter(UNKNOWN, ['g'])
      dotted('more contrast, an unknown time in Field', await kept())
      await inkAcrossOpening(ctx, 'more contrast, an unknown time in Field at 1440')
      await ctx.shot('kakshya-contrast-more-unknown-field-1440', page.locator(CARD))
    } finally {
      await page.emulateMedia({ contrast: 'no-preference' })
    }
    // the High contrast themes: the scene's audit read in each mode, the weights and the dashes; at 1280 Śodhana in place
    // (the field there is F = 388, over HUB_F, so D steps it) and in the opened card (lane review 1 found the in-place
    // Śodhana at 1280 never read, on the premise that the field there was under HUB_F)
    for (const [theme, w] of [
      ['hc-light', 1440],
      ['hc-dark', 1280],
    ]) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(theme)
      for (const [what, keys] of MODES.flatMap(([m, k]) => (w === 1280 && k.length === 2 ? [[m, k], [`${m}, the opened card`, ['g', ...k]]] : [[m, k]]))) {
        await enter(ref, keys)
        const e = await registry(ctx, ID)
        const where = `${theme} at ${w}, ${what}`
        if (e.overlaps || e.clipped || e.crossings || e.small || e.problems.length) bad.push(`${where}: overlaps ${e.overlaps}, clipped ${e.clipped}, crossings ${e.crossings}, small ${e.small}${e.problems.length ? `, ${e.problems.slice(0, 2).join('; ')}` : ''}`)
        seen.push(`${where}: ${e.texts} texts, ${e.strokes} strokes`)
        const k = await kept()
        if (keys.includes('d')) weights(where, k)
        if (keys.includes('d')) await cardShot(ctx, `kakshya-contrast-${theme}-${w}-shodhana${keys.includes('g') ? '-opened' : ''}`)
      }
      await enter(UNKNOWN, ['g'])
      dotted(`${theme} at ${w}, an unknown time in Field`, await kept())
      await inkAcrossOpening(ctx, `${theme} at ${w}, an unknown time in Field`)
      await cardShot(ctx, `kakshya-contrast-${theme}-${w}-unknown-field`)
    }
    await ctx.setTheme('parchment-light')
    await ctx.setWindow(1440, 900)
    await enter(ref, [])
    if (shodG !== g0) await focusGraha(ctx, g0)
    ctx.check(bad.length === 0, `contrast: the scene clean, Śodhana's unchanged numerals 400 and changed 600, the open slots, Varies rules and working Lagna's bar dotted (${seen.join('; ')})${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`)
  })

  await ctx.step('Kakṣyā Field: T-AUDIT in Graha, Field and Śodhana, T-DIR, Copy as text, T-IDLE, T-PERF and the cold view switch', async () => {
    await toAv(ctx, ref)
    await atRest(ctx)
    const audit = {
      away: () => ctx.openTab('Overview'),
      back: () => toAv(ctx, null),
      keys: ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'],
      // a cell's focus ring is its sector's outline (the kit's `hitOutlined`, IN-kakshya §8)
      ring: '.inst-hit-ring',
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
      console.log(`  note: T-AUDIT ran in ${what} (its checks are the kit's)`)
    }
    await atRest(ctx)
    await tDir(ctx, ID, { show: () => toAv(ctx, null) })
    // Copy as text is the spoken list; the list says each sign's cells of every ring drawn: one in Graha, seven in Field
    // (T-EQ for the text form)
    const cellsPerSign = async () => {
      const lines = await page.locator(`${CARD} .inst-spoken li`).allTextContents()
      return lines.filter((l) => l.includes('’s BAV in ')).map((l) => Object.values(ENGLISH).filter((n) => l.includes(`${n}’s BAV in `)).length)
    }
    await copyEqualsSpoken(ctx, ID)
    await axCheck(ctx, 'Graha', false)
    const inGraha = await cellsPerSign()
    await key(ctx, 'g')
    await copyEqualsSpoken(ctx, ID)
    await axCheck(ctx, 'Field', true)
    const inField = await cellsPerSign()
    ctx.check(
      inGraha.length === 12 && inGraha.every((n) => n === 1) && inField.length === 12 && inField.every((n) => n === 7),
      `the spoken list and Copy as text say every drawn ring's cell in every sign: Graha ${inGraha.join(' ')}, Field ${inField.join(' ')} rings a sign`,
    )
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
    const measured = await perf(ctx, ID, {
      cold: () => segmentMount(ctx),
      focus,
      scrubKey: 'ArrowRight',
    })
    ctx.check(
      !!measured && [1440, 1280].every((w) => measured[w].nodes <= NODES),
      `${ID}: the drawing's nodes in Graha ${measured ? [1440, 1280].map((w) => `${measured[w].nodes} at ${w}`).join(', ') : 'not read'} (≤ ${NODES}, INSTRUMENTS-PORT §6.2 S10)`,
    )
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
    // T-PERF in Field: a scrub of 120 → presses over the seven rings, in place at 1440 and in the opened card at 1280 (the
    // p95 of its frames, the median of 3 runs), and the drawing's nodes there
    for (const w of [1440, 1280]) {
      await ctx.setWindow(w, 900)
      await toAv(ctx, null)
      await atRest(ctx)
      await key(ctx, 'g')
      const runs = []
      const counts = []
      for (let run = 0; run < 3; run++) {
        await focus(page)
        const count0 = (await registry(ctx, ID)).frameCount
        for (let i = 0; i < 120; i++) await page.keyboard.press('ArrowRight')
        const { n, sample } = framesSince(await registry(ctx, ID), count0)
        counts.push(n)
        if (sample && sample.length) runs.push(p95(sample))
      }
      await settled(ctx, ID)
      const e = await registry(ctx, ID)
      const med = runs.length === 3 ? [...runs].sort((a, b) => a - b)[1] : null
      ctx.check(med !== null && med <= PERF_BUDGET.frameMs, `${ID}: a Field scrub frame at ${w}${w === 1280 ? ' (the opened card)' : ''}, the p95 of 120 presses (the median of 3 runs): ${med === null ? 'not read' : `${med.toFixed(2)} ms`} (≤ ${PERF_BUDGET.frameMs}; ${counts.join(', ')} frames)`)
      ctx.check(e.nodes > 0 && e.nodes <= NODES, `${ID}: the drawing's nodes in Field at ${w}: ${e.nodes} (≤ ${NODES})`)
      await key(ctx, 'g')
    }
    await ctx.setWindow(1440, 900)
    await settled(ctx, ID)
    // R-R's cold switch (SCOPE C59; INSTRUMENTS-PORT §6, Cold view switch, and §6.2): key 5 from the Overview of a tab
    // where Strength has not yet been shown, Aṣṭakavarga as Strength's segment. Each run's tab is the chart's opened
    // afresh on the Overview with Strength's segment preset (the kit's `freshTab` with `subs`, S16's switch on Gati), so
    // the press mounts the Strength view, its segment control and panels, and the field in it (a switch by 5 to a
    // visited Strength only shows the kept mount again: TabContent's Activity); the kit empties the request cache with
    // the prefetcher paused, so GO4's bucket, the chart at the instant and AV1's answer are asked afresh. The `transits`
    // marker (the pins, the loupe's default sign) lands within 200 ms of the view's first request and the `next point`
    // row within 350 ms (IN-kakshya §14); anything else pending at the paint, in the card or the grid beside it, fails.
    // Review 2 of wave 4 found the segment's radio pressed in a Strength view already shown, which left its mount out
    await viewSwitch(ctx, ID, {
      cold: () => freshTab(ctx, ref, { section: 'overview', subs: { strength: 'ashtakavarga' } }),
      // the load on engine host B: the kit sends the requests it is given (lib `hostBLoad`) and holds host B busy at
      // the press
      busyHostB: () => hostBLoad(ctx, ref),
      press: () => page.keyboard.press('5'),
      exceptions: { transits: 200, 'next point': 350 },
      companion: `${VIEW} section.av-main`,
    })
    await toAv(ctx, null)
    await skyLanded(ctx)
  })

  // Layers review 3 (IN-kakshya §14): under topocentric positions the place moves the Moon, so the pins and the
  // bottom-left row are reckoned where the Transits view's gocara table is (its home place, else the birthplace, at the
  // floored minute) and read as its rows do. Topocentric positions and a home place far from the birthplace (New York)
  // are set as a user sets them, in Settings, and put back there.
  await ctx.step('Kakṣyā Field: topocentric positions with a home place: the pins and the bottom-left row read as the Transits view’s gocara rows (layers review 3)', async () => {
    const HOME = 'New York'
    const sections = () => page.getByRole('tablist', { name: 'Settings section' })
    const stored = () =>
      page.evaluate(async () => {
        const s = (await window.jyotish.getSettings()).value
        return { topo: s.calc.core.positions.topocentric, home: s.display.home.place }
      })
    const until = async (ok) => {
      let s = await stored()
      for (let t = 0; t < 50 && !ok(s); t += 1) {
        await page.waitForTimeout(100)
        s = await stored()
      }
      return s
    }
    const setTopo = async (on) => {
      await ctx.openSettings()
      const find = page.getByRole('searchbox', { name: 'Find a setting' })
      await find.fill('topocentric')
      const row = page.locator('.view-settings .st-row[data-key$="core.positions.topocentric"]').filter({ visible: true }).first()
      await row.waitFor({ timeout: 10_000 })
      await row.locator('.st-switch input[type="checkbox"]').setChecked(on)
      await find.fill('')
      return until((s) => s.topo === on)
    }
    await toAv(ctx, ref)
    await atRest(ctx)
    const g0 = (await page.evaluate(fieldFacts)).rings[0].g
    const was = await stored()
    const wasMode = await modeNow(ctx)
    ctx.check(was.topo === false && was.home === null, `the run begins geocentric with no home place (topocentric ${was.topo}; home ${was.home?.name ?? 'none'})`)
    try {
      await ctx.setWindow(1440, 900)
      await ctx.setMode('English')
      await setTopo(true)
      await sections().getByRole('tab', { name: 'Home place' }).click()
      const field = page.locator('#settings-home-input')
      await field.click()
      await field.pressSequentially(HOME, { delay: 30 })
      const opt = page.locator('#settings-home-list [role="option"]').filter({ hasText: HOME }).first()
      await opt.waitFor()
      await opt.click()
      // the gazetteer's name for it (`New York City`)
      const set = await until((s) => s.topo === true && !!s.home?.name.startsWith(HOME))
      ctx.check(set.topo === true && !!set.home?.name.startsWith(HOME), `Settings: topocentric positions on, the home place ${set.home?.name ?? 'none'} (${set.home?.lat}, ${set.home?.lon})`)
      await ctx.toWorkspace()
      // the field: Field's seven pins against the engine at the home place, then the Moon's bottom-left row in Graha
      const eng2 = await engineAv(ctx, ref)
      await toAv(ctx, ref)
      await atRest(ctx)
      await focusGraha(ctx, 'Mo')
      await skyLanded(ctx)
      const graha = await page.evaluate(fieldFacts)
      // Graha's sky frame, for where the dashed pin would stand beside the Moon's own (the next point's check below)
      const grahaSky = (await registry(ctx, ID)).frameDefs.sky
      // the bottom-right row's titles (its countdown's exact time; no birthplace)
      const brTitles = await page.evaluate((v) => [...(document.querySelector(v)?.querySelectorAll('text[data-foot="br"] title') ?? [])].map((t) => t.textContent ?? ''), SVG)
      await key(ctx, 'g')
      await skyLanded(ctx)
      const fieldF = await page.evaluate(fieldFacts)
      await key(ctx, 'g')
      const atHome = await skyEngine(ctx, ref, FROZEN, 'Mo', set.home)
      const atBirth = await skyEngine(ctx, ref, FROZEN, 'Mo')
      const bad = await pinsAgainstEngine(ctx, eng2, atHome, fieldF)
      const moved = Math.abs(((atHome.lon.Mo - atBirth.lon.Mo + 540) % 360) - 180)
      ctx.check(fieldF.pins.length === 7 && bad.length === 0 && moved > 0.01, `topocentric, Field at ${FROZEN}: the seven pins at the home place's longitudes (${fieldF.pins.map((p) => `${p.g} ${p.lon}°`).join(', ')}), each against the engine there${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}; the Moon ${moved.toFixed(3)}° from where the birthplace sees it`)
      // the Transits view's gocara rows at the same instant, at its own place (the home place: nothing picked)
      await ctx.openTab('Transits')
      const panel = ctx.panel()
      const placeField = panel.locator('.tr-place input[role="combobox"]')
      await placeField.waitFor()
      if (!(await placeField.inputValue()).startsWith(HOME)) await panel.locator('.tr-place .linkbtn', { hasText: /^Use home place/ }).click()
      const LORD = { ...Object.fromEntries(Object.entries(ENGLISH).map(([k, v]) => [v, k])), 'the Lagna': 'As' }
      const readRows = () =>
        page.evaluate(() => {
          const t = [...document.querySelectorAll('.tab-panel:not([style*="none"]) .view-transits table.gt')].find((x) => x.getClientRects().length > 0)
          const out = {}
          for (const tr of t?.querySelectorAll('tbody tr[data-body]') ?? []) {
            const k = tr.querySelector('span[title^="Kakṣyā "]')?.getAttribute('title') ?? ''
            const m = k.match(/^Kakṣyā (\d) of 8 \(.*\), lord (.+?)(?:: gave (a|no) point)?$/)
            out[tr.getAttribute('data-body')] = { sab: tr.querySelector('td.n .sab')?.textContent.trim() ?? null, index: m ? Number(m[1]) - 1 : null, lord: m?.[2] ?? null, point: m?.[3] ?? null, place: document.querySelector('.tab-panel:not([style*="none"]) .view-transits .tr-place input')?.value ?? '' }
          }
          return out
        })
      const differs = (rows) =>
        fieldF.pins
          .map((p) => [p, rows[p.g]])
          .filter(([p, r]) => !r || r.sab !== SIGN_AB[p.sign] || r.index !== p.index || LORD[r.lord] !== p.lord || (r.point === 'a' ? '1' : '0') !== p.point)
          .map(([p, r]) => `${p.g}: the pin ${SIGN_AB[p.sign]} ${p.index + 1} ${p.lord} ${p.point}, the row ${r ? `${r.sab} ${(r.index ?? -1) + 1} ${r.lord} ${r.point}` : 'absent'}`)
      // the table keeps its rows while the new place computes (stale-while-revalidate): read until it holds, within 10 s
      const t0 = Date.now()
      let rows = await readRows()
      while ((differs(rows).length || !rows.Mo?.place.startsWith(HOME)) && Date.now() - t0 < 10_000) {
        await page.waitForTimeout(200)
        rows = await readRows()
      }
      const off = differs(rows)
      ctx.check(off.length === 0 && !!rows.Mo?.place.startsWith(HOME), `topocentric at the home place (the Transits view's place “${rows.Mo?.place}”): every pin's sign, kakṣyā, lord and point are its gocara row's${off.length ? ` (${off.join('; ')})` : ''}; read ${Date.now() - t0} ms after the view opened`)
      const mo = rows.Mo
      const bl0 = mo ? `Mo in ${mo.sab} · kakṣyā of ${LORD[mo.lord]} · ${mo.point === 'a' ? 'point' : 'no point'}` : null
      ctx.check(graha.foot.bl0 === bl0, `topocentric, Graha on the Moon: the bottom-left row “${graha.foot.bl0}” is the gocara table's Moon row (“${bl0}”)`)
      // AV1 observed from the pins' place (IR-AV §2.2; IN-kakshya §14): the Moon's next point is the engine's answer
      // from the home place, its date, its kakṣyā and its dashed pin, and its row carries no birthplace title (the wave-3
      // request; until AV1 took an observer, the row was reckoned at the birthplace and titled so)
      const brOf = (nx) => (nx ? `${graha.pins[0]?.sign === nx.sign && graha.pins[0]?.index === nx.slot ? 're-enters' : 'enters'} the kakṣyā of ${nx.lord} in ${SIGN_AB[nx.sign]}${nx.motion === 'retrograde' ? ' · from its end' : ''}` : null)
      const nxH = atHome.next?.next ?? null
      const nxB = atBirth.next?.next ?? null
      const nxWhere = (nx, day) => (nx ? `${SIGN_AB[nx.sign]} kakṣyā ${nx.slot + 1} (${nx.lord}) at JD ${nx.jdUt.toFixed(4)}${day ? `, ${day}` : ''}` : 'none')
      // the one drawn fact that tells the two observers apart (review 1 of wave 4: here their day, slot and lord agree):
      // the countdown from the frozen instant, its row (formatCountdown's clock form under 24 h, truncated) and its exact
      // title, each as the engine's answer from the home place gives it and not as the birthplace's does
      const JD0 = Date.parse(FROZEN) / 86400000 + 2440587.5
      const pad2 = (v) => String(v).padStart(2, '0')
      const secsTo = (nx) => (nx ? Math.floor((nx.jdUt - JD0 + 1e-6) * 86400) : null)
      const clockOf = (S) => (S >= 3600 ? `${Math.floor(S / 3600)}h ${pad2(Math.floor((S % 3600) / 60))}m` : S >= 60 ? `${Math.floor(S / 60)}m` : '<1m')
      const exactOf = (S) => `${Math.floor(S / 86400)}d ${Math.floor((S % 86400) / 3600)}h ${pad2(Math.floor((S % 3600) / 60))}m ${pad2(S % 60)}s from now`
      const sH = secsTo(nxH)
      const sB = secsTo(nxB)
      const rowOf = (S, day) => `Mo next point ${day} · in ${clockOf(S)}`
      const exactT = brTitles.find((t) => /^\d+d \d+h \d\dm \d\ds from now$/.test(t)) ?? null
      const drawnS = exactT ? (([, d, h, m, x]) => 86400 * Number(d) + 3600 * Number(h) + 60 * Number(m) + Number(x))(/^(\d+)d (\d+)h (\d\d)m (\d\d)s/.exec(exactT)) : null
      // the dashed pin as the geocentric check holds it: one at the entry's slot, none where the Moon re-enters its own
      // slot or the pin would stand beside its own (review 1 of wave 4: `every` passed with none drawn)
      const sameH = !!nxH && graha.pins[0]?.sign === nxH.sign && graha.pins[0]?.index === nxH.slot
      const besideH = !!nxH && !sameH && !!graha.pins[0] && nxBesidePin(grahaSky, graha.pins[0], 30 * nxH.sign + 3.75 * nxH.slot + 1.875)
      const nxWantH = !nxH || sameH || besideH ? 0 : 1
      const nxOk =
        !!nxH &&
        !!nxB &&
        sH < 86400 &&
        atHome.day !== null &&
        graha.foot.br0 === rowOf(sH, atHome.day) &&
        exactT === exactOf(sH) &&
        drawnS !== null &&
        Math.abs(drawnS - sH) <= 1 &&
        Math.abs(drawnS - sB) > 60 &&
        graha.foot.br1 === brOf(nxH) &&
        graha.nx.length === nxWantH &&
        graha.nx.every((q) => q.g === 'Mo' && q.sign === nxH.sign && q.index === nxH.slot && q.lord === nxH.lord) &&
        !brTitles.some((t) => /birthplace/.test(t))
      ctx.check(
        nxOk,
        `topocentric, Graha on the Moon: the next point “${graha.foot.br0}” over “${graha.foot.br1}”, titled “${exactT}”, is AV1's observed from the home place (${nxWhere(nxH, atHome.day)}: “${sH === null ? '?' : rowOf(sH, atHome.day)}”, “${sH === null ? '?' : exactOf(sH)}”; “${brOf(nxH)}”), ${graha.nx.length} dashed pin${graha.nx.length === 1 ? '' : 's'} (${nxWantH}); from the birthplace it is ${nxWhere(nxB, atBirth.day)} (“${sB === null ? '?' : exactOf(sB)}”${nxH && nxB ? `, ${(Math.abs(nxH.jdUt - nxB.jdUt) * 24).toFixed(2)} h apart` : ''}), the drawn countdown ${drawnS === null || sB === null ? '?' : `${Math.abs(drawnS - sB)} s`} from it; the row's titles: ${brTitles.length ? brTitles.map((t) => `“${t}”`).join(', ') : 'none'}`,
      )
    } finally {
      await ctx.openSettings()
      await sections().getByRole('tab', { name: 'Home place' }).click()
      const clear = page.getByRole('button', { name: 'Clear the home place' })
      if (await clear.count()) await clear.click()
      const back = await setTopo(was.topo)
      const after = await until((s) => s.topo === was.topo && (s.home?.name ?? null) === (was.home?.name ?? null))
      ctx.check(back.topo === was.topo && (after.home?.name ?? null) === (was.home?.name ?? null), `Settings put back: topocentric ${after.topo}, home place ${after.home?.name ?? 'none'}`)
      await ctx.toWorkspace()
      await ctx.openTab('Overview')
      await ctx.setMode(wasMode)
      await toAv(ctx, ref)
      await atRest(ctx)
      await focusGraha(ctx, g0)
      await skyLanded(ctx)
    }
  })

  await ctx.step('Kakṣyā Field: state coverage (Graha, Field, Śodhana and the Stamp under the second chart, Devanagari labels, an unknown time, a polar place, reduced motion; each held to T-EQ)', async () => {
    await toAv(ctx, ref)
    const was = await modeNow(ctx)
    // the chart the tab shows under the state (T-EQ reads the engine for it)
    let current = ref
    // whether the row's mode is the Stamp (its noon scan enters it again: `focus` below)
    let stampRow = false
    /** The Stamp at its 21st step from rest: the mode's entry, and its entry again before the noon scan. */
    const toStamp21 = async () => {
      await toAv(ctx, null)
      await atRest(ctx)
      await page.locator(`${CARD} button.kx-stamp`).click()
      await stampStep(ctx, 0)
      for (let i = 1; i <= 20; i++) await key(ctx, 'd')
      await stampStep(ctx, 20)
    }
    // each mode entered, then its drawing's nodes at both widths against the field's own budget (the kit's perf holds the
    // kit's 2,500)
    const enter = (what, keys) => async () => {
      stampRow = false
      await toAv(ctx, null)
      await atRest(ctx)
      for (const k of keys) await key(ctx, k)
      if (what === 'Śodhana, after trikoṇa') {
        const f = await page.evaluate(fieldFacts)
        ctx.check(f.shod?.step === 'trikona', `Śodhana after trikoṇa entered (${f.shod?.step})`)
      }
      const nodes = []
      for (const w of [1440, 1280]) {
        await ctx.setWindow(w, 900)
        await settled(ctx, ID)
        nodes.push([w, (await registry(ctx, ID)).nodes])
      }
      await ctx.setWindow(1440, 900)
      await settled(ctx, ID)
      ctx.check(nodes.every(([, n]) => n > 0 && n <= NODES), `${ID}: ${what}: the drawing's nodes ${nodes.map(([w, n]) => `${n} at ${w}`).join(', ')} (≤ ${NODES})`)
    }
    await stateCoverage(ctx, ID, {
      modes: {
        Graha: enter('Graha', []),
        Field: enter('Field', ['g']),
        'Śodhana, after trikoṇa': enter('Śodhana, after trikoṇa', ['d', 'd']),
        // the Stamp at its 21st step, the Moon's drop (review 2: no Stamp mode was covered); its step is the card's own
        // (§16), so the audit's switch away and back keeps it, while perf's cold mounts end it (each a new mount, at
        // rest): perf's figures in this row are the field's cold mount, and the noon scan after them enters the Stamp
        // again (`focus` below)
        'Stamp, step 21': async () => {
          stampRow = true
          await toStamp21()
          const nodes = []
          for (const w of [1440, 1280]) {
            await ctx.setWindow(w, 900)
            await settled(ctx, ID)
            const f = await page.evaluate(fieldFacts)
            nodes.push([w, (await registry(ctx, ID)).nodes, f.stamp?.step])
          }
          await ctx.setWindow(1440, 900)
          await settled(ctx, ID)
          ctx.check(nodes.every(([, n, at]) => n > 0 && n <= NODES && at === '21'), `${ID}: the Stamp at step 21: the drawing's nodes ${nodes.map(([w, n, at]) => `${n} at ${w} (step ${at})`).join(', ')} (≤ ${NODES})`)
          // under the unknown time step 21 is the Moon's drop on Chennai 1980, whose sign the day moves: its ring is never
          // turned and washes no cell, so no washed cell stands over a sign its strokes do not fall into (§16; green-up
          // review 2 found it washed at Meṣa-based signs, the strokes elsewhere, and no shot of it)
          const f = await page.evaluate(fieldFacts)
          if (/ sign varies$/.test(f.hub.stamp1 ?? '')) {
            const drops = f.drop.filter((x) => x.c === 'Mo')
            const signs = drops.flatMap((x) => x.signs.map((s) => `${SIGN_AB[s]}${x.cls.startsWith('kx-rk-o') ? ' (open)' : ''}`))
            // wave-3 review 2: its numerals 1–12 stood on, house 1 over Meṣa, as if its houses counted from Aries; never
            // turned, it numbers no house, its houses said in the `varies` title
            const focus = f.rings[0]?.g
            const ue = await engineAv(ctx, UNKNOWN)
            const houses = ue?.av.bavOffsets?.table?.[focus]?.Mo ?? []
            // its signs over the day, the engine's (UT-5 `moonSigns`, in time order), named in the title (Port-C wave 4)
            const moSigns = ue?.moonSigns ?? []
            const said = `The birth time is unknown: the Moon’s sign changes over the birth day (${moSigns.map((x) => SIGN_EN[x]).join(', then ')}), so the signs of its houses ${houses.slice(0, -1).join(', ')} and ${houses.at(-1)}, which give ${THE(focus)} a point, change with it, and its slots stay open where that changes the point.`
            ctx.check(
              f.pat.length === 12 && f.pat.every((p) => !p.on && p.open) && drops.length > 0 && f.patNums.length === 0 && houses.length > 0 && moSigns.length > 1 && f.stampTitles.includes(said),
              `S10-AV3 under an unknown time, the Moon's drop (step 21): its ring unturned, ${f.pat.filter((p) => p.on).length} of ${f.pat.length} cells washed, ${f.pat.filter((p) => p.open).length} dotted, ${f.patNums.length} house numerals; “${f.hub.stamp1}”, titled “${f.stampTitles.join(' | ')}”; strokes into ${signs.join(', ')}`,
            )
            await ctx.shot('kakshya-stamp-drop-unknown-1440', page.locator(CARD))
          }
        },
      },
      states: {
        'second chart': async () => {
          current = await secondChartTab(ctx)
          await toAv(ctx, null)
          return async () => {
            current = ref
            await toAv(ctx, ref)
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
          await toAv(ctx, UNKNOWN)
          return async () => {
            current = ref
            await toAv(ctx, ref)
          }
        },
        'polar place': async () => {
          current = POLAR
          await toAv(ctx, POLAR)
          return async () => {
            current = ref
            await toAv(ctx, ref)
          }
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
        ring: '.inst-hit-ring',
        noProbe: 'the field has no probe: its cells are its targets and the loupe follows the cursor (IN-kakshya §4, §8)',
      },
      perf: { cold: () => segmentMount(ctx) },
      noonScopes: [`${VIEW} ${CARD}`, `${VIEW} section.av-main`, `${VIEW} section.av-pr`, `${VIEW} section.av-form`, 'aside.inspector'],
      // T-EQ's companion (§10): the grid, whose SAV row and current row the numerals are, and which the noon scan reads
      companion: `${VIEW} section.av-main`,
      // the inspector at a focus for the noon scan: Enter in the drawing selects the ring under the keyboard, the focus
      // graha's in every mode entered here (the audit's ↓ and ↑ bring Field's cursor back to it), and never clears (§8).
      // In the Stamp's rows the scan reads the Stamp at step 21, the Moon's drop under the unknown time: perf's cold
      // mounts, just before the scan, end it, so it is entered again, and the check names the step the scan starts on
      // (review 2 of wave 4 found the Stamp's rows scanning Graha at rest)
      focus: async () => {
        if (!stampRow) return key(ctx, 'Enter')
        const was = (await page.evaluate(fieldFacts)).stamp?.step ?? 'none'
        if (was !== '21') await toStamp21()
        await key(ctx, 'Enter')
        const f = await page.evaluate(fieldFacts)
        ctx.check(f.stamp?.step === '21' && f.mode === 'Graha', `${ID}: the Stamp's noon scan starts on the Stamp at step 21 (${was === '21' ? 'kept' : `entered again: the cold mount before it left the Stamp at ${was}`}; at step ${f.stamp?.step ?? 'none'}, ${f.mode}, “${f.hub.stamp1 ?? ''}”)`)
      },
      eq: (mode, state) => stateEq(ctx, mode, state, current),
    })
    await toAv(ctx, ref)
    await atRest(ctx)
    await devStrings(ctx, ID)
    // a chart tab activates in a transition (AppShell's activate): the step ends once the tab it began on is selected,
    // so the next step reads its own start from the tab strip, not the tab this one left last
    const back = { name: startedOn ?? '', exact: true }
    await tabs.getByRole('tab', back).click()
    await tabs.getByRole('tab', { ...back, selected: true }).waitFor()
  })
}
