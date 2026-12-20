/**
 * Aṣṭakavarga (U6; plan-redesign §3.6, docs/spec/redesign/U6.md):
 * - the SAV chart form draws the engine's points in every chart style (verifySavChart, North / South / East);
 * - the grid's total column carries the integrity check symbol on all 7 BAV rows and on SAV, and the totals are the
 *   engine's expected totals (48 49 39 54 56 52 39 / 337 under the BPHS tables);
 * - every ramp cell's text keeps ≥ 4.5:1 against its fill, in the light and the dark theme (computed style);
 * - the Lagna column carries the 2 px Lagna bar on its label (2 px above the sign, as wide as the label's slot), and the
 *   house order starts at the Lagna;
 * - pressing a graha row opens its prastāra: 8 rows in kakṣyā order whose column sums equal the BAV row, its title naming
 *   the graha in the label mode; pressing the row again releases it (aria-pressed false) while the prastāra stays
 *   (aria-current);
 * - the totals keep one right edge with or without a check symbol (grid and prastāra);
 * - the SAV bands are one encoding in both forms: off (the default, they are interpretive) the grid's SAV row is plain
 *   figures and has no legend; on, each SAV cell carries the engine value's BPHS 72.3–5 band, its fill is the chart
 *   form's fill for that band in the same sign (A ink 2, B ink 1 and the hatch, C no fill and the dots), its figure
 *   keeps ≥ 4.5:1 on its knockout in the light and the dark theme, and the grid and the chart show the same legend;
 *   each SAV cell rounds all four corners alike (no top border cutting its fill square); a B or C figure's knockout
 *   is a band across the cell (the pattern never meets the figure's sides), and switching the bands on or off moves no
 *   card below the grid or the chart (the legend is the foot line's height);
 * - the Bands switch and the chart-form note stand on the Chart form title's baseline, and that title stands as deep in
 *   its card as the Aṣṭakavarga title in its own, at 1440 and 1280;
 * - every card title is set in the UI face (Inter), 500, as every screen's panel titles (cross-screen cohesion: the
 *   display face is for identity only);
 * - the lead title Aṣṭakavarga is set exactly as the Daśā lanes title (cohesion QA: one lead-title treatment): the title
 *   box (UI face, 500 19/24, −0.012em), the IAST name's run (UI face), the gloss, and the name's baseline in the box;
 *   it stands at the Daśā title's y and baseline, and in its card (the tables column's first, beside the Kakṣyā Field
 *   card, IN-kakshya §1) where the Daśā title stands in its own, at 1440 and at 1280; every card is on whole pixels
 *   with its title 10 px under its top and 14 px in (one card inset in both tiers), in the label mode and in
 *   Devanagari; no card ends in an empty band (the Prastāra's and the Piṇḍa's feet within 3 px, the Chart form ending
 *   at its last content) at 1440 and 1280, in both modes; "Chart form" is a card title in the style of Prastāra and
 *   Piṇḍa (500 15/20, UI face: its h3 was 19/24 around a 15 px run, cohesion QA); the Kakṣyā Field card's title is the
 *   kit's, 600 (IK §11); every title with a gloss parts the name from it by a space;
 * - with Devanagari numerals every figure is in Devanagari digits, the prastāra's marks included (only the citation
 *   "BPHS 69" keeps Latin digits); at 1440 and 1280, light and dark, the view sets the document's own type stacks (its
 *   digits are base.css's app-wide 117 % faces, one scale with the status bar and the time bar), every sign column of
 *   the grid and the prastāra is at least 28 px (SCOPE I1) and every figure inside its cell (`gridFit`);
 * - one spelling of a term on one screen, as on Strength (`textOffences`): in the English and IAST label modes no word
 *   with IAST marks writes च as an English ch ("cheṣṭā"), and every apostrophe and quote of the view's text, titles
 *   and accessible names is typographic;
 * - in the IAST and Devanagari label modes every word with IAST marks sits under lang="sa-Latn" and every Devanagari
 *   word under lang="sa-Deva" (DESIGN I8, the titles' glosses too; the charts' own text is ChartView's);
 * - in the Devanagari mode a graha is written by its name, as on Strength and Jaimini (W2 QA: the piṇḍa rows read
 *   "सू सूर्य" and the prastāra title "मं मङ्गल"): no Devanagari short form outside the graha row heads of the grid and
 *   the prastāra, the chart form's selector, the chart and the Kakṣyā Field loupe's slot labels (a chart's cells: a
 *   name does not fit a slot); the sign column heads of both tables, by sign and by house,
 *   are the twelve names (U6 QA: मे वृष मि कर्क सिं कन्या तु वृश्चि ध मक कुं मी set whole names beside cut ones), each
 *   inside its cell with clear space to the next, at 1440 (34 px) and 1280 (30 px), and every name, at the Lagna
 *   head's 600 too, measured in the head's face against the cell (U6.md §1);
 * - the Śodhana states (U6 QA, cohesion round 3: a reduced table had no SAV row, and the Prastāra took the 28–30 px as
 *   an empty band): in Trikoṇa and Ekādhipatya the grid card keeps the raw table's height and the SAV row's slot (its
 *   height, offset and 2 px rule), the slot holds the reduced tables' note on one line at the foot line's x, nothing
 *   below or beside moves (read in the view, so a scroll is no move), and no card ends in an empty band, at 1440 and
 *   1280 in both label modes (`checkSodhana`);
 * - the prastāra's key under rekhā and bindu marks is the cells' own marks, and its head one 24 px line for every graha
 *   at 1440 and 1280 in the English, IAST and Devanagari modes (U6 f4: in words it wrapped at 1280 and left the Piṇḍa a
 *   24 px foot);
 * - an unknown-time chart (a chart made and deleted here; U6 QA, cohesion round 3: the tag wrapped the lead head alone,
 *   the control rows stood 16 px apart and the Piṇḍa took an empty band): every head two lines (title and tag, then the
 *   facts or note at the title's x), the paired heads one height with their lines at one depth in their cards, the
 *   control rows at one depth under their heads, the cards on whole pixels, no card ending in an empty band, raw and
 *   reduced, in English and Devanagari and with a graha's chart form, at 1440 and 1280 (`checkUtHeads`);
 * - at 150 % and 200 % zoom (1280 × 800) the view neither overflows nor cuts a text to an ellipsis;
 * - screenshots at 1440 × 900 and 1280 × 800, light and dark, and at 200 % (the grid table, then the chart form, each at
 *   the workspace's top), of the Trikoṇa state (top and foot), the rekhā and bindu marks (1280) and the unknown-time
 *   chart (top and foot, raw and Trikoṇa); every shot waits for the overlay scrollbar to fade after a scroll;
 * - one grammar for one Lagna (W8): on a known time the grid's and the prastāra's Lagna bars are solid, read in pixels;
 *   on the unknown-time chart, where the chart form beside them draws the open Lagna dotted (`.vy`), both bars are
 *   dotted (whole 2 px dashes, the chart mark's dash, from the label's left edge to its right) and both heads' tooltips
 *   say "time unknown", at 1440 and 1280, light and dark, in English and Devanagari (`checkLagnaBars`);
 * - W14 on the unknown-time chart: each value carries the varies mark by its own engine key (`ashtakavarga.<table>.<P>.<s>`,
 *   `.sav.<s>`, `.prastara.<C>`, `.pinda.<P>.<part>`), never a raw total; where the engine lists the record's key
 *   alone (this chart), only the heads of what may change carry it (the grid's eight row heads, the prastāra's eight
 *   contributor heads and its BAV head, the three piṇḍa heads, the chart form's note) with "may change" in the title
 *   and the spoken words, no value does, and each head's tag summarises those marks; the rules drawn whole and clear
 *   in Devanagari (`checkAvMarks`). Per value, the chart form's figures (SAV, and Maṅgala's) are open exactly where
 *   the grid marks the row it draws, each grey over a dotted rule of whole dashes, its house titled and said so
 *   (`checkAvMarks`, lib/charts `verifySavVaries`; QA w2r final 611: the chart drew them plain), its note plain.
 */
import { verifySavVaries } from '../lib/charts.mjs'
import { viewTabStep } from '../lib/harness.mjs'
import { decodePng, readRule, ruleFaults, ruleSaid, varyMarks } from '../lib/varies.mjs'
import { FROZEN, freezeAt, unfreeze } from './instruments/kakshya.mjs'
import { CARD_INSET, GRAHA_HI, SHORT_ONLY_HI, SIGN_HI, cardFrames, frameOffences, leadTitle, sameLead, shortFormsIn, textOffences, viewWords } from './jaimini.mjs'

/**
 * In the page: the Lagna column heads of the grid (`.avg`) and the prastāra (`.pr`): each label box (`.hl`), whether
 * the head is marked open (`vy`), its tooltip, the --lagna ink and the card's surface as rendered (probes); and the
 * chart form's Lagna marks (`.lagna-mark`, `.lagna-edge`): how many, how many drawn open, and an open slash's dashes.
 */
function lagnaHeads() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-ashtakavarga')
  if (!root) return null
  const probe = (css) => {
    const i = document.createElement('i')
    i.style.color = css
    root.appendChild(i)
    const c = getComputedStyle(i).color
    i.remove()
    return (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
  }
  const head = (sel) => {
    const th = root.querySelector(`${sel} thead th.lg`)
    const hl = th?.querySelector('.hl')
    if (!th || !hl) return null
    const r = hl.getBoundingClientRect()
    return { open: th.classList.contains('vy'), title: th.getAttribute('title') ?? '', l: r.left, r: r.right, t: r.top }
  }
  const fig = root.querySelector('figure.chart[data-chart-id="av-form"]')
  const marks = [...(fig?.querySelectorAll('.lagna-mark, .lagna-edge') ?? [])]
  const slash = fig?.querySelector('.lagna-mark.vy')
  return {
    grid: head('table.avg'),
    pr: head('table.pr'),
    ink: probe('var(--lagna)'),
    surf: probe('var(--bg-surface)'),
    form: { n: marks.length, open: marks.filter((m) => m.classList.contains('vy')).length, dash: slash ? getComputedStyle(slash).strokeDasharray : null },
  }
}

/**
 * A Lagna head's bar as drawn: its 2 px band captured in device pixels and read along its middle line, each pixel ink
 * when it lies past halfway from the card's surface toward --lagna. Returns the ink runs in CSS px from the label's left
 * edge ([start, end] pairs), the label's width, and the capture's scale.
 */
async function barRuns(page, h, ink, surf) {
  const clip = { x: Math.floor(h.l) - 3, y: Math.floor(h.t) - 3, width: Math.ceil(h.r) - Math.floor(h.l) + 6, height: 4 }
  const img = decodePng(await page.screenshot({ clip }))
  const k = img.w / clip.width
  const y = Math.round((h.t - 1 - clip.y) * k)
  const d = ink.map((v, i) => v - surf[i])
  const dd = d.reduce((a, v) => a + v * v, 0)
  const runs = []
  let at = null
  for (let x = 0; x < img.w; x++) {
    const px = img.px(x, y)
    const on = px.reduce((a, v, i) => a + (v - surf[i]) * d[i], 0) / dd > 0.5
    if (on && at === null) at = x
    if (!on && at !== null) {
      runs.push([at, x])
      at = null
    }
  }
  if (at !== null) runs.push([at, img.w])
  const css = (v) => Math.round((v / k + clip.x - h.l) * 100) / 100
  return { runs: runs.map(([a, b]) => [css(a), css(b)]), w: Math.round((h.r - h.l) * 100) / 100, k }
}

/**
 * The grid's and the prastāra's Lagna bars against the Lagna they stand for (W8). `open`: the chart is an unknown-time
 * one, whose Lagna the engine leaves open. Then each head is marked open, its tooltip says "time unknown", the chart
 * form draws its Lagna mark open, and each bar is dotted: three or more whole dashes of the chart mark's 2 px, gaps of
 * 2 px or more, the first starting at the label's left edge and the last ending at its right. Otherwise each bar is one
 * solid run across the label and no head says "time unknown". Both tables are scrolled into view for the capture.
 */
async function checkLagnaBars(ctx, label, open) {
  const { page } = ctx
  const off = []
  const seen = []
  let f = null
  for (const [key, sel] of [
    ['grid', 'table.avg'],
    ['pr', 'table.pr'],
  ]) {
    await ctx.panel().locator(`.view-ashtakavarga ${sel} thead`).evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(150)
    f = await page.evaluate(lagnaHeads)
    const h = f?.[key]
    if (!h) {
      off.push(`${key}: no Lagna head`)
      continue
    }
    const b = await barRuns(page, h, f.ink, f.surf)
    const runs = b.runs.map(([s, e]) => `${s}–${e}`).join(' ')
    seen.push(`${key} ${h.open ? 'open' : 'settled'} [${runs}] of ${b.w}`)
    const tip = /\(Lagna, time unknown\)|^Lagna \(time unknown\)/.test(h.title)
    if (h.open !== open) off.push(`${key}: head ${h.open ? '' : 'not '}marked open`)
    if (tip !== open) off.push(`${key}: tooltip "${h.title}"`)
    const near = (a, want) => Math.abs(a - want) <= 0.75
    if (open) {
      const gaps = b.runs.slice(1).map(([s], i) => s - b.runs[i][1])
      if (b.runs.length < 3 || !b.runs.every(([s, e]) => near(e - s, 2)) || !gaps.every((g) => g >= 1.25) || !near(b.runs[0][0], 0) || !near(b.runs.at(-1)[1], b.w)) off.push(`${key}: bar not dotted from edge to edge [${runs}] over ${b.w} px`)
    } else if (b.runs.length !== 1 || !near(b.runs[0][0], 0) || !near(b.runs[0][1], b.w)) off.push(`${key}: bar not one solid run [${runs}] over ${b.w} px`)
  }
  if (open && !(f?.form.n > 0 && f.form.open === f.form.n)) off.push(`chart form: ${f?.form.open} of ${f?.form.n} Lagna marks drawn open`)
  if (open && f?.form.dash && !/^2(px)?,? 2(px)?$/.test(f.form.dash.replace(/\s+/g, ' '))) off.push(`chart form: its open Lagna slash dashes ${f.form.dash}, not the bars' 2 px`)
  ctx.check(
    off.length === 0,
    `${label}: the grid's and the prastāra's Lagna bars are ${open ? 'dotted, as the chart form draws the open Lagna, and their tooltips say "time unknown"' : 'solid, as the settled Lagna'} (${off.join('; ') || seen.join('; ')}${open ? `; chart form ${f?.form.open}/${f?.form.n} marks open${f?.form.dash ? `, dashes ${f.form.dash}` : ''}` : ''})`,
  )
}

/**
 * In the page: the sign heads of the grid and the prastāra (`sel` picks the label: `.h1` by sign, `.h2` by house), each
 * label's text, its width against its cell's and its gap to the next label, and the twelve full Devanagari sign names
 * set in the label's own computed face at the head's weight and at the Lagna head's (600), measured off-screen: so a
 * Lagna on any sign is known to fit, not only the chart's own.
 */
function headFit([names, sel]) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-ashtakavarga')
  const r1 = (x) => Math.round(x * 10) / 10
  const box = (el) => {
    const rg = document.createRange()
    rg.selectNodeContents(el)
    return rg.getBoundingClientRect()
  }
  const table = (tsel) => {
    const ths = [...(root?.querySelectorAll(`${tsel} thead th`) ?? [])].filter((th) => th.querySelector(sel))
    const labs = ths.map((th) => {
      const lab = th.querySelector(sel)
      const b = box(lab)
      return { t: lab.textContent.trim(), w: r1(b.width), l: b.left, r: b.right, cell: r1(th.getBoundingClientRect().width), lg: th.classList.contains('lg') }
    })
    // The narrowest clear space between two neighbouring labels (labels never overlap or touch).
    const gaps = labs.slice(1).map((x, i) => r1(x.l - labs[i].r))
    return { heads: labs.map(({ t, w, cell, lg }) => ({ t, w, cell, lg })), minGap: gaps.length ? Math.min(...gaps) : null }
  }
  const lab = root?.querySelector(`table.avg thead th:not(.lg) ${sel}`)
  const cs = lab ? getComputedStyle(lab) : null
  const probe = document.createElement('span')
  const measure = (weight) => {
    if (cs) Object.assign(probe.style, { position: 'absolute', left: '-9999px', top: '0', whiteSpace: 'nowrap', fontFamily: cs.fontFamily, fontWeight: String(weight), fontSize: cs.fontSize })
    return names.map((t) => {
      probe.textContent = t
      return { t, w: r1(box(probe).width) }
    })
  }
  document.body.append(probe)
  const full = measure(cs?.fontWeight ?? 500)
  const lagna = measure(600)
  probe.remove()
  return { grid: table('table.avg'), pr: table('table.pr'), full, lagna, face: cs ? `${cs.fontFamily.split(',')[0]} ${cs.fontWeight} ${cs.fontSize}` : '' }
}

/**
 * The sign heads in Devanagari (U6 QA: मे वृष मि कर्क सिं कन्या तु वृश्चि ध मक कुं मी set whole names beside cut ones):
 * in the grid and the prastāra, every head is the sign's name in column order (`cols`: sign indices), inside its cell
 * with clear space to the next, and every name, at the Lagna head's 600 too, fits the cell.
 */
async function checkSignHeads(ctx, label, sel, cols) {
  const fit = await ctx.page.evaluate(headFit, [SIGN_HI, sel])
  const want = cols.map((s) => SIGN_HI[s])
  const cell = fit.grid.heads[0]?.cell ?? 0
  const bad = [fit.grid, fit.pr].flatMap((t, k) => t.heads.filter((h, i) => h.t !== want[i] || h.w > h.cell).map((h) => `${k ? 'prastāra' : 'grid'} ${h.t} ${h.w}/${h.cell}`))
  const tooWide = [...fit.full, ...fit.lagna].filter((x) => x.w > cell)
  ctx.check(
    fit.grid.heads.length === 12 && fit.pr.heads.length === 12 && bad.length === 0 && tooWide.length === 0 && fit.grid.minGap > 2 && fit.pr.minGap > 2,
    `Aṣṭakavarga ${label} in Devanagari: the grid's and the prastāra's sign heads are the twelve names in column order (${fit.grid.heads.map((h) => `${h.t}${h.lg ? ' (Lagna)' : ''} ${h.w}`).join(', ')}), each inside its ${cell} px cell, the closest two labels ${fit.grid.minGap} px apart in the grid and ${fit.pr.minGap} px in the prastāra${bad.length ? `; off: ${bad.slice(0, 6).join('; ')}` : ''}; every name in ${fit.face} fits (widest ${Math.max(...fit.full.map((x) => x.w))} px; at the Lagna's 600, ${Math.max(...fit.lagna.map((x) => x.w))} px${tooWide.length ? `; over: ${tooWide.map((x) => `${x.t} ${x.w}`).join(' ')}` : ''})`,
  )
  return fit
}

/**
 * The sign heads in Devanagari by sign (`.h1`, Aries first), then by house (`.h2` under the house number, the Lagna's
 * sign first), and back to signs; `shot` names a shot of the house form (taken after its overflow check).
 */
async function checkSignHeadsBoth(ctx, size, shot) {
  const bySign = await checkSignHeads(ctx, size, '.h1', [...Array(12).keys()])
  const lagna0 = bySign.grid.heads.findIndex((h) => h.lg)
  await ctx.panel().getByRole('radio', { name: 'Houses' }).check()
  await ctx.page.waitForTimeout(150)
  const byHouse = await checkSignHeads(ctx, `${size} by house`, '.h2', Array.from({ length: 12 }, (_, i) => (lagna0 + i) % 12))
  // U6 polish: the sign under the house number is a Devanagari label beside 10 px Latin ones, so it takes the label
  // size, 1.1 × (I8), at least 11 px (it was 10, its conjuncts closing up); the check above fits every name at it.
  const px = Number(/([\d.]+)px$/.exec(byHouse.face)?.[1] ?? 0)
  ctx.check(px >= 11, `Aṣṭakavarga ${size} by house in Devanagari: the sign under each house number is set at ${px} px (${byHouse.face}), at least 11 px (the Latin abbreviations there are 10)`)
  if (shot) {
    await ctx.verifyNoOverflow(`Aṣṭakavarga ${size}, Devanagari by house`)
    await shotSettled(ctx, shot)
  }
  await ctx.panel().getByRole('radio', { name: 'Signs' }).check()
  await ctx.page.waitForTimeout(150)
}

/**
 * A screenshot once the macOS overlay scrollbar has faded. It shows on every scroll, a programmatic one too, and fades
 * about half a second later (measured on this build: visible 300 ms after a scroll, gone by 800 ms); the harness waits
 * 250 ms, so a shot right after a scroll caught the thumb (U6 fix round 3).
 */
async function shotSettled(ctx, name, target) {
  await ctx.page.waitForTimeout(900)
  await ctx.shot(name, target)
}

/**
 * In the page: the foot of the tables column's two lower cards, the Prastāra's and the Piṇḍa's, from its table's last
 * drawn row to the card's bottom edge (the prastāra's sum row is drawn 6 px below its slot and its table's padding takes
 * that back, so the row's own cells are measured, not the table's box); and the Chart form's band, from its last
 * content to the bottom of its content box. The two columns no longer end level (IN-kakshya §1, §11: the tables column
 * beside the Kakṣyā Field card over the Chart form), so every card is its own content's height: a foot beyond the
 * other's, or a band under the Chart form's content, is an empty band (U6 QA f3: 32 px against 12 at 1280).
 */
function columnFeet() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-ashtakavarga')
  const r2 = (v) => Math.round(v * 100) / 100
  const foot = (sel) => {
    const card = root?.querySelector(sel)
    const last = [...(card?.querySelectorAll('table tr') ?? [])].at(-1)
    if (!card || !last) return null
    const drawn = Math.max(...[...last.children].map((c) => c.getBoundingClientRect().bottom))
    return { foot: r2(card.getBoundingClientRect().bottom - drawn) }
  }
  const form = root?.querySelector('.av-form')
  const formBand = () => {
    if (!form) return null
    const cs = getComputedStyle(form)
    const content = form.getBoundingClientRect().bottom - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingBottom)
    const last = Math.max(...[...form.children].filter((c) => c.getClientRects().length > 0).map((c) => c.getBoundingClientRect().bottom + parseFloat(getComputedStyle(c).marginBottom)))
    return r2(content - last)
  }
  return { pr: foot('.av-pr'), pinda: foot('.av-pinda'), form: formBand() }
}

/**
 * No card ends in an empty band (`columnFeet`) at the size and label mode `label` names: the Prastāra's and the Piṇḍa's
 * feet within 3 px of each other, and the Chart form's content reaching its content box's bottom (within 0.5 px).
 */
async function checkColumnFeet(ctx, label) {
  const f = await ctx.page.evaluate(columnFeet)
  ctx.check(
    f.pr && f.pinda && f.form !== null && Math.abs(f.pr.foot - f.pinda.foot) <= 3 && Math.abs(f.form) <= 0.5,
    `${label}: no card ends in an empty band, the Prastāra's foot (last drawn row to card edge) within 3 px of the Piṇḍa's and the Chart form ending at its content (Prastāra ${f.pr?.foot} px, Piṇḍa ${f.pinda?.foot} px; Chart form band ${f.form} px)`,
  )
}

/**
 * In the page: the grid card in the Śodhana state shown. Its height and the tops of the cards under and beside it; the
 * grid table's body rows (the last one's class, height and cells: a reduced table keeps the SAV row's slot, one cell
 * across the row holding its note); the slot's 2 px rule; the note's and the foot line's text, line count and x.
 */
function gridState() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-ashtakavarga')
  if (!root) return null
  const r2 = (v) => Math.round(v * 100) / 100
  const lines = (el) => {
    if (!el) return { n: 0, left: Number.NaN }
    const rg = document.createRange()
    rg.selectNodeContents(el)
    const rects = [...rg.getClientRects()].filter((r) => r.width > 0)
    return { n: new Set(rects.map((r) => Math.round(r.top))).size, left: r2(Math.min(...rects.map((r) => r.left))) }
  }
  const rows = [...root.querySelectorAll('table.avg > tbody > tr')]
  const last = rows.at(-1)
  const slot = last?.querySelector('td.avg-slot') ?? null
  const foot = root.querySelector('.av-main > .av-foot')
  return {
    card: r2(root.querySelector('.av-main').getBoundingClientRect().height),
    // in the view (a click that scrolls the workspace moves no card)
    prTop: r2(root.querySelector('.av-pr').getBoundingClientRect().top - root.getBoundingClientRect().top),
    pindaTop: r2(root.querySelector('.av-pinda').getBoundingClientRect().top - root.getBoundingClientRect().top),
    rows: rows.length,
    last: last?.className ?? '',
    lastH: r2(last?.getBoundingClientRect().height ?? 0),
    lastTop: r2((last?.firstElementChild?.getBoundingClientRect().top ?? 0) - (rows.at(-2)?.getBoundingClientRect().bottom ?? 0)),
    rule: last?.firstElementChild ? getComputedStyle(last.firstElementChild, '::before').height : null,
    slot: slot ? { cells: last.children.length, span: slot.colSpan, text: slot.textContent.replace(/\s+/g, ' ').trim(), ...lines(slot) } : null,
    foot: foot ? { text: foot.textContent.replace(/\s+/g, ' ').trim(), ...lines(foot) } : null,
  }
}

/**
 * The Śodhana states (U6 QA, cohesion round 3): a reduced table had no SAV row, so the grid card stood 28–30 px shorter
 * and the Prastāra took the difference as an empty band (foot 40 px against the Piṇḍa's 12). In Trikoṇa and
 * Ekādhipatya the grid keeps the raw table's card height and the SAV row's slot (its height, offset and rule), the
 * slot holds the note on one line at the foot line's x, the cards below and beside stay put, and the columns end level.
 * `ut`: an unknown-time chart (its foot names what the birth time changes). `shots`: the Trikoṇa state is shot, top and
 * foot, in both themes.
 */
async function checkSodhana(ctx, label, { ut = false, shots = null } = {}) {
  const { page } = ctx
  const sod = ctx.panel().getByRole('radiogroup', { name: 'Śodhana' })
  const raw = await page.evaluate(gridState)
  // W14: the foot says what the marks say; on a record the engine judges whole (`ut === 'whole'`), that any cell or
  // total may change, never that every cell does (updated: it read "The cells and the totals change").
  const wantFoot = ut ? (ut === 'whole' ? 'Any cell or total may change with the birth time. Press a graha for its prastāra.' : 'Dotted cells and totals change with the birth time. Press a graha for its prastāra.') : 'Press a graha for its prastāra.'
  for (const name of ['Trikoṇa', 'Ekādhipatya']) {
    await sod.getByRole('radio', { name, exact: true }).check()
    await page.waitForTimeout(200)
    const r = await page.evaluate(gridState)
    const off = []
    if (!raw || !r) off.push('no view')
    else {
      if (Math.abs(r.card - raw.card) > 0.25) off.push(`grid card ${r.card} px, raw ${raw.card}`)
      if (Math.abs(r.prTop - raw.prTop) > 0.25 || Math.abs(r.pindaTop - raw.pindaTop) > 0.25) off.push(`Prastāra top ${r.prTop} (raw ${raw.prTop}), Piṇḍa top ${r.pindaTop} (raw ${raw.pindaTop})`)
      if (r.rows !== raw.rows || r.rows !== 8 || r.last !== 'sav slot') off.push(`${r.rows} body rows, the last "${r.last}"`)
      if (Math.abs(r.lastH - raw.lastH) > 0.25 || Math.abs(r.lastTop - raw.lastTop) > 0.25 || r.rule !== raw.rule || r.rule !== '2px') off.push(`slot ${r.lastH} px at +${r.lastTop}, rule ${r.rule} (SAV row ${raw.lastH} px at +${raw.lastTop}, rule ${raw.rule})`)
      if (!r.slot || r.slot.cells !== 1 || r.slot.span !== 14 || r.slot.text !== 'Reduced values, so no SAV row and no fixed totals.' || r.slot.n !== 1) off.push(`slot ${JSON.stringify(r.slot)}`)
      if (!r.foot || r.foot.text !== wantFoot || r.foot.n !== 1 || Math.abs((r.slot?.left ?? Number.NaN) - r.foot.left) > 0.5) off.push(`foot ${JSON.stringify(r.foot)}, slot note at x ${r.slot?.left}`)
    }
    ctx.check(
      off.length === 0,
      `${label}, ${name}: the grid keeps its height and the SAV row's slot (its height, offset and 2 px rule) with the note in it on one line at the foot line's x, and nothing below or beside moves (${off.join('; ') || `card ${r.card} px, slot ${r.lastH} px, Prastāra at ${r.prTop}, foot "${r.foot.text}"`})`,
    )
    await checkColumnFeet(ctx, `${label}, ${name}`)
    if (shots && name === 'Trikoṇa') {
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        await shotSettled(ctx, `${shots}-${theme.replace('parchment-', '')}-trikona`)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, el.scrollHeight))
        await shotSettled(ctx, `${shots}-${theme.replace('parchment-', '')}-trikona-foot`)
      }
      await ctx.setTheme('parchment-light')
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    }
  }
  await sod.getByRole('radio', { name: 'Raw', exact: true }).check()
  await page.waitForTimeout(200)
}

/**
 * In the page: the varies marks of the four cards (W14). The grid: per body row its id (the row head's text, "SAV"),
 * whether its head carries the mark, and the signs (sign index, read from the column's position under the column
 * order in force) whose cell is marked; how many totals are marked and whether the Total head is. The prastāra: the
 * contributors whose head is marked (in kakṣyā order, `As` the Lagna), whether the BAV head is, the marked column
 * sums' count and any marked total. The piṇḍas: the marked heads and cells. The chart form: whether its note is
 * marked, its chart's title ("SAV", "BAV Ma") and the signs (index 0–11) of its figures drawn open (`text.av-num.vy`,
 * ChartView `numbersVaries`). Each mark's look (text-3 or the ramp's ink, a 1 px dotted underline), title (the host's) and spoken words;
 * and each head's tag title.
 */
function avMarksRead() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-ashtakavarga')
  if (!root) return null
  const marks = []
  const mark = (el, host, where) => {
    const cs = getComputedStyle(el)
    marks.push({
      where,
      dotted: cs.textDecorationLine.includes('underline') && cs.textDecorationStyle === 'dotted' && cs.textDecorationThickness === '1px',
      title: (host ?? el).getAttribute('title') ?? el.closest('[title]')?.getAttribute('title') ?? '',
      sr: [...el.querySelectorAll(':scope > .sr-text')].map((x) => x.textContent).join(''),
    })
    return true
  }
  const tag = (sel) => root.querySelector(`${sel} .tag.varies`)?.getAttribute('title') ?? null
  const grid = root.querySelector('table.avg')
  const signs = [...(grid?.querySelectorAll('thead th') ?? [])].slice(1, 13).map((th) => th.getAttribute('title') ?? '')
  const rows = [...(grid?.querySelectorAll('tbody tr:not(.slot)') ?? [])].map((tr) => {
    const th = tr.querySelector('th')
    const hv = th.querySelector('.avg-row > .vy')
    const id = (th.querySelector('.avg-row')?.textContent ?? '').replace(/, may change.*$/, '').trim()
    if (hv) mark(hv, th.querySelector('button.avg-row') ?? th, `grid ${id} head`)
    const cells = [...tr.querySelectorAll('td:not(.avg-total)')]
    const at = cells.flatMap((td, i) => (td.classList.contains('vy') && mark(td, td, `grid ${id} cell ${i}`) ? [i] : []))
    const tv = tr.querySelector('td.avg-total .t.vy')
    if (tv) mark(tv, tv, `grid ${id} total`)
    return { id, head: Boolean(hv), at, total: Boolean(tv) }
  })
  const totalHead = grid?.querySelector('thead th.avg-total > .vy')
  if (totalHead) mark(totalHead, totalHead.parentElement, 'grid Total head')
  const pr = root.querySelector('table.pr')
  const contributors = [...(pr?.querySelectorAll('tbody tr:not(.sum)') ?? [])].map((tr) => {
    const v = tr.querySelector('th > .vy')
    if (v) mark(v, tr.querySelector('th'), `prastāra ${tr.querySelector('th').textContent.replace(/, .*$/, '').trim()} head`)
    return Boolean(v)
  })
  // the prastāra's undetermined cells (`td.ud`, ruling C9), per contributor row the columns (signs, in sign order) that
  // carry one, and each one's look: the shared Varies mark (a dotted 1 px rule under a figure space), its title and
  // spoken words, and no point drawn
  const cellsUd = [...(pr?.querySelectorAll('tbody tr:not(.sum)') ?? [])].map((tr) =>
    [...tr.querySelectorAll('td:not(.tot)')].slice(0, 12).flatMap((td, i) => (td.classList.contains('ud') ? [i] : [])),
  )
  const udLook = [...(pr?.querySelectorAll('tbody td.ud') ?? [])].map((td) => {
    const v = td.querySelector(':scope > .vy')
    const cs = v ? getComputedStyle(v) : null
    return {
      dotted: !!cs && cs.textDecorationLine.includes('underline') && cs.textDecorationStyle === 'dotted' && cs.textDecorationThickness === '1px',
      title: td.getAttribute('title') ?? '',
      sr: [...(v?.querySelectorAll(':scope > .sr-text') ?? [])].map((x) => x.textContent).join(''),
      point: !!td.querySelector('svg') || /\S/.test([...(v?.childNodes ?? [])].filter((x) => x.nodeType === 3).map((x) => x.textContent).join('')),
    }
  })
  const sum = pr?.querySelector('tr.sum')
  const sumHead = sum?.querySelector('th > .vy')
  if (sumHead) mark(sumHead, sum.querySelector('th'), 'prastāra BAV head')
  const sumCells = [...(sum?.querySelectorAll('td.vy') ?? [])].filter((td) => mark(td, td, 'prastāra sum')).length
  const prTotals = pr?.querySelectorAll('td.tot .vy, td.tot.vy').length ?? 0
  const pinda = root.querySelector('.av-pinda table')
  const pindaHeads = [...(pinda?.querySelectorAll('thead th') ?? [])].flatMap((th) => {
    const v = th.querySelector(':scope > .vy')
    return v && mark(v, th, `piṇḍa ${th.textContent.replace(/, may change.*$/, '').trim()} head`) ? [th.textContent.replace(/, may change.*$/, '').trim()] : []
  })
  const pindaCells = [...(pinda?.querySelectorAll('tbody td.vy') ?? [])].filter((td) => mark(td, td, 'piṇḍa cell')).length
  const note = root.querySelector('.av-form > .av-sub > .h-note > .vy')
  if (note) mark(note, note.parentElement, 'chart form note')
  const formSvg = root.querySelector('.av-form svg.chart-svg')
  const formNums = [...(formSvg?.querySelectorAll('g.av-numbers text.av-num') ?? [])]
  const form = {
    title: formSvg?.querySelector(':scope > title')?.textContent ?? '',
    n: formNums.length,
    open: formNums.filter((t) => t.classList.contains('vy')).map((t) => Number(t.getAttribute('data-sign')) - 1).sort((a, b) => a - b),
  }
  return {
    signs,
    rows,
    totalHead: Boolean(totalHead),
    contributors,
    cellsUd,
    udLook,
    sumHead: Boolean(sumHead),
    sumCells,
    prTotals,
    pindaHeads,
    pindaCells,
    note: Boolean(note),
    form,
    tags: { grid: tag('.av-main > .av-head'), form: tag('.av-form > .av-sub'), pr: tag('.av-pr > .av-sub'), pinda: tag('.av-pinda > .av-sub') },
    marks,
  }
}

/**
 * The four cards' marks (`avMarksRead`) against the engine's keys (W14), the grid in sign order and raw. Judged whole
 * (the record's key `ashtakavarga` and none of its values'): the grid's eight row heads, the prastāra's eight
 * contributor heads and its BAV head, the three piṇḍa heads and the chart form's note carry the mark, each dotted, its
 * title "… may change within the birth day: the engine judges the aṣṭakavarga for the day as a whole …" and its
 * spoken words ", may change with the birth time"; no value, no total and no Total head does; each card's tag says so,
 * the grid's and the prastāra's that their totals do not change. Per value: exactly the cells, rows and piṇḍas whose
 * own keys are listed, in the unknown-time title and words, no head; the chart form's figures open exactly where the
 * grid marks the row it draws (SAV, or the graha's raw row), its note plain; a card's tag only over its marks.
 */
/** A row head's graha short form, in the Latin and the Devanagari labels, to its id. */
const GRAHA_ID = { Su: 'Su', Mo: 'Mo', Ma: 'Ma', Me: 'Me', Ju: 'Ju', Ve: 'Ve', Sa: 'Sa', सू: 'Su', चं: 'Mo', मं: 'Ma', बु: 'Me', गु: 'Ju', शु: 'Ve', श: 'Sa' }

function avMarkOffences(m, keys, prGraha) {
  if (!m) return ['no view']
  const out = []
  const items = [...keys].filter((k) => k.startsWith('ashtakavarga.'))
  const whole = keys.has('ashtakavarga') && items.length === 0
  const WHOLE = /may change within the birth day: the engine judges the aṣṭakavarga for the day as a whole, not (\S+) by \1\.$/
  const UNKNOWN = 'The birth time is unknown: this is the working chart’s value, and it changes with the birth time.'
  for (const x of m.marks) {
    if (!x.dotted) out.push(`${x.where}: not dotted`)
    if (whole ? !(WHOLE.test(x.title) && x.sr === ', may change with the birth time') : !(x.title.includes(UNKNOWN) && x.sr === ', varies with birth time')) out.push(`${x.where}: title "${x.title}", spoken "${x.sr}"`)
  }
  if (m.rows.length !== 8) out.push(`${m.rows.length} grid rows`)
  for (const r of m.rows) {
    const want = whole ? [] : Array.from({ length: 12 }, (_, s) => s).filter((s) => keys.has(r.id === 'SAV' ? `ashtakavarga.sav.${s}` : `ashtakavarga.bav.${GRAHA_ID[r.id] ?? r.id}.${s}`))
    if (r.head !== whole) out.push(`grid ${r.id} head ${r.head ? 'marked' : 'plain'}`)
    if (JSON.stringify(r.at) !== JSON.stringify(want)) out.push(`grid ${r.id} cells marked at [${r.at.join(' ')}] for [${want.join(' ')}]`)
    if (r.total) out.push(`grid ${r.id}: a raw total marked`)
  }
  if (m.totalHead) out.push('the raw Total head marked')
  const KAKSHYA = ['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo', 'As']
  // a contributor's row by its one key (INSTRUMENTS-PORT AV6): the row reads only its own sign, in every prastāra alike
  const wantRows = KAKSHYA.map((c) => whole || keys.has(`ashtakavarga.prastara.${c}`))
  if (JSON.stringify(m.contributors) !== JSON.stringify(wantRows)) out.push(`prastāra of ${prGraha}: heads marked ${KAKSHYA.filter((_, i) => m.contributors[i]).join(' ') || 'none'} for ${KAKSHYA.filter((_, i) => wantRows[i]).join(' ') || 'none'}`)
  // each cell by its own key (ruling C9, `ashtakavarga.prastara.<P>.<C>.<s>`: listed exactly where that point differs
  // over the day): undetermined there and nowhere else; a record judged whole marks the heads, no value (W14)
  KAKSHYA.forEach((c, i) => {
    const want = whole ? [] : Array.from({ length: 12 }, (_, s) => s).filter((s) => keys.has(`ashtakavarga.prastara.${prGraha}.${c}.${s}`))
    if (JSON.stringify(m.cellsUd[i] ?? []) !== JSON.stringify(want)) out.push(`prastāra of ${prGraha}, ${c}: cells undetermined at [${(m.cellsUd[i] ?? []).join(' ')}] for the engine's [${want.join(' ')}]`)
  })
  const UNDETERMINED = 'The birth time is unknown: this holds at some times of that day and not at others.'
  for (const [k, x] of m.udLook.entries()) if (!x.dotted || x.title !== UNDETERMINED || x.sr !== 'undetermined, varies with birth time' || x.point) out.push(`prastāra undetermined cell ${k}: dotted ${x.dotted}, title "${x.title}", spoken "${x.sr}", a point drawn ${x.point}`)
  if (m.sumHead !== whole) out.push(`prastāra BAV head ${m.sumHead ? 'marked' : 'plain'}`)
  const wantSums = whole ? 0 : Array.from({ length: 12 }, (_, s) => s).filter((s) => keys.has(`ashtakavarga.bav.${prGraha}.${s}`)).length
  if (m.sumCells !== wantSums) out.push(`prastāra: ${m.sumCells} column sums marked for ${wantSums}`)
  if (m.prTotals) out.push(`prastāra: ${m.prTotals} totals marked`)
  const wantPindaHeads = whole ? ['Rāśi piṇḍa', 'Graha piṇḍa', 'Śodhya piṇḍa'] : []
  if (JSON.stringify(m.pindaHeads) !== JSON.stringify(wantPindaHeads)) out.push(`piṇḍa heads marked [${m.pindaHeads.join(', ')}]`)
  const wantPinda = whole ? 0 : items.filter((k) => k.startsWith('ashtakavarga.pinda.')).length
  if (m.pindaCells !== wantPinda) out.push(`piṇḍa: ${m.pindaCells} cells marked for ${wantPinda}`)
  // The chart form draws the grid's SAV row or one graha's raw row (ChartView `numbersVaries`): its figures are open
  // exactly where the engine lists that row's cells, so exactly where the grid beside it marks them (QA w2r final 611:
  // every figure was drawn plain beside the grid's dotted SAV cells). Its note names the numbers and never changes: it
  // is marked only as the head of a record judged whole, as the grid's row heads are.
  const fm = /^(SAV|BAV (\w\w))/.exec(m.form.title)
  const formId = fm ? (fm[1] === 'SAV' ? 'SAV' : fm[2]) : null
  const formRow = m.rows.find((r) => (r.id === 'SAV' ? 'SAV' : (GRAHA_ID[r.id] ?? r.id)) === formId) ?? null
  const formWant = whole || !fm ? [] : Array.from({ length: 12 }, (_, s) => s).filter((s) => keys.has(formId === 'SAV' ? `ashtakavarga.sav.${s}` : `ashtakavarga.bav.${formId}.${s}`))
  if (!fm || m.form.n !== 12) out.push(`chart form "${m.form.title}" with ${m.form.n} figures`)
  else if (!formRow) out.push(`chart form ${fm[0]}: no grid row ${formId}`)
  else if (JSON.stringify(m.form.open) !== JSON.stringify(formRow.at) || JSON.stringify(m.form.open) !== JSON.stringify(formWant))
    out.push(`chart form ${fm[0]}: figures open at [${m.form.open.join(' ')}], the grid's ${formRow.id} cells marked at [${formRow.at.join(' ')}], the engine's keys at [${formWant.join(' ')}]`)
  if (m.note !== whole) out.push(`chart form note ${m.note ? 'marked' : 'plain'}`)
  // each tag only over its card's marks, saying what they mean
  const marked = {
    grid: m.rows.some((r) => r.head || r.at.length || r.total),
    form: m.note || m.form.open.length > 0,
    pr: m.contributors.some(Boolean) || m.cellsUd.some((r) => r.length > 0) || m.sumHead || m.sumCells > 0,
    pinda: m.pindaHeads.length > 0 || m.pindaCells > 0,
  }
  // over values marked one by one, the one sentence of the Jaimini, Strength and Aṣṭakavarga card heads (jaiminiView
  // `VARIES_MARKED`, W17), the chart form's too: its figures carry the dotted rule (updated: while the chart drew them
  // plain, its tag said "the chart cannot mark them, so its note is marked")
  const MARKED = 'The birth time is unknown. Values with a dotted underline are the working chart’s, and they change with the birth time; the others hold all day.'
  for (const [k, t] of Object.entries(m.tags)) {
    if ((t !== null) !== marked[k]) out.push(`${k}: tag ${t === null ? 'absent' : 'shown'} over ${marked[k] ? 'marked' : 'no marked'} values`)
    else if (t !== null && !(whole ? /the engine judges the aṣṭakavarga for the day as a whole, so it cannot say which values do\./.test(t) : t === MARKED)) out.push(`${k}: tag "${t}"`)
  }
  if (whole && !/The totals are the tables’ own and do not change\.$/.test(m.tags.grid ?? '')) out.push(`grid tag "${m.tags.grid}" does not say the totals hold`)
  if (whole && !/The totals count the table’s points and do not change\.$/.test(m.tags.pr ?? '')) out.push(`prastāra tag "${m.tags.pr}" does not say the totals hold`)
  return out
}

/**
 * W14 and W18 on the unknown-time chart: the marks follow the engine's keys (`avMarkOffences`), and each head mark's
 * dotted rule is drawn whole and clear of the letters (lib/varies.mjs; in Devanagari the matras), inside its cell.
 */
async function checkAvMarks(ctx, label, keys) {
  const { page } = ctx
  const prGraha = await page.evaluate(() => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    return panel?.querySelector('.view-ashtakavarga .avg-row[aria-current="true"]')?.closest('tr')?.querySelector('th')?.textContent.replace(/, may change.*$/, '').trim() ?? null
  })
  const m = await page.evaluate(avMarksRead)
  const off = avMarkOffences(m, keys, GRAHA_ID[prGraha] ?? prGraha)
  ctx.check(
    off.length === 0,
    `${label}, unknown birth time: the Aṣṭakavarga's marks follow the engine's keys (${[...keys].filter((k) => k.startsWith('ashtakavarga')).join(' ')}): grid heads ${m?.rows.filter((r) => r.head).length}/8, cells ${m?.rows.reduce((a, r) => a + r.at.length, 0)}, totals ${m?.rows.filter((r) => r.total).length}; prastāra heads ${m?.contributors.filter(Boolean).length}/8 + BAV ${m?.sumHead}, cells undetermined ${m?.cellsUd.map((r) => r.length).join('/')} (per contributor, C9); piṇḍa heads ${m?.pindaHeads.length}/3; chart form ${m?.form.title}: ${m?.form.open.length}/${m?.form.n} figures open (the grid's row: ${m?.rows.find((r) => (r.id === 'SAV' ? 'SAV' : `BAV ${GRAHA_ID[r.id] ?? r.id}`) === m?.form.title)?.at.length} cells marked), note ${m?.note ? 'marked' : 'plain'}; tags ${Object.values(m?.tags ?? {}).filter((t) => t !== null).length}/4${off.length ? `; ${off.slice(0, 5).join('; ')}` : ''}`,
  )
  // the rules as drawn: each marked head in view
  const n = await page.evaluate(() => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
    const root = panel?.querySelector('.view-ashtakavarga')
    for (const el of document.querySelectorAll('[data-e2e-mark]')) el.removeAttribute('data-e2e-mark')
    let k = 0
    for (const el of root?.querySelectorAll('.avg-row > .vy, table.pr tbody th > .vy, .av-pinda thead th > .vy, .av-sub > .h-note > .vy, td.vy') ?? []) el.setAttribute('data-e2e-mark', String(k++))
    return k
  })
  const bad = []
  const said = []
  try {
    for (let i = 0; i < n; i++) {
      await page.locator(`[data-e2e-mark="${i}"]`).evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(30)
      const [b] = await page.evaluate(varyMarks, { marks: `[data-e2e-mark="${i}"]`, line: 'th, td, .h-note' })
      if (!b) continue
      const r = await readRule(page, b)
      said.push(ruleSaid(b, r))
      const f = ruleFaults(b, r)
      if (f.length) bad.push(`${ruleSaid(b, r)}: ${f.join(', ')}`)
    }
  } finally {
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('[data-e2e-mark]')) el.removeAttribute('data-e2e-mark')
      document.querySelector('.workspace')?.scrollTo(0, 0)
    })
  }
  ctx.check(n > 0 && bad.length === 0, `${label}, unknown birth time: each of the ${n} marks draws its dotted rule whole and clear of its letters (${bad.slice(0, 4).join('; ') || said.slice(0, 3).join('; ')})`)
}

/**
 * In the page, on an unknown-time chart: the four card heads (`.av-head` of the grid, `.av-sub` of the chart form, the
 * prastāra and the piṇḍas): each head's height, its tag, its title's and the Bands switch's baselines, and its second
 * line (the fact line's first fact, the note): baseline, top, height and x against the title's; and the tops of the two
 * control rows. Baselines and control rows are read from the top of their own card (`.panel`): the grid's card and the
 * chart form's no longer share a top (IN-kakshya §1: the chart form stands under the Kakṣyā Field card).
 */
function utHeads() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-ashtakavarga')
  if (!root) return null
  const r2 = (v) => Math.round(v * 100) / 100
  const base = (host) => {
    if (!host) return null
    const m = document.createElement('span')
    m.style.cssText = 'display:inline-block;width:0;height:0'
    host.appendChild(m)
    const b = m.getBoundingClientRect().bottom - host.closest('.panel').getBoundingClientRect().top
    m.remove()
    return r2(b)
  }
  const heads = {}
  for (const [k, sel, two] of [
    ['av', '.av-main > .av-head', '.factline .f'],
    ['form', '.av-form > .av-sub', '.h-note'],
    ['pr', '.av-pr > .av-sub', '.h-note'],
    ['pinda', '.av-pinda > .av-sub', '.h-note'],
  ]) {
    const h = root.querySelector(sel)
    const t = h?.querySelector('h2, h3')
    const tag = h?.querySelector(':scope > .tag.varies')
    const l2 = h?.querySelector(two)
    if (!h || !t || !l2) continue
    heads[k] = {
      h: r2(h.getBoundingClientRect().height),
      title: base(t),
      titleLeft: r2(t.getBoundingClientRect().left),
      tag: tag ? { text: tag.textContent.trim(), top: r2(tag.getBoundingClientRect().top), bottom: r2(tag.getBoundingClientRect().bottom) } : null,
      toggle: base(h.querySelector(':scope > .av-toggle')),
      two: { base: base(l2), top: r2(l2.getBoundingClientRect().top), h: r2(l2.getBoundingClientRect().height), left: r2((l2.closest('.factline') ?? l2).getBoundingClientRect().left) },
    }
  }
  const top = (sel) => {
    const el = root.querySelector(sel)
    return el ? r2(el.getBoundingClientRect().top - el.closest('.panel').getBoundingClientRect().top) : Number.NaN
  }
  return { heads, ctl: { main: top('.av-main > .av-ctl'), form: top('.av-form > .av-ctl') }, tags: root.querySelectorAll('.tag.varies').length }
}

/**
 * The heads of an unknown-time chart (U6 QA, cohesion round 3): set on one line, the "varies with birth time" tag
 * wrapped the Aṣṭakavarga head alone (40 px against 24), so the grid's controls stood 16 px below the chart form's and
 * the Piṇḍa took an empty band; at 1280 the Piṇḍa head wrapped too. Every head is now two lines by design: the title,
 * its tag and the Bands switch on the first; the facts or the note on the second, at the title's x. Checked: four tags,
 * each on its head's first line; the two lead heads one height and the two lower heads one height (whole pixels); the
 * first lines at one depth in their cards (both titles and the switch), the two lead heads' second lines at one depth,
 * each second line one line; the two control rows at one depth in their cards; and no card ending in an empty band.
 */
async function checkUtHeads(ctx, label) {
  const u = await ctx.page.evaluate(utHeads)
  const h = u?.heads ?? {}
  const off = []
  const whole = (v) => Math.abs(v - Math.round(v)) < 0.01
  if (!u || u.tags !== 4 || Object.keys(h).length !== 4) off.push(`${u?.tags} tags, ${Object.keys(h).length} heads`)
  else {
    for (const [k, x] of Object.entries(h)) {
      if (x.tag?.text !== 'varies with birth time' || x.tag.bottom > x.two.top + 0.01) off.push(`${k}: tag ${JSON.stringify(x.tag)} against its second line at ${x.two.top}`)
      if (Math.abs(x.two.left - x.titleLeft) > 0.5) off.push(`${k}: second line at x ${x.two.left}, title at ${x.titleLeft}`)
      if (x.two.h > 14.01) off.push(`${k}: second line ${x.two.h} px (wrapped)`)
      if (!whole(x.h)) off.push(`${k}: head ${x.h} px`)
    }
    if (Math.abs(h.av.h - h.form.h) > 0.01 || Math.abs(h.pr.h - h.pinda.h) > 0.01) off.push(`heads ${h.av.h} / ${h.form.h}, ${h.pr.h} / ${h.pinda.h}`)
    if ([h.av.title, h.form.toggle].some((b) => Math.abs(b - h.form.title) > 0.5)) off.push(`first-line baselines in their cards: Aṣṭakavarga ${h.av.title}, Chart form ${h.form.title}, Bands ${h.form.toggle}`)
    if (Math.abs(h.av.two.base - h.form.two.base) > 0.05) off.push(`second-line baselines in their cards ${h.av.two.base} / ${h.form.two.base}`)
    if (Math.abs(u.ctl.main - u.ctl.form) > 0.25) off.push(`control rows at ${u.ctl.main} / ${u.ctl.form} in their cards`)
  }
  ctx.check(
    off.length === 0,
    `${label}, unknown birth time: every head two lines (title and tag, then facts or note at the title's x), the paired heads one height and their lines at one depth in their cards, the control rows at one depth in their cards (${off.join('; ') || `heads ${h.av.h} / ${h.form.h} and ${h.pr.h} / ${h.pinda.h} px, second lines at ${h.av.two.base} / ${h.form.two.base}, controls at ${u.ctl.main} / ${u.ctl.form}`})`,
  )
  await checkColumnFeet(ctx, `${label}, unknown birth time`)
}

/**
 * In the page: ctx.verifyNoClipping's measure (harness collectClipped: fields, selects, one-line texts cut to an
 * ellipsis) over the whole window except the toolbar's tab strip. The unknown-time step opens a third chart tab, and at
 * 1280 the strip shortens the three names with an ellipsis by its own design (U1; library.mjs homeClipped excludes it
 * the same way), so the page-wide check cannot speak for this view there. The names it shortened are returned apart.
 */
function clippedButTabs() {
  const out = []
  const tabsCut = []
  let n = 0
  const strip = document.querySelector('[role="tablist"][aria-label="Open charts"]')
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
  const name = (el) => `<${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : ''}>`
  for (const el of document.querySelectorAll('input, textarea')) {
    if (!shown(el) || ['checkbox', 'radio', 'hidden', 'range', 'color', 'file'].includes(el.type)) continue
    n += 1
    if (el.scrollWidth > el.clientWidth + 1) out.push(`${name(el)} "${el.value}" ${el.scrollWidth}>${el.clientWidth}`)
  }
  for (const el of document.querySelectorAll('select')) {
    const opt = el.selectedOptions[0]
    if (!shown(el) || !opt) continue
    n += 1
    const cs = getComputedStyle(el)
    const span = document.createElement('span')
    span.textContent = opt.textContent
    for (const p of ['fontFamily', 'fontSize', 'fontWeight', 'fontVariantNumeric', 'letterSpacing']) span.style[p] = cs[p]
    span.style.position = 'absolute'
    span.style.visibility = 'hidden'
    span.style.whiteSpace = 'pre'
    document.body.appendChild(span)
    const w = span.getBoundingClientRect().width
    span.remove()
    const avail = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (cs.appearance === 'none' ? 0 : 16)
    if (w > avail + 1) out.push(`${name(el)} "${opt.textContent}" ${w.toFixed(0)}>${avail.toFixed(0)}`)
  }
  for (const el of document.body.querySelectorAll('*')) {
    if (getComputedStyle(el).textOverflow !== 'ellipsis' || !shown(el)) continue
    const cut = el.scrollWidth > el.clientWidth + 1
    const text = `"${(el.textContent ?? '').trim().slice(0, 60)}"`
    if (strip?.contains(el)) {
      if (cut) tabsCut.push(text)
      continue
    }
    n += 1
    if (cut) out.push(`${name(el)} cut to an ellipsis: ${text}`)
  }
  return { n, out, tabsCut }
}

/**
 * Settings → Prastāra marks (display.av.pointGlyph) by the option's value ('digit' | 'rekha-bindu'), then back to the
 * Aṣṭakavarga view.
 */
async function setPointGlyph(ctx, value) {
  const { page } = ctx
  await ctx.openSettings()
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  await find.fill('Prastāra marks')
  const row = page.locator('.view-settings .st-results .st-row[data-key="display.av.pointGlyph"]')
  await row.waitFor()
  await row.locator('select').selectOption(value)
  await page.waitForTimeout(200)
  await find.fill('')
  await ctx.toWorkspace()
  await ctx.openTab('Aṣṭakavarga')
  await ctx.panel().locator('.view-ashtakavarga').waitFor()
}

/**
 * In the page: the prastāra's head (its height, the Piṇḍa head's, its title's text), the note's height and line count,
 * and the marks its key draws.
 */
function prastaraHead() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-ashtakavarga')
  const h = root?.querySelector('.av-pr > .av-sub')
  const note = h?.querySelector('.h-note')
  if (!h || !note) return null
  // the lines its visible text takes (the marks are images: their boxes stand apart from the text's)
  const tops = new Set()
  const w = document.createTreeWalker(note, NodeFilter.SHOW_TEXT)
  for (let t = w.nextNode(); t; t = w.nextNode()) {
    if (!t.textContent.trim() || t.parentElement?.closest('.visually-hidden')) continue
    const rg = document.createRange()
    rg.selectNodeContents(t)
    for (const r of rg.getClientRects()) if (r.width > 0) tops.add(Math.round(r.top))
  }
  const r2 = (v) => Math.round(v * 100) / 100
  return {
    h: r2(h.getBoundingClientRect().height),
    pinda: r2(root.querySelector('.av-pinda > .av-sub').getBoundingClientRect().height),
    who: h.querySelector('.who')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
    note: { h: r2(note.getBoundingClientRect().height), lines: tops.size },
    marks: [...note.querySelectorAll('.pkey svg.pmark')].map((m) => (m.querySelector('.rekha') ? 'rekha' : m.querySelector('.bindu') ? 'bindu' : '?')),
  }
}

/** In the page: the title `sel`'s offset from the top-left corner of its card (`.panel`) in the visible tab. */
function inCard(sel) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const h = panel?.querySelector(sel)
  const c = h?.closest('.panel')
  if (!h || !c) return null
  const r2 = (v) => Math.round(v * 100) / 100
  return { dx: r2(h.getBoundingClientRect().left - c.getBoundingClientRect().left), dy: r2(h.getBoundingClientRect().top - c.getBoundingClientRect().top) }
}

/** The lead title `sel` as `leadTitle` reads it, with its place in its card (`inCard`). */
async function leadOf(page, sel) {
  const t = await page.evaluate(leadTitle, sel)
  return t && { ...t, card: await page.evaluate(inCard, sel) }
}

/**
 * The lead titles `a` and `b` (`leadOf`) read alike and stand alike: `sameLead` but for the x in the workspace, which
 * the Kakṣyā Field card ahead of the tables column moves (IN-kakshya §1), with the title's place in its card in its
 * stead, to 0.05 px.
 */
function sameLeadInCard(a, b) {
  return Boolean(a && b && a.card && b.card && sameLead({ ...a, x: b.x }, b) && Math.abs(a.card.dx - b.card.dx) < 0.05 && Math.abs(a.card.dy - b.card.dy) < 0.05)
}

/**
 * At the window size `w` now set (cohesion QA): the Aṣṭakavarga lead reads and stands as the Daśā lanes title read on
 * the Daśā tab at the same size (`sameLeadInCard`), then back to the Aṣṭakavarga.
 */
async function checkLeadAtSize(ctx, w) {
  const { page } = ctx
  const lead = await leadOf(page, '.view-ashtakavarga .av-head h2')
  await ctx.openTab('Daśās')
  await ctx.panel().locator('.view-dashas .dx-head h2').waitFor()
  const dx = await leadOf(page, '.view-dashas .dx-head h2')
  await ctx.openTab('Aṣṭakavarga')
  await ctx.panel().locator('.view-ashtakavarga .av-head').waitFor()
  ctx.check(
    sameLeadInCard(lead, dx),
    `Aṣṭakavarga ${w}: the lead title stands at the Daśā lanes title's y and baseline, as far into its card, and reads as it (Aṣṭakavarga: ${lead?.box}, ${lead?.name}, baseline ${lead?.base}, at y ${lead?.y}, ${lead?.card?.dx} / ${lead?.card?.dy} in its card; Daśā: ${dx?.box}, ${dx?.name}, baseline ${dx?.base}, at y ${dx?.y}, ${dx?.card?.dx} / ${dx?.card?.dy} in its card)`,
  )
}

/**
 * In the page: the baselines of the two card titles, the Chart form note and the Bands switch (a zero-size inline
 * block's bottom is its line's baseline; inside the switch it is a flex item aligned on the label's baseline), the tops
 * of their two cards, and the tops of the cards and titles under the grid and the chart form, in the view (a click that
 * scrolls the workspace moves nothing).
 */
function headFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-ashtakavarga')
  if (!root) return null
  const base = (host) => {
    if (!host) return null
    const m = document.createElement('span')
    m.style.cssText = 'display:inline-block;width:0;height:0'
    host.appendChild(m)
    const b = m.getBoundingClientRect().bottom
    m.remove()
    return Math.round(b * 100) / 100
  }
  const top = (sel) => Math.round(((root.querySelector(sel)?.getBoundingClientRect().top ?? Number.NaN) - root.getBoundingClientRect().top) * 100) / 100
  const at = (sel) => Math.round((root.querySelector(sel)?.getBoundingClientRect().top ?? Number.NaN) * 100) / 100
  return {
    title: base(root.querySelector('.av-form > .av-sub h3')),
    main: base(root.querySelector('.av-head h2')),
    formTop: at('.av-form'),
    mainTop: at('.av-main'),
    note: base(root.querySelector('.av-form > .av-sub > .h-note')),
    toggle: base(root.querySelector('.av-form > .av-sub > .av-toggle')),
    below: { prastara: top('.av-pr'), prTitle: top('.av-pr h3'), pinda: top('.av-pinda'), pindaTitle: top('.av-pinda h3') },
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

/** In the page: the distinct right edges (0.5 px) of the elements a selector finds in the visible tab. */
function rightEdges(sel) {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const xs = [...(panel?.querySelectorAll(sel) ?? [])].map((e) => Math.round(e.getBoundingClientRect().right * 2) / 2)
  return { n: xs.length, edges: [...new Set(xs)] }
}

/**
 * In the page: every card title of the view whose text (the Devanagari gloss and tags aside) is set in more than one
 * face (`mixed`), and every title not in the UI face (Inter) at 500 (`off`): one rule for every screen's panel titles,
 * the display face being for identity only (chart names, sheet titles, dates). An instrument card's title is the kit's,
 * 600 (IK §11; IN-kakshya §1), its Devanagari gloss `.inst-deva`.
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
 * ChartView's), leaving out source citations, which keep Latin digits across the app (SCOPE C23): "BPHS 69", and the
 * kakṣyā order's "Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31" in the field's rule line, whose text's name is its own
 * tagged run, so a text is read with the one before it; and how many texts carry Devanagari digits.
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
    // a citation's digits, with the text before this one (the cited work's name, its own run), left out
    const before = n.previousSibling?.textContent ?? ''
    const both = before + (n.textContent ?? '')
    const cited = new Array(both.length).fill(false)
    for (const m of both.matchAll(/\b(?:BPHS|Phaladīpikā|Sūrya Siddhānta) \d+(?:\.\d+)?(?:[–-]\d+)?/g)) for (let i = m.index; i < m.index + m[0].length; i++) cited[i] = true
    const own = Array.from({ length: both.length }, (_, i) => (i >= before.length && !cited[i] ? both[i] : '')).join('')
    const rest = own.replace(/\bD\d{1,2}\b/g, '')
    if (/[0-9]/.test(rest)) latin.add(t.slice(0, 48))
  }
  return { deva, latin: [...latin] }
}

/**
 * In the page: the sign columns of the grid (`.avg`) and the prastāra (`.pr`), each table's least column width (SCOPE
 * I1: AvGrid columns ≥ 28 px at 1280 and 1440), every figure whose text runs out of its cell (a Range over the cell's
 * text, against the cell's box), and the `--font-ui` / `--font-display` stacks at the view's root against the
 * document's: the view sets none of its own, so its Devanagari digits are base.css's app-wide faces (one scale, 117 %;
 * a view face at 115 % drew them 2 % smaller than the status bar's, test/ui/tokens.test.ts).
 */
function gridFit() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-ashtakavarga')
  if (!root) return null
  const r2 = (v) => Math.round(v * 100) / 100
  const tables = [...root.querySelectorAll('table.avg, table.pr')].map((t) => {
    // The sign columns: every column head but the corner (the first) and the totals' (`.avg-total`, `.tot`).
    const heads = [...t.querySelectorAll('thead tr:first-child > th[scope="col"]')].filter((th) => th !== th.parentElement.firstElementChild && !th.matches('.avg-total, .tot') && th.getClientRects().length)
    const out = []
    for (const cell of t.querySelectorAll('tbody td')) {
      const text = (cell.textContent ?? '').trim()
      if (!/[0-9\u0966-\u096F]/.test(text) || cell.classList.contains('avg-slot')) continue
      const range = document.createRange()
      range.selectNodeContents(cell)
      const ink = range.getBoundingClientRect()
      const box = cell.getBoundingClientRect()
      if (ink.width && (ink.left < box.left - 0.5 || ink.right > box.right + 0.5)) out.push(`${text} ${r2(ink.left - box.left)}…${r2(box.right - ink.right)}`)
    }
    return { cls: t.classList.contains('avg') ? 'grid' : 'prastāra', cols: heads.length, min: heads.length ? r2(Math.min(...heads.map((th) => th.getBoundingClientRect().width))) : null, out }
  })
  const stack = (el) => ['--font-ui', '--font-display'].map((v) => getComputedStyle(el).getPropertyValue(v).trim()).join(' | ')
  return { tables, view: stack(root), doc: stack(document.documentElement) }
}

/**
 * In the page: the grid's SAV row against the chart form, sign by sign: each cell's band class and fills, the chart's
 * band polygon in the same sign and its computed fill, the knockout contrast of each figure, and the two legends.
 */
function bandFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const root = panel?.querySelector('.view-ashtakavarga')
  const grid = root?.querySelector('table.avg')
  const fig = root?.querySelector('figure.chart[data-chart-id="av-form"]')
  if (!grid || !fig) return null
  const rgb = (c) => (c.match(/[\d.]+/g) ?? []).slice(0, 4).map(Number)
  const opaque = (c) => c && c !== 'none' && !(rgb(c).length === 4 && rgb(c)[3] === 0)
  const lum = ([r, g, b]) => {
    const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const ratio = (a, b) => {
    const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
  }
  const surface = getComputedStyle(root.querySelector('.av-main')).backgroundColor
  const sav = grid.querySelector('tbody tr.sav')
  const cells = [...(sav?.querySelectorAll('td:not(.avg-total)') ?? [])].map((td, i) => {
    const cs = getComputedStyle(td)
    const kv = td.querySelector('.kv')
    const kcs = kv ? getComputedStyle(kv) : null
    const behind = kcs && opaque(kcs.backgroundColor) ? kcs.backgroundColor : opaque(cs.backgroundColor) ? cs.backgroundColor : surface
    const hv = fig.querySelector(`polygon.hv[data-sign="${i + 1}"]`)
    const fb = hv?.parentElement?.querySelector('polygon.fill-band')
    return {
      v: Number(td.textContent.trim()),
      corners: cs.borderTopWidth === '0px' && cs.borderTopLeftRadius === cs.borderBottomLeftRadius && cs.borderTopRightRadius === cs.borderBottomRightRadius && cs.borderTopLeftRadius !== '0px',
      cls: [...td.classList].find((c) => /^(b[ABC]|pl|k\d)$/.test(c)) ?? '',
      bg: cs.backgroundColor,
      img: cs.backgroundImage,
      chartBand: fb ? ([...fb.classList].find((c) => /^fill-band-[ABC]$/.test(c)) ?? '').slice(-1) : '',
      chartFill: fb ? getComputedStyle(fb).fill : '',
      contrast: Math.round(ratio(kcs?.color ?? cs.color, behind) * 100) / 100,
      // the knockout's sides against the cell's: a B or C band runs across the cell (0 / 1 px in)
      ko: kv ? [kv.getBoundingClientRect().left - td.getBoundingClientRect().left, td.getBoundingClientRect().right - kv.getBoundingClientRect().right].map((x) => Math.round(x * 100) / 100) : null,
    }
  })
  const legend = (sel) => [...root.querySelectorAll(`${sel} > .av-legend li`)].map((li) => li.textContent.trim())
  // Each legend keeps to one line (the foot line's height), and every item's tooltip carries the full BPHS wording.
  const lines = [...root.querySelectorAll('.av-legend')].map((ul) => Math.round(ul.getBoundingClientRect().height / parseFloat(getComputedStyle(ul).lineHeight)))
  const tips = [...root.querySelectorAll('.av-legend li')].every((li) => li.title === li.textContent.trim())
  return { cells, gridLegend: legend('.av-main'), formLegend: legend('.av-form'), lines, tips, foot: root.querySelector('.av-main > .av-foot')?.textContent.trim() ?? null }
}

/** The engine's aṣṭakavarga for the e2e chart under the settings in force (the same request new-chart makes). */
async function engineAv(page) {
  return page.evaluate(async () => {
    const api = window.jyotish
    const s = await api.getSettings()
    const places = await api.searchPlaces({ query: 'Chennai', limit: 5 })
    const place = places.value.find((p) => p.name === 'Chennai')
    const r = await api.computeChart({ input: { name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place, timeMode: 'zone' }, settings: s.value.calc })
    if (!r.ok) throw new Error(r.error.message)
    return { av: r.value.ashtakavarga, lagna: r.value.lagna.sign }
  })
}

/** In the page: each grid row's cells as drawn, in column order (the total column and a cell's hidden words left out). */
function gridCells() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const grid = panel?.querySelector('.view-ashtakavarga table.avg')
  if (!grid) return null
  return [...grid.querySelectorAll('tbody tr:not(.slot)')].map((tr) =>
    [...tr.querySelectorAll('td:not(.avg-total)')].map((td) =>
      [...td.childNodes]
        .filter((n) => !(n.nodeType === 1 && n.classList.contains('sr-text')))
        .map((n) => n.textContent)
        .join('')
        .trim(),
    ),
  )
}

/**
 * The grid's cells (`gridCells`) against the engine's, the seven BAV rows (Su to Sa) and the SAV row, each column the
 * sign it stands for: by sign from Aries, or by house from the Lagna's sign (`lagna`, 0-based). Detail-QA round 1: only
 * the row totals and the count of non-zero cells were compared, so two cells transposed within a row passed.
 */
function gridCellOffences(cells, av, lagna, byHouse) {
  const ids = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
  const want = [...ids.map((p) => av.bav[p]), av.sav]
  if (!cells || cells.length !== want.length) return [`${cells?.length ?? 'no'} rows for ${want.length}`]
  const out = []
  cells.forEach((row, i) => {
    const what = ids[i] ?? 'SAV'
    if (row.length !== 12) return void out.push(`${what}: ${row.length} cells`)
    row.forEach((t, j) => {
      const s = byHouse ? (lagna + j) % 12 : j
      if (t !== String(want[i][s])) out.push(`${what}, column ${j + 1} (sign ${s + 1}): ${t} for the engine's ${want[i][s]}`)
    })
  })
  return out
}

/** In the page: the grid's rows, totals and check symbols, and the contrast of every ramp cell. */
function gridFacts() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const grid = panel?.querySelector('.view-ashtakavarga table.avg')
  if (!grid) return null
  const rgb = (c) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
  const lum = ([r, g, b]) => {
    const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
  }
  const rows = [...grid.querySelectorAll('tbody tr')].map((tr) => {
    const tot = tr.querySelector('td.avg-total')
    return { head: tr.querySelector('th')?.textContent.trim(), total: tot?.querySelector('.t')?.textContent.trim(), ok: Boolean(tot?.querySelector('.ok svg')), bad: Boolean(tot?.classList.contains('bad')) }
  })
  let worst = { r: Infinity, at: '' }
  let cells = 0
  for (const td of grid.querySelectorAll('tbody td[class*="k"]')) {
    const k = [...td.classList].find((c) => /^k[1-5]$/.test(c))
    if (!k) continue
    cells += 1
    const cs = getComputedStyle(td)
    const r = ratio(rgb(cs.color), rgb(cs.backgroundColor))
    if (r < worst.r) worst = { r, at: `${k} "${td.textContent}"` }
  }
  const heads = [...grid.querySelectorAll('thead th')]
  const lg = grid.querySelector('thead th.lg')
  // the bar belongs to the label (.hl), not the cell: 2 px above the sign, as wide as the label's slot
  const hl = lg?.querySelector('.hl') ?? null
  const bar = hl ? getComputedStyle(hl, '::before') : null
  return {
    rows,
    cells,
    worst: { r: Math.round(worst.r * 100) / 100, at: worst.at },
    lagnaCol: lg ? heads.indexOf(lg) : -1,
    lagnaBar: bar ? { h: bar.height, top: bar.top, w: bar.width, slot: `${Math.round(hl.getBoundingClientRect().width * 100) / 100}px`, bg: bar.backgroundColor } : null,
    lagnaToken: getComputedStyle(document.documentElement).getPropertyValue('--lagna').trim(),
  }
}

/**
 * The view's steps under the clock frozen at the Kakṣyā steps' instant (I5): its shots hold the Kakṣyā Field beside the
 * grid, whose transit pins and next point are those of the view instant, so every run draws the same card.
 */
export async function run(ctx) {
  await freezeAt(ctx, FROZEN)
  try {
    await viewSteps(ctx)
  } finally {
    await unfreeze(ctx)
  }
}

async function viewSteps(ctx) {
  const { page } = ctx
  await viewTabStep(ctx, 'Aṣṭakavarga', 'ashtakavarga', async () => {
    const { av, lagna } = await engineAv(page)
    const want = [...['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'].map((p) => String(av.expectedTotals.bav[p])), String(av.expectedTotals.sav)]
    let f = await page.evaluate(gridFacts)
    ctx.check(
      f && f.rows.length === 8 && f.rows.every((r) => r.ok && !r.bad) && f.rows.map((r) => r.total).join(' ') === want.join(' '),
      `Aṣṭakavarga: the total column shows the check symbol on all 7 BAV rows and SAV (${f?.rows.map((r) => `${r.head} ${r.total}${r.ok ? '✓' : '✗'}`).join(', ')}; expected ${want.join(' ')})`,
    )
    const bySign = gridCellOffences(await page.evaluate(gridCells), av, lagna, false)
    ctx.check(bySign.length === 0, `Aṣṭakavarga by sign: every BAV and SAV cell is the engine's, in sign order from Aries (Su ${av.bav.Su.join(' ')}; SAV ${av.sav.join(' ')})${bySign.length ? ` (${bySign.slice(0, 6).join('; ')})` : ''}`)
    // The ramp shades the BAV rows only (a 0 is a blank cell, k0); the SAV row is plain figures unless the bands are on.
    const rampWant = Object.values(av.bav).reduce((a, row) => a + row.filter((v) => v > 0).length, 0)
    ctx.check(f && f.cells === rampWant && f.worst.r >= 4.5, `Aṣṭakavarga light: ${f?.cells} ramp cells (the engine's non-zero BAV points: ${rampWant}), lowest text contrast ${f?.worst.r}:1 (${f?.worst.at})`)
    ctx.check(
      f && f.lagnaCol === lagna + 1 && f.lagnaBar?.h === '2px' && f.lagnaBar.top === '-2px' && Math.abs(parseFloat(f.lagnaBar.w) - parseFloat(f.lagnaBar.slot)) < 0.5,
      `Aṣṭakavarga: the Lagna column (sign ${lagna + 1}) carries the 2 px Lagna bar on its label, 2 px above the sign and as wide as its slot (${JSON.stringify(f?.lagnaBar)})`,
    )
    // The reference chart's time is known: its Lagna is settled, so both bars are solid (the unknown-time step below
    // checks the dotted form).
    await checkLagnaBars(ctx, 'Aṣṭakavarga, birth time known', false)
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))

    await ctx.setTheme('parchment-dark')
    await page.waitForTimeout(300)
    f = await page.evaluate(gridFacts)
    ctx.check(f && f.worst.r >= 4.5, `Aṣṭakavarga dark: lowest ramp cell text contrast ${f?.worst.r}:1 (${f?.worst.at})`)
    await ctx.setTheme('parchment-light')

    // House order: the first column is the Lagna's sign.
    await ctx.panel().getByRole('radio', { name: 'Houses' }).check()
    f = await page.evaluate(gridFacts)
    ctx.check(f?.lagnaCol === 1, `Aṣṭakavarga by house: the first column is the Lagna (column ${f?.lagnaCol})`)
    const byHouse = gridCellOffences(await page.evaluate(gridCells), av, lagna, true)
    ctx.check(byHouse.length === 0, `Aṣṭakavarga by house: every BAV and SAV cell is the engine's, its column the house from the Lagna's sign (${lagna + 1})${byHouse.length ? ` (${byHouse.slice(0, 6).join('; ')})` : ''}`)
    await ctx.panel().getByRole('radio', { name: 'Signs' }).check()

    // Prastāra of Mars: kakṣyā order, and the column sums are the BAV row.
    await ctx.panel().locator('table.avg button.avg-row', { hasText: /^Ma$/ }).click()
    const pr = await page.evaluate(() => {
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      const t = panel?.querySelector('.view-ashtakavarga table.pr')
      if (!t) return null
      return {
        title: panel.querySelector('.av-pr h3')?.textContent ?? '',
        rows: [...t.querySelectorAll('tbody tr:not(.sum) th')].map((th) => th.textContent.trim()),
        sums: [...t.querySelectorAll('tbody tr.sum td:not(.tot)')].map((td) => Number(td.textContent)),
        bad: t.querySelectorAll('td.bad').length,
      }
    })
    ctx.check(
      pr && /Ma\s*(Mars|Maṅgala)/.test(pr.title) && pr.rows.join(' ') === 'Sa Ju Ma Su Ve Me Mo As' && pr.sums.join(',') === av.bav.Ma.join(',') && pr.bad === 0,
      `Aṣṭakavarga: pressing Ma opens its prastāra in kakṣyā order (${pr?.rows.join(' ')}), column sums = BAV Ma (${pr?.sums.join(',')}), title "${pr?.title}"`,
    )
    const tot = await page.evaluate(rightEdges, '.view-ashtakavarga table.avg td.avg-total .t')
    const prTot = await page.evaluate(rightEdges, '.view-ashtakavarga table.pr td.tot .t')
    ctx.check(
      tot.n === 8 && tot.edges.length === 1 && prTot.n === 9 && prTot.edges.length === 1,
      `Aṣṭakavarga: the totals share one right edge with or without a check symbol (grid ${tot.n} at ${tot.edges.join(', ')}; prastāra ${prTot.n} at ${prTot.edges.join(', ')})`,
    )
    // Pressing the row again releases the selection; the prastāra it opened stays, marked aria-current.
    const ma = ctx.panel().locator('table.avg button.avg-row', { hasText: /^Ma$/ })
    const on = { pressed: await ma.getAttribute('aria-pressed'), current: await ma.getAttribute('aria-current') }
    await ma.click()
    const off = { pressed: await ma.getAttribute('aria-pressed'), current: await ma.getAttribute('aria-current'), title: await ctx.panel().locator('.av-pr h3').textContent() }
    ctx.check(
      on.pressed === 'true' && on.current === 'true' && off.pressed === 'false' && off.current === 'true' && /Ma\s*(Mars|Maṅgala)/.test(off.title ?? ''),
      `Aṣṭakavarga: a second press releases Ma (aria-pressed ${on.pressed} → ${off.pressed}) and its prastāra stays (aria-current ${off.current})`,
    )
    await page.keyboard.press('Escape')

    // SAV bands: off by default (interpretive), the grid's SAV row is plain figures with no legend.
    const toggle = ctx.panel().locator('.view-ashtakavarga .av-toggle')
    const off0 = await page.evaluate(bandFacts)
    const headOff = await page.evaluate(headFacts)
    ctx.check(
      (await toggle.getAttribute('aria-pressed')) === 'false' && off0 && off0.cells.length === 12 && off0.cells.every((c) => c.cls === 'pl') && off0.gridLegend.length === 0 && off0.foot,
      `Aṣṭakavarga, SAV bands off: the grid's SAV row is plain figures, no legend (${off0?.cells.map((c) => `${c.v}:${c.cls}`).join(' ')})`,
    )
    await toggle.click()
    await page.waitForTimeout(250)
    // The bands' legend takes the foot line's place at its height: nothing below the grid or the chart form moves.
    const headOn = await page.evaluate(headFacts)
    const moved = Object.keys(headOff?.below ?? {}).filter((k) => Math.abs((headOn?.below[k] ?? Number.NaN) - headOff.below[k]) > 0.25)
    ctx.check(headOff && headOn && moved.length === 0, `Aṣṭakavarga: switching the SAV bands on moves no card below the grid or the chart form (${moved.map((k) => `${k} ${headOff.below[k]} → ${headOn.below[k]}`).join('; ') || JSON.stringify(headOn?.below)})`)
    // One encoding: BPHS 72.3–5 (display §8.4c), ≥ 31 A, 25–30 B, ≤ 24 C, computed here from the engine's SAV.
    const bandOf = (v) => (v >= 31 ? 'A' : v >= 25 ? 'B' : 'C')
    for (const theme of ['parchment-light', 'parchment-dark']) {
      await ctx.setTheme(theme)
      await page.waitForTimeout(250)
      const b = await page.evaluate(bandFacts)
      const off = (b?.cells ?? []).flatMap((c, i) => {
        const want = bandOf(av.sav[i])
        const out = []
        if (c.v !== av.sav[i]) out.push(`sign ${i + 1} shows ${c.v}, engine ${av.sav[i]}`)
        if (c.cls !== `b${want}`) out.push(`sign ${i + 1} (${c.v}) is ${c.cls}, band ${want}`)
        if (c.chartBand !== want) out.push(`sign ${i + 1}: chart band ${c.chartBand || 'none'}, want ${want}`)
        if (want === 'C' ? c.chartFill !== 'none' || !/^rgba\(0, 0, 0, 0\)$/.test(c.bg) : c.bg !== c.chartFill) out.push(`sign ${i + 1} ${want}: grid fill ${c.bg}, chart fill ${c.chartFill}`)
        if (want === 'B' && !/repeating-linear-gradient/.test(c.img)) out.push(`sign ${i + 1} B without the hatch`)
        if (want === 'C' && !/radial-gradient/.test(c.img)) out.push(`sign ${i + 1} C without the dots`)
        if (c.contrast < 4.5) out.push(`sign ${i + 1} ${want}: figure contrast ${c.contrast}:1`)
        if (!c.corners) out.push(`sign ${i + 1}: corners not rounded alike`)
        if (want !== 'A' && !(c.ko && c.ko.every((x) => x >= -0.01 && x <= 1.01))) out.push(`sign ${i + 1} ${want}: knockout ${c.ko?.join(' / ')} px in from the cell's sides`)
        return out
      })
      const worst = Math.min(...(b?.cells ?? []).map((c) => c.contrast))
      ctx.check(
        b && b.cells.length === 12 && off.length === 0,
        `Aṣṭakavarga, SAV bands on (${theme.replace('parchment-', '')}): each SAV cell is its engine value's band, filled as the chart form fills that sign, figures ≥ 4.5:1 on their knockouts (lowest ${worst}:1; ${off.slice(0, 4).join('; ') || b?.cells.map((c) => `${c.v}${c.cls.slice(1)}`).join(' ')})`,
      )
      if (theme === 'parchment-light') {
        ctx.check(
          b && b.gridLegend.length === 3 && b.gridLegend.join('|') === b.formLegend.join('|') && b.foot === null && b.lines.length === 2 && b.lines.every((n) => n === 1) && b.tips,
          `Aṣṭakavarga, SAV bands on: the grid and the chart form show the same legend, one line each (${b?.gridLegend.join(' · ')} | ${b?.formLegend.join(' · ')}; lines ${b?.lines.join(', ')})`,
        )
        await shotSettled(ctx, 'ashtakavarga-bands')
      }
    }
    await ctx.setTheme('parchment-light')
    await toggle.click()
    await page.waitForTimeout(250)
    const off1 = await page.evaluate(bandFacts)
    ctx.check(off1 && off1.cells.every((c) => c.cls === 'pl') && off1.gridLegend.length === 0, 'Aṣṭakavarga: the SAV bands switch off again (plain SAV row, no legend)')

    const faces = await page.evaluate(titleFaces, 'view-ashtakavarga')
    ctx.check(
      faces.n >= 4 && faces.mixed.length === 0 && faces.off.length === 0,
      `Aṣṭakavarga: each of the ${faces.n} card titles is set in the UI face, 500 as every screen's panel titles (the instrument card's 600, the kit's)${faces.mixed.length || faces.off.length ? ` (${[...faces.mixed, ...faces.off].join('; ')})` : ` (${faces.faces.join(', ')})`}`,
    )
    // The card titles' own style (the h3, not only its text): Chart form as Prastāra and Piṇḍa, 500 15/20, UI face.
    const cards = await page.evaluate(() => {
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      return [...panel.querySelectorAll('.view-ashtakavarga .av-sub h3')].map((h) => {
        const cs = getComputedStyle(h)
        return { t: h.textContent.replace(/\s+/g, ' ').trim(), s: `${cs.fontFamily.split(',')[0].replace(/["']/g, '').trim()} ${cs.fontWeight} ${cs.fontSize}/${cs.lineHeight} ls ${cs.letterSpacing}`, glossed: Boolean(h.querySelector('.deva-gloss')) }
      })
    })
    ctx.check(
      cards.length === 3 && cards.some((c) => c.t === 'Chart form') && cards.every((c) => c.s === 'Inter 500 15px/20px ls -0.075px') && cards.filter((c) => c.glossed).every((c) => /\S [\u0900-\u097F]/.test(c.t)),
      `Aṣṭakavarga: the ${cards.length} card titles are one style, Chart form as Prastāra and Piṇḍa, and a gloss is parted from its name by a space (${cards.map((c) => `"${c.t}" ${c.s}`).join('; ')})`,
    )
    // One lead-title treatment (cohesion QA): Aṣṭakavarga as the Daśā lanes title, the prototype's `.dx-head h2`.
    const avLead = await leadOf(page, '.view-ashtakavarga .av-head h2')
    await ctx.openTab('Daśās')
    await ctx.panel().locator('.view-dashas .dx-head h2').waitFor()
    const dxLead = await leadOf(page, '.view-dashas .dx-head h2')
    await ctx.openTab('Aṣṭakavarga')
    await ctx.panel().locator('.view-ashtakavarga .av-head').waitFor()
    ctx.check(
      sameLeadInCard(avLead, dxLead) && avLead.boxFace === 'Inter' && /^500 19px\/24px /.test(avLead.box) && /^Inter 500 19px /.test(avLead.name) && Math.abs(avLead.base - 19) < 0.05 && avLead.parted,
      `Aṣṭakavarga: the lead title is set, and stands, as the Daśā lanes title (Aṣṭakavarga: ${avLead?.boxFace} box ${avLead?.box}, name ${avLead?.name}, gloss ${avLead?.gloss}, baseline ${avLead?.base}, at y ${avLead?.y}, ${avLead?.card?.dx} / ${avLead?.card?.dy} in its card; Daśā: ${dxLead?.boxFace} box ${dxLead?.box}, name ${dxLead?.name}, gloss ${dxLead?.gloss}, baseline ${dxLead?.base}, at y ${dxLead?.y}, ${dxLead?.card?.dx} / ${dxLead?.card?.dy} in its card), its text "${avLead?.text}"`,
    )
    // One spelling of a term on one screen, as on Strength (`textOffences`): in the English and the IAST label modes.
    const enWords = await page.evaluate(viewWords, 'view-ashtakavarga')
    const enOff = textOffences(enWords)
    ctx.check(enWords.length > 500 && enOff.length === 0, `Aṣṭakavarga: no word with IAST marks writes च as ch, and every apostrophe and quote is typographic, in the ${enWords.length} characters of its text, titles and accessible names${enOff.length ? ` (${enOff.slice(0, 4).join('; ')})` : ''}`)

    // The label languages: every IAST word and every Devanagari word carries its lang.
    await ctx.openTab('Overview')
    const was = await modeNow(ctx)
    for (const m of ['IAST', 'hi']) {
      await ctx.openTab('Overview')
      await ctx.setMode(m)
      await ctx.openTab('Aṣṭakavarga')
      await ctx.panel().locator('.view-ashtakavarga').waitFor()
      const bad = await page.evaluate(untagged, 'view-ashtakavarga')
      ctx.check(bad.length === 0, `Aṣṭakavarga in the ${m === 'hi' ? 'Devanagari' : 'IAST'} mode: every IAST and Devanagari word carries its lang${bad.length ? ` (untagged: ${bad.slice(0, 6).join('; ')})` : ''}`)
      if (m === 'IAST') {
        const words = await page.evaluate(viewWords, 'view-ashtakavarga')
        const wordsOff = textOffences(words)
        ctx.check(words.length > 500 && wordsOff.length === 0, `Aṣṭakavarga in the IAST mode: no word with IAST marks writes च as ch, and every apostrophe and quote is typographic, in the ${words.length} characters of its text, titles and accessible names${wordsOff.length ? ` (${wordsOff.slice(0, 4).join('; ')})` : ''}`)
      }
      if (m === 'hi') {
        // W2 QA: one form per graha outside the grid's and the prastāra's row heads and the chart form's selector (the
        // piṇḍa rows read "सू सूर्य", the prastāra title "मं मङ्गल"); and no sign short form anywhere in the view, the
        // column heads included: a head names its sign alone, so it is the name (U6 QA: the heads read मे वृष मि कर्क
        // सिं कन्या तु वृश्चि ध मक कुं मी, whole names beside cut ones).
        const strays = await page.evaluate(shortFormsIn, ['view-ashtakavarga', SHORT_ONLY_HI, ['table.avg tbody th', 'table.pr tbody th', '.av-form .av-ctl', '[data-inst="kakshya"] text.kx-lord']])
        const forms = await page.evaluate(() => {
          const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
          const root = panel?.querySelector('.view-ashtakavarga')
          const words = (sel) => [...(root?.querySelectorAll(sel) ?? [])].map((x) => x.textContent.replace(/\s+/g, ' ').trim())
          return { pinda: words('.av-pinda tbody th'), who: words('.av-pr .av-sub .who') }
        })
        ctx.check(
          strays && strays.length === 0 && forms.pinda.length === 7 && forms.pinda.every((g) => GRAHA_HI.includes(g)) && forms.who.length === 1 && GRAHA_HI.includes(forms.who[0]),
          `Aṣṭakavarga in Devanagari: no short form but the grahas' in the grid's and the prastāra's row heads and the chart form's selector, each graha elsewhere written once, by name (short forms: ${strays?.slice(0, 6).join('; ') || 'none'}; piṇḍa ${forms.pinda.join(' ')}; prastāra ${forms.who.join(' ')})`,
        )
        // Labels never overlap: each sign head, by sign and by house, is its name inside its cell (U6.md §1).
        await checkSignHeadsBoth(ctx, '1440')
        await shotSettled(ctx, 'ashtakavarga-devanagari')
      }
    }
    await ctx.openTab('Overview')
    await ctx.setMode(was)
    await ctx.openTab('Aṣṭakavarga')

    for (const st of ['North', 'South', 'East']) {
      await ctx.setStyle(st)
      await ctx.verifySavChart(`Aṣṭakavarga ${st}`)
    }
    await ctx.setStyle('North')
  })

  await ctx.step('Aṣṭakavarga: Devanagari numerals', async () => {
    await setNumerals(ctx, 'devanagari')
    await ctx.openTab('Aṣṭakavarga')
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    const got = await page.evaluate(latinDigits, 'view-ashtakavarga')
    const marks = await page.evaluate(() => {
      const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
      return [...panel.querySelectorAll('.view-ashtakavarga table.pr td.on')].map((x) => x.textContent.trim())
    })
    ctx.check(
      got.deva > 150 && got.latin.length === 0 && marks.length > 0 && marks.every((m) => m === '१'),
      `Aṣṭakavarga with Devanagari numerals: every figure is in Devanagari digits, the prastāra's ${marks.length} marks "${marks[0]}" (${got.deva} texts${got.latin.length ? `; Latin: ${got.latin.slice(0, 6).join(' | ')}` : ''})`,
    )
    await shotSettled(ctx, 'ashtakavarga-devanagari-numerals')
    // At both sizes and in both schemes (the blocker of Wave 2A: a view face drew these digits at 115 %, the status bar's
    // at 117 %): the document's stacks, the sign columns ≥ 28 px (SCOPE I1), every figure inside its cell; the grid card
    // shot whole, then the prastāra, for a 2x read of the digits.
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await setWindow(ctx, w, h)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        const fit = await page.evaluate(gridFit)
        const t = theme.replace('parchment-', '')
        ctx.check(
          fit !== null && fit.view === fit.doc && fit.tables.length === 2 && fit.tables.every((x) => x.cols === 12 && x.min >= 28 && x.out.length === 0),
          `Aṣṭakavarga ${w} ${t}, Devanagari numerals: the view sets the document's type stacks (${fit?.view === fit?.doc ? 'the same' : `${fit?.view} against ${fit?.doc}`}), so its digits are base.css's 117 % faces; every sign column is ≥ 28 px (${fit?.tables.map((x) => `${x.cls} ${x.cols} columns, the least ${x.min} px`).join('; ')}) and every figure inside its cell${fit?.tables.some((x) => x.out.length) ? ` (out: ${fit.tables.flatMap((x) => x.out).slice(0, 6).join(' | ')})` : ''}`,
        )
        await shotSettled(ctx, `ashtakavarga-${w}-${t}-devanagari-numerals-grid`, ctx.panel().locator('.view-ashtakavarga section.av-main'))
        await shotSettled(ctx, `ashtakavarga-${w}-${t}-devanagari-numerals-prastara`, ctx.panel().locator('.view-ashtakavarga section.av-pr'))
      }
      await ctx.verifyNoOverflow(`Aṣṭakavarga ${w}, Devanagari numerals`)
      await ctx.verifyNoClipping(`Aṣṭakavarga ${w}, Devanagari numerals`)
    }
    await ctx.setTheme('parchment-light')
    await setWindow(ctx, 1440, 900)
    await setNumerals(ctx, 'latin')
    await ctx.openTab('Aṣṭakavarga')
  })

  await ctx.step('Aṣṭakavarga: 1440 / 1280, light and dark', async () => {
    // The label language to come back to after each size's Devanagari shots (the radio group is on Overview).
    await ctx.openTab('Overview')
    const was = await modeNow(ctx)
    await ctx.openTab('Aṣṭakavarga')
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await setWindow(ctx, w, h)
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        await page.waitForTimeout(300)
        await shotSettled(ctx, `ashtakavarga-${w}-${theme.replace('parchment-', '')}`)
      }
      // The Bands switch on the head's baseline (centred, its label stood 3 px above the title's), in both states; the
      // Chart form title as deep in its card as the Aṣṭakavarga title in its own (the cards no longer share a top).
      const hd = []
      for (let k = 0; k < 2; k++) {
        hd.push(await page.evaluate(headFacts))
        await ctx.panel().locator('.view-ashtakavarga .av-toggle').click()
        await page.waitForTimeout(250)
      }
      await page.mouse.move(2, 2) // no hover state left on the switch for the next shots
      ctx.check(
        hd.every((x) => x && [x.note, x.toggle].every((b) => Math.abs(b - x.title) < 0.5) && Math.abs(x.main - x.mainTop - (x.title - x.formTop)) < 0.5),
        `Aṣṭakavarga ${w}: the Bands switch and the Chart form note stand on the Chart form title's baseline, and that baseline is as deep in its card as the Aṣṭakavarga title's in its own, bands off and on (${hd.map((x) => `title ${x?.title} (${x ? Math.round((x.title - x.formTop) * 100) / 100 : '?'} in card), Aṣṭakavarga ${x?.main} (${x ? Math.round((x.main - x.mainTop) * 100) / 100 : '?'} in card), note ${x?.note}, Bands ${x?.toggle}`).join(' | ')})`,
      )
      // One card inset in both tiers (cohesion QA): every card on whole pixels, every title 10 px under its card's top
      // and 14 px in; the lead where the Daśā lead stands at this size.
      const frames = await page.evaluate(cardFrames, 'view-ashtakavarga')
      const framesOff = frameOffences(frames)
      ctx.check(frames && frames.length === 4 && framesOff.length === 0, `Aṣṭakavarga ${w}: each of the ${frames?.length} cards stands on whole pixels with its title ${CARD_INSET.join(' / ')} px in from its top-left corner (${framesOff.slice(0, 4).join('; ') || frames?.map((c) => `${c.t} ${c.top}+${c.h} @${c.dx}/${c.dy}`).join(', ')})`)
      await checkLeadAtSize(ctx, w)
      await checkColumnFeet(ctx, `Aṣṭakavarga ${w}`)
      // The Śodhana states keep the grid card's height: the SAV row's slot holds the reduced tables' note (U6 QA).
      await checkSodhana(ctx, `Aṣṭakavarga ${w}`, { shots: `ashtakavarga-${w}` })
      await ctx.verifyNoOverflow(`Aṣṭakavarga ${w}`)
      await ctx.verifyNoClipping(`Aṣṭakavarga ${w}`)
      // The Devanagari label mode at this size, in both themes (W2 QA: one form per graha; the sign heads), then back.
      await ctx.setMode('hi')
      await ctx.panel().locator('.view-ashtakavarga').waitFor()
      for (const theme of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(theme)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        await page.waitForTimeout(300)
        await shotSettled(ctx, `ashtakavarga-${w}-${theme.replace('parchment-', '')}-devanagari`)
      }
      const framesH = await page.evaluate(cardFrames, 'view-ashtakavarga')
      const framesHOff = frameOffences(framesH)
      ctx.check(framesH && framesH.length === 4 && framesHOff.length === 0, `Aṣṭakavarga ${w}, Devanagari: each of the ${framesH?.length} cards stands on whole pixels with its title ${CARD_INSET.join(' / ')} px in from its top-left corner (${framesHOff.slice(0, 4).join('; ') || framesH?.map((c) => `${c.t} ${c.top}+${c.h} @${c.dx}/${c.dy}`).join(', ')})`)
      await checkColumnFeet(ctx, `Aṣṭakavarga ${w}, Devanagari`)
      await checkSodhana(ctx, `Aṣṭakavarga ${w}, Devanagari`)
      // The heads at this size (the 30 px compact columns below 1440), by sign and by house; the house form is shot.
      await checkSignHeadsBoth(ctx, String(w), `ashtakavarga-${w}-dark-devanagari-houses`)
      await ctx.verifyNoOverflow(`Aṣṭakavarga ${w}, Devanagari`)
      await ctx.verifyNoClipping(`Aṣṭakavarga ${w}, Devanagari`)
      await ctx.setMode(was)
      await ctx.panel().locator('.view-ashtakavarga').waitFor()
    }
    await ctx.setTheme('parchment-light')
    await setWindow(ctx, 1440, 900)
  })

  await ctx.step('Aṣṭakavarga: 150 % and 200 % zoom', async () => {
    await setWindow(ctx, 1280, 800)
    for (const z of [1.5, 2]) {
      await setZoom(ctx, z)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      await ctx.verifyNoOverflow(`Aṣṭakavarga at ${z * 100} %`)
      const cut = await page.evaluate(clippedIn, 'view-ashtakavarga')
      ctx.check(cut.length === 0, `Aṣṭakavarga at ${z * 100} %: no text of the view is cut, the workspace does not scroll sideways${cut.length ? ` (${cut.slice(0, 4).join('; ')})` : ''}`)
      if (z === 2) {
        // Each shot frames its subject at the workspace's top: the grid table itself (the card's head and controls fill
        // a 200 % workspace on their own), then the chart form.
        await ctx.panel().locator('.view-ashtakavarga table.avg').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await shotSettled(ctx, 'ashtakavarga-zoom200-grid', 'window')
        await ctx.panel().locator('.view-ashtakavarga .av-form').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await shotSettled(ctx, 'ashtakavarga-zoom200-form', 'window')
      }
    }
    await setZoom(ctx, 1)
    await setWindow(ctx, 1440, 900)
  })

  // U6 f4: in words ("stroke = a point (rekhā), dot = none (bindu)") the prastāra's note did not fit one line beside a
  // graha's name at 1280 in the Latin label modes: its head wrapped to 36 px and the Piṇḍa beside it stood on a 24 px
  // foot against the Prastāra's 12. The key now shows the cells' own marks; every graha's head is one line.
  await ctx.step('Aṣṭakavarga: the prastāra key in rekhā and bindu marks', async () => {
    await ctx.openTab('Overview')
    const was = await modeNow(ctx)
    await ctx.openTab('Aṣṭakavarga')
    await setPointGlyph(ctx, 'rekha-bindu')
    try {
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        for (const m of ['English', 'IAST', 'hi']) {
          await ctx.setMode(m)
          await ctx.panel().locator('.view-ashtakavarga').waitFor()
          const seen = []
          const bad = []
          for (let i = 0; i < 7; i++) {
            await ctx.panel().locator('table.avg button.avg-row').nth(i).click()
            await page.keyboard.press('Escape')
            await page.waitForTimeout(120)
            const p = await page.evaluate(prastaraHead)
            seen.push(`${p?.who} ${p?.h}`)
            if (!p || p.h !== 24 || p.pinda !== 24 || p.note.lines !== 1 || p.note.h > 14.01 || p.marks.join(' ') !== 'rekha bindu') bad.push(JSON.stringify(p))
          }
          ctx.check(
            bad.length === 0,
            `Aṣṭakavarga ${w}, ${m === 'hi' ? 'Devanagari' : m}, rekhā and bindu marks: the prastāra's head is one 24 px line for every graha, its key the cells' own stroke and dot (${bad.slice(0, 2).join('; ') || seen.join(', ')})`,
          )
          await checkColumnFeet(ctx, `Aṣṭakavarga ${w}, ${m === 'hi' ? 'Devanagari' : m}, rekhā and bindu marks`)
          if (w === 1280 && m === 'English') {
            await ctx.panel().locator('table.avg button.avg-row').nth(3).click()
            await page.keyboard.press('Escape')
            await page.mouse.move(2, 2)
            for (const theme of ['parchment-light', 'parchment-dark']) {
              await ctx.setTheme(theme)
              await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
              await shotSettled(ctx, `ashtakavarga-1280-${theme.replace('parchment-', '')}-rekha`)
            }
            await ctx.setTheme('parchment-light')
          }
        }
      }
    } finally {
      await ctx.setMode(was)
      await setPointGlyph(ctx, 'digit')
      await setWindow(ctx, 1440, 900)
    }
  })

  // U6 QA (cohesion round 3), on a real unknown-time chart: the heads, the two control rows and the columns' feet, at
  // 1440 and 1280, in the label mode and in Devanagari, raw and reduced; a graha's chart form (its note names the graha,
  // in Devanagari under the Devanagari labels). The chart is deleted again (the library step counts the saved charts).
  await ctx.step('Aṣṭakavarga: an unknown birth time', async () => {
    const UT = 'E2E Aṣṭakavarga unknown time'
    const SHEET = '.view-birthform .bf-sheet'
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    const back = ((await page.locator('.chart-header .chart-name').first().textContent()) ?? '').trim()
    await ctx.openTab('Overview')
    const was = await modeNow(ctx)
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
    await page.locator('.chart-header .chart-name', { hasText: UT }).waitFor()
    try {
      await ctx.openTab('Aṣṭakavarga')
      await ctx.panel().locator('.view-ashtakavarga.av-ut').waitFor()
      const indeterminate = await page.evaluate(async (name) => {
        const api = window.jyotish
        const id = (await api.listCharts()).value.find((c) => c.name === name)?.id
        const f = await api.loadChart(id)
        const st = await api.getSettings()
        const r = await api.computeChart({ input: f.value.input, settings: st.value.calc })
        return r.ok ? (r.value.indeterminate ?? []) : null
      }, UT)
      const utKeys = new Set(indeterminate ?? [])
      const avItems = [...utKeys].filter((k) => k.startsWith('ashtakavarga.'))
      const utWhole = utKeys.has('ashtakavarga') && avItems.length === 0
      ctx.check(utKeys.has('ashtakavarga'), `the unknown-time chart's aṣṭakavarga varies with the birth time, by the engine (${utKeys.has('ashtakavarga')}; ${avItems.length ? `${avItems.length} value keys` : 'the record key alone'})`)
      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
      ]) {
        await setWindow(ctx, w, h)
        for (const m of ['English', 'hi']) {
          await ctx.setMode(m)
          await ctx.panel().locator('.view-ashtakavarga.av-ut').waitFor()
          const label = `Aṣṭakavarga ${w}${m === 'hi' ? ', Devanagari' : ''}`
          await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
          if (m === 'English') {
            for (const theme of ['parchment-light', 'parchment-dark']) {
              await ctx.setTheme(theme)
              await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
              await shotSettled(ctx, `ashtakavarga-${w}-${theme.replace('parchment-', '')}-unknown`)
              await page.locator('.workspace').evaluate((el) => el.scrollTo(0, el.scrollHeight))
              await shotSettled(ctx, `ashtakavarga-${w}-${theme.replace('parchment-', '')}-unknown-foot`)
              if (theme === 'parchment-dark') await checkLagnaBars(ctx, `${label} dark, unknown birth time`, true)
            }
            await ctx.setTheme('parchment-light')
            await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
          } else await shotSettled(ctx, `ashtakavarga-${w}-light-unknown-devanagari`)
          // W8: the open Lagna is dotted in the grid and the prastāra, as the chart form beside them draws it.
          await checkLagnaBars(ctx, `${label}, unknown birth time`, true)
          await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
          await checkUtHeads(ctx, label)
          // W14: the marks by the engine's keys, and their rules as drawn; the SAV chart form's open figures as drawn
          await checkAvMarks(ctx, label, utKeys)
          if (!utWhole) await verifySavVaries(ctx, `${label}, unknown birth time, the SAV chart form`, utKeys)
          const g = await page.evaluate(gridState)
          // Updated (W14): the foot read "The cells change with the birth time", every cell; it now says what the marks say.
          const wantFoot = utWhole ? 'Any cell may change with the birth time; the totals do not. Press a graha for its prastāra.' : 'Dotted cells change with the birth time; the totals do not. Press a graha for its prastāra.'
          ctx.check(
            g?.foot?.text === wantFoot && g.foot.n === 1,
            `${label}, unknown birth time: the grid's foot says what the birth time may change, on one line ("${g?.foot?.text}", ${g?.foot?.n} line)`,
          )
          const frames = await page.evaluate(cardFrames, 'view-ashtakavarga')
          const framesOff = frameOffences(frames)
          ctx.check(frames && frames.length === 4 && framesOff.length === 0, `${label}, unknown birth time: each of the ${frames?.length} cards stands on whole pixels with its title ${CARD_INSET.join(' / ')} px in from its top-left corner (${framesOff.slice(0, 4).join('; ') || frames?.map((c) => `${c.t} ${c.top}+${c.h} @${c.dx}/${c.dy}`).join(', ')})`)
          await checkSodhana(ctx, `${label}, unknown birth time`, { ut: utWhole ? 'whole' : 'items', shots: m === 'English' ? `ashtakavarga-${w}-unknown` : null })
          await checkUtHeads(ctx, `${label}, after Śodhana`)
          await ctx.verifyNoOverflow(`${label}, unknown birth time`)
          // The window less the tab strip, which shortens three chart names at 1280 by its own design (clippedButTabs).
          const clip = await page.evaluate(clippedButTabs)
          ctx.check(
            clip.out.length === 0 && clip.n > 0,
            `${label}, unknown birth time: ${clip.n} fields and one-line texts outside the tab strip show their whole value${clip.out.length ? ` (clipped: ${clip.out.slice(0, 6).join('; ')})` : ''}${clip.tabsCut.length ? `; the tab strip shortens ${clip.tabsCut.join(', ')}` : ''}`,
          )
        }
        // A graha's chart form: its note names the graha (in Devanagari here), and the head keeps its height.
        const formSel = ctx.panel().getByRole('radiogroup', { name: 'Chart form' }).getByRole('radio')
        await formSel.nth(3).check()
        await page.waitForTimeout(200)
        await checkUtHeads(ctx, `Aṣṭakavarga ${w}, Devanagari, Maṅgala's chart form`)
        // W14: Maṅgala's figures open where the grid marks his raw row (`ashtakavarga.bav.Ma.<s>`), and as drawn
        await checkAvMarks(ctx, `Aṣṭakavarga ${w}, Devanagari, Maṅgala's chart form`, utKeys)
        if (!utWhole) await verifySavVaries(ctx, `Aṣṭakavarga ${w}, Devanagari, unknown birth time, Maṅgala's chart form`, utKeys)
        // the shot shows what it names: the Chart form, below the fold at the workspace's top (green-up review 2 found the
        // shot of the grid and the Sun's prastāra), scrolled into view, then the workspace back to its top
        await ctx.panel().locator('section.av-form').evaluate((el) => el.scrollIntoView({ block: 'nearest' }))
        await shotSettled(ctx, `ashtakavarga-${w}-light-unknown-devanagari-ma`)
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        await formSel.nth(0).check()
        await ctx.setMode('English')
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await ctx.setMode(was)
      await setWindow(ctx, 1440, 900)
      // Close the temporary chart and delete it, as a user would; back to the chart the step began on.
      await tabs.getByRole('tab', { name: UT }).locator('.tab-x').click()
      await ctx.home()
      const row = page.locator('.view-library .chart-list li', { hasText: UT })
      await row.locator('.lm').click({ button: 'right' })
      await page
        .getByRole('menu', { name: `Actions for ${UT}` })
        .getByRole('menuitem', { name: 'Delete…' })
        .click()
      await page.getByRole('dialog', { name: 'Delete saved chart?' }).getByRole('button', { name: 'Delete', exact: true }).click()
      await row.waitFor({ state: 'detached' })
      await tabs.getByRole('tab', { name: back }).first().click()
      await page.locator('.viewbar').waitFor()
      await page.locator('.chart-header .chart-name', { hasText: back }).waitFor()
      await ctx.openTab('Aṣṭakavarga')
      await ctx.panel().locator('.view-ashtakavarga').waitFor()
    }
    const left = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.filter((c) => c.name === name).length, UT)
    ctx.check(left === 0, `the temporary unknown-time chart is deleted again (${left} left)`)
  })
}
