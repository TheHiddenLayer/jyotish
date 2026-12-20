/**
 * T1-09 Yoga Figures, the rings phase (S13; docs/spec/redesign/IN-yoga.md; INSTRUMENTS-PORT §6.5): the figure card in
 * column 2 of the Yogas view under the `Yoga detail` segment, on charts made through the intake sheet (the reference
 * Chennai chart, the same date with the time unknown, the Tromsø chart). T-TRAD, its collapse clause included; every
 * yoga's first condition row; T-COUNT against the engine for every yoga of the list; the chart standing still across
 * yogas; the chart's verify() clean in North, South and East; T-LINK with the conditions card; the rule line (S13-A3);
 * the captions at 1390 and 1394 px (S13-A2); the card's foot (S13-A1); the unknown time in three styles; the selected
 * yoga kept per tab; then the audits, Copy as text, T-IDLE, T-PERF, the cold view switch and state coverage. The kit's `auditInstrument` and `stateCoverage` read `svg.inst-svg` and a focus outline on the focused
 * element; the figure's drawing is ChartView's `svg.chart-svg`, its focus ring the `.kring` polygon, so this step runs
 * the same passes with the figure's selectors (`auditFigure`, and the state-coverage step's own loop; IN-yoga §11, §12 IK).
 */
import { AUDIT_DPRS, AUDIT_WIDTHS, COVERED_STATES, KIT_CHROME, LAYOUT_WAIT_MS, PERF_BUDGET, PERF_WIDTHS, REDUCED_HEIGHTS, THEMES, copyEqualsSpoken, devStrings, firstDifference, framesSince, freshTab, hostBLoad, idle, noNoonValues, p95, pageTextProblems, perf, registry, settled, spokenInTree, stateHolds, traditionManifest, viewSwitch } from '../../lib/instruments.mjs'
import { readFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { newChart } from './karaka.mjs'
import { startTab } from './sandhi.mjs'
import { setNumerals } from '../transits.mjs'
import { setGajakesari } from '../yogas.mjs'

/** The label language in force, as the Overview view bar's control reads it (the setter's own names). */
async function modeNow(ctx) {
  await ctx.openTab('Overview')
  const g = ctx.page.getByRole('radiogroup', { name: 'Label language' })
  for (const [name, v] of [
    ['English', 'English'],
    ['IAST', 'IAST'],
    ['देवनागरी', 'hi'],
  ])
    if (await g.getByRole('radio', { name, exact: true }).isChecked()) return v
  return 'IAST'
}

/** A count with its noun for a check's words: `1 line`, `2 lines` (detail-QA round 2, r2-35: `1 lines`). */
const counted = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
/** Words that agree with a count of 1 (detail-QA round 3: `1 head clear of the row beside them`). */
const each = (n) => (n === 1 ? '' : ' each')
const them = (n) => (n === 1 ? 'it' : 'them')

const ID = 'yoga'
const CARD = `[data-inst="${ID}"]`
const VIEW = '.tab-panel:not([style*="none"]) .view-yogas'
const FIG = `${VIEW} ${CARD}`
const SVG = `${FIG} svg.chart-svg`
const COMPANION = `${VIEW} section.yo-card`
const LIST = `${VIEW} section.yo-list`
/**
 * The `Yoga detail` segment (IN-yoga §1): the conditions card or the figure card (none while the figure is collapsed).
 * It stands in the view bar (A8, C58), outside the tab's panel, first in the slot's root; a hidden tab's portal root is
 * hidden in its `<Activity>`.
 */
const SEG = '.vb-slot .view-yogas.yo-vb:not([style*="none"]) > .yo-seg'
export const REF = 'E2E Yoga Chennai 1987'
export const UNKNOWN = 'E2E Yoga Chennai, time unknown'
export const POLAR = 'E2E Yoga Tromso 1995'
/** The eight-graha conjunction (4 Feb 1962, 17:30 IST, New Delhi): the most crowded cell a natal chart holds (IN-yoga §2). */
const DELHI = 'E2E Yoga Delhi 1962'
/**
 * The kit's noon scan's scopes (IN-yoga §6, §11): the figure's own texts, scanned under the figure segment at 1440 × 900
 * with the inspector at a focus (`moonFocus`); the conditions card with them where both cards show, the stacked tier, in
 * which the inspector is a closed drawer. Each scope must find a shown element (the kit's check; review 2 of wave 4: the
 * unknown-time step scanned the conditions card under the figure segment, where it is not shown).
 */
/** A graha's or the Lagna's chart abbreviation (`Mo`, `As`): drawn in the card, never heard (IN-yoga §13.4, §13.10). */
const ABBR = /\b(?:As|Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)\b/
/** The note heard after a cancellation's step on an absent yoga (model/yogas.ts `CANCEL_ABSENT_NOTE`, IN-yoga §13.4). */
const CANCEL_ABSENT = 'Not present, so none is in force; each is shown as evaluated.'
const FIG_SCOPES = [`${FIG} .inst-h`, `${FIG} .yf-cap`, `${FIG} .inst-rule`, `${FIG} .inst-spoken`]
const NOON_SCOPES = [...FIG_SCOPES, COMPANION]

/** T-TRAD: the list and the conditions card as the pre-port build drew them (IN-yoga §8). */
const LIST_REGIONS = ['section: Yoga योग', 'listbox: Yoga योग', 'group: Present', ...Array(7).fill('option: '), 'group: Not present', ...Array(29).fill('option: ')]
const COND_HEADERS = ['Group', 'Condition', 'Value', 'Result']
const TRAD_LIST = {
  1280: {
    regions: LIST_REGIONS,
    headers: [],
    segment: null,
    w: 280,
    visible: true,
  },
  1440: {
    regions: LIST_REGIONS,
    headers: [],
    segment: null,
    w: 320,
    visible: true,
  },
}
const SUN = ['section: Sunaphā सुनफा', 'table: Conditions']
const GAJA = ['section: Gajakesarī गजकेसरी', 'button: Disputed readings of this rule', 'button: Change the Gajakesarī rule in Settings', 'region: Disputed readings of this rule', 'table: Conditions']
const trad = (regions) => ({
  1280: {
    regions,
    headers: COND_HEADERS,
    segment: null,
    w: 652,
    visible: true,
  },
  1440: {
    regions,
    headers: COND_HEADERS,
    segment: null,
    w: 772,
    visible: true,
  },
})

/** Column 2's segment set to `which` ('figure' or 'conditions'; IN-yoga §1), kept per tab. */
async function segTo(ctx, which) {
  const page = ctx.page
  const label = which === 'figure' ? 'Yoga Figures' : 'Conditions'
  await page.locator(`${VIEW} .yo-col2`).waitFor()
  const radio = page.locator(SEG).getByRole('radio', { name: label, exact: true })
  if (!(await radio.isChecked())) await radio.check()
  // the figure card stands in its host (`.yf-host`, Show how's keys; IN-yoga §13.4)
  await page.locator(`${VIEW} .yo-col2 > ${which === 'figure' ? `.yf-host > ${CARD}` : 'section.yo-card'}`).waitFor()
}

/** T-TRAD's instrument (I1): the segment that stands for it (or its card where both are shown). */
const FIG_OR_SEG = `${FIG}, ${SEG}`

/** IN-yoga §1's constants (model.ts): the floor and ceiling, the card's chrome, the caption column. */
const PLACE = {
  floor: 395,
  max: 599,
  chrome: 76,
  pad: 2,
  caption: 200,
  bodyGap: 16,
}

/** IN-yoga §1's place and edge (model.ts `figurePlace`) from the row as measured: its height, the view's width, column 2's inner width. */
function placeOf(fill, rootW, inner) {
  const tier = rootW <= 860 ? 'stacked' : rootW > 999 ? 'wide' : 'compact'
  const byWidth = Math.floor(inner - PLACE.pad - PLACE.bodyGap - PLACE.caption)
  const edge = (byHeight) => Math.max(PLACE.floor, Math.min(PLACE.max, byHeight, byWidth))
  if (tier === 'stacked') return { place: 'stacked', s: edge(Infinity) }
  return {
    place: 'segment',
    s: edge(Math.floor(fill - PLACE.chrome - PLACE.pad)),
  }
}

/** In the page: the row's height and bottom, the view's width, column 2's inner width and its place (IN-yoga §1). */
function readRow() {
  const row = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas .yo-row')
  const col2 = row?.querySelector(':scope > .yo-col2')
  return {
    fill: row?.getBoundingClientRect().height ?? 0,
    top: row?.getBoundingClientRect().top ?? 0,
    bottom: row?.getBoundingClientRect().bottom ?? 0,
    rootW: row?.parentElement?.getBoundingClientRect().width ?? 0,
    inner: (col2?.getBoundingClientRect().width ?? 0) - 32,
    place: col2?.getAttribute('data-place') ?? null,
  }
}

/** In the page: column 2's place, the segment's choice, the cards it shows in order, the figure's edge and its card's bottom. */
function readCol2() {
  const col2 = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas .yo-col2')
  const fig = col2?.querySelector(':scope > .yf-host > [data-inst="yoga"]')
  return {
    place: col2?.getAttribute('data-place') ?? null,
    show: col2?.getAttribute('data-show') ?? null,
    collapsed: !!fig?.classList.contains('inst-collapsed'),
    figH: fig?.getBoundingClientRect().height ?? null,
    on: document.querySelector('.vb-slot .view-yogas.yo-vb:not([style*="none"]) > .yo-seg label.on')?.textContent?.trim() ?? null,
    cards: [...(col2?.querySelectorAll(':scope > section, :scope > .yf-host > section') ?? [])].map((s) => (s.getAttribute('data-inst') === 'yoga' ? 'figure' : 'conditions')).join(' '),
    s: Number(fig?.querySelector('figure.chart')?.getAttribute('data-s') ?? 0),
    figBottom: fig?.getBoundingClientRect().bottom ?? null,
    top: col2?.firstElementChild?.getBoundingClientRect().top ?? null,
  }
}

/**
 * In the page: the visible view bar's segments (IN-yoga §1): the `Yogas view` radio group's box (CSS px), and where the
 * `Yoga detail` segment shows, which of the two comes first, the dividers drawn between them and, with one, the space
 * from each segment's border box to it (review 2 of wave 3: the segment stood after `Yogas view`, which moved 200.5 px
 * when it went, and the slot's gap stood the divider 14 px from one segment and 8 from the other). Null with no bar.
 */
function readViewBar() {
  const vb = [...document.querySelectorAll('.vb-slot .view-yogas.yo-vb')].find((e) => e.getClientRects().length > 0)
  const view = vb?.querySelector('[role="radiogroup"][aria-label="Yogas view"]')
  if (!vb || !view) return null
  const v = view.getBoundingClientRect()
  const box = { x: v.left, y: v.top, w: v.width, h: v.height }
  const detail = vb.querySelector('[role="radiogroup"][aria-label="Yoga detail"]')
  if (!detail) return { view: box, detail: false }
  const d = detail.getBoundingClientRect()
  const [a, b] = d.right <= v.left ? [d, v] : [v, d]
  const divs = [...vb.querySelectorAll('.vdiv')].map((x) => x.getBoundingClientRect()).filter((x) => x.width > 0 && x.left >= a.right - 0.5 && x.right <= b.left + 0.5)
  const one = divs.length === 1 ? divs[0] : null
  return { view: box, detail: true, first: a === d ? 'Yoga detail' : 'Yogas view', divs: divs.length, before: one ? one.left - a.right : null, after: one ? b.left - one.right : null }
}

/** The `Yogas view` segment's box unchanged from `a` to `b` (to 0.01 px), for a check's words. */
const sameBox = (a, b) => !!a && !!b && ['x', 'y', 'w', 'h'].every((k) => Math.abs(a.view[k] - b.view[k]) <= 0.01)
const boxWords = (r) => (r ? `${r.view.x.toFixed(2)}, ${r.view.y.toFixed(2)}, ${r.view.w.toFixed(2)} × ${r.view.h.toFixed(2)}` : 'no bar')

/**
 * In the page: the conditions card's first condition row against the card's box and the window (I1, IN-yoga §1), and
 * the height the card needs to show it: through the row's bottom, then the card's own bottom padding and border.
 */
function readFirstRow() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas section.yo-card')
  const row = card?.querySelector('table tbody tr')
  if (!card || !row) return null
  const c = card.getBoundingClientRect()
  const r = row.getBoundingClientRect()
  const cs = getComputedStyle(card)
  return {
    need: r.bottom - c.top + parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth),
    inside: r.top >= c.top - 0.5 && r.bottom <= c.bottom + 0.5 && c.bottom <= innerHeight + 0.5,
    card: c.height,
  }
}

/** In the page: the baseline (viewport y) of each element's first line, read from a zero-height inline box set on it. */
function baselines(sels) {
  return sels.map((sel) => {
    const el = document.querySelector(sel)
    if (!el) return NaN
    const probe = document.createElement('span')
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
    el.prepend(probe)
    const y = probe.getBoundingClientRect().bottom
    probe.remove()
    return y
  })
}

/** The key of the yoga selected in the list (column 2 may show the figure alone, under its segment). */
async function selectedKey(ctx) {
  return ctx.page.locator(`${LIST} .yo-opt[aria-selected="true"]`).getAttribute('data-key')
}

/** Selects a yoga in the list and waits for the conditions card to show it (no figure to wait for: I1's check). */
async function pickCond(ctx, key) {
  await ctx.page.locator(`${LIST} .yo-opt[data-key="${key}"]`).click()
  await ctx.page.locator(`${COMPANION}[data-yoga="${key}"]`).waitFor()
}

/** Where column 2 shows one card under its segment and that card is the conditions card, the figure chosen instead. */
async function showFigure(ctx) {
  if ((await ctx.page.locator(SEG).count()) && !(await ctx.page.locator(FIG).count())) await segTo(ctx, 'figure')
}

/**
 * In the page: the rule line's tags (text and title) and checks (label and spoken state), element by element (S13-A3).
 * The kit's rule line (RuleLine.tsx `Checks`, IK.md §11) draws a check as its label (its first child: the drawn words,
 * their spoken words beside them where they differ), its icon, then its state as its last hidden part, `: holds` or
 * `: fails`, a `;` after every check but the last. The state is that part less the colon and the semicolon; a last
 * hidden part of any other form is read as `unread: <its words>`, so a change of the kit's form fails as a parse, never
 * as a rule that does not hold (review 2 of wave 3: the first hidden part read as the state, `: holds;`, failed both
 * checks on a right line). Each tag with its kind (its chip's `inst-tag-<kind>`) and its words as a screen reader hears
 * them (RuleLine.tsx `Tag`: the hidden part before the chip, `;` or `; <kind words>:`, then the chip's words; review 2
 * of wave 4: a disputed tag heard `; in force: disputed`), and the spoken list's rule line, for IN-yoga §3's check that
 * the two say the tags alike.
 */
function readRule(f) {
  const r = document.querySelector(`${f} .inst-rule`)
  const sp = (t) => (t ?? '').replace(/\xa0/g, ' ').trim()
  const seen = r?.cloneNode(true)
  for (const h of seen?.querySelectorAll('.visually-hidden') ?? []) h.remove()
  return {
    // the line's drawn words, its hidden spoken parts left out
    drawn: sp(seen?.textContent),
    tags: [...(r?.querySelectorAll('.inst-tag') ?? [])].map((t) => {
      const before = t.previousElementSibling?.classList.contains('visually-hidden') ? sp(t.previousElementSibling.textContent) : null
      return {
        text: sp(t.textContent),
        title: t.getAttribute('title') ?? '',
        kind: /\binst-tag-(\w+)\b/.exec(t.className)?.[1] ?? null,
        hidden: before,
        heard: before === null ? null : `${before.replace(/^;\s*/, '')} ${sp(t.textContent)}`.trim(),
      }
    }),
    spokenRule: sp([...document.querySelectorAll(`${f} .inst-spoken li`)].find((li) => li.textContent.startsWith('Rule · '))?.textContent),
    checks: [...(r?.querySelectorAll('.inst-rl-chk') ?? [])].map((c, k, all) => {
      const hidden = c.querySelectorAll('.visually-hidden')
      const raw = sp(hidden[hidden.length - 1]?.textContent)
      const m = /^: (holds|fails)(;?)$/.exec(raw)
      const parsed = m !== null && (m[2] === ';') === (k < all.length - 1)
      return { label: sp(c.firstElementChild?.textContent), state: parsed ? m[1] : `unread: ${raw}`, parsed }
    }),
  }
}

/**
 * In the page: the figure's rule line against its boxes (SCOPE C108's states at 1280 and in dark): each tag chip's, the
 * checks' and the line's own drawn width (`scroll`) and box (`client`), `whole` where the box holds what it draws, and
 * the checks' drawn words.
 */
function ruleFits(f) {
  const r = document.querySelector(`${f} .inst-rule`)
  const fit = (el) => ({ scroll: el?.scrollWidth ?? -1, client: el?.clientWidth ?? -1, whole: !!el && el.scrollWidth <= el.clientWidth })
  const checks = r?.querySelector('.inst-rl-checks')
  return {
    line: fit(r),
    tags: [...(r?.querySelectorAll('.inst-tag') ?? [])].map((t) => ({ text: (t.textContent ?? '').trim(), ...fit(t) })),
    checks: { text: [...(checks?.querySelectorAll('.inst-rl-chk') ?? [])].map((c) => (c.textContent ?? '').trim()).join(' · '), ...fit(checks) },
  }
}

/** In the page: the centre of a token's abbreviation. The chart's <svg> takes the pointer there (its own listener hit-tests the point), so the token's group is never Playwright's actionable target. */
function tokenCentre(sel) {
  const b = document.querySelector(sel)?.querySelector('text.lbl-text')?.getBoundingClientRect()
  return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null
}

/** The working chart's words for a graha (labels.ts `pointEnglish`): how the chart's spoken house lines name it. */
const ENGLISH = {
  Su: 'Sun',
  Mo: 'Moon',
  Ma: 'Mars',
  Me: 'Mercury',
  Ju: 'Jupiter',
  Ve: 'Venus',
  Sa: 'Saturn',
  Ra: 'Rahu',
  Ke: 'Ketu',
}

/** The IAST sign names as a spoken path's ends say them, marks folded (labels.ts `endSpoken`: `signName(…, 'iast')`). */
const SIGN_SAID = ['Mesa', 'Vrsabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrscika', 'Dhanus', 'Makara', 'Kumbha', 'Mina']

/**
 * A longitude as a spoken day path says an end (U2 §2; labels.ts `endSpoken`, shared/format `splitZodiacal`): the sign's
 * IAST name and the degree and minute in it, truncated, `Karka 16 degrees 28 minutes`.
 */
function endSaid(lon) {
  const l = ((lon % 360) + 360) % 360
  const sign = Math.trunc(l / 30) % 12
  const inSign = l % 30
  const d = Math.trunc(inSign)
  const m = Math.trunc((inSign - d) * 60)
  const w = (v, unit) => `${v} ${unit}${v === 1 ? '' : 's'}`
  return `${SIGN_SAID[sign]} ${w(d, 'degree')} ${w(m, 'minute')}`
}

/**
 * IN-yoga §6 (U2 §2, R-K): the figure's chart says no single position the birth day decides. Against the engine's own
 * day arcs (`computeChart`'s `unknownTime.arcs` for the saved chart `name`): each of the nine grahas is said once in the
 * spoken house lines; one that moves 1′ or more by exactly its day path (`from <start> to <end> over the birth day`, or
 * `between <least> and <greatest> …` where it stations) and no other degree figure; one that moves less by its one
 * degree, which with its house line's sign is one of the arc's ends as `endSaid` says it, the sign included (truncated,
 * as the chart writes it: the day spans under 1′, so the working moment's degree is the least's or the greatest's), with
 * the varies words where the two ends' texts differ (fix after review 2: the branch counted the figures and never read
 * the degree; review 1 of wave 3: it read the degree and dropped the sign); and the Ascendant by name with
 * `(sign varies with birth time)` and no degree. A path that is not the arc's, a single degree where the day gives a
 * path, or a name never said fails.
 */
async function workingDegrees(ctx, where, name) {
  const arcs = await ctx.page.evaluate(async (n) => {
    const api = window.jyotish
    const s = (await api.listCharts()).value.find((c) => c.name === n)
    const file = (await api.loadChart(s.id)).value
    const r = await api.computeChart({ input: file.input, settings: (await api.getSettings()).value.calc })
    return r.ok ? (r.value.unknownTime?.arcs ?? null) : null
  }, name)
  const tokens = await ctx.page.evaluate((f) => {
    // marks folded: Rāhu's English name is his IAST (names.ts `pointEnglish`)
    const fold = (x) => x.normalize('NFD').replace(/\p{M}/gu, '')
    const lines = [...document.querySelectorAll(`${f} figure.chart ol li`)].map((li) => fold(li.textContent ?? '')).filter((t) => t.startsWith('House '))
    // a house line: `House n, <sign> (<English>), lord …; <its tokens, comma-separated>; …`; each token with its line's
    // sign (its IAST name folded), so a degree said alone is read with the sign it is said in
    const said = lines.flatMap((l) => {
      const sign = l.match(/^House [0-9]+(?: \([^)]*\))?, ([A-Za-z]+) \(/)?.[1] ?? ''
      return (l.includes('; ') ? (l.slice(l.indexOf('; ') + 2).split('; ')[0] ?? '').split(', ') : []).map((t) => ({ t, sign }))
    })
    return { lines: lines.length, tokens: said.map((x) => x.t), signs: said.map((x) => x.sign) }
  }, FIG)
  const bad = []
  const paths = []
  const ones = []
  const DM = /[0-9]+ degrees? [0-9]+ minutes?/g
  const figures = (t) => [...t.matchAll(DM)].length
  for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']) {
    const n = ENGLISH[p]
    const arc = arcs?.[p]
    const at = tokens.tokens.flatMap((t, i) => (t === n || t.startsWith(`${n} `) ? [i] : []))
    const said = at.map((i) => tokens.tokens[i])
    if (!arc) bad.push(`${n}: no day arc from the engine`)
    else if (said.length !== 1) bad.push(`${n} said ${said.length} times`)
    else if (arc.hi - arc.lo >= 1 / 60) {
      const path = arc.stations.length === 0 ? `from ${endSaid(arc.startLon)} to ${endSaid(arc.endLon)} over the birth day` : `between ${endSaid(arc.lo)} and ${endSaid(arc.hi)} over the birth day`
      if (!said[0].includes(path) || figures(said[0]) !== 2) bad.push(`${n}: “${said[0]}”, the arc's path “${path}”`)
      else paths.push(n)
    } else {
      // the one degree as the chart says it, the sign included (its house line's sign), against the day's two ends
      const one = [...said[0].matchAll(DM)].map((m) => m[0])
      const pos = `${tokens.signs[at[0]]} ${one[0] ?? ''}`
      const ends = [arc.lo, arc.hi].map(endSaid)
      if (one.length !== 1 || !ends.includes(pos) || (ends[0] !== ends[1] && !said[0].includes('varies with birth time'))) bad.push(`${n} (moves under 1′): “${said[0]}” in ${tokens.signs[at[0]] || 'no sign'}, said as “${pos}”, the day's ends “${ends.join('” and “')}”`)
      else ones.push(`${n} ${pos}`)
    }
  }
  const as = tokens.tokens.filter((t) => t.startsWith('Ascendant'))
  if (as.length !== 1 || figures(as[0]) !== 0 || /[0-9]+ degree/.test(as[0]) || !as[0].includes('(sign varies with birth time)')) bad.push(`the Ascendant: ${as.map((t) => `“${t}”`).join(', ') || 'never said'}`)
  ctx.check(
    tokens.lines === 12 && arcs !== null && paths.length > 0 && paths.length + ones.length === 9 && bad.length === 0,
    `${ID} ${where}: the figure's chart says no single position the birth day decides in its 12 spoken house lines (${tokens.lines}): ${paths.length} moving grahas by their engine day paths (${paths.join(', ')}), the others by the one degree of their day's ends (${ones.join(', ') || 'none'}) with the varies words where the day changes it, the Ascendant by name with no degree${bad.length ? `; wrong: ${bad.join('; ')}` : ''}`,
  )
}

/**
 * IN-yoga §6: under an unknown time the figure's chart draws no degree outside the shared varies mark: every text of
 * its svg holding a degree or minute figure (the South and East centre's `Lagna Cn 19°24′`, a noon value of the
 * registry's scan) is a `.vy` text or inside one.
 */
async function chartNoon(ctx, where) {
  const scan = (await registry(ctx, ID))?.noon
  const r = await ctx.page.evaluate(
    ({ svgSel, values }) => {
      const svg = document.querySelector(svgSel)
      if (!svg) return null
      const out = []
      let marked = 0
      for (const t of svg.querySelectorAll('text')) {
        const x = t.textContent ?? ''
        const deg = /[0-9०-९]+°|[0-9०-९]+′/.test(x) || values.some((v) => x.includes(v))
        if (!deg) continue
        if (t.closest('.vy') || t.classList.contains('vy')) marked++
        else out.push(x)
      }
      const centre = [...svg.querySelectorAll('text')].map((t) => t.textContent ?? '').find((x) => /^Lagna /.test(x)) ?? null
      return { marked, out, centre }
    },
    { svgSel: SVG, values: (scan?.values ?? []).map((v) => v.text) },
  )
  ctx.check(!!r && r.out.length === 0, `${ID} ${where}: no degree in the figure's chart outside the varies mark (${r ? `${r.marked} marked${r.out.length ? `; bare: ${r.out.slice(0, 3).join('; ')}` : ''}` : 'no chart'})`)
  // South and East: the centre names the Lagna's sign alone, its working degree having no engine day range (R-U, §6)
  if (r?.centre !== null) ctx.check(/^Lagna \S+$/.test(r?.centre ?? ''), `${ID} ${where}: the centre names the Lagna's sign alone, no working degree (“${r?.centre}”)`)
}

/** The chart tab of a name, its header showing. */
async function toTab(ctx, name) {
  await ctx.page
    .getByRole('tablist', { name: 'Open charts' })
    .getByRole('tab', {
      name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    })
    .first()
    .click()
  await ctx.page.locator('.chart-header .chart-name', { hasText: name }).waitFor()
}

/** The chart tab of a name (none: the one showing), then its Yogas view with the figure audited. */
export async function toYogas(ctx, name) {
  const page = ctx.page
  if (name) await toTab(ctx, name)
  await ctx.openTab('Yogas')
  await page.locator(`${VIEW} .yo-col2`).waitFor()
  // a short window shows one card under the segment: the figure (IN-yoga §1)
  await showFigure(ctx)
  await page.locator(FIG).waitFor()
  await settled(ctx, ID)
}

/** Selects a yoga in the list by its key and waits for the figure to draw it (under a segment, the figure chosen). */
async function pick(ctx, key) {
  const page = ctx.page
  await page.locator(`${LIST} .yo-opt[data-key="${key}"]`).click()
  await page.locator(`${LIST} .yo-opt[data-key="${key}"][aria-selected="true"]`).waitFor()
  if (await page.locator(COMPANION).count()) await page.locator(`${COMPANION}[data-yoga="${key}"]`).waitFor()
  await showFigure(ctx)
  await settled(ctx, ID)
}

/** The engine's yogas for a saved chart under the settings in force. */
export async function engineYogas(ctx, name) {
  return ctx.page.evaluate(async (n) => {
    const api = window.jyotish
    const s = (await api.listCharts()).value.find((c) => c.name === n)
    const file = (await api.loadChart(s.id)).value
    const r = await api.computeChart({
      input: file.input,
      settings: (await api.getSettings()).value.calc,
    })
    return r.ok
      ? r.value.yogas.yogas.map((y) => ({
          key: y.key,
          participants: y.participants,
          present: y.present,
          applicable: y.applicable,
          presenceVaries: y.presenceVaries === true,
          participantsVary: y.participantsVary === true,
          applicabilityReason: y.applicabilityReason ?? null,
          // the clauses' groups, refs and varies fields (yogas §3, IR-YO §3.2, §4.4), from which the figure's marks are
          // restated below
          conditions: y.conditions.map((c) => ({ id: c.id, group: c.group, pass: c.pass, refs: c.refs ?? null, vary: c.valueVaries === true || c.passVaries === true, passVaries: c.passVaries === true })),
          // each cancellation's bhāvas and whether it applies (or holds): the hatch whole or broken (IN-yoga §13.1)
          cancellations: y.cancellations.map((k) => ({ ruleId: k.ruleId, applies: k.applies, houses: [...new Set(k.conditions.flatMap((c) => c.refs?.houses ?? []))].sort((a, b) => a - b) })),
        }))
      : null
  }, name)
}

/**
 * The clauses a figure shows (SCOPE C94, IN-yoga §13.1), restated from the engine's fields: a present item's passing
 * clauses; an absent item's failing ones of the groups that fail (a failing alternative of an OR group that holds is
 * not why it is absent). In the conditions card's order: each group together, the groups by first appearance (yogas §3).
 */
export function shownOf(y) {
  const first = new Map()
  y.conditions.forEach((c, i) => first.has(c.group) || first.set(c.group, i))
  const holds = new Set(y.conditions.filter((c) => c.pass).map((c) => c.group))
  return y.conditions
    .map((c, i) => ({ c, i }))
    .sort((a, b) => first.get(a.c.group) - first.get(b.c.group) || a.i - b.i)
    .map(({ c }) => c)
    .filter((c) => (y.present ? c.pass : !holds.has(c.group)))
}

/**
 * The figure's marks as IR-YO §3.2 defines them over the engine's fields (IN-yoga §13.1), restated here from the
 * engine's refs, not read from the renderer: lit, dashed (a failing clause's, the birth time fixed) and dotted (a
 * clause the birth time decides) bhāvas, and the badges' clause ids.
 */
export function marksOf(y) {
  const shown = shownOf(y)
  const houses = (cs) => [...new Set(cs.flatMap((c) => c.refs?.houses ?? []))].sort((a, b) => a - b)
  return {
    lit: y.present ? houses(shown.filter((c) => c.pass)) : [],
    dash: houses(shown.filter((c) => !c.pass && !c.vary)),
    dot: houses(shown.filter((c) => c.vary)),
    badges: shown
      .filter((c) => c.refs && (c.refs.count !== null || c.refs.role !== null))
      .map((c) => `${y.key}/${c.id}`)
      .sort(),
  }
}

/**
 * The figure's marks as drawn (in the page): each shown (not held off by Show how) mark's bhāvas, the badges by result,
 * the listed clauses shown (each with its words, a screen reader's varies words left out, whether they are in the
 * varies mark, the hidden words in its drawn runs, and the option's own hidden words, which a screen reader hears for
 * it, the drawn runs aria-hidden: IN-yoga §13.10) and their lines' heads, the hatched bhāvas, East's Lagna-cell dotted edge, the key's mark rows and the
 * step line (its varies runs apart).
 */
export function readMarks() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"]')
  const svg = card?.querySelector('svg.chart-svg')
  const on = (sel) => [...(svg?.querySelectorAll(sel) ?? [])].filter((e) => !e.classList.contains('off'))
  const houses = (els) => [...new Set(els.map((e) => Number(e.closest('[data-house]')?.getAttribute('data-house'))))].sort((a, b) => a - b)
  // the words seen: the screen-reader words left out, an article's no-break space read as the space it stands for
  const seen = (el) => {
    const c = el.cloneNode(true)
    for (const h of c.querySelectorAll('.visually-hidden')) h.remove()
    return c.textContent.replace(/\u00a0/g, ' ').trim()
  }
  const line = card?.querySelector('p.yf-how-line')
  const parts = [...(card?.querySelectorAll('.yf-legend li.yf-listed:not(.off) [data-key]:not(.off)') ?? [])]
  return {
    lit: houses(on('polygon.fig-lit')),
    dash: houses(on('.fig-edge.dash')),
    dot: houses(on('.fig-edge.dot')),
    badges: on('g.fbdg').map((g) => g.getAttribute('data-key')),
    badgeKinds: [...new Set(on('g.fbdg').map((g) => (g.classList.contains('pass') ? 'pass' : 'fail')))].sort(),
    badgeTexts: on('g.fbdg').map((g) => ({ key: g.getAttribute('data-key'), by: g.getAttribute('data-subject'), text: g.querySelector('text')?.textContent ?? '' })),
    listed: parts.map((e) => e.getAttribute('data-key')),
    listedParts: parts.map((e) => ({
      key: e.getAttribute('data-key'),
      text: seen(e).replace(/,$/, ''),
      varies: [...e.querySelectorAll('.yo-varies')].map((v) => v.textContent),
      sr: e.querySelectorAll(':scope > [aria-hidden="true"] .visually-hidden').length,
      heard: (e.querySelector(':scope > .visually-hidden')?.textContent ?? '').replace(/\u00a0/g, ' ').trim(),
      drawnHidden: e.querySelector(':scope > .visually-hidden + [aria-hidden="true"]') !== null,
    })),
    // each shown listed line's head (`Bhāva 10 · `; `Bhāva 10` where it stands alone, IN-yoga §13.10): its words, whether
    // it stands alone, the bhāva in the varies mark or not, its screen-reader words
    heads: [...(card?.querySelectorAll('.yf-legend li.yf-listed:not(.off) .yf-head') ?? [])].map((h) => ({ text: seen(h), alone: h.classList.contains('alone'), varies: [...h.querySelectorAll('.yo-varies')].map((v) => v.textContent), sr: h.querySelectorAll('.visually-hidden').length })),
    // East's Lagna cell's dotted edge (IN-yoga §13.1): its computed stroke width and dashes, null where none shows
    lgDot: (() => {
      const e = on('g.fig-edges.lg .fig-edge.dot')[0]
      return e ? { width: getComputedStyle(e).strokeWidth, dash: getComputedStyle(e).strokeDasharray } : null
    })(),
    leaders: on('g.fbdg line.fbdg-ld').length,
    hatched: on('g.hatches polygon.hatch').length,
    // the hatch whole (a cancellation that applies or holds) and broken (one that does not), IN-yoga §13.1: each shown
    // polygon's class and its pattern line's computed dashes
    hatches: on('g.hatches polygon.hatch').map((h) => {
      const id = /url\("?#([^")]+)"?\)/.exec(h.getAttribute('fill') ?? '')?.[1]
      const l = id ? svg.querySelector(`pattern[id="${id}"] line`) : null
      return { open: h.classList.contains('open'), dash: l ? getComputedStyle(l).strokeDasharray : null }
    }),
    // the key's mark rows shown (a row Show how holds in its place for a later step is `.off`, IN-yoga §13.7)
    keyRows: [...(card?.querySelectorAll('.yf-key li[data-mark]:not(.off)') ?? [])].map((li) => li.getAttribute('data-mark')).sort(),
    // the step line's live region stands mounted and empty at rest (IN-yoga §13.4)
    how: line && line.textContent !== '' ? seen(line) : null,
    howVaries: line && line.textContent !== '' ? [...line.querySelectorAll('.yo-varies')].map((v) => v.textContent) : [],
    howMounted: !!line && !line.hidden && line.getAttribute('aria-live') === 'polite',
    // the button's word shown (its other two stand hidden in the same cell, holding its width; IN-yoga §13.4)
    button: card?.querySelector('button.yf-how .yf-how-w > span:not(.yf-how-alt)')?.textContent.trim() ?? null,
  }
}

/**
 * Presses `key` and returns what the app's live region (state.tsx `announce`: one polite `role="status"` region, cleared
 * and set again on each announcement) said after it: its last words within 2 s of the press, watched from before it;
 * '' where it said nothing (review 2 of wave 3: a cleared isolation and Show how's return to rest emptied the step
 * line's region and said nothing).
 */
async function heard(ctx, key) {
  const page = ctx.page
  await page.evaluate(() => {
    const r = document.querySelector('div.visually-hidden[aria-live="polite"][role="status"]')
    const said = []
    const mo = r
      ? new MutationObserver(() => {
          const t = (r.textContent ?? '').trim()
          if (t) said.push(t)
        })
      : null
    mo?.observe(r, { childList: true, characterData: true, subtree: true })
    window.__yogaHeard = { said, stop: () => mo?.disconnect() }
  })
  await page.keyboard.press(key)
  return page.evaluate(async () => {
    const h = window.__yogaHeard
    const end = performance.now() + 2000
    while (performance.now() < end && h.said.length === 0) await new Promise((r) => setTimeout(r, 50))
    h.stop()
    return h.said[h.said.length - 1] ?? ''
  })
}

/**
 * In the page: the figure's legend (IN-yoga §13.10): the listbox's role, name and Tab stop, its active option, and each
 * option (a clause or a cancellation, the legend's or a listed line's): its key, step, pending or not (its class and
 * `aria-hidden`), selected or not, its own visually hidden words (its name: the spoken list's line for its step, IN-yoga
 * §13.10) and whether its drawn runs after them are aria-hidden.
 */
function readLegend() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"]')
  const box = card?.querySelector('.yf-leg')
  const act = box?.getAttribute('aria-activedescendant') ?? null
  return {
    role: box?.getAttribute('role') ?? null,
    name: box?.getAttribute('aria-label') ?? null,
    stop: box?.getAttribute('tabindex') === '0',
    focused: !!box && document.activeElement === box,
    active: act ? Number(document.getElementById(act)?.getAttribute('data-step') ?? NaN) : null,
    rows: [...(box?.querySelectorAll('[role="option"]') ?? [])].map((o) => ({
      key: o.getAttribute('data-key'),
      step: Number(o.getAttribute('data-step')),
      off: o.classList.contains('off'),
      hidden: o.getAttribute('aria-hidden') === 'true',
      selected: o.getAttribute('aria-selected') === 'true',
      listed: !!o.closest('li.yf-listed'),
      heard: (o.querySelector(':scope > .visually-hidden')?.textContent ?? '').replace(/\xa0/g, ' ').trim(),
      drawnHidden: o.querySelector(':scope > .visually-hidden + [aria-hidden="true"]') !== null,
    })),
  }
}

/** In the page: the card's spoken list (`.inst-spoken`), line by line, a no-break space read as a space. */
function spokenOf(f) {
  return [...document.querySelectorAll(`${f} .inst-spoken li`)].map((li) => li.textContent.replace(/\xa0/g, ' ').trim())
}

/** The key's mark rows the chart's drawn marks call for (IN-yoga §13.7): one per kind shown, in the DOM's own terms. */
function keyRowsOf(m) {
  return [m.lit.length ? 'lit' : '', m.dash.length ? 'dash' : '', m.dot.length ? 'dot' : '', ...m.badgeKinds, m.hatches.some((h) => !h.open) ? 'veto' : '', m.hatches.some((h) => h.open) ? 'open' : ''].filter(Boolean).sort()
}

/** A `cubic-bezier(x1, y1, x2, y2)` easing's control points, or null for any other easing. */
export function bezier(e) {
  const m = /^cubic-bezier\(([^)]*)\)$/.exec(e.replace(/\s+/g, ''))
  const v = m ? m[1].split(',').map(Number) : []
  return v.length === 4 && v.every(Number.isFinite) ? v : null
}

/** Two easings the same curve (each `cubic-bezier`, its points equal to 1e-6; or the same keyword). */
export function sameEasing(a, b) {
  const x = bezier(a)
  const y = bezier(b)
  return x && y ? x.every((v, i) => Math.abs(v - y[i]) < 1e-6) : a.replace(/\s+/g, '') === b.replace(/\s+/g, '')
}

/** The progress a `cubic-bezier` easing gives at time fraction `t`: x(u) = t solved by bisection, then y(u). */
export function easeAt(e, t) {
  const [x1, y1, x2, y2] = bezier(e)
  const c = (u, a, b) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3
  let lo = 0
  let hi = 1
  for (let i = 0; i < 60; i++) {
    const u = (lo + hi) / 2
    if (c(u, x1, x2) < t) lo = u
    else hi = u
  }
  return c((lo + hi) / 2, y1, y2)
}

/**
 * In the page, before a Show how key: each transition the key starts in the card paused as it runs (`transitionrun`, in
 * the frame that starts it), so a quick one is caught whole however long the read after the key takes.
 */
function holdReveal(card) {
  const el = document.querySelector(card)
  const hold = (e) => {
    for (const a of e.target.getAnimations()) if (a.transitionProperty === e.propertyName) a.pause()
  }
  el?.addEventListener('transitionrun', hold, true)
  window.__yogaHold = () => el?.removeEventListener('transitionrun', hold, true)
}

/**
 * In the page, at once after a Show how key (INSTRUMENTS-PORT §4.7, a REVEAL checked by seeking `document.getAnimations()`):
 * the card's transitions (`getAnimations` brings the style up to date, so each the key starts is there) paused and sought
 * to 0, half and the whole of their own duration, each read (its kind, property, target, held off or not, duration,
 * easing on its keyframe as a CSS transition carries it, its opacity at the three), then run to their ends; with the
 * motion tokens in force.
 */
function revealAt(card) {
  window.__yogaHold?.()
  const el = document.querySelector(card)
  const anims = document.getAnimations().filter((a) => el?.contains(a.effect?.target ?? null))
  for (const a of anims) a.pause()
  const at = (f) =>
    anims.map((a) => {
      a.currentTime = Number(a.effect.getComputedTiming().duration) * f
      return Number(getComputedStyle(a.effect.target).opacity)
    })
  const [o0, half, o1] = [at(0), at(0.5), at(1)]
  const root = getComputedStyle(document.documentElement)
  const tok = (n) => root.getPropertyValue(n).trim()
  const out = anims.map((a, i) => {
    const t = a.effect.target
    const kf = a.effect.getKeyframes()[0]?.easing ?? 'linear'
    return {
      kind: a.constructor.name,
      prop: a.transitionProperty ?? a.animationName ?? '',
      target: `${t.tagName}.${t.getAttribute('class') ?? ''}`,
      off: t.classList.contains('off'),
      // a caption row (legend, listed, key) a step does not show stands pending, the chart's mark held off (§13.4)
      pend: t.closest('.yf-cap') !== null,
      dur: Number(a.effect.getComputedTiming().duration) || 0,
      easing: kf !== 'linear' ? kf : a.effect.getTiming().easing,
      opacity: half[i],
      from: o0[i],
      to: o1[i],
    }
  })
  for (const a of anims) a.finish()
  return { anims: out, tokens: { explain: parseFloat(tok('--dur-explain')), quick: parseFloat(tok('--dur-quick')), enter: tok('--ease-enter'), exit: tok('--ease-exit') } }
}

/**
 * In the page: the caption column's boxes, each its top and bottom in CSS px (to 0.01; null where it is not drawn): the
 * column, Show how's step line, and the foot block's parts (the lines, the legend with the listed clauses, the key).
 */
function footOf() {
  const cap = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] .yf-cap')
  const box = (e) => {
    if (!e || e.hidden) return null
    const r = e.getBoundingClientRect()
    return [r.top, r.bottom].map((v) => Math.round(v * 100) / 100)
  }
  return { cap: box(cap), how: box(cap?.querySelector('p.yf-how-line:not(:empty)')), lines: box(cap?.querySelector('.yf-lines')), legend: box(cap?.querySelector('ul.yf-legend')), key: box(cap?.querySelector('ul.yf-key')) }
}

/** A caption row's opacity while a Show how step does not show it (yogas.css `.yf-m.off`: the kit's reveal value). */
const PENDING = 0.38
/** The widest gap between two texts of the foot block: a 16 px line and the block's 12 px gap (IN-yoga §2). */
const BAND_MAX = 16 + 12
/** The foot block's top: its first part's (the lines, the legend, the key). */
const blockTop = (f) => Math.min(...[f.lines, f.legend, f.key].filter((b) => b !== null).map((b) => b[0]))
/** The foot block's parts, to compare from step to step. */
const strip = (f) => JSON.stringify({ lines: f.lines, legend: f.legend, key: f.key })
/** The step line 4 px under the column's head and wholly above the foot block (IN-yoga §13.4), else the problem. */
const headed = (f, at) => (f.how !== null && Math.abs(f.how[0] - (f.cap[0] + 4)) < 0.5 && f.how[1] <= blockTop(f) ? null : `${at}: the line ${f.how}, the column ${f.cap}, the block from ${blockTop(f)}`)

/**
 * In the page: the foot block's texts (the lines, the legend, the key), each line box of each text that paints (its
 * elements' opacity above 0), top to bottom: the widest vertical gap between one and the next (CSS px, to 0.1) with the
 * texts either side, and how far the legend's box reaches past its rows' and heads' boxes, above or below (0 with no
 * legend). A head stands alone on its line where its first row does not fit beside it (IN-yoga §13.10), so its line is
 * the legend's as a row's is.
 */
function footGaps() {
  const cap = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] .yf-cap')
  const boxes = []
  const r = document.createRange()
  const paints = (el) => {
    for (let e = el; e && e !== cap; e = e.parentElement) if (Number(getComputedStyle(e).opacity) === 0) return false
    return true
  }
  for (const part of cap?.querySelectorAll('.yf-lines, ul.yf-legend, ul.yf-key') ?? []) {
    const walk = document.createTreeWalker(part, NodeFilter.SHOW_TEXT)
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      if (!t.data.trim() || t.parentElement?.closest('.visually-hidden') || !paints(t.parentElement)) continue
      r.selectNodeContents(t)
      for (const b of r.getClientRects()) if (b.height > 0) boxes.push({ top: b.top, bottom: b.bottom, text: t.data.trim().slice(0, 24) })
    }
  }
  boxes.sort((a, b) => a.top - b.top)
  let max = 0
  let above = ''
  let below = ''
  let reach = boxes[0]?.bottom ?? 0
  let last = boxes[0]?.text ?? ''
  for (const b of boxes.slice(1)) {
    if (b.top - reach > max) {
      max = b.top - reach
      above = last
      below = b.text
    }
    if (b.bottom > reach) {
      reach = b.bottom
      last = b.text
    }
  }
  const leg = cap?.querySelector('.yf-leg')?.getBoundingClientRect()
  const rows = [...(cap?.querySelectorAll('.yf-leg [role="option"], .yf-leg .yf-head') ?? [])].flatMap((o) => [...o.getClientRects()])
  const ring = leg && rows.length ? Math.max(Math.min(...rows.map((b) => b.top)) - leg.top, leg.bottom - Math.max(...rows.map((b) => b.bottom))) : 0
  return { max: Math.round(max * 10) / 10, above, below, ring: Math.round(ring * 10) / 10 }
}

/**
 * In the page: how the legend's shown lines lay out (IN-yoga §13.3, §13.10), as problems (and counts): a line that
 * starts with a comma or ends on a head's separator (each line's first and last characters read from their glyphs'
 * boxes); a head's last glyph under 2 px from the outline of the row beside it; a row kept whole (`.yf-e.whole`) over
 * two lines; a row's box cut into fragments at a line break (an option with more than one client rect); a row boxed
 * over lines of its own (`.long`) on one line (it fitted, so it was kept whole wrongly), ending in a comma, or ending
 * other than 2 px past the column; a comma that is not its box's last glyph, tight to its words' last glyph (to 0.5 px),
 * or anything after a box; a row whose words stand less than 1 px inside its box on any side
 * of any line (the ring and the outline are drawn in the box's outer 1 px; its Latin runs, whose line's content area the
 * box is drawn round, each text's range rects read); and a continuation line of a legend line that does not start at
 * the line's 1 em hang (every continuation at one x; a long row's own continuation 1 em under its first line); and two
 * rows on one line not set apart by their grounds alone: their boxes not meeting (to 0.02 px), the next row's words
 * under 2 px from the first row's box (its ring), or the gap from the comma's glyph box to the next row's first glyph
 * box more than 1 px from the legend's word space (the median gap across a space between two glyphs of a row, on one
 * line; `space`); and two rows of a line with no space between them in the legend's text (`spaced` counts the pairs).
 * Fix after review 2: the fix-2 build's grid started consecutive lines' rows 15 px apart and broke short clauses
 * mid-phrase, and its wrapped rows' fragments touched. Review 2 of wave 3: a space after the row's right 2 px of ground
 * read as a double space at every row boundary. Review 1 of wave 4: with no space at all, a copy of the legend glued
 * two rows (`lord of 4,Ma–Ve`).
 */
function legendBreaks() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"]')
  const out = []
  const counts = { lines: 0, continuations: 0, whole: 0, long: 0, commas: 0, cleared: 0, beside: 0, boundaries: 0, spaced: 0 }
  const spaces = []
  const bounds = []
  const r = document.createRange()
  for (const li of card?.querySelectorAll('.yf-legend > li:not(.off)') ?? []) {
    counts.lines++
    const left = li.getBoundingClientRect().left + parseFloat(getComputedStyle(li).borderLeftWidth)
    const hang = parseFloat(getComputedStyle(li).paddingLeft)
    const walk = document.createTreeWalker(li, NodeFilter.SHOW_TEXT)
    let top = null
    let first = true
    // each line's last glyph: a line never ends on the head's separator (wave 3 review 1 #6: `Conditions ·` stood
    // alone, its rows on the next line)
    let lastCh = null
    const endsOnDot = () => lastCh === '·' && out.push(`a line of “${li.textContent.trim().slice(0, 40)}” ends on its head's separator`)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.parentElement?.closest('.visually-hidden')) continue
      for (let i = 0; i < n.data.length; i++) {
        if (/\s/.test(n.data[i])) continue
        r.setStart(n, i)
        r.setEnd(n, i + 1)
        const b = r.getClientRects()[0]
        if (!b) continue
        if (top !== null && b.top <= top + 4) {
          lastCh = n.data[i]
          continue
        }
        if (top !== null) endsOnDot()
        lastCh = n.data[i]
        top = b.top
        if (n.data[i] === ',') out.push(`a line of “${li.textContent.trim()}” starts with a comma`)
        // the x each line starts at: the line's own first line at the li's edge, each continuation at the hang; inside a
        // long row's box, its own continuation a further 1 em in
        const long = n.parentElement?.closest('.yf-e.long > .yf-opt')
        const own = long && b.top > long.getBoundingClientRect().top + 4
        const want = first ? left : own ? long.getBoundingClientRect().left + 2 + hang : left + hang
        if (!first) counts.continuations++
        if (Math.abs(b.left - want) > 0.5) out.push(`“${li.textContent.trim().slice(0, 40)}”: a ${first ? 'first' : 'continuation'} line at x ${(b.left - left).toFixed(2)}, not ${(want - left).toFixed(2)}`)
        first = false
      }
    }
    endsOnDot()
    const lcs = getComputedStyle(li)
    const liRight = li.getBoundingClientRect().right - parseFloat(lcs.paddingRight) - parseFloat(lcs.borderRightWidth)
    // the head's separator stands clear of the first row's box beside it and of its outline, drawn up to 1 px outside
    // the box (wave 3 review 1 #14: the isolated, active row's outline stood 1 px from the dot's ink)
    const head = li.querySelector(':scope > .yf-head')
    const beside = head?.nextElementSibling?.matches('.yf-es') ? head.nextElementSibling.querySelector(':scope > .yf-e:first-child > .yf-opt') : null
    if (head && beside) {
      let dot = -Infinity
      const hw = document.createTreeWalker(head, NodeFilter.SHOW_TEXT)
      for (let x = hw.nextNode(); x; x = hw.nextNode())
        for (let i = 0; i < x.data.length; i++) {
          if (/\s/.test(x.data[i])) continue
          r.setStart(x, i)
          r.setEnd(x, i + 1)
          dot = Math.max(dot, r.getBoundingClientRect().right)
        }
      const gap = beside.getBoundingClientRect().left - 1 - dot
      counts.beside++
      if (gap < 2) out.push(`“${li.textContent.trim().slice(0, 40)}”: the head's last glyph ${gap.toFixed(2)} px from the outline of the row beside it (2 at least)`)
    }
    for (const e of li.querySelectorAll('.yf-e')) {
      const o = e.querySelector(':scope > .yf-opt')
      if (!o) continue
      const rects = o.getClientRects()
      if (rects.length !== 1) out.push(`“${o.textContent}” cut into ${rects.length} boxes at line breaks`)
      const box = o.getBoundingClientRect()
      if (e.classList.contains('whole')) {
        counts.whole++
        if (box.height > 20) out.push(`“${o.textContent}” kept whole but over lines (${box.height.toFixed(1)} px high)`)
      }
      if (e.classList.contains('long')) {
        counts.long++
        if (box.height <= 20) out.push(`“${o.textContent}” boxed over lines of its own but on one line`)
        // every long box ends its 2 px of ground past the column, a headless line's first row included (wave 3 review 1
        // #5: sized by the hung lines, that box ended 10 px short and wrapped its words early)
        if (Math.abs(box.right - (liRight + 2)) > 0.5) out.push(`“${o.textContent}” boxed over lines of its own ends at ${(box.right - liRight).toFixed(2)} px past the column, not 2`)
      }
      const ink = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity }
      const tw = document.createTreeWalker(o, NodeFilter.SHOW_TEXT)
      for (let x = tw.nextNode(); x; x = tw.nextNode()) {
        if (!x.data.trim() || x.parentElement?.closest('[lang="hi"], [lang="sa-Deva"], .visually-hidden')) continue
        r.selectNodeContents(x)
        for (const q of r.getClientRects()) {
          ink.l = Math.min(ink.l, q.left)
          ink.r = Math.max(ink.r, q.right)
          ink.t = Math.min(ink.t, q.top)
          ink.b = Math.max(ink.b, q.bottom)
        }
      }
      if (ink.l !== Infinity) {
        counts.cleared++
        const gaps = [ink.l - box.left, box.right - ink.r, ink.t - box.top, box.bottom - ink.b]
        if (gaps.some((g) => g < 0.99)) out.push(`“${o.textContent}”: its words ${gaps.map((g) => g.toFixed(2)).join(', ')} px inside its box (left, right, top, bottom)`)
      }
      // the comma is the box's own last glyph (wave 3 review 1 #4: after the box it stood a word space from its word, and
      // on an active or isolated row's outline): its glyph box starts where the words' last glyph ends, on that glyph's
      // line, and the ink check above keeps it 1 px inside the box; no comma follows the box
      const comma = o.querySelector(':scope > .yf-comma')
      if (o.nextSibling && /\S/.test(o.nextSibling.textContent ?? '')) out.push(`“${o.textContent}” followed by “${o.nextSibling.textContent}” outside its box`)
      if (comma) {
        counts.commas++
        if (e.classList.contains('long')) out.push(`“${o.textContent}” boxed over lines of its own yet ending in a comma`)
        if (comma !== o.lastElementChild) out.push(`the comma of “${o.textContent}” is not its box's last glyph`)
        r.selectNodeContents(comma)
        const c = r.getBoundingClientRect()
        let prev = null
        const pw = document.createTreeWalker(o, NodeFilter.SHOW_TEXT)
        for (let x = pw.nextNode(); x; x = pw.nextNode()) {
          if (comma.contains(x) || x.parentElement?.closest('.visually-hidden')) continue
          for (let i = 0; i < x.data.length; i++) {
            if (/\s/.test(x.data[i])) continue
            r.setStart(x, i)
            r.setEnd(x, i + 1)
            prev = r.getBoundingClientRect()
          }
        }
        if (!prev || Math.abs(c.left - prev.right) > 0.5 || Math.abs(c.top - prev.top) > 4) out.push(`the comma of “${o.textContent}” at ${c.left.toFixed(2)}, its words' last glyph ending at ${prev?.right.toFixed(2)} (to 0.5 px, on its line)`)
      }
      // the line's word space: the gap across each space between two glyphs of a row's Latin text, on one line
      const sw = document.createTreeWalker(o, NodeFilter.SHOW_TEXT)
      for (let x = sw.nextNode(); x; x = sw.nextNode()) {
        if (x.parentElement?.closest('[lang="hi"], [lang="sa-Deva"], .visually-hidden')) continue
        for (let i = 1; i < x.data.length - 1; i++) {
          if (x.data[i] !== ' ' || /\s/.test(x.data[i - 1]) || /\s/.test(x.data[i + 1])) continue
          r.setStart(x, i - 1)
          r.setEnd(x, i)
          const before = r.getBoundingClientRect()
          r.setStart(x, i + 1)
          r.setEnd(x, i + 2)
          const after = r.getBoundingClientRect()
          if (Math.abs(after.top - before.top) <= 4) spaces.push(after.left - before.right)
        }
      }
    }
    // between every two rows of a line, a space in the legend's text, which takes no width (the boxes meeting, below),
    // so its copy and Find in page read `lord of 4, Ma–Ve` (review 1 of wave 4: `lord of 4,Ma–Ve`, a `<wbr>` alone)
    for (const es of li.querySelectorAll(':scope > .yf-es')) {
      const rows = [...es.children].filter((c) => c.matches('.yf-e'))
      for (let k = 1; k < rows.length; k++) {
        let between = ''
        for (let x = rows[k - 1].nextSibling; x && x !== rows[k]; x = x.nextSibling) between += x.textContent ?? ''
        counts.spaced++
        if (!/\s/.test(between)) out.push(`“${rows[k - 1].textContent}${between}${rows[k].textContent}”: no space between the two rows in the legend's text`)
      }
    }
    // each row followed on its line by another: the comma's glyph box, the next row's first glyph box (its first text's
    // first line box, any script) and the two boxes
    const opts = [...li.querySelectorAll('.yf-e > .yf-opt')]
    for (let k = 1; k < opts.length; k++) {
      const comma = opts[k - 1].querySelector(':scope > .yf-comma')
      const tw = document.createTreeWalker(opts[k], NodeFilter.SHOW_TEXT)
      let next = tw.nextNode()
      while (next && (!next.data.trim() || next.parentElement?.closest('.visually-hidden'))) next = tw.nextNode()
      if (!comma || !next) continue
      r.selectNodeContents(comma)
      const c = r.getBoundingClientRect()
      r.selectNodeContents(next)
      const g = r.getClientRects()[0]
      if (!g || Math.abs(g.top - c.top) > 4) continue
      counts.boundaries++
      const a = opts[k - 1].getBoundingClientRect()
      const b = opts[k].getBoundingClientRect()
      bounds.push({ at: `${opts[k - 1].textContent} | ${opts[k].textContent}`, gap: g.left - c.right, boxes: b.left - a.right, clear: g.left - a.right })
    }
  }
  const sorted = [...spaces].sort((x, y) => x - y)
  const space = sorted.length ? sorted[Math.floor(sorted.length / 2)] : null
  for (const x of bounds) {
    if (Math.abs(x.boxes) > 0.02) out.push(`“${x.at}”: the two rows' boxes ${x.boxes.toFixed(2)} px apart (they meet)`)
    if (x.clear < 1.99) out.push(`“${x.at}”: the next row's words ${x.clear.toFixed(2)} px from the first row's box (2 at least)`)
    if (space === null || Math.abs(x.gap - space) > 1) out.push(`“${x.at}”: ${x.gap.toFixed(2)} px from the comma to the next row's words, the word space ${space?.toFixed(2)} (to 1 px)`)
  }
  return { problems: out, counts, space: space === null ? null : Math.round(space * 100) / 100, gaps: bounds.map((x) => Math.round(x.gap * 100) / 100) }
}

/**
 * In the page: East's Lagna cell's figure edge against the ground laid under it on the Lagna edge's band (IN-yoga
 * §13.1): the contrast of the dashed and the dotted edge's computed colours with the chart's fill (the underlay's) and
 * with the lit wash composited over it, each to 0.01, and whether the underlay shows; null where the cell draws none.
 * The lit wash and the dotted colour are read from probe shapes of their classes in the same group (removed at once).
 */
function lagnaGround(sel) {
  const g = document.querySelector(`${sel} g.fig-edges.lg`)
  const gnd = g?.querySelector('polygon.fig-edge.gnd:not(.lit)')
  if (!g || !gnd) return null
  const probe = (cls) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', 'polygon')
    e.setAttribute('class', cls)
    g.appendChild(e)
    const c = getComputedStyle(e).stroke
    e.remove()
    return c
  }
  const rgba = (c) => {
    const v = (c.match(/[\d.]+/g) ?? []).map(Number)
    return { r: v[0], g: v[1], b: v[2], a: v[3] ?? 1 }
  }
  const over = (top, base) => ({ r: top.r * top.a + base.r * (1 - top.a), g: top.g * top.a + base.g * (1 - top.a), b: top.b * top.a + base.b * (1 - top.a), a: 1 })
  const lum = (c) => {
    const f = (x) => (x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4)
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b)
  }
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
    return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100
  }
  const fill = rgba(getComputedStyle(gnd).stroke)
  const lit = over(rgba(probe('fig-edge gnd lit')), fill)
  const ink = (k) => rgba(probe(`fig-edge ${k}`))
  return {
    shown: getComputedStyle(gnd).opacity === '1',
    fill: getComputedStyle(gnd).stroke,
    dash: { ground: ratio(over(ink('dash'), fill), fill), lit: ratio(over(ink('dash'), lit), lit) },
    dot: { ground: ratio(over(ink('dot'), fill), fill), lit: ratio(over(ink('dot'), lit), lit) },
  }
}

/**
 * In the page: the centre's open Lagna line (South and East under an unknown time, IN-yoga §2): its value's (after
 * `Lagna `) first and last character's start and end from the text's own glyph positions, and the dotted rule's ends,
 * each to 0.01; null where the centre draws no rule.
 */
function ctrRule() {
  const svg = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] svg.chart-svg')
  const t = svg?.querySelector('text.ctr-l.vy')
  const l = svg?.querySelector('line.ctr-vu')
  if (!t || !l) return null
  const s = t.textContent ?? ''
  const i = s.indexOf(' ') + 1
  const r = (v) => Math.round(v * 100) / 100
  return { text: s, start: r(t.getStartPositionOfChar(i).x), end: r(t.getEndPositionOfChar(s.length - 1).x), x1: Number(l.getAttribute('x1')), x2: Number(l.getAttribute('x2')) }
}

/** The figure as drawn (in the page): ringed and dimmed natal grahas, every chart text's anchor, the caption's lines. */
function readFigure() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"]')
  const svg = card?.querySelector('svg.chart-svg')
  const natal = [...(svg?.querySelectorAll('g.lbl[data-kind="natal"]') ?? [])]
  return {
    ring: card?.querySelector('figure.chart')?.getAttribute('data-figure') ?? null,
    ringed: natal
      .filter((g) => g.classList.contains('sel'))
      .map((g) => g.getAttribute('data-point'))
      .sort(),
    rings: natal
      .filter((g) => g.querySelector('rect.pill-sel.ring'))
      .map((g) => g.getAttribute('data-point'))
      .sort(),
    shown: natal
      .filter((g) => {
        const r = g.querySelector('rect.pill-sel.ring')
        return !!r && getComputedStyle(r).opacity === '1'
      })
      .map((g) => g.getAttribute('data-point'))
      .sort(),
    dimmed: natal
      .filter((g) => g.querySelector('text.tk.dim'))
      .map((g) => g.getAttribute('data-point'))
      .sort(),
    // the shown rings' dashes (dotted exactly where the birth time decides the grahas, IN-yoga §2) and the figure's mark
    dashes: natal
      .map((g) => g.querySelector('rect.pill-sel.ring'))
      .filter((r) => !!r && getComputedStyle(r).opacity === '1')
      .map((r) => getComputedStyle(r).strokeDasharray),
    varies: card?.querySelector('figure.chart')?.hasAttribute('data-figure-varies') ?? false,
    statusTitle: card?.querySelector('.yf-cap p[data-line="status"]')?.getAttribute('title') ?? null,
    ringedLine: (() => {
      const p = card?.querySelector('.yf-cap p[data-line="ringed"]')
      const c = p?.cloneNode(true)
      for (const h of c?.querySelectorAll('.visually-hidden') ?? []) h.remove()
      return {
        text: (c?.textContent ?? '').trim(),
        marked: !!p?.querySelector('.yo-varies'),
      }
    })(),
    // the chart's own texts (a badge's words are the yoga's, IN-yoga §13.2: they stand in the room the chart leaves)
    texts: [...(svg?.querySelectorAll('text') ?? [])].filter((t) => !t.closest('.fbdg')).map((t) => `${t.getAttribute('x')} ${t.getAttribute('y')} ${t.textContent}`),
    // the caption's lines (IN-yoga §2); Show how's step line (§13.4) is read with the marks, and stands empty at rest
    caption: [...(card?.querySelectorAll('.yf-cap p:not(.yf-how-line)') ?? [])].map((p) => p.textContent.trim()),
    spoken: [...(card?.querySelectorAll('.inst-spoken li') ?? [])].map((li) => li.textContent.trim()),
  }
}

/**
 * One audit reading of the figure (the kit's auditOnce: the registered entry and the kit's chrome). The entry's counts
 * are the problems of each kind its audit found (YogaFigures `runAudits`: the chart's verify(), the card's page audit
 * and its caption lines against their column, S13-A2), printed as read.
 */
async function auditOnce(ctx, where) {
  await showFigure(ctx)
  const e = await settled(ctx, ID)
  const chrome = await ctx.page.evaluate(pageTextProblems, KIT_CHROME)
  const ok = !!e && e.overlaps === 0 && e.clipped === 0 && e.crossings === 0 && e.small === 0 && e.problems.length === 0 && chrome.length === 0
  ctx.check(
    ok,
    `${ID} ${where}: ${e?.texts} texts, ${e?.strokes} strokes, ${e?.overlaps} overlaps / ${e?.clipped} clipped / ${e?.crossings} crowded or crossed / ${e?.small} small, the chart's verify() and the card's page audit clean, the kit's chrome clean${ok ? '' : ` (${[...(e?.problems ?? ['no entry']), ...chrome].slice(0, 4).join('; ')})`}`,
  )
}

/**
 * In the page: the figure's caption lines (`.yf-lines > p`) against the caption column's content box (S13-A2, IN-yoga
 * §4): each line's drawn right edge (a Range over its text, the visually hidden words left out, and its badge's box)
 * and how far it runs past the column (CSS px, to 0.01); and column 2's scroll width against its client width. The
 * lines are one line each (`nowrap`) in a column that clips nothing, so no box's scroll width shows a spill and the
 * kit's page audit (`pageTextProblems`) cannot (review 2 of wave 3). `force` (the check's own negative control): the
 * name line's words first pushed right by a padding that ends them 1 px past the column, removed after the read.
 */
function captionFit({ f, force }) {
  const cap = document.querySelector(`${f} .yf-cap`)
  if (!cap) return null
  const cs = getComputedStyle(cap)
  const right = cap.getBoundingClientRect().right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight)
  const r = document.createRange()
  const run = cap.querySelector('.yf-name .yf-run')
  if (force && run) {
    r.selectNodeContents(run)
    const words = r.getBoundingClientRect()
    run.style.setProperty('padding-left', `${right - words.right + 1}px`)
  }
  const lines = [...cap.querySelectorAll('.yf-lines > p')].map((p) => {
    let far = -Infinity
    const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      if (!t.data.trim() || t.parentElement?.closest('.visually-hidden')) continue
      r.selectNodeContents(t)
      for (const q of r.getClientRects()) far = Math.max(far, q.right)
    }
    for (const b of p.querySelectorAll('.badge')) far = Math.max(far, b.getBoundingClientRect().right)
    return { text: p.textContent.trim().slice(0, 40), past: Math.round((far - right) * 100) / 100 }
  })
  const col2 = cap.closest('.yo-col2')
  const out = { lines, room: Math.round((right - cap.getBoundingClientRect().left) * 100) / 100, scroll: col2 ? col2.scrollWidth - col2.clientWidth : null }
  if (force && run) run.style.removeProperty('padding-left')
  return out
}

/** T-A11Y on the figure: one Tab stop in the chart, then each key moves the chart's keyboard ring (`.kring`) inside the card. */
async function a11yFigure(ctx, keys, where, held = null) {
  const page = ctx.page
  const n = await page.locator(`${SVG} [tabindex="0"]`).count()
  ctx.check(n === 1, `${ID} ${where}: one Tab stop inside the drawing (${n})`)
  await page.locator(`${SVG} [tabindex="0"]`).first().focus()
  const bad = []
  for (const [i, key] of keys.entries()) {
    await page.keyboard.press(key)
    const r = await page.evaluate(
      (s) =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const svg = document.querySelector(s)
              const a = document.activeElement
              const ring = svg?.querySelector('polygon.kring')
              resolve({
                inside: !!a && !!svg?.contains(a),
                ring: !!ring && getComputedStyle(ring).display !== 'none',
                hit: a?.getAttribute('data-hit') ?? null,
              })
            }),
          ),
        ),
      SVG,
    )
    if (!r.inside || !r.ring) bad.push(`${i}:${key} ${r.hit} ${r.inside ? 'no ring' : 'focus left the chart'}`)
  }
  ctx.check(bad.length === 0, `${ID} ${where}: the chart's keyboard ring at each of ${keys.length} keys${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
  // a mode the card keeps read after the keys, before the Escape (at a house, the card's own key back to rest)
  if (held) await held()
  await page.keyboard.press('Escape')
}

const KEYS = ['ArrowRight', 'ArrowDown', 'End', 'Home']

/**
 * The figure's rule line as set: its drawn words (`readRule`'s, the hidden spoken parts left out), so a rung that moves a
 * tag or folds a check reads otherwise; null where no line is drawn (a collapsed card). Read on the shown tab's card
 * (`FIG`), as the step's other reads are; the kit's `ruleLineSet` reads the first card of the id in the page.
 */
async function ruleDrawn(page) {
  const r = await page.evaluate(readRule, FIG)
  return r.drawn === '' ? null : r.drawn
}

/**
 * T-AUDIT with the figure's selectors (the kit's `auditInstrument`): in light and dark, the audit widths (900 high) each at
 * 2x and at 1x (`AUDIT_DPRS`), the size and ratio set as the kit's audit sets them (a CDP device-metrics override, each
 * reading waited for until the page says that size and ratio, the first at a ratio after a scene laid out there; IN-yoga
 * §11), a switch away and back, the reduced heights; with `o.contrast`, also under Increase Contrast (I6, INSTRUMENTS
 * §1 T-A11Y): the hc-light and hc-dark themes and `prefers-contrast: more` over parchment light, each ring shown still
 * drawn. With `o.mode` (`{ name, enter, holds }`: Show how's step 1, IN-yoga §11), the same audit of the card in that
 * mode: entered first, read as held after every reading, after the switch away and back and after T-A11Y's keys at each
 * reduced height (before their closing Escape, at a house the card's own key back to rest, after which it is entered
 * again), and one check that it held at each.
 */
async function auditFigure(ctx, o = {}) {
  const page = ctx.page
  const mode = o.mode ?? null
  const named = (where) => (mode ? `${mode.name} ${where}` : where)
  // where the mode did not hold, and how many times it was read
  const lost = []
  let reads = 0
  const held = async (where) => {
    reads++
    if (!(await mode.holds())) lost.push(where)
  }
  const reading = async (where) => {
    await auditOnce(ctx, named(where))
    if (mode) await held(where)
  }
  if (mode) await mode.enter()
  const was = (await page.evaluate(async () => (await window.jyotish.getSettings()).value?.display.theme)) ?? null
  const unset = []
  // the rule line as set at each reading, by width (`ruleDrawn`)
  const rules = Object.fromEntries(AUDIT_WIDTHS.map((w) => [w, []]))
  const cdp = await page.context().newCDPSession(page)
  try {
    for (const t of THEMES) {
      // the theme set on the window at its own size, the override cleared (a click lands where the window draws it)
      await cdp.send('Emulation.clearDeviceMetricsOverride')
      await ctx.setWindow(1440, 900)
      await ctx.setTheme(t.id)
      for (const dpr of AUDIT_DPRS)
        for (const [i, w] of AUDIT_WIDTHS.entries()) {
          const before = (await registry(ctx, ID))?.frameCount ?? 0
          await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: dpr, mobile: false })
          const sized = await page.waitForFunction(([ww, r]) => innerWidth === ww && innerHeight === 900 && devicePixelRatio === r, [w, dpr], { timeout: LAYOUT_WAIT_MS }).then(
            () => true,
            () => false,
          )
          if (!sized) unset.push(`${t.label} at ${w} ${dpr}x: the page did not take ${w} × 900 at ${dpr}x`)
          // the first reading at a ratio: the figure laid out again there, so its audit is of the page at that ratio
          if (i === 0) {
            const laid = await page.waitForFunction(([k, n]) => (window.__verify?.instruments?.[k]?.frameCount ?? 0) > n, [ID, before], { timeout: LAYOUT_WAIT_MS }).then(
              () => true,
              () => false,
            )
            if (!laid) unset.push(`${t.label} at ${w} ${dpr}x: no scene laid out at ${w} × 900 ${dpr}x, so its audit is of another size or ratio`)
          }
          await reading(`at ${w} ${t.label} ${dpr}x`)
          rules[w].push([`${t.label} ${dpr}x`, await ruleDrawn(page)])
        }
    }
  } finally {
    await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => undefined)
    await cdp.detach().catch(() => undefined)
  }
  const readings = THEMES.length * AUDIT_DPRS.length * AUDIT_WIDTHS.length
  ctx.check(unset.length === 0, `${ID}${mode ? ` ${mode.name}` : ''}: each of the ${readings} T-AUDIT readings at its width and ratio, the first at each ratio after a scene laid out there${unset.length ? ` (${unset.slice(0, 4).join('; ')})` : ''}`)
  // the kit's T-AUDIT (auditInstrument): at each width the rule line drawn and set alike in every theme at both ratios
  // (IK.md §11: the fit is the line's geometry only; a line not drawn fails, never reads as alike)
  for (const w of AUDIT_WIDTHS) {
    const set = rules[w]
    const alike = set.every(([, r]) => r !== null) && set.every(([, r]) => r === set[0][1])
    ctx.check(
      alike,
      `${ID}${mode ? ` ${mode.name}` : ''} at ${w}: the rule line is drawn and set alike in ${set.map(([l]) => l).join(', ')} (${alike ? `“${set[0][1]}”` : set.map(([l, r]) => `${l} ${r === null ? 'no rule line drawn' : `“${r}”`}`).join(', ')})`,
    )
  }
  if (o.contrast) {
    const ringsDrawn = async (where) => {
      const f = await page.evaluate(readFigure)
      const r = await page.evaluate((svg) => {
        const ring = [...document.querySelectorAll(`${svg} rect.pill-sel.ring`)].find((x) => getComputedStyle(x).opacity === '1')
        const cs = ring ? getComputedStyle(ring) : null
        return cs ? { stroke: cs.stroke, width: cs.strokeWidth } : null
      }, SVG)
      ctx.check(f.shown.length === 0 || (!!r && r.stroke !== 'none' && parseFloat(r.width) >= 1), `${ID} ${where}: the rings shown (${f.shown.join(' ')}) drawn (${r ? `${r.stroke} at ${r.width}` : 'none read'})`)
    }
    for (const [theme, w] of [
      ['hc-light', 1440],
      ['hc-dark', 1280],
    ]) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(theme)
      await auditOnce(ctx, `at ${w} ${theme}`)
      await ringsDrawn(`at ${w} ${theme}`)
      await ctx.shot(`yoga-figure-${theme}-${w}`, page.locator(FIG))
    }
    await ctx.setTheme('parchment-light')
    await page.emulateMedia({ contrast: 'more' })
    try {
      for (const w of AUDIT_WIDTHS) {
        await ctx.setWindow(w, 900)
        await auditOnce(ctx, `at ${w} under prefers-contrast: more`)
        await ringsDrawn(`at ${w} under prefers-contrast: more`)
        if (w === 1440) await ctx.shot('yoga-figure-contrast-more-1440', page.locator(FIG))
      }
    } finally {
      await page.emulateMedia({ contrast: 'no-preference' })
    }
  }
  if (was) await ctx.setTheme(was)
  // the switch away and back at 1280 × 900, as the kit's T-AUDIT makes it: the rule line then set as before the switch
  // at that width (a rung kept from another layout fails)
  await ctx.setWindow(1280, 900)
  await ctx.openTab('Overview')
  await toYogas(ctx, null)
  await reading('after a switch away and back')
  const back = await ruleDrawn(page)
  const before = rules[1280][0]?.[1] ?? null
  ctx.check(
    back !== null && back === before,
    `${ID}${mode ? ` ${mode.name}` : ''} at 1280: after a switch away and back the rule line is set as before it (${back === null ? 'no rule line drawn' : back === before ? `“${back}”` : `“${back}”, before “${before}”`})`,
  )
  // a note, not a check (ruling C83): the figure has no probe, so there is nothing to drag at the reduced heights
  console.log(`  note ${ID}: no probe to drag at the reduced heights (the figure has no probe: its houses are its targets, IN-yoga §5)`)
  for (const [w, h] of REDUCED_HEIGHTS) {
    await ctx.setWindow(w, h)
    await reading(`at ${w} × ${h}`)
    await a11yFigure(ctx, KEYS, named(`at ${w} × ${h}`), mode ? () => held(`at ${w} × ${h} after T-A11Y's keys`) : null)
    if (mode) await mode.enter()
  }
  await ctx.setWindow(1440, 900)
  if (mode)
    ctx.check(
      reads > 0 && lost.length === 0,
      `${ID} ${mode.name}: held at each of the audit's ${reads} readings, after the switch away and back and after T-A11Y's keys at each reduced height${lost.length ? ` (not at ${lost.slice(0, 4).join('; ')})` : ''}`,
    )
}

/**
 * T-A11Y's listed keys on the figure (IN-yoga §5), each with its effect and default-prevented, so the shell does not act
 * on it: ArrowRight and ArrowLeft move the house, End and Home go to houses 7 and 1, ArrowDown and ArrowUp step the
 * house's grahas (each said with its ring state), Enter selects the graha, Escape returns to its house. A focused
 * non-participant's token ring is neutral, never the participants' accent ring (§2). Then ↑/↓ on the focused list move
 * the yoga, the chart standing still. Sunaphā on the reference chart: the Moon ringed, the Sun dimmed.
 */
async function keysFigure(ctx) {
  const page = ctx.page
  await ctx.setWindow(1440, 900)
  await pick(ctx, 'sunapha')
  await clearFocus(ctx)
  await page.evaluate(() => {
    window.__yogaKeys = []
    addEventListener('keydown', (e) => window.__yogaKeys.push(`${e.key} ${e.defaultPrevented}`))
  })
  const hit = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')
  const said = () => page.evaluate(liveText)
  const bad = []
  const expect = (ok, what) => {
    if (!ok) bad.push(what)
  }
  await page.locator(`${SVG} [tabindex="0"]`).focus()
  const h0 = await hit()
  await page.keyboard.press('ArrowRight')
  const h1 = await hit()
  expect(h1 !== h0 && h1.startsWith('House '), `ArrowRight: ${h0.slice(0, 9)} → ${h1.slice(0, 9)}`)
  await page.keyboard.press('ArrowLeft')
  expect((await hit()) === h0, `ArrowLeft: back to ${h0.slice(0, 9)} (${(await hit()).slice(0, 9)})`)
  await page.keyboard.press('End')
  expect((await hit()).startsWith('House 7,'), `End: ${(await hit()).slice(0, 9)}`)
  await page.keyboard.press('Home')
  expect((await hit()).startsWith('House 1,'), `Home: ${(await hit()).slice(0, 9)}`)
  // the house's keyboard ring is neutral in the figure (IN-yoga §2): the ink's colour, never the participants' accent
  const kring = await page.evaluate((svg) => {
    const el = document.querySelector(svg)
    const k = el?.querySelector('polygon.kring')
    const r = [...(el?.querySelectorAll('rect.pill-sel.ring') ?? [])].find((x) => getComputedStyle(x).opacity === '1')
    const ink = el?.querySelector('g.lbl.sel text.tk')
    return k && r && ink ? { kring: getComputedStyle(k).stroke, accent: getComputedStyle(r).stroke, ink: getComputedStyle(ink).fill } : null
  }, SVG)
  expect(!!kring && kring.kring !== kring.accent && kring.kring === kring.ink, `the house's keyboard ring ${kring ? `${kring.kring} (the ink ${kring.ink}; the participants' accent ${kring.accent})` : 'not read'}`)
  // house 1 holds the Ascendant and the Moon
  const steps = []
  for (let i = 0; i < 6 && !steps.at(-1)?.startsWith('Moon'); i++) {
    await page.keyboard.press('ArrowDown')
    steps.push(await said())
  }
  expect(steps.at(-1)?.startsWith('Moon') && steps.at(-1)?.endsWith(', ringed'), `ArrowDown to the Moon, said ringed: ${steps.join(' / ')}`)
  await page.keyboard.press('ArrowUp')
  const up = await said()
  expect(up !== steps.at(-1) && up.length > 0, `ArrowUp: back from the Moon (${up})`)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await settled(ctx, ID)
  const sel = await hit()
  const head = await page.evaluate(() => document.querySelector('aside.inspector .ins-h .v')?.textContent ?? '')
  expect(sel.includes('Moon selected') && head === 'Graha', `Enter: the house says ${sel.match(/[^;]*selected/)?.[0] ?? 'nothing selected'}, the inspector ${head}`)
  // the selected Moon drawn in reverse inside its ring (IN-yoga §2): its ring's place the ink's colour, its letters the
  // chart's ground, the ring's accent stroke whole round it; no rule in the ring's ground
  const rev = await page.evaluate((svg) => {
    const el = document.querySelector(svg)
    const g = el?.querySelector('g.lbl[data-kind="natal"][data-point="Mo"]')
    const f = g?.querySelector('rect.fsel')
    const r = g?.querySelector('rect.pill-sel.ring')
    const t = g?.querySelector('text.tk')
    const ground = el?.querySelector('.chart-bg')
    const ink = el?.querySelector('g.lbl.sel:not(.fsel) text.tk')
    if (!f || !r || !t || !ground || !ink) return null
    const a = f.getBBox()
    const b = r.getBBox()
    return {
      fsel: el.querySelectorAll('.fsel').length,
      fill: getComputedStyle(f).fill,
      ink: getComputedStyle(ink).fill,
      letters: getComputedStyle(t).fill,
      ground: getComputedStyle(ground).fill,
      ring: `${getComputedStyle(r).opacity} ${getComputedStyle(r).stroke}`,
      inset: [a.x - b.x, a.y - b.y, b.x + b.width - a.x - a.width, b.y + b.height - a.y - a.height].map((v) => Math.round(v * 100) / 100),
      lines: el.querySelectorAll('line.fsel').length,
    }
  }, SVG)
  expect(
    !!rev && rev.fsel === 2 && rev.lines === 0 && rev.fill === rev.ink && rev.letters === rev.ground && rev.ring.startsWith('1 ') && rev.inset.every((v) => Math.abs(v - 0.75) < 0.01),
    `the selected Moon reversed: ${rev ? `its ground ${rev.fill} (the ink ${rev.ink}), its letters ${rev.letters} (the chart's ${rev.ground}), its ring ${rev.ring}, inset ${rev.inset.join(' ')} (0.75, the ring's half stroke)` : 'not read'}`,
  )
  await page.keyboard.press('Escape')
  const esc = await said()
  expect(esc === 'House 1' && (await hit()).includes('Moon selected'), `Escape: back to the house (${esc}), the Moon still selected`)
  // a non-participant focused: its token ring neutral beside the participants' accent rings
  const sun = await page.locator(`${SVG} g.lbl[data-kind="natal"][data-point="Su"]`).getAttribute('data-sign')
  await page.locator(`${SVG} [data-hit="${sun}"]`).focus()
  let sunSaid = ''
  for (let i = 0; i < 8 && !sunSaid.startsWith('Sun'); i++) {
    await page.keyboard.press('ArrowDown')
    sunSaid = await said()
  }
  const rings = await page.evaluate((svg) => {
    const el = document.querySelector(svg)
    const t = el?.querySelector('rect.tring')
    const r = [...(el?.querySelectorAll('rect.pill-sel.ring') ?? [])].find((x) => getComputedStyle(x).opacity === '1')
    // the focused token's own ring's place (held at no opacity for a graha not ringed): the row's shared top and bottom
    const own = el?.querySelector(`g.lbl[data-kind="natal"][data-point="${t?.getAttribute('data-id')}"] rect.pill-sel.ring`)
    const box = (e) => (e ? ['x', 'y', 'width', 'height'].map((a) => Number(e.getAttribute(a))) : null)
    return t && r
      ? {
          tring: getComputedStyle(t).stroke,
          dash: getComputedStyle(t).strokeDasharray,
          accent: getComputedStyle(r).stroke,
          id: t.getAttribute('data-id'),
          at: box(t),
          ring: box(own),
        }
      : null
  }, SVG)
  expect(sunSaid.endsWith(', dimmed') && !!rings && rings.tring !== rings.accent && rings.dash !== 'none', `the Sun focused: said “${sunSaid}”, its token ring ${rings ? `${rings.tring} ${rings.dash} (the participants' ${rings.accent})` : 'not read'}`)
  // the token ring at the ring's place (IN-yoga §2): its box the focused graha's ring box, to 0.5 px
  expect(
    !!rings && rings.id === 'Su' && !!rings.ring && rings.at.every((v, i) => Math.abs(v - rings.ring[i]) <= 0.5),
    `the Sun's token ring at its ring's place: ${rings ? `${rings.at?.join(' ')} (the ring ${rings.ring?.join(' ') ?? 'not drawn'})` : 'not read'}`,
  )
  await ctx.shot('yoga-figure-focus-dimmed', page.locator(FIG))
  const keys = await page.evaluate(() => window.__yogaKeys)
  const loose = keys.filter((k) => k.endsWith(' false'))
  expect(loose.length === 0, `not default-prevented: ${loose.join(', ')}`)
  ctx.check(bad.length === 0, `${ID} T-A11Y: ${keys.length} keys in the figure, each with its effect and default-prevented; a focused non-participant's ring neutral${bad.length ? ` (${bad.slice(0, 5).join('; ')})` : ''}`)
  await clearFocus(ctx)
  // ↑/↓ on the focused list: the yoga moves, the chart stands still
  const before = await page.evaluate(readFigure)
  await page.locator(`${LIST} .yo-lb`).focus()
  await page.keyboard.press('ArrowDown')
  await settled(ctx, ID)
  const down = await selectedKey(ctx)
  const mid = await page.evaluate(readFigure)
  await page.keyboard.press('ArrowUp')
  await settled(ctx, ID)
  const back = await selectedKey(ctx)
  const after = await page.evaluate(readFigure)
  ctx.check(
    down !== 'sunapha' && back === 'sunapha' && mid.texts.join('|') === before.texts.join('|') && after.texts.join('|') === before.texts.join('|') && mid.ring !== null,
    `${ID}: ↓ on the list moves to ${down} (rings ${mid.ring}), ↑ back to ${back} (rings ${after.ring}), every chart text at its anchor throughout`,
  )
}

/** IN-yoga §9's budget for a yoga change: from the key press to the paint after the card's last transition. */
const CHANGE_MS = 400

/**
 * A yoga change ≤ 400 ms total (IN-yoga §9; INSTRUMENTS T1-09 Motion): 24 changes by ↓ on the focused list at 1440 × 900
 * and 1280 × 800, the figure shown, each timed in the page from the key's event to the paint after the card's last
 * running animation has finished; the p95 at each size against the budget, the load beside.
 */
async function changeTotals(ctx) {
  const page = ctx.page
  for (const [w, h] of [
    [1440, 900],
    [1280, 800],
  ]) {
    await ctx.setWindow(w, h)
    await toYogas(ctx, null)
    await page.locator(`${LIST} .yo-lb`).focus()
    await page.keyboard.press('Home')
    await settled(ctx, ID)
    const ms = []
    for (let i = 0; i < 24; i++) {
      await page.evaluate(() =>
        addEventListener('keydown', (e) => (window.__yogaKeyAt = e.timeStamp), {
          capture: true,
          once: true,
        }),
      )
      await page.keyboard.press('ArrowDown')
      ms.push(
        await page.evaluate(async (card) => {
          const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
          // the commit and the style change that starts the transitions, then their end, then its paint
          await frame()
          await frame()
          await Promise.all((document.querySelector(card)?.getAnimations({ subtree: true }) ?? []).map((a) => a.finished.catch(() => null)))
          await frame()
          return performance.now() - window.__yogaKeyAt
        }, FIG),
      )
    }
    const top = p95(ms)
    ctx.check(top <= CHANGE_MS, `${ID}: a yoga change at ${w} × ${h}, key to the paint after its last transition: p95 ${top.toFixed(1)} ms over 24 changes (≤ ${CHANGE_MS}; max ${Math.max(...ms).toFixed(1)}; load ${loadavg()[0].toFixed(2)})`)
  }
  await ctx.setWindow(1440, 900)
}

/**
 * A real first mount of the figure (T-PERF's cold mount, INSTRUMENTS §1.11): under the segment, Conditions (the figure
 * card unmounted, its registry entry gone), then Yoga Figures again, a new card whose first paint is timed from its
 * mount. A view switch away and back is no cold mount: the view stays mounted in `Activity` (IN-yoga §9).
 */
async function freshMount(ctx) {
  const page = ctx.page
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await segTo(ctx, 'conditions')
  await page.waitForFunction((k) => !window.__verify?.instruments?.[k], ID)
  await segTo(ctx, 'figure')
  await settled(ctx, ID)
  return page
}

/** No focus object: the focus moved off the chart, then the shell's Escape (a chart's own Escape first leaves a graha). */
async function clearFocus(ctx) {
  await ctx.page.mouse.move(2, 2)
  await ctx.page.evaluate(() => (document.activeElement instanceof HTMLElement || document.activeElement instanceof SVGElement) && document.activeElement.blur())
  await ctx.page.keyboard.press('Escape')
}

/**
 * The second chart T-STATE covers (IK.md §16, ruling I7; IN-yoga §11): test/fixtures/instrument-states.json
 * `secondChart`'s input, saved through the API under a name of its own once a run, then opened afresh on the Yogas
 * view through the app's open hook (`freshTab`; the palette's list does not hold a chart saved through the API), so the
 * active tab's chart is at the fixture's instant and place. Returns the tab's name.
 */
const SECOND = 'E2E Yoga second chart'
async function secondChartTab(ctx) {
  const open = ctx.page.getByRole('tablist', { name: 'Open charts' }).getByRole('tab', { name: new RegExp(`^${SECOND}(,|$)`) })
  if (await open.count()) return SECOND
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
  ctx.check(err === null, `${ID}: the second chart (instrument-states.json) saved as ${SECOND} (${err ?? 'ok'})`)
  await freshTab(ctx, SECOND, { section: 'yogas' })
  return SECOND
}

/** In the page: Show how's step line as read (its screen-reader words left out), '' at rest. */
function howNow() {
  const p = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')
  const c = p?.cloneNode(true)
  for (const h of c?.querySelectorAll('.visually-hidden') ?? []) h.remove()
  return (c?.textContent ?? '').replace(/\xa0/g, ' ').trim()
}

/**
 * In the page: Show how's step line at its rung (IN-yoga §13.4): the rung, the title, the visually hidden words (heard)
 * and the shown words (whether they are aria-hidden), the line's whole words and height at rung 0, its top and the
 * caption column's (fractional CSS px). A no-break space reads as the space it stands for (`keepArticles`; the title
 * has plain spaces).
 */
function readHowRung() {
  const p = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')
  const sp = (t) => (t ?? '').replace(/\xa0/g, ' ')
  const shown = p?.querySelector(':scope > [aria-hidden="true"]') ?? null
  return {
    rung: Number(p?.getAttribute('data-rung') ?? 0),
    title: p?.getAttribute('title') ?? '',
    heard: sp(p?.querySelector(':scope > .visually-hidden')?.textContent),
    shown: sp(shown?.textContent),
    hiddenShown: shown !== null,
    text: sp(p?.textContent),
    h: p?.getBoundingClientRect().height ?? 0,
    top: p?.getBoundingClientRect().top ?? 0,
    colTop: p?.parentElement?.getBoundingClientRect().top ?? 0,
  }
}

/**
 * In the page: the caption's ringed line (its screen-reader words left out) and its grahas' words, against the words the
 * chart's ringed tokens draw (IN-yoga §2, §4: one form per graha in the card), each list sorted; `line` null where
 * nothing is ringed.
 */
function ringedForms() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"]')
  const p = card?.querySelector('.yf-cap p[data-line="ringed"][data-reason="ringed"]')
  if (!card || !p) return { line: null, words: [], tokens: [] }
  const c = p.cloneNode(true)
  for (const h of c.querySelectorAll('.visually-hidden')) h.remove()
  const line = c.textContent.replace(/\xa0/g, ' ').trim()
  const tokens = [...card.querySelectorAll('svg.chart-svg g.lbl[data-kind="natal"]')]
    .filter((g) => {
      const r = g.querySelector('rect.pill-sel.ring')
      return !!r && getComputedStyle(r).opacity === '1'
    })
    .map((g) => g.querySelector('text.tk')?.textContent ?? '')
  return { line, words: line.replace(/^Ringed: /, '').split(', ').sort(), tokens: tokens.sort() }
}

/** Show how's step 1 of the yoga shown (IN-yoga §13.4), in Latin or Devanagari numerals. */
const HOW_STEP1 = /^Show how · (?:1|१) of /

/**
 * Show how at its step 1 (IN-yoga §11's second mode): from rest, or from another step by way of rest, `D` on the card's
 * button; checked to read step 1 (`where` names the state), and settled. Nothing pressed where it already reads step 1
 * (a Show how step is kept across a view switch, §13.4).
 */
async function howAtStep1(ctx, where) {
  const page = ctx.page
  if (HOW_STEP1.test(await page.evaluate(howNow))) return
  const button = page.locator(`${FIG} button.yf-how`)
  const can = (await button.getAttribute('aria-disabled')) !== 'true'
  await button.focus()
  if ((await page.evaluate(howNow)) !== '') await page.keyboard.press('Escape')
  if (can) {
    await page.keyboard.press('d')
    await page.waitForFunction((re) => new RegExp(re).test(document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')?.textContent ?? ''), HOW_STEP1.source, { timeout: 3000 }).catch(() => {})
  }
  const line = await page.evaluate(howNow)
  ctx.check(can && HOW_STEP1.test(line), `${ID} ${where}: Show how at its step 1 (“${line}”${can ? '' : '; the button disabled'})`)
  await settled(ctx, ID)
}

/** Show how back at rest (`Esc` on the card's button), its line empty; nothing pressed where it is at rest. */
async function howToRest(ctx) {
  const page = ctx.page
  if ((await page.evaluate(howNow)) === '') return
  await page.locator(`${FIG} button.yf-how`).focus()
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => (document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')?.textContent ?? '') === '', null, { timeout: 3000 })
  await settled(ctx, ID)
}

/** In the page: what T-EQ compares in the stacked tier (IN-yoga §11): the two cards, the yoga each shows, the figure's rings shown and the card's Grahas. */
function readEq() {
  const view = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas')
  const fig = view?.querySelector('.yo-col2 [data-inst="yoga"]')
  const card = view?.querySelector('.yo-col2 section.yo-card')
  const dd = card?.querySelector('dd.yo-grahas')
  const shown = [...(fig?.querySelectorAll('svg.chart-svg g.lbl[data-kind="natal"]') ?? [])].filter((g) => {
    const r = g.querySelector('rect.pill-sel.ring')
    return !!r && getComputedStyle(r).opacity === '1'
  })
  return {
    place: view?.querySelector('.yo-col2')?.getAttribute('data-place') ?? null,
    both: !!fig && !!card && fig.getClientRects().length > 0 && card.getClientRects().length > 0,
    listed: view?.querySelector('section.yo-list .yo-opt[aria-selected="true"]')?.getAttribute('data-key') ?? null,
    card: card?.getAttribute('data-yoga') ?? null,
    shown: shown.map((g) => g.getAttribute('data-point')).sort(),
    grahas: [...(dd?.querySelectorAll('.yo-g[data-graha]') ?? [])].map((b) => b.getAttribute('data-graha')).sort(),
    dotted: fig?.querySelector('figure.chart')?.hasAttribute('data-figure-varies') ?? false,
    cardVaries: dd?.hasAttribute('data-varies') ?? false,
  }
}

/**
 * T-EQ (IN-yoga §11) in the stacked tier, both cards on screen: the list's yoga is the conditions card's, the rings the
 * figure shows are the card's Grahas, no more and no fewer, and dotted exactly where the card marks its Grahas as
 * varying and a ring is shown (§2, §6).
 */
async function tEq(ctx, where) {
  await settled(ctx, ID)
  const r = await ctx.page.evaluate(readEq)
  ctx.check(
    r.place === 'stacked' && r.both && r.listed !== null && r.listed === r.card && r.shown.join(' ') === r.grahas.join(' ') && r.dotted === (r.cardVaries && r.shown.length > 0),
    `${ID} ${where}: T-EQ in the ${r.place} tier, ${r.both ? 'both cards on screen' : 'not both cards on screen'}: the list's yoga ${r.listed}, the conditions card's ${r.card}; the rings shown ${r.shown.join(' ') || 'none'}, the card's Grahas ${r.grahas.join(' ') || 'none'}; the rings ${r.dotted ? 'dotted' : 'solid'}, the card's Grahas ${r.cardVaries ? 'marked as varying' : 'unmarked'}`,
  )
}

/** The stored numerals (`display.format.numerals`), or null where the settings cannot be read. */
const numeralsNow = (ctx) => ctx.page.evaluate(async () => (await window.jyotish.getSettings()).value?.display.format.numerals ?? null)

/**
 * The noon scan again under Devanagari numerals (IK.md §9; IN-yoga §11), as the kit's state coverage runs it: the stored
 * numerals checked Devanagari before the pass, `enter` putting the mode back after the switch through Settings, then
 * `noNoonValues` over `scopes` with `o` (`focus`: the inspector given its focus again, as the switch may leave none;
 * the kit's scan checks the registered scan holds Devanagari values), the numerals put back after it even when it
 * throws, and checked put back. Nothing to do where the display already writes them.
 */
async function noonDevanagari(ctx, where, enter, scopes, o = {}) {
  const was = (await numeralsNow(ctx)) ?? 'latin'
  if (was === 'devanagari') return
  await ctx.setNumerals('devanagari')
  try {
    const now = await numeralsNow(ctx)
    if (ctx.check(now === 'devanagari', `${ID} ${where}: the display writes Devanagari numerals for the second noon pass (the stored numerals ${now})`)) {
      await toYogas(ctx, null)
      await enter()
      await noNoonValues(ctx, ID, scopes, { ...o, where: `${where} under Devanagari numerals` })
    }
  } finally {
    await ctx.setNumerals(was)
    const back = await numeralsNow(ctx)
    ctx.check(back === was, `${ID} ${where}: the numerals put back to ${was} after the Devanagari noon pass (${back})`)
  }
}

/**
 * In the page: the app's live region (state.tsx), read after its 250 ms debounce and two frames (it clears, then sets
 * the message a frame later), so the text is the last key's announcement.
 */
function liveText() {
  return new Promise((resolve) =>
    setTimeout(
      () =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const r = [...document.querySelectorAll('div.visually-hidden[role="status"][aria-live="polite"]')].pop()
            resolve(r?.textContent ?? '')
          }),
        ),
      300,
    ),
  )
}

/**
 * The inspector given a focus for the noon scan (the kit's `noNoonValues` `o.focus`; INSTRUMENTS.md T-STATE scans the
 * inspector's rows): no focus first, then the Moon selected by the figure's keyboard path, as T-LINK selects it, so the
 * docked inspector shows the Moon's rows. Review 2 of wave 4: the step scanned the inspector's empty panel.
 */
const moonFocus = (ctx) => async () => {
  await clearFocus(ctx)
  await enterOnGraha(ctx, 'Mo')
}

/** The figure's keyboard path to a graha: its house's hit focused, ↓ until the announcement names it, Enter (IN-yoga §5). */
async function enterOnGraha(ctx, id) {
  const page = ctx.page
  const sign = await page.locator(`${SVG} g.lbl[data-kind="natal"][data-point="${id}"]`).getAttribute('data-sign')
  await page.locator(`${SVG} [data-hit="${sign}"]`).focus()
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('ArrowDown')
    if ((await page.evaluate(liveText)).startsWith(ENGLISH[id])) break
  }
  await page.keyboard.press('Enter')
}

/** The card's box, its body's, the caption lines', the legend's and the key's, and the grahas ringed, read at the current size (S13-A1). */
function readBoxes() {
  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"]')
  const box = (s) => card?.querySelector(s)?.getBoundingClientRect() ?? null
  return {
    card: card?.getBoundingClientRect() ?? null,
    body: box('.yf-body'),
    lines: box('.yf-lines'),
    legend: box('.yf-leg'),
    key: box('.yf-key'),
    rule: box('.inst-rule'),
    s: Number(card?.querySelector('figure.chart')?.getAttribute('data-s') ?? 0),
    ring: card?.querySelector('figure.chart')?.getAttribute('data-figure') ?? '',
    marks: !!card?.querySelector('.yf-key li[data-mark]'),
    // each key row's box and its words' baseline in it (a zero-height inline box set on the words, removed at once)
    keyRows: [...(card?.querySelectorAll('.yf-key > li') ?? [])].map((li) => {
      const r = li.getBoundingClientRect()
      const words = li.querySelector(':scope > span:last-child')
      const probe = document.createElement('span')
      probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
      words?.prepend(probe)
      const base = probe.getBoundingClientRect().bottom - r.top
      probe.remove()
      // the lines its words take (a key line wider than the column wraps, IN-yoga §13.7), and their line height
      const tops = []
      const rg = document.createRange()
      const tw = words ? document.createTreeWalker(words, NodeFilter.SHOW_TEXT) : null
      for (let x = tw?.nextNode(); x; x = tw.nextNode()) {
        rg.selectNodeContents(x)
        for (const q of rg.getClientRects()) if (q.width > 0 && !tops.some((t) => Math.abs(t - q.top) < 4)) tops.push(q.top)
      }
      return { top: r.top, h: r.height, base, lines: tops.length, lh: words ? parseFloat(getComputedStyle(words).lineHeight) : NaN, words: words?.textContent ?? '' }
    }),
  }
}

/**
 * IN-yoga §2: the Devanagari runs' sidebearings the unit test packs the figure on (test/ui/instruments/yoga.test.ts
 * `DEVA_SIDEBEARINGS`, per em: lsb, rsb) are the app's, measured as ChartView measures a run's ink (canvas
 * `measureText` in the UI family at 600) at 10 to 16 px, to 0.002 em.
 */
const DEVA_SIDEBEARINGS = {
  सू: [0, -0.13], चं: [0, -0.014], मं: [0, -0.015], बु: [0, -0.014], गु: [0, -0.014], बृ: [0, -0.036], शु: [0.025, -0.014],
  श: [0.025, -0.014], रा: [0, -0.014], के: [0, -0.015], ल: [0, -0.015], व: [0, -0.014], अ: [0.027, -0.015], वअ: [0, -0.015],
}
async function devaSidebearings(ctx) {
  const off = await ctx.page.evaluate(async (table) => {
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-ui').trim()
    await document.fonts.load(`600 16px ${family}`, Object.keys(table).join(''))
    const c = new OffscreenCanvas(1, 1).getContext('2d')
    const out = []
    for (const [text, [lsb, rsb]] of Object.entries(table))
      for (let size = 10; size <= 16; size++) {
        c.font = `600 ${size}px ${family}`
        const m = c.measureText(text)
        const got = [-m.actualBoundingBoxLeft / size, (m.width - m.actualBoundingBoxRight) / size]
        if (Math.abs(got[0] - lsb) > 0.002 || Math.abs(got[1] - rsb) > 0.002) out.push(`${text} ${size} px: ${got.map((v) => v.toFixed(4)).join(', ')} (${lsb}, ${rsb})`)
      }
    return out
  }, DEVA_SIDEBEARINGS)
  ctx.check(off.length === 0, `the Devanagari runs' sidebearings the unit test packs on are the app's ink (${Object.keys(DEVA_SIDEBEARINGS).length} runs at 10–16 px, to 0.002 em)${off.length ? `: ${off.slice(0, 4).join('; ')}` : ''}`)
}

export async function run(ctx) {
  const page = ctx.page
  const tabs = page.getByRole('tablist', { name: 'Open charts' })
  const startedOn = await startTab(ctx)

  await ctx.step('Yoga Figures: the Yoga detail segment on Conditions by default; T-TRAD; every yoga’s first condition row inside its card (I1) at 1440 × 900, 1280 × 800 and 1366, 1390, 1394 × 900; T-COUNT for every yoga, the chart standing still', async () => {
    await devaSidebearings(ctx)
    await newChart(ctx, {
      name: REF,
      date: '23 aug 1987',
      time: '4:52 am',
      place: 'Chennai',
      tz: 'Asia/Kolkata',
    })
    // the polar chart of the per-tab checks and state coverage, made here so that no later step depends on another
    await newChart(ctx, {
      name: POLAR,
      date: '21 jun 1995',
      time: '3:30 am',
      place: 'Tromsø',
      tz: 'Europe/Oslo',
    })
    await ctx.setWindow(1440, 900)
    await toTab(ctx, REF)
    await ctx.openTab('Yogas')
    await page.locator(COMPANION).waitFor()
    const first = await page.locator(COMPANION).getAttribute('data-yoga')
    const d0 = await page.evaluate(readCol2)
    ctx.check(
      first === 'sunapha' && d0.place === 'segment' && d0.on === 'Conditions' && d0.cards === 'conditions',
      `the view opens on the first present yoga, Sunaphā (${first}), column 2 the segment on Conditions and the conditions card alone (${d0.place}, ${d0.on}, ${d0.cards})`,
    )
    await traditionManifest(ctx, 'assert', { companion: LIST, instrument: FIG_OR_SEG }, TRAD_LIST)
    await traditionManifest(ctx, 'assert', { companion: COMPANION, instrument: FIG_OR_SEG }, trad(SUN))
    const eng = await engineYogas(ctx, REF)
    const keys = await page.locator(`${LIST} .yo-opt`).evaluateAll((os) => os.map((o) => o.getAttribute('data-key')))
    ctx.check(!!eng && keys.length === eng.length && new Set(keys).size === keys.length, `the list holds the engine's ${eng?.length} yogas, one option each (${keys.length})`)
    // I1: the conditions card keeps its first condition row for every yoga at every size: it has the whole column under
    // the segment. At 1366, 1390 and 1394 × 900 the rev2 review found the row hidden when the figure stood above the card.
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
      [1366, 900],
      [1390, 900],
      [1394, 900],
    ]) {
      await ctx.setWindow(w, h)
      const row = await page.evaluate(readRow)
      const out = []
      let need = 0
      let most = ''
      for (const key of keys) {
        await pickCond(ctx, key)
        const r = await page.evaluate(readFirstRow)
        if (!r?.inside) out.push(`${key}: ${r ? `the row ends ${r.need.toFixed(1)} px into a card of ${r.card.toFixed(1)}` : 'no row'}`)
        if ((r?.need ?? Infinity) > need) {
          need = r?.need ?? Infinity
          most = key
        }
      }
      ctx.check(
        row.place === 'segment' && out.length === 0,
        `I1 at ${w} × ${h} (${row.place}, the row ${row.fill.toFixed(2)} px): the conditions card's first condition row inside its card for each of ${keys.length} yogas; the most any needs is ${need.toFixed(2)} px (${most})${out.length ? ` (${out.slice(0, 4).join('; ')})` : ''}`,
      )
    }
    await ctx.setWindow(1440, 900)
    const bad = []
    const markBad = []
    let placedN = 0
    let listedN = 0
    let leadersN = 0
    let keyedN = 0
    let texts = null
    let moved = 0
    for (const key of keys) {
      await pick(ctx, key)
      const y = eng.find((x) => x.key === key)
      const f = await page.evaluate(readFigure)
      const want = [...y.participants].sort()
      const nine = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
      const dim = want.length ? nine.filter((p) => !want.includes(p)).sort() : []
      const e = await registry(ctx, ID)
      // every graha carries its ring (the cross-fade's outgoing rings), shown only on the participants
      if (f.ringed.join(' ') !== want.join(' ') || f.shown.join(' ') !== want.join(' ') || f.rings.join(' ') !== [...nine].sort().join(' ') || f.dimmed.join(' ') !== dim.join(' '))
        bad.push(`${key}: ringed ${f.ringed.join(' ')} shown ${f.shown.join(' ')} rings ${f.rings.length} dimmed ${f.dimmed.join(' ')} (engine ${want.join(' ')})`)
      if (e.counts.ringed !== want.length || e.counts.participants !== y.participants.length) bad.push(`${key}: registered ${JSON.stringify(e.counts)}`)
      if (e.problems.length) bad.push(`${key}: ${e.problems.slice(0, 2).join('; ')}`)
      // S13 2A-3 (IN-yoga §13.1, §13.3): the marks are the engine's refs' unions; each badge on the chart or listed
      const m = await page.evaluate(readMarks)
      const w8 = marksOf(y)
      const drawnBadges = [...m.badges, ...m.listed.filter((k) => w8.badges.includes(k))].sort()
      if (m.lit.join() !== w8.lit.join() || m.dash.join() !== w8.dash.join() || m.dot.join() !== w8.dot.join() || drawnBadges.join() !== w8.badges.join())
        markBad.push(`${key}: lit ${m.lit} dashed ${m.dash} dotted ${m.dot} badges ${drawnBadges.join(' ')} (engine: ${w8.lit} / ${w8.dash} / ${w8.dot} / ${w8.badges.join(' ')})`)
      // IN-yoga §13.7: the key's mark rows are the kinds drawn, no more (a listed badge keys nothing) and no fewer
      if (m.keyRows.join() !== keyRowsOf(m).join()) markBad.push(`${key}: key rows ${m.keyRows.join(' ')} (drawn: ${keyRowsOf(m).join(' ')})`)
      keyedN += m.keyRows.length
      placedN += m.badges.length
      listedN += m.listed.length
      leadersN += m.leaders
      texts ??= f.texts
      if (f.texts.join('|') !== texts.join('|')) moved++
    }
    ctx.check(
      bad.length === 0,
      `T-COUNT: for each of ${keys.length} yogas the figure shows exactly the engine's participants' rings (every graha's ring drawn, the rest at no opacity), dims every other graha, registers the same counts, and its verify() is clean${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`,
    )
    ctx.check(moved === 0, `the chart stands still across ${keys.length} yogas: every chart text at the same anchor (${moved} yogas moved one)`)
    ctx.check(
      markBad.length === 0 && placedN > 0,
      `S13-F1–F3, F11 in the app: for each of ${keys.length} yogas the lit, dashed and dotted bhāvas are the engine's refs' unions, every badge is on the chart or listed (${placedN} on the chart, ${leadersN} with a leader, ${listedN} listed), and the key's ${keyedN} mark rows are the kinds drawn${markBad.length ? ` (${markBad.slice(0, 3).join('; ')})` : ''}`,
    )
    await pick(ctx, 'sunapha')
    await ctx.shot('yoga-figure-1440', page.locator(`${VIEW} .yo-col2`))
  })

  await ctx.step('Yoga Figures: the Yoga detail segment (IN-yoga §1): Conditions by default, the figure alone at the edge its column gives (1440 × 900 and 1280 × 800), the choice kept across a view switch and per tab', async () => {
    await ctx.setWindow(1280, 800)
    // the polar tab, its Yogas view never opened: the default
    await toTab(ctx, POLAR)
    await ctx.openTab('Yogas')
    await page.locator(`${VIEW} .yo-col2`).waitFor()
    const d = await page.evaluate(readCol2)
    ctx.check(d.place === 'segment' && d.on === 'Conditions' && d.cards === 'conditions', `a tab's first Yogas view at 1280 × 800: the segment on Conditions, the conditions card alone (${d.place}, ${d.on}, ${d.cards})`)
    // the reference tab: the figure alone, at the edge its column gives (§1: 402 at 1280 × 800, 522 at 1440 × 900),
    // filling the column under the segment but for what the caption column's width leaves
    await toTab(ctx, REF)
    await ctx.openTab('Yogas')
    await page.locator(`${VIEW} .yo-col2`).waitFor()
    // the figure's first frame shows its caption fitted to its column (wave 3 review 1 #8): read in the animation frame
    // before the card's first paint, it is the caption the card settles on, never the widest rungs the observer's
    // first report (after that paint) used to replace
    await segTo(ctx, 'conditions')
    await page.evaluate(() => {
      const w = (window.__yogaFirst = { caption: null })
      const tick = () => {
        const ps = document.querySelectorAll('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] .yf-cap p:not(.yf-how-line)')
        if (ps.length) w.caption = [...ps].map((p) => p.textContent.trim())
        else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    await segTo(ctx, 'figure')
    await settled(ctx, ID)
    const firstFrame = await page.evaluate(() => window.__yogaFirst.caption)
    const settledCap = (await page.evaluate(readFigure)).caption
    ctx.check(
      !!firstFrame && firstFrame.length > 0 && JSON.stringify(firstFrame) === JSON.stringify(settledCap),
      `the figure's first frame at 1280 × 800 shows the caption it settles on (${firstFrame?.join(' / ')} | ${settledCap.join(' / ')})`,
    )
    for (const [w, h, edge] of [
      [1440, 900, 522],
      [1280, 800, 402],
    ]) {
      await ctx.setWindow(w, h)
      await settled(ctx, ID)
      const row = await page.evaluate(readRow)
      const want = placeOf(row.fill, row.rootW, row.inner)
      const f = await page.evaluate(readCol2)
      const blank = f.figBottom === null ? NaN : row.bottom - f.figBottom
      // the card fills the row under the segment where the height binds; where the caption column's width binds, the
      // edge is that width's (the blank under the card is what the column's width leaves)
      const byHeight = Math.floor(row.fill - PLACE.chrome - PLACE.pad)
      const fills = want.s === byHeight ? blank <= 1 : want.s === Math.floor(row.inner - PLACE.pad - PLACE.bodyGap - PLACE.caption)
      ctx.check(
        f.on === 'Yoga Figures' && f.cards === 'figure' && want.place === 'segment' && f.s === want.s && f.s === edge && blank >= -0.5 && fills,
        `Yoga Figures chosen at ${w} × ${h}: the figure card alone (${f.cards}), s ${f.s} (${want.s} from the row's ${row.fill.toFixed(2)} px and column 2's inner ${row.inner.toFixed(0)}; §1 gives ${edge}), ${blank.toFixed(2)} px of the row under its card (${want.s === byHeight ? 'the height binds: within 1 px' : 'the caption column’s width binds'})`,
      )
      // one title baseline for the row's cards (SCOPE C58, wave 3 review 1 #7): the segment stands in the view bar
      // (A8), so column 2's card starts at the row's top and its title on the list title's baseline, either card
      const fb = await page.evaluate(baselines, [`${FIG} .inst-t > span`, `${LIST} .yo-head h2 > span`])
      await segTo(ctx, 'conditions')
      const c = await page.evaluate(readCol2)
      const cb = await page.evaluate(baselines, [`${COMPANION} .yo-head h2 > span`, `${LIST} .yo-head h2 > span`])
      const inBar = await page.locator(SEG).count()
      ctx.check(
        inBar === 1 && Math.abs((f.top ?? NaN) - row.top) <= 0.5 && Math.abs((c.top ?? NaN) - row.top) <= 0.5 && Math.abs(fb[0] - fb[1]) <= 1 && Math.abs(cb[0] - cb[1]) <= 1,
        `one title baseline at ${w} × ${h} (C58): the segment in the view bar (${inBar}), column 2's card at the row's top (the figure ${(f.top ?? NaN) - row.top} px, the conditions card ${(c.top ?? NaN) - row.top} px down), the Yoga Figures title's baseline ${fb[0].toFixed(2)} and the conditions card's ${cb[0].toFixed(2)} on the list title's ${fb[1].toFixed(2)} (to 1 px)`,
      )
      await segTo(ctx, 'figure')
      // the view bar (IN-yoga §1, A8): the `Yoga detail` segment first, one divider between the two, 8 px from each
      // segment's border; the `Yogas view` segment where it stands when Functional natures hides the other and back
      const bar = await page.evaluate(readViewBar)
      const radio = page.getByRole('radiogroup', { name: 'Yogas view' })
      await radio.getByRole('radio', { name: 'Functional natures', exact: true }).check()
      await page.locator(`${VIEW} .fn-page`).waitFor()
      const natures = await page.evaluate(readViewBar)
      await radio.getByRole('radio', { name: 'Combinations', exact: true }).check()
      await page.locator(`${VIEW} .yo-col2`).waitFor()
      await settled(ctx, ID)
      const backBar = await page.evaluate(readViewBar)
      ctx.check(
        bar?.detail === true && bar.first === 'Yoga detail' && bar.divs === 1 && Math.abs(bar.before - 8) <= 0.5 && Math.abs(bar.after - 8) <= 0.5 && natures?.detail === false && sameBox(bar, natures) && backBar?.detail === true && sameBox(bar, backBar),
        `the view bar at ${w} × ${h}: ${bar?.first ?? 'no segment'} first, ${bar?.divs} divider between the segments, ${bar?.before?.toFixed(2)} px and ${bar?.after?.toFixed(2)} px each side (8); the Yogas view segment at ${boxWords(bar)}, under Functional natures (no Yoga detail: ${natures?.detail === false}) at ${boxWords(natures)}, back on Combinations at ${boxWords(backBar)}`,
      )
      // the whole window with Yoga Figures chosen, light and dark: the view bar's segments and divider and the row's
      // card titles on one baseline (C58), for review (review 2 of wave 3: every figure shot was clipped to column 2)
      const themeWas = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
      for (const [theme, word] of [
        ['parchment-light', 'light'],
        ['parchment-dark', 'dark'],
      ]) {
        await ctx.setTheme(theme)
        await settled(ctx, ID)
        await ctx.shot(`yogas-figure-${w}-${word}`)
      }
      await ctx.setTheme(themeWas)
    }
    await auditOnce(ctx, 'alone under the segment at 1280 × 800')
    await ctx.shot('yoga-figure-segment-1280x800', page.locator(`${VIEW} .yo-col2`))
    await ctx.openTab('Overview')
    await ctx.openTab('Yogas')
    await page.locator(`${VIEW} .yo-col2`).waitFor()
    const back = await page.evaluate(readCol2)
    await toTab(ctx, POLAR)
    await ctx.openTab('Yogas')
    await page.locator(`${VIEW} .yo-col2`).waitFor()
    const other = await page.evaluate(readCol2)
    await toTab(ctx, REF)
    await ctx.openTab('Yogas')
    await page.locator(`${VIEW} .yo-col2`).waitFor()
    const again = await page.evaluate(readCol2)
    ctx.check(
      back.cards === 'figure' && other.cards === 'conditions' && again.cards === 'figure',
      `the choice is kept per tab: after a switch to Overview and back ${back.cards}; the polar tab still ${other.cards}; the reference tab again ${again.cards}`,
    )
    await segTo(ctx, 'conditions')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Yoga Figures: collapse (I1, T-TRAD’s collapse clause): the card its title row above the conditions card, which takes the column back as the pre-port build drew it; kept across a view and a tab switch; Expand shows the figure whole again', async () => {
    const collapse = page.locator(`${FIG} .inst-col`)
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await ctx.setWindow(w, h)
      await toYogas(ctx, REF)
      await pick(ctx, 'sunapha')
      const open = await page.evaluate(readViewBar)
      await collapse.click()
      await page.locator(`${FIG}.inst-collapsed`).waitFor()
      await page.locator(COMPANION).waitFor()
      const shut = await page.evaluate(readViewBar)
      const c = await page.evaluate(readCol2)
      const row = await page.evaluate(readRow)
      const r = await page.evaluate(readFirstRow)
      const cond = await page.locator(COMPANION).boundingBox()
      const condBottom = cond ? cond.y + cond.height : NaN
      const base = await page.evaluate(baselines, [`${FIG} .inst-t > span`, `${LIST} .yo-head h2 > span`])
      ctx.check(
        c.show === 'both' && c.collapsed && c.cards === 'figure conditions' && c.on === null && Math.abs((c.figH ?? 0) - 42) <= 0.5 && Math.abs(base[0] - base[1]) <= 1 && r?.inside === true && Math.abs(condBottom - row.bottom) < 0.5,
        `collapsed at ${w} × ${h}: the figure card its ${c.figH?.toFixed(1)} px title row (42), its title's baseline ${base[0].toFixed(2)} on the list title's ${base[1].toFixed(2)} (to 1 px), above the conditions card (${c.cards}; no segment: ${c.on}), the conditions card to the row's bottom (${condBottom.toFixed(2)} / ${row.bottom.toFixed(2)}), its first condition row inside it`,
      )
      // collapsed, the card has no body and no registry entry, a yoga change included (IN-yoga §9)
      const gone = await registry(ctx, ID)
      await pickCond(ctx, 'gajakesari')
      const still = await registry(ctx, ID)
      await pickCond(ctx, 'sunapha')
      ctx.check(gone === null && still === null, `collapsed at ${w} × ${h}: no registry entry (${gone === null ? 'none' : 'an entry'}), none after a yoga change (${still === null ? 'none' : 'an entry'})`)
      if (w === 1440) {
        // the companion as recorded, at both sizes, with the figure collapsed above it
        await traditionManifest(ctx, 'assert', { companion: COMPANION, instrument: FIG }, trad(SUN))
        await ctx.shot('yoga-figure-collapsed-1440', page.locator(`${VIEW} .yo-col2`))
      }
      // kept across a view switch and a tab switch (the kit keeps it per surface)
      await ctx.openTab('Overview')
      await ctx.openTab('Yogas')
      await page.locator(`${VIEW} .yo-col2`).waitFor()
      const afterView = await page.evaluate(readCol2)
      await toTab(ctx, POLAR)
      await ctx.openTab('Yogas')
      await page.locator(`${VIEW} .yo-col2`).waitFor()
      const otherTab = await page.evaluate(readCol2)
      await toTab(ctx, REF)
      await ctx.openTab('Yogas')
      await page.locator(`${VIEW} .yo-col2`).waitFor()
      ctx.check(
        afterView.collapsed && afterView.show === 'both' && otherTab.collapsed && otherTab.show === 'both',
        `collapsed at ${w} × ${h}: kept after a switch to Overview and back (${afterView.show}) and on the polar tab (${otherTab.show})`,
      )
      // Expand: the figure whole under its segment, its caption lines drawn again (the rev2 probe: all dropped)
      await collapse.click()
      await page.locator(`${FIG}:not(.inst-collapsed) .yf-cap`).waitFor()
      await settled(ctx, ID)
      const reopened = await page.evaluate(readViewBar)
      // the `Yogas view` segment never moves as the `Yoga detail` segment goes and comes back (IN-yoga §1)
      ctx.check(
        open?.detail === true && shut?.detail === false && reopened?.detail === true && sameBox(open, shut) && sameBox(open, reopened),
        `the view bar at ${w} × ${h}: the Yogas view segment at ${boxWords(open)} with the figure shown, ${boxWords(shut)} collapsed (no Yoga detail: ${shut?.detail === false}), ${boxWords(reopened)} expanded again`,
      )
      const x = await page.evaluate(readCol2)
      const f = await page.evaluate(readFigure)
      const e = await registry(ctx, ID)
      ctx.check(
        !x.collapsed && x.show === 'figure' && x.on === 'Yoga Figures' && x.cards === 'figure' && f.caption.length === 3 && f.caption.every((t) => t.length > 0) && e?.problems.length === 0,
        `expanded at ${w} × ${h}: the figure under the segment (${x.show}, ${x.on}), its caption's ${f.caption.length} lines drawn (${f.caption.join(' / ')}), its audit clean${e?.problems.length ? ` (${e.problems.slice(0, 2).join('; ')})` : ''}`,
      )
    }
    await segTo(ctx, 'conditions')
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Yoga Figures: verify() clean in North, South and East, 1440 and 1280, light and dark; S13-A1 (the edge from the measured row; below the key, or the caption’s last line, the rule line within the card’s own spacing)', async () => {
    await toYogas(ctx, REF)
    const styleWas = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.chartStyle)
    try {
      for (const style of ['North', 'South', 'East']) {
        await ctx.setStyle(style)
        await toYogas(ctx, null)
        // Updated (S13 2A-3): Kemadruma too, its failing clauses dashed with their badges (IN-yoga §13)
        for (const key of ['sunapha', 'gajakesari', 'kemadruma'])
          for (const w of AUDIT_WIDTHS)
            for (const t of THEMES) {
              const h = w === 1440 ? 900 : 800
              await ctx.setWindow(w, h)
              await ctx.setTheme(t.id)
              await pick(ctx, key)
              await auditOnce(ctx, `${style} ${key} at ${w} × ${h} ${t.label}`)
              // one form per graha in the card at every width (IN-yoga §2, §4; review 1 of wave 4: the ringed line wrote
              // the names at 1728 and the abbreviations at 1440, beside the badges' `2 from Mo`): Sunaphā's ringed line
              // names its grahas by the words their ringed tokens draw
              if (key === 'sunapha' && t.label === 'light') {
                const rf = await page.evaluate(ringedForms)
                ctx.check(rf.line !== null && rf.tokens.length > 0 && rf.words.join(' ') === rf.tokens.join(' '), `${style} ${key} at ${w} × ${h}: the ringed line “${rf.line}” names the ringed grahas as their tokens draw them (${rf.tokens.join(', ') || 'none ringed'})`)
              }
              const b = await page.evaluate(readBoxes)
              const row = await page.evaluate(readRow)
              // IN-yoga §1: column 2's one card, picked by the view bar's segment, at every size
              const place = 'segment'
              const want = placeOf(row.fill, row.rootW, row.inner)
              // the key: under a ring or a mark, directly under the legend (12 px; the caption's lines where no legend is
              // drawn, §2's order: the lines, the legend, the key); with nothing ringed and no mark (the time known) none
              // (§2, §13.7)
              const above = b.legend ?? b.lines
              const keyGap = above && b.key ? b.key.top - above.bottom : NaN
              const keyOk = b.ring || b.marks ? Math.abs(keyGap - 12) < 0.5 : b.key === null
              const foot = b.card && b.body ? b.card.bottom - b.body.bottom : NaN
              // S13-A1 as worded: below the key (or, with no key, the legend or the caption's last line) the next
              // content, the rule line, follows within the card's own spacing: the block's foot on the chart's last line
              // (the body's foot, to 1 px), so the space under it is the 6 px the card keeps between its body and its
              // rule line
              const last = b.key ?? above
              const under = b.rule && last ? b.rule.top - last.bottom : NaN
              const spacing = b.rule && b.body ? b.rule.top - b.body.bottom : NaN
              const a1 = Math.abs(under - spacing) <= 1 && Math.abs(spacing - 6) < 0.5
              ctx.check(
                row.place === place && want.place === place && b.s === want.s && Math.abs(b.body.height - (want.s + 2)) < 0.5 && keyOk && a1 && Math.abs(foot - 36) < 0.5,
                `S13-A1 ${style} ${key} at ${w} × ${h} ${t.label}: ${row.place} (${place}), s ${b.s} (${want.s} from the row's ${row.fill.toFixed(2)} px, the view's ${row.rootW.toFixed(0)}, column 2's inner ${row.inner.toFixed(0)}), the body ${b.body?.height.toFixed(2)} px (the chart's ${want.s + 2}), ${b.ring || b.marks ? `${b.ring ? `ringed ${b.ring}` : 'nothing ringed, marks drawn'}: the key ${keyGap.toFixed(2)} px under the ${b.legend ? 'legend' : "caption's lines"} (12)` : `nothing ringed, no mark: ${b.key === null ? 'no key' : 'a key drawn'} (none)`}; below the ${b.key ? 'key' : b.legend ? 'legend' : "caption's last line"} ${under.toFixed(2)} px to the rule line (the card's spacing under its body ${spacing.toFixed(2)}, 6; to 1 px); the card's foot ${foot.toFixed(2)} px below the body (6 + 18 + 12)`,
              )
              // the key's rows on one pitch (IN-yoga §2, §13.7; wave 3 review 1 #15: each row as tall as its sample, a
              // four-row key's baselines stepped 18, 19.5 and 20.5 px): every row whose words take one line one height,
              // its words on one baseline in it; a row whose words wrap that height or its lines' (whichever is more);
              // one gap between every two rows
              const kr = b.keyRows
              const one = kr.filter((q) => q.lines === 1)
              const gaps = kr.slice(1).map((q, i) => q.top - (kr[i].top + kr[i].h))
              const oneH = one.every((q) => Math.abs(q.h - one[0].h) <= 0.5)
              const oneBase = one.every((q) => Math.abs(q.base - one[0].base) <= 0.5)
              const wrapped = kr.filter((q) => q.lines > 1).every((q) => Math.abs(q.h - Math.max(one[0]?.h ?? 0, q.lines * q.lh)) <= 0.5)
              const oneGap = gaps.every((d) => Math.abs(d - gaps[0]) <= 0.5)
              ctx.check(
                kr.length === 0 || (one.length > 0 && oneH && oneBase && wrapped && oneGap),
                `${style} ${key} at ${w} × ${h} ${t.label}: the key's ${kr.length} rows each ${kr.map((q) => `${q.h.toFixed(2)}${q.lines > 1 ? ` (${q.lines} lines)` : ''}`).join(', ')} px high, their words' baselines ${kr.map((q) => q.base.toFixed(2)).join(', ')} px down them, ${gaps.map((d) => d.toFixed(2)).join(', ')} px apart (one-line rows one height and one baseline, a wrapped row its lines' height, one gap, to 0.5 px)`,
              )
              // every drawn badge's words inside its outline (§13.2: the advance and 4 px padding each side within the
              // box, the rect drawn 0.5 px inside it); the advances read here are the app's, as the unit tests' table is
              if (w === 1440 && t.label === 'light') {
                const bw = await page.evaluate(
                  (sel) =>
                    [...document.querySelectorAll(`${sel} .fbdg`)].map((g) => ({
                      words: g.querySelector('text')?.textContent ?? '',
                      len: g.querySelector('text')?.getComputedTextLength() ?? NaN,
                      box: Number(g.querySelector('rect')?.getAttribute('width') ?? NaN) + 1,
                    })),
                  SVG,
                )
                const tight = bw.filter((q) => !(q.len + 2 * 4 <= q.box + 0.05))
                ctx.check(tight.length === 0, `${style} ${key} at ${w} × ${h}: every badge's words inside its outline (advance + 2 × 4 px within the box): ${bw.map((q) => `“${q.words}” ${q.len.toFixed(3)} in ${q.box.toFixed(2)}`).join(', ') || 'no badge drawn'}`)
              }
              // East's Lagna cell: its dashes over the cell's own ground laid on the Lagna edge's band, not the Lagna's ink
              // (IN-yoga §13.1; review 3: dash against gap 1.48:1 in light, 1.01:1 in dark), 3:1 at least on the fill
              // and on the lit wash, for the dashed and the dotted edge
              if (style === 'East' && key === 'kemadruma') {
                const lg = await page.evaluate(lagnaGround, SVG)
                ctx.check(
                  !!lg && lg.shown && [lg.dash.ground, lg.dash.lit, lg.dot.ground, lg.dot.lit].every((v) => v >= 3),
                  `East's Lagna cell at ${w} × ${h} ${t.label}: ${lg ? `the underlay ${lg.fill} ${lg.shown ? 'shown' : 'held off'}; dashed ${lg.dash.ground}:1 on the fill, ${lg.dash.lit}:1 on the lit wash; dotted ${lg.dot.ground}:1, ${lg.dot.lit}:1 (3:1 at least)` : 'no underlay drawn'}`,
                )
              }
              if (key === 'gajakesari' && t.label === 'light') await ctx.shot(`yoga-figure-${style.toLowerCase()}-${w}`, page.locator(`${VIEW} .yo-col2`))
              if (key === 'gajakesari' && t.label === 'dark' && style === 'North') await ctx.shot(`yoga-figure-north-${w}-dark`, page.locator(`${VIEW} .yo-col2`))
              if (key === 'kemadruma') await ctx.shot(`yoga-marks-${style.toLowerCase()}-${w}-${t.label}`, page.locator(`${VIEW} .yo-col2`))
              if (key === 'sunapha' && t.label === 'dark') await ctx.shot(`yoga-marks-sunapha-${style.toLowerCase()}-${w}-dark`, page.locator(`${VIEW} .yo-col2`))
            }
      }
    } finally {
      await ctx.setStyle(styleWas[0].toUpperCase() + styleWas.slice(1))
      await ctx.setTheme('parchment-light')
      await ctx.setWindow(1440, 900)
    }
  })

  await ctx.step('Yoga Figures 2A-3: Show how (D, ⇧D, esc; IN-yoga §13.4): the clauses one by one, the hatch at each cancellation’s step only, each step’s reveal sought through its transitions, the foot block still from step to step, back, rest, and the step kept across a view switch', async () => {
    await toYogas(ctx, REF)
    await ctx.setWindow(1440, 900)
    // the reveal is seen to run (the motion steps' own setting)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await pick(ctx, 'kemadruma')
    const y = (await engineYogas(ctx, REF)).find((q) => q.key === 'kemadruma')
    const shown = shownOf(y)
    const n = shown.length + y.cancellations.length
    const rest = await page.evaluate(readMarks)
    const restFoot = await page.evaluate(footOf)
    const gaps = [{ at: 'rest', ...(await page.evaluate(footGaps)) }]
    // the step line's live region mounted, exposed and empty at rest, so step 1 is announced into a region that stood
    // before it (IN-yoga §13.4; review 3: it was hidden at rest)
    ctx.check(rest.howMounted && rest.how === null && restFoot.how === null, `Show how at rest: the step line's live region mounted (aria-live polite, not hidden) and empty`)
    const lineAt = (k) => page.waitForFunction((want) => document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line:not(:empty)')?.textContent.startsWith(want) === true, `Show how · ${k} of ${n} · `, { timeout: 3000 })
    await page.locator(`${FIG} button.yf-how`).focus()
    const bad = []
    const reveals = []
    const feet = []
    let opens = 0
    let wholes = 0
    // each step audited anew (IN-yoga §9: the audits scheduled at a step as at a draw), its entry pending at once after D
    const stale = []
    // each step's line as drawn and as heard
    const heardAt = []
    const heardBad = []
    for (let k = 1; k <= n; k++) {
      await page.evaluate(holdReveal, FIG)
      await page.keyboard.press('d')
      reveals.push({ k, ...(await page.evaluate(revealAt, FIG)) })
      if (!(await page.evaluate((id) => window.__verify?.instruments?.[id]?.pending === true, ID))) stale.push(k)
      await lineAt(k)
      await settled(ctx, ID)
      const m = await page.evaluate(readMarks)
      feet.push(await page.evaluate(footOf))
      gaps.push({ at: `step ${k}`, ...(await page.evaluate(footGaps)) })
      const cancel = k > shown.length ? y.cancellations[k - shown.length - 1] : null
      // the page audit at a cancellation's step reads its hatch, the step line and the key's hatch row (IN-yoga §9)
      if (cancel) {
        const e = await registry(ctx, ID)
        if (!e || e.problems.length > 0) bad.push(`step ${k}: the audit ${e ? e.problems.slice(0, 2).join('; ') : 'not registered'}`)
      }
      // the marks of the shown clauses up to step k (all of them at a cancellation's step), never one past it
      const upTo = shown.slice(0, Math.min(k, shown.length))
      const want = [...new Set(upTo.flatMap((c) => c.refs?.houses ?? []))].sort((a, b) => a - b)
      const marked = [...new Set([...m.lit, ...m.dash, ...m.dot])].sort((a, b) => a - b)
      const hatch = cancel ? cancel.houses.length : 0
      if (marked.join() !== want.join() || m.hatched !== hatch || m.button !== (k === n ? 'Done' : 'Next step'))
        bad.push(`step ${k}: marked ${marked} (${want}), ${m.hatched} hatched (${hatch}), the button “${m.button}”`)
      // the hatch whole where the cancellation applies (or holds), broken where it does not: its pattern's lines dashed
      // 2.5 / 2.5 (IN-yoga §13.1; review 3: CHART1's first cancellation, which does not hold, was hatched whole)
      const open = m.hatches.filter((x) => x.open)
      const whole = m.hatches.filter((x) => !x.open)
      const wantOpen = cancel && !cancel.applies ? hatch : 0
      if (open.length !== wantOpen || whole.length !== hatch - wantOpen || open.some((x) => x.dash !== '2.5px, 2.5px') || whole.some((x) => x.dash !== 'none'))
        bad.push(`step ${k}: hatches ${JSON.stringify(m.hatches)} (${hatch - wantOpen} whole, ${wantOpen} broken)`)
      opens += open.length
      wholes += whole.length
      // the listed clauses step with their marks, and the key keys only what shows at the step (IN-yoga §13.3, §13.7)
      const ids = upTo.map((c) => `${y.key}/${c.id}`)
      if (m.listed.some((key) => !ids.includes(key))) bad.push(`step ${k}: listed ${m.listed.join(' ')} past the step (${ids.join(' ')})`)
      if (m.keyRows.join() !== keyRowsOf(m).join()) bad.push(`step ${k}: key rows ${m.keyRows.join(' ')} (drawn: ${keyRowsOf(m).join(' ')})`)
      // the step heard in the spoken list's words, the drawn runs (the chart's abbreviations: `from As`) aria-hidden, and
      // the legend's option for the step named by the same words (IN-yoga §13.4, §13.10; review 2 of wave 4: the live
      // region said `from Mo`, `Ma lord of 5`): `Show how · k of n · ` and a line of the spoken list, after a
      // cancellation's line on an absent yoga the note that none is in force
      const ln = await page.evaluate(readHowRung)
      const spoken = await page.evaluate(spokenOf, FIG)
      const lead = `Show how · ${k} of ${n} · `
      const said = ln.heard.startsWith(lead) ? ln.heard.slice(lead.length) : null
      const note = ` ${CANCEL_ABSENT}`
      const sentence = said === null || !(cancel && !y.present) ? said : said.endsWith(note) ? said.slice(0, -note.length) : null
      const option = sentence === null ? 0 : await page.locator(`${FIG} .yf-leg`).getByRole('option', { name: sentence, exact: true }).count()
      heardAt.push(`${k}: drawn “${ln.shown}”, heard “${ln.heard}”`)
      if (!ln.hiddenShown || sentence === null || !spoken.includes(sentence) || ABBR.test(ln.heard) || option !== 1)
        heardBad.push(`step ${k}: drawn “${ln.shown}”${ln.hiddenShown ? '' : ' (not aria-hidden)'}, heard “${ln.heard}”${sentence !== null && !spoken.includes(sentence) ? ', not a line of the spoken list' : ''}, ${option} legend options so named`)
      if (k === 1) await ctx.shot('yoga-how-step1', page.locator(`${VIEW} .yo-col2`))
      if (cancel && k === shown.length + 1) {
        await ctx.shot('yoga-how-cancel', page.locator(`${VIEW} .yo-col2`))
        // the hatch and the pending rows in dark too (their ink against the dark ground), the step kept
        await ctx.setTheme('parchment-dark')
        await settled(ctx, ID)
        await ctx.shot('yoga-how-cancel-dark', page.locator(`${VIEW} .yo-col2`))
        await ctx.setTheme('parchment-light')
        await settled(ctx, ID)
        await page.locator(`${FIG} button.yf-how`).focus()
      }
    }
    ctx.check(stale.length === 0, `Show how: each of the ${n} steps audited anew, the registry's entry pending at once after D${stale.length ? ` (not at steps ${stale.join(', ')})` : ''}`)
    ctx.check(
      heardBad.length === 0 && heardAt.some((x) => /\bAs\b/.test(x.split(', heard')[0]) && /the Lagna/.test(x.split(', heard')[1])),
      `Show how on Kemadruma: each of the ${n} steps heard in the spoken list's words, no abbreviation, its drawn runs aria-hidden, its legend option named by them, and a step drawing the Lagna as As heard “the Lagna” (${heardAt.join('; ')})${heardBad.length ? ` (${heardBad.slice(0, 3).join('; ')})` : ''}`,
    )
    ctx.check(
      bad.length === 0 && opens > 0 && wholes > 0,
      `Show how on Kemadruma: ${n} steps (${shown.length} clauses, ${y.cancellations.length} cancellations: ${y.cancellations.map((c) => (c.applies ? 'holds' : 'does not hold')).join(', ')}), D at each: the marks of the clauses so far, a cancellation's bhāvas hatched at its step only, whole where it holds (${wholes}) and broken where not (${opens}), the step line and the button in words${bad.length ? ` (${bad.slice(0, 3).join('; ')})` : ''}`,
    )
    // the reveal run at every step (INSTRUMENTS-PORT §4.7): each transition the key started caught as it ran, sought to
    // 0, half and the whole of its duration; every one of opacity; a chart mark arriving over --dur-explain on
    // --ease-enter, 0 → its easing's half-way value → 1, one leaving (`.off`: a later step's at step 1, the last
    // cancellation's hatch at the next) over --dur-quick on --ease-exit at 1 less its easing's value; a legend or key row
    // the same between its pending opacity (0.38) and 1; at a cancellation's step its hatch among the arriving, and at a
    // later cancellation's the earlier hatch leaving
    const tk = reveals[0].tokens
    const midIn = bezier(tk.enter) ? easeAt(tk.enter, 0.5) : NaN
    const midOut = bezier(tk.exit) ? 1 - easeAt(tk.exit, 0.5) : NaN
    const offReveal = reveals.flatMap(({ k, anims }) => {
      const out = []
      const hatches = (off) => anims.filter((a) => a.off === off && a.target.startsWith('polygon.hatch'))
      if (anims.length === 0) out.push(`step ${k}: no transition ran`)
      for (const a of anims) {
        // a chart mark held off at 0, a caption row pending at the kit's reveal opacity (IN-yoga §13.4)
        const low = a.pend ? PENDING : 0
        const [dur, ease, mid] = a.off ? [tk.quick, tk.exit, 1 - (1 - low) * (1 - midOut)] : [tk.explain, tk.enter, low + (1 - low) * midIn]
        // at 0 the opacity it leaves (an arriving mark's held value, a leaving one's 1), at the whole the one it lands on
        const [from, to] = a.off ? [1, low] : [low, 1]
        if (a.kind !== 'CSSTransition' || a.prop !== 'opacity' || Math.abs(a.dur - dur) >= 0.5 || !sameEasing(a.easing, ease) || !(Math.abs(a.opacity - mid) <= 0.02) || !(Math.abs(a.from - from) <= 0.02) || !(Math.abs(a.to - to) <= 0.02))
          out.push(`step ${k}: ${a.kind} ${a.prop} on ${a.target} over ${a.dur} ms on ${a.easing}, its opacity ${a.from.toFixed(3)} → ${a.opacity.toFixed(3)} → ${a.to.toFixed(3)} (${from} → ${mid.toFixed(3)} → ${to})`)
      }
      if (k > shown.length && hatches(false).length !== y.cancellations[k - shown.length - 1].houses.length) out.push(`step ${k}: ${hatches(false).length} hatches arriving`)
      if (k > shown.length + 1 && hatches(true).length !== y.cancellations[k - shown.length - 2].houses.length) out.push(`step ${k}: ${hatches(true).length} hatches leaving`)
      return out
    })
    const count = (off) => reveals.map(({ anims }) => anims.filter((a) => a.off === off).length).join(' ')
    ctx.check(
      midIn > 0 && midOut > 0 && tk.explain > 0 && tk.explain <= 480 && offReveal.length === 0,
      `Show how's reveal at each of the ${n} steps, sought to 0, half and the whole: arriving ${count(false)}, over ${tk.explain} ms on ${tk.enter} (0 → ${midIn.toFixed(3)} → 1, a caption row from ${PENDING}); leaving ${count(true)}, over ${tk.quick} ms on ${tk.exit} (1 → ${midOut.toFixed(3)} → 0, a caption row to ${PENDING}); every one opacity${offReveal.length ? ` (off: ${offReveal.slice(0, 4).join('; ')})` : ''}`,
    )
    // the hatch is a mark of its step (IN-yoga §13.1): drawn at every step, held off but at its own, at opacity 1 there
    const hatchNow = await page.evaluate(() => {
      const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"]')
      const all = [...(card?.querySelectorAll('svg.chart-svg g.hatches polygon.hatch') ?? [])]
      const on = all.filter((h) => !h.classList.contains('off'))
      return { n: all.length, on: on.length, opacity: on.map((h) => getComputedStyle(h).opacity) }
    })
    const lastCancel = y.cancellations[y.cancellations.length - 1]
    ctx.check(
      hatchNow.n === y.cancellations.reduce((a, c) => a + c.houses.length, 0) && hatchNow.on === (lastCancel?.houses.length ?? 0) && hatchNow.opacity.every((o) => o === '1'),
      `the cancellations' hatches: ${hatchNow.n} drawn at every step, ${hatchNow.on} shown at the last step (its own), at opacity ${hatchNow.opacity.join(' ')}`,
    )
    await page.keyboard.press('Shift+D')
    await lineAt(n - 1)
    await settled(ctx, ID)
    feet.push(await page.evaluate(footOf))
    // the step line 4 px under the column's head and above the foot block; the foot block (the lines, the legend and the
    // key, its rows pending in their places) still from step to step, ⇧D included, the key's foot where it stands at rest
    // (on the chart's last line); IN-yoga §13.4, §13.7
    const moved = feet.map((f, i) => (strip(f) === strip(feet[0]) ? null : `${i < n ? `step ${i + 1}` : '⇧D'}: ${strip(f)}`)).filter((v) => v !== null)
    const headless = feet.map((f, i) => headed(f, i < n ? `step ${i + 1}` : '⇧D')).filter((v) => v !== null)
    ctx.check(
      moved.length === 0 && headless.length === 0 && feet[0].key !== null && feet[0].key[1] === restFoot.key?.[1],
      `Show how's foot block still over ${feet.length} steps (${strip(feet[0])}; at rest ${strip(restFoot)}), the key's foot at ${feet[0].key?.[1]} as at rest (${restFoot.key?.[1]}); the step line 4 px under the column's head (${feet[0].how} in ${feet[0].cap}) above the block${moved.length ? ` (moved: ${moved.slice(0, 3).join('; ')})` : ''}${headless.length ? ` (${headless.slice(0, 3).join('; ')})` : ''}`,
    )
    // no band between the foot block's texts at rest or at any step (IN-yoga §2, §13.4: a row a step does not show
    // stands pending, never blank), and the focused legend's box holds its rows, no blank (§13.10)
    const bands = gaps.filter((g) => g.max > BAND_MAX || g.ring > 2).map((g) => `${g.at}: ${g.max} px between “${g.above}” and “${g.below}”, the legend's box ${g.ring} px past its rows and heads`)
    ctx.check(gaps.length === n + 1 && bands.length === 0, `Show how on Kemadruma at 1440: no band between the foot block's texts at rest and at each of ${n} steps (the widest gap ${Math.max(...gaps.map((g) => g.max))} px, at most a line and the block's gap, ${BAND_MAX} px), the legend's box on its rows and heads${bands.length ? ` (${bands.slice(0, 3).join('; ')})` : ''}`)
    // the step after the last returns to rest (IN-yoga §13.4): D at Done, then a click on Done after n clicks
    const toRest = async () => {
      await page.waitForFunction(() => document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')?.textContent === '', null, { timeout: 3000 })
      await settled(ctx, ID)
      return page.evaluate(readMarks)
    }
    const atRest = (m) => m.how === null && m.button === 'Show how' && m.hatched === 0 && JSON.stringify({ ...m, how: null, button: null }) === JSON.stringify({ ...rest, how: null, button: null })
    await page.keyboard.press('d')
    await lineAt(n)
    const doneKey = (await page.evaluate(readMarks)).button
    await page.keyboard.press('d')
    const byKey = await toRest()
    const howBtn = page.locator(`${FIG} button.yf-how`)
    for (let k = 1; k <= n; k++) {
      await howBtn.click()
      await lineAt(k)
    }
    const doneClick = (await page.evaluate(readMarks)).button
    await howBtn.click()
    const byClick = await toRest()
    ctx.check(
      doneKey === 'Done' && atRest(byKey) && doneClick === 'Done' && atRest(byClick),
      `the step after the last returns to rest: D at “${doneKey}” (the button “${byKey.button}”, ${byKey.hatched} hatched, every mark as at rest: ${atRest(byKey)}), and a click on “${doneClick}” after ${n} clicks (the button “${byClick.button}”, every mark as at rest: ${atRest(byClick)})`,
    )
    await page.keyboard.press('d')
    await lineAt(1)
    await page.keyboard.press('Escape')
    const back = await toRest()
    ctx.check(atRest(back), `⇧D steps back to ${n - 1} of ${n}; esc at step 1 returns to rest: every mark as before, no hatch, the button “${back.button}”`)
    // reduced motion (INSTRUMENTS-PORT §6.5: Show how's steps are discrete): D lands its step with no transition in the
    // card, two frames on every mark and row of the step at opacity 1
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.keyboard.press('d')
    const discrete = await page.evaluate(
      (card) =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const el = document.querySelector(card)
              const anims = document.getAnimations().filter((a) => el?.contains(a.effect?.target ?? null))
              const shown = [...(el?.querySelectorAll('svg.chart-svg .fig-m:not(.off), .yf-m:not(.off)') ?? [])]
              resolve({ anims: anims.length, shown: shown.length, faint: shown.filter((e) => getComputedStyle(e).opacity !== '1').length, off: el?.querySelectorAll('svg.chart-svg .fig-m.off').length ?? 0 })
            }),
          ),
        ),
      FIG,
    )
    await lineAt(1)
    await page.keyboard.press('Escape')
    await toRest()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    ctx.check(
      discrete.anims === 0 && discrete.shown > 0 && discrete.faint === 0 && discrete.off > 0,
      `reduced motion: D lands step 1 at once, two frames on ${discrete.anims} transitions in the card, ${discrete.shown} marks and rows shown, ${discrete.faint} of them below opacity 1, ${discrete.off} later marks held off`,
    )
    // the step is kept per tab: a view switch and back finds step 2, drawn as the step's reveal left it (its last frame,
    // the transitions run to their ends, is the cold render's: the chart's and the caption column's markup)
    await page.keyboard.press('d')
    await page.keyboard.press('d')
    await lineAt(2)
    await settled(ctx, ID)
    const markup = (card) => {
      const el = document.querySelector(card)
      for (const a of document.getAnimations()) if (el?.contains(a.effect?.target ?? null)) a.finish()
      return `${el?.querySelector('figure.chart')?.outerHTML ?? ''}${el?.querySelector('.yf-cap')?.outerHTML ?? ''}`
    }
    const lastFrame = await page.evaluate(markup, FIG)
    // the step line as it stands: its words, its rung (none: its full words) and its title
    const stepLine = () =>
      page.evaluate(() => {
        const p = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')
        return { text: p?.textContent ?? '', rung: p?.getAttribute('data-rung') ?? null, title: p?.getAttribute('title') ?? null }
      })
    const line2 = await stepLine()
    const sameStep = (x) => x.text === line2.text && x.rung === line2.rung && x.title === line2.title
    const said = (x) => `“${x.text}”, rung ${x.rung ?? 'full'}`
    await ctx.openTab('Overview')
    await toYogas(ctx, null)
    await showFigure(ctx)
    const keptLine = await stepLine()
    const coldStep = await page.evaluate(markup, FIG)
    ctx.check(
      line2.text.startsWith(`Show how · 2 of ${n} · `) && sameStep(keptLine),
      `R-Q: Show how's step kept across a view switch, its line as it stood (${said(line2)}; after the switch ${said(keptLine)})`,
    )
    ctx.check(lastFrame.length > 0 && lastFrame === coldStep, `Show how's step 2: its last frame's markup (the chart and the caption column) is the cold render's after a view switch${lastFrame === coldStep ? '' : ` (${firstDifference(lastFrame, coldStep)})`}`)
    // and per tab: the polar tab's figure at rest while this tab stands at step 2, which a tab switch back finds again
    await toYogas(ctx, POLAR)
    const polar = await page.evaluate(readMarks)
    await toYogas(ctx, REF)
    const kept2 = await stepLine()
    // the line exactly as it stood, words, rung and title (review 1 of wave 3: a prefix let the shortened rung
    // `Show how · 2 of 5 · fails`, the regression of the second review, pass)
    ctx.check(
      polar.how === null && polar.button === 'Show how' && sameStep(kept2),
      `R-Q: Show how's step per tab: the polar tab at rest (“${polar.how ?? 'no step line'}”, the button “${polar.button}”), the reference tab again at step 2, its line as it stood (${said(line2)}; after the tab switch ${said(kept2)})`,
    )
    // an Escape the chart handles (from a graha back to its house) is the chart's alone: the step kept (IN-yoga §5,
    // §13.4; review 3: the same Escape also reset Show how)
    const moon = await page.locator(`${SVG} g.lbl[data-kind="natal"][data-point="Mo"]`).getAttribute('data-sign')
    await page.locator(`${SVG} [data-hit="${moon}"]`).focus()
    let onMoon = ''
    for (let i = 0; i < 12 && !onMoon.startsWith('Moon'); i++) {
      await page.keyboard.press('ArrowDown')
      onMoon = await page.evaluate(liveText)
    }
    await page.keyboard.press('Escape')
    const toHouse = await page.evaluate(liveText)
    const afterEsc = await page.evaluate(readMarks)
    ctx.check(
      onMoon.startsWith('Moon') && /^House \d+$/.test(toHouse) && afterEsc.how?.startsWith(`Show how · 2 of ${n} · `) === true,
      `Escape on the Moon at step 2: the chart's, back to its house (“${toHouse}”), Show how kept (“${afterEsc.how}”)`,
    )
    // every yoga change clears the step: from step 2 to Sunaphā, at rest; back to Kemadruma, at rest again (review 3: D D,
    // Sunaphā, Kemadruma came back at step 2)
    await pick(ctx, 'sunapha')
    const fresh = await page.evaluate(readMarks)
    await pick(ctx, 'kemadruma')
    const again = await page.evaluate(readMarks)
    ctx.check(
      fresh.how === null && fresh.button === 'Show how' && again.how === null && again.button === 'Show how',
      `a yoga change clears Show how: Sunaphā at rest (“${fresh.how ?? 'no step line'}”, the button “${fresh.button}”), Kemadruma again at rest (“${again.how ?? 'no step line'}”, the button “${again.button}”)`,
    )
  })

  await ctx.step('Yoga Figures: the legend (IN-yoga §13.10, ruling C13): every Show how step a row once for every yoga, one ChartView render per yoga change; Enter isolates a clause (its marks alone) or hatches a cancellation, Enter again or esc clears, a click toggles; at a Show how step the later rows pending and skipped; the spoken list the drawing’s description, in the browser’s tree too; every listed key with its effect, its default prevented; an isolated row kept per tab, D from it to step 1, a yoga change clearing it; the yoga shown picked again changing nothing', async () => {
    await toYogas(ctx, REF)
    await ctx.setWindow(1440, 900)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const eng = await engineYogas(ctx, REF)
    // every step a row once, the legend's lines and the listed lines together; none pending or selected at rest; one
    // ChartView render per yoga change (IN-yoga §9: the chart's report stored without rendering the chart again)
    const verifyKey = await page.locator(`${FIG} figure.chart`).getAttribute('data-verify')
    const renders = () => page.evaluate((k) => window.__chartVerify?.charts?.[k]?.renders ?? NaN, verifyKey)
    const cover = []
    const extra = []
    let rows = 0
    for (const y of eng) {
      const was = await selectedKey(ctx)
      const r0 = await renders()
      await pick(ctx, y.key)
      const r1 = await renders()
      if (was !== y.key && r1 - r0 !== 1) extra.push(`${y.key}: ${r1 - r0}`)
      const l = await page.evaluate(readLegend)
      const n = shownOf(y).length + y.cancellations.length
      const got = l.rows.map((r) => r.step).sort((a, b) => a - b)
      if (got.join() !== Array.from({ length: n }, (_, i) => i + 1).join()) cover.push(`${y.key}: rows at steps ${got.join(' ') || 'none'} (${n} steps)`)
      if (n > 0 && (l.role !== 'listbox' || !l.stop || !l.name?.startsWith('Figure legend'))) cover.push(`${y.key}: the legend ${l.role}, ${l.stop ? 'a Tab stop' : 'no Tab stop'}, named “${l.name}”`)
      if (l.rows.some((r) => r.off || r.hidden || r.selected)) cover.push(`${y.key}: a row pending or selected at rest`)
      rows += l.rows.length
    }
    ctx.check(cover.length === 0 && rows > 0, `the legend over ${eng.length} yogas: ${rows} rows, each Show how step one row (a clause or a cancellation), one Tab stop, none pending or selected at rest${cover.length ? ` (${cover.slice(0, 4).join('; ')})` : ''}`)
    ctx.check(extra.length === 0, `one ChartView render per yoga change over ${eng.length} yogas (IN-yoga §9)${extra.length ? ` (renders: ${extra.slice(0, 6).join('; ')})` : ''}`)
    // the card's spoken list is the drawing's details (IN-yoga §5, IK.md §11): the chart's svg points at it with
    // aria-details, never aria-describedby, and the list is not aria-hidden (fix after review 2: it was the drawing's
    // description, aria-hidden, and Chromium cuts a description after about a hundred nodes)
    const desc = await page.evaluate(() => {
      const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"]')
      const ul = card?.querySelector('ul.inst-spoken')
      const svg = card?.querySelector('svg.chart-svg')
      return { id: ul?.id ?? null, hidden: ul?.getAttribute('aria-hidden') ?? null, items: ul?.querySelectorAll('li').length ?? 0, details: svg?.getAttribute('aria-details') ?? null, by: svg?.getAttribute('aria-describedby') ?? null }
    })
    ctx.check(!!desc.id && desc.details === desc.id && desc.by === null && desc.hidden === null && desc.items > 0, `the spoken list (${desc.items} lines) is the drawing's details (aria-details “${desc.details}”, the list “${desc.id}”; aria-describedby ${desc.by}, the list's aria-hidden ${desc.hidden})`)
    // and the list as the browser's accessibility tree holds it (the kit's spokenInTree): every line reached, in order,
    // and no description in the card cut short (review 1: only the wiring was read, so a list the browser dropped passed)
    const tree = await spokenInTree(ctx, ID)
    const flatAx = (t) => t.replace(/\s+/g, ' ').trim()
    const axOff = tree?.lines ? tree.want.findIndex((l, i) => flatAx(l) !== flatAx(tree.lines[i] ?? '')) : -1
    ctx.check(
      !!tree && tree.want.length > 0 && tree.lines !== null && tree.lines.length === tree.want.length && axOff < 0 && tree.cut.length === 0,
      `the spoken list in the browser's accessibility tree: each of its ${tree?.want.length ?? 0} lines reached in order${!tree ? ' (no card on screen)' : tree.lines === null ? ' (not in the tree)' : axOff >= 0 ? ` (line ${axOff + 1} reads “${(tree.lines[axOff] ?? '').slice(0, 60)}” for “${tree.want[axOff].slice(0, 60)}”)` : tree.lines.length !== tree.want.length ? ` (${tree.lines.length} reached)` : ''}, no description cut short${tree?.cut.length ? ` (${tree.cut.slice(0, 3).join('; ')})` : ''}`,
    )
    // Enter on each row in turn, from Home by ↓: a clause's marks alone (its bhāvas, its badge), a cancellation's hatch
    // over every clause's marks; Enter again on the row clears; the step line names the row
    const howText = () => page.evaluate(() => document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')?.textContent ?? '')
    // the step line's words begin with `want` (the empty line: exactly empty)
    const lineIs = (want) =>
      page.waitForFunction(
        (w) => {
          const t = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')?.textContent ?? ''
          return w === '' ? t === '' : t.startsWith(w)
        },
        want,
        { timeout: 3000 },
      )
    const marked = (m) => [...new Set([...m.lit, ...m.dash, ...m.dot])].sort((a, b) => a - b)
    const same = (m, rest) => m.how === null && JSON.stringify({ ...m, how: null }) === JSON.stringify({ ...rest, how: null })
    for (const key of ['raja:Ma-Ve', 'kemadruma']) {
      const y = eng.find((q) => q.key === key)
      const shown = shownOf(y)
      const n = shown.length + y.cancellations.length
      await pick(ctx, key)
      const rest = await page.evaluate(readMarks)
      const leg = await page.evaluate(readLegend)
      const order = leg.rows.map((r) => r.step)
      // each option named by its step's line of the spoken list, the drawn runs (`Ma lord of 5`) aria-hidden (IN-yoga
      // §13.10; review 2 of wave 4: an option was named by its abbreviations)
      const spokenLegend = await page.evaluate(spokenOf, FIG)
      const unheard = leg.rows.filter((r) => !r.drawnHidden || !spokenLegend.includes(r.heard) || ABBR.test(r.heard))
      ctx.check(
        leg.rows.length > 0 && unheard.length === 0,
        `${key}'s legend: each of its ${counted(leg.rows.length, 'option')} named by its step's line of the spoken list, no abbreviation heard, its drawn runs aria-hidden (${leg.rows.map((r) => `${r.step} “${r.heard}”`).join('; ')})${unheard.length ? ` (${unheard.length} not: ${unheard.slice(0, 2).map((r) => `${r.step} “${r.heard}”${r.drawnHidden ? '' : ' drawn runs heard'}`).join('; ')})` : ''}`,
      )
      // the legend's lines laid out as §13.10 lays them: rows whole or boxed over lines of their own, none cut at a
      // break, each comma its row's last glyph, no line ending on a head's separator, every continuation at its line's
      // hang
      const lay = await page.evaluate(legendBreaks)
      // two rows on one line apart by their grounds alone, about a word space (review 2 of wave 3: Rāja Ma–Ve's
      // `Ve lord of 4,  Ma–Ve one sign` read as a double space at 1440)
      ctx.check(
        lay.problems.length === 0 && lay.counts.whole > 0 && (key !== 'raja:Ma-Ve' || (lay.counts.boundaries > 0 && lay.counts.spaced > 0)),
        `${key}'s legend laid out: ${counted(lay.counts.lines, 'line')}, ${counted(lay.counts.whole, 'row')} whole and ${lay.counts.long} boxed over lines of their own, none cut at a break; ${counted(lay.counts.cleared, "row's", "rows'")} words 1 px or more inside their boxes; ${counted(lay.counts.commas, 'comma')}${each(lay.counts.commas)} its row's last glyph, tight to its words; ${counted(lay.counts.beside, 'head')} clear of the row beside ${them(lay.counts.beside)}; ${counted(lay.counts.continuations, 'continuation')}${each(lay.counts.continuations)} at its line's hang; ${counted(lay.counts.boundaries, 'row')} after another on its line, the boxes meeting, ${lay.gaps.length ? `the gaps ${lay.gaps.join(', ')} px against the word space ${lay.space} (to 1 px)` : `no gap to hold against the word space ${lay.space}`}; ${counted(lay.counts.spaced, 'pair')} of rows with a space between them in the legend's text${lay.problems.length ? ` (${lay.problems.slice(0, 3).join('; ')})` : ''}`,
      )
      const box = page.locator(`${FIG} .yf-leg`)
      await box.focus()
      await page.keyboard.press('Home')
      // the listbox's focus ring whole: no clipping ancestor up to the view cuts its outline (§13.10; green-r1 cut its
      // right side at the card body's edge)
      const ring = await page.evaluate(() => {
        const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"]')
        const box = card?.querySelector('.yf-leg')
        if (!box) return { visible: false, out: 0, cuts: ['no legend'] }
        const cs = getComputedStyle(box)
        const out = cs.outlineStyle === 'none' ? 0 : parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset)
        const r = box.getBoundingClientRect()
        const cuts = []
        for (let e = box.parentElement; e && !e.matches('.view-yogas'); e = e.parentElement) {
          const s = getComputedStyle(e)
          if (s.overflowX === 'visible' && s.overflowY === 'visible') continue
          const c = e.getBoundingClientRect()
          const l = c.left + e.clientLeft
          const t = c.top + e.clientTop
          const past = [l - (r.left - out), r.right + out - (l + e.clientWidth), t - (r.top - out), r.bottom + out - (t + e.clientHeight)].map((v) => Math.max(0, v))
          if (past.some((v) => v > 0.5)) cuts.push(`${e.className} by ${past.map((v) => v.toFixed(1)).join('/')} px (left/right/top/bottom)`)
        }
        return { visible: box.matches(':focus-visible'), out, cuts }
      })
      ctx.check(ring.visible && ring.out > 0 && ring.cuts.length === 0, `${key}'s legend: its keyboard focus ring (${ring.out} px out from the box) whole, no clipping ancestor cutting it${ring.visible ? '' : ' (not :focus-visible)'}${ring.cuts.length ? ` (cut by ${ring.cuts.join('; ')})` : ''}`)
      const bad = []
      let isolated = 0
      let hatchedRows = 0
      for (const [i, k] of order.entries()) {
        if (i > 0) await page.keyboard.press('ArrowDown')
        const before = await page.evaluate(readLegend)
        if (before.active !== k || !before.focused) bad.push(`row ${i + 1}: active step ${before.active} (${k}), focused ${before.focused}`)
        await page.keyboard.press('Enter')
        const cancel = k > shown.length ? y.cancellations[k - shown.length - 1] : null
        await lineIs(`${cancel ? 'Hatched' : 'Isolated'} · ${k} of ${n} · `)
        await settled(ctx, ID)
        const m = await page.evaluate(readMarks)
        const l = await page.evaluate(readLegend)
        const sel = l.rows.filter((r) => r.selected).map((r) => r.step)
        if (sel.join() !== String(k)) bad.push(`step ${k}: selected ${sel.join(' ') || 'none'}`)
        if (cancel) {
          // every clause's marks, the cancellation's bhāvas hatched (whole where it holds, broken where not)
          const want = [...new Set(shown.flatMap((c) => c.refs?.houses ?? []))].sort((a, b) => a - b)
          if (marked(m).join() !== want.join() || m.hatched !== cancel.houses.length || m.hatches.some((h) => h.open === cancel.applies)) bad.push(`step ${k} (a cancellation): marked ${marked(m)} (${want}), ${m.hatched} hatched (${cancel.houses.length}, ${cancel.applies ? 'whole' : 'broken'})`)
          hatchedRows++
        } else {
          // the clause's own bhāvas and badge alone
          const c = shown[k - 1]
          const want = [...new Set(c.refs?.houses ?? [])].sort((a, b) => a - b)
          const badge = `${key}/${c.id}`
          const badges = rest.badges.includes(badge) ? [badge] : []
          if (marked(m).join() !== want.join() || m.badges.join() !== badges.join() || m.hatched !== 0) bad.push(`step ${k} (${c.id}): marked ${marked(m)} (${want}), badges ${m.badges.join(' ') || 'none'} (${badges.join(' ') || 'none'}), ${m.hatched} hatched`)
          isolated++
        }
        await page.keyboard.press('Enter')
        await lineIs('')
        await settled(ctx, ID)
        const cleared = await page.evaluate(readMarks)
        if (!same(cleared, rest)) bad.push(`step ${k}: Enter again left “${await howText()}”`)
      }
      ctx.check(bad.length === 0 && isolated > 0 && (key !== 'kemadruma' || hatchedRows === y.cancellations.length), `${key}'s legend: ${order.length} rows by Home and ↓, Enter on each: ${isolated} clauses isolated (their bhāvas and badges alone), ${hatchedRows} cancellations hatched over every clause's marks, the step line naming each; Enter again clears${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
      // esc clears an isolated row (and is the legend's then); a click toggles a row
      await page.keyboard.press('End')
      await page.keyboard.press('Enter')
      await lineIs(order.at(-1) > shown.length ? 'Hatched · ' : 'Isolated · ')
      await page.keyboard.press('Escape')
      await lineIs('')
      await settled(ctx, ID)
      const escaped = await page.evaluate(readMarks)
      const opt = page.locator(`${FIG} .yf-leg [role="option"][data-step="${order[0]}"]`)
      // a click isolates the row and a second click at the same point clears it: the row stands still under the pointer,
      // the foot block holding the key's rows of every step at rest too (IN-yoga §13.4, §13.7; fix after review 2: the
      // block rose 64 px at the first isolation, so the second click landed on another row)
      const at0 = await opt.boundingBox()
      const point = { x: at0.x + Math.min(6, at0.width / 2), y: at0.y + at0.height / 2 }
      await page.mouse.click(point.x, point.y)
      await lineIs(`${order[0] > shown.length ? 'Hatched' : 'Isolated'} · ${order[0]} of ${n} · `)
      await settled(ctx, ID)
      const at1 = await opt.boundingBox()
      const clicked = (await page.evaluate(readLegend)).rows.filter((r) => r.selected).map((r) => r.step)
      await page.mouse.click(point.x, point.y)
      await lineIs('')
      await settled(ctx, ID)
      const at2 = await opt.boundingBox()
      const unclicked = await page.evaluate(readMarks)
      const still = [at1, at2].every((b) => Math.abs(b.x - at0.x) <= 0.5 && Math.abs(b.y - at0.y) <= 0.5)
      ctx.check(
        same(escaped, rest) && clicked.join() === String(order[0]) && same(unclicked, rest) && still,
        `${key}'s legend: esc on an isolated row clears it (every mark as at rest: ${same(escaped, rest)}); a click isolates step ${clicked.join(' ')}, a second click at the same point clears (${same(unclicked, rest)}); the row stood still under the pointer (y ${at0.y.toFixed(1)}, ${at1.y.toFixed(1)}, ${at2.y.toFixed(1)})`,
      )
      if (key === 'raja:Ma-Ve') {
        await opt.click()
        await lineIs('Isolated · ')
        await ctx.shot('yoga-legend-isolated', page.locator(`${VIEW} .yo-col2`))
        await opt.click()
        await lineIs('')
      }
    }
    // Show how and the legend: at step 1 every later row pending (aria-hidden) and skipped by the keys; esc on the
    // legend, with no row isolated, is the card's (Show how back to rest)
    const kem = eng.find((q) => q.key === 'kemadruma')
    const box = page.locator(`${FIG} .yf-leg`)
    await box.focus()
    await page.keyboard.press('d')
    await lineIs('Show how · 1 of ')
    await page.keyboard.press('End')
    const at1 = await page.evaluate(readLegend)
    const wrong = at1.rows.filter((r) => (r.step > 1) !== (r.off && r.hidden))
    await ctx.shot('yoga-legend-how-step1', page.locator(`${VIEW} .yo-col2`))
    await page.keyboard.press('Escape')
    await lineIs('')
    ctx.check(
      wrong.length === 0 && at1.active === 1 && at1.rows.length === shownOf(kem).length + kem.cancellations.length,
      `the legend at Show how's step 1: the ${at1.rows.length - 1} later rows pending and aria-hidden, End on the last row shown (step ${at1.active}); esc on the legend back to rest${wrong.length ? ` (${wrong.map((r) => `${r.step}${r.off ? ' off' : ''}${r.hidden ? ' hidden' : ''}`).join(', ')})` : ''}`,
    )
    // every key the legend and the card list, each with its effect and its default prevented (IN-yoga §5, §13.4, §13.10;
    // review 1: ↑, ←, → and Space were never pressed, nor their default read; review 1 of wave 3: End, Enter, Escape, D
    // and ⇧D were not logged): → and ↓ move the active row on, ← and ↑ back, End to the last row and Home to the first,
    // Space isolates the active row and Space again clears, Enter isolates it and Escape (the legend's, on an isolated
    // row) clears; then the card's Show how from the legend: D, D, ⇧D and Escape (the card's, no row isolated). Each
    // event is read once its dispatch is done (a capture listener reading it a task later): the card's keys stop at the
    // card, so a listener on the window's bubble phase never hears them.
    const kemShown = shownOf(kem).length
    const kemN = kemShown + kem.cancellations.length
    const kemRows = (await page.evaluate(readLegend)).rows.map((r) => r.step)
    const wordOf = (k) => `${k > kemShown ? 'Hatched' : 'Isolated'} · ${k} of ${kemN} · `
    const selOf = async () => (await page.evaluate(readLegend)).rows.filter((r) => r.selected).map((r) => r.step).join(' ')
    await box.focus()
    await page.evaluate(() => {
      window.__legKeys = []
      // a modifier's own keydown (Shift, held for ⇧D) is no key of the legend or the card: not logged
      window.__legKeyOf = (e) => {
        if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return
        if (e.target instanceof Element && e.target.closest('[data-inst="yoga"]')) setTimeout(() => window.__legKeys.push({ key: e.key, prevented: e.defaultPrevented }))
      }
      window.addEventListener('keydown', window.__legKeyOf, true)
    })
    const moves = []
    const last = kemRows.length - 1
    for (const [press, to] of [
      ['Home', 0],
      ['ArrowRight', 1],
      ['ArrowDown', 2],
      ['ArrowUp', 1],
      ['ArrowLeft', 0],
      ['End', last],
      ['Home', 0],
    ]) {
      await page.keyboard.press(press)
      const l = await page.evaluate(readLegend)
      if (l.active !== kemRows[to] || !l.focused) moves.push(`${press}: the active row ${l.active} (${kemRows[to]}), focused ${l.focused}`)
    }
    await page.keyboard.press('Space')
    await lineIs(wordOf(kemRows[0]))
    const spaced = await selOf()
    // each clear said in the app's live region, as the step line's region empties (IN-yoga §13.4, §13.10)
    const said = { space: await heard(ctx, 'Space') }
    await lineIs('')
    const unspaced = await selOf()
    await page.keyboard.press('Enter')
    await lineIs(wordOf(kemRows[0]))
    const entered = await selOf()
    said.escape = await heard(ctx, 'Escape')
    await lineIs('')
    const escaped = await selOf()
    // the card's Show how keys, pressed in the legend (they pass to the card, IN-yoga §13.10)
    const how = []
    for (const [press, want] of [
      ['d', 'Show how · 1 of '],
      ['d', 'Show how · 2 of '],
      ['Shift+D', 'Show how · 1 of '],
      ['Escape', ''],
    ]) {
      if (want === '') said.rest = await heard(ctx, press)
      else await page.keyboard.press(press)
      await lineIs(want)
      how.push(press)
    }
    const keyLog = await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 0))
      window.removeEventListener('keydown', window.__legKeyOf, true)
      return window.__legKeys
    })
    const pressed = ['Home', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'End', 'Home', ' ', ' ', 'Enter', 'Escape', 'd', 'd', 'D', 'Escape']
    ctx.check(
      kemRows.length >= 3 && moves.length === 0 && spaced === String(kemRows[0]) && unspaced === '' && entered === String(kemRows[0]) && escaped === '' && how.length === 4 && keyLog.map((k) => k.key).join() === pressed.join() && keyLog.every((k) => k.prevented),
      `Kemadruma's legend and card, every listed key: Home, →, ↓, ↑, ←, End and Home move the active row over ${kemRows.length} rows; Space isolates step ${spaced || 'none'}, Space again clears (${unspaced || 'none selected'}); Enter isolates step ${entered || 'none'}, Escape clears (${escaped || 'none selected'}); D, D, ⇧D and Escape step Show how 1, 2, 1 and back to rest; each key's default prevented (${keyLog.map((k) => `${k.key === ' ' ? 'Space' : k.key} ${k.prevented ? 'prevented' : 'not prevented'}`).join(', ')})${moves.length ? ` (${moves.join('; ')})` : ''}`,
    )
    // D past the last step and ⇧D from the first return Show how to rest too, and say so
    for (let k = 1; k <= kemN; k++) await page.keyboard.press('d')
    await lineIs(`Show how · ${kemN} of `)
    said.past = await heard(ctx, 'd')
    await lineIs('')
    await page.keyboard.press('d')
    await lineIs('Show how · 1 of ')
    said.back = await heard(ctx, 'Shift+D')
    await lineIs('')
    ctx.check(
      said.space === 'Selection cleared' && said.escape === 'Selection cleared' && said.rest === 'Show how at rest' && said.past === 'Show how at rest' && said.back === 'Show how at rest',
      `each return to rest said in the app's live region (the step line's own region empties): Space again on the isolated row “${said.space}”, Escape on it “${said.escape}”; Show how's Escape “${said.rest}”, D past step ${kemN} “${said.past}”, ⇧D from step 1 “${said.back}”`,
    )
    // an isolated row kept per tab (R-Q, IN-yoga §13.10; review 1: only Show how's was tested): across a view switch and
    // back and a tab switch and back, the polar tab's legend at rest the while
    const isoAt = kemRows[1]
    await box.focus()
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await lineIs(wordOf(isoAt))
    await settled(ctx, ID)
    // the step line as it stands: its words, its rung and its title, read again after the switches below
    const howNow = () =>
      page.evaluate(() => {
        const p = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')
        return { text: p?.textContent ?? '', rung: p?.getAttribute('data-rung') ?? null, title: p?.getAttribute('title') ?? null }
      })
    const isoLine = await howNow()
    // the isolated row and the active row's outline in dark, the legend focused by the keyboard (review 1: the legend was
    // shot in light alone; review 2: focused by script after a click, the legend was not :focus-visible and the shot
    // showed no outline): ↓ moves the active row off the isolated one, so the ring and the dashed outline both show
    const themeWas = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
    await ctx.setTheme('parchment-dark')
    await settled(ctx, ID)
    await box.focus()
    await page.keyboard.press('ArrowDown')
    const dark = await page.evaluate((sel) => {
      const lb = document.querySelector(`${sel} .yf-leg`)
      const act = lb?.querySelector('.yf-opt.act')
      const iso = lb?.querySelector('.yf-opt[aria-selected="true"]')
      const cs = act ? getComputedStyle(act) : null
      return { visible: lb?.matches(':focus-visible') ?? false, act: act?.getAttribute('data-step') ?? null, iso: iso?.getAttribute('data-step') ?? null, outline: cs ? `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineOffset}` : null, ring: iso ? getComputedStyle(iso).boxShadow : null }
    }, FIG)
    ctx.check(
      dark.visible && dark.act === String(kemRows[2]) && dark.iso === String(isoAt) && dark.outline === 'dashed 1px -1px' && /inset/.test(dark.ring ?? ''),
      `Kemadruma's legend in dark, focused by the keyboard (:focus-visible ${dark.visible}): the active row ${dark.act} outlined ${dark.outline} inside its box, the isolated row ${dark.iso} ringed (${dark.ring})`,
    )
    await ctx.shot('yoga-legend-keys-dark', page.locator(`${VIEW} .yo-col2`))
    await page.keyboard.press('ArrowUp')
    await ctx.setTheme(themeWas)
    await settled(ctx, ID)
    await ctx.openTab('Overview')
    await toYogas(ctx, null)
    const afterView = { how: await howNow(), sel: await selOf() }
    await toYogas(ctx, POLAR)
    const polarLeg = { how: await howText(), sel: await selOf() }
    await toYogas(ctx, REF)
    const afterTab = { how: await howNow(), sel: await selOf() }
    // the step line at the rung it stood at before: measured on the column laid out in the page, never on the detached
    // one a tab shown again lays out first (IN-yoga §13.4; fix after review 2: after a tab switch it read
    // `Isolated · 2 of 5 · fails` where its full words fit)
    const sameLine = (x) => x.text === isoLine.text && x.rung === isoLine.rung && x.title === isoLine.title
    ctx.check(
      isoLine.text.startsWith(wordOf(isoAt)) && sameLine(afterView.how) && afterView.sel === String(isoAt) && polarLeg.how === '' && polarLeg.sel === '' && sameLine(afterTab.how) && afterTab.sel === String(isoAt),
      `R-Q: Kemadruma's isolated row ${isoAt} kept across a view switch (row ${afterView.sel || 'none'} selected) and a tab switch (row ${afterTab.sel || 'none'}), its step line as it stood (“${isoLine.text}”, rung ${isoLine.rung ?? 'full'}; after the view switch “${afterView.how.text}”, rung ${afterView.how.rung ?? 'full'}; after the tab switch “${afterTab.how.text}”, rung ${afterTab.how.rung ?? 'full'}); the polar tab's legend at rest the while (“${polarLeg.how}”, ${polarLeg.sel || 'none'} selected)`,
    )
    // D from an isolated row starts Show how at step 1, the isolation gone (IN-yoga §13.10)
    await box.focus()
    await page.keyboard.press('d')
    await lineIs(`Show how · 1 of ${kemN} · `)
    const fromIso = { how: await howText(), sel: await selOf() }
    await page.keyboard.press('Escape')
    await lineIs('')
    // a yoga change clears an isolated row: Sunaphā at rest, Kemadruma again at rest (IN-yoga §13.10)
    await box.focus()
    await page.keyboard.press('Home')
    await page.keyboard.press('Enter')
    await lineIs(wordOf(kemRows[0]))
    await pick(ctx, 'sunapha')
    const otherYoga = { how: await howText(), sel: await selOf() }
    await pick(ctx, 'kemadruma')
    const backYoga = { how: await howText(), sel: await selOf() }
    ctx.check(
      fromIso.how.startsWith(`Show how · 1 of ${kemN} · `) && fromIso.sel === '' && otherYoga.how === '' && otherYoga.sel === '' && backYoga.how === '' && backYoga.sel === '',
      `D from Kemadruma's isolated row: “${fromIso.how}”, ${fromIso.sel || 'no row'} selected; a yoga change clears an isolated row: Sunaphā at rest (“${otherYoga.how}”, ${otherYoga.sel || 'none'} selected), Kemadruma again at rest (“${backYoga.how}”, ${backYoga.sel || 'none'} selected)`,
    )
    // the yoga shown picked again changes nothing (IN-yoga §13.4, §13.10; review 1: on a tab whose bus names no yoga yet,
    // a click on the default yoga's own row, or Home on the list at its first row, reset Show how): the polar tab, its
    // yoga never picked, at Show how's step 1 and then with a row isolated
    await toYogas(ctx, POLAR)
    const def = await selectedKey(ctx)
    const first = await page.locator(`${LIST} .yo-opt`).first().getAttribute('data-key')
    const polarRows = (await page.evaluate(readLegend)).rows.length
    const stays = []
    for (const [what, start] of [
      ['Show how', async () => {
        await page.locator(`${FIG} button.yf-how`).focus()
        await page.keyboard.press('d')
      }],
      ['an isolated row', async () => {
        await box.focus()
        await page.keyboard.press('Home')
        await page.keyboard.press('Enter')
      }],
    ]) {
      await start()
      await page.waitForFunction(() => (document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')?.textContent ?? '') !== '', null, { timeout: 3000 })
      await settled(ctx, ID)
      const was = await howText()
      await page.locator(`${LIST} .yo-opt[data-key="${def}"]`).click()
      await settled(ctx, ID)
      const clicked = await howText()
      await page.locator(`${LIST} .yo-lb`).focus()
      await page.keyboard.press('Home')
      await page.keyboard.press('ArrowUp')
      await settled(ctx, ID)
      const homed = await howText()
      if (clicked !== was || homed !== was) stays.push(`${what}: “${was}”, after a click on the row “${clicked}”, after Home and ↑ “${homed}”`)
      else stays.push(`${what} kept (“${was.split(' · ').slice(0, 2).join(' · ')}”)`)
      await box.focus()
      await page.keyboard.press('Escape')
      await lineIs('')
    }
    ctx.check(
      def === first && polarRows > 0 && (await selectedKey(ctx)) === def && stays.every((v) => v.includes(' kept ')),
      `the polar tab, no yoga picked there, its first yoga ${def} shown (the list's first ${first}): picked again by a click on its row and by Home and ↑ on the list, nothing changes: ${stays.join('; ')}`,
    )
    await toYogas(ctx, REF)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await clearFocus(ctx)
  })

  await ctx.step('Yoga Figures (IN-yoga §13.2, §13.3): under Devanagari numerals each badge’s count and lord’s bhāva and each listed line’s bhāva in Devanagari digits, no Latin digit; then Latin again', async () => {
    await setNumerals(ctx, 'devanagari')
    try {
      await toYogas(ctx, REF)
      await ctx.setWindow(1440, 900)
      const seen = []
      for (const key of ['raja:Ma-Ve', 'sunapha', 'kemadruma']) {
        await pick(ctx, key)
        const m = await page.evaluate(readMarks)
        seen.push(...m.badgeTexts.map((x) => x.text), ...m.heads.map((x) => x.text))
        if (key === 'raja:Ma-Ve') await ctx.shot('yoga-numerals-deva', page.locator(`${VIEW} .yo-col2`))
      }
      const deva = seen.filter((t) => /[\u0966-\u096F]/u.test(t))
      const latin = seen.filter((t) => /[0-9]/.test(t))
      ctx.check(deva.length > 0 && latin.length === 0, `Devanagari numerals: ${seen.length} badge and head texts over Rāja Ma–Ve, Sunaphā and Kemadruma, ${deva.length} in Devanagari digits (${deva.slice(0, 4).join(' | ')}), ${latin.length} with a Latin digit${latin.length ? ` (${latin.slice(0, 3).join(' | ')})` : ''}`)
      // Show how's step line and its button's name in the numerals in force, the ordinals as words (IN-yoga §13.4, U6 §1;
      // review 3: `Show how · 1 of 5 · … in the 2nd`)
      await page.locator(`${FIG} button.yf-how`).focus()
      await page.keyboard.press('d')
      await page.waitForFunction(() => document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')?.textContent !== '', null, { timeout: 3000 })
      const step = await page.evaluate(readMarks)
      const named = await page.locator(`${FIG} button.yf-how`).getAttribute('aria-label')
      await page.keyboard.press('Escape')
      ctx.check(
        !!step.how && /^Show how · १ of [\u0966-\u096F]+ · /u.test(step.how) && !/[0-9]/.test(step.how) && !/[0-9]/.test(named ?? '0'),
        `Devanagari numerals: Kemadruma's step line “${step.how}”, its button “${named}”, no Latin digit`,
      )
    } finally {
      await setNumerals(ctx, 'latin')
    }
    await toYogas(ctx, REF)
    await pick(ctx, 'raja:Ma-Ve')
    const back = await page.evaluate(readMarks)
    const digits = back.badgeTexts.map((x) => x.text).filter((t) => /[0-9]/.test(t))
    ctx.check(digits.length > 0 && !back.badgeTexts.some((x) => /[\u0966-\u096F]/u.test(x.text)), `Latin numerals again: Rāja Ma–Ve's badges ${digits.join(' | ')}`)
  })

  await ctx.step('Yoga Figures: the crowded cell (IN-yoga §2): Delhi 1962’s eight grahas in Capricorn, every ring clean in North, South and East at 1440 × 900 and 1280 × 800', async () => {
    await newChart(ctx, {
      name: DELHI,
      date: '4 feb 1962',
      time: '5:30 pm',
      place: 'New Delhi',
      tz: 'Asia/Kolkata',
    })
    const crowd = await page.evaluate(async (n) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === n)
      const file = (await api.loadChart(s.id)).value
      const r = await api.computeChart({
        input: file.input,
        settings: (await api.getSettings()).value.calc,
      })
      if (!r.ok) return null
      const b = r.value.bodies
      const by = {}
      for (const g of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']) (by[b[g].sign] ??= []).push(g)
      return Object.values(by).sort((x, y) => y.length - x.length)[0]
    }, DELHI)
    const eng = await engineYogas(ctx, DELHI)
    // the yoga ringing the most grahas of the crowded cell, so the shots show neighbouring rings shown
    const inCell = (y) => y.participants.filter((p) => crowd?.includes(p)).length
    const key = eng?.filter((y) => !y.participantsVary).sort((x, y) => inCell(y) - inCell(x))[0]?.key
    const want = eng?.find((y) => y.key === key)?.participants.slice().sort() ?? []
    ctx.check(crowd?.length === 8 && !!key && want.filter((p) => crowd.includes(p)).length >= 2, `Delhi 1962: ${crowd?.length} grahas in one sign (${crowd?.join(' ')}); ${key} rings ${want.join(' ')}, two or more of them there`)
    const styleWas = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.chartStyle)
    try {
      for (const style of ['North', 'South', 'East']) {
        await ctx.setStyle(style)
        await toYogas(ctx, DELHI)
        for (const [w, h] of [
          [1440, 900],
          [1280, 800],
        ]) {
          await ctx.setWindow(w, h)
          await pick(ctx, key)
          await auditOnce(ctx, `Delhi 1962 ${style} ${key} at ${w} × ${h}`)
          const f = await page.evaluate(readFigure)
          ctx.check(
            f.rings.length === 9 && f.shown.join(' ') === want.join(' '),
            `Delhi 1962 ${style} at ${w} × ${h}: every graha's ring drawn (${f.rings.length} of 9), ${key}'s shown (${f.shown.join(' ')}; ${want.join(' ')})`,
          )
          // IN-yoga §13.2: a badge's words never name the graha it stands by or is listed under (the review build read
          // `Ju × aspects Ju` for `Dispositor Saturn aspecting Jupiter`). Nīcabhaṅga Ju is present here, so its failing
          // aspect clause is never drawn (SCOPE C94): yoga.test.ts reads a dispositor's aspect clause on Delhi 1997
          // (detail-QA round 1, yogas-61: this check claimed the clause Saturn's on a chart that never draws it)
          const m = await page.evaluate(readMarks)
          const self = [...m.badgeTexts.filter((b) => b.by && new RegExp(`\\b${b.by}\\b`).test(b.text)).map((b) => `${b.by}: ${b.text}`), ...m.listedParts.filter((p) => /^(\w\w) .*\b\1\b/.test(p.text)).map((p) => p.text)]
          ctx.check(self.length === 0, `Delhi 1962 ${style} at ${w} × ${h}: no badge names its own graha (${self.slice(0, 2).join('; ') || 'none'})`)
          // a known time: the listed lines' bhāvas plain (IN-yoga §13.3: the mark only where the engine leaves the houses open)
          ctx.check(m.heads.every((x) => x.varies.length === 0 && x.sr === 0), `Delhi 1962 ${style} at ${w} × ${h}: ${counted(m.heads.length, 'listed line')}, each bhāva plain (${m.heads.map((x) => x.text).join(' | ') || 'none listed'})`)
          // each row whole on its line where it fits, else one box over lines of its own, never cut at a break; a line
          // breaking after a comma, never before one; every continuation at the line's hang (IN-yoga §13.3, §13.10; the
          // fix build began East's line at 1280 with `, Mo 7 from As`)
          const lay = await page.evaluate(legendBreaks)
          ctx.check(lay.problems.length === 0 && lay.counts.whole > 0, `Delhi 1962 ${style} at ${w} × ${h}: ${counted(m.listed.length, 'listed clause')} in ${counted(lay.counts.lines, 'legend line')}, ${counted(lay.counts.whole, 'row')} whole on ${lay.counts.whole === 1 ? 'its line' : 'their lines'} and ${lay.counts.long} boxed over lines of their own, none cut at a break; ${counted(lay.counts.cleared, "row's", "rows'")} words 1 px or more inside their boxes; ${counted(lay.counts.commas, 'comma')}${each(lay.counts.commas)} its row's last glyph, tight to its words, no line starting with one; ${counted(lay.counts.beside, 'head')} clear of the row beside ${them(lay.counts.beside)}; ${counted(lay.counts.continuations, 'continuation')}${each(lay.counts.continuations)} at its line's hang; ${counted(lay.counts.boundaries, 'row')} after another on its line, the boxes meeting, ${lay.gaps.length ? `the gaps ${lay.gaps.join(', ')} px against the word space ${lay.space} (to 1 px)` : `no gap to hold against the word space ${lay.space}`}; ${counted(lay.counts.spaced, 'pair')} of rows with a space between them in the legend's text${lay.problems.length ? ` (${lay.problems.slice(0, 3).join('; ')})` : ''}`)
          await ctx.shot(`yoga-figure-delhi-${style.toLowerCase()}-${w}`, page.locator(`${VIEW} .yo-col2`))
          // the crowded cell's rings and their halos in dark, once (the designer pass's shot)
          if (style === 'South' && w === 1280) {
            const themeWas = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
            await ctx.setTheme('parchment-dark')
            await auditOnce(ctx, `Delhi 1962 ${style} ${key} at ${w} × ${h} dark`)
            await ctx.shot(`yoga-figure-delhi-${style.toLowerCase()}-${w}-dark`, page.locator(`${VIEW} .yo-col2`))
            await ctx.setTheme(themeWas)
          }
        }
      }
      // Show how on a figure that lists clauses (IN-yoga §13.3, §13.9): Nīcabhaṅga Ju in East at 1280 × 800, where its
      // badges find no room and are listed in words. At each step the listed clauses of the steps so far shown and none
      // past it, the rows past it pending and aria-hidden, the key keying what shows; the step line under the column's
      // head and above the foot block, no band in the block (IN-yoga §13.4; review 1: it was checked at 1440 only)
      const nb = eng.find((q) => q.key === 'neechabhanga:Ju')
      await pick(ctx, nb.key)
      const nShown = shownOf(nb)
      const n = nShown.length + nb.cancellations.length
      const restListed = (await page.evaluate(readLegend)).rows.filter((r) => r.listed)
      await page.locator(`${FIG} button.yf-how`).focus()
      const stepBad = []
      let listedSeen = 0
      let widest = 0
      const rungs = []
      // each step's full words and their height at rung 0, by step
      const full = []
      for (let k = 1; k <= n; k++) {
        await page.keyboard.press('d')
        await page.waitForFunction((want) => document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')?.textContent.startsWith(want) === true, `Show how · ${k} of ${n} · `, { timeout: 3000 })
        await settled(ctx, ID)
        const m = await page.evaluate(readMarks)
        const l = await page.evaluate(readLegend)
        const ids = nShown.slice(0, Math.min(k, nShown.length)).map((c) => `${nb.key}/${c.id}`)
        const wantListed = restListed.filter((r) => r.step <= k).map((r) => r.key).sort()
        if (m.listed.slice().sort().join() !== wantListed.join() || m.listed.some((x) => !ids.includes(x))) stepBad.push(`step ${k}: listed ${m.listed.join(' ') || 'none'} (${wantListed.join(' ') || 'none'})`)
        const held = l.rows.filter((r) => r.listed && (r.step > k) !== (r.off && r.hidden))
        if (held.length) stepBad.push(`step ${k}: listed rows ${held.map((r) => `${r.step}${r.off ? ' off' : ''}${r.hidden ? ' hidden' : ''}`).join(', ')}`)
        if (m.keyRows.join() !== keyRowsOf(m).join()) stepBad.push(`step ${k}: key rows ${m.keyRows.join(' ')} (drawn: ${keyRowsOf(m).join(' ')})`)
        listedSeen += m.listed.length
        const head = headed(await page.evaluate(footOf), `step ${k}`)
        if (head) stepBad.push(head)
        // the line's rung (IN-yoga §13.4), and at rung 0 its full words and height, which the forced case below holds
        const ln = await page.evaluate(readHowRung)
        rungs.push(ln.rung)
        if (ln.rung === 0) full[k] = { shown: ln.shown, heard: ln.heard, h: ln.h }
        else stepBad.push(`step ${k}: rung ${ln.rung} where every step's full words fit since C94 (“${ln.shown}”)`)
        const g = await page.evaluate(footGaps)
        widest = Math.max(widest, g.max)
        if (g.max > BAND_MAX || g.ring > 2) stepBad.push(`step ${k}: ${g.max} px between “${g.above}” and “${g.below}”, the legend's box ${g.ring} px past its rows and heads`)
        if (k === Math.min(2, n)) await ctx.shot('yoga-how-delhi-east-1280-listed', page.locator(`${VIEW} .yo-col2`))
      }
      await page.keyboard.press('Escape')
      ctx.check(
        restListed.length > 0 && listedSeen > 0 && stepBad.length === 0,
        `Delhi 1962 East at 1280 × 800, Nīcabhaṅga Ju: ${restListed.length} clauses listed at rest; Show how over ${n} steps shows each listed clause from its step on (${listedSeen} shown in all), none past it, the later rows pending and aria-hidden, the key keying what shows; the step line 4 px under the column's head and above the foot block, its full words at each step (rungs ${rungs.join(' ')}), no band in the block (the widest gap ${widest} px, at most ${BAND_MAX})${stepBad.length ? ` (${stepBad.slice(0, 4).join('; ')})` : ''}`,
      )
      // the shortened step line (IN-yoga §13.4; review 1 of wave 4: since C94 neither figure whose rung the run checks
      // needs it, so the check of a shortened line sat in a branch no run reached; the reference Kemadruma takes rung 1
      // unforced at 1280 × 800, where no check reads it yet): a test-only top padding on the caption's lines leaves the
      // step line 40 px of free ground, then 20 px, then 8 px. At 40 and at 20 a step whose full words stood taller than
      // the ground takes a shorter rung and every other keeps them, every line inside the column; at 40 both happen (the
      // full words stand 32 or 48 px high), so the case holds the rung a line keeps as well as the one it takes; at 8,
      // where no rung fits, every step takes the last. At each rung above 0: the title the drawn words at rung 0, the
      // visually hidden words those heard at rung 0 (the spoken list's, at every rung), the shown words aria-hidden, the
      // rung's and shorter.
      await page.waitForFunction(() => document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')?.textContent === '', null, { timeout: 3000 })
      const ground = await page.evaluate(() => {
        const cap = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] .yf-cap')
        const lines = cap?.querySelector(':scope > .yf-lines')
        // the free ground at rest: from the column's head to the lines' top, less the step line's 4 px margin and the 8 px
        // it keeps above the block (yogas.css `.yf-how-line`)
        return cap && lines ? lines.getBoundingClientRect().top - cap.getBoundingClientRect().top - 12 : null
      })
      const forced = { 40: [], 20: [], 8: [] }
      const forceBad = []
      try {
        for (const room of [40, 20, 8]) {
          await page.evaluate((pad) => {
            const st = document.getElementById('e2e-yoga-how-ground') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'e2e-yoga-how-ground' }))
            st.textContent = `.view-yogas [data-inst="yoga"] .yf-cap > .yf-lines { padding-top: ${pad}px !important; }`
          }, (ground ?? 0) - room)
          await page.locator(`${FIG} button.yf-how`).focus()
          for (let k = 1; k <= n; k++) {
            await page.keyboard.press('d')
            await page.waitForFunction((want) => document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')?.textContent.startsWith(want) === true, `Show how · ${k} of ${n}`, { timeout: 3000 })
            await settled(ctx, ID)
            const ln = await page.evaluate(readHowRung)
            forced[room].push(ln.rung)
            const want = room === 8 ? 2 : (full[k]?.h ?? 0) > room + 0.5 ? null : 0
            if (want === null ? ln.rung === 0 : ln.rung !== want) forceBad.push(`${room} px, step ${k}: rung ${ln.rung} (its full words ${full[k]?.h} px high)`)
            if (room !== 8 && ln.top < ln.colTop + 3.5) forceBad.push(`${room} px, step ${k}: the line at rung ${ln.rung} ${(ln.colTop + 4 - ln.top).toFixed(2)} px above its place in the column`)
            if (ln.rung > 0 && (ln.title !== full[k]?.shown || ln.heard !== full[k]?.heard || !ln.hiddenShown || !ln.shown.startsWith(`Show how · ${k} of ${n}`) || ln.shown.length >= (full[k]?.shown.length ?? 0)))
              forceBad.push(`${room} px, step ${k}: rung ${ln.rung} shows “${ln.shown}”${ln.hiddenShown ? '' : ' (not aria-hidden)'}, heard “${ln.heard}”, titled “${ln.title}”; at rung 0 shown “${full[k]?.shown}”, heard “${full[k]?.heard}”`)
            // the first step at 40 px that keeps its full words and the first that takes a shorter rung; step 1 at 20 px
            if (room === 40 ? forced[40].indexOf(ln.rung) === k - 1 : room === 20 && k === 1)
              await ctx.shot(`yoga-how-delhi-east-1280-forced-${room}-rung-${ln.rung}`, page.locator(`${VIEW} .yo-col2`))
          }
          await page.keyboard.press('d')
          await page.waitForFunction(() => document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')?.textContent === '', null, { timeout: 3000 })
        }
      } finally {
        await page.evaluate(() => document.getElementById('e2e-yoga-how-ground')?.remove())
      }
      ctx.check(
        ground !== null &&
          ground >= 40 &&
          full.filter(Boolean).length === n &&
          forced[40].includes(0) &&
          forced[40].some((r) => r > 0) &&
          forced[20].includes(1) &&
          forced[8].length === n &&
          forceBad.length === 0,
        `Delhi 1962 East at 1280 × 800, Nīcabhaṅga Ju, the step line forced short: ${ground?.toFixed(2)} px of free ground at rest; the full words ${full.filter(Boolean).map((f) => f.h).join(', ')} px high; with 40 px left, rungs ${forced[40].join(' ')}, and with 20 px, rungs ${forced[20].join(' ')} (rung 1 or 2 exactly where the full words stand taller, 40 px both keeping and shortening), every line inside the column; with 8 px, rungs ${forced[8].join(' ')}; each shortened line titled with its drawn words at rung 0 and heard as at rung 0, its shorter words shown and aria-hidden${forceBad.length ? ` (${forceBad.slice(0, 4).join('; ')})` : ''}`,
      )
    } finally {
      await ctx.setStyle(styleWas[0].toUpperCase() + styleWas.slice(1))
      await ctx.setWindow(1440, 900)
    }
  })

  await ctx.step('Yoga Figures: the rule line (S13-A3) and the captions at 1390 and 1394 px (S13-A2)', async () => {
    await toYogas(ctx, REF)
    await pick(ctx, 'gajakesari')
    await segTo(ctx, 'conditions')
    await traditionManifest(ctx, 'assert', { companion: COMPANION, instrument: FIG_OR_SEG }, trad(GAJA))
    await toYogas(ctx, null)
    let r = await page.evaluate(readRule, FIG)
    const said = (x) => `tags ${JSON.stringify(x.tags.map((t) => t.text))}, checks ${JSON.stringify(x.checks.map((c) => `${c.label} ${c.state}`))}`
    // the read itself first: each check's state in the kit's spoken form (`: holds`, `: fails`, `;` but after the last)
    const unread = (x, at) => ctx.check(x.checks.length > 0 && x.checks.every((c) => c.parsed && c.label !== ''), `S13-A3 ${at}: each of the rule line's ${x.checks.length} checks read as a drawn label and a spoken state in the kit's form (${said(x)})`)
    unread(r, 'Gajakesarī')
    const disputed = r.tags.filter((t) => t.text === 'disputed')
    const named = r.checks.find((c) => c.label === 'disputes named')
    // the setting's option is the verse the line cites, so its tag says `rule in force` and the citation is drawn once,
    // its title naming the setting and the other option (SCOPE C89)
    const inForce = 'Rule in force: BPHS 36.3–4. The other value of this setting: Raman, yoga 1 (from the Moon only). Settings › Yogas and functional natures › Gajakesarī rule.'
    const cited = r.drawn.split('BPHS 36.3–4').length - 1
    ctx.check(
      r.tags.length === 2 && r.tags[0].text === 'rule in force' && r.tags[0].title === inForce && cited === 1 && disputed.length === 1 && disputed[0].title.startsWith('Disputed. In force: ') && !/\bQ\d|section 11|§/.test(disputed[0].title) && named?.state === 'holds',
      `S13-A3 Gajakesarī: the rule-setting tag “${r.tags[0]?.text}” titled “${r.tags[0]?.title}”, the citation drawn ${cited} time${cited === 1 ? '' : 's'} on “${r.drawn.slice(0, 60)}…”; then one disputed tag titled with the reading in force and the other readings, no developer ids (“${disputed[0]?.title.slice(0, 80)}…”), and the check “disputes named” holding (${said(r)})`,
    )
    // each tag heard by its kind (IN-yoga §3; review 2 of wave 4: the disputed tag, drawn as a variant, was heard
    // `; in force: disputed`): Gajakesarī's setting tag a variant heard `rule in force`, its disputed tag of kind
    // `disputed` heard `disputed` (its hidden part `;` alone), and Rāja Ma–Ve's disputed tag likewise; the tags as heard
    // are the spoken list's rule line's (and so Copy as text's), in order, after the rule and its source
    const kinds = []
    for (const [key, want] of [
      ['gajakesari', ['variant rule in force', 'disputed disputed']],
      ['raja:Ma-Ve', ['disputed disputed']],
    ]) {
      if (key !== 'gajakesari') {
        if (!(await page.locator(`${LIST} .yo-opt[data-key="${key}"]`).count())) {
          ctx.check(false, `S13-A3: ${key} is listed on the reference chart, for its disputed tag`)
          continue
        }
        await pick(ctx, key)
      }
      const x = key === 'gajakesari' ? r : await page.evaluate(readRule, FIG)
      const got = x.tags.map((t) => `${t.kind} ${t.heard}`)
      const disp = x.tags.filter((t) => t.kind === 'disputed')
      kinds.push(`${key}: ${got.join(' | ')} (hidden ${x.tags.map((t) => `“${t.hidden}”`).join(', ')}); spoken “${x.spokenRule}”`)
      ctx.check(
        got.join(' | ') === want.join(' | ') && disp.every((t) => t.hidden === ';') && x.tags.length > 0 && x.spokenRule.endsWith(` · ${x.tags.map((t) => t.heard).join(' · ')}`),
        `S13-A3 ${key}: each tag by its kind and heard so (${kinds.at(-1)}), the spoken list's rule line ending in the tags as heard`,
      )
    }
    // SCOPE C108: under the moon-kendra rule the option's words, `Raman, yoga 1 (from the Moon only)`, begin with the
    // line's source, `Raman, yoga 1`, so the tag draws `rule in force (from the Moon only)` and the citation is drawn
    // once (reviews 1 and 2 of wave 4: `Raman, yoga 1 [rule Raman, yoga 1 (from the Moon only)]`); the tag heard as
    // drawn, its title naming the setting and its other value, and the spoken list's rule line ending in the tags as heard
    // (IN-yoga §3). The setting is changed as a user changes it, from the conditions card's Change rule.
    await segTo(ctx, 'conditions')
    try {
      await setGajakesari(ctx, 'moon-kendra')
      await toYogas(ctx, REF)
      await pick(ctx, 'gajakesari')
      // the chart recomputed under the rule: the figure's line cites the rule's own source (the state, not the words checked)
      const ruled = await page.waitForFunction((f) => (document.querySelector(`${f} .inst-rule`)?.textContent ?? '').includes('Raman, yoga 1'), FIG, { timeout: 10_000 }).then(
        () => true,
        () => false,
      )
      const m = await page.evaluate(readRule, FIG)
      const mkTitle = 'Rule in force: Raman, yoga 1 (from the Moon only). The other value of this setting: BPHS 36.3–4. Settings › Yogas and functional natures › Gajakesarī rule.'
      const mkCited = m.drawn.split('Raman, yoga 1').length - 1
      const mkTags = m.tags.map((t) => `${t.kind} ${t.heard}`).join(' | ')
      ctx.check(
        ruled && mkCited === 1 && m.tags[0]?.text === 'rule in force (from the Moon only)' && m.tags[0]?.title === mkTitle && m.tags[0]?.hidden === ';' && mkTags === 'variant rule in force (from the Moon only) | disputed disputed' && m.spokenRule.endsWith(` · ${m.tags.map((t) => t.heard).join(' · ')}`),
        `S13-A3 Gajakesarī under moon-kendra (SCOPE C108): the citation drawn ${mkCited} time${mkCited === 1 ? '' : 's'} on “${m.drawn.slice(0, 90)}”; the tags ${mkTags} (hidden ${m.tags.map((t) => `“${t.hidden}”`).join(', ')}), the first titled “${m.tags[0]?.title}”; spoken “${m.spokenRule}”${ruled ? '' : ' (the figure never cited Raman, yoga 1)'}`,
      )
      await ctx.shot('yoga-rule-moon-kendra', page.locator(FIG))
      // the same line at 1280 × 800 and in dark (detail-QA round 1, yogas-64: read at 1440 light alone): the citation
      // drawn once, the tag's box whole, the checks inside their box (folded where the line is short, never clipped),
      // the line inside its own box
      const themeWas = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.theme)
      try {
        for (const [w, h, theme] of [
          [1280, 800, 'parchment-light'],
          [1440, 900, 'parchment-dark'],
          [1280, 800, 'parchment-dark'],
        ]) {
          await ctx.setTheme(theme)
          await ctx.setWindow(w, h)
          await showFigure(ctx)
          await settled(ctx, ID)
          const x = await page.evaluate(readRule, FIG)
          const fit = await page.evaluate(ruleFits, FIG)
          const cited = x.drawn.split('Raman, yoga 1').length - 1
          ctx.check(
            cited === 1 && x.tags[0]?.text === 'rule in force (from the Moon only)' && fit.tags.length > 0 && fit.tags.every((t) => t.whole) && fit.checks.whole && fit.line.whole,
            `S13-A3 Gajakesarī under moon-kendra (SCOPE C108) at ${w} × ${h} ${theme}: the citation drawn ${cited} time${cited === 1 ? '' : 's'} on “${x.drawn.slice(0, 90)}”; the tags ${fit.tags.map((t) => `“${t.text}” ${t.scroll}/${t.client} px`).join(', ') || 'none'}; the checks “${fit.checks.text}” ${fit.checks.scroll}/${fit.checks.client} px; the line ${fit.line.scroll}/${fit.line.client} px (each drawn width within its box)`,
          )
          await ctx.shot(`yoga-rule-moon-kendra-${w}-${theme.replace('parchment-', '')}`, page.locator(FIG))
        }
      } finally {
        await ctx.setTheme(themeWas)
        await ctx.setWindow(1440, 900)
      }
    } finally {
      await segTo(ctx, 'conditions')
      await setGajakesari(ctx, 'bphs-36.3')
      await toYogas(ctx, REF)
    }
    await pick(ctx, 'sunapha')
    r = await page.evaluate(readRule, FIG)
    unread(r, 'Sunaphā')
    ctx.check(
      // the rings' check, then the figure's (IN-yoga §13.5: every shown clause drawn or listed)
      r.tags.length === 0 && r.checks.map((c) => `${c.label} ${c.state}`).join(', ') === 'ringed = engine holds, every clause drawn holds',
      `S13-A3 Sunaphā: no tag, and the checks “ringed = engine” and “every clause drawn”, both holding (${said(r)})`,
    )
    // one name (IN-yoga §3, §4): the rule line writes the instance as the caption and the list do
    for (const key of ['sunapha', 'raja:Ma-Ve', 'gajakesari']) {
      if (!(await page.locator(`${LIST} .yo-opt[data-key="${key}"]`).count())) continue
      await pick(ctx, key)
      const n = await page.evaluate(
        ({ f, l, k }) => {
          const seen = (el) => {
            const c = el?.cloneNode(true)
            for (const h of c?.querySelectorAll('.visually-hidden') ?? []) h.remove()
            return (c?.textContent ?? '').trim()
          }
          return {
            rule: (document.querySelector(`${f} .inst-rl-what .visually-hidden`)?.textContent ?? '').replace(/^Rule · /, '').replace(/ · [^·]*$/, ''),
            caption: seen(document.querySelector(`${f} .yf-name .yf-run`)),
            rung: document.querySelector(`${f} .yf-name`)?.getAttribute('data-rung') ?? null,
            list: seen(document.querySelector(`${l} .yo-opt[data-key="${k}"] .yo-nm`)),
          }
        },
        { f: FIG, l: LIST, k: key },
      )
      ctx.check(n.rule === n.caption && n.rung === '0' && n.list === n.rule, `one name for ${key}: the rule line “${n.rule}”, the caption “${n.caption}” (rung ${n.rung}), the list “${n.list}”`)
    }
    for (const w of [1390, 1394])
      for (const key of ['sunapha', 'gajakesari', 'kemadruma']) {
        await ctx.setWindow(w, 900)
        await pick(ctx, key)
        await settled(ctx, ID)
        const cut = await page.evaluate(pageTextProblems, [`${FIG} .yf-cap`, `${FIG} .inst-rule`, `${FIG} .inst-h`])
        // each caption line's drawn right edge inside the column (to 0.5 px), and column 2 never scrolling across: the
        // lines are nowrap in a column that clips nothing, which no scroll width shows (review 2 of wave 3)
        const fit = await page.evaluate(captionFit, { f: FIG, force: false })
        const past = fit?.lines.filter((l) => l.past > 0.5) ?? []
        const e = await registry(ctx, ID)
        ctx.check(
          cut.length === 0 && !!fit && fit.lines.length === 3 && past.length === 0 && fit.scroll === 0 && e.clipped === 0 && e.problems.length === 0,
          `S13-A2 at ${w} px, ${key}: no caption, title or rule-line text cut or clipped; the caption's ${fit?.lines.length} lines end ${fit?.lines.map((l) => `${(-l.past).toFixed(2)}`).join(', ')} px inside the ${fit?.room} px column, column 2 ${fit?.scroll} px wider than its box; the figure's audit ${e.clipped} clipped${cut.length || past.length || e.problems.length ? ` (${[...cut, ...past.map((l) => `“${l.text}” ${l.past} px past`), ...e.problems].slice(0, 3).join('; ')})` : ''}`,
        )
        // the check's negative control, once: the name line's words pushed to end 1 px past the column are read so
        if (w === 1390 && key === 'sunapha') {
          const forced = await page.evaluate(captionFit, { f: FIG, force: true })
          const named = forced?.lines.filter((l) => l.past > 0.5) ?? []
          ctx.check(named.length === 1 && Math.abs(named[0].past - 1) <= 0.05, `S13-A2's measure fails a spill: the name line's words pushed to end 1 px past the column are read ${named.map((l) => `“${l.text}” ${l.past} px`).join(', ') || 'inside it'} past it`)
          // and the figure's own audit (`captionSpills`) counts it: the push held while Show how's step 1 audits the
          // card anew, then taken away and the card audited at rest again
          const run = `${FIG} .yf-cap .yf-name .yf-run`
          await page.evaluate((sel) => {
            const el = document.querySelector(sel)
            const cap = el.closest('.yf-cap')
            const cs = getComputedStyle(cap)
            const right = cap.getBoundingClientRect().right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight)
            const r = document.createRange()
            r.selectNodeContents(el)
            el.style.setProperty('padding-left', `${right - r.getBoundingClientRect().right + 1}px`)
          }, run)
          await page.locator(`${FIG} button.yf-how`).focus()
          await page.keyboard.press('d')
          await settled(ctx, ID)
          const spilt = await registry(ctx, ID)
          const said = spilt.problems.filter((p) => /^clipped: /.test(p))
          const by = Number(/runs ([\d.]+) px past/.exec(said[0] ?? '')?.[1] ?? NaN)
          await page.evaluate((sel) => document.querySelector(sel).style.removeProperty('padding-left'), run)
          await page.keyboard.press('Escape')
          await settled(ctx, ID)
          const back = await registry(ctx, ID)
          ctx.check(
            spilt.clipped === 1 && said.length === 1 && said[0].includes('Sunaphā') && Math.abs(by - 1) <= 0.05 && back.clipped === 0 && back.problems.length === 0,
            `S13-A2's spill in the figure's own audit: the pushed name line counted ${spilt.clipped} clipped (${said.join('; ') || 'none'}); the push taken away, ${back.clipped} clipped${back.problems.length ? ` (${back.problems.slice(0, 2).join('; ')})` : ''}`,
          )
        }
      }
    await ctx.setWindow(1440, 900)
  })

  await ctx.step('Yoga Figures: T-LINK with the conditions card (hover both ways and select both ways where both cards show, the stacked tier; select across the segment), the selected yoga kept per tab', async () => {
    // both cards on one screen: the stacked tier (IN-yoga §1, the view 860 px wide or less), 1280 × 800 at 150 %; under
    // the segment of the wider tiers one card shows at a time, and the selection is what links them (below)
    await ctx.setWindow(1280, 800, 1.5)
    await toYogas(ctx, REF)
    await pick(ctx, 'sunapha')
    const st = await page.evaluate(readCol2)
    ctx.check(st.place === 'stacked' && st.cards === 'conditions figure', `T-LINK at 1280 × 800, 150 %: the stacked tier, both cards on screen, the conditions card first (${st.place}: ${st.cards})`)
    const tok = `${SVG} g.lbl[data-kind="natal"][data-point="Mo"]`
    const btn = `${COMPANION} .yo-g[data-graha="Mo"]`
    const pressed = () => page.locator(`${btn}[aria-pressed="true"]`).count()
    const figSel = () => page.locator(`${SVG} [data-hit][aria-label*="Moon selected"]`).count()
    // the pointer where a reader puts it: on the Moon's abbreviation (the chart's <svg> hit-tests the point); the chart
    // is taller than the zoomed window, so the token itself is scrolled into view
    await page.locator(tok).scrollIntoViewIfNeeded()
    const at = await page.evaluate(tokenCentre, tok)
    await page.mouse.move(at.x, at.y)
    await page
      .locator(`${btn}[data-linked]`)
      .waitFor({ timeout: 3000 })
      .catch(() => {})
    const toCompanion = await page.locator(`${btn}[data-linked]`).count()
    const sel1 = (await pressed()) + (await figSel())
    await page.locator(btn).hover()
    const toFigure = await page.locator(`${SVG}[data-hover-point="Mo"]`).count()
    const sel2 = (await pressed()) + (await figSel())
    await page.mouse.move(2, 2)
    ctx.check(
      toCompanion > 0 && toFigure > 0 && sel1 + sel2 === 0,
      `T-LINK: a hover links both ways and selects nothing (figure to card ${toCompanion}, card to figure ${toFigure}, selected while hovering ${sel1 + sel2})`,
    )
    const ways = [
      [
        'a click on the figure’s Moon',
        async () => {
          await page.locator(tok).scrollIntoViewIfNeeded()
          const c = await page.evaluate(tokenCentre, tok)
          await page.mouse.click(c.x, c.y)
        },
      ],
      [
        'Enter on the card’s Moon',
        () =>
          page
            .locator(btn)
            .focus()
            .then(() => page.keyboard.press('Enter')),
      ],
      ['a click on the card’s Moon', () => page.locator(btn).click()],
      ['Enter in the figure (the Moon’s house, ↓ to the Moon, Enter)', () => enterOnGraha(ctx, 'Mo')],
    ]
    // below 1280 CSS px the inspector is a drawer that a selection does not open (AppShell), so it is read at 1440 below
    for (const [what, act] of ways) {
      await clearFocus(ctx)
      const before = (await figSel()) + (await pressed())
      await act()
      const a = await figSel()
      const b = await pressed()
      ctx.check(before === 0 && a > 0 && b > 0, `T-LINK: ${what} selects the Moon in the figure (${a}) and the card (${b}), nothing selected before (${before})`)
    }
    await clearFocus(ctx)
    // across the segment (1440 × 900, the inspector docked): the figure's Moon, then Conditions shows it pressed; the
    // card's Moon, then Yoga Figures shows it selected; the inspector's focus a Graha, the Moon, each time (Escape between
    // clears it)
    const inspector = () =>
      page.evaluate(() => {
        const a = document.querySelector('aside.inspector')
        return `${a?.querySelector('.ins-h .v')?.textContent ?? 'closed'}: ${a?.querySelector('.ins-body')?.textContent ?? ''}`
      })
    const showsMoon = (t) => /^Graha: /.test(t) && t.includes('Moon')
    await ctx.setWindow(1440, 900)
    await toYogas(ctx, REF)
    await page.mouse.move(2, 2)
    const c = await page.evaluate(tokenCentre, tok)
    await page.mouse.click(c.x, c.y)
    const insp1 = await inspector()
    await segTo(ctx, 'conditions')
    const toCard = await pressed()
    await page.keyboard.press('Escape')
    await page.locator(btn).click()
    const insp2 = await inspector()
    await segTo(ctx, 'figure')
    await settled(ctx, ID)
    const toFig = await figSel()
    ctx.check(
      toCard > 0 && toFig > 0 && showsMoon(insp1) && showsMoon(insp2),
      `T-LINK across the segment: the figure's Moon selected, Conditions shows its Moon pressed (${toCard}); the card's Moon selected, Yoga Figures shows it selected (${toFig}); the inspector's focus after each: ${insp1.slice(0, 40)} / ${insp2.slice(0, 40)}`,
    )
    await clearFocus(ctx)
    await enterOnGraha(ctx, 'Mo')
    const insp3 = await inspector()
    ctx.check(showsMoon(insp3) && (await figSel()) > 0, `T-LINK: Enter in the figure at 1440 × 900 selects the Moon in the figure (${await figSel()}) and the inspector (${insp3.slice(0, 40)})`)
    // selecting a yoga leaves the focus object unchanged (T1-09 Companion): a graha, a bhāva, none; by ↓ on the list
    // and by a click on another yoga
    const focusKept = []
    for (const [focus, set] of [
      [
        'the Moon',
        async () => {
          const m = await page.evaluate(tokenCentre, tok)
          await page.mouse.click(m.x, m.y)
          await page.mouse.move(2, 2)
        },
      ],
      [
        'a bhāva',
        async () => {
          await page.locator(`${SVG} [data-hit]`).nth(6).focus()
          await page.keyboard.press('Enter')
        },
      ],
      ['none', async () => {}],
    ]) {
      await pick(ctx, 'sunapha')
      await clearFocus(ctx)
      await set()
      const was = await inspector()
      const wasSel = await figSel()
      // the focus set as named before the yoga changes
      const set0 = focus === 'the Moon' ? showsMoon(was) && wasSel > 0 : focus === 'a bhāva' ? /^Bhāva: /.test(was) && wasSel === 0 : /^None: /.test(was) && wasSel === 0
      if (!set0) focusKept.push(`${focus},: not set (${was.slice(0, 30)}; the figure's Moon selected ${wasSel})`)
      for (const [how, change] of [
        [
          '↓ on the list',
          async () => {
            await page.locator(`${LIST} .yo-lb`).focus()
            await page.keyboard.press('ArrowDown')
            await settled(ctx, ID)
          },
        ],
        ['a click on Gajakesarī', () => pick(ctx, 'gajakesari')],
      ]) {
        const from = await selectedKey(ctx)
        await change()
        const to = await selectedKey(ctx)
        const now = await inspector()
        const sel = await figSel()
        // the Conditions card's Moon pressed where the yoga names the Moon
        let card = null
        if (focus === 'the Moon' && how.startsWith('a click')) {
          await segTo(ctx, 'conditions')
          if (await page.locator(btn).count()) card = await pressed()
          await segTo(ctx, 'figure')
          await settled(ctx, ID)
        }
        if (from === to || now !== was || sel !== wasSel || card === 0) focusKept.push(`${focus}, ${how}: ${from} to ${to}; inspector ${was.slice(0, 30)} → ${now.slice(0, 30)}; Moon selected in the figure ${wasSel} → ${sel}${card === null ? '' : `; the card's Moon pressed ${card}`}`)
      }
      ctx.check(
        !focusKept.some((x) => x.startsWith(`${focus},`)),
        `T-LINK: selecting a yoga (↓ on the list, a click) leaves the focus unchanged with ${focus} focused (the inspector ${was.slice(0, 40)}; the figure's Moon selected ${wasSel})${focusKept.length ? ` (${focusKept.filter((x) => x.startsWith(`${focus},`)).join('; ')})` : ''}`,
      )
    }
    await clearFocus(ctx)
    // per tab (R-Q): Gajakesarī here; in the polar tab a yoga chosen there, not its first (the default), kept across a tab
    // switch; this tab keeps Gajakesarī across a tab switch and a view switch
    await pick(ctx, 'gajakesari')
    await toYogas(ctx, POLAR)
    const polarFirst = await selectedKey(ctx)
    const chosen = await page.locator(`${LIST} .yo-opt`).last().getAttribute('data-key')
    await pick(ctx, chosen)
    await toYogas(ctx, REF)
    const back = await selectedKey(ctx)
    await ctx.openTab('Overview')
    await toYogas(ctx, null)
    const afterView = await selectedKey(ctx)
    await toYogas(ctx, POLAR)
    const other = await selectedKey(ctx)
    await toYogas(ctx, REF)
    const f = await page.evaluate(readFigure)
    ctx.check(
      chosen !== polarFirst && chosen !== 'gajakesari' && other === chosen && back === 'gajakesari' && afterView === 'gajakesari' && f.ring !== null,
      `R-Q: the polar tab keeps the yoga chosen there (${other}; chosen ${chosen}, its default ${polarFirst}); the reference tab keeps Gajakesarī across a tab switch (${back}) and a view switch (${afterView}), its figure ringing ${f.ring}`,
    )
  })

  await ctx.step('Yoga Figures: an unknown birth time (R-K): the working moment’s participants ringed, dotted exactly where the birth time decides them; no noon value in the card; the working degrees said with the varies words', async () => {
    await newChart(ctx, {
      name: UNKNOWN,
      date: '23 aug 1987',
      place: 'Chennai',
      tz: 'Asia/Kolkata',
    })
    await toYogas(ctx, null)
    const eng = await engineYogas(ctx, UNKNOWN)
    const bad = []
    let varied = 0
    let emptyVaried = 0
    let listedVaried = 0
    let headsVaried = 0
    let lgDots = 0
    const VARIES = '(varies with birth time)'
    // why an outcome varies, in the conditions card's sentence (model/yogas APPLICABILITY_SENTENCES), and the title of
    // a value the birth time decides (planetFacts VARIES_TITLE)
    const REASONS = {
      'birth-time-unknown': 'The birth time is unknown and this rule reads the Lagna: the yoga is evaluated at the working moment only.',
      'positions-vary-in-window': 'The birth time is unknown: on the birth date a graha may change sign, or the Moon its pakṣa, so the yoga is evaluated at the working moment only.',
    }
    const VARIES_TITLE = 'The birth time is unknown: this is the working chart’s value, and it changes with the birth time.'
    const fold = (x) => x.normalize('NFD').replace(/\p{M}/gu, '')
    let reasons = 0
    // the sweep's own style and window (IN-yoga §13.9): East at 1280 × 800, where badges find less room and Rāja Su–Ma
    // lists its lordships, whatever the steps before it left (after the overview step it ran in North at 1440, where
    // every varying badge found room and nothing was listed); both restored after it
    const sweepStyleWas = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.chartStyle)
    await ctx.setStyle('East')
    await ctx.setWindow(1280, 800)
    await toYogas(ctx, null)
    for (const y of eng) {
      await pick(ctx, y.key)
      const f = await page.evaluate(readFigure)
      const e = await registry(ctx, ID)
      const want = [...y.participants].sort()
      // the grahas vary (model/yogas `participantsVary`): the ringed line says so, a ring or none (rev1 review: Harṣa,
      // Sarala and Vimala ring none at the working moment and have grahas at other instants); the dots mark shown rings
      const vary = y.applicable === 'undetermined' && y.participantsVary === true
      const dots = vary && want.length > 0
      if (dots) varied++
      if (vary && !want.length) emptyVaried++
      if (f.ringed.join(' ') !== want.join(' ') || f.shown.join(' ') !== want.join(' ')) bad.push(`${y.key}: ringed ${f.ringed.join(' ')} shown ${f.shown.join(' ')} (${want.join(' ')})`)
      // IN-yoga §2, §4, §6: the rings dotted exactly where the grahas vary; the caption's ringed line in the varies mark
      // there, whether it names grahas or none; the spoken lines carry the varies words where the presence or the
      // grahas vary (§5)
      if (f.varies !== dots || f.dashes.some((d) => (d === 'none') === dots)) bad.push(`${y.key}: rings ${f.dashes.join(', ')}, the figure ${f.varies ? 'dotted' : 'solid'} (${dots ? 'vary' : 'hold'})`)
      if ((want.length > 0) !== f.ringedLine.text.startsWith('Ringed: ') || f.ringedLine.marked !== vary) bad.push(`${y.key}: ringed line “${f.ringedLine.text}” ${f.ringedLine.marked ? 'marked' : 'unmarked'}`)
      // where the outcome varies, the status line's title and the spoken line after the figure's say why, in the
      // conditions card's sentence (IN-yoga §4, §5; fix after review 2: the title said only that the value changes)
      const outcomeVaries = y.applicable === 'undetermined' && y.presenceVaries
      const reason = outcomeVaries && y.applicabilityReason ? REASONS[y.applicabilityReason] : null
      if (outcomeVaries ? !f.statusTitle?.startsWith(`${VARIES_TITLE} ${reason === null ? '' : `${reason} `}`) : f.statusTitle?.startsWith(VARIES_TITLE)) bad.push(`${y.key}: status title “${f.statusTitle}”`)
      if (reason !== null && f.spoken[1] !== fold(reason)) bad.push(`${y.key}: spoken line 2 “${f.spoken[1]}”, the reason “${fold(reason)}”`)
      if (reason !== null) reasons++
      const ringedAt = reason === null ? 1 : 2
      if (f.spoken[0]?.includes(VARIES) !== y.presenceVaries || f.spoken[ringedAt]?.includes(VARIES) !== vary) bad.push(`${y.key}: spoken ${f.spoken.slice(0, ringedAt + 1).join(' / ')}`)
      if (e.problems.length) bad.push(`${y.key}: ${e.problems.slice(0, 2).join('; ')}`)
      // IN-yoga §13.3: a listed clause is in the varies mark exactly where the engine says the clause varies (its words;
      // its lead apart, marked only where the graha is a lord the engine names: Viparīta's), each mark with its words
      // for a screen reader; every listed line's bhāva in the mark (counted from the working Lagna)
      const lm = await page.evaluate(readMarks)
      for (const p of lm.listedParts) {
        const c = y.conditions.find((q) => `${y.key}/${q.id}` === p.key)
        const vary = c?.vary === true
        if ((p.varies.length > 0) !== vary || p.sr !== p.varies.length) bad.push(`${y.key}: listed “${p.text}” ${p.varies.length ? 'marked' : 'plain'} (${vary ? 'varies' : 'holds'})`)
        // heard as the spoken list says the clause, the varies words with it exactly where it varies (Viparīta's
        // lordInDusthana label also where its lord varies, IN-yoga §13.6), the drawn runs aria-hidden (§13.10)
        const saysVaries = p.heard.includes('varies with birth time')
        if (!p.heard || !p.drawnHidden || (vary && !saysVaries) || (!vary && saysVaries && !y.key.startsWith('viparita.'))) bad.push(`${y.key}: listed “${p.text}” heard “${p.heard}”${p.drawnHidden ? '' : ', its drawn runs not aria-hidden'} (${vary ? 'varies' : 'holds'})`)
        const lead = /^(\S+) /.exec(p.text)?.[1]
        if (lead && p.varies.includes(lead) && !y.key.startsWith('viparita.')) bad.push(`${y.key}: listed “${p.text}”: its graha ${lead} in the varies mark`)
        if (p.varies.length) listedVaried++
      }
      for (const h of lm.heads) {
        // the head's separator only where its first row stands beside it (IN-yoga §13.10, wave 3 review 1 #6)
        const n = (h.alone ? /^Bhāva (\S+)$/ : /^Bhāva (\S+) ·$/).exec(h.text)?.[1]
        if (!n || h.varies.join() !== n || h.sr !== 1) bad.push(`${y.key}: the listed line's head “${h.text}”${h.alone ? ' (alone)' : ''} ${h.varies.length ? `marks ${h.varies.join(', ')}` : 'plain'}`)
        else headsVaried++
      }
      // East's Lagna cell's dotted edge: 3 px dots at a 5.25 px pitch (IN-yoga §13.1)
      if (lm.lgDot) {
        lgDots++
        if (lm.lgDot.width !== '3px' || lm.lgDot.dash.replace(/\s+/g, '') !== '0.01px,5.25px') bad.push(`${y.key}: East's Lagna cell dotted ${lm.lgDot.width} at ${lm.lgDot.dash}`)
      }
    }
    await ctx.setStyle(sweepStyleWas[0].toUpperCase() + sweepStyleWas.slice(1))
    await ctx.setWindow(1440, 900)
    await toYogas(ctx, null)
    ctx.check(bad.length === 0 && varied > 0 && emptyVaried > 0 && reasons > 0, `the unknown time: ${eng.length} yogas, each ringing the engine's working-moment participants; ${varied} whose grahas vary dotted, ${emptyVaried} more that ring none now and have grahas at other instants; each of them with its ringed line in the varies mark and said with the varies words; ${reasons} whose outcome varies saying why in the status line's title and the spoken line after the figure's (the conditions card's sentence); verify() clean${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
    const dotted = eng.find((y) => y.applicable === 'undetermined' && y.participantsVary === true && y.participants.length > 0)
    if (dotted) {
      await pick(ctx, dotted.key)
      // in a dotted figure the chart's own voice says the ring state with the varies words (IN-yoga §5): the hit of the
      // ringed graha's house and its ↓ announcement
      const p = dotted.participants[0]
      const sign = await page.locator(`${SVG} g.lbl[data-kind="natal"][data-point="${p}"]`).getAttribute('data-sign')
      await page.locator(`${SVG} [data-hit="${sign}"]`).focus()
      const houseHit = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')
      let stepped = ''
      for (let i = 0; i < 12 && !stepped.startsWith(ENGLISH[p]); i++) {
        await page.keyboard.press('ArrowDown')
        stepped = await page.evaluate(liveText)
      }
      await page.keyboard.press('Escape')
      ctx.check(
        houseHit.includes(`; ringed: `) && /; ringed: [^;]* \(varies with birth time\)(?:;|$)/.test(houseHit) && stepped.startsWith(ENGLISH[p]) && stepped.endsWith(`, ringed ${VARIES}`),
        `${dotted.key} dotted: the house's hit “…${houseHit.slice(houseHit.indexOf('; ringed'))}” and ↓ to ${ENGLISH[p]} “…${stepped.slice(-48)}” carry the varies words`,
      )
      await clearFocus(ctx)
      await ctx.shot('yoga-figure-unknown-dotted', page.locator(`${VIEW} .yo-col2`))
    }
    ctx.check(listedVaried > 0 && headsVaried > 0 && lgDots > 0, `the unknown time at 1280 × 800 East: ${listedVaried} listed clauses in the varies mark, each with the varies words for a screen reader; ${headsVaried} listed lines' bhāvas so marked; East's Lagna cell dotted at 3 px, 5.25 px pitch in ${lgDots} yogas`)
    // Show how's step line marks a varying result as the spoken line says it (IN-yoga §13.4): Kemadruma's step 2
    const kem = eng.find((q) => q.key === 'kemadruma')
    if (kem) {
      await pick(ctx, 'kemadruma')
      await page.locator(`${FIG} button.yf-how`).focus()
      await page.keyboard.press('d')
      await page.keyboard.press('d')
      await page.waitForFunction(() => document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line:not(:empty)')?.textContent.includes('· 2 of '), null, { timeout: 3000 })
      const st = await page.evaluate(readMarks)
      const c = shownOf(kem)[1]
      ctx.check(
        st.howVaries.join() === (c?.passVaries ? (c.pass ? 'passes' : 'fails') : '') && st.how.endsWith(c?.pass ? 'passes' : 'fails'),
        `the unknown time, Kemadruma's step 2 “${st.how}”: its result in the varies mark (${st.howVaries.join(', ') || 'none'}; the engine's passVaries ${c?.passVaries})`,
      )
      await ctx.shot('yoga-figure-unknown-how', page.locator(`${VIEW} .yo-col2`))
      await page.keyboard.press('Escape')
      await clearFocus(ctx)
    }
    // the figure's own texts under its segment, the inspector at the Moon (the kit leaves out its marked working values,
    // `.vy`); the conditions card where both cards show, below (IN-yoga §6, §11)
    await noNoonValues(ctx, ID, FIG_SCOPES, { focus: moonFocus(ctx), where: 'under the figure segment, the inspector at the Moon' })
    await clearFocus(ctx)
    await ctx.shot('yoga-figure-unknown', page.locator(`${VIEW} .yo-col2`))
    // the three styles: no degree in the chart outside the varies mark (South's and East's centre the Lagna's sign
    // alone), every working degree said with the varies words, the card's chrome free of noon values
    const styleWas = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.chartStyle)
    try {
      for (const style of ['North', 'South', 'East']) {
        await ctx.setStyle(style)
        await toYogas(ctx, null)
        await pick(ctx, eng[0].key)
        await chartNoon(ctx, `the unknown time, ${style}`)
        await workingDegrees(ctx, `the unknown time, ${style}`, UNKNOWN)
        await noNoonValues(ctx, ID, FIG_SCOPES, { focus: moonFocus(ctx), where: `in ${style}, the inspector at the Moon` })
        await clearFocus(ctx)
        if (style !== 'North') {
          // the varies rule under the value alone, never under the word space after `Lagna` (W16): its ends inside the
          // value's glyphs
          const c = await page.evaluate(ctrRule)
          ctx.check(!!c && c.x1 >= c.start && c.x2 <= c.end && c.x1 < c.x2, `the unknown time, ${style}: the centre's “${c?.text}” its rule from ${c?.x1} to ${c?.x2}, under its value (${c?.start} to ${c?.end})`)
          await ctx.shot(`yoga-figure-unknown-${style.toLowerCase()}`, page.locator(`${VIEW} .yo-col2`))
        }
      }
      // the review's: Rāja Su–Ma at 1280 × 800 in East lists its lordships in words, in the varies mark (IN-yoga §13.3)
      const rsm = eng.find((q) => q.key === 'raja:Su-Ma')
      if (rsm) {
        await ctx.setWindow(1280, 800)
        await pick(ctx, rsm.key)
        await settled(ctx, ID)
        const m = await page.evaluate(readMarks)
        const wrong = m.listedParts.filter((p) => {
          return (p.varies.length > 0) !== (rsm.conditions.find((q) => `${rsm.key}/${q.id}` === p.key)?.vary === true)
        })
        ctx.check(m.listedParts.length > 0 && m.listedParts.some((p) => p.varies.length > 0) && wrong.length === 0, `the unknown time, Rāja Su–Ma at 1280 × 800 East: ${m.listedParts.length} listed (${m.listedParts.map((p) => `${p.text}${p.varies.length ? ' [varies]' : ''}`).join('; ')}), each varying clause in the varies mark`)
        await ctx.shot('yoga-figure-unknown-listed-east-1280', page.locator(`${VIEW} .yo-col2`))
        await ctx.setWindow(1440, 900)
      }
    } finally {
      await ctx.setStyle(styleWas[0].toUpperCase() + styleWas.slice(1))
    }
    // the conditions card where both cards show (IN-yoga §6, §11): the stacked tier, 1280 × 800 at 150 %, with the
    // figure's texts, in both numeral systems; the inspector, a closed drawer there, is scanned above at 1440 × 900
    await ctx.setWindow(1280, 800, 1.5)
    try {
      await toYogas(ctx, null)
      await pick(ctx, eng[0].key)
      await noNoonValues(ctx, ID, NOON_SCOPES, { where: 'in the stacked tier, the conditions card shown' })
      await noonDevanagari(ctx, 'the unknown time in the stacked tier', () => pick(ctx, eng[0].key), NOON_SCOPES)
    } finally {
      await ctx.setWindow(1440, 900)
    }
  })

  await ctx.step('Yoga Figures: T-AUDIT, Copy as text, T-IDLE, T-PERF and the cold view switch', async () => {
    await toYogas(ctx, REF)
    await pick(ctx, 'sunapha')
    await auditFigure(ctx, { contrast: true })
    await toYogas(ctx, null)
    await keysFigure(ctx)
    await copyEqualsSpoken(ctx, ID)
    await idle(ctx, ID)
    await changeTotals(ctx)
    // the list's rows, each a yoga the scrub draws
    const listed = await page.locator(`${LIST} .yo-opt`).count()
    ctx.check(listed > 1, `T-PERF's scrub sweeps the list's ${listed} yogas`)
    await perf(ctx, ID, {
      cold: () => freshMount(ctx),
      // the instrument's stepping keys on the focused list, from its first yoga: ↓ to its last, then ↑ back to the
      // first, and again, so each of the 120 presses changes the yoga and every figure is drawn, Kemadruma's hatches and
      // the crowded cells included (IN-yoga §9; review 1: ↓ and ↑ in turn drew the first two yogas alone)
      focus: async (p) => {
        await p.locator(`${LIST} .yo-lb`).focus()
        await p.keyboard.press('Home')
      },
      scrubKeys: [...Array(listed - 1).fill('ArrowDown'), ...Array(listed - 1).fill('ArrowUp')],
      morph: async (p) =>
        p
          .locator(`${LIST} .yo-opt[data-key="gajakesari"]`)
          .click()
          .then(() => p.locator(`${LIST} .yo-opt[data-key="sunapha"]`).click()),
    })
    // Show how's D, the card's own stepping key (IN-yoga §9): 120 presses through Kemadruma's steps and back to rest, in
    // turn, at both widths (the kit's PERF_WIDTHS), each press a recorded frame whose p95 is held to the scrub's budget
    // (fix after review 2: the frame's stamp held no step, so D recorded no frame and its cost was never timed)
    for (const w of PERF_WIDTHS) {
      await ctx.setWindow(w, 900)
      await toYogas(ctx, REF)
      await pick(ctx, 'kemadruma')
      await page.locator(`${FIG} button.yf-how`).focus()
      const count0 = (await registry(ctx, ID)).frameCount
      for (let i = 0; i < 120; i++) await page.keyboard.press('d')
      const { n, sample } = framesSince(await registry(ctx, ID), count0)
      const q = sample?.length ? p95(sample) : null
      ctx.check(n === 120 && q !== null && q <= PERF_BUDGET.frameMs, `Show how's D at ${w}: 120 presses through Kemadruma's steps and rest, ${n} recorded frames, their p95 ${q === null ? 'not read' : `${q.toFixed(2)} ms`} (≤ ${PERF_BUDGET.frameMs}; load ${loadavg()[0].toFixed(2)})`)
      await page.keyboard.press('Escape')
    }
    await ctx.setWindow(1440, 900)
    // R-R's cold view switch (SCOPE C59; IN-yoga §9): per run the reference chart's tab closed and opened again on the
    // Overview (the Yogas view an <Activity> kept goes with the old tab), the figure preset as the new tab's Yoga detail
    // segment (the kit's prepare hook; a fresh tab would show Conditions and draw no figure), then the view's key, which
    // mounts the view and the figure for the first time; the kit fails a run that is a re-show or reads a cached entry.
    // The figure reads no engine series (YO1–YO3 are fields of the chart), so no view request precedes the paint
    // (`asks: false`) and none is a named exception (fix in wave 3: it timed a warm re-show of the mounted view)
    await viewSwitch(ctx, ID, {
      cold: () => freshTab(ctx, REF),
      prepare: { segment: 'figure' },
      asks: false,
      drawing: 'figure.chart svg.chart-svg',
      // the kit's usual load on host B, four trial charts of the reference chart, which the kit sends (IK §16)
      busyHostB: () => hostBLoad(ctx, REF),
      press: () => page.keyboard.press('6'),
      exceptions: {},
    })
    await toYogas(ctx, null)
  })

  await ctx.step('Yoga Figures: state coverage (IN-yoga §11): Sunaphā and Gajakesarī under the second chart, Devanagari labels, an unknown time, a polar place and reduced motion, each at rest and at Show how’s step 1, the state holding, held to T-EQ and to Copy as text = the spoken list', async () => {
    await toYogas(ctx, REF)
    const modeWas = await modeNow(ctx)
    await toYogas(ctx, null)
    const states = {
      'second chart': async () => {
        await toYogas(ctx, await secondChartTab(ctx))
        return async () => toYogas(ctx, REF)
      },
      'labels=hi': async () => {
        await ctx.openTab('Overview')
        await ctx.setMode('hi')
        return async () => {
          await ctx.openTab('Overview')
          await ctx.setMode(modeWas)
        }
      },
      'unknown time': async () => {
        await toYogas(ctx, UNKNOWN)
        return async () => toYogas(ctx, REF)
      },
      'polar place': async () => {
        await toYogas(ctx, POLAR)
        return async () => toYogas(ctx, REF)
      },
      'reduced motion': async () => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        return async () => page.emulateMedia({ reducedMotion: 'no-preference' })
      },
    }
    // a state with no setter fails here and is skipped below, so it never drops the others (review 1 of wave 4: the
    // kit's fifth state threw on the first pass and lost every state's checks)
    const missing = COVERED_STATES.filter((s) => typeof states[s] !== 'function')
    ctx.check(missing.length === 0, `${ID}: a setter for each of ${COVERED_STATES.join(', ')}${missing.length ? ` (none for ${missing.join(', ')}, skipped)` : ''}`)
    for (const key of ['sunapha', 'gajakesari'])
      for (const state of COVERED_STATES) {
        if (typeof states[state] !== 'function') continue
        const before = ctx.log.failures.length
        const restore = await states[state]()
        let measured
        let measuredStep
        try {
          await toYogas(ctx, null)
          if (await page.locator(`${LIST} .yo-opt[data-key="${key}"]`).count()) await pick(ctx, key)
          const holds = await stateHolds(ctx, ID, state)
          ctx.check(holds?.ok === true, `${ID}: ${key} · ${state}: the state holds (${holds?.read ?? 'not read: a state the kit does not know'})`)
          // at rest, under the figure segment
          await auditFigure(ctx)
          if (state === 'labels=hi') {
            // IN-yoga §13.2: a badge names the grahas and the Lagna in the script of the tokens beside it; checked on the
            // badges that name one (a Devanagari letter or a Latin abbreviation), and printed as a note where none does
            // (Gajakesarī's `× with a benefic`: a check over them could not fail, ruling C83; review 1 of wave 4)
            const script = await page.evaluate(() => {
              const svg = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] svg.chart-svg')
              const letter = /[\u0900-\u0963\u0970-\u097F]/u
              const abbr = /\b(?:As|Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)\b/
              const toks = [...(svg?.querySelectorAll('g.lbl[data-kind="natal"] text.tk') ?? [])].map((t) => t.textContent)
              const badges = [...(svg?.querySelectorAll('g.fbdg text') ?? [])].map((t) => t.textContent)
              return { tokens: toks.length > 0 && toks.every((t) => letter.test(t)), badges, named: badges.filter((b) => letter.test(b) || abbr.test(b)), latin: badges.filter((b) => abbr.test(b)), deva: badges.filter((b) => letter.test(b)) }
            })
            if (script.named.length === 0) console.log(`  note ${ID}: ${key} · labels=hi: no badge names a graha or the Lagna (${script.badges.join('; ') || 'none'}); the badges' script is checked on Sunaphā, Kemadruma and Delhi 1962 Nīcabhaṅga Ju`)
            else ctx.check(script.tokens ? script.latin.length === 0 : script.deva.length === 0, `${key} · labels=hi: the ${script.named.length} badges that name a graha or the Lagna (${script.named.join('; ')}) name them in the tokens' ${script.tokens ? 'Devanagari' : 'Latin'} script`)
            // one name in one script (IN-yoga §3; review 1: the rule line wrote the yoga in IAST beside the caption's
            // Devanagari): the rule line's instance is the caption's name line, its Devanagari runs tagged sa-Deva
            const one = await page.evaluate(() => {
              const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"]')
              const what = card?.querySelector('.inst-rule .inst-rl-what > [aria-hidden="true"]')
              const name = card?.querySelector('.yf-cap .yf-name')
              const sp = (t) => (t ?? '').replace(/\xa0/g, ' ').trim()
              // the Devanagari text the line writes outside a sa-Deva run
              const untagged = []
              const walk = what ? document.createTreeWalker(what, NodeFilter.SHOW_TEXT) : null
              for (let t = walk?.nextNode(); t; t = walk.nextNode()) if (/[\u0900-\u097F]/u.test(t.data) && !t.parentElement?.closest('[lang="sa-Deva"]')) untagged.push(t.data)
              return {
                rule: sp(what?.textContent),
                deva: [...(what?.querySelectorAll('[lang="sa-Deva"]') ?? [])].map((e) => e.textContent ?? ''),
                untagged: untagged.length,
                name: sp(name?.querySelector('.yf-run')?.textContent),
                rung: name?.getAttribute('data-rung') ?? null,
              }
            })
            // the ringed line names its grahas as their tokens draw them, in Devanagari (IN-yoga §2, §4)
            if (key === 'sunapha') {
              const rf = await page.evaluate(ringedForms)
              ctx.check(rf.line !== null && rf.tokens.length > 0 && rf.words.join(' ') === rf.tokens.join(' ') && rf.words.every((x) => /[\u0900-\u097F]/u.test(x)), `${key} · labels=hi: the ringed line “${rf.line}” names the ringed grahas as their tokens draw them (${rf.tokens.join(', ') || 'none ringed'})`)
            }
            ctx.check(
              one.rung === '0' && /[\u0900-\u097F]/u.test(one.name) && (one.rule === `Rule · ${one.name}` || one.rule.startsWith(`Rule · ${one.name} · `)) && one.deva.length > 0 && one.untagged === 0,
              `${key} · labels=hi: the rule line names the yoga as the caption does, its source after it (“${one.rule}”; the caption “${one.name}”), its Devanagari in ${one.deva.length} sa-Deva runs (${one.deva.join(' | ')}), ${one.untagged} untagged`,
            )
            // Show how's step line names the grahas and the Lagna in the label mode, as the conditions card does (IN-yoga
            // §13.4; review 3: `No tārāgraha in the 2nd from the Moon` beside Devanagari names)
            await page.locator(`${FIG} button.yf-how`).focus()
            await page.keyboard.press('d')
            await page.waitForFunction(() => document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"] p.yf-how-line')?.textContent !== '', null, { timeout: 3000 })
            const hiStep = await page.evaluate(readMarks)
            const hiHeard = await page.evaluate(readHowRung)
            const hiLeg = await page.evaluate(readLegend)
            const hiSpoken = await page.evaluate(spokenOf, FIG)
            await ctx.shot(`yoga-how-hi-${key}`, page.locator(`${VIEW} .yo-col2`))
            await page.keyboard.press('Escape')
            ctx.check(
              !!hiStep.how && /[\u0900-\u097F]/u.test(hiStep.how) && !/\b(?:Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rāhu|Ketu|Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke|As)\b/.test(hiStep.how),
              `${key} · labels=hi: Show how's step 1 in the label mode (“${hiStep.how}”), no Latin graha name`,
            )
            // heard in the spoken list's Latin words whatever the label mode (A11Y-008; IN-yoga §13.4, §13.10; review 2
            // of wave 4: an option heard `with गु`): the step line and each legend option, the drawn runs aria-hidden
            const deva = /[\u0900-\u097F]/u
            const hiOff = hiLeg.rows.filter((r) => r.heard === '' || deva.test(r.heard) || !hiSpoken.includes(r.heard) || !r.drawnHidden)
            ctx.check(
              hiHeard.hiddenShown && hiHeard.heard.startsWith(hiStep.how.split(' · ').slice(0, 2).join(' · ')) && !deva.test(hiHeard.heard) && hiLeg.rows.length > 0 && hiOff.length === 0,
              `${key} · labels=hi: Show how's step 1 heard “${hiHeard.heard}” (drawn “${hiStep.how}”), and each of the legend's ${hiLeg.rows.length} options heard as its spoken-list line, no Devanagari heard${hiOff.length ? ` (${hiOff.slice(0, 2).map((r) => `${r.step} “${r.heard}”`).join('; ')})` : ''}`,
            )
            await ctx.shot(`yoga-figure-hi-${key}`, page.locator(`${VIEW} .yo-col2`))
            // the words that name grahas (Gajakesarī's badges name none, so the check above is a note for it): Kemadruma here
            // and Nīcabhaṅga Ju on Delhi 1962 at 1280 × 800 in East, where its clauses are listed, each badge, legend
            // row and listed line naming its grahas in Devanagari, no Latin abbreviation (IN-yoga §13.2, §13.3)
            if (key === 'gajakesari') {
              const named = []
              const latin = []
              for (const [chart, yoga, w, h, style] of [
                [REF, 'kemadruma', 1440, 900, null],
                [DELHI, 'neechabhanga:Ju', 1280, 800, 'East'],
              ]) {
                const styleWas = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.chartStyle)
                if (style) await ctx.setStyle(style)
                await ctx.setWindow(w, h)
                await toYogas(ctx, chart)
                await pick(ctx, yoga)
                const words = await page.evaluate(() => {
                  const card = document.querySelector('.tab-panel:not([style*="none"]) .view-yogas [data-inst="yoga"]')
                  const seen = (el) => {
                    const c = el.cloneNode(true)
                    for (const h of c.querySelectorAll('.visually-hidden')) h.remove()
                    return c.textContent.trim()
                  }
                  return [...(card?.querySelectorAll('svg.chart-svg g.fbdg text') ?? []), ...(card?.querySelectorAll('.yf-leg [role="option"]') ?? [])].map(seen)
                })
                const graha = /[\u0900-\u097F]/u
                named.push(...words.filter((t) => graha.test(t)).map((t) => `${yoga}: ${t}`))
                latin.push(...words.filter((t) => /\b(?:As|Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)\b/.test(t)).map((t) => `${yoga}: ${t}`))
                if (style) await ctx.setStyle(styleWas[0].toUpperCase() + styleWas.slice(1))
              }
              await ctx.setWindow(1440, 900)
              await toYogas(ctx, REF)
              await pick(ctx, key)
              ctx.check(named.length > 0 && latin.length === 0, `labels=hi: Kemadruma's and Delhi 1962 Nīcabhaṅga Ju's badges, legend rows and listed lines name their grahas in Devanagari (${named.length}: ${named.slice(0, 3).join(' | ')}), ${latin.length} with a Latin abbreviation${latin.length ? ` (${latin.slice(0, 3).join(' | ')})` : ''}`)
            }
          }
          await copyEqualsSpoken(ctx, ID)
          measured = await perf(ctx, ID, { cold: () => freshMount(ctx) })
          // at Show how's step 1 (review 2 of wave 4: an audit reading at each width at the window's ratio alone, and no
          // T-EQ or T-PERF there): the same audit, held at each reading, Copy as text = the spoken list, and T-PERF, the
          // step read as kept after each cold mount (it is the tab's, §13.4)
          const name = `${key} · ${state} at Show how's step 1`
          const step1 = { name, enter: () => howAtStep1(ctx, name), holds: async () => HOW_STEP1.test(await page.evaluate(howNow)) }
          await ctx.setWindow(1440, 900)
          await auditFigure(ctx, { mode: step1 })
          await copyEqualsSpoken(ctx, ID)
          let dropped = 0
          measuredStep = await perf(ctx, ID, {
            cold: async () => {
              const p = await freshMount(ctx)
              if (!(await step1.holds())) dropped++
              return p
            },
          })
          ctx.check(dropped === 0, `${ID} ${name}: Show how kept at step 1 across each of T-PERF's cold mounts${dropped ? ` (${dropped} back at rest after one)` : ''}`)
          await howToRest(ctx)
          // T-EQ in the stacked tier, both cards on screen, at rest and at Show how's step 1 (a pick clears the step, so
          // the step is entered after it); under the unknown time the noon scan there, the conditions card shown, the
          // figure's texts and the card (NOON_SCOPES), at each, in both numeral systems
          await ctx.setWindow(1280, 800, 1.5)
          await toYogas(ctx, null)
          if (await page.locator(`${LIST} .yo-opt[data-key="${key}"]`).count()) await pick(ctx, key)
          const modes = [
            ['at rest', () => howToRest(ctx)],
            ["at Show how's step 1", () => howAtStep1(ctx, `${name} in the stacked tier`)],
          ]
          for (const [mode, enter] of modes) {
            await enter()
            await tEq(ctx, `${key} · ${state} ${mode}`)
            if (state !== 'unknown time') continue
            const shown = await page.evaluate((sel) => [...document.querySelectorAll(sel)].some((e) => e.getClientRects().length > 0), COMPANION)
            ctx.check(shown, `${ID}: ${key} · ${state} ${mode}: the companion, the conditions card, is shown for the noon scan`)
            await noNoonValues(ctx, ID, NOON_SCOPES, { where: `${mode} in the stacked tier` })
            await noonDevanagari(ctx, `${key} · ${state} ${mode} in the stacked tier`, enter, NOON_SCOPES)
          }
          await howToRest(ctx)
          await ctx.setWindow(1440, 900)
          // under the unknown time at 1440 × 900, under the figure segment: the figure's texts and the docked inspector at
          // the Moon (`moonFocus`), at rest and at Show how's step 1, in both numeral systems; then the working degrees
          if (state === 'unknown time') {
            await toYogas(ctx, null)
            for (const [mode, enter] of modes) {
              await enter()
              const o = { focus: moonFocus(ctx) }
              await noNoonValues(ctx, ID, FIG_SCOPES, { ...o, where: `${mode} under the figure segment, the inspector at the Moon` })
              await noonDevanagari(ctx, `${key} · ${state} ${mode} under the figure segment, the inspector at the Moon`, enter, FIG_SCOPES, o)
              await clearFocus(ctx)
            }
            await howToRest(ctx)
            await workingDegrees(ctx, `${key} · ${state}`, UNKNOWN)
          }
        } finally {
          await ctx.setWindow(1440, 900)
          await restore()
        }
        const failed = ctx.log.failures.length - before
        ctx.check(
          failed === 0 && !!measured && !!measuredStep,
          `${ID}: ${key} · ${state}: the state held; at rest and at Show how's step 1 each audited, held to T-EQ and to Copy as text = the spoken list, and measured${state === 'unknown time' ? '; scanned for noon values at each in both numeral systems, the conditions card in the stacked tier and the figure with the inspector at the Moon at 1440 × 900' : ''}; ${failed} failures`,
        )
      }
    await toYogas(ctx, REF)
    await devStrings(ctx, ID)
    // a chart tab activates in a transition (AppShell's activate): the step ends once the tab it began on is selected,
    // so the next step reads its own start from the tab strip, not the tab this one left last
    const back = { name: startedOn ?? '', exact: true }
    await tabs.getByRole('tab', back).click()
    await tabs.getByRole('tab', { ...back, selected: true }).waitFor()
  })
}
