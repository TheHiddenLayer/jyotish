/**
 * Vargas (U8a; plan-redesign §3.6, DESIGN 08, docs/spec/redesign/U8.md §1):
 * - the sixteen Ṣoḍaśavarga tiles in BPHS order, each a 24 px "Enlarge Dn" header with the method caption in words
 *   (no engine method id in any tile's text, title or name), then the Viṃśopaka and Same-sign cards;
 * - the UNVERIFIED badge sits on the seven secondary-source extras only (D5 D6 D8 D11 D81 D108 D144);
 * - the grid in all three chart styles passes verifyCharts;
 * - the Scheme menu switches the D2 method (the tile caption follows) and back to Parāśara;
 * - Enlarge D9 opens the dialog; Enlarge D60 lists the engine's Ṣaṣṭyaṃśa name for each of the nine grahas;
 * - the matrix (M) holds the engine's sign for every point and varga, outlined where it is the D1 sign;
 * - the Viṃśopaka bala table with its 24 px Contributions toggles;
 * - screenshots at 1440 × 900 and 1280 × 900 (the reference renders' windows), light and dark, with the inspector
 *   hidden and once with it docked.
 * U8a fix round 1:
 * - DESIGN 08 geometry: a 20 px title row over each 202 px chart, rows 6 apart (pitch 228); flags are DESIGN tags (17 px,
 *   600 10.5, sunken, never --negative); an extra's method caption sits in its foot, whole;
 * - G / M keep the focus on the same varga (tile header and matrix cell); the enlarged dialog lives outside the
 *   canvas and at 150 % stacks its chart over its table with nothing scrolling sideways; the matrix fits at 200 %;
 * - a chart with an unknown birth time: exactly the engine's indeterminate values are greyed and underlined (matrix
 *   cells, Same-sign marks), with the note; the temporary chart is closed and deleted again.
 * U8a fix round 2:
 * - the Scheme menu is fixed outside the canvas: at 1280 × 720, 150 % and 200 % it lies in the window and every item is
 *   hit at its centre (after scrolling the menu itself); Esc returns the focus to the button;
 * - "Same sign as D1" on an unknown-time chart: the oracle is the engine's `vargas.vargottama.<K>.<P>` key and its
 *   comparison (not "either sign open"), with D9 only and with every varga compared; the enlarged D9's Vargottama
 *   column likewise;
 * - DESIGN 08 one screen: at 1440 × 900 and 1280 × 900, inspector hidden, banner dismissed, the grid and both cards fit
 *   with Grid / Matrix and Scheme in the view bar;
 * - no lowercase engine method id (pvr, parashara …) anywhere in the view or the enlarged dialog.
 * U8a detail-QA fix 2:
 * - one edge line: the outer chart frames' centre lines are the canvas's content edges (grid and extras, at 1440 and
 *   1280, inspector hidden and docked), and so are the centres of the Viṃśopaka table's and the matrix's 1 px rings; the
 *   headings and the note start on it; every header spans its frame's centre lines exactly (±0.1 px);
 * - the two cards' rings lie on the chart frames' strokes of their row and column (box half a pixel inside the lines);
 * - a tile name is clipped sideways only (its marks below the line are never cut);
 * - the Viṃśopaka table: every row one height (a graha's name never wraps), the Aṃśa group always named ("Not graded"
 *   for fewer than two good vargas), the Contributions disclosure one name and one width open or closed;
 * - the enlarged chart's "Show as table" sits in a heading row above the frame, and the dialog opens on its title;
 * - with Devanagari numerals the cards' scales follow too; the unknown-time note in plain sentences.
 * U8a cf1:
 * - the view bar reads chart style | Grid / Matrix | Scheme with one divider between each pair (no double divider);
 * - the Aṃśa group column reads "1 · no group" (dim, titled), never the Grade column's "Not graded";
 * - the enlarged varga's Sources row names its works in full, as Settings does; the 1280 pair is shot at 1280 × 900.
 * U8a f4 (QA coh-q3):
 * - the Parāśara D2 tile is its two horās (BPHS 6.5–6; U8.md §1.2): one 202 px frame on the tile's lines, the Sun's
 *   horā (Leo) over the Moon's (Cancer), every point in the half of its engine D2 sign, the Lagna lord's rule on the
 *   lord of the engine's D2 Lagna; a token click focuses its graha and the half takes the focus wash; no tile of the
 *   e2e chart is drawn double in any style, so the sixteen and both cards are three rows that fit 1440 × 900 and
 *   1280 × 900 (DESIGN 08);
 * - every enlarged varga's table (all 23, English and IAST labels, 1440 and 1280) has body rows of one line and one
 *   height.
 * INT-R f4 (QA coh-q3 item 1): every enlarged varga (all 23, English labels) and the D60 visit are read for developer
 *   strings and ASCII names (`Rahu` for `Rāhu`); only the D9 dialog was before.
 * U8a Wave 2A f3 (U8.md §3 "One edge"; QA U8a-q2 item 1): no tile is drawn double. Every tile is drawn at the grid's one
 *   edge, the least from the 202 px floor at which every chart tile is whole (`checkEdge`: the view's search record, one
 *   probe per edge, each below the edge naming a tile not whole there; every tile one track wide at that edge, its fit
 *   whole; each grid a lattice read in BPHS order). This chart's East grid rises to D1's least whole edge; North and
 *   South stay at 202, and North again after East.
 * Wave 2A close (U2 requests):
 * - the horā tile's R runs where the charts set them: a Latin run at XS / S raised to its token's cap line with no lead,
 *   a Devanagari run a superscript after a 1 px lead with its headline clear of its token's; its rows a chart's pitch
 *   apart, so a raised run keeps the row above clear (`horaFacts` marks, `horaRows`);
 * - the grid in Devanagari labels at 1440 and 1280, light and dark: its one edge, a tile row shot with no dialog over
 *   it, verifyCharts on every tile, the horā tile's runs and rows;
 * - an unknown-time chart's sixteen vargas on screen: verifyChartVaries on every chart tile and the same grammar on the
 *   horā tile (`checkHoraVaries`), by the engine's own keys.
 * Wave 2A residue (QA, rulings W8, W14, W16):
 * - "Same sign as D1" on an unknown-time chart: the oracle is the engine's comparison key every varga has
 *   (`vargas.<K>.<P>.sameAsD1`, `sameOpen`): the card's hollow marks and dotted counts, the Matrix outlines (Saturn's D2,
 *   D10 and D24 plain) and the enlarged tables' checks; an open "no" draws the dotted rule under an empty 12 px box;
 * - the enlarged D3 and D60 of an unknown-time chart, at 1440 and 1280, light and dark: each column's mark is its own
 *   engine key (the Lagna's Deity by `vargas.<K>.As`; the Nature by `vargas.shashtiamsa.<P>.nature` where listed);
 * - the horā tile's rules as painted (`horaRulePixels`): whole device rows, no fringe, whole dots, as the charts'.
 */

import { verifyChartVaries } from '../lib/charts.mjs'
import { decodePng } from './strength.mjs'

/** The engine's varga method ids (VargaChart.method): never shown as text. */
/** The unknown-time title of the shared varies mark (planetFacts VARIES_TITLE, ruling W16). */
const VARIES_TITLE = 'The birth time is unknown: this is the working chart’s value, and it changes with the birth time.'
const METHOD_IDS = /\b(parashara|parivritti|pvrEvenReverse|kashinatha|suprajarama|jagannatha|somanatha|fromAries|pvr|navaNavamsa|d9ThenD12|d12ThenD9|d12ThenD12|ownSignForward)\b/
const SHODASHA = ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']
const GRAHAS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
const POINTS = ['As', ...GRAHAS]
/** The signs in English, by the engine's 0-based sign (model/names `signEnglish`, the Matrix cells' and the horā figure's words). */
const SIGN_EN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
/** Each point as the Matrix cells name it (vargaView `pointWord`). */
const POINT_WORD = { As: 'Lagna', Su: 'Sun', Mo: 'Moon', Ma: 'Mars', Me: 'Mercury', Ju: 'Jupiter', Ve: 'Venus', Sa: 'Saturn', Ra: 'Rāhu', Ke: 'Ketu' }

/**
 * The Matrix as read (`rows`: per point in POINTS order, per varga in SHODASHA order, each cell's aria-label and its
 * `same` class) against the engine's signs (`engineVargas`): each cell names its point, its varga and the engine's sign
 * (`<Point> in <Dn>: <Sign>`, then its other facts after a comma; `not charted` where the engine has none), and is
 * outlined exactly where that sign is the point's D1 sign, the D1 column never. The Lagna's row included.
 */
function matrixOffences(rows, eng) {
  const out = []
  if (rows.length !== POINTS.length) out.push(`${rows.length} rows for ${POINTS.length} points`)
  rows.forEach((r, i) => {
    const p = POINTS[i]
    if (r.cells.length !== SHODASHA.length) out.push(`${p}: ${r.cells.length} cells`)
    r.cells.forEach((c, j) => {
      const v = SHODASHA[j]
      const sign = eng.signs[v]?.[p]
      const want = `${POINT_WORD[p]} in ${v}: ${sign === undefined ? 'not charted' : SIGN_EN[sign]}`
      const label = c.label ?? ''
      if (label !== want && !label.startsWith(`${want}, `)) out.push(`${p} ${v}: “${label}” for the engine's “${want}”`)
      const same = v !== 'D1' && sign !== undefined && sign === eng.signs.D1?.[p]
      if (c.same !== same) out.push(`${p} ${v}: ${c.same ? 'outlined' : 'not outlined'} where the engine's ${SIGN_EN[sign] ?? 'no sign'} ${same ? 'is' : 'is not'} the D1 sign`)
    })
  })
  return out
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

/**
 * The e2e chart (the new-chart step's Chennai 1980, the same input as ctx.engine) under the current calculation
 * settings: varga signs and Ṣaṣṭyaṃśa names. Throws when the new-chart step did not open that chart (ctx.engine unset):
 * the chart on screen is then another one and a comparison would mean nothing.
 */
async function engineVargas(ctx) {
  const { page } = ctx
  if (!ctx.engine) throw new Error('the e2e chart was not created (new-chart step), so there is no engine result to compare with')
  return page.evaluate(async () => {
    const api = window.jyotish
    const s = await api.getSettings()
    const places = await api.searchPlaces({ query: 'Chennai', limit: 5 })
    const place = places.value.find((p) => p.name === 'Chennai')
    const r = await api.computeChart({
      input: {
        name: 'x',
        dateTime: {
          year: 1980,
          month: 3,
          day: 15,
          hour: 6,
          minute: 45,
          second: 0,
        },
        place,
        timeMode: 'zone',
      },
      settings: s.value.calc,
    })
    if (!r.ok) throw new Error(r.error.message)
    const signs = {}
    for (const [v, c] of Object.entries(r.value.vargas.charts)) signs[v] = Object.fromEntries(Object.entries(c.positions).map(([p, pos]) => [p, pos.sign]))
    return {
      signs,
      sa: Object.fromEntries(Object.entries(r.value.vargas.shashtiamsa).map(([p, x]) => [p, x.name])),
      natureSource: s.value.calc.vargas.shashtiamsa.natureSource,
    }
  })
}

/**
 * The unknown-time chart under the current calculation settings: its indeterminate keys, the engine's same-sign
 * comparisons (`vargas.vargottama`), the signs, and how many of the fifteen vargas the engine compares.
 */
/** The saved calculation settings once `done` holds for them (each save goes through the main process), or after 15 s. */
async function savedCalc(page, done) {
  const t0 = Date.now()
  for (;;) {
    const calc = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc)
    if (done(calc) || Date.now() - t0 > 15_000) return calc
    await page.waitForTimeout(150)
  }
}

async function utEngine(page, chartName = 'E2E Vargas unknown time') {
  return page.evaluate(async (name) => {
    const SH = ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']
    const api = window.jyotish
    const list = await api.listCharts()
    const id = list.value.find((c) => c.name === name)?.id
    const f = await api.loadChart(id)
    const s = await api.getSettings()
    const r = await api.computeChart({ input: f.value.input, settings: s.value.calc })
    if (!r.ok) throw new Error(r.error.message)
    const signs = {}
    for (const [v, c] of Object.entries(r.value.vargas.charts)) signs[v] = Object.fromEntries(Object.entries(c.positions).map(([p, pos]) => [p, pos.sign]))
    const vargottama = r.value.vargas.vargottama
    // arrows drawn per the Display markers
    return {
      timeKnown: f.value.input.timeKnown,
      keys: r.value.indeterminate ?? null,
      vargottama,
      signs,
      markers: s.value.display.markers,
      // the grahas the engine scored and grouped in the Ṣoḍaśavarga, in its order (the Viṃśopaka table's rows)
      vim: Object.keys(r.value.vargas.vimshopaka.shodasavarga ?? {}),
      // each scored graha's record (its score and grade) and the engine's day range of it (VA2), the Ṣoḍaśavarga
      vimRec: Object.fromEntries(Object.entries(r.value.vargas.vimshopaka.shodasavarga ?? {}).map(([p, v]) => [p, { score: v.score, grade: v.grade }])),
      vimDay: r.value.unknownTime?.vimshopakaDayRange?.shodasavarga ?? null,
      grading: s.value.calc.vargas.vimshopaka.grading,
      groups: Object.keys(r.value.vargas.amsaGroups.shodasavarga ?? {}),
      // of the fifteen Ṣoḍaśavarga after D1 (the card's columns); the engine also compares any extra varga ticked
      compared: SH.filter((v) => v !== 'D1' && vargottama[v] !== undefined).length,
    }
  }, chartName)
}

/**
 * The unknown-time oracle of the Viṃśopaka scores the view prints (ruling C7), independent of the engine's day range and
 * of the renderer's rule: the saved chart's input with the time known at every 3 hours of its birth day and its last
 * minute (the strata step's times), under the settings in force, and each scored graha's Ṣoḍaśavarga scores over them.
 */
async function vimDaySamples(page, chartName = 'E2E Vargas unknown time') {
  return page.evaluate(async (name) => {
    const api = window.jyotish
    const id = (await api.listCharts()).value.find((c) => c.name === name)?.id
    const input = (await api.loadChart(id)).value.input
    const settings = (await api.getSettings()).value.calc
    const out = {}
    for (const [hour, minute] of [[0, 0], [3, 0], [6, 0], [9, 0], [12, 0], [15, 0], [18, 0], [21, 0], [23, 59]]) {
      const r = await api.computeChart({ input: { ...input, timeKnown: true, dateTime: { ...input.dateTime, hour, minute, second: 0 } }, settings })
      if (!r.ok) throw new Error(r.error.message)
      for (const [p, v] of Object.entries(r.value.vargas.vimshopaka.shodasavarga ?? {})) (out[p] ??= []).push(v.score)
    }
    return out
  }, chartName)
}

// The enlarged table's "Same sign as D1" column: every check stands centred under the column's header (`.ico` is a
// block, which the cell's text-align never moved: the w2r f1 shots had it under the header's left edge), and every
// comparison the birth time decides, a check or a "no", carries the varies dotted rule under its 12 px box, centred,
// inside its row, with the unknown-time title, exactly where the engine says the comparison varies (`sameOpen`). A check
// has no text for an underline to run under: it was the varies grey alone, and colour is never the only signal.
// Updated (Wave 2A residue, QA, rulings W8 and W16): an open "no" drew nothing (a blank cell read as a settled "no"),
// and only the checks were read; the oracle is now the engine's key, so a missing or extra mark fails. `wantNo`: the
// varga has an open "no" to show.
async function checkSameChecks(ctx, dlg, label, keys, varga, { wantOpen = false, wantNo = false } = {}) {
  const k = new Set(keys)
  const chk = await dlg.evaluate((d, title) => {
    const th = d.querySelector('.vg-ptable thead th.vg-c')?.getBoundingClientRect()
    const out = []
    for (const tr of d.querySelectorAll('.vg-ptable tbody tr[data-point]')) {
      const td = tr.querySelector('td.vg-c')
      if (!td || !th) continue
      const svg = td.querySelector('svg')
      const box = svg ?? td.querySelector('.vg-nobox')
      const v = td.querySelector('.vg-varies')
      const row = tr.getBoundingClientRect()
      const r = box?.getBoundingClientRect() ?? null
      let rule = null
      if (v) {
        const a = getComputedStyle(v, '::after')
        const vr = v.getBoundingClientRect()
        const foot = vr.bottom - parseFloat(a.bottom)
        const left = vr.left + parseFloat(a.left)
        const w = parseFloat(a.width) || vr.width
        rule = { style: a.borderBottomStyle, w, below: r ? foot - r.bottom : NaN, inRow: foot <= row.bottom + 0.01, centre: r ? left + w / 2 - (r.left + r.width / 2) : NaN, titled: v.getAttribute('title') === title }
      }
      out.push({ p: tr.getAttribute('data-point'), yes: !!svg, box: !!box, off: r ? r.left + r.width / 2 - (th.left + th.width / 2) : null, rule, said: td.textContent.trim() })
    }
    return out
  }, VARIES_TITLE)
  const bad = []
  for (const c of chk) {
    const open = sameOpen(k, varga, c.p)
    if (!!c.rule !== open) bad.push(`${c.p} ${c.yes ? 'yes' : 'no'} drawn ${c.rule ? 'open' : 'fixed'}, the engine has it ${open ? 'open' : 'fixed'}`)
    if ((c.yes || c.rule) && (c.off === null || Math.abs(c.off) > 1)) bad.push(`${c.p} ${c.off === null ? 'no box' : `${c.off.toFixed(2)} px off centre`}`)
    if (!c.yes && !c.rule && c.box) bad.push(`${c.p}: a fixed "no" draws a box`)
    if (c.rule && !(c.rule.style === 'dotted' && c.rule.w >= 12 && c.rule.below >= 1 && c.rule.inRow && Math.abs(c.rule.centre) <= 0.5 && c.rule.titled)) bad.push(`${c.p} rule ${c.rule.style} ${c.rule.w} px, ${c.rule.below} px under, off ${c.rule.centre} px${c.rule.inRow ? '' : ', past its row'}${c.rule.titled ? '' : ', untitled'}`)
    const wantSaid = `${c.yes ? 'yes' : 'no'}${open ? ', varies with birth time' : ''}`
    if (c.said !== wantSaid) bad.push(`${c.p} said "${c.said}", want "${wantSaid}"`)
  }
  const openYes = chk.filter((c) => c.rule && c.yes).map((c) => c.p)
  const openNo = chk.filter((c) => c.rule && !c.yes).map((c) => c.p)
  ctx.check(
    chk.length > 0 && bad.length === 0 && (!wantOpen || openYes.length > 0) && (!wantNo || openNo.length > 0),
    `${label}: each "same sign" check is centred under its header (within 1 px), and every comparison the engine leaves open (${varga} .sameAsD1), a check or a "no", has the dotted rule under its 12 px box, centred, inside its row, titled and spoken (open checks: ${openYes.join(' ') || 'none'}; open "no": ${openNo.join(' ') || 'none'}; ${chk.map((c) => `${c.p} ${c.yes ? 'yes' : 'no'}${c.rule ? `? ${c.rule.w.toFixed(1)} px, ${c.rule.below.toFixed(1)} px under` : ''}`).join(', ')})${bad.length ? `; wrong: ${bad.join('; ')}` : ''}`,
  )
}

/**
 * The cells of the open dialog's table by their column (its header's text; the Rāśi header spans two: `Rāśi`, `Rāśi 2`),
 * each with its visible text, its spoken text, whether it carries the varies mark and whether the mark is titled.
 */
async function dialogCells(dlg) {
  return dlg.evaluate((d, title) => {
    const heads = []
    for (const th of d.querySelectorAll('.vg-ptable thead th')) {
      const name = th.textContent.trim()
      for (let i = 0; i < (th.colSpan || 1); i += 1) heads.push(i === 0 ? name : `${name} ${i + 1}`)
    }
    const shown = (el) => {
      const c = el.cloneNode(true)
      for (const h of c.querySelectorAll('.visually-hidden')) h.remove()
      return c.textContent.replace(/\s+/g, ' ').trim()
    }
    return Object.fromEntries(
      [...d.querySelectorAll('.vg-ptable tbody tr[data-point]')].map((tr) => [
        tr.getAttribute('data-point'),
        Object.fromEntries(
          [...tr.children].map((c, i) => {
            const m = c.querySelector('.vg-varies')
            return [heads[i] ?? `col ${i}`, { text: shown(c), said: c.textContent.replace(/\s+/g, ' ').trim(), open: !!m, titled: !m || m.getAttribute('title') === title }]
          }),
        ),
      ]),
    )
  }, VARIES_TITLE)
}

/**
 * The Same-sign card's marks against the engine: hollow (`vary`) where the engine's comparison key is open (`sameOpen`),
 * else filled as it compares; each row's count dotted (and said to vary) exactly where one of its marks is hollow.
 * Updated (Wave 2A residue, QA, ruling W14): the oracle was `vargas.vargottama.<K>.<P>`, which the engine lists only for
 * the vargas it compares (D9 by default), and the counts were not read (Venus's D45 count was plain).
 */
async function sameSignMarks(page, eng) {
  const SH = ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']
  const PTS = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
  const rowsDrawn = await page.locator('.tab-panel:visible .view-vargas.vg-root .xcard .sd').evaluateAll((rows) =>
    rows.map((r) => ({
      dots: [...r.querySelectorAll('.dots i')].map((i) => i.className),
      count: !!r.querySelector('.r.num.vg-varies'),
      said: /; varies with birth time in /.test(r.querySelector('.visually-hidden')?.textContent ?? ''),
    })),
  )
  const k = new Set(eng.keys ?? [])
  const out = { rows: rowsDrawn.length, bad: [], hollow: 0, engine: 0, signRule: 0, counts: 0, beyondD9: 0 }
  PTS.forEach((p, r) => {
    let any = false
    SH.forEach((v, i) => {
      const open = sameOpen(k, v, p)
      const same = eng.vargottama[v]?.[p] ?? eng.signs[v]?.[p] === eng.signs.D1?.[p]
      const want = open ? 'vary' : same ? 'on' : ''
      const got = rowsDrawn[r]?.dots[i] ?? null
      if (open) {
        out.engine += 1
        any = true
        if (v !== 'D9') out.beyondD9 += 1
      }
      if (got === 'vary') out.hollow += 1
      if (v !== 'D1' && (k.has(`vargas.D1.${p}`) || k.has(`vargas.${v}.${p}`))) out.signRule += 1
      if (got !== want) out.bad.push(`${p} ${v} ${got || 'plain'}≠${want || 'plain'}`)
    })
    if (any) out.counts += 1
    if (rowsDrawn[r]?.count !== any || rowsDrawn[r]?.said !== any) out.bad.push(`${p} count ${rowsDrawn[r]?.count ? 'dotted' : 'plain'}${rowsDrawn[r]?.said ? ', said to vary' : ''}, want ${any ? 'dotted and said' : 'plain'}`)
  })
  return out
}

/** The Ṣoḍaśavarga grid against the canvas: its height, a cell's, a chart's, its top and the canvas left under it. */
/**
 * One sign column across screens (QA coh): the enlarged varga's sign column is headed as the Overview planet table's
 * (`Rāśi`), and each graha's sign is the planet table's own D9 cell in its text, weights and colours (abbreviation at
 * 500, then the name), read from this chart's Overview panel, which stays mounted while hidden. The dialog shows D9.
 * The dialog writes the sign in two cells under its one `Rāśi` header (colSpan 2: the abbreviation, then the name, so
 * the names line up, QA f1 item 6); their texts joined by a space are the planet table's cell's text.
 */
async function rasiCells(dlg) {
  return dlg.evaluate((d) => {
    const panel = [...document.querySelectorAll('.tab-panel')].find((t) => t.querySelector('.view-vargas.vg-root') && t.getClientRects().length > 0)
    const ov = panel?.parentElement?.querySelector('.view-overview .ptable')
    const heads = (t) => [...(t?.querySelectorAll('thead th') ?? [])].map((th) => th.textContent.replace(/\s+/g, ' ').trim())
    const ovHeads = heads(ov)
    const d9Col = ovHeads.indexOf('D9')
    // text, then the abbreviation's and the name's weight and colour: the same cell in both tables
    const cell = (td) => {
      const ab = td?.querySelector('.sab')
      const nm = ab?.nextElementSibling
      const st = (e) => (e ? `${getComputedStyle(e).fontWeight} ${getComputedStyle(e).color}` : null)
      return { text: td?.textContent.replace(/\s+/g, ' ').trim() ?? '', look: `${st(ab)} | ${st(nm)}` }
    }
    const ovD9 = {}
    for (const tr of ov?.querySelectorAll('tbody tr') ?? []) {
      const p = tr.querySelector('[data-graha]')?.getAttribute('data-graha')
      const td = tr.children[d9Col]
      // a selected planet-table row is set in --text-1 throughout: its colours are not the resting cell's
      if (p && td) ovD9[p] = { ...cell(td), sel: tr.classList.contains('sel') }
    }
    const t = d.querySelector('.vg-ptable')
    const col = heads(t).indexOf('Rāśi')
    const span = t?.querySelectorAll('thead th')[col]?.colSpan ?? 0
    // the two cells: the abbreviation's `.sab` (none where the name is written once) and the name, inside the name cell's
    // varies wrapper where the birth time decides the sign
    const two = (tr) => {
      const ab = tr.children[col]
      const nmCell = tr.children[col + 1]
      const nm = [...(nmCell?.querySelectorAll('*') ?? [])].find((e) => !e.classList.contains('vg-varies') && !e.closest('.visually-hidden')) ?? null
      const st = (e) => (e ? `${getComputedStyle(e).fontWeight} ${getComputedStyle(e).color}` : null)
      const sab = ab?.querySelector('.sab') ?? null
      const text = [ab, nmCell].map((c) => c?.textContent.replace(/\s+/g, ' ').trim() ?? '').filter((x) => x !== '').join(' ')
      return { text, look: sab ? `${st(sab)} | ${st(nm)}` : `${null} | ${null}`, cells: `${ab?.className ?? ''}/${nmCell?.className ?? ''}` }
    }
    const rows = [...(t?.querySelectorAll('tbody tr[data-point]') ?? [])].map((tr) => ({ p: tr.getAttribute('data-point'), ...two(tr) }))
    return { ovRasi: ovHeads[1] ?? null, d9Col, dlgHeads: heads(t), col, span, rows, ovD9 }
  })
}

function checkRasi(ctx, rasi, where) {
  const rasiBad = rasi.rows.filter(
    (r) => r.text !== rasi.ovD9[r.p]?.text || (!rasi.ovD9[r.p]?.sel && r.look !== rasi.ovD9[r.p]?.look) || !/^500 /.test(r.look) || r.cells !== 'vg-sab/vg-sname',
  )
  ctx.check(
    rasi.ovRasi === 'Rāśi' && rasi.col === 1 && rasi.span === 2 && !rasi.dlgHeads.includes('Sign') && rasi.d9Col > 0 && rasi.rows.length === 10 && rasiBad.length === 0,
    `${where}: the enlarged D9's sign column is "Rāśi", as the Overview planet table's, and each cell is that table's D9 cell in its text, weights and colours (abbreviation 500, then the name) (${rasi.rows.map((r) => `${r.p} ${r.text}`).join(', ')}; ${rasi.rows[0]?.look}${rasiBad.length ? `; differ: ${rasiBad.map((r) => `${r.p} "${r.text}" ${r.look} vs "${rasi.ovD9[r.p]?.text}" ${rasi.ovD9[r.p]?.look}`).join(', ')}` : ''})`,
  )
}

async function gridFit(page) {
  return page.locator('.tab-panel:visible .view-vargas.vg-root section[aria-label="Ṣoḍaśavarga"] .vgrid').evaluate((g) => {
    const r = g.getBoundingClientRect()
    const ws = g.closest('.workspace').getBoundingClientRect()
    const cell = g.children[0].getBoundingClientRect().height
    return {
      height: r.height,
      cell,
      chart: g.querySelector('.vchart').getBoundingClientRect().height,
      top: r.top - ws.top,
      spare: Math.round((ws.bottom - r.bottom) * 10) / 10,
      inline: !!document.querySelector('.tab-panel:not([hidden]) .vg-inline'),
      banner: !!document.querySelector('.wbanner'),
    }
  })
}

/**
 * The Ṣoḍaśavarga grid's shape for the one-screen note: its columns, the gap between the first row's frames, its rows,
 * height and row pitch, the canvas left under it, and whether the inspector is docked or a banner shown.
 */
async function gridShape(page) {
  const fit = await gridFit(page)
  const shape = await page.locator('.tab-panel:visible .view-vargas.vg-root section[aria-label="Ṣoḍaśavarga"] .vgrid').evaluate((g) => {
    const cols = getComputedStyle(g).gridTemplateColumns.split(' ').length
    const frames = [...g.querySelectorAll('.vcell[data-varga-cell] svg rect.frame')].map((f) => f.getBoundingClientRect())
    const row = frames.filter((f) => Math.abs(f.top - frames[0].top) < 0.5).sort((a, b) => a.left - b.left)
    const tops = new Set([...g.children].map((c) => Math.round(c.getBoundingClientRect().top)))
    return { cols, gutter: row.length > 1 ? Math.round((row[1].left - row[0].right) * 10) / 10 : null, rows: tops.size, inspector: [...document.querySelectorAll('.inspector')].some((i) => i.getClientRects().length > 0) }
  })
  return { ...fit, ...shape }
}

/**
 * The one-screen note (not a check: DESIGN 08's one screen against whole tiles, every graha drawn, is the orchestrator's
 * ruling, U8.md §3 "One edge"): the grid's edge, columns and the gap between them, rows, height and the room left.
 */
function gridNote(tag, edge, g) {
  return (
    `  note ${tag}, inspector ${g.inspector ? 'docked' : 'hidden'}, ${g.banner ? 'a banner shown' : 'no banner'}: edge ${edge}, ${g.cols} columns ${g.gutter ?? '?'} px apart, ${g.rows} rows, ` +
    `grid ${g.height} px of rows ${g.cell} px; ${g.spare >= 0 ? `fits one screen, ${g.spare} px left under it` : `does not fit one screen, ${-g.spare} px below the canvas`}`
  )
}

/**
 * One edge line (redesign U8 §1.2): the canvas's content edges against the outer chart frames' centre lines (grid and
 * extras), the Viṃśopaka table's ring centre, the headings and the note; and the two cards against the chart frames of
 * their row and column (a card's box is half a pixel inside the frame's centre lines, its ring outside it). Lengths in
 * CSS px, rounded to 0.01.
 */
async function edgeLine(page) {
  return page.locator(ROOT).evaluate((root) => {
    const r2 = (x) => Math.round(x * 100) / 100
    const ws = root.closest('.workspace')
    const wr = ws.getBoundingClientRect()
    const cs = getComputedStyle(ws)
    const l = wr.left + parseFloat(cs.paddingLeft)
    const r = wr.left + ws.clientLeft + ws.clientWidth - parseFloat(cs.paddingRight)
    const off = []
    const near = (what, got, want) => {
      if (Math.abs(got - want) > 0.1) off.push(`${what} ${r2(got)}≠${r2(want)}`)
    }
    for (const g of root.querySelectorAll('.vgrid')) {
      const frames = [...g.querySelectorAll('svg rect.frame')].map((f) => f.getBoundingClientRect())
      if (!frames.length) continue
      near('first frame', Math.min(...frames.map((f) => f.left)), l)
      // the last column reaches the right edge once a row is full
      if (frames.length >= getComputedStyle(g).gridTemplateColumns.split(' ').length) near('last frame', Math.max(...frames.map((f) => f.right)), r)
    }
    for (const h of root.querySelectorAll('.vg-h2')) near(`heading "${h.textContent.trim().slice(0, 14)}"`, h.getBoundingClientRect().left, l)
    const ut = root.querySelector('.vg-ut')
    if (ut) near('note', ut.getBoundingClientRect().left, l)
    const inline = root.querySelector('.vg-inline')
    if (inline) near('Grid / Matrix row', inline.getBoundingClientRect().right, r)
    const vt = root.querySelector('.vg-vtable')
    if (vt) near('Viṃśopaka table ring', vt.getBoundingClientRect().left - 0.5, l)
    const mx = root.querySelector('table.vmatrix')
    if (mx) {
      near('matrix ring left', mx.getBoundingClientRect().left - 0.5, l)
      near('matrix ring right', mx.getBoundingClientRect().right + 0.5, r)
    }
    // the cards: rows by the frames' tops, columns by the frames' lefts, of the tiles. A card with no chart in its row
    // or column (a row of cards alone) is held to the frame a chart draws in its own cell. Updated (U8a Wave 2A f3): no
    // tile is drawn double any more (U8.md §3 "One edge"), so every tile is a card's possible partner
    const grid = root.querySelector('section[aria-label="Ṣoḍaśavarga"] .vgrid')
    const tiles = grid ? [...grid.querySelectorAll('.vcell[data-varga-cell]')].map((c) => ({ cell: c.getBoundingClientRect(), f: c.querySelector('svg rect.frame').getBoundingClientRect() })) : []
    const cards = grid ? [...grid.querySelectorAll('.xcard')] : []
    const ref = tiles[0]
    for (const card of cards) {
      const b = card.getBoundingClientRect()
      const cell = card.closest('.vcell').getBoundingClientRect()
      const row = tiles.find((t) => Math.abs(t.cell.top - cell.top) < 0.5)?.f ?? (ref && { top: cell.top + ref.f.top - ref.cell.top, bottom: cell.top + ref.f.bottom - ref.cell.top })
      const col = tiles.find((t) => Math.abs(t.cell.left - cell.left) < 0.5)?.f ?? (ref && { left: cell.left + ref.f.left - ref.cell.left, right: cell.left + ref.f.right - ref.cell.left })
      if (!row || !col) {
        off.push('no single chart in the grid to hold the cards to')
        continue
      }
      near('card top', b.top, row.top + 0.5)
      near('card bottom', b.bottom, row.bottom - 0.5)
      near('card left', b.left, col.left + 0.5)
      near('card right', b.right, col.right - 0.5)
    }
    return { l: r2(l), r: r2(r), cards: cards.length, off }
  })
}

/**
 * DESIGN 08: at 1440 × 900 and 1280 × 900, inspector hidden and no banner, the sixteen tiles and both cards fit the
 * canvas, with Grid / Matrix and Scheme in the view bar (the shell's slot after the chart style), not in a row at the
 * canvas's top.
 */
function oneScreen(ctx, w, h, fit) {
  ctx.check(
    fit.spare >= 0 && !fit.banner && !fit.inline,
    `at ${w} × ${h}, inspector hidden, no banner: the sixteen tiles and both cards fit the canvas, as DESIGN 08 (${fit.spare} px left under them; grid top ${fit.top.toFixed(0)} px; ` +
      `${fit.inline ? 'Grid / Matrix and Scheme in a row at the canvas top: the view bar slot is hidden' : 'Grid / Matrix and Scheme in the view bar'})`,
  )
}

/**
 * Every tile of both grids against the grid's one edge (U8.md §3 "One edge"; the view's `data-edge`, its search's
 * state and record `data-edge-log`): each tile's drawing edge s (a chart's or the horā figure's `data-s`) and its fit
 * where the search judged it (the verify() record's `fit`, judged at ChartView `fitEdge`), its cell against one track
 * and the row, its frame's centre lines (the SVG rect's box), its header's ends against them, and its place in the
 * grid (the grid's index, the DOM order).
 */
async function tileFit(page) {
  return page.locator(ROOT).evaluate((root) => {
    const r2 = (x) => Math.round(x * 100) / 100
    const tiles = []
    for (const [gi, g] of [...root.querySelectorAll('.vgrid')].entries()) {
      const cs = getComputedStyle(g)
      const tracks = cs.gridTemplateColumns.split(' ').map(parseFloat)
      const cells = [...g.querySelectorAll('.vcell[data-varga-cell]')]
      for (const c of cells) {
        // the Parāśara D2's two horās (figure.vg-hora) have no verify() record: their fit is that every token lies
        // inside its half's frame lines and no two tokens touch (horaFacts checks them against the engine)
        const hora = c.querySelector('figure.vg-hora')
        const f = hora ?? c.querySelector('figure.chart')
        const reg = hora ? null : (window.__chartVerify?.charts?.[f.getAttribute('data-verify')] ?? null)
        let horaFit = null
        if (hora) {
          const boxes = [...hora.querySelectorAll('.vg-hora-half')].flatMap((h) => {
            const hb = h.getBoundingClientRect()
            return [...h.querySelectorAll('.tk')].map((t) => ({ b: t.getBoundingClientRect(), hb }))
          })
          const inside = boxes.every(({ b, hb }) => b.left >= hb.left && b.right <= hb.right && b.top >= hb.top && b.bottom <= hb.bottom)
          const apart = boxes.every((x, i) => boxes.every((y, j) => j <= i || x.b.right <= y.b.left || y.b.right <= x.b.left || x.b.bottom <= y.b.top || y.b.bottom <= x.b.top))
          horaFit = boxes.length >= 10 && inside && apart
        }
        const r = c.getBoundingClientRect()
        const h = c.querySelector('.vcell-h').getBoundingClientRect()
        const fr = c.querySelector('svg rect.frame').getBoundingClientRect()
        tiles.push({
          grid: gi,
          v: c.getAttribute('data-varga-cell'),
          hora: !!hora,
          cls: c.className,
          s: Number(f.getAttribute('data-s')),
          sh: Number(f.getAttribute('data-sh') ?? f.getAttribute('data-s')),
          fit: hora ? horaFit : (reg?.fit ?? null),
          whole: hora ? horaFit : (reg?.whole ?? null),
          w: r2(r.width),
          track: r2(tracks[0]),
          cell: { left: r.left, top: r.top },
          frame: { left: fr.left, right: fr.right, top: fr.top, bottom: fr.bottom },
          ends: [r2(h.left - fr.left), r2(fr.right - h.right)],
        })
      }
    }
    return { edge: Number(root.getAttribute('data-edge')), state: root.getAttribute('data-edge-search'), log: root.getAttribute('data-edge-log') ?? '', tiles }
  })
}

/**
 * U8.md §3 "One edge" (U8a Wave 2A f3; replaces the double-tile check): every tile of the view is drawn at the grid's
 * one edge E, the least edge from the 202 px tile floor at which every chart tile is whole. The search has settled; its
 * record names, for every edge from 202 below E, a tile of this view not whole there, and E with none; every chart
 * tile's fit at E (ChartView `fitEdge` E, `onFit`) is whole and so is the drawing on screen; every tile is one track
 * wide, at s = E (the horā figure too); and each grid is a lattice read in BPHS order: the frames of a column share its
 * two lines and the frames of a row share its two, a tile later in the DOM is never drawn before an earlier one, and
 * each header ends on its frame's lines. Updated from `checkDouble` (a tile not whole at 202 drawn on two tracks and
 * two rows): its square was off its partners' lines by 9 to 21 px and dense flow drew D4 before D3 (QA U8a-q1, q2).
 */
function checkEdge(ctx, fit, where) {
  const { edge, state, log, tiles } = fit
  const off = []
  if (state !== 'settled') off.push(`search ${state}`)
  const charts = new Set(tiles.filter((t) => !t.hora).map((t) => t.v))
  const probes = log ? log.split(';').map((x) => ({ e: Number(x.split(':')[0]), not: (x.split(':')[1] ?? '').split(' ').filter(Boolean) })) : []
  const want = Array.from({ length: edge - 202 + 1 }, (_, k) => 202 + k)
  if (probes.map((p) => p.e).join(' ') !== want.join(' ')) off.push(`record edges ${probes.map((p) => p.e).join(' ')} (want ${want[0]} … ${edge})`)
  for (const p of probes.slice(0, -1)) if (!p.not.length || p.not.some((v) => !charts.has(v))) off.push(`at ${p.e} the record names ${p.not.join(' ') || 'no tile'} not whole`)
  if (probes.at(-1)?.not.length !== 0) off.push(`the edge taken, ${edge}, names ${probes.at(-1)?.not.join(' ')} not whole`)
  for (const t of tiles) {
    if (t.s !== edge || t.sh !== edge) off.push(`${t.v} drawn at ${t.s}×${t.sh}`)
    if (t.fit !== true || t.whole !== true) off.push(`${t.v} fit ${t.fit} whole ${t.whole} at ${edge}`)
    if (/is-double/.test(t.cls) || Math.abs(t.w - t.track) > 0.5) off.push(`${t.v} ${t.w} px wide in a ${t.track} px track`)
    if (t.ends.some((e) => Math.abs(e) > 0.1)) off.push(`${t.v} header ends ${t.ends.join(' / ')}`)
  }
  for (const g of new Set(tiles.map((t) => t.grid))) {
    const ts = tiles.filter((t) => t.grid === g)
    for (const a of ts) {
      for (const b of ts) {
        if (a === b) continue
        if (Math.abs(a.cell.left - b.cell.left) < 0.5 && (Math.abs(a.frame.left - b.frame.left) > 0.1 || Math.abs(a.frame.right - b.frame.right) > 0.1)) off.push(`${b.v} off ${a.v}'s column lines`)
        if (Math.abs(a.cell.top - b.cell.top) < 0.5 && (Math.abs(a.frame.top - b.frame.top) > 0.1 || Math.abs(a.frame.bottom - b.frame.bottom) > 0.1)) off.push(`${b.v} off ${a.v}'s row lines`)
      }
    }
    for (let i = 1; i < ts.length; i += 1) {
      const a = ts[i - 1].cell
      const b = ts[i].cell
      if (b.top < a.top - 0.5 || (Math.abs(b.top - a.top) < 0.5 && b.left < a.left)) off.push(`${ts[i].v} drawn before ${ts[i - 1].v}`)
    }
  }
  ctx.check(
    off.length === 0,
    `${where}: every tile is drawn at the grid's one edge ${edge}, the least at which every chart tile is whole (record ${log || 'none'}), one track wide, its fit whole there; each grid a lattice in BPHS order (${tiles.length} tiles${off.length ? `; wrong: ${[...new Set(off)].slice(0, 12).join('; ')}` : ''})`,
  )
  return edge
}

/**
 * The Parāśara D2 tile's two horās (U8.md §1.2, figure.vg-hora): its frame and dividing line, each half's sign,
 * caption, name and tokens, the Lagna lord's rule, the focus wash and the Tab stops; with D1's frame for the row line.
 */
async function horaFacts(page, setMode) {
  // the label language decides the captions' words (English `Sun’s horā`, IAST `Sūrya horā`). A caller that has just
  // set it passes it: the saved settings follow the screen only after the display-save debounce (300 ms), so reading
  // them right after a change lags one language behind (U8a-q3 L305, L358: IAST wanted while English was shown).
  const mode =
    setMode ??
    (await page.evaluate(async () => {
      const d = (await window.jyotish.getSettings()).value.display
      return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
    }))
  const facts = await page.locator(`${ROOT} section[aria-label="Ṣoḍaśavarga"] .vcell[data-varga-cell="D2"]`).evaluate((c) => {
    const fig = c.querySelector('figure.vg-hora')
    if (!fig) return null
    const r2 = (x) => Math.round(x * 100) / 100
    // a token's rules: its group in the figure's one rules SVG (model/horaRules; Updated, Wave 2A residue: each token's
    // rules were drawn in an SVG of its own, off the device grid), named by the token's id
    const rulesOf = (t, sel = 'line') => [...fig.querySelectorAll(`svg.vg-hora-rl g[data-tk="${CSS.escape(t.getAttribute('data-id') ?? '')}"] ${sel}`)]
    const fr = fig.querySelector('svg rect.frame').getBoundingClientRect()
    const ln = fig.querySelector('svg line.vg-hora-ln').getBoundingClientRect()
    const d1 = c.parentElement.querySelector('.vcell[data-varga-cell="D1"] svg rect.frame')?.getBoundingClientRect()
    const head = c.querySelector('.vcell-h').getBoundingClientRect()
    const halves = [...fig.querySelectorAll('.vg-hora-half')].map((h) => ({
      sign: Number(h.getAttribute('data-sign')),
      cap: h.querySelector('.vg-hora-cap').textContent.replace(/\s+/g, ' ').trim(),
      // the half's spoken name: `Sun’s horā, Leo, house 2; …` (its name, then its house and tokens)
      name: (h.getAttribute('aria-label') ?? '').replace(/, house \d+.*$/s, ''),
      said: h.getAttribute('aria-label') ?? '',
      house: Number((h.getAttribute('aria-label') ?? '').match(/, house (\d+)/)?.[1] ?? 0),
      tab: h.tabIndex,
      pressed: h.getAttribute('aria-pressed') === 'true',
      points: [...h.querySelectorAll('.tk')].map((t) => t.getAttribute('data-point') ?? t.textContent.trim()),
      // the Lagna lord's rule as drawn (model/horaRules: an SVG line, no longer a text-decoration)
      ll: [...h.querySelectorAll('.tk')].filter((t) => rulesOf(t, 'line.ll').length > 0).map((t) => t.getAttribute('data-point')),
      size: getComputedStyle(h.querySelector('.tk .ab') ?? h).fontSize,
    }))
    // the abbreviations' sizes beside a neighbouring tile's natal tokens (chartScene's class size at the grid's edge, in
    // every script): the first chart tile after D2 in BPHS order
    const sizes = (els) => [...new Set([...els].map((e) => getComputedStyle(e).fontSize))].sort().join(' ')
    const single = [...c.parentElement.querySelectorAll('.vcell[data-varga-cell]')].find((x) => x !== c && x.querySelector('figure.chart svg') && x.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_PRECEDING)
    const d3 = single?.querySelector('figure.chart svg') ?? null
    // Every R run against its token, as verifyCharts reads a chart's (U2 request, Wave 2A close: the run sat on its
    // token's baseline, `MaR` in Latin, a व on its graha's headline in Devanagari): both baselines (a 0 × 0 inline-block
    // probe stands on its parent's baseline), the lead between the two boxes, both sizes, and for a Devanagari run both
    // headlines (Chromium's ascent of व, a letter with nothing above its headline, in each run's computed face).
    const ink = document.createElement('canvas').getContext('2d')
    const fontOf = (st) => `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
    const baseOf = (el) => {
      const p = document.createElement('span')
      p.style.cssText = 'display:inline-block;width:0;height:0;margin:0;padding:0;border:0;vertical-align:baseline'
      el.appendChild(p)
      const y = p.getBoundingClientRect().top
      p.remove()
      return y
    }
    const ascentOf = (st, text) => {
      ink.font = fontOf(st)
      return ink.measureText(text).actualBoundingBoxAscent
    }
    const marks = [...fig.querySelectorAll('.tk')].flatMap((t) => {
      const a = t.querySelector('.ab')
      const m = t.querySelector('.mk')
      if (!a || !m) return []
      const as = getComputedStyle(a)
      const ms = getComputedStyle(m)
      const deva = /[ऀ-ॿ]/.test(m.textContent ?? '')
      return [
        {
          id: t.getAttribute('data-point') ?? t.getAttribute('data-id'),
          tok: a.textContent,
          mk: m.textContent,
          base: baseOf(a),
          y: baseOf(m),
          ab: parseFloat(as.fontSize),
          size: parseFloat(ms.fontSize),
          lead: m.getBoundingClientRect().left - a.getBoundingClientRect().right,
          deva,
          lang: m.getAttribute('lang'),
          headTok: deva ? ascentOf(as, 'व') : null,
          headMk: deva ? ascentOf(ms, 'व') : null,
        },
      ]
    })
    // Unknown birth time (UT-7, ruling W8), per token: its sign open (.vy) drawn grey with a dotted rule under its
    // abbreviation (the Lagna lord's own rule dotted instead), its R grey with it and never ruled; on a fixed sign an open
    // R (.mk.vy) grey over a dotted rule of its own; the colours against a plain token's and a plain R's. Updated (U8a
    // w2r #12): the rules are drawn as the charts draw theirs, an SVG line in the token's group of the figure's rules SVG
    // (`data-of` the abbreviation or the mark), dotted where it has a dash pattern; they were the browser's
    // text-decoration.
    const ruleOf = (t, of) => {
      const l = rulesOf(t, `line[data-of="${of}"]`)[0]
      if (!l) return null
      return getComputedStyle(l).strokeDasharray !== 'none' ? 'dotted' : 'solid'
    }
    // every dotted rule of the tile: whole dashes (k·(dash + gap) + dash, as the charts' verifyChartVaries reads theirs).
    // Updated (Wave 2A residue, QA): this also held each rule's start on the device grid by its layout box, which said
    // nothing of where it was painted (an SVG is painted from its origin snapped to the grid: every rule was drawn half
    // a device pixel off it, blurred, and passed). `horaRulePixels` reads the rules as painted.
    const tkOfLine = (l) => fig.querySelector(`.tk[data-id="${CSS.escape(l.closest('g[data-tk]')?.getAttribute('data-tk') ?? '')}"]`)
    const dotted = [...fig.querySelectorAll('svg.vg-hora-rl line')]
      .filter((l) => getComputedStyle(l).strokeDasharray !== 'none')
      .map((l) => {
        const [a, b] = getComputedStyle(l)
          .strokeDasharray.split(/[ ,]+/)
          .map(parseFloat)
        const len = Math.abs(Number(l.getAttribute('x2')) - Number(l.getAttribute('x1')))
        const q = (len - a) / (a + b)
        const t = tkOfLine(l)
        return {
          id: t?.getAttribute('data-point') ?? t?.getAttribute('data-id') ?? '?',
          cls: l.getAttribute('class'),
          len: r2(len),
          ok: q > 0.98 && Math.abs(q - Math.round(q)) < 0.02,
        }
      })
    const plainTk = [...fig.querySelectorAll('.tk:not(.vy):not(.dim):not(.sec):not(.as)')].find((t) => t.getAttribute('data-point'))
    const plainMk = [...fig.querySelectorAll('.tk:not(.vy):not(.dim) .mk:not(.vy)')][0]
    const greyable = (() => {
      const s = getComputedStyle(fig)
      return s.getPropertyValue('--text-3').trim() !== s.getPropertyValue('--text-2').trim()
    })()
    const toks = [...fig.querySelectorAll('.tk')].map((t) => {
      const m = t.querySelector('.mk')
      return {
        id: t.getAttribute('data-point') ?? t.getAttribute('data-id'),
        half: Number(t.closest('.vg-hora-half')?.getAttribute('data-sign')),
        open: t.classList.contains('vy'),
        grey: plainTk ? getComputedStyle(t).color !== getComputedStyle(plainTk).color : null,
        abRule: ruleOf(t, 'abbr'),
        ll: rulesOf(t, 'line.ll').length > 0,
        mk: m ? { open: m.classList.contains('vy'), grey: !greyable || !plainMk ? null : getComputedStyle(m).color !== getComputedStyle(plainMk).color, rule: ruleOf(t, 'mark') } : null,
      }
    })
    return {
      marks,
      toks,
      dotted,
      greyable,
      dpr: window.devicePixelRatio || 1,
      abSize: sizes(fig.querySelectorAll('.tk:not(.sec) > .ab')),
      d3Size: d3 ? sizes(d3.querySelectorAll('g.lbl[data-kind="natal"] text.tk')) : null,
      d3Varga: single?.getAttribute('data-varga-cell') ?? null,
      frame: [r2(fr.left), r2(fr.top), r2(fr.width), r2(fr.height)],
      // the grid's one edge (U8.md §3): the figure is drawn at it, as every chart tile
      edge: Number(c.closest('.vg-root')?.getAttribute('data-edge')),
      line: r2(ln.top - fr.top),
      d1Top: d1 ? r2(d1.top) : null,
      head: [r2(head.left - fr.left), r2(fr.right - head.right)],
      halves,
      stops: [...fig.querySelectorAll('.vg-hora-half')].filter((b) => b.tabIndex === 0).length,
      wash: [...fig.querySelectorAll('svg .vg-hora-wash')].map((w) => Number(w.getAttribute('data-sign'))),
      sel: [...fig.querySelectorAll('.tk.sel')].map((b) => b.getAttribute('data-point')),
      ring: [...fig.querySelectorAll('.tk.ring')].map((b) => b.getAttribute('data-point') ?? b.textContent.trim()),
      label: fig.getAttribute('aria-label'),
    }
  })
  return facts && { ...facts, mode }
}

/** The horā figure against the engine's D2 (0-based signs from engineVargas): every point in the half of its sign. */
function checkHora(ctx, h, eng, where) {
  const d2 = eng.signs.D2
  const off = []
  if (!h) off.push('no horā figure in the D2 tile')
  else {
    if (h.halves.map((x) => x.sign).join(' ') !== '5 4') off.push(`halves ${h.halves.map((x) => x.sign).join(' ')} (Leo, the Sun's, over Cancer, the Moon's)`)
    for (const p of POINTS) {
      const in1 = h.halves.find((x) => x.points.includes(p))
      if (!in1 || in1.sign !== d2[p] + 1) off.push(`${p} in ${in1?.sign ?? 'no half'}, engine D2 sign ${d2[p] + 1}`)
    }
    const drawn = h.halves.flatMap((x) => x.points)
    if (drawn.length !== POINTS.length) off.push(`${drawn.length} tokens (${drawn.join(' ')})`)
    // the Lagna lord's rule: the lord of the engine's D2 Lagna sign (Leo the Sun, Cancer the Moon)
    const lord = d2.As + 1 === 5 ? 'Su' : d2.As + 1 === 4 ? 'Mo' : null
    const ll = h.halves.flatMap((x) => x.ll)
    if (ll.join(' ') !== (lord ?? '')) off.push(`Lagna lord rule on ${ll.join(' ') || 'nothing'}, the D2 Lagna's lord is ${lord}`)
    // the captions in the label language; the halves' names in English, the sign's IAST beside it outside English
    const caps = h.halves.map((x) => x.cap).join(' | ')
    const want = { English: 'Le · Sun’s horā | Cn · Moon’s horā', IAST: 'Le · Sūrya horā | Cn · Candra horā', hi: 'सिं · सूर्य होरा | कर्क · चन्द्र होरा' }[h.mode]
    if (caps !== want) off.push(`captions ${caps} in ${h.mode} (want ${want})`)
    const signs = h.mode === 'English' ? ['Leo', 'Cancer'] : ['Siṃha (Leo)', 'Karka (Cancer)']
    if (h.halves.map((x) => x.name).join(' | ') !== `Sun’s horā, ${signs[0]} | Moon’s horā, ${signs[1]}`) off.push(`half names ${h.halves.map((x) => x.name).join(' | ')}`)
    // each half is the house its sign is from the D2 Lagna
    const houses = h.halves.map((x) => x.house).join(' ')
    const wantHouses = h.halves.map((x) => ((x.sign - 1 - d2.As + 12) % 12) + 1).join(' ')
    if (houses !== wantHouses) off.push(`halves spoken as houses ${houses}, from the D2 Lagna they are ${wantHouses}`)
    // Updated (U8a Wave 2A f3): the frame is the grid's one edge (202 at the tile floor; East's 206 for this chart, whose
    // D1 is whole from 206 at DPR 2), no longer 202 whatever the grid
    if (h.frame[2] !== h.edge || h.frame[3] !== h.edge) off.push(`frame ${h.frame[2]}×${h.frame[3]} at the grid's edge ${h.edge}`)
    // the tokens are the neighbouring tiles' size in every script (f4: Devanagari ones were 11 px beside D3's 10)
    if (!h.d3Size || h.abSize !== h.d3Size) off.push(`token size ${h.abSize} beside ${h.d3Varga}'s ${h.d3Size}`)
    if (h.d1Top === null || Math.abs(h.frame[1] - h.d1Top) > 0.1) off.push(`frame top ${h.frame[1]} against D1's ${h.d1Top}`)
    if (Math.abs(h.line - h.edge / 2) > 0.1) off.push(`dividing line ${h.line} px under the frame's top line (${h.edge / 2})`)
    if (h.head.some((e) => Math.abs(e) > 0.1)) off.push(`header ends ${h.head.join(' / ')} from the frame's lines`)
    if (h.stops !== 1) off.push(`${h.stops} Tab stops`)
    if (!h.label.endsWith(`Lagna ${SIGN_EN[d2.As]}`)) off.push(`label "${h.label}"`)
    off.push(...horaMarkOff(h))
  }
  ctx.check(
    off.length === 0,
    `${where}: the Parāśara D2 tile is its two horās, a ${h?.edge} px frame (the grid's edge) on the row's line halved at ${h ? h.edge / 2 : '?'}, the Sun's horā (Le) over the Moon's (Cn) captioned in the ${h?.mode} labels, each point in the half of its engine D2 sign, the Lagna lord's rule on the D2 Lagna's lord, one Tab stop, every R run on its class's rise (${h ? h.halves.map((x) => `${x.sign}: ${x.points.join(' ')}${x.ll.length ? ` (rule ${x.ll.join(' ')})` : ''}`).join(' | ') : 'none'}; ${h ? horaMarkSaid(h) : 'no runs'}${off.length ? `; wrong: ${off.join('; ')}` : ''})`,
  )
}

// The marker run's rise (DESIGN §4.3; layout.ts SUP_RISE, CAP_H, baselineRise, MK_LEAD_SUP), restated here as
// lib/charts.mjs restates it for the charts: a superscript rises 0.42 · 0.68 · 1.35 of its token's size after a 1 px
// lead; a Latin XS / S run rises until its capitals' top meets its token's (Inter's cap height 0.727 per em), at least
// 1 px, with no lead. A Devanagari run is a superscript in every class, its headline at least 2 px above its token's.
const SUP_RISE = 0.42 * 0.68 * 1.35
const CAP_H = 0.727
const DEVA_HEAD_STEP = 2
/** Chromium lays a box out in 1/64 px units: two of them is the most a measured baseline or edge can differ by. */
const LAYOUT_UNITS = 2 / 64

/** The horā figure's size class at the grid's edge (chartScene SIZE_TABLE: XS below 216, S below 324). */
const horaClass = (edge) => (edge < 216 ? 'XS' : edge < 324 ? 'S' : 'M+')

/** What is wrong with the horā figure's R runs (`horaFacts` marks): their rise, lead, size, language and headline step. */
function horaMarkOff(h) {
  const off = []
  const sc = horaClass(h.edge)
  for (const m of h.marks ?? []) {
    const sup = m.deva || sc === 'M+'
    // on the device grid, as a chart snaps its run's baseline (chartScene snapBase)
    const rise = Math.round((sup ? SUP_RISE * m.ab : Math.max(1, CAP_H * (m.ab - m.size))) * h.dpr) / h.dpr
    const lead = sup ? 1 : 0
    const at = `${m.tok}${m.mk}`
    if (Math.abs(m.base - m.y - rise) > LAYOUT_UNITS) off.push(`${at}: its run ${(m.base - m.y).toFixed(2)} px above its token's baseline, not ${rise.toFixed(2)} (${sup ? `SUP_RISE · ${m.ab}` : `baselineRise(${m.ab}, ${m.size})`} on the ${h.dpr}x device grid)`)
    if (Math.abs(m.lead - lead) > LAYOUT_UNITS) off.push(`${at}: ${m.lead.toFixed(2)} px between token and run, not ${lead}`)
    if (m.size < 10 - 0.01 || m.size > m.ab + 0.01) off.push(`${at}: the run at ${m.size} px beside a ${m.ab} px token`)
    if (m.deva && m.lang !== 'sa-Deva') off.push(`${at}: a Devanagari run under lang="${m.lang}"`)
    if (m.deva && m.base - m.headTok - (m.y - m.headMk) < DEVA_HEAD_STEP) off.push(`${at}: the run's headline ${(m.base - m.headTok - (m.y - m.headMk)).toFixed(2)} px above its token's (at least ${DEVA_HEAD_STEP}: one word otherwise)`)
  }
  return off
}

/** The horā figure's R runs in words: how many, risen how far, and the closest Devanagari headline step. */
function horaMarkSaid(h) {
  const ms = h.marks ?? []
  if (!ms.length) return 'no R run'
  const rises = [...new Set(ms.map((m) => (m.base - m.y).toFixed(2)))].join(' / ')
  const heads = ms.filter((m) => m.deva).map((m) => m.base - m.headTok - (m.y - m.headMk))
  return `${ms.length} R run(s) ${ms.map((m) => `${m.tok}${m.mk}`).join(' ')} risen ${rises} px at ${horaClass(h.edge)}${heads.length ? `, headlines ${Math.min(...heads).toFixed(2)} px apart at the closest` : ''}`
}

/**
 * The horā figure's rows (U2 request, Wave 2A close: "keep the row above clear"): each half's token box is narrowed for
 * the measurement to its widest token, so every token after the first stands in a row under another, and each R run's
 * ink top is measured against the ink foot of the row above it (its abbreviation's and its run's glyphs in their
 * computed faces, and the rule under the abbreviation where it carries one), then the box is put back. A superscript
 * keeps SUP_CLEAR from a glyph and LL_CLEAR from a rule (layout.ts `supExtra`, the pitch the charts keep); a run raised
 * to the cap line stays clear of the row above.
 */
async function horaRows(page) {
  return page.locator(`${ROOT} figure.vg-hora`).evaluate((fig) => {
    const ink = document.createElement('canvas').getContext('2d')
    const fontOf = (st) => `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
    const baseOf = (el) => {
      const p = document.createElement('span')
      p.style.cssText = 'display:inline-block;width:0;height:0;margin:0;padding:0;border:0;vertical-align:baseline'
      el.appendChild(p)
      const y = p.getBoundingClientRect().top
      p.remove()
      return y
    }
    // the rules drawn under a token's abbreviation or mark (model/horaRules: SVG lines, `data-of` the abbreviation or the
    // mark): the lowest stroke's foot (its centre line and half its width) below the token's top, read as the tokens
    // stand. Updated (U8a w2r #12: they were text-decorations; Wave 2A residue: they are drawn in the figure's one rules
    // SVG, placed from the tokens as laid out, so they do not follow the narrowed box below and are carried with their
    // token by this offset)
    const ruleFootBelow = (t, of) => {
      const lines = [...fig.querySelectorAll(`svg.vg-hora-rl g[data-tk="${CSS.escape(t.getAttribute('data-id') ?? '')}"] line[data-of="${of}"]`)]
      if (!lines.length) return null
      return Math.max(...lines.map((l) => l.getBoundingClientRect().top + parseFloat(getComputedStyle(l).strokeWidth) / 2)) - t.getBoundingClientRect().top
    }
    const metric = (el, below) => {
      const st = getComputedStyle(el)
      ink.font = fontOf(st)
      const m = ink.measureText(el.textContent ?? '')
      const base = baseOf(el)
      const r = el.getBoundingClientRect()
      const ruleFoot = below === null ? null : el.closest('.tk').getBoundingClientRect().top + below
      return { base, top: base - m.actualBoundingBoxAscent, foot: base + m.actualBoundingBoxDescent, ruleFoot, x0: r.left, x1: r.right }
    }
    const out = []
    for (const half of fig.querySelectorAll('.vg-hora-half')) {
      const box = half.querySelector('.vg-hora-toks')
      const tks = [...box.querySelectorAll('.tk')]
      if (tks.length < 2) continue
      const below = new Map(tks.map((t) => [t, { abbr: ruleFootBelow(t, 'abbr'), mark: ruleFootBelow(t, 'mark') }]))
      const was = box.style.cssText
      const widest = Math.max(...tks.map((t) => t.getBoundingClientRect().width))
      box.style.right = 'auto'
      box.style.width = `${Math.ceil(widest) + 1}px`
      const rows = tks.map((t) => {
        const a = metric(t.querySelector('.ab'), below.get(t).abbr)
        const mEl = t.querySelector('.mk')
        return { id: t.getAttribute('data-point') ?? t.getAttribute('data-id'), ab: a, mk: mEl ? metric(mEl, below.get(t).mark) : null, rowGap: parseFloat(getComputedStyle(box).rowGap) || 0 }
      })
      box.style.cssText = was
      for (let i = 1; i < rows.length; i += 1) {
        const r = rows[i]
        if (!r.mk) continue
        const above = rows[i - 1]
        if (above.ab.base > r.ab.base - 1) continue // the same row: not narrowed enough to wrap
        const glyphFoot = Math.max(above.ab.foot, above.mk?.foot ?? -Infinity)
        const ruleFoot = Math.max(above.ab.ruleFoot ?? -Infinity, above.mk?.ruleFoot ?? -Infinity)
        out.push({ half: Number(half.getAttribute('data-sign')), id: r.id, above: above.id, glyph: r.mk.top - glyphFoot, rule: Number.isFinite(ruleFoot) ? r.mk.top - ruleFoot : null, pitch: r.ab.base - above.ab.base, rowGap: r.rowGap })
      }
    }
    return out
  })
}

/** layout.ts SUP_CLEAR and LL_CLEAR: what a superscript keeps from the ink of the row above it, and from a rule there. */
const SUP_CLEAR = 0.5
const LL_CLEAR = 1.5

/**
 * `horaRows` against the charts' pitch: a superscript run (Devanagari in every class) keeps SUP_CLEAR from the glyphs of
 * the row above; a Latin run raised to the cap line stays clear of them. Every run keeps LL_CLEAR from a rule there.
 * Updated (U8a, w2r #12 / #25): a Latin run was asked only to clear a rule (0 px), while the rules were text-decorations
 * whose foot the packer did not model; with the rules drawn where the packer puts them (LL_Y, LL_W, snapped as a
 * chart's) and the pitch kept from the sizes drawn, a rule's clearance is the packer's LL_CLEAR for every run, as in the
 * charts (layout `llExtra`, `supExtra`; verify()'s "the rule under … crowds …").
 */
function checkHoraRows(ctx, rows, where, sup) {
  const off = []
  for (const r of rows) {
    const g = sup ? SUP_CLEAR : 0
    const l = LL_CLEAR
    if (r.glyph < g - LAYOUT_UNITS) off.push(`${r.id}'s run ${r.glyph.toFixed(2)} px under ${r.above}'s glyphs (want ${g})`)
    if (r.rule !== null && r.rule < l - LAYOUT_UNITS) off.push(`${r.id}'s run ${r.rule.toFixed(2)} px under ${r.above}'s rule (want ${l})`)
  }
  const glyphMin = rows.length ? Math.min(...rows.map((r) => r.glyph)) : NaN
  const ruled = rows.filter((r) => r.rule !== null)
  ctx.check(
    rows.length > 0 && off.length === 0,
    `${where}: with the horā's tokens one to a row, every R run keeps the row above clear (${rows.length} run(s) under a row, ${[...new Set(rows.map((r) => r.pitch.toFixed(2)))].join(' / ')} px between baselines, row gap ${[...new Set(rows.map((r) => r.rowGap))].join(' / ')} px; closest ${glyphMin.toFixed(2)} px to glyphs${ruled.length ? `, ${Math.min(...ruled.map((r) => r.rule)).toFixed(2)} px to a rule` : ''}${off.length ? `; wrong: ${off.join('; ')}` : ''})`,
  )
}

/** The engine lists a varga sign apart from its part (`vargas.<K>.<P>.sign`, unknown-time UT-7.2; U8a f2 request to ENGINE). */
function signKeyed(k) {
  return [...k].some((x) => /^vargas\.D\d+\.[A-Za-z]+\.sign$/.test(x))
}

/**
 * A point's sign in a varga is open (vargaView `signVaries`): D1 by `vargas.D1.<P>` (a walk over the signs), any other
 * varga by its sign-only key, or by the sign-and-part key `vargas.<K>.<P>` from an engine that lists no sign-only key
 * (open whenever the sign is: a "may vary", never a missed one).
 */
function vargaSignOpen(k, v, p) {
  if (v === 'D1') return k.has(`vargas.D1.${p}`)
  return k.has(`vargas.${v}.${p}${signKeyed(k) ? '.sign' : ''}`)
}

/**
 * Whether a point's sign in a varga is its D1 sign changes with the birth time (vargaView `sameSignVaries`): the engine's
 * comparison over the day, `vargas.<K>.<P>.sameAsD1` for every varga it charts, or the vargottama row's own key (the
 * same walk) for the vargas it compares (unknown-time UT-7.2). Never D1.
 */
function sameOpen(k, v, p) {
  return v !== 'D1' && (k.has(`vargas.${v}.${p}.sameAsD1`) || k.has(`vargas.vargottama.${v}.${p}`))
}

/** The engine lists the Ṣaṣṭyaṃśa's nature apart (`vargas.shashtiamsa.<P>.nature`; vargaView `natureKeyed`). */
function natureKeyed(k) {
  return [...k].some((x) => /^vargas\.shashtiamsa\.[A-Za-z]+\.nature$/.test(x))
}

/**
 * Unknown birth time on the horā tile (UT-7, ruling W8; it is no `figure.chart`, so verifyChartVaries does not read it):
 * a token is drawn open (grey where the theme greys, a dotted rule under its abbreviation, the Lagna lord's rule dotted
 * instead, spoken "sign varies") exactly where the engine leaves its D2 sign open (the sign-only key
 * `vargas.D2.<P>.sign`, the Lagna's `vargas.D2.As.sign`); its R greys with it and carries no rule of its own. On a fixed
 * sign the R is grey over a dotted rule of its own exactly where the engine leaves the graha's motion open
 * (`bodies.<P>.motion`). Each half is spoken with "(varies with birth time)" exactly when the D2 Lagna is open.
 * Updated (U8a Wave 2A close, QA): the oracle was `vargas.D2.<P>`, the sign AND the part, so the check enforced a false
 * mark: on this chart Saturn crosses from Virgo 0°01′ into Leo and keeps Cancer, the Moon's horā, all day (Virgo's first
 * half and Leo's second), and was drawn grey and spoken "sign varies". The tile states the sign alone, so the requirement
 * is the sign-only key, and Saturn is held fixed here while its sign-and-part key is open (`saFixed`). From an engine
 * that lists no sign-only key yet, the sign-and-part key stands in (vargaView `signVaries`), and `saFixed` fails.
 */
function checkHoraVaries(ctx, h, keys, where, saFixed = false) {
  const k = new Set(keys)
  const off = []
  let open = 0
  let marks = 0
  let marksOpen = 0
  if (!h) off.push('no horā figure')
  const keyed = signKeyed(k)
  const lagnaOpen = vargaSignOpen(k, 'D2', 'As')
  if (saFixed) {
    const sa = (h?.toks ?? []).find((t) => t.id === 'Sa')
    if (!k.has('vargas.D2.Sa') || k.has('vargas.D2.Sa.sign')) off.push(`the engine's keys for Saturn's D2: sign-and-part ${k.has('vargas.D2.Sa') ? 'open' : 'fixed'}, sign ${k.has('vargas.D2.Sa.sign') ? 'open' : 'fixed'} (want open, fixed: Cancer all day)`)
    if (!sa || sa.open) off.push(`Saturn ${sa ? 'drawn open' : 'not drawn'} in the Moon's horā, Cancer all day`)
  }
  for (const t of h?.toks ?? []) {
    if (!POINTS.includes(t.id)) continue
    const o = vargaSignOpen(k, 'D2', t.id)
    if (o) open += 1
    const ruleWant = o || (t.ll && lagnaOpen) ? 'dotted' : t.ll ? 'solid' : null
    if (t.open !== o) off.push(`${t.id} drawn ${t.open ? 'open' : 'fixed'}, the engine has its D2 sign ${o ? 'open' : 'fixed'}`)
    if (t.abRule !== ruleWant) off.push(`${t.id}: the rule under it ${t.abRule ?? 'none'}, want ${ruleWant ?? 'none'}`)
    // a fixed Lagna is in --lagna, not grey; any other fixed token in ink
    if (h.greyable && t.grey !== null && (o ? !t.grey : t.id !== 'As' && t.grey)) off.push(`${t.id} ${t.grey ? 'grey' : 'in ink'}`)
    if (t.mk) {
      const want = o || k.has(`bodies.${t.id}.motion`)
      marks += 1
      if (want) marksOpen += 1
      if (t.mk.grey !== null && t.mk.grey !== want) off.push(`${t.id}'s R ${t.mk.grey ? 'grey' : 'in ink'}, the engine has it ${want ? 'open' : 'fixed'}`)
      const mkRule = want && !o ? 'dotted' : null
      if (t.mk.rule !== mkRule) off.push(`${t.id}'s R: the rule under it ${t.mk.rule ?? 'none'}, want ${mkRule ?? 'none'}${o ? ' (its sign is open: its own underline says it)' : ''}`)
    }
  }
  // every dotted rule whole dashes, as the charts' (w2r #12: a 1 device px stub ended one); on the device grid as
  // painted: `checkHoraRulePixels`
  for (const d of h?.dotted ?? []) if (!d.ok) off.push(`${d.id}: a dotted ${d.cls} rule of ${d.len} px, not whole dashes`)
  if (!(h?.dotted ?? []).length) off.push('no dotted rule on the tile')
  for (const x of h?.halves ?? []) {
    const housed = new RegExp(`, house \\d+ \\(varies with birth time\\)`).test(x.said)
    if (housed !== lagnaOpen) off.push(`half ${x.sign} spoken ${housed ? 'with' : 'without'} "(varies with birth time)", the D2 Lagna ${lagnaOpen ? 'open' : 'fixed'}`)
    const said = x.said.split('(sign varies with birth time)').length - 1
    const want = (h.toks ?? []).filter((t) => t.half === x.sign && POINTS.includes(t.id) && vargaSignOpen(k, 'D2', t.id)).length
    if (said !== want) off.push(`half ${x.sign} speaks ${said} open sign(s), the engine ${want}`)
  }
  ctx.check(
    !!h && off.length === 0,
    `${where}: the horā tile draws ${open} token(s) open exactly where the engine leaves the D2 sign open, by its ${keyed ? 'sign-only key' : 'sign-and-part key (the engine lists no sign-only key)'} (${(h?.toks ?? []).filter((t) => t.open).map((t) => t.id).join(' ') || 'none'}${saFixed ? '; Saturn fixed, Cancer all day, its sign-and-part key open' : ''}), the D2 Lagna ${lagnaOpen ? 'open' : 'fixed'}; ${marks} R run(s), ${marksOpen} grey exactly where the motion or the sign is open, ruled only on a fixed sign${h?.greyable ? '' : ' (Increase Contrast: the rules alone)'}; ${(h?.dotted ?? []).length} dotted rule(s), each whole dashes (${(h?.dotted ?? []).map((d) => `${d.id} ${d.cls} ${d.len}`).join(', ')})${off.length ? `; wrong: ${off.join('; ')}` : ''}`,
  )
}

/**
 * Every rule of the horā tile as painted (Wave 2A residue, QA): the figure shot with its halves' contents hidden
 * (visibility, so nothing moves: no glyph ink near a rule), and each rule read in device pixels against the chart's
 * ground, as the charts' crisp rules are drawn (a D1 tile's dotted rule: 2 × 2 device px dots at DPR 2). Each line's
 * layout box gives the band to read (its centre line ± its half width and 1.5 px, its span ± 0.5 px: a snapped SVG
 * origin moves a painted line by under half a device pixel); in it a pixel is ink (`t` > 0.8), ground (< 0.2) or fringe
 * (between), `t` its colour's share of the way from the ground to the rule's stroke.
 */
async function horaRulePixels(page) {
  const fig = page.locator(`${ROOT} figure.vg-hora`)
  const facts = await fig.evaluate((f) => {
    const st = document.createElement('style')
    st.id = 'e2e-hora-rules-only'
    st.textContent = 'figure.vg-hora .vg-hora-half > * { visibility: hidden !important; }'
    document.head.appendChild(st)
    const rgb = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
    const fr = f.getBoundingClientRect()
    const rules = [...f.querySelectorAll('svg.vg-hora-rl line')].map((l) => {
      const cs = getComputedStyle(l)
      const r = l.getBoundingClientRect()
      const tk = f.querySelector(`.tk[data-id="${CSS.escape(l.closest('g[data-tk]')?.getAttribute('data-tk') ?? '')}"]`)
      const dash = cs.strokeDasharray === 'none' ? null : cs.strokeDasharray.split(/[ ,]+/).map(parseFloat)
      return { id: tk?.getAttribute('data-point') ?? tk?.getAttribute('data-id') ?? '?', cls: l.getAttribute('class'), x1: r.left, x2: r.right, y: r.top + r.height / 2, w: parseFloat(cs.strokeWidth), dash, ink: rgb(cs.stroke) }
    })
    return { box: { x: fr.left, y: fr.top, w: fr.width, h: fr.height }, ground: rgb(getComputedStyle(f.querySelector('svg.vg-hora-svg rect.vg-hora-bg')).fill), rules, dpr: window.devicePixelRatio || 1 }
  })
  let img
  const clip = { x: Math.floor(facts.box.x), y: Math.floor(facts.box.y), width: Math.ceil(facts.box.w) + 2, height: Math.ceil(facts.box.h) + 2 }
  try {
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    img = decodePng(await page.screenshot({ clip }))
  } finally {
    await page.evaluate(() => document.getElementById('e2e-hora-rules-only')?.remove())
  }
  const k = img.w / clip.width
  const out = []
  for (const r of facts.rules) {
    const d = r.ink.map((v, i) => v - facts.ground[i])
    const dd = d.reduce((a, v) => a + v * v, 0) || 1
    const t = (x, y) => img.px(x, y).reduce((a, v, i) => a + (v - facts.ground[i]) * d[i], 0) / dd
    const cx0 = Math.max(0, Math.round((r.x1 - 0.5 - clip.x) * k))
    const cx1 = Math.min(img.w, Math.round((r.x2 + 0.5 - clip.x) * k))
    const ry0 = Math.max(0, Math.floor((r.y - r.w / 2 - 1.5 - clip.y) * k))
    const ry1 = Math.min(img.h, Math.ceil((r.y + r.w / 2 + 1.5 - clip.y) * k))
    const rows = []
    for (let y = ry0; y < ry1; y++) {
      let ink = 0
      let fringe = 0
      const cols = []
      for (let x = cx0; x < cx1; x++) {
        const v = t(x, y)
        if (v > 0.8) {
          ink++
          cols.push(x)
        } else if (v >= 0.2) fringe++
      }
      if (ink || fringe) rows.push({ y, ink, fringe, cols: cols.join(' ') })
    }
    // the dots (or the one solid run) along the band's first inked row: runs of inked columns
    const core = rows.filter((q) => q.ink > 0)
    const runs = []
    if (core[0]) {
      const xs = core[0].cols.split(' ').map(Number)
      for (const x of xs) {
        const last = runs.at(-1)
        if (last && x === last[1]) last[1] = x + 1
        else runs.push([x, x + 1])
      }
    }
    const bad = []
    const wantRows = r.w * k
    const wantDash = r.dash ? r.dash[0] * k : null
    const len = r.x2 - r.x1
    const wantDots = r.dash ? Math.round((len - r.dash[0]) / (r.dash[0] + r.dash[1])) + 1 : 1
    const contiguous = rows.every((q, i) => i === 0 || q.y === rows[i - 1].y + 1)
    if (Number.isInteger(wantRows)) {
      if (rows.length !== wantRows || core.length !== wantRows || !contiguous) bad.push(`${rows.length} row(s) with ink (${core.length} inked), want ${wantRows} fully inked rows`)
      const frayed = rows.filter((q) => q.fringe > 0 || q.ink === 0)
      if (frayed.length) bad.push(`fringe in ${frayed.length} row(s) (${frayed.map((q) => `row ${q.y - ry0}: ${q.ink} ink, ${q.fringe} fringe`).join('; ')})`)
      if (core.some((q) => q.cols !== core[0]?.cols)) bad.push('its rows unlike')
    }
    if (wantDash !== null && Number.isInteger(wantDash)) {
      const wrong = runs.filter(([a, b]) => b - a !== wantDash)
      if (wrong.length || runs.length !== wantDots) bad.push(`${runs.length} dot(s) of ${[...new Set(runs.map(([a, b]) => b - a))].join('/')} column(s), want ${wantDots} of ${wantDash}`)
    }
    if (!r.dash && Number.isInteger(len * k) && (runs.length !== 1 || runs[0][1] - runs[0][0] !== Math.round(len * k))) bad.push(`a solid run of ${runs.map(([a, b]) => b - a).join(' + ')} column(s), want ${Math.round(len * k)}`)
    out.push({ id: r.id, cls: r.cls, w: r.w, dash: r.dash, rows: rows.length, dots: runs.length, dot: runs[0] ? runs[0][1] - runs[0][0] : 0, bad })
  }
  return { dpr: facts.dpr, k, rules: out }
}

/** `horaRulePixels` held to the charts' crisp rules: whole device rows, no fringe, whole dots. */
function checkHoraRulePixels(ctx, px, where, wantDotted) {
  const off = px.rules.filter((r) => r.bad.length).map((r) => `${r.id} ${r.cls}: ${r.bad.join(', ')}`)
  const dotted = px.rules.filter((r) => r.dash)
  ctx.check(
    px.rules.length > 0 && off.length === 0 && (!wantDotted || dotted.length > 0),
    `${where}: every rule of the horā tile is painted on the device grid, as the charts' are (DPR ${px.dpr}): exactly w·dpr fully inked rows with no fringe row above or below, each dot dash·dpr columns wide, a solid rule whole columns end to end (${px.rules.map((r) => `${r.id} ${r.cls} ${r.rows} row(s)${r.dash ? `, ${r.dots} dot(s) of ${r.dot}` : `, ${r.dot} col(s)`}`).join('; ')}${off.length ? `; wrong: ${off.join('; ')}` : ''})`,
  )
}

/**
 * The keyboard's ring on a token with an R run (chart.css `.tring`: round the token's whole ink): ↓ through the Tab
 * stop's half, then the other, until a token with a run is ringed; the ring's inner edge (its ::after box less its
 * border) against the token's whole ink, measured here on its own: the abbreviation's and the run's glyphs (canvas
 * TextMetrics in each run's computed face, on its baseline as painted, a whole device pixel), the arrow's stroke
 * (chartScene's ±2.3 px, 0.72 … 0.06 ab, 1.3 px) and the rules drawn under it. Null when no token has a run. The ring
 * is left on for the caller's shot.
 */
async function ringOnRun(page) {
  const fig = page.locator(`${ROOT} figure.vg-hora`)
  await fig.locator('.vg-hora-half[tabindex="0"]').focus()
  for (let side = 0; side < 2; side += 1) {
    const n = await page.evaluate(() => document.activeElement?.querySelectorAll('.tk').length ?? 0)
    for (let i = 0; i < n; i += 1) {
      await page.keyboard.press('ArrowDown')
      await page.waitForTimeout(80)
      const got = await fig.evaluate((f) => {
        const t = f.querySelector('.tk.ring')
        const a = t?.querySelector('.ab')
        const m = t?.querySelector('.mk')
        if (!t || !a || !m) return null
        const dpr = window.devicePixelRatio || 1
        const snap = (v) => Math.round(v * dpr) / dpr
        const cv = document.createElement('canvas').getContext('2d')
        const baseOf = (el) => {
          const p = document.createElement('span')
          p.style.cssText = 'display:inline-block;width:0;height:0;margin:0;padding:0;border:0;vertical-align:baseline'
          el.appendChild(p)
          const y = p.getBoundingClientRect().top
          p.remove()
          return y
        }
        const glyphs = (el) => {
          const st = getComputedStyle(el)
          cv.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
          const mm = cv.measureText(el.textContent ?? '')
          const r = el.getBoundingClientRect()
          const ls = parseFloat(st.letterSpacing) || 0
          const base = snap(baseOf(el))
          return { x0: r.left - mm.actualBoundingBoxLeft, x1: r.right - ls - (mm.width - mm.actualBoundingBoxRight), y0: base - mm.actualBoundingBoxAscent, y1: base + mm.actualBoundingBoxDescent }
        }
        const boxes = [glyphs(a), glyphs(m)]
        const arw = t.querySelector(':scope > svg.arw')
        if (arw) {
          const q = arw.getBoundingClientRect()
          const ab = parseFloat(getComputedStyle(a).fontSize)
          const cx = q.left + q.width / 2
          const foot = snap(q.bottom)
          boxes.push({ x0: cx - 2.95, x1: cx + 2.95, y0: foot - 0.72 * ab - 0.65, y1: foot - 0.06 * ab + 0.65 })
        }
        for (const l of f.querySelectorAll(`svg.vg-hora-rl g[data-tk="${CSS.escape(t.getAttribute('data-id') ?? '')}"] line`)) {
          const q = l.getBoundingClientRect()
          const w = parseFloat(getComputedStyle(l).strokeWidth) / 2
          boxes.push({ x0: q.left, x1: q.right, y0: q.top - w, y1: q.top + w })
        }
        const ink = { x0: Math.min(...boxes.map((b) => b.x0)), x1: Math.max(...boxes.map((b) => b.x1)), y0: Math.min(...boxes.map((b) => b.y0)), y1: Math.max(...boxes.map((b) => b.y1)) }
        const r = t.getBoundingClientRect()
        const st = getComputedStyle(t, '::after')
        const bw = parseFloat(st.borderTopWidth)
        const ring = { top: r.top + parseFloat(st.top) + bw, left: r.left + parseFloat(st.left) + bw, right: r.right - parseFloat(st.right) - bw, bottom: r.bottom - parseFloat(st.bottom) - bw }
        return {
          id: t.getAttribute('data-point'),
          tok: `${a.textContent}${m.textContent}`,
          deva: a.getAttribute('lang') === 'sa-Deva',
          bw,
          dpr,
          clear: { top: ink.y0 - ring.top, left: ink.x0 - ring.left, right: ring.right - ink.x1, bottom: ring.bottom - ink.y1 },
        }
      })
      if (got) return got
    }
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowRight')
  }
  return null
}

/**
 * The ring on a token with a run stands 1 px clear of the token's whole ink on every side, the four clearances equal
 * within 0.5 px (each ring edge on the device grid: 1 px give or take half a device pixel).
 * Updated (U8a, w2r #26): the ring was sized from the token's HTML line box, and this asked only 1 px of clearance from
 * the abbreviation's and the run's boxes, which are their line boxes, taller than the ink: a Devanagari ring stood under
 * 1 px clear left and right of मंव and about 4 px above and below it, and passed. The requirement is the comment's own,
 * 1 px round the whole ink, so each side is held to it.
 */
function checkRing(ctx, r, where) {
  const tol = r ? 0.5 / r.dpr + LAYOUT_UNITS : 0
  const cs = r ? Object.values(r.clear) : []
  const ok = r !== null && cs.every((c) => Math.abs(c - 1) <= tol) && Math.max(...cs) - Math.min(...cs) <= 0.5 + LAYOUT_UNITS
  ctx.check(
    ok,
    `${where}: the keyboard's ring round a token with an R run stands 1 px round its whole ink, the four sides equal within 0.5 px (${r ? `${r.tok}${r.deva ? ' (Devanagari)' : ''}: ${Object.entries(r.clear).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')} px, ${r.bw} px ring` : 'no token with a run ringed'})`,
  )
}

/**
 * The marked values with Devanagari in them (ruling W18): in the open dialog's table each Rāśi name under the varies
 * mark, and in the Matrix each open sign whose abbreviation hangs below the line (ु / ू / ृ, the matras a 3 px rule ran
 * through). For each: its text, its box, its baseline (a 0 × 0 inline-block probe; in a Matrix cell the sign's text is
 * wrapped for the measure and put back), its cell's inner bottom, its ink and surface colours, and its underline offset.
 * A ringed Matrix cell (`.same`, `.ovar`) is read down to its ring's inner edge instead of its cell's (`ring`), so the
 * ring's own foot is never read as the rule and the rule must end above it (Wave 2A residue round 2: under चं D3 कुं
 * the rule lay on the ring's foot).
 */
function variesDevaBoxes() {
  const rgb = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
  const surface = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const bg = getComputedStyle(e).backgroundColor
      if (bg && bg !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(bg)) return rgb(bg)
    }
    return null
  }
  const probeAt = (parent, before) => {
    const z = document.createElement('i')
    Object.assign(z.style, { display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline' })
    parent.insertBefore(z, before)
    const y = z.getBoundingClientRect().top
    z.remove()
    return y
  }
  const out = []
  const box = (m, td, text, l, r, base, where) => {
    // a ring is the sign box's inset 1 px stroke (solid) or its 1 px outline drawn 1 px in (dotted): its inner edge
    const ring = td.matches('td.vm-c:is(.same, .ovar)') ? m.getBoundingClientRect().bottom - 1 : null
    out.push({
      where,
      text,
      l,
      r,
      base,
      bottom: ring ?? td.getBoundingClientRect().bottom - parseFloat(getComputedStyle(td).borderBottomWidth || '0'),
      ring: ring !== null,
      ink: rgb(getComputedStyle(m).color),
      surf: surface(td),
      offset: getComputedStyle(m).textUnderlineOffset,
      deva: true,
    })
  }
  const dlg = document.querySelector('[role="dialog"] .vg-ptable')
  for (const tr of dlg?.querySelectorAll('tbody tr[data-point]') ?? []) {
    const td = tr.querySelector('td.vg-sname')
    const m = td?.querySelector('.vg-varies')
    if (!m || !m.querySelector('[lang="sa-Deva"], [lang="hi"]')) continue
    const hidden = m.querySelector(':scope > .visually-hidden')
    const rg = document.createRange()
    rg.setStart(m, 0)
    if (hidden) rg.setEndBefore(hidden)
    else rg.setEnd(m, m.childNodes.length)
    const b = rg.getBoundingClientRect()
    box(m, td, rg.toString().replace(/\s+/g, ' ').trim(), b.left, b.right, probeAt(m, hidden), `${tr.getAttribute('data-point')} ${document.querySelector('[role="dialog"] figure.chart')?.getAttribute('data-varga')}`)
  }
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  for (const td of panel?.querySelectorAll('table.vmatrix td.vm-c.varies') ?? []) {
    const m = td.querySelector('.vm-s[lang="sa-Deva"]')
    const tn = m && [...m.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim())
    if (!tn || !/[ुूृ]/.test(tn.textContent)) continue
    const rg = document.createRange()
    rg.selectNodeContents(tn)
    const b = rg.getBoundingClientRect()
    const sp = document.createElement('span')
    m.insertBefore(sp, tn)
    sp.appendChild(tn)
    const base = probeAt(sp, null)
    m.insertBefore(tn, sp)
    sp.remove()
    box(m, td, tn.textContent.trim(), b.left, b.right, base, `matrix ${td.getAttribute('data-varga')} ${td.closest('tr')?.querySelector('th .visually-hidden')?.textContent ?? ''}`)
  }
  return out
}

/**
 * A marked value's dotted rule as drawn (strength.mjs `variesRule`, the U6 QA's reader): the band from the baseline to
 * the cell's inner bottom captured in device pixels; a pixel is ink past halfway from the surface toward the mark's ink.
 * The rule is the lowest pixel row a quarter or more ink across the text; the clear rows are the rows over its band with
 * no ink (the letters' lowest ink above them); the dots are read along the band's densest row. Null when no rule is in
 * the band (it ran past the cell's foot, or is not drawn).
 */
async function variesRule(page, b) {
  const clip = { x: Math.floor(b.l) - 2, y: Math.floor(b.base), width: Math.ceil(b.r) - Math.floor(b.l) + 4, height: Math.max(1, Math.floor(b.bottom) - Math.floor(b.base)) }
  const img = decodePng(await page.screenshot({ clip }))
  const k = img.w / clip.width
  const d = b.ink.map((v, i) => v - b.surf[i])
  const dd = d.reduce((a, v) => a + v * v, 0) || 1
  const t = (x, y) => img.px(x, y).reduce((a, v, i) => a + (v - b.surf[i]) * d[i], 0) / dd
  const x0 = Math.max(0, Math.round((b.l - clip.x) * k))
  const x1 = Math.min(img.w, Math.round((b.r - clip.x) * k))
  const rows = []
  for (let y = 0; y < img.h; y++) {
    let on = 0
    let any = 0
    for (let x = x0; x < x1; x++) {
      const v = t(x, y)
      if (v > 0.5) on++
      if (v > 0.2) any++
    }
    rows.push({ on, any })
  }
  const dense = (y) => rows[y].on >= 0.25 * (x1 - x0)
  let low = rows.length - 1
  while (low >= 0 && !dense(low)) low--
  if (low < 0) return null
  let top = low
  while (top > 0 && dense(top - 1)) top--
  let ym = top
  for (let y = top; y <= low; y++) if (rows[y].on > rows[ym].on) ym = y
  const overDots = (y) => {
    for (let x = x0; x < x1; x++) if (t(x, y) > 0.2 && t(x, ym) <= 0.2) return false
    return true
  }
  let edge = top - 1
  while (edge >= 0 && rows[edge].any > 0 && overDots(edge)) edge--
  let clear = 0
  for (let y = edge; y >= 0 && rows[y].any === 0; y--) clear++
  const runs = []
  let at = null
  for (let x = 0; x < img.w; x++) {
    const on = t(x, ym) > 0.5
    if (on && at === null) at = x
    if (!on && at !== null) {
      runs.push([at, x])
      at = null
    }
  }
  if (at !== null) runs.push([at, img.w])
  const css = (v) => Math.round((v / k + clip.x - b.l) * 100) / 100
  const w = b.r - b.l
  const cssRuns = runs.map(([s, e]) => [css(s), css(e)]).filter(([s, e]) => e > 0 && s < w)
  const gaps = cssRuns.slice(1).map(([s], i) => Math.round((s - cssRuns[i][1]) * 100) / 100)
  return {
    clear,
    clearPx: Math.round((clear / k) * 100) / 100,
    runs: cssRuns,
    maxGap: gaps.length ? Math.max(...gaps) : null,
    w: Math.round(w * 100) / 100,
    depth: Math.round((top / k + clip.y - b.base) * 100) / 100,
    foot: Math.round(((low + 1) / k + clip.y - b.base) * 100) / 100,
    room: Math.round((b.bottom - b.base) * 100) / 100,
  }
}

/**
 * Under a marked Devanagari value the dotted rule runs whole (ruling W18; strength.mjs `checkVariesRule`'s measure):
 * three dots or more, no gap between two dots wider than 2 px (a 1 px dotted rule's gaps are 1 px; skip-ink's cut round
 * a matra is 4 px or more), the first dot within 1.5 px of the text's left edge and the last within 2.5 px of its right,
 * a clear pixel row between the matras' lowest ink and the rule, and its foot inside the row. Returns the offences and
 * the readings.
 */
async function variesRuleOff(page, b) {
  if (!b.surf) return { off: `${b.where} "${b.text}": no surface under it`, said: null }
  const r = await variesRule(page, b)
  if (!r) return { off: `${b.where} "${b.text}": no dotted rule inside its row (offset ${b.offset})`, said: null }
  const first = r.runs.find(([, e]) => e > 0)
  const last = r.runs.filter(([s]) => s < r.w).at(-1)
  const bad = []
  if (r.clear < 1) bad.push('touches the matras')
  if (r.runs.length < 3) bad.push(`${r.runs.length} dots`)
  if (r.maxGap !== null && r.maxGap > 2) bad.push(`a ${r.maxGap} px gap`)
  if (!first || first[0] > 1.5) bad.push(`starts ${first?.[0] ?? '—'} px in`)
  if (!last || last[1] < r.w - 2.5) bad.push(`ends ${last ? Math.round((r.w - last[1]) * 100) / 100 : '—'} px short`)
  if (r.foot > r.room) bad.push(`its foot ${r.foot} px under the baseline, past the row's ${r.room}`)
  // a ringed cell: the rule ends 1 px or more above the ring's inner edge (`room` is down to that edge)
  if (b.ring && r.foot > r.room - 1) bad.push(`its foot ${r.foot} px under the baseline, ${Math.round((r.room - r.foot) * 100) / 100} px above the ring's inner edge at ${r.room} (1 px clear wanted)`)
  const said = `${b.where} "${b.text}" ${r.depth} px under the baseline (offset ${b.offset}), ${r.clearPx} px clear, ${r.runs.length} dots, widest gap ${r.maxGap} px over ${r.w} px, foot ${r.foot} of ${r.room} px${b.ring ? ' (to the ring)' : ''}`
  return { off: bad.length ? `${b.where} "${b.text}": ${bad.join(', ')} [${r.runs.map(([x, e]) => `${x}–${e}`).join(' ')}]` : null, said }
}

/**
 * Every ringed Matrix cell whose sign is marked (`.varies` and `.same` or `.ovar`), Latin or Devanagari: the sign's text
 * box, its baseline (the sign's text wrapped for a 0 × 0 probe and put back), the ring's inner edge (the sign box's foot
 * less its 1 px stroke), its ink and surface colours. `ringRuleOff` reads the rule between the two.
 */
function variesRingBoxes() {
  const rgb = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
  const surface = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const bg = getComputedStyle(e).backgroundColor
      if (bg && bg !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(bg)) return rgb(bg)
    }
    return null
  }
  const out = []
  // a sign's baseline: its text wrapped for a 0 × 0 inline-block probe, then put back
  const baseOf = (m) => {
    const tn = m && [...m.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim())
    if (!tn) return null
    const sp = document.createElement('span')
    m.insertBefore(sp, tn)
    sp.appendChild(tn)
    const z = document.createElement('i')
    Object.assign(z.style, { display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline' })
    sp.appendChild(z)
    const y = z.getBoundingClientRect().top
    z.remove()
    m.insertBefore(tn, sp)
    sp.remove()
    return y
  }
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  for (const td of panel?.querySelectorAll('table.vmatrix td.vm-c.varies:is(.same, .ovar)') ?? []) {
    const m = td.querySelector('.vm-s')
    const tn = m && [...m.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim())
    if (!tn) continue
    const rg = document.createRange()
    rg.selectNodeContents(tn)
    const b = rg.getBoundingClientRect()
    const base = baseOf(m)
    // the row's line: an unringed sign of the same row (the same script and size), where the row has one
    const plain = [...(td.closest('tr')?.querySelectorAll('td.vm-c:not(.same):not(.ovar) .vm-s') ?? [])].find((x) => x.textContent.trim() && x.textContent.trim() !== '—')
    const rowBase = plain ? baseOf(plain) : null
    const box = m.getBoundingClientRect()
    // on screen to be read: the sign's own cell is what the window shows at its middle and at the ring's foot (not the
    // time bar, the sticky header or another pane over it)
    const shown = (x, y) => {
      const hit = document.elementFromPoint(x, y)
      return !!hit && td.contains(hit)
    }
    const seen = shown((b.left + b.right) / 2, (box.top + box.bottom) / 2) && shown((b.left + b.right) / 2, box.bottom - 0.5)
    // an arrow beside the ring (full width) or stacked under it (the narrow container): clear of the ring's box
    const ar = td.querySelector('.vm-arrow')?.getBoundingClientRect()
    const arrowOff = !ar ? null : ar.top >= box.top + box.height / 2 ? Math.round((ar.top - box.bottom) * 100) / 100 : Math.round((ar.left - box.right) * 100) / 100
    out.push({
      seen,
      arrowOff,
      where: `matrix ${td.getAttribute('data-varga')} ${td.closest('tr')?.querySelector('th .visually-hidden')?.textContent ?? ''}${td.classList.contains('ovar') ? ' (dotted ring)' : ''}`,
      text: tn.textContent.trim(),
      l: b.left,
      r: b.right,
      base,
      bottom: box.bottom - 1,
      ring: true,
      boxH: Math.round(box.height * 100) / 100,
      lineOff: rowBase === null ? null : Math.round((base - rowBase) * 100) / 100,
      ink: rgb(getComputedStyle(m).color),
      surf: surface(td),
      offset: getComputedStyle(m).textUnderlineOffset,
    })
  }
  return out
}

/**
 * A ringed cell's dotted rule (Wave 2A residue round 2, rulings W16 and W18), read off one capture of the window by
 * Electron (webContents.capturePage, its scale the image's width over the window's CSS width: under a zoom factor
 * Playwright's capture clips to the CSS viewport measured in device pixels, harness `ctx.shot`): between the sign's baseline and the ring's inner edge, the rule is the lowest pixel row
 * inked a quarter or more across the sign (a pixel is ink past halfway from the surface toward the mark's ink), with
 * three dots or more along it, ending 1 px or more above the ring's inner edge, so the ring's foot is never read as
 * dotted nor the rule as the ring; an arrow keeps clear of the ring's box; the sign sits on its row's line.
 */
function ringRuleOff(img, k, b) {
  if (!b.seen) return { off: `${b.where} "${b.text}": not on screen to be read`, said: null }
  if (!b.surf) return { off: `${b.where} "${b.text}": no surface under it`, said: null }
  const d = b.ink.map((v, i) => v - b.surf[i])
  const dd = d.reduce((a, v) => a + v * v, 0) || 1
  const t = (x, y) => img.px(x, y).reduce((a, v, i) => a + (v - b.surf[i]) * d[i], 0) / dd
  const x0 = Math.round(b.l * k)
  const x1 = Math.round(b.r * k)
  const y0 = Math.round(b.base * k)
  const y1 = Math.floor(b.bottom * k) // the ring's inner edge: rows above it only
  let low = -1
  for (let y = y1 - 1; y >= y0 && low < 0; y--) {
    let on = 0
    for (let x = x0; x < x1; x++) if (t(x, y) > 0.5) on++
    if (on >= 0.25 * (x1 - x0)) low = y
  }
  if (low < 0) return { off: `${b.where} "${b.text}": no dotted rule above the ring's inner edge (offset ${b.offset}, ring box ${b.boxH} px)`, said: null }
  let top = low
  const dense = (y) => {
    let on = 0
    for (let x = x0; x < x1; x++) if (t(x, y) > 0.5) on++
    return on >= 0.25 * (x1 - x0)
  }
  while (top - 1 >= y0 && dense(top - 1)) top--
  let dots = 0
  let was = false
  for (let x = x0; x < x1; x++) {
    const on = t(x, low) > 0.5
    if (on && !was) dots++
    was = on
  }
  const r2 = (v) => Math.round(v * 100) / 100
  const depth = r2(top / k - b.base)
  const foot = r2((low + 1) / k - b.base)
  const room = r2(b.bottom - b.base)
  const bad = []
  if (dots < 3) bad.push(`${dots} dots`)
  if (room - foot < 1 - 0.01) bad.push(`its foot ${foot} px under the baseline, ${r2(room - foot)} px above the ring's inner edge at ${room} (1 px clear wanted)`)
  // an arrow keeps clear of the ring's box (beside it, or under it where the cell stacks)
  if (b.arrowOff !== null && b.arrowOff < 0) bad.push(`its arrow ${-b.arrowOff} px inside the ring's box`)
  // the sign stays on its row's line (an unringed sign of the row): the ring's box grows, never the sign moves
  if (b.lineOff === null || Math.abs(b.lineOff) > 0.01) bad.push(`its baseline ${b.lineOff === null ? 'not compared (no unringed sign in its row)' : `${b.lineOff} px off its row's line`}`)
  const said = `${b.where} "${b.text}" rule ${depth}-${foot} px under the baseline, the ring's inner edge at ${room} (${r2(room - foot)} px clear, ${dots} dots, ring box ${b.boxH} px, on the row's line${b.arrowOff === null ? '' : `, its arrow ${b.arrowOff} px clear`})`
  return { off: bad.length ? `${b.where} "${b.text}": ${bad.join(', ')}` : null, said }
}

/**
 * Every ringed marked cell of the visible Matrix read by `ringRuleOff`, each brought to the middle of the canvas first
 * (under a zoom factor the lower rows lie past the time bar) and read off a capture taken then; the canvas's scroll is
 * put back after. The offences and the readings.
 */
async function ringRules(ctx) {
  const { app, page } = ctx
  const ringed = 'table.vmatrix td.vm-c.varies:is(.same, .ovar)'
  const panelSel = (sel) => `[...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)?.querySelectorAll('${sel}')`
  const n = await page.evaluate(`(${panelSel(ringed)} ?? []).length`)
  const scroll = await page.evaluate(() => {
    const ws = document.querySelector('.workspace')
    return ws ? [ws.scrollLeft, ws.scrollTop] : [0, 0]
  })
  const vw = await page.evaluate(() => innerWidth)
  const off = []
  const said = []
  let k = 0
  try {
    for (let i = 0; i < n; i += 1) {
      await page.evaluate(`(${panelSel(ringed)} ?? [])[${i}]?.scrollIntoView({ block: 'center', inline: 'nearest' })`)
      await page.waitForTimeout(120)
      const b = (await page.evaluate(variesRingBoxes))[i]
      if (!b) {
        off.push(`ringed cell ${i + 1}: gone`)
        continue
      }
      const png = await app.evaluate(async ({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows().find((w) => w.isVisible() && !w.isDestroyed())
        return win ? (await win.webContents.capturePage()).toPNG().toString('base64') : null
      })
      if (!png) {
        off.push('no visible window to capture')
        break
      }
      const img = decodePng(Buffer.from(png, 'base64'))
      k = img.w / vw
      const r = ringRuleOff(img, k, b)
      if (r.off) off.push(r.off)
      else if (r.said) said.push(r.said)
    }
  } finally {
    await page.evaluate(([x, y]) => document.querySelector('.workspace')?.scrollTo(x, y), scroll)
    await page.waitForTimeout(120)
  }
  return { n, off, said: [`scale ${k}`, ...said] }
}

/**
 * In the page: the visible Matrix's body rows, each with its height (less its cells' 1 px bottom rule, which the last
 * row has none of), the tops of its signs' boxes and of its arrows from the row's top, and for each arrow whether it
 * stacks under its sign (the narrow container) and, in a ringed cell (the D1 sign, solid ring or dotted), its clearance
 * from the ring's box as `variesRingBoxes` reads it: stacked, the arrow's top less the box's foot; beside, its left less
 * the box's right.
 */
function matrixArrowLines() {
  const panel = [...document.querySelectorAll('.tab-panel')].find((p) => p.getClientRects().length > 0)
  const t = panel?.querySelector('table.vmatrix')
  if (!t) return null
  const r2 = (v) => Math.round(v * 100) / 100
  return [...t.querySelectorAll('tbody tr')].map((tr) => {
    const th = tr.querySelector('th')
    const row = tr.getBoundingClientRect()
    const cells = [...tr.querySelectorAll('td.vm-c')]
    return {
      p: th?.querySelector('.visually-hidden')?.textContent.trim() || '?',
      h: r2(row.height - (th ? parseFloat(getComputedStyle(th).borderBottomWidth) : 0)),
      signs: cells.map((td) => td.querySelector('.vm-s')?.getBoundingClientRect()).filter(Boolean).map((s) => r2(s.top - row.top)),
      arrows: cells
        .filter((td) => td.querySelector('.vm-s') && td.querySelector('.vm-arrow'))
        .map((td) => {
          const s = td.querySelector('.vm-s').getBoundingClientRect()
          const a = td.querySelector('.vm-arrow').getBoundingClientRect()
          const stacked = a.top >= s.top + s.height / 2
          return {
            v: td.getAttribute('data-varga'),
            cls: ['same', 'varies', 'ovar', 'avar'].filter((c) => td.classList.contains(c)).join('.'),
            top: r2(a.top - row.top),
            stacked,
            off: td.matches('.same, .ovar') ? r2(stacked ? a.top - s.bottom : a.left - s.right) : null,
          }
        }),
    }
  })
}

/**
 * One arrow line and one row height in the Matrix (Wave 2A residue round 3, QA; redesign U8 §1.4): every arrow of a row
 * at one top and every sign box of a row at one top (±0.5 px), every body row one height (±0.5 px), each arrow stacked
 * under its sign exactly in the narrow container, and an arrow in a ringed cell clear of the ring's box (0 px or more).
 */
function checkArrowLines(ctx, rows, where, narrow) {
  if (!rows?.length) return ctx.check(false, `${where}: the Matrix's rows are on screen`)
  const spread = (xs) => (xs.length ? Math.max(...xs) - Math.min(...xs) : 0)
  const bad = []
  for (const r of rows) {
    if (spread(r.arrows.map((a) => a.top)) > 0.5) bad.push(`${r.p}'s arrows at ${r.arrows.map((a) => `${a.v} ${a.top}`).join(', ')}`)
    if (spread(r.signs) > 0.5) bad.push(`${r.p}'s signs at ${[...new Set(r.signs)].join(', ')}`)
    for (const a of r.arrows) {
      if (a.stacked !== narrow) bad.push(`${r.p} ${a.v}'s arrow ${a.stacked ? 'stacked under' : 'beside'} its sign`)
      if (a.off !== null && a.off < 0) bad.push(`${r.p} ${a.v} (${a.cls})'s arrow ${-a.off} px inside its ring's box`)
    }
  }
  if (spread(rows.map((r) => r.h)) > 0.5) bad.push(`row heights ${rows.map((r) => `${r.p} ${r.h}`).join(', ')}`)
  const lines = rows.filter((r) => r.arrows.length).map((r) => `${r.p} ${r.arrows.map((a) => `${a.v}${a.cls ? `.${a.cls}` : ''}`).join(' ')} at ${r.arrows[0].top}`)
  const ringed = rows.flatMap((r) => r.arrows.filter((a) => a.off !== null).map((a) => `${r.p} ${a.v} ${a.off}`))
  ctx.check(
    bad.length === 0,
    `${where}: every arrow of a Matrix row on one line, ${narrow ? 'stacked under' : 'beside'} its sign, every sign of a row on one line, every body row ${rows[0].h} px (±0.5), an arrow in a ringed cell clear of the ring's box (${bad.length ? `wrong: ${bad.join('; ')}` : `${lines.join('; ')}; ringed clearance ${ringed.join(', ') || 'none'}`})`,
  )
}

/**
 * Back to the resting view (as the comparison shots' `toRest`): Esc clears a graha or house focus (a token first steps
 * back to its house, so up to three), then the canvas gives up the keyboard focus and the pointer leaves it.
 */
async function restVargas(ctx, where) {
  const { page } = ctx
  const washed = () => page.evaluate(() => [...document.querySelectorAll('.tab-panel:not([hidden]) :is(figure.chart polygon.h-rel, figure.vg-hora .vg-hora-wash)')].filter((p) => p.getClientRects().length).length)
  let escapes = 0
  for (; escapes < 3 && (await washed()) > 0; escapes += 1) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(150)
  }
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.closest('.workspace') && document.activeElement.blur())
  await page.mouse.move(2, 2)
  const left = await washed()
  ctx.check(left === 0, `${where}: the resting view, no graha or house focused (${escapes} Esc pressed; ${left} washed house(s) left)`)
}

/** Wait (up to 10 s) until the locator's text matches `re`; the check that follows reports a miss. */
async function waitText(loc, re) {
  for (let i = 0; i < 50; i += 1) {
    if (
      re.test(
        (await loc
          .first()
          .textContent()
          .catch(() => '')) ?? '',
      )
    )
      return
    await loc.page().waitForTimeout(200)
  }
}

/** The visible Vargas view's root (kept-alive panels of other tabs stay in the DOM, hidden). */
const ROOT = '.tab-panel:visible .view-vargas.vg-root'

/**
 * A Sanskrit name folded so Santhanam's ASCII spelling (the engine's) and its IAST (the view's) meet: diacritics off,
 * and the ASCII digraphs read as IAST writes them (ksh ṣ, sh ś/ṣ, ch c, ee ī, oo ū, aa ā, th t, w v, ri ṛ).
 */
const looseName = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ksh/g, 'ks')
    .replace(/sh/g, 's')
    .replace(/ch/g, 'c')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/th/g, 't')
    .replace(/w/g, 'v')
    .replace(/ri/g, 'r')
/** ASCII spellings IAST never shows (ś, ṣ, ī, ū, ā, v). */
const ASCII_IAST = /sh|ee|oo|aa|w/i
const SHEET = '.view-birthform .bf-sheet'
const UT_NAME = 'E2E Vargas unknown time'
const E2E_CHART = 'E2E Chennai 1980'

/** Set the window's zoom factor (Cmd +/- in the app) and wait for the layout to follow. */
async function setZoom(ctx, z) {
  await ctx.app.evaluate(
    ({ BrowserWindow }, f) =>
      BrowserWindow.getAllWindows()
        .find((x) => x.isVisible() && !x.isDestroyed())
        .webContents.setZoomFactor(f),
    z,
  )
  await ctx.page.waitForTimeout(500)
}

/** DESIGN tag geometry and colour of every visible flag under `sel` (colours compared with probes of the tokens). */
function tagFacts(sel) {
  const probe = (v) => {
    const el = document.createElement('span')
    el.style.color = `var(${v})`
    document.querySelector('.view-vargas')?.appendChild(el)
    const c = getComputedStyle(el).color
    el.remove()
    return c
  }
  const text2 = probe('--text-2')
  const caution = probe('--caution')
  const negative = probe('--negative')
  return [...document.querySelectorAll(sel)]
    .filter((b) => b.getClientRects().length > 0)
    .map((b) => {
      const cs = getComputedStyle(b)
      const want = b.classList.contains('badge-unverified') ? caution : text2
      return {
        text: b.textContent.trim(),
        h: b.getBoundingClientRect().height,
        size: cs.fontSize,
        weight: cs.fontWeight,
        ok: Math.abs(b.getBoundingClientRect().height - 17) < 0.5 && cs.fontSize === '10.5px' && cs.fontWeight === '600' && cs.color === want && cs.color !== negative,
      }
    })
}

export async function run(ctx) {
  const { page } = ctx
  let inspectorWasDocked = false

  await ctx.step('Vargas', async () => {
    await ctx.openTab('Vargas')
    await page.waitForSelector(`${ROOT} .vgrid figure.chart`)
    // DESIGN 08 is drawn in North: the grid's checks below measure North whatever an earlier step left (QA q1: the intake
    // polar step timed out with East set, and the DESIGN 08 grid check measured East's grid). East and South are
    // checked further on, each after setting its own style (verifyCharts' partner lines, checkEdge).
    const leftStyle = await page.evaluate(async () => (await window.jyotish.getSettings()).value.display.chartStyle)
    await ctx.setStyle('North')
    console.log(`  note: the Vargas grid checks set North, DESIGN 08's style (an earlier step left ${leftStyle})`)
    const tiles = await page.locator(`${ROOT} section[aria-label="Ṣoḍaśavarga"] .vcell[data-varga-cell]`).evaluateAll((cs) =>
      cs.map((c) => {
        const h = c.querySelector('.vcell-h')
        const r = h.getBoundingClientRect()
        // a tile's drawing: a chart, or the Parāśara D2's two horās (figure.vg-hora)
        const fig = c.querySelector('figure.chart, figure.vg-hora')
        return {
          v: c.getAttribute('data-varga-cell'),
          text: h.textContent.replace(/\s+/g, ' ').trim(),
          parts: [...h.children].map((x) => x.textContent.trim()),
          title: h.getAttribute('title') ?? '',
          name: h.getAttribute('aria-label') ?? '',
          w: r.width,
          h: r.height,
          figW: fig?.getBoundingClientRect().width ?? 0,
          figs: c.querySelectorAll('figure.chart, figure.vg-hora').length,
          captions: [...c.querySelectorAll('figcaption, .chart-title, .chart-caption')].filter((x) => x.getClientRects().length > 0).length,
        }
      }),
    )
    ctx.check(tiles.map((t) => t.v).join(' ') === SHODASHA.join(' '), `the sixteen Ṣoḍaśavarga tiles in BPHS order (${tiles.map((t) => t.v).join(' ')})`)
    const raw = tiles.filter((t) => METHOD_IDS.test(`${t.text} ${t.title} ${t.name}`))
    ctx.check(raw.length === 0, `no tile's text, title or name holds an engine method id (${raw.map((t) => `${t.v}: ${t.text} | ${t.title}`).join('; ') || 'none'})`)
    const d9 = tiles.find((t) => t.v === 'D9')
    // Updated (U8a coh): the caption is IAST `cara` (c is च), the word the Overview and Kārakāṃśa D9 headings and the
    // Daśā / Jaimini "Cara" use; DESIGN 08 wrote the English-style `chara`, so the tile and the headings disagreed
    ctx.check(
      d9?.parts.join(' | ') === 'D9 | Navāṃśa | cara · sthira · dvi' && d9.name === 'Enlarge D9 Navāṃśa',
      `the D9 header reads key, IAST name and the DESIGN caption in IAST (${d9?.parts.join(' | ')}; name "${d9?.name}")`,
    )
    ctx.check(
      tiles.every((t) => /Sources: /.test(t.title) && !t.title.includes('§')),
      'every tile header title names the method, its rule and its sources (no "§")',
    )
    const small = tiles.filter((t) => t.w < 24 || t.h < 24)
    ctx.check(small.length === 0, `every "Enlarge Dn" header is at least 24 × 24 px (${small.map((t) => `${t.v} ${t.w}×${t.h}`).join(', ') || `${tiles[0]?.w}×${tiles[0]?.h}`})`)
    // The header's text is flush with the chart's frame lines (key on the left, caption on the right) and every part
    // stands on one baseline, about 10.5 px above the frame's stroke.
    const line = await page.locator(`${ROOT} section[aria-label="Ṣoḍaśavarga"] .vgrid`).evaluate((g) => {
      const bl = (el) => {
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        let t
        while ((t = w.nextNode())) if (t.textContent.trim()) break
        if (!t || /flex|grid/.test(getComputedStyle(t.parentElement).display)) return null
        const m = document.createElement('span')
        m.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
        t.parentNode.insertBefore(m, t)
        const y = m.getBoundingClientRect().top
        m.remove()
        return y
      }
      const off = []
      const gaps = new Set()
      for (const c of g.querySelectorAll('.vcell[data-varga-cell]')) {
        const h = c.querySelector('.vcell-h')
        const fr = c.querySelector('svg rect.frame')?.getBoundingClientRect()
        const k = h.querySelector('.k')
        const sch = h.querySelector('.sch')
        if (!fr || !sch) continue
        const [bk, bn, bs] = [bl(k), bl(h.querySelector('.n')), bl(sch)]
        const left = k.getBoundingClientRect().left - fr.left
        const right = fr.right - sch.getBoundingClientRect().right
        gaps.add(Math.round((fr.top - 0.5 - bk) * 4) / 4)
        if (bk === null || Math.abs(bk - bn) > 0.3 || Math.abs(bk - bs) > 0.3 || Math.abs(left) > 0.1 || Math.abs(right) > 0.1)
          off.push(`${c.getAttribute('data-varga-cell')} ${[bk, bn, bs, left, right].map((x) => x?.toFixed(2)).join(' ')}`)
      }
      return { off, gaps: [...gaps] }
    })
    ctx.check(
      line.off.length === 0 && line.gaps.every((x) => x >= 10 && x <= 11),
      `every header is flush with its chart's frame and on one baseline, ${line.gaps.join(' / ')} px above the frame's stroke (${line.off.join('; ') || 'all'})`,
    )
    // A name gives way only sideways (an ellipsis): the dots below ṣ ḍ ṃ ṭ ṇ reach under its 12 px line and are never cut
    const names = await page.locator(`${ROOT} .vcell-h > .n`).evaluateAll((ns) =>
      ns.map((n) => {
        const c = getComputedStyle(n)
        return { t: n.textContent, ok: c.overflowY === 'visible' && c.textOverflow === 'ellipsis', whole: n.scrollWidth <= n.clientWidth + 0.5 }
      }),
    )
    ctx.check(
      names.length >= 16 && names.every((n) => n.ok && n.whole),
      `every tile name is whole and could clip only sideways, never its marks below the line (${names.length} names; ${JSON.stringify(names.filter((n) => !n.ok || !n.whole).slice(0, 3))})`,
    )
    const dup = tiles.filter((t) => t.figs !== 1 || t.captions > 0)
    ctx.check(dup.length === 0, `one chart per tile and no second, visible chart title under the header (${dup.map((t) => t.v).join(' ') || 'none'})`)
    const narrow = tiles.filter((t) => t.figW < 180)
    ctx.check(narrow.length === 0, `every thumbnail is at least 180 px wide (min ${Math.min(...tiles.map((t) => t.figW)).toFixed(1)} px at ${await page.evaluate(() => innerWidth)} CSS px)`)
    const geo = await page.locator(`${ROOT} section[aria-label="Ṣoḍaśavarga"] .vgrid`).evaluate((g) => {
      const cells = [...g.children]
      const tops = [...new Set(cells.map((c) => Math.round(c.getBoundingClientRect().top * 2) / 2))].sort((a, b) => a - b)
      // measured on the first chart tile (a card is not one)
      const one = cells.find((c) => c.matches('.vcell[data-varga-cell]'))
      const c0 = one.getBoundingClientRect()
      const head = one.querySelector('.vcell-h').getBoundingClientRect()
      const box = one.querySelector('.vchart').getBoundingClientRect()
      return {
        tile: one.getAttribute('data-varga-cell'),
        style: g.querySelector('figure.chart')?.className.match(/chart-(north|south|east)/)?.[1] ?? null,
        rows: tops.length,
        pitch: tops.length > 1 ? tops[1] - tops[0] : null,
        cell: c0.height,
        row: box.top - c0.top,
        chart: box.height,
        gap: parseFloat(getComputedStyle(g).rowGap),
        target: head.height,
      }
    })
    // DESIGN 08: the title row is 20, rows are 6 apart, so with its 202 px charts the pitch is 228; here the chart is as
    // tall as ChartView draws it for the cell's width
    ctx.check(
      geo.style === 'north' && geo.pitch !== null && Math.abs(geo.row - 20) < 0.5 && Math.abs(geo.cell - (20 + geo.chart)) < 0.75 && geo.gap === 6 && Math.abs(geo.pitch - (geo.cell + 6)) < 0.75 && geo.target >= 24,
      `DESIGN 08 grid (North, its first single tile ${geo.tile}): a 20 px title row over the chart, rows 6 apart (pitch ${geo.pitch} = 20 + ${geo.chart} + 6; 228 with 202 px charts), the header a 24 px target (${JSON.stringify(geo)})`,
    )
    const e0 = await edgeLine(page)
    ctx.check(
      e0.off.length === 0 && e0.cards === 2,
      `one edge line: the outer chart frames' centre lines are the canvas's content edges ${e0.l} and ${e0.r}, as are the table ring's centre, the headings and the Grid / Matrix row; both cards' rings lie on the frames' strokes (${e0.off.join('; ') || 'all'})`,
    )
    const tags = await page.evaluate(tagFacts, '.view-vargas.vg-root .badge')
    ctx.check(
      tags.length >= 7 && tags.every((t) => t.ok),
      `every flag is a DESIGN tag: 17 px, 600 10.5, --text-2 (Unverified --caution), never --negative (${tags.length}; ${JSON.stringify(tags.find((t) => !t.ok) ?? tags[0])})`,
    )
    await page.locator(`${ROOT} .vg-extras`).scrollIntoViewIfNeeded()
    const feet = await page.locator(`${ROOT} .vg-extras .vcell[data-varga-cell]`).evaluateAll((cs) =>
      cs.map((c) => {
        const f = c.querySelector('.vcell-f')
        const h = c.querySelector('.vcell-h')
        const fr = f?.getBoundingClientRect()
        const b = f?.querySelector('.badge')?.getBoundingClientRect()
        return {
          v: c.getAttribute('data-varga-cell'),
          head: [...h.children].map((x) => x.className).join(' '),
          cap: f?.querySelector('.vcell-f-t')?.textContent.trim() ?? '',
          whole: !!f && f.scrollWidth <= f.clientWidth + 0.5 && h.scrollWidth <= h.clientWidth + 0.5,
          badgeIn: !b || (b.left >= fr.left - 0.5 && b.right <= fr.right + 0.5),
        }
      }),
    )
    const badFeet = feet.filter((f) => !f.cap || !f.whole || !f.badgeIn || f.head !== 'k n')
    ctx.check(
      feet.length >= 7 && badFeet.length === 0,
      `each extra varga: key and name in the header, its method caption whole in the foot with its flag (${feet.map((f) => `${f.v} "${f.cap}"`).join(', ')}${badFeet.length ? `; bad: ${JSON.stringify(badFeet)}` : ''})`,
    )
    await ctx.shot('vargas-extras', page.locator(`${ROOT} .vg-extras`))
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))

    const cards = await page.locator(`${ROOT} section[aria-label="Ṣoḍaśavarga"] .vcell.extra`).evaluateAll((cs) =>
      cs.map((c) => ({
        head: c.querySelector('.vcell-h')?.textContent.replace(/\s+/g, ' ').trim(),
        rows: c.querySelectorAll('.vb, .sd').length,
        ticks: c.querySelectorAll('.vb')[0]?.querySelectorAll('.bar s').length ?? 0,
        foot: c.querySelector('.foot')?.textContent.replace(/\s+/g, ' ').trim(),
      })),
    )
    ctx.check(
      cards.length === 2 &&
        /^Viṃśopaka\s*16 vargas · of 20$/.test(cards[0].head) &&
        cards[0].ticks === 3 &&
        // Updated (cohesion round): one tick phrase for one quantity. The foot said "ticks every 5", the table's note
        // "a tick every 5" and Strength's panel "ticks at 5, 10 and 15"; every Viṃśopaka scale now says the last.
        // Updated (QA coh-q1): "Parāśara weights · …" is 205 px in the foot's 177 and was cut at "10 ar"; the card
        // names the weights by their author (the table's note names them in full), and the check below holds every
        // card line to its box, which a textContent compare cannot see.
        cards[0].foot === 'Parāśara · ticks at 5, 10 and 15' &&
        /^Same sign as D1\s*of 16$/.test(cards[1].head) &&
        cards[1].rows === 10,
      `the Viṃśopaka card (scale of 20, ticks at 5, 10, 15) and the Same-sign card follow the tiles (${JSON.stringify(cards)})`,
    )
    // QA coh-q1: every one-line text of a card (its head and its foot) shows whole in its own box; the foot
    // clips without an ellipsis (overflow hidden), so only scrollWidth against clientWidth sees a cut
    const cardLines = await page.locator(`${ROOT} .vcell.extra`).evaluateAll((cs) =>
      cs.flatMap((c) =>
        [...c.querySelectorAll(':scope > .vcell-h, .xcard > .foot')].map((el) => ({
          card: c.getAttribute('aria-label'),
          part: el.className,
          text: el.textContent.replace(/\s+/g, ' ').trim(),
          sw: el.scrollWidth,
          cw: el.clientWidth,
        })),
      ),
    )
    const cutLines = cardLines.filter((l) => l.sw > l.cw + 0.5)
    ctx.check(
      cardLines.length === 4 && cutLines.length === 0,
      `each card's head and foot show whole in their boxes (${cardLines.map((l) => `${l.part} "${l.text}" ${l.sw}/${l.cw}`).join('; ')}${cutLines.length ? `; cut: ${JSON.stringify(cutLines)}` : ''})`,
    )

    // vargas §4, §12: the seven secondary-source-only extras carry the UNVERIFIED badge, and only they do
    const unverifiedTiles = await page.locator(`${ROOT} .vcell:has(.badge-unverified) figure.chart`).evaluateAll((fs) => fs.map((f) => f.getAttribute('data-varga')))
    ctx.check(unverifiedTiles.join(',') === 'D5,D6,D8,D11,D81,D108,D144', `UNVERIFIED badge on D5 D6 D8 D11 D81 D108 D144 (got ${unverifiedTiles.join(' ')})`)
    const extraRaw = await page.locator(`${ROOT} .vg-extras .vcell-h`).evaluateAll((hs) => hs.map((h) => `${h.textContent} ${h.getAttribute('title')}`))
    ctx.check(!extraRaw.some((t) => METHOD_IDS.test(t)), `no engine method id in the extra vargas' headers (${extraRaw.length} tiles)`)

    // the style an earlier step left is not assumed: the north pass sets North itself
    await ctx.setStyle('North')
    await ctx.shot('vargas-north')
    await ctx.verifyCharts('vargas north')
    checkEdge(ctx, await tileFit(page), 'vargas north 1440')
    await ctx.setStyle('South')
    await ctx.shot('vargas-south')
    await ctx.verifyCharts('vargas south')
    checkHora(ctx, await horaFacts(page), await engineVargas(ctx), 'vargas south')
    checkEdge(ctx, await tileFit(page), 'vargas south 1440')
    await ctx.setStyle('East')
    await ctx.shot('vargas-east')
    await ctx.verifyCharts('vargas east')
    checkHora(ctx, await horaFacts(page), await engineVargas(ctx), 'vargas east')
    // QA U8a-q1, q2: this chart's East D1 and D3 (four 2-letter tokens with R markers in a corner triangle) are not
    // whole at 202; they were drawn double, off their partners' lines, and D4 before D3. The grid's one edge holds them
    // (U8.md §3 "One edge"): every tile at the least edge where all are whole, on the lattice, in BPHS order
    const east = checkEdge(ctx, await tileFit(page), 'vargas east 1440')
    ctx.check(east > 202, `vargas east 1440: the grid's edge rose past the 202 px floor for this chart (D1 and D3 crowded in East): ${east}`)
    try {
      await setWindow(ctx, 1280, 900)
      await ctx.setTheme('parchment-dark')
      await ctx.shot('vargas-east-1280-dark')
      await ctx.verifyCharts('vargas east 1280 dark')
      checkHoraRulePixels(ctx, await horaRulePixels(page), 'vargas east 1280 dark', false)
      checkEdge(ctx, await tileFit(page), 'vargas east 1280 dark')
      await ctx.verifyNoClipping('Vargas east 1280')
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
    }
    await ctx.setStyle('North')
    // the horā figure in every style (it is drawn the same in each), then its focus, operated as a chart is (ChartView,
    // DESIGN §6; U8.md §1.2): the halves are its hit shapes and one Tab stop, the tokens virtual items. A token click
    // focuses its graha, the half holding it takes the varga tile's focus wash and the twelve-house D3 washes that
    // graha's house too; Esc clears it. A click elsewhere in a half focuses its house (aria-pressed, the wash). From the
    // keyboard: the Tab stop is the half last used (the Moon's, just clicked, as a chart's house keeps it), → moves the
    // one Tab stop to the other half (round from the last to the first), ↓ rings that half's first token, Enter selects
    // it, the first Esc steps back from the token (the focus stays), the second clears the focus.
    {
      const eng = await engineVargas(ctx)
      checkHora(ctx, await horaFacts(page), eng, 'vargas north')
      checkHoraRulePixels(ctx, await horaRulePixels(page), 'vargas north 1440 light', false)
      checkHoraRows(ctx, await horaRows(page), 'vargas north', false)
      checkRing(ctx, await ringOnRun(page), 'vargas north')
      await ctx.shot('vargas-hora-ring-light', page.locator(`${ROOT} figure.vg-hora`))
      await page.keyboard.press('Escape')
      await restVargas(ctx, 'vargas north, after the ring')
      // the ring in Latin in the dark theme too (w2r #26: Devanagari and Latin, 1440, light and dark)
      await ctx.setTheme('parchment-dark')
      try {
        checkRing(ctx, await ringOnRun(page), 'vargas north dark')
        await ctx.shot('vargas-hora-ring-dark', page.locator(`${ROOT} figure.vg-hora`))
        await page.keyboard.press('Escape')
        await restVargas(ctx, 'vargas north dark, after the ring')
      } finally {
        await ctx.setTheme('parchment-light')
      }
      const hora = page.locator(`${ROOT} figure.vg-hora`)
      const pick = POINTS.find((p) => p !== 'As') ?? 'Su'
      const d3Wash = () => page.locator(`${ROOT} figure.chart[data-varga="D3"] polygon.h-rel`).count()
      await page.keyboard.press('Escape')
      await hora.locator(`.tk[data-point="${pick}"]`).click()
      await page.waitForTimeout(150)
      const on = await horaFacts(page)
      const half = on?.halves.find((x) => x.points.includes(pick))?.sign
      const d3On = await d3Wash()
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
      const off = await horaFacts(page)
      ctx.check(
        on?.sel.join(' ') === pick && on.wash.join(' ') === String(half) && d3On > 0 && off?.wash.length === 0 && off.sel.length === 0,
        `the horā tile focuses ${pick} on a click on its token (selected ${on?.sel.join(' ') || 'none'}; wash on half ${on?.wash.join(' ') || 'none'}, ${pick}'s is ${half}; D3 washes ${d3On} house(s) too), Esc clears it (wash ${off?.wash.length}, selected ${off?.sel.length})`,
      )
      // a click in the Moon's half's empty bottom-left corner: its house
      await hora.locator('.vg-hora-half[data-sign="4"]').click({ position: { x: 4, y: 96 } })
      await page.waitForTimeout(150)
      const house = await horaFacts(page)
      const houseD3 = await d3Wash()
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
      const houseOff = await horaFacts(page)
      const cn = house?.halves.find((x) => x.sign === 4)
      ctx.check(
        !!cn?.pressed && house.halves.filter((x) => x.pressed).length === 1 && house.wash.join(' ') === '4' && houseD3 > 0 && houseOff?.wash.length === 0 && houseOff.halves.every((x) => !x.pressed),
        `a click in the Moon's half (Cn, house ${cn?.house}) focuses that house: the half is pressed (${house?.halves.filter((x) => x.pressed).map((x) => x.sign).join(' ') || 'none'}), washed (${house?.wash.join(' ') || 'none'}), and D3 washes ${houseD3} house(s) for it; Esc clears it`,
      )
      // the keyboard
      await hora.locator('.vg-hora-half[tabindex="0"]').focus()
      const first = await page.evaluate(() => document.activeElement?.getAttribute('data-sign'))
      await page.keyboard.press('ArrowRight')
      const second = await page.evaluate(() => document.activeElement?.getAttribute('data-sign'))
      const kb1 = await horaFacts(page)
      await page.keyboard.press('ArrowDown')
      await page.waitForTimeout(100)
      const ringed = await horaFacts(page)
      const ringTok = ringed?.ring[0]
      const firstIn = ringed?.halves.find((x) => String(x.sign) === second)?.points[0]
      await page.keyboard.press('Enter')
      await page.waitForTimeout(150)
      const chosen = await horaFacts(page)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(100)
      const stepped = await horaFacts(page)
      const still = await page.evaluate(() => document.activeElement?.getAttribute('data-sign'))
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
      const cleared = await horaFacts(page)
      ctx.check(
        first === '4' &&
          second === '5' &&
          kb1?.stops === 1 &&
          kb1.halves.find((x) => x.sign === 5)?.tab === 0 &&
          ringed?.ring.length === 1 &&
          ringTok === firstIn &&
          chosen?.sel.join(' ') === ringTok &&
          stepped?.ring.length === 0 &&
          stepped.sel.join(' ') === ringTok &&
          still === '5' &&
          cleared?.sel.length === 0 &&
          cleared.wash.length === 0,
        `the horā tile's keyboard: one Tab stop (${kb1?.stops}), on the half last clicked, the Moon's (${first}); → moves it to the Sun's (${second}); ↓ rings that half's first token (${ringed?.ring.join(' ') || 'none'}, first ${firstIn}); Enter selects it (${chosen?.sel.join(' ') || 'none'}); Esc steps back from the token (ring ${stepped?.ring.length}, still selected ${stepped?.sel.join(' ') || 'none'}, focus on ${still}); Esc again clears the focus (${cleared?.sel.length} selected, ${cleared?.wash.length} washed)`,
      )
      await page.evaluate(() => document.activeElement?.blur())
    }
    // back in North from East's raised edge, the search runs again and settles on the floor (U8.md §3 "One edge")
    const back = await tileFit(page)
    const backEdge = checkEdge(ctx, back, 'vargas back in north')
    ctx.check(
      back.tiles.length === 23 && backEdge === 202 && back.tiles.every((x) => x.fit === true && x.s === 202),
      `back in North the grid's edge is the floor again and every tile is whole there, s = 202 (${back.tiles.filter((x) => x.s !== 202).map((x) => `${x.v} s=${x.s}`).join(', ') || 'all'}; record ${back.log})`,
    )
  })

  await ctx.step('Vargas: Scheme menu', async () => {
    // DESIGN 08 view bar: chart style | Grid / Matrix | Scheme, each pair of groups split by exactly one divider (both
    // the view's own; a shell divider as well would double the first, none would drop it), and Grid / Matrix and
    // Scheme sit in the view bar, not at the canvas's top.
    const bar = await page.locator('.viewbar:visible').evaluate((vb) => {
      const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden'
      const style = vb.querySelector('[role="radiogroup"][aria-label="Chart style"]')
      const view = vb.querySelector('[role="radiogroup"][aria-label="Vargas view"]')
      const scheme = vb.querySelector('.ctl.vg-scheme')
      if (!style || !view || !scheme) return { style: !!style, view: !!view, scheme: !!scheme }
      const s = style.getBoundingClientRect()
      const v = view.getBoundingClientRect()
      const c = scheme.getBoundingClientRect()
      const between = (a, b) => [...vb.querySelectorAll('.vdiv')].filter((d) => shown(d) && d.getBoundingClientRect().left >= a.right - 0.5 && d.getBoundingClientRect().right <= b.left + 0.5).length
      return { style: true, view: true, scheme: true, styleToView: between(s, v), viewToScheme: between(v, c), oneLine: Math.abs(s.top - v.top) < 1 && Math.abs(v.top - c.top) < 6 }
    })
    ctx.check(
      bar.styleToView === 1 && bar.viewToScheme === 1 && bar.oneLine,
      `the view bar reads chart style | Grid / Matrix | Scheme, one divider between each pair, on one line (${JSON.stringify(bar)})`,
    )
    const scheme = page.locator(`.ctl.vg-scheme:visible`)
    ctx.check((await scheme.textContent())?.replace(/\s+/g, ' ').trim() === 'Scheme Parāśara', `the Scheme control reads "Scheme Parāśara" (${await scheme.textContent()})`)
    await scheme.click()
    const menu = page.getByRole('menu', { name: 'Varga scheme' })
    await menu.waitFor()
    const items = await menu.getByRole('menuitemradio').evaluateAll((xs) => xs.map((x) => `${x.textContent.trim()}${x.getAttribute('aria-checked') === 'true' ? ' *' : ''}`))
    ctx.check(
      items[0] === 'Parāśara for every varga *' && items.some((x) => x === 'Kāśīnātha') && !items.some((x) => METHOD_IDS.test(x)),
      `the menu offers the methods by name, Parāśara checked (${items.join(' / ')})`,
    )
    await ctx.shot('vargas-scheme-menu')
    await ctx.verifyHitTargets('vargas scheme menu')
    await menu.getByRole('menuitemradio', { name: 'Kāśīnātha', exact: true }).click()
    await waitText(page.locator(`${ROOT} [data-enlarge="D2"] .sch`), /lord/)
    const d2 = await page.locator(`${ROOT} [data-enlarge="D2"]`).evaluate((h) => ({
      cap: h.querySelector('.sch')?.textContent.trim(),
      title: h.getAttribute('title'),
    }))
    const label = (await scheme.textContent())?.replace(/\s+/g, ' ').trim()
    ctx.check(
      d2.cap === 'lord’s day, night sign' && /Kāśīnātha/.test(d2.title ?? '') && label === 'Scheme Custom',
      `D2 Kāśīnātha: the tile caption and title follow and the control reads "Custom" (${d2.cap}; ${label})`,
    )
    await scheme.click()
    await page.getByRole('menu', { name: 'Varga scheme' }).getByRole('menuitemradio', { name: 'Parāśara for every varga' }).click()
    await waitText(scheme, /Parāśara/)
    ctx.check((await scheme.textContent())?.replace(/\s+/g, ' ').trim() === 'Scheme Parāśara', 'Parāśara for every varga restores the default scheme')
    // "Every varga setting…" opens Settings on its Vargas section
    await scheme.click()
    await page
      .getByRole('menu', { name: 'Varga scheme' })
      .getByRole('menuitem', { name: /Every varga setting/ })
      .click()
    await page.locator('.settings-route').waitFor()
    const sel = await page.getByRole('tablist', { name: 'Settings section' }).getByRole('tab', { selected: true }).textContent()
    ctx.check(sel?.trim() === 'Vargas', `Every varga setting… opens Settings on the Vargas section (${sel?.trim()})`)
    await ctx.toWorkspace()
    await page.locator(`${ROOT} .vgrid figure.chart`).first().waitFor()
    // The two confirmations time out (6 s; a hovered toast waits) before the dialog shots, whose footer they would cover.
    await page.mouse.move(2, 2)
    await page
      .locator('.toast')
      .first()
      .waitFor({ state: 'detached', timeout: 12_000 })
      .catch(() => undefined)
  })

  // U8a fix round 2: the menu is portalled and fixed beside its button, flipped and height-capped to the room the window
  // leaves, so in a small window and at 150 % and 200 % every item (Every varga setting… included) can be reached.
  await ctx.step('Vargas: Scheme menu in a small window and zoomed in', async () => {
    const scheme = page.locator('.ctl.vg-scheme:visible')
    for (const [w, h, z] of [
      [1280, 720, 1],
      [1440, 900, 1.5],
      [1440, 900, 2],
    ]) {
      await setWindow(ctx, w, h)
      if (z !== 1) await setZoom(ctx, z)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      await scheme.scrollIntoViewIfNeeded()
      await scheme.click()
      const menu = page.getByRole('menu', { name: 'Varga scheme' })
      await menu.waitFor()
      const r = await menu.evaluate(async (m) => {
        const inWin = (q) => q.left >= -0.5 && q.top >= -0.5 && q.right <= innerWidth + 0.5 && q.bottom <= innerHeight + 0.5
        const items = [...m.querySelectorAll('[role^="menuitem"]')]
        const miss = []
        for (const it of items) {
          // scroll the menu itself (never an ancestor) until the item is in its view, as a reader would
          const mt = m.getBoundingClientRect()
          const q0 = it.getBoundingClientRect()
          if (q0.top < mt.top || q0.bottom > mt.bottom) m.scrollTop += q0.top < mt.top ? q0.top - mt.top - 4 : q0.bottom - mt.bottom + 4
          await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)))
          const q = it.getBoundingClientRect()
          const hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)?.closest('[role^="menuitem"]') === it
          if (!hit || !inWin(q)) miss.push(it.textContent.trim().slice(0, 26))
        }
        const b = document.querySelector('.tab-panel:not([hidden]) .ctl.vg-scheme')?.getBoundingClientRect()
        const mr = m.getBoundingClientRect()
        return {
          vw: innerWidth,
          vh: innerHeight,
          n: items.length,
          miss,
          menuInside: inWin(mr),
          outsideCanvas: !m.closest('.workspace'),
          side: b ? (mr.top >= b.bottom ? 'below' : 'above') : '?',
          scrolls: m.scrollHeight > m.clientHeight + 0.5,
        }
      })
      ctx.check(
        r.n >= 12 && r.miss.length === 0 && r.menuInside && r.outsideCanvas,
        `${w} × ${h} at ${z * 100} %: the Scheme menu lies inside the window (${r.side} its button${r.scrolls ? ', scrolling inside itself' : ''}) and every one of its ${r.n} items is hit at its centre (${JSON.stringify({ vw: r.vw, vh: r.vh })}${r.miss.length ? `; missed: ${r.miss.join(' / ')}` : ''})`,
      )
      if (z === 2) await ctx.shot('vargas-scheme-menu-200', 'window') // Playwright's capture clips a zoomed page
      await page.keyboard.press('Escape')
      await menu.waitFor({ state: 'detached' })
      const back = await page.evaluate(() => document.activeElement?.classList.contains('vg-scheme') ?? false)
      ctx.check(back, `${w} × ${h} at ${z * 100} %: Esc closes the menu and returns the focus to the Scheme button`)
      if (z !== 1) await setZoom(ctx, 1)
    }
    await setWindow(ctx, 1440, 900)
  })

  await ctx.step('Vargas: enlarged D9 and D60', async () => {
    await page
      .getByRole('button', { name: /Enlarge D9/ })
      .first()
      .click()
    const dlg = page.getByRole('dialog')
    await dlg.waitFor()
    const d9 = await dlg.evaluate((d) => ({
      title: d.querySelector('h2, .dialog-title, [id$="-title"]')?.textContent.replace(/\s+/g, ' ').trim(),
      fig: d.querySelectorAll('figure.chart').length,
      rows: d.querySelectorAll('.vg-ptable tbody tr').length,
      method: d.querySelector('.vg-method dd')?.textContent.trim(),
    }))
    ctx.check(
      /^D9 Navāṃśa/.test(d9.title ?? '') && d9.fig === 1 && d9.rows === 10 && d9.method === 'Parāśara',
      `Enlarge D9 opens the dialog: title, one chart, ten rows, the method by name (${JSON.stringify(d9)})`,
    )
    checkRasi(ctx, await rasiCells(dlg), 'light')
    // verifyNoDevStrings catches camelCase ids but not a lowercase one (pvr, parashara): the method words are checked here
    const d9Text = await dlg.evaluate(
      (d) => `${d.textContent} ${[...d.querySelectorAll('[title], [aria-label]')].map((e) => `${e.getAttribute('title') ?? ''} ${e.getAttribute('aria-label') ?? ''}`).join(' ')}`,
    )
    ctx.check(!METHOD_IDS.test(d9Text), `the enlarged D9 names its method in words, no engine method id (${d9Text.match(METHOD_IDS)?.[0] ?? 'none'})`)
    // "Show as table" sits in the chart card's heading row, above the frame and clear of it (its 2 px ring too); the
    // dialog opens on its title, so no ring is drawn anywhere until the first Tab
    const tt = await dlg.evaluate((d) => {
      const f = d.querySelector('svg rect.frame')?.getBoundingClientRect()
      const t = d.querySelector('.chart-h .chart-tt')?.getBoundingClientRect()
      const a = document.activeElement
      return {
        inHead: !!t,
        floating: d.querySelectorAll('.chart-tt-float').length,
        clear: !!t && !!f && t.bottom + 4 <= f.top - 0.5,
        title: a?.tagName === 'H2' && d.contains(a),
      }
    })
    ctx.check(
      tt.inHead && tt.floating === 0 && tt.clear && tt.title,
      `the enlarged chart's "Show as table" is in its heading row, clear of the frame with its focus ring, and the dialog opens on its title (${JSON.stringify(tt)})`,
    )
    await ctx.shot('vargas-enlarged-D9')
    await ctx.verifyFonts('vargas enlarged D9 dialog')
    await ctx.verifyHitTargets('vargas enlarged D9 dialog')
    await ctx.verifyNoDevStrings('vargas enlarged D9 dialog')
    // `]` steps to D10 while the dialog is open (single-key shortcuts are on by default)
    await page.keyboard.press(']')
    await page.waitForTimeout(200)
    const t10 = await dlg.evaluate((d) => d.querySelector('figure.chart')?.getAttribute('data-varga'))
    ctx.check(t10 === 'D10', `] steps the dialog to the next varga (${t10})`)
    const outside = await dlg.evaluate((d) => !d.closest('.workspace') && !d.closest('.tab-panel'))
    ctx.check(outside, 'the enlarged varga is not inside the canvas (it would be clipped by its paint containment)')
    // 150 % (WCAG 1.4.10): the chart goes over its table; nothing in the dialog scrolls sideways, and it fits the window
    await setZoom(ctx, 1.5)
    const z = await dlg.evaluate((d) => {
      const body = d.querySelector('.dialog-body')
      const big = d.querySelector('.vg-big')
      const r = d.getBoundingClientRect()
      // every button of the head and the foot can be hit where it is drawn; the scrim covers the toolbar
      const hit = (b) => {
        const q = b.getBoundingClientRect()
        return document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)?.closest('button') === b
      }
      const buttons = [d.querySelector('button[aria-label="Close"]'), ...d.querySelectorAll('.vg-step .btn')].filter(Boolean)
      return {
        vw: innerWidth,
        cols: big ? getComputedStyle(big).gridTemplateColumns.split(' ').length : 0,
        sideways: body ? body.scrollWidth - body.clientWidth : -1,
        inside: r.left >= -0.5 && r.top >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5,
        buttons: `${buttons.filter(hit).length}/${buttons.length}`,
        scrim: !!document.elementFromPoint(innerWidth / 2, 4)?.closest('.dialog-backdrop'),
      }
    })
    const tt150 = await dlg.evaluate((d) => {
      const f = d.querySelector('svg rect.frame')?.getBoundingClientRect()
      const t = d.querySelector('.chart-tt')?.getBoundingClientRect()
      return { clear: !!t && !!f && t.bottom + 4 <= f.top - 0.5, focus: document.activeElement?.tagName ?? '' }
    })
    ctx.check(tt150.clear && tt150.focus === 'H2', `at 150 % the table toggle stays above the frame and the focus on the title (${JSON.stringify(tt150)})`)
    ctx.check(
      z.cols === 1 && z.sideways <= 0 && z.inside && z.buttons === '3/3' && z.scrim,
      `at 150 % the enlarged varga stacks its chart over its table, fits the window, its Close and step buttons can be hit and the scrim covers the toolbar (${JSON.stringify(z)})`,
    )
    // under a zoom factor a shot (page or window capture) holds only the window's top-left: the numbers above decide
    await ctx.shot('vargas-enlarged-150', 'window')
    await setZoom(ctx, 1)
    await page.keyboard.press('Escape')
    await dlg.waitFor({ state: 'detached' })
    // the dialog hands the focus back a frame after it closes (ui.tsx Dialog: requestAnimationFrame), as Settings' reset
    // dialog does: read once at the detach, the check raced that frame under load (U8a-f1c read the body). Same
    // requirement, waited for up to 2 s with a synchronous predicate, then read.
    await page
      .waitForFunction(() => ['D9', 'D10'].includes(document.activeElement?.getAttribute('data-enlarge') ?? ''), undefined, { timeout: 2_000 })
      .catch(() => undefined)
    const back = await page.evaluate(() => document.activeElement?.getAttribute('data-enlarge') || document.activeElement?.className || document.activeElement?.tagName || '')
    ctx.check(back === 'D9' || back === 'D10', `closing the dialog returns the focus to a tile header (${back})`)

    const eng = await engineVargas(ctx)
    await page
      .getByRole('button', { name: /Enlarge D60/ })
      .first()
      .click()
    await dlg.waitFor()
    const shown = await dlg.evaluate((d) =>
      Object.fromEntries([...d.querySelectorAll('.vg-ptable tbody tr[data-point]')].map((tr) => [tr.getAttribute('data-point'), tr.querySelector('td.vg-sa-name')?.textContent.trim() ?? null])),
    )
    // the engine names the amśa in Santhanam's ASCII spelling, the dialog in IAST: the same name once both are folded
    const off = GRAHAS.filter((p) => !shown[p] || looseName(shown[p]) !== looseName(eng.sa[p]) || ASCII_IAST.test(shown[p]))
    ctx.check(
      off.length === 0,
      `Enlarge D60: the Ṣaṣṭyaṃśa column holds the engine's name for all nine grahas under ${eng.natureSource}, in IAST (${GRAHAS.map((p) => `${p} ${shown[p]}`).join(', ')}${off.length ? `; engine: ${off.map((p) => `${p} ${eng.sa[p]}`).join(', ')}` : ''})`,
    )
    await ctx.shot('vargas-enlarged-D60')
    await ctx.verifyNoClipping('vargas enlarged D60 dialog')
    // QA coh-q3 item 1: the D60 table wrote `Rahu` as the D9's did, and no scan read it (the D9 dialog was the only
    // enlarged varga the developer-string and ASCII-name scans visited); "every enlarged table" below reads all 23
    await ctx.verifyNoDevStrings('vargas enlarged D60 dialog')
    await page.keyboard.press('Escape')
    await dlg.waitFor({ state: 'detached' })
    // the same cells in the dark theme, and its shot (the planet table's tokens hold in both themes)
    await ctx.setTheme('parchment-dark')
    try {
      await page
        .getByRole('button', { name: /Enlarge D9/ })
        .first()
        .click()
      await dlg.waitFor()
      await page.waitForTimeout(300)
      checkRasi(ctx, await rasiCells(dlg), 'dark')
      await ctx.shot('vargas-enlarged-D9-dark')
      await page.keyboard.press('Escape')
      await dlg.waitFor({ state: 'detached' })
    } finally {
      await ctx.setTheme('parchment-light')
    }
  })

  // QA coh-q3: with English labels the D60 table split `Aq / Aquarius`, `Me / Mercury`, `Great / enemy` and
  // `Candrarekhā / (Indurekhā)` over two lines (rows 24 or 37 px). Every enlarged varga's table, in English, IAST and
  // Devanagari labels (the f4 probe: Devanagari rows were 24.3 / 24.8 px, base.css's 1.5 line on a Devanagari label),
  // at 1440 × 900 and 1280 × 900: its body rows are one height, one line each, and the dialog's body does not scroll
  // sideways. The horā tile is checked in each label language on the way.
  await ctx.step('Vargas: every enlarged table one line per row', async () => {
    const modeWas = await page.evaluate(async () => {
      const d = (await window.jyotish.getSettings()).value.display
      return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
    })
    const dlg = page.getByRole('dialog')
    try {
      for (const mode of ['English', 'IAST', 'hi']) {
        await ctx.setMode(mode)
        await page.waitForTimeout(300)
        // the horā tile in the label language just set (its captions, names and token size). Updated (Wave 2A close):
        // this waited for the saved settings with an async predicate, which Playwright's waitForFunction does not await
        // (the Promise is truthy, so it returned at once) and horaFacts then read the language before the display-save
        // debounce, one language behind under load; the loop's own `mode` is the language the screen must show.
        checkHora(ctx, await horaFacts(page, mode), await engineVargas(ctx), `vargas ${mode} labels`)
        for (const [w, h] of [
          [1440, 900],
          [1280, 900],
        ]) {
          await setWindow(ctx, w, h)
          await page.getByRole('button', { name: /^Enlarge D1 / }).first().click()
          await dlg.waitFor()
          const seen = []
          const bad = []
          const once = []
          const gaps = new Set()
          let saShown = ''
          let nDeity = 0
          let deityShown = []
          let d60 = null
          const asDigs = new Set()
          const w15 = []
          const centre = []
          let nChecks = 0
          for (let i = 0; i < 23; i += 1) {
            await page.waitForTimeout(120)
            const t = await dlg.evaluate((d) => {
              const r2 = (x) => Math.round(x * 100) / 100
              const tb = d.querySelector('.vg-ptable')
              const body = d.querySelector('.dialog-body')
              const rows = [...tb.querySelectorAll('tbody tr')]
              // a cell's lines: the distinct tops of its shown text's line boxes. A visually hidden word (base.css
              // `.visually-hidden`: "yes", "not shown") is laid out at its own top inside its 1 px clip, so its text
              // boxes are not the cell's lines and are left out (the f4 partial run counted them as a second line)
              // (text of two sizes on one line differs in top by a pixel or two: a new line is 8 px or more lower)
              // a cell's text as drawn: its text less the visually hidden words
              const shownText = (c) => {
                let t = ''
                const walk = document.createTreeWalker(c, NodeFilter.SHOW_TEXT)
                for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.parentElement?.closest('.visually-hidden')) t += n.textContent
                return t.replace(/\s+/g, ' ').trim()
              }
              const lines = (c) => {
                const tops = []
                const walk = document.createTreeWalker(c, NodeFilter.SHOW_TEXT)
                for (let n = walk.nextNode(); n; n = walk.nextNode()) {
                  if (!n.textContent.trim() || n.parentElement?.closest('.visually-hidden')) continue
                  const r = document.createRange()
                  r.selectNodeContents(n)
                  for (const q of r.getClientRects()) if (q.width > 1 && q.height > 4) tops.push(q.top)
                }
                tops.sort((a, b) => a - b)
                return tops.filter((t, i) => i === 0 || t - tops[i - 1] >= 8).length
              }
              return {
                v: d.querySelector('figure.chart')?.getAttribute('data-varga'),
                heights: rows.map((tr) => r2(tr.getBoundingClientRect().height)),
                multi: rows.flatMap((tr) => [...tr.children].filter((c) => lines(c) > 1).map((c) => `${tr.getAttribute('data-point')} "${c.textContent.replace(/\s+/g, ' ').trim()}"`)),
                sideways: body.scrollWidth - body.clientWidth,
                table: r2(tb.getBoundingClientRect().width),
                cols: [...tb.querySelectorAll('thead th')].map((th) => `${th.textContent.trim()} ${r2(th.getBoundingClientRect().width)}`),
                // QA f1 item 6: each Rāśi name's left edge (the name's own box, inside the varies wrapper), and the rows
                // whose name is written once (`कर्क`, `कन्या` in Devanagari: an empty abbreviation cell)
                nameLefts: rows.map((tr) => {
                  const nm = [...(tr.querySelector('td.vg-sname')?.querySelectorAll('*') ?? [])].find((e) => !e.classList.contains('vg-varies') && !e.closest('.visually-hidden'))
                  return nm ? r2(nm.getBoundingClientRect().left) : null
                }),
                once: rows.filter((tr) => tr.querySelector('td.vg-sab') && !tr.querySelector('td.vg-sab .sab')).map((tr) => tr.querySelector('td.vg-sname')?.textContent.trim()),
                // the space between the widest abbreviation and the names (vargas.css: 4 px; the abbreviations' column
                // takes none of the table's spare width)
                abGap: (() => {
                  const ab = [...tb.querySelectorAll('td.vg-sab .sab')].map((e) => e.getBoundingClientRect().right)
                  const nm = [...tb.querySelectorAll('td.vg-sname')].map((c) => c.getBoundingClientRect().left + parseFloat(getComputedStyle(c).paddingLeft))
                  return ab.length && nm.length ? r2(Math.min(...nm) - Math.max(...ab)) : null
                })(),
                // the D60's Ṣaṣṭyaṃśa names: their language tag and text
                sa: [...tb.querySelectorAll('td.vg-sa-name')].map((c) => ({ lang: c.querySelector('[lang]')?.getAttribute('lang') ?? null, text: c.textContent.trim() })),
                // the other vargas' Deity column (SCOPE C37): each name's language tag and its text as drawn
                deity: [...tb.querySelectorAll('td.vg-deity')].filter((c) => c.querySelector('[lang]')).map((c) => ({ lang: c.querySelector('[lang]').getAttribute('lang'), text: shownText(c) })),
                // ruling W15 (final2 #36: the Lagna's Dignity cell was blank, a "no" in the Same-sign column said nothing):
                // the Lagna row's Dignity as shown and as spoken, and every body cell that shows nothing and says
                // nothing. The check column keeps its blank look for "no" but speaks it; the Rāśi pair's abbreviation
                // cell is blank where the name is written once (QA f1 item 6), the name beside it the value.
                asDig: (() => {
                  const c = tb.querySelector('tbody tr[data-point="As"] td.vg-dig')
                  if (!c) return null
                  const hid = [...c.querySelectorAll('.visually-hidden')].map((e) => e.textContent.trim()).join(' ')
                  return { shown: shownText(c), said: hid }
                })(),
                // the Same-sign checks' centres less their header's (`.ico` is a block: the cell's text-align never moved it)
                chkOff: (() => {
                  const th = tb.querySelector('thead th.vg-c')?.getBoundingClientRect()
                  if (!th) return []
                  return [...tb.querySelectorAll('tbody td.vg-c svg')].map((s) => {
                    const r = s.getBoundingClientRect()
                    return r2(r.left + r.width / 2 - (th.left + th.width / 2))
                  })
                })(),
                blank: rows.flatMap((tr) =>
                  [...tr.children]
                    .filter((c) => !c.classList.contains('vg-sab') && (c.classList.contains('vg-c') ? !c.textContent.trim() : !shownText(c) && !c.querySelector('svg')))
                    .map((c) => `${tr.getAttribute('data-point')} column ${[...tr.children].indexOf(c) + 1}`),
                ),
              }
            })
            seen.push(t.v)
            const lefts = t.nameLefts.filter((x) => x !== null)
            if (lefts.length !== t.heights.length || Math.max(...lefts) - Math.min(...lefts) > 0.5) bad.push(`${t.v}: Rāśi names start at ${[...new Set(t.nameLefts)].join('/')} px`)
            if (t.abGap === null || t.abGap < 3.5 || t.abGap > 4.5) bad.push(`${t.v}: Rāśi names ${t.abGap} px after the widest abbreviation (4)`)
            gaps.add(t.abGap)
            once.push(...t.once)
            const want = mode === 'hi' ? 'sa-Deva' : 'sa-Latn'
            // a name with its other name in brackets (`चन्द्ररेखा (इन्दुरेखा)`, `Candrarekhā (Indurekhā)`) is one name
            const script = mode === 'hi' ? /^[\u0900-\u097F]+(?: \([\u0900-\u097F]+\))?$/ : /^[A-Za-zĀāĪīŪūṚṛṜṝḶḷṄṅÑñṬṭḌḍṆṇŚśṢṣḤḥṂṃ-]+(?: \([A-Za-zĀāĪīŪūṚṛṜṝḶḷṄṅÑñṬṭḌḍṆṇŚśṢṣḤḥṂṃ-]+\))?$/
            // SCOPE C37: every varga's part names in the label script, as the D60's (S9 green-up review 2: the Deity
            // column stayed IAST beside Devanagari grahas, signs and dignities)
            const deityOff = t.deity.filter((x) => x.lang !== want || !script.test(x.text))
            if (deityOff.length) bad.push(`${t.v}: Deity names not ${want} (${deityOff.map((x) => `${x.lang} "${x.text}"`).join(', ')})`)
            nDeity += t.deity.length
            if (t.deity.length && !deityShown.length) deityShown = t.deity.slice(0, 3).map((x) => `${t.v} ${x.text}`)
            if (t.v === 'D60') {
              const off = t.sa.filter((x) => x.lang !== want || !script.test(x.text))
              if (t.sa.length !== 10 || off.length) bad.push(`D60: Ṣaṣṭyaṃśa names not ${want} (${t.sa.length} cells; ${off.map((x) => `${x.lang} "${x.text}"`).join(', ')})`)
              saShown = t.sa.map((x) => x.text).join(', ')
            }
            if (t.v === 'D60') {
              d60 = t
              await ctx.shot(`vargas-enlarged-D60-${w}-${mode.toLowerCase()}`)
            }
            if (!t.asDig || t.asDig.shown !== '—' || t.asDig.said !== 'none') w15.push(`${t.v}: the Lagna's Dignity shows "${t.asDig?.shown ?? 'no cell'}", spoken "${t.asDig?.said ?? ''}" (want "—", spoken "none")`)
            if (t.blank.length) w15.push(`${t.v}: blank cells, nothing shown or spoken (${t.blank.slice(0, 4).join(', ')})`)
            asDigs.add(t.asDig ? `${t.asDig.shown} "${t.asDig.said}"` : 'none')
            nChecks += t.chkOff.length
            if (t.chkOff.some((o) => Math.abs(o) > 1)) centre.push(`${t.v}: ${t.chkOff.join('/')} px`)
            const one = t.heights.every((x) => Math.abs(x - t.heights[0]) < 0.5) && t.heights[0] <= 25.5
            if (!one || t.multi.length || t.sideways > 0) bad.push(`${t.v}: rows ${[...new Set(t.heights)].join('/')} px${t.multi.length ? `, two lines in ${t.multi.slice(0, 4).join(', ')}` : ''}${t.sideways > 0 ? `, ${t.sideways} px sideways` : ''}`)
            // English labels are where an ASCII name shows (`Rahu` for `Rāhu`, QA coh-q3 item 1): every enlarged varga
            // is read for it and for developer strings, once (the names do not depend on the window's width)
            if (mode === 'English' && w === 1440) await ctx.verifyNoDevStrings(`vargas enlarged ${t.v} dialog, English labels`)
            await page.keyboard.press(']')
          }
          await page.keyboard.press('Escape')
          await dlg.waitFor({ state: 'detached' })
          ctx.check(
            new Set(seen).size === 23 && bad.length === 0,
            `${mode} labels at ${w} × ${h}: every enlarged varga's table (${new Set(seen).size} of 23) has body rows of one line and one height, nothing scrolls sideways (D60: rows ${d60 ? [...new Set(d60.heights)].join('/') : '?'} px, table ${d60?.table} px, columns ${d60?.cols.join(', ')}${bad.length ? `; wrong: ${bad.join('; ')}` : ''})`,
          )
          // ruling W15: the Lagna row's Dignity is a dash read "none" in every enlarged table, and no body cell is blank
          ctx.check(
            new Set(seen).size === 23 && w15.length === 0,
            `${mode} labels at ${w} × ${h}: in every enlarged varga's table the Lagna's Dignity reads ${[...asDigs].join(' / ')} (a dash spoken "none", ruling W15) and no body cell is blank to the eye and the ear (the Same-sign "no" spoken)${w15.length ? `; wrong: ${w15.slice(0, 6).join('; ')}` : ''}`,
          )
          // the Same-sign column's checks stand centred under its header, as the header is centred (w2r f1 shots: a
          // check stood under the header's left edge, the icon a block the cell's text-align never moved)
          ctx.check(
            new Set(seen).size === 23 && nChecks > 0 && centre.length === 0,
            `${mode} labels at ${w} × ${h}: every enlarged table's "same sign" check is centred under the column's header, within 1 px (${nChecks} checks${centre.length ? `; off: ${centre.slice(0, 6).join('; ')}` : ''})`,
          )
          // QA f1 item 6: the Rāśi names start on one line in every table, a name written once among them (Devanagari
          // labels: the e2e chart's 23 vargas hold Cancer or Virgo), and the D60 names are in the label script
          ctx.check(
            !bad.some((b) => /Rāśi names|Ṣaṣṭyaṃśa|Deity names/.test(b)) && nDeity > 0 && (mode !== 'hi' || once.length > 0) && (mode === 'hi' || once.length === 0),
            `${mode} labels at ${w} × ${h}: in every enlarged varga the Rāśi names start at one x, ${[...gaps].join(' / ')} px after the widest abbreviation (${once.length} written once, without an abbreviation: ${[...new Set(once)].join(', ') || 'none'}), and the D60's Ṣaṣṭyaṃśa names and the ${nDeity} Deity names of the other vargas are ${mode === 'hi' ? 'Devanagari' : 'IAST'} (${saShown}; ${deityShown.join(', ')}…)${bad.some((b) => /Deity names/.test(b)) ? `; wrong: ${bad.filter((b) => /Deity names/.test(b)).join('; ')}` : ''}`,
          )
        }
      }
    } finally {
      await setWindow(ctx, 1440, 900)
      await ctx.setMode(modeWas)
    }
  })

  await ctx.step('Vargas: matrix', async () => {
    const eng = await engineVargas(ctx)
    // M from a focused tile header: the focus moves to that varga's cell in the matrix, not to the document
    await page.locator(`${ROOT} [data-enlarge="D9"]`).focus()
    await page.keyboard.press('m')
    const grid = page.locator(`${ROOT} table.vmatrix`)
    const viaKey = await grid
      .waitFor({ timeout: 3_000 })
      .then(() => true)
      .catch(() => false)
    if (!viaKey) await page.getByRole('radiogroup', { name: 'Vargas view' }).getByRole('radio', { name: 'Matrix' }).click()
    await grid.waitFor()
    ctx.check(viaKey, 'M switches the Vargas view to the matrix')
    await page.waitForTimeout(150)
    const inCell = await page.evaluate(() => {
      const a = document.activeElement
      return a?.matches('table.vmatrix td.vm-c') ? `${a.getAttribute('data-varga')} ${a.getAttribute('tabindex')}` : (a?.tagName ?? 'none')
    })
    ctx.check(inCell === 'D9 0', `the focus follows into the matrix, on the D9 cell, which is the Tab stop (${inCell})`)
    const m = await grid.evaluate((t) => ({
      head: [...t.querySelectorAll('thead th .vm-k')].map((x) => x.textContent.trim()),
      rows: [...t.querySelectorAll('tbody tr')].map((tr) => ({
        cells: [...tr.querySelectorAll('td.vm-c')].map((c) => ({
          label: c.getAttribute('aria-label'),
          same: c.classList.contains('same'),
        })),
      })),
    }))
    ctx.check(
      m.head.slice(0, 16).join(' ') === SHODASHA.join(' ') && m.rows.length === 10 && m.rows.every((r) => r.cells.length === 16),
      `the matrix is ten points by the sixteen vargas (${m.head.length} columns, ${m.rows.length} rows)`,
    )
    // each cell against the engine, the Lagna's row included (detail-QA round 1: this check compared only the number of
    // outlined cells with the engine's, so outlines on the wrong cells passed, and no check read a rendered sign)
    let expectSame = 0
    for (const p of POINTS) for (const v of SHODASHA) if (v !== 'D1' && eng.signs[v]?.[p] !== undefined && eng.signs[v][p] === eng.signs.D1[p]) expectSame += 1
    const same = m.rows.flatMap((r) => r.cells).filter((c) => c.same).length
    const cellOff = matrixOffences(m.rows, eng)
    ctx.check(
      cellOff.length === 0,
      `the matrix holds the engine's sign for every point and varga, the Lagna's row included (${m.rows.flatMap((r) => r.cells).length} cells; Lagna ${m.rows[0]?.cells.map((c) => (c.label ?? '').split(': ')[1]?.split(',')[0]).join(' ')}), and outlines exactly the cells whose sign is the point's D1 sign (${same} cells; engine ${expectSame})${cellOff.length ? ` (${cellOff.slice(0, 6).join('; ')})` : ''}`,
    )
    const matrixFit = (t) => {
      const ws = t.closest('.workspace')?.getBoundingClientRect()
      const vimTh = t.querySelector('thead th.vm-vim')
      const vim = vimTh?.getBoundingClientRect()
      const cells = [...t.querySelectorAll('td.vm-c > span')].filter((s) => s.scrollWidth > s.parentElement.clientWidth + 0.5).length
      // the sign is centred in its cell whether or not an arrow follows it
      const centre = (r) => (r.left + r.right) / 2
      const signs = [...t.querySelectorAll('td.vm-c')].filter((td) => td.querySelector('.vm-s')?.textContent)
      const offCentre = signs.filter((td) => Math.abs(centre(td.getBoundingClientRect()) - centre(td.querySelector('.vm-s').getBoundingClientRect())) > 0.5).length
      const arrows = signs.filter((td) => td.querySelector('.vm-arrow')).length
      // the Viṃśopaka header: its subtitle's lines (one at full width), and nothing cut
      const sub = vimTh?.querySelector('.vm-n')
      const lines = sub ? new Set([...sub.querySelectorAll(':scope > span')].filter((x) => x.getClientRects().length > 0).map((x) => Math.round(x.getBoundingClientRect().top))).size : 0
      // the subtitle's ink against the cell's content box (text-align right: an overflow would also show as scrollWidth)
      const shown = sub ? [...sub.querySelectorAll(':scope > span')].filter((x) => x.getClientRects().length > 0).map((x) => x.getBoundingClientRect()) : []
      const cs = vimTh ? getComputedStyle(vimTh) : null
      const box = vim && cs ? { l: vim.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), r: vim.right - parseFloat(cs.paddingRight) } : null
      const ink = shown.length ? { l: Math.min(...shown.map((x) => x.left)), r: Math.max(...shown.map((x) => x.right)) } : null
      // room left of the ink (right-aligned, so the right side is 0) and any ink past the right edge (negative)
      const spare = box && ink ? { left: Math.round((ink.l - box.l) * 10) / 10, right: Math.round((box.r - ink.r) * 10) / 10 } : { left: -1, right: -1 }
      // innerText: the name and the subtitle are blocks, read as two lines (textContent would run them together)
      const head = { text: vimTh?.innerText.replace(/\s+/g, ' ').trim() ?? '', lines, over: vimTh ? vimTh.scrollWidth - vimTh.clientWidth : -1, spare, width: vim ? Math.round(vim.width) : 0 }
      const col = t.querySelector('tbody td.vm-c')?.getBoundingClientRect().width ?? 0
      return { vw: innerWidth, right: t.getBoundingClientRect().right, ws: ws ? ws.right - 10 : 0, vim: vim ? vim.right : 0, cells, arrows, offCentre, col: Math.round(col * 10) / 10, head }
    }
    const fitOk = (f) => f.right <= f.ws + 0.5 && f.vim <= f.ws + 0.5 && f.cells === 0 && f.arrows > 0 && f.offCentre === 0 && f.head.over <= 0 && f.head.spare.left >= 0 && f.head.spare.right >= -0.5
    const fit = await grid.evaluate(matrixFit)
    ctx.check(
      fitOk(fit),
      `the matrix, its Viṃśopaka column included, fits the canvas, no cell overflows, and every sign is centred in its cell, arrow or not (${JSON.stringify(fit)})`,
    )
    // Wave 2A close (QA): the last column is always the Ṣoḍaśavarga score (vargaView matrixRows), while the Viṃśopaka bala
    // section below switches scheme; its header said only "Viṃśopaka / of 20", the scheme in a hover title. It names
    // the scheme in the grid card's words, on one line under the name, cut nowhere.
    ctx.check(
      fit.head.text === 'Viṃśopaka 16 vargas · of 20' && fit.head.lines === 1 && fit.head.over <= 0,
      `the matrix's Viṃśopaka header names its scheme as the grid card does, "16 vargas · of 20", on one line, nothing cut (${JSON.stringify(fit.head)})`,
    )
    const mEdge = await edgeLine(page)
    ctx.check(mEdge.off.length === 0, `the matrix's ring is centred on the canvas's content edges, ${mEdge.l} and ${mEdge.r}, the outer chart frames' line (${mEdge.off.join('; ') || 'all'})`)
    await ctx.shot('vargas-matrix')
    // the same at 1280 with the inspector docked (the narrowest varga columns the app allows), and in the dark theme at
    // both widths
    await ctx.setTheme('parchment-dark')
    await page.waitForTimeout(200)
    await ctx.shot('vargas-matrix-1440-dark')
    await setWindow(ctx, 1280, 900)
    const fit1280 = await grid.evaluate(matrixFit)
    ctx.check(
      fitOk(fit1280) && fit1280.head.text === 'Viṃśopaka 16 vargas · of 20' && fit1280.head.lines === 1,
      `at 1280 the matrix still fits, no cell overflows, every sign centred, and the Viṃśopaka header is whole on its lines (${JSON.stringify(fit1280)})`,
    )
    await ctx.shot('vargas-matrix-1280-dark')
    await ctx.setTheme('parchment-light')
    await page.waitForTimeout(200)
    await ctx.shot('vargas-matrix-1280-light')
    await setWindow(ctx, 1440, 900)
    await ctx.verifyNoDevStrings('vargas matrix')
    await ctx.verifyHitTargets('vargas matrix')
    // 200 % of the window: the table still fits the canvas and no cell overflows (the arrows stack under the signs)
    await setZoom(ctx, 2)
    const fit2 = await grid.evaluate((t) => {
      const ws = t.closest('.workspace')
      const wr = ws?.getBoundingClientRect()
      const over = [...t.querySelectorAll('th, td')].filter((c) => c.scrollWidth > c.clientWidth + 0.5).length
      const spans = [...t.querySelectorAll('td.vm-c > span')].filter((s) => s.getBoundingClientRect().width > s.parentElement.getBoundingClientRect().width + 0.5).length
      return { vw: innerWidth, right: t.getBoundingClientRect().right, ws: wr ? wr.right - 10 : 0, sideways: ws ? ws.scrollWidth - ws.clientWidth : -1, over, spans }
    })
    ctx.check(fit2.right <= fit2.ws + 0.5 && fit2.sideways <= 0 && fit2.over === 0 && fit2.spans === 0, `at 200 % the matrix fits the canvas and no cell overflows (${JSON.stringify(fit2)})`)
    await ctx.shot('vargas-matrix-200', 'window')
    await setZoom(ctx, 1)
    // G from the matrix cell: back to the grid, the focus on that varga's tile header
    await page.locator(`${ROOT} table.vmatrix td[data-varga="D9"]`).first().focus()
    await page.keyboard.press('g')
    await page.locator(`${ROOT} .vgrid figure.chart`).first().waitFor()
    await page.waitForTimeout(150)
    const onTile = await page.evaluate(() => document.activeElement?.getAttribute('data-enlarge') ?? document.activeElement?.tagName ?? 'none')
    ctx.check(onTile === 'D9', `G from the matrix returns to the grid with the focus on the D9 tile header (${onTile})`)
  })

  await ctx.step('Vargas: Viṃśopaka bala and checks', async () => {
    await page.getByText('Viṃśopaka bala').first().scrollIntoViewIfNeeded()
    // One row height (a graha's name never wraps: Maṅgala, Guru (Bṛhaspati)); the last row has no rule under it
    const vrows = await page.locator(`${ROOT} .vg-vtable`).evaluate((t) =>
      [...t.querySelectorAll(':scope > tbody > tr')].map((tr) => ({
        h: Math.round(tr.getBoundingClientRect().height * 100) / 100,
        rule: parseFloat(getComputedStyle(tr.firstElementChild).borderBottomWidth) || 0,
        group: tr.children[4]?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      })),
    )
    // Updated (cohesion round): the shared table rhythm (Strength's ptable, DESIGN rows 24), not the data-table's 28 px
    // rows with 8 px padding (33 px with the bordered Contributions buttons beside Strength's 24 px rows of the same
    // scores): every row is 24 px, its rule included, the header 28, and the cells 6 px apart
    const rhythm = await page.locator(`${ROOT} .vg-vtable`).evaluate((t) => {
      const rows = [...t.querySelectorAll(':scope > tbody > tr:not(.vg-detail)')]
      const head = t.querySelector(':scope > thead > tr')
      const inner = rows.flatMap((tr) => [...tr.children].slice(1, -1)).map((c) => `${getComputedStyle(c).paddingLeft}/${getComputedStyle(c).paddingRight}`)
      // QA coh-q1: the card's 12 px inset on the first and last columns, head and body alike, and the first column's
      // text on one left edge (the body's edge rule lost to the 6 px body rule, so `Graha` stood 6 px right of `Su`)
      const textLeft = (c) => {
        const r = document.createRange()
        r.selectNodeContents(c)
        return r.getBoundingClientRect().left
      }
      const all = [head, ...rows].filter(Boolean)
      const firstPads = [...new Set(all.map((tr) => getComputedStyle(tr.firstElementChild).paddingLeft))]
      const lastPads = [...new Set(all.map((tr) => getComputedStyle(tr.lastElementChild).paddingRight))]
      const headX = head ? textLeft(head.firstElementChild) : NaN
      const bodyX = rows.map((tr) => textLeft(tr.firstElementChild))
      const drift = Math.max(...bodyX.map((x) => Math.abs(x - headX)))
      return {
        head: head ? Math.round(head.getBoundingClientRect().height * 100) / 100 : 0,
        pads: [...new Set(inner)],
        firstPads,
        lastPads,
        headX: Math.round(headX * 100) / 100,
        bodyX: [...new Set(bodyX.map((x) => Math.round(x * 100) / 100))],
        drift: Math.round(drift * 100) / 100,
      }
    })
    ctx.check(
      vrows.length >= 7 && vrows.every((x) => Math.abs(x.h - 24) < 0.05) && Math.abs(rhythm.head - 28) < 0.05 && rhythm.pads.join() === '6px/6px',
      `every Viṃśopaka bala row is one line of 24 px, rule included, under a 28 px header, the cells 6 px apart, as Strength's (rows ${vrows.map((x) => x.h).join(' ')}; header ${rhythm.head}; padding ${rhythm.pads.join(', ')})`,
    )
    ctx.check(
      rhythm.firstPads.join() === '12px' && rhythm.lastPads.join() === '12px' && rhythm.drift <= 0.5,
      `the Viṃśopaka bala table keeps the card's 12 px inset on its first and last columns in the header and every row, and "Graha" stands on the body's first-column text edge (first ${rhythm.firstPads.join(', ')}; last ${rhythm.lastPads.join(', ')}; text x head ${rhythm.headX}, body ${rhythm.bodyX.join(', ')}; drift ${rhythm.drift} px)`,
    )
    // Strength's panel heading for the same quantity: the IAST name and its Devanagari gloss in a 500 15 px UI title, the
    // scale and its ticks in the note beside it, in the words Strength's panel uses (cohesion round: here a 13 / 600
    // heading without the gloss, and "Bars run to 20 with a tick every 5" in the note)
    const vh = await page.locator(`${ROOT} .vg-vim`).evaluate((sec) => {
      const h = sec.querySelector('h2')
      const cs = h ? getComputedStyle(h) : null
      const gloss = h?.querySelector('.deva-gloss')
      return {
        name: h?.querySelector('[lang="sa-Latn"]')?.textContent.trim() ?? '',
        gloss: gloss?.textContent.trim() ?? '',
        glossLang: gloss?.getAttribute('lang') ?? '',
        face: cs ? `${cs.fontFamily.split(',')[0].replace(/"/g, '')} ${cs.fontWeight} ${cs.fontSize}/${cs.lineHeight}` : '',
        note: sec.querySelector('.vg-sec-h > .vg-h2-note')?.textContent.trim() ?? '',
        para: sec.querySelector('.vg-note')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      }
    })
    ctx.check(
      vh.name === 'Viṃśopaka bala' && vh.gloss === 'विंशोपक' && vh.glossLang === 'sa-Deva' && /^Inter 500 15px\/20px$/.test(vh.face) && vh.note === 'of 20 · ticks at 5, 10 and 15' && !/tick/.test(vh.para),
      `the Viṃśopaka bala heading is Strength's: "${vh.name}" with "${vh.gloss}" (${vh.glossLang}) in ${vh.face}, the note "${vh.note}", the tick phrase said once ("${vh.para}")`,
    )
    // Updated (U8a cf1): a count too small for a group reads "1 · no group" (dim, titled), never the Grade column's "Not
    // graded", which a practitioner reads as "no Viṃśopaka grade" beside a graded row; a node (no count) reads "—".
    const groups = await page.locator(`${ROOT} .vg-vtable`).evaluate((t) =>
      [...t.querySelectorAll(':scope > tbody > tr:not(.vg-detail)')].map((tr) => {
        const td = tr.children[4]
        const dim = td?.querySelector('.vg-dim[title]')
        return { text: td?.textContent.replace(/\s+/g, ' ').trim() ?? '', title: dim?.getAttribute('title') ?? '', dimColor: dim ? getComputedStyle(dim).color : '' }
      }),
    )
    const textDim = await page.locator(`${ROOT} .vg-vtable`).evaluate((t) => {
      const p = document.createElement('span')
      p.style.color = 'var(--text-3)'
      t.appendChild(p)
      const c = getComputedStyle(p).color
      p.remove()
      return c
    })
    const badGroup = groups.filter(
      (x) =>
        !(
          /^\d+ · [^\d\s].*$/.test(x.text) && !/no group/.test(x.text)) &&
        !(/^[01] · no group$/.test(x.text) && x.title === 'Fewer than two good vargas: no aṃśa group' && x.dimColor === textDim) &&
        !(x.text === '—no group' && /seven grahas/.test(x.title)),
    )
    ctx.check(
      groups.length >= 7 && badGroup.length === 0 && !groups.some((x) => /Not graded/.test(x.text)),
      `every Aṃśa group reads its count and its name, or "n · no group" in --text-3 titled "Fewer than two good vargas: no aṃśa group" (never "Not graded") (${groups.map((x) => x.text).join(', ')})`,
    )
    // Final nit (Wave 2A): the third BPHS grade read "Mediocre", worse than the "Some good effects" below it, so the
    // bands lost their order. It reads "Middling" (BPHS 7.26–27's middle grade), and the Grade column's title lists the
    // four bands lowest first (model/vargaView `gradeBandsTitle`, its bounds checked against the engine in vargaNames).
    const grades = await page.locator(`${ROOT} .vg-vtable`).evaluate((t) => ({
      title: t.querySelector('thead th.vg-grade')?.getAttribute('title') ?? '',
      cells: [...t.querySelectorAll(':scope > tbody > tr:not(.vg-detail)')].map((tr) => tr.children[3]?.textContent.trim() ?? ''),
    }))
    const BPHS_GRADES = ['Not auspicious', 'Some good effects', 'Middling', 'Wholly favourable']
    ctx.check(
      grades.cells.length >= 7 &&
        grades.cells.every((g) => BPHS_GRADES.includes(g)) &&
        grades.title === 'Grades of BPHS 7.26–27, lowest first: Not auspicious under 5 · Some good effects 5 to under 10 · Middling 10 to 15 · Wholly favourable over 15',
      `every Viṃśopaka grade is a BPHS 7.26–27 word ("Middling", never "Mediocre") and the Grade column's title lists the four bands lowest first (${grades.cells.join(', ')}; title "${grades.title}")`,
    )
    const toggles =await page.locator(`${ROOT} .vg-vtable .vg-act button`).evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect()).map((r) => [r.width, r.height]))
    ctx.check(
      toggles.length >= 7 && toggles.every(([w, h]) => w >= 24 && h >= 24),
      `the Contributions toggles are at least 24 px (${toggles.length} rows, first ${toggles[0]?.map((x) => x.toFixed(0)).join('×')})`,
    )
    await page.locator(`${ROOT} .vg-vtable .vg-act button`).first().click()
    await page.locator(`${ROOT} .vg-ctable`).waitFor()
    const det = await page.locator(`${ROOT} .vg-vtable`).evaluate((t) => {
      const open = t.querySelector('tbody tr.open')
      const next = open?.nextElementSibling
      const btn = open?.querySelector('.vg-act button')
      const ct = t.querySelector('.vg-ctable')
      return {
        under: !!next && next.classList.contains('vg-detail') && next.contains(ct),
        controls: btn?.getAttribute('aria-controls') === ct?.id,
        label: btn?.getAttribute('aria-label'),
        expanded: btn?.getAttribute('aria-expanded'),
        text: btn?.textContent.trim(),
        width: btn?.getBoundingClientRect().width,
        points: [...(ct?.querySelectorAll(':scope > tbody td.num:last-child') ?? [])].map((c) => c.textContent.trim()),
        total: ct?.querySelector('tfoot td.vg-total')?.textContent.trim() ?? '',
        score: open?.querySelector('td.num')?.textContent.trim() ?? '',
        // the Rāśi column's two cells under one header; each name's left edge (QA f1 item 6)
        rasiSpan: [...(ct?.querySelectorAll('thead th') ?? [])].find((th) => th.textContent.trim() === 'Rāśi')?.colSpan ?? 0,
        // the table's own width against its cell's content box (vargas.css: auto, at least 560 px)
        ctW: Math.round((ct?.getBoundingClientRect().width ?? 0) * 100) / 100,
        cellW: (() => {
          const td = ct?.closest('td')
          if (!td) return 0
          const cs = getComputedStyle(td)
          return Math.round((td.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * 100) / 100
        })(),
        abGap: (() => {
          const ab = [...(ct?.querySelectorAll(':scope > tbody td.vg-sab .sab') ?? [])].map((e) => e.getBoundingClientRect().right)
          const nm = [...(ct?.querySelectorAll(':scope > tbody td.vg-sname') ?? [])].map((c) => c.getBoundingClientRect().left + parseFloat(getComputedStyle(c).paddingLeft))
          return ab.length && nm.length ? Math.round((Math.min(...nm) - Math.max(...ab)) * 100) / 100 : null
        })(),
        nameLefts: [...(ct?.querySelectorAll(':scope > tbody td.vg-sname') ?? [])].map((c) => {
          const nm = [...c.querySelectorAll('*')].find((e) => !e.classList.contains('vg-varies') && !e.closest('.visually-hidden'))
          return nm ? Math.round(nm.getBoundingClientRect().left * 100) / 100 : null
        }),
      }
    })
    // The Total is the row's score as the Score column, the card and the matrix show it (2 places, truncated), not a third
    // precision of the same value; the points keep 3 places.
    const ctLefts = det.nameLefts.filter((x) => x !== null)
    ctx.check(
      det.rasiSpan === 2 && ctLefts.length === det.points.length && ctLefts.length > 0 && Math.max(...ctLefts) - Math.min(...ctLefts) <= 0.5 && det.abGap !== null && det.abGap >= 3.5 && det.abGap <= 4.5,
      `a graha's contributions write each sign in two cells under one "Rāśi" header, its names starting at one x, ${det.abGap} px after the widest abbreviation (${[...new Set(det.nameLefts)].join('/')} px over ${det.nameLefts.length} rows)`,
    )
    // QA f1 item 6 follow-up: a percentage width on the abbreviations' column stretched this auto-width table to its cell
    ctx.check(
      det.ctW >= 560 - 0.5 && det.ctW < det.cellW - 1,
      `the contributions table keeps its own width, at least 560 px and short of its cell's ${det.cellW} (${det.ctW})`,
    )
    ctx.check(
      det.under &&
        det.controls &&
        /^Contributions for /.test(det.label ?? '') &&
        det.expanded === 'true' &&
        det.text === 'Contributions' &&
        Math.abs((det.width ?? 0) - (toggles[0]?.[0] ?? 0)) < 0.5 &&
        det.points.length > 0 &&
        det.points.every((p) => /^\d+\.\d{3}$/.test(p)) &&
        /^\d+\.\d{2}$/.test(det.total) &&
        det.total === det.score,
      `a graha's contributions open right under its row, named by its toggle (one name and one width, aria-expanded), points to 3 places and a Total at the score's 2 (${JSON.stringify({ ...det, points: det.points.slice(0, 4) })})`,
    )
    await ctx.shot('vargas-vimshopaka')
    await page.locator(`${ROOT} .vg-vtable .vg-act button`).first().click()
    await ctx.verifyNoOverflow('vargas')
    const viewText = await page
      .locator(ROOT)
      .evaluate((r) => `${r.textContent} ${[...r.querySelectorAll('[title], [aria-label]')].map((e) => `${e.getAttribute('title') ?? ''} ${e.getAttribute('aria-label') ?? ''}`).join(' ')}`)
    ctx.check(!METHOD_IDS.test(viewText), `no engine method id anywhere in the Vargas view's text, titles or names (${viewText.match(METHOD_IDS)?.[0] ?? 'none'})`)
    await ctx.verifyNoDevStrings('vargas')
    await ctx.verifyTabularNums('vargas')
    await ctx.verifyTypeAudit('vargas')
    await ctx.verifyNoClipping('vargas')
    await ctx.verifyFonts('vargas')
    await ctx.verifyHitTargets('vargas')
  })

  await ctx.step('Vargas: Devanagari numerals', async () => {
    const numerals = async (value) => {
      await ctx.openSettings()
      const find = page.getByRole('searchbox', { name: 'Find a setting' })
      await find.fill('Numerals')
      const row = page.locator('.view-settings .st-results .st-row[data-key="display.format.numerals"]')
      await row.waitFor()
      await row.locator('select').selectOption(value)
      await page.waitForTimeout(200)
      await find.fill('')
      await ctx.toWorkspace()
      await page.locator(`${ROOT} .vgrid figure.chart`).first().waitFor()
    }
    await numerals('devanagari')
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    const got = await page.locator(ROOT).evaluate((root) => {
      const texts = [...root.querySelectorAll('.xcard .vb .r, .xcard .sd .r, .vg-vtable td.num, .vcell.extra .vcell-h .sch, .xcard .foot')].map((x) => x.textContent.trim()).filter(Boolean)
      return { n: texts.length, latin: texts.filter((t) => /[0-9]/.test(t)), sample: texts.slice(0, 4) }
    })
    ctx.check(
      got.n >= 20 && got.latin.length === 0,
      `with Devanagari numerals every Viṃśopaka score, Same-sign count, card scale and table number is in Devanagari digits (method captions such as 1·5·9 are names and keep Latin digits) (${got.n} numbers; ${got.sample.join(' ')}${got.latin.length ? `; Latin: ${got.latin.slice(0, 5).join(' ')}` : ''})`,
    )
    await ctx.shot('vargas-devanagari-numerals')
    await numerals('latin')
    const back = await page.locator(`${ROOT} .xcard .vb .r`).first().textContent()
    ctx.check(/^[0-9.]+$/.test(back?.trim() ?? ''), `Latin numerals again (${back})`)
  })

  await ctx.step('Vargas: 1440 / 1280, light and dark', async () => {
    inspectorWasDocked = (await page.locator('.inspector:visible').count()) > 0
    // No toast in the comparison shots: move the pointer off (hover pauses a toast) and let them time out.
    await page.mouse.move(2, 2)
    await page
      .locator('.toast')
      .first()
      .waitFor({ state: 'detached', timeout: 12_000 })
      .catch(() => undefined)
    // DESIGN 08 has no warning banner: dismiss the chart's (the overview step dismissed it once; a recompute after the
    // Scheme changes brings it back)
    const banner = page.locator('.wbanner')
    if (await banner.count()) {
      await banner.getByRole('button', { name: 'Dismiss' }).click()
      await banner.waitFor({ state: 'detached' })
    }
    await setWindow(ctx, 1440, 900)
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    await ctx.shot('vargas-1440-light-inspector')
    const eI = await edgeLine(page)
    ctx.check(eI.off.length === 0, `at 1440 with the inspector as it is, one edge line (${eI.l} to ${eI.r}; ${eI.off.join('; ') || 'all'})`)
    if (await page.locator('.inspector:visible').count()) {
      await page.locator('.inspector .ins-h').focus()
      await page.keyboard.press('Alt+Meta+KeyI')
      await page.locator('.inspector').waitFor({ state: 'detached' })
    }
    // The reference renders are in the IAST label mode: the comparison shots are too (an earlier step may leave English),
    // and the mode the run had is put back after them (QA cq2: 71–74 were in English beside IAST references).
    const modeWas = await page.evaluate(async () => {
      const d = (await window.jyotish.getSettings()).value.display
      return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
    })
    await ctx.setMode('IAST')
    await page.waitForTimeout(300)
    // Both pairs at the reference renders' window, 1440 × 900 and 1280 × 900 (shots/1280/08-vargas-*.png), so each shot
    // can be laid beside its reference. Every chart is verified at each size and in each theme before its shot (QA cq2:
    // the 1280 pass was never verified, so North D2's "+2" chip at s = 201 went unreported).
    try {
      for (const [w, h] of [
        [1440, 900],
        [1280, 900],
      ]) {
        await setWindow(ctx, w, h)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
          await page.waitForTimeout(300)
          // The shot is the resting view, taken before verifyCharts: its focus pass clicks every graha and leaves the
          // last one's wash and the canvas's focus ring behind (QA cf3: 77–80 showed Ke selected). A control an earlier
          // step left focused in the canvas gives the focus up first, as a click outside would.
          await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.closest('.workspace') && document.activeElement.blur())
          await page.mouse.move(2, 2)
          const rest = await page.evaluate(() => ({
            wash: [...document.querySelectorAll('.tab-panel:not([hidden]) :is(figure.chart polygon.h-rel, figure.vg-hora .vg-hora-wash)')].filter((p) => p.getClientRects().length).length,
            focus: document.activeElement?.closest('.workspace') ? (document.activeElement.getAttribute('aria-label') ?? document.activeElement.tagName) : null,
          }))
          ctx.check(rest.wash === 0 && rest.focus === null, `vargas ${w} ${theme}: the comparison shot is the resting view, no graha focused and no focus ring in the canvas (${JSON.stringify(rest)})`)
          await ctx.shot(`vargas-${w}-${theme.replace('parchment-', '')}`)
          await ctx.verifyCharts(`vargas north ${w} ${theme.replace('parchment-', '')}`)
          // back to the resting view for the next shot: Esc clears the focus object (a graha's token first steps back to
          // its house, so up to three), then the canvas gives up the keyboard focus and the pointer leaves it
          const toRest = async (style) => {
            let escapes = 0
            for (; escapes < 3; escapes += 1) {
              const washed = await page.evaluate(() => [...document.querySelectorAll('.tab-panel:not([hidden]) :is(figure.chart polygon.h-rel, figure.vg-hora .vg-hora-wash)')].some((p) => p.getClientRects().length > 0))
              if (!washed) break
              await page.keyboard.press('Escape')
              await page.waitForTimeout(150)
            }
            await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.closest('.workspace') && document.activeElement.blur())
            await page.mouse.move(2, 2)
            const cleared = await page.evaluate(() => [...document.querySelectorAll('.tab-panel:not([hidden]) :is(figure.chart polygon.h-rel, figure.vg-hora .vg-hora-wash)')].filter((p) => p.getClientRects().length).length)
            ctx.check(cleared === 0, `vargas ${style} ${w} ${theme}: after the focus pass, Esc clears the graha focus in every tile (${escapes} Esc pressed; ${cleared} washed house(s) left)`)
          }
          await toRest('north')
          // East in the same four states, inspector hidden (owners U2 request 3: East was checked only at 1440 light and
          // 1280 dark with the inspector docked, so the states where the column count changes went unchecked). This
          // chart's East grid rises past the tile floor (D1 and D3 crowded at 202, U8.md §3 "One edge"): every tile on
          // its partners' painted lines (verifyCharts), every tile at the grid's one edge (checkEdge), one edge line
          // with the cards on the frames' strokes; its columns and whether it fits one screen are measured and said.
          // Not a check: one screen against whole tiles for a crowded chart is the orchestrator's ruling (U8.md §3).
          await ctx.setStyle('East')
          await page.locator(`${ROOT}[data-edge-search="settled"]`).waitFor()
          await page.waitForTimeout(300)
          const tag = `vargas east ${w} ${theme.replace('parchment-', '')}`
          await ctx.shot(`vargas-east-${w}-${theme.replace('parchment-', '')}`)
          await ctx.verifyCharts(tag)
          const eastEdge = checkEdge(ctx, await tileFit(page), tag)
          const eE = await edgeLine(page)
          ctx.check(eE.off.length === 0 && eE.cards === 2, `${tag}, inspector hidden: one edge line from ${eE.l} to ${eE.r}, the cards on the frames' strokes (${eE.off.join('; ') || 'all'})`)
          await ctx.verifyNoClipping(`Vargas east ${w} ${theme.replace('parchment-', '')}`)
          console.log(gridNote(tag, eastEdge, await gridShape(page)))
          await toRest('east')
          await ctx.setStyle('North')
          await page.locator(`${ROOT}[data-edge="202"][data-edge-search="settled"]`).waitFor()
        }
        const cols = await page.locator(`${ROOT} section[aria-label="Ṣoḍaśavarga"] .vgrid`).evaluate((g) => getComputedStyle(g).gridTemplateColumns.split(' ').length)
        ctx.check(cols === 6, `at ${w} CSS px without the inspector the grid is six columns, as DESIGN 08 (${cols})`)
        const eW = await edgeLine(page)
        ctx.check(eW.off.length === 0 && eW.cards === 2, `at ${w} without the inspector, one edge line from ${eW.l} to ${eW.r}, the cards on the frames' strokes (${eW.off.join('; ') || 'all'})`)
        const fit = await gridFit(page)
        // three rows (title row 20 + chart) and two 6 px gaps: DESIGN 08's 678 with 202 px charts. Whether it fits the
        // canvas depends on the view bar slot (U1b) and on the shell's rows: `spare` is the canvas bottom less the grid's.
        ctx.check(
          Math.abs(fit.height - (3 * fit.cell + 12)) < 1 && Math.abs(fit.cell - (20 + fit.chart)) < 0.75,
          `at ${w} the sixteen and the two cards are three rows of 20 + ${fit.chart.toFixed(1)} px, 6 apart (${JSON.stringify(fit)})`,
        )
        oneScreen(ctx, w, h, fit)
        const minFig = await page.locator(`${ROOT} section[aria-label="Ṣoḍaśavarga"] :is(figure.chart, figure.vg-hora)`).evaluateAll((fs) => Math.min(...fs.map((f) => f.getBoundingClientRect().width)))
        ctx.check(minFig >= 180, `at ${w} CSS px the thumbnails are ${minFig.toFixed(1)} px wide or more`)
        await ctx.verifyNoOverflow(`Vargas ${w}`)
        await ctx.verifyNoClipping(`Vargas ${w}`)
        // Every tile at the tile floor (QA coh: at 1280 the compact tier's 203 px tracks drew all 23 at s = 201, under
        // ChartView's 202). The canvas always scrolls here (the extras and the Viṃśopaka table are below the fold), so
        // a Mac set to show scroll bars always takes a classic thin bar's 11 px from it: the same 11 px are taken here
        // as inline-end padding, and the grid must still be six columns of 202 px charts. Updated (U8a f4): the Parāśara
        // D2 is its two horās (figure.vg-hora, data-s its edge), counted with the charts. Updated (U8a Wave 2A f3, U8.md
        // §3 "One edge"): every tile is drawn at the grid's one edge (`data-edge`), which for this chart in North is the
        // floor, 202 (no tile of it is crowded there; checkEdge holds the search), and no tile is drawn double.
        const floor = async () =>
          page.locator(`${ROOT}`).evaluate((root) => {
            const grid = root.querySelector('section[aria-label="Ṣoḍaśavarga"] .vgrid')
            const s = [...root.querySelectorAll('.vgrid :is(figure.chart, figure.vg-hora)')].map((f) => Number(f.getAttribute('data-s')))
            return { cols: getComputedStyle(grid).gridTemplateColumns.split(' ').length, n: s.length, min: Math.min(...s), max: Math.max(...s), edge: Number(root.getAttribute('data-edge')) }
          })
        const at = await floor()
        ctx.check(
          at.n === 23 && at.edge === 202 && at.min === 202 && at.max === 202,
          `at ${w} every tile is drawn at the grid's one edge, the tile floor, s = 202 (${JSON.stringify(at)})`,
        )
        if (w === 1280) {
          // Updated (cohesion round): only the part of the 11 px the canvas does not already give a scroll bar is taken.
          // Where the run's own bar is classic (the canvas's clientWidth 1269 of 1280: 11 px), padding 21 took a second
          // 11 px, 1238 px of tracks for 1249 at the least gap: five columns that no window shows.
          const given = await page.locator('.workspace:visible').evaluate((ws) => {
            const cs = getComputedStyle(ws)
            const bar = Math.round(ws.offsetWidth - ws.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth))
            const pad = parseFloat(cs.paddingRight)
            ws.style.setProperty('padding-inline-end', `${pad + Math.max(0, 11 - bar)}px`)
            return { bar, added: Math.max(0, 11 - bar) }
          })
          await page.waitForTimeout(400)
          const bar = await floor()
          await page.locator('.workspace:visible').evaluate((ws) => ws.style.removeProperty('padding-inline-end'))
          await page.waitForTimeout(400)
          ctx.check(
            bar.cols === 6 && bar.n === 23 && bar.edge === 202 && bar.min === 202 && bar.max === 202,
            `at 1280 with a classic scroll bar's 11 px taken from the canvas (its own bar ${given.bar} px, ${given.added} px more taken), the grid keeps six columns and every tile s = 202 (${JSON.stringify(bar)})`,
          )
        }
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      if (modeWas !== 'IAST') await ctx.setMode(modeWas)
    }
  })

  // The Ṣoḍaśavarga grid in Devanagari labels (U2 requests, Wave 2A close): its tiles were drawn in this language only
  // behind the enlarged D60's scrim, and only the horā tile was read. At 1440 × 900 and 1280 × 900, light and dark, with
  // the inspector hidden: the grid settles its one edge (checkEdge: Devanagari tokens may raise it from the floor), its
  // first tile row is shot at rest with no dialog over it, every chart passes verifyCharts (a Devanagari run a
  // superscript in every class, its headline clear of its token's; the type floor), the horā tile's runs are on their
  // rise, and its rows keep the row above clear.
  await ctx.step('Vargas: the grid in Devanagari labels', async () => {
    const modeWas = await page.evaluate(async () => {
      const d = (await window.jyotish.getSettings()).value.display
      return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
    })
    await ctx.setMode('hi')
    await page.waitForTimeout(300)
    try {
      for (const [w, h] of [
        [1440, 900],
        [1280, 900],
      ]) {
        await setWindow(ctx, w, h)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          await page.locator(`${ROOT}[data-edge-search="settled"]`).waitFor()
          await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
          await page.waitForTimeout(300)
          const tag = `vargas hi labels ${w} ${theme.replace('parchment-', '')}`
          await restVargas(ctx, tag)
          // the first tile row: the tiles whose cells share the first one's top
          const cells = page.locator(`${ROOT} section[aria-label="Ṣoḍaśavarga"] .vgrid .vcell[data-varga-cell]`)
          const n = await cells.evaluateAll((cs) => cs.filter((c) => Math.abs(c.getBoundingClientRect().top - cs[0].getBoundingClientRect().top) < 0.5).length)
          await ctx.shot(`vargas-hi-row-${w}-${theme.replace('parchment-', '')}`, Array.from({ length: n }, (_, i) => cells.nth(i)))
          const eng = await engineVargas(ctx)
          checkHora(ctx, await horaFacts(page, 'hi'), eng, tag)
          checkHoraRulePixels(ctx, await horaRulePixels(page), tag, false)
          checkHoraRows(ctx, await horaRows(page), tag, true)
          checkRing(ctx, await ringOnRun(page), tag)
          if (w === 1440) await ctx.shot(`vargas-hi-hora-ring-${theme.replace('parchment-', '')}`, page.locator(`${ROOT} figure.vg-hora`))
          await page.keyboard.press('Escape')
          await restVargas(ctx, `${tag}, after the ring`)
          const hiEdge = checkEdge(ctx, await tileFit(page), tag)
          // its columns and whether it fits one screen, said as East's are (QA Wave 2A close: Devanagari tokens raise
          // this chart's edge from the floor, and at 1280 the grid lost a column and gained a fourth row unsaid)
          await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
          console.log(gridNote(tag, hiEdge, await gridShape(page)))
          await ctx.verifyCharts(tag)
          await restVargas(ctx, `${tag}, after the focus pass`)
        }
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      await ctx.setMode(modeWas)
    }
  })

  await ctx.step('Vargas: a chart whose birth time is unknown', async () => {
    await page.getByRole('button', { name: 'New chart' }).first().click()
    await page.locator(SHEET).waitFor()
    const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
    if (await clear.count()) await clear.click()
    await page.locator('#bf-name').fill(UT_NAME)
    await page.locator('#bf-date').fill('15 mar 1980')
    const place = page.locator('#bf-place-input')
    await place.click()
    await place.pressSequentially('Chennai', { delay: 30 })
    const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Asia/Kolkata' }).first()
    await opt.waitFor()
    await opt.click()
    await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: 'unknown', exact: true }).click()
    await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
    await page.locator('.chart-header .chart-name', { hasText: UT_NAME }).waitFor()
    await ctx.openTab('Vargas')
    await page.waitForSelector(`${ROOT} .vgrid figure.chart`)
    const keys = await utEngine(page)
    ctx.check(keys.timeKnown === false && Array.isArray(keys.keys) && keys.keys.length > 0, `the saved chart's time is unknown and the engine lists ${keys.keys?.length ?? 0} indeterminate facts`)
    const k = new Set(keys.keys ?? [])
    const note = await page
      .locator(`${ROOT} .vg-ut`)
      .evaluate((p) => p.textContent.replace(/\s+/g, ' ').trim())
      .catch(() => '')
    // Updated (Wave 2A residue, QA): the note said "Same sign as D1" was checked across the day in D9 only and showed the
    // working moment for the other vargas; the engine now judges the comparison in every varga, so every hollow mark
    // changes within the day, under default settings as with every varga compared
    ctx.check(
      /^Birth time unknown/.test(note) && /dotted underline change within the birth day\. So do the hollow marks in “Same sign as D1”\./.test(note) && /Lagna and houses are drawn for the working moment\.$/.test(note) && !/checks D9|other vargas/.test(note),
      `the view says what the grey, underlined values and the hollow marks mean: every hollow mark changes within the day (${note})`,
    )
    // Wave 2A close (QA): one mark, one sentence. The Viṃśopaka bala note said "Values in grey change with the birth
    // time.", dropping the dotted underline (the cue that is not colour) and rewording the top note's sentence. S9-VA
    // review 2 (IN-strata §4, The host surfaces): the table's note says it only where the table draws the mark (W9), and
    // the top note first says how a Viṃśopaka score and grade the day decides are shown.
    const marked = 'Values in grey with a dotted underline change within the birth day.'
    const vimRange = 'A Viṃśopaka score the birth time decides is shown as its range over the day, and a grade it decides as the bands the range spans.'
    const bala = await page.locator(`${ROOT} .vg-vim`).first().evaluate((sec) => ({
      note: sec.querySelector('.vg-note')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      marks: sec.querySelectorAll('.vg-vtable .vg-varies').length,
    }))
    ctx.check(
      note.includes(`Birth time unknown. ${vimRange} ${marked}`) && bala.note.endsWith(` ${marked}`) === bala.marks > 0 && !/change with the birth time/.test(`${note} ${bala.note}`),
      `the top note, its badge a sentence of its own (a visually hidden “. ”, IN-strata §4), says how a score and grade the day decides are shown, then what the mark means; the Viṃśopaka bala note names the mark exactly where the table draws one (${bala.marks} marked; top "${note.slice(0, 160)}…"; bala "${bala.note}")`,
    )
    // S9-VA review 2 (IN-strata §4, The host surfaces; INSTRUMENTS T1-04 Tests: no noon score or grade in the Matrix cell
    // or the side card): a score the day changes reads the engine's day range (VA2) wherever the view prints it, plain
    // and titled, its bar a span from the lowest to the highest; a grade the day changes reads `bands a–b of 4` titled
    // with the grades; a value that holds is shown plain; an aṃśa group the day changes keeps the varies mark (W16), where
    // the engine lists its key. Updated from Wave 2A f2's check, which held each listed score as the varies-marked
    // working-moment numeral (the one change to this step's assertions, INSTRUMENTS-PORT §6.1, IN-strata §9).
    const t2 = (x) => {
      const n = Math.floor(Math.abs(x) * 100 + 1e-9)
      return `${Math.floor(n / 100)}.${String(n % 100).padStart(2, '0')}`
    }
    const BANDS = { bphs4: ['notAuspicious', 'someGood', 'mediocre', 'whollyFavourable'] }[keys.grading] ?? null
    // ruling C7: what a surface prints, read against the birth day's known-time charts (`vimDaySamples`): a range holds
    // every score of the day, a plain score is the day's only one; a day with two scores prints a range
    const samples = await vimDaySamples(page)
    const dayWrong = (p, shown) => {
      const sc = samples[p] ?? []
      if (!sc.length) return `${p}: no known-time score of the day`
      const m = /^(\d+\.\d\d)–(\d+\.\d\d)$/.exec(shown)
      if (m) return sc.every((x) => Number(t2(x)) >= Number(m[1]) && Number(t2(x)) <= Number(m[2])) ? null : `${p}: ${shown} leaves out the day's ${sc.map(t2).join(', ')}`
      return sc.every((x) => t2(x) === shown) ? null : `${p}: ${shown} printed alone, the day's ${[...new Set(sc.map(t2))].join(', ')}`
    }
    const want = (p) => {
      const rec = keys.vimRec[p]
      const day = keys.vimDay?.[p] ?? null
      const listed = k.has(`vargas.vimshopaka.shodasavarga.${p}`)
      const gradeListed = k.has(`vargas.vimshopaka.shodasavarga.${p}.grade`)
      const range = listed && day && day.score.lo < day.score.hi ? day.score : null
      const grades = gradeListed && day ? day.grades : null
      return {
        score: range ? `${t2(range.lo)}–${t2(range.hi)}` : t2(rec.score),
        title: range ? `Over the birth day: ${t2(range.lo)} to ${t2(range.hi)} (the birth time is unknown).` : null,
        span: range ? [(range.lo / 20) * 100, (range.hi / 20) * 100] : null,
        bands: grades && BANDS ? `bands ${BANDS.indexOf(grades[0]) + 1}–${BANDS.indexOf(grades[grades.length - 1]) + 1} of 4` : null,
        noon: range ? t2(rec.score) : null,
      }
    }
    const vim = await page.locator(ROOT).evaluate((root) => {
      const read = (scoreEl, barEl) => {
        const rng = scoreEl?.querySelector('.vg-rng')
        const shown = scoreEl ? [...scoreEl.childNodes].map((n) => (n.nodeType === 1 && n.classList.contains('visually-hidden') ? '' : n.nodeType === 1 ? [...n.childNodes].filter((m) => !(m.nodeType === 1 && m.classList.contains('visually-hidden'))).map((m) => m.textContent).join('') : n.textContent)).join('').trim() : ''
        const bar = barEl?.getBoundingClientRect()
        const span = barEl?.querySelector('i.vg-span')?.getBoundingClientRect()
        const st = barEl?.querySelector('i.vg-span') ? getComputedStyle(barEl.querySelector('i.vg-span')) : null
        // the solid the span follows: square at its right end, meeting the span's left side (IN-strata §4, The host surfaces)
        const solid = span ? barEl.querySelector('i:not(.vg-span)') : null
        const ss = solid ? getComputedStyle(solid) : null
        return {
          flush: solid ? ss.borderTopRightRadius === '0px' && ss.borderBottomRightRadius === '0px' && Math.abs(solid.getBoundingClientRect().right - span.left) <= 0.5 : null,
          shown,
          grey: !!scoreEl?.querySelector('.vg-varies'),
          title: rng?.getAttribute('title') ?? null,
          said: scoreEl?.textContent.trim().endsWith(' over the birth day') ?? false,
          span: span && bar ? [((span.left - bar.left) / bar.width) * 100, ((span.right - bar.left) / bar.width) * 100] : null,
          dotted: st ? st.borderTopStyle === 'dotted' : null,
        }
      }
      const rows = [...root.querySelectorAll('.vg-vtable > tbody > tr:not(.vg-detail)')].map((tr) => ({
        ...read(tr.children[1], tr.querySelector('.vg-bar')),
        grade: tr.children[3]?.querySelector('.vg-rng')?.firstChild?.textContent ?? tr.children[3]?.textContent.trim() ?? '',
        gradeTitle: tr.children[3]?.querySelector('.vg-rng')?.getAttribute('title') ?? null,
        gradeGrey: !!tr.children[3]?.querySelector('.vg-varies'),
        group: !!tr.children[4]?.querySelector('.vg-varies'),
      }))
      const card = [...root.querySelectorAll('section[aria-label="Ṣoḍaśavarga"] .xcard .vb')].map((b) => {
        const r = b.querySelector('.r')
        return { ...read(r, b.querySelector('.bar')), whole: !!r && r.scrollWidth <= r.clientWidth + 0.5, barW: b.querySelector('.bar')?.getBoundingClientRect().width ?? 0 }
      })
      return { rows, card, may: /\bmay (?:change|vary)\b/.test(root.textContent) }
    })
    {
      const wrong = []
      let ranged = 0
      keys.vim.forEach((p, i) => {
        const w = want(p)
        const group = keys.groups.includes(p) && p !== 'Ra' && p !== 'Ke' && k.has(`vargas.amsaGroups.shodasavarga.${p}`)
        if (w.title) ranged += 1
        for (const [where, got] of [
          ['table', vim.rows[i]],
          ['card', vim.card[i]],
        ]) {
          if (!got) {
            wrong.push(`${p} ${where}: no row`)
            continue
          }
          const spanOk = w.span === null ? got.span === null : !!got.span && Math.abs(got.span[0] - w.span[0]) <= 1.5 && Math.abs(got.span[1] - w.span[1]) <= 1.5 && got.dotted
          if (got.shown !== w.score || got.grey || got.title !== w.title || got.said !== (w.title !== null) || !spanOk) wrong.push(`${p} ${where}: want ${JSON.stringify(w)} got ${JSON.stringify(got)}`)
          const off = dayWrong(p, got.shown)
          if (off) wrong.push(`${where} ${off}`)
          if (w.span !== null && got.flush !== true) wrong.push(`${p} ${where}: the solid and the span do not meet flush (${JSON.stringify(got.flush)})`)
        }
        const row = vim.rows[i]
        if (row && (w.bands ? row.grade !== w.bands || !row.gradeTitle?.startsWith('Over the birth day: ') : row.gradeTitle !== null || row.gradeGrey)) wrong.push(`${p} grade: want ${w.bands ?? 'the word'} got ${row.grade} (${row.gradeTitle})`)
        if (row && row.group !== group) wrong.push(`${p} group: marked ${row.group}, want ${group}`)
      })
      const barWs = [...new Set(vim.card.map((c) => c.barW.toFixed(2)))]
      ctx.check(
        vim.rows.length === keys.vim.length && vim.card.length === keys.vim.length && wrong.length === 0 && ranged > 0 && barWs.length === 1 && vim.card.every((c) => c.whole) && !vim.may,
        `Viṃśopaka (Ṣoḍaśavarga) over the birth day, in the table and the Grid's card: ${ranged} of ${keys.vim.length} scores the day changes read VA2's range (${keys.vim.filter((p) => want(p).title).map((p) => `${p} ${want(p).score}, not the noon ${want(p).noon}`).join('; ') || 'none'}), plain and titled, each holding the day's known-time scores (${keys.vim.map((p) => `${p} ${[...new Set((samples[p] ?? []).map(t2))].join('/')}`).join(', ')}) and each other score the day's only one (ruling C7), each bar a dotted span to the highest, the solid meeting it flush; grades the day changes read their bands; the card's bars one length (${barWs.join(', ')} px), its scores whole; aṃśa groups marked by their keys; no "may change" wording${wrong.length ? `; wrong: ${wrong.join('; ')}` : ''}`,
      )
    }
    // The oracle is the engine: a mark is hollow exactly where its comparison key is open (`vargas.<K>.<P>.sameAsD1`, every
    // varga; Updated, Wave 2A residue: it was the vargottama key, D9 alone under default settings), filled where the
    // engine's comparison holds, and a row's count dotted where one of its marks is hollow (Venus's, by its D45).
    const marks = await sameSignMarks(page, keys)
    ctx.check(
      marks.rows === 10 && marks.bad.length === 0 && marks.hollow > 0 && marks.hollow === marks.engine && marks.beyondD9 > 0 && marks.counts > 2,
      `"Same sign as D1": hollow marks exactly where the engine says the comparison varies (every varga), the others filled as the engine compares, a count dotted where its row has a hollow mark (${marks.hollow} hollow, engine ${marks.engine}, ${marks.beyondD9} beyond D9; ${marks.counts} count(s) dotted; the "either sign open" rule would draw ${marks.signRule}${marks.bad.length ? `; wrong: ${marks.bad.slice(0, 8).join(', ')}` : ''})`,
    )
    // Enlarged D9: the Vargottama column is the engine's vargas.vargottama.D9, open only where the engine says so
    await page.locator(`${ROOT} [data-enlarge="D9"]`).click()
    const dlg = page.getByRole('dialog')
    await dlg.waitFor()
    const vot = await dlg.evaluate((d) =>
      Object.fromEntries(
        [...d.querySelectorAll('.vg-ptable tbody tr[data-point]')].map((tr) => {
          const c = tr.querySelector('td.vg-c')
          return [tr.getAttribute('data-point'), { yes: !!c?.querySelector('svg'), open: /varies with birth time/.test(c?.textContent ?? '') }]
        }),
      ),
    )
    const votBad = POINTS.filter((p) => !vot[p] || vot[p].yes !== keys.vargottama.D9?.[p] || vot[p].open !== sameOpen(k, 'D9', p))
    ctx.check(
      votBad.length === 0,
      `Enlarged D9: the Vargottama column is the engine's comparison, "varies" only where the engine says so (${POINTS.map((p) => `${p} ${vot[p]?.yes ? 'yes' : 'no'}${vot[p]?.open ? '?' : ''}`).join(', ')}${votBad.length ? `; wrong: ${votBad.join(' ')}` : ''})`,
    )
    await checkSameChecks(ctx, dlg, 'Enlarged D9 (unknown time)', keys.keys, 'D9', { wantNo: true })
    await page.keyboard.press('Escape')
    await dlg.waitFor({ state: 'detached' })

    // Wave 2A residue (QA): the enlarged tables of an unknown-time chart, each column's mark against its own engine key,
    // at 1440 and 1280, light and dark. D3 under default settings (the engine compares D9 only): its "Same sign as D1"
    // marks by the comparison key every varga has (the Lagna's and the Moon's checks were plain), an open "no" drawn
    // (Saturn's), the Deity by the Lagna's whole-position key `vargas.D3.As` (its Nārada was plain beside its marked
    // Rāśi) and each graha's `.amsa`. D60: Part by `vargas.D60.<P>`, the Ṣaṣṭyaṃśa by `vargas.shashtiamsa.<P>`, and the
    // Nature by its own key `vargas.shashtiamsa.<P>.nature` (Mars, Mercury and Venus change their aṃśa that day and stay
    // malefic; the Sun's, the Moon's and the Lagna's nature changes) where the engine lists it; from an engine that does
    // not, the Ṣaṣṭyaṃśa's key stands in (vargaView `natureVaries`, a "may vary"; requested of ENGINE).
    try {
      for (const [w, theme] of [
        [1440, 'parchment-light'],
        [1440, 'parchment-dark'],
        [1280, 'parchment-light'],
        [1280, 'parchment-dark'],
      ]) {
        await setWindow(ctx, w, 900)
        await ctx.setTheme(theme)
        const tag = `${w} ${theme.replace('parchment-', '')}`
        for (const v of ['D3', 'D60']) {
          await page.locator(`${ROOT} [data-enlarge="${v}"]`).click()
          const d = page.getByRole('dialog')
          await d.waitFor()
          await page.waitForTimeout(200)
          const cells = await dialogCells(d)
          const wrong = []
          const want = {}
          for (const p of POINTS) {
            const c = cells[p]
            if (!c) {
              wrong.push(`${p}: no row`)
              continue
            }
            const cols =
              v === 'D3'
                ? {
                    'Rāśi 2': vargaSignOpen(k, v, p),
                    Deity: p === 'As' ? k.has(`vargas.${v}.As`) : k.has(`vargas.${v}.${p}.amsa`),
                    // the Lagna has no dignity; a node's is shown only under the Display setting
                    Dignity: p !== 'As' && (keys.markers.nodesDignity || (p !== 'Ra' && p !== 'Ke')) && k.has(`vargas.${v}.${p}.dignity`),
                  }
                : { 'Rāśi 2': vargaSignOpen(k, v, p), Part: k.has(`vargas.D60.${p}`), Ṣaṣṭyaṃśa: k.has(`vargas.shashtiamsa.${p}`), Nature: k.has(`vargas.shashtiamsa.${p}${natureKeyed(k) ? '.nature' : ''}`) }
            want[p] = cols
            for (const [col, open] of Object.entries(cols)) {
              const got = c[col]
              if (!got) wrong.push(`${p}: no ${col} column`)
              else if (got.open !== open || !got.titled || got.said.endsWith(', varies with birth time') !== open) wrong.push(`${p} ${col} "${got.text}" ${got.open ? 'marked' : 'plain'}${got.titled ? '' : ' untitled'}, the engine has it ${open ? 'open' : 'fixed'}`)
            }
          }
          if (v === 'D3') {
            // the hand-worked facts of this chart: the Lagna's deity changes (it crosses every drekkāṇa within the day),
            // and its dignity is an empty value, a dash spoken "none" (ruling W15)
            if (!cells.As?.Deity?.open) wrong.push(`As Deity "${cells.As?.Deity?.text}" plain`)
            if (cells.As?.Dignity?.text !== '—' || cells.As?.Dignity?.said !== '—none') wrong.push(`As Dignity "${cells.As?.Dignity?.said}"`)
            await checkSameChecks(ctx, d, `Enlarged D3 (unknown time, default settings, ${tag})`, keys.keys, 'D3', { wantOpen: true, wantNo: true })
            const open = (p) => sameOpen(k, 'D3', p)
            ctx.check(open('As') && open('Mo'), `Enlarged D3 (unknown time, ${tag}): the engine leaves the Lagna's and the Moon's D3 comparison open under default settings (As ${open('As')}, Mo ${open('Mo')})`)
          } else {
            const keyed = natureKeyed(k)
            // the QA's walk of the day: Ma, Me and Ve keep malefic, the Sun, the Moon and the Lagna change their nature
            const vec = keyed ? ['Ma', 'Me', 'Ve'].filter((p) => cells[p]?.Nature?.open).concat(['Su', 'Mo', 'As'].filter((p) => !cells[p]?.Nature?.open)) : []
            if (vec.length) wrong.push(`Nature against the day's walk: ${vec.join(' ')}`)
            ctx.check(
              keyed || ['Su', 'Mo', 'As'].every((p) => cells[p]?.Nature?.open),
              `Enlarged D60 (unknown time, ${tag}): ${keyed ? 'the engine lists the nature apart: Ma, Me and Ve plain (malefic all day), Su, Mo and As marked' : 'the engine lists no nature key yet (request to ENGINE): the Nature column follows the Ṣaṣṭyaṃśa key, a "may vary"; Su, Mo and As marked'} (${POINTS.map((p) => `${p} ${cells[p]?.Nature?.text ?? '?'}${cells[p]?.Nature?.open ? '?' : ''}`).join(', ')})`,
            )
          }
          ctx.check(
            wrong.length === 0,
            `Enlarged ${v} (unknown time, ${tag}): each column's varies mark (dotted rule, the unknown-time title, spoken) is exactly its own engine key (${Object.keys(want.As ?? {}).join(', ')}; marked: ${POINTS.map((p) => `${p} ${Object.entries(want[p] ?? {}).filter(([, o]) => o).map(([c]) => c.replace('Rāśi 2', 'Rāśi')).join('+') || '–'}`).join(', ')})${wrong.length ? `; wrong: ${wrong.join('; ')}` : ''}`,
          )
          await page.mouse.move(2, 2)
          await ctx.shot(`vargas-unknown-time-${v}-${w}-${theme.replace('parchment-', '')}`)
          await page.keyboard.press('Escape')
          await d.waitFor({ state: 'detached' })
        }
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
    }

    // Every varga compared (Settings, Vargottama charts): the hollow marks follow the engine's keys for all fifteen
    await ctx.openSettings()
    const find = page.getByRole('searchbox', { name: 'Find a setting' })
    await find.fill('Vargottama charts')
    const vrow = page.locator('.view-settings .st-results .st-row[data-key="calc.vargas.vargottama.charts"]')
    await vrow.waitFor()
    // a failure in between must not leave every varga compared (the later steps count the default) or Settings open
    try {
      const boxes = vrow.locator('input[type="checkbox"]')
      const nBoxes = await boxes.count()
      // Clicked one after another without waiting for each save: every box stays ticked (the control shows the value
      // just chosen until the save is back), and the saved list ends with all of them (no click lost).
      for (let i = 0; i < nBoxes; i += 1) if (!(await boxes.nth(i).isChecked())) await boxes.nth(i).check()
      const ticked = await boxes.evaluateAll((els) => els.filter((e) => e.checked).length)
      const savedList = (await savedCalc(page, (c) => c.vargas.vargottama.charts.length === nBoxes)).vargas.vargottama.charts.length
      ctx.check(ticked === nBoxes && savedList === nBoxes, `Vargottama charts: ${nBoxes} boxes clicked in a row stay ticked and are all saved (${ticked} ticked, ${savedList} saved)`)
      await find.fill('')
      await ctx.toWorkspace()
      await page.locator(`${ROOT} .vgrid figure.chart`).first().waitFor()
      await page.waitForTimeout(400)
      const keys16 = await utEngine(page)
      const marks16 = await sameSignMarks(page, keys16)
      const note16 = await page
        .locator(`${ROOT} .vg-ut`)
        .evaluate((p) => p.textContent.replace(/\s+/g, ' ').trim())
        .catch(() => '')
      ctx.check(
        keys16.compared === 15 && marks16.bad.length === 0 && marks16.hollow === marks16.engine && marks16.hollow < marks16.signRule && /So do the hollow marks/.test(note16) && !/checks D9/.test(note16),
        `with every varga compared, the hollow marks are the engine's (${keys16.compared} of 15 compared; ${marks16.hollow} hollow, engine ${marks16.engine}, "either sign open" ${marks16.signRule}${marks16.bad.length ? `; wrong: ${marks16.bad.slice(0, 8).join(', ')}` : ''}) and the note says every hollow mark changes within the day (${note16})`,
      )
      // the shot is of the cards the "Saved … to the library" notice would cover: the pointer off it (hover pauses a
      // notice), then every notice gone (QA cq2: it hid the Viṃśopaka and Same-sign rows of Me and Ju)
      await page.mouse.move(2, 2)
      const toastsGone = await page
        .waitForFunction(() => document.querySelectorAll('.toast').length === 0, null, { timeout: 15_000 })
        .then(() => true)
        .catch(() => false)
      ctx.check(toastsGone, 'no notice covers the unknown-time shot (every toast timed out)')
      await ctx.shot('vargas-unknown-time-every-varga-compared')
      // an open "same sign" check, enlarged: the engine's comparison holds at the working moment and is open for the day
      const k16 = new Set(keys16.keys ?? [])
      const openYes = Object.entries(keys16.vargottama)
        .flatMap(([v, ps]) => Object.entries(ps ?? {}).map(([p, yes]) => [v, p, yes]))
        .filter(([v, p, yes]) => yes === true && k16.has(`vargas.vargottama.${v}.${p}`))
      const vOpen = openYes.find(([v]) => SHODASHA.includes(v) && v !== 'D2')?.[0]
      ctx.check(vOpen !== undefined, `with every varga compared, a varga has an open "same sign" check to show (${openYes.map(([v, p]) => `${v} ${p}`).join(', ') || 'none'})`)
      if (vOpen) {
        await page.locator(`${ROOT} [data-enlarge="${vOpen}"]`).click()
        const dlgO = page.getByRole('dialog')
        await dlgO.waitFor()
        await checkSameChecks(ctx, dlgO, `Enlarged ${vOpen} (unknown time, every varga compared)`, keys16.keys, vOpen, { wantOpen: true })
        await ctx.shot(`vargas-unknown-time-open-check-${vOpen}`)
        await page.keyboard.press('Escape')
        await dlgO.waitFor({ state: 'detached' })
      }
    } finally {
      await ctx.openSettings()
      await find.fill('Vargottama charts')
      await vrow.waitFor()
      if (await vrow.locator('.st-reset').count()) await vrow.locator('.st-reset').click()
      await savedCalc(page, (c) => c.vargas.vargottama.charts.join(' ') === 'D9')
    }
    const restored = await page.evaluate(async () => (await window.jyotish.getSettings()).value.calc.vargas.vargottama.charts.join(' '))
    ctx.check(restored === 'D9', `Vargottama charts back to the default (${restored})`)
    await find.fill('')
    await ctx.toWorkspace()
    await page.locator(`${ROOT} .vgrid figure.chart`).first().waitFor()
    await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
    // The open signs, R runs and arrows on screen (U2 requests, Wave 2A close: the unknown-time grid's grammar was read
    // only in the cards, the matrix and the enlarged D9): every chart tile by the engine's own keys (verifyChartVaries),
    // the horā tile by the same keys (checkHoraVaries), so all sixteen vargas, the extras with them.
    {
      const now = await utEngine(page)
      const drawn = await page.locator(`${ROOT} section[aria-label="Ṣoḍaśavarga"] .vgrid`).evaluate((g) => ({
        charts: [...g.querySelectorAll('figure.chart[data-varga]')].map((f) => f.getAttribute('data-varga')),
        hora: g.querySelectorAll('figure.vg-hora').length,
      }))
      ctx.check(
        drawn.charts.length === 15 && drawn.hora === 1 && SHODASHA.every((v) => v === 'D2' || drawn.charts.includes(v)),
        `the unknown-time grid draws the sixteen: ${drawn.charts.length} chart tiles and the horā tile (${drawn.charts.join(' ')} + D2 horās ${drawn.hora})`,
      )
      await verifyChartVaries(ctx, 'vargas unknown time', now.keys)
      checkHoraVaries(ctx, await horaFacts(page), now.keys, 'vargas unknown time', true)
      checkHoraRulePixels(ctx, await horaRulePixels(page), 'vargas unknown time 1440 light', true)
    }
    await ctx.shot('vargas-unknown-time')
    const eU = await edgeLine(page)
    ctx.check(eU.off.length === 0, `the unknown-time note starts on the view's edge line, with the grid (${eU.off.join('; ') || 'all'})`)
    await ctx.verifyNoDevStrings('vargas unknown time')
    // the unknown-time grid at 1440 dark and at 1280 in both themes (w2r #18, #27: it was shot at 1440 light only)
    try {
      for (const [w, theme] of [
        [1440, 'parchment-dark'],
        [1280, 'parchment-light'],
        [1280, 'parchment-dark'],
      ]) {
        await setWindow(ctx, w, 900)
        await ctx.setTheme(theme)
        await page.locator(`${ROOT}[data-edge-search="settled"]`).waitFor()
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        await page.mouse.move(2, 2)
        await page.waitForTimeout(300)
        await ctx.shot(`vargas-unknown-time-${w}-${theme.replace('parchment-', '')}`)
        await verifyChartVaries(ctx, `vargas unknown time ${w} ${theme.replace('parchment-', '')}`, (await utEngine(page)).keys)
        checkHoraRulePixels(ctx, await horaRulePixels(page), `vargas unknown time ${w} ${theme.replace('parchment-', '')}`, true)
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
    }
    // Devanagari labels on the unknown-time chart (ruling W18, w2r #18 / #27): under a marked sign name the dotted rule
    // runs whole below the matras, in 1440 light and dark: every enlarged table's marked Devanagari names (कुम्भ,
    // वृश्चिक and तुला among them, in the vargas that show them marked) and the Matrix's marked signs that hang below
    // the line (कुं, वृ, तु).
    {
      const modeWas = await page.evaluate(async () => {
        const d = (await window.jyotish.getSettings()).value.display
        return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
      })
      await ctx.setMode('hi')
      await page.waitForTimeout(300)
      const dlg = page.getByRole('dialog')
      try {
        for (const theme of ['parchment-light', 'parchment-dark']) {
          await ctx.setTheme(theme)
          const tag = `vargas unknown time, Devanagari labels, 1440 ${theme.replace('parchment-', '')}`
          const want = new Set(['कुम्भ', 'वृश्चिक', 'तुला'])
          const found = new Set()
          const off = []
          const said = []
          let shotTaken = false
          await page.getByRole('button', { name: /^Enlarge D1 / }).first().click()
          await dlg.waitFor()
          for (let i = 0; i < 23; i += 1) {
            await page.waitForTimeout(150)
            const boxes = await page.evaluate(variesDevaBoxes)
            for (const b of boxes) {
              const r = await variesRuleOff(page, b)
              if (r.off) off.push(r.off)
              if (want.has(b.text) && !found.has(b.text)) {
                found.add(b.text)
                if (r.said) said.push(r.said)
              }
            }
            if (!shotTaken && boxes.some((b) => b.text === 'कुम्भ')) {
              shotTaken = true
              await ctx.shot(`vargas-unknown-time-hi-enlarged-${theme.replace('parchment-', '')}`)
            }
            await page.keyboard.press(']')
          }
          await page.keyboard.press('Escape')
          await dlg.waitFor({ state: 'detached' })
          // the Matrix
          await page.getByRole('radiogroup', { name: 'Vargas view' }).getByRole('radio', { name: 'Matrix' }).click()
          await page.locator(`${ROOT} table.vmatrix`).waitFor()
          await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
          await page.mouse.move(2, 2)
          await page.waitForTimeout(300)
          await ctx.shot(`vargas-unknown-time-hi-matrix-${theme.replace('parchment-', '')}`)
          const mBoxes = (await page.evaluate(variesDevaBoxes)).filter((b) => b.where.startsWith('matrix'))
          for (const b of mBoxes) {
            const r = await variesRuleOff(page, b)
            if (r.off) off.push(r.off)
            else if (said.length < 8 && r.said) said.push(r.said)
          }
          // every ringed marked sign, hanging or not (मि under its ring as well as कुं): the rule 1 px or more above the
          // ring's inner edge (Wave 2A residue round 2: ल D3, D4, D7 मि and चं D3, D30 कुं had it on the ring's foot)
          const rr = await ringRules(ctx)
          ctx.check(
            rr.n >= 5 && rr.off.length === 0,
            `${tag}, the Matrix: under each of the ${rr.n} ringed marked Devanagari signs the dotted rule ends 1 px or more above the ring's inner edge, the ring's box grown to hold it and the sign on the row's line (${rr.off.length ? `wrong: ${rr.off.join('; ')}` : rr.said.join('; ')})`,
          )
          if (theme === 'parchment-light') {
            // zoomed to 200 % (the narrow container's 16 px sign box), the same
            await setZoom(ctx, 2)
            try {
              await page.mouse.move(2, 2)
              const rz = await ringRules(ctx)
              ctx.check(
                rz.n >= 5 && rz.off.length === 0,
                `${tag}, the Matrix at 200 %: under each of the ${rz.n} ringed marked Devanagari signs the dotted rule ends 1 px or more above the ring's inner edge (${rz.off.length ? `wrong: ${rz.off.join('; ')}` : rz.said.join('; ')})`,
              )
              await ctx.shot('vargas-unknown-time-hi-matrix-200', 'window')
            } finally {
              await setZoom(ctx, 1)
            }
          }
          await page.getByRole('radiogroup', { name: 'Vargas view' }).getByRole('radio', { name: 'Grid' }).click()
          await page.locator(`${ROOT} .vgrid figure.chart`).first().waitFor()
          const missing = [...want].filter((x) => !found.has(x))
          ctx.check(
            off.length === 0 && missing.length === 0 && mBoxes.length > 0,
            `${tag}: under every marked Devanagari sign the dotted rule runs whole below the matras and ends inside its row, in the enlarged tables (${[...found].join(', ')} found marked${missing.length ? `; never marked: ${missing.join(', ')}` : ''}) and the Matrix (${mBoxes.length} hanging sign(s): ${[...new Set(mBoxes.map((b) => b.text))].join(' ')}) (${off.length ? `wrong: ${off.slice(0, 6).join('; ')}` : said.join('; ')})`,
          )
        }
      } finally {
        await ctx.setTheme('parchment-light')
        await ctx.setMode(modeWas)
        await page.waitForTimeout(300)
      }
    }
    await page.getByRole('radiogroup', { name: 'Vargas view' }).getByRole('radio', { name: 'Matrix' }).click()
    const grid = page.locator(`${ROOT} table.vmatrix`)
    await grid.waitFor()
    const cells = await grid.evaluate((t) =>
      [...t.querySelectorAll('tbody tr')].map((tr) =>
        [...tr.querySelectorAll('td.vm-c')].map((c) => {
          const sg = c.querySelector('.vm-s')
          const s = getComputedStyle(sg ?? c.firstElementChild)
          const ar = c.querySelector('.vm-arrow')
          const a = ar ? getComputedStyle(ar) : null
          const label = c.getAttribute('aria-label') ?? ''
          // the title a pointer over the mark shows: the sign box's (its rule and its ring), the arrow's nearest in the cell
          const arT = ar?.closest('[title]')
          return {
            same: c.classList.contains('same'),
            title: { sign: sg?.getAttribute('title') ?? '', outline: sg?.getAttribute('title') ?? '', arrow: arT && c.contains(arT) ? arT.getAttribute('title') : '' },
            cls: { sign: c.classList.contains('varies'), outline: c.classList.contains('ovar'), arrow: c.classList.contains('avar') },
            said: {
              sign: /, sign varies with birth time(,|$)/.test(label),
              // the D9's ring said as the tradition names it (`vargottama`, IN-strata §3, W17)
              outline: /, (same sign as D1|vargottama) \(varies with birth time\)|, whether it is (the D1 sign|vargottama) varies with birth time/.test(label),
              arrow: /, (exalted|debilitated) \(varies with birth time\)|, whether it is exalted varies with birth time/.test(label),
            },
            drawn: {
              // the sign's dotted underline; the outline's dotted ring; the arrow's dotted rule (a 1 px dash every 2.5 px)
              sign: s.textDecorationStyle === 'dotted' && s.textDecorationLine.includes('underline'),
              outline: !!sg && s.outlineStyle === 'dotted' && s.outlineWidth === '1px',
              arrow: !!a && a.backgroundImage.startsWith('linear-gradient') && a.backgroundSize === '2.5px 1px',
            },
            hasArrow: !!ar,
          }
        }),
      ),
    )
    // Updated (U8a cf3): a cell was marked whenever its dignity key varied, but the cell shows only the sign and the
    // exalted / debilitated arrow (QA: Mo D1 "Aq", in Aquarius all day, was marked while the D1 tile left it plain).
    // Updated (U8a Wave 2A close, QA, ruling W8): one mark for the cell stood for three facts, and its sign read
    // `vargas.<K>.<P>`, the sign AND the part (Saturn, Cancer all day in D2 and D24 on this chart, was marked). Each fact
    // is now marked on its own: the sign by its sign-only key (`vargaSignOpen`: the sign-and-part key from an engine
    // that lists none); the outline, the sign fixed, by the engine's comparison (`sameOpen`); the arrow, the sign fixed,
    // only in D1 inside the exaltation sign (a varga's arrow is its sign's).
    // Updated (Wave 2A residue, QA, ruling W14): outside the vargas the engine compared (D9 by default) the outline was
    // required open whenever the D1 sign was, a "may vary" that marked Saturn's D2, D10 and D24 (Cancer, Taurus and
    // Cancer all day, never its D1 Virgo or Leo: 3 outlines that cannot vary). The engine now judges the comparison in
    // every varga (`vargas.<K>.<P>.sameAsD1`), so the outlines are its keys for the cells whose sign is fixed (none on
    // this chart) and those three cells are plain.
    // Updated (Wave 2A residue round 2, QA, rulings W14 and W8): an open sign was never marked on its outline, so a
    // solid "same sign as D1" ring, a settled fact, stood over the open signs of As D3, D4 and D7 (Gemini) and Mo D3 and
    // D30 (Aquarius), whose comparison the engine says moves and the Same-sign card drew hollow. The ring is a shown
    // fact: it is open wherever the engine's comparison is and a ring is drawn (the sign fixed, or the working moment's
    // sign the D1 sign; the engine's signs, `keys.signs`). And every marked fact carries the unknown-time title (W16).
    // Updated (S9 close-out, SCOPE C98): the D1 arrow is open by the engine's key for the exaltation alone,
    // `dignity.<P>.exalted`, no longer by the D1 dignity key inside the exaltation sign; where the working moment has no
    // arrow the day's exaltation arrow is drawn open, so every open arrow is drawn with its rule and title.
    let wantCells = 0
    let dignityOnly = 0
    // the arrows drawn on a sign the day decides, each said to vary (C107)
    let openSignArrows = 0
    const n = { sign: 0, outline: 0, arrow: 0 }
    const wrong = []
    const ringOverOpen = []
    const arrowShown = (p) => p !== 'As' && keys.markers.exaltDebil && (!(p === 'Ra' || p === 'Ke') || keys.markers.nodesDignity)
    POINTS.forEach((p, r) =>
      SHODASHA.forEach((v, i) => {
        const sign = vargaSignOpen(k, v, p)
        // the working moment's sign is the D1 sign: the ring the cell draws
        const sameNow = v !== 'D1' && keys.signs[v]?.[p] !== undefined && keys.signs[v][p] === keys.signs.D1?.[p]
        const outline = sameOpen(k, v, p) && (!sign || sameNow)
        // the D1 exaltation alone, by the engine's own key (IR-BT §6.3; SCOPE C98)
        const arrow = !sign && v === 'D1' && arrowShown(p) && k.has(`dignity.${p}.exalted`)
        const want = { sign, outline, arrow }
        if (!sign && !outline && !arrow && k.has(`vargas.${v}.${p}.dignity`)) dignityOnly += 1
        const c = cells[r]?.[i]
        if (sign || outline || arrow) wantCells += 1
        if (sign && outline) ringOverOpen.push(`${p} ${v}`)
        if (c && c.same !== sameNow) wrong.push(`${p} ${v} ring ${c.same ? 'drawn' : 'not drawn'}, the engine's signs ${sameNow ? 'the same' : 'different'}`)
        for (const f of ['sign', 'outline', 'arrow']) {
          if (want[f]) n[f] += 1
          // an open arrow is drawn with its rule and title, the working moment's or, where it has none, the day's
          // exaltation (SCOPE C98)
          const drawn = want[f]
          // an arrow drawn on a sign the day decides is grey with its sign and said to vary too (SCOPE C107, IN-strata
          // §8): the day's other signs are not the exaltation sign
          const said = f === 'arrow' ? want.arrow || (sign && !!c?.hasArrow) : want[f]
          if (f === 'arrow' && sign && c?.hasArrow) openSignArrows += 1
          if (!c || c.cls[f] !== want[f] || c.said[f] !== said || c.drawn[f] !== drawn) wrong.push(`${p} ${v} ${f} ${c ? `class ${c.cls[f]}, said ${c.said[f]}, drawn ${c.drawn[f]}` : 'missing'} (want ${want[f]}, said ${said})`)
          else if (drawn && c.title[f] !== VARIES_TITLE) wrong.push(`${p} ${v} ${f} marked with no unknown-time title ("${c.title[f]}")`)
        }
        // a sign box with no open sign or ring states nothing open: no title
        if (c && !want.sign && !want.outline && c.title.sign !== '') wrong.push(`${p} ${v}: titled "${c.title.sign}" with nothing open`)
      }),
    )
    const moD1 = cells[POINTS.indexOf('Mo')]?.[0]
    // Saturn's D2, D10 and D24: the sign fixed all day and never the D1 sign (unknown-time UT-7.2's vector), so plain
    const saFixed = ['D2', 'D10', 'D24'].filter((v) => {
      const c = cells[POINTS.indexOf('Sa')]?.[SHODASHA.indexOf(v)]
      return !c || c.cls.sign || c.cls.outline || c.cls.arrow || c.said.sign || c.said.outline || c.drawn.sign || c.drawn.outline
    })
    if (saFixed.length) wrong.push(`Sa ${saFixed.join(' ')} marked (the sign fixed, never the D1 sign: plain)`)
    // the QA's five solid rings over open signs (As D3, D4, D7 Gemini; Mo D3, D30 Aquarius) are dotted now
    const qaRings = ['As D3', 'As D4', 'As D7', 'Mo D3', 'Mo D30'].filter((x) => !ringOverOpen.includes(x))
    if (qaRings.length) wrong.push(`${qaRings.join(', ')}: no dotted ring over the open sign`)
    ctx.check(
      wantCells > 16 && wantCells < 160 && wrong.length === 0 && dignityOnly > 0 && moD1?.cls.sign === false && moD1?.cls.arrow === false,
      `the matrix marks each fact of a cell on its own, exactly where the birth time decides it, says so and titles it (${wantCells} of 160 cells: ${n.sign} signs by the ${signKeyed(k) ? 'sign-only key' : 'sign-and-part key (the engine lists no sign-only key)'}, ${n.outline} outlines (${ringOverOpen.length} dotted rings over an open sign that is the D1 sign now: ${ringOverOpen.join(', ') || 'none'}), ${n.arrow} arrows, and ${openSignArrows} arrows on an open sign said to vary with it; ${dignityOnly} cells whose unshown dignity alone varies stay plain, Mo D1 ${moD1?.cls.sign || moD1?.cls.arrow ? 'marked' : 'plain'}, Sa D2 D10 D24 plain${wrong.length ? `; wrong: ${wrong.slice(0, 8).join(', ')}` : ''})`,
    )
    // the Matrix's Viṃśopaka column reads the score over the birth day as the table does (S9-VA review 2, IN-strata §4, The
    // host surfaces; T1-04 Tests: no noon score in the Matrix cell): VA2's range, plain, titled and said over the birth
    // day, where the engine lists the score's per-graha key; the score where it holds. Updated from Wave 2A residue
    // round 2's check, which held the listed score as the varies-marked working-moment numeral.
    const vmVim = await grid.evaluate((t) =>
      [...t.querySelectorAll('tbody tr')].map((tr) => {
        const c = tr.querySelector('td.vm-vim')
        const rng = c?.querySelector('.vg-rng')
        return {
          shown: rng ? [...rng.children].filter((x) => !x.classList.contains('visually-hidden')).map((x) => x.textContent).join('') : (c?.textContent.trim() ?? ''),
          grey: !!c?.querySelector('.vg-varies'),
          title: rng?.getAttribute('title') ?? null,
          said: c?.textContent.trim().endsWith(' over the birth day') ?? false,
          whole: !!c && c.scrollWidth <= c.clientWidth + 0.5,
        }
      }),
    )
    const vmWrong = POINTS.filter((p, r) => {
      const got = vmVim[r]
      if (p === 'As' || !keys.vimRec[p]) return got?.title !== null || got?.grey
      const w = want(p)
      return got?.shown !== w.score || got?.grey || got?.title !== w.title || got?.said !== (w.title !== null) || !got?.whole || dayWrong(p, got?.shown ?? '') !== null
    })
    ctx.check(
      vmVim.length === POINTS.length && vmWrong.length === 0 && POINTS.some((p) => keys.vimRec[p] && want(p).title),
      `the Matrix's Viṃśopaka column reads the score over the birth day as the table does: VA2's range, plain, titled and said, holding the day's known-time scores and else the day's only one (ruling C7), where the engine lists the score's per-graha key (${POINTS.filter((p) => keys.vimRec[p] && want(p).title).map((p) => `${p} ${want(p).score}`).join('; ') || 'none'}), whole in its cell${vmWrong.length ? `; wrong: ${vmWrong.map((p) => `${p} ${JSON.stringify(vmVim[POINTS.indexOf(p)])}`).join(' ')}` : ''}`,
    )
    // Wave 2A residue round 2 (QA, ruling W9): the note above the Matrix named the Grid's “Same sign as D1” card and its
    // charts, neither on screen, and the Matrix's own marks had no key. In the Matrix the top note names the dotted
    // outline where one is drawn and no card or chart; the note under the table keys the dotted outline.
    {
      const notes = await page.locator(ROOT).evaluate((root) => ({
        top: root.querySelector('.vg-ut')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
        under: root.querySelector('.vmatrix-wrap > .vg-note')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
        dotted: root.querySelectorAll('table.vmatrix td.vm-c.ovar').length,
      }))
      const named = notes.dotted > 0
      ctx.check(
        notes.top.startsWith('Birth time unknown') &&
          notes.top.includes('Values in grey with a dotted underline change within the birth day.') &&
          /So does a dotted outline: whether the sign is the D1 sign\.$/.test(notes.top) === named &&
          !/Same sign as D1|chart|Lagna and houses/i.test(notes.top) &&
          notes.under.includes('Outlined: the sign is the point’s D1 sign.') &&
          notes.under.includes('Dotted outline: whether the sign is the D1 sign varies with birth time.') === named &&
          !/Same sign as D1|chart/i.test(notes.under),
        `the Matrix's notes name its own marks only: the dotted outline ${named ? `(${notes.dotted} drawn)` : '(none drawn: not named)'}, never the Grid's “Same sign as D1” card or a chart (top "${notes.top}"; under "${notes.under}")`,
      )
    }
    await page.mouse.move(2, 2)
    await page.waitForTimeout(300)
    await ctx.shot('vargas-unknown-time-matrix')
    // Wave 2A residue (ruling W14): the outline marks read at both widths and in both themes (Saturn's D2, D10 and D24
    // plain; the marked cells' dotted underline and ring legible on either paper). Wave 2A residue round 2 (rulings W16,
    // W18): under every ringed marked sign the dotted rule ends 1 px or more above the ring's inner edge, so the ring's
    // foot never reads dotted and the rule stays inside its box (the dotted rings over the open signs of As D3, D4, D7
    // and Mo D3, D30 among them).
    try {
      for (const [w, theme] of [
        [1440, 'parchment-light'],
        [1440, 'parchment-dark'],
        [1280, 'parchment-light'],
        [1280, 'parchment-dark'],
      ]) {
        await setWindow(ctx, w, 900)
        await ctx.setTheme(theme)
        await grid.waitFor()
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        await page.mouse.move(2, 2)
        await page.waitForTimeout(300)
        if (w !== 1440 || theme !== 'parchment-light') await ctx.shot(`vargas-unknown-time-matrix-${w}-${theme.replace('parchment-', '')}`)
        const rr = await ringRules(ctx)
        ctx.check(
          rr.n >= 5 && rr.off.length === 0,
          `vargas unknown time matrix ${w} ${theme.replace('parchment-', '')}: under each of the ${rr.n} ringed marked signs the dotted rule ends 1 px or more above the ring's inner edge (${rr.off.length ? `wrong: ${rr.off.join('; ')}` : rr.said.join('; ')})`,
        )
      }
      // zoomed to 200 % (the narrow container: a 16 px sign box, the arrow stacked under it), the same
      await setWindow(ctx, 1440, 900)
      await ctx.setTheme('parchment-light')
      await setZoom(ctx, 2)
      try {
        await page.mouse.move(2, 2)
        const rr = await ringRules(ctx)
        ctx.check(
          rr.n >= 5 && rr.off.length === 0,
          `vargas unknown time matrix at 200 %: under each of the ${rr.n} ringed marked signs the dotted rule ends 1 px or more above the ring's inner edge (${rr.off.length ? `wrong: ${rr.off.join('; ')}` : rr.said.join('; ')})`,
        )
        await ctx.shot('vargas-unknown-time-matrix-200', 'window')
      } finally {
        await setZoom(ctx, 1)
      }
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
    }
    await ctx.verifyNoDevStrings('vargas unknown time matrix')
    await page.getByRole('radiogroup', { name: 'Vargas view' }).getByRole('radio', { name: 'Grid' }).click()
    await page.locator(`${ROOT} .vgrid figure.chart`).first().waitFor()

    // Close the temporary chart and delete it (the library step counts the saved charts), as a user would.
    const tabs = page.getByRole('tablist', { name: 'Open charts' })
    // the tab's name also holds its lagna and the "time?" mark: matched by the chart's name
    await tabs.getByRole('tab', { name: UT_NAME }).locator('.tab-x').click()
    await ctx.home()
    const row = page.locator('.view-library .chart-list li', { hasText: UT_NAME })
    await row.locator('.lm').click({ button: 'right' })
    await page
      .getByRole('menu', { name: `Actions for ${UT_NAME}` })
      .getByRole('menuitem', { name: 'Delete…' })
      .click()
    await page.getByRole('dialog', { name: 'Delete saved chart?' }).getByRole('button', { name: 'Delete', exact: true }).click()
    await row.waitFor({ state: 'detached' })
    await tabs.getByRole('tab', { name: E2E_CHART, exact: true }).click()
    // the tab switch leaves Home a moment later: wait for the chart's own header before asking for a view
    await page.locator('.viewbar').waitFor()
    await page.locator('.chart-header .chart-name', { hasText: E2E_CHART }).waitFor()
    await ctx.openTab('Vargas')
    await page.waitForSelector(`${ROOT} .vgrid figure.chart`)
    const left = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.filter((c) => c.name === name).length, UT_NAME)
    ctx.check(left === 0, `the temporary chart is deleted again (${left} left)`)
  })

  // Wave 2A residue round 2 (QA): the e2e day (15 Mar 1980) has no open outline on a fixed sign, so the Matrix's dotted
  // ring there (`.ovar`, 1 px dotted --text-3, on a sign that holds all day) and its words were never drawn in any state.
  // Chennai 1980-03-25, unknown time (unknown-time UT-7.2's second vector): the Moon enters Cancer at 08:58 IST and is
  // there at the noon working moment, her D2 is Cancer all day, so her D2 cell is "same" and its comparison open.
  await ctx.step('Vargas: an open outline on a fixed sign (unknown time, Chennai 1980-03-25)', async () => {
    const NAME = 'E2E Vargas open outline'
    await page.getByRole('button', { name: 'New chart' }).first().click()
    await page.locator(SHEET).waitFor()
    const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
    if (await clear.count()) await clear.click()
    await page.locator('#bf-name').fill(NAME)
    await page.locator('#bf-date').fill('25 mar 1980')
    const place = page.locator('#bf-place-input')
    await place.click()
    await place.pressSequentially('Chennai', { delay: 30 })
    const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: 'Asia/Kolkata' }).first()
    await opt.waitFor()
    await opt.click()
    await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: 'unknown', exact: true }).click()
    await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
    await page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor()
    await ctx.openTab('Vargas')
    await page.waitForSelector(`${ROOT} .vgrid figure.chart`)
    try {
      const keys = await utEngine(page, NAME)
      const k = new Set(keys.keys ?? [])
      await page.getByRole('radiogroup', { name: 'Vargas view' }).getByRole('radio', { name: 'Matrix' }).click()
      const grid = page.locator(`${ROOT} table.vmatrix`)
      await grid.waitFor()
      // every cell's ring against the engine (the e2e step's rule): open where the comparison is and a ring is drawn
      const cells = await grid.evaluate((t) =>
        [...t.querySelectorAll('tbody tr')].map((tr) =>
          [...tr.querySelectorAll('td.vm-c')].map((c) => {
            const sg = c.querySelector('.vm-s')
            const st = sg ? getComputedStyle(sg) : null
            return {
              same: c.classList.contains('same'),
              sign: c.classList.contains('varies'),
              ovar: c.classList.contains('ovar'),
              ring: st ? `${st.outlineStyle} ${st.outlineWidth}` : '',
              title: sg?.getAttribute('title') ?? '',
              label: c.getAttribute('aria-label') ?? '',
            }
          }),
        ),
      )
      const wrong = []
      const fixedOpen = []
      POINTS.forEach((p, r) =>
        SHODASHA.forEach((v, i) => {
          const c = cells[r]?.[i]
          const sign = vargaSignOpen(k, v, p)
          const sameNow = v !== 'D1' && keys.signs[v]?.[p] !== undefined && keys.signs[v][p] === keys.signs.D1?.[p]
          const want = sameOpen(k, v, p) && (!sign || sameNow)
          if (!c) return wrong.push(`${p} ${v} missing`)
          if (c.ovar !== want || (want && (c.ring !== 'dotted 1px' || c.title !== VARIES_TITLE))) wrong.push(`${p} ${v} ring ${c.ovar ? c.ring : 'not open'}${c.title ? ' titled' : ''} (want ${want ? 'dotted, titled' : 'not open'})`)
          if (want && !sign) fixedOpen.push(`${p} ${v}`)
        }),
      )
      const mo = cells[POINTS.indexOf('Mo')]?.[SHODASHA.indexOf('D2')]
      const said = 'Moon in D2: Cancer, same sign as D1 (varies with birth time)'
      ctx.check(
        keys.timeKnown === false &&
          keys.signs.D2?.Mo === 3 &&
          keys.signs.D1?.Mo === 3 &&
          !vargaSignOpen(k, 'D2', 'Mo') &&
          sameOpen(k, 'D2', 'Mo') &&
          mo?.same === true &&
          mo?.ovar === true &&
          mo?.sign === false &&
          mo?.ring === 'dotted 1px' &&
          mo?.title === VARIES_TITLE &&
          mo?.label === said &&
          wrong.length === 0,
        `Chennai 1980-03-25, unknown time: the Moon's D2 (Cancer all day, her D1 sign from 08:58 IST) is the dotted ring of an open outline on a fixed sign, titled and said "${mo?.label}"; every ring follows the engine (${fixedOpen.length} open outline(s) on a fixed sign: ${fixedOpen.join(', ') || 'none'}${wrong.length ? `; wrong: ${wrong.slice(0, 8).join(', ')}` : ''})`,
      )
      const notes = await page.locator(ROOT).evaluate((root) => ({
        top: root.querySelector('.vg-ut')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
        under: root.querySelector('.vmatrix-wrap > .vg-note')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
      }))
      ctx.check(
        notes.top.endsWith('So does a dotted outline: whether the sign is the D1 sign.') && notes.under.includes('Dotted outline: whether the sign is the D1 sign varies with birth time.'),
        `the Matrix's notes key the dotted outline it draws (top "${notes.top}"; under "${notes.under}")`,
      )
      for (const [w, theme] of [
        [1440, 'parchment-light'],
        [1440, 'parchment-dark'],
        [1280, 'parchment-light'],
        [1280, 'parchment-dark'],
      ]) {
        await setWindow(ctx, w, 900)
        await ctx.setTheme(theme)
        await grid.waitFor()
        await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
        await page.mouse.move(2, 2)
        await page.waitForTimeout(300)
        await ctx.shot(`vargas-unknown-time-open-outline-${w}-${theme.replace('parchment-', '')}`)
        const rr = await ringRules(ctx)
        ctx.check(rr.off.length === 0, `open outline chart ${w} ${theme.replace('parchment-', '')}: under each of the ${rr.n} ringed marked signs the dotted rule ends 1 px or more above the ring's inner edge (${rr.off.length ? `wrong: ${rr.off.join('; ')}` : rr.said.join('; ')})`)
      }
      await ctx.verifyNoDevStrings('vargas open outline matrix')
    } finally {
      await ctx.setTheme('parchment-light')
      await setWindow(ctx, 1440, 900)
      const mode = page.getByRole('radiogroup', { name: 'Vargas view' }).getByRole('radio', { name: 'Grid' })
      if (await mode.count()) await mode.click()
      // close and delete the chart, as the step above does
      const tabs = page.getByRole('tablist', { name: 'Open charts' })
      await tabs.getByRole('tab', { name: NAME }).locator('.tab-x').click()
      await ctx.home()
      const row = page.locator('.view-library .chart-list li', { hasText: NAME })
      await row.locator('.lm').click({ button: 'right' })
      await page
        .getByRole('menu', { name: `Actions for ${NAME}` })
        .getByRole('menuitem', { name: 'Delete…' })
        .click()
      await page.getByRole('dialog', { name: 'Delete saved chart?' }).getByRole('button', { name: 'Delete', exact: true }).click()
      await row.waitFor({ state: 'detached' })
      await tabs.getByRole('tab', { name: E2E_CHART, exact: true }).click()
      await page.locator('.viewbar').waitFor()
      await page.locator('.chart-header .chart-name', { hasText: E2E_CHART }).waitFor()
      await ctx.openTab('Vargas')
      await page.waitForSelector(`${ROOT} .vgrid figure.chart`)
    }
    const left = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.filter((c) => c.name === name).length, NAME)
    ctx.check(left === 0, `the open-outline chart is deleted again (${left} left)`)
  })

  // Wave 2A residue round 3 (QA): in the narrow container (200 %) only the arrow under a ringed marked sign stepped down
  // past the ring's grown foot, 3 px (Latin) or 5 px (Devanagari) below the other arrows of its row, and its row grew 6
  // or 10 px; `ringRules` read only its clearance. Delhi 2026-10-05, unknown time: Mars is in Cancer, debilitated, in D1
  // and D2, and his D3 Cancer ↓ is an open sign under a dotted ring (the D1 comparison open), in the row of his other
  // arrows. Every arrow of a row on one line, every body row one height, an arrow in a ringed cell clear of the ring's
  // box: at 100 % and 200 %, 1440 and 1280, IAST and Devanagari labels, light and dark.
  await ctx.step('Vargas: one arrow line in every Matrix row (unknown time, Delhi 2026-10-05)', async () => {
    const NAME = 'E2E Vargas arrow line'
    await page.getByRole('button', { name: 'New chart' }).first().click()
    await page.locator(SHEET).waitFor()
    const clear = page.locator(SHEET).getByRole('button', { name: 'Clear', exact: true })
    if (await clear.count()) await clear.click()
    await page.locator('#bf-name').fill(NAME)
    await page.locator('#bf-date').fill('5 oct 2026')
    const place = page.locator('#bf-place-input')
    await place.click()
    await place.pressSequentially('Delhi', { delay: 30 })
    // Delhi itself (28.65 N, 77.23 E), not one of the places of its region the search also lists
    const opt = page.locator('#bf-place-list [role="option"]').filter({ hasText: '28°39′N 77°13′E' }).first()
    await opt.waitFor()
    await opt.click()
    await page.getByRole('radiogroup', { name: 'Birth-time uncertainty' }).getByRole('radio', { name: 'unknown', exact: true }).click()
    await page.locator(SHEET).locator('.bf-foot .bf-btn.primary').click()
    await page.locator('.chart-header .chart-name', { hasText: NAME }).waitFor()
    await ctx.openTab('Vargas')
    await page.waitForSelector(`${ROOT} .vgrid figure.chart`)
    const modeWas = await page.evaluate(async () => {
      const d = (await window.jyotish.getSettings()).value.display
      return d.labels.script === 'hi' ? 'hi' : d.nakshatra.nameStyle === 'simple' ? 'English' : 'IAST'
    })
    try {
      const keys = await utEngine(page, NAME)
      const k = new Set(keys.keys ?? [])
      await page.getByRole('radiogroup', { name: 'Vargas view' }).getByRole('radio', { name: 'Matrix' }).click()
      const grid = page.locator(`${ROOT} table.vmatrix`)
      await grid.waitFor()
      // the case under test, from the engine: Mars's D3 sign open and its D1 comparison open, Cancer at the working moment
      ctx.check(
        keys.timeKnown === false && keys.signs.D1?.Ma === 3 && keys.signs.D3?.Ma === 3 && vargaSignOpen(k, 'D3', 'Ma') && sameOpen(k, 'D3', 'Ma'),
        `Delhi 2026-10-05, unknown time: the engine gives Mars Cancer in D1 and, at the working moment, in D3, his D3 sign and its D1 comparison open (D1 ${keys.signs.D1?.Ma}, D3 ${keys.signs.D3?.Ma}, sign open ${vargaSignOpen(k, 'D3', 'Ma')}, comparison open ${sameOpen(k, 'D3', 'Ma')})`,
      )
      for (const mode of ['IAST', 'hi']) {
        await ctx.setMode(mode)
        await page.waitForTimeout(300)
        for (const theme of ['parchment-light', 'parchment-dark']) {
          // the theme and the labels switched at 100 % only (the palette's clicks), the zoom set as this file's other
          // 200 % passes set it (`setZoom`, after the window's size at 100 %), and put back before the next switch
          await ctx.setTheme(theme)
          try {
            for (const [w, z] of [
              [1440, 1],
              [1280, 1],
              [1440, 2],
              [1280, 2],
            ]) {
              await setZoom(ctx, 1)
              await setWindow(ctx, w, 900)
              if (z !== 1) await setZoom(ctx, z)
              await grid.waitFor()
              const tag = `vargas arrow line, ${mode === 'hi' ? 'Devanagari' : 'IAST'} labels, ${w} at ${z * 100} % ${theme.replace('parchment-', '')}`
              const rows = await page.evaluate(matrixArrowLines)
              const mars = rows?.find((r) => r.p === 'Mars')
              const d3 = mars?.arrows.find((a) => a.v === 'D3')
              ctx.check(
                !!d3 && /varies/.test(d3.cls) && /ovar/.test(d3.cls) && /same/.test(d3.cls) && mars.arrows.length >= 3,
                `${tag}: Mars's D3 is an open sign with its arrow under a dotted ring, in a row of ${mars?.arrows.length ?? 0} arrows (${mars?.arrows.map((a) => `${a.v}.${a.cls}`).join(' ') ?? 'no Mars row'})`,
              )
              checkArrowLines(ctx, rows, tag, z === 2)
              if (z === 2) {
                // the dotted rule under each ringed marked sign clear of the ring, read off the pixels, in this chart too
                const rr = await ringRules(ctx)
                ctx.check(rr.n >= 1 && rr.off.length === 0, `${tag}: under each of the ${rr.n} ringed marked signs the dotted rule ends 1 px or more above the ring's inner edge (${rr.off.length ? `wrong: ${rr.off.join('; ')}` : rr.said.join('; ')})`)
              }
              // Mars's row brought to the middle of the canvas for the shot (at 200 % it lies past the time bar)
              await page.locator(`${ROOT} table.vmatrix tbody tr`).nth(POINTS.indexOf('Ma')).evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }))
              await page.mouse.move(2, 2)
              await page.waitForTimeout(200)
              await ctx.shot(`vargas-arrow-line-${mode.toLowerCase()}-${w}-${z * 100}-${theme.replace('parchment-', '')}`, 'window')
            }
          } finally {
            await setZoom(ctx, 1)
            await setWindow(ctx, 1440, 900)
          }
        }
      }
      await ctx.verifyNoDevStrings('vargas arrow line matrix')
    } finally {
      await setZoom(ctx, 1)
      await setWindow(ctx, 1440, 900)
      await ctx.setTheme('parchment-light')
      await ctx.setMode(modeWas)
      await page.waitForTimeout(300)
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0))
      const mode = page.getByRole('radiogroup', { name: 'Vargas view' }).getByRole('radio', { name: 'Grid' })
      if (await mode.count()) await mode.click()
      // close and delete the chart, as the steps above do
      const tabs = page.getByRole('tablist', { name: 'Open charts' })
      await tabs.getByRole('tab', { name: NAME }).locator('.tab-x').click()
      await ctx.home()
      const row = page.locator('.view-library .chart-list li', { hasText: NAME })
      await row.locator('.lm').click({ button: 'right' })
      await page
        .getByRole('menu', { name: `Actions for ${NAME}` })
        .getByRole('menuitem', { name: 'Delete…' })
        .click()
      await page.getByRole('dialog', { name: 'Delete saved chart?' }).getByRole('button', { name: 'Delete', exact: true }).click()
      await row.waitFor({ state: 'detached' })
      await tabs.getByRole('tab', { name: E2E_CHART, exact: true }).click()
      await page.locator('.viewbar').waitFor()
      await page.locator('.chart-header .chart-name', { hasText: E2E_CHART }).waitFor()
      await ctx.openTab('Vargas')
      await page.waitForSelector(`${ROOT} .vgrid figure.chart`)
    }
    const left = await page.evaluate(async (name) => (await window.jyotish.listCharts()).value.filter((c) => c.name === name).length, NAME)
    ctx.check(left === 0, `the arrow-line chart is deleted again (${left} left)`)
  })

  // Leave the shell as the later steps expect it: the inspector docked again if it was.
  await ctx.step('Vargas: restore the inspector', async () => {
    if (inspectorWasDocked && !(await page.locator('.inspector:visible').count())) {
      await page.locator('.viewbar .ins-toggle').click()
      await page.locator('.inspector').waitFor()
    }
    ctx.check(!inspectorWasDocked || (await page.locator('.inspector:visible').count()) > 0, 'the inspector is docked again')
  })
}
