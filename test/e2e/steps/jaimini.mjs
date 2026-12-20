/**
 * Jaimini (U6; plan-redesign §3.8, docs/spec/redesign/U6.md):
 * - its charts pass verifyCharts (the D9 kārakāṃśa chart and the rāśi-dṛṣṭi chart) in the label mode, and in the
 *   Devanagari mode at 1440 and 1280, light and dark (the D9 is S class at 1280, where Devanagari grahas crowd a cell);
 *   the D9 card is shot whole in Devanagari at both sizes and in both schemes;
 * - the pada table marks the Upapada "(UL)" on exactly one row, A12 under the default setting;
 * - no kāraka cell is empty (a vacant role says why), the scheme is stated, and no text reads "undefined";
 * - the kārakāṃśa is shown and is the engine's D9 sign of the Ātmakāraka; its D9 and the rāśi-dṛṣṭi chart carry chart
 *   headings ("D9 Navāṃśa", "D1 Rāśi");
 * - under the eight-kāraka scheme the footnote says how Rāhu's advancement is counted (Rāhu named in the label mode);
 * - longitudes read as on every other screen (DESIGN §2.2; cross-screen cohesion): the sign's abbreviation first, then
 *   the position in the sign with unpadded degrees, truncated (`Pi 7°17′34″`, never `07°17′34″ Pi`), equal to the
 *   engine's value formatted here independently; every longitude column keeps one x for its signs and one for its ″
 *   marks; the kāraka advancements are the same unpadded figures (`9°17′04″`, never `09°17′04″`), the engine's;
 * - the special lagna and upagraha codes are one scheme, two ASCII letters with no lowercase l (Inter draws l as I):
 *   BL HL GL SL PP VL, Dh Vy Pv IC UK, Gk Md Ka Mr Ap Yg (Kāla's code read "Kā", the one diacritic code; cohesion QA);
 * - every table row is 24 px (DESIGN rows 24: the graha and sign buttons made three tables' rows 25), and a row's
 *   graha or sign button sets its name on the baseline of the row's other cells;
 * - each co-lord line reads as a sentence: "<sign> co-lord <lord> over <other> · <reason>", no rule number; each is a
 *   whole number of 20 px lines in every label mode, so in Devanagari every card stays on whole pixels and, with as many
 *   co-lord lines as in the Latin mode, on its Latin-mode top (the Devanagari names' 1.5 line had made the Ārūḍha card
 *   7.61 px taller and set the three cards under it on fractional tops);
 * - one card inset at 1440 and 1280 (the Daśā lanes card's): every title 10 px under its card's top and 14 px in, on
 *   each of the eight cards (the Argalā card the eighth);
 * - a sign row is a 24 px button; pressing it selects the sign and the chart hatches the signs it aspects;
 * - one spelling of a term on one screen, as on Strength (`textOffences`): in the English and IAST label modes no word
 *   with IAST marks writes च as an English ch ("cheṣṭā"), and every apostrophe and quote of the view's text, titles
 *   and accessible names is typographic;
 * - in the IAST and Devanagari label modes every word with IAST marks sits under lang="sa-Latn" and every Devanagari
 *   word under lang="sa-Deva" (DESIGN I8, the titles' glosses too; the charts' own text is ChartView's); in
 *   Devanagari (names and abbreviations) every dṛṣṭi row writes its sign once, by name, with no short form beside it
 *   (it read "कर्क कर्क", QA round 2), the names start on one x, and every aspected sign is written by the same name as
 *   its row (no "कुं" beside "कुम्भ");
 * - every card title is set in the UI face (Inter), 500, as every screen's panel titles (cross-screen cohesion: the
 *   display face is for identity only);
 * - with Devanagari numerals every figure is in Devanagari digits (advancements, pada heads "A१ (AL)", counts, the
 *   scheme note, the Argalā houses and references); only source citations ("BPHS 29", "section 10.6") and varga keys ("D9",
 *   "D108") keep Latin digits;
 * - a Vedic day with a sunrise but no next sunrise (Tromsø 1990-11-23 22:00, entered through the birth form, deleted
 *   again from its Home row): the time-based upagrahas read "— no next sunrise" as the engine's `SUNRISE_POLAR` says
 *   (its sentence in the tooltip), never "no sunrise", while the special lagnas, which need only the sunrise, are
 *   computed and their head counts the time since it;
 * - at 150 % and 200 % zoom (1280 × 800) the view neither overflows nor cuts a text to an ellipsis (the pairs and the
 *   sign table with its chart stack);
 * - S6 (plan-final §6): the Ārūḍha card's varga selector lists the vargas the engine computed sets for (D1 first, in
 *   the app's order) and shows the chosen varga's set, the engine's (D9: its padas and AL); the Argalā card shows, for
 *   the reference chosen in its head (bhāva 1 by default, 1–12 and AL), the engine's five pairs in its order with each
 *   place's house, sign and grahas, the rule by name and the outcome in words, a tie "tie (strength not compared)", and
 *   under a viparīta argalā the disputed reading's footnote; each place group's head (Argalā, Virodhārgalā) starts on
 *   its sign column's rail, its counts right-aligned on one edge to its left (U6 QA: the heads stood on no column's
 *   edge), at 1440 and 1280, in the label mode and in Devanagari;
 * - S6 states the default settings never show (U6 QA), each saved through the app's channel and restored: Māndi at the
 *   start of Saturn's part writes one "Gulika = Māndi" row, the engine's, with no Md row; the argalā reversal at Ketu's
 *   sign, then at either node's, gives the engine's pairs counted backwards (checked independently) and names the node;
 * - the paired cards (Kārakas and Tārās, Ārūḍha and Kārakāṃśa, Special lagnas and Upagrahas) share their head row
 *   (subgrid): at 1280 × 800, 1366 × 768 and 1440 × 900, on the e2e chart and on an unknown-time chart (whose heads carry
 *   the "varies with birth time" tag; converge-2: unequal at 1280 and 1366), each pair's heads are one height, its
 *   bodies start on one y and its cards end level, in the label mode and in Devanagari;
 * - screenshots at 1440 × 900 and 1280 × 800, light and dark (the Argalā card at bhāva 4: a tie and a viparīta argalā
 *   on this chart), of the unknown-time chart too, and at 200 %; every shot waits for the overlay scrollbar to fade
 *   after a scroll;
 * - W14 on the unknown-time chart: the Cara kāraka, Kārakāṃśa, Ārūḍha pada and Argalā, whose records the engine
 *   judges only as wholes (`karakas`, `arudhas`, `argala`), mark the heads of what may change and the facts outside
 *   their tables with "may change", never a value cell, and their tags say so (`recordVariesOffences`); on the known
 *   chart none carries a mark or a tag. The Cara kāraka and Kārakāṃśa cards treat a role as the Kāraka Ladder does:
 *   once the engine's day ladder (JA4) has landed, each role over the birth day, as JA4's record gives it (its holders
 *   in turn, its advancement's range, the day's Ātmakāraka and kārakāṃśa; IN-karaka §13.6); before it lands, a holder,
 *   the Ātmakāraka and the kārakāṃśa read `undetermined` by their keys and every advancement does (§7, R-U); no value of
 *   theirs is the working chart's;
 * - W18 at the line: the Special lagnas and Upagraha band draws the rules of each line at one depth (the Sun-based
 *   Dh's figure beside the by-time Gk's, in Devanagari too), each whole and clear, read in pixels (`bandRules`).
 */
import { viewTabStep } from '../lib/harness.mjs'
import { readRule, ruleFaults, ruleSaid, varyMarks } from '../lib/varies.mjs'
import { arrowFaults, arrowWords, arrowsInline, dayRangeText, dayRuns, karakamshaItems } from './instruments/karaka.mjs'
import { INPUT } from './new-chart.mjs'

/** The renderer's key for the chart the app reopens on (as dashas.mjs and saved-chart.mjs reopen on the e2e chart). */
const LAST_KEY = 'jyotish.ui.lastChartId.v1'

/**
 * A screenshot once the macOS overlay scrollbar has faded. It shows on every scroll, a programmatic one too (a click
 * scrolls its target into view), and fades about half a second later (measured on this build: visible 300 ms after a
 * scroll, gone by 800 ms); the harness waits 250 ms, so a shot right after a scroll caught the thumb (U6 fix round 3).
 */
async function shotSettled(ctx, name, target) {
  await ctx.page.waitForTimeout(900)
  await ctx.shot(name, target)
}

/**
 * The view's last act in the harness's `viewTabStep`: scroll the workspace to its end and wait out the overlay
 * scrollbar. The harness then scrolls to the end and shoots `<slug>-bottom` 250 ms later, inside the thumb's fade (QA
 * round 2: the thumb in the Strength and Jaimini bottom shots); its scroll now moves nothing, so no thumb shows. The
 * harness itself should wait as `shotSettled` does (requested of INT, test/e2e/lib/harness.mjs `viewTabStep`).
 */
async function settleAtBottom(ctx) {
  await ctx.page.locator('.workspace').evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await ctx.page.waitForTimeout(900)
}

const SIGN_ABBR = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
const SIGN_EN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
const SIGN_IAST = ['Meṣa', 'Vṛṣabha', 'Mithuna', 'Karka', 'Siṃha', 'Kanyā', 'Tulā', 'Vṛścika', 'Dhanus', 'Makara', 'Kumbha', 'Mīna']
// display §2.1–2.2: the Devanagari names, and the short forms that are not themselves a name (कर्क and कन्या are both;
// बृ is `labels.hiJupiter`'s alternative).
export const SIGN_HI = ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुम्भ', 'मीन']
export const GRAHA_HI = ['सूर्य', 'चन्द्र', 'मङ्गल', 'बुध', 'गुरु', 'शुक्र', 'शनि', 'राहु', 'केतु']
export const SHORT_ONLY_HI = ['मे', 'वृष', 'मि', 'सिं', 'तु', 'वृश्चि', 'ध', 'मक', 'कुं', 'मी', 'सू', 'चं', 'मं', 'बु', 'गु', 'बृ', 'शु', 'श', 'रा', 'के', 'ल']
// The nine tārās (jaimini-misc §10.2), the special lagnas (§8) and the upagrahas (§9) in Devanagari, each the IAST name
// letter for letter (the tārās as the inspector writes them).
const TARA_HI = ['जन्म', 'सम्पत्', 'विपत्', 'क्षेम', 'प्रत्यरि', 'साधन', 'नैधन', 'मित्र', 'परम-मित्र']
const POINT_HI = ['भाव लग्न', 'होरा लग्न', 'घटी लग्न', 'श्री लग्न', 'प्राणपद', 'वर्णद लग्न', 'धूम', 'व्यतीपात', 'परिवेष', 'इन्द्रचाप', 'उपकेतु', 'गुलिक', 'मान्दि', 'गुलिक = मान्दि', 'काल', 'मृत्यु', 'अर्धप्रहर', 'यमघण्टक']

/** An IAST mark, the letters that make a word IAST rather than English. */
const IAST_MARK = /[āīūṛṝḷḹṅñṭḍṇśṣṃḥ]/iu

/**
 * The words of `text` that write च as an English "ch" among IAST marks: "cheṣṭā" is neither IAST ("ceṣṭā": IAST writes
 * च as c and keeps ch for छ) nor ASCII ("cheshta"). Strength's Moon pakṣa region printed "the Moon's cheṣṭā bala" from
 * the Settings catalogue, under the legend's, the components' and the Kāla context's "Ceṣṭā" (U6 QA). No word on the
 * three U6 views has छ, so any ch in a word with an IAST mark is that hybrid.
 */
export function hybridCh(text) {
  return [...new Set(text.normalize('NFC').split(/[^\p{L}\p{M}]+/u).filter((w) => /ch/iu.test(w) && IAST_MARK.test(w)))]
}

/**
 * The offences in `text` against one spelling of a term on a screen (shared by the three U6 steps): a hybrid ch
 * (`hybridCh`), and a straight apostrophe or quote, where the app writes typographic ones (the Settings view shows the
 * catalogue's words through `curly`; Strength showed "the Moon's" and "the working chart's" straight). Each offence
 * quotes the text around it.
 */
export function textOffences(text) {
  const near = (i, n) => text.slice(Math.max(0, i - 24), i + n + 24).trim()
  return [
    ...hybridCh(text).map((w) => `hybrid "${w}" in "…${near(text.indexOf(w), w.length)}…"`),
    ...[...text.matchAll(/['"]/g)].map((m) => `straight ${m[0]} in "…${near(m.index ?? 0, 1)}…"`),
  ]
}

/**
 * In the page: the words of the view `cls` in the visible tab, its text with every title and accessible name (the
 * tooltips say as much as the cells), one space for each run of white space.
 */
export function viewWords(cls) {
  const v = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)?.querySelector(`.${cls}`)
  if (!v) return ''
  const attrs = [...v.querySelectorAll('[title], [aria-label]')].flatMap((e) => [e.getAttribute('title') ?? '', e.getAttribute('aria-label') ?? ''])
  return [v.textContent ?? '', ...attrs].join(' · ').replace(/\s+/g, ' ')
}

/**
 * In the page (shared by the Strength and Aṣṭakavarga steps): a view's lead title as the reader sees it, for the one
 * lead-title treatment of the Daśā lanes, Ṣaḍbala and Aṣṭakavarga (cohesion QA): the title box's weight, size / line
 * height and letter spacing (`box`) and its face apart (`boxFace`: the Daśā box is the display face, which sets none of
 * its glyphs; Requests: U4); the IAST name run's face, weight, size and letter spacing; the gloss's face and size; the
 * name's baseline below the box's top; the box's place (`x`, `y`: its top-left corner in the workspace's content, so
 * the workspace's scroll does not enter); and the text (the name and its gloss parted by a space). `sel` is the
 * title's selector in the visible tab.
 */
export function leadTitle(sel) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const h = panel?.querySelector(sel)
  if (!h) return null
  const name = h.querySelector('[lang="sa-Latn"]')
  const gloss = h.querySelector('.deva-gloss')
  const ws = h.closest('.workspace')
  if (!name || !gloss || !ws) return null
  const fam = (cs) => cs.fontFamily.split(',')[0].replace(/["']/g, '').trim()
  const r2 = (v) => Math.round(v * 100) / 100
  const cs = getComputedStyle(h)
  const ns = getComputedStyle(name)
  const gs = getComputedStyle(gloss)
  const m = document.createElement('span')
  m.style.cssText = 'display:inline-block;width:0;height:0'
  name.appendChild(m)
  const hr = h.getBoundingClientRect()
  const base = r2(m.getBoundingClientRect().bottom - hr.top)
  m.remove()
  const wr = ws.getBoundingClientRect()
  return {
    boxFace: fam(cs),
    box: `${cs.fontWeight} ${cs.fontSize}/${cs.lineHeight} ls ${cs.letterSpacing}`,
    name: `${fam(ns)} ${ns.fontWeight} ${ns.fontSize} ls ${ns.letterSpacing}`,
    gloss: `${fam(gs)} ${gs.fontSize}`,
    base,
    x: r2(hr.left - wr.left + ws.scrollLeft),
    y: r2(hr.top - wr.top + ws.scrollTop),
    text: h.textContent.replace(/\s+/g, ' ').trim(),
    parted: h.textContent.replace(/\s+/g, ' ').trim() === `${name.textContent.trim()} ${gloss.textContent.trim()}`,
  }
}

/**
 * The lead titles `a` and `b` (`leadTitle`) read alike and stand alike: the box's size and spacing, the name run, the
 * gloss, the name's baseline in the box, and the box's place in the workspace (cohesion QA: at 1440 the Ṣaḍbala and
 * Aṣṭakavarga leads stood 2 px right of and 2 px under the Daśā lead, a jump on every tab switch), each to 0.05 px.
 */
export function sameLead(a, b) {
  return Boolean(a && b && a.box === b.box && a.name === b.name && a.gloss === b.gloss && Math.abs(a.base - b.base) < 0.05 && Math.abs(a.x - b.x) < 0.05 && Math.abs(a.y - b.y) < 0.05)
}

/** The card inset of every card of the three U6 views, the Daśā lanes card's (strength.css `.panel`): top, left. */
export const CARD_INSET = [10, 14]

/**
 * In the page (shared by the three U6 steps; cohesion QA): each card of the view `cls` in the visible tab as its frame
 * stands, its top and height in the workspace's content (`top`, `h`), and its title's offset from the card's top-left
 * corner (`dx`, `dy`; null for a card without a title). A card on a fractional y sets its hairlines and table rules
 * between device pixels (the Devanagari co-lord lines had put three Jaimini cards 0.61 px down); a title off the inset
 * reads as a second rhythm (the Components title stood 2.5 px under the others, pushed down by its control).
 */
export function cardFrames(cls) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector(`.${cls}`)
  const ws = root?.closest('.workspace')
  if (!root || !ws) return null
  const wr = ws.getBoundingClientRect()
  const r2 = (v) => Math.round(v * 100) / 100
  return [...root.querySelectorAll('section.panel')]
    .filter((s) => s.getClientRects().length > 0)
    .map((s) => {
      const r = s.getBoundingClientRect()
      const h = [...s.querySelectorAll('h2, h3')].find((x) => !x.closest('figure.chart'))
      const hr = h?.getBoundingClientRect()
      return {
        t: (h?.textContent ?? s.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim().slice(0, 24),
        top: r2(r.top - wr.top + ws.scrollTop),
        h: r2(r.height),
        dx: hr ? r2(hr.left - r.left) : null,
        dy: hr ? r2(hr.top - r.top) : null,
      }
    })
}

/**
 * The offences of `frames` (`cardFrames`): a card whose top or height is off a whole pixel (0.01 px), a title off the
 * one card inset (`CARD_INSET`, 0.01 px). Each names its card.
 */
export function frameOffences(frames) {
  const frac = (v) => Math.abs(v - Math.round(v)) > 0.01
  const [top, left] = CARD_INSET
  return (frames ?? []).flatMap((c) => [
    ...(frac(c.top) || frac(c.h) ? [`"${c.t}" top ${c.top} h ${c.h}`] : []),
    ...(c.dy !== null && (Math.abs(c.dy - top) > 0.01 || Math.abs(c.dx - left) > 0.01) ? [`"${c.t}" title at ${c.dx} / ${c.dy}`] : []),
  ])
}

/** In the page: the height of each co-lord sentence of the Ārūḍha card (`.jm-co .co`), 20 px a line in every mode. */
function coLordLines() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  return [...(panel?.querySelectorAll('.view-jaimini .jm-co .co') ?? [])].map((c) => Math.round(c.getBoundingClientRect().height * 100) / 100)
}

/**
 * At the window size `w` now set (shared by the Strength and Aṣṭakavarga steps; cohesion QA): the lead title `sel` of
 * the tab `tab` (its card `card` waited for) reads and stands as the Daśā lanes title read on the Daśā tab at the same
 * size (`sameLead`), then back to `tab`. The wide tier had moved the U6 leads 2 px right and down at 1440 only.
 */
export async function checkLeadAtSize(ctx, tab, sel, card, w) {
  const { page } = ctx
  const lead = await page.evaluate(leadTitle, sel)
  await ctx.openTab('Daśās')
  await ctx.panel().locator('.view-dashas .dx-head h2').waitFor()
  const dx = await page.evaluate(leadTitle, '.view-dashas .dx-head h2')
  await ctx.openTab(tab)
  await ctx.panel().locator(card).waitFor()
  ctx.check(
    sameLead(lead, dx),
    `${tab} ${w}: the lead title stands where the Daśā lanes title does and reads as it (${tab}: ${lead?.box}, ${lead?.name}, baseline ${lead?.base}, at ${lead?.x} / ${lead?.y}; Daśā: ${dx?.box}, ${dx?.name}, baseline ${dx?.base}, at ${dx?.x} / ${dx?.y})`,
  )
}

/**
 * In the page, Devanagari label mode (W2 QA, shared by the three U6 steps): the Devanagari short forms of `shortOnly` the
 * view `cls` writes outside a chart and outside the places `allow` names (CSS selectors), each with the text of its
 * cell, so "श शनि" (a short form beside its name) and a short form written alone both show.
 */
export function shortFormsIn([cls, shortOnly, allow]) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector(`.${cls}`)
  if (!root) return null
  const skip = ['figure.chart', ...allow].join(', ')
  const strays = new Set()
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const el = n.parentElement
    if (!el || el.closest(skip)) continue
    for (const tok of (n.textContent ?? '').split(/[\s,·()]+/u))
      if (shortOnly.includes(tok)) strays.add(`${tok} in "${(el.closest('td, th, dd, dt, p, h2, h3, li, button') ?? el).textContent.replace(/\s+/g, ' ').trim().slice(0, 48)}"`)
  }
  return [...strays]
}

/**
 * In the page, Devanagari label mode (U6 QA round 3): the view's Devanagari short forms outside a longitude's sign cell
 * (a short form beside its name, "AL मक मकर", "श शनि", or alone where the card names the sign), and what the buttons,
 * facts, pada rows and kāraka rows write.
 */
function devanagariForms([shortOnly]) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-jaimini')
  if (!root) return null
  const strays = new Set()
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const el = n.parentElement
    if (!el || el.closest('figure.chart, td.ls')) continue
    for (const tok of (n.textContent ?? '').split(/[\s,·()]+/u))
      if (shortOnly.includes(tok)) strays.add(`${tok} in "${(el.closest('td, th, dd, .f, .co, p') ?? el).textContent.replace(/\s+/g, ' ').trim().slice(0, 48)}"`)
  }
  const words = (sel) => [...root.querySelectorAll(sel)].map((x) => x.textContent.replace(/\s+/g, ' ').trim())
  const x = (el) => Math.round(el.getBoundingClientRect().left * 10) / 10
  const textW = (el) => {
    const rg = document.createRange()
    rg.selectNodeContents(el)
    return Math.round(rg.getBoundingClientRect().width * 10) / 10
  }
  const slot = root.querySelector('table.jm-at .pslot.solo')
  const font = (el) => {
    const cs = getComputedStyle(el)
    return `${cs.fontFamily.split(',')[0]} ${cs.fontWeight} ${cs.fontSize}`
  }
  return {
    strays: [...strays],
    buttons: words('button.jm-g'),
    facts: words('.jm-a .factline .f'),
    kk: words('.jm-kk dd.kk .sg'),
    padaSigns: words('table.jm-at tbody td:nth-child(2) > b'),
    lords: words('table.jm-at tbody td:nth-child(3)'),
    co: words('.jm-co .co'),
    karaka: [...root.querySelectorAll('table.jm-kt tbody th')].map((th) => ({ code: th.querySelector('.kc')?.textContent.trim() ?? '', name: th.querySelector('[lang="sa-Deva"]')?.textContent.trim() ?? '' })),
    tags: [...new Set([...root.querySelectorAll('table.jm-at tbody td .tag')].map(x))],
    nTags: root.querySelectorAll('table.jm-at tbody td .tag').length,
    slot: slot ? { w: parseFloat(getComputedStyle(slot).minWidth), font: font(slot) } : null,
    // the twelve names as the dṛṣṭi rows set them (the widest the pada slot must hold), and their face
    names: [...root.querySelectorAll('table.jm-dt .gname.solo')].map((el) => ({ t: el.textContent.trim(), w: textW(el), font: font(el) })),
    // W2 QA: the tārā column's names and the special lagnas' and upagrahas' names, with their lang
    taras: [...root.querySelectorAll('table.jm-tt tbody td:nth-child(3) > [lang]')].map((el) => ({ t: el.textContent.trim(), lang: el.getAttribute('lang') })),
    points: [...root.querySelectorAll('table.jm-lt tbody th .gname')].map((el) => ({ t: el.textContent.trim(), lang: el.getAttribute('lang') })),
  }
}

async function setWindow(ctx, w, h) {
  const { app, page } = ctx
  await app.evaluate(
    ({ BrowserWindow }, [cw, ch]) => {
      const win = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
      win.setContentSize(cw, ch)
    },
    [w, h],
  )
  await page.waitForFunction(({ ww, hh }) => Math.abs(innerWidth - ww) < 1.5 && Math.abs(innerHeight - hh) < 1.5, { ww: w, hh: h }, { timeout: 5_000 }).catch(() => undefined)
  await page.waitForTimeout(400)
}

async function setZoom(ctx, z) {
  await ctx.app.evaluate(({ BrowserWindow }, f) => {
    BrowserWindow.getAllWindows()
      .find((x) => x.isVisible() && !x.isDestroyed())
      .webContents.setZoomFactor(f)
  }, z)
  await ctx.page.waitForTimeout(500)
}

/** The checked label language, as `ctx.setMode` takes it (the radio group is on Overview). */
async function modeNow(ctx) {
  const g = ctx.page.getByRole('radiogroup', { name: 'Label language' })
  for (const [name, v] of [
    ['English', 'English'],
    ['IAST', 'IAST'],
    ['देवनागरी', 'hi'],
  ]) {
    if (await g.getByRole('radio', { name, exact: true }).isChecked()) return v
  }
  return 'English'
}

/** In the page: text of the view whose script has no matching lang (IAST marks need sa-…; Devanagari needs sa-Deva). */
function untagged(cls) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector(`.${cls}`)
  if (!root) return ['no view']
  const bad = new Set()
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = (n.textContent ?? '').trim()
    const el = n.parentElement
    if (!t || !el || el.closest('figure.chart')) continue
    const lang = el.closest('[lang]')?.getAttribute('lang') ?? ''
    if (/[āīūṛṝḷṃṅñṭḍṇśṣḥĀĪŪṚṜḶṂṄÑṬḌṆŚṢḤ]/.test(t) && !lang.startsWith('sa')) bad.add(`"${t.slice(0, 32)}" (${lang || 'no lang'})`)
    // Sanskrit in Devanagari: sa-Deva (DESIGN I8, names.ts langOf), the titles' glosses too (U6 QA round 3: they were
    // tagged a bare `sa`, and before that names were `hi`; both stale tags)
    if (/[\u0900-\u097F]/.test(t) && lang !== 'sa-Deva') bad.add(`"${t.slice(0, 32)}" (${lang || 'no lang'})`)
  }
  return [...bad]
}

/** In the page: texts of the view cut to an ellipsis, and a workspace that scrolls sideways. */
function clippedIn(cls) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector(`.${cls}`)
  if (!root) return ['no view']
  const out = []
  for (const el of root.querySelectorAll('*')) {
    if (getComputedStyle(el).textOverflow !== 'ellipsis' || el.getClientRects().length === 0) continue
    if (el.scrollWidth > el.clientWidth + 1) out.push(`"${(el.textContent ?? '').trim().slice(0, 40)}" ${el.scrollWidth}>${el.clientWidth}`)
  }
  const ws = document.querySelector('.workspace')
  if (ws && ws.scrollWidth > ws.clientWidth + 1) out.push(`the workspace scrolls sideways ${ws.scrollWidth}>${ws.clientWidth}`)
  return out
}

/**
 * In the page: every card title of the view whose text (the Devanagari gloss and tags aside) is set in more than one
 * face (`mixed`), and every title not in the UI face (Inter) at 500 (`off`): one rule for every screen's panel titles,
 * the display face being for identity only (chart names, sheet titles, dates). An instrument card's title is the kit's,
 * 600 (IK §11; IN-karaka §9; the split ruled in SCOPE C12), its Devanagari gloss `.inst-deva`.
 */
function titleFaces(cls) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector(`.${cls}`)
  if (!root) return { n: 0, mixed: ['no view'], off: [], faces: [] }
  const heads = [...root.querySelectorAll('h2, h3')].filter((h) => !h.closest('figure.chart'))
  const mixed = []
  const off = []
  const all = new Set()
  for (const h of heads) {
    const faces = new Set()
    const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT)
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      const el = t.parentElement
      if (!t.textContent.trim() || !el || el.closest('.deva-gloss, .inst-deva, .tag')) continue
      faces.add(getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim())
    }
    for (const x of faces) all.add(x)
    if (faces.size > 1) mixed.push(`"${h.textContent.trim()}": ${[...faces].join(' + ')}`)
    const weight = getComputedStyle(h).fontWeight
    if ([...faces].some((x) => x !== 'Inter') || weight !== (h.classList.contains('inst-t') ? '600' : '500')) off.push(`"${h.textContent.trim()}": ${[...faces].join(' + ')} ${weight}`)
  }
  return { n: heads.length, mixed, off, faces: [...all] }
}

/**
 * In the page: the height of every body row of the view's tables outside the charts (DESIGN rows 24), and, for each
 * graha or sign button in a row, its name's text box against the row's other Latin text in the same size (the bottoms
 * of two text boxes in one face and size meet when their baselines do).
 */
function rowFacts(cls) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector(`.${cls}`)
  const tables = [...(root?.querySelectorAll('table') ?? [])].filter((t) => !t.closest('figure.chart'))
  const off = []
  const base = []
  const baseOff = []
  // A cell's first text outside buttons and drawings, and the bottom of its glyph box (a range on the text node alone:
  // a cell's own box takes in its bar, the mini bars' grid).
  const firstText = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    // words only a screen reader hears (`.visually-hidden`: the empty value's "none", W15) are no figure of the row
    for (let x = w.nextNode(); x; x = w.nextNode()) if (/\S/.test(x.textContent) && !x.parentElement.closest('button, svg, [aria-hidden="true"], .visually-hidden')) return x
    return null
  }
  const textBottom = (node) => {
    const rg = document.createRange()
    rg.selectNodeContents(node)
    return rg.getBoundingClientRect().bottom
  }
  let n = 0
  for (const t of tables) {
    for (const tr of t.querySelectorAll('tbody tr')) {
      n += 1
      const h = Math.round(tr.getBoundingClientRect().height * 100) / 100
      if (h !== 24) off.push(`${t.className.replace('ptable ', '')} row ${n}: ${h} px`)
      const btn = tr.querySelector('button .gname:not([lang="sa-Deva"])')
      const walk = btn && document.createTreeWalker(btn, NodeFilter.SHOW_TEXT)
      let own = walk?.nextNode() ?? null
      while (own && !/\S/.test(own.textContent)) own = walk.nextNode()
      if (!own) continue
      const size = getComputedStyle(btn).fontSize
      const other = [...tr.querySelectorAll('td')].map(firstText).find((x) => x && getComputedStyle(x.parentElement).fontSize === size)
      if (!other) continue
      const d = Math.round((textBottom(own) - textBottom(other)) * 100) / 100
      base.push(d)
      if (Math.abs(d) > 0.01) baseOff.push(`${t.className.replace('ptable ', '')} "${btn.textContent}" ${d > 0 ? '+' : ''}${d} px`)
    }
  }
  return { n, off, base, baseOff, tables: tables.map((t) => t.className.replace('ptable ', '')) }
}

/** Independent of the view's code: an arc within a sign (0–30°), truncated, degrees unpadded (DESIGN §2.2): `9°17′04″`. */
function dmsInSign(x) {
  const d = Math.trunc(x)
  const mf = (x - d) * 60
  const m = Math.trunc(mf)
  const s = Math.trunc((mf - m) * 60)
  return `${d}°${String(m).padStart(2, '0')}′${String(s).padStart(2, '0')}″`
}

/**
 * In the page: the Argalā card as read: its column heads, the reference line ("Counted from …") and the reversal line
 * ("counted backwards: …"), each row's rule, the two places' counts, signs (abbreviations) and grahas, the outcome, the
 * viparīta footnote and the reference chosen.
 */
function argalaFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const sec = panel?.querySelector('.view-jaimini section.jm-ag')
  // the text as seen: the empty value's spoken "none" (`.sr-text`, W15) left out, so an empty place reads "—"
  const seen = (el) => {
    if (!el) return ''
    const c = el.cloneNode(true)
    for (const x of c.querySelectorAll('.sr-text')) x.remove()
    return c.textContent
  }
  const tx = (el) => seen(el).replace(/\s+/g, ' ').trim()
  const facts = [...(sec?.querySelectorAll('.factline .f') ?? [])].map(tx)
  return {
    heads: [...(sec?.querySelectorAll('thead th') ?? [])].map(tx),
    from: facts[0] ?? '',
    reversed: facts[1] ?? '',
    rows: [...(sec?.querySelectorAll('tbody tr') ?? [])].map((tr) => {
      const td = tr.querySelectorAll('td')
      const signOf = (cell) => tx(cell?.querySelector('.sg b'))
      return { rule: tx(tr.querySelector('th')), h: [tx(td[0]), tx(td[3])], s: [signOf(td[1]), signOf(td[4])], g: [tx(td[2]), tx(td[5])], oc: tx(td[6]) }
    }),
    foot: tx(sec?.querySelector('.jm-foot')),
    checked: tx(sec?.querySelector('.segmented label.on')),
  }
}

/**
 * In the page: the Argalā table's column rails (U6 QA: the group heads stood on no column's edge). For each place group,
 * Argalā and Virodhārgalā: the left edge of its head's text, the distinct left edges of the sign texts under it, and the
 * distinct right edges of its right-aligned counts (0.1 px).
 */
function argalaRails() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const t = panel?.querySelector('.view-jaimini section.jm-ag table.jm-agt')
  if (!t) return null
  const r1 = (v) => Math.round(v * 10) / 10
  const text = (el) => {
    const rg = document.createRange()
    rg.selectNodeContents(el)
    return rg.getBoundingClientRect()
  }
  const rows = [...t.querySelectorAll('tbody tr')]
  return [...t.querySelectorAll('thead th[scope="colgroup"]')].map((th, i) => ({
    head: th.textContent.trim(),
    x: r1(text(th).left),
    signs: [...new Set(rows.map((tr) => tr.querySelectorAll('td')[1 + 3 * i]?.querySelector('.sg')).filter(Boolean).map((sg) => r1(text(sg).left)))],
    counts: [...new Set(rows.map((tr) => tr.querySelectorAll('td')[3 * i]).filter(Boolean).map((td) => r1(text(td).right)))],
  }))
}

/**
 * In the page: the Upagraha card's head note and its by-time rows: each row's code, name (and its lang), sign cell and
 * figure cell.
 */
function upagrahaFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const u = panel?.querySelector('.view-jaimini section.jm-u')
  // the text as seen (`.sr-text` left out: the varies words and the empty value's "none" a screen reader hears)
  const seen = (el) => {
    if (!el) return ''
    const c = el.cloneNode(true)
    for (const x of c.querySelectorAll('.sr-text')) x.remove()
    return c.textContent
  }
  const tx = (el) => seen(el).replace(/\s+/g, ' ').trim()
  return {
    note: tx(u?.querySelector('.jm-head .h-note')),
    rows: [...(u?.querySelectorAll('table.timed tbody tr') ?? [])].map((tr) => ({
      code: tx(tr.querySelector('th .kc')),
      name: tx(tr.querySelector('th .gname')),
      lang: tr.querySelector('th .gname')?.getAttribute('lang') ?? '',
      sign: tx(tr.querySelector('td.ls')),
      fig: tx(tr.querySelector('td.lf')),
    })),
  }
}

/** A value the unknown birth time leaves open with no engine day range (vargaView `UNDETERMINED_TITLE`, R-U). */
const UNDETERMINED_TITLE = 'The birth time is unknown: this changes within the birth day, so no value is shown.'

/** The head tag's title over such values (jaiminiView `UNDETERMINED_MARKED`, IN-karaka §7). */
const UNDETERMINED_MARKED = 'The birth time is unknown. Values that read “undetermined” change within the birth day; the others hold all day.'
/** Once the engine's day ladder (JA4) has landed: the Cara kāraka head's tag, and a marked value's title end (jaiminiView). */
const KARAKA_DAY_MARKED = 'The birth time is unknown. Each value with a dotted underline gives its range, or its values in turn, over the birth day; the others hold all day.'
const KARAKA_DAY_TITLE = 'The birth time is unknown: this is its range, or its values in turn, over the birth day.'
/**
 * The Kārakāṃśa head's tag (jaiminiView `KARAKAMSHA_DAY_MARKED`, `KARAKAMSHA_UNDETERMINED_MARKED`, `karakamshaTag`):
 * the Ātmakāraka and Kārakāṃśa lines' meaning, and the D9 chart's where that chart marks a value (IN-karaka §13.6;
 * review 2 of the S11 wave 3: one title gave the lines' meaning over the chart's marks too).
 */
const KARAKAMSHA_DAY_MARKED = 'The birth time is unknown. In the Ātmakāraka and Kārakāṃśa lines, each value with a dotted underline gives its range, or its values in turn, over the birth day; the others hold all day.'
const KARAKAMSHA_UNDETERMINED_MARKED = 'The birth time is unknown. In the Ātmakāraka and Kārakāṃśa lines, values that read “undetermined” change within the birth day; the others hold all day.'
const D9_CHART_MARKED = 'In the D9 chart, each value with a dotted underline is the working chart’s, and it changes with the birth time.'
const karakamshaTag = (lines, d9) => (d9 ? `${lines} ${D9_CHART_MARKED}` : lines)

/** The unknown-time words of a marked value (planetFacts `VARIES_SR`, `VARIES_TITLE`). */
const VARIES_SR = ', varies with birth time'
const VARIES_TITLE = 'The birth time is unknown: this is the working chart’s value, and it changes with the birth time.'

/**
 * A card head's tag over values marked one by one: the one sentence of the Jaimini, Strength and Aṣṭakavarga views
 * (jaiminiView `VARIES_MARKED`, W17; the three had three).
 */
const VARIES_MARKED = 'The birth time is unknown. Values with a dotted underline are the working chart’s, and they change with the birth time; the others hold all day.'

/**
 * In the page: the varies marks of the Upagraha and Special lagnas cards (W14). Per by-time row its code and, for each
 * value cell (sign, figure, Rises, Part), whether it carries the shared mark (`vy`), whether it looks it (text-3, a 1 px
 * dotted underline, measured), its title and the words a screen reader hears after it; per Sun-based row whether any
 * cell is marked; the special lagnas' value cells likewise, and the elapsed note; the Tārā bala rows' count and tārā
 * cells; each head's tag and its title.
 */
function variesMarks() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const v = panel?.querySelector('.view-jaimini')
  if (!v) return null
  const probe = document.createElement('i')
  probe.style.color = 'var(--text-3)'
  v.appendChild(probe)
  const grey = getComputedStyle(probe).color
  probe.remove()
  const cell = (td) => {
    if (!td) return null
    const cs = getComputedStyle(td)
    const sr = [...td.querySelectorAll('.sr-text')].map((x) => x.textContent).filter((t) => t !== 'none')
    return {
      vy: td.classList.contains('vy'),
      looks: cs.color === grey && cs.textDecorationLine.includes('underline') && cs.textDecorationStyle === 'dotted' && cs.textDecorationThickness === '1px',
      title: td.getAttribute('title') ?? '',
      sr: sr.join(''),
      empty: !td.textContent.trim(),
    }
  }
  const tag = (sec) => {
    const t = sec?.querySelector('.jm-head .tag.varies')
    return t ? (t.getAttribute('title') ?? '') : null
  }
  const u = v.querySelector('section.jm-u')
  const sl = v.querySelector('section.jm-sl')
  const note = sl?.querySelector('.jm-head .h-note .vy')
  return {
    uTag: tag(u),
    slTag: tag(sl),
    timed: [...(u?.querySelectorAll('table.timed tbody tr') ?? [])].map((tr) => ({ code: tr.querySelector('th .kc')?.textContent.trim() ?? '', cells: [...tr.querySelectorAll('td')].map(cell) })),
    sun: [...(u?.querySelectorAll('table.sun tbody tr') ?? [])].map((tr) => ({ code: tr.querySelector('th .kc')?.textContent.trim() ?? '', cells: [...tr.querySelectorAll('td')].map(cell) })),
    sl: [...(sl?.querySelectorAll('tbody tr') ?? [])].map((tr) => ({ code: tr.querySelector('th .kc')?.textContent.trim() ?? '', cells: [...tr.querySelectorAll('td')].map(cell) })),
    // the Tārā bala rows in PLANET_IDS order: the count and the tārā, and any "varies" word tag left in a row
    tara: [...v.querySelectorAll('table.jm-tt tbody tr')].map((tr) => ({ cells: [...tr.querySelectorAll('td')].map(cell), tag: Boolean(tr.querySelector('.tag.varies')) })),
    taraTag: tag(v.querySelector('section.jm-t')),
    note: note ? { title: note.getAttribute('title') ?? '', sr: note.querySelector('.sr-text')?.textContent ?? '', looks: getComputedStyle(note).textDecorationStyle === 'dotted' && getComputedStyle(note).color === grey } : null,
  }
}

/** The engine key of a by-time row by its code (`upagrahas.<key>`; Kāla's row writes "Ka"). */
const TIMED_KEY = { Gk: 'gulika', Md: 'mandi', Ka: 'kaala', Mr: 'mrityu', Ap: 'ardhaprahara', Yg: 'yamaghantaka' }

/** The engine key of a Sun-based row by its code (`upagrahas.<key>` its longitude, `upagrahas.<key>.sign` its sign). */
const SUN_KEY = { Dh: 'dhuma', Vy: 'vyatipata', Pv: 'parivesha', IC: 'indrachapa', UK: 'upaketu' }

/**
 * The marks as read (`variesMarks`) against the engine's keys (W14): a by-time row's value cells (sign, figure, Rises,
 * Part) carry the mark exactly when its own key `upagrahas.<key>` is listed, each in the look, with the unknown-time
 * title and `VARIES_SR`; a Sun-based row's figure exactly when `upagrahas.<key>` is listed and its sign exactly when
 * `upagrahas.<key>.sign` is; the Upagraha head carries the tag exactly when some value is marked. The special lagnas' values (the Varṇada Lagna's sign, not its missing degree) and the elapsed note are
 * marked exactly when `specialLagnas` is listed, and that head's tag likewise. A tārā's count and tārā are marked exactly
 * when its graha's key `tara.<P>` is listed, and no row carries a "varies" word tag.
 */
function variesMarkOffences(m, keys) {
  if (!m) return ['no Jaimini view']
  const out = []
  // `spoken`: the cell that ends the fact says the varies words (a longitude's figure, not its sign: one fact, one
  // "varies"; the Varṇada Lagna's sign, its only marked cell)
  const okCell = (c, want, what, spoken = true) => {
    if (!c) return out.push(`${what}: no cell`)
    if (c.vy !== want) return out.push(`${what}: ${c.vy ? 'marked' : 'unmarked'} for the engine's ${want}`)
    if (want && !(c.looks && c.title.endsWith(VARIES_TITLE) && c.sr === (spoken ? VARIES_SR : ''))) out.push(`${what}: look ${c.looks}, title "${c.title}", spoken "${c.sr}"`)
    if (!want && (c.title.includes('birth time is unknown') || c.sr)) out.push(`${what}: varies words on an unmarked cell`)
  }
  let any = false
  for (const r of m.timed) {
    const want = keys.has(`upagrahas.${TIMED_KEY[r.code]}`)
    any ||= want
    if (r.cells.length !== 4) out.push(`${r.code}: ${r.cells.length} cells`)
    r.cells.forEach((c, i) => okCell(c, want && !(i === 0 && c?.empty), `${r.code} ${['sign', 'figure', 'Rises', 'Part'][i]}`, i !== 0))
  }
  if (m.timed.length < 5) out.push(`${m.timed.length} by-time rows`)
  // a Sun-based row: its figure by `upagrahas.<key>`, its sign by `upagrahas.<key>.sign` (listed only on a day the point
  // crosses a sign), each on its own
  if (m.sun.length !== 5) out.push(`${m.sun.length} Sun-based rows`)
  for (const r of m.sun) {
    const k = `upagrahas.${SUN_KEY[r.code]}`
    any ||= keys.has(k)
    okCell(r.cells[0], keys.has(`${k}.sign`), `${r.code} sign`, false)
    okCell(r.cells[1], keys.has(k), `${r.code} figure`)
  }
  if ((m.uTag !== null) !== any) out.push(`Upagraha head tag ${m.uTag !== null ? 'shown' : 'absent'} for marked rows ${any}`)
  else if (m.uTag !== null && m.uTag !== VARIES_MARKED) out.push(`Upagraha head tag title "${m.uTag}" is not the shared sentence that says which values are marked`)
  const sl = keys.has('specialLagnas')
  for (const r of m.sl) r.cells.forEach((c, i) => okCell(c, sl && !c?.empty && !(r.code === 'VL' && i === 1), `${r.code} ${['sign', 'figure'][i]}`, i === 1 || r.code === 'VL'))
  if ((m.slTag !== null) !== sl || (m.slTag !== null && m.slTag !== VARIES_MARKED)) out.push(`Special lagnas head tag ${m.slTag !== null ? `"${m.slTag}"` : 'absent'} for specialLagnas ${sl}`)
  if (Boolean(m.note) !== sl || (m.note && !(m.note.looks && m.note.title === VARIES_TITLE && m.note.sr === VARIES_SR))) out.push(`Special lagnas elapsed note ${m.note ? `marked (look ${m.note.looks}, "${m.note.title}", "${m.note.sr}")` : 'unmarked'} for specialLagnas ${sl}`)
  // W14/W16: a tārā is marked on its count and its tārā by its graha's own key, with the shared mark, never a "varies"
  // word tag beside it
  const GRAHAS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
  if (m.tara.length !== 9) out.push(`${m.tara.length} tārā rows`)
  let anyTara = false
  m.tara.forEach((r, i) => {
    const want = keys.has(`tara.${GRAHAS[i]}`)
    anyTara ||= want
    if (r.tag) out.push(`tārā ${GRAHAS[i]}: a "varies" word tag`)
    r.cells.forEach((c, j) => okCell(c, want, `tārā ${GRAHAS[i]} ${['count', 'tārā'][j]}`, j === 1))
  })
  if ((m.taraTag !== null) !== anyTara || (m.taraTag !== null && m.taraTag !== VARIES_MARKED)) out.push(`Tārā bala head tag ${m.taraTag === null ? 'absent' : `"${m.taraTag}"`} for marked rows ${anyTara}`)
  return out
}

/**
 * In the page: the marks of the cards whose record the engine may judge only as a whole on an unknown birth time (W14:
 * `karakas`, `arudhas`, `argala`). Per card (Cara kāraka `k`, Kārakāṃśa `kk`, Ārūḍha pada `a`, Argalā `ag`) its head's
 * tag title; each column head's text, whether it carries the shared mark (`.vy`) in the look (text-3, a dotted
 * underline), its title and the words a screen reader hears after it; how many value cells are marked; and each marked
 * fact outside the table (a factline's sign, the Ātmakāraka and the kārakāṃśa, a co-lord decision) likewise, with how
 * many such facts the card shows (`slots`: the factline's signs, the two kārakāṃśa facts, the co-lord sentences).
 */
function recordVaries() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const v = panel?.querySelector('.view-jaimini')
  if (!v) return null
  const probe = document.createElement('i')
  probe.style.color = 'var(--text-3)'
  v.appendChild(probe)
  const grey = getComputedStyle(probe).color
  probe.remove()
  const looks = (el) => {
    const cs = getComputedStyle(el)
    return cs.color === grey && cs.textDecorationLine.includes('underline') && cs.textDecorationStyle === 'dotted' && cs.textDecorationThickness === '1px'
  }
  const shown = (el) => {
    const c = el.cloneNode(true)
    for (const h of c.querySelectorAll('.visually-hidden, .sr-text')) h.remove()
    return c.textContent.replace(/\s+/g, ' ').trim()
  }
  const said = (el) => [...el.querySelectorAll(':scope > .sr-text')].map((x) => x.textContent).join('')
  // the words of a marked fact its rule does not reach: a decoration stops at an inline block or a flex box, so each
  // such box between a word and the mark must draw the rule itself (the kārakāṃśa's sign slot drew none); the day
  // kārakāṃśa's `D9` and ` · ` cannot vary and stand outside every mark (W8, IN-karaka §13.6; the Kāraka Ladder's step
  // reads that they do)
  const bare = (mark) => {
    const out = []
    const walk = document.createTreeWalker(mark, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.textContent.trim() || n.parentElement.closest('.visually-hidden, .sr-text, .tag')) continue
      for (let e = n.parentElement; e && e !== mark; e = e.parentElement) {
        if (getComputedStyle(e).display === 'inline') continue
        const cs = getComputedStyle(e)
        if (!(cs.textDecorationLine.includes('underline') && cs.textDecorationStyle === 'dotted')) out.push(n.textContent.trim())
        break
      }
    }
    return out
  }
  const card = (cls, slots) => {
    const sec = v.querySelector(`section.${cls}`)
    if (!sec) return null
    return {
      tag: sec.querySelector('.jm-head .tag.varies')?.getAttribute('title') ?? null,
      heads: [...sec.querySelectorAll('thead th')].map((th) => {
        const m = th.querySelector(':scope > .vy')
        return { t: shown(th), vy: Boolean(m), looks: m ? looks(m) : false, title: th.getAttribute('title') ?? '', sr: m ? said(m) : '' }
      }),
      cells: sec.querySelectorAll('tbody td.vy').length,
      // the words of a marked cell its rule does not reach (the pada's sign slot, an inline block, drew none)
      cellsBare: [...sec.querySelectorAll('tbody td.vy')].flatMap((td) => bare(td)),
      facts: [...sec.querySelectorAll(':is(.factline, .jm-kv, .co) .vy')]
        .filter((el) => !el.parentElement.closest('.vy'))
        .map((el) => ({ t: shown(el), looks: looks(el), title: el.getAttribute('title') ?? '', sr: said(el), bare: bare(el) })),
      slots: sec.querySelectorAll(slots).length,
      // a value of the card's chart (the Kārakāṃśa's D9) in the shared mark
      chartMarked: sec.querySelector('figure.chart :is(.vy, .varies)') !== null,
      // the Cara kāraka's rows: its role, and per value cell (graha, advancement) whether it reads undetermined
      rows: [...sec.querySelectorAll('tbody tr')].map((tr) => ({
        k: tr.getAttribute('data-k'),
        vacant: Boolean(tr.querySelector('.vacant')),
        cells: [...tr.querySelectorAll('td')].map((td) => {
          const u = td.querySelector(':scope > span.vy')
          // a role's holders over the birth day (JA4) as the cell keys them
          return u ? { t: shown(u), looks: looks(u), title: u.getAttribute('title') ?? '', holders: u.getAttribute('data-holders'), sr: said(u) } : null
        }),
      })),
    }
  }
  return {
    k: card('jm-k', ':scope > none'),
    kk: card('jm-kk', '.jm-kv dd:not(:has(> span.t3 > [aria-hidden]))'),
    a: card('jm-a', '.factline .f, .jm-co .co'),
    ag: card('jm-ag', '.factline .f:first-child'),
  }
}

/**
 * The record cards' marks (`recordVaries`) against the engine's keys (W14). A record is judged as a whole when its key
 * (`karakas`, `arudhas`, `argala`) is listed and none of its items' keys (`<record>.<item>`): then exactly its named
 * column heads (the Cara kāraka's Graha and Advanced; the Ārūḍha's Rāśi and Lord used; the Argalā's Argalā,
 * Virodhārgalā and Outcome) and every fact outside its table (the kārakāṃśa's Ātmakāraka and kārakāṃśa; the AL, the UL
 * and the two co-lord decisions; the sign the argalā is counted from) carry the shared mark, each in the look, its
 * title saying it may change and that the engine judges the record for the day as a whole, its spoken words
 * `, may change with the birth time`; no value cell is marked (none is shown as moving that the engine has not judged);
 * and the head's tag says so. With none of the record's keys listed nothing is marked and no tag is shown. With an
 * item's key listed, no head is marked and the card's tag only summarises its marked values. The Cara kāraka and
 * Kārakāṃśa cards show no working-chart value (IN-karaka §7, R-U, one treatment with the Kāraka Ladder): under an
 * unknown birth time (`unknown`) a holder reads `undetermined` where its role's key is listed (every holder where the
 * record is judged whole), every advancement does, the Ātmakāraka by `karakas.AK` and the kārakāṃśa by
 * `karakas.karakamsha` or `karakas.AK`, each in the shared mark with `UNDETERMINED_TITLE`; the head's tag then says so
 * (`UNDETERMINED_MARKED`, or the whole record's words). Once the engine's day ladder has landed (`day`, JA4's record;
 * IN-karaka §13.6) the two cards read each role over the birth day instead: a role held all day names its graha
 * unmarked; one that changes hands its holders in turn (`data-holders`, JA4's), marked, its title ending
 * `KARAKA_DAY_TITLE`; an Advanced range marked where its two ends differ (`karakaDayRange`'s text), else one figure
 * unmarked; the Ātmakāraka marked where it changes hands and each fact of the kārakāṃśa (an item's grahas, its signs) where
 * it varies, each mark speaking `varies` once, last; no head marked; the Cara kāraka's tag `KARAKA_DAY_MARKED`, the
 * Kārakāṃśa's only where its Ātmakāraka or kārakāṃśa varies, `KARAKAMSHA_DAY_MARKED` with the D9 chart's words where
 * that chart marks a value (before JA4, `KARAKAMSHA_UNDETERMINED_MARKED` likewise).
 */
function recordVariesOffences(m, keys, unknown, day = null) {
  if (!m) return ['no Jaimini view']
  const out = []
  // the Cara kāraka and Kārakāṃśa cards (IN-karaka §7, R-U): undetermined where the ladder reads so, never a noon value
  const kWhole = keys.has('karakas') && ![...keys].some((k) => k.startsWith('karakas.'))
  const role = (k) => unknown && (kWhole || keys.has(`karakas.${k}`))
  const undOk = (u) => u && u.t === 'undetermined' && u.looks && u.title === UNDETERMINED_TITLE
  // under JA4: each role over the birth day, the figures read in Latin digits
  const ranks = day ? Object.fromEntries(day.ranks.map((rk) => [rk.karaka, dayRuns(rk)])) : null
  const latin = (t) => t.replace(/[०-९]/g, (c) => String('०१२३४५६७८९'.indexOf(c)))
  // a day mark: the look, its title ending in the day's words, and `varies` spoken once, last, inside it (review 2 of the
  // S11 wave 3: the kārakāṃśa's marks said it once for the whole value, after its signs)
  const dayOk = (u) => !!u && u.looks && u.title.endsWith(KARAKA_DAY_TITLE) && u.sr.endsWith(VARIES_SR) && u.sr.indexOf(VARIES_SR) === u.sr.length - VARIES_SR.length
  for (const r of ranks ? (m.k?.rows ?? []) : []) {
    const [g, a] = r.cells
    const w = ranks[r.k]
    if (r.vacant || !w) {
      if (g || a) out.push(`k ${r.k}: a vacant role marked`)
      continue
    }
    if (w.allDay ? g !== null : !(dayOk(g) && g.holders === w.holders)) out.push(`k ${r.k}: holders ${g ? `"${g.holders}" titled "${g.title}"` : 'unmarked'} for ${w.allDay ?? w.holders} (JA4)`)
    const range = w.lo === null ? null : dayRangeText(w.lo, w.hi)
    if (range !== null && range.includes('–') ? !(dayOk(a) && latin(a.t) === range) : a !== null) out.push(`k ${r.k}: Advanced ${a ? `"${a.t}" titled "${a.title}"` : 'unmarked'} for ${range} (JA4)`)
  }
  // the kārakāṃśa's marks, one per fact that varies over the day (W8, W14; IN-karaka §13.6; review 1 of the S11 wave 3:
  // one mark over the whole day)
  const kkDay = ranks ? (ranks[day.ranks[0]?.karaka]?.allDay ? 0 : 1) + karakamshaItems(day).marks.length : 0
  for (const r of ranks ? [] : (m.k?.rows ?? [])) {
    const [g, a] = r.cells
    if (r.vacant ? g !== null : role(r.k) !== Boolean(g)) out.push(`k ${r.k}: holder ${g ? 'undetermined' : 'named'} (${r.vacant ? 'vacant' : role(r.k) ? 'its role listed' : 'its role not listed'})`)
    if (g && !undOk(g)) out.push(`k ${r.k}: holder "${g.t}", look ${g.looks}, title "${g.title}"`)
    if (!r.vacant && unknown !== Boolean(a)) out.push(`k ${r.k}: advancement ${a ? 'undetermined' : 'printed'} on a ${unknown ? 'unknown' : 'known'} birth time`)
    if (a && !undOk(a)) out.push(`k ${r.k}: advancement "${a.t}", look ${a.looks}, title "${a.title}"`)
  }
  const kkWant = (role('AK') ? 1 : 0) + (unknown && (kWhole || keys.has('karakas.karakamsha') || keys.has('karakas.AK')) ? 1 : 0)
  const WHOLE_HEADS = { k: ['Graha', 'Advanced'], kk: [], a: ['Rāśi', 'Lord used'], ag: ['Argalā', 'Virodhārgalā', 'Outcome'] }
  const RECORD = { k: 'karakas', kk: 'karakas', a: 'arudhas', ag: 'argala' }
  const WHOLE_TITLE = /^.+ may change within the birth day: the engine judges the .+ for the day as a whole, not (\S+) by \1\.$/
  for (const [c, rec] of Object.entries(RECORD)) {
    const got = m[c]
    if (!got) {
      out.push(`${c}: no card`)
      continue
    }
    const items = [...keys].filter((k) => k.startsWith(`${rec}.`))
    const whole = keys.has(rec) && items.length === 0
    const marked = got.heads.filter((h) => h.vy).map((h) => h.t)
    // the whole-record words stand on the heads only until JA4's day ladder states each role
    const wantHeads = whole && !(rec === 'karakas' && ranks) ? WHOLE_HEADS[c] : []
    if (JSON.stringify(marked) !== JSON.stringify(wantHeads)) out.push(`${c}: heads marked [${marked.join(', ')}] for [${wantHeads.join(', ')}] (${rec} ${whole ? 'judged whole' : items.length ? `items ${items.join(' ')}` : 'not listed'})`)
    for (const h of got.heads.filter((x) => x.vy)) if (!(h.looks && WHOLE_TITLE.test(h.title) && h.sr === ', may change with the birth time')) out.push(`${c} head ${h.t}: look ${h.looks}, title "${h.title}", spoken "${h.sr}"`)
    for (const h of got.heads.filter((x) => !x.vy)) if (/may change|birth time/.test(h.title)) out.push(`${c} head ${h.t}: varies words on an unmarked head`)
    // every record: a marked cell's and fact's rule reaches its whole text, and no fact is marked with the record unlisted
    if (got.cellsBare.length) out.push(`${c}: the rule of a marked cell does not reach ${got.cellsBare.join(', ')}`)
    if (!keys.has(rec) && !items.length && got.facts.length) out.push(`${c}: facts marked with ${rec} not listed (${got.facts.map((f) => f.t).join(' | ')})`)
    for (const f of got.facts) if (f.bare.length) out.push(`${c} fact "${f.t}": the rule does not reach ${f.bare.join(', ')}`)
    if (rec === 'karakas' && ranks) {
      if (got.cells) out.push(`${c}: ${got.cells} value cells marked as the working chart's`)
      if (c === 'kk' && (got.facts.length !== kkDay || !got.facts.every(dayOk))) out.push(`kk: facts ${got.facts.map((f) => `"${f.t}" ${f.title}`).join(' | ') || 'none'} for ${kkDay} over the day (JA4)`)
      // the Kārakāṃśa's tag only where its AK or kārakāṃśa varies over the day (review 2 of the S11 wave 3: it stood on a
      // steady day), its title the lines' meaning and its D9 chart's
      const want = c === 'kk' ? (kkDay > 0 ? karakamshaTag(KARAKAMSHA_DAY_MARKED, got.chartMarked) : null) : KARAKA_DAY_MARKED
      if (got.tag !== want) out.push(`${c}: head tag "${got.tag}" for "${want}" (JA4)`)
    } else if (rec === 'karakas') {
      // M3 (IN-karaka §7): no value cell carries the working chart's mark; the Kārakāṃśa's facts read undetermined by
      // their keys, not "may change", and the head tag says so
      if (got.cells) out.push(`${c}: ${got.cells} value cells marked as the working chart's`)
      if (c === 'kk' && (got.facts.length !== kkWant || !got.facts.every(undOk))) out.push(`kk: facts ${got.facts.map((f) => `"${f.t}" ${f.title}`).join(' | ') || 'none'} for ${kkWant} undetermined`)
      const anyUnd = c === 'kk' ? kkWant > 0 : unknown && (m.k?.rows ?? []).some((r) => !r.vacant)
      if ((got.tag !== null) !== (anyUnd || marked.length > 0)) out.push(`${c}: head tag ${got.tag === null ? 'absent' : 'shown'} over ${anyUnd ? 'undetermined' : 'no undetermined'} values`)
      else if (got.tag !== null && c === 'k' && !(whole ? /the engine judges the .+ for the day as a whole, so any of these values may change\.$/.test(got.tag) : got.tag === UNDETERMINED_MARKED)) out.push(`${c}: head tag title "${got.tag}"`)
      else if (got.tag !== null && c === 'kk' && !(whole ? /the engine judges the .+ for the day as a whole, so any of these values may change\.( .+)?$/.test(got.tag) && got.tag.endsWith(got.chartMarked ? ` ${D9_CHART_MARKED}` : 'may change.') : got.tag === karakamshaTag(KARAKAMSHA_UNDETERMINED_MARKED, got.chartMarked))) out.push(`${c}: head tag title "${got.tag}" (its D9 chart ${got.chartMarked ? 'marks a value' : 'marks none'})`)
    } else {
      if (!items.length && got.cells) out.push(`${c}: ${got.cells} value cells marked with no item key of ${rec}`)
      if (whole && got.facts.length !== got.slots) out.push(`${c}: ${got.facts.length} of ${got.slots} facts marked (${got.facts.map((f) => f.t).join(' | ')})`)
      for (const f of got.facts) if (!(f.looks && (whole ? WHOLE_TITLE.test(f.title) && f.sr === ', may change with the birth time' : f.title === VARIES_TITLE && f.sr === VARIES_SR))) out.push(`${c} fact "${f.t}": look ${f.looks}, title "${f.title}", spoken "${f.sr}"`)
      const anyMark = marked.length > 0 || got.cells > 0 || got.facts.length > 0
      if ((got.tag !== null) !== anyMark) out.push(`${c}: head tag ${got.tag === null ? 'absent' : 'shown'} over ${anyMark ? 'marked' : 'no marked'} values`)
      else if (got.tag !== null && !(whole ? /the engine judges the .+ for the day as a whole, so any of these values may change\.$/.test(got.tag) : got.tag === VARIES_MARKED)) out.push(`${c}: head tag title "${got.tag}"`)
    }
  }
  return out
}

/**
 * W18 at the line: the Special lagnas and Upagraha band (`.jm-row.r3`; the Upagraha body one `.vy-line`) draws every varies rule of one
 * line at one depth. Each marked value of the band's rows in view is read as drawn (lib/varies.mjs `varyMarks`,
 * `readRule`); marks whose baselines agree within 1 px stand on one line, and their rules' tops must agree within one
 * device pixel (QA: a Sun-based row's figure, Dh, at 3 px beside the by-time Gk's at 0.42em in Devanagari, 2 px higher
 * on the same line). Every rule whole, clear of the matras and inside its cell (`ruleFaults`). The Upagraha line's one
 * depth is 0.42em of the 12 px table text it underlines (5.04 px, as every other 12 px table's) when any of its marks
 * holds Devanagari, else the Latin 3 px: the line resolves it at its own size, which was the body's 13 px (5.46 px).
 * Returns the lines read, the faults, and the Dh and Gk figures' rule tops (CSS px in the viewport).
 */
async function bandRules(page) {
  const meta = await page.evaluate(() => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    const band = panel?.querySelector('.view-jaimini .jm-row.r3')
    for (const el of document.querySelectorAll('[data-e2e-mark]')) el.removeAttribute('data-e2e-mark')
    if (!band) return []
    band.querySelector('section.jm-u')?.scrollIntoView({ block: 'center' })
    // base.css's test for a line that takes the Devanagari depth: a mark holding Devanagari
    const deva = ':is(.deva, [lang="hi"], [lang="sa"], [lang="sa-Deva"])'
    const out = []
    for (const td of band.querySelectorAll('tbody td.vy')) {
      const q = td.getBoundingClientRect()
      if (q.top < 0 || q.bottom > innerHeight) continue
      const tr = td.closest('tr')
      const col = [...tr.children].filter((c) => c.tagName === 'TD').indexOf(td)
      const line = td.closest('.vy-line')
      td.setAttribute('data-e2e-mark', String(out.length))
      out.push({
        code: tr.querySelector('th .kc')?.textContent.trim() ?? '?',
        col: ['sign', 'figure', 'Rises', 'Part'][col] ?? String(col),
        table: td.closest('table')?.classList.contains('sun') ? 'sun' : td.closest('table')?.classList.contains('timed') ? 'timed' : 'sl',
        fs: parseFloat(getComputedStyle(td).fontSize),
        lineDeva: line ? Boolean(line.querySelector(`.vy${deva}, .vy ${deva}`)) : null,
      })
    }
    return out
  })
  const read = []
  const faults = []
  try {
    for (let i = 0; i < meta.length; i++) {
      const [b] = await page.evaluate(varyMarks, { marks: `[data-e2e-mark="${i}"]`, line: 'td' })
      if (!b || !b.text) continue
      const r = await readRule(page, b)
      const f = ruleFaults(b, r, { inLine: true })
      if (f.length) faults.push(`${meta[i].code} ${meta[i].col}: ${f.join(', ')} (${ruleSaid(b, r)})`)
      // the Upagraha line's depth: 0.42em of the text it underlines where it holds Devanagari, else 3 px
      if (meta[i].lineDeva !== null) {
        const want = meta[i].lineDeva ? Math.round(0.42 * meta[i].fs * 100) / 100 : 3
        if (Math.abs(parseFloat(b.offset) - want) > 0.01) faults.push(`${meta[i].code} ${meta[i].col}: depth ${b.offset} under ${meta[i].fs} px text, not ${want} px`)
      }
      if (r) read.push({ ...meta[i], base: b.base, y: Math.round((b.base + r.top) * 100) / 100, k: r.k, offset: b.offset })
    }
  } finally {
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('[data-e2e-mark]')) el.removeAttribute('data-e2e-mark')
    })
  }
  // one line: baselines within 1 px; its rules' tops within one device pixel
  const lines = []
  for (const m of [...read].sort((a, b) => a.base - b.base)) {
    const l = lines.at(-1)
    if (l && Math.abs(m.base - l[0].base) <= 1) l.push(m)
    else lines.push([m])
  }
  for (const l of lines.filter((x) => x.length > 1)) {
    const ys = l.map((m) => m.y)
    if (Math.max(...ys) - Math.min(...ys) > 1 / l[0].k + 0.01) faults.push(`one line at ${Math.min(...ys)}–${Math.max(...ys)} px: ${l.map((m) => `${m.code} ${m.col} ${m.y} (${m.offset})`).join(', ')}`)
  }
  const at = (code) => read.find((m) => m.code === code && m.col === 'figure') ?? null
  return { n: read.length, lines: lines.filter((x) => x.length > 1).length, faults, dh: at('Dh'), gk: at('Gk') }
}

const ARGALA_RULE = { 'points.argala.primary': 'primary', 'points.argala.secondary': 'secondary', 'points.argala.vipareeta': 'viparīta' }
const ARGALA_OUTCOME = { argala: 'argalā', obstructed: 'obstructed', tie: 'tie (strength not compared)', none: '—' }

/**
 * The Argalā card as read (`argalaFacts`) against the engine's entries at that reference (`at`, ArgalaAtReference): the
 * five pairs in its order, each rule, count, sign, graha list and outcome, and the viparīta footnote exactly when a
 * viparīta argalā is given. Each place's sign is also counted here from the reference sign, forwards or, at a reversed
 * reference, backwards (points §7.4), independently of the engine.
 */
function argalaOffences(got, at, ref) {
  if (!at) return [`no engine reference ${ref}`]
  const out = []
  if (got.rows.length !== at.entries.length) out.push(`${got.rows.length} rows for ${at.entries.length}`)
  at.entries.forEach((e, i) => {
    const r = got.rows[i]
    const g = (ps) => (ps.length ? ps.join(' ') : '—')
    const want = { rule: ARGALA_RULE[e.rule], h: e.houses.map(String), s: e.signs.map((x) => SIGN_ABBR[x]), g: [g(e.givers), g(e.obstructors)], oc: ARGALA_OUTCOME[e.outcome] }
    if (!r || JSON.stringify({ rule: r.rule, h: r.h, s: r.s, g: r.g, oc: r.oc }) !== JSON.stringify(want)) out.push(`${e.houses.join('/')}: ${JSON.stringify(r)} for ${JSON.stringify(want)}`)
    const counted = e.houses.map((h) => SIGN_ABBR[(((at.sign + (at.reversed ? -1 : 1) * (h - 1)) % 12) + 12) % 12])
    if (JSON.stringify(counted) !== JSON.stringify(want.s)) out.push(`${e.houses.join('/')}: signs ${want.s.join('/')} are not counted ${at.reversed ? 'backwards' : 'forwards'} from ${SIGN_ABBR[at.sign]} (${counted.join('/')})`)
  })
  const vip = at.entries.some((e) => e.rule === 'points.argala.vipareeta' && e.givers.length > 0)
  if (vip !== /viparīta argalā the malefics in the third give argalā rather than obstruct the eleventh’s \(P\. V\. R\. Narasimha Rao, section 10\.6; disputed\)\.$/.test(got.foot)) out.push(`footnote "${got.foot}" with viparīta ${vip}`)
  return out
}

/**
 * Settings → Numerals (display.format.numerals) by the option's value ('latin' | 'devanagari'), then back to the chart
 * tab. The value, not the label: the catalogue's labels change ("Latin 0–9 · default").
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
 * In the page: the view's texts that still hold Latin digits under Devanagari numerals (the charts' own text is
 * ChartView's), leaving out source citations ("BPHS 29", "BPHS 29.4–5", as the Kāraka Ladder's rule line cites its
 * verses too, and a book's section as the settings catalogue cites one, the Argalā footnote's "section 10.6") and
 * varga keys (the ārūḍha varga selector's "D9 Navāṃśa" … "D144", as the Vargas view writes them), which keep Latin
 * digits across the app; and how many texts carry Devanagari digits.
 */
function latinDigits(cls) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector(`.${cls}`)
  if (!root) return { deva: 0, latin: ['no view'] }
  const latin = new Set()
  let deva = 0
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const el = n.parentElement
    const t = (n.textContent ?? '').trim()
    if (!t || !el || el.closest('figure.chart, [hidden]')) continue
    if (/[\u0966-\u096F]/.test(t)) deva += 1
    const rest = t.replace(/\bBPHS \d+(?:\.\d+)?(?:[–-]\d+)?/g, '').replace(/\bsection \d+(?:\.\d+)*/g, '').replace(/\bD\d{1,3}\b/g, '')
    if (/[0-9]/.test(rest)) latin.add(t.slice(0, 48))
  }
  return { deva, latin: [...latin] }
}

/**
 * In the page: each paired row of the view (`.jm-row`; converge-2), its two cards' head heights, the y their bodies
 * start on, their tops and bottoms (0.01 px), and whether the row is stacked (the narrow container's one column).
 */
function pairFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-jaimini')
  if (!root) return null
  const r2 = (v) => Math.round(v * 100) / 100
  return [...root.querySelectorAll('.jm-row')].map((row) => {
    const cards = [...row.querySelectorAll(':scope > section.panel')].map((sec) => {
      const head = sec.querySelector(':scope > .jm-head')
      const body = sec.querySelector(':scope > .jm-body')
      const r = sec.getBoundingClientRect()
      return {
        t: (head?.querySelector('h2, h3')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 18),
        head: head ? r2(head.getBoundingClientRect().height) : null,
        body: body ? r2(body.getBoundingClientRect().top) : null,
        top: r2(r.top),
        bottom: r2(r.bottom),
        tag: Boolean(head?.querySelector('.badge, .tag')),
      }
    })
    return { cards, stacked: cards.length === 2 && Math.abs(cards[0].top - cards[1].top) > 1 }
  })
}

/**
 * The paired heads (converge-2: unequal on an unknown-time chart at 1280 and 1366, the tag wrapping one head only):
 * three rows side by side, and in each the two heads one height, the bodies starting on one y and the cards ending
 * level, to 0.01 px. The message names the heads that carry the "varies with birth time" tag (`*`).
 */
async function checkPairs(ctx, label) {
  const rows = await ctx.page.evaluate(pairFacts)
  const off = (rows ?? []).flatMap((r) => {
    const [a, b] = r.cards
    if (r.cards.length !== 2 || r.stacked) return [`${a?.t ?? '?'} / ${b?.t ?? '?'} stacked`]
    const out = []
    if (a.head === null || b.head === null || a.body === null || b.body === null) out.push(`${a.t} / ${b.t}: head or body missing`)
    else {
      if (Math.abs(a.head - b.head) > 0.01) out.push(`${a.t} head ${a.head} / ${b.t} ${b.head}`)
      if (Math.abs(a.body - b.body) > 0.01) out.push(`${a.t} body at ${a.body} / ${b.t} ${b.body}`)
    }
    if (Math.abs(a.top - b.top) > 0.01 || Math.abs(a.bottom - b.bottom) > 0.01) out.push(`${a.t} ${a.top}–${a.bottom} / ${b.t} ${b.top}–${b.bottom}`)
    return out
  })
  ctx.check(
    rows && rows.length === 3 && off.length === 0,
    `${label}: each paired row's two heads are one height, their bodies start on one y and the cards end level (${off.join('; ') || rows?.map((r) => `${r.cards[0].t}${r.cards[0].tag ? '*' : ''} / ${r.cards[1].t}${r.cards[1].tag ? '*' : ''} heads ${r.cards[0].head} / ${r.cards[1].head}, bodies at ${r.cards[0].body}`).join('; ')})`,
  )
}

async function engineJaimini(page) {
  return page.evaluate(async () => {
    const api = window.jyotish
    const s = await api.getSettings()
    const places = await api.searchPlaces({ query: 'Chennai', limit: 5 })
    const place = places.value.find((p) => p.name === 'Chennai')
    const r = await api.computeChart({ input: { name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place, timeMode: 'zone' }, settings: s.value.calc })
    if (!r.ok) throw new Error(r.error.message)
    return { karakas: r.value.karakas, rasiAspects: r.value.dignity.rasiAspects, specialLagnas: r.value.specialLagnas, upagrahas: r.value.upagrahas, arudhas: r.value.arudhas, argala: r.value.argala }
  })
}

export async function run(ctx) {
  const { page } = ctx
  await viewTabStep(ctx, 'Jaimini', 'jaimini', async () => {
    await ctx.verifyCharts('Jaimini')
    // display §2.5 (H3): the Upapada row is marked "(UL)"; under the default `twelfth` setting that is A12, and no other
    // row carries the mark.
    const ul = await page.locator('.tab-panel th[scope="row"]', { hasText: '(UL)' }).allTextContents()
    ctx.check(ul.length === 1 && ul[0].trim() === 'A12 (UL)', `Jaimini pada table marks the Upapada: ${JSON.stringify(ul)}`)

    const eng = await engineJaimini(page)
    const f = await page.evaluate(() => {
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      const root = panel?.querySelector('.view-jaimini')
      if (!root) return null
      // the text as seen: the empty value's spoken "none" (`.sr-text`, W15) left out, so it reads "—" as drawn
      const seen = (el) => {
        if (!el) return ''
        const c = el.cloneNode(true)
        for (const x of c.querySelectorAll('.sr-text')) x.remove()
        return c.textContent
      }
      const rows = [...root.querySelectorAll('table.jm-kt tbody tr')].map((tr) => ({
        k: tr.querySelector('th .kc')?.textContent.trim(),
        graha: tr.querySelectorAll('td')[0]?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      }))
      return {
        rows,
        scheme: root.querySelector('.jm-k .jm-head .h-note')?.textContent.trim() ?? '',
        kk: root.querySelector('.jm-kk dd.kk')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
        undef: /\bundefined\b|\bNaN\b/.test(root.textContent ?? ''),
        d9: Boolean(root.querySelector('figure.chart[data-chart-id="jm-karakamsha"]')),
        heads: ['jm-karakamsha', 'jm-drishti'].map((id) => root.querySelector(`figure.chart[data-chart-id="${id}"] .chart-h .vname`)?.textContent.replace(/\s+/g, ' ').trim() ?? ''),
        foot: root.querySelector('.jm-k .jm-foot')?.textContent.trim() ?? '',
        // per table: each row's point code and its longitude as read (sign cell, figure cell), the left edges of the signs
        // and the right edges of the figures (the ″ marks)
        lon: [...root.querySelectorAll('table.jm-slt, table.jm-ut')].map((t) => {
          const xs = (cells, side) =>
            cells.map((el) => {
              const rg = document.createRange()
              rg.selectNodeContents(el)
              return Math.round(rg.getBoundingClientRect()[side] * 10) / 10
            })
          const signs = [...t.querySelectorAll('tbody td.ls')].filter((td) => td.textContent.trim())
          const figs = [...t.querySelectorAll('tbody td.lf')].filter((td) => /\d/.test(td.textContent))
          return {
            cls: t.className,
            rows: [...t.querySelectorAll('tbody tr')].map((tr) => ({ code: tr.querySelector('th .kc')?.textContent.trim() ?? '', sign: seen(tr.querySelector('td.ls')).trim(), fig: seen(tr.querySelector('td.lf')).trim() })),
            s: [...new Set(xs(signs, 'left'))],
            d: [...new Set(xs(figs, 'right'))],
            n: figs.length,
          }
        }),
        adv: [...root.querySelectorAll('table.jm-kt tbody tr')].map((tr) => ({ k: tr.querySelector('th .kc')?.textContent.trim() ?? '', v: seen(tr.querySelector('td.r')).trim() })).filter((a) => a.v && a.v !== '—'),
        co: [...root.querySelectorAll('.jm-co .co')].map((c) => c.textContent.replace(/\s+/g, ' ').trim()),
        facts: [...root.querySelectorAll('.jm-a .factline .f')].map((c) => c.textContent.replace(/\s+/g, ' ').trim()),
        colHeads: [...root.querySelectorAll('table thead th')].filter((th) => !th.closest('figure.chart')).map((th) => th.textContent.replace(/\s+/g, ' ').trim()),
      }
    })
    const names = eng.karakas.scheme === 'eight' ? 8 : 7
    ctx.check(
      f && f.rows.length >= names && f.rows.every((r) => r.graha.length > 0) && /\d kārakas/.test(f.scheme),
      `Jaimini: ${f?.rows.length} kāraka rows (${f?.scheme}), none empty: ${f?.rows.map((r) => `${r.k} ${r.graha}`).join(' | ')}`,
    )
    ctx.check(f && !f.undef, 'Jaimini: no text reads "undefined" or "NaN"')
    const want = eng.karakas.karakamsha?.candidates.map((c) => SIGN_ABBR[c.d9Sign]) ?? []
    ctx.check(f && f.d9 && want.length > 0 && want.every((a) => f.kk.includes(a)), `Jaimini: the kārakāṃśa is shown (${f?.kk}; engine ${want.join(', ')}) beside its D9 chart`)
    ctx.check(f && /^D9 Navāṃśa/.test(f.heads[0]) && /^D1 Rāśi/.test(f.heads[1]), `Jaimini: the D9 and the rāśi-dṛṣṭi chart carry chart headings (${f?.heads.join(' | ')})`)
    const rahu = eng.karakas.scheme === 'eight'
    ctx.check(f && (!rahu || /^(Rahu|Rāhu|राहु) moves backwards, so its advancement is 30° less its degree in the sign\.$/.test(f.foot)), `Jaimini: the kāraka footnote${rahu ? " explains Rāhu's advancement" : ''} ("${f?.foot}")`)
    ctx.check(
      f && f.lon.length === 3 && f.lon.every((t) => t.n > 0 && t.d.length === 1 && t.s.length === 1),
      `Jaimini: each longitude column keeps one x for its signs and one for its ″ marks (${f?.lon.map((t) => `${t.n} rows: signs at ${t.s.join('/')}, ″ at ${t.d.join('/')}`).join('; ')})`,
    )
    // Sign first, unpadded degrees, the engine's value: each point against its engine longitude, formatted here.
    const WANT_LON = {
      BL: eng.specialLagnas.bhava, HL: eng.specialLagnas.hora, GL: eng.specialLagnas.ghati, SL: eng.specialLagnas.sree, PP: eng.specialLagnas.pranapada,
      Dh: eng.upagrahas.dhuma, Vy: eng.upagrahas.vyatipata, Pv: eng.upagrahas.parivesha, IC: eng.upagrahas.indrachapa, UK: eng.upagrahas.upaketu,
      Gk: eng.upagrahas.gulika?.lon, Md: eng.upagrahas.mandi?.lon, Ka: eng.upagrahas.kaala?.lon, Mr: eng.upagrahas.mrityu?.lon, Ap: eng.upagrahas.ardhaprahara?.lon, Yg: eng.upagrahas.yamaghantaka?.lon,
    }
    const lonOff = []
    let lonN = 0
    for (const t of f?.lon ?? [])
      for (const r of t.rows) {
        const want = r.code === 'VL' ? { sign: SIGN_ABBR[eng.specialLagnas.varnadaSign] ?? '', fig: '—' } : WANT_LON[r.code] == null ? null : { sign: SIGN_ABBR[Math.floor(WANT_LON[r.code] / 30)], fig: dmsInSign(WANT_LON[r.code] - 30 * Math.floor(WANT_LON[r.code] / 30)) }
        if (!want) continue
        lonN += 1
        if (r.sign !== want.sign || r.fig !== want.fig) lonOff.push(`${r.code} "${r.sign} ${r.fig}" for "${want.sign} ${want.fig}"`)
      }
    ctx.check(
      lonN >= 16 && lonOff.length === 0,
      `Jaimini: the ${lonN} longitudes read sign first with unpadded degrees, truncated, the engine's (${lonOff.slice(0, 4).join('; ') || f?.lon.flatMap((t) => t.rows.map((r) => `${r.code} ${r.sign} ${r.fig}`)).join(', ')})`,
    )
    // One code scheme in the code column (`pointRowCode`): the codes in table order, each two ASCII letters, none with
    // a lowercase l; Md only when the engine does not report Gulika and Māndi coinciding.
    const codes = (f?.lon ?? []).flatMap((t) => t.rows.map((r) => r.code))
    const wantCodes = ['BL', 'HL', 'GL', 'SL', 'PP', 'VL', 'Dh', 'Vy', 'Pv', 'IC', 'UK', 'Gk', ...(eng.upagrahas.gulikaEqualsMandi ? [] : ['Md']), 'Ka', 'Mr', 'Ap', 'Yg']
    ctx.check(
      codes.join(' ') === wantCodes.join(' ') && codes.every((c) => /^[A-Z][A-Za-z]$/.test(c) && !c.includes('l')),
      `Jaimini: the special lagna and upagraha codes are one scheme, two ASCII letters without a lowercase l (${codes.join(' ')})`,
    )
    const advWant = new Map(eng.karakas.assignments.filter((a) => a.advancement !== null).map((a) => [a.karaka, dmsInSign(a.advancement)]))
    const advOff = (f?.adv ?? []).filter((a) => a.v !== advWant.get(a.k))
    ctx.check(
      f && f.adv.length >= names && advOff.length === 0,
      `Jaimini: the advancements are the engine's, truncated, degrees unpadded as every angle in the app (${advOff.map((a) => `${a.k} ${a.v} for ${advWant.get(a.k)}`).join('; ') || f?.adv.map((a) => `${a.k} ${a.v}`).join(' ')})`,
    )
    // DESIGN rows 24, and a row's button names on its row's baseline.
    const rowsF = await page.evaluate(rowFacts, 'view-jaimini')
    ctx.check(rowsF.off.length === 0 && rowsF.n >= 50, `Jaimini: every one of the ${rowsF.n} table rows is 24 px (${rowsF.off.slice(0, 6).join('; ') || rowsF.tables.join(', ')})`)
    ctx.check(rowsF.base.length >= 20 && rowsF.baseOff.length === 0, `Jaimini: each of the ${rowsF.base.length} graha and sign buttons sets its name on its row's baseline${rowsF.baseOff.length ? ` (${rowsF.baseOff.slice(0, 4).join('; ')})` : ''}`)
    ctx.check(
      f && f.co.length === 2 && f.co.every((c) => /^\S+ co-lord \S+ over \S+ · \p{L}/u.test(c) && !/rule \d|\b[0-5]\b/.test(c)),
      `Jaimini: each co-lord line reads as a sentence (${f?.co.join(' | ')})`,
    )
    // U6 QA round 3: the two named padas in one pattern ("AL Cp Capricorn | UL A12 Sc Scorpio" read as two forms): the
    // code, the pada it is (the Upapada's follows `arudha.upapadaHouse`), the sign's abbreviation and its name, the
    // engine's.
    const factRe = (code, house, s) => new RegExp(`^${code} A${house} ${SIGN_ABBR[s]} (${SIGN_EN[s]}|${SIGN_IAST[s]})$`, 'u')
    ctx.check(
      f && f.facts.length === 2 && factRe('AL', 1, eng.arudhas.al).test(f.facts[0]) && factRe('UL', eng.arudhas.ulHouse, eng.arudhas.ul).test(f.facts[1]),
      `Jaimini: the AL and UL facts follow one pattern, the engine's (${f?.facts.join(' | ')}; engine AL ${SIGN_ABBR[eng.arudhas.al]}, UL A${eng.arudhas.ulHouse} ${SIGN_ABBR[eng.arudhas.ul]})`,
    )
    // S6: the varga ārūḍha selector. Its choices are the vargas the engine computed a set for, D1 first in the app's
    // order (VARGA_ORDER: the sixteen, then the extras); choosing D9 shows the engine's D9 set (padas and AL), and D1
    // brings back the rāśi set.
    const ORDER = ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60', 'D5', 'D6', 'D8', 'D11', 'D81', 'D108', 'D144']
    const wantVargas = ORDER.filter((k) => eng.arudhas.byVarga?.[k])
    const vsel = ctx.panel().locator('.view-jaimini .jm-a select.jm-vsel')
    const padaRead = () =>
      page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const root = panel?.querySelector('.view-jaimini')
        return {
          signs: [...(root?.querySelectorAll('table.jm-at tbody td:nth-child(2) > b') ?? [])].map((b) => b.textContent.trim()),
          lords: [...(root?.querySelectorAll('table.jm-at tbody td:nth-child(3)') ?? [])].map((td) => td.textContent.replace(/\s+/g, ' ').trim()),
          facts: [...(root?.querySelectorAll('.jm-a .factline .f') ?? [])].map((c) => c.textContent.replace(/\s+/g, ' ').trim()),
        }
      })
    const vopts = (await vsel.count()) ? await vsel.locator('option').evaluateAll((os) => os.map((o) => ({ v: o.value, t: o.textContent.trim(), lang: o.getAttribute('lang') }))) : []
    const d1 = await padaRead()
    let d9 = null
    if (vopts.length) {
      await vsel.selectOption('D9')
      await page.waitForTimeout(150)
      d9 = await padaRead()
    }
    const e9 = eng.arudhas.byVarga?.D9
    const wantD9 = e9?.padas.map((p) => SIGN_ABBR[p.sign]) ?? []
    const wantD9Lords = e9?.padas.map((p) => p.lordUsed) ?? []
    await shotSettled(ctx, 'jaimini-arudha-d9')
    if (vopts.length) await vsel.selectOption('D1')
    await page.waitForTimeout(150)
    const back1 = await padaRead()
    ctx.check(
      vopts.map((o) => o.v).join(' ') === wantVargas.join(' ') && wantVargas.length >= 16 && vopts.every((o) => /^D\d+ \S/.test(o.t) && o.lang === 'sa-Latn') && d9 && d9.signs.join(' ') === wantD9.join(' ') && d9.lords.map((l) => l.split(' ')[0]).join(' ') === wantD9Lords.join(' ') && factRe('AL', 1, e9.al).test(d9.facts[0] ?? '') && back1.signs.join(' ') === d1.signs.join(' ') && d1.signs.join(' ') === eng.arudhas.padas.map((p) => SIGN_ABBR[p.sign]).join(' '),
      `Jaimini: the ārūḍha varga selector offers the engine's ${wantVargas.length} varga sets in the app order (${vopts.map((o) => o.v).join(' ')}); D9 shows the engine's D9 padas (${d9?.signs.join(' ')}; want ${wantD9.join(' ')}; lords ${d9?.lords.join(' ')}) and AL (${d9?.facts[0]}; engine ${SIGN_ABBR[e9?.al]}); D1 brings back the rāśi set (${back1.signs.join(' ')})`,
    )

    // S6: the Argalā card. For each reference read in the table, the engine's five pairs in its order: the houses, the
    // signs, the grahas of each place (by abbreviation), the rule by name and the outcome in words; bhāva 1 by default,
    // then bhāva 4 (on this chart a tie, "tie (strength not compared)", and a viparīta argalā with its footnote), then AL.
    const argalaRead = () => page.evaluate(argalaFacts)
    const argalaOff = (got, ref) => argalaOffences(got, eng.argala?.byReference.find((r) => r.reference === ref), ref)
    const refGroup = ctx.panel().getByRole('radiogroup', { name: 'Argalā counted from' })
    const ag1 = await argalaRead()
    const ag1Off = argalaOff(ag1, 1)
    await refGroup.getByRole('radio', { name: '4', exact: true }).check()
    await page.waitForTimeout(150)
    const ag4 = await argalaRead()
    const ag4Off = argalaOff(ag4, 4)
    await ctx.panel().locator('.view-jaimini section.jm-ag').evaluate((el) => el.scrollIntoView({ block: 'start' }))
    await shotSettled(ctx, 'jaimini-argala-bhava4')
    await refGroup.getByRole('radio', { name: 'AL', exact: true }).check()
    await page.waitForTimeout(150)
    const agAL = await argalaRead()
    const agALOff = argalaOff(agAL, 'AL')
    await refGroup.getByRole('radio', { name: '1', exact: true }).check()
    await page.waitForTimeout(150)
    const e4 = eng.argala?.byReference.find((r) => r.reference === 4)
    ctx.check(
      ag1.heads.join(' | ') === 'Rule | Argalā | Virodhārgalā | Outcome' && ag1.checked === '1' && /^Counted from bhāva 1 /.test(ag1.from) && /^Counted from the Ārūḍha Lagna /.test(agAL.from) && ag1Off.length + ag4Off.length + agALOff.length === 0,
      `Jaimini: the Argalā table is the engine's pairs, in its order, at bhāva 1 ("${ag1.from}": ${ag1.rows.map((r) => `${r.rule} ${r.h.join('/')} ${r.g.join(' | ')} ${r.oc}`).join('; ')}), at bhāva 4 and at the Ārūḍha Lagna ("${agAL.from}")${[...ag1Off, ...ag4Off, ...agALOff].length ? `: ${[...ag1Off, ...ag4Off, ...agALOff].slice(0, 4).join('; ')}` : ''}`,
    )
    ctx.check(
      e4 && e4.entries.some((e) => e.outcome === 'tie') && ag4.rows.some((r) => r.oc === 'tie (strength not compared)') && !ag4.rows.some((r) => /^tie$/.test(r.oc)) && ag4.foot.length > 0,
      `Jaimini: at bhāva 4 an equal count reads "tie (strength not compared)" (${ag4.rows.map((r) => r.oc).join(' | ')}), and the viparīta argalā carries its footnote ("${ag4.foot}")`,
    )

    // U6 QA round 3 (terminology): a sign column is headed "Rāśi", the app's word (the Overview's planet table), never "Sign".
    ctx.check(
      f && f.colHeads.filter((h) => h === 'Rāśi').length === 2 && !f.colHeads.some((h) => /\bsigns?\b/i.test(h)),
      `Jaimini: the pada and dṛṣṭi tables head their sign columns "Rāśi", no column "Sign" (${f?.colHeads.join(' | ')})`,
    )

    // A sign row: a 24 px button; pressing it selects the sign, and the chart hatches exactly the signs it aspects.
    const btn = ctx.panel().locator('.view-jaimini table.jm-dt button.jm-s').first()
    const box = await btn.boundingBox()
    await btn.click()
    await page.waitForTimeout(250)
    const d = await page.evaluate(() => {
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      const fig = panel?.querySelector('figure.chart[data-chart-id="jm-drishti"]')
      return {
        pressed: panel?.querySelector('.view-jaimini table.jm-dt button.jm-s')?.getAttribute('aria-pressed'),
        sel: panel?.querySelectorAll('.view-jaimini table.jm-dt tr.sel').length ?? 0,
        hatch: fig ? fig.querySelectorAll('g.hatches polygon.hatch').length : -1,
      }
    })
    ctx.check(box && box.height >= 24 && box.width >= 24 && d.pressed === 'true' && d.sel === 1 && d.hatch === eng.rasiAspects[0].length, `Jaimini: the Aries row button is ${box?.width}×${box?.height} px; pressing it selects Aries and hatches ${d.hatch} regions (engine: ${eng.rasiAspects[0].length} aspected signs)`)
    await shotSettled(ctx, 'jaimini-drishti-aries')
    await page.keyboard.press('Escape')

    const faces = await page.evaluate(titleFaces, 'view-jaimini')
    ctx.check(
      faces.n >= 7 && faces.mixed.length === 0 && faces.off.length === 0,
      `Jaimini: each of the ${faces.n} card titles is set in the UI face, 500 as every screen's panel titles (an instrument card's 600, the kit's)${faces.mixed.length || faces.off.length ? ` (${[...faces.mixed, ...faces.off].join('; ')})` : ` (${faces.faces.join(', ')})`}`,
    )
    // One spelling of a term on one screen, as on Strength (`textOffences`): in the English and the IAST label modes.
    const enWords = await page.evaluate(viewWords, 'view-jaimini')
    const enOff = textOffences(enWords)
    ctx.check(enWords.length > 500 && enOff.length === 0, `Jaimini: no word with IAST marks writes च as ch, and every apostrophe and quote is typographic, in the ${enWords.length} characters of its text, titles and accessible names${enOff.length ? ` (${enOff.slice(0, 4).join('; ')})` : ''}`)

    // The label languages: every IAST word and every Devanagari word carries its lang.
    await ctx.openTab('Overview')
    const was = await modeNow(ctx)
    for (const m of ['IAST', 'hi']) {
      await ctx.openTab('Overview')
      await ctx.setMode(m)
      await ctx.openTab('Jaimini')
      await ctx.panel().locator('.view-jaimini').waitFor()
      const bad = await page.evaluate(untagged, 'view-jaimini')
      ctx.check(bad.length === 0, `Jaimini in the ${m === 'hi' ? 'Devanagari' : 'IAST'} mode: every IAST and Devanagari word carries its lang${bad.length ? ` (untagged: ${bad.slice(0, 6).join('; ')})` : ''}`)
      if (m === 'IAST') {
        const words = await page.evaluate(viewWords, 'view-jaimini')
        const wordsOff = textOffences(words)
        ctx.check(words.length > 500 && wordsOff.length === 0, `Jaimini in the IAST mode: no word with IAST marks writes च as ch, and every apostrophe and quote is typographic, in the ${words.length} characters of its text, titles and accessible names${wordsOff.length ? ` (${wordsOff.slice(0, 4).join('; ')})` : ''}`)
      }
      if (m === 'hi') {
        const dr = await page.evaluate(() => {
          const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
          const rows = [...(panel?.querySelectorAll('.view-jaimini table.jm-dt tbody th') ?? [])]
          const left = (el) => {
            const rg = document.createRange()
            rg.selectNodeContents(el)
            return Math.round(rg.getBoundingClientRect().left * 10) / 10
          }
          const heads = rows.map((th) => th.textContent.replace(/\s+/g, ' ').trim())
          return {
            n: rows.length,
            nameless: rows.filter((th) => !th.querySelector('.gname')?.textContent.trim()).map((th) => th.textContent),
            names: [...new Set(rows.map((th) => th.querySelector('.gname')).filter(Boolean).map(left))],
            twice: heads.filter((h) => h.split(' ').length !== 1),
            heads,
            strays: [...(panel?.querySelectorAll('.view-jaimini table.jm-dt tbody td .asp') ?? [])].map((a) => a.textContent.replace(/^,\s*/, '').trim()).filter((t) => !heads.includes(t)),
          }
        })
        // One form per sign: each row writes its sign once, by name (no short form beside it: "कर्क कर्क", "कुं कुम्भ"),
        // the names start on one x, and the aspect lists write the same names.
        ctx.check(
          dr.n === 12 && dr.nameless.length === 0 && dr.names.length === 1 && dr.twice.length === 0 && dr.strays.length === 0,
          `Jaimini in Devanagari: every dṛṣṭi row writes its sign once, by name (${dr.heads.join(' ')}; twice: ${dr.twice.join(', ') || 'none'}; without: ${dr.nameless.join(', ') || 'none'}), the names start on one x (${dr.names.join(', ')}), and the aspects use the same names (others: ${[...new Set(dr.strays)].join(', ') || 'none'})`,
        )
        // U6 QA round 3: every table and fact of the view, not the dṛṣṭi table alone ("AL मक मकर", "श शनि", "ध धनु"):
        // each graha and sign is written once, by its name; a Devanagari short form appears only in a longitude's sign
        // cell (the app's longitude form); the kāraka names are Devanagari beside their Latin codes.
        const one = await page.evaluate(devanagariForms, [SHORT_ONLY_HI])
        const factHi = (code, house) => new RegExp(`^${code} A${house} (\\S+)$`, 'u')
        const factSigns = (one?.facts ?? []).map((t, i) => factHi(i ? 'UL' : 'AL', i ? eng.arudhas.ulHouse : 1).exec(t)?.[1] ?? '')
        ctx.check(
          one &&
            one.strays.length === 0 &&
            one.buttons.length >= 18 &&
            one.buttons.every((b) => GRAHA_HI.includes(b)) &&
            factSigns.length === 2 &&
            factSigns[0] === SIGN_HI[eng.arudhas.al] &&
            factSigns[1] === SIGN_HI[eng.arudhas.ul] &&
            one.kk.length >= 1 &&
            one.kk.every((s) => SIGN_HI.includes(s)) &&
            one.padaSigns.length === 12 &&
            one.padaSigns.every((s) => SIGN_HI.includes(s)) &&
            one.lords.length === 12 &&
            one.lords.every((g) => GRAHA_HI.includes(g)) &&
            one.co.length === 2 &&
            one.co.every((c) => /^\S+ co-lord \S+ over \S+ · \S/u.test(c)),
          `Jaimini in Devanagari: every graha and sign outside a longitude is written once, by name (short forms: ${one?.strays.slice(0, 6).join('; ') || 'none'}; buttons ${[...new Set(one?.buttons)].join(' ')}; facts ${one?.facts.join(' | ')}; kārakāṃśa ${one?.kk.join(' ')}; padas ${one?.padaSigns.join(' ')}; lords ${one?.lords.join(' ')}; co-lords ${one?.co.join(' | ')})`,
        )
        // W2 QA: the tārā, special lagna and upagraha names follow the label language as the kāraka names do (they stayed
        // IAST: "3 Vipat", "Bhāva lagna", "Gulika"), each in Devanagari under sa-Deva.
        ctx.check(
          one &&
            one.taras.length === 9 &&
            one.taras.every((x) => TARA_HI.includes(x.t) && x.lang === 'sa-Deva') &&
            one.points.length >= 15 &&
            one.points.every((x) => POINT_HI.includes(x.t) && x.lang === 'sa-Deva'),
          `Jaimini in Devanagari: the tārās, special lagnas and upagrahas are named in Devanagari (tārā ${one?.taras.map((x) => `${x.t} ${x.lang}`).join(', ')}; points ${one?.points.map((x) => `${x.t} ${x.lang}`).join(', ')})`,
        )
        ctx.check(
          one && one.karaka.length >= 7 && one.karaka.every((k) => /^[A-Za-z/]+$/.test(k.code) && /^[ऀ-ॿ-]+$/u.test(k.name)),
          `Jaimini in Devanagari: each kāraka row names its kāraka in Devanagari beside its code (${one?.karaka.map((k) => `${k.code} ${k.name || '(no Devanagari name)'}`).join(', ')})`,
        )
        // The pada's sign is its name now: the slot holds the widest of the twelve (set alike in the dṛṣṭi rows), so every
        // "tenth taken" tag still starts on one x.
        const widest = Math.max(...(one?.names ?? []).map((n) => n.w))
        ctx.check(
          one && one.nTags >= 1 && one.tags.length === 1 && one.slot && one.names.length === 12 && one.names.every((n) => n.font === one.slot.font) && widest <= one.slot.w,
          `Jaimini in Devanagari: the pada slot (${one?.slot?.w} px, ${one?.slot?.font}) holds the widest sign name (${widest} px; ${one?.names.map((n) => `${n.t} ${n.w}`).join(', ')}; ${[...new Set(one?.names.map((n) => n.font))].join(' / ')}), so the ${one?.nTags} "tenth taken" tags start on one x (${one?.tags.join(', ')})`,
        )
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        await shotSettled(ctx, 'jaimini-devanagari-top')
        await ctx.verifyNoOverflow('Jaimini, Devanagari')
        await ctx.verifyNoClipping('Jaimini, Devanagari')
        await shotSettled(ctx, 'jaimini-devanagari')
      }
    }
    await ctx.openTab('Overview')
    await ctx.setMode(was)
    await ctx.openTab('Jaimini')
    await settleAtBottom(ctx)
  })

  await ctx.step('Jaimini: Devanagari numerals', async () => {
    await setNumerals(ctx, 'devanagari')
    await ctx.openTab('Jaimini')
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    const got = await page.evaluate(latinDigits, 'view-jaimini')
    const pada = await page.locator('.tab-panel:visible .view-jaimini table.jm-at tbody th').allTextContents()
    ctx.check(
      got.deva > 60 && got.latin.length === 0 && pada[0]?.trim() === 'A१ (AL)' && pada.at(-1)?.trim() === 'A१२ (UL)',
      `Jaimini with Devanagari numerals: every figure is in Devanagari digits (${got.deva} texts; padas ${pada[0]?.trim()} … ${pada.at(-1)?.trim()}${got.latin.length ? `; Latin: ${got.latin.slice(0, 6).join(' | ')}` : ''})`,
    )
    await shotSettled(ctx, 'jaimini-devanagari-numerals')
    await setNumerals(ctx, 'latin')
    await ctx.openTab('Jaimini')
  })

  await ctx.step('Jaimini: a Vedic day without its next sunrise (Tromsø 1990-11-23 22:00)', async () => {
    const NAME = 'E2E Tromsø before the polar night'
    const SHEET = '.view-birthform .bf-sheet'
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const back = await tabs.locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')
    try {
      // Entered as a user enters a chart: the birth form's Create saves it to the library and opens its tab.
      await page.getByRole('button', { name: 'New chart' }).first().click()
      await page.locator(SHEET).waitFor()
      const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
      if (await clear.count()) await clear.click()
      await page.locator('#bf-name').fill(NAME)
      const place = page.locator('#bf-place-input')
      await place.click()
      await place.pressSequentially('Tromsø', { delay: 30 })
      const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Europe/Oslo' }).first()
      await opt.waitFor()
      await opt.click()
      await page.locator('#bf-date').fill('1990-11-23')
      await page.locator('#bf-time').fill('22:00:00')
      await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
      await page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor({ timeout: 30_000 })
      // The engine's own warnings for the saved chart (its stored input and the settings in force).
      const seed = await page.evaluate(async (name) => {
        const api = window.jyotish
        const list = await api.listCharts()
        const id = list.ok ? list.value.find((c) => c.name === name)?.id : undefined
        if (!id) return { err: 'not in the library' }
        const f = await api.loadChart(id)
        if (!f.ok) return { err: f.error.message }
        const s = (await api.getSettings()).value
        const r = await api.computeChart({ input: f.value.input, settings: s.calc })
        if (!r.ok) return { err: r.error.message }
        const polar = r.value.warnings.filter((w) => w.code === 'SUNRISE_POLAR').map((w) => ({ scope: w.data?.scope, missing: String(w.data?.missing ?? ''), message: w.message }))
        return { err: null, polar, lagnasComputed: r.value.specialLagnas.bhava !== null, gulika: r.value.upagrahas.gulika }
      }, NAME)
      ctx.check(!seed.err, `Jaimini: the Tromsø chart is created from the birth form and saved (${seed.err ?? 'ok'})`)
      if (seed.err) return
      await ctx.openTab('Jaimini')
      await ctx.panel().locator('.view-jaimini .jm-sl').scrollIntoViewIfNeeded()
      await page.waitForTimeout(250)
      const f = await page.evaluate(() => {
        const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
        const sl = panel?.querySelector('.view-jaimini .jm-sl')
        const u = panel?.querySelector('.view-jaimini .jm-u')
        // the text as seen (`.sr-text` left out: the empty value's spoken "none", W15)
        const seen = (el) => {
          if (!el) return ''
          const c = el.cloneNode(true)
          for (const x of c.querySelectorAll('.sr-text')) x.remove()
          return c.textContent.trim()
        }
        // an empty cell: the "—" drawn, a screen reader's "none" after it, nothing else (W15)
        const isNone = (td) => seen(td) === '—' && td?.querySelector('.sr-text')?.textContent === 'none'
        return {
          slNote: sl?.querySelector('.h-note')?.textContent.trim() ?? '',
          // a row's longitude as read: its sign cell and its figure cell ("Pi 7°17′34″", "Aq —", "no sunrise")
          slRows: [...(sl?.querySelectorAll('tbody tr') ?? [])].map((tr) => [...tr.querySelectorAll('td.ls, td.lf')].map((td) => seen(td)).filter(Boolean).join(' ')),
          timed: [...(u?.querySelectorAll('table.timed tbody tr') ?? [])].map((tr) => {
            const td = tr.querySelectorAll('td')
            return { text: seen(tr.querySelector('td.lf')), title: tr.querySelector('td.lf span[title]')?.getAttribute('title') ?? null, rises: isNone(td[2]), part: isNone(td[3]) }
          }),
        }
      })
      // The words for the engine's data.missing, computed here: sunrise, sunset, next sunrise, joined with "or".
      const WORD = { sunrise: 'sunrise', sunset: 'sunset', nextSunrise: 'next sunrise' }
      const up = seed.polar.find((w) => w.scope === 'upagrahas')
      // Updated (W15): the reason in words ("no next sunrise"); a value never starts with "—" and runs on in words. The
      // Rises and Part cells are the one empty value, "—" spoken "none".
      const want = up ? `no ${up.missing.split(',').map((m) => WORD[m]).join(' or ')}` : null
      ctx.check(
        seed.gulika === null && want === 'no next sunrise' && f.timed.length >= 6 && f.timed.every((t) => t.text === want && t.title === up.message && t.rises && t.part),
        `Jaimini, Tromsø 1990-11-23 22:00: the time-based upagrahas read "${want}" as the engine says ("${up?.message}"), Rises and Part "—" spoken "none": ${f.timed.map((t) => `${t.text}${t.rises && t.part ? '' : ' (Rises or Part not the empty value)'}`).join(' | ')}`,
      )
      ctx.check(
        seed.lagnasComputed && !seed.polar.some((w) => w.scope === 'specialLagnas') && /^\d+ h \d+ min after sunrise/.test(f.slNote) && f.slRows.every((t) => !/^(—|no )/.test(t)) && !f.timed.some((t) => /no sunrise/.test(t.text)) && !/—/.test(f.timed.map((t) => t.text).join('')),
        `Jaimini, Tromsø: the special lagnas need only the sunrise and are computed ("${f.slNote}": ${f.slRows.join(' | ')}; the Varṇada Lagna is a sign, its degree a dash); no row says "no sunrise"`,
      )
      await shotSettled(ctx, 'jaimini-polar-next-sunrise')
    } finally {
      // Whatever happened above: no sheet left open, the chart's tab closed, the chart deleted from its row's menu (the
      // library is as it was), and back on the e2e chart's Jaimini view for the steps after this one.
      for (let i = 0; i < 3 && (await page.locator(SHEET).count()); i++) {
        await page.keyboard.press('Escape')
        await page.waitForTimeout(250)
      }
      const tab = tabs.getByRole('tab', { name: NAME, exact: true })
      if (await tab.count()) await tab.locator('.tab-x').click()
      await ctx.home()
      const row = page.locator('.view-library .chart-list li', { has: page.locator('.ci-name', { hasText: NAME }) })
      if (await row.count()) {
        await row.locator('.born').click({ button: 'right' })
        const menu = page.getByRole('menu', { name: `Actions for ${NAME}` })
        await menu.waitFor()
        await menu.getByRole('menuitem', { name: 'Delete…' }).click()
        const dlg = page.getByRole('dialog', { name: 'Delete saved chart?' })
        await dlg.waitFor()
        await dlg.getByRole('button', { name: 'Delete', exact: true }).click()
        await row.waitFor({ state: 'detached' })
      }
      const left = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.filter((c) => c.name === name).length, NAME)
      ctx.check(left === 0, `Jaimini: the Tromsø chart is deleted again (${left} left)`)
      await tabs.getByRole('tab', { name: back ?? '', exact: true }).click()
      // The tab's canvas mounts after the click: wait for its view bar before choosing the section.
      await page.locator('.viewbar').waitFor()
      await ctx.openTab('Jaimini')
    }
  })

  await ctx.step('Jaimini: 1440 / 1280, light and dark', async () => {
    // The reference shots carry no toast left from the steps before (the Tromsø chart's save and delete): the pointer
    // off the stack (a hovered toast does not time out), then wait for the last to go.
    await page.mouse.move(2, 2)
    await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 15_000 })
    // The label language to come back to after each size's Devanagari shots (the radio group is on Overview).
    await ctx.openTab('Overview')
    const was = await modeNow(ctx)
    await ctx.openTab('Jaimini')
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await setWindow(ctx, w, h)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        await page.waitForTimeout(300)
        await shotSettled(ctx, `jaimini-${w}-${theme.replace('parchment-', '')}`)
        // The co-lord sentences under the pada table (below the fold of the shot above), as the reader sees them.
        await ctx.panel().locator('.view-jaimini .jm-co').evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await shotSettled(ctx, `jaimini-${w}-${theme.replace('parchment-', '')}-colords`)
        // S6: the Argalā card at bhāva 4 (a tie and a viparīta argalā on this chart), at the workspace's top.
        await ctx.panel().getByRole('radiogroup', { name: 'Argalā counted from' }).getByRole('radio', { name: '4', exact: true }).check()
        await ctx.panel().locator('.view-jaimini section.jm-ag').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await shotSettled(ctx, `jaimini-${w}-${theme.replace('parchment-', '')}-argala`)
        await ctx.panel().getByRole('radiogroup', { name: 'Argalā counted from' }).getByRole('radio', { name: '1', exact: true }).check()
      }
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      await checkPairs(ctx, `Jaimini ${w}`)
      await ctx.verifyNoOverflow(`Jaimini ${w}`)
      await ctx.verifyNoClipping(`Jaimini ${w}`)
      // One card inset in both tiers, every card on whole pixels (cohesion QA), in this label mode and in Devanagari.
      const frames = await page.evaluate(cardFrames, 'view-jaimini')
      const framesOff = frameOffences(frames)
      // U6 QA: each Argalā group head starts on its sign column's rail, the counts right-aligned on one edge to its left.
      const rails = await page.evaluate(argalaRails)
      const railOk = (rs) => rs?.length === 2 && rs.every((r) => r.signs.length === 1 && Math.abs(r.x - r.signs[0]) < 0.5 && r.counts.length === 1 && r.counts[0] < r.x)
      const railText = (rs) => rs?.map((r) => `${r.head} at ${r.x}, signs at ${r.signs.join('/')}, counts end at ${r.counts.join('/')}`).join('; ')
      ctx.check(railOk(rails), `Jaimini ${w}: each Argalā group head starts on its sign column's rail, its counts right-aligned to its left (${railText(rails)})`)
      const co = await page.evaluate(coLordLines)
      ctx.check(co.length === 2 && co.every((h) => h > 0 && h % 20 === 0), `Jaimini ${w}: each co-lord sentence is a whole number of 20 px lines (${co.join(', ')} px)`)
      ctx.check(frames && frames.length === 8 && framesOff.length === 0, `Jaimini ${w}: each of the ${frames?.length} cards stands on whole pixels with its title ${CARD_INSET.join(' / ')} px in from its top-left corner (${framesOff.slice(0, 4).join('; ') || frames?.map((c) => `${c.t} ${c.top}+${c.h} @${c.dx}/${c.dy}`).join(', ')})`)
      // The Devanagari label mode at this size, in both themes (U6 QA round 3: one form per graha and sign), then back.
      await ctx.setMode('hi')
      await ctx.panel().locator('.view-jaimini').waitFor()
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        await page.waitForTimeout(300)
        await shotSettled(ctx, `jaimini-${w}-${theme.replace('parchment-', '')}-devanagari`)
        // The charts in Devanagari at this size and scheme (U2 requests): the kārakāṃśa D9 is an S-class chart at 1280,
        // where Devanagari grahas crowd a cell (the शव pair, U2-w2c-1), and the Latin-mode check at the step's start
        // never drew it in this script. Then the D9 card whole, on its figure (the window shot cuts it after a row).
        await ctx.verifyCharts(`Jaimini devanagari ${w} ${theme.replace('parchment-', '')}`)
        await shotSettled(ctx, `jaimini-${w}-${theme.replace('parchment-', '')}-devanagari-d9`, ctx.panel().locator('.view-jaimini section.jm-kk figure.chart[data-varga="D9"]'))
        // The special lagnas and upagrahas below, their names in Devanagari (W2 QA: they stayed IAST in this mode).
        await ctx.panel().locator('.view-jaimini section.jm-sl').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await page.waitForTimeout(300)
        await shotSettled(ctx, `jaimini-${w}-${theme.replace('parchment-', '')}-devanagari-lower`)
        await ctx.panel().locator('.view-jaimini .jm-co').evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await shotSettled(ctx, `jaimini-${w}-${theme.replace('parchment-', '')}-devanagari-colords`)
      }
      await ctx.verifyNoOverflow(`Jaimini ${w}, Devanagari`)
      await ctx.verifyNoClipping(`Jaimini ${w}, Devanagari`)
      // The co-lord lines keep the Ārūḍha card one height in every label mode: every card on the tops it has in the
      // Latin mode (the Devanagari 1.5 line had set three cards 7.61 px lower, on fractional tops).
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      const framesH = await page.evaluate(cardFrames, 'view-jaimini')
      const framesHOff = frameOffences(framesH)
      const railsH = await page.evaluate(argalaRails)
      ctx.check(railOk(railsH), `Jaimini ${w}, Devanagari: each Argalā group head starts on its sign column's rail, its counts right-aligned to its left (${railText(railsH)})`)
      const coH = await page.evaluate(coLordLines)
      ctx.check(framesH && framesH.length === 8 && framesHOff.length === 0, `Jaimini ${w}, Devanagari: each of the ${framesH?.length} cards stands on whole pixels with its title ${CARD_INSET.join(' / ')} px in from its top-left corner (${framesHOff.slice(0, 4).join('; ') || framesH?.map((c) => `${c.t} ${c.top}+${c.h} @${c.dx}/${c.dy}`).join(', ')})`)
      await checkPairs(ctx, `Jaimini ${w}, Devanagari`)
      ctx.check(coH.length === 2 && coH.every((h) => h > 0 && h % 20 === 0), `Jaimini ${w}, Devanagari: each co-lord sentence is a whole number of 20 px lines, no Devanagari name stretching one (${coH.join(', ')} px)`)
      // With as many co-lord lines as in the Latin mode (a name may wrap a sentence in one script only), the Ārūḍha card
      // is as tall, so no card moves with the label language.
      const sameLines = coH.join() === co.join()
      const moved = (framesH ?? []).filter((c, i) => frames?.[i] && (c.top !== frames[i].top || c.h !== frames[i].h)).map((c) => `${c.t} ${c.top}+${c.h}`)
      ctx.check(
        !sameLines || moved.length === 0,
        `Jaimini ${w}, Devanagari: ${sameLines ? 'with the co-lord lines of the Latin mode, every card has its Latin-mode top and height' : `the co-lord sentences wrap differently (${co.join(', ')} px in Latin), so the cards below may move`} (${moved.join('; ') || framesH?.map((c) => `${c.t} ${c.top}+${c.h}`).join(', ')})`,
      )
      await ctx.setMode(was)
      await ctx.panel().locator('.view-jaimini').waitFor()
    }
    // 1366 × 768 (converge-2: the paired heads were unequal at 1280 and 1366), in the label mode and in Devanagari.
    await ctx.setTheme('parchment-light')
    await setWindow(ctx, 1366, 768)
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    await checkPairs(ctx, 'Jaimini 1366')
    await ctx.setMode('hi')
    await ctx.panel().locator('.view-jaimini').waitFor()
    await checkPairs(ctx, 'Jaimini 1366, Devanagari')
    await ctx.setMode(was)
    await ctx.panel().locator('.view-jaimini').waitFor()
    await setWindow(ctx, 1440, 900)
  })

  // converge-2, on a real unknown-time chart (every time-dependent head carries the "varies with birth time" tag, which
  // wrapped one head of a pair only): the paired heads at 1440, 1366 and 1280, in the label mode and in Devanagari, light
  // and dark shots at 1440 and 1280. The chart is made through the birth form and deleted again.
  await ctx.step('Jaimini: the paired heads on an unknown birth time', async () => {
    const UT = 'E2E Jaimini unknown time'
    const SHEET = '.view-birthform .bf-sheet'
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const back = await tabs.locator('[role="tab"][aria-selected="true"]').getAttribute('aria-label')
    // The paired heads' heights on the known chart (two lines each, at every width here), to hold the unknown-time heads to.
    await setWindow(ctx, 1280, 800)
    const known = new Map(((await page.evaluate(pairFacts)) ?? []).flatMap((r) => r.cards).map((c) => [c.t, c.head]))
    // W14: on the known chart no record card carries a mark or a tag
    const rvKnown = recordVariesOffences(await page.evaluate(recordVaries), new Set(), false)
    ctx.check(rvKnown.length === 0, `Jaimini, known birth time: the Cara kāraka, Kārakāṃśa, Ārūḍha pada and Argalā carry no varies mark or tag${rvKnown.length ? ` (${rvKnown.slice(0, 4).join('; ')})` : ''}`)
    await setWindow(ctx, 1440, 900)
    await ctx.openTab('Overview')
    const was = await modeNow(ctx)
    try {
      await page.getByRole('button', { name: 'New chart' }).first().click()
      await page.locator(SHEET).waitFor()
      const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
      if (await clear.count()) await clear.click()
      await page.locator('#bf-name').fill(UT)
      await page.locator('#bf-date').fill('15 mar 1980')
      const place = page.locator('#bf-place-input')
      await place.click()
      await place.pressSequentially('Chennai', { delay: 30 })
      const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Asia/Kolkata' }).first()
      await opt.waitFor()
      await opt.click()
      await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: 'unknown', exact: true }).click()
      await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
      await page.locator('.chart-header .chart-name', { hasText: UT }).waitFor({ timeout: 30_000 })
      await ctx.openTab('Jaimini')
      await ctx.panel().locator('.view-jaimini').waitFor()
      // no toast of the save in the shots: the pointer off the stack, then wait for it to go
      await page.mouse.move(2, 2)
      await page.waitForFunction(() => !document.querySelector('.toasts .toast'), null, { timeout: 15_000 })
      const tagged = await page.evaluate(() => [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)?.querySelectorAll('.view-jaimini .jm-head .tag.varies').length ?? 0)
      ctx.check(tagged >= 4, `Jaimini, unknown birth time: ${tagged} card heads carry the "varies with birth time" tag`)
      // The engine's own keys for the saved chart under the settings in force (W14: the marks follow them).
      const utKeys = new Set(
        (await page.evaluate(async (name) => {
          const api = window.jyotish
          const id = (await api.listCharts()).value.find((c) => c.name === name)?.id
          const f = await api.loadChart(id)
          const st = await api.getSettings()
          const r = await api.computeChart({ input: f.value.input, settings: st.value.calc })
          return r.ok ? (r.value.indeterminate ?? []) : []
        }, UT)) ?? [],
      )
      // JA4's day ladder (IN-karaka §13.6): landed in the Cara kāraka card (its head's tag the day's words), and the
      // engine's record for the saved chart, which the two kāraka cards are read against
      await page
        .waitForFunction((t) => [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)?.querySelector('.view-jaimini section.jm-k .jm-head .tag.varies')?.getAttribute('title') === t, KARAKA_DAY_MARKED, { timeout: 30_000 })
        .catch(() => undefined)
      const utDay = await page.evaluate(async (name) => {
        const api = window.jyotish
        const id = (await api.listCharts()).value.find((c) => c.name === name)?.id
        const f = await api.loadChart(id)
        const st = await api.getSettings()
        const r = await api.computeChart({ input: f.value.input, settings: st.value.calc })
        const d = r.ok ? await api.karakaDay({ input: r.value.input, settings: r.value.settings }) : null
        return d?.ok ? d.value : null
      }, UT)
      ctx.check(!!utDay, `Jaimini, unknown birth time: the engine's day ladder (JA4) for the chart, ${utDay ? utDay.ranks.map((rk) => `${rk.karaka} ${dayRuns(rk).holders}`).join(', ') : 'not computed'}`)
      ctx.check(
        Object.values(TIMED_KEY).filter((k) => k !== 'mandi').every((k) => utKeys.has(`upagrahas.${k}`)) && utKeys.has('specialLagnas'),
        `Jaimini, unknown birth time: the engine lists each by-time upagraha's own key and the special lagnas' (${[...utKeys].filter((k) => /^upagrahas|^specialLagnas/.test(k)).join(', ')})`,
      )
      for (const [w, h] of [
        [1440, 900],
        [1366, 768],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        for (const m of ['English', 'hi']) {
          await ctx.setMode(m)
          await ctx.panel().locator('.view-jaimini').waitFor()
          const label = `Jaimini ${w}${m === 'hi' ? ', Devanagari' : ''}, unknown birth time`
          await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
          if (w !== 1366)
            for (const theme of m === 'English' ? ['parchment-light', 'parchment-dark'] : ['parchment-light']) {
              await ctx.setTheme(theme)
              await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
              await shotSettled(ctx, `jaimini-${w}-${theme.replace('parchment-', '')}${m === 'hi' ? '-devanagari' : ''}-unknown`)
              // the Ārūḍha pada card between the two, from its head down (detail-QA round 1, jaimini-69: no shot showed
              // it under an unknown time)
              await ctx.panel().locator('.view-jaimini section.jm-a').evaluate((el) => el.scrollIntoView({ block: 'start' }))
              await shotSettled(ctx, `jaimini-${w}-${theme.replace('parchment-', '')}${m === 'hi' ? '-devanagari' : ''}-unknown-arudha`)
              await ctx.panel().locator('.view-jaimini section.jm-sl').evaluate((el) => el.scrollIntoView({ block: 'start' }))
              await shotSettled(ctx, `jaimini-${w}-${theme.replace('parchment-', '')}${m === 'hi' ? '-devanagari' : ''}-unknown-lower`)
              // W14: each by-time row dotted exactly where its own key is listed, the heads' tags summarising them
              const vm = await page.evaluate(variesMarks)
              const vmOff = variesMarkOffences(vm, utKeys)
              ctx.check(
                vmOff.length === 0,
                `${label}, ${theme.replace('parchment-', '')}: the by-time upagrahas' longitude, Rises and Part, the Sun-based upagrahas' figure and sign, the special lagnas and the tārās carry the varies mark exactly where the engine lists their own keys; each head's tag only over marked values (${vmOff.slice(0, 4).join('; ') || [...(vm?.timed ?? []), ...(vm?.sun ?? [])].map((r) => `${r.code} ${r.cells.filter((c) => c?.vy).length}/${r.cells.length}`).join(', ')})`,
              )
              // W14: the cara kārakas, ārūḍha padas and argalā, which the engine judges only as wholes on this chart: their
              // column heads and the facts outside their tables carry the mark with the words "may change", no cell does
              const rv = await page.evaluate(recordVaries)
              const rvOff = recordVariesOffences(rv, utKeys, true, utDay)
              ctx.check(
                rvOff.length === 0,
                `${label}, ${theme.replace('parchment-', '')}: the Cara kāraka, Kārakāṃśa, Ārūḍha pada and Argalā marks follow the engine's keys (${['karakas', 'arudhas', 'argala'].map((r) => `${r} ${[...utKeys].filter((k) => k === r || k.startsWith(`${r}.`)).join(' ') || 'not listed'}`).join('; ')}): heads ${['k', 'a', 'ag'].map((c) => rv?.[c]?.heads.filter((h) => h.vy).map((h) => h.t).join('+') || '—').join(' / ')}, facts ${['kk', 'a', 'ag'].map((c) => `${rv?.[c]?.facts.length}/${rv?.[c]?.slots}`).join(' ')}, cells ${['k', 'a', 'ag'].map((c) => rv?.[c]?.cells).join(' ')}${rvOff.length ? `; ${rvOff.slice(0, 4).join('; ')}` : ''}`,
              )
              // W18: the Upagraha band's rules of one line at one depth (the Sun-based figures beside the by-time rows)
              if (theme === 'parchment-light') {
                const br = await bandRules(page)
                // Dh and Gk head the two Upagraha tables: side by side they share a line (the QA's case), and their rules
                // one depth; stacked (a narrow card) they are on lines of their own, and the shared lines are the others
                const dhGk = br.dh && br.gk ? (Math.abs(br.dh.base - br.gk.base) <= 1 ? Math.abs(br.dh.y - br.gk.y) <= 1 / br.dh.k + 0.01 : 'stacked') : false
                ctx.check(
                  br.n >= 10 && br.lines >= 4 && dhGk !== false && br.faults.length === 0,
                  `${label}: the Special lagnas and Upagraha band draws the rules of each line at one depth, whole and clear (${br.n} marks on ${br.lines} shared lines; Dh's figure rule at ${br.dh?.y} px (${br.dh?.offset}), Gk's at ${br.gk?.y} px (${br.gk?.offset})${dhGk === 'stacked' ? ', the tables stacked' : ', one line'}${br.faults.length ? `; ${br.faults.slice(0, 4).join('; ')}` : ''})`,
                )
                await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
              }
            }
          await ctx.setTheme('parchment-light')
          await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
          // the arrows between the day's holders (IN-karaka §13.6), in the Cara kāraka table and on the Kārakāṃśa card,
          // its Ātmakāraka changing hands on this chart: 3 px from the name before and the one after in every label mode
          // (detail-QA round 2, r2-15: under the Devanagari labels the card's holders kept the 2.1 em slot `.jm-kv` gives
          // its buttons' names, 14 px before the arrow and 3 after; this loop took the shots and read no gap)
          const shown = '.tab-panel:not([style*="none"]) .view-jaimini'
          const arrows = await page.evaluate(arrowsInline, `${shown} section.jm-k table.jm-kt .kh-arw, ${shown} section.jm-kk .kh-arw`)
          const cardAk = await page.evaluate(arrowsInline, `${shown} section.jm-kk dl.jm-kv > dd:not(.kk) .kh-arw`)
          const arrowsOff = arrowFaults(arrows)
          ctx.check(
            cardAk.length > 0 && arrows.length > cardAk.length && arrowsOff.length === 0,
            `${label}: the ${arrows.length} arrows between the day's holders (the table's, and the Kārakāṃśa card's, ${cardAk.length} on its Ātmakāraka) each in the line with the names beside it, their middles within 2 px, the gaps either side equal to 1 px (${arrowWords(arrows, arrowsOff)})`,
          )
          await checkPairs(ctx, label)
          // Every paired head two lines, as on the known chart: the title with its tag, then the note (the tag wrapped the
          // Special lagnas head to a third line at 1280, a 15 px band under the Upagraha note).
          const heads = ((await page.evaluate(pairFacts)) ?? []).flatMap((r) => r.cards)
          const tall = heads.filter((c) => c.head !== known.get(c.t))
          ctx.check(heads.length === 6 && tall.length === 0, `${label}: every paired head is as tall as on the known chart, its tag beside its title (${tall.map((c) => `${c.t} ${c.head} for ${known.get(c.t)}`).join('; ') || heads.map((c) => `${c.t} ${c.head}`).join(', ')})`)
          const frames = await page.evaluate(cardFrames, 'view-jaimini')
          const framesOff = frameOffences(frames)
          ctx.check(frames && frames.length === 8 && framesOff.length === 0, `${label}: each of the ${frames?.length} cards stands on whole pixels with its title ${CARD_INSET.join(' / ')} px in from its top-left corner (${framesOff.slice(0, 4).join('; ') || frames?.map((c) => `${c.t} ${c.top}+${c.h} @${c.dx}/${c.dy}`).join(', ')})`)
          await ctx.verifyNoOverflow(label)
          // The view's own text (the page-wide check reads the toolbar's tab strip too, which shortens the three chart
          // names at 1280 by its own design once this step's third tab is open; ashtakavarga.mjs `clippedButTabs`).
          const cut = await page.evaluate(clippedIn, 'view-jaimini')
          ctx.check(cut.length === 0, `${label}: no text of the view is cut, the workspace does not scroll sideways${cut.length ? ` (${cut.slice(0, 4).join('; ')})` : ''}`)
        }
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await ctx.setMode(was)
      await setWindow(ctx, 1440, 900)
      for (let i = 0; i < 3 && (await page.locator(SHEET).count()); i++) {
        await page.keyboard.press('Escape')
        await page.waitForTimeout(250)
      }
      const tab = tabs.getByRole('tab', { name: UT, exact: true })
      if (await tab.count()) await tab.locator('.tab-x').click()
      await ctx.home()
      const row = page.locator('.view-library .chart-list li', { has: page.locator('.ci-name', { hasText: UT }) })
      if (await row.count()) {
        await row.locator('.born').click({ button: 'right' })
        const menu = page.getByRole('menu', { name: `Actions for ${UT}` })
        await menu.waitFor()
        await menu.getByRole('menuitem', { name: 'Delete…' }).click()
        const dlg = page.getByRole('dialog', { name: 'Delete saved chart?' })
        await dlg.waitFor()
        await dlg.getByRole('button', { name: 'Delete', exact: true }).click()
        await row.waitFor({ state: 'detached' })
      }
      const left = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.filter((c) => c.name === name).length, UT)
      ctx.check(left === 0, `Jaimini: the unknown-time chart is deleted again (${left} left)`)
      await tabs.getByRole('tab', { name: back ?? '', exact: true }).click()
      await page.locator('.viewbar').waitFor()
      await ctx.openTab('Jaimini')
    }
  })

  await ctx.step('Jaimini: 150 % and 200 % zoom', async () => {
    await setWindow(ctx, 1280, 800)
    for (const z of [1.5, 2]) {
      await setZoom(ctx, z)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      await ctx.verifyNoOverflow(`Jaimini at ${z * 100} %`)
      const cut = await page.evaluate(clippedIn, 'view-jaimini')
      ctx.check(cut.length === 0, `Jaimini at ${z * 100} %: no text of the view is cut, the workspace does not scroll sideways${cut.length ? ` (${cut.slice(0, 4).join('; ')})` : ''}`)
      if (z === 2) {
        // Each shot frames its card from the head down (the head at the workspace's top), not wherever the card enters.
        await ctx.panel().locator('.view-jaimini section.jm-kk').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await shotSettled(ctx, 'jaimini-zoom200-karakamsha', 'window')
        // The dṛṣṭi card with a sign selected (Aries), so the shot shows the selected row and its hatches: the card's
        // head first, then its chart.
        await ctx.panel().locator('.view-jaimini table.jm-dt button.jm-s').first().click()
        await page.waitForTimeout(250)
        await ctx.panel().locator('.view-jaimini section.jm-d').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await shotSettled(ctx, 'jaimini-zoom200-drishti', 'window')
        await ctx.panel().locator('.view-jaimini figure.chart[data-chart-id="jm-drishti"]').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await shotSettled(ctx, 'jaimini-zoom200-drishti-chart', 'window')
        await page.keyboard.press('Escape')
      }
    }
    await setZoom(ctx, 1)
    await setWindow(ctx, 1440, 900)
  })

  // S6 (U6 QA) states the default settings never show, each saved through the app's own channel as Settings saves it,
  // the app reopened on the e2e chart, and restored at the end:
  // - Māndi at the start of Saturn's part (jaimini.upagraha.mandiPoint 'start', Gulika's own default point): the engine
  //   reports the two equal and the card writes one row, "Gulika = Māndi", at their longitude, with no Md row, and says
  //   so in its head;
  // - argalā counted backwards at a sign holding Ketu (points.argala.ketuReversal), then at either node's sign
  //   (rahuReversal too): the card's pairs at the reversed reference are the engine's, each sign counted backwards from
  //   the reference (checked here independently), and its fact line names the node; an unreversed reference says nothing.
  // Shots at 1440 and 1280, light and dark (the Rāhu reversal light only).
  await ctx.step('Jaimini: Gulika = Māndi and the node reversal of argalā (S6 settings)', async () => {
    const before = await page.evaluate(async () => {
      const c = (await window.jyotish.getSettings()).value.calc
      return { mandiPoint: c.jaimini.upagraha.mandiPoint, ketuReversal: c.points.argala.ketuReversal, rahuReversal: c.points.argala.rahuReversal }
    })
    const id = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.find((c) => c.name === name)?.id, INPUT.name)
    ctx.check(!!id, `the e2e chart is in the library (${id})`)
    const reopen = async ({ mandiPoint, ketuReversal, rahuReversal }) => {
      await page.evaluate(
        async ({ id, calc, key }) => {
          const r = await window.jyotish.saveSettings({ calc })
          if (!r.ok) throw new Error(r.error.message)
          localStorage.setItem(key, id)
        },
        { id, calc: { jaimini: { upagraha: { mandiPoint } }, points: { argala: { ketuReversal, rahuReversal } } }, key: LAST_KEY },
      )
      await page.reload()
      await page.locator('.chart-header .chart-name', { hasText: INPUT.name }).waitFor()
      await ctx.openTab('Jaimini')
      await ctx.panel().locator('.view-jaimini section.jm-ag table.jm-agt').waitFor()
    }
    const refGroup = () => ctx.panel().getByRole('radiogroup', { name: 'Argalā counted from' })
    const pick = async (ref) => {
      await refGroup().getByRole('radio', { name: String(ref), exact: true }).check()
      await page.waitForTimeout(150)
      return page.evaluate(argalaFacts)
    }
    const nodeName = { Ke: /^counted backwards: (Ketu|केतु) in the sign$/, Ra: /^counted backwards: (Rāhu|राहु) in the sign$/ }
    try {
      await reopen({ mandiPoint: 'start', ketuReversal: true, rahuReversal: false })
      const eng = await engineJaimini(page)
      const u = eng.upagrahas
      const up = await page.evaluate(upagrahaFacts)
      const gk = u.gulika ? { sign: SIGN_ABBR[Math.floor(u.gulika.lon / 30)], fig: dmsInSign(u.gulika.lon - 30 * Math.floor(u.gulika.lon / 30)) } : null
      ctx.check(
        u.gulikaEqualsMandi === true &&
          u.gulika &&
          u.mandi &&
          u.gulika.lon === u.mandi.lon &&
          up.rows.map((r) => r.code).join(' ') === 'Gk Ka Mr Ap Yg' &&
          /^(Gulika = Māndi|गुलिक = मान्दि)$/.test(up.rows[0]?.name ?? '') &&
          up.rows[0]?.lang.startsWith('sa-') &&
          up.rows[0]?.sign === gk?.sign &&
          up.rows[0]?.fig === gk?.fig &&
          /^(Gulika|गुलिक) and (Māndi|मान्दि) coincide under the conventions in force$/.test(up.note),
        `Jaimini, Māndi at the start: the engine reports Gulika and Māndi equal (${u.gulikaEqualsMandi}, ${u.gulika?.lon} / ${u.mandi?.lon}) and the card writes one row "${up.rows[0]?.name}" ${up.rows[0]?.sign} ${up.rows[0]?.fig} (engine ${gk?.sign} ${gk?.fig}), no Md row (${up.rows.map((r) => r.code).join(' ')}), its head "${up.note}"`,
      )
      // Ketu's sign reversed, Rāhu's not.
      const revK = eng.argala.byReference.filter((r) => r.reversed)
      ctx.check(
        eng.argala.reversal === 'ketu' && revK.length > 0 && revK.every((r) => r.reversedBy === 'Ke'),
        `Jaimini, Ketu reversal: the engine counts backwards at ${revK.map((r) => `${r.reference} (${SIGN_ABBR[r.sign]}, by ${r.reversedBy})`).join(', ') || 'no reference'} (${eng.argala.reversal})`,
      )
      const keAt = revK[0]
      const plain = eng.argala.byReference.find((r) => !r.reversed)
      const gotK = keAt ? await pick(keAt.reference) : null
      const offK = gotK ? argalaOffences(gotK, keAt, keAt.reference) : ['no reversed reference']
      const gotP = plain ? await pick(plain.reference) : null
      const offP = gotP ? argalaOffences(gotP, plain, plain.reference) : ['no unreversed reference']
      ctx.check(
        offK.length === 0 && nodeName.Ke.test(gotK?.reversed ?? '') && offP.length === 0 && gotP?.reversed === '',
        `Jaimini, Ketu reversal: at ${keAt?.reference} the pairs are the engine's, counted backwards, and the fact line says "${gotK?.reversed}"; at ${plain?.reference} forwards, no such line ("${gotP?.reversed}")${[...offK, ...offP].length ? `: ${[...offK, ...offP].slice(0, 4).join('; ')}` : ''}`,
      )
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        if (keAt) await pick(keAt.reference)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await ctx.panel().locator('.view-jaimini section.jm-sl').evaluate((el) => el.scrollIntoView({ block: 'start' }))
          await shotSettled(ctx, `jaimini-${w}-${theme.replace('parchment-', '')}-gulika-mandi`)
          await ctx.panel().locator('.view-jaimini section.jm-ag').evaluate((el) => el.scrollIntoView({ block: 'start' }))
          await shotSettled(ctx, `jaimini-${w}-${theme.replace('parchment-', '')}-argala-ketu`)
        }
        await ctx.setTheme('parchment-light')
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        await checkPairs(ctx, `Jaimini ${w}, Gulika = Māndi`)
        await ctx.verifyNoOverflow(`Jaimini ${w}, Gulika = Māndi, Ketu reversal`)
        await ctx.verifyNoClipping(`Jaimini ${w}, Gulika = Māndi, Ketu reversal`)
      }
      // Either node's sign reversed: Rāhu's too.
      await setWindow(ctx, 1440, 900)
      await reopen({ mandiPoint: 'start', ketuReversal: true, rahuReversal: true })
      const engN = await engineJaimini(page)
      const raAt = engN.argala.byReference.find((r) => r.reversedBy === 'Ra')
      const keAtN = engN.argala.byReference.find((r) => r.reversedBy === 'Ke')
      ctx.check(
        engN.argala.reversal === 'nodes' && raAt && keAtN && engN.argala.byReference.filter((r) => r.reversed).every((r) => r.reversedBy === 'Ra' || r.reversedBy === 'Ke'),
        `Jaimini, both nodes reversed: the engine counts backwards at ${engN.argala.byReference.filter((r) => r.reversed).map((r) => `${r.reference} (by ${r.reversedBy})`).join(', ')} (${engN.argala.reversal})`,
      )
      const gotR = raAt ? await pick(raAt.reference) : null
      const offR = gotR ? argalaOffences(gotR, raAt, raAt.reference) : ['no reference reversed by Rāhu']
      ctx.check(
        offR.length === 0 && nodeName.Ra.test(gotR?.reversed ?? ''),
        `Jaimini, both nodes reversed: at ${raAt?.reference} the pairs are the engine's, counted backwards, and the fact line says "${gotR?.reversed}"${offR.length ? `: ${offR.slice(0, 4).join('; ')}` : ''}`,
      )
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        if (raAt) await pick(raAt.reference)
        await ctx.panel().locator('.view-jaimini section.jm-ag').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await shotSettled(ctx, `jaimini-${w}-light-argala-rahu`)
        await ctx.verifyNoOverflow(`Jaimini ${w}, Rāhu reversal`)
        await ctx.verifyNoClipping(`Jaimini ${w}, Rāhu reversal`)
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      await reopen(before)
    }
    const after = await page.evaluate(async () => {
      const c = (await window.jyotish.getSettings()).value.calc
      return { mandiPoint: c.jaimini.upagraha.mandiPoint, ketuReversal: c.points.argala.ketuReversal, rahuReversal: c.points.argala.rahuReversal }
    })
    const upBack = await page.evaluate(upagrahaFacts)
    ctx.check(
      JSON.stringify(after) === JSON.stringify(before) && (before.mandiPoint === 'start' || upBack.rows.some((r) => r.code === 'Md')),
      `Jaimini: the Māndi point and the argalā reversals are restored (${JSON.stringify(after)}; rows ${upBack.rows.map((r) => r.code).join(' ')})`,
    )
  })
}
